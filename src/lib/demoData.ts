export interface DemoAccount {
  id: string;
  email: string;
  password: string;
  nome: string;
  telefone: string;
  role: 'superadmin' | 'admin' | 'cliente';
  expositor_id: string | null;
  label: string;
  description: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'franqueado1@gmail.com',
    password: '123456',
    nome: 'Carlos Andrade',
    telefone: '61999112233',
    role: 'superadmin',
    expositor_id: null,
    label: 'Superadmin · Visão Matriz',
    description: 'Acesso total: todas as máquinas, sócios, produtos, configurações e vendas.',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'franqueado2@gmail.com',
    password: '123456',
    nome: 'Mariana Souza',
    telefone: '61998445566',
    role: 'admin',
    expositor_id: 'a0000002-0000-4000-8000-000000000002',
    label: 'Franqueado · Unidade 02',
    description: 'RBAC restrito à máquina Condomínio Parque Verde (exp002).',
  },
];

export const EXP_01_ID = 'a0000001-0000-4000-8000-000000000001';
export const EXP_02_ID = 'a0000002-0000-4000-8000-000000000002';
export const EXP_03_ID = 'a0000003-0000-4000-8000-000000000003';

function createProductSvg(label: string, accent: string, bgFrom: string, bgTo: string, icon: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bgFrom}"/>
        <stop offset="100%" stop-color="${bgTo}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="320" rx="28" fill="url(#g)"/>
    <circle cx="160" cy="134" r="64" fill="${accent}" fill-opacity="0.16"/>
    <text x="160" y="152" text-anchor="middle" font-size="68">${icon}</text>
    <rect x="40" y="228" width="240" height="40" rx="12" fill="#ffffff" fill-opacity="0.9"/>
    <text x="160" y="254" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="17" font-weight="700" fill="#1e293b">${label}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const daysAgo = (days: number, hoursOffset = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(d.getHours() - hoursOffset);
  return d.toISOString();
};

const daysFromNow = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
};

export interface DemoDatabase {
  expositores: any[];
  profiles: any[];
  categorias: any[];
  produtos: any[];
  vendas: any[];
  expositor_config: any[];
  associados: any[];
  convites: any[];
}

