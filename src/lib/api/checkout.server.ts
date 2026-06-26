import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

// ── Input schema ─────────────────────────────────────────────────────────────
const CartItemSchema = z.object({
  id: z.string(),
  nome: z.string(),
  preco: z.number().positive(),
  quantity: z.number().int().positive(),
});

const CheckoutInputSchema = z.object({
  expositor_id: z.string().uuid(),
  usuario_id: z.string().nullable().optional(),
  phone: z.string().optional(),
  items: z.array(CartItemSchema).min(1),
});

// ── Return type ──────────────────────────────────────────────────────────────
type CheckoutResult =
  | { checkout_url: string; order_id: string; error?: never }
  | { error: string; checkout_url?: never; order_id?: never };

// ── Server Function ──────────────────────────────────────────────────────────
export const generateInfinitePayCheckout = createServerFn({ method: 'POST' })
  .inputValidator(CheckoutInputSchema)
  .handler(async ({ data }): Promise<CheckoutResult> => {
    // Secrets lidos dentro do handler (padrão correto para SSR/edge)
    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error('[checkout.server] Variáveis de ambiente do Supabase ausentes.');
      return { error: 'Configuração do servidor incompleta. Contate o suporte.' };
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    try {
      const { expositor_id, usuario_id, phone, items } = data;

      // ── 1. Busca device_id do expositor ─────────────────────────────────
      const { data: expositor, error: expError } = await supabase
        .from('expositores')
        .select('device_id')
        .eq('id', expositor_id)
        .single();

      if (expError || !expositor) {
        return { error: 'Expositor não encontrado.' };
      }

      // ── 2. Verifica InfiniteTag configurada ──────────────────────────────
      const { data: configData } = await supabase
        .from('expositor_config')
        .select('infinitepay_handle')
        .eq('expositor_id', expositor_id)
        .single();

      const handle = (configData?.infinitepay_handle ?? '').trim();

      if (!handle) {
        return {
          error: 'Handle da InfinitePay não configurado no painel deste expositor.',
        };
      }

      // ── 3. Registra a venda como 'pendente' (auditoria + order_nsu) ──────
      const totalValor = items.reduce(
        (sum, item) => sum + item.preco * item.quantity,
        0,
      );

      const { data: venda, error: vendaError } = await supabase
        .from('vendas')
        .insert({
          expositor_id,
          valor: totalValor,
          status_pagamento: 'pendente',
          usuario_id: usuario_id ?? null,
        })
        .select('id')
        .single();

      if (vendaError || !venda) {
        console.error('[checkout.server] Erro ao criar venda:', vendaError);
        return { error: 'Erro ao registrar a compra. Tente novamente.' };
      }

      // ── 4. Monta e envia o payload para a InfinitePay ─────────────────────
      // A origin é lida da env — sem trailing slash para evitar barras duplas.
      const rawOrigin =
        process.env.VITE_APP_URL ??
        process.env.NEXT_PUBLIC_SITE_URL ??
        'https://clubehub.vercel.app';

      // Remove trailing slash uma vez; concatenações abaixo usam '/' explícito.
      const origin = rawOrigin.replace(/\/$/, '');

      // Contrato estrito da InfinitePay — apenas description, price (centavos) e quantity.
      // NÃO incluir: id, name, nome, imagem_url, unit_price ou qualquer campo extra.
      const infinitePayPayload = {
        handle,
        items: items.map((item) => ({
          description: item.nome,                          // campo exato da API
          price: Math.round(item.preco * 100),            // inteiro em centavos
          quantity: Math.round(item.quantity),            // inteiro
        })),
        order_nsu: venda.id,
        webhook_url: `${origin}/api/webhooks/infinitepay`,
        redirect_url: `${origin}/e/${expositor.device_id}?sucesso=true&handle=${handle}`,
        customer: {
          name: 'Cliente ClubeHub',
          email: `venda-${venda.id}@clubehub.com.br`,
          phone_number: phone ? phone.replace(/\D/g, '') : '61999999999',
        },
      };

      console.log('[checkout.server] Payload InfinitePay:', JSON.stringify(infinitePayPayload));

      const ipResponse = await fetch('https://api.checkout.infinitepay.io/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(infinitePayPayload),
      });

      if (!ipResponse.ok) {
        // Extrai o motivo real que a InfinitePay devolve no body
        let ipErrorDetail = `HTTP ${ipResponse.status}`;
        try {
          const errBody = await ipResponse.json();
          console.error('[checkout.server] InfinitePay error body:', JSON.stringify(errBody));

          // Tenta extrair a mensagem de erro com cobertura dos formatos mais comuns
          let detail: string;
          if (Array.isArray(errBody?.errors) && errBody.errors.length > 0) {
            // Formato: { errors: [ { field: "x", message: "y" } ] }
            // ou      { errors: [ "mensagem" ] }
            detail = errBody.errors
              .map((e: unknown) =>
                typeof e === 'string'
                  ? e
                  : typeof e === 'object' && e !== null
                    ? Object.values(e).join(': ')
                    : String(e),
              )
              .join('; ');
          } else {
            detail =
              errBody?.message ??
              errBody?.error ??
              errBody?.description ??
              JSON.stringify(errBody);
          }

          ipErrorDetail = `${ipResponse.status} – ${detail}`;
        } catch {
          // Body não é JSON — usa texto puro (truncado)
          const errText = await ipResponse.clone().text().catch(() => '');
          console.error('[checkout.server] InfinitePay error text:', ipResponse.status, errText);
          if (errText) ipErrorDetail = `${ipResponse.status} – ${errText.slice(0, 300)}`;
        }
        return { error: `Erro da InfinitePay: ${ipErrorDetail}` };
      }

      const ipData = await ipResponse.json();
      const checkoutUrl =
        ipData?.url ?? ipData?.checkout_url ?? ipData?.link ?? '';

      if (!checkoutUrl) {
        console.error('[checkout.server] InfinitePay sem URL:', JSON.stringify(ipData));
        return { error: 'InfinitePay não retornou uma URL de pagamento válida.' };
      }

      return { checkout_url: checkoutUrl, order_id: venda.id };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[checkout.server] Erro inesperado:', message);
      return { error: 'Erro interno. Tente novamente em alguns instantes.' };
    }
  });

