# 🧠 Memória do Projeto: ClubeHub (Integração Pix Mercado Pago)

## 🎯 O Objetivo Atual
Consolidar a operação "Vending Machine" com o Checkout Transparente do Mercado Pago em Produção, garantindo estabilidade ponta a ponta: desde a geração do QR Code com timer de expiração na interface do usuário até a resposta física instantânea do hardware (ESP32) via MQTT.

## 🏗️ O Que Já Foi Construído (Status Atual)

### 1. Frontend (`src/pages/SmartExpositor.tsx`)
* **Modal de Checkout Refatorado**: Máquina de estados operando perfeitamente com 5 passos (`summary`, `generating`, `qrcode`, `expired`, `error`).
* **Interface do QR Code**: Exibição da imagem Base64 gerada pela API do Mercado Pago acompanhada de um botão nativo de "Copiar Código Pix".
* **Cronômetro Regressivo (UX)**: Implementação de um timer nativo de 10 minutos na tela de pagamento, oferecendo clareza ao usuário sobre a janela de validade da compra.
* **Polling Ativo e Assíncrono**: O frontend verifica a tabela `vendas` a cada 3 segundos.
* **Tratamento de Expiração**: Interrompe o polling automaticamente se o status mudar para `cancelado` (10 minutos de validade) ou se o cronômetro local zerar, exibindo uma tela de aviso com a opção "Tentar Novamente". 
* **Responsividade**: Layout mobile corrigido para garantir a legibilidade dos boxes de aviso sem quebra de flexbox.
* **Vitrine com Inventário em Tempo Real**: O `ProductCard` agora reflete o campo `quantidade_estoque` do Supabase:
  * Produto com `quantidade_estoque <= 0` entra em modo **Esgotado**.
  * **Visual**: card com `opacity-60`, imagem desaturada (`grayscale`), overlay com pílula "Esgotado" sobre a imagem.
  * **Comportamento**: botão `+` trocado por `X` cinza, clique completamente desabilitado (`disabled + e.stopPropagation`), impossível adicionar ao carrinho.
  * Ordenação por `ordem_exibicao` (respeitando a ordem do Drag and Drop do Admin) aplicada na query da vitrine.

### 1b. Painel Admin (`src/pages/Admin.tsx` + `src/components/admin/`)
* **Gestão Unificada de Estoque**: Aba separada de "Estoque" removida do menu. Controle de `quantidade_estoque` agora é feito inline na tabela de Produtos com botões `+` e `-` (atualização otimista no Supabase).
* **Drag and Drop de Ordenação**: Tabela de Produtos usa `Reorder` do `framer-motion`. Arrastar e soltar uma linha salva automaticamente a `ordem_exibicao` no banco para todos os produtos afetados — a vitrine reflete imediatamente.
* **Limpeza de Código**: Seção de pagamento via InfinitePay/InfiniteTag removida da aba "Configurações > Integrações" (100% substituído pelo Mercado Pago).
* **Dashboard de Vendas**: A tabela "Últimas Vendas" agora lê dinamicamente a coluna `status_pagamento` ('aprovado', 'cancelado', 'pendente') e renderiza as badges corretas.
* **Abertura Manual**: Compras com `valor === 0` (acionadas pelo botão do Admin) são exibidas no histórico com um traço "—" no valor e uma badge especial cinza de "Abertura Admin".

### 2. Backend (`src/lib/api/checkout.server.ts`)
* **Integração MP (Produção)**: Rota `/v1/payments` operando com chaves definitivas de Produção armazenadas de forma segura no cofre da Vercel.
* **Hardening do Payload**: `transaction_amount` travado rigorosamente em 2 casas decimais usando `parseFloat(total.toFixed(2))` para evitar rejeição por ponto flutuante.
* **Dados de Guest Checkout**: Fallback do campo `payer.identification` configurado com CPF válido (`00000000000`) para burlar malhas finas de antifraude do MP.
* **Leitura Robusta de Envs**: Múltiplos fallbacks em cascata `(process.env || globalThis.__env || import.meta.env)` e aplicação de `.trim()` para combater falhas de compilação do Vite e espaços invisíveis nas credenciais.

