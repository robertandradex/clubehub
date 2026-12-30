import React from 'react';
import {
  Smartphone,
  Zap,
  Package,
  Building2,
  Dumbbell,
  Church,
  Users,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  BarChart3,
  Wifi,
} from 'lucide-react';


// ── Sub-components ────────────────────────────────────────────

const Badge = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-widest">
    {children}
  </span>
);

const BenefitCard = ({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
}) => (
  <div className="group relative bg-white rounded-2xl p-7 border border-slate-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center mb-5 shadow-md shadow-indigo-200">
      <Icon aria-hidden="true" className="w-6 h-6 text-white" />
    </div>
    <h3 className="text-lg font-bold text-slate-900 mb-2">{title}</h3>
    <p className="text-slate-600 text-sm leading-relaxed">{description}</p>
  </div>
);

const UseCaseCard = ({
  icon: Icon,
  title,
  description,
  color,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  color: string;
}) => (
  <div className="flex items-start gap-4">
    <div className={`w-11 h-11 rounded-xl ${color} flex items-center justify-center shrink-0`}>
      <Icon aria-hidden="true" className="w-5 h-5 text-white" />
    </div>
    <div>
      <h3 className="font-semibold text-slate-800 mb-0.5">{title}</h3>
      <p className="text-slate-600 text-sm">{description}</p>
    </div>
  </div>
);

