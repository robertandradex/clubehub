# ClubeHub

Plataforma full-stack e IoT para **pontos de venda autônomos (Smart Vending Machines)**. Transforma geladeiras, armários ou expositores físicos com fechadura elétrica em pontos de venda controlados pelo celular — com vitrine por QR Code, pagamento via **Pix (Mercado Pago)**, validação criptográfica de webhooks e destravamento automático da porta via **ESP32**.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![TanStack Start](https://img.shields.io/badge/TanStack_Start-SSR-FF4154)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%26_Auth-3ECF8E?logo=supabase&logoColor=white)
![Vercel Edge](https://img.shields.io/badge/Vercel-Edge_Functions-000000?logo=vercel&logoColor=white)

---

## Visão Geral

Máquinas de vending tradicionais exigem aluguel mensal elevado e hardware proprietário. O **ClubeHub** desacopla a inteligência do móvel físico: qualquer expositor equipado com um microcontrolador **ESP32** e fechadura elétrica recebe um QR Code único (`/e/<device_id>`). O cliente escaneia, monta o carrinho, paga via Pix no próprio navegador e, assim que o pagamento é confirmado no backend, a porta é liberada automaticamente.

---

## Modo Demonstração (Sem Necessidade de Banco Externo)

A aplicação possui uma camada de demonstração persistida em `localStorage` ([`src/lib/demoData.ts`](src/lib/demoData.ts) e [`src/lib/demoSupabase.ts`](src/lib/demoSupabase.ts)), permitindo testar todas as telas imediatamente sem configurar um projeto Supabase:

### Contas do Painel (`/login` → `/admin`)

| Conta | Senha | Perfil (RBAC) | Escopo |
| --- | --- | --- | --- |
| `franqueado1@gmail.com` | `123456` | `superadmin` (Matriz) | Acesso completo: visão geral, seletor de máquinas, Produtos, Configurações, Associados, Máquinas e Sócios |
| `franqueado2@gmail.com` | `123456` | `admin` (Franqueado) | Acesso travado à unidade **Expositor 02 — Condomínio Parque Verde** (`exp002`) |

### Vitrines de Demonstração
- `/e/exp001` — **FitLife Smart Store** (Academia FitLife)
- `/e/exp002` — **Mini Mercado Parque Verde** (Condomínio Parque Verde)

No modo demonstração, todas as ações são interativas (controle inline de estoque, drag-and-drop de ordenação, gestão de associados/convites, QR Code PDV, abertura remota e simulação de pagamento Pix na vitrine).

---

## Arquitetura do Fluxo de Pagamento e Destravamento

```mermaid
flowchart LR
    A["Cliente (QR Code /e/:expId)"] --> B["Vitrine React + TanStack Start"]
    B -->|"createMercadoPagoPix (Server Fn)"| C["API Mercado Pago (/v1/payments)"]
    C -->|"QR Code Base64 + Copia e Cola"| B
    C -->|"Webhook POST + x-signature"| D["Vercel Edge Function (/api/webhooks/mercadopago)"]
    D -->|"Validação HMAC SHA-256"| D
    D -->|"Atualiza status na tabela vendas"| E["Supabase (PostgreSQL)"]
    B -.->|"Polling a cada 3s"| E
    E -->|"Pagamento aprovado"| F["ESP32 (Máquina de Estados)"]
    F -->|"Aciona relé"| G["Fechadura Elétrica Liberada"]
```

### Destaques Técnicos
- **Validação HMAC SHA-256 em Edge Runtime:** o webhook [`api/webhooks/mercadopago.ts`](api/webhooks/mercadopago.ts) verifica o header `x-signature` do Mercado Pago usando `SubtleCrypto` com comparação em tempo constante (proteção contra timing attacks e injeção de eventos).
- **Expiração determinística de Pix em fuso horário local (`-03:00`):** cálculo explícito de data/hora de expiração em [`src/lib/api/checkout.ts`](src/lib/api/checkout.ts) para conformidade com o formato exigido pela API do Mercado Pago, sincronizado com cronômetro regressivo de 10 minutos e polling assíncrono na interface.
- **RBAC multi-máquina no Painel Admin:** separação de permissões (`superadmin`, `admin` local/franqueado e `cliente`), travando automaticamente o contexto de consultas e ações ao expositor vinculado ao administrador local.
- **Integração Hardware não-bloqueante:** o firmware ESP32 opera com máquina de estados via `millis()` e consulta HTTP ao servidor a cada 1 segundo, evitando perda de comandos durante a janela de porta aberta.

---

## Principais Funcionalidades

### Vitrine do Expositor (`/e/$expId`)
- Interface mobile-first com catálogo em tempo real, seção de destaques e detalhes do produto em bottom sheet.
- Controle de estoque em tempo real (produtos com `quantidade_estoque <= 0` exibem estado **Esgotado** e bloqueiam adição ao carrinho).
- Regras configuráveis por máquina: compra sem login, login obrigatório ou acesso exclusivo para associados com tabela de preço diferenciada.
- Checkout Transparente Pix com máquina de estados (`summary`, `generating`, `qrcode`, `expired`, `error`), botão "Copiar código Pix", timer regressivo e tela de confirmação automática.

### Painel Administrativo (`/admin`)
- **Dashboard:** faturamento, total de vendas, máquinas ativas, últimas movimentações com status dinâmico (`aprovado`, `pendente`, `cancelado`, abertura manual) e histórico completo filtrável.
- **Produtos & Estoque:** CRUD completo, controle inline de estoque (`+`/`-`) com atualização otimista e reordenação por **Drag and Drop** (`framer-motion`) refletida diretamente na vitrine.
- **Máquinas & QR Code PDV:** cadastro de expositores (`device_id`), abertura remota e geração de QR Code para download em PNG ou impressão pronta para PDV em layout **A4 + A5 com guias de corte** ([`src/lib/qrPrint.ts`](src/lib/qrPrint.ts)).
- **Associados, Convites e Sócios:** gestão de códigos de convite com validade, membros do clube de benefícios e vínculo de administradores por máquina.

### Área do Cliente (`/profile`)
- Gestão de perfil, alteração de senha, resgate de código de convite para o clube de benefícios e histórico de pedidos.

---

## Stack Tecnológica

| Camada | Tecnologias |
| --- | --- |
| **Frontend** | React 19, TypeScript, Tailwind CSS v4, Radix UI, Framer Motion, Lucide Icons |
| **Roteamento & SSR** | TanStack Start, TanStack Router (file-based), TanStack Query, Vite 7, Nitro |
| **Estado & Formulários** | Zustand, React Hook Form, Zod |
| **Backend & Banco** | Supabase (PostgreSQL, Auth, Storage), TanStack Server Functions, Vercel Edge Functions |
| **Pagamentos** | API Pix do Mercado Pago (Checkout Transparente + Webhooks HMAC) |
| **IoT / Hardware** | ESP32 + HTTP/Telegram (integração com fechadura elétrica) |

---

## Estrutura do Projeto

```text
clubehub/
├── api/
│   └── webhooks/
│       ├── mercadopago.ts        # Edge Function: validação HMAC + atualização de vendas
│       └── infinitepay.ts        # Webhook legado
├── firmware/                     # Código do ESP32 e lista de peças do expositor
│   ├── README.md                 # Lista de peças, ligações e configuração
│   └── esp32_clubhub/
│       └── esp32_clubhub.ino     # Sketch do ESP32 (Wi-Fi, Telegram, consulta ao servidor)
├── public/                       # Assets públicos (favicon, imagem OG)
├── src/
│   ├── components/
│   │   ├── admin/                # Módulos do painel (Produtos, Máquinas, Config, Associados, Sócios)
│   │   └── ui/                   # Primitivos de interface (Radix UI + Tailwind)
│   ├── hooks/                    # Hooks utilitários
│   ├── lib/
│   │   ├── api/
│   │   │   └── checkout.ts       # Server Functions de criação de Pix e verificação
│   │   ├── qrPrint.ts            # Gerador de layout de impressão PDV (A4/A5)
│   │   ├── supabase.ts           # Cliente Supabase
│   │   └── utils.ts
│   ├── pages/                    # LandingPage, SmartExpositor, Admin, Login, Profile
│   ├── routes/                   # Rotas file-based do TanStack Router
│   ├── store/                    # Stores Zustand (carrinho e contexto admin)
│   ├── router.tsx
│   └── server.ts                 # Entrypoint SSR com tratamento de erros
├── .env.example
├── package.json
└── vite.config.ts
```

---

## Rotas da Aplicação

| Rota | Descrição |
| --- | --- |
| `/` | Landing page institucional |
| `/e/$expId` | Vitrine pública de um expositor específico (identificado pelo `device_id`) |
| `/admin` | Painel administrativo protegido por autenticação e RBAC |
| `/login` | Tela de autenticação da equipe administrativa |
| `/profile` | Área do cliente (dados pessoais, clube de benefícios e pedidos) |
| `/api/webhooks/mercadopago` | Endpoint Edge para notificações de pagamento do Mercado Pago |

---

## Executando Localmente

### Pré-requisitos
- Node.js 20+
- Projeto configurado no [Supabase](https://supabase.com)
- Credenciais da API do [Mercado Pago](https://www.mercadopago.com.br/developers)

### Passos

```bash
# 1. Clone o repositório
git clone https://github.com/robertandradex/clubehub.git
cd clubehub

# 2. Instale as dependências
npm install

# 3. Configure as variáveis de ambiente
cp .env.example .env
# Preencha o .env com as credenciais do Supabase e Mercado Pago

# 4. Inicie o servidor de desenvolvimento
npm run dev
```

A aplicação ficará disponível em `http://localhost:8080`.

### Scripts Disponíveis

| Comando | Ação |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento (Vite + TanStack Start) |
| `npm run build` | Gera o build de produção (Nitro + SSR) |
| `npm run preview` | Pré-visualiza o build de produção localmente |
| `npm run typecheck` | Executa verificação de tipos TypeScript (`tsc --noEmit`) |
| `npm run lint` | Executa análise estática com ESLint |
| `npm run format` | Formata o código com Prettier |

### Variáveis de Ambiente

| Variável | Obrigatória | Descrição |
| --- | :---: | --- |
| `VITE_SUPABASE_URL` | Sim | URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Sim | Chave pública (`anon`) do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Sim | Chave `service_role` usada nas Server Functions e Webhooks |
| `MERCADOPAGO_ACCESS_TOKEN` | Sim | Token de acesso da API do Mercado Pago (Pix) |
| `MERCADOPAGO_WEBHOOK_SECRET` | Recomendada | Segredo usado para validação HMAC SHA-256 do webhook |
| `VITE_APP_URL` | Opcional | URL base da aplicação em produção (padrão: `https://clubehub.vercel.app`) |
