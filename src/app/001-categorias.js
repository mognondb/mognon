  /* ---------- Categorias ---------- */
  const MEI0 = () => ({
    ativo: false,
    nome: '',
    cnpj: '',
    atividade: '',
    tipo: 'servicos',
    abertura: '',
    das: null,
    clientes: [],
    cobr: [],
    contratos: [],
    itens: [],
    dasPago: {},
    dasn: {}
  });
  const normMei = d => {
    d.mei = Object.assign(MEI0(), d.mei || {});
  };
  const PKEY = 'cm-financas-plano';
  const isPro = () => {
    try {
      return LS.getItem(PKEY) === 'pro';
    } catch (e) {
      return false;
    }
  };
  const setPro = b => {
    try {
      b ? LS.setItem(PKEY, 'pro') : LS.removeItem(PKEY);
    } catch (e) {}
  };
  const meiOn = () => isPro() && !!(db && db.mei && db.mei.ativo);
  const ALL_CATS = [
    { id: 'salario', nome: 'Salário', cor: '#2b8a66', tipo: 'in' },
    { id: 'rendim', nome: 'Rendimentos', cor: '#7d9a6b', tipo: 'in' },
    { id: 'extra', nome: 'Renda extra', cor: '#a3b18a', tipo: 'in' },
    { id: 'vale', nome: 'Vale alimentação/refeição', cor: '#c9a66b', tipo: 'in' },
    { id: 'moradia', nome: 'Moradia', cor: '#16405a', tipo: 'out', limite: 3200 },
    { id: 'mercado', nome: 'Mercado', cor: '#c97a1e', tipo: 'out', limite: 1500 },
    { id: 'restaur', nome: 'Restaurantes', cor: '#c9a66b', tipo: 'out', limite: 700 },
    { id: 'transp', nome: 'Transporte', cor: '#6b7d8a', tipo: 'out', limite: 600 },
    { id: 'saude', nome: 'Saúde', cor: '#b5838d', tipo: 'out', limite: 900 },
    { id: 'lazer', nome: 'Lazer', cor: '#7d5a3c', tipo: 'out', limite: 700 },
    { id: 'educ', nome: 'Educação', cor: '#6f8f8a', tipo: 'out', limite: 400 },
    { id: 'assin', nome: 'Assinaturas', cor: '#8a9a7b', tipo: 'out', limite: 250 },
    { id: 'compras', nome: 'Compras', cor: '#9c8f7a', tipo: 'out', limite: 1000 },
    { id: 'outros', nome: 'Outros', cor: '#c4bcae', tipo: 'out', limite: 300 },
    { id: 'divida', nome: 'Dívidas e financiamentos', cor: '#c0433b', tipo: 'out', limite: 1000 },
    { id: 'invest', nome: 'Aplicações', cor: '#2f6f8f', tipo: 'sys' },
    { id: 'reemb', nome: 'Reembolso', cor: '#7d9a6b', tipo: 'sys' },
    { id: 'fatura', nome: 'Pagamento de fatura', cor: '#9c8f7a', tipo: 'sys' },
    { id: 'transf', nome: 'Transferência', cor: '#6b7d8a', tipo: 'sys' },
    { id: 'mei_rec', nome: 'MEI · Receita de serviços', cor: '#2f6f8f', tipo: 'in', mei: true },
    { id: 'mei_venda', nome: 'MEI · Venda de produtos', cor: '#3f8a9a', tipo: 'in', mei: true },
    { id: 'mei_outrar', nome: 'MEI · Outras receitas do negócio', cor: '#6aa3b0', tipo: 'in', mei: true },
    { id: 'mei_ret', nome: 'MEI · Retirada de lucro', cor: '#5b8a9a', tipo: 'in', mei: true },
    { id: 'mei_retsai', nome: 'MEI · Retirada de lucro (para a conta pessoal)', cor: '#5b8a9a', tipo: 'out', mei: true, g: 'Retirada de lucro' },
    { id: 'mei_insumos', nome: 'MEI · Materiais e insumos', cor: '#8a7a5b', tipo: 'out', mei: true, g: 'Operação' },
    { id: 'mei_merc', nome: 'MEI · Mercadorias para revenda', cor: '#a08a5b', tipo: 'out', mei: true, g: 'Operação' },
    { id: 'mei_terc', nome: 'MEI · Terceiros e freelancers', cor: '#7a6b8a', tipo: 'out', mei: true, g: 'Operação' },
    { id: 'mei_frete', nome: 'MEI · Frete e entregas', cor: '#8a8f5b', tipo: 'out', mei: true, g: 'Operação' },
    { id: 'mei_transp', nome: 'MEI · Transporte e combustível', cor: '#7d9a6b', tipo: 'out', mei: true, g: 'Operação' },
    { id: 'mei_equip', nome: 'MEI · Equipamentos e ferramentas', cor: '#6b7d8a', tipo: 'out', mei: true, g: 'Operação' },
    { id: 'mei_alug', nome: 'MEI · Aluguel e coworking', cor: '#5b6b7a', tipo: 'out', mei: true, g: 'Estrutura' },
    { id: 'mei_luz', nome: 'MEI · Energia e água do negócio', cor: '#b0a06b', tipo: 'out', mei: true, g: 'Estrutura' },
    { id: 'mei_ops', nome: 'MEI · Internet e telefone', cor: '#5b8a8a', tipo: 'out', mei: true, g: 'Estrutura' },
    { id: 'mei_serv', nome: 'MEI · Software e assinaturas', cor: '#4b7a8a', tipo: 'out', mei: true, g: 'Estrutura' },
    { id: 'mei_contab', nome: 'MEI · Contador e serviços', cor: '#5b7a9a', tipo: 'out', mei: true, g: 'Estrutura' },
    { id: 'mei_mkt', nome: 'MEI · Marketing e divulgação', cor: '#b5838d', tipo: 'out', mei: true, g: 'Crescimento' },
    { id: 'mei_curso', nome: 'MEI · Cursos e capacitação', cor: '#9a83b5', tipo: 'out', mei: true, g: 'Crescimento' },
    { id: 'mei_das', nome: 'MEI · DAS (imposto)', cor: '#c0433b', tipo: 'out', mei: true, g: 'Impostos e taxas' },
    { id: 'mei_taxas', nome: 'MEI · Tarifas e maquininha', cor: '#c07a5b', tipo: 'out', mei: true, g: 'Impostos e taxas' },
    { id: 'mei_lic', nome: 'MEI · Licenças e alvarás', cor: '#b05b5b', tipo: 'out', mei: true, g: 'Impostos e taxas' },
    { id: 'mei_desp', nome: 'MEI · Outras despesas', cor: '#9c8f7a', tipo: 'out', mei: true, g: 'Outras' }
  ];
  const REGRAS = [
    ['uber|99|posto|shell|ipiranga|metro', 'transp'],
    ['mercado|assai|carrefour|pao de|supermerc|atacad', 'mercado'],
    ['ifood|restaur|padaria|lanch|burger|pizza|cafe', 'restaur'],
    ['netflix|spotify|youtube|prime|disney|icloud', 'assin'],
    ['farmac|drogar|consulta|unimed|laborat', 'saude'],
    ['aluguel|condom|energia|luz|agua|internet|vivo|claro', 'moradia'],
    ['cinema|show|ingresso|viagem|hotel', 'lazer'],
    ['curso|escola|faculdade|livro', 'educ'],
    ['salario|salário|folha', 'salario'],
    ['rendimento|cdb|tesouro|dividendo', 'rendim'],
    ['amazon|shopee|mercado livre|magalu|zara|renner|notebook|geladeira', 'compras']
  ];
