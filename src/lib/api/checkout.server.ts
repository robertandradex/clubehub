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