export function createInitialDemoDb(): DemoDatabase {
  return {
    expositores: [
      {
        id: EXP_01_ID,
        nome: 'Expositor 01 — Academia FitLife',
        device_id: 'exp001',
        status: 'ativo',
        localizacao: 'Academia FitLife · Asa Sul, Brasília',
        responsavel: 'Carlos Andrade',
        observacoes: 'Geladeira inteligente na recepção principal. Reposição seg/qua/sex.',
        created_at: daysAgo(90),
      },
      {
        id: EXP_02_ID,
        nome: 'Expositor 02 — Condomínio Parque Verde',
        device_id: 'exp002',
        status: 'ativo',
        localizacao: 'Condomínio Parque Verde · Bloco B',
        responsavel: 'Mariana Souza',
        observacoes: 'Mini mercado autônomo 24h no hall de entrada.',
        created_at: daysAgo(60),
      },
      {
        id: EXP_03_ID,
        nome: 'Expositor 03 — Coworking Hub Tech',
        device_id: 'exp003',
        status: 'inativo',
        localizacao: 'Hub Tech · 2º Andar, Copa',
        responsavel: 'Carlos Andrade',
        observacoes: 'Em manutenção preventiva da fechadura elétrica.',
        created_at: daysAgo(30),
      },
    ],

    profiles: [
      {
        id: DEMO_ACCOUNTS[0].id,
        nome: DEMO_ACCOUNTS[0].nome,
        email: DEMO_ACCOUNTS[0].email,
        telefone: DEMO_ACCOUNTS[0].telefone,
        role: DEMO_ACCOUNTS[0].role,
        expositor_id: DEMO_ACCOUNTS[0].expositor_id,
      },
      {
        id: DEMO_ACCOUNTS[1].id,
        nome: DEMO_ACCOUNTS[1].nome,
        email: DEMO_ACCOUNTS[1].email,
        telefone: DEMO_ACCOUNTS[1].telefone,
        role: DEMO_ACCOUNTS[1].role,
        expositor_id: DEMO_ACCOUNTS[1].expositor_id,
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        nome: 'Lucas Ferreira',
        email: 'lucas.ferreira@email.com',
        telefone: '61991234567',
        role: 'cliente',
        expositor_id: null,
      },
      {
        id: '44444444-4444-4444-8444-444444444444',
        nome: 'Beatriz Lima',
        email: 'beatriz.lima@email.com',
        telefone: '61992345678',
        role: 'cliente',
        expositor_id: null,
      },
      {
        id: '55555555-5555-4555-8555-555555555555',
        nome: 'Rafael Costa',
        email: 'rafael.costa@email.com',
        telefone: '61993456789',
        role: 'cliente',
        expositor_id: null,
      },
      {
        id: '66666666-6666-4666-8666-666666666666',
        nome: 'Juliana Mendes',
        email: 'juliana.mendes@email.com',
        telefone: '61994567890',
        role: 'cliente',
        expositor_id: null,
      },
    ],

    categorias: [
      { id: 'cat-001', nome: 'Suplementos', expositor_id: EXP_01_ID, ordem: 0 },
      { id: 'cat-002', nome: 'Bebidas Geladas', expositor_id: EXP_01_ID, ordem: 1 },
      { id: 'cat-003', nome: 'Snacks Saudáveis', expositor_id: EXP_01_ID, ordem: 2 },
      { id: 'cat-004', nome: 'Bebidas', expositor_id: EXP_02_ID, ordem: 0 },
      { id: 'cat-005', nome: 'Snacks & Doces', expositor_id: EXP_02_ID, ordem: 1 },
      { id: 'cat-006', nome: 'Cafés Gelados', expositor_id: EXP_02_ID, ordem: 2 },
    ],

    produtos: [
      // Expositor 01 — Academia FitLife
      {
        id: 'prod-101',
        nome: 'Whey Protein Shake 250ml',
        preco: 14.9,
        preco_associado: 12.5,
        quantidade_estoque: 14,
        imagem_url: createProductSvg('Whey 250ml', '#7c3aed', '#f5f3ff', '#ede9fe', '🥤'),
        expositor_id: EXP_01_ID,
        categoria_id: 'cat-001',
        ativo: true,
        destaque: true,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 0,
        descricao: '24g de proteína isolada pronta para beber, sabor chocolate belga.',
      },
      {
        id: 'prod-102',
        nome: 'Energético Zero Açúcar 250ml',
        preco: 11.5,
        preco_associado: 9.9,
        quantidade_estoque: 18,
        imagem_url: createProductSvg('Energy Zero', '#2563eb', '#eff6ff', '#dbeafe', '⚡'),
        expositor_id: EXP_01_ID,
        categoria_id: 'cat-002',
        ativo: true,
        destaque: true,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 1,
        descricao: 'Fórmula com taurina e cafeína, zero açúcar, bem gelado.',
      },
      {
        id: 'prod-103',
        nome: 'Barra de Proteína Chocolate Crisp',
        preco: 12.9,
        preco_associado: 10.9,
        quantidade_estoque: 9,
        imagem_url: createProductSvg('Protein Bar', '#d97706', '#fffbeb', '#fef3c7', '🍫'),
        expositor_id: EXP_01_ID,
        categoria_id: 'cat-003',
        ativo: true,
        destaque: false,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 2,
        descricao: '15g de proteína por unidade com cobertura de chocolate meio amargo.',
      },
      {
        id: 'prod-104',
        nome: 'Água Mineral Sem Gás 500ml',
        preco: 4.5,
        preco_associado: 3.5,
        quantidade_estoque: 24,
        imagem_url: createProductSvg('Água 500ml', '#0284c7', '#f0f9ff', '#e0f2fe', '💧'),
        expositor_id: EXP_01_ID,
        categoria_id: 'cat-002',
        ativo: true,
        destaque: false,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 3,
        descricao: 'Água mineral natural gelada.',
      },
      {
        id: 'prod-105',
        nome: 'Pré-Treino Ready-to-Drink 269ml',
        preco: 15.9,
        preco_associado: 13.9,
        quantidade_estoque: 6,
        imagem_url: createProductSvg('Pré-Treino', '#dc2626', '#fef2f2', '#fee2e2', '🔥'),
        expositor_id: EXP_01_ID,
        categoria_id: 'cat-001',
        ativo: true,
        destaque: false,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 4,
        descricao: 'Beta-alanina, arginina e cafeína sabor frutas vermelhas.',
      },
      {
        id: 'prod-106',
        nome: 'Isotônico Limão 500ml',
        preco: 8.5,
        preco_associado: 7.0,
        quantidade_estoque: 0,
        imagem_url: createProductSvg('Isotônico', '#16a34a', '#f0fdf4', '#dcfce7', '🍋'),
        expositor_id: EXP_01_ID,
        categoria_id: 'cat-002',
        ativo: true,
        destaque: false,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 5,
        descricao: 'Reposição rápida de sais minerais pós-treino.',
      },

      // Expositor 02 — Condomínio Parque Verde (franqueado2@gmail.com)
      {
        id: 'prod-201',
        nome: 'Suco Integral de Uva 300ml',
        preco: 9.5,
        preco_associado: 8.0,
        quantidade_estoque: 12,
        imagem_url: createProductSvg('Suco de Uva', '#7e22ce', '#faf5ff', '#f3e8ff', '🍇'),
        expositor_id: EXP_02_ID,
        categoria_id: 'cat-004',
        ativo: true,
        destaque: true,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 0,
        descricao: '100% integral, sem adição de açúcar ou conservantes.',
      },
      {
        id: 'prod-202',
        nome: 'Café Gelado Espresso 260ml',
        preco: 12.0,
        preco_associado: 10.0,
        quantidade_estoque: 11,
        imagem_url: createProductSvg('Iced Coffee', '#78350f', '#fffbeb', '#fde68a', '☕'),
        expositor_id: EXP_02_ID,
        categoria_id: 'cat-006',
        ativo: true,
        destaque: true,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 1,
        descricao: 'Espresso 100% arábica com leite cremoso pronto para beber.',
      },
      {
        id: 'prod-203',
        nome: 'Refrigerante Lata 350ml',
        preco: 6.0,
        preco_associado: 5.0,
        quantidade_estoque: 20,
        imagem_url: createProductSvg('Refri 350ml', '#e11d48', '#fff1f2', '#ffe4e6', '🥫'),
        expositor_id: EXP_02_ID,
        categoria_id: 'cat-004',
        ativo: true,
        destaque: false,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 2,
        descricao: 'Lata 350ml servida a 3°C.',
      },
      {
        id: 'prod-204',
        nome: 'Água com Gás 500ml',
        preco: 5.0,
        preco_associado: 4.0,
        quantidade_estoque: 15,
        imagem_url: createProductSvg('Água c/ Gás', '#0ea5e9', '#f0f9ff', '#e0f2fe', '🫧'),
        expositor_id: EXP_02_ID,
        categoria_id: 'cat-004',
        ativo: true,
        destaque: false,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 3,
        descricao: 'Água mineral gaseificada naturalmente refrescante.',
      },
      {
        id: 'prod-205',
        nome: 'Chocolate Meio Amargo 90g',
        preco: 11.9,
        preco_associado: 9.9,
        quantidade_estoque: 8,
        imagem_url: createProductSvg('Chocolate 70%', '#92400e', '#fef3c7', '#fde68a', '🍫'),
        expositor_id: EXP_02_ID,
        categoria_id: 'cat-005',
        ativo: true,
        destaque: false,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 4,
        descricao: 'Tablete 70% cacau de origem selecionada.',
      },
      {
        id: 'prod-206',
        nome: 'Mix de Castanhas 50g',
        preco: 10.5,
        preco_associado: 8.9,
        quantidade_estoque: 0,
        imagem_url: createProductSvg('Mix Castanhas', '#b45309', '#fff7ed', '#ffedd5', '🥜'),
        expositor_id: EXP_02_ID,
        categoria_id: 'cat-005',
        ativo: true,
        destaque: false,
        exclusivo_associado: false,
        oculto: false,
        ordem_exibicao: 5,
        descricao: 'Castanha-de-caju, amêndoas e nozes levemente salgadas.',
      },
    ],

    vendas: [
      {
        id: 'vnd-901a-4b11-8c01-000000000001',
        expositor_id: EXP_01_ID,
        valor: 26.4,
        status_pagamento: 'aprovado',
        usuario_id: '33333333-3333-4333-8333-333333333333',
        produto_id: 'prod-101',
        created_at: daysAgo(0, 1),
      },
      {
        id: 'vnd-902b-4b11-8c02-000000000002',
        expositor_id: EXP_02_ID,
        valor: 21.5,
        status_pagamento: 'aprovado',
        usuario_id: '44444444-4444-4444-8444-444444444444',
        produto_id: 'prod-201',
        created_at: daysAgo(0, 2),
      },
      {
        id: 'vnd-903c-4b11-8c03-000000000003',
        expositor_id: EXP_01_ID,
        valor: 0,
        status_pagamento: 'aprovado',
        usuario_id: DEMO_ACCOUNTS[0].id,
        produto_id: null,
        created_at: daysAgo(0, 4),
      },
      {
        id: 'vnd-904d-4b11-8c04-000000000004',
        expositor_id: EXP_02_ID,
        valor: 12.0,
        status_pagamento: 'aprovado',
        usuario_id: '55555555-5555-4555-8555-555555555555',
        produto_id: 'prod-202',
        created_at: daysAgo(0, 5),
      },
      {
        id: 'vnd-905e-4b11-8c05-000000000005',
        expositor_id: EXP_01_ID,
        valor: 15.9,
        status_pagamento: 'cancelado',
        usuario_id: null,
        produto_id: 'prod-105',
        created_at: daysAgo(1, 1),
      },
      {
        id: 'vnd-906f-4b11-8c06-000000000006',
        expositor_id: EXP_02_ID,
        valor: 17.9,
        status_pagamento: 'aprovado',
        usuario_id: '66666666-6666-4666-8666-666666666666',
        produto_id: 'prod-203',
        created_at: daysAgo(1, 3),
      },
      {
        id: 'vnd-907g-4b11-8c07-000000000007',
        expositor_id: EXP_01_ID,
        valor: 14.9,
        status_pagamento: 'aprovado',
        usuario_id: '33333333-3333-4333-8333-333333333333',
        produto_id: 'prod-101',
        created_at: daysAgo(1, 6),
      },
      {
        id: 'vnd-908h-4b11-8c08-000000000008',
        expositor_id: EXP_02_ID,
        valor: 0,
        status_pagamento: 'aprovado',
        usuario_id: DEMO_ACCOUNTS[1].id,
        produto_id: null,
        created_at: daysAgo(2, 1),
      },
      {
        id: 'vnd-909i-4b11-8c09-000000000009',
        expositor_id: EXP_01_ID,
        valor: 24.4,
        status_pagamento: 'aprovado',
        usuario_id: '44444444-4444-4444-8444-444444444444',
        produto_id: 'prod-102',
        created_at: daysAgo(2, 4),
      },
      {
        id: 'vnd-910j-4b11-8c10-000000000010',
        expositor_id: EXP_02_ID,
        valor: 11.9,
        status_pagamento: 'pendente',
        usuario_id: null,
        produto_id: 'prod-205',
        created_at: daysAgo(2, 7),
      },
      {
        id: 'vnd-911k-4b11-8c11-000000000011',
        expositor_id: EXP_01_ID,
        valor: 19.4,
        status_pagamento: 'aprovado',
        usuario_id: '55555555-5555-4555-8555-555555555555',
        produto_id: 'prod-103',
        created_at: daysAgo(3, 2),
      },
      {
        id: 'vnd-912l-4b11-8c12-000000000012',
        expositor_id: EXP_02_ID,
        valor: 23.5,
        status_pagamento: 'aprovado',
        usuario_id: '66666666-6666-4666-8666-666666666666',
        produto_id: 'prod-202',
        created_at: daysAgo(4, 3),
      },
    ],

    expositor_config: [
      {
        id: 'cfg-001',
        expositor_id: EXP_01_ID,
        permitir_compra_sem_login: true,
        exigir_login: false,
        permitir_visitantes: true,
        permitir_apenas_associados: false,
        programa_associados_ativo: true,
        precos_especiais_ativos: true,
        desconto_associado_pct: 15,
        cashback_ativo: false,
        nome_display: 'FitLife Smart Store',
        logo_url: '',
        texto_institucional: 'Ponto de venda autônomo da Academia FitLife.',
        mensagem_catalogo: 'Sócios do clube têm até 15% OFF em suplementos e bebidas geladas!',
        horario_funcionamento: '06:00 às 23:00',
        limite_compra_por_usuario: 10,
        tempo_abertura_porta_seg: 10,
        alerta_estoque_baixo: true,
        estoque_minimo_alerta: 4,
      },
      {
        id: 'cfg-002',
        expositor_id: EXP_02_ID,
        permitir_compra_sem_login: true,
        exigir_login: false,
        permitir_visitantes: true,
        permitir_apenas_associados: false,
        programa_associados_ativo: true,
        precos_especiais_ativos: true,
        desconto_associado_pct: 10,
        cashback_ativo: false,
        nome_display: 'Mini Mercado Parque Verde',
        logo_url: '',
        texto_institucional: 'Conveniência 24h no Hall do Bloco B.',
        mensagem_catalogo: 'Aberto 24h · Pague no Pix e a porta destrava automaticamente.',
        horario_funcionamento: '24 horas',
        limite_compra_por_usuario: 8,
        tempo_abertura_porta_seg: 10,
        alerta_estoque_baixo: true,
        estoque_minimo_alerta: 3,
      },
      {
        id: 'cfg-003',
        expositor_id: EXP_03_ID,
        permitir_compra_sem_login: false,
        exigir_login: true,
        permitir_visitantes: false,
        permitir_apenas_associados: true,
        programa_associados_ativo: true,
        precos_especiais_ativos: false,
        desconto_associado_pct: 0,
        cashback_ativo: false,
        nome_display: 'Hub Tech Coffee Bar',
        logo_url: '',
        texto_institucional: 'Exclusivo para membros residentes do coworking.',
        mensagem_catalogo: 'Unidade temporariamente em manutenção.',
        horario_funcionamento: '08:00 às 20:00',
        limite_compra_por_usuario: 5,
        tempo_abertura_porta_seg: 10,
        alerta_estoque_baixo: true,
        estoque_minimo_alerta: 3,
      },
    ],

    associados: [
      {
        id: 'assoc-001',
        usuario_id: '33333333-3333-4333-8333-333333333333',
        expositor_id: EXP_01_ID,
        status: 'ativo',
        validade: daysFromNow(24),
        created_at: daysAgo(35),
      },
      {
        id: 'assoc-002',
        usuario_id: '44444444-4444-4444-8444-444444444444',
        expositor_id: EXP_01_ID,
        status: 'pendente',
        validade: null,
        created_at: daysAgo(2),
      },
      {
        id: 'assoc-003',
        usuario_id: '55555555-5555-4555-8555-555555555555',
        expositor_id: EXP_01_ID,
        status: 'ativo',
        validade: daysAgo(4), // auto-inadimplente (vencido)
        created_at: daysAgo(60),
      },
      {
        id: 'assoc-004',
        usuario_id: '66666666-6666-4666-8666-666666666666',
        expositor_id: EXP_02_ID,
        status: 'ativo',
        validade: daysFromNow(18),
        created_at: daysAgo(40),
      },
      {
        id: 'assoc-005',
        usuario_id: '44444444-4444-4444-8444-444444444444',
        expositor_id: EXP_02_ID,
        status: 'suspenso',
        validade: daysFromNow(5),
        created_at: daysAgo(50),
      },
      {
        id: 'assoc-006',
        usuario_id: '33333333-3333-4333-8333-333333333333',
        expositor_id: EXP_02_ID,
        status: 'pendente',
        validade: null,
        created_at: daysAgo(1),
      },
    ],

    convites: [
      {
        id: 'conv-001',
        codigo: 'GREMIO-DEMO',
        expositor_id: EXP_01_ID,
        usos_restantes: 10,
        validade: daysFromNow(7),
        created_at: daysAgo(0),
      },
    ],
  };
}
