import { createClient } from '@supabase/supabase-js'

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (!supabaseUrl || !supabaseKey) {
      console.error("Faltam chaves do Supabase no ambiente.");
      return new Response("Erro de configuração", { status: 400 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const payload = await req.json();
    console.log("Payload bruto:", JSON.stringify(payload));

    const orderId = payload.order_nsu || payload.transaction?.order_nsu;
    if (!orderId) {
      console.warn("Nenhum order_nsu encontrado no payload.");
      return new Response("OK", { status: 200 }); // Retorna 200 para a InfinitePay parar de insistir
    }

    const { error } = await supabase
      .from('vendas')
      .update({ status_pagamento: 'aprovado' })
      .eq('id', orderId);

    if (error) {
      console.error("Erro no Supabase:", error);
      return new Response(JSON.stringify({ error: error.message }), { status: 400 });
    }

    console.log(`Venda ${orderId} aprovada com sucesso!`);
    return new Response("OK", { status: 200 });

  } catch (error: any) {
    console.error("FATAL ERROR:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 400 });
  }
}

export const config = {
  runtime: 'edge', // ou 'nodejs', o que preferir, mas edge é mais rápido e isolado
};