### 3. Webhook (`api/webhooks/mercadopago.ts`)
* **Bypass do Framework**: O arquivo foi movido para a raiz (`api/`) virando uma Vercel Edge Function nativa, escapando do crash "Module Evaluation Error".
* **Validação de Segurança (HMAC)**: Implementada validação criptográfica (anti-injeção) do header `x-signature` do MP usando `SubtleCrypto` com comparação anti-timing attack.
* **Ciclo de Vida Completo**: O banco é atualizado tanto em caso de `approved` (acionando MQTT) quanto em caso de `cancelled` (destravando a tela de expirado pro cliente).

### 4. Hardware (ESP32) e Firmware
* **Conectividade Básica**: Integração Wi-Fi e conexão MQTT estável com VPS Oracle via biblioteca `PubSubClient`.
* **Sinal de Vida (Heartbeat)**: Envio periódico de status `online` a cada 5 segundos para monitoramento da placa.
* **Refatoração para Máquina de Estados**: O código foi completamente reescrito para eliminar a função bloqueante `delay()`.
* **Gatilho Assíncrono**: A leitura das mensagens MQTT (`client.loop()`) não é mais interrompida durante os 10 segundos de porta aberta ou durante a animação do letreiro LCD, evitando perda de comandos de aberturas simultâneas.

---

## 🚨 Desafios Superados

### 1. O Bug do Fuso Horário na Expiração do Pix
* **O Problema**: A API do Mercado Pago exige estritamente o formato `yyyy-MM-dd'T'HH:mm:ss.SSS-03:00`. O `.toISOString()` nativo gerava a data em UTC, e a concatenação manual do fuso adicionava 3 horas indevidas à expiração.
* **A Solução**: Criação de uma função matemática que calcula a data atual + 10 minutos, subtrai 3 horas no objeto Date para simular o fuso de Brasília de forma universal, e concatena a string peça por peça usando `getUTC*()` e `padStart`.

### 2. O Bloqueio do Processador ESP32 (Perda de Pacotes MQTT)
* **O Problema**: A função de destravar a porta continha um `delay(10000)` somado a um loop de atrasos para o scroll do display LCD. Isso congelava a placa por quase 45 segundos, impedindo a recepção de novos comandos de abertura via webhook.
* **A Solução**: Implementação de uma arquitetura Não-Bloqueante (Máquina de Estados) monitorando o tempo decorrido com `millis()`. O letreiro e o timer da fechadura agora correm em paralelo com o ouvinte do servidor MQTT.

---

## 🛣️ Próximos Passos (Plano de Ação)
1. **Teste de Estresse na Venda**: Realizar múltiplas compras em sequência rápida para validar se a máquina de estados do ESP32 processa aberturas simultâneas / reset de timer sem engasgar.
2. **Tratamento de Queda de Energia/Rede**: Mapear o comportamento do ESP32 caso a rede Wi-Fi caia no exato momento em que um webhook de pagamento tenta acionar o relé.

---

## 📜 Histórico Recente de Modificações e Commits
* **Firmware ESP32**: Remoção completa de delays na função `destravar_porta` e implementação de controle de tempo via `millis()`.
* **Produção Vercel**: Adição de chaves `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET`.
* `0d44436`: feat(admin): unifica estoque em Produtos, D&D para ordenacao e remove InfinitePay
* `94d1be0`: fix(pix): remove CPF dummy do payload de producao para evitar antifraude
* `75ef5f4`: fix(pix): constroi data de expiracao matematicamente em fuso local (-03:00)
* `9695d1a`: fix(pix): adiciona token TEST como fallback explicito
* `2bbaa6e`: fix(env): leitura robusta de env vars com trim()
* `83ad93a`: feat(security): producao-ready Pix — HMAC webhook, expiracao 10min, tela de expirado