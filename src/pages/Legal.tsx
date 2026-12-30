import React from 'react';

type LegalKind = 'privacidade' | 'termos' | 'reembolso';

const UPDATED = '30 de dezembro de 2026';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold text-slate-900">{title}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-slate-700">{children}</div>
    </section>
  );
}

function Privacidade() {
  return (
    <>
      <Section title="Quais dados são tratados">
        <p>
          Coletamos apenas os dados necessários para operar a conta e a compra: nome e e-mail de
          cadastro; telefone/WhatsApp somente se você optar por informá-lo; vínculo com clubes ou
          expositores e códigos de convite utilizados; e registros de compra (expositor, itens,
          valor, data e status do pagamento). A senha é gerenciada pelo provedor de autenticação e
          não fica visível para a equipe do ClubeHub.
        </p>
        <p>
          Não pedimos CPF, endereço ou dados de cartão nos formulários do ClubeHub. Quando o
          pagamento é feito por Pix ou outro meio, os dados do pagamento são tratados diretamente
          pelo processador escolhido pelo operador do expositor (por exemplo, Mercado Pago ou
          InfinitePay), conforme a política de privacidade dele.
        </p>
      </Section>
      <Section title="Para que os dados são usados">
        <ul className="list-disc space-y-1 pl-5">
          <li>criar e proteger sua conta e identificar preços e benefícios de associado;</li>
          <li>processar a compra, liberar a retirada do produto e registrar a venda;</li>
          <li>prevenir fraude e abuso e manter a segurança do serviço;</li>
          <li>cumprir obrigações legais, fiscais e contábeis aplicáveis;</li>
          <li>atender solicitações de suporte e de reembolso.</li>
        </ul>
        <p>
          Não vendemos dados pessoais e não usamos os dados de cadastro para publicidade de
          terceiros.
        </p>
      </Section>
      <Section title="Com quem os dados são compartilhados">
        <p>
          Os dados são compartilhados apenas com quem é necessário para o serviço funcionar: o
          operador do expositor onde você compra (que vê as vendas e os associados do próprio
          ponto), os provedores de infraestrutura e autenticação (hospedagem e banco de dados) e o
          processador de pagamento da compra. Cada um trata os dados para a finalidade contratada.
        </p>
      </Section>
      <Section title="Cookies e armazenamento local">
        <p>
          O ClubeHub não usa cookies de publicidade nem ferramentas de rastreamento ou analytics de
          terceiros. Usamos apenas armazenamento estritamente necessário: o cookie de sessão que
          mantém você conectado e, no painel administrativo, a preferência de exibição do menu.
          Sem o cookie de sessão, login e compra como associado não funcionam. Você pode apagá-lo
          nas configurações do navegador, o que encerra a sessão.
        </p>
      </Section>
      <Section title="Retenção e segurança">
        <p>
          Os dados da conta são mantidos enquanto a conta existir. Registros de compra são mantidos
          pelo prazo exigido pela legislação fiscal e de defesa do consumidor e, depois disso,
          excluídos ou anonimizados. Adotamos controles de acesso por função e regras de acesso no
          banco de dados para que cada operador veja apenas os dados do próprio expositor.
        </p>
      </Section>
      <Section title="Seus direitos (LGPD)">
        <p>
          Nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018), você pode solicitar
          confirmação e acesso aos seus dados, correção, anonimização ou exclusão quando cabível,
          portabilidade, informação sobre compartilhamentos e revogação de consentimento. Para
          exercer esses direitos, procure o administrador do expositor onde você se cadastrou ou o
          canal de suporte informado no próprio ponto de venda. Podemos pedir uma confirmação de
          identidade antes de atender, para proteger a sua conta.
        </p>
      </Section>
      <Section title="Crianças e adolescentes">
        <p>
          O cadastro deve ser feito por pessoa maior de idade ou com autorização do responsável
          legal, especialmente quando o expositor vende produtos com restrição de idade definida
          pelo operador ou pela legislação.
        </p>
      </Section>
    </>
  );
}