// ── 5. Verificação Server-side Segura (Polling) ─────────────────────────────
const VerifyPaymentSchema = z.object({
  order_nsu: z.string(),
  transaction_nsu: z.string(),
  invoice_slug: z.string(),
  handle: z.string(),
});

export const verifyInfinitePayTransaction = createServerFn({ method: 'POST' })
  .inputValidator(VerifyPaymentSchema)
  .handler(async ({ data }) => {
    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      console.error('[verifyInfinitePayTransaction] Variáveis do Supabase ausentes.');
      return { error: 'Configuração de servidor incompleta.' };
    }

    try {
      // 1. Faz polling seguro direto contra a InfinitePay usando os 4 dados requeridos
      const response = await fetch('https://api.checkout.infinitepay.io/payment_check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        console.error('[verifyInfinitePayTransaction] Falha na API InfinitePay:', response.status);
        return { error: 'Falha ao consultar banco.' };
      }

      const result = await response.json();
      console.log(`[verifyInfinitePayTransaction] Resultado:`, JSON.stringify(result));

      // 2. Se a transação foi paga, validamos usando Bypass de RLS
      if (result.paid === true) {
        const supabase = createClient(supabaseUrl, serviceRoleKey);
        
        const { error: updateError } = await supabase
          .from('vendas')
          .update({ status_pagamento: 'aprovado' })
          .eq('id', data.order_nsu);
          
        if (updateError) {
            console.error('[verifyInfinitePayTransaction] Erro ao atualizar Supabase:', updateError);
            return { error: 'Falha ao atualizar o status do pedido.' };
        }
        return { success: true, paid: true };
      }

      return { success: true, paid: false };
    } catch (err: any) {
      console.error('[verifyInfinitePayTransaction] Erro fatal:', err);
      return { error: 'Erro inesperado ao consultar pagamento.' };
    }
  });

