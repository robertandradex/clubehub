import { createAPIFileRoute } from '@tanstack/start/api';
import { createClient } from '@supabase/supabase-js';

// ── Supabase admin client (uses service role key — server-side only) ─────────
const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface CartItem {
  id: string;
  nome: string;
  preco: number;
  quantity: number;
}

interface CheckoutPayload {
  expositor_id: string;
  items: CartItem[];
  usuario_id?: string | null;
}

export const APIRoute = createAPIFileRoute('/api/checkout')({
  POST: async ({ request }) => {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'application/json',
    };

    try {
      const body: CheckoutPayload = await request.json();
      const { expositor_id, items, usuario_id } = body;

      // ── Validação básica ──────────────────────────────────────────────────
      if (!expositor_id || !items || items.length === 0) {
        return new Response(
          JSON.stringify({ error: 'Payload inválido. expositor_id e items são obrigatórios.' }),
          { status: 400, headers: corsHeaders }
        );
      }

      // ── 1. Busca o device_id e a handle do expositor ──────────────────────
      const { data: expositor, error: expError } = await supabaseAdmin
        .from('expositores')
        .select('device_id')
        .eq('id', expositor_id)
        .single();

      if (expError || !expositor) {
        return new Response(
          JSON.stringify({ error: 'Expositor não encontrado.' }),
          { status: 404, headers: corsHeaders }
        );
      }

      const { data: configData, error: configError } = await supabaseAdmin
        .from('expositor_config')
        .select('infinitepay_handle')
        .eq('expositor_id', expositor_id)
        .single();

      const handle = configData?.infinitepay_handle?.trim();

      if (!handle) {
        return new Response(
          JSON.stringify({
            error: 'Expositor não configurado para receber pagamentos. O administrador precisa informar a InfiniteTag nas Configurações > Integrações.'
          }),
          { status: 422, headers: corsHeaders }
        );
      }

      // ── 2. Calcula o valor total e cria a venda (status 'pendente') ───────
      const totalValor = items.reduce((sum, item) => sum + item.preco * item.quantity, 0);

      const { data: venda, error: vendaError } = await supabaseAdmin
        .from('vendas')
        .insert({
          expositor_id,
          valor: totalValor,
          status_pagamento: 'pendente',
          usuario_id: usuario_id || null,
          // produto_id deixado como null — esta é uma venda de múltiplos itens
        })
        .select('id')
        .single();

      if (vendaError || !venda) {
        console.error('[checkout] Erro ao registrar venda:', vendaError);
        return new Response(
          JSON.stringify({ error: 'Erro ao registrar a venda. Tente novamente.' }),
          { status: 500, headers: corsHeaders }
        );
      }

      const orderId = venda.id;
      const origin = new URL(request.url).origin;

      // ── 3. Monta o payload para a InfinitePay ─────────────────────────────
      const infinitePayPayload = {
        handle,
        items: items.flatMap((item) =>
          Array.from({ length: item.quantity }, () => ({
            name: item.nome,
            quantity: 1,
            unit_price: Math.round(item.preco * 100), // centavos
          }))
        ),
        order_nsu: orderId,
        webhook_url: `${origin}/api/webhooks/infinitepay`,
        redirect_url: `${origin}/e/${expositor.device_id}?sucesso=true`,
      };

      // ── 4. Chama a API da InfinitePay ─────────────────────────────────────
      const ipResponse = await fetch('https://api.checkout.infinitepay.io/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(infinitePayPayload),
      });

      if (!ipResponse.ok) {
        const errorBody = await ipResponse.text();
        console.error('[checkout] InfinitePay error:', ipResponse.status, errorBody);
        return new Response(
          JSON.stringify({ error: `Erro ao criar link de pagamento (${ipResponse.status}). Tente novamente.` }),
          { status: 502, headers: corsHeaders }
        );
      }

      const ipData = await ipResponse.json();
      const checkoutUrl = ipData?.url || ipData?.checkout_url || ipData?.link;

      if (!checkoutUrl) {
        console.error('[checkout] InfinitePay não retornou URL:', ipData);
        return new Response(
          JSON.stringify({ error: 'InfinitePay não retornou uma URL de pagamento válida.' }),
          { status: 502, headers: corsHeaders }
        );
      }

      // ── 5. Retorna a URL para o frontend redirecionar ─────────────────────
      return new Response(
        JSON.stringify({ checkout_url: checkoutUrl, order_id: orderId }),
        { status: 200, headers: corsHeaders }
      );

    } catch (err: any) {
      console.error('[checkout] Erro inesperado:', err);
      return new Response(
        JSON.stringify({ error: 'Erro interno do servidor.' }),
        { status: 500, headers: corsHeaders }
      );
    }
  },

  // OPTIONS: CORS preflight
  OPTIONS: async () =>
    new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    }),
});