// ── Landing Page ──────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FF] font-sans antialiased">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-indigo-700">Ir para o conteúdo</a>

      {/* ── HEADER ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center">
              <Wifi className="w-4 h-4 text-white" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              Clubehub
            </span>
          </div>

          {/* Nav + CTA */}
          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="/login"
              className="inline-flex items-center text-sm font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3.5 py-2 rounded-xl transition-colors"
            >
              Painel Admin
            </a>
          </div>
        </div>
      </header>

      <main id="conteudo">
      {/* ── HERO ───────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-20 pb-28 px-4 sm:px-6">
        {/* Background decoration */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 right-0 w-[600px] h-[600px] rounded-full bg-gradient-to-bl from-indigo-100 to-purple-50 opacity-60 blur-3xl translate-x-1/3 -translate-y-1/4" />
          <div className="absolute bottom-0 left-0 w-[400px] h-[400px] rounded-full bg-gradient-to-tr from-blue-50 to-indigo-50 opacity-60 blur-3xl -translate-x-1/4 translate-y-1/4" />
        </div>

        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Copy */}
            <div className="text-center lg:text-left">
              <Badge>
                <Zap className="w-3 h-3" />
                Tecnologia IoT acessível
              </Badge>

              <h1 className="mt-6 text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 leading-[1.1] tracking-tight">
                Seu próprio
                <span className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent"> ponto de venda</span>
                {' '}inteligente.
              </h1>

              <p className="mt-4 text-slate-600 text-base sm:text-xl leading-relaxed max-w-xl mx-auto lg:mx-0">
                Use a estrutura que você já tem e acompanhe o ponto de venda pelo celular, sem depender de máquinas tradicionais de aluguel.
              </p>

              <ul className="mt-6 space-y-2 text-sm text-slate-600 max-w-xs mx-auto lg:mx-0 text-left">
                {['Sem aluguel de máquina tradicional', 'Painel de controle online', 'Pagamento digital e QR Code no local'].map(item => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
                <a
                  href="#casos"
                  className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold px-8 py-4 rounded-2xl text-base transition-all shadow-xl shadow-indigo-200 hover:shadow-indigo-300 hover:-translate-y-0.5"
                >
                  Ver como funciona
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#beneficios"
                  className="inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-700 font-semibold px-8 py-4 rounded-2xl text-base border border-slate-200 transition-colors"
                >
                  Ver benefícios
                </a>
              </div>
            </div>

            {/* Hero visual placeholder */}
            <div className="relative flex justify-center lg:justify-end">
              <div className="relative w-full max-w-md aspect-[4/3] rounded-3xl bg-gradient-to-br from-indigo-100 via-purple-50 to-blue-100 border-2 border-dashed border-indigo-200 flex flex-col items-center justify-center text-center p-8 shadow-xl">
                <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-200 flex items-center justify-center mb-4">
                  <Package className="w-8 h-8 text-indigo-400" />
                </div>
                <p className="text-indigo-700 font-semibold text-sm">Espaço do expositor</p>
                <p className="text-indigo-700 text-xs mt-1">Estrutura definida com cada operador</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── BENEFÍCIOS ─────────────────────────────────────── */}
      <section id="beneficios" className="py-24 px-4 sm:px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <Badge>Por que o Clubehub?</Badge>
            <h2 className="mt-4 text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Tudo que você precisa.<br className="hidden sm:block" /> Nada que você não precisa.
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <BenefitCard
              icon={BarChart3}
              title="Economia Real"
              description="Em vez de alugar uma vending machine tradicional, você usa o seu próprio móvel e contrata a tecnologia do Clubehub. Condições e valores são definidos em proposta, sem promessa de economia garantida."
            />
            <BenefitCard
              icon={Smartphone}
              title="Controle pelo Celular"
              description="Acompanhe vendas, estoque e libere a porta remotamente de qualquer lugar. Painel administrativo online, acessível pelo navegador."
            />
            <BenefitCard
              icon={Package}
              title="Adapta a Qualquer Estrutura"
              description="Funciona em geladeiras de vidro, módulos de MDF com acrílico, armários ou qualquer estrutura com fechadura elétrica. A inteligência é no software."
            />
            <BenefitCard
              icon={ShieldCheck}
              title="Segurança e Controle de Acesso"
              description="Defina quem pode comprar: membros cadastrados, visitantes ou apenas associados. Crie convites exclusivos com prazo de validade."
            />
            <BenefitCard
              icon={Wifi}
              title="Integração IoT Real"
              description="Relé físico controlado via webhook em tempo real. Quando o pagamento é aprovado, a porta abre. Se o pagamento não for aprovado ou a liberação falhar, a compra segue a política de reembolso."
            />
            <BenefitCard
              icon={Zap}
              title="Implementação Rápida"
              description="QR Code gerado em segundos, impresso e colado no móvel. O cliente escaneia, paga e retira o produto. O cliente escaneia, paga e retira o produto, sem precisar de atendente no local."
            />
          </div>
        </div>
      </section>

      {/* ── CASOS DE USO ───────────────────────────────────── */}
      <section id="casos" className="py-24 px-4 sm:px-6 bg-[#F8F9FF]">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Copy */}
            <div>
              <Badge>Casos de uso</Badge>
              <h2 className="mt-4 text-3xl sm:text-4xl font-black text-slate-900 tracking-tight leading-tight">
                Funciona em qualquer ambiente com público recorrente.
              </h2>
              <p className="mt-4 text-slate-600 leading-relaxed">
                Onde quer que haja uma comunidade, um grupo ou um público cativo — o Clubehub transforma qualquer espaço num ponto de venda autônomo.
              </p>

              <div className="mt-10 space-y-7">
                <UseCaseCard
                  icon={Church}
                  title="Igrejas e Comunidades"
                  description="Cantina de confraternização, venda de produtos da comunidade, arrecadação de fundos — tudo sem precisar de uma equipe de vendas."
                  color="bg-gradient-to-br from-amber-500 to-orange-500"
                />
                <UseCaseCard
                  icon={Dumbbell}
                  title="Academias e Studios"
                  description="Suplementos, snacks saudáveis e bebidas para seus alunos. Geladeira de vidro com abertura automática por QR Code."
                  color="bg-gradient-to-br from-indigo-500 to-blue-600"
                />
                <UseCaseCard
                  icon={Building2}
                  title="Escritórios e Coworkings"
                  description="Lanche e bebida para a equipe sem precisar de copeira. Controle de acesso por colaborador com relatório de vendas."
                  color="bg-gradient-to-br from-emerald-500 to-teal-600"
                />
                <UseCaseCard
                  icon={Users}
                  title="Condomínios e Clubes"
                  description="Mini mercado para moradores com controle de associados. Cada morador escaneia e compra, sem contato humano necessário."
                  color="bg-gradient-to-br from-purple-500 to-pink-600"
                />
              </div>
            </div>

            {/* Visual */}
            <div className="relative hidden lg:flex justify-center">
              <div className="w-full max-w-sm">
                {/* Stacked cards visual */}
                <div className="absolute top-0 left-0 w-72 bg-white rounded-2xl border border-slate-100 shadow-lg p-5 rotate-[-4deg]">
                  <p className="text-xs text-slate-600 uppercase tracking-wider mb-1">Exemplo ilustrativo</p>
                  <p className="font-bold text-slate-800">Cantina Solidária</p>
                  <p className="mt-2 text-sm text-slate-600">Ponto de venda autônomo com pagamento digital.</p>
                </div>
                <div className="absolute top-16 left-12 w-72 bg-white rounded-2xl border border-slate-100 shadow-lg p-5 rotate-[1deg]">
                  <p className="text-xs text-slate-600 uppercase tracking-wider mb-1">Exemplo ilustrativo</p>
                  <p className="font-bold text-slate-800">Suplementos & Snacks</p>
                  <p className="mt-2 text-sm text-slate-600">Ponto de venda autônomo com pagamento digital.</p>
                </div>
                <div className="relative mt-32 ml-24 w-72 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl shadow-2xl p-5 text-white">
                  <p className="text-xs text-indigo-100 uppercase tracking-wider mb-1">Exemplo ilustrativo</p>
                  <p className="font-bold">Mini Mercado</p>
                  <p className="mt-2 text-sm text-indigo-100">Controle de associados e vendas pelo painel.</p>
                  <div className="absolute bottom-4 right-4 bg-white/20 rounded-full px-2 py-0.5 text-xs font-medium">
                    ✓ Automático
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA FINAL ──────────────────────────────────────── */}
      <section className="py-24 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 to-purple-700 rounded-3xl p-10 sm:p-16 text-center shadow-2xl shadow-indigo-200">
            {/* Background blobs */}
            <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-white/5 blur-2xl -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-48 h-48 rounded-full bg-white/5 blur-2xl translate-y-1/2 -translate-x-1/2" />

            <div className="relative">
              <span className="text-4xl">🚀</span>
              <h2 className="mt-4 text-3xl sm:text-4xl font-black text-white leading-tight">
                Pronto para ter seu ponto de venda inteligente?
              </h2>
              <p className="mt-4 text-indigo-100 text-lg max-w-xl mx-auto">
                Veja os casos de uso e, se você já é operador, acesse o painel. Prazos e condições de implantação são definidos em proposta.
              </p>
              <a href="/login" className="mt-8 inline-flex items-center gap-3 bg-white hover:bg-slate-50 text-indigo-700 font-bold px-10 py-4 rounded-2xl text-lg transition-all hover:-translate-y-0.5 shadow-xl">Acessar o painel</a>
            </div>
          </div>
        </div>
      </section>

      </main>
      {/* ── FOOTER ─────────────────────────────────────────── */}
      <footer className="border-t border-slate-100 bg-white py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center">
              <Wifi className="w-3 h-3 text-white" />
            </div>
            <span className="font-semibold text-slate-600">Clubehub</span>
          </div>
          <p className="text-slate-600">© {new Date().getFullYear()} Clubehub. Todos os direitos reservados.</p>
          <nav aria-label="Documentos legais" className="flex flex-wrap justify-center gap-x-4 gap-y-2">
            <a href="/privacidade" className="text-slate-600 underline-offset-4 hover:text-indigo-700 hover:underline">Privacidade</a>
            <a href="/termos" className="text-slate-600 underline-offset-4 hover:text-indigo-700 hover:underline">Termos de uso</a>
            <a href="/reembolso" className="text-slate-600 underline-offset-4 hover:text-indigo-700 hover:underline">Reembolso</a>
            <a href="/login" className="text-slate-600 underline-offset-4 hover:text-indigo-700 hover:underline">Acessar painel</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
