import { createClient } from '@supabase/supabase-js';

// ── Validação HMAC da assinatura do Mercado Pago ─────────────────────────────
// Documentação: https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks
// Formato do x-signature: "ts=<timestamp>,v1=<hmac_hex>"
async function verifyMPSignature(req: Request, rawBody: string): Promise<boolean> {
  const secret = (process.env.MERCADOPAGO_WEBHOOK_SECRET || '').trim();

  // Se o secret não está configurado, loga aviso mas não bloqueia
  // (permite ativar gradualmente em produção)
  if (!secret) {
    console.warn('[MP Webhook] MERCADOPAGO_WEBHOOK_SECRET não configurado — validação de assinatura IGNORADA.');
    return true;
  }

  const xSignature = req.headers.get('x-signature') ?? '';
  const xRequestId  = req.headers.get('x-request-id') ?? '';

  // Extrai ts= e v1= do header
  const parts = Object.fromEntries(
    xSignature.split(',').map(part => {
      const [k, v] = part.split('=');
      return [k?.trim(), v?.trim()];
    })
  );

  const ts = parts['ts'];
  const v1 = parts['v1'];

  if (!ts || !v1) {
    console.warn('[MP Webhook] Header x-signature malformado:', xSignature);
    return false;
  }

  // O MP pede: "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
  // O data.id vem do body — extrai sem parsear JSON completo
  let dataId = '';
  try {
    const parsed = JSON.parse(rawBody);
    dataId = parsed?.data?.id?.toString() ?? '';
  } catch { /* ignora */ }

  const template = `id:${dataId};request-id:${xRequestId};ts:${ts};`;

  // SubtleCrypto está disponível em Edge Runtime
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signatureBuffer = await crypto.subtle.sign('HMAC', keyMaterial, encoder.encode(template));
  const computedHex = Array.from(new Uint8Array(signatureBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  // Comparação de tempo constante (evita timing attacks)
  if (computedHex.length !== v1.length) return false;
  let diff = 0;
  for (let i = 0; i < computedHex.length; i++) {
    diff |= computedHex.charCodeAt(i) ^ v1.charCodeAt(i);
  }
  const valid = diff === 0;
  if (!valid) {
    console.error('[MP Webhook] Assinatura INVÁLIDA! Possível tentativa de injeção.');
    console.error('[MP Webhook] Esperado:', computedHex, '| Recebido:', v1);
  }
  return valid;
}

// ── Handler principal ─────────────────────────────────────────────────────────
export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  // Lê o body bruto UMA vez (streams não podem ser relidos)
  const rawBody = await req.text();

  try {
    // ── 1. Valida assinatura HMAC ─────────────────────────────────────────
    const signatureOk = await verifyMPSignature(req, rawBody);
    if (!signatureOk) {
      return new Response('Unauthorized', { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    console.log('[MP Webhook] Recebido:', JSON.stringify(payload));

    // ── 2. Filtra apenas eventos de pagamento ─────────────────────────────
    const action: string = payload?.action ?? payload?.type ?? '';
    const paymentId: string | undefined =
      payload?.data?.id?.toString() ??
      payload?.resource?.toString()?.split('/').pop();

    if (!paymentId || !action.includes('payment')) {
      console.log('[MP Webhook] Evento irrelevante, ignorando. action:', action);
      return new Response('OK', { status: 200 });
    }

    // ── 3. Leitura robusta do Token (com logs de debug e fallback) ─────────
    const _g = (globalThis as any).__env ?? {};
    const _im = (typeof import.meta !== 'undefined' ? (import.meta as any).env : null) ?? {};

    const rawEnvToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    const globalToken = _g.MERCADOPAGO_ACCESS_TOKEN;
    const metaToken   = _im.MERCADOPAGO_ACCESS_TOKEN;
    const fallbackTestToken = 'TEST-SEU_TOKEN_AQUI';

    const mpToken = (rawEnvToken || globalToken || metaToken || fallbackTestToken).trim();

    console.log('[MP Webhook] Resolvendo Token de Acesso. Fontes:', {
      process_env: rawEnvToken ? `${rawEnvToken.slice(0, 12)}...` : 'AUSENTE',
      globalThis: globalToken ? `${globalToken.slice(0, 12)}...` : 'AUSENTE',
      import_meta: metaToken ? `${metaToken.slice(0, 12)}...` : 'AUSENTE',
      token_final_usado: mpToken ? `${mpToken.slice(0, 12)}...` : 'VAZIO'
    });

    if (!mpToken) {
      console.error('[MP Webhook] MERCADOPAGO_ACCESS_TOKEN não configurado em nenhuma fonte de ambiente.');
      return new Response('Configuração incompleta', { status: 500 });
    }

    // ── 4. Consulta o status real do pagamento na API do MP ───────────────
    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { 'Authorization': `Bearer ${mpToken}` },
    });

    if (!mpRes.ok) {
      console.error('[MP Webhook] Falha ao buscar pagamento:', mpRes.status);
      return new Response('OK', { status: 200 }); // 200 para MP não retentar
    }

    const payment = await mpRes.json();
    const mpStatus: string = payment?.status ?? '';
    const vendaId: string | undefined = payment?.external_reference;

    console.log(
      '[MP Webhook] PaymentID:', paymentId,
      '| Status MP:', mpStatus,
      '| VendaID:', vendaId
    );

    if (!vendaId) {
      console.warn('[MP Webhook] external_reference ausente no pagamento.');
      return new Response('OK', { status: 200 });
    }

    // ── 5. Só nos importa approved e cancelled ────────────────────────────
    if (mpStatus !== 'approved' && mpStatus !== 'cancelled') {
      console.log('[MP Webhook] Status irrelevante:', mpStatus, '— ignorando.');
      return new Response('OK', { status: 200 });
    }

    const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
    const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

    if (!supabaseUrl || !supabaseKey) {
      console.error('[MP Webhook] Variáveis do Supabase ausentes.');
      return new Response('Erro de configuração', { status: 400 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // ── 6. Atualiza o status da venda e salva o payload completo do MP ───
    const novoStatus = mpStatus === 'approved' ? 'aprovado' : 'cancelado';

    const { error } = await supabase
      .from('vendas')
      .update({
        status_pagamento: novoStatus,
        dados_mp: payment,          // JSON completo da API MP (inclui nome do pagador, CPF, chave Pix, etc.)
      })
      .eq('id', vendaId);

    if (error) {
      console.error('[MP Webhook] Erro ao atualizar Supabase:', JSON.stringify(error));
      return new Response('OK', { status: 200 }); // Banco falhou, mas retorna 200 ao MP
    }

    console.log(`[MP Webhook] Venda ${vendaId} → ${novoStatus.toUpperCase()}!`);
    return new Response('OK', { status: 200 });

  } catch (err: any) {
    console.error('[MP Webhook] ERRO FATAL:', err);
    return new Response(JSON.stringify({ error: err.message }), { status: 400 });
  }
}

export const config = {
  runtime: 'edge',
};