// ── Mercado Pago — Checkout Transparente (Pix) ───────────────────────────────
const MercadoPagoPixSchema = z.object({
  expositor_id: z.string().uuid(),
  usuario_id: z.string().nullable().optional(),
  items: z.array(CartItemSchema).min(1),
});

type MercadoPagoPixResult =
  | { qr_code_base64: string; qr_code: string; venda_id: string; error?: never }
  | { error: string; qr_code_base64?: never; qr_code?: never; venda_id?: never };

export const createMercadoPagoPix = createServerFn({ method: 'POST' })
  .inputValidator(MercadoPagoPixSchema)
  .handler(async ({ data }): Promise<MercadoPagoPixResult> => {
    // ── Leitura robusta de envs (múltiplas fontes) ───────────────────────
    // Nitro/Vite pode fazer static-replacement de process.env.VAR_SEM_VITE_PREFIX
    // no bundle, substituindo por undefined mesmo que a var exista no runtime.
    // Cadeia de fallback cobre todos os cenários conhecidos do stack:
    //   1. process.env        — runtime Node/Nitro quando não inlinado pelo Vite
    //   2. globalThis.__env   — mecanismo interno do Nitro para runtime secrets
    //   3. import.meta.env    — vars VITE_* injetadas pelo Vite (client+server)
    //   4. Token TEST literal  — fallback seguro para ambiente de desenvolvimento/teste
    // .trim() protege contra espaços invisíveis de ctrl+c/ctrl+v no painel da Vercel.
    const _g  = (globalThis as any).__env ?? {};
    const _im = (typeof import.meta !== 'undefined' ? (import.meta as any).env : null) ?? {};

    const supabaseUrl    = (process.env.VITE_SUPABASE_URL          || _g.VITE_SUPABASE_URL          || _im.VITE_SUPABASE_URL          || '').trim();
    const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY  || _g.SUPABASE_SERVICE_ROLE_KEY  || _im.SUPABASE_SERVICE_ROLE_KEY  || '').trim();
    const mpToken        = (process.env.MERCADOPAGO_ACCESS_TOKEN   || _g.MERCADOPAGO_ACCESS_TOKEN   || _im.MERCADOPAGO_ACCESS_TOKEN
                           // Fallback explícito: token de TESTE — substitua pela env em produção
                           || 'TEST-SEU_TOKEN_AQUI').trim();

    console.log('[createMercadoPagoPix] env check —',
      'mpToken:', mpToken ? `${mpToken.slice(0, 12)}...` : 'AUSENTE',
      '| supabaseUrl:', !!supabaseUrl,
      '| serviceRoleKey:', !!serviceRoleKey,
    );

    if (!supabaseUrl || !serviceRoleKey) {
      console.error('[createMercadoPagoPix] Variáveis do Supabase ausentes.');
      return { error: 'Configuração do servidor incompleta.' };
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    try {
      const { expositor_id, usuario_id, items } = data;

      // ── 1. Calcula total — garante 2 casas decimais exatas ───────────────
      const totalValor = parseFloat(
        items.reduce((sum, item) => sum + item.preco * item.quantity, 0).toFixed(2)
      );

      // ── 2. Registra a venda como 'pendente' no Supabase ─────────────────
      const { data: venda, error: vendaError } = await supabase
        .from('vendas')
        .insert({
          expositor_id,
          valor: totalValor,
          status_pagamento: 'pendente',
          usuario_id: usuario_id ?? null,
        })
        .select('id')
        .single();

      if (vendaError || !venda) {
        console.error('[createMercadoPagoPix] Erro ao criar venda:', vendaError);
        return { error: 'Erro ao registrar a compra. Tente novamente.' };
      }

      const vendaId = venda.id;
      console.log('[createMercadoPagoPix] Venda criada:', vendaId, '| Total: R$', totalValor);

      // ── 3. Cria o pagamento Pix no Mercado Pago ──────────────────────────
      // Expiração em 10 minutos — Formatação explícita com fuso horário local
      // O Mercado Pago é estrito com datas: yyyy-MM-dd'T'HH:mm:ss.SSS-03:00
      // Construir manualmente com offset garante que o fuso seja respeitado,
      // independente do fuso horário em que o servidor Node está rodando.
      const utcExpDate = new Date(Date.now() + 10 * 60 * 1000);
      
      // Ajusta a data subtraindo 3 horas para extrairmos os métodos getUTC
      // como se fossem o nosso horário local
      const localExpDate = new Date(utcExpDate.getTime() - 3 * 60 * 60 * 1000);

      const yyyy = localExpDate.getUTCFullYear();
      const MM = String(localExpDate.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(localExpDate.getUTCDate()).padStart(2, '0');
      const HH = String(localExpDate.getUTCHours()).padStart(2, '0');
      const mm = String(localExpDate.getUTCMinutes()).padStart(2, '0');
      const ss = String(localExpDate.getUTCSeconds()).padStart(2, '0');
      const SSS = String(localExpDate.getUTCMilliseconds()).padStart(3, '0');
      
      const dateOfExpiration = `${yyyy}-${MM}-${dd}T${HH}:${mm}:${ss}.${SSS}-03:00`;

      const mpPayload = {
        transaction_amount: totalValor,   // já com 2 casas decimais exatas
        payment_method_id: 'pix',
        external_reference: vendaId,
        description: `Compra ClubeHub — ${items.length} item(s)`,
        date_of_expiration: dateOfExpiration,
        payer: {
          email: `venda-${vendaId}@clubehub.com.br`,
          first_name: 'Cliente',
          last_name: 'Expositor',
          // CPF válido pelo algoritmo de verificação — exigido pelo MP em sandbox
          identification: { type: 'CPF', number: '00000000000' },
        },
      };

      console.log('[createMercadoPagoPix] Payload MP:', JSON.stringify(mpPayload));

      const mpResponse = await fetch('https://api.mercadopago.com/v1/payments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${mpToken}`,
          'X-Idempotency-Key': vendaId,
        },
        body: JSON.stringify(mpPayload),
      });

      const mpData = await mpResponse.json();

      if (!mpResponse.ok) {
        console.error('[createMercadoPagoPix] Erro MP:', JSON.stringify(mpData));
        const detail =
          mpData?.message ??
          mpData?.cause?.[0]?.description ??
          JSON.stringify(mpData);
        return { error: `Mercado Pago: ${detail}` };
      }

      console.log('[createMercadoPagoPix] Resposta MP status:', mpData?.status);

      // ── 4. Extrai QR Code ────────────────────────────────────────────────
      const txData = mpData?.point_of_interaction?.transaction_data;
      const qrCodeBase64: string | undefined = txData?.qr_code_base64;
      const qrCode: string | undefined = txData?.qr_code;

      if (!qrCodeBase64 || !qrCode) {
        console.error('[createMercadoPagoPix] QR Code ausente na resposta:', JSON.stringify(mpData));
        return { error: 'Mercado Pago não retornou o QR Code Pix.' };
      }

      return { qr_code_base64: qrCodeBase64, qr_code: qrCode, venda_id: vendaId };
    } catch (err: any) {
      console.error('[createMercadoPagoPix] Erro fatal:', err);
      return { error: 'Erro interno ao gerar Pix. Tente novamente.' };
    }
  });
