import { createAPIFileRoute } from '@tanstack/start/api';
import { createClient } from '@supabase/supabase-js';

// ── Supabase admin client (service role — pode fazer UPDATE sem RLS) ─────────
const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export const APIRoute = createAPIFileRoute('/api/webhooks/infinitepay')({
  POST: async ({ request }) => {
    try {
      const body = await request.json();

      // A InfinitePay envia o order_nsu no payload do webhook.
      // O campo exato pode variar conforme a versão da API — cobrimos os mais comuns.
      const orderId: string | undefined =
        body?.order_nsu ??
        body?.order?.nsu ??
        body?.nsu ??
        body?.transaction?.order_nsu;

      const paymentStatus: string | undefined =
        body?.status ??
        body?.payment_status ??
        body?.transaction?.status;

      console.log('[webhook/infinitepay] Recebido:', { orderId, paymentStatus, body });

      if (!orderId) {
        // Não temos o ID da venda — logar e retornar 200 para não reprocessar.
        console.warn('[webhook/infinitepay] order_nsu ausente no payload:', body);
        return new Response(JSON.stringify({ received: true, warning: 'order_nsu not found in payload' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // Só processa se o status indica pagamento aprovado.
      // A InfinitePay pode enviar 'approved', 'paid', 'succeeded' — normalizamos.
      const isApproved = ['approved', 'paid', 'succeeded', 'captured', 'authorized'].includes(
        (paymentStatus || '').toLowerCase()
      );

      if (!isApproved) {
        console.log('[webhook/infinitepay] Status não aprovado, ignorando:', paymentStatus);
        return new Response(JSON.stringify({ received: true, processed: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // ── Atualiza a venda para 'aprovado' ──────────────────────────────────
      // Isso aciona o Database Webhook do Supabase que dispara o relé do hardware.
      const { error } = await supabaseAdmin
        .from('vendas')
        .update({ status_pagamento: 'aprovado' })
        .eq('id', orderId);

      if (error) {
        console.error('[webhook/infinitepay] Erro ao atualizar venda:', error);
        // Retornamos 500 para que a InfinitePay retente o webhook
        return new Response(
          JSON.stringify({ error: 'Erro ao processar pagamento.' }),
          { status: 500, headers: { 'Content-Type': 'application/json' } }
        );
      }

      console.log('[webhook/infinitepay] Venda aprovada com sucesso:', orderId);
      return new Response(
        JSON.stringify({ received: true, processed: true, order_id: orderId }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    } catch (err: any) {
      console.error('[webhook/infinitepay] Erro inesperado:', err);
      // Retorna 200 para evitar reprocessamento infinito de payloads malformados
      return new Response(
        JSON.stringify({ received: true, error: 'Parse error' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
  },
});