function Termos() {
  return (
    <>
      <Section title="O que é o ClubeHub">
        <p>
          O ClubeHub é uma plataforma de tecnologia que permite a operadores independentes manter
          pontos de venda autônomos (expositores) com pagamento digital e liberação de retirada. O
          ClubeHub fornece o software; quem vende os produtos é o operador de cada expositor.
        </p>
      </Section>
      <Section title="Responsabilidade do operador do expositor">
        <p>
          O operador de cada ponto é responsável pelos produtos oferecidos, preços, estoque,
          validade, informações ao consumidor, emissão de documentos fiscais quando exigida e pelo
          atendimento pós-venda, incluindo trocas e reembolsos previstos na política de reembolso.
          Marcas, nomes e imagens de produtos exibidos pertencem aos respectivos titulares e são
          publicados pelo operador, que deve ter autorização para usá-los.
        </p>
      </Section>
      <Section title="Conta e uso aceitável">
        <ul className="list-disc space-y-1 pl-5">
          <li>informar dados verdadeiros e manter a senha em sigilo;</li>
          <li>não compartilhar códigos de convite ou benefícios de associado com terceiros;</li>
          <li>não tentar acessar contas, painéis ou dados de outros usuários ou operadores;</li>
          <li>não usar a plataforma para fins ilícitos ou para fraudar pagamentos e retiradas.</li>
        </ul>
        <p>Contas usadas em desacordo com estes termos podem ser suspensas.</p>
      </Section>
      <Section title="Disponibilidade">
        <p>
          A compra e a liberação do produto dependem de internet, energia elétrica, funcionamento
          do equipamento do expositor e dos processadores de pagamento. Por isso, não garantimos
          disponibilidade ininterrupta nem resultado de vendas para operadores. Se um pagamento for
          aprovado e o produto não for liberado, vale a política de reembolso.
        </p>
      </Section>
      <Section title="Preços e pagamento">
        <p>
          Os preços exibidos no expositor são definidos pelo operador e mostrados antes da
          confirmação do pagamento. A compra só é concluída após a aprovação pelo processador de
          pagamento.
        </p>
      </Section>
      <Section title="Propriedade intelectual">
        <p>
          O software, a marca e os textos do ClubeHub pertencem aos seus titulares. É proibido
          copiar ou reutilizar esse material sem autorização, ressalvado o uso normal da
          plataforma. Imagens ilustrativas do site não representam clientes reais, salvo quando
          isso estiver expressamente indicado.
        </p>
      </Section>
      <Section title="Alterações">
        <p>
          Estes termos podem ser atualizados. A versão vigente é a publicada nesta página, com a
          data de atualização indicada acima. Alterações relevantes serão comunicadas pelos canais
          do serviço quando possível.
        </p>
      </Section>
    </>
  );
}

function Reembolso() {
  return (
    <>
      <Section title="Quando há reembolso integral">
        <ul className="list-disc space-y-1 pl-5">
          <li>pagamento aprovado e o produto não foi liberado ou não pôde ser retirado;</li>
          <li>cobrança duplicada ou valor cobrado diferente do exibido na compra;</li>
          <li>produto vencido, impróprio para consumo ou diferente do anunciado no expositor.</li>
        </ul>
      </Section>
      <Section title="Direito de arrependimento">
        <p>
          Nas compras fora do estabelecimento comercial, são respeitados os direitos previstos no
          Código de Defesa do Consumidor, incluindo o prazo legal de arrependimento quando
          aplicável ao produto e à forma de compra. Produtos perecíveis já retirados e consumidos
          seguem as regras legais aplicáveis a essa situação.
        </p>
      </Section>
      <Section title="Como solicitar">
        <p>
          Procure o administrador do expositor onde a compra foi feita ou o canal de suporte
          informado no ponto de venda, informando data, horário, valor e, se tiver, o comprovante
          do Pix ou o código da compra. Guarde o comprovante até a conclusão do atendimento.
        </p>
      </Section>
      <Section title="Como o valor volta">
        <p>
          Confirmado o direito ao reembolso, o valor é devolvido pelo mesmo meio de pagamento
          utilizado, sempre que o processador permitir. O prazo de crédito após a solicitação do
          estorno depende do banco e do processador de pagamento, e o comprovante do estorno pode
          ser solicitado ao operador.
        </p>
      </Section>
    </>
  );
}

const CONTENT: Record<LegalKind, { title: string; body: React.ReactNode }> = {
  privacidade: { title: 'Política de Privacidade', body: <Privacidade /> },
  termos: { title: 'Termos de Uso', body: <Termos /> },
  reembolso: { title: 'Política de Reembolso', body: <Reembolso /> },
};

export default function LegalPage({ kind }: { kind: LegalKind }) {
  const { title, body } = CONTENT[kind];
  return (
    <div className="min-h-screen bg-[#F8F9FF] font-sans antialiased">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-indigo-700"
      >
        Ir para o conteúdo
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <a href="/" className="text-xl font-bold text-indigo-700">
            Clubehub
          </a>
          <nav aria-label="Documentos legais" className="flex gap-4 text-sm font-medium">
            <a className="text-slate-700 underline-offset-4 hover:underline" href="/privacidade">
              Privacidade
            </a>
            <a className="text-slate-700 underline-offset-4 hover:underline" href="/termos">
              Termos
            </a>
            <a className="text-slate-700 underline-offset-4 hover:underline" href="/reembolso">
              Reembolso
            </a>
          </nav>
        </div>
      </header>
      <main id="conteudo" className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-black tracking-tight text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">Última atualização: {UPDATED}.</p>
        {body}
        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Acessibilidade</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-slate-700">
            Buscamos manter o site navegável por teclado, com foco visível, textos alternativos nas
            imagens informativas e contraste adequado. Se encontrar uma barreira de acesso,
            informe o administrador do expositor ou o canal de suporte do ponto de venda para que
            possamos corrigir.
          </p>
        </section>
      </main>
      <footer className="border-t border-slate-200 bg-white py-6">
        <p className="mx-auto max-w-3xl px-4 text-sm text-slate-600 sm:px-6">
          © {new Date().getFullYear()} Clubehub. Todos os direitos reservados.
        </p>
      </footer>
    </div>
  );
}
