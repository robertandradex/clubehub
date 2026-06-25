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
      const { expositor_id, usuario_id, items } = data;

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
      // A origin vem do header da request atual (injeto via window em dev,
      // e via request context em prod). Como createServerFn não expõe o Request
      // diretamente, usamos a env ou uma variável de configuração pública.
      const origin =
        process.env.VITE_APP_URL ??
        process.env.NEXT_PUBLIC_SITE_URL ??
        'https://clubehub.vercel.app';

      const infinitePayPayload = {
        handle,
        items: items.flatMap((item) =>
          Array.from({ length: item.quantity }, () => ({
            name: item.nome,
            quantity: 1,
            unit_price: Math.round(item.preco * 100), // centavos
          })),
        ),
        order_nsu: venda.id,
        webhook_url: `${origin}/api/webhooks/infinitepay`,
        redirect_url: `${origin}/e/${expositor.device_id}?sucesso=true`,
      };

      const ipResponse = await fetch('https://api.checkout.infinitepay.io/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(infinitePayPayload),
      });

      if (!ipResponse.ok) {
        // Tenta extrair o motivo real de erro que a InfinitePay devolve no body
        let ipErrorDetail = `HTTP ${ipResponse.status}`;
        try {
          const errBody = await ipResponse.json();
          console.error('[checkout.server] InfinitePay error body:', errBody);
          // A InfinitePay pode usar diferentes campos para a mensagem de erro
          const detail =
            errBody?.message ??
            errBody?.error ??
            errBody?.description ??
            errBody?.errors?.[0]?.message ??
            errBody?.errors?.[0] ??
            JSON.stringify(errBody);
          ipErrorDetail = `${ipResponse.status} – ${detail}`;
        } catch {
          // Body não é JSON, usa texto puro
          const errText = await ipResponse.clone().text().catch(() => '');
          console.error('[checkout.server] InfinitePay error text:', ipResponse.status, errText);
          if (errText) ipErrorDetail = `${ipResponse.status} – ${errText.slice(0, 200)}`;
        }
        return {
          error: `Erro da InfinitePay: ${ipErrorDetail}`,
        };
      }

      const ipData = await ipResponse.json();
      const checkoutUrl =
        ipData?.url ?? ipData?.checkout_url ?? ipData?.link ?? '';

      if (!checkoutUrl) {
        console.error('[checkout.server] InfinitePay sem URL:', ipData);
        return { error: 'InfinitePay não retornou uma URL de pagamento válida.' };
      }

      return { checkout_url: checkoutUrl, order_id: venda.id };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[checkout.server] Erro inesperado:', message);
      return { error: 'Erro interno. Tente novamente em alguns instantes.' };
    }
  });
