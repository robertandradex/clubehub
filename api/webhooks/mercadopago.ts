import { createClient } from '@supabase/supabase-js';

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const payload = await req.json();
    console.log('[MP Webhook] Recebido:', JSON.stringify(payload));

    // O MP envia events de diferentes tipos; só nos importa payment
    const action: string = payload?.action ?? payload?.type ?? '';
    const paymentId: string | undefined =
      payload?.data?.id?.toString() ??
      payload?.resource?.toString()?.split('/').pop();

    if (!paymentId || (!action.includes('payment'))) {
      console.log('[MP Webhook] Evento irrelevante, ignorando. action:', action);
      return new Response('OK', { status: 200 });
    }

    const mpToken =
      process.env.MERCADOPAGO_ACCESS_TOKEN ??
      'APP_USR-SEU_TOKEN_AQUI';

    // Consulta o status real do pagamento na API do MP
    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { 'Authorization': `Bearer ${mpToken}` },
    });

    if (!mpRes.ok) {
      console.error('[MP Webhook] Falha ao buscar pagamento:', mpRes.status);
      return new Response('OK', { status: 200 }); // Retorna 200 para MP parar de retentar
    }

    const payment = await mpRes.json();
    console.log('[MP Webhook] Status do pagamento:', payment?.status, '| external_reference:', payment?.external_reference);

    if (payment?.status !== 'approved') {
      return new Response('OK', { status: 200 });
    }

    // external_reference contém o UUID da nossa tabela vendas
    const vendaId: string | undefined = payment?.external_reference;
    if (!vendaId) {
      console.warn('[MP Webhook] external_reference ausente no pagamento.');
      return new Response('OK', { status: 200 });
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      console.error('[MP Webhook] Variáveis do Supabase ausentes.');
      return new Response('Erro de configuração', { status: 400 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const { error } = await supabase
      .from('vendas')
      .update({ status_pagamento: 'aprovado' })
      .eq('id', vendaId);

    if (error) {
      console.error('[MP Webhook] Erro ao atualizar Supabase:', JSON.stringify(error));
      // Retorna 200 para MP não retentar — erro de banco, não de payload
      return new Response('OK', { status: 200 });
    }

    console.log(`[MP Webhook] Venda ${vendaId} marcada como APROVADA!`);
    return new Response('OK', { status: 200 });

  } catch (err: any) {
    console.error('[MP Webhook] ERRO FATAL:', err);
    return new Response(JSON.stringify({ error: err.message }), { status: 400 });
  }
}

export const config = {
  runtime: 'edge',
};
