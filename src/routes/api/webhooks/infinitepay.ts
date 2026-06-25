import { createAPIFileRoute } from '@tanstack/start/api';
import { createClient } from '@supabase/supabase-js';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Extrai o order_nsu do payload cobrindo todos os formatos documentados e observados. */
function extractOrderId(body: Record<string, unknown>): string | undefined {
  return (
    (body?.order_nsu as string | undefined) ??
    (body?.nsu as string | undefined) ??
    ((body?.order as Record<string, unknown>)?.nsu as string | undefined) ??
    ((body?.transaction as Record<string, unknown>)?.order_nsu as string | undefined) ??
    ((body?.transaction as Record<string, unknown>)?.nsu as string | undefined) ??
    ((body?.payment as Record<string, unknown>)?.order_nsu as string | undefined)
  );
}

/** Extrai o status de pagamento cobrindo as variações conhecidas da InfinitePay. */
function extractStatus(body: Record<string, unknown>): string {
  return (
    (body?.status as string) ??
    (body?.payment_status as string) ??
    ((body?.transaction as Record<string, unknown>)?.status as string) ??
    ((body?.payment as Record<string, unknown>)?.status as string) ??
    ''
  );
}

const APPROVED_STATUSES = new Set([
  'approved', 'paid', 'succeeded', 'captured',
  'authorized', 'complete', 'completed',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUUID(id: string): boolean {
  return UUID_REGEX.test(id);
}

// ── Route ─────────────────────────────────────────────────────────────────────

export const APIRoute = createAPIFileRoute('/api/webhooks/infinitepay')({
  POST: async ({ request }) => {
    try {
      // ── 1. Parse do payload ─────────────────────────────────────────────────
      let body: Record<string, unknown>;
      try {
        body = await request.json();
      } catch (parseError) {
        console.error('Webhook InfinitePay: payload não é JSON válido', parseError);
        // Retorna 200 para evitar loop de retentativas com payload corrompido
        return new Response(
          JSON.stringify({ received: true, error: 'invalid_json' }),
          { status: 200, headers: JSON_HEADERS },
        );
      }

      // ── 2. Log de rastreamento (visível no painel da Vercel) ────────────────
      console.log('Webhook InfinitePay Recebido:', JSON.stringify(body));

      // ── 3. Extração flexível dos campos críticos ────────────────────────────
      const orderId = extractOrderId(body);
      const rawStatus = extractStatus(body);
      const isApproved = APPROVED_STATUSES.has(rawStatus.toLowerCase());

      console.log('Webhook InfinitePay — order_nsu:', orderId, '| status:', rawStatus, '| aprovado:', isApproved);

      if (!orderId || !isValidUUID(orderId)) {
        console.warn(`Webhook InfinitePay: order_nsu inválido ou ausente no payload (recebido: ${orderId}). Ignorando.`);
        return new Response(
          JSON.stringify({ received: true, warning: 'invalid_or_missing_order_id_uuid' }),
          { status: 200, headers: JSON_HEADERS },
        );
      }

      if (!isApproved) {
        console.log('Webhook InfinitePay: status não aprovado, nada a fazer:', rawStatus);
        return new Response(
          JSON.stringify({ received: true, processed: false, status: rawStatus }),
          { status: 200, headers: JSON_HEADERS },
        );
      }

      // ── 4. Instancia o client com service role DENTRO do handler ────────────
      // CRÍTICO: process.env deve ser lido per-request (nunca em module scope)
      // em ambientes serverless/edge — valores no module scope podem ser undefined.
      const supabaseUrl = process.env.VITE_SUPABASE_URL;
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

      if (!supabaseUrl || !serviceRoleKey) {
        console.error('Erro no Update Supabase: variáveis de ambiente VITE_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausentes no runtime.');
        // Retorna 200 para não gerar loop — esse é um erro de config, não de payload
        return new Response(
          JSON.stringify({ received: true, error: 'server_config_missing' }),
          { status: 200, headers: JSON_HEADERS },
        );
      }

      // Instancia com service_role → bypassa RLS completamente
      const supabase = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false },
      });

      // ── 5. UPDATE na tabela vendas → aciona Database Webhook → relé do hardware
      const { error } = await supabase
        .from('vendas')
        .update({ status_pagamento: 'aprovado' })
        .eq('id', orderId);

      if (error) {
        // Log detalhado para o painel da Vercel
        console.error('Erro no Update Supabase:', JSON.stringify(error));
        // Retorna 200 (não 500) para que a InfinitePay NÃO retente em loop
        return new Response(
          JSON.stringify({ received: true, processed: false, error: 'supabase_update_failed' }),
          { status: 200, headers: JSON_HEADERS },
        );
      }

      console.log('Webhook InfinitePay: venda aprovada com sucesso. order_id:', orderId);
      return new Response(
        JSON.stringify({ received: true, processed: true, order_id: orderId }),
        { status: 200, headers: JSON_HEADERS },
      );
    } catch (fatalError: any) {
      console.error("ERRO FATAL NO WEBHOOK:", fatalError);
      return new Response(
        JSON.stringify({ error: fatalError.message || 'Unknown fatal error' }),
        { status: 400, headers: JSON_HEADERS }
      );
    }
  },
});
