/* Juno — app de finanças pessoais e MEI (PWA). Dados em localStorage; sincroniza com o servidor quando há conta. */
(() => {
  const APP_V = 161; // versão desta cópia do app: precisa ser igual ao cmf-vN do sw.js (há um teste que confere)
  const KEY = 'cm-financas-proto-v4';
  const AS = new URLSearchParams(location.search).get('as'); // a CM abrindo a conta de um cliente
  const LS = AS ? sessionStorage : window.localStorage; // dados do cliente ficam só nesta aba, nunca no aparelho
  if (AS) {
    try {
      ['cm-token', 'cm-user'].forEach(k => {
        const v = localStorage.getItem(k);
        if (v) sessionStorage.setItem(k, v);
      });
    } catch (e) {}
  }
  const $ = s => document.querySelector(s);
  let HIDE = false;
  const ACT = {};
  const brl = n =>
    HIDE
      ? 'R$ ••••'
      : (Math.round(n * 100) / 100 + 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = s =>
    String(s).replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const today = new Date();
  const TODAY = iso(today.getFullYear(), today.getMonth(), today.getDate());
  const MESES = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro'
  ];
  const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const ic = (d, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}">${d}</svg>`;
  const ICON = {
    home: ic('<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', 22),
    list: ic('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', 22),
    wallet: ic(
      '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16 15h2M6 6l9-3v3"/>',
      22
    ),
    pie: ic('<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>', 22),
    more: ic(
      '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
      22
    ),
    plus: ic('<path d="M12 5v14M5 12h14"/>', 24),
    left: ic('<path d="M15 6l-6 6 6 6"/>', 16),
    right: ic('<path d="M9 6l6 6-6 6"/>', 16),
    upload: ic('<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>'),
    bill: ic('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    chat: ic('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
    reset: ic('<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>'),
    card: ic('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h3"/>', 18),
    swap: ic('<path d="M7 7h12l-3-3M17 17H5l3 3"/>', 18),
    edit: ic('<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>', 16),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 18),
    shield: ic(
      '<path d="M12 3.5 19 6v5.8c0 4.3-2.9 7.3-7 8.7-4.1-1.4-7-4.4-7-8.7V6z"/><path d="m9 12 2 2 4-4"/>',
      20
    ),
    people: ic(
      '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19.5c0-3.2 2.5-5 5.5-5s5.500 1.800 5.500 5"/><circle cx="17" cy="9.500" r="2.300"/><path d="M16.500 14.600c2.600-.2 4.500 1.400 4.500 4"/>',
      20
    ),
    minus: ic('<path d="M5 12h14"/>', 20),
    eye: ic('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 18),
    eyeoff: ic(
      '<path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.7A16.6 16.6 0 0 0 2 12s4 7 10 7a9.7 9.7 0 0 0 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
      18
    ),
    bell: ic('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/>', 18),
    clip: ic(
      '<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7L9.2 17.2a1.7 1.7 0 0 1-2.4-2.4L14 7.6"/>',
      14
    ),
    sliders: ic(
      '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
      18
    )
  };
  Object.assign(ICON, {
    chart: ic('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', 22),
    ir: ic('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>', 22),
    heart: ic('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', 22),
    repeat: ic('<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>', 22),
    cal: ic('<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>', 22),
    tag: ic('<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><path d="M8 8h.01"/>', 22),
    link: ic('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', 22),
    brief: ic('<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>', 22),
    star: ic('<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>', 22),
    refresh: ic('<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>', 22),
    phone: ic('<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>', 22),
    lock: ic('<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>', 22),
    cart: ic('<path d="M3 4h2l2.4 11h10.2L20 7H6"/><circle cx="9" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>', 22),
    hist: ic('<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 8v4l3 2"/>', 22)
  });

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
  /* ---------- Categorias personalizáveis ---------- */
  const SYS_CATS = ALL_CATS.filter(c => c.tipo === 'sys' || c.mei);
  const ESSENCIAIS = ['salario', 'extra', 'outros', 'vale'];
  const GRUPOS = {
    moradia: 'Casa',
    mercado: 'Alimentação',
    restaur: 'Alimentação',
    transp: 'Transporte',
    saude: 'Saúde',
    lazer: 'Lazer',
    educ: 'Educação',
    assin: 'Lazer',
    compras: 'Compras',
    outros: 'Outros',
    divida: 'Finanças'
  };
  const DEFAULT_ON = ALL_CATS.filter(c => c.tipo !== 'sys' && !c.mei).map(c => c.id);
  // Biblioteca de categorias para o usuário escolher (as já usadas por padrão + sugestões extras)
  const LIB = ALL_CATS.filter(c => c.tipo !== 'sys' && !c.mei).concat([
    { id: 'luz', nome: 'Energia, água e gás', cor: '#c9a66b', tipo: 'out', g: 'Casa' },
    { id: 'internet', nome: 'Internet e telefone', cor: '#6b7d8a', tipo: 'out', g: 'Casa' },
    { id: 'condom', nome: 'Condomínio', cor: '#4a5a43', tipo: 'out', g: 'Casa' },
    { id: 'reforma', nome: 'Reforma e manutenção da casa', cor: '#8a7a5b', tipo: 'out', g: 'Casa' },
    { id: 'combust', nome: 'Combustível', cor: '#7a8a96', tipo: 'out', g: 'Transporte' },
    { id: 'carro', nome: 'Manutenção do carro', cor: '#5d6d7a', tipo: 'out', g: 'Transporte' },
    { id: 'seguro', nome: 'Seguros', cor: '#6f8f8a', tipo: 'out', g: 'Transporte' },
    { id: 'estacion', nome: 'Estacionamento e pedágio', cor: '#8a96a0', tipo: 'out', g: 'Transporte' },
    { id: 'farmacia', nome: 'Farmácia', cor: '#c995a0', tipo: 'out', g: 'Saúde' },
    { id: 'planosaude', nome: 'Plano de saúde', cor: '#a8707b', tipo: 'out', g: 'Saúde' },
    { id: 'academia', nome: 'Academia e esportes', cor: '#7d9a6b', tipo: 'out', g: 'Saúde' },
    { id: 'beleza', nome: 'Beleza e cuidados pessoais', cor: '#c98aa0', tipo: 'out', g: 'Pessoal' },
    { id: 'roupas', nome: 'Roupas e calçados', cor: '#9c7f8f', tipo: 'out', g: 'Pessoal' },
    { id: 'presentes', nome: 'Presentes', cor: '#b5838d', tipo: 'out', g: 'Pessoal' },
    { id: 'doacoes', nome: 'Doações e dízimo', cor: '#8a9a7b', tipo: 'out', g: 'Pessoal' },
    { id: 'delivery', nome: 'Delivery', cor: '#d1b07a', tipo: 'out', g: 'Alimentação' },
    { id: 'bares', nome: 'Bares e saídas', cor: '#b08a52', tipo: 'out', g: 'Alimentação' },
    { id: 'viagem', nome: 'Viagens', cor: '#4b8a9a', tipo: 'out', g: 'Lazer' },
    { id: 'streaming', nome: 'Streaming e jogos', cor: '#7d6a9a', tipo: 'out', g: 'Lazer' },
    { id: 'hobbies', nome: 'Hobbies', cor: '#9a7d5b', tipo: 'out', g: 'Lazer' },
    { id: 'filhos', nome: 'Filhos', cor: '#6aa08a', tipo: 'out', g: 'Família' },
    { id: 'escola', nome: 'Escola e mensalidades', cor: '#5f8a85', tipo: 'out', g: 'Educação' },
    { id: 'pets', nome: 'Pets', cor: '#a38a5b', tipo: 'out', g: 'Família' },
    { id: 'impostos', nome: 'Impostos e taxas', cor: '#c0433b', tipo: 'out', g: 'Finanças' },
    { id: 'tarifas', nome: 'Tarifas bancárias e juros', cor: '#b36a55', tipo: 'out', g: 'Finanças' },
    { id: 'eletron', nome: 'Eletrônicos', cor: '#6b7d8a', tipo: 'out', g: 'Compras' },
    { id: 'decor', nome: 'Casa e decoração', cor: '#9c8f7a', tipo: 'out', g: 'Compras' },
    { id: 'trabalho', nome: 'Trabalho e ferramentas', cor: '#7a7a6b', tipo: 'out', g: 'Trabalho' },
    { id: 'dec13', nome: '13º salário e bônus', cor: '#3f7a4a', tipo: 'in' },
    { id: 'freela', nome: 'Freelance e serviços', cor: '#5b9a6b', tipo: 'in' },
    { id: 'aluguelrec', nome: 'Aluguel recebido', cor: '#8aa36b', tipo: 'in' },
    { id: 'benef', nome: 'Aposentadoria e benefícios', cor: '#6a9a8a', tipo: 'in' },
    { id: 'pensao', nome: 'Pensão recebida', cor: '#7d9a8a', tipo: 'in' },
    { id: 'vendas', nome: 'Vendas', cor: '#9ab06b', tipo: 'in' }
  ]);
  const CATS = [];
  /* serviços e produtos cadastrados no MEI viram categorias de receita */
  const meiItemCat = id => 'mei_i_' + id;
  function meiItensCats() {
    for (let i = CATS.length - 1; i >= 0; i--) if (CATS[i].meiItem) CATS.splice(i, 1);
    let l = [];
    try {
      l = (db && db.mei && db.mei.itens) || [];
    } catch (e) {
      l = [];
    }
    l.forEach(it =>
      CATS.push({
        id: meiItemCat(it.id),
        nome: (it.tipo === 'produto' ? 'Produto: ' : 'Serviço: ') + it.nome,
        cor: '#2f6f8f',
        tipo: 'in',
        mei: true,
        g: 'Serviços e produtos',
        meiItem: true,
        inativo: !!it.arquivado
      })
    );
  }
  function rebuildCats(list) {
    const base = (list && list.length ? list : defaultCats()).filter(
      c => c && c.id && c.nome && (c.tipo === 'in' || c.tipo === 'out')
    );
    CATS.length = 0;
    base.forEach(c =>
      CATS.push({
        id: c.id,
        nome: c.nome,
        cor: c.cor || '#9c8f7a',
        tipo: c.tipo,
        g: c.g || grupoBase(c.id),
        ic: c.ic
      })
    );
    SYS_CATS.forEach(c => CATS.push(c));
    meiItensCats();
    ESSENCIAIS.forEach(id => {
      if (!CATS.some(c => c.id === id)) {
        const b = ALL_CATS.find(c => c.id === id);
        CATS.unshift({ id: b.id, nome: b.nome, cor: b.cor, tipo: b.tipo });
      }
    });
  }
  const grupoBase = id => GRUPOS[id] || (LIB.find(x => x.id === id) || {}).g || 'Outros';
  const defaultCats = () =>
    DEFAULT_ON.map(id => {
      const c = ALL_CATS.find(x => x.id === id);
      return { id: c.id, nome: c.nome, cor: c.cor, tipo: c.tipo, g: grupoBase(c.id) };
    });
  rebuildCats(null);
  /** Garante db.cats: perfis antigos recebem as categorias padrão mais qualquer outra já usada. */
  function ensureCats(d) {
    if (!Array.isArray(d.cats) || !d.cats.length) {
      d.cats = defaultCats();
      const usadas = new Set([
        ...(d.tx || []).map(t => t.cat),
        ...(d.compras || []).map(c => c.cat),
        ...(d.recorr || []).map(r => r.cat),
        ...Object.keys(d.budgets || {})
      ]);
      LIB.forEach(c => {
        if (usadas.has(c.id) && !d.cats.some(x => x.id === c.id))
          d.cats.push({ id: c.id, nome: c.nome, cor: c.cor, tipo: c.tipo });
      });
    }
    ESSENCIAIS.forEach(id => {
      if (!d.cats.some(c => c.id === id)) {
        const b = ALL_CATS.find(c => c.id === id);
        d.cats.push({ id: b.id, nome: b.nome, cor: b.cor, tipo: b.tipo });
      }
    });
    d.cats.forEach(c => {
      if (c.tipo === 'out' && !c.g) c.g = grupoBase(c.id);
    });
    const ov = d.prefs && d.prefs.catColors;
    if (ov)
      d.cats.forEach(c => {
        if (ov[c.id]) {
          c.cor = ov[c.id];
          delete ov[c.id];
        }
      }); // cores antigas passam a viver na categoria
    rebuildCats(d.cats);
    return d;
  }
  const catUsos = id =>
    db.tx.filter(t => t.cat === id || (t.parts || []).some(p => p.cat === id)).length +
    db.compras.filter(c => c.cat === id).length +
    db.recorr.filter(r => r.cat === id).length;

  const catOf = id => {
    const c = CATS.find(x => x.id === id) || CATS.find(x => x.id === 'outros');
    const o = db && db.prefs && db.prefs.catColors && db.prefs.catColors[c.id];
    return o ? { ...c, cor: o } : c;
  };
  const REGRAS2 = [
    [
      /\b(celesc|cemig|enel|copel|cpfl|equatorial|energisa|light|neoenergia|sabesp|sanepar|copasa|casan|embasa|comgas|naturgy)\b|energia el|conta de (luz|agua)/,
      ['luz', 'moradia']
    ],
    [/\b(vivo|claro|tim|oi|net|algar)\b|telefon|fibra|banda larga/, ['internet', 'moradia']],
    [/\bcondominio\b|\bcondom\b/, ['condom', 'moradia']],
    [/\baluguel\b|\blocacao\b/, ['moradia']],
    [/\b(ipiranga|shell|petrobras|br mania|posto)\b|combustiv|gasolina/, ['combust', 'transp']],
    [/\b(uber|99 ?pop|99app|cabify|metro|bilhete unico|onibus)\b/, ['transp']],
    [/sem parar|conectcar|pedagio|estacionamento|\bestapar\b/, ['estacion', 'transp']],
    [/\b(ifood|rappi|uber eats|aiqfome)\b/, ['delivery', 'restaur']],
    [
      /\b(netflix|spotify|disney|hbo|max|prime video|youtube|deezer|globoplay|apple\.com|icloud|google (one|storage))\b/,
      ['streaming', 'assin']
    ],
    [/\b(drogasil|droga raia|raia|pacheco|pague menos|panvel|drogaria|farmac\w*)\b/, ['farmacia', 'saude']],
    [/\b(unimed|amil|bradesco saude|sulamerica|hapvida)\b/, ['planosaude', 'saude']],
    [/\b(smart ?fit|bluefit|academia|gympass|totalpass)\b/, ['academia', 'saude']],
    [/petz|cobasi|petlove|veterinar/, ['pets']],
    [
      /\b(rend pago|rendimentos?|rend\.? )\b|\b(cdb|lci|lca)\b|tesouro|dividendo|juros sobre capital/,
      ['rendim']
    ],
    [/\b(tarifa|tar\.?|anuidade|mensalidade (do )?cartao|pacote de servicos|iof)\b/, ['tarifas', 'outros']],
    [/\b(das|darf|iptu|ipva|imposto|receita federal|gps)\b/, ['impostos']],
    [/\b(salario|folha de pagamento|pagamento de salario|proventos|13o)\b/, ['salario']]
  ];
  /* categoria que o banco ou o cartão informa no extrato -> categoria do app */
  const CAT_BANCO = [
    [/supermerc|grocer|mercado|hortifruti|acougue|padaria|feira|alimentos|armazem/, ['mercado']],
    [/restaur|lanchonete|bar\b|bares|cafe|delivery|fast ?food|refeic|alimentacao|comida|gastronomia/, ['restaur']],
    [/transp|combust|posto|gasolina|uber|taxi|estaciona|pedagio|veiculo|automov|passagem|mobilidade/, ['transp']],
    [/saude|health|farmac|drogar|medic|hospital|clinica|dentista|odont|bem[- ]?estar|laborat/, ['saude']],
    [/lazer|entertain|entreten|diversao|cinema|viagem|turismo|hotel|hospedagem|jogos|cultura|esporte|streaming|show|evento/, ['lazer']],
    [/educ|escola|faculdade|curso|livraria|livro|papelaria|ensino/, ['educ']],
    [/assinatura|servicos digitais|software|apps?\b|telefonia|celular|tv\b/, ['assin']],
    [/moradia|casa\b|casa e|condominio|aluguel|energia|agua\b|luz\b|internet|utilidades|construcao|decoracao|moveis|eletrodomest|reforma/, ['moradia']],
    [/vestuario|shopping|clothing|roupa|calcado|moda|compras|eletronic|informatica|varejo|loja|departamento|presente|beleza|cosmet|perfumaria/, ['compras']],
    [/emprestimo|financiamento|divida|parcelamento de fatura|juros/, ['divida']],
    [/investimento|aplicacao|previdencia/, ['invest']],
    [/tarifa|anuidade|taxa|iof|seguro/, ['tarifas', 'outros']],
    [/imposto|tributo|governo/, ['impostos', 'outros']],
    [/salario|renda|rendimento|provento/, ['salario']]
  ];
  const catDoBanco = txt => {
    const d = Extrato.norm(txt || '');
    if (!d) return null;
    for (const [re, ids] of CAT_BANCO)
      if (re.test(d)) {
        const id = ids.find(i => CATS.some(c => c.id === i));
        return id || null;
      }
    const exato = CATS.find(c => Extrato.norm(c.nome) === d);
    return exato ? exato.id : null;
  };
  const sugere = desc => {
    const d = Extrato.norm(desc);
    for (const [re, ids] of REGRAS2)
      if (re.test(d)) {
        const id = ids.find(i => CATS.some(c => c.id === i));
        if (id) return id;
      }
    return sugereBase(desc);
  };
  const sugereBase = desc => {
    const d = desc.toLowerCase();
    for (const [re, id] of REGRAS) if (new RegExp(re).test(d) && CATS.some(c => c.id === id)) return id;
    return null;
  };

  /* ---------- Personalização ---------- */
  const WIDGETS = [
    { id: 'saldo', nome: 'Saldo total' },
    { id: 'foco', nome: 'Seu foco agora: o que merece atenção' },
    { id: 'alertas', nome: 'Alertas e avisos' },
    { id: 'projecao', nome: 'Saldo projetado e quanto posso gastar' },
    { id: 'vale', nome: 'Vale alimentação / refeição' },
    { id: 'casa', nome: 'Casa: gastos compartilhados' },
    { id: 'saldos', nome: 'Saldo por conta bancária' },
    { id: 'cartoes', nome: 'Cartões: limite e faturas' },
    { id: 'resumo', nome: 'Receitas, despesas e resultado do mês' },
    { id: 'evolucao', nome: 'Evolução (receitas × despesas)' },
    { id: 'gastos', nome: 'Gastos por categoria' },
    { id: 'orcamento', nome: 'Resumo do orçamento' },
    { id: 'ultimos', nome: 'Últimos lançamentos' },
    { id: 'contas', nome: 'Próximos vencimentos' },
    { id: 'metas', nome: 'Progresso das metas' },
    { id: 'saude', nome: 'Saúde financeira' },
    { id: 'patrimonio', nome: 'Patrimônio líquido' },
    { id: 'mei', nome: 'Meu MEI: faturamento e DAS (Pro)' },
    { id: 'cm', nome: 'CM: diagnóstico e consultoria' }
  ];
  const DEF_HIDDEN = ['saldos', 'gastos', 'orcamento', 'ultimos', 'contas', 'metas', 'saude', 'patrimonio'];
  const PRESETS = [
    { id: 'juno', nome: 'Juno', p: '#0e7c86', a: '#c97a1e', bg: '#f6f5f2', h: '#10233a' },
    { id: 'oceano', nome: 'Oceano', p: '#1f4e5f', a: '#d08c3c', bg: '#f4f7f8' },
    { id: 'vinho', nome: 'Vinho', p: '#6b2d3c', a: '#b8935a', bg: '#faf6f4' },
    { id: 'violeta', nome: 'Violeta', p: '#4b3f72', a: '#d29a5c', bg: '#f7f5fa' },
    { id: 'grafite', nome: 'Grafite', p: '#2e3440', a: '#c28b4a', bg: '#f5f5f4' },
    { id: 'oliva', nome: 'Oliva (antigo)', p: '#3f4c39', a: '#b18a52', bg: '#f8f6f1' }
  ];
  const COLORS = [
    '#2b8a66',
    '#16405a',
    '#2f6f8f',
    '#6a4c93',
    '#b5838d',
    '#c0433b',
    '#c97a1e',
    '#7d5a3c',
    '#2e3440',
    '#6b7d8a'
  ];
  const themeOf = t => ({ preset: t.id || t.preset, p: t.p, a: t.a, bg: t.bg, h: t.h || null });
  function normPrefs(p) {
    p = p || {};
    const ids = WIDGETS.map(w => w.id);
    const order = (p.order || []).filter(i => ids.includes(i));
    ['vale', 'casa'].forEach(w => {
      if (!order.includes(w) && order.length) {
        const k = order.indexOf('projecao');
        order.splice(k < 0 ? order.length : k + 1, 0, w);
      }
    });
    if (order.length && !order.includes('foco')) {
      const k = order.indexOf('saldo');
      order.splice(k < 0 ? 0 : k + 1, 0, 'foco');
    }
    ids.forEach(i => {
      if (!order.includes(i)) order.push(i);
    });
    return {
      order,
      cc: p.cc || {},
      hidden: (p.hidden || DEF_HIDDEN).filter(i => ids.includes(i)),
      temaJuno: true,
      theme: {
        ...themeOf(PRESETS[0]),
        modo: 'claro',
        ...(!p.temaJuno && p.theme && p.theme.preset === 'oliva'
          ? { modo: p.theme.modo || 'claro' }
          : p.theme || {})
      },
      catColors: p.catColors || {},
      orcAberto: p.orcAberto || {},
      oculto: !!p.oculto,
      familia: false, // o antigo modo "família num só app" foi substituído pela casa compartilhada (cada pessoa com o seu app)
      pin: p.pin || null,
      ultBackup: p.ultBackup || null,
      avisos: !!p.avisos,
      orcOff: !!p.orcOff,
      alertIgn: p.alertIgn || {},
      orcx: p.orcx || {},
      txCen: p.txCen === 'mei' ? 'mei' : 'pessoal',
      contaPad: { out: (p.contaPad && p.contaPad.out) || '', in: (p.contaPad && p.contaPad.in) || '' }
    };
  }
  function applyTheme() {
    const t = db.prefs.theme,
      root = document.documentElement,
      r = root.style;
    const dark =
      t.modo === 'escuro' ||
      (t.modo === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    const v = (k, x) => r.setProperty(k, x);
    v('--gold', t.a);
    v('--hero-a', dark ? `color-mix(in srgb, ${t.h || t.p} 70%, #000000)` : t.h || t.p);
    v('--hero-b', t.h ? t.p : `color-mix(in srgb, ${t.p} 78%, #ffffff)`);
    if (dark) {
      v('--olive-dark', `color-mix(in srgb, ${t.p} 55%, #ffffff)`);
      v('--olive', `color-mix(in srgb, ${t.p} 45%, #ffffff)`);
      v('--bg', '#0d1822');
      v('--bg-alt', '#122130');
      v('--border', '#223446');
      v('--card', '#14212f');
      v('--text', '#e8eef3');
      v('--muted', '#9fb0be');
      v('--heading', '#e3eef3');
      v('--tabbg', 'rgba(13,24,34,.96)');
    } else {
      v('--olive-dark', t.p);
      v('--olive', `color-mix(in srgb, ${t.p} 78%, #ffffff)`);
      v('--bg', t.bg);
      v('--bg-alt', `color-mix(in srgb, ${t.bg} 93%, #000000)`);
      v('--border', `color-mix(in srgb, ${t.bg} 88%, #000000)`);
      v('--card', '#ffffff');
      v('--text', '#17202b');
      v('--muted', '#5b6672');
      v('--heading', t.h || t.p);
      v('--tabbg', 'rgba(255,255,255,.96)');
    }
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = dark ? '#0d1822' : t.h || t.p;
  }

  /* ---------- Datas e lógica de cartão (competência, fechamento, vencimento) ---------- */
  const parseISO = s => {
    const [y, m, d] = s.split('-').map(Number);
    return { y, m: m - 1, d };
  };
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  const addM = (y, m, k) => {
    const t = y * 12 + m + k;
    return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
  };
  const ymKey = (y, m) => `${y}-${pad(m + 1)}`;
  const keyParts = k => {
    const [y, m] = k.split('-').map(Number);
    return { y, m: m - 1 };
  };
  const keyAdd = (key, k) => {
    const p = keyParts(key),
      a = addM(p.y, p.m, k);
    return ymKey(a.y, a.m);
  };
  const addMonths = (s, k) => {
    const { y, m, d } = parseISO(s),
      a = addM(y, m, k);
    return iso(a.y, a.m, Math.min(d, dim(a.y, a.m)));
  };
  const fmtD = s => s.split('-').reverse().slice(0, 2).join('/');
  const mesAno = k => {
    const p = keyParts(k);
    return `${MESES[p.m].slice(0, 3)}/${p.y}`;
  };
  /* A fatura é identificada pelo mês de fechamento (competência). Compra até o dia de fechamento entra na fatura do mês; depois, na seguinte. */
  const faturaFor = (data, card) => {
    const { y, m, d } = parseISO(data),
      a = addM(y, m, d > card.fecha ? 1 : 0);
    return ymKey(a.y, a.m);
  };
  const fechaDe = (key, card) => {
    const p = keyParts(key);
    return iso(p.y, p.m, Math.min(card.fecha, dim(p.y, p.m)));
  };
  const vencDe = (key, card) => {
    const p = keyParts(key),
      a = addM(p.y, p.m, card.vence > card.fecha ? 0 : 1);
    return iso(a.y, a.m, Math.min(card.vence, dim(a.y, a.m)));
  };
  const cardOf = id => db.cards.find(c => c.id === id);
  const accOf = id => db.accounts.find(a => a.id === id);
  function parcelasDe(c, card) {
    card = card || cardOf(c.cartao);
    if (!card) return [];
    const base = c.fat || faturaFor(c.data, card),
      n = c.n,
      v = Math.round((c.total / n) * 100) / 100,
      out = [];
    let soma = 0;
    for (let i = 0; i < n; i++) {
      let val = i === n - 1 ? Math.round((c.total - soma) * 100) / 100 : v;
      soma += val;
      let fat = keyAdd(base, i),
        data = addMonths(c.data, i);
      if (c.ant && i + 1 >= c.ant.de) {
        fat = c.ant.key;
        data = c.ant.data;
        val = Math.round(val * (1 - c.ant.desc / 100) * 100) / 100;
      }
      out.push({
        id: c.id + '#' + (i + 1),
        cid: c.id,
        data,
        desc: n > 1 ? `${c.desc} (${i + 1}/${n})` : c.desc,
        valor: -val,
        cat: c.cat,
        cartao: card.id,
        fat,
        parcela: i + 1,
        n,
        estorno: !!c.estorno,
        tags: c.tags,
        portador: c.portador,
        parts: c.parts,
        rachar: c.rachar,
        anexo: c.anexo,
        quem: c.quem
      });
    }
    return out;
  }
  /* todas as parcelas de um cartão: compras + anuidade (diluída em 12x) */
  function cardParcelas(card, compras) {
    const out = [];
    (compras || db.compras).forEach(c => {
      if (c.cartao === card.id) parcelasDe(c, card).forEach(p => out.push(p));
    });
    if (card.anuidade && card.anuidade.valor > 0) {
      const n = 12,
        v = Math.round((card.anuidade.valor / n) * 100) / 100;
      for (let i = 0; i < n; i++) {
        const key = keyAdd(card.anuidade.desde, i);
        out.push({
          id: 'anu:' + card.id + ':' + key,
          cid: 'anu',
          data: fechaDe(key, card),
          desc: `Anuidade (${i + 1}/${n})`,
          valor: -v,
          cat: 'outros',
          cartao: card.id,
          fat: key,
          parcela: i + 1,
          n,
          sintetico: true,
          tags: ['anuidade']
        });
      }
    }
    return out;
  }

  /* ---------- Dados ---------- */
  function seed(days = 400) {
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
      pick = a => a[Math.floor(rnd() * a.length)];
    const kAgo = k => {
      const a = addM(today.getFullYear(), today.getMonth(), -k);
      return ymKey(a.y, a.m);
    };
    const accounts = [
      {
        id: 'a1',
        nome: 'Conta Corrente',
        banco: 'Banco Verde',
        tipo: 'corrente',
        cor: '#2b8a66',
        inicial: 3000,
        dono: 'p1'
      },
      {
        id: 'a2',
        nome: 'Conta Digital',
        banco: 'Banco Roxo',
        tipo: 'corrente',
        cor: '#6a4c93',
        inicial: 400,
        dono: 'p2'
      },
      {
        id: 'a3',
        nome: 'Poupança',
        banco: 'Banco Verde',
        tipo: 'poupanca',
        cor: '#c97a1e',
        inicial: 5000,
        dono: 'comum'
      },
      {
        id: 'a4',
        nome: 'Carteira',
        banco: 'Dinheiro',
        tipo: 'carteira',
        cor: '#7d5a3c',
        inicial: 600,
        dono: 'p1'
      }
    ];
    const cards = [
      {
        id: 'c1',
        nome: 'Platinum',
        banco: 'Banco Ouro',
        bandeira: 'Visa',
        final: '4821',
        limite: 12000,
        fecha: 20,
        vence: 27,
        conta: 'a1',
        cor: '#2f3e46',
        dono: 'p1',
        juros: 12,
        anuidade: { valor: 480, desde: kAgo(6) },
        adicionais: [{ id: 'ad1', nome: 'Cônjuge', final: '7710' }]
      },
      {
        id: 'c2',
        nome: 'Roxo Gold',
        banco: 'Banco Roxo',
        bandeira: 'Mastercard',
        final: '9034',
        limite: 6000,
        fecha: 5,
        vence: 12,
        conta: 'a2',
        cor: '#6a4c93',
        dono: 'p2',
        juros: 14,
        anuidade: null,
        adicionais: []
      }
    ];
    const recorr = [
      {
        id: 'r1',
        nome: 'Salário',
        tipo: 'in',
        valor: 8500,
        cat: 'salario',
        conta: 'a1',
        dia: 1,
        inicio: '2000-01'
      },
      {
        id: 'r2',
        nome: 'Aluguel',
        tipo: 'out',
        valor: 2200,
        cat: 'moradia',
        conta: 'a1',
        dia: 10,
        inicio: '2000-01'
      },
      {
        id: 'r3',
        nome: 'Condomínio',
        tipo: 'out',
        valor: 650,
        cat: 'moradia',
        conta: 'a1',
        dia: 10,
        inicio: '2000-01'
      },
      {
        id: 'r4',
        nome: 'Energia elétrica',
        tipo: 'out',
        valor: 230,
        cat: 'moradia',
        conta: 'a1',
        dia: 15,
        inicio: '2000-01',
        variavel: true
      },
      {
        id: 'r5',
        nome: 'Internet fibra',
        tipo: 'out',
        valor: 119.9,
        cat: 'moradia',
        conta: 'a1',
        dia: 20,
        inicio: '2000-01'
      },
      {
        id: 'r7',
        nome: 'Celular',
        tipo: 'out',
        valor: 99,
        cat: 'assin',
        conta: 'a1',
        dia: 25,
        inicio: '2000-01'
      },
      {
        id: 'r6',
        nome: 'Plano de saúde',
        tipo: 'out',
        valor: 480,
        cat: 'saude',
        conta: 'a1',
        dia: 28,
        inicio: '2000-01'
      },
      {
        id: 'r8',
        nome: 'Academia',
        tipo: 'out',
        valor: 120,
        cat: 'saude',
        conta: 'a2',
        dia: 12,
        inicio: '2000-01'
      }
    ];
    const dividas = [
      {
        id: 'd1',
        nome: 'Financiamento do carro',
        tipo: 'Financiamento',
        credor: 'Banco Ouro',
        parcelas: 48,
        valorParcela: 890,
        taxa: 1.5,
        dia: 15,
        conta: 'a1',
        pagasAntes: 6
      },
      {
        id: 'd2',
        nome: 'Empréstimo pessoal',
        tipo: 'Empréstimo',
        credor: 'Banco Roxo',
        parcelas: 24,
        valorParcela: 450,
        taxa: 2.2,
        dia: 5,
        conta: 'a2',
        pagasAntes: 2
      }
    ];
    const mkHist = atual =>
      Array.from({ length: 14 }, (_, i) => ({
        mes: kAgo(13 - i),
        valor: Math.round(atual * (1 - 0.011 * (13 - i)) * 100) / 100
      }));
    const invest = [
      {
        id: 'i1',
        nome: 'CDB 110% do CDI',
        tipo: 'Renda fixa',
        inst: 'Banco Verde',
        aplicado: 12000,
        atual: 12950
      },
      {
        id: 'i2',
        nome: 'Tesouro Selic',
        tipo: 'Renda fixa',
        inst: 'Corretora Azul',
        aplicado: 8000,
        atual: 8420
      },
      {
        id: 'i3',
        nome: 'Ações e FIIs',
        tipo: 'Renda variável',
        inst: 'Corretora Azul',
        aplicado: 5000,
        atual: 5600
      },
      {
        id: 'i4',
        nome: 'Previdência privada',
        tipo: 'Previdência',
        inst: 'Banco Ouro',
        aplicado: 6000,
        atual: 6310
      }
    ].map(i => ({ ...i, hist: mkHist(i.atual) }));
    const tx = [],
      compras = [];
    let n = 0;
    const add = (data, desc, valor, cat, conta, extra) =>
      tx.push({ id: 't' + n++, data, desc, valor, cat, conta, ...extra });
    const buy = (data, desc, total, cat, cartao, np = 1, extra) =>
      compras.push({ id: 'p' + n++, cartao, data, desc, total, n: np, cat, ...extra });
    for (let k = 13; k >= 0; k--) {
      const d0 = new Date(today.getFullYear(), today.getMonth() - k, 1),
        y = d0.getFullYear(),
        m = d0.getMonth(),
        rm = ymKey(y, m);
      const last = k === 0 ? today.getDate() : dim(y, m),
        rc = id => ({ rec: id, recMes: rm });
      const put = (dia, ...a) => {
        if (dia <= last) add(iso(y, m, dia), ...a);
      };
      const buyp = (dia, d, t, c, cd, np, extra) => {
        if (dia <= last) buy(iso(y, m, dia), d, t, c, cd, np, extra);
      };
      put(1, 'Salário', 8500, 'salario', 'a1', rc('r1'));
      if (k % 2 === 0) put(12, 'Rendimento CDB', 95 + Math.round(rnd() * 40), 'rendim', 'a3');
      if (k === 2 || k === 7)
        put(18, 'Freelance — projeto site', 1800, 'extra', 'a2', { tags: ['trabalho'] });
      if (6 <= last) {
        const g = 'x' + n++;
        add(iso(y, m, 6), 'Conta Corrente → Conta Digital', -1200, 'transf', 'a1', { transf: g });
        add(iso(y, m, 6), 'Conta Corrente → Conta Digital', 1200, 'transf', 'a2', { transf: g });
      }
      if (7 <= last) {
        const g = 'x' + n++;
        add(iso(y, m, 7), 'Conta Corrente → Poupança', -800, 'transf', 'a1', { transf: g });
        add(iso(y, m, 7), 'Conta Corrente → Poupança', 800, 'transf', 'a3', { transf: g });
      }
      put(10, 'Aluguel', -2200, 'moradia', 'a1', rc('r2'));
      put(10, 'Condomínio', -650, 'moradia', 'a1', rc('r3'));
      put(15, 'Energia elétrica', -(190 + Math.round(rnd() * 70)), 'moradia', 'a1', rc('r4'));
      put(20, 'Internet fibra', -119.9, 'moradia', 'a1', rc('r5'));
      put(28, 'Plano de saúde', -480, 'saude', 'a1', rc('r6'));
      put(25, 'Celular', -99, 'assin', 'a1', rc('r7'));
      put(12, 'Academia', -120, 'saude', 'a2', rc('r8'));
      put(15, 'Financiamento do carro', -890, 'divida', 'a1', { divida: 'd1', recMes: rm });
      put(5, 'Empréstimo pessoal', -450, 'divida', 'a2', { divida: 'd2', recMes: rm });
      put(9, 'Padaria (dinheiro)', -(12 + Math.round(rnd() * 18)), 'restaur', 'a4');
      buyp(8, 'Netflix', 44.9, 'assin', 'c1');
      buyp(8, 'Spotify', 23.9, 'assin', 'c2');
      [3, 9, 14, 21, 27].forEach(d =>
        buyp(
          d,
          pick(['Supermercado Pão de Açúcar', 'Atacadão', 'Carrefour', 'Mercado do bairro', 'Assaí']),
          150 + Math.round(rnd() * 260),
          'mercado',
          'c1',
          1,
          rnd() > 0.7 ? { portador: 'ad1' } : undefined
        )
      );
      [2, 6, 11, 16, 22, 26].forEach(d =>
        buyp(
          d,
          pick(['iFood', 'Restaurante Sabor', 'Padaria Central', 'Burger House', 'Pizzaria Napoli']),
          35 + Math.round(rnd() * 95),
          'restaur',
          rnd() > 0.6 ? 'c2' : 'c1'
        )
      );
      [4, 13, 19, 25].forEach(d =>
        buyp(
          d,
          pick(['Uber', '99 Pop', 'Posto Shell', 'Posto Ipiranga']),
          22 + Math.round(rnd() * 120),
          'transp',
          'c1'
        )
      );
      if (rnd() > 0.4) buyp(17, 'Farmácia Drogaria', 40 + Math.round(rnd() * 120), 'saude', 'c2');
      if (rnd() > 0.5) buyp(23, 'Cinema + jantar', 90 + Math.round(rnd() * 140), 'lazer', 'c2');
      if (rnd() > 0.4) buyp(18, 'Amazon', 60 + Math.round(rnd() * 260), 'compras', 'c2');
      if (k === 0) buyp(2, 'Show — ingresso', 280, 'lazer', 'c2');
    }
    const mAgo = (k, d) => {
      const a = addM(today.getFullYear(), today.getMonth(), -k);
      return iso(a.y, a.m, d);
    };
    buy(mAgo(3, 12), 'Notebook', 4500, 'compras', 'c1', 10, { tags: ['trabalho'] });
    buy(mAgo(5, 8), 'Geladeira', 3600, 'compras', 'c1', 12, { tags: ['casa'] });
    buy(mAgo(2, 15), 'Viagem de férias', 3000, 'lazer', 'c2', 6, { tags: ['férias'] });
    buy(mAgo(1, 3), 'Curso de inglês', 1800, 'educ', 'c2', 6);
    buy(mAgo(1, 10), 'Mercado + produtos de limpeza', 360, 'mercado', 'c1', 1, {
      parts: [
        { cat: 'mercado', valor: 260 },
        { cat: 'compras', valor: 100 }
      ]
    });
    buy(mAgo(1, 14), 'Estorno — Amazon', -129.9, 'compras', 'c2', 1, { estorno: true });
    buy(mAgo(0, 1), 'Jantar de aniversário', 480, 'restaur', 'c1', 1, {
      rachar: 4,
      quem: 'p1',
      tags: ['família']
    });
    const cut = new Date(today.getTime() - days * 864e5),
      cutoff = iso(cut.getFullYear(), cut.getMonth(), cut.getDate());
    const T = tx.filter(t => t.data >= cutoff),
      C = compras.filter(c => c.data >= cutoff && c.data <= TODAY);
    const faturas = {};
    cards.forEach(card => {
      const tot = {};
      cardParcelas(card, C).forEach(p => {
        tot[p.fat] = (tot[p.fat] || 0) - p.valor;
      });
      Object.keys(tot).forEach(key => {
        const v = vencDe(key, card);
        if (v < TODAY) {
          const id = 'tf' + n++;
          T.push({
            id,
            data: v,
            desc: `Fatura ${card.nome} ${mesAno(key)}`,
            valor: -Math.round(tot[key] * 100) / 100,
            cat: 'fatura',
            conta: card.conta,
            fatura: { cartao: card.id, key }
          });
          faturas[card.id + '|' + key] = { paga: true, em: v, conta: card.conta, txId: id };
        }
      });
    });
    const goals = [
      { id: 'g1', nome: 'Reserva de emergência', alvo: 30000, atual: 14200, prazo: 'dez/2027' },
      { id: 'g2', nome: 'Viagem de férias', alvo: 8000, atual: 3100, prazo: 'jul/2027' },
      { id: 'g3', nome: 'Entrada do carro', alvo: 25000, atual: 4800, prazo: 'dez/2028' }
    ];
    return {
      accounts,
      cards,
      compras: C,
      tx: T,
      faturas,
      recorr,
      dividas,
      invest,
      goals,
      pessoas: [
        { id: 'p1', nome: 'Você' },
        { id: 'p2', nome: 'Cônjuge' }
      ],
      consent: [],
      agenda: [],
      mei: MEI0(),
      onboarded: true,
      budgets: Object.fromEntries(ALL_CATS.filter(c => c.limite).map(c => [c.id, c.limite])),
      cats: defaultCats(),
      prefs: normPrefs()
    };
  }
  const carteira = () => ({
    id: 'a-carteira',
    nome: 'Carteira',
    banco: 'Carteira',
    tipo: 'carteira',
    cor: '#7d5a3c',
    inicial: 0,
    dono: 'p1'
  });
  function emptyDb(prefs) {
    return {
      accounts: [carteira()],
      cards: [],
      compras: [],
      tx: [],
      faturas: {},
      recorr: [],
      dividas: [],
      invest: [],
      goals: [],
      pessoas: [
        { id: 'p1', nome: 'Você' },
        { id: 'p2', nome: 'Cônjuge' }
      ],
      consent: [],
      agenda: [],
      mei: MEI0(),
      onboarded: false,
      budgets: {},
      cats: defaultCats(),
      prefs: normPrefs(prefs)
    };
  }
  let db;
  try {
    db = JSON.parse(LS.getItem(KEY));
  } catch (e) {}
  if (!db || !db.tx || !db.cards) db = window.CM_CONFIG && window.CM_CONFIG.api ? emptyDb() : seed();
  db.prefs = normPrefs(db.prefs);
  ['recorr', 'dividas', 'invest', 'consent', 'agenda'].forEach(k => {
    db[k] = db[k] || [];
  });
  db.pessoas = db.pessoas || [{ id: 'p1', nome: 'Você' }];
  normMei(db);
  db.regras = db.regras || {};
  db.importacoes = db.importacoes || [];
  db.impMap = db.impMap || {};
  ensureCats(db);
  HIDE = !!db.prefs.oculto;
  let SYNC = null,
    ver = 0;
  let saveFail = 0;
  let fixCache = null; /* contas fixas detectadas: refeito só quando os dados mudam */
  let buscaT = 0;
  const save = () => {
    fixCache = null;
    try {
      LS.setItem(KEY, JSON.stringify(db));
      saveFail = 0;
    } catch (e) {
      // armazenamento cheio, bloqueado ou modo privado: avisa em vez de perder dados em silêncio
      if (!saveFail || Date.now() - saveFail > 45000) {
        saveFail = Date.now();
        try {
          toast('Não foi possível salvar neste aparelho. Baixe um backup agora (Mais › Segurança).');
        } catch (e2) {}
      }
    }
    ver++;
    if (SYNC && SYNC.loggedIn()) SYNC.schedule();
    widgetSoon();
  };
  applyTheme();
  // pede ao navegador para não apagar os dados do app por falta de uso (iOS/Safari limpam o que não é persistente)
  try {
    if (!AS && navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (e) {}

  /* ---------- Derivados ---------- */
  let pessoa = 'all',
    showSearch = false,
    tab = 'home',
    sub = null,
    ym = { y: today.getFullYear(), m: today.getMonth() };
  let filtro = 'todos',
    busca = '',
    acc = 'all',
    accSeg = 'contas',
    planSeg = 'orc',
    det = null,
    fk = null,
    impAcc = null,
    goTop = false;
  const compKey = t => t.comp || t.data.slice(0, 7);
  const monthOf = t => t.data.slice(0, 7) === ymKey(ym.y, ym.m);
  const isFlux = t => !t.transf && !t.fatura && !t.invest && !t.reemb && !t.ret && !(meiOn() && empOf(t));
  const contasLivres = () => pfContas().filter(a => a.tipo !== 'beneficio');
  const pfContas = () => db.accounts.filter(a => !(meiOn() && a.mei));
  const pfCards = () => db.cards.filter(c => !(meiOn() && c.corp));
  function empOf(t) {
    if (t.emp !== undefined) return !!t.emp;
    if (t.cartao) {
      const k = cardOf(t.cartao);
      return !!(k && k.corp);
    }
    const a = t.conta ? accOf(t.conta) : null;
    return !!(a && a.mei);
  }
  const quemOf = t => t.quem || (origemOf(t) || {}).dono || 'comum';
  const pessoaNome = id =>
    id === 'comum' ? 'Compartilhado' : (db.pessoas.find(p => p.id === id) || {}).nome || '';
  /* valor efetivo: considera rateio (só a minha parte) e estorno (reduz despesa) */
  /* Rateio: enquanto os outros não devolvem, tudo saiu do seu bolso; cada reembolso recebido reduz o seu gasto até sobrar só a sua parte. */
  const minhaParte = (src, tot) =>
    src.minha != null && src.minha >= 0 && src.minha <= tot ? src.minha : tot / src.rachar;
  const racFrac = t => {
    if (t.valor >= 0 || t.estorno) return 0;
    const src = rachaSrc(t.id);
    if (!src || !(src.rachar > 1)) return 0;
    const f = rachaFalta(src);
    return f > 0 ? Math.min(1, rachaResta(src) / f) : 0;
  };
  const eff = t =>
    t.rachar > 1 && (t.valor < 0 || t.estorno)
      ? (() => {
          const fr = minhaParte(t, Math.abs(t.valor)) / Math.abs(t.valor);
          return t.valor * (fr + (1 - fr) * racFrac(t));
        })()
      : t.valor;
  const rd = l => {
    let r = 0,
      d = 0;
    l.forEach(t => {
      if (!isFlux(t)) return;
      const v = eff(t);
      if (t.estorno) d -= v;
      else if (v > 0) r += v;
      else d -= v;
    });
    return { r, d };
  };
  const sum = a => a.reduce((s, t) => s + t.valor, 0);
  const saldo = a => Math.round((a.inicial + sum(db.tx.filter(t => t.conta === a.id))) * 100) / 100;
  const allTx = () => {
    const o = db.tx.slice();
    db.cards.forEach(c => cardParcelas(c).forEach(p => o.push(p)));
    return o;
  };
  const scope = () => {
    let l = allTx();
    if (acc.startsWith('a:')) l = l.filter(t => t.conta === acc.slice(2));
    else if (acc.startsWith('c:')) l = l.filter(t => t.cartao === acc.slice(2));
    if (db.prefs.familia && pessoa !== 'all') l = l.filter(t => quemOf(t) === pessoa);
    return l;
  };
  function gastosPorCat(list) {
    const o = {};
    list.forEach(t => {
      if (!isFlux(t)) return;
      const v = eff(t);
      if (!(t.estorno || v < 0)) return;
      const amt = -v;
      if (t.parts && t.parts.length) {
        const tot = t.parts.reduce((s, p) => s + p.valor, 0) || 1;
        t.parts.forEach(p => {
          o[p.cat] = (o[p.cat] || 0) + (amt * p.valor) / tot;
        });
      } else o[t.cat] = (o[t.cat] || 0) + amt;
    });
    return o;
  }
  const paga = (card, key) => !!db.faturas[card.id + '|' + key];
  function cardStats(card) {
    const atual = faturaFor(TODAY, card);
    let usado = 0,
      fechada = 0,
      aberta = 0,
      futuras = 0;
    cardParcelas(card).forEach(p => {
      if (paga(card, p.fat)) return;
      const v = -p.valor;
      usado += v;
      if (p.fat < atual) fechada += v;
      else if (p.fat === atual) aberta += v;
      else futuras += v;
    });
    return { atual, usado, fechada, aberta, futuras, disp: card.limite - usado };
  }
  function keysOf(card) {
    const ks = new Set([faturaFor(TODAY, card)]);
    cardParcelas(card).forEach(p => ks.add(p.fat));
    return [...ks].sort();
  }
  function faturaInfo(card, key) {
    const parcelas = cardParcelas(card).filter(p => p.fat === key);
    parcelas.sort((a, b) => b.data.localeCompare(a.data));
    const total = Math.round(-sum(parcelas) * 100) / 100,
      fecha = fechaDe(key, card),
      venc = vencDe(key, card),
      atual = faturaFor(TODAY, card),
      pg = db.faturas[card.id + '|' + key];
    const status = pg
      ? 'paga'
      : key > atual
        ? 'futura'
        : TODAY > venc
          ? 'vencida'
          : TODAY > fecha
            ? 'fechada'
            : 'aberta';
    return { key, parcelas, total, fecha, venc, status, pg };
  }

  /* ---------- Componentes ---------- */
  const dot = c => catIc(c, 38);
  const dotc = cor => `<i class="cd" style="background:${cor}"></i>`;
  const ini = s => esc(s.trim().slice(0, 2));
  const TIPOS = {
    corrente: 'Conta corrente',
    poupanca: 'Poupança',
    carteira: 'Carteira',
    investimento: 'Investimentos',
    beneficio: 'Vale alimentação / refeição'
  };
  const fmtDay = d => {
    const dt = new Date(d + 'T12:00:00');
    return d === TODAY ? 'Hoje' : `${DIAS[dt.getDay()]}, ${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}`;
  };
  const origemOf = t => (t.cartao ? cardOf(t.cartao) : accOf(t.conta));
  const txItem = t => {
    const o = origemOf(t),
      org =
        (o ? `${dotc(o.cor)}${esc(o.nome)}` : '') + (meiOn() && empOf(t) && tab !== 'tx' ? ' <b class="meib">MEI</b>' : ''),
      sg = t.valor > 0 ? '+' : '−';
    let av,
      sub,
      cls = '',
      act = `data-act="edit" data-id="${t.id}"`,
      extra = '';
    if (t.previsto) {
      const c = catOf(t.cat),
        atras = t.data < TODAY;
      av = `<div class="dot ghost" style="border-color:${c.cor};color:${c.cor}">${esc(c.nome.slice(0, 2))}</div>`;
      sub = `<b class="pv ${atras ? 'late' : ''}">${atras ? 'Atrasado' : t.estimado ? 'Fixa estimada' : 'Previsto'}</b>${org ? ' · ' + org : ''}`;
      act = `data-act="confirmrec" data-id="${t.id}"`;
      extra = `<button class="btn sm" data-act="confirmrec" data-id="${t.id}">${t.valor > 0 ? 'Receber' : 'Pagar'}</button>`;
    } else if (t.transf) {
      av = `<div class="dot" style="background:#6b7d8a">${ICON.swap}</div>`;
      sub = `Transferência · ${org}`;
      cls = 'muted';
    } else if (t.fatura) {
      av = `<div class="dot" style="background:#9c8f7a">${ICON.card}</div>`;
      sub = `Pagamento de fatura · ${org}`;
      cls = 'muted';
    } else if (t.invest) {
      av = `<div class="dot" style="background:#2f6f8f">${ICON.swap}</div>`;
      sub = `Aplicação · ${org}`;
      cls = 'muted';
    } else if (t.reemb) {
      av = `<div class="dot" style="background:#7d9a6b">${ICON.swap}</div>`;
      sub = `Reembolso recebido · ${org}`;
      cls = 'pos';
    } else {
      const c = catOf(t.cat);
      av = dot(c);
      sub = `${esc(c.nome)}${t.estorno ? ' · estorno' : ''} · ${org}`;
      cls = t.valor > 0 ? 'pos' : '';
    }
    if (selMode && tab === 'tx' && !t.previsto && db.tx.some(x => x.id === t.id)) {
      act = `data-act="txpick" data-id="${t.id}"`;
      av = `<div class="selbox ${selIds.has(t.id) ? 'on' : ''}"></div>` + av;
    }
    const quem = db.prefs.familia && !t.previsto ? ` · ${esc(pessoaNome(quemOf(t)))}` : '';
    const tg =
      (t.rachar > 1
        ? `<u>dividido por ${t.rachar}${racFrac(t) > 0 ? ' · aguardando reembolso' : ''}</u>`
        : '') +
      (t.parts ? '<u>dividido em categorias</u>' : '') +
      (t.conc ? '<u>quebrado</u>' : '') +
      (t.parc ? `<u>parcela ${t.parc.n}/${t.parc.m}</u>` : '') +
      (t.recq ? `<u>mensal ${t.recq === 'fixo' ? 'fixo' : 'variável'}</u>` : '') +
      (t.comp && t.comp !== t.data.slice(0, 7) ? `<u>competência ${mesAno(t.comp)}</u>` : '') +
      (t.venc ? `<u>vence ${fmtD(t.venc)}</u>` : '') +
      (t.portador
        ? `<u>adicional ${esc(((cardOf(t.cartao) || { adicionais: [] }).adicionais.find(x => x.id === t.portador) || {}).nome || '')}</u>`
        : '') +
      (t.tags || []).map(x => `<u>#${esc(x)}</u>`).join('') +
      (t.contrato ? `<u>contrato: ${esc(((db.mei.contratos || []).find(x => x.id === t.contrato) || { desc: '' }).desc)}</u>` : '') +
      (t.anexo ? `<u>${ICON.clip} comprovante</u>` : '');
    const v =
      t.rachar > 1 && t.valor < 0
        ? `<div class="val">${sg}${brl(Math.abs(t.valor))}${racFrac(t) > 0 ? `<small class="neg">a receber ${brl((Math.abs(t.valor) - minhaParte(t, Math.abs(t.valor))) * racFrac(t))}</small>` : `<small>sua parte ${brl(minhaParte(t, Math.abs(t.valor)))}</small>`}</div>`
        : `<div class="val ${cls}">${sg}${brl(Math.abs(t.valor))}</div>`;
    return `<div class="item" ${act}>${av}<div class="mid"><b>${esc(t.desc)}</b><span>${sub}${quem}</span>${tg ? `<span class="tags">${tg}</span>` : ''}</div>${v}${extra}</div>`;
  };
  /* lançamento quebrado: uma linha com o total e o fornecedor; os pedaços podem ser recolhidos */
  const qFechados = new Set();
  ACT.qtoggle = (b, d) => {
    if (qFechados.has(d.q)) qFechados.delete(d.q);
    else qFechados.add(d.q);
  };
  const itensDoDia = itens => {
    const vistos = new Set(),
      out = [];
    itens.forEach(t => {
      if (!t.conc || t.previsto) return out.push(txItem(t));
      if (vistos.has(t.conc)) return;
      vistos.add(t.conc);
      const todos = db.tx.filter(x => x.conc === t.conc && x.data === t.data),
        vis = itens.filter(x => x.conc === t.conc),
        tot = sum(todos),
        fechado = qFechados.has(t.conc),
        o = origemOf(t);
      out.push(
        `<div class="item qhead" data-act="qtoggle" data-q="${t.conc}" role="button" aria-expanded="${!fechado}"><div class="dot" style="background:#9c8f7a">${fechado ? '▸' : '▾'}</div><div class="mid"><b>${esc(t.concDesc || t.desc)}</b><span>Quebrado em ${todos.length}${o ? ' · ' + dotc(o.cor) + esc(o.nome) : ''} · ${fechado ? 'toque para ver as partes' : 'toque para recolher'}</span></div><div class="val ${tot > 0 ? 'pos' : ''}">${tot > 0 ? '+' : '−'}${brl(Math.abs(tot))}</div></div>`
      );
      if (!fechado) out.push(`<div class="qfilhos">${vis.map(txItem).join('')}</div>`);
    });
    return out.join('');
  };
  const chipsFiltro = () => {
    if (acc !== 'all' && !(acc.startsWith('a:') ? accOf(acc.slice(2)) : cardOf(acc.slice(2)))) acc = 'all';
    const fam = db.prefs.familia
      ? `<div class="chips scroll"><button class="chip ${pessoa === 'all' ? 'on' : ''}" data-act="pessoa" data-v="all">Todos</button>${db.pessoas.map(p => `<button class="chip ${pessoa === p.id ? 'on' : ''}" data-act="pessoa" data-v="${p.id}">${esc(p.nome)}</button>`).join('')}<button class="chip ${pessoa === 'comum' ? 'on' : ''}" data-act="pessoa" data-v="comum">Compartilhado</button></div>`
      : '';
    return `${fam}<div class="chips scroll"><button class="chip ${acc === 'all' ? 'on' : ''}" data-act="acc" data-v="all">Tudo</button>${db.accounts.map(a => `<button class="chip ${acc === 'a:' + a.id ? 'on' : ''}" data-act="acc" data-v="a:${a.id}">${dotc(a.cor)}${esc(a.nome)}</button>`).join('')}${db.cards.map(c => `<button class="chip ${acc === 'c:' + c.id ? 'on' : ''}" data-act="acc" data-v="c:${c.id}">${dotc(c.cor)}${esc(c.nome)}</button>`).join('')}</div>`;
  };

  /** Rosca limpa: data = [[cor, valor]], com total no centro e pequenos espaços entre as fatias. */
  function donutG(data, total, rotulo) {
    const R = 74,
      C = 2 * Math.PI * R;
    let off = 0,
      txt = brl(total).replace(/\s/g, ' ');
    const segs = data
      .filter(d => d[1] > 0)
      .map(([cor, v]) => {
        const len = (v / total) * C,
          g = len > 4 ? 1.6 : 0;
        const s = `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${cor}" stroke-width="26" stroke-dasharray="${Math.max(len - g, 0.5)} ${C - Math.max(len - g, 0.5)}" stroke-dashoffset="${-off - g / 2}" transform="rotate(-90 100 100)"/>`;
        off += len;
        return s;
      })
      .join('');
    return `<svg viewBox="0 0 200 200" class="donutg" style="stroke-linecap:butt"><circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--bg-alt)" stroke-width="26"/>${segs}<text x="100" y="92" text-anchor="middle" style="fill:var(--muted);stroke:none;font:12px Inter">${rotulo || 'Total gasto'}</text><text x="100" y="116" text-anchor="middle" style="fill:var(--heading);stroke:none;font:600 ${txt.length > 11 ? 16 : 19}px Inter">${txt}</text></svg>`;
  }
  const kfmt = v =>
    v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.', ',') + 'k' : String(Math.round(v));
  function donut(data, total) {
    const R = 52,
      C = 2 * Math.PI * R;
    let off = 0;
    const segs = data
      .map(([id, v]) => {
        const len = (v / total) * C;
        const s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${catOf(id).cor}" stroke-width="20" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`;
        off += len;
        return s;
      })
      .join('');
    return `<svg viewBox="0 0 140 140" width="132" height="132" style="stroke-width:20;stroke-linecap:butt;flex:none">${segs}<text x="70" y="66" text-anchor="middle" style="fill:var(--muted);stroke:none;font:11px Inter">Gastos</text><text x="70" y="84" text-anchor="middle" style="fill:var(--olive-dark);stroke:none;font:600 14px Inter">${brl(total).replace(/\s/g, ' ')}</text></svg>`;
  }
  const D1 = 864e5,
    noon = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12),
    isoD = d => iso(d.getFullYear(), d.getMonth(), d.getDate()),
    ddmm = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  function periodo() {
    const base = scope().filter(isFlux);
    if (!base.length) return null;
    const first = base.reduce((m, t) => (t.data < m ? t.data : m), '9999-99-99'),
      start = new Date(first + 'T12:00:00');
    const eom = new Date(ym.y, ym.m + 1, 0, 12),
      end = eom > noon(today) ? noon(today) : eom;
    const span = Math.round((end - start) / D1) + 1;
    if (span < 1) return null;
    const b = [];
    let titulo;
    if (span >= 60) {
      const meses = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1,
        n = Math.min(6, meses);
      for (let i = n - 1; i >= 0; i--) {
        const d = new Date(end.getFullYear(), end.getMonth() - i, 1),
          y = d.getFullYear(),
          m = d.getMonth();
        b.push({ label: MESES[m].slice(0, 3), de: iso(y, m, 1), ate: iso(y, m, dim(y, m)) });
      }
      titulo = `Últimos ${n} meses`;
    } else if (span >= 21) {
      const n = Math.min(4, Math.floor(span / 7));
      for (let i = n - 1; i >= 0; i--) {
        const to = new Date(end.getTime() - i * 7 * D1),
          from = new Date(to.getTime() - 6 * D1);
        b.push({ label: ddmm(from), de: isoD(from), ate: isoD(to) });
      }
      titulo = `Últimas ${n} semanas`;
    } else if (span >= 8) {
      for (let i = 1; i >= 0; i--) {
        const to = new Date(end.getTime() - i * 7 * D1),
          from = new Date(to.getTime() - 6 * D1);
        b.push({ label: i ? 'Semana anterior' : 'Últimos 7 dias', de: isoD(from), ate: isoD(to) });
      }
      titulo = 'Últimos 7 dias × semana anterior';
    } else {
      const n = Math.min(span, 7);
      for (let i = n - 1; i >= 0; i--) {
        const d = new Date(end.getTime() - i * D1);
        b.push({ label: DIAS[d.getDay()].slice(0, 3), de: isoD(d), ate: isoD(d) });
      }
      titulo = n === 1 ? 'Hoje' : `Últimos ${n} dias`;
    }
    b.forEach(x => {
      x.parcial = x.ate > isoD(end);
      const q = rd(base.filter(t => t.data >= x.de && t.data <= x.ate));
      x.r = q.r;
      x.d = q.d;
    });
    return { b, titulo, span };
  }
  function bars() {
    const P = periodo();
    if (!P) return { titulo: 'Evolução', html: '<div class="empty">Sem dados neste período.</div>' };
    const { b } = P,
      n = b.length,
      max = Math.max(...b.map(x => Math.max(x.r, x.d)), 1),
      H = 110,
      OFF = 20,
      slot = 320 / n,
      bw = Math.min(20, slot / 3),
      mediaD = b.reduce((s, x) => s + x.d, 0) / n;
    const hh = v => Math.max((v / max) * H, v > 0 ? 3 : 0);
    const svg = b
      .map((x, i) => {
        const cx = slot * (i + 0.5),
          res = x.r - x.d,
          top = OFF + H - Math.max(hh(x.r), hh(x.d)),
          op = x.parcial ? 0.55 : 1,
          sinal = res < 0 ? '−' : '+';
        return `<g data-act="barinfo" data-i="${i}" style="cursor:pointer"><rect x="${cx - slot / 2}" y="0" width="${slot}" height="${OFF + H + 24}" fill="transparent"/><text x="${cx}" y="${top - 6}" text-anchor="middle" style="fill:${res < 0 ? 'var(--red)' : 'var(--green)'};font:700 10.5px Inter;opacity:${op}">${x.r || x.d ? sinal + kfmt(Math.abs(res)) : ''}</text><rect x="${cx - bw - 1.5}" y="${OFF + H - hh(x.r)}" width="${bw}" height="${hh(x.r)}" rx="5" style="fill:var(--olive);opacity:${op}"/><rect x="${cx + 1.5}" y="${OFF + H - hh(x.d)}" width="${bw}" height="${hh(x.d)}" rx="5" style="fill:var(--gold);opacity:${op}"/><text x="${cx}" y="${OFF + H + 17}" text-anchor="middle" style="fill:${i === n - 1 ? 'var(--olive-dark)' : 'var(--muted)'};font:${i === n - 1 ? 700 : 500} 11px Inter;text-transform:capitalize">${esc(x.label)}${x.parcial ? '*' : ''}</text></g>`;
      })
      .join('');
    const ym0 = OFF + H - (mediaD / max) * H,
      linha =
        n >= 3 && mediaD > 0
          ? `<line x1="0" x2="320" y1="${ym0}" y2="${ym0}" stroke="var(--gold)" stroke-width="1" stroke-dasharray="3 4" opacity=".6"/>`
          : '';
    let delta = '';
    if (n >= 2 && b[n - 2].d > 0) {
      const pc = Math.round(((b[n - 1].d - b[n - 2].d) / b[n - 2].d) * 100);
      delta = `<span class="${pc > 0 ? 'neg' : 'pos'}">Despesas ${pc > 0 ? '+' : ''}${pc}% vs. anterior${b[n - 1].parcial ? ' (parcial)' : ''}</span>`;
    }
    const mel = b.filter(x => !x.parcial && x.r + x.d > 0).sort((p, q) => q.r - q.d - (p.r - p.d))[0];
    return {
      titulo: P.titulo,
      html: `<svg viewBox="0 0 320 ${OFF + H + 28}" width="100%" style="stroke:none">${linha}${svg}</svg>
    <div class="small muted" style="display:flex;gap:14px;flex-wrap:wrap;margin-top:2px;align-items:center"><span><span style="color:var(--olive)">●</span> Receitas</span><span><span style="color:var(--gold)">●</span> Despesas</span>${linha ? '<span><span style="color:var(--gold)">┄</span> média</span>' : ''}</div>
    <div class="small" style="margin-top:8px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">${delta}${mel ? `<span class="muted">Melhor: <b>${esc(mel.label)}</b></span>` : ''}</div>
    <div class="small muted" style="margin-top:4px;font-size:.72rem">Sobra (+) ou falta (−) sobre cada barra. Toque para ver os valores.${b[n - 1].parcial ? ' * em andamento.' : ''}</div>`
    };
  }

  /* ---------- Painel ---------- */
  const card = (titulo, small, body) =>
    `<div class="card"><h3>${titulo}${small ? `<small>${small}</small>` : ''}</h3>${body}</div>`;
  const link = (a, extra, t) =>
    `<span data-act="${a}" ${extra} style="cursor:pointer;color:var(--olive-dark)">${t}</span>`;
  const hero = (l1, big, l2) =>
    `<div class="card hero"><div class="lbl">${l1}</div><div class="big">${big}</div><div class="lbl">${l2}</div></div>`;
  const aRow = (a, extra = '') => {
    return `<div class="item" data-act="openacc" data-id="${a.id}">${bankLogo(a.banco, 38, a.cor)}<div class="mid"><b>${esc(a.nome)}</b><span>${a.tipo === 'carteira' ? 'Dinheiro em mãos' : esc(a.banco) + ' · ' + TIPOS[a.tipo]}</span></div><div class="val ${saldo(a) < 0 ? 'neg' : ''}">${brl(saldo(a))}</div></div>`;
  };
  const usoBar = (st, card) => {
    const sc = Math.max(card.limite, st.usado);
    return `<div class="lbar"><i style="width:${((st.fechada + st.aberta) / sc) * 100}%;background:var(--olive-dark)"></i><i style="width:${(st.futuras / sc) * 100}%;background:var(--gold)"></i></div>`;
  };
  const WR = {
    saldo: () => {
      const tf = db.cards.reduce((s, c) => {
        const st = cardStats(c);
        return s + st.fechada + st.aberta;
      }, 0);
      if (acc.startsWith('c:')) {
        const c = cardOf(acc.slice(2)),
          st = cardStats(c);
        return hero(
          `Limite disponível · ${esc(c.nome)}`,
          brl(st.disp),
          `Usado ${brl(st.usado)} de ${brl(c.limite)}`
        );
      }
      if (acc.startsWith('a:')) {
        const a = accOf(acc.slice(2));
        return hero(`Saldo · ${esc(a.nome)}`, brl(saldo(a)), esc(a.banco));
      }
      return hero(
        'Saldo total em contas',
        brl(contasLivres().reduce((s, a) => s + saldo(a), 0)),
        (() => {
          const cl = contasLivres(),
            cor = cl.filter(a => a.tipo === 'corrente' || a.tipo === 'carteira').reduce((x, a) => x + saldo(a), 0),
            res = cl.filter(a => a.tipo !== 'corrente' && a.tipo !== 'carteira').reduce((x, a) => x + saldo(a), 0);
          return `${cl.length} contas${res ? ` · ${brl(cor)} no dia a dia · ${brl(res)} em reservas` : ''} · faturas a pagar: ${brl(tf)}${valeTxt()}`;
        })()
      );
    },
    saldos: () =>
      card(
        'Minhas contas',
        link('goto', 'data-to="acc"', 'gerenciar'),
        db.accounts.map(a => aRow(a)).join('') || '<div class="empty">Nenhuma conta cadastrada.</div>'
      ),
    cartoes: () =>
      card(
        'Cartões de crédito',
        link('goto', 'data-to="cards"', 'ver todos'),
        db.cards
          .map(c => {
            const st = cardStats(c),
              fi = faturaInfo(c, st.atual);
            return `<div class="cmini" data-act="opencard" data-id="${c.id}"><div class="cm-top"><span class="chipc" style="background:${c.cor}">${esc(c.nome)} ••${esc(c.final)}</span><b>${brl(st.aberta + st.fechada)}</b></div>${usoBar(st, c)}<div class="cm-foot"><span>Disponível ${brl(st.disp)}</span><span>Vence ${fmtD(fi.venc)}</span></div></div>`;
          })
          .join('') || '<div class="empty">Nenhum cartão cadastrado.</div>'
      ),
    resumo: l => {
      const { r, d } = rd(l);
      return `<div class="card reslin"><div><span>Receitas</span><b class="pos">${brl(r)}</b></div><div><span>Despesas</span><b>${brl(d)}</b></div><div><span>Resultado de ${MESES[ym.m].slice(0, 3)}</span><b class="${r - d < 0 ? 'neg' : 'pos'}">${brl(r - d)}</b></div></div>`;
    },
    evolucao: () => {
      const c = bars();
      return card(c.titulo, '', c.html);
    },
    gastos: l => {
      const g = Object.entries(gastosPorCat(l))
          .filter(x => x[1] > 0.004)
          .sort((a, b) => b[1] - a[1]),
        tot = g.reduce((s, x) => s + x[1], 0);
      const pv = occsValidas(ymKey(ym.y, ym.m))
        .filter(o => !o.real)
        .map(occPseudo)
        .filter(t => t.valor < 0 && inScope(t))
        .reduce((s, t) => s - t.valor, 0);
      if (!tot)
        return card(
          'Para onde foi o dinheiro',
          MESES[ym.m],
          `<div class="empty">Sem despesas neste mês.</div>${pv ? `<button class="btn ghost" data-act="goto" data-to="gastos" style="width:100%">Ver ${brl(pv)} previstos</button>` : ''}`
        );
      const top = g.slice(0, 4),
        resto = g.slice(4),
        g0 = gastosPorCat(mesAnt()),
        PAL = ['#0e7c86', '#c97a1e', '#6a5bcd', '#2b8a66'],
        corDe = id => PAL[top.findIndex(x => x[0] === id)] || '#c9ccd1',
        rv = resto.reduce((s, x) => s + x[1], 0),
        pc = v => ((v / tot) * 100 < 1 ? '<1%' : Math.round((v / tot) * 100) + '%'),
        mx = top[0][1];
      const fatias = top.map(([id, v]) => [corDe(id), v]).concat(rv ? [['#c9ccd1', rv]] : []);
      const lin = ([id, v]) =>
        `<div class="gr" data-act="gdopen" data-id="${id}"><i class="gdot" style="background:${corDe(id)}"></i><div class="gr-m"><div class="gr-t"><b>${esc(catOf(id).nome)}</b><span>${brl(v)} <em>${pc(v)}</em></span></div><div class="gr-v">${(() => {
          const p = varPct(v, g0[id] || 0);
          return p !== null && Math.abs(p) >= 10 ? `${setaVar(p, false)} <span class="muted">vs. mês passado</span>` : '<span class="muted">estável vs. mês passado</span>';
        })()}</div></div></div>`;
      return card(
        'Para onde foi o dinheiro',
        MESES[ym.m],
        `<div class="dg-wrap">${donutG(fatias, tot)}</div>${top.map(lin).join('')}${rv ? `<div class="gr" data-act="gdopen" data-id=""><i class="gdot" style="background:#c9ccd1"></i><div class="gr-m"><div class="gr-t"><b>Demais categorias <small>(${resto.length})</small></b><span>${brl(rv)} <em>${pc(rv)}</em></span></div></div></div>` : ''}${pv ? `<div class="small muted" style="margin:6px 0 0">Mais ${brl(pv)} previstos neste mês (parcelas e contas fixas).</div>` : ''}<button class="btn ghost" data-act="goto" data-to="gastos" style="width:100%;margin-top:10px">Ver detalhamento por categoria</button>`
      );
    },
    orcamento: () => {
      if (db.prefs.orcOff) return '';
      const l = fluxMonth(),
        gp = gastosPorCat(l),
        wk = ymKey(ym.y, ym.m),
        cats = catsAtivas('out').filter(c => orcLim(c.id, wk) > 0);
      if (!cats.length)
        return card(
          'Orçamento',
          '',
          `<div class="small muted">Você ainda não definiu limites de gastos.</div><div class="actions" style="margin-top:8px"><button class="btn" data-act="plan" data-v="orc">Definir meu orçamento</button></div>`
        );
      const lim = cats.reduce((s, c) => s + orcLim(c.id, wk), 0),
        gas = cats.reduce((s, c) => s + (gp[c.id] || 0), 0),
        p = Math.min(100, (gas / lim) * 100);
      const top = cats
        .map(c => ({ c, pc: ((gp[c.id] || 0) / orcLim(c.id, wk)) * 100 }))
        .sort((a, b) => b.pc - a.pc)
        .slice(0, 4);
      return card(
        'Orçamento',
        link('plan', 'data-v="orc"', 'editar'),
        `<div class="small muted">${brl(gas)} de ${brl(lim)}</div><div class="bar" style="margin:6px 0 10px"><i class="${gas > lim ? 'over' : p > 85 ? 'warn' : ''}" style="width:${p}%"></i></div>${top.map(({ c, pc }) => `<div class="mini" data-act="limit" data-id="${c.id}" style="cursor:pointer"><span>${esc(c.nome)}</span><div class="bar"><i class="${pc > 100 ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%"></i></div><em>${Math.round(pc)}%</em></div>`).join('')}`
      );
    },
    ultimos: (l, raw) =>
      card(
        'Últimos lançamentos',
        link('tab', 'data-tab="tx"', 'ver todos'),
        raw
          .filter(t => !(t.transf && t.valor > 0) && t.data <= TODAY)
          .sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id))
          .slice(0, 5)
          .map(txItem)
          .join('') || '<div class="empty">Nenhum lançamento.</div>'
      ),

    metas: () =>
      card(
        'Metas',
        link('plan', 'data-v="metas"', 'ver todas'),
        db.goals
          .map(g => {
            const p = Math.min(100, (g.atual / g.alvo) * 100);
            return `<div class="mini wide"><span>${esc(g.nome)}</span><div class="bar"><i style="width:${p}%"></i></div><em>${Math.round(p)}%</em></div>`;
          })
          .join('')
      ),
    cm: () =>
      `<div class="card cm"><h3>Quer ajuda de quem entende?</h3><p>A CM Soluções Financeiras pode analisar seus números e montar um plano sob medida.</p><button class="btn gold" data-act="diag">Pedir diagnóstico financeiro</button></div>`
  };
  function previstosMes() {
    return [];
  }
  const inScope = t => {
    if (acc.startsWith('a:') && t.conta !== acc.slice(2)) return false;
    if (acc.startsWith('c:')) return false;
    if (db.prefs.familia && pessoa !== 'all' && quemOf(t) !== pessoa) return false;
    return true;
  };
  const fluxMonth = () => allTx().filter(monthOf).filter(isFlux);
  function boasVindas() {
    const sem = soCarteira(),
      vazio = !db.tx.length && !db.compras.length;
    if (!sem && !vazio) return '';
    return `<div class="card welcome"><h3>${sem ? 'Bem-vindo ao Juno' : 'Sua conta está pronta'}</h3>
    <p class="small muted" style="margin:4px 0 12px">${sem ? 'Comece pelo que for mais fácil para você. Você pode fazer tudo depois, em qualquer ordem.' : 'Agora é só lançar seus gastos ou trazer o extrato do banco.'}</p>
    <div class="actions" style="flex-direction:column;gap:8px">${sem ? '<button class="btn" data-act="newacc">Adicionar conta bancária</button><button class="btn ghost" data-act="newcard">Adicionar cartão de crédito</button>' : '<button class="btn" data-act="quick">Lançar receita ou despesa</button>'}
    <button class="btn ghost" data-act="goto" data-to="import">Importar extrato (OFX, CSV ou PDF)</button></div>${sem ? '<p class="small muted" style="margin-top:10px">Ao importar um extrato, a conta é criada para você se ainda não existir.</p>' : ''}</div>`;
  }
  /* ---------- Painel: foco do mês, comparativo e cards recolhíveis ---------- */
  const mesCur = () => ym.y === today.getFullYear() && ym.m === today.getMonth();
  /* mês anterior até o mesmo dia, para comparar com o mês em andamento sem distorcer */
  function mesAnt() {
    const z = addM(ym.y, ym.m, -1),
      k = ymKey(z.y, z.m),
      lim = mesCur() ? pad(today.getDate()) : '99';
    return scope().filter(t => t.data.slice(0, 7) === k && t.data.slice(8, 10) <= lim && isFlux(t));
  }
  const varPct = (a, b) => (b > 0.004 ? Math.round(((a - b) / b) * 100) : null);
  const setaVar = (v, bomSobe) =>
    v === null || v === 0
      ? '<em class="vz">•</em>'
      : `<em class="${v > 0 === bomSobe ? 'vg' : 'vb'}">${v > 0 ? '▲' : '▼'} ${Math.abs(v)}%</em>`;
  function focoItens(l) {
    const it = [],
      cur = mesCur();
    if (cur) {
      const pj = projecao(0);
      if (pj.projetado < 0)
        it.push({
          s: 'bad',
          t: `Sem ajuste, o mês fecha em <b>${brl(pj.projetado)}</b>. Para evitar, reduza cerca de <b>${brl(-pj.projetado / Math.max(1, pj.diasRest))} por dia</b> até o fim do mês.`
        });
      else if (pj.projetado > 0)
        it.push({
          s: 'ok',
          t: `Dá para gastar até <b>${brl(pj.projetado / Math.max(1, pj.diasRest))} por dia</b> e ainda fechar o mês no azul (sobra projetada de <b>${brl(pj.projetado)}</b>).`
        });
    }
    if (!db.prefs.orcOff) {
      const rows = orcAnalise(ym.y, ym.m).rows,
        over = rows.filter(r => r.g > r.L + 0.004).sort((a, b) => b.g - b.L - (a.g - a.L)),
        near = rows.filter(r => r.g <= r.L + 0.004 && r.g >= r.L * 0.85);
      over.slice(0, 2).forEach(r =>
        it.push({
          s: 'bad',
          t: `<b>${esc(r.c.nome)}</b> passou do limite em <b>${brl(r.g - r.L)}</b>. Toque para ver onde foi o dinheiro.`,
          act: 'catdet',
          id: r.c.id
        })
      );
      near.slice(0, 1).forEach(r =>
        it.push({
          s: 'warn',
          t: `<b>${esc(r.c.nome)}</b> já usou ${Math.round((r.g / r.L) * 100)}% do limite; restam <b>${brl(r.L - r.g)}</b>.`,
          act: 'catdet',
          id: r.c.id
        })
      );
      if (rows.length && !over.length && !near.length)
        it.push({ s: 'ok', t: `Orçamento sob controle: as ${rows.length} categorias com limite estão dentro do planejado.` });
    }
    const g1 = gastosPorCat(l),
      g0 = gastosPorCat(mesAnt()),
      difs = Object.keys(g1)
        .map(id => ({ id, d: g1[id] - (g0[id] || 0), p: varPct(g1[id], g0[id] || 0) }))
        .filter(x => x.d >= 50 && (x.p === null || x.p >= 20))
        .sort((a, b) => b.d - a.d);
    if (difs[0]) {
      const x = difs[0];
      it.push({
        s: 'warn',
        t: `<b>${esc(catOf(x.id).nome)}</b> subiu${x.p !== null ? ' ' + x.p + '%' : ''} (<b>+${brl(x.d)}</b>) em relação ao mesmo período do mês passado.`,
        act: 'catdet',
        id: x.id
      });
    }
    const queda = Object.keys(g0)
      .map(id => ({ id, d: (g1[id] || 0) - g0[id] }))
      .filter(x => x.d <= -50)
      .sort((a, b) => a.d - b.d)[0];
    if (queda)
      it.push({
        s: 'ok',
        t: `Boa: <b>${esc(catOf(queda.id).nome)}</b> está <b>${brl(-queda.d)}</b> abaixo do mesmo período do mês passado.`,
        act: 'catdet',
        id: queda.id
      });
    const ord = { bad: 0, warn: 1, ok: 2 };
    it.sort((a, b) => ord[a.s] - ord[b.s]);
    return it;
  }
  const focoRow = x =>
    `<div class="fi ${x.s}" ${x.act ? `data-act="${x.act}" data-id="${x.id}"` : ''}><i></i><span>${x.t}</span>${x.act ? '<em>›</em>' : ''}</div>`;
  function compTabela(l) {
    const a = rd(l),
      b = rd(mesAnt()),
      lin = (n, x, y, bom) =>
        `<div class="cmp-r"><span>${n}</span><b>${brl(x)}</b><b class="ant">${brl(y)}</b>${setaVar(varPct(x, y), bom)}</div>`;
    return `<div class="cmp"><div class="cmp-r cmp-h"><span></span><b>${mesCur() ? 'Este mês' : MESES[ym.m]}</b><b>Mês anterior${mesCur() ? ' (até hoje)' : ''}</b><em></em></div>${lin('Receitas', a.r, b.r, true)}${lin('Despesas', a.d, b.d, false)}${lin('Resultado', a.r - a.d, b.r - b.d, true)}</div>`;
  }
  WR.foco = l => {
    if (!db.accounts.length) return '';
    const it = focoItens(l),
      topo = it.slice(0, 3),
      resto = it.slice(3),
      aberto = !!(db.prefs.cc || {}).foco,
      nAl = alertas().length;
    const tem = (l && l.length) || mesAnt().length;
    return `<div class="card foco${aberto ? ' open' : ''}"><h3>Seu foco agora<small>${MESES[ym.m]}</small></h3>${
      topo.map(focoRow).join('') ||
      '<div class="small muted">Sem pontos de atenção por enquanto. Registre seus lançamentos para receber orientações.</div>'
    }<div class="fdet">${resto.map(focoRow).join('')}${tem ? compTabela(l) : ''}</div><button type="button" class="fmore" data-act="focotog"><span class="fm-a">Ver análise completa</span><span class="fm-b">Recolher</span></button>${nAl ? `<div class="fal" data-act="bell" role="button">${nAl} aviso${nAl > 1 ? 's' : ''} no total · <b>ver todos ›</b></div>` : ''}</div>`;
  };
  ACT.barinfo = (b, d) => {
    const x = (periodo() || { b: [] }).b[+d.i];
    if (!x) return;
    toast(`${x.label}: receitas ${brl(x.r)} · despesas ${brl(x.d)} · ${x.r - x.d < 0 ? 'falta' : 'sobra'} ${brl(Math.abs(x.r - x.d))}`);
    skipRender = true;
  };
  ACT.focotog = b => {
    const el = b.closest('.foco');
    el.classList.toggle('open');
    db.prefs.cc = db.prefs.cc || {};
    db.prefs.cc.foco = el.classList.contains('open') ? 1 : 0;
    save();
    skipRender = true;
  };
  /* ---------- Primeiros passos: guia que acompanha o uso e some quando tudo estiver feito ---------- */
  function guiaPassos() {
    const logado = !!(SYNC && SYNC.loggedIn && SYNC.loggedIn());
    return [
      ['conta', 'Cadastrar sua conta bancária', 'Para o saldo e os lançamentos ficarem certos.', db.accounts.some(a => a.tipo !== 'carteira'), 'newacc', 'Cadastrar'],
      ['lanc', 'Fazer o primeiro lançamento', 'Leva uns 30 segundos: valor, descrição e categoria.', db.tx.some(t => !t.transf), 'fabmenu', 'Lançar'],
      ['orc', 'Definir o orçamento do mês', 'Limites por categoria avisam antes de você estourar.', Object.keys(db.budgets).length > 0 || !!db.prefs.orcOff, 'guiaorc', 'Definir'],
      ['meta', 'Criar uma meta', 'Reserva de emergência, viagem, quitar uma dívida…', db.goals.length > 0, 'newgoal', 'Criar'],
      ['seg', logado ? 'Seus dados estão protegidos' : 'Proteger seus dados', logado ? 'Conta com cópia na nuvem.' : 'Baixe um backup ou crie uma conta para sincronizar.', logado || !!db.prefs.ultBackup, 'guiaseg', 'Proteger']
    ];
  }
  function guiaCard() {
    if (db.prefs.guiaOff || boasVindas()) return '';
    const ps = guiaPassos(),
      ok = ps.filter(p => p[3]).length;
    if (ok === ps.length) return '';
    return `<div class="card welcome guia"><div class="head" style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Primeiros passos <small>${ok} de ${ps.length}</small></h3><a class="small muted" data-act="guiaoff" role="button">Dispensar</a></div><div class="plbar" style="margin:10px 0"><i style="width:${(ok / ps.length) * 100}%"></i></div>${ps
      .map(p => `<div class="item" ${p[3] ? 'style="cursor:default;opacity:.6"' : `data-act="${p[4]}"`}><div class="dot" style="background:${p[3] ? 'var(--olive-dark)' : 'var(--gold)'}">${p[3] ? '✓' : ''}</div><div class="mid"><b>${p[3] ? '<s>' + esc(p[1]) + '</s>' : esc(p[1])}</b><span>${esc(p[2])}</span></div>${p[3] ? '' : `<span class="btn sm">${p[5]}</span>`}</div>`)
      .join('')}</div>`;
  }
  ACT.guiaoff = () => {
    db.prefs.guiaOff = true;
    save();
    toast('Guia dispensado. Ele não volta a aparecer.');
  };
  ACT.guiaorc = () => {
    tab = 'plan';
    planSeg = 'orc';
    goTop = true;
  };
  ACT.guiaseg = () => {
    tab = 'more';
    sub = 'seg';
    goTop = true;
  };
  function vHome() {
    const raw = scope()
        .filter(monthOf)
        .filter(t => !(meiOn() && empOf(t))),
      l = raw.filter(isFlux),
      P = db.prefs;
    const body =
      P.order
        .filter(id => !P.hidden.includes(id))
        .map(id => (WR[id] || (() => ''))(l, raw))
        .join('') ||
      `<div class="empty">Nenhum card ativo no painel.<br><br><button class="btn" data-act="custom">Personalizar painel</button></div>`;
    return db.accounts.length
      ? boasVindas() + guiaCard() + chipsFiltro() + body + `<button class="btn ghost sm" data-act="custom" style="width:100%;margin:4px 0 12px">${ICON.sliders} Personalizar painel</button>`
      : boasVindas();
  }

  /* ---------- Lançamentos ---------- */
  /* filtro por categoria: id da categoria ou 'g:Grupo' (todas as do grupo) */
  let fcat = null;
  const grupoDe = id => {
    const c = CATS.find(x => x.id === id);
    return c ? c.g || grupoBase(c.id) : null;
  };
  const catBate = t =>
    !fcat ||
    (fcat.startsWith('g:')
      ? grupoDe(t.cat) === fcat.slice(2) || (t.parts || []).some(p => grupoDe(p.cat) === fcat.slice(2))
      : t.cat === fcat || (t.parts || []).some(p => p.cat === fcat));
  const fcatNome = () => (!fcat ? '' : fcat.startsWith('g:') ? fcat.slice(2) : catOf(fcat).nome);
  ACT.fcat = (b, d) => {
    fcat = d.v || null;
    closeSheet();
  };
  ACT.fcatsheet = () => {
    const base = scope()
        .filter(monthOf)
        .concat(previstosMes().filter(inScope))
        .filter(t => !t.transf && !t.fatura && !t.invest && !t.reemb),
      uso = {};
    base.forEach(t => {
      const ids = t.parts && t.parts.length ? t.parts.map(p => p.cat) : [t.cat];
      ids.forEach(id => {
        const u = (uso[id] = uso[id] || { n: 0, v: 0 });
        u.n++;
        u.v += Math.abs(t.valor);
      });
    });
    const grupos = {};
    Object.keys(uso).forEach(id => {
      const c = CATS.find(x => x.id === id);
      if (!c) return;
      const g = c.tipo === 'in' ? 'Receitas' : grupoDe(id) || 'Outras';
      (grupos[g] = grupos[g] || []).push(c);
    });
    const tot = cs => cs.reduce((x, c) => x + uso[c.id].v, 0),
      row = (v, nome, sub, ind, on) =>
        `<button class="mrow" data-act="fcat" data-v="${esc(v)}" style="${ind ? 'padding-left:28px' : ''}"><span class="tx"><b>${on ? '✓ ' : ''}${esc(nome)}</b><small>${sub}</small></span></button>`;
    sheet(
      `<h3>Filtrar por categoria<button data-act="close">×</button></h3><p class="small muted" style="margin:0 0 8px">Categorias com lançamentos em ${MESES[ym.m]} ${ym.y}.</p><div class="mlist">${row('', 'Todas as categorias', '', false, !fcat)}${Object.keys(
        grupos
      )
        .sort((x, y) => tot(grupos[y]) - tot(grupos[x]))
        .map(g => {
          const cs = grupos[g].sort((x, y) => uso[y.id].v - uso[x.id].v);
          if (cs.length === 1 && g !== 'Receitas')
            return row(
              cs[0].id,
              cs[0].nome,
              `${uso[cs[0].id].n} lançamento${uso[cs[0].id].n > 1 ? 's' : ''} · ${brl(uso[cs[0].id].v)}`,
              false,
              fcat === cs[0].id
            );
          return (
            row(
              'g:' + g,
              g === 'Receitas' ? 'Todas as receitas' : g + ' (tudo)',
              brl(tot(cs)),
              false,
              fcat === 'g:' + g
            ) +
            cs
              .map(c =>
                row(
                  c.id,
                  c.nome,
                  `${uso[c.id].n} lançamento${uso[c.id].n > 1 ? 's' : ''} · ${brl(uso[c.id].v)}`,
                  true,
                  fcat === c.id
                )
              )
              .join('')
          );
        })
        .join('')}</div>`
    );
  };
  let txAba = 'real',
    txSort = 'data',
    selMode = false,
    swipeOff = 0;
  const selIds = new Set();
  const txNFiltros = () =>
    (filtro !== 'todos' ? 1 : 0) + (fcat ? 1 : 0) + (acc !== 'all' ? 1 : 0) + (txSort !== 'data' ? 1 : 0);
  const buscaBate = t => {
    const q = busca.toLowerCase().replace(/^r\$\s*/, '').trim();
    if (!q) return true;
    const v = Math.abs(t.valor);
    return [t.desc, catOf(t.cat).nome, grupoDe(t.cat) || '', (t.tags || []).join(' '), v.toFixed(2).replace('.', ','), v.toFixed(2)]
      .join(' ')
      .toLowerCase()
      .includes(q);
  };
  const nomeAcc = v =>
    v === 'all' ? 'Todas as contas' : v.startsWith('a:') ? (accOf(v.slice(2)) || {}).nome : (cardOf(v.slice(2)) || {}).nome;
  function filtrosSheet() {
    const ch = (k, v, cur, n) => `<button class="chip ${cur === v ? 'on' : ''}" data-act="tfx" data-k="${k}" data-v="${esc(v)}">${n}</button>`;
    sheet(`<h3>Filtros<button data-act="close">×</button></h3>
    <div class="field"><label>Tipo</label><div class="chips" style="flex-wrap:wrap">${ch('tipo', 'todos', filtro, 'Todos')}${ch('tipo', 'in', filtro, 'Receitas')}${ch('tipo', 'out', filtro, 'Despesas')}</div></div>
    <div class="field"><label>Conta ou cartão</label><div class="chips" style="flex-wrap:wrap">${ch('acc', 'all', acc, 'Todas')}${db.accounts.filter(a => !meiOn() || !!a.mei === (db.prefs.txCen === 'mei')).map(a => ch('acc', 'a:' + a.id, acc, esc(a.nome))).join('')}${db.cards.filter(c => !meiOn() || !!c.corp === (db.prefs.txCen === 'mei')).map(c => ch('acc', 'c:' + c.id, acc, esc(c.nome))).join('')}</div></div>
    <div class="field"><label>Categoria</label><button class="chip ${fcat ? 'on' : ''}" data-act="fcatsheet">${fcat ? esc(fcatNome()) : 'Todas as categorias'} ▾</button></div>
    <div class="field"><label>Ordenar por</label><div class="chips">${ch('sort', 'data', txSort, 'Data')}${ch('sort', 'valor', txSort, 'Maior valor')}</div></div>
    <div class="actions"><button class="btn ghost" data-act="tfx" data-k="limpar">Limpar tudo</button><button class="btn" data-act="close">Ver lançamentos</button></div>`);
  }
  ACT.txfiltros = () => {
    filtrosSheet();
    skipRender = true;
  };
  ACT.tfx = (b, d) => {
    if (d.k === 'tipo') filtro = d.v;
    else if (d.k === 'acc') acc = d.v;
    else if (d.k === 'sort') txSort = d.v;
    else if (d.k === 'limpar') {
      filtro = 'todos';
      acc = 'all';
      fcat = null;
      txSort = 'data';
    }
    filtrosSheet();
  };
  ACT.txcen = (b, d) => {
    db.prefs.txCen = d.v;
    selMode = false;
    selIds.clear();
    save();
    goTop = true;
  };
  ACT.txaba = (b, d) => {
    txAba = d.v;
    goTop = true;
  };
  ACT.txsel = () => {
    selMode = !selMode;
    selIds.clear();
  };
  ACT.txpick = (b, d) => {
    if (selIds.has(d.id)) selIds.delete(d.id);
    else selIds.add(d.id);
  };
  const selReais = () => [...selIds].map(id => db.tx.find(t => t.id === id)).filter(Boolean);
  const catRows = () =>
    ['out', 'in']
      .map(
        tp =>
          `<div class="small muted" style="margin:8px 0 2px">${tp === 'out' ? 'Despesas' : 'Receitas'}</div>` +
          (meiOn() && db.prefs.txCen === 'mei'
            ? CATS.filter(c => c.mei && c.tipo === tp && c.id !== 'mei_ret')
            : catsAtivas(tp)
          )
            .map(
              c =>
                `<button class="mrow" data-act="txbcatset" data-v="${c.id}"><span class="tx"><b>${dotc(c.cor)}${esc(c.nome)}</b></span></button>`
            )
            .join('')
      )
      .join('');
  const meiSemCat = () =>
    db.tx.filter(t => empOf(t) && !t.transf && !t.ret && !t.fatura && !t.invest && !t.previsto && !catOf(t.cat).mei);
  ACT.txorgmei = () => {
    const l = meiSemCat(),
      sai = l.filter(t => t.valor < 0),
      alvo = sai.length ? sai : l;
    selMode = true;
    selIds.clear();
    alvo.forEach(t => selIds.add(t.id));
    ACT.txbcat();
  };
  ACT.txbcat = () => {
    if (!selReais().length) return toast('Selecione lançamentos');
    sheet(`<h3>Mudar categoria de ${selIds.size}<button data-act="close">×</button></h3><div class="mlist">${catRows()}</div>`);
    skipRender = true;
  };
  ACT.txbcatset = (b, d) => {
    let n = 0;
    selReais().forEach(t => {
      if (t.transf || t.fatura || t.invest || t.reemb || t.parts || (t.valor > 0) !== (catOf(d.v).tipo === 'in')) return;
      t.cat = d.v;
      n++;
    });
    const tot = selIds.size;
    save();
    closeSheet();
    selMode = false;
    selIds.clear();
    toast(n ? `${n} lançamento${n > 1 ? 's' : ''} recategorizado${n > 1 ? 's' : ''}` + (n < tot ? ` (${tot - n} não se aplicam)` : '') : 'Nenhum lançamento compatível com essa categoria');
  };
  ACT.txbdel = () => {
    const l = selReais().filter(t => !t.transf && !t.parc && !t.conc);
    if (!l.length) return toast('Selecione lançamentos que possam ser excluídos');
    sheet(`<h3>Excluir ${l.length} lançamento${l.length > 1 ? 's' : ''}?<button data-act="close">×</button></h3><p class="muted">Soma de ${brl(Math.abs(sum(l)))}. Esta ação não pode ser desfeita.</p><div class="actions"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn danger" id="bd-ok">Excluir</button></div>`);
    $('#bd-ok').onclick = () => {
      const snap = snapDb(),
        ids = new Set(l.map(t => t.id));
      db.tx = db.tx.filter(t => !ids.has(t.id));
      save();
      closeSheet();
      selMode = false;
      selIds.clear();
      render();
      toastUndo('Lançamentos excluídos', snap);
    };
    skipRender = true;
  };
  /* gesto: arrastar a linha para a esquerda abre as ações rápidas do lançamento */
  /* pular só esta ocorrência de uma conta recorrente (dívidas parceladas não podem ser puladas) */
  const podePular = oid => {
    const [, rid] = String(oid).split('|');
    return String(oid).startsWith('rec|') && db.recorr.some(r => r.id === rid);
  };
  ACT.pularmes = (b, d) => {
    const [, rid, key] = String(d.id).split('|'),
      r = db.recorr.find(x => x.id === rid);
    if (!r) return;
    r.pulos = [...new Set([...(r.pulos || []), key])];
    save();
    closeSheet();
    toast(`${r.nome} pulada em ${mesAno(key)}. Restaure em Planejar → Agenda → recorrências.`);
  };
  ACT.restaurames = (b, d) => {
    const r = db.recorr.find(x => x.id === d.id);
    if (!r) return;
    r.pulos = (r.pulos || []).filter(k => k !== d.k);
    if (!r.pulos.length) delete r.pulos;
    save();
    closeSheet();
    toast('Mês restaurado');
  };
  function acoesRapidas(id) {
    const t = db.tx.find(x => x.id === id),
      prev = !t && /\|/.test(id);
    if (!t && !prev) return;
    sheet(`<h3>${esc(t ? t.desc : 'Lançamento previsto')}<button data-act="close">×</button></h3><div class="mlist">
      ${prev ? `<button class="mrow" data-act="confirmrec" data-id="${id}"><span class="tx"><b>Pagar ou receber agora</b></span></button>${podePular(id) ? `<button class="mrow" data-act="pularmes" data-id="${id}"><span class="tx"><b>Pular este mês</b><small>Tira só esta ocorrência, a recorrência continua</small></span></button>` : ''}` : ''}
      ${t ? `<button class="mrow" data-act="edit" data-id="${id}"><span class="tx"><b>Editar</b></span></button>
      <button class="mrow" data-act="txqcat" data-id="${id}"><span class="tx"><b>Mudar categoria</b></span></button>
      ${!t.transf && !t.parc && !t.conc && !t.fatura ? `<button class="mrow" data-act="txdup" data-id="${id}"><span class="tx"><b>Duplicar para hoje</b></span></button>` : ''}
      <button class="mrow" data-act="txqdel" data-id="${id}"><span class="tx"><b style="color:var(--red)">Excluir</b></span></button>` : ''}</div>`);
  }
  ACT.txqcat = (b, d) => {
    selIds.clear();
    selIds.add(d.id);
    ACT.txbcat();
  };
  ACT.txdup = (b, d) => {
    const t = db.tx.find(x => x.id === d.id);
    if (!t) return;
    db.tx.push({ ...t, id: 't' + Date.now(), data: TODAY });
    save();
    closeSheet();
    toast('Duplicado para hoje');
  };
  ACT.txqdel = (b, d) => {
    selIds.clear();
    selIds.add(d.id);
    ACT.txbdel();
  };
  (function () {
    let x0 = 0,
      y0 = 0,
      el = null,
      dx = 0;
    const alvo = e =>
      tab === 'tx' && !selMode
        ? e.target.closest('#view .item[data-act="edit"], #view .item[data-act="confirmrec"]')
        : tab === 'acc' && !det && accSeg === 'contas' && !acReord
          ? e.target.closest('#view .acrow[data-act="openacc"]')
          : null;
    document.addEventListener(
      'touchstart',
      e => {
        el = alvo(e);
        if (!el) return;
        x0 = e.touches[0].clientX;
        y0 = e.touches[0].clientY;
        dx = 0;
      },
      { passive: true }
    );
    document.addEventListener(
      'touchmove',
      e => {
        if (!el) return;
        const mx = e.touches[0].clientX - x0,
          my = e.touches[0].clientY - y0;
        if (Math.abs(my) > Math.abs(mx) && Math.abs(my) > 8) return (el = null);
        dx = Math.min(0, mx);
        el.style.transition = 'none';
        el.style.transform = `translateX(${Math.max(dx, -90)}px)`;
      },
      { passive: true }
    );
    document.addEventListener('touchend', () => {
      if (!el) return;
      const e2 = el,
        id = e2.dataset.id;
      e2.style.transition = 'transform .2s';
      e2.style.transform = '';
      el = null;
      if (dx < -70) {
        swipeOff = Date.now();
        if (e2.classList.contains('acrow')) acoesConta(id);
        else acoesRapidas(id);
      }
    });
    document.addEventListener(
      'click',
      e => {
        if (Date.now() - swipeOff < 400) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true
    );
  })();
  /** Card da aba Previstos: saldo previsto no fim do mês escolhido, com o que já está comprometido (inclui as contas fixas estimadas). */
  function saldoPrevCard(key) {
    const h = monthsBetween(curKey(), key),
      pj = projecao(h),
      ids = new Set(contasLiquidas().map(a => a.id));
    let estOut = 0;
    for (let i = 0; i <= h; i++) estOut += -sum(fixasEstimadas(keyAdd(curKey(), i)).filter(t => ids.has(t.conta)));
    const ent = pj.entradas,
      sai = pj.saidas + pj.faturas + estOut,
      sp = pj.liquido + ent - sai,
      nFix = fixasDetectadas().length;
    return `<div class="txsum"><div class="txres"><span>Saldo previsto no fim de ${MESES[keyParts(key).m]}</span><b class="${sp < 0 ? 'neg' : 'pos'}">${sp < 0 ? '−' : ''}${brl(Math.abs(sp))}</b><em>Saldo de hoje mais o que entra, menos o que já está previsto para sair. Não inclui o gasto do dia a dia.</em></div>
    <div class="txmini"><div><span>Saldo hoje</span><b>${brl(pj.liquido)}</b></div><div><span>A receber</span><b class="pos">${brl(ent)}</b></div><div><span>A pagar</span><b>${brl(sai)}</b></div></div>${nFix ? `<div class="small muted" style="margin-top:10px">${nFix} conta${nFix > 1 ? 's' : ''} fixa${nFix > 1 ? 's' : ''} que se repete${nFix > 1 ? 'm' : ''} todo mês entra${nFix > 1 ? 'm' : ''} aqui como estimativa. <b data-act="fixascad" role="button" style="color:var(--olive-dark);text-decoration:underline;cursor:pointer">Cadastrar como fixas</b> para valer em todas as telas.</div>` : ''}</div>`;
  }
  function vTx() {
    if (tab !== 'tx') selMode = false;
    const temMei = meiOn() && (meiContas().length > 0 || db.tx.some(empOf));
    const cen = temMei ? db.prefs.txCen || 'pessoal' : 'pessoal',
      ehMei = cen === 'mei',
      cenBate = t => (ehMei ? empOf(t) : !empOf(t)),
      cenConta = a => (ehMei ? !!a.mei : !a.mei);
    if (acc.startsWith('a:') && accOf(acc.slice(2)) && !cenConta(accOf(acc.slice(2)))) acc = 'all';
    if (acc.startsWith('c:') && cardOf(acc.slice(2)) && !!cardOf(acc.slice(2)).corp !== ehMei) acc = 'all';
    const raw = scope().filter(monthOf).filter(catBate).filter(temMei ? cenBate : () => true),
      keyM = ymKey(ym.y, ym.m),
      estim = ehMei ? [] : fixasEstimadas(keyM),
      prev = previstosMes().concat(estim).filter(inScope).filter(catBate).filter(temMei ? cenBate : () => true);
    const { r: rec, d: des } = ehMei
      ? { r: sum(raw.filter(meiRev)), d: -sum(raw.filter(meiDesp)) }
      : rd(raw),
      aPagar = -sum(prev.filter(t => t.valor < 0)),
      aReceber = sum(prev.filter(t => t.valor > 0)),
      atrasados = prev.filter(t => t.data < TODAY);
    let l = txAba === 'real' ? raw.slice() : txAba === 'prev' ? prev.slice() : raw.concat(prev);
    if (acc === 'all') l = l.filter(t => !(t.transf && t.valor > 0));
    const fx = t => isFlux(t) || (ehMei && (meiRev(t) || meiDesp(t)));
    if (filtro === 'in') l = l.filter(t => t.valor > 0 && (fx(t) || t.previsto));
    if (filtro === 'out') l = l.filter(t => t.valor < 0 && (fx(t) || t.previsto));
    if (busca) l = l.filter(buscaBate);
    const asc = txAba === 'prev';
    l.sort((a, b) => (asc ? a.data.localeCompare(b.data) || a.id.localeCompare(b.id) : b.data.localeCompare(a.data) || b.id.localeCompare(a.id)));
    if (txSort === 'valor') l.sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
    const dias = [];
    if (txSort === 'valor') dias.push({ d: '', l });
    else
      l.forEach(t => {
        if (!dias.length || dias[dias.length - 1].d !== t.data) dias.push({ d: t.data, l: [] });
        dias[dias.length - 1].l.push(t);
      });
    /* saldo no fim de cada dia (contas do filtro atual): saldo inicial + lançamentos até aquela data */
    const comSaldo = txAba !== 'prev' && !acc.startsWith('c:') && !(db.prefs.familia && pessoa !== 'all'),
      cont = db.accounts.filter(a => (acc === 'all' || acc === 'a:' + a.id) && cenConta(a)),
      cum = [];
    if (comSaldo && cont.length) {
      const ids = new Set(cont.map(a => a.id)),
        porData = {};
      db.tx
        .filter(t => ids.has(t.conta) && (!t.previsto || t.data > TODAY))
        .forEach(t => (porData[t.data] = (porData[t.data] || 0) + t.valor));
      let c = sum(cont.map(a => ({ valor: a.inicial })));
      Object.keys(porData)
        .sort()
        .forEach(d => cum.push([d, (c += porData[d])]));
      cum.base = sum(cont.map(a => ({ valor: a.inicial })));
    }
    const saldoAte = d => {
      let v = cum.base;
      for (const [x, c] of cum)
        if (x <= d) v = c;
        else break;
      return Math.round(v * 100) / 100;
    };
    const h = dias
      .map(({ d, l: itens }) => {
        if (!d) return `<section class="dia"><div class="day"><span>Do maior para o menor valor</span></div><div class="mlist">${itensDoDia(itens)}</div></section>`;
        const net = txAba === 'prev' ? sum(itens) : sum(itens.filter(t => !t.previsto && fx(t))),
          sd = comSaldo && cont.length && d <= TODAY ? saldoAte(d) : null,
          atras = txAba === 'prev' && d < TODAY;
        return `<section class="dia"><div class="day"><span>${atras ? '<b class="pv late">Atrasado</b> ' : ''}${fmtDay(d)}${sd != null ? ` <small class="sdia">saldo ${brl(sd)}</small>` : ''}</span>${net ? `<em class="${net > 0 ? 'pos' : ''}">${net > 0 ? '+' : '−'}${brl(Math.abs(net))}</em>` : ''}</div><div class="mlist">${itensDoDia(itens)}</div></section>`;
      })
      .join('');
    const ant = !fcat && !busca && !ehMei ? rd(mesAnt()).d : 0,
      vp = ant > 0 ? varPct(des, ant) : null,
      res = rec - des;
    const nf = txNFiltros(),
      ativos = [filtro === 'in' ? 'Receitas' : filtro === 'out' ? 'Despesas' : '', acc !== 'all' ? nomeAcc(acc) : '', fcat ? fcatNome() : '', txSort === 'valor' ? 'Maior valor' : '']
        .filter(Boolean)
        .join(' · ');
    const achado = busca ? `<div class="small muted" style="margin:4px 2px 8px">${l.length} resultado${l.length === 1 ? '' : 's'} · soma ${brl(Math.abs(sum(l.filter(t => !t.transf))))}</div>` : '';
    const aba = (k, n) => `<button class="${txAba === k ? 'on' : ''}" data-act="txaba" data-v="${k}">${n}</button>`;
    const cenSeg = temMei
      ? `<div class="seg txcen"><button class="${ehMei ? '' : 'on'}" data-act="txcen" data-v="pessoal">${ICON.home || ''} Pessoal</button><button class="${ehMei ? 'on' : ''}" data-act="txcen" data-v="mei">${ICON.bill || ''} MEI</button></div>`
      : '';
    return `<div class="txhead">${cenSeg}<div class="txrow"><label class="txsearch">${ICON.search}<input id="q" type="search" placeholder="Buscar lançamentos" value="${esc(busca)}"></label><button class="txf ${nf ? 'on' : ''}" data-act="txfiltros">Filtros${nf ? `<b>${nf}</b>` : ''}</button></div>
    <div class="seg txaba">${aba('real', 'Realizados')}${aba('prev', `Previstos${prev.length ? ` <small>${prev.length}</small>` : ''}`)}${aba('tudo', 'Tudo')}</div></div>
    ${ativos ? `<div class="txativos">${esc(ativos)}<span data-act="tfx" data-k="limpar" role="button">limpar</span></div>` : ''}
    ${txAba === 'prev' && !ehMei && monthsBetween(curKey(), keyM) >= 0 ? saldoPrevCard(keyM) : `<div class="txsum"><div class="txres"><span>${ehMei ? 'Lucro do MEI em ' : 'Resultado de '}${MESES[ym.m]}</span><b class="${res < 0 ? 'neg' : 'pos'}">${res < 0 ? '−' : '+'}${brl(Math.abs(res))}</b>${vp !== null ? `<em>Despesas ${setaVar(vp, false)} vs. mês passado</em>` : ''}</div>
    <div class="txmini"><div><span>Receitas</span><b class="pos">${brl(rec)}</b></div><div><span>Despesas</span><b>${brl(des)}</b></div>${aPagar || aReceber ? `<div data-act="txaba" data-v="prev" role="button"><span>${aReceber && !aPagar ? 'A receber' : 'A pagar'} ›</span><b class="${aReceber && !aPagar ? 'pos' : ''}">${brl(aPagar || aReceber)}</b></div>` : ''}</div></div>`}
    ${ehMei && meiSemCat().length ? `<div class="txlate" style="background:rgba(47,111,143,.08);border-color:rgba(47,111,143,.2)" data-act="txorgmei" role="button"><i style="background:#2f6f8f"></i><span><b>${meiSemCat().length} lançamento${meiSemCat().length > 1 ? 's' : ''} do MEI</b> com categoria pessoal</span><em style="color:#2f6f8f">Organizar ›</em></div>` : ''}
    ${atrasados.length && txAba !== 'prev' ? `<div class="txlate" data-act="txaba" data-v="prev" role="button"><i></i><span><b>${atrasados.length} atrasado${atrasados.length > 1 ? 's' : ''}</b> · ${brl(Math.abs(sum(atrasados)))} para resolver</span><em>Ver ›</em></div>` : ''}
    ${achado}<div class="txlist-h"><span>${l.length} lançamento${l.length === 1 ? '' : 's'}</span><span data-act="txsel" role="button">${selMode ? 'Cancelar seleção' : 'Selecionar'}</span></div>
    <div>${h || `<div class="empty">${txAba === 'prev' ? 'Nada previsto neste mês.' : 'Nenhum lançamento encontrado.'}</div>`}</div>
    ${selMode ? `<div class="selbar"><b>${selIds.size} selecionado${selIds.size === 1 ? '' : 's'}</b><button class="btn ghost sm" data-act="txbcat">Categoria</button><button class="btn danger sm" data-act="txbdel">Excluir</button></div>` : ''}`;
  }

  /* ---------- Contas e cartões ---------- */
  const segv = (cur, items, act) =>
    `<div class="seg${items.length > 4 ? ' wrap' : ''}">${items.map(([k, n]) => `<button class="${cur === k ? 'on' : ''}" data-act="${act}" data-v="${k}">${n}</button>`).join('')}</div>`;
  const thisMonth = t => t.data.slice(0, 7) === ymKey(today.getFullYear(), today.getMonth());
  function vAcc() {
    if (det) return det.tipo === 'acc' ? vAccDet() : vCardDet();
    return (
      segv(
        accSeg,
        [
          ['contas', 'Contas'],
          ['cartoes', 'Cartões']
        ],
        'aseg'
      ) + (accSeg === 'contas' ? vContas() : cenSegHtml() + vCartoes())
    );
  }
  /* ---------- Contas: patrimônio, grupos, alertas e ações rápidas ---------- */
  let acReord = false;
  const GRP_CONTA = {
    corrente: ['cc', 'Contas correntes', '#0e7c86'],
    poupanca: ['rs', 'Reservas e investimentos', '#6a5bcd'],
    investimento: ['rs', 'Reservas e investimentos', '#6a5bcd'],
    carteira: ['din', 'Dinheiro', '#c97a1e'],
    beneficio: ['vl', 'Benefícios (vale)', '#2b8a66']
  };
  const grpDe = a => {
    const g = GRP_CONTA[a.tipo] || GRP_CONTA.corrente;
    return { id: g[0], nome: g[1], cor: g[2] };
  };
  const temMeiAcc = () => meiOn() && (meiContas().length > 0 || db.tx.some(empOf));
  const cenAtual = () => (temMeiAcc() && db.prefs.txCen === 'mei' ? 'mei' : 'pessoal');
  const cenSegHtml = () =>
    temMeiAcc()
      ? `<div class="seg txcen"><button class="${cenAtual() === 'mei' ? '' : 'on'}" data-act="txcen" data-v="pessoal">${ICON.home || ''} Pessoal</button><button class="${cenAtual() === 'mei' ? 'on' : ''}" data-act="txcen" data-v="mei">${ICON.bill || ''} MEI</button></div>`
      : '';
  const contasCen = () => db.accounts.filter(a => !meiOn() || !!a.mei === (cenAtual() === 'mei'));
  const deltaMes = a =>
    sum(db.tx.filter(t => t.conta === a.id && t.data.slice(0, 7) === curKey() && t.data <= TODAY));
  const venceEm = (a, dias) =>
    compromissos(0)
      .filter(o => o.tipo !== 'in' && o.conta === a.id && diffDays(TODAY, o.data) <= dias)
      .reduce((x, o) => x + o.valor, 0);
  const ultMov = a => db.tx.filter(t => t.conta === a.id && t.data <= TODAY).reduce((m, t) => (t.data > m ? t.data : m), '');
  function contasAlertas(contas) {
    const out = [];
    const rica = a => contas.filter(x => x.id !== a.id && x.tipo !== 'beneficio' && saldo(x) > 0).sort((p, q) => saldo(q) - saldo(p))[0];
    contas.forEach(a => {
      if (a.tipo === 'beneficio') return;
      const sd = saldo(a),
        r = rica(a);
      if (sd < 0)
        out.push({ sev: 'bad', t: `<b>${esc(a.nome)}</b> está negativa em <b>${brl(-sd)}</b>.`, bt: r ? 'Transferir' : '', act: r ? `data-act="transfer" data-de="${r.id}" data-para="${a.id}"` : '' });
      else {
        const dv = venceEm(a, 10);
        if (dv > sd + 0.004)
          out.push({ sev: 'warn', t: `<b>${esc(a.nome)}</b> não cobre <b>${brl(dv)}</b> que vencem em 10 dias (saldo ${brl(sd)}).`, bt: r ? 'Transferir' : '', act: r ? `data-act="transfer" data-de="${r.id}" data-para="${a.id}"` : '' });
      }
      const um = ultMov(a);
      if (um && a.tipo === 'corrente' && diffDays(um, TODAY) > 45)
        out.push({ sev: 'info', t: `<b>${esc(a.nome)}</b> sem movimentos há ${diffDays(um, TODAY)} dias. Atualize com o extrato.`, bt: 'Importar', act: 'data-act="acimp"' });
    });
    const o = { bad: 0, warn: 1, info: 2 };
    return out.sort((x, y) => o[x.sev] - o[y.sev]).slice(0, 3);
  }
  function vContas() {
    const ehMei = cenAtual() === 'mei',
      contas = contasCen(),
      tot = contas.reduce((x, a) => x + saldo(a), 0),
      dm = contas.reduce((x, a) => x + deltaMes(a), 0);
    const gr = {};
    contas.forEach(a => {
      const g = grpDe(a),
        o = (gr[g.id] = gr[g.id] || { ...g, l: [], tot: 0 });
      o.l.push(a);
      o.tot += saldo(a);
    });
    const grs = Object.values(gr).sort((x, y) => y.tot - x.tot),
      pos = grs.filter(g => g.tot > 0),
      soma = pos.reduce((x, g) => x + g.tot, 0);
    let pill1, pill2;
    if (ehMei) {
      const y = today.getFullYear(),
        dasPend = db.mei.ativo ? dasKeys(y).filter(k => k <= curKey() && dasSt(k) !== 'pago').length * dasVal() : 0;
      pill1 = ['Livre após o DAS', brl(Math.max(0, tot - dasPend))];
      pill2 = ['DAS em aberto', brl(dasPend)];
    } else {
      const pj = projecao(0);
      pill1 = [`Fecha ${MESES[today.getMonth()].slice(0, 3)} em`, brl(pj.projetado)];
      pill2 = ['A vencer no mês', brl(pj.saidas + pj.faturas)];
    }
    const hero = `<div class="card hero acthero"><div class="lbl">${ehMei ? 'Saldo do MEI' : 'Patrimônio em contas'}</div><div class="big">${brl(tot)}</div><div class="lbl">${dm >= 0 ? '▲' : '▼'} ${brl(Math.abs(dm))} em ${MESES[today.getMonth()]}</div>
      ${soma > 0 ? `<div class="compbar">${pos.map(g => `<i style="width:${(g.tot / soma) * 100}%;background:${g.cor}"></i>`).join('')}</div><div class="complg">${pos.map(g => `<span><i style="background:${g.cor}"></i>${esc(g.nome)} ${Math.round((g.tot / soma) * 100)}%</span>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:12px"><div class="pill"><span>${pill1[0]}</span><b>${pill1[1]}</b></div><div class="pill"><span>${pill2[0]}</span><b>${pill2[1]}</b></div></div></div>`;
    const al = contasAlertas(contas).map(
      x => `<div class="acal ${x.sev}"><i></i><span>${x.t}</span>${x.bt ? `<button class="btn sm" ${x.act}>${x.bt}</button>` : ''}</div>`
    );
    const rows = g =>
      g.l
        .map((a, i) => {
          const sd = saldo(a),
            d = deltaMes(a),
            dv = a.tipo === 'beneficio' ? 0 : venceEm(a, 10),
            tag = sd < 0 ? '<b class="pv late">Negativa</b>' : dv > sd ? '<b class="pv late">Não cobre vencimentos</b>' : '';
          return `<div class="acrow" ${acReord ? '' : `data-act="openacc" data-id="${a.id}"`}>${bankLogo(a.banco, 40, a.cor)}<div class="mid"><b>${esc(a.nome)}</b><span>${a.tipo === 'carteira' ? 'Dinheiro em mãos' : esc(a.banco) + ' · ' + TIPOS[a.tipo]}${a.mei && !ehMei ? '' : ''} ${tag}</span></div>${
            acReord
              ? `<div class="mv"><button data-act="accmove" data-id="${a.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">▲</button><button data-act="accmove" data-id="${a.id}" data-d="1" ${i === g.l.length - 1 ? 'disabled' : ''} aria-label="Descer">▼</button></div>`
              : `<div class="val ${sd < 0 ? 'neg' : ''}">${brl(sd)}<small class="${d < 0 ? 'neg' : d > 0 ? 'pos' : ''}">${d ? (d > 0 ? '▲ ' : '▼ ') + brl(Math.abs(d)) : 'sem variação'}</small></div>`
          }</div>`;
        })
        .join('');
    return `${cenSegHtml()}${hero}${al.length ? `<div class="acalerts">${al.join('')}</div>` : ''}
    <div class="aclist-h"><span>${contas.length} conta${contas.length === 1 ? '' : 's'}</span><span data-act="acreord" role="button">${acReord ? 'Concluir' : 'Reordenar'}</span></div>
    ${grs.map(g => `<div class="acgh"><span>${esc(g.nome)}</span><b>${brl(g.tot)}</b></div><div class="card acgrp">${rows(g)}</div>`).join('') || '<div class="empty">Nenhuma conta neste cenário.</div>'}
    <div class="actions"><button class="btn ghost" data-act="transfer">${ICON.swap} Transferir</button><button class="btn" data-act="newacc">Adicionar conta</button></div>`;
  }
  ACT.acreord = () => {
    acReord = !acReord;
  };
  ACT.accmove = (b, d) => {
    const a = accOf(d.id),
      g = grpDe(a).id,
      l = contasCen().filter(x => grpDe(x).id === g),
      i = l.findIndex(x => x.id === a.id),
      o = l[i + +d.d];
    if (!o) return;
    const ia = db.accounts.indexOf(a),
      io = db.accounts.indexOf(o);
    [db.accounts[ia], db.accounts[io]] = [db.accounts[io], db.accounts[ia]];
    save();
  };
  ACT.acimp = () => {
    closeSheet();
    tab = 'more';
    sub = 'import';
    goTop = true;
  };
  ACT.accverlanc = (b, d) => {
    const a = accOf(d.id);
    closeSheet();
    if (!a) return;
    db.prefs.txCen = a.mei ? 'mei' : 'pessoal';
    acc = 'a:' + a.id;
    txAba = 'real';
    tab = 'tx';
    det = null;
    goTop = true;
    save();
  };
  function acoesConta(id) {
    const a = accOf(id);
    if (!a) return;
    sheet(`<h3>${esc(a.nome)}<button data-act="close">×</button></h3><div class="mlist">
      <button class="mrow" data-act="newtx" data-forma="a:${a.id}"><span class="tx"><b>Novo lançamento</b></span></button>
      <button class="mrow" data-act="transfer" data-de="${a.id}"><span class="tx"><b>Transferir daqui</b></span></button>
      <button class="mrow" data-act="acimp"><span class="tx"><b>Importar extrato</b></span></button>
      <button class="mrow" data-act="accverlanc" data-id="${a.id}"><span class="tx"><b>Ver lançamentos</b></span></button>
      <button class="mrow" data-act="editacc" data-id="${a.id}"><span class="tx"><b>Editar conta</b></span></button></div>`);
  }
  function spark(vals) {
    const W = 320,
      H = 70,
      mn = Math.min(...vals),
      mx = Math.max(...vals),
      rg = mx - mn || 1,
      pt = vals.map((v, i) => [(i / (vals.length - 1)) * W, 6 + (H - 12) - ((v - mn) / rg) * (H - 12)]),
      ln = pt.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ');
    const zero = mn < 0 && mx > 0 ? 6 + (H - 12) - ((0 - mn) / rg) * (H - 12) : null;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="stroke:none"><defs><linearGradient id="spg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--olive-dark)" stop-opacity=".25"/><stop offset="1" stop-color="var(--olive-dark)" stop-opacity="0"/></linearGradient></defs>${zero !== null ? `<line x1="0" x2="${W}" y1="${zero}" y2="${zero}" stroke="var(--red)" stroke-width="1" stroke-dasharray="3 4" opacity=".6"/>` : ''}<path d="${ln} L${W} ${H} L0 ${H} Z" fill="url(#spg)"/><path d="${ln}" fill="none" stroke="var(--olive-dark)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pt[pt.length - 1][0]}" cy="${pt[pt.length - 1][1]}" r="3.5" fill="var(--olive-dark)"/></svg>`;
  }
  function cardTile(c, click) {
    const st = cardStats(c),
      fi = faturaInfo(c, st.atual),
      pct = Math.round((st.usado / c.limite) * 100);
    return `<div class="ccard" style="--c:${c.cor}" ${click ? `data-act="opencard" data-id="${c.id}"` : ''}>
    <div class="cc-top"><b style="display:flex;align-items:center;gap:8px">${bankOf(c.banco) ? bankLogo(c.banco, 24) : ''}${esc(c.nome)}</b><span>${c.corp ? 'Corporativo · ' : ''}${esc(c.bandeira)}</span></div><div class="cc-num">•••• •••• •••• ${esc(c.final)}<em>${esc(c.banco)}</em></div>
    <div class="cc-bar"><i style="width:${Math.min(100, pct)}%"></i></div>
    <div class="cc-row"><div><span>Usado (${pct}%)</span><b>${brl(st.usado)}</b></div><div><span>Disponível</span><b>${brl(st.disp)}</b></div><div><span>Fatura atual</span><b>${brl(st.aberta)}</b></div></div>
    <div class="cc-foot">Fecha ${fmtD(fi.fecha)} · Vence ${fmtD(fi.venc)}</div></div>`;
  }
  function vCartoes() {
    const cartoes = db.cards.filter(c => !meiOn() || !!c.corp === (cenAtual() === 'mei')),
      L = cartoes.reduce((s, c) => s + c.limite, 0),
      st = cartoes.map(cardStats),
      U = st.reduce((s, x) => s + x.usado, 0),
      A = st.reduce((s, x) => s + x.fechada + x.aberta, 0);
    return `${
      cartoes.length
        ? `<div class="card"><h3>Visão geral dos cartões</h3><div class="tiles"><div><span>Limite total</span><b>${brl(L)}</b></div><div><span>Usado</span><b>${brl(U)}</b></div><div><span>Disponível</span><b class="${L - U < 0 ? 'neg' : 'pos'}">${brl(L - U)}</b></div></div>
      <div class="bar" style="margin:12px 0 6px"><i class="${U > L ? 'over' : U / L > 0.85 ? 'warn' : ''}" style="width:${Math.min(100, (U / L) * 100)}%"></i></div><div class="small muted">Faturas a pagar agora: <b>${brl(A)}</b> · parcelas futuras: <b>${brl(U - A)}</b></div></div>`
        : ''
    }
    ${cartVisaoHtml()}${cartoes.map(c => cardTile(c, true)).join('') || '<div class="empty">Nenhum cartão cadastrado ainda.</div>'}<div class="actions"><button class="btn" data-act="newcard">Adicionar cartão</button></div>`;
  }
  function vAccDet() {
    const a = accOf(det.id);
    if (!a) {
      det = null;
      return vAcc();
    }
    const { r, d } = rd(db.tx.filter(t => t.conta === a.id && thisMonth(t)));
    const list = db.tx
      .filter(t => t.conta === a.id)
      .sort((x, y) => y.data.localeCompare(x.data) || y.id.localeCompare(x.id))
      .slice(0, 8);
    const atual = saldo(a),
      serie = [];
    for (let i = 30; i >= 0; i--) {
      const dt = keyAddDays(TODAY, -i);
      serie.push(atual - sum(db.tx.filter(t => t.conta === a.id && t.data > dt && t.data <= TODAY)));
    }
    const mn = Math.min(...serie),
      iMn = serie.indexOf(mn),
      var30 = atual - serie[0];
    const prox = compromissos(1)
      .filter(o => o.conta === a.id && diffDays(TODAY, o.data) <= 30)
      .slice(0, 4);
    return `<button class="back" data-act="backdet">${ICON.left} Contas</button>
    <div class="card hero" style="background:linear-gradient(135deg,${a.cor},color-mix(in srgb,${a.cor} 70%,#fff))"><div class="lbl">${esc(a.banco)} · ${TIPOS[a.tipo]}</div><div class="big" style="margin-bottom:2px">${brl(atual)}</div><div class="lbl">${esc(a.nome)}</div>
      <div class="row" style="margin-top:12px"><div class="pill"><span>Entradas no mês</span><b>${brl(r)}</b></div><div class="pill"><span>Saídas no mês</span><b>${brl(d)}</b></div></div></div>
    <div class="acacts"><button class="btn" data-act="newtx" data-forma="a:${a.id}">Novo lançamento</button><button class="btn ghost" data-act="transfer" data-de="${a.id}">${ICON.swap} Transferir</button><button class="btn ghost" data-act="acimp">Importar extrato</button><button class="btn ghost" data-act="editacc" data-id="${a.id}">Editar conta</button></div>
    <div class="card"><h3>Saldo nos últimos 30 dias<small>${var30 >= 0 ? '▲' : '▼'} ${brl(Math.abs(var30))}</small></h3>${spark(serie)}<div class="small muted" style="margin-top:6px">${mn < atual - 0.004 ? `Menor saldo: <b>${brl(mn)}</b> em ${fmtD(keyAddDays(TODAY, -(30 - iMn)))}` : 'Hoje é o menor saldo do período'}</div></div>
    ${prox.length ? `<div class="card"><h3>Próximos vencimentos<small>30 dias</small></h3>${prox.map(o => `<div class="mcr"><span>${esc(o.nome)}<em class="muted">${fmtD(o.data)}</em></span><b>${o.tipo === 'in' ? '+' : '−'}${brl(o.valor)}</b></div>`).join('')}</div>` : ''}
    <div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Últimos lançamentos<small><span data-act="accverlanc" data-id="${a.id}" style="cursor:pointer;color:var(--olive-dark);text-transform:none;letter-spacing:0">ver todos ›</span></small></h3>${list.map(txItem).join('') || '<div class="empty">Sem lançamentos nesta conta.</div>'}</div>`;
  }
  const STATUS = { aberta: 'Aberta', fechada: 'Fechada', vencida: 'Vencida', paga: 'Paga', futura: 'Futura' };
  function vCardDet() {
    const c = cardOf(det.id);
    if (!c) {
      det = null;
      return vAcc();
    }
    const st = cardStats(c),
      keys = keysOf(c);
    if (!fk || !keys.includes(fk)) {
      const abertas = keys.filter(k => !paga(c, k) && k <= st.atual);
      fk = abertas.length ? abertas[0] : st.atual;
    }
    const fi = faturaInfo(c, fk),
      i = keys.indexOf(fk),
      sc = Math.max(c.limite, st.usado);
    const par = db.compras
      .filter(x => x.cartao === c.id && x.n > 1)
      .map(x => {
        const ps = parcelasDe(x, c),
          pend = ps.filter(p => !paga(c, p.fat));
        return { x, pagas: ps.length - pend.length, rest: -sum(pend), v: ps[0] ? -ps[0].valor : 0 };
      })
      .filter(r => r.pagas < r.x.n)
      .sort((a, b) => b.rest - a.rest);
    const prox = [];
    for (let k = 0; k < 6; k++) {
      const key = keyAdd(st.atual, k);
      prox.push({ key, total: faturaInfo(c, key).total });
    }
    const pmax = Math.max(...prox.map(p => p.total), 1),
      mapaP = Cartao.mapaParcelas(
        cardParcelas(c)
          .filter(p => p.n > 1 && !p.sintetico && !paga(c, p.fat))
          .map(p => ({ fat: p.fat, v: -p.valor })),
        st.atual,
        6
      );
    return `<button class="back" data-act="backdet">${ICON.left} Cartões</button>${cardTile(c, false)}
    <div class="actions" style="margin:0 0 14px"><button class="btn gold" data-act="newcompra" data-id="${c.id}">Nova compra</button><button class="btn ghost" data-act="editcard" data-id="${c.id}" style="flex:0 0 auto">${ICON.edit} Editar</button></div>
    <div class="cinfo">${c.anuidade ? `<span>Anuidade ${brl(c.anuidade.valor)}/ano (12x ${brl(c.anuidade.valor / 12)})</span>` : ''}<span>Rotativo ${String(c.juros || 12).replace('.', ',')}% a.m.</span>${(c.adicionais || []).map(a => `<span>Adicional: ${esc(a.nome)} ••${esc(a.final)}</span>`).join('')}</div>
    ${cartGestaoHtml(c, st)}
    <div class="card"><h3>Limite de crédito</h3><div class="lbar big"><i style="width:${((st.fechada + st.aberta) / sc) * 100}%;background:var(--olive-dark)"></i><i style="width:${(st.futuras / sc) * 100}%;background:var(--gold)"></i></div>
      <div class="lg"><div><i style="background:var(--olive-dark)"></i>Faturas a pagar<em>${brl(st.fechada + st.aberta)}</em></div><div><i style="background:var(--gold)"></i>Parcelas futuras<em>${brl(st.futuras)}</em></div><div><i style="background:var(--bg-alt);border:1px solid var(--border)"></i>Disponível<em class="${st.disp < 0 ? 'neg' : 'pos'}">${brl(st.disp)}</em></div><div class="tot"><span>Limite total</span><em>${brl(c.limite)}</em></div></div></div>
    <div class="card"><div class="fnav"><button data-act="fprev" ${i <= 0 ? 'disabled' : ''} aria-label="Fatura anterior">${ICON.left}</button><div><b>Fatura ${mesAno(fk)}</b><span class="badge ${fi.status}">${STATUS[fi.status]}</span></div><button data-act="fnext" ${i >= keys.length - 1 ? 'disabled' : ''} aria-label="Próxima fatura">${ICON.right}</button></div>
      <div class="tiles"><div><span>Competência</span><b>${mesAno(fk)}</b></div><div><span>Fecha / vence</span><b>${fmtD(fi.fecha)} · ${fmtD(fi.venc)}</b></div><div><span>Total</span><b>${brl(fi.total)}</b></div></div>
      ${porPortador(c, fi)}${
        fi.status === 'paga'
          ? `<div class="paidbox">${fi.pg.parcial ? 'Paga parcialmente' : 'Paga'} em ${fmtD(fi.pg.em)} com ${esc((accOf(fi.pg.conta) || {}).nome || 'conta')}${fi.pg.parcial ? ` · ${brl(fi.pg.restante)} rolaram para a próxima fatura (rotativo)` : ''} <button class="btn sm ghost" data-act="unpay" data-id="${c.id}" data-k="${fk}">Desfazer</button></div>`
          : fi.total > 0 && fi.status !== 'futura'
            ? `<button class="btn gold" style="width:100%;margin-top:12px" data-act="payfat" data-id="${c.id}" data-k="${fk}">Pagar fatura · ${brl(fi.total)}</button>${fi.status === 'aberta' ? '<div class="small muted" style="margin-top:6px">Fatura ainda aberta: o valor pode mudar até o fechamento.</div>' : ''}`
            : ''
      }
      <div style="margin-top:6px">${fi.parcelas.map(txItem).join('') || '<div class="empty">Sem compras nesta fatura.</div>'}</div></div>
    <div class="card"><h3>Parcelamentos ativos <small>${brl(par.reduce((s, r) => s + r.rest, 0))} a pagar</small></h3>${par.map(r => `<div class="inst" data-act="edit" data-id="${r.x.id}"><div class="inst-top"><b>${esc(r.x.desc)}</b><span>${brl(r.rest)}</span></div><div class="bar"><i style="width:${(r.pagas / r.x.n) * 100}%"></i></div><div class="small muted">${r.pagas} de ${r.x.n} pagas · ${r.x.n}x de ${brl(r.v)} · restam ${r.x.n - r.pagas}</div></div>`).join('') || '<div class="empty">Nenhuma compra parcelada em andamento.</div>'}</div>
    <div class="card"><h3>Próximas faturas <small>previsão</small></h3>${prox.map((p, i) => `<div class="mini fwide"><span>${mesAno(p.key)}</span><div class="bar"><i style="width:${(p.total / pmax) * 100}%"></i></div><em>${brl(p.total)}</em></div>${mapaP[i].total > 0 ? `<div class="small muted" style="margin:-4px 0 6px 2px">parcelas: ${brl(mapaP[i].total)}${mapaP[i].libera > 0 ? ` · <b class="pos">libera ${brl(mapaP[i].libera)}</b>` : ''}</div>` : ''}`).join('')}</div>`;
  }

  /* ---------- Planejar (orçamento e metas) ---------- */
  /* hero comum das abas do Planejar: um número e uma frase de direção */
  const plHero = (lbl, big, sub, tone, extra) =>
    `<div class="card plh ${tone || ''}"><div class="plh-l">${lbl}</div><div class="plh-b">${big}</div><div class="plh-s">${sub}</div>${extra || ''}</div>`;
  const prazoMeses = pz => {
    const m = /^([a-zç]{3})[a-zç]*\/(\d{4})$/i.exec((pz || '').trim());
    if (!m) return null;
    const i = MESES.findIndex(x => x.slice(0, 3).toLowerCase() === m[1].toLowerCase());
    if (i < 0) return null;
    return (+m[2] - today.getFullYear()) * 12 + (i - today.getMonth());
  };
  const metaInfo = g => {
    const falta = Math.max(0, g.alvo - g.atual),
      pm = prazoMeses(g.prazo),
      meses = pm === null ? null : Math.max(1, pm + 1),
      mensal = falta && meses ? falta / meses : 0;
    return { falta, pm, meses, mensal, ok: falta <= 0, venc: pm !== null && pm < 0 && falta > 0 };
  };
  function aporteSheet(id) {
    const g = db.goals.find(x => x.id === id);
    if (!g) return;
    const mi = metaInfo(g),
      sug = mi.mensal ? Math.ceil(mi.mensal / 10) * 10 : 0;
    sheet(`<h3>Aportar em ${esc(g.nome)}<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 10px">${brl(g.atual)} de ${brl(g.alvo)}${mi.mensal ? ` · para chegar em ${esc(g.prazo)}, guarde cerca de <b>${brl(mi.mensal)}</b> por mês` : ''}</p>
    <div class="field"><label>Valor do aporte</label><input class="amount" id="ap-v" inputmode="decimal" placeholder="0,00" value="${sug ? String(sug).replace('.', ',') : ''}"></div>
    <div class="actions"><button class="btn" id="ap-ok">Aportar</button></div>`);
    $('#ap-ok').onclick = () => {
      const v = num($('#ap-v').value);
      if (!(v > 0)) return toast('Informe o valor');
      g.atual += v;
      save();
      closeSheet();
      render();
      toast('Aporte registrado');
    };
  }
  function vGoals() {
    const L = db.goals.map(g => ({ g, mi: metaInfo(g) })),
      guard = db.goals.reduce((x, g) => x + g.atual, 0),
      alvo = db.goals.reduce((x, g) => x + g.alvo, 0),
      mens = L.reduce((x, o) => x + o.mi.mensal, 0),
      mm = mediaMensal(),
      sobra = Math.max(0, mm.r - mm.d),
      aperta = mens > 0 && sobra > 0 && mens > sobra,
      venc = L.filter(o => o.mi.venc).length;
    /* ligação com a projeção: sobra prevista no fim do mês e reserva de emergência de 6 meses de gastos */
    let proj = null;
    try {
      if (db.accounts.length) proj = ritmoDados();
    } catch (e) {}
    const guardaRes = db.accounts.filter(a => a.tipo === 'poupanca').reduce((x, a) => x + saldo(a), 0) + db.invest.filter(i => i.tipo === 'Renda fixa' || i.tipo === 'Fundos').reduce((x, i) => x + i.atual, 0),
      temRes = db.goals.some(g => /reserva|emerg/i.test(g.nome)),
      alvoRes = mm.d * 6,
      mesesRes = mm.d > 0 ? guardaRes / mm.d : 0;
    const resCard = mm.d > 0 ? `<div class="card goal"><div class="head"><div><b>Reserva de emergência ideal</b><div class="small muted">6 meses das suas despesas médias (${brl(mm.d)}/mês)</div></div><div class="pct">${Math.round(Math.min(100, (guardaRes / alvoRes) * 100))}%</div></div><div class="bar"><i style="width:${Math.min(100, (guardaRes / alvoRes) * 100)}%"></i></div><div class="foot"><div class="small"><b>${brl(guardaRes)}</b> <span class="muted">em poupança, renda fixa e fundos · cobre ${mesesRes.toFixed(1).replace('.', ',')} ${mesesRes >= 1.05 || mesesRes < 0.95 ? 'meses' : 'mês'}</span></div>${temRes ? '' : `<button class="btn sm" data-act="resmeta" data-alvo="${Math.round(alvoRes)}">Criar meta</button>`}</div>${guardaRes >= alvoRes ? '<div class="gl"><span class="orc-pill ok">Reserva completa</span></div>' : `<div class="gl"><span class="small muted">Faltam ${brl(alvoRes - guardaRes)} para os 6 meses</span></div>`}</div>` : '';
    const projTxt = proj && mens > 0 ? `<div class="plh-f" style="margin-top:10px"><span>${proj.fim > 0 ? `Pela projeção, o mês fecha com <b>${brl(proj.fim)}</b> de sobra${proj.fim >= mens ? ': dá para aportar as metas deste mês.' : `: cobre ${Math.round((proj.fim / mens) * 100)}% do aporte do mês.`}` : 'Pela projeção, o mês fecha sem sobra: ajuste os gastos antes de aportar.'}</span></div>` : '';
    const hero = db.goals.length
      ? plHero(
          'Guardado nas metas',
          brl(guard),
          mens > 0
            ? `Para cumprir os prazos, guarde cerca de <b>${brl(mens)}</b> por mês${aperta ? `. Isso passa da sua sobra média (${brl(sobra)}): revise algum prazo.` : sobra > 0 ? `, o que cabe na sua sobra média de ${brl(sobra)}.` : '.'}${venc ? ` ${venc} meta${venc > 1 ? 's' : ''} com prazo vencido.` : ''}`
            : 'Todas as metas concluídas. Que tal criar a próxima?',
          aperta || venc ? 'warn' : '',
          `<div class="plbar"><i style="width:${alvo ? Math.min(100, (guard / alvo) * 100) : 0}%"></i></div><div class="plh-f"><span>${Math.round(alvo ? (guard / alvo) * 100 : 0)}% de ${brl(alvo)}</span></div>${projTxt}`
        )
      : '';
    return (
      hero +
      resCard +
      L.map(({ g, mi }) => {
        const p = Math.min(100, (g.atual / g.alvo) * 100),
          st = mi.ok
            ? ['ok', 'Concluída']
            : mi.venc
              ? ['over', 'Prazo vencido']
              : sobra > 0 && mi.mensal > sobra
                ? ['warn', 'Aperta']
                : mi.pm === null
                  ? ['', 'Sem prazo']
                  : ['ok', 'Dentro do prazo'];
        return `<div class="card goal"><div class="head"><div><b>${esc(g.nome)}</b><div class="small muted">Meta para ${esc(g.prazo)}${mi.meses && !mi.ok ? ` · ${mi.meses} ${mi.meses === 1 ? 'mês' : 'meses'}` : ''}</div></div><div class="pct">${Math.round(p)}%</div></div>
      <div class="bar"><i style="width:${p}%"></i></div>
      <div class="foot"><div class="small"><b>${brl(g.atual)}</b> <span class="muted">de ${brl(g.alvo)}</span></div><button class="btn sm" data-act="aporte" data-id="${g.id}">Aportar</button></div>
      <div class="gl"><span class="orc-pill ${st[0]}">${st[1]}</span>${mi.mensal ? `<span class="small">Guarde <b>${brl(mi.mensal)}</b>/mês</span>` : mi.ok ? '' : `<span class="small muted">Faltam ${brl(mi.falta)}</span>`}</div></div>`;
      }).join('') +
      `<button class="btn ghost" style="width:100%" data-act="newgoal">Nova meta</button>`
    );
  }
  const vPlan = () =>
    segv(
      planSeg,
      [
        ['orc', 'Orçamento'],
        ['metas', 'Metas'],
        ['agenda', 'Agenda'],
        ['div', 'Dívidas']
      ],
      'pseg'
    ) + { orc: vBud, metas: vGoals, agenda: vAgenda, div: vDividas }[planSeg]();

  /* ---------- Estrutura ---------- */
  function header() {
    const titles = {
      home: 'Painel',
      tx: 'Lançamentos',
      acc: det ? '' : 'Contas',
      plan: 'Planejar',
      more: sub ? '' : 'Mais'
    };
    const showM =
      tab === 'home' || tab === 'tx' || (tab === 'plan' && (planSeg === 'orc' || planSeg === 'agenda'));
    const na = tab === 'home' ? alertas().length : 0;
    const eye = `<button class="iconbtn" data-act="eye" aria-label="${HIDE ? 'Mostrar valores' : 'Ocultar valores'}">${HIDE ? ICON.eyeoff : ICON.eye}</button>`;
    $('#top').innerHTML =
      `<h2>${titles[tab]}</h2><div class="hr">${tab === 'home' ? `<button class="iconbtn" data-act="gsearch" aria-label="Buscar no app">${ICON.search}</button>` : ''}${tab === 'home' || tab === 'acc' ? eye : ''}${tab === 'home' ? `<button class="iconbtn" data-act="bell" aria-label="Alertas" style="position:relative">${ICON.bell}${na ? `<i class="nb">${na}</i>` : ''}</button>` : ''}${showM ? `<div class="month"><button data-act="mprev" aria-label="Mês anterior">${ICON.left}</button><span>${MESES[ym.m].slice(0, 3)} ${ym.y}</span><button data-act="mnext" aria-label="Próximo mês">${ICON.right}</button></div>` : ''}</div>`;
    const T = (k, l, i) =>
      `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${ICON[i]}${l}</button>`;
    $('#fab').innerHTML = ICON.plus;
    $('#fab').style.display = tab === 'more' && sub === 'import' && imp ? 'none' : '';
    $('#tabs').innerHTML =
      T('home', 'Painel', 'home') +
      T('tx', 'Lançamentos', 'list') +
      T('acc', 'Contas', 'wallet') +
      T('plan', 'Planejar', 'pie') +
      T('more', 'Mais', 'more');
  }
  let telaAnterior = '';
  /** Acessibilidade: nomes para botões que só têm símbolo, e janela modal com papel correto. */
  const ROTULOS = {
    '×': 'Fechar',
    '⋯': 'Mais opções',
    '⌫': 'Apagar',
    '+': 'Adicionar',
    '‹': 'Anterior',
    '›': 'Próximo'
  };
  function a11y(raiz) {
    (raiz || document)
      .querySelectorAll('button:not([aria-label]), [data-act]:not([aria-label])')
      .forEach(b => {
        const t = (b.textContent || '').trim();
        if (ROTULOS[t] && !b.querySelector('svg')) b.setAttribute('aria-label', ROTULOS[t]);
        else if (!t && !b.getAttribute('title') && b.querySelector('svg') && b.dataset.act)
          b.setAttribute('aria-label', b.dataset.act);
      });
    const s = $('#sheet');
    if (s && !s.hidden) {
      s.setAttribute('role', 'dialog');
      s.setAttribute('aria-modal', 'true');
    }
  }
  let a11yPend = false;
  new MutationObserver(() => {
    if (a11yPend) return;
    a11yPend = true;
    requestAnimationFrame(() => {
      a11yPend = false;
      a11y();
    });
  }).observe(document.body, { childList: true, subtree: true });
  let skipRender = false; /* ação que já atualizou a tela no lugar (sem redesenhar tudo) */
  function render() {
    if (db.cats) rebuildCats(db.cats);
    header();
    const v = { home: vHome, tx: vTx, acc: vAcc, plan: vPlan, more: vMore }[tab]();
    const el = $('#view'),
      st = el.scrollTop,
      tela = [tab, sub, planSeg, det && det.id].join('/');
    if (el._h !== v) {
      el.innerHTML = v;
      el._h = v;
    }
    if (tela !== telaAnterior) {
      telaAnterior = tela;
      el.classList.remove('enter');
      void el.offsetWidth;
      el.classList.add('enter');
    }
    el.scrollTop = goTop ? 0 : st;
    goTop = false;
    const q = $('#q');
    if (q)
      q.oninput = e => {
        busca = e.target.value;
        /* espera a pessoa parar de digitar um instante e troca só a lista: o campo não é recriado, então o teclado e o cursor ficam quietos */
        clearTimeout(buscaT);
        buscaT = setTimeout(() => {
          const vw = $('#view'),
            hd = vw && vw.querySelector('.txhead');
          if (tab !== 'tx' || sub || !hd) return render();
          const tmp = document.createElement('div');
          tmp.innerHTML = vTx();
          const nh = tmp.querySelector('.txhead');
          if (!nh) return render();
          while (hd.nextSibling) hd.nextSibling.remove();
          while (nh.nextSibling) vw.appendChild(nh.nextSibling);
          vw._h = null;
        }, 140);
      };
    fitCars();
    setTimeout(fitCars, 350);
    const mq = $('#mq');
    if (mq)
      mq.oninput = e => {
        const t = e.target.value.trim().toLowerCase();
        let n = 0;
        document.querySelectorAll('#mlistas .mrow').forEach(r => {
          const ok = !t || r.dataset.q.includes(t);
          r.hidden = !ok;
          if (ok) n++;
        });
        document.querySelectorAll('#mlistas .mgrp').forEach(g => (g.hidden = !g.querySelector('.mrow:not([hidden])')));
        $('#mvazio').hidden = n > 0;
      };
    impBind();
    if (sub === 'conta' && $('#aparelhos') && REMOTE) loadAparelhos();
  }

  /* ---------- Folhas (modais) ---------- */
  function sheet(html) {
    const s = $('#sheet'),
      old = !s.hidden && s.firstElementChild,
      st = old ? old.scrollTop : 0;
    s.hidden = false;
    s.innerHTML = `<div class="sheet">${html}</div>`;
    document.querySelector('.phone').classList.add('sheet-open');
    if (old) {
      const n = s.firstElementChild;
      n.style.animation = 'none';
      n.scrollTop = st;
    }
    s.onclick = e => {
      if (e.target === s) closeSheet();
    };
    calcPlugAll(s);
  }
  /* calculadora em qualquer campo de valor das folhas: monta a conta, usa o resultado ou escolhe um dos números dela */
  function calcPlugAll(raiz) {
    raiz.querySelectorAll('input[inputmode="decimal"]').forEach(inp => {
      if (
        inp.dataset.calc ||
        inp.closest('.calc-r, .lim-r') ||
        inp.closest('[id^=q-]') ||
        /^(q-|lm-|mv-|rn-)/.test(inp.id)
      )
        return;
      inp.dataset.calc = '1';
      const w = document.createElement('div');
      w.className = 'calc-w';
      inp.replaceWith(w);
      w.appendChild(inp);
      const bt = document.createElement('button');
      bt.type = 'button';
      bt.className = 'calc-t calc-sm';
      bt.setAttribute('aria-label', 'Calculadora');
      bt.innerHTML =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/></svg>';
      w.appendChild(bt);
      let pad = null;
      const termos = () => {
        const v = inp.value,
          ts = [...new Set((v.match(/\d[\d.]*(?:,\d+)?/g) || []).filter(t => !isNaN(num(t))))],
          r = /[+\-−×÷*/()]/.test(v.replace(/^\s*-/, '')) ? num(v) : NaN,
          box = pad.querySelector('.calc-ts');
        box.innerHTML =
          (!isNaN(r)
            ? `<button type="button" class="chip on" data-v="${String(Math.round(r * 100) / 100).replace('.', ',')}">= ${brl(r)} · usar resultado</button>`
            : '') +
          (ts.length > 1 || (ts.length === 1 && !isNaN(r))
            ? ts.map(t => `<button type="button" class="chip" data-v="${t}">usar ${t}</button>`).join('')
            : '');
      };
      bt.onclick = () => {
        if (pad) {
          pad.remove();
          pad = null;
          bt.classList.remove('on');
          return;
        }
        bt.classList.add('on');
        pad = document.createElement('div');
        pad.className = 'calc-box';
        pad.innerHTML = `<div class="calc-pad">${['C', '⌫', '(', ')', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', ',', '=', '+'].map(k => `<button type="button" data-k="${k}" class="${'÷×−+='.includes(k) ? 'op' : ''}">${k}</button>`).join('')}</div><div class="calc-ts chips" style="flex-wrap:wrap;margin-bottom:8px"></div><div class="small muted" style="margin:-2px 0 8px">Ex.: 1500 − 320,50 + 80. Toque em um resultado ou em um dos números para usá-lo como valor.</div>`;
        w.after(pad);
        termos();
        pad.onclick = e => {
          const t = e.target.closest('.chip[data-v]');
          if (t) {
            inp.value = t.dataset.v;
            return termos();
          }
          const b = e.target.closest('button[data-k]');
          if (!b) return;
          const k = b.dataset.k;
          if (k === 'C') inp.value = '';
          else if (k === '⌫') inp.value = inp.value.slice(0, -1);
          else if (k === '=') {
            const v = num(inp.value);
            if (isNaN(v)) return toast('Conta inválida');
            inp.value = String(Math.round(v * 100) / 100).replace('.', ',');
          } else inp.value += k;
          termos();
        };
      };
      inp.addEventListener('input', () => pad && termos());
    });
  }
  function closeSheet() {
    document.querySelector('.phone').classList.remove('sheet-open');
    $('#sheet').hidden = true;
    $('#sheet').innerHTML = '';
  }
  function toast(m) {
    const t = $('#toast');
    t.textContent = m;
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => (t.hidden = true), Math.min(7000, 2400 + String(m).length * 45));
  }
  /* Desfazer: guarda uma cópia dos dados antes de excluir e oferece restaurar por alguns segundos */
  let undoSnap = null;
  const snapDb = () => JSON.stringify(db);
  function toastUndo(m, snap) {
    undoSnap = snap;
    const t = $('#toast');
    t.innerHTML = `${esc(m)} <button class="tundo" data-act="undo">Desfazer</button>`;
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => {
      t.hidden = true;
      undoSnap = null;
    }, 8000);
  }
  ACT.undo = () => {
    if (!undoSnap) return;
    const snap = undoSnap;
    undoSnap = null;
    $('#toast').hidden = true;
    adopt(JSON.parse(snap));
    save();
    closeSheet();
    toast('Exclusão desfeita');
  };
  const num = s => {
    const t = String(s).trim();
    if (/^[\d.,]+\s*[-+*/×÷x−]\s*[\d.,(-]|^-?\(/.test(t)) {
      const e = t
        .replace(/\./g, '')
        .replace(/,/g, '.')
        .replace(/[×x]/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-');
      if (/^[\d.+\-*/() ]+$/.test(e))
        try {
          const v = Function('"use strict";return (' + e + ')')();
          return isFinite(v) ? Math.round(v * 100) / 100 : NaN;
        } catch (x) {
          return NaN;
        }
      return NaN;
    }
    const v = parseFloat(t.replace(/\./g, '').replace(',', '.'));
    return isNaN(v) ? NaN : v;
  };
  const swatches = sel =>
    `<div class="swc">${COLORS.map(c => `<button type="button" class="swc-b ${c === sel ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}</div>`;
  const wireSw = cb =>
    document.querySelectorAll('.swc-b').forEach(
      b =>
        (b.onclick = () => {
          document.querySelectorAll('.swc-b').forEach(x => x.classList.toggle('on', x === b));
          cb(b.dataset.c);
        })
    );
  const opts = (arr, sel) =>
    arr
      .map(
        ([v, n]) => `<option value="${v}" ${String(sel) === String(v) ? 'selected' : ''}>${esc(n)}</option>`
      )
      .join('');
  const accOpts = sel =>
    opts(
      db.accounts.map(a => [a.id, `${a.nome} — ${a.banco}`]),
      sel
    );

  function accountSheet(id) {
    const a = id ? accOf(id) : null;
    let cor = a ? a.cor : COLORS[db.accounts.length % COLORS.length];
    sheet(`<h3>${a ? 'Editar conta' : 'Nova conta bancária'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome da conta</label><input id="a-nome" placeholder="Ex.: Conta Corrente" value="${a ? esc(a.nome) : ''}"></div>
    <div class="field"><label>Banco ou instituição</label>${bankPicker('a', a ? a.banco : '')}</div>
    <div class="field"><label>Tipo</label><select id="a-tipo">${opts(Object.entries(TIPOS), a ? a.tipo : 'corrente')}</select></div>
    <div class="field"><label>Saldo inicial</label><input id="a-ini" inputmode="decimal" placeholder="0,00" value="${a ? String(a.inicial).replace('.', ',') : ''}"></div>${a ? `<div style="margin:-6px 0 12px"><button type="button" class="chipb" id="a-fin">Definir pelo saldo final (o que o banco mostra hoje)</button><div id="a-finbox" hidden style="margin-top:8px"><div class="field" style="margin-bottom:6px"><label>Saldo final no banco</label><input id="a-fv" inputmode="decimal" placeholder="0,00"></div><div class="small muted" id="a-fh"></div><button type="button" class="btn ghost sm" id="a-fu" style="margin-top:6px">Calcular saldo inicial</button></div></div>` : ''}
    <div id="a-vale" ${a && a.tipo === 'beneficio' ? '' : 'hidden'}><div class="two"><div class="field"><label>Crédito mensal</label><input id="a-vm" inputmode="decimal" placeholder="Ex.: 900,00" value="${a && a.vm ? String(a.vm).replace('.', ',') : ''}"></div><div class="field"><label>Dia do crédito</label><select id="a-vd">${opts(
      Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]),
      a && a.vd ? a.vd : 5
    )}</select></div></div><div class="small muted" style="margin:-4px 0 8px">O vale só vale para alimentação (mercado e restaurantes). Ele fica fora do seu saldo livre e o app avisa se o saldo não chegar até o próximo crédito.</div></div>
    ${db.prefs.familia ? `<div class="field"><label>Titular</label><select id="a-dono">${opts([...db.pessoas.map(p => [p.id, p.nome]), ['comum', 'Compartilhado']], a ? a.dono : 'p1')}</select></div>` : ''}
    ${
      meiOn() || (a && a.mei)
        ? `<div class="field"><label>Uso da conta</label><select id="a-mei">${opts(
            [
              ['0', 'Pessoal'],
              ['1', 'MEI (empresa)']
            ],
            a && a.mei ? '1' : '0'
          )}</select></div>`
        : ''
    }
    <div class="field"><label>Cor de identificação</label>${swatches(cor)}</div>
    <div class="actions">${a ? '<button class="btn danger" id="a-del">Excluir</button>' : ''}<button class="btn" id="a-ok">Salvar</button></div>`);
    const fin = $('#a-fin');
    if (fin) {
      const mov = Math.round(sum(db.tx.filter(t => t.conta === a.id)) * 100) / 100;
      fin.onclick = () => {
        $('#a-finbox').hidden = !$('#a-finbox').hidden;
        calcPlugAll($('#a-finbox'));
        $('#a-fh').textContent =
          `Movimentações já lançadas nesta conta: ${brl(mov)}. O saldo inicial será o saldo final menos esse valor.`;
        $('#a-fv').focus();
      };
      $('#a-fu').onclick = () => {
        const f = num($('#a-fv').value);
        if (isNaN(f)) return toast('Informe o saldo final');
        const ini = Math.round((f - mov) * 100) / 100;
        $('#a-ini').value = String(ini).replace('.', ',');
        $('#a-fh').innerHTML =
          `Saldo inicial: <b>${brl(ini)}</b> (${brl(f)} ${mov < 0 ? '+' : '−'} ${brl(Math.abs(mov))}). Toque em Salvar para aplicar.`;
      };
    }
    wireSw(c => (cor = c));
    wireBank('a', b => {
      if (b) {
        cor = b.bg === '#FCF800' ? '#c97a1e' : b.bg;
        document.querySelectorAll('.swc-b').forEach(x => x.classList.remove('on'));
        if (!$('#a-nome').value.trim() || $('#a-nome').dataset.auto) {
          $('#a-nome').value = b.nome;
          $('#a-nome').dataset.auto = '1';
        }
      }
    });
    $('#a-nome').oninput = e => {
      delete e.target.dataset.auto;
    };
    $('#a-tipo').onchange = e => {
      $('#a-vale').hidden = e.target.value !== 'beneficio';
      if (e.target.value === 'beneficio' && !$('#a-nome').value.trim()) {
        $('#a-nome').value = 'Vale alimentação';
        $('#a-nome').dataset.auto = '1';
      }
    };
    if (a) $('#a-del').onclick = () => delAccountSheet(a.id);
    $('#a-ok').onclick = () => {
      const nome = $('#a-nome').value.trim();
      let banco = bancoVal('a');
      if ($('#a-tipo').value === 'carteira' && !banco) banco = 'Carteira';
      if (!nome || !banco)
        return toast(!nome ? 'Informe o nome da conta' : 'Escolha o banco ou toque em “Outro banco”');
      const ini0 = num($('#a-ini').value),
        o = {
          nome,
          banco,
          tipo: $('#a-tipo').value,
          inicial: isNaN(ini0) ? 0 : ini0,
          cor,
          dono: $('#a-dono') ? $('#a-dono').value : a ? a.dono : 'p1',
          mei: $('#a-mei') ? $('#a-mei').value === '1' : !!(a && a.mei)
        };
      if (o.tipo === 'beneficio') {
        o.vm = num($('#a-vm').value) || 0;
        o.vd = +$('#a-vd').value || 5;
      } else {
        o.vm = 0;
      }
      let acc1 = a;
      if (a) Object.assign(a, o);
      else {
        acc1 = { id: 'a' + Date.now(), ...o };
        db.accounts.push(acc1);
      }
      db.recorr = db.recorr || [];
      const orig = 'vale:' + acc1.id,
        ex = db.recorr.find(r => r.origem === orig);
      if (o.tipo === 'beneficio' && o.vm > 0) {
        const r = {
          nome: 'Crédito ' + nome,
          tipo: 'in',
          valor: o.vm,
          dia: o.vd,
          cat: 'vale',
          conta: acc1.id,
          variavel: false,
          origem: orig
        };
        if (ex) Object.assign(ex, r);
        else db.recorr.push({ id: 'r' + Date.now(), inicio: TODAY, ...r });
      } else if (ex) db.recorr = db.recorr.filter(r => r !== ex);
      save();
      closeSheet();
      render();
      toast(a ? 'Conta atualizada' : 'Conta adicionada');
    };
  }

  const pagoAlguma = cp => {
    const c = cardOf(cp.cartao);
    return !!c && parcelasDe(cp, c).some(p => paga(c, p.fat));
  };

  function infoSheet(t) {
    if (t.ret || t.retg) {
      sheet(
        `<h3>Retirada do MEI<button data-act="close">×</button></h3><p class="muted">${brl(Math.abs(t.valor))} em ${fmtD(t.data)}. A retirada sai do negócio e entra como renda pessoal; não conta como despesa do MEI.</p><div class="actions"><button class="btn danger" id="i-del">Excluir retirada</button></div>`
      );
      $('#i-del').onclick = () => {
        const g = t.ret || t.retg;
        db.tx = db.tx.filter(x => x.ret !== g && x.retg !== g);
        save();
        closeSheet();
        render();
        toast('Retirada excluída');
      };
      return;
    }
    if (t.transf) {
      sheet(
        `<h3>Transferência entre contas<button data-act="close">×</button></h3><p><b>${esc(t.desc)}</b></p><p class="muted">${brl(Math.abs(t.valor))} em ${fmtD(t.data)}. Transferências não contam como receita nem despesa.</p><div class="actions"><button class="btn danger" id="i-del">Excluir</button><button class="btn" data-act="close">Fechar</button></div>`
      );
      $('#i-del').onclick = () => {
        db.tx = db.tx.filter(x => x.transf !== t.transf);
        save();
        closeSheet();
        render();
        toast('Transferência excluída');
      };
      return;
    }
    if (t.reemb || t.invest) {
      const orig = t.reembDe && rachaSrc(t.reembDe);
      sheet(
        `<h3>${t.reemb ? 'Reembolso recebido' : 'Aplicação'}<button data-act="close">×</button></h3><p><b>${esc(t.desc)}</b></p><p class="muted">${brl(Math.abs(t.valor))} em ${fmtD(t.data)}.${t.reemb ? ` ${orig ? `Reembolso do rateio “${esc(orig.desc)}”.` : ''} Não conta como receita.` : ' Não conta como despesa nem receita.'}</p><div class="actions"><button class="btn danger" id="i-del">Excluir</button>${t.reemb ? '<button class="btn ghost" id="i-unl">Tratar como receita comum</button>' : ''}<button class="btn" data-act="close">Fechar</button></div>`
      );
      $('#i-del').onclick = () => {
        const snap = snapDb();
        db.tx = db.tx.filter(x => x.id !== t.id);
        save();
        closeSheet();
        render();
        toastUndo('Lançamento excluído', snap);
      };
      const un = $('#i-unl');
      if (un)
        un.onclick = () => {
          delete t.reemb;
          delete t.reembDe;
          t.cat = 'salario';
          save();
          closeSheet();
          render();
          toast('Agora conta como receita');
        };
      return;
    }
    sheet(
      `<h3>Pagamento de fatura<button data-act="close">×</button></h3><p><b>${esc(t.desc)}</b></p><p class="muted">${brl(Math.abs(t.valor))} debitados de ${esc((accOf(t.conta) || {}).nome || 'conta')} em ${fmtD(t.data)}. Não conta como despesa, pois as compras já entraram pelo cartão.</p><div class="actions"><button class="btn danger" id="i-del">Desfazer pagamento</button><button class="btn" data-act="close">Fechar</button></div>`
    );
    $('#i-del').onclick = () => {
      unpay(t.fatura.cartao, t.fatura.key);
      closeSheet();
      render();
      toast('Pagamento desfeito');
    };
  }

  function newGoal(pre) {
    sheet(`<h3>Nova meta<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="g-nome" placeholder="Ex.: Troca de notebook"></div>
    <div class="field"><label>Valor alvo</label><input class="amount" id="g-alvo" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Prazo</label><input id="g-prazo" placeholder="Ex.: jun/2027"></div><div class="actions"><button class="btn" id="g-ok">Criar meta</button></div>`);
    if (pre) {
      $('#g-nome').value = pre.nome;
      $('#g-alvo').value = String(Math.round(pre.alvo)).replace('.', ',');
    }
    $('#g-ok').onclick = () => {
      const alvo = num($('#g-alvo').value),
        nome = $('#g-nome').value.trim();
      if (!nome || !(alvo > 0)) {
        toast('Informe nome e valor');
        return;
      }
      db.goals.push({
        id: 'g' + Date.now(),
        nome,
        alvo,
        atual: 0,
        prazo: $('#g-prazo').value.trim() || 'sem prazo'
      });
      save();
      closeSheet();
      render();
      toast('Meta criada');
    };
  }
  function diag() {
    sheet(`<h3>Diagnóstico financeiro<button data-act="close">×</button></h3><p class="muted">A CM Soluções Financeiras analisa seus lançamentos e devolve um plano com prioridades, metas e próximos passos.</p>
    <div class="field"><label>Como prefere ser contatado?</label><select><option>WhatsApp</option><option>E-mail</option><option>Ligação</option></select></div>
    <div class="field"><label>O que mais pesa hoje?</label><select><option>Organizar o orçamento</option><option>Sair de dívidas</option><option>Controlar cartões e parcelas</option><option>Começar a investir</option><option>Planejar uma meta grande</option></select></div>
    <p class="small muted">No produto final, o compartilhamento dos seus dados com a CM só acontece com o seu consentimento, e você pode revogar quando quiser.</p>
    <div class="actions"><button class="btn gold" id="d-ok">Enviar pedido</button></div>`);
    $('#d-ok').onclick = () => {
      closeSheet();
      toast('Pedido enviado (simulação)');
    };
  }
  function customSheet(aba = 'cards') {
    const P = db.prefs,
      t = P.theme;
    const seg = `<div class="seg"><button class="${aba === 'cards' ? 'on' : ''}" data-act="ctab" data-t="cards">Cards</button><button class="${aba === 'cores' ? 'on' : ''}" data-act="ctab" data-t="cores">Cores</button></div>`;
    let body;
    if (aba === 'cards') {
      body =
        `<p class="muted small">Ative, desative e mude a ordem do que aparece no Painel.</p>` +
        P.order
          .map((id, i) => {
            const w = WIDGETS.find(x => x.id === id),
              on = !P.hidden.includes(id);
            return `<div class="wrow"><label class="sw"><input type="checkbox" data-act="wtoggle" data-id="${id}" ${on ? 'checked' : ''}><span></span></label><div class="wn ${on ? '' : 'off'}">${w.nome}</div><button class="mv" data-act="wup" data-id="${id}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">▲</button><button class="mv" data-act="wdown" data-id="${id}" ${i === P.order.length - 1 ? 'disabled' : ''} aria-label="Descer">▼</button></div>`;
          })
          .join('') +
        `<div class="actions"><button class="btn ghost" data-act="wreset">Restaurar padrão</button><button class="btn" data-act="close">Concluir</button></div>`;
    } else {
      body = `<p class="muted small">Escolha a aparência, um tema pronto ou ajuste cada cor.</p><div class="seg">${[
        ['claro', 'Claro'],
        ['escuro', 'Escuro'],
        ['auto', 'Automático']
      ]
        .map(
          ([k, n]) =>
            `<button class="${(t.modo || 'claro') === k ? 'on' : ''}" data-act="modo" data-v="${k}">${n}</button>`
        )
        .join(
          ''
        )}</div><div class="presets">${PRESETS.map(p => `<button class="preset ${t.preset === p.id ? 'on' : ''}" data-act="preset" data-id="${p.id}"><span style="background:${p.p}"></span><span style="background:${p.a}"></span><span style="background:${p.bg};border:1px solid #d8d2c8"></span><em>${p.nome}</em></button>`).join('')}</div>
      <div class="colors"><div class="field"><label>Principal</label><input type="color" id="c-p" value="${t.p}"></div><div class="field"><label>Destaque</label><input type="color" id="c-a" value="${t.a}"></div><div class="field"><label>Fundo</label><input type="color" id="c-bg" value="${t.bg}"></div></div>
      <p class="small muted">Dica: use um tom escuro como cor principal e um tom claro como fundo, para o texto continuar legível. As cores das categorias mudam em Planejar, tocando na categoria; as de contas e cartões, ao editá-los.</p>
      <div class="actions"><button class="btn ghost" data-act="preset" data-id="oliva">Padrão da CM</button><button class="btn" data-act="close">Concluir</button></div>`;
    }
    sheet(`<h3>Personalizar<button data-act="close">×</button></h3>${seg}${body}`);
    if (aba === 'cores')
      [
        ['c-p', 'p'],
        ['c-a', 'a'],
        ['c-bg', 'bg']
      ].forEach(([id, k]) => {
        $('#' + id).oninput = e => {
          P.theme[k] = e.target.value;
          P.theme.preset = 'custom';
          applyTheme();
          save();
          document.querySelectorAll('.preset').forEach(x => x.classList.remove('on'));
        };
      });
  }
  function histSheet() {
    sheet(`<h3>Tamanho do histórico<button data-act="close">×</button></h3><p class="muted small">Recria os dados de exemplo com períodos diferentes, para você ver como o painel se adapta: meses, semanas ou dias.</p>
    ${[
      [400, 'Mais de 1 ano', 'últimos 6 meses'],
      [90, '3 meses', 'meses disponíveis'],
      [30, '1 mês', 'últimas semanas'],
      [14, '2 semanas', '7 dias × semana anterior'],
      [5, '5 dias', 'dia a dia']
    ]
      .map(
        ([d, n, s]) =>
          `<button class="menu-item" data-act="sim" data-d="${d}"><div><b>${n}</b><span>Gráfico: ${s}</span></div></button>`
      )
      .join('')}`);
  }

  /* ---------- Importação ---------- */

  /** Conta (ou cartão, só para despesa) escolhida como padrão para lançar; vazio se ela não existe mais. */
  const formaPadrao = tipo => {
    const f = (db.prefs.contaPad || {})[tipo === 'in' ? 'in' : 'out'] || '';
    if (f.startsWith('a:') && accOf(f.slice(2))) return f;
    if (f.startsWith('c:') && tipo !== 'in' && cardOf(f.slice(2))) return f;
    return '';
  };
  ACT.quick = (b, d) => {
    if (!db.accounts.length && !db.cards.length) {
      toast('Adicione uma conta para começar');
      return accountSheet();
    }
    let forma;
    if (tab === 'acc' && det) forma = det.tipo === 'card' ? 'c:' + det.id : 'a:' + det.id;
    else if (acc !== 'all' && (tab === 'home' || tab === 'tx')) forma = acc;
    else if (tab === 'tx' && meiOn() && meiContas().length) {
      const m = meiContas().find(x => !!x.mei === (db.prefs.txCen === 'mei'));
      if (m) forma = 'a:' + m.id;
    }
    txSheet({ forma, quick: true, ...(d && d.tipo ? { tipo: d.tipo } : {}) });
  };
  ACT.eye = () => {
    db.prefs.oculto = !db.prefs.oculto;
    HIDE = db.prefs.oculto;
    save();
  };
  ACT.search = () => {
    showSearch = !showSearch;
    if (!showSearch) busca = '';
    setTimeout(() => {
      const q = $('#q');
      if (q) q.focus();
    }, 30);
  };
  ACT.pessoa = (b, d) => {
    pessoa = d.v;
  };

  /* ---------- Recorrentes, agenda, projeção e alertas ---------- */
  const keyAddDays = (d, n) => {
    const t = new Date(d + 'T12:00:00');
    t.setDate(t.getDate() + n);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  };
  const diffDays = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const curKey = () => ymKey(today.getFullYear(), today.getMonth());
  const monthsBetween = (a, b) => {
    const x = keyParts(a),
      y = keyParts(b);
    return (y.y - x.y) * 12 + y.m - x.m;
  };
  const firstDate = () =>
    db.tx.filter(t => !(meiOn() && empOf(t))).reduce((m, t) => (t.data < m ? t.data : m), '9999-99-99');
  const divPagas = d => (d.pagasAntes || 0) + db.tx.filter(t => t.divida === d.id).length;
  const divSaldo = d => {
    const k = d.parcelas - divPagas(d),
      r = d.taxa / 100;
    if (k <= 0) return 0;
    return r ? (d.valorParcela * (1 - Math.pow(1 + r, -k))) / r : d.valorParcela * k;
  };
  /** Lançamento que pagou a recorrência naquele mês. Ignora vínculos incoerentes (um lançamento de parcela ou de
   *  muitos meses antes marcado por engano como o pagamento do mês), que fariam a conta sumir dos previstos. */
  const recReal = (r, key) =>
    db.tx.find(
      t => t.rec === r.id && t.recMes === key && !t.divida && !t.parc && t.data.slice(0, 7) >= keyAdd(key, -2)
    ) || null;
  function ocorrencias(key) {
    const out = [],
      p = keyParts(key),
      dt = dia => iso(p.y, p.m, Math.min(dia, dim(p.y, p.m)));
    db.recorr.forEach(r => {
      if (r.inicio && key < r.inicio.slice(0, 7)) return;
      if (r.fim && key > r.fim.slice(0, 7)) return;
      if ((r.pulos || []).includes(key) && !recReal(r, key)) return;
      out.push({
        id: `rec|${r.id}|${key}`,
        r,
        key,
        data: dt(r.dia),
        real: recReal(r, key)
      });
    });
    db.dividas.forEach(d => {
      const real = db.tx.find(t => t.divida === d.id && t.recMes === key) || null,
        rest = d.parcelas - divPagas(d),
        off = monthsBetween(curKey(), key);
      if (
        real ||
        (off >= 0 && off < rest + (db.tx.some(t => t.divida === d.id && t.recMes === curKey()) ? 1 : 0))
      )
        out.push({ id: `rec|${d.id}|${key}`, d, key, data: dt(d.dia), real });
    });
    return out;
  }
  const occPseudo = o =>
    o.r
      ? {
          id: o.id,
          data: o.data,
          desc: o.r.nome,
          valor: o.r.tipo === 'in' ? o.r.valor : -o.r.valor,
          cat: o.r.cat,
          conta: o.r.conta,
          previsto: true
        }
      : {
          id: o.id,
          data: o.data,
          desc: `${o.d.nome} (${divPagas(o.d) + 1}/${o.d.parcelas})`,
          valor: -o.d.valorParcela,
          cat: o.d.cat || 'divida',
          conta: o.d.conta,
          previsto: true
        };
  const occsValidas = key => {
    let fd = firstDate();
    if (fd === '9999-99-99') fd = TODAY.slice(0, 7) + '-01';
    return ocorrencias(key).filter(o => o.real || o.data >= fd);
  };
  function previstosMes() {
    return occsValidas(ymKey(ym.y, ym.m))
      .filter(o => !o.real)
      .map(occPseudo);
  }
  function contasLiquidas() {
    return pfContas().filter(
      a =>
        (a.tipo === 'corrente' || a.tipo === 'carteira') &&
        (acc.startsWith('a:') ? acc === 'a:' + a.id : true) &&
        (!db.prefs.familia || pessoa === 'all' || (a.dono || 'comum') === pessoa)
    );
  }
  /** Camada única de compromissos futuros: contas recorrentes, parcelas de dívidas e faturas de cartão ainda não pagas.
   *  Projeção, próximos vencimentos e alertas leem daqui, para todas as telas concordarem. */
  function compromissos(ate = 2) {
    const out = abertos(ate).map(o => ({ ...o, origem: o.link && o.link.rec ? 'recorr' : 'divida' }));
    db.cards.forEach(c => {
      const atual = faturaFor(TODAY, c);
      keysOf(c).forEach(k => {
        if (paga(c, k) || (ate <= 0 && k > atual)) return;
        const fi = faturaInfo(c, k);
        if (fi.total <= 0) return;
        out.push({
          id: `fat|${c.id}|${k}`,
          origem: 'fatura',
          key: k,
          data: fi.venc,
          nome: `Fatura ${c.nome}`,
          valor: fi.total,
          tipo: 'out',
          conta: c.conta,
          cartao: c.id,
          fi,
          aberta: fi.status === 'aberta',
          noPeriodo: k <= atual
        });
      });
    });
    return out.sort((x, y) => x.data.localeCompare(y.data));
  }
  function projecao(h = 0) {
    const key = curKey(),
      p = keyParts(key),
      z = addM(p.y, p.m, h),
      fim = iso(z.y, z.m, dim(z.y, z.m)),
      ids = contasLiquidas().map(a => a.id);
    const liquido = contasLiquidas().reduce((s, a) => s + saldo(a), 0);
    const todos = compromissos(h).filter(o => ids.includes(o.conta) && o.data <= fim),
      pend = todos.filter(o => o.origem !== 'fatura');
    const entradas = pend.filter(o => o.tipo === 'in').reduce((s, o) => s + o.valor, 0),
      saidas = pend.filter(o => o.tipo !== 'in').reduce((s, o) => s + o.valor, 0);
    const faturas = todos.filter(o => o.origem === 'fatura').reduce((s, o) => s + o.valor, 0);
    const projetado = liquido + entradas - saidas - faturas,
      diasRest = diffDays(TODAY, fim) + 1;
    return { liquido, entradas, saidas, faturas, projetado, diasRest, fim, pend };
  }
  let projH = 0;
  ACT.projh = (b, d) => {
    projH = +d.v;
  };
  /* chave estável do alerta: ignora valores e prazos, que mudam todo dia, e fica com o assunto (fatura, cartão, conta, mês) */
  const alertKey = a =>
    (a.go || '') +
    '|' +
    String(a.txt)
      .replace(/R\$\s?-?[\d.,]+/g, '')
      .replace(/\d+\s?%/g, '')
      .replace(/\b(em|há)\s+\d+\s+dias?\b/g, '')
      .replace(/\b(hoje|amanhã)\b/g, '')
      .replace(/vencida|venceu|vence/g, 'vence')
      .replace(/\s+/g, ' ')
      .trim();
  const alertIgn = () => (db.prefs.alertIgn = db.prefs.alertIgn || {});
  const alertas = () => alertasAll().filter(a => !alertIgn()[alertKey(a)]);
  function alertasAll() {
    const out = [],
      key = curKey(),
      push = (sev, txt, go) => out.push({ sev, txt, go });
    db.cards.forEach(c => {
      const st = cardStats(c);
      keysOf(c)
        .filter(k => !paga(c, k) && k <= st.atual)
        .forEach(k => {
          const fi = faturaInfo(c, k);
          if (fi.total <= 0 || fi.status === 'aberta') return;
          const dd = diffDays(TODAY, fi.venc);
          if (dd < 0)
            push(
              'danger',
              `Fatura ${c.nome} (${mesAno(k)}) vencida há ${-dd} dia${-dd > 1 ? 's' : ''}: ${brl(fi.total)}`,
              'card:' + c.id
            );
          else if (dd <= 7)
            push(
              'warn',
              `Fatura ${c.nome} vence ${dd === 0 ? 'hoje' : dd === 1 ? 'amanhã' : 'em ' + dd + ' dias'}: ${brl(fi.total)}`,
              'card:' + c.id
            );
        });
      const pct = Math.round((st.usado / c.limite) * 100);
      if (pct >= 80)
        push(
          pct >= 100 ? 'danger' : 'warn',
          `Limite do ${c.nome} em ${pct}% (disponível ${brl(st.disp)})`,
          'card:' + c.id
        );
      const fa = faturaInfo(c, st.atual).total,
        media = Cartao.mediaFaturas(cartTotais(c, null, true), st.atual);
      if (isPro() && c.teto > 0 && fa >= c.teto * 0.9)
        push(fa >= c.teto ? 'danger' : 'warn', `Fatura do ${c.nome} em ${Math.round((fa / c.teto) * 100)}% do teto (${brl(c.teto)})`, 'card:' + c.id);
      else if (media > 0 && fa > media * 1.25 && fa - media >= 100)
        push('warn', `Fatura do ${c.nome} está ${Math.round((fa / media - 1) * 100)}% acima da média (${brl(media)})`, 'card:' + c.id);
    });
    const gp = gastosPorCat(allTx().filter(t => compKey(t) === key));
    CATS.filter(c => !db.prefs.orcOff && c.tipo === 'out' && orcLim(c.id, key) > 0).forEach(c => {
      const pc = ((gp[c.id] || 0) / orcLim(c.id, key)) * 100;
      if (pc >= 100) push('danger', `Orçamento de ${c.nome} estourado (${Math.round(pc)}%)`, 'orc');
      else if (pc >= 85) push('warn', `Orçamento de ${c.nome} em ${Math.round(pc)}%`, 'orc');
    });
    if (isPro() && !db.prefs.orcOff)
      orcAnalise(today.getFullYear(), today.getMonth())
        .rows.filter(r => r.pr && r.pr.estoura)
        .forEach(r => push('warn', `No ritmo atual, ${r.c.nome} deve passar do limite do mês`, 'orc'));
    occsValidas(key)
      .filter(o => !o.real)
      .forEach(o => {
        const dd = diffDays(TODAY, o.data),
          t = occPseudo(o);
        if (t.valor > 0) return;
        if (dd < 0)
          push('danger', `${t.desc} venceu há ${-dd} dia${-dd > 1 ? 's' : ''} (${brl(-t.valor)})`, 'agenda');
        else if (dd <= 3)
          push(
            'warn',
            `${t.desc} vence ${dd === 0 ? 'hoje' : dd === 1 ? 'amanhã' : 'em ' + dd + ' dias'} (${brl(-t.valor)})`,
            'agenda'
          );
      });
    if (db.accounts.length) {
      const pj = projecao();
      if (pj.projetado < 0)
        push('danger', `Saldo projetado negativo no fim do mês: ${brl(pj.projetado)}`, 'agenda');
    }
    if (!AS && BIZ && BIZ.invites && BIZ.invites.length)
      push('info', `${esc(BIZ.invites[0].from.handle ? '@' + BIZ.invites[0].from.handle : BIZ.invites[0].from.email)} convidou você para dividir a gestão de um MEI`, 'biz');
    if (!AS && CASA && CASA.invites && CASA.invites.length)
      push(
        'info',
        `${esc(CASA.invites[0].from.handle ? '@' + CASA.invites[0].from.handle : CASA.invites[0].from.email)} convidou você para uma casa compartilhada`,
        'casa'
      );
    if (!AS && nPend().length)
      push(
        'info',
        `${nPend().length} notificação${nPend().length > 1 ? 'ões' : ''} do banco para confirmar`,
        'notif'
      );
    valeContas().forEach(a => {
      const i = valeInfo(a);
      if (i.acaba)
        push(
          'warn',
          `O vale ${esc(a.nome)} deve acabar antes do próximo crédito (saldo ${brl(i.saldoA)}). Tente gastar até ${brl(Math.max(0, i.porDia))} por dia.`,
          'home'
        );
    });
    padroesAlertas(push);
    meiAlertas(push);
    db.invest.forEach(i => {
      if (i.auto) return;
      const h = (i.hist || []).slice(-1)[0];
      if (i.atual > 0 && (!h || h.mes < keyAdd(curKey(), -1)))
        push(
          'info',
          `Atualize o valor de ${esc(i.nome)}: o último registro é de ${h ? mesAno(h.mes) : 'antes de começar'}`,
          'pat'
        );
    });
    if (!AS)
      [keyAdd(key, -1), key].forEach(k => {
        const r = (db.revisoes || {})[k];
        if (r && r.pend)
          push('warn', `A CM deixou uma pendência em ${mesAno(k)}: ${esc(r.pend).slice(0, 80)}`, 'rev');
      });
    if (orcOn() && (db.pessoas.length > 1 || casaOn())) {
      const L = orcPes();
      orcPesLinhas(curKey()).forEach(r => {
        if (L[r.id] > 0 && r.g > L[r.id]) push('warn', `${esc(r.nome)} passou do limite do mês: ${brl(r.g)} de ${brl(L[r.id])}`, 'orc');
      });
    }
    if (saveFail) push('danger', 'Os últimos lançamentos não foram gravados neste aparelho. Baixe um backup agora.', 'bkp');
    else if (!AS && !(SYNC && SYNC.loggedIn()) && db.tx.length >= 10 && (!db.prefs.ultBackup || diffDays(db.prefs.ultBackup, TODAY) > 14))
      push('info', 'Seus dados estão só neste aparelho e o último backup tem mais de 14 dias. Baixe uma cópia ou crie uma conta.', 'bkp');
    const o = { danger: 0, warn: 1, info: 2 };
    return out.sort((a, b) => o[a.sev] - o[b.sev]);
  }
  const alertRow = (a, i) =>
    `<div class="alert ${a.sev}" data-act="alertgo" data-i="${i}"><i></i><span>${a.txt}</span><button type="button" class="alx" data-act="alertign" data-i="${i}" aria-label="Ignorar este alerta" title="Ignorar">×</button></div>`;
  ACT.alertign = (b, d) => {
    const a = alertas()[+d.i];
    if (!a) return;
    alertIgn()[alertKey(a)] = TODAY;
    save();
    toast('Alerta ignorado. Dá para restaurar em Alertas e avisos.');
    if ($('#sheet') && /Alertas e avisos/.test(($('#sheet').innerText || '').slice(0, 40))) alertasSheet();
  };
  ACT.alertignall = () => {
    alertas().forEach(a => (alertIgn()[alertKey(a)] = TODAY));
    save();
    toast('Alertas ignorados');
    alertasSheet();
  };
  ACT.alertrest = () => {
    db.prefs.alertIgn = {};
    save();
    toast('Alertas restaurados');
    alertasSheet();
  };
  /* ---------- Vale alimentação / refeição ---------- */
  const valeContas = () => pfContas().filter(a => a.tipo === 'beneficio');
  const valeTxt = () => {
    const v = valeContas();
    return v.length ? ` · vale: ${brl(v.reduce((s, a) => s + saldo(a), 0))} (só alimentação)` : '';
  };
  function valeInfo(a) {
    const key = curKey(),
      p = keyParts(key),
      dm = dim(p.y, p.m),
      hoje = today.getDate(),
      saldoA = saldo(a);
    const gastoMes = -sum(
      db.tx.filter(
        t => t.conta === a.id && t.valor < 0 && !t.transf && t.data.slice(0, 7) === key && !t.previsto
      )
    );
    const ped = [0, 1]
      .map(k => {
        const kk = keyAdd(key, k);
        return db.recorr.find(r => r.origem === 'vale:' + a.id)
          ? iso(keyParts(kk).y, keyParts(kk).m, Math.min(a.vd || 5, dim(keyParts(kk).y, keyParts(kk).m)))
          : null;
      })
      .filter(Boolean);
    const prox = ped.find(d => d >= TODAY) || null,
      dias = prox ? Math.max(1, diffDays(TODAY, prox)) : Math.max(1, dm - hoje + 1);
    const ritmo = hoje > 0 ? gastoMes / Math.max(hoje, 1) : 0,
      dura = ritmo > 0 ? saldoA / ritmo : Infinity,
      credito = a.vm || 0;
    const alim = allTx().filter(
        t => ['mercado', 'restaur'].includes(t.cat) && t.valor < 0 && !t.previsto && compKey(t) === key
      ),
      total = alim.reduce((s, t) => s + Math.abs(eff(t)), 0),
      pelo = alim.filter(t => t.conta === a.id).reduce((s, t) => s + Math.abs(eff(t)), 0);
    return {
      saldoA,
      gastoMes,
      prox,
      dias,
      ritmo,
      dura,
      credito,
      total,
      pelo,
      bolso: Math.max(0, total - pelo),
      acaba: ritmo > 0 && dura < dias,
      porDia: saldoA / dias
    };
  }
  WR.vale = () => {
    const vs = valeContas();
    if (!vs.length) return '';
    return vs
      .map(a => {
        const i = valeInfo(a),
          pc = i.total ? Math.round((i.pelo / i.total) * 100) : 0;
        return card(
          `Vale · ${esc(a.nome)}`,
          link('openacc', `data-id="${a.id}"`, 'extrato'),
          `<div class="numbig">${brl(i.saldoA)}</div><div class="small muted">disponível só para alimentação</div>
      ${i.prox ? `<div class="small muted" style="margin-top:4px">Próximo crédito${i.credito ? ' de ' + brl(i.credito) : ''} ${i.prox === TODAY ? 'hoje' : 'em ' + fmtD(i.prox) + ' (' + i.dias + ' dia' + (i.dias > 1 ? 's' : '') + ')'}. ${i.prox === TODAY ? 'Confirme o crédito quando cair.' : `Dá para gastar cerca de <b>${brl(Math.max(0, i.porDia))}</b> por dia até lá.`}</div>` : '<div class="small muted" style="margin-top:4px">Informe o crédito mensal na conta para eu calcular o ritmo até o próximo vale.</div>'}
      ${i.acaba ? `<div class="alert warn" style="margin-top:8px"><i></i><span>No ritmo de ${brl(i.ritmo)} por dia, o vale acaba antes do próximo crédito. O resto da alimentação sairia do seu dinheiro livre.</span></div>` : ''}
      <div class="prv" style="margin-top:10px"><div class="top"><span>Alimentação no mês (mercado e restaurantes)</span><b>${brl(i.total)}</b></div><div class="bar"><i style="width:${pc}%"></i></div><div class="small muted">${brl(i.pelo)} pagos com o vale (${pc}%) · ${brl(i.bolso)} saíram do seu bolso</div></div>`
        );
      })
      .join('');
  };
  WR.alertas = () => {
    const al = alertas();
    if (!al.length || !db.prefs.hidden.includes('foco')) return '';
    return `<div class="card alerts"><h3>Atenção <small>${link('bell', '', al.length > 3 ? `ver todos (${al.length})` : 'ver')}</small></h3>${al.slice(0, 3).map(alertRow).join('')}</div>`;
  };
  WR.projecao = l => {
    if (!db.accounts.length) return '';
    if (l !== undefined) {
      const s2 = ritmoHero();
      if (s2) return `<div class="pcar">${s2}</div>`;
      const px = projecao(0)
        .pend.slice()
        .sort((x, y) => x.data.localeCompare(y.data))
        .slice(0, 3);
      return agendaHero(
        `${px.map(o => `<div class="plprox"><span>${fmtD(o.data)} · ${esc(o.nome)}</span><b>${o.tipo === 'in' ? '+' : '−'}${brl(o.valor)}</b></div>`).join('')}<div class="plver" data-act="plan" data-v="agenda" role="button">Ver agenda completa ›</div>`,
        true
      );
    }
    const pj = projecao(projH),
      neg = pj.projetado < 0,
      dia = pj.projetado > 0 && projH === 0 ? pj.projetado / pj.diasRest : 0;
    const prox = pj.pend.slice().sort((x, y) => x.data.localeCompare(y.data)),
      meses = {};
    prox.forEach(o => {
      const m = (meses[o.key] = meses[o.key] || { n: 0, v: 0 });
      m.n++;
      m.v += o.tipo === 'in' ? o.valor : -o.valor;
    });
    const chips = `<div class="chips pjchips" style="margin:2px 0 10px">${[
      [0, 'Este mês'],
      [3, '3 meses'],
      [6, '6 meses'],
      [12, '12 meses']
    ]
      .map(
        ([k, n]) =>
          `<button class="chip ${projH === k ? 'on' : ''}" data-act="projh" data-v="${k}">${n}</button>`
      )
      .join('')}</div>`;
    const linha = o =>
      `<div class="prox"><span class="prox-d ${o.data < TODAY ? 'late' : ''}">${fmtD(o.data)}</span><span class="prox-n">${esc(o.nome)}${o.data < TODAY ? ' <em>atrasada</em>' : ''}</span><b class="${o.tipo === 'in' ? 'pos' : ''}">${o.tipo === 'in' ? '+' : '−'}${brl(o.valor)}</b></div>`;
    return card(
      'Saldo projetado',
      `até ${fmtD(pj.fim)} · ${link('plan', 'data-v="agenda"', 'agenda')}`,
      `${chips}<div class="proj-big ${neg ? 'neg' : ''}">${brl(pj.projetado)}</div>
    <div class="small muted">${neg ? 'Atenção: as contas e faturas previstas superam o saldo disponível.' : projH === 0 ? `Você pode gastar cerca de <b>${brl(dia)}</b> por dia nos ${pj.diasRest} dias restantes.` : `Saldo estimado em ${fmtD(pj.fim)}, considerando contas fixas, parcelas e faturas previstas.`}</div>
    <div class="tiles" style="margin-top:10px"><div><span>Saldo agora</span><b>${brl(pj.liquido)}</b></div><div><span>A pagar</span><b>−${brl(pj.saidas + pj.faturas)}</b></div><div><span>A receber</span><b class="pos">+${brl(pj.entradas)}</b></div></div>
    ${prox.length ? `<div class="small muted" style="margin:12px 0 2px">Próximas contas e recebimentos</div>${prox.slice(0, 6).map(linha).join('')}${prox.length > 6 ? `<div class="small muted" style="padding:4px 0">+ ${prox.length - 6} previstos até ${fmtD(pj.fim)}.</div>` : ''}` : '<div class="small muted" style="margin-top:10px">Nenhuma conta prevista neste período. Cadastre contas fixas ou parcelas para acompanhar.</div>'}
    ${
      projH > 0 && Object.keys(meses).length
        ? `<div class="small muted" style="margin:10px 0 2px">Resultado previsto por mês</div><div class="pmeses">${Object.entries(
            meses
          )
            .map(
              ([k, m]) =>
                `<div><span>${mesAno(k)}</span><b class="${m.v < 0 ? '' : 'pos'}">${m.v < 0 ? '−' : '+'}${brl(Math.abs(m.v))}</b><em>${m.n} item${m.n > 1 ? 's' : ''}</em></div>`
            )
            .join('')}</div>`
        : ''
    }`
    );
  };
  WR.contas = () =>
    card(
      'Próximos vencimentos',
      link('plan', 'data-v="agenda"', 'agenda'),
      proximosVenc(4)
        .map(e => e.html)
        .join('') || '<div class="empty">Nada a vencer por enquanto.</div>'
    );
  function proximosVenc(n) {
    const ev = [],
      k0 = curKey(),
      fd = firstDate();
    [k0, keyAdd(k0, 1)].forEach(k =>
      occsValidas(k)
        .filter(o => !o.real)
        .forEach(o => {
          const t = occPseudo(o);
          ev.push({ data: o.data, html: txItem(t) });
        })
    );
    compromissos(0)
      .filter(o => o.origem === 'fatura' && !o.aberta)
      .forEach(o =>
        ev.push({
          data: o.data,
          html: faturaRow(
            db.cards.find(c => c.id === o.cartao),
            o.fi
          )
        })
      );
    return ev.sort((a, b) => a.data.localeCompare(b.data)).slice(0, n);
  }
  const faturaRow = (c, fi) =>
    `<div class="item" data-act="opencard" data-id="${c.id}">${cardMark(c)}<div class="mid"><b>Fatura ${esc(c.nome)}</b><span><b class="pv ${fi.status === 'vencida' ? 'late' : ''}">${STATUS[fi.status]}</b> · vence ${fmtD(fi.venc)} · ${mesAno(fi.key)}</span></div><div class="val">${brl(fi.total)}</div></div>`;

  let calDay = null;
  function eventosDia(key) {
    const m = {},
      push = (d, e) => (m[d] = m[d] || []).push(e);
    occsValidas(key).forEach(o =>
      push(o.data, o.real ? { k: 'real', t: o.real } : { k: 'prev', t: occPseudo(o) })
    );
    db.cards.forEach(c =>
      keysOf(c).forEach(fk => {
        const fi = faturaInfo(c, fk);
        if (fi.venc.slice(0, 7) === key && fi.total > 0) push(fi.venc, { k: 'fat', c, fi });
      })
    );
    (db.agenda || []).forEach(a => {
      if (a.data.slice(0, 7) === key) push(a.data, { k: 'cm', a });
    });
    return m;
  }
  function agendaHero(rodape = '', home = false) {
    if (!db.accounts.length) return '';
    const ids = contasLiquidas().map(a => a.id),
      ev = compromissos(0)
        .filter(o => ids.includes(o.conta) && o.data <= iso(today.getFullYear(), today.getMonth(), dim(today.getFullYear(), today.getMonth())))
        .sort((x, y) => x.data.localeCompare(y.data)),
      ini = contasLiquidas().reduce((x, a) => x + saldo(a), 0);
    let b = ini,
      crit = null,
      menor = ini;
    const serie = [ini];
    ev.forEach(o => {
      b += o.tipo === 'in' ? o.valor : -o.valor;
      serie.push(b);
      if (b < menor) menor = b;
      if (b < 0 && !crit) crit = { data: o.data, b, nome: o.nome };
    });
    if (serie.length < 2) return plHero('Saldo ao longo do mês', brl(ini), 'Nada a vencer neste mês.', '', rodape);
    const rica = contasLiquidas()
      .filter(a => saldo(a) > 0)
      .sort((x, y) => saldo(y) - saldo(x))[0];
    const fim = serie[serie.length - 1];
    return plHero(
      home ? 'Fim do mês · só contas a vencer' : 'Saldo previsto no fim do mês',
      brl(fim),
      crit
        ? `Seu saldo fica negativo em <b>${fmtD(crit.data)}</b> (${esc(crit.nome)}) e chega a <b>${brl(menor)}</b>. Antecipe uma entrada ou mova dinheiro antes.`
        : `Sem dia crítico: o menor saldo previsto é ${brl(menor)}.`,
      crit ? 'over' : 'ok',
      `<div class="plspark">${spark(serie)}</div>${crit && rica ? `<button class="btn sm plact" data-act="transfer" data-de="${rica.id}">Transferir de ${esc(rica.nome)}</button>` : ''}${rodape}${home ? '' : '<div class="plver" data-act="goto" data-to="ritmo" role="button">Gastos diários e projeção pelo seu ritmo ›</div>'}`
    );
  }
  function vAgenda() {
    const key = ymKey(ym.y, ym.m),
      occ = occsValidas(key),
      evs = eventosDia(key);
    const plan = tipo => occ.filter(o => (o.r ? o.r.tipo : 'out') === tipo),
      val = o => (o.r ? o.r.valor : o.d.valorParcela);
    const pi = plan('in'),
      po = plan('out'),
      pIn = pi.reduce((s, o) => s + val(o), 0),
      pOut = po.reduce((s, o) => s + val(o), 0),
      rIn = pi.filter(o => o.real).reduce((s, o) => s + Math.abs(o.real.valor), 0),
      rOut = po.filter(o => o.real).reduce((s, o) => s + Math.abs(o.real.valor), 0);
    const prb = (t, a, b, cls) =>
      `<div class="prv"><div class="top"><span>${t}</span><b>${brl(b)} <em>de ${brl(a)} previstos</em></b></div><div class="bar"><i class="${cls}" style="width:${a ? Math.min(100, (b / a) * 100) : 0}%"></i></div></div>`;
    const first = new Date(ym.y, ym.m, 1).getDay(),
      total = dim(ym.y, ym.m);
    let cells = '';
    for (let i = 0; i < first; i++) cells += '<i></i>';
    for (let d = 1; d <= total; d++) {
      const ds = iso(ym.y, ym.m, d),
        es = evs[ds] || [],
        dots = [...new Set(es.map(e => (e.k === 'prev' ? (e.t.valor > 0 ? 'in' : 'out') : e.k)))].slice(0, 4);
      cells += `<button class="cd-day ${ds === TODAY ? 'today' : ''} ${ds === calDay ? 'sel' : ''}" data-act="calday" data-d="${ds}"><span>${d}</span><div>${dots.map(k => `<i class="dt ${k}"></i>`).join('')}</div></button>`;
    }
    const sel = calDay && calDay.slice(0, 7) === key ? calDay : null,
      list = sel ? evs[sel] || [] : [];
    const evHtml = e =>
      e.k === 'fat'
        ? faturaRow(e.c, e.fi)
        : e.k === 'cm'
          ? `<div class="item" style="cursor:default"><div class="dot" style="background:var(--olive-dark)">${ICON.chat}</div><div class="mid"><b>Consultoria CM — ${esc(e.a.tipo)}</b><span>${esc(e.a.hora)} · agendado</span></div></div>`
          : txItem(e.t);
    return `${agendaHero()}${WR.projecao()}
    <div class="card"><h3>Previsto × realizado <small>${MESES[ym.m]}</small></h3>${prb('Saídas fixas', pOut, rOut, rOut > pOut * 1.05 ? 'over' : '')}${prb('Entradas fixas', pIn, rIn, '')}<div class="small muted" style="margin-top:6px">${occ.filter(o => !o.real).length} item(ns) ainda por confirmar neste mês.</div></div>
    <div class="card"><h3>Calendário <small>${MESES[ym.m]} ${ym.y}</small></h3><div class="cal">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<b class="dow">${x}</b>`).join('')}${cells}</div>
      <div class="cal-leg"><span><i class="dt out"></i>a pagar</span><span><i class="dt in"></i>a receber</span><span><i class="dt fat"></i>fatura</span><span><i class="dt real"></i>realizado</span><span><i class="dt cm"></i>CM</span></div>
      ${sel ? `<div class="day" style="margin-top:10px">${fmtDay(sel)}</div>${list.map(evHtml).join('') || '<div class="empty" style="padding:12px">Nada neste dia.</div>'}` : '<div class="small muted" style="margin-top:8px">Toque em um dia para ver o que vence, o que já foi pago e as faturas.</div>'}</div>
    <div class="card"><h3>Lançamentos recorrentes <small>${db.recorr.length}</small></h3>${
      db.recorr
        .slice()
        .sort((a, b) => a.dia - b.dia)
        .map(
          r =>
            `<div class="item" data-act="editrec" data-id="${r.id}"><div class="dot" style="background:${catOf(r.cat).cor}">${pad(r.dia)}</div><div class="mid"><b>${esc(r.nome)}</b><span>${r.fim && r.fim === r.inicio ? `${r.tipo === 'in' ? 'A receber' : 'A pagar'} · vence ${fmtD(iso(keyParts(r.inicio).y, keyParts(r.inicio).m, Math.min(r.dia, dim(keyParts(r.inicio).y, keyParts(r.inicio).m))))}` : `Todo dia ${r.dia}`} · ${esc((accOf(r.conta) || {}).nome || '')}${r.variavel ? ' · valor varia' : ''}</span></div><div class="val ${r.tipo === 'in' ? 'pos' : ''}">${r.tipo === 'in' ? '+' : '−'}${brl(r.valor)}</div></div>`
        )
        .join('') || '<div class="empty">Cadastre salário, aluguel, assinaturas e outras contas fixas.</div>'
    }
      <button class="btn ghost" style="width:100%;margin-top:10px" data-act="newrec">Nova recorrência</button></div>`;
  }
  /** Situação dos próximos meses de uma recorrência: prevista, já lançada (com a data real) ou pulada. */
  function recProx(r) {
    const k0 = curKey(),
      linhas = [0, 1, 2]
        .map(i => keyAdd(k0, i))
        .filter(k => k >= r.inicio.slice(0, 7) && !(r.fim && k > r.fim.slice(0, 7)))
        .map(k => {
          const p = keyParts(k),
            dd = iso(p.y, p.m, Math.min(r.dia, dim(p.y, p.m))),
            t = recReal(r, k);
          const st = (r.pulos || []).includes(k) && !t
            ? 'pulado'
            : t
              ? `<button class="btn ghost sm" data-act="edit" data-id="${t.id}">Lançado em ${fmtD(t.data)}</button>`
              : `previsto para ${fmtD(dd)}`;
          return `<div class="mcr"><span>${mesAno(k)}</span><em class="muted">${st}</em></div>`;
        });
    return linhas.length ? `<div class="small muted" style="margin:10px 0 4px">Próximos meses</div>${linhas.join('')}` : '';
  }
  function recSheet(id, pre) {
    const r = id ? db.recorr.find(x => x.id === id) : pre ? { _novo: true, tipo: 'out', inicio: curKey(), fim: null, ...pre } : null;
    if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
    let tipo = r ? r.tipo : 'out';
    const draw = () => {
      const cats = CATS.filter(c => c.tipo === tipo).map(c => [c.id, c.nome]);
      sheet(`<h3>${r && !r._novo ? 'Editar recorrência' : 'Nova recorrência'}<button data-act="close">×</button></h3><div class="seg" id="seg"><button class="out ${tipo === 'out' ? 'on' : ''}" data-t="out">Conta a pagar</button><button class="in ${tipo === 'in' ? 'on' : ''}" data-t="in">Receita</button></div>
      <div class="field"><label>Nome</label><input id="r-nome" placeholder="Ex.: Aluguel, Salário" value="${r ? esc(r.nome) : ''}"></div>
      <div class="field"><label>Valor</label><input class="amount" id="r-val" inputmode="decimal" placeholder="0,00" value="${r ? String(r.valor).replace('.', ',') : ''}"></div>
      <div class="two"><div class="field"><label>Dia do mês</label><select id="r-dia">${opts(
        Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]),
        r ? r.dia : 5
      )}</select></div><div class="field"><label>Categoria</label><select id="r-cat">${opts(cats, r && CATS.find(c => c.id === r.cat) && CATS.find(c => c.id === r.cat).tipo === tipo ? r.cat : cats[0][0])}</select></div></div>
      <div class="field"><label>Conta</label><select id="r-conta">${accOpts(r ? r.conta : db.accounts[0].id)}</select></div>
      <div class="two"><div class="field"><label>Começa em</label><input type="month" id="r-ini" value="${r ? r.inicio.slice(0, 7) : curKey()}"></div><div class="field"><label>Termina em (opcional)</label><input type="month" id="r-fim" value="${r && r.fim ? r.fim.slice(0, 7) : ''}"></div></div>
      <label class="chk"><input type="checkbox" id="r-var" ${r && r.variavel ? 'checked' : ''}> O valor varia todo mês (energia, água...)</label>
      ${r && !r._novo ? recProx(r) : ''}
      ${r && !r._novo && (r.pulos || []).length ? `<div class="small muted" style="margin:10px 0 4px">Meses pulados</div>${r.pulos.map(k => `<div class="mcr"><span>${mesAno(k)}</span><button class="btn ghost sm" data-act="restaurames" data-id="${r.id}" data-k="${k}">Restaurar</button></div>`).join('')}` : ''}
      <div class="actions">${r && !r._novo ? '<button class="btn danger" id="r-del">Excluir</button>' : ''}<button class="btn" id="r-ok">Salvar</button></div>`);
      $('#seg').onclick = e => {
        const b = e.target.closest('button');
        if (b) {
          tipo = b.dataset.t;
          draw();
        }
      };
      if (r && !r._novo)
        $('#r-del').onclick = () => {
          const snap = snapDb();
          db.recorr = db.recorr.filter(x => x.id !== r.id);
          save();
          closeSheet();
          render();
          toastUndo('Recorrência excluída', snap);
        };
      $('#r-ok').onclick = () => {
        const v = num($('#r-val').value),
          nome = $('#r-nome').value.trim();
        if (!nome || !(v > 0)) return toast('Informe nome e valor');
        const o = {
          nome,
          tipo,
          valor: v,
          dia: +$('#r-dia').value,
          cat: $('#r-cat').value,
          conta: $('#r-conta').value,
          inicio: $('#r-ini').value || curKey(),
          fim: $('#r-fim').value || null,
          variavel: $('#r-var').checked
        };
        if (r && !r._novo) Object.assign(r, o);
        else db.recorr.push({ id: 'r' + Date.now(), ...o });
        save();
        closeSheet();
        render();
        toast('Recorrência salva');
      };
    };
    draw();
  }
  function confirmRecSheet(oid) {
    const key = oid.split('|')[2],
      o = ocorrencias(key).find(x => x.id === oid);
    if (!o) return;
    const t = occPseudo(o),
      isIn = t.valor > 0;
    sheet(`<h3>${isIn ? 'Confirmar recebimento' : 'Confirmar pagamento'}<button data-act="close">×</button></h3><p class="muted">${esc(t.desc)} · previsto para ${fmtD(o.data)}</p>
    <div class="field"><label>Valor ${o.r && o.r.variavel ? '(informe o valor real da conta)' : ''}</label><input class="amount" id="cf-val" inputmode="decimal" value="${String(Math.abs(t.valor)).replace('.', ',')}"></div>
    <div class="field"><label>${isIn ? 'Conta de destino' : 'Pago com a conta'}</label><select id="cf-conta">${accOpts(t.conta)}</select></div><div class="field"><label>${isIn ? 'Data do recebimento' : 'Data do pagamento'}</label><input type="date" id="cf-data" value="${TODAY}"></div>
    <div class="actions"><button class="btn ${isIn ? '' : 'gold'}" id="cf-ok">${isIn ? 'Confirmar recebimento' : 'Confirmar pagamento'}</button></div>${podePular(oid) ? `<button class="btn ghost sm" style="width:100%;margin-top:8px" data-act="pularmes" data-id="${oid}">Pular este mês</button>` : ''}`);
    $('#cf-val').focus();
    $('#cf-ok').onclick = () => {
      const v = num($('#cf-val').value);
      if (!(v > 0)) return toast('Valor inválido');
      db.tx.push({
        id: 't' + Date.now(),
        data: $('#cf-data').value || TODAY,
        desc: o.r ? o.r.nome : o.d.nome,
        valor: isIn ? v : -v,
        cat: t.cat,
        conta: $('#cf-conta').value,
        ...(o.r ? { rec: o.r.id } : { divida: o.d.id }),
        ...(o.r && o.r.fim && o.r.fim === o.r.inicio
          ? { venc: o.data, ...(o.r.lanc && o.r.lanc !== ($('#cf-data').value || TODAY) ? { lanc: o.r.lanc } : {}), ...(o.r.tags ? { tags: o.r.tags } : {}), ...(o.r.quem ? { quem: o.r.quem } : {}) }
          : {}),
        recMes: key
      });
      save();
      closeSheet();
      render();
      toast(isIn ? 'Recebimento registrado' : 'Pagamento registrado');
    };
  }
  function alertasSheet() {
    const al = alertas(),
      nIgn = alertasAll().length - al.length;
    sheet(
      `<h3>Alertas e avisos<button data-act="close">×</button></h3>${al.map(alertRow).join('') || '<div class="empty">Tudo em ordem por aqui.</div>'}${al.length > 1 ? '<button class="btn ghost sm" data-act="alertignall" style="margin-top:8px;margin-right:8px">Ignorar todos</button>' : ''}${nIgn ? `<button class="btn ghost sm" data-act="alertrest" style="margin-top:8px">Mostrar ${nIgn} ignorado${nIgn > 1 ? 's' : ''} de novo</button>` : ''}<div class="small muted" style="margin-top:10px">Avisamos sobre faturas e contas a vencer, limite do cartão acima de 80%, orçamento estourando e saldo projetado negativo. ${'Notification' in window || JunoNative.is ? `<div class="actions" style="margin-top:8px"><button class="btn ${db.prefs.avisos ? 'ghost' : ''}" data-act="avisos">${db.prefs.avisos ? 'Desativar avisos neste aparelho' : 'Ativar avisos neste aparelho'}</button></div><p class="small muted">${JunoNative.is ? 'O Juno lembra de faturas e contas na véspera e no dia do vencimento, às 9h, mesmo com o app fechado.' : 'Os avisos aparecem quando você abre o app no dia (contas vencendo, faturas, orçamento). Avisos com o app fechado exigem um serviço de envio no servidor.'}</p>` : ''}</div>`
    );
  }
  ACT.bell = () => alertasSheet();
  ACT.avisos = async () => {
    if (db.prefs.avisos) {
      db.prefs.avisos = false;
      save();
      toast('Avisos desativados');
      return;
    }
    try {
      const r = JunoNative.is
        ? (await JunoNative.pedirAvisos())
          ? 'granted'
          : 'denied'
        : await Notification.requestPermission();
      db.prefs.avisos = r === 'granted';
      save();
      toast(r === 'granted' ? 'Avisos ativados neste aparelho' : 'Permissão negada no navegador');
      avisar();
    } catch (e) {
      toast('Não foi possível ativar os avisos');
    }
  };
  /** No app nativo: agenda lembretes locais (véspera e dia do vencimento, às 9h) para os próximos 30 dias. */
  async function agendaNativa() {
    if (!JunoNative.is || AS) return;
    try {
      if (!db.prefs.avisos) return JunoNative.agendar([]);
      const lim = keyAddDays(TODAY, 30),
        itens = [];
      compromissos(1)
        .filter(o => o.tipo !== 'in' && o.data >= TODAY && o.data <= lim)
        .forEach(o => {
          const quando = (d, h) => new Date(`${d}T${h}:00`),
            vesp = keyAddDays(o.data, -1),
            txt = `${o.nome} · ${brl(o.valor)}`;
          itens.push({ title: 'Vence amanhã', body: txt, at: quando(vesp, '09') });
          itens.push({ title: 'Vence hoje', body: txt, at: quando(o.data, '09') });
        });
      await JunoNative.agendar(itens.sort((x, y) => x.at - y.at));
    } catch (e) {}
  }
  async function avisar() {
    agendaNativa();
    if (JunoNative.is) return;
    try {
      if (
        !db.prefs.avisos ||
        AS ||
        !('Notification' in window) ||
        Notification.permission !== 'granted' ||
        LS.getItem('cm-avisado') === TODAY
      )
        return;
      const al = alertas().filter(x => x.sev !== 'info');
      if (!al.length) return;
      LS.setItem('cm-avisado', TODAY);
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()),
        body =
          al
            .slice(0, 3)
            .map(x => x.txt.replace(/<[^>]+>/g, ''))
            .join('\n') + (al.length > 3 ? `\n+${al.length - 3} aviso(s)` : '');
      if (reg) reg.showNotification('Juno', { body, tag: 'cm-alertas', icon: 'icons/icon-192.png' });
      else new Notification('Juno', { body });
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) avisar();
  });
  setTimeout(avisar, 2500);
  ACT.alertgo = (b, d) => {
    const a = alertas()[+d.i];
    closeSheet();
    if (!a) return;
    const g = a.go;
    if (g.startsWith('card:')) {
      tab = 'acc';
      accSeg = 'cartoes';
      det = { tipo: 'card', id: g.slice(5) };
      fk = null;
    } else if (g === 'orc') {
      tab = 'plan';
      planSeg = 'orc';
    } else if (g === 'home') {
      tab = 'home';
    } else if (g === 'notif') {
      tab = 'more';
      sub = 'notif';
    } else if (g === 'biz') {
      tab = 'more';
      sub = 'biz';
    } else if (g === 'casa') {
      tab = 'more';
      sub = 'pessoas';
    } else if (g === 'assin') {
      tab = 'more';
      sub = 'assin';
    } else if (g === 'pat') {
      tab = 'more';
      sub = 'pat';
    } else if (g === 'bkp') {
      tab = 'more';
      sub = 'seg';
    } else if (g === 'rev') {
      tab = 'more';
      sub = 'revisao';
    } else if (g === 'mei') {
      tab = 'more';
      sub = 'mei';
      meiSeg = 'res';
    } else {
      tab = 'plan';
      planSeg = 'agenda';
      ym = { y: today.getFullYear(), m: today.getMonth() };
    }
    goTop = true;
  };
  ACT.calday = (b, d) => {
    calDay = calDay === d.d ? null : d.d;
  };
  ACT.newrec = () => recSheet();
  ACT.editrec = (b, d) => recSheet(d.id);
  /** Contas fixas que se repetem todo mês nos seus lançamentos (aluguel, seguro, internet…) mas ainda não estão cadastradas
   *  como recorrentes: entram nos Previstos como estimativa, no dia em que costumam cair. */
  function fixasDetectadas() {
    if (AS) return [];
    const ck = [db.tx.length, db.recorr.length, db.dividas.length, TODAY].join('|');
    if (fixCache && fixCache.k === ck) return fixCache.v;
    const v = fixasDetectadasCalc();
    fixCache = { k: ck, v };
    return v;
  }
  function fixasDetectadasCalc() {
    const tem = new Set(db.recorr.concat(db.dividas).map(r => Inteligencia.chave(r.nome)));
    const out = [];
    Inteligencia.assinaturas(lancsPadrao()).forEach(a => {
      if (tem.has(a.chave) || a.ultimo < keyAddDays(TODAY, -75)) return;
      const last = db.tx
        .filter(t => t.valor < 0 && !t.transf && !t.previsto && Inteligencia.chave(t.desc) === a.chave)
        .sort((x, y) => y.data.localeCompare(x.data))[0];
      if (last && accOf(last.conta)) out.push({ a, last });
    });
    return out;
  }
  function fixasEstimadas(key) {
    if (key < curKey()) return [];
    const p = keyParts(key);
    return fixasDetectadas()
      .filter(({ a }) => !db.tx.some(t => t.data.slice(0, 7) === key && Inteligencia.chave(t.desc) === a.chave))
      .map(({ a, last }) => ({
        id: `fix|${a.chave}|${key}`,
        data: iso(p.y, p.m, Math.min(+last.data.slice(8, 10), dim(p.y, p.m))),
        desc: last.desc,
        valor: -a.valor,
        cat: last.cat,
        conta: last.conta,
        previsto: true,
        estimado: true
      }))
      .filter(t => key > curKey() || t.data >= TODAY);
  }
  ACT.confirmrec = (b, d) => {
    if (String(d.id).startsWith('fix|')) {
      const [, ch, key] = d.id.split('|'),
        t = fixasEstimadas(key).find(x => x.id === d.id);
      if (!t) return;
      return txSheet({
        tipo: 'out',
        forma: 'a:' + t.conta,
        pre: { desc: t.desc, val: String(Math.abs(t.valor)).replace('.', ','), cat: t.cat, data: t.data < TODAY ? t.data : TODAY, venc: t.data }
      });
    }
    confirmRecSheet(d.id);
  };
  ACT.fixascad = () => {
    const l = fixasDetectadas();
    l.forEach(({ a, last }, i) =>
      db.recorr.push({
        id: 'r' + Date.now() + i,
        nome: last.desc,
        tipo: 'out',
        valor: a.valor,
        dia: +last.data.slice(8, 10),
        cat: last.cat,
        conta: last.conta,
        inicio: curKey(),
        fim: null,
        variavel: false
      })
    );
    save();
    toast(`${l.length} conta${l.length === 1 ? '' : 's'} fixa${l.length === 1 ? '' : 's'} cadastrada${l.length === 1 ? '' : 's'}`);
  };

  /* ---------- Menu "Mais" ---------- */
  const SUBS = {},
    MORE = [];
  /** Grupos do menu "Mais": cada entrada cai no primeiro grupo que a reconhece (por destino ou ação). */
  const MORE_GRUPOS = [
    ['Meu dinheiro', ['rel', 'pat', 'saude', 'ir']],
    ['Dia a dia', ['ritmo', 'assin', 'saldia', 'acerto', 'lista']],
    ['Organizar', ['cats', 'regras', 'notif', 'import', 'checagem']],
    ['Casa e família', ['pessoas', 'casa']],
    ['Meu negócio', ['mei', 'biz']],
    ['Com a CM', ['cm', 'plano', 'clientes']],
    ['Aplicativo', ['conta', 'updcheck', 'seg', 'install']]
  ];
  const MORE_DEMO = ['histsim', 'reset'];
  const MORE_IC = {
    ritmo: 'cal', rel: 'chart', pat: 'wallet', saude: 'heart', ir: 'ir', assin: 'repeat', saldia: 'cal', acerto: 'swap', lista: 'cart',
    checagem: 'heart', cats: 'tag', regras: 'sliders', notif: 'bell', import: 'upload', pessoas: 'people', casa: 'home', mei: 'brief', biz: 'link',
    cm: 'chat', plano: 'star', clientes: 'people', conta: 'user', updcheck: 'refresh', seg: 'lock', install: 'phone'
  };
  const MORE_SUB = {
    rel: 'Por mês, categoria, conta e tag',
    ir: 'Rendimentos, saúde, educação e bens',
    assin: 'Cobranças mensais nos seus gastos',
    lista: 'Marque o que acabou e reponha',
    pessoas: 'Vincule outra pessoa e compartilhe'
  };
  const moreKey = m => (/data-to="(\w+)"/.exec(m[2]) || [])[1] || m[1];
  const moreBadge = k => {
    if (k === 'notif') return nPend().length || 0;
    if (k === 'updcheck') return UPD.novo ? 1 : 0;
    if (k === 'seg') return db.tx.length >= 30 && (!db.prefs.ultBackup || diffDays(db.prefs.ultBackup, TODAY) > 30) ? 1 : 0;
    if (k === 'acerto') return 0;
    return 0;
  };
  const moreRow = m => {
    const [, act, extra, icon, t, s] = m,
      k = moreKey(m),
      sub = MORE_SUB[k] || (typeof s === 'function' ? s() : s),
      b = moreBadge(k);
    return `<button class="mrow${/data-to="(pessoas|casa)"/.test(extra) ? ' iris' : /data-to="(mei|biz)"/.test(extra) ? ' neg2' : ''}" data-act="${act}" ${extra} data-q="${esc((t + ' ' + String(sub).replace(/<[^>]+>/g, '')).toLowerCase())}"><span class="ic">${ICON[MORE_IC[k]] || ICON[icon] || ICON.more}</span><span class="tx"><b>${t}${PRO_SUBS[k] && !isPro() ? ' <small class="pro">PRO</small>' : ''}</b><small>${sub}</small></span>${b ? `<span class="mbd">${b > 1 ? b : ''}</span>` : ''}<span class="go">${ICON.right}</span></button>`;
  };
  function vMore() {
    if (sub && SUBS[sub])
      return `<button class="back" data-act="back">${ICON.left} Voltar</button>${PRO_SUBS[sub] && !isPro() ? proGate(PRO_SUBS[sub]) : SUBS[sub]()}`;
    const instalado = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone || JunoNative.is,
      OCULTOS = ['saldia'].concat(instalado ? ['updcheck', 'install'] : [], db.pessoas.length < 2 ? ['acerto'] : []);
    const itens = MORE.filter(m => (!m[6] || m[6]()) && !OCULTOS.includes(moreKey(m))).sort((x, y) => x[0] - y[0]),
      usados = new Set();
    const grupos = MORE_GRUPOS.map(([nome, chaves]) => {
      const l = itens.filter(m => chaves.includes(moreKey(m)) && !usados.has(m));
      l.forEach(m => usados.add(m));
      return [nome, l];
    });
    const demo = itens.filter(m => MORE_DEMO.includes(moreKey(m)));
    demo.forEach(m => usados.add(m));
    const resto = itens.filter(m => !usados.has(m));
    if (resto.length) grupos.push(['Outros', resto]);
    const u = SYNC && SYNC.user ? SYNC.user() : null,
      nome = u && u.email ? u.email : 'Visitante',
      pro = isPro(),
      atalho = (to, ic, t) => `<button class="mtile" data-act="goto" data-to="${to}"><span>${ICON[ic]}</span>${t}</button>`;
    const perfil = `<div class="card mperfil"><div class="mav">${esc(nome.charAt(0).toUpperCase())}</div><div class="mid"><b>${esc(nome)}</b><span>${pro ? 'Plano Pro' : 'Plano gratuito'}</span></div>${pro ? '<span class="orc-pill ok">Pro</span>' : '<button class="btn sm gold" data-act="goto" data-to="plano">Conhecer o Pro</button>'}</div>`;
    const tiles = `<div class="mtiles">${atalho('import', 'upload', 'Importar extrato')}${atalho('rel', 'chart', 'Relatórios')}${meiOn() ? atalho('mei', 'brief', 'Meu MEI') : atalho('saude', 'heart', 'Saúde financeira')}</div>`;
    const busca = `<label class="txsearch mq">${ICON.search}<input id="mq" type="search" placeholder="Buscar no menu" autocomplete="off"></label>`;
    return `${perfil}${tiles}${busca}<div id="mlistas">${grupos
      .filter(([, l]) => l.length)
      .map(([nome, l]) => `<section class="mgrp"><h4>${nome}</h4><div class="mlist">${l.map(moreRow).join('')}</div></section>`)
      .join('')}</div><div class="empty" id="mvazio" hidden>Nada encontrado no menu.</div>
    <div class="mfoot"><div>Juno · versão ${APP_V}</div>${demo.length ? `<div class="mdemo">Opções de demonstração: ${demo.map(m => `<a data-act="${m[1]}" ${m[2]} role="button">${m[4]}</a>`).join(' · ')}</div>` : ''}</div>`;
  }
  MORE.push([21, 'goto', 'data-to="ritmo"', 'chart', 'Gastos diários e projeção', 'Quanto você gasta por dia e como o mês fecha']);
  MORE.push(
    [60, 'goto', 'data-to="import"', 'upload', 'Importar extrato', 'OFX, CSV ou PDF, por conta'],
    [95, 'histsim', '', 'wallet', 'Tamanho do histórico (demo)', 'Veja como o painel se adapta'],
    [99, 'reset', '', 'reset', 'Restaurar dados de exemplo', 'Apaga suas alterações neste protótipo']
  );

  /* ---------- Cartão avançado, tags, comprovantes e divisão ---------- */
  function lerAnexo(file, cb) {
    if (!file) return;
    const fr = new FileReader();
    if (file.type.startsWith('image/')) {
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, 900 / Math.max(img.width, img.height)),
            c = document.createElement('canvas');
          c.width = Math.round(img.width * k);
          c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          cb({ nome: file.name, tipo: 'image/jpeg', dados: c.toDataURL('image/jpeg', 0.72) });
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    } else if (file.size <= 300 * 1024) {
      fr.onload = () => cb({ nome: file.name, tipo: file.type || 'application/pdf', dados: fr.result });
      fr.readAsDataURL(file);
    } else toast('Arquivo grande demais (máximo de 300 KB para PDF; fotos são reduzidas sozinhas)');
  }
  const parseTags = s => [
    ...new Set(
      String(s || '')
        .split(/[,;#]/)
        .map(x => x.trim().toLowerCase())
        .filter(Boolean)
    )
  ];
  function txSheet(o = {}) {
    let t = null,
      cp = null;
    if (o.id) {
      t = db.tx.find(x => x.id === o.id) || null;
      if (!t) cp = db.compras.find(x => x.id === String(o.id).split('#')[0]) || null;
    }
    if (t && (t.transf || t.fatura || t.invest || t.reemb || t.ret || t.retg)) return infoSheet(t);
    if (cp && String(o.id).startsWith('anu')) return;
    if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
    const src = t || cp,
      editing = !!src,
      a0 = db.accounts[0].id,
      br = v => String(v).replace('.', ',');
    const S = {
      tipo: t ? (t.valor > 0 ? 'in' : 'out') : cp ? 'out' : o.tipo || 'out',
      val: t ? br(Math.abs(t.valor)) : cp ? br(cp.total) : (o.pre && o.pre.val) || '',
      desc: src ? src.desc : (o.pre && o.pre.desc) || '',
      cat: src ? src.cat : (o.pre && o.pre.cat) || null,
      forma: cp ? 'c:' + cp.cartao : t ? 'a:' + t.conta : o.forma || formaPadrao(o.tipo || 'out') || 'a:' + a0,
      ftocou: !!(o.forma || editing),
      n: cp ? cp.n : 1,
      data: src ? src.data : (o.pre && o.pre.data) || TODAY,
      venc: t && t.venc ? t.venc : (o.pre && o.pre.venc) || '',
      lanc: t && t.lanc ? t.lanc : src ? src.data : (o.pre && o.pre.data) || TODAY,
      pago: true,
      dauto: !(t && t.lanc && t.lanc !== t.data),
      de: o.de || a0,
      para: o.para || '',
      tags: src && src.tags ? src.tags.join(', ') : '',
      share: src && src.share === true ? '1' : src && src.share === false ? '0' : '',
      quem: src && src.quem ? src.quem : '',
      portador: cp && cp.portador ? cp.portador : '',
      anexo: src && src.anexo ? src.anexo : null,
      rc: t ? rcDeTx(t) : RC0(),
      modo: src && src.parts ? 'parts' : src && src.rachar > 1 ? 'rachar' : 'nao',
      nr: src && src.rachar > 1 ? src.rachar : 2,
      minha: src && src.minha != null ? String(src.minha).replace('.', ',') : '',
      parts: src && src.parts ? src.parts.map(p => ({ cat: p.cat, valor: br(p.valor) })) : [],
      contrato: src && src.contrato ? src.contrato : ''
    };
    /* vínculo com uma conta recorrente/parcelada que ainda existe (se ela foi apagada, o lançamento fica livre) */
    const ligadoA = () => {
      if (!t || S.desvinc) return null;
      if (t.rec && !t.recq) {
        const r = db.recorr.find(x => x.id === t.rec);
        if (r) return { nome: r.nome, tipo: 'recorrência' };
      }
      if (t.divida && !t.parc) {
        const d = db.dividas.find(x => x.id === t.divida);
        if (d) return { nome: d.nome, tipo: 'parcelamento' };
      }
      return null;
    };
    const rcAtivo = () => !S.forma.startsWith('c:') && S.tipo !== 'transf' && S.tipo !== 'ini' && !ligadoA();
    let rcFut = 0;
    const pushTx = obj => {
      if (t && !ligadoA() && ((t.rec && !t.recq) || (t.divida && !t.parc))) {
        delete obj.rec;
        delete obj.divida;
        delete obj.recMes;
      }
      if (rcAtivo()) {
        if (t) {
          quebraLimpaDiv([t]);
          delete obj.parc;
          delete obj.recq;
          if (t.recq) {
            delete obj.rec;
            delete obj.recMes;
          }
          if (t.parc) {
            delete obj.divida;
            delete obj.recMes;
            obj.desc = obj.desc.replace(/\s*\(\d+\/\d+\)$/, '');
          }
        }
        if (S.rc.parc || S.rc.rep) {
          const r = rcCriar(S.rc, {
            desc: obj.desc,
            v: Math.abs(obj.valor),
            cat: obj.cat,
            conta: obj.conta,
            tipo: obj.valor > 0 ? 'in' : 'out',
            data: obj.data,
            origem: obj.id
          });
          Object.assign(obj, r.f);
          rcFut = r.futuras;
          if (S.rc.parc) obj.desc = `${obj.desc} (${S.rc.pn}/${S.rc.pm})`;
        }
      }
      db.tx.push(obj);
    };
    const capture0 = () => {
      const e = $('#f-cat');
      const keep = S.cat;
      capture();
      S.cat = keep;
    };
    const capture = () => {
      if ($('#rc-h')) rcLer('rc', S.rc);
      [
        'val',
        'desc',
        'cat',
        'forma',
        'n',
        'data',
        'venc',
        'lanc',
        'de',
        'para',
        'tags',
        'quem',
        'portador',
        'modo',
        'nr',
        'minha',
        'share'
      ].forEach(k => {
        const e = $('#f-' + k);
        if (e) S[k] = e.value;
      });
      if ($('#f-lanc')) S.pago = $('#f-pago').checked;
      if (S.modo === 'parts') {
        const r = [];
        for (let i = 0; $('#pt-c' + i); i++)
          r.push({ cat: $('#pt-c' + i).value, valor: $('#pt-v' + i).value });
        if (r.length) S.parts = r;
      }
    };
    const dicaDatas = () =>
      S.pago
        ? `${S.tipo === 'in' ? 'Recebido' : 'Pago'} em ${fmtD(S.data || S.lanc || TODAY)}${S.venc ? ' · vencimento ' + fmtD(S.venc) : ''}. O saldo já considera este valor.`
        : S.venc
          ? `Vira ${S.tipo === 'in' ? 'conta a receber' : 'conta a pagar'} em ${fmtD(S.venc)} e só mexe no saldo quando você confirmar.`
          : `Informe o vencimento: a conta fica prevista até você marcar como ${S.tipo === 'in' ? 'recebida' : 'paga'}.`;
    const catsOut = CATS.filter(c => c.tipo === 'out' && (!c.mei || meiOn())).map(c => [c.id, c.nome]);
    const draw = () => {
      if ((S.tipo === 'in' || S.tipo === 'ini') && S.forma.startsWith('c:')) S.forma = 'a:' + a0;
      const want = S.tipo === 'in' ? 'in' : 'out',
        ci = CATS.find(c => c.id === S.cat);
      if (!ci || ci.tipo !== want) S.cat = S.tipo === 'in' ? 'salario' : 'outros';
      const emp0 = meiOn() && (S.forma.startsWith('c:') ? !!(cardOf(S.forma.slice(2)) || {}).corp : !!(accOf(S.forma.slice(2)) || {}).mei),
        ctxCat = meiOn() ? (emp0 ? 'mei' : 'pessoal') : undefined,
        eMeiCat = !!(CATS.find(c => c.id === S.cat) || {}).mei;
      if (ctxCat === 'mei' && (!eMeiCat || S.cat === 'mei_ret') && (S.tipo === 'in' || S.tipo === 'out')) S.cat = S.tipo === 'in' ? 'mei_rec' : 'mei_desp';
      else if (ctxCat === 'pessoal' && eMeiCat && S.cat !== 'mei_ret') S.cat = S.tipo === 'in' ? 'salario' : 'outros';
      if (S.para === S.de || !accOf(S.para)) S.para = (db.accounts.find(a => a.id !== S.de) || {}).id || '';
      const isCard = S.forma.startsWith('c:'),
        card = isCard ? cardOf(S.forma.slice(2)) : null,
        fam = db.prefs.familia;
      const cts = meiOn() && emp0 && !isCard ? (db.mei.contratos || []).filter(x => ctTipo(x) === S.tipo && (x.ativo || x.id === S.contrato)) : [];
      if (S.contrato && !cts.some(x => x.id === S.contrato)) S.contrato = '';
      const ctSel = cts.length
        ? `<div class="field"><label>Vincular a um contrato recorrente</label><select id="f-ct"><option value="">Nenhum</option>${cts.map(x => `<option value="${x.id}" ${S.contrato === x.id ? 'selected' : ''}>${esc(x.desc)} · ${brl(x.valor)}/mês</option>`).join('')}</select></div>`
        : '';
      const rcOn = rcAtivo();
      if (S.tipo === 'in') S.rc.parc = false;
      const formaOpts = `<optgroup label="Contas">${db.accounts.map(a => `<option value="a:${a.id}" ${S.forma === 'a:' + a.id ? 'selected' : ''}>${esc(a.nome)} — ${esc(a.banco)}</option>`).join('')}</optgroup>${S.tipo === 'out' && db.cards.length ? `<optgroup label="Cartões de crédito">${db.cards.map(c => `<option value="c:${c.id}" ${S.forma === 'c:' + c.id ? 'selected' : ''}>${esc(c.nome)} •• ${esc(c.final)}</option>`).join('')}</optgroup>` : ''}`;
      const calcBtn = `<button type="button" class="calc-t ${S.calc ? 'on' : ''}" id="calc-t" aria-label="Calculadora" title="Calculadora"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/></svg></button>`;
      const calcPad = S.calc
        ? `<div class="calc-pad" id="calc-pad">${['C', '⌫', '(', ')', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', ',', '=', '+'].map(k => `<button type="button" data-k="${k}" class="${'÷×−+='.includes(k) ? 'op' : ''}">${k}</button>`).join('')}</div><div class="small muted" style="margin:-6px 0 10px">Ex.: 150 − 47,90. Toque em = para usar o resultado.</div>`
        : '';
      const valor = `<div class="field"><label>${isCard ? 'Valor total da compra' : 'Valor'}</label><div class="calc-r"><input class="amount" id="f-val" inputmode="decimal" placeholder="0,00" value="${esc(S.val)}">${calcBtn}</div></div>${calcPad}`;
      let body;
      if (S.tipo === 'ini')
        body = `<div class="field"><label>Valor do saldo inicial</label><div class="calc-r"><input class="amount" id="f-val" inputmode="decimal" placeholder="0,00" value="${esc(S.val)}">${calcBtn}</div></div>${calcPad}<div class="field"><label>Conta</label><select id="f-forma">${db.accounts.map(a => `<option value="a:${a.id}" ${S.forma === 'a:' + a.id ? 'selected' : ''}>${esc(a.nome)} — ${esc(a.banco)}</option>`).join('')}</select></div><p class="small muted">Sem data: o saldo inicial vale desde antes de qualquer movimentação da conta. Substitui o saldo inicial atual (${brl((accOf(S.forma.slice(2)) || {}).inicial || 0)}).</p>`;
      else if (S.tipo === 'transf')
        body =
          db.accounts.length < 2
            ? '<p class="muted">Cadastre ao menos duas contas para transferir entre elas.</p>'
            : `${valor}<div class="field"><label>De</label><select id="f-de">${accOpts(S.de)}</select></div><div class="field"><label>Para</label><select id="f-para">${opts(
                db.accounts.filter(a => a.id !== S.de).map(a => [a.id, `${a.nome} — ${a.banco}`]),
                S.para
              )}</select></div><div class="field"><label>Data</label><input type="date" id="f-data" value="${S.data}"></div>`;
      else {
        const parts =
          S.modo === 'parts'
            ? `<div class="parts">${S.parts.map((p, i) => `<div class="prow"><select id="pt-c${i}">${opts(catsOut, p.cat)}</select><input id="pt-v${i}" inputmode="decimal" value="${esc(p.valor)}" placeholder="0,00"><button type="button" class="mv" data-pdel="${i}" aria-label="Remover">×</button></div>`).join('')}<button type="button" class="btn sm ghost" id="pt-add">+ categoria</button><div class="small" id="pt-diff"></div></div>`
            : '';
        const dividir =
          S.tipo === 'out'
            ? `<div class="field"><label>Dividir esta despesa</label><select id="f-modo">${opts(
                [
                  ['nao', 'Não dividir'],
                  ['rachar', 'Paguei por outras pessoas (receber depois)'],
                  ['parts', 'Dividir em categorias']
                ],
                S.modo
              )}</select></div>
        ${S.modo === 'rachar' ? `<div class="field"><label>Dividida entre quantas pessoas (incluindo você)</label><input type="number" min="2" max="30" id="f-nr" value="${S.nr}"><div class="small muted" id="rprev"></div></div><div class="field"><label>Sua parte em R$ (opcional)</label><input id="f-minha" inputmode="decimal" placeholder="Em branco = divisão igual" value="${esc(S.minha)}"><div class="small muted">Preencha se a divisão não for igual. O restante é o que os outros devem te devolver, em qualquer proporção.</div></div>` : ''}${parts}`
            : '';
        body = `${valor}<div class="field"><label>Descrição</label><input id="f-desc" placeholder="Ex.: Uber, Mercado, Salário" value="${esc(S.desc)}"></div>
      <div class="field"><label>Categoria${S.modo === 'parts' ? ' principal' : ''}</label><button type="button" class="catb" id="f-catb"><span></span><i>▾</i></button><select id="f-cat" style="display:none">${catOpts(want, S.cat, ctxCat)}<option value="__nova" disabled>──────────</option>${want === 'out' ? '<option value="__sub">+ Nova subcategoria…</option>' : ''}<option value="__cat">+ ${want === 'out' ? 'Nova categoria (grupo)' : 'Nova categoria'}…</option></select></div>${S.nova ? novaCatPanel(S, want) : ''}
      <div class="field"><label>${S.tipo === 'in' ? 'Conta de destino' : 'Pago com'}</label><select id="f-forma">${formaOpts}</select>${S.tipo === 'in' || S.tipo === 'out' ? (formaPadrao(S.tipo) === S.forma ? `<div class="small muted" style="margin-top:4px">✓ Conta padrão para ${S.tipo === 'in' ? 'receitas' : 'despesas'}</div>` : `<button type="button" class="linkb" id="f-pad" style="margin-top:4px">Usar como padrão para ${S.tipo === 'in' ? 'receitas' : 'despesas'}</button>`) : ''}</div>${ctSel}
      ${isCard ? `<div class="field"><label>Parcelas</label><select id="f-n">${Array.from({ length: 24 }, (_, i) => `<option value="${i + 1}" ${+S.n === i + 1 ? 'selected' : ''}>${i ? i + 1 + 'x' : 'À vista (1x)'}</option>`).join('')}</select></div>` : ''}
      ${isCard && card && card.adicionais && card.adicionais.length ? `<div class="field"><label>Quem usou o cartão</label><select id="f-portador">${opts([['', 'Titular'], ...card.adicionais.map(a => [a.id, 'Adicional — ' + a.nome])], S.portador)}</select></div>` : ''}
      ${!fam && casaOn() && manuais().length ? `<div class="field"><label>Quem ${S.tipo === 'in' ? 'recebeu' : 'gastou'}</label><select id="f-quem">${opts([['', 'Eu'], ...manuais().map(p => [p.id, p.nome + ' (sem o app)'])], S.quem)}</select></div>` : ''}
      ${fam ? `<div class="field"><label>Quem ${S.tipo === 'in' ? 'recebeu' : 'gastou'}</label><select id="f-quem">${opts([['', 'Automático (titular da conta)'], ...db.pessoas.map(p => [p.id, p.nome]), ['comum', 'Compartilhado']], S.quem)}</select></div>` : ''}
      ${
        S.tipo === 'out' && casaOn()
          ? `<div class="field"><label>Casa compartilhada</label><select id="f-share">${opts(
              [
                ['', 'Seguir as minhas regras de compartilhamento'],
                ['1', 'Compartilhar este lançamento com a casa'],
                ['0', 'Não compartilhar (só eu vejo)']
              ],
              S.share
            )}</select></div>`
          : ''
      }
      ${
        isCard
          ? `<div class="field"><label>Data da compra</label><input type="date" id="f-data" value="${S.data}"></div><div class="prevbox" id="prev"></div>`
          : `<div class="two"><div class="field"><label>Data do lançamento</label><input type="date" id="f-lanc" value="${S.lanc || ''}"></div><div class="field"><label>Vencimento <small class="muted">(opcional)</small></label><input type="date" id="f-venc" value="${S.venc || ''}"></div></div><label class="chk" style="margin:0 0 10px"><input type="checkbox" id="f-pago" ${S.pago ? 'checked' : ''}> ${S.tipo === 'in' ? 'Já recebi este valor' : 'Já paguei esta despesa'}</label>${S.pago ? `<div class="field"><label>${S.tipo === 'in' ? 'Data do recebimento' : 'Data do pagamento'}</label><input type="date" id="f-data" value="${S.data || S.lanc || ''}"></div>` : ''}<div class="small muted" id="f-dh" style="margin:-4px 0 10px">${dicaDatas()}</div>`
      }
      ${rcOn ? rcHtml('rc', S.rc, S.tipo === 'out', S.data, num(S.val)) : ligadoA() && S.tipo !== 'transf' && S.tipo !== 'ini' && !S.forma.startsWith('c:') ? `<div class="rcbox"><div class="small muted">Este lançamento é a baixa de ${ligadoA().tipo === 'parcelamento' ? 'um' : 'uma'} ${ligadoA().tipo} (<b>${esc(ligadoA().nome)}</b>), por isso não dá para repeti-lo ou parcelá-lo aqui.</div><button type="button" class="btn ghost sm" id="f-desv" style="margin-top:8px">Desvincular para repetir todo mês</button><div class="small muted" style="margin-top:4px">Ao desvincular, esse mês de ${esc(ligadoA().nome)} volta a aparecer como previsto.</div></div>` : ''}<div class="field"><label>Tags (separadas por vírgula)</label><input id="f-tags" placeholder="Ex.: trabalho, viagem, família" value="${esc(S.tags)}"></div>${dividir}
      <div class="field"><label>Comprovante</label>${S.anexo ? `<div class="anx"><span>${ICON.clip} ${esc(S.anexo.nome)}</span><button type="button" class="btn sm ghost" id="an-ver">Ver</button><button type="button" class="btn sm danger" id="an-del">Remover</button></div>` : '<input type="file" id="an-file" accept="image/*,application/pdf">'}</div>`;
      }
      const extras = !editing
        ? ''
        : [
            t && !t.transf && !t.fatura && !t.parts
              ? `<button class="btn ghost sm" data-act="quebrar" data-id="${t.id}">${t.conc ? 'Editar quebra' : 'Quebrar em vários'}</button>`
              : '',
            cp && cp.n > 1 && !cp.ant
              ? `<button class="btn ghost sm" data-act="antecip" data-id="${cp.id}">Antecipar parcelas</button>`
              : '',
            cp && !cp.estorno
              ? `<button class="btn ghost sm" data-act="estorno" data-id="${cp.id}">Registrar estorno</button>`
              : '',
            src && src.rachar > 1 && rachaResta(src) >= 0.01
              ? `<button class="btn ghost sm" data-act="reemb" data-id="${src.id}">Receber rateio</button>`
              : '',
            t && t.valor > 0 && !t.rec && !t.divida
              ? `<button class="btn ghost sm" data-act="reembvinc" data-id="${t.id}">É reembolso de rateio</button>`
              : ''
          ].join('');
      sheet(`<h3>${editing ? (cp ? 'Editar compra no cartão' : 'Editar lançamento') : 'Novo lançamento'}<button data-act="close">×</button></h3>
      ${editing && t && !t.conc && !cp ? `<div class="seg" id="seg"><button class="out ${S.tipo === 'out' ? 'on' : ''}" data-t="out">Despesa</button><button class="in ${S.tipo === 'in' ? 'on' : ''}" data-t="in">Receita</button></div>` : ''}${editing ? '' : `<div class="seg" id="seg"><button class="out ${S.tipo === 'out' ? 'on' : ''}" data-t="out">Despesa</button><button class="in ${S.tipo === 'in' ? 'on' : ''}" data-t="in">Receita</button><button class="${S.tipo === 'transf' ? 'on' : ''}" data-t="transf">Transferir</button><button class="${S.tipo === 'ini' ? 'on' : ''}" data-t="ini">Saldo inicial</button></div>`}
      ${cp && cp.n > 1 ? `<p class="small muted" style="margin:-4px 0 10px">Compra parcelada em ${cp.n}x${cp.ant ? ' (parcelas antecipadas)' : ''}. Alterar valor, parcelas ou data refaz todas as parcelas.</p>` : ''}${src && src.reembolsado ? '<p class="small pos" style="margin:-4px 0 10px">Reembolso já recebido.</p>' : ''}${body}
      ${extras ? `<div class="xrow">${extras}</div>` : ''}<div class="actions">${editing ? '<button class="btn danger" id="f-del">Excluir</button>' : ''}<button class="btn" id="f-ok">${S.tipo === 'transf' ? 'Transferir' : 'Salvar'}</button></div>`);
      const fc = $('#f-cat'),
        fb = $('#f-catb');
      if (fc && fb) {
        /* seletor de categoria: um campo que abre a lista com busca, sem empilhar caixa de busca e menu */
        const rot = () => {
          const o = fc.selectedOptions[0];
          fb.querySelector('span').textContent = o ? o.textContent : 'Escolher categoria';
        };
        rot();
        fb.onclick = () => {
          const aberto = $('#f-catp');
          if (aberto) return aberto.remove();
          const p = document.createElement('div');
          p.id = 'f-catp';
          p.className = 'catp';
          p.innerHTML =
            '<input type="search" id="f-catq" autocomplete="off" placeholder="Digite para buscar…"><div class="catp-l"></div>';
          fb.after(p);
          const q = $('#f-catq'),
            lista = p.querySelector('.catp-l'),
            todas = [...fc.children].map(n => n.cloneNode(true)),
            pinta = () => {
              const t = impNorm(q.value);
              let h = '';
              todas.forEach(n => {
                const g = n.tagName === 'OPTGROUP';
                const ops = (g ? [...n.children] : [n]).filter(
                  o =>
                    o.value &&
                    o.value !== '__nova' &&
                    (!t || impNorm(o.textContent).includes(t) || (g && impNorm(n.label).includes(t)))
                );
                if (!ops.length) return;
                if (g) h += `<div class="catp-g">${esc(n.label)}</div>`;
                h += ops
                  .map(
                    o =>
                      `<button type="button" class="catp-o ${o.value === fc.value ? 'on' : ''} ${o.value.startsWith('__') ? 'novo' : ''}" data-v="${esc(o.value)}">${esc(o.textContent)}</button>`
                  )
                  .join('');
              });
              lista.innerHTML =
                h || '<div class="small muted" style="padding:10px">Nenhuma categoria encontrada</div>';
            };
          pinta();
          q.oninput = pinta;
          lista.onclick = e => {
            const o = e.target.closest('.catp-o');
            if (!o) return;
            fc.value = o.dataset.v;
            p.remove();
            rot();
            fc.dispatchEvent(new Event('change'));
          };
          q.onkeydown = e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const um = lista.querySelectorAll('.catp-o:not(.novo)');
              if (um.length === 1) um[0].click();
            }
          };
          q.focus();
        };
      }
      if (fc)
        fc.onchange = () => {
          if (fc.value === '__sub' || fc.value === '__cat') {
            const k = fc.value === '__sub' ? 'sub' : 'cat';
            capture0();
            S.nova = { k, nome: '', g: '', gn: '', sub: '' };
            draw();
            const n = $('#nc-nome');
            if (n) n.focus();
          }
        };
      const ncok = $('#nc-ok');
      if (ncok) {
        ncok.onclick = () => {
          const id = criarCatDoForm(S, want);
          if (id) {
            S.cat = id;
            S.nova = null;
            draw();
            toast('Categoria criada');
          }
        };
        $('#nc-x').onclick = () => {
          S.nova = null;
          draw();
        };
        ['nc-nome', 'nc-gn', 'nc-sub'].forEach(i => {
          const e = $('#' + i);
          if (e) e.oninput = () => lerNova(S);
        });
        const g = $('#nc-g');
        if (g)
          g.onchange = () => {
            lerNova(S);
            draw();
          };
      }
      if ($('#rc-h'))
        rcBind(
          'rc',
          S.rc,
          () => {
            capture();
            draw();
          },
          () => num(S.val)
        );
      const seg = $('#seg');
      if (seg)
        seg.onclick = e => {
          const b = e.target.closest('button');
          if (!b) return;
          capture();
          S.tipo = b.dataset.t;
          if (!editing && !S.ftocou && (S.tipo === 'in' || S.tipo === 'out')) S.forma = formaPadrao(S.tipo) || (S.forma.startsWith('c:') && S.tipo === 'in' ? 'a:' + a0 : S.forma);
          draw();
        };
      ['f-forma', 'f-de', 'f-modo'].forEach(i => {
        const e = $('#' + i);
        if (e)
          e.onchange = () => {
            capture();
            if (i === 'f-forma') S.ftocou = true;
            if (i === 'f-modo' && S.modo === 'parts' && S.parts.length < 2)
              S.parts = [
                { cat: S.cat, valor: S.val },
                { cat: 'outros', valor: '' }
              ];
            draw();
          };
      });
      const fdesv = $('#f-desv');
      if (fdesv)
        fdesv.onclick = () => {
          capture();
          S.desvinc = true;
          draw();
        };
      const fpad = $('#f-pad');
      if (fpad)
        fpad.onclick = () => {
          capture();
          db.prefs.contaPad = { ...(db.prefs.contaPad || {}), [S.tipo === 'in' ? 'in' : 'out']: S.forma };
          save();
          toast(`Padrão para ${S.tipo === 'in' ? 'receitas' : 'despesas'} definido`);
          draw();
        };
      const fct = $('#f-ct');
      if (fct)
        fct.onchange = () => {
          capture();
          S.contrato = fct.value;
          const ct = (db.mei.contratos || []).find(x => x.id === fct.value);
          if (ct) {
            if (!String(S.val).trim() || !(num(S.val) > 0)) S.val = br(ct.valor);
            if (!S.desc.trim()) S.desc = ct.desc;
            S.cat = ctTipo(ct) === 'in' ? (ct.item && (db.mei.itens || []).some(i => i.id === ct.item) ? meiItemCat(ct.item) : 'mei_rec') : ct.cat || 'mei_desp';
          }
          draw();
        };
      const dsc = $('#f-desc');
      if (dsc)
        dsc.oninput = e => {
          const c = sugere(e.target.value),
            cat = CATS.find(x => x.id === c);
          if (cat && cat.tipo === want && !(card && card.corp && meiOn())) $('#f-cat').value = c;
        };
      ['f-val', 'f-data', 'f-nr', 'f-minha'].forEach(i => {
        const e = $('#' + i);
        if (e) e.oninput = prev;
      });
      ['f-venc', 'f-data', 'f-lanc'].forEach(i => {
        const e = $('#' + i),
          h = $('#f-dh');
        if (e && h)
          e.addEventListener('input', () => {
            capture();
            /* o pagamento acompanha o lançamento até você mudar a data de pagamento à mão */
            if (i === 'f-data') S.dauto = !S.data || S.data === S.lanc;
            if (i === 'f-lanc' && S.dauto && $('#f-data')) $('#f-data').value = S.data = S.lanc;
            h.textContent = dicaDatas();
          });
      });
      const pg = $('#f-pago');
      if (pg)
        pg.onchange = () => {
          capture();
          if (S.pago && (!S.data || S.dauto)) S.data = S.lanc || TODAY;
          draw();
        };
      const nn = $('#f-n');
      if (nn) nn.onchange = prev;
      const pc = $('#f-portador');
      document.querySelectorAll('[id^=pt-v]').forEach(e => (e.oninput = prev));
      const add = $('#pt-add');
      if (add)
        add.onclick = () => {
          capture();
          S.parts.push({ cat: 'outros', valor: '' });
          draw();
        };
      document.querySelectorAll('[data-pdel]').forEach(
        b =>
          (b.onclick = () => {
            capture();
            if (S.parts.length > 2) S.parts.splice(+b.dataset.pdel, 1);
            draw();
          })
      );
      const af = $('#an-file');
      if (af)
        af.onchange = e =>
          lerAnexo(e.target.files[0], a => {
            capture();
            S.anexo = a;
            draw();
          });
      const av = $('#an-ver');
      if (av) av.onclick = () => anexoSheet(S.anexo);
      const ad = $('#an-del');
      if (ad)
        ad.onclick = () => {
          capture();
          S.anexo = null;
          draw();
        };
      prev();
      const del = $('#f-del');
      if (del)
        del.onclick = () => {
          if (cp && pagoAlguma(cp)) return toast('Compra com parcelas já pagas não pode ser excluída');
          const snap = snapDb();
          db.tx = db.tx.filter(x => !t || x.id !== t.id);
          db.compras = db.compras.filter(x => !cp || x.id !== cp.id);
          save();
          closeSheet();
          render();
          toastUndo('Lançamento excluído', snap);
        };
      $('#f-ok').onclick = save1;
      const ct = $('#calc-t');
      if (ct)
        ct.onclick = () => {
          capture();
          S.calc = !S.calc;
          draw();
        };
      const cpad = $('#calc-pad');
      if (cpad)
        cpad.onclick = e => {
          const b = e.target.closest('button[data-k]');
          if (!b) return;
          const inp = $('#f-val'),
            k = b.dataset.k;
          if (k === 'C') inp.value = '';
          else if (k === '⌫') inp.value = inp.value.slice(0, -1);
          else if (k === '=') {
            const v = num(inp.value);
            if (isNaN(v)) return toast('Conta inválida');
            inp.value = String(v).replace('.', ',');
          } else inp.value += k;
          prev();
        };
      if (o.quick && !editing && !draw.done) {
        const v = $('#f-val');
        if (v) v.focus();
      }
      draw.done = true;
    };
    function prev() {
      capture();
      const v = num(S.val);
      const el = $('#prev');
      if (el) {
        const c = cardOf(S.forma.slice(2)),
          n = +S.n || 1;
        if (!c || !(v > 0))
          el.innerHTML = '<span class="muted">Informe o valor para ver em qual fatura a compra cai.</span>';
        else {
          const key = faturaFor(S.data || TODAY, c),
            st = cardStats(c),
            base = cp && cp.cartao === c.id ? cp.total : 0,
            disp = st.disp + base - v;
          el.innerHTML = `<b>${n}x de ${brl(v / n)}</b><br>1ª parcela na fatura de <b>${mesAno(key)}</b> · vence ${fmtD(vencDe(key, c))}${n > 1 ? `<br>Última parcela em ${mesAno(keyAdd(key, n - 1))}` : ''}<br><span class="${disp < 0 ? 'neg' : ''}">Limite disponível após a compra: <b>${brl(disp)}</b>${disp < 0 ? ' (acima do limite)' : ''}</span>`;
          el.innerHTML += cartImpacto(c, v, n, S.data || TODAY, cp && cp.cartao === c.id ? cp.id : null);
        }
      }
      const rp = $('#rprev');
      if (rp)
        rp.innerHTML =
          v > 0 && S.nr >= 2
            ? (() => {
                const m = String(S.minha || '').trim() ? num(S.minha) : v / S.nr,
                  ok = !isNaN(m) && m >= 0 && m <= v;
                return ok
                  ? `Sua parte: <b>${brl(m)}</b> · a receber dos outros: <b>${brl(v - m)}</b>`
                  : '<span class="neg">Sua parte precisa estar entre 0 e o valor total.</span>';
              })()
            : '';
      const pd = $('#pt-diff');
      if (pd) {
        const tot = S.parts.reduce((s, p) => s + (num(p.valor) || 0), 0),
          dif = Math.round((v - tot) * 100) / 100;
        pd.innerHTML =
          Math.abs(dif) < 0.01
            ? '<span class="pos">Soma confere com o valor total.</span>'
            : `<span class="neg">${dif > 0 ? 'Faltam' : 'Sobram'} ${brl(Math.abs(dif))} para fechar o valor total.</span>`;
      }
    }
    function save1() {
      capture();
      const v = num(S.val);
      if (S.tipo === 'ini') {
        const ac = accOf(S.forma.slice(2));
        if (!ac || !String(S.val).trim() || isNaN(v)) return toast('Informe o valor do saldo inicial');
        ac.inicial = v;
        save();
        closeSheet();
        render();
        return toast(`Saldo inicial de ${ac.nome} definido`);
      }
      if (!(v > 0)) return toast('Informe um valor');
      /* sem data de pagamento: vira conta a pagar (ou a receber) no vencimento; só mexe no saldo ao confirmar */
      if ((S.tipo === 'out' || S.tipo === 'in') && !S.forma.startsWith('c:') && !S.pago) {
        if (editing) return toast('Marque como pago para salvar as alterações');
        if (!S.desc.trim()) return toast('Informe a descrição');
        if (!S.venc) return toast('Informe o vencimento ou marque como pago');
        if ((S.modo && S.modo !== 'nao' && S.tipo === 'out') || S.rc.parc || S.rc.rep)
          return toast('Para dividir, parcelar ou repetir, marque como pago');
        const vk = S.venc.slice(0, 7),
          tg0 = parseTags(S.tags);
        db.recorr.push({
          id: 'r' + Date.now(),
          nome: S.desc.trim(),
          tipo: S.tipo,
          valor: v,
          dia: +S.venc.slice(8, 10),
          cat: S.cat,
          conta: S.forma.slice(2),
          inicio: vk,
          fim: vk,
          variavel: false,
          ...(S.lanc ? { lanc: S.lanc } : {}),
          ...(tg0.length ? { tags: tg0 } : {}),
          ...(S.quem ? { quem: S.quem } : {})
        });
        const dv = parseISO(S.venc);
        ym = { y: dv.y, m: dv.m };
        save();
        closeSheet();
        render();
        return toast(`${S.tipo === 'in' ? 'Conta a receber' : 'Conta a pagar'} salva para ${fmtD(S.venc)}`);
      }
      const data = S.data || (S.forma.startsWith('c:') ? '' : S.lanc) || TODAY;
      if (S.tipo === 'transf') {
        if (!S.de || !S.para || S.de === S.para) return toast('Escolha duas contas diferentes');
        const g = 'x' + Date.now(),
          A = accOf(S.de),
          B = accOf(S.para),
          d = `${A.nome} → ${B.nome}`;
        db.tx.push(
          { id: 't' + Date.now() + 'a', data, desc: d, valor: -v, cat: 'transf', conta: A.id, transf: g },
          { id: 't' + Date.now() + 'b', data, desc: d, valor: v, cat: 'transf', conta: B.id, transf: g }
        );
      } else {
        if (!S.desc.trim()) return toast('Informe a descrição');
        if (cp && pagoAlguma(cp)) return toast('Compra com parcelas já pagas não pode ser alterada');
        const ex = {};
        const tg = parseTags(S.tags);
        if (tg.length) ex.tags = tg;
        if (S.anexo) ex.anexo = S.anexo;
        if (S.quem) ex.quem = S.quem;
        if (!S.forma.startsWith('c:')) {
          if (S.venc) ex.venc = S.venc;
          if (S.lanc && S.lanc !== data) ex.lanc = S.lanc;
        }
        if (S.share === '1') ex.share = true;
        else if (S.share === '0') ex.share = false;
        if (src && src.reembolsado) ex.reembolsado = true;
        if (src)
          ['emp', 'cliente', 'nf', 'dasMes', 'retg', 'contrato'].forEach(k => {
            if (src[k] !== undefined) ex[k] = src[k];
          });
        if (S.tipo === 'out' && S.modo === 'rachar' && +S.nr >= 2) {
          ex.rachar = +S.nr;
          const mi = String(S.minha || '').trim() ? num(S.minha) : null;
          if (mi != null) {
            if (isNaN(mi) || mi < 0 || mi > v)
              return toast('Sua parte precisa estar entre 0 e o valor total');
            ex.minha = mi;
          }
        }
        if (S.tipo === 'out' && S.modo === 'parts') {
          const ps = S.parts.map(p => ({ cat: p.cat, valor: num(p.valor) || 0 })).filter(p => p.valor > 0),
            tot = ps.reduce((s, p) => s + p.valor, 0);
          if (ps.length < 2 || Math.abs(tot - v) >= 0.01)
            return toast('A soma das categorias precisa ser igual ao valor total');
          ex.parts = ps;
        }
        if (rcAtivo()) {
          const er = rcErro(S.rc);
          if (er) return toast(er);
        }
        const ctV = S.contrato ? (db.mei.contratos || []).find(x => x.id === S.contrato) : null;
        if (ctV && !S.forma.startsWith('c:')) {
          ex.contrato = ctV.id;
          if (ctV.cliente) ex.cliente = ctV.cliente;
          if (ctTipo(ctV) === 'out' && !(t && t.rec)) {
            const rr = (db.recorr || []).find(x => x.origem === 'contrato:' + ctV.id);
            if (rr) {
              ex.rec = rr.id;
              ex.recMes = data.slice(0, 7);
            }
          }
        } else delete ex.contrato;
        const tidNovo = t ? t.id : 't' + Date.now();
        db.mei.cobr.forEach(c => {
          if (t && c.txId === t.id && (!ctV || c.contrato !== ctV.id)) {
            c.status = 'aberta';
            delete c.txId;
          }
        });
        if (ctV && ctTipo(ctV) === 'in' && !S.forma.startsWith('c:')) {
          const cb =
            db.mei.cobr.find(c => c.txId === tidNovo) ||
            db.mei.cobr
              .filter(c => c.contrato === ctV.id && c.status === 'aberta')
              .sort((a, b) => (a.mes === data.slice(0, 7) ? -1 : 0) - (b.mes === data.slice(0, 7) ? -1 : 0) || a.venc.localeCompare(b.venc))[0];
          if (cb) {
            cb.status = 'recebida';
            cb.txId = tidNovo;
          }
        }
        db.tx = db.tx.filter(x => !t || x.id !== t.id);
        db.compras = db.compras.filter(x => !cp || x.id !== cp.id);
        if (S.forma.startsWith('c:')) {
          const c = {
            id: cp ? cp.id : 'p' + Date.now(),
            cartao: S.forma.slice(2),
            data,
            desc: S.desc.trim(),
            total: v,
            n: +S.n || 1,
            cat: S.cat,
            ...ex
          };
          if (S.portador) c.portador = S.portador;
          if (cp && cp.ant && c.n === cp.n) c.ant = cp.ant;
          if (cp && cp.estorno) c.estorno = true;
          db.compras.push(c);
        } else
          pushTx({
            id: t ? t.id : tidNovo,
            data,
            desc: S.desc.trim(),
            valor: S.tipo === 'in' ? v : -v,
            cat: S.cat,
            conta: S.forma.slice(2),
            ...(t
              ? ['conc', 'concDesc', 'concCat', 'comp', 'parc', 'recq'].reduce(
                  (m, k) => (t[k] ? { ...m, [k]: t[k] } : m),
                  {}
                )
              : {}),
            ...(t && t.rec ? { rec: t.rec, recMes: t.recMes } : {}),
            ...(t && t.divida ? { divida: t.divida, recMes: t.recMes } : {}),
            ...ex
          });
      }
      const dd = parseISO(data);
      ym = { y: dd.y, m: dd.m };
      save();
      closeSheet();
      render();
      toast(
        (editing
          ? 'Lançamento atualizado'
          : S.tipo === 'transf'
            ? 'Transferência realizada'
            : 'Lançamento salvo') +
          (rcFut
            ? ` · ${rcFut} parcela${rcFut > 1 ? 's futuras previstas' : ' futura prevista'}`
            : rcAtivo() && S.rc.rep
              ? ' · repete todo mês'
              : '')
      );
    }
    draw();
  }
  function anexoSheet(a) {
    if (!a) return;
    sheet(
      `<h3>Comprovante<button data-act="close">×</button></h3><p class="small muted">${esc(a.nome)}</p>${a.tipo.startsWith('image') ? `<img src="${a.dados}" alt="Comprovante" style="width:100%;border-radius:12px">` : '<div class="empty">Arquivo PDF anexado. Ele fica guardado com o lançamento e pode ser baixado no app instalado.</div>'}<div class="actions"><button class="btn" data-act="close">Fechar</button></div>`
    );
  }
  function antecipSheet(cid) {
    const c = db.compras.find(x => x.id === cid),
      card = c && cardOf(c.cartao);
    if (!card) return;
    const st = cardStats(card),
      ps = parcelasDe(c, card),
      fut = ps.filter(p => !paga(card, p.fat) && p.fat > st.atual);
    if (!fut.length) return toast('Não há parcelas futuras para antecipar');
    const estDesc = k => {
      const sel = fut.slice(-k),
        nom = -sum(sel),
        dsc = sel.reduce((s, p) => s + Cartao.descontoAntecipar(-p.valor, Math.max(1, (parseInt(p.fat) - parseInt(st.atual)) * 12 + (+p.fat.slice(5) - +st.atual.slice(5))), card.juros || 12), 0);
      return nom > 0 ? Math.round((dsc / nom) * 1000) / 10 : 0;
    };
    let tocou = false;
    sheet(`<h3>Antecipar parcelas<button data-act="close">×</button></h3><p class="muted small">${esc(c.desc)} · ${fut.length} parcela(s) futura(s). As parcelas escolhidas passam para a fatura atual (${mesAno(st.atual)}), normalmente com desconto de juros.</p>
    <div class="field"><label>Quantas parcelas antecipar (as últimas)</label><select id="an-k">${Array.from({ length: fut.length }, (_, i) => `<option value="${i + 1}" ${i + 1 === fut.length ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></div>
    <div class="field"><label>Desconto informado pelo banco (%)</label><input id="an-d" inputmode="decimal" value="${String(estDesc(fut.length)).replace('.', ',')}"><div class="small muted">Já preenchido com uma estimativa pelos juros do cartão (${String(card.juros || 12).replace('.', ',')}% a.m.). Use o desconto que o banco informar.</div></div><div class="prevbox" id="an-p"></div><div class="actions"><button class="btn gold" id="an-ok">Antecipar</button></div>`);
    const calc = () => {
      const k = +$('#an-k').value,
        dsc = num($('#an-d').value) || 0,
        sel = fut.slice(-k),
        nom = -sum(sel),
        novo = nom * (1 - dsc / 100);
      $('#an-p').innerHTML =
        `Valor das parcelas: <b>${brl(nom)}</b><br>Com desconto: <b>${brl(novo)}</b> na fatura de ${mesAno(st.atual)}<br><span class="pos">Economia: <b>${brl(nom - novo)}</b></span><br>Libera <b>${brl(nom)}</b> de limite quando a fatura for paga.`;
    };
    $('#an-k').onchange = () => {
      if (!tocou) $('#an-d').value = String(estDesc(+$('#an-k').value)).replace('.', ',');
      calc();
    };
    $('#an-d').oninput = () => {
      tocou = true;
      calc();
    };
    calc();
    $('#an-ok').onclick = () => {
      const k = +$('#an-k').value,
        dsc = Math.max(0, Math.min(90, num($('#an-d').value) || 0));
      c.ant = { de: c.n - k + 1, key: st.atual, desc: dsc, data: TODAY };
      save();
      closeSheet();
      render();
      toast('Parcelas antecipadas para a fatura atual');
    };
  }
  function estornoSheet(cid) {
    const c = db.compras.find(x => x.id === cid);
    if (!c) return;
    sheet(`<h3>Registrar estorno<button data-act="close">×</button></h3><p class="muted small">O valor estornado entra como crédito na fatura atual e libera limite. Ele reduz a despesa da categoria.</p>
    <div class="field"><label>Valor estornado</label><input class="amount" id="es-v" inputmode="decimal" value="${String(c.total).replace('.', ',')}"></div><div class="actions"><button class="btn" id="es-ok">Registrar estorno</button></div>`);
    $('#es-ok').onclick = () => {
      const v = num($('#es-v').value);
      if (!(v > 0)) return toast('Valor inválido');
      db.compras.push({
        id: 'p' + Date.now(),
        cartao: c.cartao,
        data: TODAY,
        desc: 'Estorno — ' + c.desc,
        total: -v,
        n: 1,
        cat: c.cat,
        estorno: true
      });
      save();
      closeSheet();
      render();
      toast('Estorno registrado');
    };
  }
  /* ---------- Rateio: pagar por todos e receber depois ---------- */
  const rachaSrc = id => {
    const t = db.tx.find(x => x.id === id);
    return t || db.compras.find(x => x.id === String(id).split('#')[0]) || null;
  };
  const rachaTotal = src => (src.total != null && src.cartao ? src.total : Math.abs(src.valor));
  const rachaFalta = src => Math.round((rachaTotal(src) - minhaParte(src, rachaTotal(src))) * 100) / 100;
  const rachaRecebido = src =>
    Math.round(db.tx.filter(x => x.reembDe === src.id).reduce((s, x) => s + x.valor, 0) * 100) / 100;
  const rachaResta = src =>
    src.reembolsado ? 0 : Math.max(0, Math.round((rachaFalta(src) - rachaRecebido(src)) * 100) / 100);
  const rachasPend = () => {
    const vistos = {},
      out = [];
    allTx()
      .filter(t => t.rachar > 1 && t.valor < 0 && !t.previsto)
      .forEach(t => {
        const src = rachaSrc(t.id);
        if (!src || vistos[src.id] || rachaResta(src) < 0.01) return;
        vistos[src.id] = 1;
        out.push({ src, data: t.data, resta: rachaResta(src) });
      });
    return out.sort((x, y) => y.data.localeCompare(x.data));
  };
  const pixLivres = () =>
    db.tx
      .filter(
        t =>
          t.valor > 0 &&
          !t.transf &&
          !t.reemb &&
          !t.fatura &&
          !t.invest &&
          !t.ret &&
          !t.retg &&
          !t.previsto &&
          !t.rec &&
          !t.divida
      )
      .sort((x, y) => y.data.localeCompare(x.data))
      .slice(0, 40);
  function vincula(tx, src) {
    tx.reemb = true;
    tx.cat = 'reemb';
    tx.reembDe = src.id;
    save();
  }
  function reembSheet(id) {
    const src = rachaSrc(id);
    if (!src) return;
    const falta = rachaFalta(src),
      rec = rachaRecebido(src),
      resta = rachaResta(src),
      livres = pixLivres();
    sheet(`<h3>Receber o rateio<button data-act="close">×</button></h3><p class="muted small">${esc(src.desc)}: você pagou ${brl(rachaTotal(src))} e a sua parte é ${brl(minhaParte(src, rachaTotal(src)))}${src.minha == null ? ` (dividido por ${src.rachar})` : ''}. As outras pessoas devem ${brl(falta)}${rec > 0 ? ` · já recebido ${brl(rec)}` : ''} · <b>falta ${brl(resta)}</b>. O que elas devolvem entra na conta mas não conta como receita.</p>
    ${livres.length ? `<div class="field"><label>Esse Pix já está nos seus lançamentos?</label><select id="rb-pix"><option value="">Não, registrar um novo recebimento</option>${livres.map(x => `<option value="${x.id}">${fmtD(x.data)} · ${esc(x.desc)} · ${brl(x.valor)}</option>`).join('')}</select></div>` : ''}
    <div id="rb-novo"><div class="field"><label>Valor recebido</label><input class="amount" id="rb-v" inputmode="decimal" value="${String(resta || falta).replace('.', ',')}"></div><div class="field"><label>Quem pagou (opcional)</label><input id="rb-q" placeholder="Ex.: João"></div><div class="field"><label>Conta que recebeu</label><select id="rb-c">${accOpts(src.conta || db.accounts[0].id)}</select></div><div class="field"><label>Data</label><input type="date" id="rb-d" value="${TODAY}"></div></div>
    <div class="actions"><button class="btn" id="rb-ok">Registrar</button></div>${resta >= 0.01 ? '<button class="btn ghost" id="rb-fim" style="width:100%;margin-top:8px">Não vou receber o restante (assumir o que falta)</button>' : ''}`);
    const fim = $('#rb-fim');
    if (fim)
      fim.onclick = () => {
        src.minha = r2(rachaTotal(src) - rec);
        save();
        closeSheet();
        render();
        toast('Rateio encerrado: o restante ficou como gasto seu');
      };
    const pix = $('#rb-pix');
    if (pix) pix.onchange = () => ($('#rb-novo').hidden = !!pix.value);
    $('#rb-ok').onclick = () => {
      if (pix && pix.value) {
        const x = db.tx.find(q => q.id === pix.value);
        if (!x) return;
        vincula(x, src);
      } else {
        const v = num($('#rb-v').value);
        if (!(v > 0)) return toast('Valor inválido');
        const q = $('#rb-q').value.trim();
        db.tx.push({
          id: 't' + Date.now(),
          data: $('#rb-d').value || TODAY,
          desc: 'Reembolso' + (q ? ' de ' + q : '') + ': ' + src.desc,
          valor: v,
          cat: 'reemb',
          conta: $('#rb-c').value,
          reemb: true,
          reembDe: src.id
        });
      }
      save();
      closeSheet();
      render();
      toast(rachaResta(src) < 0.01 ? 'Rateio quitado' : `Registrado · falta ${brl(rachaResta(src))}`);
    };
  }
  ACT.reembvinc = (b, d) => {
    const x = db.tx.find(q => q.id === d.id),
      pend = rachasPend();
    if (!x) return;
    if (!pend.length) return toast('Nenhum rateio pendente. Marque uma despesa como dividida primeiro');
    sheet(`<h3>Esse Pix é de um rateio<button data-act="close">×</button></h3><p class="muted small">${esc(x.desc)} · ${brl(x.valor)} em ${fmtD(x.data)}. Escolha a despesa que ele reembolsa: deixa de contar como receita.</p>
    <div class="mlist">${pend.map(p => `<button class="mrow" data-rv="${p.src.id}"><b>${esc(p.src.desc)}</b><span class="small muted">${fmtD(p.data)} · falta ${brl(p.resta)}</span></button>`).join('')}</div>`);
    document.querySelectorAll('[data-rv]').forEach(
      bt =>
        (bt.onclick = () => {
          const src = rachaSrc(bt.dataset.rv);
          if (!src) return;
          vincula(x, src);
          closeSheet();
          render();
          toast(rachaResta(src) < 0.01 ? 'Rateio quitado' : `Vinculado · falta ${brl(rachaResta(src))}`);
        })
    );
  };
  function payFatSheet(cid, key) {
    const c = cardOf(cid),
      fi = faturaInfo(c, key),
      i = (c.juros || 12) / 100;
    sheet(`<h3>Pagar fatura<button data-act="close">×</button></h3><p class="muted">${esc(c.nome)} · competência ${mesAno(key)} · vence ${fmtD(fi.venc)}</p>
    <div class="field"><label>Total da fatura</label><div class="numbig" style="font-size:1.35rem">${brl(fi.total)}</div></div>
    <div class="field"><label>Valor a pagar</label><input class="amount" id="pf-v" inputmode="decimal" value="${String(fi.total).replace('.', ',')}"></div><div class="prevbox" id="pf-sim" hidden></div>
    <div class="field"><label>Pagar com</label><select id="pf-conta">${accOpts(c.conta)}</select><div class="small" id="pf-hint" style="margin-top:4px"></div></div><div class="field"><label>Data do pagamento</label><input type="date" id="pf-data" value="${TODAY}"></div>
    <div class="actions"><button class="btn gold" id="pf-ok">Confirmar pagamento</button></div>`);
    const sim = () => {
      const v = num($('#pf-v').value),
        el = $('#pf-sim'),
        rest = fi.total - (v || 0);
      if (!(v > 0) || rest <= 0.009) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      const pmt = n => (rest * i) / (1 - Math.pow(1 + i, -n));
      el.innerHTML = `<b>Pagamento parcial: ${brl(rest)} ficam em aberto.</b><br>Rotativo (${c.juros || 12}% a.m.): vira <b>${brl(rest * (1 + i))}</b> na próxima fatura (juros de ${brl(rest * i)}).<br>Parcelando o restante com a mesma taxa: 3x de <b>${brl(pmt(3))}</b> · 6x de <b>${brl(pmt(6))}</b> · 12x de <b>${brl(pmt(12))}</b>.<br><span class="muted">Estimativa com a taxa informada no cartão. Confirme as condições no seu banco.</span>`;
    };
    const hint = () => {
      const v = num($('#pf-v').value) || 0,
        a = accOf($('#pf-conta').value),
        el = $('#pf-hint');
      if (!a || !(v > 0)) {
        el.innerHTML = '';
        return;
      }
      const s = saldo(a);
      if (s >= v) {
        el.innerHTML = `<span class="pos">Saldo de ${brl(s)}: cobre o pagamento e sobram ${brl(s - v)}.</span>`;
        return;
      }
      const alt = db.accounts.filter(x => x.id !== a.id && x.tipo !== 'beneficio' && x.tipo !== 'investimento' && saldo(x) >= v).sort((x, y) => saldo(y) - saldo(x))[0];
      el.innerHTML = `<span class="neg">Saldo de ${brl(s)}: não cobre ${brl(v)}.</span>${alt ? ` Sugestão: <a href="#" id="pf-alt">${esc(alt.nome)}</a> (saldo ${brl(saldo(alt))}).` : ' Transfira dinheiro para a conta antes do vencimento.'}`;
      if (alt)
        $('#pf-alt').onclick = e => {
          e.preventDefault();
          $('#pf-conta').value = alt.id;
          hint();
        };
    };
    $('#pf-v').oninput = () => {
      sim();
      hint();
    };
    $('#pf-conta').onchange = hint;
    sim();
    hint();
    $('#pf-ok').onclick = () => {
      const v = num($('#pf-v').value);
      if (!(v > 0) || v > fi.total + 0.009) return toast('Informe um valor válido, até o total da fatura');
      const conta = $('#pf-conta').value,
        data = $('#pf-data').value || TODAY,
        id = 'tf' + Date.now(),
        rest = Math.round((fi.total - v) * 100) / 100;
      db.tx.push({
        id,
        data,
        desc: `Fatura ${c.nome} ${mesAno(key)}${rest > 0 ? ' (parcial)' : ''}`,
        valor: -v,
        cat: 'fatura',
        conta,
        fatura: { cartao: c.id, key }
      });
      const pg = { paga: true, em: data, conta, txId: id };
      if (rest > 0.009) {
        const rid = 'p' + Date.now();
        db.compras.push({
          id: rid,
          cartao: c.id,
          data,
          desc: `Saldo rotativo ${mesAno(key)}`,
          total: Math.round(rest * (1 + i) * 100) / 100,
          n: 1,
          cat: 'outros',
          tags: ['rotativo'],
          fat: keyAdd(key, 1)
        });
        pg.parcial = true;
        pg.restante = rest;
        pg.rotId = rid;
      }
      db.faturas[c.id + '|' + key] = pg;
      save();
      closeSheet();
      render();
      toast(
        rest > 0.009
          ? 'Pagamento parcial registrado; o restante foi para a próxima fatura'
          : 'Fatura paga e limite liberado'
      );
    };
  }
  function unpay(cid, key) {
    const pg = db.faturas[cid + '|' + key];
    if (!pg) return;
    db.tx = db.tx.filter(x => x.id !== pg.txId);
    if (pg.rotId) db.compras = db.compras.filter(x => x.id !== pg.rotId);
    delete db.faturas[cid + '|' + key];
    save();
  }
  /* ---------- Gestão avançada do cartão ---------- */
  const PRO_CARTAO =
    'Cartão avançado: teto de gasto por fatura, conferência da fatura com o extrato do banco e comparação entre pagar o mínimo e parcelar.';
  const r2c = v => Math.round(v * 100) / 100;
  /** Total por fatura ('AAAA-MM'): só o que ainda não foi pago (ou tudo, com `todas`). `ignora` tira uma compra (edição). */
  function cartTotais(c, ignora, todas) {
    const o = {};
    cardParcelas(c).forEach(p => {
      if (ignora && p.cid === ignora) return;
      if (!todas && paga(c, p.fat)) return;
      o[p.fat] = (o[p.fat] || 0) - p.valor;
    });
    Object.keys(o).forEach(k => (o[k] = r2c(o[k])));
    return o;
  }
  /** O que uma compra faz com o limite e as faturas: usado ao lançar e no simulador. */
  function cartImpacto(c, v, n, data, ignora, semLimite) {
    const tot = cartTotais(c, ignora),
      usado = Object.values(tot).reduce((s, x) => s + x, 0),
      teto = isPro() && c.teto > 0 ? c.teto : 0,
      s = Cartao.simula({ valor: v, n, card: c, hoje: data || TODAY, totais: tot, usado, limite: c.limite, teto }),
      media = Cartao.mediaFaturas(cartTotais(c, ignora, true), s.rows[0].key),
      msgs = [];
    if (semLimite) {
    } else if (s.estoura) msgs.push(['neg', `Passa do limite do cartão em ${brl(-s.dispDepois)}.`]);
    else if (c.limite && s.usadoDepois / c.limite > 0.85)
      msgs.push(['warn', `Deixa só ${brl(s.dispDepois)} de limite (${Math.round((s.usadoDepois / c.limite) * 100)}% usado).`]);
    if (s.acimaTeto) {
      const r = s.rows.find(x => x.acimaTeto);
      msgs.push(['neg', `A fatura de ${mesAno(r.key)} vai a ${brl(r.depois)}, acima do teto de ${brl(teto)}.`]);
    }
    const r0 = s.rows[0];
    if (media > 0 && r0.depois > media * 1.25 && r0.depois - media >= 100)
      msgs.push(['warn', `A fatura de ${mesAno(r0.key)} fica ${Math.round((r0.depois / media - 1) * 100)}% acima da sua média (${brl(media)}).`]);
    return msgs.length ? `<div class="cart-alerta">${msgs.map(([k, t]) => `<div class="${k}">⚠ ${t}</div>`).join('')}</div>` : '';
  }
  function simSheet(cid) {
    if (!db.cards.length) return toast('Cadastre um cartão primeiro');
    sheet(`<h3>Posso parcelar?<button data-act="close">×</button></h3><p class="small muted" style="margin:0 0 10px">Veja o efeito da compra nas próximas faturas, no limite e no orçamento antes de fazer.</p>
    <div class="field"><label>Cartão</label><select id="sm-c">${opts(db.cards.map(c => [c.id, `${c.nome} ••${c.final}`]), cid || db.cards[0].id)}</select></div>
    <div class="two"><div class="field"><label>Valor total</label><input class="amount" id="sm-v" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Parcelas</label><select id="sm-n">${opts([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 24].map(n => [n, n + 'x']), 1)}</select></div></div>
    <div class="field"><label>Categoria (para checar o orçamento)</label><select id="sm-k">${catOpts('out', 'compras')}</select></div><div class="prevbox" id="sm-r"></div>`);
    const draw = () => {
      const c = cardOf($('#sm-c').value),
        v = num($('#sm-v').value),
        n = +$('#sm-n').value,
        el = $('#sm-r');
      if (!c || !(v > 0)) {
        el.innerHTML = '<span class="muted">Informe o valor para simular.</span>';
        return;
      }
      const tot = cartTotais(c),
        usado = Object.values(tot).reduce((s, x) => s + x, 0),
        teto = isPro() && c.teto > 0 ? c.teto : 0,
        s = Cartao.simula({ valor: v, n, card: c, hoje: TODAY, totais: tot, usado, limite: c.limite, teto }),
        mx = Math.max(...s.rows.map(r => r.depois), 1),
        md = Cartao.melhorDia(c, TODAY),
        key = curKey(),
        cat = $('#sm-k').value,
        L = orcLim(cat, key),
        gp = gastosPorCat(allTx().filter(t => compKey(t) === key))[cat] || 0,
        veredito = s.estoura ? ['neg', 'Não cabe no limite'] : s.acimaTeto ? ['neg', 'Passa do teto da fatura'] : s.dispDepois / c.limite < 0.15 ? ['warn', 'Cabe, mas aperta o limite'] : ['pos', 'Cabe no limite'];
      el.innerHTML = `<b class="${veredito[0]}">${veredito[1]}</b><br>${n}x de <b>${brl(s.parcela)}</b>${n > 1 ? ` · total ${brl(v)}` : ''}<br>Limite depois: <b class="${s.dispDepois < 0 ? 'neg' : ''}">${brl(s.dispDepois)}</b> de ${brl(c.limite)}
      ${L > 0 && !db.prefs.orcOff ? `<br>Orçamento de ${esc(catOf(cat).nome)} este mês: ${brl(gp)} de ${brl(L)} → <b class="${gp + v / n > L ? 'neg' : ''}">${brl(gp + v / n)}</b>` : ''}
      <div style="margin-top:8px">${s.rows
        .slice(0, 12)
        .map(
          r =>
            `<div class="mini fwide" title="Já previsto ${brl(r.antes)} + parcela ${brl(r.parcela)}"><span>${mesAno(r.key)}</span><div class="bar"><i class="${r.acimaTeto ? 'over' : ''}" style="width:${(r.depois / mx) * 100}%"></i></div><em>${brl(r.depois)}</em></div>`
        )
        .join('')}${s.rows.length > 12 ? `<div class="small muted">…e mais ${s.rows.length - 12} faturas.</div>` : ''}</div>
      ${md.fechaEm >= 0 && md.fechaEm <= 10 ? `<div class="small" style="margin-top:8px">Dica: este cartão fecha em ${md.fechaEm === 0 ? 'hoje' : md.fechaEm + ' dia' + (md.fechaEm > 1 ? 's' : '')}. Comprando depois do fechamento, a 1ª parcela só vence em ${fmtD(vencDe(keyAdd(md.fatura, 1), c))}.</div>` : ''}${cartImpacto(c, v, n, TODAY, null, true)}`;
    };
    ['sm-c', 'sm-n', 'sm-k'].forEach(i => ($(i.startsWith('#') ? i : '#' + i).onchange = draw));
    $('#sm-v').oninput = draw;
    draw();
  }
  function assSheet() {
    const l = [];
    db.cards.forEach(c =>
      Cartao.assinaturas(
        db.compras.filter(x => x.cartao === c.id),
        curKey()
      ).forEach(a => l.push({ ...a, card: c }))
    );
    l.sort((a, b) => b.valor - a.valor);
    const mes = l.reduce((s, a) => s + a.valor, 0);
    sheet(`<h3>Assinaturas no cartão<button data-act="close">×</button></h3>${
      l.length
        ? `<p class="small muted" style="margin:0 0 8px">Cobranças parecidas que se repetem todo mês. Cancele o que não usa mais.</p><div class="numbig" style="font-size:1.35rem">${brl(mes)}<small style="font-size:.8rem"> por mês · ${brl(mes * 12)} por ano</small></div>${l
            .map(
              a =>
                `<div class="mini" style="margin-top:8px"><span><b>${esc(a.nome)}</b><br><small class="muted">${esc(a.card.nome)} · há ${a.meses} meses${a.subiu ? ` · <b class="neg">subiu ${a.subiu}%</b>` : ''}</small></span><em>${brl(a.valor)}</em></div>`
            )
            .join('')}`
        : '<p class="muted">Não encontrei cobranças mensais repetidas nos seus cartões. O app procura valores parecidos em 3 meses seguidos.</p>'
    }`);
  }
  function opcFaturaSheet(cid, key) {
    const c = cardOf(cid),
      fi = faturaInfo(c, key),
      o = Cartao.opcoesFatura(fi.total, c.juros || 12),
      base = o.find(x => x.id === 'total').pago;
    sheet(`<h3>Pagar tudo, o mínimo ou parcelar?<button data-act="close">×</button></h3><p class="muted small">${esc(c.nome)} · fatura ${mesAno(key)} de <b>${brl(fi.total)}</b>. Estimativa com os juros do cartão (${String(c.juros || 12).replace('.', ',')}% ao mês); o banco pode cobrar IOF e multa a mais.</p>${o
      .map(
        x =>
          `<div class="card" style="padding:10px 12px;margin:8px 0"><b>${esc(x.nome)}</b><div class="small">${x.parcela && x.id !== 'total' ? `${x.meses}x de <b>${brl(x.parcela)}</b> · ` : ''}você paga <b>${brl(x.pago)}</b> no total${x.jurosTotal > 0 ? ` · <span class="neg">${brl(x.jurosTotal)} só de juros</span>` : ''}${x.id === 'minimo' ? `<br><span class="muted">${x.emAberto > 0 ? 'Ainda sobram ' + brl(x.emAberto) + ' depois de 36 meses' : 'Termina em ' + x.meses + ' meses'}</span>` : ''}</div></div>`
      )
      .join('')}<p class="small muted">Pagar o valor total evita juros. Se não der, parcelar costuma custar bem menos do que ficar no rotativo.</p>`);
  }
  async function lerLinhasExtrato(file) {
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf')
      return Extrato.parsePDFLines(await pdfLinhas(await file.arrayBuffer())).linhas;
    return Extrato.parseExtrato(Extrato.decode(await file.arrayBuffer())).linhas;
  }
  function confFaturaSheet(cid, key) {
    const c = cardOf(cid),
      fi = faturaInfo(c, key);
    sheet(`<h3>Conferir fatura<button data-act="close">×</button></h3><p class="small muted">${esc(c.nome)} · ${mesAno(key)} · ${brl(fi.total)} no app. Envie a fatura do banco (PDF, OFX ou CSV): o app aponta o que falta, o que sobra e o que tem valor diferente. O arquivo não sai do seu aparelho.</p><div class="field"><input type="file" id="cf-f" accept=".ofx,.qfx,.csv,.txt,.pdf,text/csv,application/pdf"></div><div id="cf-r"></div>`);
    $('#cf-f').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      const el = $('#cf-r');
      el.innerHTML = '<p class="muted small">Lendo…</p>';
      try {
        let ls = (await lerLinhasExtrato(f)).filter(l => !PAG_RE.test(impNorm(l.desc)) && l.valor);
        const neg = ls.filter(l => l.valor < 0).length;
        ls = ls.filter(l => (neg >= ls.length / 2 ? l.valor < 0 : l.valor > 0)); // o sinal mais comum são as compras; o outro são créditos
        if (!ls.length) {
          el.innerHTML = '<p class="neg small">Não reconheci compras neste arquivo.</p>';
          return;
        }
        const ext = ls.map(l => ({ data: l.data, desc: l.desc, valor: Math.abs(l.valor) })),
          ap = fi.parcelas.filter(p => p.valor < 0).map(p => ({ id: p.id, data: p.data, desc: p.desc, valor: -p.valor })),
          r = Cartao.conferir(ext, ap),
          lin = (x, extra) => `<div class="mini"><span>${fmtD(x.data)} · ${esc(x.desc)}</span><em>${brl(x.valor)}${extra || ''}</em></div>`;
        el.innerHTML = `<div class="prevbox"><b>Banco ${brl(r.somaE)} · App ${brl(r.somaA)}</b><br>${Math.abs(r.dif) < 0.01 ? '<span class="pos">Os totais conferem.</span>' : `<span class="neg">Diferença de ${brl(Math.abs(r.dif))} ${r.dif > 0 ? 'a mais no banco' : 'a mais no app'}.</span>`}<br>${r.ok.length} compra${r.ok.length === 1 ? ' confere' : 's conferem'}.</div>
        ${r.soExt.length ? `<h4 style="margin:12px 0 4px">Só no banco (faltam no app) · ${r.soExt.length}</h4>${r.soExt.map(x => lin(x)).join('')}<button class="btn gold" id="cf-add" style="width:100%;margin-top:8px">${r.soExt.length === 1 ? 'Lançar a compra que falta' : 'Lançar as ' + r.soExt.length + ' que faltam'}</button>` : ''}
        ${r.difer.length ? `<h4 style="margin:12px 0 4px">Valor diferente · ${r.difer.length}</h4>${r.difer.map(x => lin(x.e, ` <small class="neg">(app ${brl(x.a.valor)})</small>`)).join('')}` : ''}
        ${r.soApp.length ? `<h4 style="margin:12px 0 4px">Só no app (não aparecem no banco) · ${r.soApp.length}</h4>${r.soApp.map(x => lin(x)).join('')}<p class="small muted">Podem ser de outra fatura, lançamentos duplicados ou compras que o banco ainda não processou.</p>` : ''}`;
        const add = $('#cf-add');
        if (add)
          add.onclick = () => {
            r.soExt.forEach((x, i) =>
              db.compras.push({ id: 'p' + Date.now() + i, cartao: c.id, data: x.data, desc: x.desc, total: x.valor, n: 1, cat: sugere(x.desc) || 'outros', fat: key })
            );
            save();
            closeSheet();
            render();
            toast(`${r.soExt.length} compra${r.soExt.length > 1 ? 's lançadas' : ' lançada'} na fatura de ${mesAno(key)}`);
          };
      } catch (x) {
        el.innerHTML = '<p class="neg small">Não consegui ler este arquivo.</p>';
      }
    };
  }
  const recompensaTxt = (c, total) => {
    const p = c.pontos;
    if (!p || !(p.taxa > 0)) return '';
    return p.tipo === 'cashback'
      ? `Cashback estimado nesta fatura: <b>${brl((total * p.taxa) / 100)}</b> (${String(p.taxa).replace('.', ',')}%)`
      : `Pontos estimados nesta fatura: <b>${Math.round(total * p.taxa).toLocaleString('pt-BR')}</b>`;
  };
  /** Cartão aberto: melhor dia, teto, custos do ano, recompensa e atalhos das ferramentas. */
  function cartGestaoHtml(c, st) {
    const md = Cartao.melhorDia(c, TODAY),
      fa = faturaInfo(c, st.atual),
      pro = isPro(),
      ano = String(today.getFullYear()),
      jur = db.compras
        .filter(x => x.cartao === c.id && (x.tags || []).includes('rotativo') && x.data.slice(0, 4) === ano)
        .reduce((s, x) => s + (x.total * ((c.juros || 12) / 100)) / (1 + (c.juros || 12) / 100), 0),
      anu = c.anuidade ? c.anuidade.valor : 0,
      pct = c.teto > 0 ? Math.round((fa.total / c.teto) * 100) : 0,
      aberta = fa.status !== 'paga' && fa.total > 0 && fa.status !== 'futura',
      tetoHtml = pro
        ? c.teto > 0
          ? `<div style="margin:8px 0"><div class="small">Teto da fatura ${mesAno(st.atual)}: <b>${brl(fa.total)}</b> de ${brl(c.teto)} <b class="${pct >= 100 ? 'neg' : ''}">(${pct}%)</b></div><div class="bar"><i class="${pct >= 100 ? 'over' : pct >= 85 ? 'warn' : ''}" style="width:${Math.min(100, pct)}%"></i></div></div>`
          : '<div class="small muted" style="margin:8px 0">Defina um teto por fatura em Editar para acompanhar o ritmo aqui.</div>'
        : '<div class="small muted" style="margin:8px 0">Teto de gasto por fatura <small class="pro">PRO</small></div>',
      rw = recompensaTxt(c, fa.total);
    return `<div class="card"><h3>Gestão do cartão</h3>
    <div class="small">Melhor dia de compra: <b>dia ${md.dia}</b>, logo depois do fechamento. Uma compra de hoje entra na fatura de ${mesAno(md.fatura)} e vence em ${fmtD(md.vence)} (${md.prazoHoje} dia${md.prazoHoje === 1 ? '' : 's'}).</div>
    ${tetoHtml}${rw ? `<div class="small">${rw}</div>` : ''}
    ${anu > 0 || jur > 0 ? `<div class="small muted" style="margin-top:6px">Custo em ${ano}: anuidade ${brl(anu)}${jur > 0 ? ` + juros do rotativo ${brl(jur)}` : ''}</div>` : ''}
    <div class="two" style="margin-top:12px"><button class="btn ghost sm" data-act="simcartao" data-id="${c.id}">Posso parcelar?</button><button class="btn ghost sm" data-act="asscartao">Assinaturas</button></div>
    <div class="two" style="margin-top:8px"><button class="btn ghost sm" data-act="conffat" data-id="${c.id}" data-k="${fk}">Conferir fatura ${pro ? '' : '· PRO'}</button><button class="btn ghost sm" data-act="opcfat" data-id="${c.id}" data-k="${fk}" ${aberta || faturaInfo(c, fk).total > 0 ? '' : 'disabled'}>Mínimo ou parcelar? ${pro ? '' : '· PRO'}</button></div></div>`;
  }
  /** Tela de cartões: compromisso com parcelas, próximas faturas somadas, melhor cartão e atalhos. */
  function cartVisaoHtml() {
    if (!db.cards.length) return '';
    const mp = {},
      par = {};
    let compr = 0,
      ultimo = '';
    const itens = {};
    db.cards.forEach(c => {
      const at = faturaFor(TODAY, c);
      for (let k = 0; k < 7; k++) {
        const key = keyAdd(at, k);
        if (paga(c, key)) continue;
        const v = vencDe(key, c).slice(0, 7),
          ps = cardParcelas(c).filter(p => p.fat === key);
        mp[v] = (mp[v] || 0) - sum(ps);
        ps.filter(p => p.n > 1 && !p.sintetico).forEach(p => (par[v] = (par[v] || 0) - p.valor));
      }
      cardParcelas(c).forEach(p => {
        if (p.n > 1 && !p.sintetico && !paga(c, p.fat) && p.fat >= at) {
          compr += -p.valor;
          if (p.fat > ultimo) ultimo = p.fat;
          (itens[c.id] = itens[c.id] || []).push({ fat: vencDe(p.fat, c).slice(0, 7), v: -p.valor });
        }
      });
    });
    const meses = Object.keys(mp).sort().slice(0, 6),
      todosItens = Object.values(itens).flat(),
      mapa = meses.length ? Cartao.mapaParcelas(todosItens, meses[0], meses.length) : [],
      mx = Math.max(...meses.map(m => mp[m]), 1),
      best = Cartao.melhorCartao(db.cards, TODAY)[0];
    return `<div class="card"><h3>Próximas faturas <small>todos os cartões</small></h3>
    ${compr > 0 ? `<div class="small" style="margin-bottom:8px"><b>${brl(compr)}</b> já comprometidos em parcelas, até ${mesAno(ultimo)}.</div>` : ''}
    ${meses.map((m, i) => `<div class="mini fwide"><span>${mesAno(m)}</span><div class="bar"><i style="width:${(mp[m] / mx) * 100}%"></i></div><em>${brl(mp[m])}</em></div>${par[m] > 0 ? `<div class="small muted" style="margin:-4px 0 6px 2px">parcelas: ${brl(par[m])}${mapa[i] && mapa[i].libera > 0 ? ` · <b class="pos">libera ${brl(mapa[i].libera)} em relação ao mês anterior</b>` : ''}</div>` : ''}`).join('')}
    <div class="small" style="margin-top:8px">${db.cards.length > 1 ? `Para comprar hoje, o <b>${esc(best.card.nome)}</b> dá mais prazo: vence em ${fmtD(best.vence)} (${best.prazoHoje} dias).` : `Melhor dia de compra no ${esc(best.card.nome)}: dia <b>${best.dia}</b>, logo depois do fechamento.`}</div>
    <div class="two" style="margin-top:12px"><button class="btn ghost sm" data-act="simcartao">Posso parcelar?</button><button class="btn ghost sm" data-act="asscartao">Assinaturas</button></div></div>`;
  }
  ACT.simcartao = (b, d) => simSheet(d && d.id);
  ACT.asscartao = () => assSheet();
  ACT.opcfat = (b, d) => (isPro() ? opcFaturaSheet(d.id, d.k) : proSheet('Pagar tudo, o mínimo ou parcelar?', PRO_CARTAO));
  ACT.conffat = (b, d) => (isPro() ? confFaturaSheet(d.id, d.k) : proSheet('Conferir fatura', PRO_CARTAO));
  ACT.cartpro = () => proSheet('Cartão avançado', PRO_CARTAO);
  function cardSheet(id) {
    const c = id ? cardOf(id) : null;
    let cor = c ? c.cor : COLORS[(db.cards.length + 3) % COLORS.length];
    const dias = Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]);
    sheet(`<h3>${c ? 'Editar cartão' : 'Novo cartão de crédito'}<button data-act="close">×</button></h3>
    <div class="field"><label>Apelido do cartão</label><input id="k-nome" placeholder="Ex.: Platinum" value="${c ? esc(c.nome) : ''}"></div>
    <div class="field"><label>Banco emissor</label>${bankPicker('k', c ? c.banco : '')}</div>
    <div class="two"><div class="field"><label>Bandeira</label><select id="k-band">${opts(
      ['Visa', 'Mastercard', 'Elo', 'Amex', 'Hipercard', 'Outra'].map(x => [x, x]),
      c ? c.bandeira : 'Visa'
    )}</select></div>
    <div class="field"><label>Final (4 dígitos)</label><input id="k-final" inputmode="numeric" maxlength="4" placeholder="0000" value="${c ? esc(c.final) : ''}"></div></div>
    <div class="field"><label>Limite de crédito</label><input class="amount" id="k-lim" inputmode="decimal" placeholder="0,00" value="${c ? String(c.limite).replace('.', ',') : ''}"></div>
    <div class="two"><div class="field"><label>Fechamento da fatura</label><select id="k-fecha">${opts(dias, c ? c.fecha : 20)}</select></div><div class="field"><label>Vencimento</label><select id="k-vence">${opts(dias, c ? c.vence : 27)}</select></div></div>
    <p class="small muted" style="margin:-4px 0 12px">Compras até o dia de fechamento entram na fatura daquele mês. Depois dele, vão para a fatura seguinte.</p>
    <div class="field"><label>Conta que paga a fatura</label><select id="k-conta">${accOpts(c ? c.conta : (db.accounts[0] || {}).id)}</select></div>
    ${db.prefs.familia ? `<div class="field"><label>Titular</label><select id="k-dono">${opts([...db.pessoas.map(p => [p.id, p.nome]), ['comum', 'Compartilhado']], c ? c.dono : 'p1')}</select></div>` : ''}
    <div class="two"><div class="field"><label>Anuidade (valor por ano)</label><input id="k-anu" inputmode="decimal" placeholder="0,00" value="${c && c.anuidade ? String(c.anuidade.valor).replace('.', ',') : ''}"></div><div class="field"><label>Anuidade começa em</label><input type="month" id="k-anud" value="${c && c.anuidade ? c.anuidade.desde : curKey()}"></div></div>
    <div class="field"><label>Juros do rotativo (% ao mês)</label><input id="k-juros" inputmode="decimal" value="${c ? String(c.juros || 12).replace('.', ',') : '12'}"></div>
    <div class="field"><label>Teto de gasto por fatura (opcional)${isPro() ? '' : ' <small class="pro">PRO</small>'}</label><input id="k-teto" inputmode="decimal" placeholder="0,00" ${isPro() ? '' : 'disabled'} value="${c && c.teto > 0 ? String(c.teto).replace('.', ',') : ''}"></div>
    <div class="two"><div class="field"><label>Recompensa do cartão</label><select id="k-rw">${opts([['', 'Nenhuma'], ['cashback', 'Cashback (%)'], ['pontos', 'Pontos por R$ 1']], c && c.pontos ? c.pontos.tipo : '')}</select></div><div class="field"><label>Taxa</label><input id="k-rwt" inputmode="decimal" placeholder="Ex.: 1,5" value="${c && c.pontos && c.pontos.taxa ? String(c.pontos.taxa).replace('.', ',') : ''}"></div></div>
    <div class="field"><label>Cartões adicionais (um por linha: nome;final)</label><textarea id="k-ad" placeholder="Ex.: Maria;7710">${c ? (c.adicionais || []).map(a => `${esc(a.nome)};${esc(a.final)}`).join('\n') : ''}</textarea></div>
    ${
      meiOn() || (c && c.corp)
        ? `<div class="field"><label>Uso do cartão</label><select id="k-corp">${opts(
            [
              ['0', 'Pessoal'],
              ['1', 'Corporativo (MEI)']
            ],
            c && c.corp ? '1' : '0'
          )}</select><div class="small muted">No cartão corporativo, as compras entram como despesas do MEI e saem do seu orçamento pessoal.</div></div>`
        : ''
    }
    <div class="field"><label>Cor do cartão</label>${swatches(cor)}</div>
    <div class="actions">${c ? '<button class="btn danger" id="k-del">Excluir</button>' : ''}<button class="btn" id="k-ok">Salvar</button></div>`);
    wireSw(x => (cor = x));
    wireBank('k', b => {
      if (b) {
        cor = b.bg === '#FCF800' ? '#c97a1e' : b.bg;
        document.querySelectorAll('.swc-b').forEach(x => x.classList.remove('on'));
      }
    });
    if (c)
      $('#k-del').onclick = () => {
        if (db.compras.some(x => x.cartao === c.id)) return toast('Cartão com compras não pode ser excluído');
        db.cards = db.cards.filter(x => x.id !== c.id);
        det = null;
        save();
        closeSheet();
        render();
        toast('Cartão excluído');
      };
    $('#k-ok').onclick = () => {
      const nome = $('#k-nome').value.trim(),
        lim = num($('#k-lim').value),
        fin = $('#k-final').value.trim();
      if (!nome || !(lim > 0)) return toast('Informe apelido e limite');
      if (fin && !/^\d{4}$/.test(fin)) return toast('O final deve ter 4 dígitos');
      if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
      const anu = num($('#k-anu').value),
        ad = $('#k-ad')
          .value.split('\n')
          .map(l => l.trim())
          .filter(Boolean)
          .map((l, i) => {
            const [n, f] = l.split(/[;,]/).map(x => x.trim());
            const ex = c && (c.adicionais || []).find(a => a.nome === n);
            return { id: ex ? ex.id : 'ad' + Date.now() + i, nome: n, final: (f || '').slice(0, 4) };
          });
      const o = {
        nome,
        banco: $('#k-banco').value.trim() || 'Banco',
        bandeira: $('#k-band').value,
        final: fin || '0000',
        limite: lim,
        fecha: +$('#k-fecha').value,
        vence: +$('#k-vence').value,
        conta: $('#k-conta').value,
        corp: $('#k-corp') ? $('#k-corp').value === '1' : !!(c && c.corp),
        cor,
        juros: num($('#k-juros').value) || 12,
        anuidade: anu > 0 ? { valor: anu, desde: $('#k-anud').value || curKey() } : null,
        adicionais: ad,
        teto: isPro() ? num($('#k-teto').value) || 0 : c ? c.teto || 0 : 0,
        pontos: $('#k-rw').value && num($('#k-rwt').value) > 0 ? { tipo: $('#k-rw').value, taxa: num($('#k-rwt').value) } : null,
        dono: $('#k-dono') ? $('#k-dono').value : c ? c.dono : 'p1'
      };
      if (c) Object.assign(c, o);
      else {
        const n = { id: 'c' + Date.now(), ...o };
        db.cards.push(n);
        accSeg = 'cartoes';
        tab = 'acc';
        det = { tipo: 'card', id: n.id };
        fk = null;
        goTop = true;
      }
      save();
      closeSheet();
      render();
      toast(c ? 'Cartão atualizado' : 'Cartão adicionado');
    };
  }
  const porPortador = (c, fi) => {
    if (!c.adicionais || !c.adicionais.length) return '';
    const m = {};
    fi.parcelas.forEach(p => {
      const k = p.portador || '';
      m[k] = (m[k] || 0) - p.valor;
    });
    return `<div class="byp"><span>Por portador:</span>${Object.entries(m)
      .map(
        ([k, v]) =>
          `<b>${k ? esc((c.adicionais.find(a => a.id === k) || { nome: '?' }).nome) : 'Titular'}</b> ${brl(v)}`
      )
      .join(' · ')}</div>`;
  };
  /* ---------- Contas em aberto (previstas) ---------- */
  /** Recorrências e parcelas de dívida ainda não pagas: atrasadas (até 3 meses), do mês e dos próximos 2 meses. */
  function abertos(ate = 2) {
    const out = [],
      c0 = curKey(),
      vistas = {};
    for (let k = -3; k <= ate; k++) {
      const key = keyAdd(c0, k);
      occsValidas(key).forEach(o => {
        if (o.real) return;
        if (o.r)
          out.push({
            id: o.id,
            key,
            data: o.data,
            nome: o.r.nome,
            valor: o.r.valor,
            tipo: o.r.tipo,
            cat: o.r.cat,
            conta: o.r.conta,
            variavel: !!o.r.variavel,
            link: { rec: o.r.id, recMes: key }
          });
        else {
          const n = divPagas(o.d) + 1 + (vistas[o.d.id] = vistas[o.d.id] || 0);
          vistas[o.d.id]++;
          out.push({
            id: o.id,
            key,
            data: o.data,
            nome: `${o.d.nome} (${n}/${o.d.parcelas})`,
            valor: o.d.valorParcela,
            tipo: 'out',
            cat: o.d.cat || 'divida',
            conta: o.d.conta,
            variavel: false,
            link: { divida: o.d.id, recMes: key }
          });
        }
      });
    }
    return out.sort((a, b) => a.data.localeCompare(b.data));
  }
  /** Combinação (até 4 itens) de contas em aberto cuja soma é exatamente o total (em centavos). */
  function combinaAbertos(itens, totalC) {
    const l = itens.filter(i => Math.round(i.valor * 100) <= totalC).slice(0, 24),
      cs = l.map(i => Math.round(i.valor * 100));
    let achou = null,
      passos = 0;
    const dfs = (ini, falta, pick, max) => {
      if (achou || ++passos > 60000) return;
      if (falta === 0 && pick.length) {
        achou = pick.slice();
        return;
      }
      if (pick.length >= max) return;
      for (let i = ini; i < l.length; i++) {
        if (cs[i] > falta) continue;
        pick.push(l[i]);
        dfs(i + 1, falta - cs[i], pick, max);
        pick.pop();
        if (achou) return;
      }
    };
    for (let m = 1; m <= 4 && !achou; m++) dfs(0, totalC, [], m);
    return achou;
  }
  /** Compara as linhas da importação com as contas em aberto e marca as que batem. */
  function impCasaAbertos(isCard) {
    imp.linhas.forEach(l => {
      if (!l.baixaTouched) {
        l.abre = null;
        l.baixa = false;
      }
    });
    imp.abertoSobra = [];
    if (isCard) return;
    const its = abertos().filter(it => !meiOn() || !!(accOf(it.conta) || {}).mei === impEhMei()),
      pares = [];
    imp.linhas.forEach(l => {
      if (l.ign || l.dup || l.baixaTouched) return;
      const s = l.valor < 0 ? 'out' : 'in',
        v = Math.abs(l.valor);
      its.forEach(it => {
        if (it.tipo !== s) return;
        const dif = Math.abs(it.valor - v),
          dias = Math.abs(diffDays(l.data, it.data)),
          exato = dif < 0.01;
        if (!(exato || (it.variavel && dif <= Math.max(it.valor * 0.25, 5)))) return;
        if (dias > 31) return;
        pares.push({ l, it, exato, sc: dif * 1000 + dias });
      });
    });
    const usadoL = new Set(),
      usadoI = new Set();
    imp.linhas.forEach(l => {
      if (l.baixaTouched && l.abre) usadoI.add(l.abre.id);
    });
    pares
      .sort((x, y) => x.sc - y.sc)
      .forEach(p => {
        if (usadoL.has(p.l) || usadoI.has(p.it.id)) return;
        usadoL.add(p.l);
        usadoI.add(p.it.id);
        p.l.abre = {
          id: p.it.id,
          nome: p.it.nome,
          valor: p.it.valor,
          data: p.it.data,
          exato: p.exato,
          link: p.it.link,
          cat: p.it.cat
        };
        p.l.baixa = p.exato;
      });
    imp.linhas.forEach(l => {
      if (l.abre && l.baixa && !l.edited && CATS.some(c => c.id === l.abre.cat && (!meiOn() || !!c.mei === impEhMei()))) {
        l.cat = l.abre.cat;
        l.why = 'Conta em aberto: ' + l.abre.nome;
      }
    });
    const dts = imp.linhas.map(l => l.data).sort(),
      de = dts[0],
      ate = dts[dts.length - 1];
    imp.abertoSobra = its.filter(
      it => !usadoI.has(it.id) && de && it.data >= de && it.data <= ate && it.tipo === 'out'
    );
  }
  /* ---------- Parcelado / recorrente (usado no lançamento normal e na quebra) ---------- */
  const RC0 = () => ({ parc: false, pn: '', pm: '', rep: false, fixo: true, dia: '' });
  const rcDeTx = t => {
    const c = RC0();
    if (t.parc) {
      c.parc = true;
      c.pn = t.parc.n;
      c.pm = t.parc.m;
    }
    if (t.recq) {
      c.rep = true;
      c.fixo = t.recq === 'fixo';
    }
    const src =
      (t.divida && db.dividas.find(d => d.id === t.divida)) || (t.rec && db.recorr.find(r => r.id === t.rec));
    if (src && src.dia) c.dia = src.dia;
    return c;
  };
  const rcDica = (c, v) =>
    c.parc
      ? +c.pm > +c.pn && +c.pn >= 1
        ? `As ${+c.pm - +c.pn} parcelas restantes (${+c.pn + 1}/${+c.pm} a ${+c.pm}/${+c.pm}) serão lançadas como pagamentos futuros de ${brl(v || 0)}, mês a mês.`
        : +c.pm && +c.pm === +c.pn
          ? 'Última parcela: não há parcelas futuras.'
          : 'Informe a parcela atual e o total.'
      : c.rep
        ? c.fixo
          ? 'Os próximos meses ficam previstos com este mesmo valor.'
          : 'Os próximos meses ficam previstos com este valor como estimativa; ao pagar, você informa o valor real.'
        : '';
  function rcHtml(p, c, out, dataIso, v) {
    const dia = +c.dia || parseISO(dataIso || TODAY).d,
      tem = c.parc || c.rep;
    return `<div class="rcbox">${out ? `<label class="chk"><input type="checkbox" id="${p}-parc" ${c.parc ? 'checked' : ''}> Parcelado (este valor é uma parcela)</label>` : ''}
    ${c.parc ? `<div class="two"><div class="field"><label>Parcela atual</label><input id="${p}-n" type="number" min="1" inputmode="numeric" value="${esc(c.pn)}" placeholder="4"></div><div class="field"><label>Total de parcelas</label><input id="${p}-t" type="number" min="1" inputmode="numeric" value="${esc(c.pm)}" placeholder="16"></div></div>` : `<label class="chk"><input type="checkbox" id="${p}-rep" ${c.rep ? 'checked' : ''}> Repete todo mês</label>${c.rep ? `<label class="chk"><input type="checkbox" id="${p}-fixo" ${c.fixo ? 'checked' : ''}> Valor fixo (o mesmo todo mês)</label>` : ''}`}
    ${
      tem
        ? `<div class="field"><label>Dia do vencimento nos meses seguintes</label><select id="${p}-dia">${opts(
            Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]),
            dia
          )}</select></div>`
        : ''
    }
    <div class="small muted" id="${p}-h">${rcDica(c, v)}</div></div>`;
  }
  function rcLer(p, c) {
    const g = id => $('#' + p + '-' + id),
      ck = id => {
        const e = g(id);
        return e ? e.checked : undefined;
      };
    if (g('parc')) c.parc = g('parc').checked;
    if (g('rep')) c.rep = g('rep').checked;
    else if (c.parc) c.rep = false;
    if (g('fixo')) c.fixo = g('fixo').checked;
    if (g('n')) c.pn = g('n').value;
    if (g('t')) c.pm = g('t').value;
    if (g('dia')) c.dia = +g('dia').value;
    return c;
  }
  /** redraw: refaz a tela quando uma caixa muda; dica: atualiza só o texto de ajuda. */
  function rcBind(p, c, redraw, valor) {
    ['parc', 'rep'].forEach(k => {
      const e = $('#' + p + '-' + k);
      if (e)
        e.onchange = () => {
          rcLer(p, c);
          if (k === 'rep' && c.rep && !c.fixo && !c._tocou) c.fixo = true;
          redraw();
        };
    });
    const fx = $('#' + p + '-fixo');
    if (fx)
      fx.onchange = () => {
        c._tocou = true;
        rcLer(p, c);
        const h = $('#' + p + '-h');
        if (h) h.textContent = rcDica(c, valor());
      };
    ['n', 't'].forEach(k => {
      const e = $('#' + p + '-' + k);
      if (e)
        e.oninput = () => {
          rcLer(p, c);
          const h = $('#' + p + '-h');
          if (h) h.textContent = rcDica(c, valor());
        };
    });
    const d = $('#' + p + '-dia');
    if (d) d.onchange = () => rcLer(p, c);
  }
  const rcErro = c =>
    c.parc && !(+c.pn >= 1 && +c.pm >= +c.pn && +c.pm <= 480)
      ? 'Parcelamento: informe a parcela atual e o total (atual não pode passar do total)'
      : null;
  /** Cria a dívida (parcelamento) ou a recorrência pedida e devolve os campos a gravar no lançamento. */
  function rcCriar(c, o) {
    const f = {};
    let futuras = 0;
    const venc = o.venc || o.data,
      dia = +c.dia || parseISO(venc).d,
      n = +c.pn,
      m = +c.pm,
      uid = Date.now().toString(36) + (o.i || 0);
    if (c.parc) {
      f.parc = { n, m };
      if (m > n) {
        const dv = {
          id: 'dq' + uid,
          nome: o.desc,
          tipo: 'Outra',
          credor: '—',
          parcelas: m,
          valorParcela: o.v,
          taxa: 0,
          dia,
          conta: o.conta,
          pagasAntes: n - 1,
          cat: o.cat,
          origem: o.origem
        };
        db.dividas.push(dv);
        f.divida = dv.id;
        f.recMes = venc.slice(0, 7);
        futuras = m - n;
      }
    } else if (c.rep) {
      const rc = {
        id: 'rq' + uid,
        nome: o.desc,
        tipo: o.tipo,
        valor: o.v,
        dia,
        cat: o.cat,
        conta: o.conta,
        inicio: o.comp || venc.slice(0, 7),
        fim: null,
        variavel: !c.fixo,
        origem: o.origem
      };
      db.recorr.push(rc);
      f.rec = rc.id;
      f.recMes = rc.inicio;
      f.recq = c.fixo ? 'fixo' : 'variavel';
    }
    return { f, futuras };
  }
  /** Remove os parcelamentos/recorrências criados antes por estes lançamentos (se nada mais foi lançado neles). */
  function quebraLimpaDiv(grupo) {
    const ids = new Set(grupo.map(x => x.id));
    new Set(grupo.filter(x => x.recq).map(x => x.rec)).forEach(rid => {
      if (!db.tx.some(x => x.rec === rid && !ids.has(x.id))) db.recorr = db.recorr.filter(r => r.id !== rid);
    });
    new Set(
      grupo
        .filter(x => x.parc)
        .map(x => x.divida)
        .filter(Boolean)
    ).forEach(did => {
      if (!db.tx.some(x => x.divida === did && !ids.has(x.id)))
        db.dividas = db.dividas.filter(d => d.id !== did);
    });
  }
  /** Parcelas de meses anteriores ao que foi lançado: se a 4/10 está lançada em dezembro, em novembro é a 3/10, em outubro a 2/10. */
  function parcelasAnteriores(mk) {
    const out = [],
      ym12 = k => {
        const p = keyParts(k);
        return p.y * 12 + p.m;
      };
    db.dividas.forEach(dv => {
      const an = db.tx.filter(x => x.divida === dv.id && x.parc).sort((x, y) => x.parc.n - y.parc.n)[0];
      let n0, m0;
      if (an) {
        n0 = an.parc.n;
        m0 = an.recMes || an.comp || an.data.slice(0, 7);
      } else {
        /* sem lançamento da parcela: parte da próxima parcela em aberto */
        const c0 = curKey();
        m0 = db.tx.some(x => x.divida === dv.id && x.recMes === c0) ? keyAdd(c0, 1) : c0;
        n0 = divPagas(dv) + 1;
      }
      const n = n0 - (ym12(m0) - ym12(mk));
      if (!(n >= 1 && n < n0 && n <= dv.parcelas)) return;
      if (db.tx.some(x => x.parc && x.parc.n === n && x.parc.m === dv.parcelas && x.desc.startsWith(dv.nome)))
        return;
      out.push({
        id: `ant|${dv.id}|${n}`,
        key: mk,
        data: mk + '-' + String(Math.min(dv.dia || 1, 28)).padStart(2, '0'),
        nome: dv.nome,
        valor: dv.valorParcela,
        tipo: 'out',
        cat: dv.cat || 'divida',
        link: null,
        ant: { n, m: dv.parcelas }
      });
    });
    return out;
  }
  /** Contas fixas (aluguel, internet…) do mês da quebra que ainda não têm lançamento, mesmo que tenham sido cadastradas depois. */
  function fixasDoMes(mk, want, jaTem) {
    const out = [];
    db.recorr.forEach(r => {
      if ((r.tipo === 'in' ? 'in' : 'out') !== want) return;
      if (r.fim && r.fim.slice(0, 7) < mk) return;
      const id = `rec|${r.id}|${mk}`;
      if (jaTem.has(id)) return;
      if (recReal(r, mk)) return;
      const antes = r.inicio && mk < r.inicio.slice(0, 7);
      if (
        db.tx.some(
          x =>
            (x.comp || x.data.slice(0, 7)) === mk &&
            !x.transf &&
            (x.desc || '').toLowerCase().startsWith(r.nome.toLowerCase())
        )
      )
        return;
      out.push({
        id,
        key: mk,
        data: mk + '-' + String(Math.min(r.dia || 1, 28)).padStart(2, '0'),
        nome: r.nome,
        valor: r.valor,
        tipo: want,
        cat: r.cat,
        conta: r.conta,
        variavel: !!r.variavel,
        fixa: true,
        link: antes ? null : { rec: r.id, recMes: mk }
      });
    });
    return out;
  }
  /** Quebra um lançamento (ex.: um PIX) em vários, cada um com categoria, competência e vencimento. Também edita uma quebra existente. */
  function quebraSheet(id) {
    const t0 = db.tx.find(x => x.id === id);
    if (!t0) return;
    const grupo = t0.conc ? db.tx.filter(x => x.conc === t0.conc) : [t0],
      sinal = t0.valor < 0 ? -1 : 1,
      want = sinal < 0 ? 'out' : 'in';
    const total = Math.round(grupo.reduce((s, x) => s + Math.abs(x.valor), 0) * 100) / 100,
      desc0 = t0.conc ? t0.concDesc || t0.desc : t0.desc,
      cat0 = t0.conc ? t0.concCat || t0.cat : t0.cat;
    const br = v => (v ? String(v).replace('.', ',') : ''),
      mk = t0.data.slice(0, 7),
      nova = (cat, valor) => ({
        desc: '',
        valor,
        cat,
        comp: mk,
        venc: t0.data,
        rc: RC0(),
        link: null,
        item: null
      });
    const linkDe = x =>
      x.rec && !x.recq
        ? { rec: x.rec, recMes: x.recMes }
        : x.divida && !x.parc
          ? { divida: x.divida, recMes: x.recMes }
          : null;
    let rows = t0.conc
      ? grupo.map(x => ({
          desc: x.parc ? x.desc.replace(/\s*\(\d+\/\d+\)$/, '') : x.desc,
          valor: br(Math.abs(x.valor)),
          cat: x.cat,
          comp: x.comp || x.data.slice(0, 7),
          venc: x.venc || x.data,
          rc: { ...rcDeTx(x), ...(x.ant ? { ant: true } : {}) },
          link: linkDe(x),
          item: linkDe(x) ? `rec|${x.rec || x.divida}|${x.recMes}` : null
        }))
      : [nova(cat0, ''), nova(want === 'in' ? 'extra' : 'outros', '')];
    const cand = abertos()
        .filter(i => i.tipo === want)
        .filter(i => !(mk < curKey() && i.key > mk))
        .concat(want === 'out' ? parcelasAnteriores(mk) : []),
      jaTem = new Set(cand.map(i => i.id));
    cand.push(...fixasDoMes(mk, want, jaTem));
    const orig = rows
        .filter(r => r.link)
        .map(r => ({
          id: r.item,
          key: r.link.recMes,
          data: r.venc,
          nome: r.desc,
          valor: num(r.valor) || 0,
          cat: r.cat,
          link: r.link
        })),
      lista = [
        ...orig,
        ...cand
          .filter(i => !orig.some(o => o.id === i.id))
          .sort((x, y) => !!(y.ant || y.fixa) - !!(x.ant || x.fixa))
      ];
    const sug = () => (rows.some(r => r.link) ? null : combinaAbertos(cand, Math.round(total * 100)));
    const rowDe = it =>
      it.ant
        ? {
            desc: it.nome,
            valor: br(it.valor),
            cat: it.cat,
            comp: it.key,
            venc: it.data,
            rc: { ...RC0(), parc: true, pn: it.ant.n, pm: it.ant.m, ant: true },
            link: null,
            item: it.id
          }
        : {
            desc: it.nome,
            valor: br(it.valor),
            cat: it.cat,
            comp: it.key,
            venc: it.data,
            rc: RC0(),
            link: it.link,
            item: it.id
          };
    const semBranco = () => {
      rows = rows.filter(r => r.desc.trim() || num(r.valor) || r.link);
    };
    const ler = () => {
      const r = [];
      for (let i = 0; $('#q-d' + i); i++) {
        const o = rows[i] || nova('outros', '');
        o.desc = $('#q-d' + i).value;
        o.valor = $('#q-v' + i).value;
        o.cat = $('#q-c' + i).value;
        o.comp = $('#q-m' + i).value;
        o.venc = $('#q-x' + i).value;
        rcLer('q' + i, o.rc);
        r.push(o);
      }
      if (r.length) rows = r;
    };
    const falta = () => Math.round((total - rows.reduce((s, r) => s + (num(r.valor) || 0), 0)) * 100) / 100;
    const dif = () => {
      const f = falta();
      return Math.abs(f) < 0.01
        ? '<span class="pos">Soma confere com o valor original.</span>'
        : `<span class="neg">${f > 0 ? 'Faltam' : 'Sobram'} ${brl(Math.abs(f))}</span>`;
    };
    const draw = () => {
      sheet(`<h3>${t0.conc ? 'Editar quebra' : 'Quebrar lançamento'}<button data-act="close">×</button></h3>
      <div class="card" style="padding:10px 14px;margin-bottom:10px"><b>${esc(desc0)}</b><div class="small muted">${fmtD(t0.data)} · ${accOf(t0.conta).nome}</div><div style="font-weight:600;margin-top:2px">${sinal < 0 ? '−' : '+'}${brl(total)}</div></div>
      <p class="small muted">Divida em quantos lançamentos precisar. O saldo da conta não muda: só a identificação. Escolha para cada um a categoria, o mês de competência e o vencimento.</p>
      ${
        lista.length
          ? `<div class="card abcard" id="q-ab"><b>Contas em aberto e parcelas do mês</b><div class="small muted" style="margin:2px 0 6px">Marque as que fazem parte deste lançamento: elas entram na quebra. As contas em aberto recebem baixa; as parcelas de meses anteriores (ex.: 3/10 se a 4/10 já está em dezembro) são lançadas como parcela daquele mês.</div>${(() => {
              const s = sug();
              return s
                ? `<button type="button" class="btn ghost sm" id="q-sug" style="margin-bottom:6px">Usar combinação que fecha ${brl(total)}: ${esc(s.map(i => i.nome).join(' + '))}</button>`
                : '';
            })()}<div style="max-height:300px;overflow-y:auto">${lista.map(it => `<label class="chk qab"><input type="checkbox" data-qab="${esc(it.id)}" ${rows.some(r => r.item === it.id) ? 'checked' : ''}><span class="qab-n">${esc(it.nome)}<small class="muted">${it.ant ? ` · parcela ${it.ant.n}/${it.ant.m} deste mês` : it.fixa ? ' · conta fixa do mês' : ` · vence ${fmtD(it.data)}${it.data < TODAY ? ' (atrasada)' : ''}`}</small></span><b>${brl(it.valor)}</b></label>`).join('')}</div></div>`
          : ''
      }
      ${rows
        .map(
          (r, i) => `<div class="card qrow" style="padding:10px 12px;margin-bottom:8px">
        <div class="field" style="margin-bottom:8px"><input id="q-d${i}" placeholder="Descrição (ex.: Aluguel, Condomínio)" value="${esc(r.desc)}"></div>
        <div class="two"><div class="field"><label>Valor</label><input id="q-v${i}" inputmode="decimal" placeholder="0,00" value="${esc(r.valor)}"></div><div class="field"><label>Categoria</label><select id="q-c${i}">${catOpts(want, r.cat)}</select></div></div>
        <div class="two"><div class="field"><label>Competência</label><input type="month" id="q-m${i}" value="${esc(r.comp)}"></div><div class="field"><label>Vencimento</label><input type="date" id="q-x${i}" value="${esc(r.venc)}"></div></div>
        ${r.link ? `<div class="small muted" style="margin-bottom:6px">Baixa de conta em aberto: <b>${esc(r.desc)}</b>. O valor pode ser ajustado (ex.: conta variável).</div>` : rcHtml('q' + i, r.rc, want === 'out', r.venc || t0.data, num(r.valor))}
        ${rows.length > 1 ? `<button type="button" class="btn ghost sm" data-qdel="${i}">Remover este</button>` : ''}</div>`
        )
        .join('')}
      <button type="button" class="btn ghost" id="q-add" style="width:100%;margin-bottom:8px">+ Adicionar lançamento</button>
      <div class="two" style="margin-bottom:8px"><button type="button" class="btn ghost sm" id="q-plan">Importar planilha</button><button type="button" class="btn ghost sm" id="q-cola">Colar da planilha</button></div><input type="file" id="q-arq" accept=".csv,.tsv,.txt,.xlsx" hidden>
      <div class="small" id="q-dif" style="margin-bottom:10px">${dif()}</div>
      <div class="actions">${t0.conc ? '<button class="btn ghost" id="q-un">Desfazer quebra</button>' : ''}<button class="btn" id="q-ok">Salvar quebra</button></div>`);
      document.querySelectorAll('[data-qab]').forEach(
        c =>
          (c.onchange = () => {
            ler();
            const it = lista.find(x => x.id === c.dataset.qab);
            if (!it) return;
            if (c.checked) {
              semBranco();
              rows.push(rowDe(it));
            } else rows = rows.filter(r => r.item !== it.id);
            if (!rows.length) rows = [nova(cat0, ''), nova(want === 'in' ? 'extra' : 'outros', '')];
            draw();
          })
      );
      const sg = $('#q-sug');
      if (sg)
        sg.onclick = () => {
          ler();
          semBranco();
          sug().forEach(it => rows.push(rowDe(it)));
          draw();
        };
      rows.forEach((r, i) => {
        if (!r.link)
          rcBind(
            'q' + i,
            r.rc,
            () => {
              ler();
              draw();
            },
            () => num(r.valor)
          );
      });
      document.querySelectorAll('[id^=q-v]').forEach(
        e =>
          (e.oninput = () => {
            ler();
            $('#q-dif').innerHTML = dif();
            rows.forEach((r, i) => {
              const h = $('#q' + i + '-h');
              if (h) h.textContent = rcDica(r.rc, num(r.valor));
            });
          })
      );
      /* importar várias linhas de uma planilha (CSV, texto colado do Excel ou .xlsx) */
      const usaLinhas = ls => {
        if (!ls.length) return toast('Não encontrei linhas com valor. Use colunas de descrição e valor.');
        ler();
        semBranco();
        const cs = CATS.filter(c => c.tipo === want),
          achaCat = nome => {
            const n = impNorm(nome);
            if (!n) return null;
            const c =
              cs.find(x => impNorm(x.nome) === n) ||
              cs.find(x => impNorm(x.nome).includes(n) || n.includes(impNorm(x.nome)));
            return c ? c.id : null;
          };
        const padrao = want === 'in' ? 'extra' : 'outros';
        /* o que já está na quebra não é lançado de novo: casa por valor e nome, e por nome com valor próximo */
        const toks = s =>
            impNorm(s)
              .replace(/\([^)]*\)/g, ' ')
              .split(/[^a-z0-9]+/)
              .filter(
                t =>
                  t.length >= 3 &&
                  !/^\d+$/.test(t) &&
                  !['compra', 'pagamento', 'pix', 'debito', 'credito', 'parcela'].includes(t)
              ),
          mesmo = (x, y) => Math.abs(x - y) < 0.005,
          inter = (x, y) => x.some(t => y.includes(t)),
          dentro = (x, y) =>
            x.length && y.length && (x.every(t => y.includes(t)) || y.every(t => x.includes(t)));
        const exist = rows
          .map((r, i) => ({ r, i, v: num(r.valor) || 0, t: toks(r.desc) }))
          .filter(e => e.r.desc.trim() || e.v);
        const usadas = new Set(),
          pares = [];
        const casa = (ok, l) => {
          const e = exist.find(e => !usadas.has(e.i) && ok(e));
          if (e) {
            usadas.add(e.i);
            pares.push([e, l]);
            l.casou = true;
          }
        };
        ls.forEach(l => casa(e => mesmo(e.v, l.valor) && inter(e.t, toks(l.desc)), l));
        ls.forEach(l => {
          if (!l.casou)
            casa(e => dentro(e.t, toks(l.desc)) && Math.abs(e.v - l.valor) <= Math.max(1, l.valor * 0.02), l);
        });
        let aj = 0;
        pares.forEach(([e, l]) => {
          const r = rows[e.i],
            cm = l.comp || (l.venc ? l.venc.slice(0, 7) : mk);
          if (!mesmo(e.v, l.valor)) {
            r.valor = br(l.valor);
            aj++;
          }
          if (r.comp > cm) {
            r.comp = cm; /* competência de mês futuro por engano: volta para o mês da planilha */
            if (l.venc) r.venc = l.venc;
            if (r.link && r.link.recMes > cm) {
              r.link = null;
              r.item = null;
            }
          }
        });
        /* linhas "Verificar" são só reserva do que faltava detalhar: a planilha as substitui */
        const reserva = /^(verificar|a verificar|conferir|a conferir|diferenca|resto|sobra)\b/;
        const sai = exist.filter(
          e => !usadas.has(e.i) && !e.r.link && reserva.test(impNorm(e.r.desc).trim())
        );
        rows = rows.filter((r, i) => !sai.some(e => e.i === i));
        const novas = ls.filter(l => !l.casou);
        novas.forEach(l => {
          const o = nova(achaCat(l.cat) || (rows.length ? rows[rows.length - 1].cat : padrao), br(l.valor));
          o.desc = l.desc || 'Item';
          if (l.venc) o.venc = l.venc;
          o.comp = l.comp || (l.venc ? l.venc.slice(0, 7) : mk);
          rows.push(o);
        });
        draw();
        toast(
          `${novas.length} nova${novas.length === 1 ? '' : 's'}` +
            (pares.length
              ? ` · ${pares.length} já estava${pares.length === 1 ? '' : 'm'} na quebra${aj ? ` (${aj} com valor ajustado)` : ''}`
              : '') +
            (sai.length ? ` · ${sai.length} linha de reserva substituída` : '')
        );
      };
      const arq = $('#q-arq');
      $('#q-plan').onclick = () => arq.click();
      arq.onchange = async () => {
        const f = arq.files[0];
        if (!f) return;
        try {
          const tab = /\.xlsx$/i.test(f.name)
            ? await Planilha.xlsx(await f.arrayBuffer())
            : Planilha.dividir(await f.text());
          usaLinhas(Planilha.linhas(tab));
        } catch (e) {
          toast(e.message || 'Não consegui ler a planilha');
        }
      };
      $('#q-cola').onclick = () => {
        ler();
        sheet(
          `<h3>Colar da planilha<button data-act="close">×</button></h3><p class="small muted" style="margin:0 0 8px">Copie as células no Excel ou Google Planilhas e cole aqui. Colunas: descrição, valor e, se quiser, categoria, vencimento e competência. A primeira linha pode ser o cabeçalho.</p><textarea id="q-txt" rows="9" style="width:100%" placeholder="Aluguel\t1500,00\nCondomínio\t480,00"></textarea><div class="actions" style="margin-top:10px"><button class="btn ghost" id="q-vt">Voltar</button><button class="btn" id="q-us">Usar linhas</button></div>`
        );
        $('#q-vt').onclick = () => draw();
        $('#q-us').onclick = () => {
          const ls = Planilha.linhas(Planilha.dividir($('#q-txt').value));
          if (!ls.length) return toast('Não encontrei linhas com valor');
          draw();
          usaLinhas(ls);
        };
      };
      $('#q-add').onclick = () => {
        ler();
        const f = falta();
        rows.push(nova(rows[rows.length - 1].cat, f > 0 ? br(f) : ''));
        draw();
      };
      document.querySelectorAll('[data-qdel]').forEach(
        b =>
          (b.onclick = () => {
            ler();
            rows.splice(+b.dataset.qdel, 1);
            draw();
          })
      );
      const un = $('#q-un');
      if (un)
        un.onclick = () => {
          const ids = new Set(grupo.map(x => x.id));
          quebraLimpaDiv(grupo);
          db.tx = db.tx.filter(x => !ids.has(x.id));
          db.tx.push({
            id: 't' + Date.now(),
            data: t0.data,
            desc: desc0,
            valor: sinal * total,
            cat: cat0,
            conta: t0.conta
          });
          save();
          closeSheet();
          render();
          toast('Quebra desfeita');
        };
      $('#q-ok').onclick = () => {
        ler();
        const ps = rows.map(r => ({ ...r, v: num(r.valor) || 0 }));
        if (ps.some(p => !(p.v > 0))) return toast('Preencha o valor de todos os lançamentos');
        if (ps.some(p => !p.desc.trim())) return toast('Dê uma descrição a cada lançamento');
        if (Math.abs(falta()) >= 0.01) return toast('A soma precisa ser igual ao valor original');
        const bad = ps.map(p => rcErro(p.rc)).find(Boolean);
        if (bad) return toast(bad);
        const g = 'q' + Date.now().toString(36),
          ids = new Set(grupo.map(x => x.id)),
          base = {};
        if (t0.rec && !t0.recq) {
          base.rec = t0.rec;
          base.recMes = t0.recMes;
        }
        if (t0.imp) base.imp = t0.imp;
        const fit = (grupo.find(x => x.fitid) || {}).fitid;
        quebraLimpaDiv(grupo);
        db.tx = db.tx.filter(x => !ids.has(x.id));
        let futuras = 0;
        ps.forEach((p, i) => {
          const r = p.link
            ? { f: { ...p.link }, futuras: 0 }
            : p.rc.ant && p.rc.parc
              ? { f: { parc: { n: +p.rc.pn, m: +p.rc.pm }, ant: 1 }, futuras: 0 }
              : rcCriar(p.rc, {
                  desc: p.desc.trim(),
                  v: p.v,
                  cat: p.cat,
                  conta: t0.conta,
                  tipo: want,
                  data: t0.data,
                  venc: p.venc,
                  comp: p.comp,
                  origem: g,
                  i
                });
          futuras += r.futuras;
          db.tx.push({
            id: 't' + Date.now() + 'q' + i,
            data: t0.data,
            desc: p.rc.parc ? `${p.desc.trim()} (${p.rc.pn}/${p.rc.pm})` : p.desc.trim(),
            valor: sinal * p.v,
            cat: p.cat,
            conta: t0.conta,
            conc: g,
            concDesc: desc0,
            concCat: cat0,
            ...(i === 0 && fit ? { fitid: fit } : {}),
            ...(p.comp ? { comp: p.comp } : {}),
            ...(p.venc ? { venc: p.venc } : {}),
            ...base,
            ...r.f
          });
        });
        save();
        closeSheet();
        render();
        toast(
          `Lançamento quebrado em ${ps.length}` +
            (futuras
              ? ` · ${futuras} parcela${futuras > 1 ? 's futuras previstas' : ' futura prevista'}`
              : '')
        );
      };
    };
    draw();
  }

  /* ---------- Detalhamento de gastos por categoria ---------- */
  let gdSel = null,
    gdPrev = true;
  ACT.gdopen = (b, d) => {
    tab = 'more';
    sub = 'gastos';
    gdSel = d.id || null;
    goTop = true;
  };
  ACT.gdsel = (b, d) => {
    gdSel = gdSel === d.id ? null : d.id;
  };
  ACT.gdprev = (b, d) => {
    gdPrev = d.v === '1';
  };
  ACT.gdmes = (b, d) => {
    const p = keyParts(d.k);
    ym = { y: p.y, m: p.m };
  };
  /* ---------- Gastos diários e projeção pelo ritmo ---------- */
  /* Pontual × dia a dia: o que você marca à mão vale para aquele lançamento; o app aprende por estabelecimento
     (mesma descrição, sem números) e aplica aos outros lançamentos parecidos, antigos e futuros. */
  const chaveDesc = d => {
    const k = Extrato.norm(String(d || ''))
      .replace(/\(\s*\d+\s*\/\s*\d+\s*\)/g, ' ')
      .replace(/[0-9]+/g, ' ')
      .replace(/[^a-z ]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(w => w.length > 1)
      .slice(0, 3)
      .join(' ');
    return k.length >= 3 ? k : '';
  };
  let _pt = { v: -1 };
  const pontSet = () => {
    if (_pt.v === ver) return _pt;
    const fl = new Map(),
      ap = {};
    const add = (id, desc, f) => {
      if (f === undefined) return;
      fl.set(id, !!f);
      const k = chaveDesc(desc);
      if (!k) return;
      const o = (ap[k] = ap[k] || { p: 0, d: 0, ids: [] });
      o[f ? 'p' : 'd']++;
      o.ids.push(id);
    };
    db.tx.forEach(t => add(t.id, t.desc, t.pontual));
    db.compras.forEach(c => add(c.id, c.desc, c.pontual));
    return (_pt = { v: ver, fl, ap });
  };
  /* 'pont' (marcado), 'pont-ap' (aprendido), 'dia' (entra na média) */
  const estadoDia = (t, ps) => {
    const id = t.cid || t.id;
    if (ps.fl.has(id)) return ps.fl.get(id) ? 'pont' : 'dia';
    const a = ps.ap[chaveDesc(t.desc)];
    return a && a.p > a.d ? 'pont-ap' : 'dia';
  };
  /* despesa do dia a dia: sai do orçamento variável, não é conta fixa, parcela, anuidade nem lançamento pontual */
  const saiDia = (t, ps) => {
    if (!isFlux(t) || t.sintetico || ehFixo(t) || estadoDia(t, ps) !== 'dia') return 0;
    const v = eff(t);
    return t.estorno || v < 0 ? -v : 0;
  };
  const canalDe = t => {
    if (t.cartao) return 'k';
    const a = accOf(t.conta);
    return a && a.tipo === 'beneficio' ? 'v' : 'c';
  };
  function ritmoDados() {
    const y = today.getFullYear(),
      m = today.getMonth(),
      key = ymKey(y, m),
      d = today.getDate(),
      n = dim(y, m),
      ps = pontSet(),
      all = allTx().filter(t => t.data <= TODAY && inScopeRitmo(t));
    /* janela móvel: os últimos 30 dias (ou o histórico que existir), sem depender do mês fechar */
    const fd0 = firstDate(),
      lim30 = keyAddDays(TODAY, -29),
      W0 = fd0 && fd0 !== '9999-99-99' && fd0 > lim30 ? fd0 : lim30,
      n30 = diffDays(W0, TODAY) + 1,
      dias = Array.from({ length: n30 }, (_, i) => ({ c: 0, k: 0, v: 0, data: keyAddDays(W0, i) }));
    let fixos = 0,
      pont = 0;
    const var1 = [];
    all
      .filter(t => t.data >= W0)
      .forEach(t => {
        if (!isFlux(t)) return;
        const v = eff(t),
          out = t.estorno || v < 0 ? -v : 0;
        if (!out) return;
        const dia = diffDays(W0, t.data),
          x = saiDia(t, ps);
        if (!x) {
          if (!t.sintetico && !ehFixo(t) && estadoDia(t, ps) !== 'dia') pont += out;
          else fixos += out;
          return;
        }
        dias[dia][canalDe(t)] += x;
        var1.push({ t, x });
      });
    const somaC = dias.reduce((a, b) => a + b.c, 0),
      somaK = dias.reduce((a, b) => a + b.k, 0),
      somaV = dias.reduce((a, b) => a + b.v, 0);
    /* os 30 dias anteriores, para comparar o ritmo */
    const pIni = keyAddDays(TODAY, -59),
      pFim = keyAddDays(TODAY, -30);
    let somaP = 0;
    if (fd0 && fd0 !== '9999-99-99' && fd0 <= pFim)
      allTx()
        .filter(t => t.data >= pIni && t.data <= pFim && inScopeRitmo(t))
        .forEach(t => (somaP += saiDia(t, ps)));
    const mediaP = somaP / 30,
      tot3 = somaC + somaK + somaV,
      media = tot3 / n30,
      fCartao = tot3 ? somaK / tot3 : 0,
      fVale = tot3 ? somaV / tot3 : 0,
      mediaConta = media * (1 - fCartao - fVale),
      mediaCartao = media * fCartao,
      mediaVale = media * fVale,
      rest = n - d,
      pj = projecao(0);
    /* volatilidade: total gasto em cada bloco de 7 dias (da semana mais recente para trás) */
    const semanas = [];
    for (let b = 0; (b + 1) * 7 <= n30; b++) {
      let t = 0;
      for (let i = 0; i < 7; i++) {
        const x = dias[n30 - 1 - b * 7 - i];
        t += x.c + x.k + x.v;
      }
      semanas.unshift(t);
    }
    const wm = semanas.length ? semanas.reduce((a, b) => a + b, 0) / semanas.length : 0,
      sd = semanas.length >= 2 ? Math.sqrt(semanas.reduce((a, b) => a + (b - wm) ** 2, 0) / (semanas.length - 1)) : 0,
      cv = wm > 0 ? sd / wm : 0,
      sdConta = sd * (1 - fCartao - fVale),
      sigma = sdConta * Math.sqrt(Math.max(0, rest) / 7);
    /* padrão semanal: gasto médio de cada dia da semana nas últimas 8 semanas (precisa de 3 semanas de histórico) */
    const ini = (() => {
        const lim = keyAddDays(TODAY, -55),
          fd = firstDate();
        return fd && fd > lim ? fd : lim;
      })(),
      janela = diffDays(ini, TODAY) + 1,
      sdow = Array(7).fill(0),
      ndow = Array(7).fill(0);
    if (janela >= 21) {
      const porDia = {};
      allTx().forEach(t => {
        if (t.data >= ini && t.data <= TODAY && inScopeRitmo(t)) porDia[t.data] = (porDia[t.data] || 0) + saiDia(t, ps);
      });
      for (let i = 0; i < janela; i++) {
        const dt = keyAddDays(ini, i),
          w = new Date(dt + 'T12:00:00').getDay();
        sdow[w] += porDia[dt] || 0;
        ndow[w]++;
      }
    }
    const mdow = sdow.map((v, i) => (ndow[i] ? v / ndow[i] : 0)),
      gmed = mdow.reduce((a, b) => a + b, 0) / 7,
      fator = mdow.map(v => (gmed > 0 && janela >= 21 ? v / gmed : 1)),
      padrao = janela >= 21 && gmed > 0;
    let somaF = 0;
    for (let i = 1; i <= rest; i++) somaF += fator[new Date(iso(y, m, d + i) + 'T12:00:00').getDay()];
    const varConta = mediaConta * somaF,
      fim = pj.projetado - varConta,
      fimLo = fim - sigma,
      fimHi = fim + sigma;
    /* próximos meses: saldo do fim de cada mês, com o gasto médio nos dias que faltam */
    const meses = [1, 2, 3].map(h => {
      const k = keyAdd(key, h),
        pp = projecao(h),
        dd = Array.from({ length: h }, (_, j) => dim(keyParts(keyAdd(key, j + 1)).y, keyParts(keyAdd(key, j + 1)).m)).reduce((a, b) => a + b, 0),
        dm = dim(keyParts(k).y, keyParts(k).m),
        v = mediaConta * somaF + mediaCartao * rest + (mediaConta + mediaCartao) * dd - mediaCartao * dm;
      const fm = pp.projetado - v,
        sg = sd * Math.sqrt(Math.max(0, rest + dd) / 7);
      return { k, fim: fm, lo: fm - sg, hi: fm + sg, comp: pp.saidas + pp.faturas, ent: pp.entradas };
    });
    return { padrao, mdow, fator, meses, key, d, n, dias, n30, W0, semanas, wm, sd, cv, sdConta, sigma, fimLo, fimHi, somaC, somaK, somaV, media, mediaConta, mediaCartao, mediaVale, mediaP, fixos, pont, rest, pj, varConta, fim, var1 };
  }
  const inScopeRitmo = t => !(meiOn() && empOf(t));
  /* saldo dia a dia até o fim do mês: contas a vencer + gasto médio (com o padrão da semana) */
  function ritmoSerie(R) {
    const ids = contasLiquidas().map(a => a.id),
      y = today.getFullYear(),
      m = today.getMonth(),
      fimMes = iso(y, m, R.n),
      ev = {};
    compromissos(0)
      .filter(o => ids.includes(o.conta) && o.data <= fimMes)
      .forEach(o => {
        const k = o.data < TODAY ? TODAY : o.data;
        ev[k] = (ev[k] || 0) + (o.tipo === 'in' ? o.valor : -o.valor);
      });
    let b = R.pj.liquido;
    const serie = [b],
      lo = [b],
      hi = [b];
    let crit = null;
    for (let i = 0; i <= R.rest; i++) {
      const dt = iso(y, m, R.d + i);
      b += ev[dt] || 0;
      if (i > 0) b -= R.mediaConta * R.fator[new Date(dt + 'T12:00:00').getDay()];
      serie.push(b);
      const sg = (R.sdConta / Math.sqrt(7)) * Math.sqrt(i);
      lo.push(b - sg);
      hi.push(b + sg);
      if (b < 0 && !crit) crit = dt;
    }
    return { serie, lo, hi, crit };
  }
  function sparkBand(vals, lo, hi) {
    const W = 320,
      H = 78,
      mn = Math.min(...lo, ...vals),
      mx = Math.max(...hi, ...vals),
      rg = mx - mn || 1,
      X = i => (i / (vals.length - 1)) * W,
      Y = v => 6 + (H - 12) - ((v - mn) / rg) * (H - 12),
      ln = vals.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' '),
      bd = hi.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ') + ' ' + lo.map((v, i) => 'L' + X(lo.length - 1 - i).toFixed(1) + ' ' + Y(lo[lo.length - 1 - i]).toFixed(1)).join(' ') + ' Z',
      zero = mn < 0 && mx > 0 ? Y(0) : null;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="stroke:none">${zero !== null ? `<line x1="0" x2="${W}" y1="${zero}" y2="${zero}" stroke="#fff" stroke-width="1" stroke-dasharray="3 4" opacity=".5"/>` : ''}<path d="${bd}" fill="#fff" opacity=".2"/><path d="${ln}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(vals.length - 1)}" cy="${Y(vals[vals.length - 1])}" r="3.5" fill="#fff"/></svg>`;
  }
  function ritmoHero() {
    if (!db.accounts.length) return '';
    const R = ritmoDados(),
      { serie, lo, hi, crit } = ritmoSerie(R),
      neg = R.fim < 0;
    const varP = R.mediaP ? ((R.media - R.mediaP) / R.mediaP) * 100 : null;
    return plHero(
      'Fim do mês · pelo seu ritmo de gastos',
      brl(R.fim),
      `Gasto médio de <b>${brl(R.media)}</b> por dia, sem contar contas fixas e parcelas${R.mediaCartao > 0.5 || R.mediaVale > 0.5 ? ` (${brl(R.mediaConta)} sai da conta${R.mediaVale > 0.5 ? `, ${brl(R.mediaVale)} do vale` : ''}${R.mediaCartao > 0.5 ? ', o resto vai para o cartão' : ''})` : ''}, mais as contas a vencer.${crit ? ` O saldo fica negativo a partir de <b>${fmtD(crit)}</b>.` : ''}${R.sigma > 1 ? ` Faixa provável: <b>${brl(R.fimLo)}</b> a <b>${brl(R.fimHi)}</b>, porque suas semanas variam.` : ''}${varP !== null && Math.abs(varP) >= 5 ? ` Ritmo ${Math.abs(Math.round(varP))}% ${varP > 0 ? 'acima' : 'abaixo'} dos 30 dias anteriores.` : ''}`,
      neg ? 'over' : R.fim < R.pj.liquido * 0.15 ? 'warn' : 'ok',
      `<div class="plspark">${R.sigma > 1 ? sparkBand(serie, lo, hi) : spark(serie)}</div><div class="plver" data-act="goto" data-to="ritmo" role="button">Gastos diários e como chegamos aqui ›</div>`
    );
  }
  SUBS.ritmo = () => {
    if (!db.accounts.length) return '<div class="empty">Cadastre uma conta para ver seus gastos diários.</div>';
    const R = ritmoDados(),
      { pj } = R,
      neg = R.fim < 0,
      cen = pct => pj.projetado - R.varConta * (1 - pct);
    /* gráfico diário: últimos 30 dias + dias que faltam até o fim do mês */
    const W = 320,
      H = 90,
      OFF = 6,
      N = R.n30 + R.rest,
      mx = Math.max(R.media * 2, ...R.dias.map(x => x.c + x.k + x.v), 1),
      bw = (W / N) * 0.62,
      hh = v => (v / mx) * H,
      bars = R.dias
        .map((x, i) => {
          const cx = (W / N) * (i + 0.5),
            hc = hh(x.c),
            hk = hh(x.k),
            hv = hh(x.v);
          return `<rect x="${cx - bw / 2}" y="${OFF + H - hc - hk - hv}" width="${bw}" height="${hv}" rx="1.5" fill="#6a5bcd"/><rect x="${cx - bw / 2}" y="${OFF + H - hc - hk}" width="${bw}" height="${hk}" rx="1.5" fill="var(--gold)"/><rect x="${cx - bw / 2}" y="${OFF + H - hc}" width="${bw}" height="${hc}" rx="1.5" fill="var(--olive-dark)"/>`;
        })
        .join(''),
      ym0 = OFF + H - hh(R.media),
      yHi = OFF + H - hh(R.media + R.sd / 7),
      yLo = OFF + H - hh(Math.max(0, R.media - R.sd / 7)),
      xF = (W / N) * R.n30,
      fut = R.rest
        ? `<rect x="${xF}" y="${yHi}" width="${W - xF}" height="${Math.max(2, yLo - yHi)}" fill="rgba(14,124,134,.16)"/><text x="${xF + (W - xF) / 2}" y="${OFF + 10}" text-anchor="middle" style="fill:var(--muted);font-size:9px">projeção</text>`
        : '',
      svg = `<svg viewBox="0 0 ${W} ${OFF + H + 16}" width="100%" style="stroke:none">${fut}${bars}<line x1="0" x2="${W}" y1="${ym0}" y2="${ym0}" stroke="var(--red)" stroke-width="1" stroke-dasharray="4 4" opacity=".7"/><text x="2" y="${ym0 - 3}" style="fill:var(--red);font-size:8.5px">média ${brl(R.media)}/dia</text><text x="0" y="${OFF + H + 12}" style="fill:var(--muted);font-size:9px">${fmtD(R.dias[0].data)}</text><text x="${xF}" y="${OFF + H + 12}" text-anchor="middle" style="fill:var(--muted);font-size:9px">hoje</text><text x="${W}" y="${OFF + H + 12}" text-anchor="end" style="fill:var(--muted);font-size:9px">${fmtD(iso(today.getFullYear(), today.getMonth(), R.n))}</text></svg>`;
    const top = R.dias
        .map((x, i) => ({ i, v: x.c + x.k + x.v, data: x.data }))
        .sort((a, b) => b.v - a.v)
        .slice(0, 3),
      maiores = R.var1.slice().sort((a, b) => b.x - a.x).slice(0, 5),
      varP = R.mediaP ? ((R.media - R.mediaP) / R.mediaP) * 100 : null;
    const lin = (n, v, cls) => `<div class="mcr"><span>${n}</span><b class="${cls || ''}">${v}</b></div>`;
    return `${plHero(
      `Saldo previsto em ${MESES[today.getMonth()]}`,
      brl(R.fim),
      neg
        ? pj.projetado < 0
          ? `Mesmo sem nenhum gasto a mais, as contas e faturas a vencer (<b>${brl(pj.saidas + pj.faturas)}</b>) superam o seu saldo e as entradas previstas. Antecipe uma entrada ou mova dinheiro de uma reserva.`
          : `No ritmo de <b>${brl(R.mediaConta)}</b> por dia saindo da conta, o mês fecha no vermelho. Para fechar no zero, esse gasto teria de cair para cerca de <b>${brl(Math.max(0, pj.projetado / Math.max(1, R.rest)))}</b> por dia.`
        : `Mantendo cerca de <b>${brl(R.mediaConta)}</b> por dia saindo da conta nos ${R.rest} dias restantes, mais as contas que vão vencer, você termina o mês com este saldo.`,
      neg ? 'over' : R.fim < pj.liquido * 0.15 ? 'warn' : 'ok',
      R.sigma > 1 ? `<div class="plh-f" style="margin-top:12px"><span>Faixa provável</span><span><b>${brl(R.fimLo)}</b> a <b>${brl(R.fimHi)}</b></span></div>` : ''
    )}
    ${R.n30 < 21 ? `<div class="card alerts"><div class="alert warn" style="cursor:default"><i></i><span><b>Estimativa com pouco histórico:</b> o cálculo usa só ${R.n30} dia${R.n30 === 1 ? '' : 's'} de lançamentos. Ele fica mais confiável com 3 a 4 semanas de uso.</span></div></div>` : ''}
    <button class="btn ghost" style="width:100%;margin-bottom:10px" data-act="goto" data-to="saldia">Ver o saldo dia a dia</button>
    <div class="card"><h3>Como chegamos nesse número</h3>
      ${lin('Saldo hoje (dia a dia)', brl(pj.liquido))}
      ${lin('+ Entradas previstas', brl(pj.entradas), 'pos')}
      ${lin('− Contas e parcelas a vencer', '−' + brl(pj.saidas))}
      ${lin('− Faturas de cartão a vencer', '−' + brl(pj.faturas))}
      ${lin(`− Gastos do dia a dia (${R.rest} dias${R.padrao ? ', pelo padrão da semana' : ''} × ${brl(R.mediaConta)})`, '−' + brl(R.varConta))}
      <div class="mcr" style="border-top:2px solid rgba(128,128,128,.3)"><span><b>Saldo no fim do mês</b></span><b class="${neg ? 'neg' : 'pos'}">${brl(R.fim)}</b></div>
      ${R.sigma > 1 ? `<div class="mcr"><span>Faixa provável</span><b style="font-size:.85rem">${brl(R.fimLo)} a ${brl(R.fimHi)}</b></div>` : ''}
      ${R.mediaCartao > 0.5 ? `<div class="small muted" style="margin-top:8px">${brl(R.mediaCartao)} por dia vai para o cartão: não sai da conta agora, entra nas próximas faturas.</div>` : ''}
      ${R.mediaVale > 0.5 ? `<div class="small muted" style="margin-top:6px">${brl(R.mediaVale)} por dia sai do vale alimentação/refeição. Entra na média de gastos, mas não reduz o saldo da conta: acompanhe o vale no Painel.</div>` : ''}
    </div>
    <div class="card"><h3>Gastos por dia <small>últimos ${R.n30} dias</small></h3>${svg}
      <div class="small muted" style="display:flex;gap:14px;margin-top:2px"><span><span style="color:var(--olive-dark)">●</span> Conta</span><span><span style="color:var(--gold)">●</span> Cartão</span>${R.somaV > 0 ? '<span><span style="color:#6a5bcd">●</span> Vale</span>' : ''}</div>
      <div class="tiles" style="margin-top:10px"><div><span>Média por dia</span><b>${brl(R.media)}</b></div><div><span>30 dias antes</span><b>${R.mediaP ? brl(R.mediaP) : '—'}</b></div><div><span>Total em ${R.n30} dias</span><b>${brl(R.somaC + R.somaK + R.somaV)}</b></div></div>
      ${varP !== null && Math.abs(varP) >= 5 ? `<div class="small" style="margin-top:8px">Seu ritmo está <b class="${varP > 0 ? 'neg' : 'pos'}">${Math.abs(Math.round(varP))}% ${varP > 0 ? 'acima' : 'abaixo'}</b> dos 30 dias anteriores.</div>` : ''}
      ${top.length && top[0].v > 0 ? `<div class="small muted" style="margin-top:6px">Dias mais caros: ${top.filter(x => x.v > 0).map(x => `<b>${fmtD(x.data)}</b> (${brl(x.v)})`).join(' · ')}</div>` : ''}
    </div>
    ${R.semanas.length >= 2 ? (() => {
      const mxs = Math.max(...R.semanas, R.wm * 1.4, 1),
        mi = Math.min(...R.semanas),
        ma = Math.max(...R.semanas),
        cvp = Math.round(R.cv * 100);
      return `<div class="card"><h3>Volatilidade das semanas <small>últimos ${R.semanas.length * 7} dias</small></h3><div class="wk" style="height:120px;position:relative">${R.semanas.map((v, i) => `<div class="wkc"><b>${brl(v).replace('R$ ', '')}</b><i style="height:${Math.max(3, (v / mxs) * 74)}px" class="${v === ma ? 'hi' : ''}"></i><span>${i === R.semanas.length - 1 ? 'Esta' : i === R.semanas.length - 2 ? 'Anterior' : '−' + (R.semanas.length - 1 - i) + ' sem'}</span></div>`).join('')}</div>
      <div class="tiles" style="margin-top:10px"><div><span>Semana típica</span><b>${brl(R.wm)}</b></div><div><span>Menor</span><b>${brl(mi)}</b></div><div><span>Maior</span><b>${brl(ma)}</b></div></div>
      <div class="small" style="margin-top:8px">Suas semanas variam cerca de <b>±${cvp}%</b> em torno da média. ${cvp >= 40 ? 'É um gasto bem irregular: o saldo final pode se afastar bastante da projeção central.' : cvp >= 20 ? 'Há semanas mais pesadas que outras, e a faixa provável leva isso em conta.' : 'Seu gasto é bem regular, então a projeção tende a ser confiável.'}${R.sigma > 1 ? ` Para os ${R.rest} dias que faltam, isso dá uma faixa de <b>${brl(R.fimLo)}</b> a <b>${brl(R.fimHi)}</b> no fim do mês.` : ''}</div></div>`;
    })() : ''}
    ${R.padrao ? (() => {
      const nm = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
        mxw = Math.max(...R.mdow, 1),
        fds = (R.mdow[0] + R.mdow[6]) / 2,
        util = (R.mdow[1] + R.mdow[2] + R.mdow[3] + R.mdow[4] + R.mdow[5]) / 5,
        pc = util > 0 ? Math.round(((fds - util) / util) * 100) : 0,
        cara = R.mdow.indexOf(Math.max(...R.mdow));
      return `<div class="card"><h3>Seu padrão na semana <small>últimas 8 semanas</small></h3><div class="wk">${R.mdow.map((v, i) => `<div class="wkc"><b>${v >= 1 ? Math.round(v) : 0}</b><i style="height:${Math.max(3, (v / mxw) * 70)}px" class="${i === cara ? 'hi' : ''}"></i><span>${nm[i]}</span></div>`).join('')}</div><div class="small" style="margin-top:8px">${Math.abs(pc) >= 10 ? `Nos fins de semana você gasta <b class="${pc > 0 ? 'neg' : 'pos'}">${Math.abs(pc)}% ${pc > 0 ? 'a mais' : 'a menos'}</b> que nos dias úteis. ` : 'Seus gastos são parecidos ao longo da semana. '}A projeção já considera isso nos dias que faltam. O dia mais caro costuma ser <b>${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][cara]}</b>.</div></div>`;
    })() : ''}
    <div class="card"><h3>Próximos meses <small>estimativa</small></h3>${R.meses.map(x => `<div class="mcr"><span>Fim de ${MESES[keyParts(x.k).m]}<em class="muted">${brl(x.comp)} em contas e faturas a vencer até lá</em>${R.sd > 1 ? `<em class="muted">faixa provável: ${brl(x.lo)} a ${brl(x.hi)}</em>` : ''}</span><b class="${x.fim < 0 ? 'neg' : 'pos'}">${brl(x.fim)}</b></div>`).join('')}<div class="small muted" style="margin-top:8px">Considera as contas fixas, parcelas e faturas já conhecidas, as entradas recorrentes e o seu gasto médio diário.${R.meses.some(x => x.fim < 0) ? ' Em algum mês o saldo fica negativo: vale ajustar gastos ou entradas antes.' : ''}</div></div>
    <div class="card"><h3>E se eu gastar menos?</h3>
      ${[[0, 'Manter o ritmo'], [0.2, 'Gastar 20% menos'], [0.3, 'Gastar 30% menos']].map(([p, n]) => `<div class="mcr"><span>${n}${p ? `<em class="muted">${brl(R.mediaConta * (1 - p))} por dia</em>` : ''}${R.sigma > 1 ? `<em class="muted">faixa: ${brl(cen(p) - R.sigma * (1 - p))} a ${brl(cen(p) + R.sigma * (1 - p))}</em>` : ''}</span><b class="${cen(p) < 0 ? 'neg' : 'pos'}">${brl(cen(p))}</b></div>`).join('')}
    </div>
    ${ritmoClassifica(R)}`;
  };
  let ritmoPer = 0,
    ritmoMais = false;
  ACT.ritper = (b, d) => {
    ritmoPer = +d.v;
    ritmoMais = false;
  };
  ACT.ritmais = () => {
    ritmoMais = !ritmoMais;
  };
  /* lista de gastos para o usuário dizer o que é pontual e o que é do dia a dia (até 90 dias atrás) */
  function ritmoClassifica(R) {
    const ps = pontSet(),
      fim = keyAddDays(TODAY, -30 * ritmoPer),
      ini = keyAddDays(TODAY, -30 * ritmoPer - 29),
      cand = allTx()
        .filter(t => t.data >= ini && t.data <= fim && isFlux(t) && !t.sintetico && !ehFixo(t) && inScopeRitmo(t))
        .map(t => {
          const v = eff(t),
            x = t.estorno || v < 0 ? -v : 0;
          return { t, x, st: estadoDia(t, ps) };
        })
        .filter(o => o.x > 0)
        .sort((a, b) => b.x - a.x),
      lim = ritmoMais ? 40 : 6,
      lista = cand.slice(0, lim);
    const tag = st =>
      st === 'pont' ? '<b class="rtag p">Pontual</b>' : st === 'pont-ap' ? '<b class="rtag p">Pontual · aprendido</b>' : '<b class="rtag">Entra na média</b>';
    const row = ({ t, x, st }) =>
      `<div class="rtx"><div class="mid"><b>${esc(t.desc)}</b><span>${fmtD(t.data)} · ${esc(catOf(t.cat).nome)} · ${tag(st)}</span></div><div class="rv">${brl(x)}${
        st === 'dia'
          ? `<button class="btn ghost sm" data-act="pontual" data-v="p" data-id="${esc(t.cid || t.id)}">Pontual</button>`
          : `<button class="btn ghost sm" data-act="pontual" data-v="d" data-id="${esc(t.cid || t.id)}">É do dia a dia</button>`
      }</div></div>`;
    /* sugestões: gastos muito acima do seu padrão (Tukey: acima de Q3 + 1,5 × IQR), ainda sem decisão sua */
    const base90 = allTx()
        .filter(t => t.data >= keyAddDays(TODAY, -89) && t.data <= TODAY && isFlux(t) && !t.sintetico && !ehFixo(t) && inScopeRitmo(t))
        .map(t => {
          const v = eff(t);
          return { t, x: t.estorno || v < 0 ? -v : 0 };
        })
        .filter(o => o.x > 0 && estadoDia(o.t, ps) === 'dia'),
      vals = base90.map(o => o.x).sort((a, b) => a - b),
      q = f => (vals.length ? vals[Math.min(vals.length - 1, Math.floor(f * (vals.length - 1)))] : 0),
      corte = vals.length >= 8 ? Math.max(150, q(0.75) + 1.5 * (q(0.75) - q(0.25))) : Infinity,
      sug = base90
        .filter(o => o.x >= corte && !ps.fl.has(o.t.cid || o.t.id))
        .sort((a, b) => b.x - a.x)
        .slice(0, 3);
    const sugHtml = sug.length
      ? `<div class="card sugp"><h3>Parece pontual? <small>sugestão</small></h3><p class="small muted" style="margin:0 0 6px">Estes gastos estão bem acima do seu padrão (acima de ${brl(corte)}). Se foram únicos, tire-os da média; se são normais, o app deixa de sugerir.</p>${sug
          .map(
            ({ t, x }) =>
              `<div class="rtx"><div class="mid"><b>${esc(t.desc)}</b><span>${fmtD(t.data)} · ${esc(catOf(t.cat).nome)}</span></div><div class="rv">${brl(x)}<span class="rbt"><button class="btn sm" data-act="pontual" data-v="p" data-id="${esc(t.cid || t.id)}">Pontual</button><button class="btn ghost sm" data-act="pontual" data-v="d" data-id="${esc(t.cid || t.id)}">Normal</button></span></div></div>`
          )
          .join('')}</div>`
      : '';
    const ap = Object.entries(ps.ap)
      .filter(([, o]) => o.p > o.d)
      .sort((a, b) => b[1].p - a[1].p);
    const per = ['Últimos 30 dias', '31 a 60 dias', '61 a 90 dias'];
    return `${sugHtml}<div class="card"><h3>O que entra na média <small>você ensina o app</small></h3>
      <p class="small muted" style="margin:0 0 8px">Só entra na média o gasto do dia a dia. Contas fixas e parcelas já estão em "contas a vencer". Marque o que foi pontual (IPVA, viagem, uma compra grande): o app <b>aprende</b> e passa a tratar da mesma forma os lançamentos parecidos, antigos e futuros. Nos últimos ${R.n30} dias ficaram de fora ${brl(R.fixos)} em contas fixas e parcelas${R.pont ? ` e ${brl(R.pont)} em pontuais` : ''}.</p>
      <div class="chips" style="margin:6px 0 4px;flex-wrap:wrap">${per.map((n, i) => `<button class="chip ${ritmoPer === i ? 'on' : ''}" data-act="ritper" data-v="${i}">${n}</button>`).join('')}</div>
      ${lista.map(row).join('') || '<div class="empty">Nenhum gasto do dia a dia neste período.</div>'}
      ${cand.length > 6 ? `<button class="btn ghost sm" style="width:100%;margin-top:8px" data-act="ritmais">${ritmoMais ? 'Ver menos' : `Ver todos (${Math.min(cand.length, 40)}${cand.length > 40 ? ' maiores' : ''})`}</button>` : ''}
    </div>
    ${ap.length ? `<div class="card"><h3>O que o app aprendeu <small>${ap.length}</small></h3><p class="small muted" style="margin:0 0 6px">Estes estabelecimentos ficam fora da média. Toque em Esquecer para voltar ao normal.</p>${ap.map(([k, o]) => `<div class="rtx"><div class="mid"><b style="text-transform:capitalize">${esc(k)}</b><span>${o.p} lançamento${o.p > 1 ? 's' : ''} marcado${o.p > 1 ? 's' : ''} como pontual</span></div><div class="rv"><button class="btn ghost sm" data-act="pontesq" data-k="${esc(k)}">Esquecer</button></div></div>`).join('')}</div>` : ''}`;
  }
  ACT.pontesq = (b, d) => {
    const k = d.k;
    [...db.tx, ...db.compras].forEach(t => {
      if (chaveDesc(t.desc) === k) delete t.pontual;
    });
    save();
    toast('Esquecido: voltou a entrar na média');
  };
  ACT.pontual = (b, d) => {
    const t = db.tx.find(x => x.id === d.id) || db.compras.find(x => x.id === d.id);
    if (!t) return;
    t.pontual = d.v === 'p';
    save();
    const k = chaveDesc(t.desc),
      n = k ? [...db.tx, ...db.compras].filter(x => x.id !== t.id && chaveDesc(x.desc) === k).length : 0;
    toast(
      d.v === 'p'
        ? `Pontual. ${k && n ? `Aprendi: "${k}" fica fora da média (${n} outro${n > 1 ? 's' : ''} parecido${n > 1 ? 's' : ''}).` : 'Fora da média do dia a dia.'}`
        : 'Entra na média do dia a dia.'
    );
  };
  SUBS.gastos = () => {
    const key = ymKey(ym.y, ym.m),
      pk = keyAdd(key, -1),
      base = scope().filter(isFlux);
    /* lançamentos reais do mês + (opcional) previstos: parcelas de dívida e contas recorrentes ainda não pagas */
    const prevDe = k =>
      occsValidas(k)
        .filter(o => !o.real)
        .map(occPseudo)
        .filter(t => t.valor < 0 && inScope(t));
    const mes = (k, comPrev) => {
      const real = base.filter(t => t.data.slice(0, 7) === k);
      return comPrev ? real.concat(prevDe(k)) : real;
    };
    const l = mes(key, gdPrev),
      lp = mes(pk, gdPrev),
      gp = gastosPorCat(l),
      gq = gastosPorCat(lp);
    const soma = o => Object.values(o).reduce((s, v) => s + (v > 0 ? v : 0), 0),
      tot = soma(gp),
      totp = soma(gq),
      nPrev = prevDe(key).length;
    const nav = `<div class="gd-nav"><button class="iconbtn" data-act="mprev" aria-label="Mês anterior">${ICON.left}</button><b>${MESES[ym.m]} ${ym.y}</b><button class="iconbtn" data-act="mnext" aria-label="Próximo mês" style="transform:scaleX(-1)">${ICON.left}</button></div>`;
    const seg = `<div class="seg" style="margin-bottom:12px">${[
      ['1', 'Realizado + previsto'],
      ['0', 'Só realizado']
    ]
      .map(
        ([k, n]) =>
          `<button class="${(gdPrev ? '1' : '0') === k ? 'on' : ''}" data-act="gdprev" data-v="${k}">${n}</button>`
      )
      .join('')}</div>`;
    const cab = `<h3 style="margin-bottom:6px">Gastos por categoria</h3>${nav}${seg}`;
    if (!tot)
      return `${cab}<div class="card"><div class="empty">Sem despesas neste mês${gdPrev ? '' : nPrev ? `. Há ${nPrev} conta${nPrev > 1 ? 's' : ''} prevista${nPrev > 1 ? 's' : ''}: toque em “Realizado + previsto”` : ''}.</div></div>`;
    const pct = v => ((v / tot) * 100 < 1 ? '<1%' : Math.round((v / tot) * 100) + '%');
    const delta = (v, p) => {
      if (!totp) return '';
      if (!p) return v ? '<span class="gd-d">novo no mês</span>' : '';
      const d = v - p,
        r = Math.round((d / p) * 100);
      return `<span class="gd-d ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${Math.abs(r)}% vs ${MESES[addM(ym.y, ym.m, -1).m].slice(0, 3)}</span>`;
    };
    const grupos = {};
    Object.entries(gp)
      .filter(x => x[1] > 0.004)
      .forEach(([id, v]) => {
        const c = CATS.find(x => x.id === id) || catOf(id),
          g = c.mei ? 'MEI' : c.g || grupoBase(c.id);
        grupos[g] = grupos[g] || { g, v: 0, p: 0, l: [] };
        grupos[g].v += v;
        grupos[g].p += gq[id] || 0;
        grupos[g].l.push([id, v]);
      });
    Object.entries(gq).forEach(([id, v]) => {
      if (gp[id] > 0.004 || !(v > 0)) return;
      const c = CATS.find(x => x.id === id) || catOf(id),
        g = c.mei ? 'MEI' : c.g || grupoBase(c.id);
      if (grupos[g]) grupos[g].p += v;
    });
    const gs = Object.values(grupos).sort((a, b) => b.v - a.v),
      maior = gs[0],
      nTx = l.filter(t => t.valor < 0 || t.estorno).length;
    gs.forEach(gr => {
      gr.l.sort((a, b) => b[1] - a[1]);
      gr.cor = catOf(gr.l[0][0]).cor;
    });
    /* gráfico 1: rosca por categoria-mãe */
    const rosca = `<div class="card"><h3 style="font-size:1rem;margin-bottom:8px">Distribuição por categoria</h3><div class="dg-wrap">${donutG(
      gs.map(g => [g.cor, g.v]),
      tot
    )}</div><div class="dg-leg">${gs.map(g => `<div><i style="background:${g.cor}"></i>${esc(g.g)}<em>${pct(g.v)}</em></div>`).join('')}</div></div>`;
    /* gráfico 2: evolução dos últimos 6 meses (realizado + previsto) */
    const ks = Array.from({ length: 6 }, (_, i) => keyAdd(key, i - 5)),
      ser = ks.map(k => {
        const r = soma(gastosPorCat(mes(k, false))),
          t = gdPrev ? soma(gastosPorCat(mes(k, true))) : r;
        return { k, r, p: Math.max(0, t - r) };
      });
    const mxv = Math.max(...ser.map(x => x.r + x.p), 1),
      H = 100,
      slot = 320 / 6,
      bw = 30;
    const evo = `<div class="card"><h3 style="font-size:1rem;margin-bottom:4px">Evolução dos gastos</h3><svg viewBox="0 0 320 146" width="100%" style="stroke:none">${ser
      .map((x, i) => {
        const cx = slot * (i + 0.5),
          hr = (x.r / mxv) * H,
          hp = (x.p / mxv) * H,
          sel = x.k === key,
          yb = 118;
        return `<g data-act="gdmes" data-k="${x.k}" style="cursor:pointer"><rect x="${cx - slot / 2}" y="0" width="${slot}" height="146" fill="transparent"/><rect x="${cx - bw / 2}" y="${yb - hr}" width="${bw}" height="${Math.max(hr, x.r ? 2 : 0)}" rx="5" style="fill:var(--olive-dark);opacity:${sel ? 1 : 0.35}"/>${x.p ? `<rect x="${cx - bw / 2}" y="${yb - hr - hp}" width="${bw}" height="${hp}" rx="5" style="fill:var(--gold);opacity:${sel ? 0.85 : 0.35}"/>` : ''}<text x="${cx}" y="${yb - hr - hp - 5}" text-anchor="middle" style="fill:var(--${sel ? 'heading' : 'muted'});font:${sel ? 600 : 400} 10px Inter">${x.r + x.p ? kfmt(x.r + x.p) : ''}</text><text x="${cx}" y="136" text-anchor="middle" style="fill:var(--${sel ? 'heading' : 'muted'});font:${sel ? 600 : 400} 10px Inter">${MESES[keyParts(x.k).m].slice(0, 3)}</text></g>`;
      })
      .join('')}</svg>
    <div class="small muted" style="display:flex;gap:14px"><span><span style="color:var(--olive-dark)">●</span> Realizado</span>${gdPrev ? '<span><span style="color:var(--gold)">●</span> Previsto</span>' : ''}<span style="margin-left:auto">toque num mês para abrir</span></div></div>`;
    const txsDe = id =>
      l
        .filter(
          t =>
            (t.valor < 0 || t.estorno) &&
            (t.parts && t.parts.length ? t.parts.some(p => p.cat === id) : t.cat === id)
        )
        .sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
    const linha = ([id, v], gm) => {
      const c = catOf(id),
        lim = db.prefs.orcOff ? undefined : orcLim(id, ymKey(ym.y, ym.m)),
        aberto = gdSel === id,
        ts = aberto ? txsDe(id) : [];
      return `<div class="gd-r ${aberto ? 'on' : ''}" data-act="gdsel" data-id="${id}">${catIc(c, 30)}<div class="gr-m"><div class="gr-t"><b>${esc(c.nome)}</b><span>${brl(v)} <em>${pct(v)}</em></span></div><div class="gr-b"><i style="width:${Math.max(3, (v / gm) * 100)}%;background:${c.cor}"></i></div><div class="gd-s">${delta(v, gq[id] || 0)}${lim > 0 ? `<span class="gd-d ${v > lim ? 'up' : ''}">${Math.round((v / lim) * 100)}% do limite (${brl(lim)})</span>` : ''}</div></div></div>${aberto ? `<div class="gd-tx"><div class="small muted" style="padding:4px 0">${ts.length} lançamento${ts.length === 1 ? '' : 's'}${ts.length ? ` · média ${brl(v / ts.length)}` : ''}</div>${ts.slice(0, 15).map(txItem).join('')}${ts.length > 15 ? `<div class="small muted" style="padding:6px 0">+ ${ts.length - 15} lançamentos menores. Veja todos em Lançamentos.</div>` : ''}</div>` : ''}`;
    };
    return `${cab}
    <div class="tiles"><div><span>Total gasto</span><b>${brl(tot)}</b></div><div><span>vs mês anterior</span><b class="${!totp ? '' : tot > totp ? 'neg' : 'pos'}">${totp ? (tot > totp ? '+' : '−') + brl(Math.abs(tot - totp)) : '—'}</b></div><div><span>Lançamentos</span><b>${nTx}</b></div></div>
    <div style="height:10px"></div>${rosca}${evo}
    <p class="small muted" style="margin:4px 0 10px">Maior categoria: <b>${esc(maior.g)}</b> (${pct(maior.v)} dos gastos). Toque em uma categoria para ver os lançamentos dela.</p>
    ${gs
      .map(gr => {
        const gm = Math.max(...gr.l.map(x => x[1]));
        return `<div class="card gd"><div class="gd-h"><i class="cic" style="--c:${gr.cor};width:32px;height:32px">${icSvg(GRUPO_IC[gr.g] || 'tag', 18)}</i><div class="gr-m"><div class="gr-t"><b style="font-size:1.02rem">${esc(gr.g)}</b><span>${brl(gr.v)} <em>${pct(gr.v)}</em></span></div>${delta(gr.v, gr.p)}</div></div>${gr.l.map(x => linha(x, gm)).join('')}</div>`;
      })
      .join('')}`;
  };
  ACT.quebrar = (b, d) => quebraSheet(d.id);
  ACT.antecip = (b, d) => antecipSheet(d.id);
  ACT.estorno = (b, d) => estornoSheet(d.id);
  ACT.reemb = (b, d) => reembSheet(d.id);

  /* ---------- Dívidas, investimentos e patrimônio ---------- */
  function mediaMensal() {
    const keys = [1, 2, 3].map(k => keyAdd(curKey(), -k)),
      fd = firstDate(),
      all = allTx();
    let n = 0,
      r = 0,
      d = 0;
    keys.forEach(k => {
      if (k + '-28' < fd) return;
      const q = rd(all.filter(t => t.data.slice(0, 7) === k));
      if (q.r || q.d) {
        n++;
        r += q.r;
        d += q.d;
      }
    });
    if (!n) {
      const q = rd(all.filter(t => t.data.slice(0, 7) === curKey()));
      return { r: q.r, d: q.d, n: 1 };
    }
    return { r: r / n, d: d / n, n };
  }
  const nPagar = (S, P, r) =>
    r > 0
      ? P <= r * S
        ? Infinity
        : Math.ceil(-Math.log(1 - (r * S) / P) / Math.log(1 + r))
      : Math.ceil(S / P);
  const fimDiv = d => {
    const k = d.parcelas - divPagas(d);
    return k > 0 ? mesAno(keyAdd(curKey(), k - 1)) : 'quitada';
  };
  /** Quanto ainda falta pagar, por categoria: parcelas de dívidas + parcelas futuras de compras no cartão. */
  function dividasPorCat() {
    const por = {},
      add = (cat, it) => {
        const g = (por[cat] = por[cat] || { cat, v: 0, itens: [] });
        g.v += it.total;
        g.itens.push(it);
      };
    db.dividas.forEach(d => {
      const rest = d.parcelas - divPagas(d);
      if (rest <= 0) return;
      add(d.cat || 'divida', {
        nome: d.nome,
        rest,
        parc: d.valorParcela,
        total: rest * d.valorParcela,
        fim: fimDiv(d),
        orig: 'Dívida',
        act: `data-act="editdiv" data-id="${d.id}"`
      });
    });
    db.cards.forEach(c => {
      const m = {};
      cardParcelas(c).forEach(p => {
        if (p.sintetico || !(p.n > 1) || p.estorno || paga(c, p.fat)) return;
        const x = (m[p.cid] = m[p.cid] || { p, rest: 0, total: 0, fim: p.fat });
        x.rest++;
        x.total += -p.valor;
        if (p.fat > x.fim) x.fim = p.fat;
      });
      Object.values(m).forEach(x =>
        add(x.p.cat || 'outros', {
          nome: x.p.desc.replace(/\s*\(\d+\/\d+\)$/, ''),
          rest: x.rest,
          parc: x.total / x.rest,
          total: x.total,
          fim: mesAno(x.fim),
          orig: 'Cartão ' + c.nome,
          act: `data-act="edit" data-id="${x.p.cid}"`
        })
      );
    });
    return Object.values(por).sort((a, b) => b.v - a.v);
  }
  let dvSel = null;
  ACT.dvsel = (b, d) => {
    dvSel = dvSel === d.id ? null : d.id;
  };
  function dividaCatCard() {
    const gs = dividasPorCat(),
      tot = gs.reduce((s, g) => s + g.v, 0);
    if (!tot) return '';
    const pc = v => ((v / tot) * 100 < 1 ? '<1%' : Math.round((v / tot) * 100) + '%'),
      mx = gs[0].v,
      n = gs.reduce((s, g) => s + g.itens.length, 0);
    return `<div class="card"><h3>Dívida por categoria</h3><div class="small muted" style="margin:-4px 0 8px">Quanto ainda falta pagar em parcelas, somando dívidas e compras parceladas no cartão.</div>
    <div class="numbig">${brl(tot)} <span class="small muted">em ${n} parcelamento${n > 1 ? 's' : ''}</span></div>
    <div class="stackbar">${gs.map(g => `<i style="flex:${g.v};background:${catOf(g.cat).cor}" title="${esc(catOf(g.cat).nome)}"></i>`).join('')}</div>
    ${gs
      .map(g => {
        const c = catOf(g.cat),
          ab = dvSel === g.cat;
        return `<div class="gd-r ${ab ? 'on' : ''}" data-act="dvsel" data-id="${g.cat}">${catIc(c, 30)}<div class="gr-m"><div class="gr-t"><b>${esc(c.nome)}</b><span>${brl(g.v)} <em>${pc(g.v)}</em></span></div><div class="gr-b"><i style="width:${Math.max(3, (g.v / mx) * 100)}%;background:${c.cor}"></i></div><div class="gd-s"><span class="gd-d">${g.itens.length} parcelamento${g.itens.length > 1 ? 's' : ''}</span></div></div></div>
      ${
        ab
          ? `<div class="gd-tx">${g.itens
              .sort((x, y) => y.total - x.total)
              .map(
                i =>
                  `<div class="item" ${i.act}><div class="mid"><b>${esc(i.nome)}</b><span>${i.rest} parcela${i.rest > 1 ? 's' : ''} de ${brl(i.parc)} · até ${i.fim} · ${esc(i.orig)}</span></div><div class="val">${brl(i.total)}</div></div>`
              )
              .join('')}</div>`
          : ''
      }`;
      })
      .join('')}</div>`;
  }
  function vDividas() {
    const ativas = db.dividas.filter(d => divPagas(d) < d.parcelas),
      tot = ativas.reduce((s, d) => s + divSaldo(d), 0),
      par = ativas.reduce((s, d) => s + d.valorParcela, 0),
      m = mediaMensal(),
      pc = m.r ? (par / m.r) * 100 : 0,
      contr = db.dividas.reduce((a, d) => a + d.parcelas * d.valorParcela, 0),
      pago = db.dividas.reduce((a, d) => a + Math.min(divPagas(d), d.parcelas) * d.valorParcela, 0);
    const maiorJ = ativas.length > 1 ? ativas.slice().sort((x, y) => y.taxa - x.taxa)[0] : null;
    const fimMax = ativas.length ? ativas.map(d => d.parcelas - divPagas(d)).reduce((x, y) => Math.max(x, y), 0) : 0;
    const dh = db.dividas.length
      ? plHero(
          'Falta pagar',
          brl(contr - pago),
          ativas.length
            ? `Parcelas de <b>${brl(par)}</b> por mês, ${Math.round(pc)}% da sua renda${pc > 30 ? ': acima dos 30% recomendados.' : ', dentro do limite saudável de 30%.'} Livre de dívidas em <b>${mesAno(keyAdd(curKey(), fimMax - 1))}</b>.`
            : 'Nenhuma dívida ativa. Tudo quitado.',
          pc > 30 ? 'warn' : 'ok',
          `<div class="plbar"><i style="width:${contr ? Math.min(100, (pago / contr) * 100) : 0}%"></i></div><div class="plh-f"><span>Total contratado ${brl(contr)}</span><span>Já pago ${brl(pago)}</span><span>Saldo devedor hoje ${brl(tot)}</span></div>`
        )
      : `<div class="card"><h3>Dívidas</h3><div class="small muted">Cadastre financiamentos e empréstimos para acompanhar o saldo devedor e simular a quitação.</div></div>`;
    return `${dh}
    ${dividaCatCard()}
    ${
      db.dividas
        .map(d => {
          const pg = divPagas(d),
            p = Math.min(100, (pg / d.parcelas) * 100);
          return `<div class="card" data-act="editdiv" data-id="${d.id}" style="cursor:pointer"><div class="inst-top"><b style="font-family:Fraunces,serif;font-size:1.05rem">${esc(d.nome)}</b><span>${brl(divSaldo(d))}</span></div>${maiorJ && maiorJ.id === d.id && d.taxa > 0 ? '<div class="small" style="margin:-2px 0 6px"><span class="orc-pill warn">Maior juro: priorize esta</span></div>' : ''}<div class="small muted" style="margin-bottom:8px">${esc(d.tipo)} · ${esc(d.credor)} · juros ${String(d.taxa).replace('.', ',')}% a.m.<br>Total ${brl(d.parcelas * d.valorParcela)} · pago ${brl(Math.min(pg, d.parcelas) * d.valorParcela)} · falta ${brl((d.parcelas - Math.min(pg, d.parcelas)) * d.valorParcela)}</div>
        <div class="bar"><i style="width:${p}%"></i></div><div class="small muted" style="margin-top:6px">${Math.min(pg, d.parcelas)} de ${d.parcelas} parcelas pagas · ${d.parcelas - Math.min(pg, d.parcelas)} restantes · ${brl(d.valorParcela)}/mês · termina em ${fimDiv(d)}</div></div>`;
        })
        .join('') ||
      '<div class="empty">Nenhuma dívida cadastrada. Cadastre financiamentos e empréstimos para acompanhar o saldo devedor e simular a quitação.</div>'
    }
    <button class="btn ghost" style="width:100%" data-act="newdiv">Nova dívida ou financiamento</button>`;
  }
  function divSheet(id) {
    const d = id ? db.dividas.find(x => x.id === id) : null;
    if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
    const tp = ['Financiamento', 'Empréstimo', 'Cartão (rotativo ou parcelado)', 'Outra'].map(x => [x, x]),
      f = (k, def) => (d ? d[k] : def);
    sheet(`<h3>${d ? 'Editar dívida' : 'Nova dívida'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome</label><input id="d-nome" placeholder="Ex.: Financiamento do apartamento" value="${d ? esc(d.nome) : ''}"></div>
    <div class="two"><div class="field"><label>Tipo</label><select id="d-tipo">${opts(tp, f('tipo', 'Financiamento'))}</select></div><div class="field"><label>Credor</label><input id="d-cred" placeholder="Banco" value="${d ? esc(d.credor) : ''}"></div></div>
    <div class="two"><div class="field"><label>Nº de parcelas</label><input id="d-n" type="number" min="1" value="${f('parcelas', '')}"></div><div class="field"><label>Valor da parcela</label><input id="d-p" inputmode="decimal" value="${d ? String(d.valorParcela).replace('.', ',') : ''}"></div></div>
    <div class="two"><div class="field"><label>Juros (% ao mês)</label><input id="d-t" inputmode="decimal" value="${d ? String(d.taxa).replace('.', ',') : ''}"></div><div class="field"><label>Dia do vencimento</label><select id="d-dia">${opts(
      Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]),
      f('dia', 10)
    )}</select></div></div>
    <div class="field"><label>Categoria do gasto</label><select id="d-cat">${catOpts('out', d && d.cat ? d.cat : 'divida')}</select></div>
    <div class="two"><div class="field"><label>Conta que paga</label><select id="d-conta">${accOpts(d ? d.conta : db.accounts[0].id)}</select></div><div class="field"><label>Parcelas já pagas antes do app</label><input id="d-pa" type="number" min="0" value="${f('pagasAntes', 0)}"></div></div>
    ${d ? `<div class="prevbox"><b>Saldo devedor estimado: ${brl(divSaldo(d))}</b><br>${divPagas(d)} de ${d.parcelas} pagas · termina em ${fimDiv(d)}</div><div class="xrow"><button class="btn ghost sm" data-act="simdiv" data-id="${d.id}">Simular quitação</button><button class="btn ghost sm" data-act="amortdiv" data-id="${d.id}">Amortizar</button></div>` : ''}
    <div class="actions">${d ? '<button class="btn danger" id="d-del">Excluir</button>' : ''}<button class="btn" id="d-ok">Salvar</button></div>`);
    if (d)
      $('#d-del').onclick = () => {
        db.dividas = db.dividas.filter(x => x.id !== d.id);
        save();
        closeSheet();
        render();
        toast('Dívida excluída');
      };
    $('#d-ok').onclick = () => {
      const nome = $('#d-nome').value.trim(),
        n = +$('#d-n').value,
        p = num($('#d-p').value),
        t = num($('#d-t').value);
      if (!nome || !(n > 0) || !(p > 0)) return toast('Informe nome, parcelas e valor da parcela');
      const o = {
        nome,
        tipo: $('#d-tipo').value,
        credor: $('#d-cred').value.trim() || '—',
        parcelas: n,
        valorParcela: p,
        taxa: isNaN(t) ? 0 : t,
        dia: +$('#d-dia').value,
        conta: $('#d-conta').value,
        pagasAntes: +$('#d-pa').value || 0,
        cat: $('#d-cat').value
      };
      if (d) Object.assign(d, o);
      else db.dividas.push({ id: 'd' + Date.now(), ...o });
      save();
      closeSheet();
      render();
      toast('Dívida salva');
    };
  }
  function simDivSheet(id) {
    const d = db.dividas.find(x => x.id === id);
    if (!d) return;
    const S = divSaldo(d),
      P = d.valorParcela,
      r = d.taxa / 100,
      k = d.parcelas - divPagas(d);
    if (k <= 0) return toast('Esta dívida já está quitada');
    sheet(`<h3>Simular quitação<button data-act="close">×</button></h3><p class="muted small">${esc(d.nome)} · saldo devedor estimado ${brl(S)} · ${k} parcelas restantes de ${brl(P)}.</p>
    <div class="two"><div class="field"><label>Pagar a mais por mês</label><input id="sm-e" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Amortização única hoje</label><input id="sm-a" inputmode="decimal" placeholder="0,00"></div></div><div class="prevbox" id="sm-r"></div>
    <div class="small muted">Estimativa pela tabela Price com a taxa informada. Peça ao credor o valor de quitação e o desconto de juros antecipados.</div>`);
    const calc = () => {
      const E = num($('#sm-e').value) || 0,
        A = Math.min(S, num($('#sm-a').value) || 0),
        n0 = nPagar(S - A, P + E, r),
        totAtual = P * k,
        tot =
          (P + E) * Math.max(0, n0 - 1) +
          Math.min(
            P + E,
            (S - A) * Math.pow(1 + r, n0) - (((P + E) * (Math.pow(1 + r, n0) - 1)) / (r || 1)) * (r ? 1 : 0)
          );
      const total2 = isFinite(n0) ? A + (P + E) * n0 : Infinity,
        econ = totAtual - total2;
      $('#sm-r').innerHTML =
        `Hoje: <b>${k} meses</b> · total a pagar ${brl(totAtual)} (juros ${brl(totAtual - S)})<br>${isFinite(n0) ? `Com a simulação: <b>${n0} meses</b> (${k - n0 > 0 ? `<span class="pos">${k - n0} a menos</span>` : 'igual'}) · termina em ${mesAno(keyAdd(curKey(), n0 - 1))}<br>Economia estimada de juros: <b class="${econ > 0 ? 'pos' : ''}">${brl(Math.max(0, econ))}</b>` : '<span class="neg">Com este valor a dívida não amortiza.</span>'}<br>Quitar tudo hoje custaria cerca de <b>${brl(S)}</b>.`;
    };
    $('#sm-e').oninput = calc;
    $('#sm-a').oninput = calc;
    calc();
  }
  function amortSheet(id) {
    const d = db.dividas.find(x => x.id === id);
    if (!d) return;
    const S = divSaldo(d),
      P = d.valorParcela,
      r = d.taxa / 100;
    sheet(`<h3>Amortizar dívida<button data-act="close">×</button></h3><p class="muted small">${esc(d.nome)} · saldo ${brl(S)}. O valor entra como pagamento extra e reduz o número de parcelas restantes (a parcela continua a mesma).</p>
    <div class="field"><label>Valor da amortização</label><input class="amount" id="am-v" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Pago com a conta</label><select id="am-c">${accOpts(d.conta)}</select></div><div class="prevbox" id="am-p"></div><div class="actions"><button class="btn" id="am-ok">Amortizar</button></div>`);
    const calc = () => {
      const A = Math.min(S, num($('#am-v').value) || 0),
        n = nPagar(S - A, P, r);
      $('#am-p').innerHTML =
        A > 0
          ? `Saldo depois: <b>${brl(S - A)}</b><br>Parcelas restantes: de ${d.parcelas - divPagas(d)} para <b>${S - A <= 0.5 ? 0 : n}</b>`
          : 'Informe o valor para ver o efeito.';
    };
    $('#am-v').oninput = calc;
    calc();
    $('#am-ok').onclick = () => {
      const A = num($('#am-v').value);
      if (!(A > 0) || A > S + 0.01) return toast('Valor inválido');
      const n = A >= S - 0.5 ? 0 : nPagar(S - A, P, r);
      db.tx.push({
        id: 't' + Date.now(),
        data: TODAY,
        desc: 'Amortização — ' + d.nome,
        valor: -A,
        cat: 'divida',
        conta: $('#am-c').value
      });
      d.parcelas = divPagas(d) + n;
      save();
      closeSheet();
      render();
      toast(n ? 'Amortização registrada' : 'Dívida quitada');
    };
  }
  ACT.newdiv = () => divSheet();
  ACT.editdiv = (b, d) => divSheet(d.id);
  ACT.simdiv = (b, d) => simDivSheet(d.id);
  ACT.amortdiv = (b, d) => amortSheet(d.id);

  const endOf = key => {
    const p = keyParts(key);
    return iso(p.y, p.m, dim(p.y, p.m));
  };
  function patrimonioEm(key) {
    const asof = key === curKey() ? TODAY : endOf(key);
    const contas = pfContas().reduce(
      (s, a) => s + a.inicial + sum(db.tx.filter(t => t.conta === a.id && t.data <= asof)),
      0
    );
    const inv = db.invest.reduce((s, i) => {
      const hs = (i.hist || []).filter(h => h.mes <= key);
      return s + (key === curKey() ? i.atual : hs.length ? hs[hs.length - 1].valor : 0);
    }, 0);
    const div = db.dividas.reduce((s, d) => {
      const k =
          d.parcelas - ((d.pagasAntes || 0) + db.tx.filter(t => t.divida === d.id && t.data <= asof).length),
        r = d.taxa / 100;
      return s + (k <= 0 ? 0 : r ? (d.valorParcela * (1 - Math.pow(1 + r, -k))) / r : d.valorParcela * k);
    }, 0);
    let fat = 0;
    db.cards.forEach(c =>
      cardParcelas(c).forEach(p => {
        if (fechaDe(p.fat, c) > asof) return;
        const pg = db.faturas[c.id + '|' + p.fat];
        if (pg && pg.em <= asof) return;
        fat -= p.valor;
      })
    );
    return { contas, inv, div, fat, liq: contas + inv - div - fat };
  }
  function serieLiquida() {
    const fd = firstDate();
    if (fd === '9999-99-99') return [];
    const ini = fd.slice(0, 7),
      out = [];
    for (let k = 11; k >= 0; k--) {
      const key = keyAdd(curKey(), -k);
      if (key >= ini) out.push({ key, v: patrimonioEm(key).liq });
    }
    return out;
  }
  function linha(serie, h = 110) {
    if (serie.length < 2)
      return '<div class="small muted">Precisamos de pelo menos 2 meses de histórico para mostrar a evolução.</div>';
    const W = 320,
      vs = serie.map(x => x.v),
      mn = Math.min(...vs),
      mx = Math.max(...vs),
      rg = mx - mn || 1,
      X = i => 8 + (i * (W - 16)) / (serie.length - 1),
      Y = v => 10 + (1 - (v - mn) / rg) * (h - 30);
    const pts = serie.map((x, i) => `${X(i).toFixed(1)},${Y(x.v).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 ${W} ${h}" width="100%" style="stroke:none"><polygon points="${X(0)},${h - 18} ${pts} ${X(serie.length - 1)},${h - 18}" style="fill:var(--olive);opacity:.18"/><polyline points="${pts}" style="fill:none;stroke:var(--olive-dark);stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round"/><circle cx="${X(serie.length - 1)}" cy="${Y(vs[vs.length - 1])}" r="4" style="fill:var(--gold)"/>
    <text x="8" y="${h - 4}" style="fill:var(--muted);font:10px Inter">${mesAno(serie[0].key)}</text><text x="${W - 8}" y="${h - 4}" text-anchor="end" style="fill:var(--muted);font:10px Inter">${mesAno(serie[serie.length - 1].key)}</text></svg>`;
  }
  const TIPOS_INV = ['Renda fixa', 'Renda variável', 'Fundos', 'Previdência', 'Cripto', 'Outro'];
  const INV_COR = {
    'Renda fixa': '#2b8a66',
    'Renda variável': '#c97a1e',
    Fundos: '#6a4c93',
    Previdência: '#2f6f8f',
    Cripto: '#c0433b',
    Outro: '#9c8f7a'
  };
  SUBS.pat = () => {
    const pa = patrimonioEm(curKey()),
      ser = serieLiquida(),
      tot = db.invest.reduce((s, i) => s + i.atual, 0),
      apl = db.invest.reduce((s, i) => s + i.aplicado, 0),
      aloc = {};
    db.invest.forEach(i => {
      aloc[i.tipo] = (aloc[i.tipo] || 0) + i.atual;
    });
    const alocL = Object.entries(aloc).sort((a, b) => b[1] - a[1]);
    const var12 = ser.length > 1 ? ser[ser.length - 1].v - ser[0].v : 0;
    return `<h3 style="margin-bottom:10px">Patrimônio e investimentos</h3>${hero('Patrimônio líquido', brl(pa.liq), ser.length > 1 ? `${var12 >= 0 ? '+' : '−'}${brl(Math.abs(var12))} desde ${mesAno(ser[0].key)}` : 'contas + investimentos − dívidas − faturas')}
    <div class="card"><h3>Evolução do patrimônio</h3>${linha(ser)}</div>
    <div class="card"><h3>Composição</h3><div class="lg"><div><i style="background:var(--olive-dark)"></i>Contas<em>${brl(pa.contas)}</em></div><div><i style="background:var(--gold)"></i>Investimentos<em>${brl(pa.inv)}</em></div><div><i style="background:var(--red)"></i>Dívidas<em>−${brl(pa.div)}</em></div><div><i style="background:var(--muted)"></i>Faturas fechadas<em>−${brl(pa.fat)}</em></div></div></div>
    <div class="card"><h3>Investimentos <small>${brl(tot)}${apl ? ` · ${tot >= apl ? '+' : ''}${((tot / apl - 1) * 100).toFixed(1).replace('.', ',')}%` : ''}</small></h3>
      ${alocL.length ? `<div class="alloc">${alocL.map(([t, v]) => `<i style="width:${(v / tot) * 100}%;background:${INV_COR[t] || '#999'}" title="${esc(t)}"></i>`).join('')}</div><div class="cal-leg" style="margin-bottom:6px">${alocL.map(([t, v]) => `<span><i class="dt" style="background:${INV_COR[t] || '#999'}"></i>${esc(t)} ${Math.round((v / tot) * 100)}%</span>`).join('')}</div>` : ''}
      ${
        db.invest
          .map(i => {
            const g = i.atual - i.aplicado;
            return `<div class="item" data-act="editinv" data-id="${i.id}"><div class="dot" style="background:${INV_COR[i.tipo] || '#999'}">${esc(i.nome.slice(0, 2))}</div><div class="mid"><b>${esc(i.nome)}</b><span>${esc(i.tipo)} · ${esc(i.inst || '')} · <b class="${g >= 0 ? 'pos' : 'neg'}">${g >= 0 ? '+' : ''}${i.aplicado ? ((g / i.aplicado) * 100).toFixed(1).replace('.', ',') : '0'}%</b></span></div><div class="val">${brl(i.atual)}</div></div>`;
          })
          .join('') ||
        '<div class="empty">Cadastre seus investimentos para acompanhar a evolução do patrimônio.</div>'
      }
      <button class="btn ghost" style="width:100%;margin-top:10px" data-act="newinv">Novo investimento</button></div>`;
  };
  function invSheet(id) {
    const i = id ? db.invest.find(x => x.id === id) : null;
    sheet(`<h3>${i ? 'Editar investimento' : 'Novo investimento'}<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="iv-n" placeholder="Ex.: Tesouro Selic" value="${i ? esc(i.nome) : ''}"></div>
    <div class="two"><div class="field"><label>Tipo</label><select id="iv-t">${opts(
      TIPOS_INV.map(x => [x, x]),
      i ? i.tipo : 'Renda fixa'
    )}</select></div><div class="field"><label>Instituição</label><input id="iv-i" value="${i ? esc(i.inst || '') : ''}"></div></div>
    <div class="two"><div class="field"><label>Total aplicado</label><input id="iv-a" inputmode="decimal" value="${i ? String(i.aplicado).replace('.', ',') : ''}"></div><div class="field"><label>Valor atual</label><input id="iv-v" inputmode="decimal" value="${i ? String(i.atual).replace('.', ',') : ''}"></div></div>
    <div class="two"><div class="field"><label>Rendimento estimado (% ao ano)</label><input id="iv-tx" inputmode="decimal" placeholder="Ex.: 10,5" value="${i && i.taxa ? String(i.taxa).replace('.', ',') : ''}"></div><div class="field"><label>&nbsp;</label><label class="chk"><input type="checkbox" id="iv-au" ${i && i.auto ? 'checked' : ''}> Atualizar o valor sozinho</label></div></div>
    <div class="small muted" style="margin:-4px 0 8px">Para renda fixa: o app faz o valor atual crescer dia a dia nessa taxa. Confira com o extrato da corretora de vez em quando.</div>
    ${i ? `<div class="xrow"><button class="btn ghost sm" data-act="aporteinv" data-id="${i.id}">Fazer aporte</button></div>` : ''}<div class="actions">${i ? '<button class="btn danger" id="iv-del">Excluir</button>' : ''}<button class="btn" id="iv-ok">Salvar</button></div>`);
    if (i)
      $('#iv-del').onclick = () => {
        db.invest = db.invest.filter(x => x.id !== i.id);
        save();
        closeSheet();
        render();
        toast('Investimento excluído');
      };
    $('#iv-ok').onclick = () => {
      const nome = $('#iv-n').value.trim(),
        a = num($('#iv-a').value),
        v = num($('#iv-v').value);
      if (!nome || !(v >= 0) || !(a >= 0)) return toast('Informe nome, valor aplicado e valor atual');
      const tx = num($('#iv-tx').value) || 0,
        o = {
          nome,
          tipo: $('#iv-t').value,
          inst: $('#iv-i').value.trim(),
          aplicado: a,
          atual: v,
          taxa: tx,
          auto: !!$('#iv-au').checked && tx > 0,
          ate: TODAY
        };
      const t = i || { id: 'i' + Date.now(), hist: [] };
      Object.assign(t, o);
      t.hist = (t.hist || []).filter(h => h.mes !== curKey());
      t.hist.push({ mes: curKey(), valor: v });
      t.hist.sort((x, y) => x.mes.localeCompare(y.mes));
      if (!i) db.invest.push(t);
      save();
      closeSheet();
      render();
      toast('Investimento salvo');
    };
  }
  function aporteInvSheet(id) {
    const i = db.invest.find(x => x.id === id);
    if (!i || !db.accounts.length) return;
    sheet(`<h3>Aporte em ${esc(i.nome)}<button data-act="close">×</button></h3><p class="muted small">O dinheiro sai da conta e passa a fazer parte do patrimônio. Aportes não contam como despesa.</p>
    <div class="field"><label>Valor</label><input class="amount" id="ap-v" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Conta de origem</label><select id="ap-c">${accOpts(db.accounts[0].id)}</select></div><div class="actions"><button class="btn" id="ap-ok">Aportar</button></div>`);
    $('#ap-ok').onclick = () => {
      const v = num($('#ap-v').value);
      if (!(v > 0)) return toast('Valor inválido');
      db.tx.push({
        id: 't' + Date.now(),
        data: TODAY,
        desc: 'Aplicação — ' + i.nome,
        valor: -v,
        cat: 'invest',
        conta: $('#ap-c').value,
        invest: i.id
      });
      i.aplicado += v;
      i.atual += v;
      i.hist = (i.hist || []).filter(h => h.mes !== curKey());
      i.hist.push({ mes: curKey(), valor: i.atual });
      save();
      closeSheet();
      render();
      toast('Aporte registrado');
    };
  }
  /** Rendimento automático: faz o valor atual crescer na taxa anual estimada desde a última atualização. */
  function rendeInvest() {
    let mudou = false;
    db.invest.forEach(i => {
      if (!i.auto || !(i.taxa > 0) || !i.atual) return;
      const dias = diffDays(i.ate || TODAY, TODAY);
      if (dias < 1) return;
      i.atual = Math.round(i.atual * Math.pow(1 + i.taxa / 100, dias / 365) * 100) / 100;
      i.ate = TODAY;
      i.hist = (i.hist || []).filter(h => h.mes !== curKey());
      i.hist.push({ mes: curKey(), valor: i.atual });
      i.hist.sort((x, y) => x.mes.localeCompare(y.mes));
      mudou = true;
    });
    if (mudou && !AS) {
      save();
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      rendeInvest();
      render();
    }
  });
  ACT.newinv = () => invSheet();
  ACT.editinv = (b, d) => invSheet(d.id);
  ACT.aporteinv = (b, d) => aporteInvSheet(d.id);
  WR.patrimonio = () => {
    const pa = patrimonioEm(curKey()),
      ser = serieLiquida();
    return card(
      'Patrimônio líquido',
      link('goto', 'data-to="pat"', 'detalhes'),
      `<div class="proj-big">${brl(pa.liq)}</div>${linha(ser, 90)}<div class="small muted">Contas ${brl(pa.contas)} · investimentos ${brl(pa.inv)} · dívidas −${brl(pa.div)}</div>`
    );
  };
  MORE.push([
    20,
    'goto',
    'data-to="pat"',
    'wallet',
    'Patrimônio e investimentos',
    'Evolução patrimonial e carteira'
  ]);

  /* ---------- Acerto de contas do casal/família ---------- */
  function acertoCalc() {
    const ps = db.pessoas.map(p => p.id),
      n = ps.length,
      net = Object.fromEntries(ps.map(p => [p, 0]));
    allTx().forEach(t => {
      if (t.previsto || !isFlux(t) || t.valor >= 0 || t.quem !== 'comum') return;
      const o = origemOf(t),
        pg = o && o.dono;
      if (!ps.includes(pg)) return;
      const v = Math.abs(eff(t));
      net[pg] += v;
      ps.forEach(p => {
        net[p] -= v / n;
      });
    });
    (db.acertos || []).forEach(x => {
      if (x.de in net) net[x.de] += x.valor;
      if (x.para in net) net[x.para] -= x.valor;
    });
    const dev = ps
        .filter(p => net[p] < -0.5)
        .map(p => ({ p, v: -net[p] }))
        .sort((a, b) => b.v - a.v),
      cre = ps
        .filter(p => net[p] > 0.5)
        .map(p => ({ p, v: net[p] }))
        .sort((a, b) => b.v - a.v),
      sug = [];
    dev.forEach(d => {
      let r = d.v;
      cre.forEach(c => {
        if (r < 0.5 || c.v < 0.5) return;
        const x = Math.min(r, c.v);
        sug.push({ de: d.p, para: c.p, valor: Math.round(x * 100) / 100 });
        r -= x;
        c.v -= x;
      });
    });
    return { net, sug };
  }
  MORE.push([
    51,
    'goto',
    'data-to="acerto"',
    'swap',
    'Acerto de contas',
    () => (db.prefs.familia ? 'Quem deve a quem na casa' : 'Rachas e reembolsos a receber')
  ]);
  SUBS.acerto = () => {
    const { net, sug } = acertoCalc(),
      rach = rachasPend(),
      aRec = rach.reduce((s, p) => s + p.resta, 0);
    return `<h3 style="margin-bottom:6px">Acerto de contas</h3>${
      db.prefs.familia
        ? `<p class="small muted" style="margin:0 0 10px">Despesas marcadas como “Compartilhado” em “Quem gastou” são divididas por igual entre as ${db.pessoas.length} pessoas. Quem pagou de uma conta própria recebe a diferença.</p>
  <div class="card"><h3>Entre a casa</h3>${sug.length ? sug.map((s, i) => `<div class="item" data-act="acdet" data-i="${i}"><div class="mid"><b>${esc(pessoaNome(s.de))} deve ${brl(s.valor)} a ${esc(pessoaNome(s.para))}</b></div><button class="btn sm" data-act="acertar" data-i="${i}">Registrar acerto</button></div>`).join('') : '<div class="empty">Tudo certo: ninguém deve nada.</div>'}
    ${
      (db.acertos || []).length
        ? `<div class="small muted" style="margin-top:8px">Acertos já registrados: ${(db.acertos || [])
            .slice(-3)
            .map(x => `${fmtD(x.data)} ${esc(pessoaNome(x.de))} → ${esc(pessoaNome(x.para))} ${brl(x.valor)}`)
            .join(' · ')}</div>`
        : ''
    }</div>`
        : '<div class="card"><div class="small muted">Ative o modo casal e família em Mais → Casal e família para dividir despesas entre as pessoas da casa.</div></div>'
    }
  <div class="card"><h3>A receber de outras pessoas <small>${brl(aRec)}</small></h3><div class="small muted" style="margin-bottom:6px">Despesas que você dividiu (racha) e ainda não recebeu de volta. Ao receber (Pix, dinheiro), toque na despesa e registre ou vincule o Pix.</div>${rach.map(p => `<div class="item" data-act="reemb" data-id="${p.src.id}"><div class="mid"><b>${esc(p.src.desc)}</b><span>${fmtD(p.data)} · dividida por ${p.src.rachar}${rachaRecebido(p.src) > 0 ? ` · já recebido ${brl(rachaRecebido(p.src))}` : ''}</span></div><div class="val">${brl(p.resta)}</div></div>`).join('') || '<div class="empty">Nada a receber.</div>'}</div>`;
  };
  ACT.acertar = (b, d) => {
    const s = acertoCalc().sug[+d.i];
    if (!s) return;
    db.acertos = db.acertos || [];
    db.acertos.push({ id: 'z' + Date.now(), data: TODAY, de: s.de, para: s.para, valor: s.valor });
    save();
    toast('Acerto registrado');
  };

  /* ---------- Imposto de Renda: ficha de apoio do ano-calendário ---------- */
  let irAno = null;
  const irDados = ano => {
    const y = String(ano),
      TX = allTx().filter(t => t.data && t.data.slice(0, 4) === y && !t.previsto && isFlux(t));
    const por = (cats, sinal) => {
      const m = {};
      TX.filter(t => cats.includes(t.cat) && (sinal > 0 ? t.valor > 0 : t.valor < 0)).forEach(t => {
        m[t.cat] = (m[t.cat] || 0) + Math.abs(eff(t));
      });
      return m;
    };
    const rend = por(['salario', 'rendim', 'extra'], 1),
      ded = por(['saude', 'educ'], -1);
    const itens = cat =>
      TX.filter(t => t.cat === cat && t.valor < 0)
        .sort((a, b) => Math.abs(eff(b)) - Math.abs(eff(a)))
        .slice(0, 8);
    const mei = meiOn()
      ? TX.filter(t => (catOf(t.cat) || {}).mei && t.valor > 0).reduce((s, t) => s + t.valor, 0)
      : 0;
    const pa = patrimonioEm(+y >= today.getFullYear() ? curKey() : `${y}-12`);
    return {
      ano: y,
      rend,
      ded,
      itens,
      mei,
      bens: { contas: pa.contas, inv: pa.inv },
      div: pa.div + pa.fat,
      invList: db.invest
        .map(i => ({
          nome: i.nome,
          tipo: i.tipo,
          inst: i.inst,
          v:
            +y >= today.getFullYear()
              ? i.atual
              : ((i.hist || []).filter(h => h.mes <= `${y}-12`).slice(-1)[0] || {}).valor || 0
        }))
        .filter(x => x.v > 0)
    };
  };
  const irCSV = d => {
    const L = [['Ficha de apoio ao Imposto de Renda', d.ano], [], ['Rendimentos recebidos', 'Valor']];
    Object.entries(d.rend).forEach(([c, v]) => L.push([catOf(c).nome, v.toFixed(2)]));
    L.push([], ['Despesas possivelmente dedutíveis', 'Valor']);
    Object.entries(d.ded).forEach(([c, v]) => L.push([catOf(c).nome, v.toFixed(2)]));
    L.push([], ['Bens e direitos em 31/12', 'Valor'], ['Saldo em contas', d.bens.contas.toFixed(2)]);
    d.invList.forEach(i =>
      L.push(['Investimento: ' + i.nome + (i.inst ? ' (' + i.inst + ')' : ''), i.v.toFixed(2)])
    );
    L.push([], ['Dívidas e ônus em 31/12', d.div.toFixed(2)]);
    if (d.mei) L.push([], ['Receitas do MEI no ano', d.mei.toFixed(2)]);
    return L.map(r => r.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(';')).join('\n');
  };
  MORE.push([
    14,
    'goto',
    'data-to="ir"',
    'bill',
    'Imposto de Renda',
    'Ficha de apoio com rendimentos, saúde, educação e bens'
  ]);
  SUBS.ir = () => {
    const ano = irAno || today.getFullYear() - 1,
      d = irDados(ano),
      anos = [0, 1, 2].map(k => today.getFullYear() - k),
      tot = o => Object.values(o).reduce((s, v) => s + v, 0);
    const bloco = (t, o, nota) =>
      `<div class="card"><h3>${t} <small>${brl(tot(o))}</small></h3>${
        Object.entries(o)
          .sort((a, b) => b[1] - a[1])
          .map(
            ([c, v]) =>
              `<div class="item" data-act="irc" data-id="${c}" data-ano="${ano}"><div class="mid"><b>${esc(catOf(c).nome)}</b></div><div class="val">${brl(v)}</div></div>`
          )
          .join('') || '<div class="empty">Nada lançado neste ano.</div>'
      }${nota ? `<div class="small muted" style="margin-top:6px">${nota}</div>` : ''}</div>`;
    return `<h3 style="margin-bottom:6px">Imposto de Renda</h3><p class="small muted" style="margin:0 0 10px">Ficha de apoio feita com os seus lançamentos. Ela organiza os números; a declaração e o que pode ou não ser deduzido devem ser conferidos com a CM e com os seus comprovantes.</p>
  <div class="pjchips" style="margin-bottom:10px">${anos.map(y => `<button class="chip ${String(y) === d.ano ? 'on' : ''}" data-act="irano" data-id="${y}">${y}</button>`).join('')}</div>
  ${bloco('Rendimentos recebidos', d.rend, 'Salários, rendimentos e renda extra lançados no ano. Informe também o informe de rendimentos do empregador e do banco.')}
  ${bloco('Despesas possivelmente dedutíveis', d.ded, 'Saúde (consultas, exames, planos) e educação têm regras e limites próprios na declaração. Guarde os recibos.')}
  ${Object.keys(d.ded)
    .map(
      c =>
        `<div class="card"><h3>Maiores lançamentos · ${esc(catOf(c).nome)}</h3>${d
          .itens(c)
          .map(
            t =>
              `<div class="item" data-act="edit" data-id="${t.id}"><div class="mid"><b>${esc(t.desc)}</b><span>${fmtD(t.data)}</span></div><div class="val">${brl(Math.abs(eff(t)))}</div></div>`
          )
          .join('')}</div>`
    )
    .join('')}
  <div class="card"><h3>Bens e direitos em 31/12</h3><div class="item" style="cursor:default"><div class="mid"><b>Saldo em contas</b></div><div class="val">${brl(d.bens.contas)}</div></div>${d.invList.map(i => `<div class="item" style="cursor:default"><div class="mid"><b>${esc(i.nome)}</b><span>${esc(i.tipo)}${i.inst ? ' · ' + esc(i.inst) : ''}</span></div><div class="val">${brl(i.v)}</div></div>`).join('')}</div>
  <div class="card"><h3>Dívidas e ônus em 31/12 <small>${brl(d.div)}</small></h3><div class="small muted">Saldo devedor de financiamentos, empréstimos e faturas em aberto.</div></div>
  ${d.mei ? `<div class="card"><h3>Receitas do MEI no ano <small>${brl(d.mei)}</small></h3><div class="small muted">A declaração anual do MEI (DASN-SIMEI) é separada. Confirme com a CM como informar a parte isenta.</div></div>` : ''}
  <div class="actions"><button class="btn" data-act="ircsv">Exportar para Excel (CSV)</button></div>`;
  };
  ACT.irano = (b, d) => {
    irAno = +d.id;
  };
  ACT.ircsv = () =>
    exportSheet(
      'Exportar ficha do IR',
      irCSV(irDados(irAno || today.getFullYear() - 1)),
      `ficha-ir-${irAno || today.getFullYear() - 1}.csv`
    );

  /* ---------- Relatórios e exportação ---------- */
  let relSeg = 'mes',
    relN = 6;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lin = (x, good, bad) => clamp((bad - x) / (bad - good));
  function relMeses() {
    const fd = firstDate(),
      ini = fd === '9999-99-99' ? curKey() : fd.slice(0, 7),
      out = [];
    for (let k = relN - 1; k >= 0; k--) {
      const key = keyAdd(curKey(), -k);
      if (key >= ini) out.push(key);
    }
    return out.length ? out : [curKey()];
  }
  function relDados() {
    const all = allTx(),
      keys = relMeses(),
      a = keys[0],
      z = keys[keys.length - 1],
      inR = (t, x, y) => t.data.slice(0, 7) >= x && t.data.slice(0, 7) <= y,
      rng = all.filter(t => inR(t, a, z));
    if (relSeg === 'mes')
      return {
        titulo: 'Mês a mês',
        cab: [
          ['Mês', 'txt'],
          ['Receitas', 'brl'],
          ['Despesas', 'brl'],
          ['Resultado', 'brl'],
          ['Poupança', 'pct']
        ],
        linhas: keys.map(k => {
          const q = rd(all.filter(t => t.data.slice(0, 7) === k));
          return [mesAno(k), q.r, q.d, q.r - q.d, q.r ? ((q.r - q.d) / q.r) * 100 : null];
        })
      };
    if (relSeg === 'cat') {
      const g = gastosPorCat(rng),
        pk = keys.map(k => keyAdd(k, -keys.length)),
        pg = gastosPorCat(all.filter(t => inR(t, pk[0], pk[pk.length - 1]))),
        tot = Object.values(g).reduce((s, v) => s + v, 0) || 1;
      return {
        titulo: 'Por categoria',
        cab: [
          ['Categoria', 'txt'],
          ['Total', 'brl'],
          ['% do total', 'pct'],
          ['Período anterior', 'brl'],
          ['Variação', 'pct']
        ],
        linhas: Object.entries(g)
          .sort((x, y) => y[1] - x[1])
          .map(([c, v]) => [
            catOf(c).nome,
            v,
            (v / tot) * 100,
            pg[c] || 0,
            pg[c] ? ((v - pg[c]) / pg[c]) * 100 : null
          ])
      };
    }
    if (relSeg === 'conta') {
      const L = db.accounts.map(c => {
        const q = rd(db.tx.filter(t => t.conta === c.id && inR(t, a, z)));
        return [c.nome + ' — ' + c.banco, q.r, q.d, saldo(c)];
      });
      db.cards.forEach(c => {
        const q = rd(rng.filter(t => t.cartao === c.id));
        L.push([`Cartão ${c.nome} ••${c.final}`, 0, q.d, -cardStats(c).usado]);
      });
      return {
        titulo: 'Por conta e cartão',
        cab: [
          ['Conta ou cartão', 'txt'],
          ['Entradas', 'brl'],
          ['Saídas', 'brl'],
          ['Saldo / fatura em aberto', 'brl']
        ],
        linhas: L
      };
    }
    const tg = {};
    rng.forEach(t => {
      if (!isFlux(t) || !(t.valor < 0) || !t.tags) return;
      t.tags.forEach(x => {
        tg[x] = (tg[x] || 0) - eff(t);
      });
    });
    return {
      titulo: 'Por tag',
      cab: [
        ['Tag', 'txt'],
        ['Despesas', 'brl']
      ],
      linhas: Object.entries(tg)
        .sort((x, y) => y[1] - x[1])
        .map(([k, v]) => ['#' + k, v])
    };
  }
  const cellH = (v, t) =>
    t === 'brl' ? brl(v) : t === 'pct' ? (v == null ? '—' : Math.round(v) + '%') : esc(v);
  const cellC = (v, t) =>
    t === 'brl'
      ? v.toFixed(2).replace('.', ',')
      : t === 'pct'
        ? v == null
          ? ''
          : v.toFixed(1).replace('.', ',')
        : '"' + String(v).replace(/"/g, '""') + '"';
  const tabelaH = d =>
    `<table class="rt"><thead><tr>${d.cab.map(([n, t]) => `<th class="${t === 'txt' ? '' : 'n'}">${n}</th>`).join('')}</tr></thead><tbody>${d.linhas.map(l => `<tr>${l.map((v, i) => `<td class="${d.cab[i][1] === 'txt' ? '' : 'n'} ${d.cab[i][1] !== 'txt' && v < 0 ? 'neg' : ''}">${cellH(v, d.cab[i][1])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${d.cab.length}" class="empty">Sem dados no período.</td></tr>`}</tbody></table>`;
  const csvDe = d =>
    [
      d.cab.map(c => c[0]).join(';'),
      ...d.linhas.map(l => l.map((v, i) => cellC(v, d.cab[i][1])).join(';'))
    ].join('\r\n');
  function lancamentosCSV() {
    const keys = relMeses(),
      a = keys[0],
      z = keys[keys.length - 1];
    const rows = allTx()
      .filter(t => t.data.slice(0, 7) >= a && t.data.slice(0, 7) <= z)
      .sort((x, y) => x.data.localeCompare(y.data))
      .map(t => {
        const o = origemOf(t);
        return [
          t.data,
          '"' + t.desc.replace(/"/g, '""') + '"',
          catOf(t.cat).nome,
          o ? o.nome : '',
          t.cartao ? 'cartão' : 'conta',
          t.valor.toFixed(2).replace('.', ','),
          (t.tags || []).join(' '),
          t.transf ? 'transferência' : t.fatura ? 'pagamento de fatura' : t.valor > 0 ? 'receita' : 'despesa'
        ].join(';');
      });
    return ['data;descrição;categoria;conta ou cartão;meio;valor;tags;tipo', ...rows].join('\r\n');
  }
  function exportSheet(titulo, texto, nome, mime = 'text/csv') {
    sheet(
      `<h3>${titulo}<button data-act="close">×</button></h3><p class="small muted">Arquivo: <b>${esc(nome)}</b>. Se o download não iniciar no seu navegador, use "Copiar" e cole no Excel ou no bloco de notas.</p><textarea readonly id="ex-t" style="min-height:150px;font-size:.74rem">${esc(texto)}</textarea><div class="actions"><button class="btn ghost" id="ex-cp">Copiar</button><button class="btn" id="ex-dl">Baixar arquivo</button></div>`
    );
    $('#ex-cp').onclick = async () => {
      try {
        await navigator.clipboard.writeText(texto);
        toast('Copiado para a área de transferência');
      } catch (e) {
        $('#ex-t').select();
        toast('Selecione o texto e copie');
      }
    };
    $('#ex-dl').onclick = () => {
      if (JunoNative.is) {
        JunoNative.salvar(nome, (mime === 'text/csv' ? '\ufeff' : '') + texto).catch(() =>
          toast('Não foi possível salvar o arquivo')
        );
        return;
      }
      try {
        const bl = new Blob([(mime === 'text/csv' ? '﻿' : '') + texto], { type: mime + ';charset=utf-8' }),
          u = URL.createObjectURL(bl),
          a = document.createElement('a');
        a.href = u;
        a.download = nome;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 2000);
        toast('Download iniciado');
      } catch (e) {
        toast('Download indisponível aqui. Use Copiar.');
      }
    };
  }
  function imprimir(html) {
    let pa = $('#printarea');
    if (!pa) {
      pa = document.createElement('div');
      pa.id = 'printarea';
      document.body.appendChild(pa);
    }
    pa.innerHTML = html;
    try {
      window.print();
    } catch (e) {
      toast('Impressão indisponível neste ambiente. Use a exportação para Excel.');
    }
  }
  const periodoTxt = () => {
    const k = relMeses();
    return `${mesAno(k[0])} a ${mesAno(k[k.length - 1])}`;
  };
  /* O que mudou: categorias que mais subiram e caíram frente ao mês anterior (até o mesmo dia) */
  function mudouDados() {
    const lim = mesCur() ? pad(today.getDate()) : '99',
      k = ymKey(ym.y, ym.m),
      soma = l => {
        const o = {};
        l.filter(t => t.valor < 0 && !t.previsto).forEach(t => (o[t.cat] = (o[t.cat] || 0) + Math.abs(eff(t))));
        return o;
      },
      a = soma(scope().filter(t => t.data.slice(0, 7) === k && t.data.slice(8, 10) <= lim && isFlux(t))),
      b = soma(mesAnt());
    const l = [...new Set([...Object.keys(a), ...Object.keys(b)])].map(id => ({ id, a: a[id] || 0, b: b[id] || 0, dif: (a[id] || 0) - (b[id] || 0) })).filter(x => Math.abs(x.dif) >= 20);
    return { k, subiu: l.filter(x => x.dif > 0).sort((x, y) => y.dif - x.dif).slice(0, 3), caiu: l.filter(x => x.dif < 0).sort((x, y) => x.dif - y.dif).slice(0, 3) };
  }
  ACT.mudcat = (b, d) => {
    const lim = mesCur() ? pad(today.getDate()) : '99',
      k = ymKey(ym.y, ym.m),
      l = scope().filter(t => isFlux(t) && t.cat === d.id && t.valor < 0 && ((t.data.slice(0, 7) === k && t.data.slice(8, 10) <= lim) || (d.ant && mesAnt().includes(t))));
    const cur = l.filter(t => t.data.slice(0, 7) === k);
    listaSheet(`${catOf(d.id).nome} em ${MESES[ym.m]}`, `${cur.length} lançamento${cur.length === 1 ? '' : 's'} · ${brl(cur.reduce((x, t) => x + Math.abs(eff(t)), 0))}. Toque em um para editar.`, cur);
    skipRender = true;
  };
  function mudouCard() {
    const m = mudouDados();
    if (!m.subiu.length && !m.caiu.length) return '';
    const lin = (x, up) => `<div class="item" data-act="mudcat" data-id="${x.id}"><div class="dot" style="background:${catOf(x.id).cor || 'var(--olive-dark)'}"></div><div class="mid"><b>${esc(catOf(x.id).nome)}</b><span>${brl(x.b)} → ${brl(x.a)}${x.b > 0 ? ` (${x.dif > 0 ? '+' : ''}${Math.round((x.dif / x.b) * 100)}%)` : ' (novo)'}</span></div><div class="val ${up ? 'neg' : 'pos'}">${x.dif > 0 ? '+' : '−'}${brl(Math.abs(x.dif))}</div></div>`;
    return `<div class="card"><h3>O que mudou <small>vs. mês anterior${mesCur() ? ' até o mesmo dia' : ''}</small></h3>${m.subiu.length ? `<div class="small muted" style="margin:4px 0">Gastaram mais</div>${m.subiu.map(x => lin(x, true)).join('')}` : ''}${m.caiu.length ? `<div class="small muted" style="margin:8px 0 4px">Gastaram menos</div>${m.caiu.map(x => lin(x, false)).join('')}` : ''}</div>`;
  }
  SUBS.rel = () => {
    const d = relDados();
    return `<h3 style="margin-bottom:10px">Relatórios</h3>${segv(
      relSeg,
      [
        ['mes', 'Mês a mês'],
        ['cat', 'Categoria'],
        ['conta', 'Conta'],
        ['tag', 'Tag']
      ],
      'relseg'
    )}
    <div class="chips">${[3, 6, 12].map(n => `<button class="chip ${relN === n ? 'on' : ''}" data-act="reln" data-n="${n}">${n} meses</button>`).join('')}</div>
    <div class="card" style="padding:12px 8px;margin-top:6px"><h3 style="padding:0 8px">${d.titulo} <small>${periodoTxt()}</small></h3><div class="rtw">${tabelaH(d)}</div></div>
    ${mudouCard()}
    <div class="actions" style="margin-bottom:10px"><button class="btn" data-act="relcsv">Exportar para Excel (CSV)</button><button class="btn ghost" data-act="relpdf">Gerar PDF</button></div>
    <div class="actions"><button class="btn ghost" data-act="lancsv">Exportar todos os lançamentos</button><button class="btn gold" data-act="diag">Enviar à CM</button></div>
    <p class="small muted" style="margin-top:10px">Os valores seguem a mesma regra do painel: transferências e pagamentos de fatura não entram como despesa, e compras parceladas pesam pela parcela de cada mês.</p>`;
  };
  ACT.relseg = (b, d) => {
    relSeg = d.v;
  };
  ACT.reln = (b, d) => {
    relN = +d.n;
  };
  ACT.relcsv = () => {
    const d = relDados();
    exportSheet('Exportar para Excel', csvDe(d), `relatorio-${relSeg}-${curKey()}.csv`);
  };
  ACT.lancsv = () => exportSheet('Exportar lançamentos', lancamentosCSV(), `lancamentos-${curKey()}.csv`);
  ACT.relpdf = () => {
    const d = relDados(),
      s = saude();
    imprimir(
      `<h1>Juno — Relatório financeiro</h1><p>${d.titulo} · ${periodoTxt()} · gerado em ${fmtD(TODAY)}/${today.getFullYear()}</p>${tabelaH(d)}<h2>Saúde financeira: ${s.score}/100 (${s.nivel})</h2><ul>${s.ind.map(i => `<li><b>${i.nome}:</b> ${i.valor} (${i.meta})</li>`).join('')}</ul><p style="font-size:11px;color:#666">Documento gerado pelo app. Dados informados pelo próprio usuário.</p>`
    );
  };
  MORE.push([
    10,
    'goto',
    'data-to="rel"',
    'bill',
    'Relatórios',
    'Mês a mês, categoria, conta, tag · Excel e PDF'
  ]);

  /* ---------- Saúde financeira ---------- */
  function saude() {
    const m = mediaMensal(),
      ind = [],
      hasR = m.r > 0,
      key = curKey();
    const taxa = hasR ? (m.r - m.d) / m.r : null;
    ind.push({
      id: 'poup',
      nome: 'Taxa de poupança',
      peso: 25,
      score: taxa == null ? 0 : clamp(taxa / 0.2),
      valor: taxa == null ? 'sem renda registrada' : Math.round(taxa * 100) + '% da renda',
      meta: 'meta: 20% ou mais',
      dica: 'Separe uma parte da renda assim que ela entra (pague-se primeiro) e revise os gastos variáveis.'
    });
    const par = db.dividas.filter(d => divPagas(d) < d.parcelas).reduce((s, d) => s + d.valorParcela, 0),
      comp = hasR ? par / m.r : null;
    ind.push({
      id: 'div',
      nome: 'Dívidas sobre a renda',
      peso: 20,
      score: comp == null ? (par ? 0 : 1) : lin(comp, 0.15, 0.4),
      valor:
        comp == null ? (par ? 'sem renda registrada' : 'sem dívidas') : Math.round(comp * 100) + '% da renda',
      meta: 'meta: até 30%',
      dica: 'Priorize quitar as dívidas de maior juro e simule amortizações na aba Planejar > Dívidas.'
    });
    const reserva =
        db.accounts.filter(a => a.tipo === 'poupanca').reduce((s, a) => s + saldo(a), 0) +
        db.invest
          .filter(i => i.tipo === 'Renda fixa' || i.tipo === 'Fundos')
          .reduce((s, i) => s + i.atual, 0),
      meses = m.d > 0 ? reserva / m.d : reserva > 0 ? 12 : 0;
    ind.push({
      id: 'res',
      nome: 'Reserva de emergência',
      peso: 25,
      score: clamp(meses / 6),
      valor: meses.toFixed(1).replace('.', ',') + ' meses de gastos',
      meta: 'meta: 6 meses ou mais',
      dica: 'Monte uma reserva em aplicação com liquidez diária até cobrir 6 meses de despesas.'
    });
    const L = pfCards().reduce((s, c) => s + c.limite, 0),
      U = pfCards().reduce((s, c) => s + cardStats(c).usado, 0),
      uso = L ? U / L : 0;
    ind.push({
      id: 'lim',
      nome: 'Uso do limite dos cartões',
      peso: 15,
      score: L ? lin(uso, 0.3, 0.8) : 1,
      valor: L ? Math.round(uso * 100) + '% do limite' : 'sem cartões',
      meta: 'meta: até 30%',
      dica: 'Evite concentrar parcelas no cartão: antecipe parcelas com desconto e mantenha folga de limite.'
    });
    const gp = gastosPorCat(allTx().filter(t => compKey(t) === key)),
      cs = CATS.filter(
        c => !db.prefs.orcOff && c.tipo === 'out' && orcLim(c.id, key) > 0 && (gp[c.id] || 0) > 0
      ),
      ok = cs.filter(c => gp[c.id] <= orcLim(c.id, key)).length;
    ind.push({
      id: 'orc',
      nome: 'Orçamento do mês',
      peso: 10,
      score: cs.length ? ok / cs.length : 1,
      valor: cs.length ? `${ok} de ${cs.length} categorias dentro do limite` : 'sem gastos no mês',
      meta: 'meta: todas dentro do limite',
      dica: 'Ajuste os limites à realidade e acompanhe as categorias que mais estouram.'
    });
    const atr = alertas().filter(a => a.sev === 'danger' && /venc/.test(a.txt)).length;
    ind.push({
      id: 'dia',
      nome: 'Contas em dia',
      peso: 5,
      score: clamp(1 - atr / 3),
      valor: atr ? `${atr} conta(s) atrasada(s)` : 'nenhuma atrasada',
      meta: 'meta: nenhuma atrasada',
      dica: 'Cadastre as contas fixas como recorrentes e use a agenda para não esquecer vencimentos.'
    });
    const score = Math.round(
      (ind.reduce((s, i) => s + i.peso * i.score, 0) / ind.reduce((s, i) => s + i.peso, 0)) * 100
    );
    const nivel = score >= 80 ? 'Excelente' : score >= 60 ? 'Boa' : score >= 40 ? 'Atenção' : 'Crítica',
      cor =
        score >= 80
          ? 'var(--green)'
          : score >= 60
            ? 'var(--olive)'
            : score >= 40
              ? 'var(--gold)'
              : 'var(--red)';
    return { score, nivel, cor, ind, m };
  }
  function gauge(s, w = 150) {
    const L = Math.PI * 54;
    return `<svg viewBox="0 0 140 84" width="${w}" style="stroke:none"><path d="M16 74 A54 54 0 0 1 124 74" style="fill:none;stroke:var(--bg-alt);stroke-width:12;stroke-linecap:round"/><path d="M16 74 A54 54 0 0 1 124 74" style="fill:none;stroke:${s.cor};stroke-width:12;stroke-linecap:round;stroke-dasharray:${(L * s.score) / 100} ${L}"/><text x="70" y="64" text-anchor="middle" style="fill:var(--heading);font:600 26px Fraunces,serif">${s.score}</text><text x="70" y="80" text-anchor="middle" style="fill:var(--muted);font:10px Inter">de 100</text></svg>`;
  }
  WR.saude = () => {
    if (!db.accounts.length) return '';
    const s = saude(),
      pior = s.ind.slice().sort((a, b) => a.score - b.score)[0];
    return card(
      'Saúde financeira',
      link('goto', 'data-to="saude"', 'detalhes'),
      `<div class="gwrap">${gauge(s, 130)}<div><div class="nivel" style="color:${s.cor}">${s.nivel}</div><div class="small muted">${pior.score < 0.7 ? `Ponto de atenção: <b>${pior.nome}</b> (${pior.valor}).` : 'Seus indicadores estão saudáveis.'}</div></div></div>`
    );
  };
  SUBS.saude = () => {
    const s = saude(),
      bad = s.ind.filter(i => i.score < 0.7).sort((a, b) => a.score - b.score);
    return `<h3 style="margin-bottom:10px">Saúde financeira</h3><div class="card" style="text-align:center">${gauge(s, 200)}<div class="nivel" style="color:${s.cor};font-size:1.3rem">${s.nivel}</div><div class="small muted">Calculado a partir dos seus últimos meses de lançamentos.</div></div>
    <div class="card"><h3>Indicadores</h3>${s.ind.map(i => `<div class="ind"><div class="top"><b>${i.nome}</b><span>${i.valor}</span></div><div class="bar"><i class="${i.score < 0.4 ? 'over' : i.score < 0.7 ? 'warn' : ''}" style="width:${Math.max(4, i.score * 100)}%"></i></div><div class="small muted">${i.meta}</div></div>`).join('')}</div>
    <div class="card"><h3>O que melhorar primeiro</h3>${
      bad.length
        ? bad
            .slice(0, 3)
            .map(i => `<div class="tip"><b>${i.nome}</b><span>${i.dica}</span></div>`)
            .join('')
        : '<div class="small muted">Tudo certo por aqui. Continue acompanhando mês a mês.</div>'
    }</div>
    <div class="card cm"><h3>Quer um plano sob medida?</h3><p>A CM transforma esses indicadores em um plano de ação com metas e prazos.</p><button class="btn gold" data-act="diag">Pedir diagnóstico à CM</button></div>`;
  };
  MORE.push([
    30,
    'goto',
    'data-to="saude"',
    'chat',
    'Saúde financeira',
    'Pontuação e o que melhorar primeiro'
  ]);

  /* ---------- Central da CM: diagnóstico, consultoria e conteúdos ---------- */
  const CM_ITENS = [
    ['resumo', 'Resumo mensal de receitas e despesas'],
    ['cats', 'Gastos por categoria'],
    ['contas', 'Contas e saldos'],
    ['cartoes', 'Cartões e dívidas'],
    ['patrimonio', 'Investimentos e patrimônio'],
    ['saude', 'Saúde financeira e diagnóstico automático']
  ];
  function relatorioCM(it) {
    const L = [],
      all = allTx(),
      keys = relMeses(),
      fm = n => n.toFixed(2).replace('.', ','),
      s = saude();
    L.push(
      'RELATÓRIO FINANCEIRO — compartilhado com a CM Soluções Financeiras',
      `Gerado em ${fmtD(TODAY)}/${today.getFullYear()} · período ${periodoTxt()}`,
      ''
    );
    if (it.includes('resumo')) {
      L.push('RESUMO MENSAL');
      keys.forEach(k => {
        const q = rd(all.filter(t => t.data.slice(0, 7) === k));
        L.push(
          `${mesAno(k)}: receitas R$ ${fm(q.r)} · despesas R$ ${fm(q.d)} · resultado R$ ${fm(q.r - q.d)}`
        );
      });
      L.push('');
    }
    if (it.includes('cats')) {
      const g = gastosPorCat(
          all.filter(t => t.data.slice(0, 7) >= keys[0] && t.data.slice(0, 7) <= keys[keys.length - 1])
        ),
        tot = Object.values(g).reduce((a, b) => a + b, 0) || 1;
      L.push('GASTOS POR CATEGORIA');
      Object.entries(g)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .forEach(([c, v]) => L.push(`${catOf(c).nome}: R$ ${fm(v)} (${Math.round((v / tot) * 100)}%)`));
      L.push('');
    }
    if (it.includes('contas')) {
      L.push('CONTAS');
      db.accounts.forEach(a => L.push(`${a.nome} (${a.banco}): R$ ${fm(saldo(a))}`));
      L.push('');
    }
    if (it.includes('cartoes')) {
      L.push('CARTÕES E DÍVIDAS');
      db.cards.forEach(c => {
        const st = cardStats(c);
        L.push(
          `Cartão ${c.nome}: limite R$ ${fm(c.limite)} · usado R$ ${fm(st.usado)} (${Math.round((st.usado / c.limite) * 100)}%)`
        );
      });
      db.dividas.forEach(d =>
        L.push(
          `${d.nome}: saldo devedor R$ ${fm(divSaldo(d))} · parcela R$ ${fm(d.valorParcela)} · ${d.parcelas - divPagas(d)} parcelas restantes`
        )
      );
      L.push('');
    }
    if (it.includes('patrimonio')) {
      const p = patrimonioEm(curKey());
      L.push(
        'PATRIMÔNIO',
        `Patrimônio líquido: R$ ${fm(p.liq)} (contas R$ ${fm(p.contas)} + investimentos R$ ${fm(p.inv)} − dívidas R$ ${fm(p.div)})`
      );
      db.invest.forEach(i => L.push(`${i.nome} (${i.tipo}): R$ ${fm(i.atual)}`));
      L.push('');
    }
    if (it.includes('saude')) {
      L.push(`SAÚDE FINANCEIRA: ${s.score}/100 (${s.nivel})`);
      s.ind.forEach(i => L.push(`- ${i.nome}: ${i.valor} (${i.meta})`));
      L.push('', 'DIAGNÓSTICO AUTOMÁTICO (preliminar)');
      const f = s.ind.filter(i => i.score >= 0.85),
        a = s.ind.filter(i => i.score < 0.6);
      L.push(
        'Pontos fortes: ' +
          (f.length ? f.map(i => i.nome).join(', ') : 'nenhum indicador no nível ideal ainda') +
          '.',
        'Pontos de atenção: ' + (a.length ? a.map(i => i.nome).join(', ') : 'nenhum crítico') + '.'
      );
      a.slice(0, 3).forEach(i => L.push('Recomendação: ' + i.dica));
      L.push('');
    }
    L.push(
      'Este relatório foi gerado a partir de dados informados pelo próprio usuário e não substitui a análise da equipe da CM.'
    );
    return L.join('\n');
  }
  function diagSheet(step = 0, sel = []) {
    if (step === 0) {
      sheet(`<h3>Diagnóstico com os seus dados<button data-act="close">×</button></h3><p class="muted small">Escolha o que você quer compartilhar com a CM Soluções Financeiras. Só o que você marcar entra no relatório.</p>
      ${CM_ITENS.map(([k, n]) => `<label class="chk"><input type="checkbox" class="dg" value="${k}" ${sel.includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}
      <label class="chk" style="margin-top:10px;align-items:flex-start"><input type="checkbox" id="dg-ok"> <span class="small">Autorizo a CM Soluções Financeiras a acessar os dados selecionados para elaborar meu diagnóstico, conforme a LGPD. Posso revogar este consentimento a qualquer momento em Segurança e privacidade.</span></label>
      <div class="actions"><button class="btn" id="dg-go">Gerar relatório</button></div>`);
      $('#dg-go').onclick = () => {
        const it = [...document.querySelectorAll('.dg:checked')].map(x => x.value);
        if (!it.length) return toast('Marque ao menos um item');
        if (!$('#dg-ok').checked) return toast('É preciso autorizar o compartilhamento');
        diagSheet(1, it);
      };
      return;
    }
    const txt = relatorioCM(sel);
    sheet(
      `<h3>Relatório para a CM<button data-act="close">×</button></h3><div class="report">${esc(txt)}</div><div class="actions"><button class="btn ghost" id="dg-cp">Copiar</button><button class="btn gold" id="dg-send">Enviar à CM</button></div><p class="small muted" style="margin-top:8px">O envio registra o seu consentimento e o relatório fica disponível para a sua equipe na CM.</p>`
    );
    $('#dg-cp').onclick = async () => {
      try {
        await navigator.clipboard.writeText(txt);
        toast('Relatório copiado');
      } catch (e) {
        toast('Selecione o texto e copie');
      }
    };
    $('#dg-send').onclick = () => {
      db.consent.push({ id: 'cs' + Date.now(), data: TODAY, itens: sel, status: 'ativo' });
      save();
      closeSheet();
      render();
      toast('Enviado (simulação). Consentimento registrado.');
    };
  }
  const HORAS = ['09:00', '10:30', '14:00', '15:30', '17:00'];
  function agendarSheet() {
    const dias = [];
    for (let i = 1; dias.length < 10; i++) {
      const d = new Date(today.getTime() + i * 864e5);
      if (d.getDay() % 6) dias.push([isoD(d), `${DIAS[d.getDay()]}, ${ddmm(d)}`]);
    }
    sheet(`<h3>Agendar consultoria<button data-act="close">×</button></h3><div class="field"><label>Assunto</label><select id="ag-t">${opts(
      [
        'Diagnóstico financeiro inicial',
        'Organização do orçamento',
        'Plano para quitar dívidas',
        'Controle de cartões e parcelas',
        'Investimentos e reserva',
        'Outro'
      ].map(x => [x, x]),
      'Diagnóstico financeiro inicial'
    )}</select></div>
    <div class="two"><div class="field"><label>Dia</label><select id="ag-d">${opts(dias, dias[0][0])}</select></div><div class="field"><label>Horário</label><select id="ag-h">${opts(
      HORAS.map(x => [x, x]),
      '10:30'
    )}</select></div></div>
    <div class="field"><label>Como prefere ser contatado?</label><select id="ag-c">${opts(
      ['WhatsApp', 'E-mail', 'Ligação'].map(x => [x, x]),
      'WhatsApp'
    )}</select></div><div class="field"><label>Observações</label><textarea id="ag-o" placeholder="Conte rapidamente o que você precisa"></textarea></div>
    <p class="small muted">Demonstração: o pedido fica registrado aqui e aparece na agenda. No produto final, a equipe da CM confirma o horário pelo canal escolhido.</p><div class="actions"><button class="btn gold" id="ag-ok">Solicitar agendamento</button></div>`);
    $('#ag-ok').onclick = () => {
      db.agenda.push({
        id: 'ag' + Date.now(),
        data: $('#ag-d').value,
        hora: $('#ag-h').value,
        tipo: $('#ag-t').value,
        contato: $('#ag-c').value,
        obs: $('#ag-o').value.trim(),
        status: 'solicitado'
      });
      save();
      closeSheet();
      render();
      toast('Solicitação registrada na sua agenda');
    };
  }
  let conteudos = null;
  function carregarConteudos() {
    if (conteudos !== null) return;
    conteudos = [];
    fetch('../assets/data/infoprodutos.json')
      .then(r => (r.ok ? r.json() : []))
      .then(j => {
        conteudos = (j || []).filter(x => x.ativo !== false);
        conteudos.ok = true;
        if (tab === 'more' && sub === 'cm') render();
      })
      .catch(() => {});
  }
  SUBS.cm = () => {
    carregarConteudos();
    const ag = db.agenda.slice().sort((a, b) => a.data.localeCompare(b.data)),
      cons = db.consent.filter(c => c.status === 'ativo');
    return `<h3 style="margin-bottom:10px">Fale com a CM</h3><div class="card cm"><h3>CM Soluções Financeiras</h3><p>Transforme os seus números em um plano de ação com quem entende.</p><div class="actions" style="margin:0"><button class="btn gold" data-act="diag">Diagnóstico com meus dados</button><button class="btn ghost" style="border-color:#fff;color:#fff" data-act="agendar">Agendar consultoria</button></div></div>
    <div class="card"><h3>Meus agendamentos</h3>${ag.map(a => `<div class="item" data-act="agdet" data-id="${a.id}"><div class="dot" style="background:var(--olive-dark)">${pad(+a.data.slice(8))}</div><div class="mid"><b>${esc(a.tipo)}</b><span>${fmtD(a.data)} às ${esc(a.hora)} · ${esc(a.contato)} · ${a.status}</span></div><button class="btn sm danger" data-act="agdel" data-id="${a.id}">Cancelar</button></div>`).join('') || '<div class="empty">Nenhum agendamento ainda.</div>'}</div>
    <div class="card"><h3>Dados compartilhados <small>${cons.length} ativo(s)</small></h3>${db.consent.map(c => `<div class="item" data-act="consdet" data-id="${c.id}"><div class="mid"><b>${fmtD(c.data)} · ${c.itens.length} bloco(s) de dados</b><span>${c.itens.map(i => (CM_ITENS.find(x => x[0] === i) || [0, i])[1]).join(', ')}</span></div>${c.status === 'ativo' ? `<button class="btn sm danger" data-act="revogar" data-id="${c.id}">Revogar</button>` : '<span class="small muted">revogado</span>'}</div>`).join('') || '<div class="small muted">Você ainda não compartilhou dados com a CM.</div>'}</div>
    <div class="card"><h3>Conteúdos da CM</h3>${conteudos && conteudos.length ? conteudos.map(c => `<div class="item" style="cursor:default"><div class="mid"><b>${esc(c.nome)}</b><span>${esc(c.descricao || '')}</span></div><a class="btn sm ghost" href="${/^https?:/.test(c.link) ? esc(c.link) : '../' + esc(c.link)}" target="_blank" rel="noopener" style="text-decoration:none">${esc(c.precoLabel || 'Abrir')}</a></div>`).join('') : '<div class="small muted">Planilhas gratuitas e e-books da CM ficam disponíveis no site da CM. Nesta pré-visualização o catálogo não está conectado.</div>'}</div>
    <div class="card"><h3>Contato</h3><div class="small">E-mail: <b>contato@cmsolucoesfinanceiras.com.br</b><br>Instagram: <b>@cm.financeiro</b></div></div>`;
  };
  ACT.diag = () => diagSheet();
  ACT.agendar = () => agendarSheet();
  ACT.agdel = (b, d) => {
    db.agenda = db.agenda.filter(x => x.id !== d.id);
    save();
    toast('Agendamento cancelado');
  };
  ACT.revogar = (b, d) => {
    const c = db.consent.find(x => x.id === d.id);
    if (c) {
      c.status = 'revogado';
      c.revogadoEm = TODAY;
      save();
      toast('Consentimento revogado. A CM não tem mais acesso a esses dados.');
    }
  };
  WR.cm = () => {
    const nx = db.agenda.filter(a => a.data >= TODAY).sort((a, b) => a.data.localeCompare(b.data))[0];
    return `<div class="card cm"><h3>${nx ? 'Sua consultoria com a CM' : 'Quer ajuda de quem entende?'}</h3><p>${nx ? `${esc(nx.tipo)} · ${fmtD(nx.data)} às ${esc(nx.hora)} (${nx.status}).` : 'A CM Soluções Financeiras analisa os seus números e monta um plano sob medida.'}</p><div class="actions" style="margin:0"><button class="btn gold" data-act="diag">Diagnóstico</button><button class="btn ghost" style="border-color:#fff;color:#fff" data-act="agendar">Agendar</button></div></div>`;
  };
  MORE.push([40, 'goto', 'data-to="cm"', 'chat', 'Fale com a CM', 'Diagnóstico, consultoria e conteúdos']);

  /* ---------- Pessoas (casal e família) ---------- */

  function pessoaSheet(id, semApp) {
    const p = id ? db.pessoas.find(x => x.id === id) : null;
    semApp = semApp || !!(p && p.semApp);
    sheet(
      `<h3>${p ? 'Editar pessoa' : semApp ? 'Pessoa sem o app' : 'Nova pessoa'}<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="pe-n" value="${p ? esc(p.nome) : ''}" placeholder="Ex.: Maria"></div><div class="actions">${p && db.pessoas.length > 1 ? '<button class="btn danger" id="pe-del">Remover</button>' : ''}<button class="btn" id="pe-ok">Salvar</button></div>`
    );
    if (p && db.pessoas.length > 1)
      $('#pe-del').onclick = () => {
        if (db.accounts.some(a => a.dono === p.id) || db.cards.some(c => c.dono === p.id))
          return toast('Mude o titular das contas e cartões antes de remover');
        db.pessoas = db.pessoas.filter(x => x.id !== p.id);
        if (pessoa === p.id) pessoa = 'all';
        save();
        closeSheet();
        render();
        toast('Pessoa removida');
      };
    $('#pe-ok').onclick = () => {
      const n = $('#pe-n').value.trim();
      if (!n) return toast('Informe o nome');
      if (p) p.nome = n;
      else db.pessoas.push({ id: 'p' + Date.now(), nome: n, ...(semApp ? { semApp: true } : {}) });
      save();
      closeSheet();
      render();
    };
  }
  ACT.pnew = () => pessoaSheet();
  ACT.pnewapp = () => pessoaSheet(null, true);
  ACT.pedit = (b, d) => pessoaSheet(d.id);
  MORE.push([
    50,
    'goto',
    'data-to="pessoas"',
    'wallet',
    'Casal e família',
    'Vincule outra pessoa e escolha o que compartilhar'
  ]);

  /* ---------- Segurança, privacidade e dados ---------- */
  const H = async s => {
    try {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cmf' + s));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      let h = 5381;
      for (const c of 'cmf' + s) h = (h * 33) ^ c.charCodeAt(0);
      return 'f' + (h >>> 0).toString(16);
    }
  };
  function showLock() {
    let el = $('#lock');
    if (!el) {
      el = document.createElement('div');
      el.id = 'lock';
      el.className = 'lock';
      document.querySelector('.phone').appendChild(el);
    }
    let pin = '';
    const tentaBio = async () => {
      if (await JunoNative.biometria()) el.remove();
    };
    const draw = (msg = '') => {
      el.innerHTML = `<img src="icons/juno.svg" alt="" class="lock-logo"><div class="wordmark brand">juno</div><p class="muted small">${msg || 'Digite seu PIN para entrar'}</p><div class="pdots">${[0, 1, 2, 3].map(i => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
    <div class="kp">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => (k ? `<button data-k="${k}">${k}</button>` : '<span></span>')).join('')}</div>${JunoNative.is && db.prefs.bio ? '<button class="btn ghost" id="lk-bio" style="margin-top:14px">Usar digital ou rosto</button>' : ''}`;
      if ($('#lk-bio')) $('#lk-bio').onclick = tentaBio;
      el.querySelectorAll('[data-k]').forEach(
        b =>
          (b.onclick = async () => {
            const k = b.dataset.k;
            if (k === '⌫') pin = pin.slice(0, -1);
            else if (pin.length < 4) pin += k;
            if (pin.length === 4) {
              if ((await H(pin)) === db.prefs.pin) {
                el.remove();
                return;
              }
              pin = '';
              draw('PIN incorreto. Tente de novo.');
              return;
            }
            draw(msg && k === '⌫' ? '' : '');
          })
      );
    };
    draw();
    if (JunoNative.is && db.prefs.bio) setTimeout(tentaBio, 250);
  }
  function pinSheet() {
    let pin = '',
      first = null;
    const el = () => $('#sheet .sheet');
    const draw = msg => {
      sheet(
        `<h3>${db.prefs.pin ? 'Novo PIN' : 'Criar PIN'}<button data-act="close">×</button></h3><p class="muted small">${msg || (first ? 'Repita o PIN para confirmar' : 'Escolha um PIN de 4 dígitos')}</p><div class="pdots">${[0, 1, 2, 3].map(i => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div><div class="kp">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map(k => (k ? `<button data-k="${k}">${k}</button>` : '<span></span>')).join('')}</div>`
      );
      document.querySelectorAll('#sheet [data-k]').forEach(
        b =>
          (b.onclick = async () => {
            const k = b.dataset.k;
            if (k === '⌫') pin = pin.slice(0, -1);
            else if (pin.length < 4) pin += k;
            if (pin.length === 4) {
              if (!first) {
                first = pin;
                pin = '';
                draw();
                return;
              }
              if (pin === first) {
                db.prefs.pin = await H(pin);
                save();
                closeSheet();
                render();
                toast('PIN ativado');
                return;
              }
              first = null;
              pin = '';
              draw('Os PINs não conferem. Comece de novo.');
              return;
            }
            draw();
          })
      );
    };
    draw();
  }
  SUBS.seg = () => `<h3 style="margin-bottom:10px">Segurança e privacidade</h3>
  <div class="card"><h3>Bloqueio do app</h3><div class="item" style="cursor:default"><div class="mid"><b>PIN de 4 dígitos</b><span>${db.prefs.pin ? 'Ativado. O app pede o PIN ao abrir e após 1 minuto em segundo plano.' : 'Desativado'}</span></div></div>
    <div class="actions" style="margin-top:8px"><button class="btn ghost" data-act="pinset">${db.prefs.pin ? 'Alterar PIN' : 'Ativar PIN'}</button>${db.prefs.pin ? '<button class="btn ghost" data-act="lockn">Bloquear agora</button><button class="btn danger" data-act="pinoff">Desativar</button>' : ''}</div>
    ${JunoNative.is ? `<label class="chk" style="margin-top:10px"><input type="checkbox" ${db.prefs.bio ? 'checked' : ''} ${db.prefs.pin ? '' : 'disabled'} data-act="biotoggle"> <span><b>Desbloquear com digital ou rosto</b><br><small class="muted">${db.prefs.pin ? 'O PIN continua valendo como alternativa.' : 'Ative o PIN primeiro.'}</small></span></label>` : '<div class="item" style="cursor:default;margin-top:6px"><div class="mid"><b>Biometria (digital ou rosto)</b><span>Disponível no aplicativo instalado pela loja. No navegador, use o PIN.</span></div></div>'}
    <label class="chk" style="margin-top:8px"><input type="checkbox" ${db.prefs.oculto ? 'checked' : ''} data-act="eyetoggle"> Ocultar valores ao abrir o app</label></div>
  <div class="card"><h3>Meus dados (LGPD)</h3><p class="small muted">${REMOTE && SYNC && SYNC.user() ? 'Seus dados ficam na sua conta (servidor) e uma cópia neste aparelho.' : 'Seus dados ficam apenas neste aparelho. Baixe um backup de vez em quando.'} Você pode baixar ou excluir tudo quando quiser.</p>
    <div class="actions" style="margin-bottom:8px"><button class="btn ghost" data-act="backup">Baixar meus dados (JSON)</button></div><div class="field"><label>Restaurar backup</label><input type="file" id="bk-file" accept=".json,application/json"></div>
    <div class="actions"><button class="btn ghost" data-act="obstart">Começar do zero</button><button class="btn danger" data-act="wipe">Excluir todos os dados</button></div>
    ${REMOTE && SYNC && SYNC.user() && !AS ? '<div class="actions" style="margin-top:8px"><button class="btn danger" data-act="delacct">Excluir minha conta</button></div><p class="small muted" style="margin-top:6px">Apaga a sua conta, os dados no servidor e os de todos os seus aparelhos. Não dá para desfazer.</p>' : ''}
    <p class="small" style="margin-top:10px"><a href="privacidade.html" target="_blank" rel="noopener">Política de privacidade</a></p></div>
  <div class="card"><h3>Compartilhamento com a CM</h3>${
    db.consent
      .filter(c => c.status === 'ativo')
      .map(
        c =>
          `<div class="item" style="cursor:default"><div class="mid"><b>${fmtD(c.data)}</b><span>${c.itens.length} bloco(s) compartilhado(s)</span></div><button class="btn sm danger" data-act="revogar" data-id="${c.id}">Revogar</button></div>`
      )
      .join('') || '<div class="small muted">Nada compartilhado no momento.</div>'
  }</div>
  <p class="small muted">Aviso: o PIN desta demonstração protege apenas a tela do app e não substitui a segurança do servidor do produto final.</p>`;
  ACT.biotoggle = async (b, d) => {
    if (!b.checked) {
      db.prefs.bio = false;
      save();
      return;
    }
    if (!(await JunoNative.biometriaDisponivel())) {
      b.checked = false;
      toast('Nenhuma digital ou rosto cadastrado neste aparelho');
      return render();
    }
    if (await JunoNative.biometria('Confirmar para ativar o desbloqueio biométrico')) {
      db.prefs.bio = true;
      save();
      toast('Desbloqueio biométrico ativado');
    } else b.checked = false;
    render();
  };
  ACT.pinset = () => pinSheet();
  ACT.lockn = () => showLock();
  ACT.pinoff = () => {
    db.prefs.pin = null;
    db.prefs.bio = false;
    save();
    toast('PIN desativado');
  };
  ACT.eyetoggle = b => {
    db.prefs.oculto = b.checked;
    HIDE = b.checked;
    save();
  };
  ACT.backup = () => {
    db.prefs.ultBackup = TODAY;
    save();
    exportSheet(
      'Baixar meus dados',
      JSON.stringify(db, null, 1),
      `cm-financas-backup-${TODAY}.json`,
      'application/json'
    );
  };
  ACT.delacct = () => {
    sheet(
      `<h3>Excluir minha conta<button data-act="close">×</button></h3><p class="muted">Isso apaga a sua conta e todos os dados guardados no servidor, em todos os aparelhos. Se você está em uma casa compartilhada, sai dela. Não dá para desfazer.</p><div class="field"><label>Digite EXCLUIR para confirmar</label><input id="da" autocapitalize="characters"></div><div class="actions"><button class="btn danger" id="da-ok">Excluir minha conta</button></div>`
    );
    $('#da-ok').onclick = async () => {
      if ($('#da').value.trim().toUpperCase() !== 'EXCLUIR') return toast('Digite EXCLUIR para confirmar');
      try {
        await SYNC.deleteAccount();
      } catch (e) {
        return toast('Não foi possível excluir agora. Tente de novo em instantes.');
      }
      try {
        await SYNC.logout();
        LS.removeItem(KEY);
      } catch (e) {}
      location.reload();
    };
  };
  ACT.wipe = () => {
    sheet(
      `<h3>Excluir todos os dados<button data-act="close">×</button></h3><p class="muted">Isso apaga contas, cartões, lançamentos, dívidas, investimentos, metas e consentimentos deste aparelho. Não dá para desfazer.</p><div class="field"><label>Digite EXCLUIR para confirmar</label><input id="wp"></div><div class="actions"><button class="btn danger" id="wp-ok">Excluir tudo</button></div>`
    );
    $('#wp-ok').onclick = () => {
      if ($('#wp').value.trim().toUpperCase() !== 'EXCLUIR') return toast('Digite EXCLUIR para confirmar');
      try {
        LS.removeItem(KEY);
      } catch (e) {}
      db = emptyDb({ theme: db.prefs.theme });
      HIDE = false;
      save();
      closeSheet();
      sub = null;
      tab = 'home';
      acc = 'all';
      render();
      obStart();
    };
  };
  document.addEventListener('change', e => {
    if (e.target.id === 'bk-file') {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const j = JSON.parse(r.result);
          if (!j.accounts || !j.tx || !j.cards) throw 0;
          db = j;
          db.prefs = normPrefs(db.prefs);
          ['recorr', 'dividas', 'invest', 'consent', 'agenda'].forEach(k => {
            db[k] = db[k] || [];
          });
          db.pessoas = db.pessoas || [{ id: 'p1', nome: 'Você' }];
          normMei(db);
          db.regras = db.regras || {};
          db.importacoes = db.importacoes || [];
          db.impMap = db.impMap || {};
          ensureCats(db);
          HIDE = !!db.prefs.oculto;
          applyTheme();
          save();
          render();
          toast('Backup restaurado');
        } catch (x) {
          toast('Arquivo de backup inválido');
        }
      };
      r.readAsText(f);
    }
  });
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (db.prefs.pin && hiddenAt && Date.now() - hiddenAt > 60000 && !$('#lock')) showLock();
  });
  MORE.push([
    70,
    'goto',
    'data-to="seg"',
    'reset',
    'Segurança e privacidade',
    'PIN, backup, LGPD e consentimentos'
  ]);

  /* ---------- Aparência (claro, escuro, automático) ---------- */
  ACT.modo = (b, d) => {
    db.prefs.theme.modo = d.v;
    applyTheme();
    save();
    customSheet('cores');
  };

  /* ---------- Primeiros passos ---------- */
  let ob = null;
  function obStart() {
    if (REMOTE) {
      db.onboarded = true;
      save();
      return;
    }
    ob = { step: 0 };
    obDraw();
  }
  function obDraw() {
    let ov = $('#ob');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'ob';
      ov.className = 'ob';
      document.querySelector('.phone').appendChild(ov);
    }
    const N = 6,
      dias = Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]),
      st = ob.step;
    const prog = `<div class="obp">${Array.from({ length: N }, (_, i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>`;
    const nav = (next, skip) =>
      `<div class="actions" style="margin-top:14px">${st > 1 ? '<button class="btn ghost" id="ob-b">Voltar</button>' : ''}${skip ? '<button class="btn ghost" id="ob-s">Pular</button>' : ''}<button class="btn" id="ob-n">${next || 'Continuar'}</button></div>`;
    let h;
    if (st === 0)
      h = `<img src="icons/juno.svg" alt="" class="lock-logo"><div class="wordmark brand">juno</div><h2>Bem-vindo</h2><p class="muted">Controle suas contas, cartões, parcelas, dívidas e metas em um só lugar. Em 2 minutos deixamos tudo pronto.</p><div class="actions" style="flex-direction:column"><button class="btn" id="ob-zero">Começar do zero</button><button class="btn ghost" id="ob-demo">Explorar com dados de exemplo</button></div><p class="small muted" style="margin-top:12px">Seus dados ficam neste aparelho. Nada é enviado à CM sem a sua autorização.</p>`;
    else if (st === 1)
      h = `<h2>Sua primeira conta</h2><p class="muted small">Cadastre a conta que você mais usa. Depois você pode adicionar outras.</p><div class="field"><label>Nome da conta</label><input id="o-n" placeholder="Ex.: Conta Corrente"></div><div class="field"><label>Banco</label><input id="o-b" placeholder="Ex.: Banco Verde"></div><div class="field"><label>Saldo atual</label><input class="amount" id="o-s" inputmode="decimal" placeholder="0,00"></div>${nav()}`;
    else if (st === 2)
      h = `<h2>Cartão de crédito</h2><p class="muted small">Opcional. Com o fechamento e o vencimento, o app calcula a fatura de cada compra e o limite disponível.</p><div class="field"><label>Apelido</label><input id="o-n" placeholder="Ex.: Platinum"></div><div class="field"><label>Limite</label><input class="amount" id="o-l" inputmode="decimal" placeholder="0,00"></div><div class="two"><div class="field"><label>Fechamento</label><select id="o-f">${opts(dias, 20)}</select></div><div class="field"><label>Vencimento</label><select id="o-v">${opts(dias, 27)}</select></div></div>${nav('Continuar', true)}`;
    else if (st === 3)
      h = `<h2>Sua renda</h2><p class="muted small">Opcional. Cadastramos como recorrente para prever o saldo do mês.</p><div class="field"><label>Renda mensal</label><input class="amount" id="o-r" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Dia do recebimento</label><select id="o-d">${opts(dias, 5)}</select></div>${nav('Continuar', true)}`;
    else if (st === 4)
      h = `<h2>Uma meta</h2><p class="muted small">Opcional. Pode ser uma reserva de emergência, uma viagem ou a quitação de uma dívida.</p><div class="field"><label>Nome da meta</label><input id="o-n" placeholder="Ex.: Reserva de emergência"></div><div class="field"><label>Valor alvo</label><input class="amount" id="o-a" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Prazo</label><input id="o-p" placeholder="Ex.: dez/2027"></div>${nav('Continuar', true)}`;
    else
      h = `<h2>Tudo pronto</h2><p class="muted">Seu painel está configurado. Dica: use o botão <b>+</b> para lançar gastos rápido e personalize os cards no ícone de ajustes do Painel.</p><label class="chk"><input type="checkbox" id="o-mei"> Sou MEI ou autônomo (recurso do plano Pro)</label><label class="chk"><input type="checkbox" id="o-pin"> Proteger o app com PIN (você define a seguir)</label><div class="actions"><button class="btn" id="ob-fim">Ir para o painel</button></div>`;
    ov.innerHTML = `<div class="obi">${st ? prog : ''}${h}</div>`;
    const q = id => $('#' + id),
      go = () => {
        ob.step++;
        obDraw();
      };
    if (st === 0) {
      q('ob-zero').onclick = () => {
        db = emptyDb(db.prefs);
        db.onboarded = false;
        go();
      };
      q('ob-demo').onclick = () => {
        db = { ...seed(), prefs: db.prefs };
        db.onboarded = true;
        save();
        ov.remove();
        ob = null;
        render();
        toast('Dados de exemplo carregados');
        setTimeout(avisoInstalar, 900);
      };
      return;
    }
    if (q('ob-b'))
      q('ob-b').onclick = () => {
        ob.step--;
        obDraw();
      };
    if (q('ob-s')) q('ob-s').onclick = go;
    if (st === 5) {
      q('ob-fim').onclick = () => {
        const mei = q('o-mei').checked;
        db.onboarded = true;
        save();
        ov.remove();
        ob = null;
        tab = mei ? 'more' : 'home';
        sub = mei ? 'mei' : null;
        render();
        if (mei && isPro()) meiSetup();
        else if (!mei) toast('Tudo pronto!');
        if (!(mei && isPro())) setTimeout(avisoInstalar, 900);
      };
      q('o-pin').onchange = e => {
        if (e.target.checked) {
          db.onboarded = true;
          save();
          ov.remove();
          ob = null;
          render();
          pinSheet();
        }
      };
      return;
    }
    q('ob-n').onclick = () => {
      if (st === 1) {
        const n = q('o-n').value.trim(),
          b = q('o-b').value.trim(),
          s = num(q('o-s').value);
        if (!n || !b) return toast('Informe nome e banco');
        db.accounts.push({
          id: 'a' + Date.now(),
          nome: n,
          banco: b,
          tipo: 'corrente',
          cor: COLORS[0],
          inicial: isNaN(s) ? 0 : s,
          dono: 'p1'
        });
      }
      if (st === 2) {
        const n = q('o-n').value.trim(),
          l = num(q('o-l').value);
        if (!n && !(l > 0)) return go();
        if (!n || !(l > 0)) return toast('Informe apelido e limite, ou toque em Pular');
        db.cards.push({
          id: 'c' + Date.now(),
          nome: n,
          banco: db.accounts[0].banco,
          bandeira: 'Visa',
          final: '0000',
          limite: l,
          fecha: +q('o-f').value,
          vence: +q('o-v').value,
          conta: db.accounts[0].id,
          cor: COLORS[3],
          dono: 'p1',
          juros: 12,
          anuidade: null,
          adicionais: []
        });
      }
      if (st === 3) {
        const r = num(q('o-r').value);
        if (!(r > 0)) return go();
        db.recorr.push({
          id: 'r' + Date.now(),
          nome: 'Salário',
          tipo: 'in',
          valor: r,
          cat: 'salario',
          conta: db.accounts[0].id,
          dia: +q('o-d').value,
          inicio: curKey()
        });
      }
      if (st === 4) {
        const n = q('o-n').value.trim(),
          a = num(q('o-a').value);
        if (!n && !(a > 0)) return go();
        if (!n || !(a > 0)) return toast('Informe nome e valor, ou toque em Pular');
        db.goals.push({
          id: 'g' + Date.now(),
          nome: n,
          alvo: a,
          atual: 0,
          prazo: q('o-p').value.trim() || 'sem prazo'
        });
      }
      save();
      go();
    };
  }
  ACT.obstart = () => {
    sheet(
      `<h3>Começar do zero<button data-act="close">×</button></h3><p class="muted">Vamos apagar os dados atuais deste aparelho e abrir o passo a passo inicial. Seu tema e suas cores são mantidos.</p><div class="actions"><button class="btn danger" id="ob-ok">Apagar e recomeçar</button></div>`
    );
    $('#ob-ok').onclick = () => {
      db = emptyDb({ theme: db.prefs.theme });
      HIDE = false;
      save();
      closeSheet();
      sub = null;
      tab = 'home';
      acc = 'all';
      render();
      obStart();
    };
  };

  /* ---------- PWA ---------- */
  let instalar = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    instalar = e;
  });
  ACT.install = () => {
    if (instalar) {
      instalar.prompt();
      instalar = null;
      return;
    }
    sheet(
      `<h3>Instalar no celular<button data-act="close">×</button></h3><p class="muted">O app funciona como PWA: abre em tela cheia, com ícone próprio, e guarda os dados no aparelho.</p><div class="card"><b>iPhone (Safari)</b><div class="small muted">Toque em Compartilhar e depois em "Adicionar à Tela de Início".</div></div><div class="card"><b>Android (Chrome)</b><div class="small muted">Abra o menu ⋮ e toque em "Instalar app" ou "Adicionar à tela inicial".</div></div><p class="small muted">A instalação só aparece quando o app está publicado em um endereço seguro (https), como o do site da CM.</p><div class="actions"><button class="btn" data-act="close">Entendi</button></div>`
    );
  };
  MORE.push([
    90,
    'install',
    '',
    'upload',
    'Instalar no celular',
    'Use como aplicativo, em tela cheia',
    () => !JunoNative.is
  ]);
  try {
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol))
      if (!JunoNative.is) navigator.serviceWorker.register('sw.js').catch(() => {});
  } catch (e) {}


  /* ---------- Aviso de instalação no primeiro acesso (só no navegador do celular, uma única vez) ---------- */
  const INST_FLAG = 'cm-instalar-visto';
  const jaInstalado = () =>
    (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  function avisoInstalar() {
    try {
      if (AS || JunoNative.is || jaInstalado() || !/^https?:/.test(location.protocol)) return;
      // navegador automatizado (testes) não recebe o aviso, a menos que o teste peça
      if (navigator.webdriver && !localStorage.getItem('cm-forcar-instalar')) return;
      if (localStorage.getItem(INST_FLAG)) return;
      const ua = navigator.userAgent || '',
        ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1),
        and = /Android/.test(ua);
      if (!ios && !and) return;
      localStorage.setItem(INST_FLAG, '1');
      const outro = ios && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua),
        passos = ios
          ? [
              'Toque no botão <b>Compartilhar</b> (o quadrado com uma seta para cima), na barra do navegador.',
              'Role a lista e toque em <b>Adicionar à Tela de Início</b>.',
              'Toque em <b>Adicionar</b>. O Juno aparece na tela inicial, como qualquer app.'
            ]
          : [
              'Toque no menu <b>⋮</b> do Chrome, no canto da tela.',
              'Toque em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).',
              'Confirme. O Juno aparece na tela inicial, como qualquer app.'
            ];
      sheet(`<h3>Instale o Juno no celular<button data-act="close">×</button></h3>
      <p class="muted" style="margin:0 0 12px">Abre em tela cheia, com ícone próprio, e fica a um toque de distância.</p>
      <ol class="inst-passos">${passos.map(t => `<li>${t}</li>`).join('')}</ol>
      ${outro ? '<p class="small muted">Não achou essa opção? Abra este endereço no Safari e repita os passos.</p>' : ''}
      <div class="actions">${instalar ? '<button class="btn" data-act="install">Instalar agora</button>' : ''}<button class="btn ${instalar ? 'ghost' : ''}" data-act="close">Entendi</button></div>
      <p class="small muted" style="margin-top:8px">Você pode ver isso de novo em Mais → Instalar no celular.</p>`);
    } catch (e) {}
  }
  /* ---------- Atualização do app instalado (o iPhone não atualiza sozinho um site na tela de início) ---------- */
  const UPD = { novo: 0, ult: 0, adiou: 0, t: '' };
  const verDe = t => +((/cmf-v(\d+)/.exec(t || '') || [])[1] || 0);
  async function updTexto() {
    const r = await fetch('sw.js?c=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('http');
    return r.text();
  }
  /** Pergunta ao servidor qual é a versão mais nova. Devolve a versão nova (ou 0) e mostra o aviso. */
  async function updChecar(manual) {
    if (JunoNative.is || !/^https?:/.test(location.protocol)) return 0;
    if (!manual && Date.now() - UPD.ult < 60000) return UPD.novo;
    UPD.ult = Date.now();
    try {
      UPD.t = await updTexto();
      const v = verDe(UPD.t);
      UPD.novo = v > APP_V ? v : 0;
    } catch (e) {
      if (manual) throw e;
      return UPD.novo;
    }
    updAviso();
    return UPD.novo;
  }
  function updAviso(forca) {
    const antes = $('#upd');
    if (!UPD.novo) {
      if (antes) antes.remove();
      return;
    }
    // "Depois" esconde por 30 minutos; abrir o app de novo ou tocar em Mais traz o aviso de volta
    if (!forca && Date.now() - UPD.adiou < 30 * 60000) return;
    if (antes) return;
    const el = document.createElement('div');
    el.id = 'upd';
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-live', 'assertive');
    el.innerHTML = `<div class="upd-in"><div class="upd-ic">${ICON.upload}</div><div class="upd-tx"><b>Nova versão do Juno disponível!</b><span>Atualize agora para ter as novidades e correções (versão ${UPD.novo}).</span></div></div><div class="upd-btns"><button class="btn" id="upd-go">Atualizar agora</button><button class="btn ghost" id="upd-later">Depois</button></div>`;
    document.body.appendChild(el);
    $('#upd-go').onclick = () => updAplicar();
    $('#upd-later').onclick = () => {
      UPD.adiou = Date.now();
      el.remove();
    };
    if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
  }
  /** Limpa o que ficou guardado, baixa tudo de novo do servidor e recarrega. Os seus dados não são tocados. */
  async function updAplicar() {
    const b = $('#upd-go');
    if (b) {
      b.disabled = true;
      b.textContent = 'Atualizando…';
    }
    try {
      const txt = UPD.t || (await updTexto()),
        m = /F=\[([^\]]*)\]/.exec(txt),
        files = m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : [];
      const regs = (navigator.serviceWorker && (await navigator.serviceWorker.getRegistrations())) || [];
      await Promise.all(regs.map(r => r.unregister()));
      if (window.caches) await Promise.all((await caches.keys()).map(k => caches.delete(k)));
      await Promise.all([...files, 'index.html'].filter(f => f !== './').map(f => fetch(f, { cache: 'reload' }).catch(() => {})));
    } catch (e) {}
    location.reload();
  }
  if (!JunoNative.is && /^https?:/.test(location.protocol)) {
    setTimeout(() => updChecar(), 3000);
    setInterval(() => {
      if (!document.hidden) updChecar();
    }, 15 * 60000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) updChecar();
    });
    window.addEventListener('online', () => updChecar());
    window.addEventListener('focus', () => updChecar());
  }
  ACT.updcheck = async () => {
    sheet(`<h3>Atualizar o app<button data-act="close">×</button></h3><p id="up-t" class="muted">Verificando se há versão nova…</p><div class="actions" id="up-a"></div>`);
    const t = $('#up-t'),
      ac = $('#up-a');
    try {
      const v = await updChecar(true);
      if (v) {
        t.innerHTML = `Há uma versão nova: <b>${v}</b>. Você está na ${APP_V}. Seus dados não são apagados.`;
        ac.innerHTML = '<button class="btn gold" id="up-go">Atualizar agora</button>';
        $('#up-go').onclick = () => updAplicar();
      } else {
        t.innerHTML = `Você já está na versão mais recente (<b>${APP_V}</b>).`;
        ac.innerHTML = '<button class="btn ghost" id="up-go">Recarregar mesmo assim</button>';
        $('#up-go').onclick = () => updAplicar();
      }
    } catch (e) {
      t.innerHTML = '<span class="neg">Não consegui verificar agora. Confira a conexão e tente de novo.</span>';
    }
  };
  MORE.push([
    1,
    'updcheck',
    '',
    'upload',
    'Atualizar o app',
    () => (UPD.novo ? `<b style="color:var(--gold)">Nova versão ${UPD.novo} disponível</b> · toque para atualizar` : `Versão ${APP_V} · toque para verificar atualizações`),
    () => !JunoNative.is
  ]);

  /* ---------- MEI: controle da empresa para quem presta serviço autônomo ---------- */
  const MEI_LIMITE_MES = 6750,
    MEI_SM = 1621,
    MK = () => curKey();
  const meiRev = t => empOf(t) && t.valor > 0 && !t.ret && !t.transf && !t.invest && !t.reemb && !t.fatura;
  const meiDesp = t => empOf(t) && t.valor < 0 && !t.ret && t.cat !== 'mei_retsai' && !t.transf && !t.invest && !t.fatura;
  const meiTx = () => allTx().filter(t => empOf(t));
  const meiContas = () => db.accounts.filter(a => a.mei);
  const cliNome = id => {
    const c = (db.mei.clientes || []).find(x => x.id === id);
    return c ? c.nome : '';
  };
  const MEI_CATS_OUT = ALL_CATS.filter(c => c.mei && c.tipo === 'out' && c.id !== 'mei_das').map(c => [c.id, c.nome.replace('MEI · ', '')]);
  function meiMesesAtivos(y) {
    const ab = db.mei.abertura;
    if (!ab) return 12;
    const ay = +ab.slice(0, 4),
      am = +ab.slice(5, 7);
    return y < ay ? 0 : y === ay ? 13 - am : 12;
  }
  const meiLimite = y => MEI_LIMITE_MES * meiMesesAtivos(y);
  const meiFat = y =>
    meiTx()
      .filter(t => meiRev(t) && t.data.startsWith(y + '-'))
      .reduce((s, t) => s + t.valor, 0);
  const meiDespAno = y =>
    -meiTx()
      .filter(t => meiDesp(t) && t.data.startsWith(y + '-'))
      .reduce((s, t) => s + t.valor, 0);
  function meiProj(y) {
    const fat = meiFat(y),
      at = meiMesesAtivos(y);
    if (y !== today.getFullYear()) return { fat, proj: fat, at };
    const ab = db.mei.abertura,
      ini = ab && +ab.slice(0, 4) === y ? +ab.slice(5, 7) - 1 : 0,
      ef = today.getMonth() - ini + today.getDate() / dim(y, today.getMonth());
    return { fat, at, proj: ef > 0 ? (fat / ef) * at : fat };
  }
  function meiZona(pct) {
    return pct < 0.8
      ? ['ok', 'Dentro do limite']
      : pct <= 1
        ? ['warn', 'Perto do limite']
        : pct <= 1.2
          ? ['over', 'Acima do limite (até 20%)']
          : ['bad', 'Acima de 20% do limite'];
  }
  const dasVal = () =>
    db.mei.das != null
      ? db.mei.das
      : Math.round((MEI_SM * 0.05 + ({ servicos: 5, comercio: 1, ambos: 6 }[db.mei.tipo] || 5)) * 100) / 100;
  const dasVenc = key => {
    const n = keyAdd(key, 1),
      p = keyParts(n);
    return iso(p.y, p.m, 20);
  };
  function dasKeys(y) {
    const ab = db.mei.abertura,
      ini = ab && +ab.slice(0, 4) === y ? +ab.slice(5, 7) : ab && +ab.slice(0, 4) > y ? 13 : 1,
      out = [];
    for (let m = ini; m <= 12; m++) out.push(`${y}-${pad(m)}`);
    return out;
  }
  function dasSt(key) {
    if (db.mei.dasPago[key]) return 'pago';
    const dd = diffDays(TODAY, dasVenc(key));
    return dd < 0 ? 'vencido' : dd <= 10 ? 'proximo' : 'futuro';
  }
  /* contratos e serviços recorrentes: gera a cobrança do mês atual e do próximo, uma vez por mês */
  function meiGerar() {
    let mud = false;
    const k0 = curKey(),
      k1 = keyAdd(k0, 1);
    (db.mei.contratos || []).forEach(ct => {
      if (ctTipo(ct) === 'out') {
        const orig = 'contrato:' + ct.id,
          r = (db.recorr = db.recorr || []).find(x => x.origem === orig),
          conta = accOf(ct.conta) ? ct.conta : (meiContas()[0] || {}).id;
        if (!ct.ativo || !conta) {
          if (r) {
            db.recorr = db.recorr.filter(x => x !== r);
            mud = true;
          }
          return;
        }
        const nv = {
          nome: ct.desc,
          tipo: 'out',
          valor: ct.valor,
          dia: ct.dia,
          cat: ct.cat || 'mei_desp',
          conta,
          fim: ct.fim ? ct.fim.slice(0, 7) : null,
          variavel: false,
          origem: orig
        };
        if (!r) {
          db.recorr.push({ id: 'r' + Date.now() + Math.floor(Math.random() * 1e3), inicio: ct.inicio.slice(0, 7) > k0 ? ct.inicio.slice(0, 7) : k0, ...nv });
          mud = true;
        } else if (Object.keys(nv).some(k => r[k] !== nv[k])) {
          Object.assign(r, nv);
          mud = true;
        }
        return;
      }
      if (!ct.ativo) return;
      ct.gerados = ct.gerados || [];
      [k0, k1].forEach(k => {
        if (k < ct.inicio.slice(0, 7) || (ct.fim && k > ct.fim.slice(0, 7)) || ct.gerados.includes(k)) return;
        const p = keyParts(k);
        db.mei.cobr.push({
          id: 'cb' + Date.now() + Math.floor(Math.random() * 1e4),
          status: 'aberta',
          desc: `${ct.desc} (${mesAno(k)})`,
          valor: ct.valor,
          cliente: ct.cliente,
          venc: iso(p.y, p.m, Math.min(ct.dia, dim(p.y, p.m))),
          contrato: ct.id,
          item: ct.item || '',
          mes: k
        });
        ct.gerados.push(k);
        mud = true;
      });
    });
    if (mud) save();
  }
  function meiSync() {
    meiGerar();
    db.mei.cobr.forEach(c => {
      if (c.status === 'recebida' && !db.tx.some(t => t.id === c.txId)) {
        c.status = 'aberta';
        delete c.txId;
      }
    });
    Object.keys(db.mei.dasPago).forEach(k => {
      if (!db.tx.some(t => t.id === db.mei.dasPago[k].txId)) delete db.mei.dasPago[k];
    });
  }
  function meiAlertas(push) {
    if (!meiOn()) return;
    meiSync();
    const y = today.getFullYear();
    dasKeys(y).forEach(k => {
      const st = dasSt(k);
      if (st === 'pago' || st === 'futuro') return;
      const dd = diffDays(TODAY, dasVenc(k));
      if (k < keyAdd(MK(), -13)) return;
      push(
        dd < 0 ? 'danger' : 'warn',
        dd < 0
          ? `DAS do MEI (${mesAno(k)}) vencido há ${-dd} dia${-dd > 1 ? 's' : ''}: ${brl(dasVal())}`
          : `DAS do MEI (${mesAno(k)}) vence ${dd === 0 ? 'hoje' : dd === 1 ? 'amanhã' : 'em ' + dd + ' dias'}: ${brl(dasVal())}`,
        'mei'
      );
    });
    const lim = meiLimite(y);
    if (lim) {
      const pct = meiFat(y) / lim,
        z = meiZona(pct);
      if (pct >= 0.8)
        push(
          pct > 1 ? 'danger' : 'warn',
          `Faturamento do MEI em ${Math.round(pct * 100)}% do limite anual (${z[1].toLowerCase()})`,
          'mei'
        );
    }
    const at = db.mei.cobr.filter(c => c.status === 'aberta' && c.venc < TODAY);
    if (at.length)
      push(
        'warn',
        `${at.length} cobrança${at.length > 1 ? 's' : ''} de cliente em atraso (${brl(at.reduce((s, c) => s + c.valor, 0))})`,
        'mei'
      );
    const m = today.getMonth() + 1,
      ant = y - 1;
    if (m <= 5 && !db.mei.dasn[ant] && db.mei.abertura && +db.mei.abertura.slice(0, 4) <= ant && m >= 4)
      push(
        m === 5 && today.getDate() > 25 ? 'danger' : 'warn',
        `Declaração anual do MEI (DASN-SIMEI ${ant}) até 31/05`,
        'mei'
      );
  }
  let meiSeg = 'res',
    meiAno = today.getFullYear();
  const meiTiles = a =>
    `<div class="tiles">${a.map(([l, v, c]) => `<div><span>${l}</span><b class="${c || ''}">${v}</b></div>`).join('')}</div>`;
  const PRO_ITENS = [
    'Sincronização entre aparelhos e backup na nuvem',
    'Casal e família: casa compartilhada, acerto de contas e listas em conjunto',
    'Relatórios e exportação: relatório mensal, ficha do Imposto de Renda e exportação para Excel (CSV)',
    'Orçamento avançado: ritmo do mês, previsão de estouro, limites por mês, sobra acumulada, renda 50-30-20, projetos e fechamento',
    'Cartão avançado: teto por fatura, conferência da fatura com o extrato e comparação entre pagar o mínimo e parcelar',
    'Módulo MEI: faturamento contra o limite, DAS, cobranças, clientes, retirada de lucro e relatório de receitas'
  ];
  /* telas do Mais que são do plano Pro */
  const PRO_SUBS = {
    rel: 'Relatórios e exportação',
    ir: 'Ficha do Imposto de Renda',
    pessoas: 'Casal e família',
    casa: 'Casa compartilhada'
  };
  function proGate(nome) {
    return `<h3 style="margin-bottom:10px">${esc(nome)} <small class="pro">PRO</small></h3><div class="card cm"><h3>Recurso do plano Pro</h3><p class="small">${esc(nome)} faz parte do plano Pro. Seus dados continuam guardados e voltam a aparecer quando o plano estiver ativo.</p></div>
  <div class="card"><h3>O que o plano Pro inclui</h3><ul class="small" style="padding-left:18px;line-height:1.8;margin:6px 0">${PRO_ITENS.map(i => `<li>${i}</li>`).join('')}</ul></div>
  <div class="actions"><button class="btn gold" data-act="goplano">Conhecer o plano Pro</button></div>`;
  }
  function meiPaywall() {
    const tem =
      db.mei &&
      (db.mei.ativo || db.tx.some(t => t.emp) || db.accounts.some(a => a.mei) || db.cards.some(c => c.corp));
    return `<h3 style="margin-bottom:10px">Meu MEI <small class="pro">PRO</small></h3><div class="card cm"><h3>Recurso do plano Pro</h3><p>Controle completo do seu negócio como MEI, separado das finanças pessoais.</p></div>
  <div class="card"><h3>O que o plano Pro inclui</h3><ul class="small" style="padding-left:18px;line-height:1.8;margin:6px 0">${PRO_ITENS.map(i => `<li>${i}</li>`).join('')}</ul></div>${tem ? '<p class="small muted">Seus dados de MEI continuam guardados e voltam assim que o plano for reativado. Enquanto isso, contas e cartões do MEI contam como pessoais.</p>' : ''}
  <div class="actions"><button class="btn gold" data-act="goplano">Conhecer o plano Pro</button></div>`;
  }
  function planoSheetInfo() {}
  SUBS.plano =
    () => `<h3 style="margin-bottom:10px">Meu plano</h3><div class="card"><div class="small muted">Plano atual</div><div class="proj-big" style="font-size:1.6rem">${isPro() ? 'Pro' : 'Gratuito'}</div></div>
  <div class="card"><h3>Gratuito</h3><ul class="small" style="padding-left:18px;line-height:1.8;margin:6px 0"><li>Contas, cartões, parcelas e orçamento básico (limite por categoria e aviso de estouro)</li><li>Metas, dívidas, investimentos e patrimônio</li><li>Agenda, alertas e saúde financeira</li><li>Cópia dos seus dados (JSON) e diagnóstico com a CM</li></ul></div>
  <div class="card ${isPro() ? '' : 'cm'}"><h3>Pro <small class="pro">PRO</small></h3><ul class="small" style="padding-left:18px;line-height:1.8;margin:6px 0">${PRO_ITENS.map(i => `<li>${i}</li>`).join('')}</ul><div class="small ${isPro() ? 'muted' : ''}">Valor do plano: R$ 7,90 por usuário ao mês.</div>
  <div class="actions" style="margin-top:10px">${isPro() ? '<button class="btn ghost" data-act="prooff">Voltar ao gratuito</button>' : '<button class="btn gold" data-act="proon">Ativar Pro (demonstração)</button>'}</div></div>
  ${REMOTE && SYNC.loggedIn() && !isPro() ? `<div class="card"><h4 style="margin:0 0 6px">Tem um código?</h4><p class="small muted" style="margin:0 0 8px">Parceiros, clientes e amigos recebem um código que libera o plano Pro.</p><div class="actions" style="gap:8px"><input id="pm-code" placeholder="Digite o código" autocapitalize="none" autocomplete="off" spellcheck="false" style="flex:1;min-width:0"><button class="btn" data-act="promoaplicar">Aplicar</button></div></div>` : ''}
  <p class="small muted">Nesta demonstração não há cobrança: o botão só liga e desliga o plano neste aparelho. Ao desligar, seus dados do MEI ficam guardados.</p>`;
  ACT.promoaplicar = async () => {
    const code = ($('#pm-code') || {}).value || '';
    if (!code.trim()) return toast('Digite o código');
    try {
      const u = await SYNC.req('POST', '/v1/me/promo', { code: code.trim() });
      setPro(u.plan === 'pro');
      render();
      toast('Plano Pro ativado!');
    } catch (x) {
      toast(AUTH_ERR[x.code] || 'Não foi possível aplicar o código.');
    }
  };
  ACT.goplano = () => {
    sub = 'plano';
    goTop = true;
  };
  ACT.proon = () => {
    setPro(true);
    toast('Plano Pro ativado (demonstração)');
  };
  ACT.prooff = () => {
    setPro(false);
    toast('Plano gratuito. Dados do MEI preservados.');
  };
  function meiIntro() {
    return `<h3 style="margin-bottom:10px">Meu MEI</h3><div class="card"><h3>Controle do seu negócio, separado da vida pessoal</h3><p class="small muted">Para quem presta serviço como autônomo e tem CNPJ de MEI. Seus recebimentos e gastos do negócio ficam fora das contas pessoais, e o app acompanha:</p>
  <ul class="small" style="padding-left:18px;line-height:1.7;margin:8px 0 12px"><li>faturamento do ano contra o limite do MEI</li><li>DAS mensal, com vencimento e pagamento</li><li>cobranças a receber e clientes</li><li>despesas, lucro e retirada de lucro</li><li>relatório de receitas e lembrete da declaração anual</li></ul>
  <div class="actions"><button class="btn gold" data-act="meisetup">Ativar meu MEI</button><button class="btn ghost" data-act="meiexemplo">Ver com exemplo</button></div></div>
  <p class="small muted">Os valores e prazos seguem as regras gerais do MEI e servem de apoio. Confirme o valor do DAS e as regras vigentes no Portal do Empreendedor.</p>`;
  }
  function meiRes() {
    const y = today.getFullYear(),
      P = meiProj(y),
      lim = meiLimite(y),
      pct = lim ? P.fat / lim : 0,
      z = meiZona(pct),
      mk = MK(),
      tm = meiTx().filter(t => t.data.slice(0, 7) === mk);
    const rec = tm.filter(meiRev).reduce((s, t) => s + t.valor, 0),
      des = -tm.filter(meiDesp).reduce((s, t) => s + t.valor, 0),
      ret = -tm.filter(t => t.ret || (t.cat === 'mei_retsai' && t.valor < 0)).reduce((s, t) => s + t.valor, 0);
    const saldoM = meiContas().reduce((s, a) => s + saldo(a), 0),
      dasPend = dasKeys(y).filter(k => k <= mk && dasSt(k) !== 'pago').length * dasVal(),
      livre = Math.max(0, saldoM - dasPend);
    const faltam = Math.max(0, lim - P.fat),
      mesesRest = Math.max(1, 12 - today.getMonth()),
      aReceber = db.mei.cobr.filter(c => c.status === 'aberta').reduce((s, c) => s + c.valor, 0);
    const msg = {
      ok: `Você ainda pode faturar ${brl(faltam)} neste ano, cerca de ${brl(faltam / mesesRest)} por mês até dezembro.`,
      warn: `Atenção: faltam ${brl(faltam)} para o limite. No ritmo atual você fecha o ano em ${brl(P.proj)}.`,
      over: 'Você passou do limite, mas em até 20%: o MEI continua, com DAS complementar sobre o excedente, e deve migrar para ME no ano seguinte.',
      bad: 'Acima de 20% do limite o desenquadramento vale desde 1º de janeiro. Procure um contador com urgência.'
    }[z[0]];
    return `<div class="card"><h3>Faturamento ${y} <small>${z[1]}</small></h3><div class="proj-big">${brl(P.fat)}</div><div class="small muted">limite proporcional de ${brl(lim)}${P.at < 12 ? ` (${P.at} meses de atividade)` : ''}</div>
    <div class="bar" style="margin:10px 0 6px"><i class="${z[0] === 'ok' ? '' : z[0] === 'warn' ? 'warn' : 'over'}" style="width:${Math.min(100, pct * 100)}%"></i></div><div class="small ${z[0] === 'ok' ? 'muted' : 'neg'}">${Math.round(pct * 100)}% usado · projeção do ano: ${brl(P.proj)}</div><div class="small" style="margin-top:6px">${msg}</div></div>
  <div class="actions" style="margin-bottom:10px"><button class="btn" data-act="meirec">+ Recebimento</button><button class="btn ghost" data-act="meidesp">+ Despesa</button></div>
  <div class="card"><h3>${MESES[today.getMonth()]} <small>mês atual</small></h3>${meiTiles([
    ['Receitas', brl(rec), 'pos'],
    ['Despesas e DAS', brl(des)],
    ['Lucro', brl(rec - des), rec - des < 0 ? 'neg' : 'pos']
  ])}
    <div class="small muted" style="margin-top:8px">Retirado para você neste mês: <b>${brl(ret)}</b> · A receber de clientes: <b>${brl(aReceber)}</b></div></div>
  <div class="card"><h3>Conta do MEI</h3><div class="proj-big" style="font-size:1.6rem">${brl(saldoM)}</div><div class="small muted">Reservando o DAS em aberto (${brl(dasPend)}), você pode retirar até <b>${brl(livre)}</b> sem desfalcar o negócio.</div><div class="actions" style="margin-top:8px"><button class="btn ghost" data-act="meiret" ${meiContas().length ? '' : 'disabled'}>Retirar para minha conta pessoal</button></div></div>
  <div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Últimos lançamentos do MEI</h3>${
    meiTx()
      .filter(t => t.data <= TODAY)
      .sort((a, b) => b.data.localeCompare(a.data))
      .slice(0, 6)
      .map(txItem)
      .join('') || '<div class="empty">Nenhum lançamento ainda. Registre o primeiro recebimento.</div>'
  }</div>
  ${
    db.cards.some(c => c.corp)
      ? `<div class="card"><h3>Cartão corporativo</h3>${db.cards
          .filter(c => c.corp)
          .map(c => {
            const st = cardStats(c),
              fi = faturaInfo(c, st.atual);
            return `<div class="item" data-act="opencard" data-id="${c.id}">${cardMark(c)}<div class="mid"><b>${esc(c.nome)}</b><span>Fatura atual ${brl(st.aberta)} · vence ${fmtD(fi.venc)} · limite livre ${brl(st.disp)}</span></div></div>`;
          })
          .join('')}</div>`
      : ''
  }
  <button class="btn ghost" style="width:100%" data-act="meisetup">Dados do MEI e configurações</button>`;
  }
  const ctTipo = c => c.tipo || 'in';
  const contratosAtivos = () => (db.mei.contratos || []).filter(c => c.ativo && ctTipo(c) === 'in' && (!c.fim || c.fim >= TODAY));
  const mrr = () => contratosAtivos().reduce((s, c) => s + c.valor, 0);
  function itensCard() {
    const y = today.getFullYear(),
      l = db.mei.itens || [];
    return `<div class="card"><h3>Serviços e produtos<small>${l.filter(i => !i.arquivado).length}</small></h3>${
      l
        .map(i => {
          const tot = meiTx()
            .filter(t => t.cat === meiItemCat(i.id) && meiRev(t) && t.data.startsWith(y + '-'))
            .reduce((s, t) => s + t.valor, 0);
          return `<div class="item" data-act="itemed" data-id="${i.id}"><div class="dot" style="background:${i.tipo === 'produto' ? 'var(--gold)' : 'var(--olive-dark)'}">${ini(i.nome)}</div><div class="mid"><b>${esc(i.nome)}</b><span>${i.tipo === 'produto' ? 'Produto' : 'Serviço'}${i.preco ? ' · ' + brl(i.preco) : ''}${i.arquivado ? ' · arquivado' : ''}</span></div><b>${brl(tot)}<small class="muted" style="display:block;font-weight:400;text-align:right">em ${y}</small></b></div>`;
        })
        .join('') ||
      '<div class="small muted" style="margin-bottom:8px">Cadastre o que você vende. Cada serviço ou produto vira uma categoria de receita nos lançamentos, e você vê quanto cada um faturou.</div>'
    }<button class="btn ghost" style="width:100%;margin-top:8px" data-act="itemnew">+ Cadastrar serviço ou produto</button></div>`;
  }
  function itemSheet(id) {
    const it = id ? db.mei.itens.find(x => x.id === id) : null,
      usado = it && db.tx.some(t => t.cat === meiItemCat(it.id));
    sheet(`<h3>${it ? 'Editar' : 'Novo'} serviço ou produto<button data-act="close">×</button></h3>
    <div class="field"><label>Nome</label><input id="i-n" placeholder="Ex.: Manutenção de site, Bolo de pote" value="${it ? esc(it.nome) : ''}"></div>
    <div class="two"><div class="field"><label>Tipo</label><select id="i-t"><option value="servico" ${it && it.tipo === 'produto' ? '' : 'selected'}>Serviço</option><option value="produto" ${it && it.tipo === 'produto' ? 'selected' : ''}>Produto</option></select></div>
    <div class="field"><label>Preço padrão (opcional)</label><input class="amount" style="font-size:1.1rem" id="i-p" inputmode="decimal" placeholder="0,00" value="${it && it.preco ? String(it.preco).replace('.', ',') : ''}"></div></div>
    ${it ? `<label class="chk"><input type="checkbox" id="i-a" ${it.arquivado ? 'checked' : ''}> Arquivar (não aparece mais para escolher, mas o histórico fica)</label>` : ''}
    <div class="actions">${it && !usado ? '<button class="btn danger" id="i-del">Excluir</button>' : ''}<button class="btn" id="i-ok">Salvar</button></div>`);
    if (it && !usado)
      $('#i-del').onclick = () => {
        db.mei.itens = db.mei.itens.filter(x => x.id !== it.id);
        meiItensCats();
        save();
        closeSheet();
        render();
        toast('Excluído');
      };
    $('#i-ok').onclick = () => {
      const nome = $('#i-n').value.trim();
      if (!nome) return toast('Informe o nome');
      const o = { nome, tipo: $('#i-t').value, preco: num($('#i-p').value) || 0 };
      if (it) Object.assign(it, o, { arquivado: $('#i-a').checked });
      else db.mei.itens.push({ id: 'i' + Date.now(), arquivado: false, ...o });
      meiItensCats();
      save();
      closeSheet();
      render();
      toast('Salvo. Já aparece como categoria nos lançamentos do MEI.');
    };
  }
  ACT.itemnew = () => itemSheet();
  ACT.itemed = (b, d) => itemSheet(d.id);
  function contratosCard() {
    const l = db.mei.contratos || [];
    return `<div class="card"><h3>Contratos recorrentes<small>${brl(mrr())}/mês</small></h3>${
      l
        .map(
          c =>
            `<div class="item" data-act="cted" data-id="${c.id}"><div class="dot" style="background:var(--olive-dark)">${ini(cliNome(c.cliente) || c.desc)}</div><div class="mid"><b>${esc(c.desc)}</b><span>${ctTipo(c) === 'out' ? 'A pagar' : 'A receber'} · ${esc(cliNome(c.cliente) || (ctTipo(c) === 'out' ? 'Fornecedor' : 'Sem cliente'))} · dia ${c.dia}${c.ativo ? '' : ' · pausado'}${c.fim ? ' · até ' + fmtD(c.fim) : ''}</span></div><b class="${ctTipo(c) === 'out' ? '' : 'pos'}">${ctTipo(c) === 'out' ? '−' : ''}${brl(c.valor)}</b></div>`
        )
        .join('') ||
      '<div class="small muted" style="margin-bottom:8px">Cadastre um contrato ou serviço fixo (manutenção, mensalidade, consultoria) e o app cria a cobrança de cada mês sozinho.</div>'
    }<button class="btn" style="width:100%;margin-top:8px" data-act="ctnew">+ Novo contrato ou serviço recorrente</button></div>`;
  }
  function ctSheet(id) {
    const c = id ? db.mei.contratos.find(x => x.id === id) : null;
    const tp = c ? ctTipo(c) : 'in',
      itens = (db.mei.itens || []).filter(i => !i.arquivado || (c && c.item === i.id));
    sheet(`<h3>${c ? 'Editar contrato' : 'Novo contrato recorrente'}<button data-act="close">×</button></h3>
    <div class="seg" id="k-tp"><button type="button" class="${tp === 'in' ? 'on' : ''}" data-tp="in">A receber</button><button type="button" class="${tp === 'out' ? 'on' : ''}" data-tp="out">A pagar</button></div>
    <div class="field"><label>Serviço ou contrato</label><input id="k-d" placeholder="Ex.: Manutenção mensal do site" value="${c ? esc(c.desc) : ''}"></div>
    <div class="field" id="k-itf"><label>Serviço ou produto do catálogo</label><select id="k-it"><option value="">Nenhum (receita de serviços)</option>${itens.map(i => `<option value="${i.id}" ${c && c.item === i.id ? 'selected' : ''}>${esc(i.nome)}</option>`).join('')}</select></div>
    <div class="field" id="k-ctf"><label>Categoria da despesa</label><select id="k-ct">${catOpts('out', c && c.cat ? c.cat : 'mei_desp', 'mei')}</select></div>
    <div class="field" id="k-cof"><label>Conta que paga</label><select id="k-co">${meiContas().map(a => `<option value="${a.id}" ${c && c.conta === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>
    <div class="field"><label id="k-cl">Cliente</label><select id="k-c"><option value="">Selecione</option>${db.mei.clientes.map(x => `<option value="${x.id}" ${c && c.cliente === x.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select><input id="k-cn" placeholder="ou digite um novo cliente" style="margin-top:6px"></div>
    <div class="two"><div class="field"><label>Valor por mês</label><input class="amount" id="k-v" inputmode="decimal" placeholder="0,00" value="${c ? String(c.valor).replace('.', ',') : ''}"></div><div class="field"><label>Dia do vencimento</label><input type="number" id="k-dia" min="1" max="31" value="${c ? c.dia : today.getDate()}"></div></div>
    <div class="two"><div class="field"><label>Início</label><input type="date" id="k-i" value="${c ? c.inicio : TODAY}"></div><div class="field"><label>Término (opcional)</label><input type="date" id="k-f" value="${c && c.fim ? c.fim : ''}"></div></div>
    ${c ? `<label class="chk"><input type="checkbox" id="k-a" ${c.ativo ? 'checked' : ''}> Contrato ativo (gera lançamentos todo mês)</label>` : ''}
    <div class="small muted" style="margin:8px 0" id="k-hint"></div>
    <div class="actions">${c ? '<button class="btn danger" id="k-del">Excluir</button>' : ''}<button class="btn" id="k-ok">Salvar</button></div>`);
    let tpA = tp;
    const pinta = () => {
      $('#k-itf').style.display = tpA === 'in' ? '' : 'none';
      $('#k-ctf').style.display = tpA === 'out' ? '' : 'none';
      $('#k-cof').style.display = tpA === 'out' ? '' : 'none';
      $('#k-cl').textContent = tpA === 'out' ? 'Fornecedor (opcional)' : 'Cliente';
      $('#k-hint').textContent =
        tpA === 'out'
          ? 'A despesa aparece todo mês em Previstos, na conta escolhida, para você confirmar o pagamento.'
          : 'A cobrança do mês aparece em Receber; ao confirmar o recebimento ela entra no faturamento.';
      $('#k-tp')
        .querySelectorAll('button')
        .forEach(b => b.classList.toggle('on', b.dataset.tp === tpA));
    };
    $('#k-tp').onclick = e => {
      const b = e.target.closest('button[data-tp]');
      if (!b) return;
      tpA = b.dataset.tp;
      pinta();
    };
    pinta();
    if (c)
      $('#k-del').onclick = () => {
        db.recorr = (db.recorr || []).filter(r => r.origem !== 'contrato:' + c.id);
        db.mei.contratos = db.mei.contratos.filter(x => x.id !== c.id);
        save();
        closeSheet();
        render();
        toast('Contrato excluído. As cobranças já criadas continuam.');
      };
    $('#k-ok').onclick = () => {
      const v = num($('#k-v').value),
        d = $('#k-d').value.trim(),
        dia = Math.min(31, Math.max(1, +$('#k-dia').value || 1));
      if (!(v > 0) || !d) return toast('Informe o serviço e o valor');
      const cli = $('#k-cn').value.trim() ? clienteId($('#k-cn').value) : $('#k-c').value,
        o = {
          tipo: tpA,
          desc: d,
          valor: v,
          dia,
          cliente: cli,
          inicio: $('#k-i').value || TODAY,
          fim: $('#k-f').value || null,
          item: tpA === 'in' ? $('#k-it').value : '',
          cat: tpA === 'out' ? $('#k-ct').value : '',
          conta: tpA === 'out' ? $('#k-co').value : ''
        };
      if (tpA === 'out' && !o.conta) return toast('Cadastre e marque uma conta como MEI para pagar despesas do negócio');
      if (c) {
        Object.assign(c, o, { ativo: $('#k-a').checked });
        db.mei.cobr
          .filter(x => x.contrato === c.id && x.status === 'aberta' && x.venc >= TODAY)
          .forEach(x => {
            x.valor = v;
            x.cliente = cli;
            x.item = o.item;
          });
      } else db.mei.contratos.push({ id: 'ct' + Date.now(), ativo: true, gerados: [], ...o });
      meiGerar();
      save();
      closeSheet();
      render();
      toast('Contrato salvo');
    };
  }
  ACT.ctnew = () => ctSheet();
  ACT.cted = (b, d) => ctSheet(d.id);
  function meiRec() {
    const ab = db.mei.cobr.filter(c => c.status === 'aberta').sort((a, b) => a.venc.localeCompare(b.venc)),
      rc = db.mei.cobr
        .filter(c => c.status === 'recebida')
        .sort((a, b) => b.venc.localeCompare(a.venc))
        .slice(0, 5),
      tot = ab.reduce((s, c) => s + c.valor, 0),
      at = ab.filter(c => c.venc < TODAY).reduce((s, c) => s + c.valor, 0);
    const row = c => {
      const late = c.status === 'aberta' && c.venc < TODAY,
        dd = diffDays(TODAY, c.venc);
      return `<div class="item" data-act="meicobdet" data-id="${c.id}"><div class="mid"><b>${esc(c.desc)}</b><span>${esc(cliNome(c.cliente) || 'Sem cliente')} · ${c.status === 'recebida' ? 'recebida' : late ? `<b class="pv late">atrasada ${-dd} dia${-dd > 1 ? 's' : ''}</b>` : dd === 0 ? 'vence hoje' : `vence em ${fmtD(c.venc)}`}${c.nf ? ' · NF ' + esc(c.nf) : ''}</span></div><div style="text-align:right"><b>${brl(c.valor)}</b>${c.status === 'aberta' ? `<div style="margin-top:4px"><button class="btn sm" data-act="meireceber" data-id="${c.id}">Receber</button> <button class="btn sm ghost" data-act="meicobedit" data-id="${c.id}">Editar</button></div>` : ''}</div></div>`;
    };
    return `<div class="card">${meiTiles([
      ['A receber', brl(tot)],
      ['Em atraso', brl(at), at ? 'neg' : ''],
      ['Cobranças', ab.length]
    ])}</div>${itensCard()}${contratosCard()}<button class="btn ghost" style="width:100%;margin-bottom:10px" data-act="meicobnew">Nova cobrança avulsa</button>
  <div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Em aberto</h3>${ab.map(row).join('') || '<div class="empty">Nenhuma cobrança em aberto.</div>'}</div>${rc.length ? `<div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Recebidas recentemente</h3>${rc.map(row).join('')}</div>` : ''}`;
  }
  function meiCli() {
    const y = today.getFullYear(),
      rv = meiTx().filter(t => meiRev(t) && t.data.startsWith(y + '-')),
      tot = rv.reduce((s, t) => s + t.valor, 0) || 1,
      by = {};
    rv.forEach(t => {
      const k = t.cliente || '';
      by[k] = by[k] || { v: 0, n: 0 };
      by[k].v += t.valor;
      by[k].n++;
    });
    const cl = db.mei.clientes
        .map(c => ({
          c,
          v: (by[c.id] || {}).v || 0,
          n: (by[c.id] || {}).n || 0,
          ab: db.mei.cobr
            .filter(x => x.cliente === c.id && x.status === 'aberta')
            .reduce((s, x) => s + x.valor, 0)
        }))
        .sort((a, b) => b.v - a.v),
      top = cl[0],
      sem = by[''];
    return `${top && top.v / tot > 0.5 && cl.length > 1 ? `<div class="card alerts"><div class="alert warn" style="cursor:default"><i></i><span><b>Concentração de renda:</b> ${esc(top.c.nome)} responde por ${Math.round((top.v / tot) * 100)}% do faturamento. Depender de um só cliente é um risco para quem é autônomo.</span></div></div>` : ''}
  <button class="btn" style="width:100%;margin-bottom:10px" data-act="meiclinew">Novo cliente</button><div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Clientes em ${y} <small>por faturamento</small></h3>
  ${cl.map(x => `<div class="item" data-act="meiclitx" data-id="${x.c.id}"><div class="dot" style="background:var(--olive-dark)">${ini(x.c.nome)}</div><div class="mid"><b>${esc(x.c.nome)}</b><span>${x.n} recebimento${x.n === 1 ? '' : 's'} · ${Math.round((x.v / tot) * 100)}% do total${x.ab ? ' · a receber ' + brl(x.ab) : ''}</span></div><b>${brl(x.v)}</b></div>`).join('') || '<div class="empty">Cadastre seus clientes para saber quem mais gera receita.</div>'}
  ${sem ? `<div class="item" data-act="meiclitx" data-id=""><div class="mid"><b>Sem cliente informado</b><span>${sem.n} recebimento(s)</span></div><b>${brl(sem.v)}</b></div>` : ''}</div>`;
  }
  function meiDas() {
    const y = meiAno,
      ks = dasKeys(y),
      pago = ks.filter(k => dasSt(k) === 'pago').length,
      lab = { pago: 'pago', vencido: 'vencido', proximo: 'vence em breve', futuro: 'a vencer' };
    return `<div class="month" style="margin:0 auto 10px;width:max-content"><button data-act="meiano" data-v="-1" aria-label="Ano anterior">${ICON.left}</button><span>${y}</span><button data-act="meiano" data-v="1" aria-label="Próximo ano">${ICON.right}</button></div>
  <div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">DAS mensal <small>${pago} de ${ks.length} pagos · ${brl(dasVal())} por mês</small></h3>${
    ks
      .map(k => {
        const st = dasSt(k),
          p = db.mei.dasPago[k];
        return `<div class="item" data-act="dasdet" data-k="${k}"><div class="mid"><b>${mesAno(k)}</b><span>vence ${fmtD(dasVenc(k))} · <b class="${st === 'vencido' ? 'neg' : st === 'pago' ? 'pos' : ''}">${st === 'pago' ? 'pago em ' + fmtD(p.em) : lab[st]}</b></span></div>${st === 'pago' ? `<button class="btn sm ghost" data-act="dasdesf" data-k="${k}">Desfazer</button>` : `<button class="btn sm" data-act="daspagar" data-k="${k}">Marcar pago</button>`}</div>`;
      })
      .join('') || '<div class="empty">Sem competências neste ano.</div>'
  }</div>
  <div class="card"><h3>Declaração anual (DASN-SIMEI) <small>ano-base ${y}</small></h3><div class="small">Prazo: <b>31/05/${y + 1}</b><br>Faturamento a declarar: <b>${brl(meiFat(y))}</b></div><label class="chk"><input type="checkbox" ${db.mei.dasn[y] ? 'checked' : ''} data-act="dasntoggle" data-y="${y}"> Já entreguei esta declaração</label></div>
  <p class="small muted">O valor do DAS é a referência de 5% do salário mínimo mais ISS (serviços) ou ICMS (comércio). Se o seu valor for diferente, ajuste em "Dados do MEI". Para gerar a guia, use o Portal do Empreendedor (gov.br/empreendedor) ou o aplicativo MEI.</p>`;
  }
  function relMei(y) {
    const L = Array.from({ length: 12 }, (_, m) => {
      const k = `${y}-${pad(m + 1)}`,
        tm = meiTx().filter(t => t.data.slice(0, 7) === k),
        r = tm.filter(meiRev).reduce((s, t) => s + t.valor, 0),
        das = -tm.filter(t => t.cat === 'mei_das').reduce((s, t) => s + t.valor, 0),
        d = -tm.filter(meiDesp).reduce((s, t) => s + t.valor, 0);
      return [MESES[m], r, d, das, r - d];
    });
    L.push(['Total', ...[1, 2, 3, 4].map(i => L.reduce((s, l) => s + l[i], 0))]);
    return {
      titulo: `Receitas e despesas do MEI em ${y}`,
      cab: [
        ['Mês', 'txt'],
        ['Receita bruta', 'brl'],
        ['Despesas', 'brl'],
        ['  dos quais DAS', 'brl'],
        ['Lucro', 'brl']
      ],
      linhas: L
    };
  }
  const meiRel =
    () => `<div class="month" style="margin:0 auto 10px;width:max-content"><button data-act="meiano" data-v="-1" aria-label="Ano anterior">${ICON.left}</button><span>${meiAno}</span><button data-act="meiano" data-v="1" aria-label="Próximo ano">${ICON.right}</button></div>
  <div class="card" style="padding:12px 8px"><div class="rtw">${tabelaH(relMei(meiAno))}</div></div><div class="actions"><button class="btn" data-act="meicsv">Exportar receitas (CSV)</button><button class="btn ghost" data-act="meipdf">Gerar PDF</button></div>
  <p class="small muted" style="margin-top:10px">O relatório de receita bruta mensal lista cada recebimento com data, cliente e nota fiscal, e serve de apoio à declaração anual. Guarde também as notas fiscais emitidas.</p>`;
  /* ---------- Orçamento específico do MEI: limites por categoria de despesa do negócio e meta de lucro ---------- */
  let meiOrcKey = null;
  const meiOrcCats = () => ALL_CATS.filter(c => c.mei && c.tipo === 'out' && c.id !== 'mei_retsai');
  function meiOrcDados(k) {
    const orc = db.mei.orc || {},
      tm = meiTx().filter(t => t.data.slice(0, 7) === k),
      gasto = {};
    tm.filter(meiDesp).forEach(t => (gasto[t.cat] = (gasto[t.cat] || 0) + Math.abs(eff(t))));
    const rec = tm.filter(meiRev).reduce((s, t) => s + t.valor, 0),
      rows = meiOrcCats()
        .map(c => ({ c, L: +orc[c.id] || 0, g: gasto[c.id] || 0 }))
        .filter(r => r.L > 0 || r.g > 0)
        .sort((a, b) => (b.L > 0) - (a.L > 0) || b.g - a.g);
    const lim = rows.reduce((s, r) => s + r.L, 0),
      gl = rows.filter(r => r.L > 0).reduce((s, r) => s + r.g, 0),
      gas = rows.reduce((s, r) => s + r.g, 0);
    return { k, rows, lim, gl, gas, rec, lucro: rec - gas, meta: +db.mei.metaLucro || 0 };
  }
  function meiOrc() {
    const k = meiOrcKey || curKey(),
      D = meiOrcDados(k),
      cur = k === curKey(),
      resta = D.lim - D.gl,
      p = D.lim ? Math.min(100, (D.gl / D.lim) * 100) : 0;
    const nav = `<div class="month" style="margin:0 auto 10px;width:max-content"><button data-act="meiorcm" data-v="-1" aria-label="Mês anterior">${ICON.left}</button><span>${mesAno(k)}</span><button data-act="meiorcm" data-v="1" aria-label="Próximo mês" ${k >= curKey() ? 'disabled' : ''}>${ICON.right}</button></div>`;
    const topo = D.lim
      ? plHero(resta < 0 ? 'Passou do orçamento do MEI' : 'Restam no orçamento do MEI', brl(Math.abs(resta)), `Despesas de ${brl(D.gl)} em ${brl(D.lim)} de limite${D.gas > D.gl ? `, mais ${brl(D.gas - D.gl)} em categorias sem limite` : ''}.`, resta < 0 ? 'over' : p > 85 ? 'warn' : 'ok', `<div class="plbar"><i style="width:${p}%"></i></div>`)
      : `<div class="card"><h3>Orçamento do MEI</h3><p class="small muted" style="margin:4px 0 10px">Defina quanto o negócio pode gastar por mês em cada categoria. Ele é separado do seu orçamento pessoal e só considera as despesas do MEI.</p><button class="btn" data-act="meiorcsug">Sugerir limites pela média dos últimos 3 meses</button></div>`;
    const metaPct = D.meta ? Math.max(0, Math.min(100, (D.lucro / D.meta) * 100)) : 0;
    const lucroCard = `<div class="card goal"><div class="head"><div><b>Meta de lucro do mês</b><div class="small muted">Receitas ${brl(D.rec)} − despesas ${brl(D.gas)}</div></div>${D.meta ? `<div class="pct">${Math.round(metaPct)}%</div>` : ''}</div>${D.meta ? `<div class="bar"><i style="width:${metaPct}%"></i></div>` : ''}<div class="foot"><div class="small"><b class="${D.lucro < 0 ? 'neg' : ''}">${brl(D.lucro)}</b> <span class="muted">${D.meta ? 'de ' + brl(D.meta) : 'de lucro até agora'}</span></div><button class="btn sm ghost" data-act="meimeta">${D.meta ? 'Editar meta' : 'Definir meta'}</button></div></div>`;
    const linhas = D.rows
      .map(r => {
        const pc = r.L ? Math.min(100, (r.g / r.L) * 100) : 0,
          st = !r.L ? ['', 'Sem limite'] : r.g > r.L ? ['over', 'Estourou'] : pc > 85 ? ['warn', 'Perto do limite'] : ['ok', 'No limite'];
        return `<div class="card goal" data-act="meiorclim" data-id="${r.c.id}" style="cursor:pointer"><div class="head"><div><b>${esc(r.c.nome.replace('MEI · ', ''))}</b><div class="small muted">${r.L ? `limite ${brl(r.L)}` : 'toque para definir um limite'}</div></div><div class="pct">${brl(r.g)}</div></div>${r.L ? `<div class="bar"><i style="width:${pc}%"></i></div>` : ''}<div class="gl"><span class="orc-pill ${st[0]}">${st[1]}</span>${r.L ? `<span class="small">${r.g > r.L ? 'Acima em ' + brl(r.g - r.L) : 'Restam ' + brl(r.L - r.g)}</span>` : ''}</div></div>`;
      })
      .join('');
    return `${nav}${topo}${lucroCard}${linhas}${D.lim ? `<div class="actions" style="margin-top:6px"><button class="btn ghost" data-act="meiorcsug">Sugerir limites pela média</button><button class="btn ghost" data-act="meiorcnovo">Limite em outra categoria</button></div>` : `<button class="btn ghost" style="width:100%" data-act="meiorcnovo">Definir limite por categoria</button>`}`;
  }
  ACT.meiorcm = (b, d) => {
    const k = keyAdd(meiOrcKey || curKey(), +d.v);
    if (k <= curKey()) meiOrcKey = k;
  };
  ACT.meiorclim = (b, d) => {
    const c = ALL_CATS.find(x => x.id === d.id);
    if (!c) return;
    const L = +(db.mei.orc || {})[c.id] || 0;
    sheet(`<h3>Limite mensal<button data-act="close">×</button></h3><p><b>${esc(c.nome.replace('MEI · ', ''))}</b></p><div class="field"><label>Limite por mês</label><input class="amount" id="mo-v" inputmode="decimal" placeholder="0,00" value="${L ? String(L).replace('.', ',') : ''}"></div><div class="actions">${L ? '<button class="btn ghost danger" id="mo-del">Remover limite</button>' : ''}<button class="btn" id="mo-ok">Salvar</button></div>`);
    $('#mo-ok').onclick = () => {
      const v = num($('#mo-v').value);
      if (!(v > 0)) return toast('Informe o valor do limite');
      (db.mei.orc = db.mei.orc || {})[c.id] = Math.round(v * 100) / 100;
      save();
      closeSheet();
      render();
    };
    if (L)
      $('#mo-del').onclick = () => {
        delete db.mei.orc[c.id];
        save();
        closeSheet();
        render();
      };
    skipRender = true;
  };
  ACT.meiorcnovo = () => {
    const l = meiOrcCats().filter(c => !((db.mei.orc || {})[c.id] > 0));
    sheet(`<h3>Em qual categoria?<button data-act="close">×</button></h3><div class="mlist">${l.map(c => `<div class="item" data-act="meiorclim" data-id="${c.id}"><div class="dot" style="background:${c.cor}"></div><div class="mid"><b>${esc(c.nome.replace('MEI · ', ''))}</b></div></div>`).join('') || '<div class="empty">Todas as categorias já têm limite.</div>'}</div>`);
    skipRender = true;
  };
  ACT.meiorcsug = () => {
    const ks = [1, 2, 3].map(i => keyAdd(curKey(), -i)),
      tot = {};
    meiTx().filter(meiDesp).forEach(t => {
      if (ks.includes(t.data.slice(0, 7))) tot[t.cat] = (tot[t.cat] || 0) + Math.abs(eff(t));
    });
    const orc = (db.mei.orc = db.mei.orc || {});
    let n = 0;
    Object.keys(tot).forEach(id => {
      if (tot[id] / 3 < 20 || orc[id] > 0) return;
      orc[id] = Math.ceil((tot[id] / 3) * 1.1 / 10) * 10;
      n++;
    });
    save();
    toast(n ? `${n} limite${n > 1 ? 's' : ''} sugerido${n > 1 ? 's' : ''} (média dos últimos 3 meses + 10%)` : 'Sem histórico suficiente para sugerir limites');
  };
  ACT.meimeta = () => {
    sheet(`<h3>Meta de lucro<button data-act="close">×</button></h3><p class="small muted">Quanto o negócio precisa deixar de lucro por mês (receitas menos despesas).</p><div class="field"><label>Lucro mensal desejado</label><input class="amount" id="mm-v" inputmode="decimal" placeholder="0,00" value="${db.mei.metaLucro ? String(db.mei.metaLucro).replace('.', ',') : ''}"></div><div class="actions"><button class="btn" id="mm-ok">Salvar</button></div>`);
    $('#mm-ok').onclick = () => {
      const v = num($('#mm-v').value);
      db.mei.metaLucro = v > 0 ? Math.round(v * 100) / 100 : 0;
      save();
      closeSheet();
      render();
    };
    skipRender = true;
  };
  SUBS.mei = () => {
    if (!isPro()) return meiPaywall();
    if (!meiOn()) return meiIntro();
    meiSync();
    return `<h3 style="margin-bottom:2px">Meu MEI</h3><div class="small muted" style="margin-bottom:10px">${esc(db.mei.nome)}${db.mei.cnpj ? ' · CNPJ ' + esc(db.mei.cnpj) : ''}</div>${segv(
      meiSeg,
      [
        ['res', 'Resumo'],
        ['rec', 'Receber'],
        ['cli', 'Clientes'],
        ['orc', 'Orçamento'],
        ['das', 'DAS'],
        ['rel', 'Relatório']
      ],
      'meiseg'
    )}${{ res: meiRes, rec: meiRec, cli: meiCli, orc: meiOrc, das: meiDas, rel: meiRel }[meiSeg]()}`;
  };
  WR.mei = () => {
    if (!meiOn()) return '';
    meiSync();
    const y = today.getFullYear(),
      lim = meiLimite(y),
      fat = meiFat(y),
      pct = lim ? fat / lim : 0,
      z = meiZona(pct),
      mk = MK(),
      cs = meiContas(),
      saldoM = cs.reduce((s, a) => s + saldo(a), 0),
      dasPend = dasKeys(y).filter(k => k <= mk && dasSt(k) !== 'pago').length * dasVal(),
      livre = Math.max(0, saldoM - dasPend);
    const slide = (tit, corpo) => `<div class="slide"><div class="small muted">${tit}</div>${corpo}</div>`;
    const s1 = slide(
      'Saldo das contas do MEI',
      cs.length
        ? `<div class="proj-big" style="font-size:1.7rem">${brl(saldoM)}</div><div class="small muted" style="margin:6px 0 8px">${cs.slice(0, 3).map(a => `${esc(a.nome)} ${brl(saldo(a))}`).join(' · ')}</div><div class="small">${dasPend ? `Reservando o DAS em aberto (${brl(dasPend)}), você pode retirar até <b>${brl(livre)}</b>.` : `Você pode retirar até <b>${brl(livre)}</b> sem desfalcar o negócio.`}</div>`
        : '<div class="small" style="margin-top:8px">Nenhuma conta marcada como MEI. Edite uma conta em <b>Contas</b> e marque “conta do MEI” para ver o saldo aqui.</div>'
    );
    const s2 = slide(
      `Faturamento ${y} · limite ${brl(lim)}`,
      `<div class="proj-big" style="font-size:1.7rem">${brl(fat)}</div><div class="bar" style="margin:8px 0 6px"><i class="${z[0] === 'ok' ? '' : z[0] === 'warn' ? 'warn' : 'over'}" style="width:${Math.min(100, pct * 100)}%"></i></div><div class="small muted">${Math.round(pct * 100)}% usado · ${z[1].toLowerCase()}${lim > fat ? `<br>Ainda pode faturar ${brl(lim - fat)}` : ''}</div>`
    );
    const pg = [];
    dasKeys(y)
      .filter(k => dasSt(k) !== 'pago')
      .sort((a, b) => dasVenc(a).localeCompare(dasVenc(b)))
      .slice(0, 2)
      .forEach(k => pg.push({ d: dasVenc(k), t: `DAS ${mesAno(k)}`, v: dasVal(), late: dasSt(k) === 'vencido' }));
    db.cards
      .filter(c => c.corp)
      .forEach(c => {
        const st = cardStats(c),
          fi = faturaInfo(c, st.atual);
        if (st.aberta > 0) pg.push({ d: fi.venc, t: `Fatura ${c.nome}`, v: st.aberta });
      });
    [mk, keyAdd(mk, 1)].forEach(k =>
      occsValidas(k)
        .filter(o => !o.real)
        .map(occPseudo)
        .filter(t => empOf(t) && t.valor < 0 && t.data >= TODAY)
        .forEach(t => pg.push({ d: t.data, t: t.desc, v: -t.valor }))
    );
    pg.sort((a, b) => a.d.localeCompare(b.d));
    const prow = (x, i) =>
      `<div class="mcr"><span>${esc(x.t)}<em class="${x.late ? 'neg' : 'muted'}">${x.late ? 'venceu ' : ''}${fmtD(x.d)}</em></span><b>${brl(x.v)}</b></div>`;
    const s3 = slide(
      'Próximos pagamentos do MEI',
      pg.slice(0, 3).map(prow).join('') || '<div class="small" style="margin-top:8px">Nada a pagar por enquanto.</div>'
    );
    const ar = db.mei.cobr.filter(c => c.status === 'aberta').sort((a, b) => a.venc.localeCompare(b.venc)),
      totAr = ar.reduce((s, c) => s + c.valor, 0);
    const s4 = slide(
      `A receber · ${brl(totAr)}`,
      ar
        .slice(0, 3)
        .map(
          c =>
            `<div class="mcr"><span>${esc(cliNome(c.cliente) || c.desc)}<em class="${c.venc < TODAY ? 'neg' : 'muted'}">${c.venc < TODAY ? 'atrasada · ' : ''}${fmtD(c.venc)}</em></span><b>${brl(c.valor)}</b></div>`
        )
        .join('') ||
        '<div class="small" style="margin-top:8px">Nenhuma cobrança em aberto. Cadastre um contrato recorrente em <b>Meu MEI → Receber</b>.</div>'
    );
    const sl = [s1, s2, s3, s4];
    return card(
      'Meu MEI',
      link('goto', 'data-to="mei"', 'abrir'),
      `<div class="car">${sl.join('')}</div><div class="cdots">${sl.map((_, i) => `<i class="${i ? '' : 'on'}" data-act="cardot" data-i="${i}"></i>`).join('')}</div>`
    );
  };
  const fitCar = c => {
    if (!c || !c.firstChild) return;
    const i = Math.round(c.scrollLeft / Math.max(1, c.firstChild.offsetWidth + 12)),
      sl = c.children[i];
    if (sl && c.parentNode.classList.contains('pcar')) c.style.height = sl.offsetHeight + 'px';
  };
  const fitCars = () => document.querySelectorAll('.pcar .car').forEach(fitCar);
  ACT.cardot = (b, d) => {
    const c = b.closest('.card,.pcar').querySelector('.car');
    c.scrollTo({ left: (c.firstChild.offsetWidth + 12) * +d.i, behavior: 'smooth' });
    skipRender = true;
  };
  document.addEventListener(
    'scroll',
    e => {
      const c = e.target;
      if (!c || !c.classList || !c.classList.contains('car')) return;
      const i = Math.round(c.scrollLeft / Math.max(1, c.firstChild.offsetWidth + 12));
      [...c.parentNode.querySelectorAll('.cdots i')].forEach((d, k) => d.classList.toggle('on', k === i));
      fitCar(c);
    },
    true
  );
  MORE.push([
    15,
    'goto',
    'data-to="mei"',
    'bill',
    'Meu MEI',
    (isPro() ? '' : 'Plano Pro · ') + 'Faturamento, DAS, clientes e cobranças'
  ]);
  MORE.push([
    5,
    'goto',
    'data-to="plano"',
    'chat',
    'Meu plano',
    isPro() ? 'Pro · MEI e cartão corporativo liberados' : 'Gratuito · conheça o plano Pro'
  ]);
  ACT.meiseg = (b, d) => {
    meiSeg = d.v;
  };
  ACT.meiano = (b, d) => {
    meiAno += +d.v;
  };
  ACT.dasntoggle = (b, d) => {
    db.mei.dasn[d.y] = b.checked;
    save();
  };
  ACT.meisetup = () => meiSetup();
  ACT.meirec = () => meiRecSheet();
  ACT.meidesp = () => meiDespSheet();
  ACT.meiret = () => meiRetSheet();
  ACT.meicobnew = () => cobSheet();
  ACT.meicobedit = (b, d) => cobSheet(d.id);
  ACT.meireceber = (b, d) => meiReceberSheet(d.id);
  ACT.meiclinew = () => cliSheet();
  ACT.meiclied = (b, d) => cliSheet(d.id);
  ACT.daspagar = (b, d) => dasPagarSheet(d.k);
  ACT.dasdesf = (b, d) => {
    const p = db.mei.dasPago[d.k];
    if (p) db.tx = db.tx.filter(t => t.id !== p.txId);
    delete db.mei.dasPago[d.k];
    save();
    toast('Pagamento desfeito');
  };
  ACT.meicsv = () => {
    const y = meiAno,
      l = meiTx()
        .filter(t => meiRev(t) && t.data.startsWith(y + '-'))
        .sort((a, b) => a.data.localeCompare(b.data));
    exportSheet(
      'Exportar receitas do MEI',
      [
        'data;cliente;nota fiscal;descrição;valor',
        ...l.map(t =>
          [
            t.data,
            '"' + cliNome(t.cliente) + '"',
            t.nf || '',
            '"' + t.desc.replace(/"/g, '""') + '"',
            t.valor.toFixed(2).replace('.', ',')
          ].join(';')
        ),
        `;;;Total;${l
          .reduce((s, t) => s + t.valor, 0)
          .toFixed(2)
          .replace('.', ',')}`
      ].join('\r\n'),
      `receitas-mei-${y}.csv`
    );
  };
  ACT.meipdf = () => {
    const y = meiAno,
      d = relMei(y),
      l = meiTx()
        .filter(t => meiRev(t) && t.data.startsWith(y + '-'))
        .sort((a, b) => a.data.localeCompare(b.data));
    imprimir(
      `<h1>Relatório de receitas do MEI — ${y}</h1><p>${esc(db.mei.nome)}${db.mei.cnpj ? ' · CNPJ ' + esc(db.mei.cnpj) : ''}</p>${tabelaH(d)}<h2>Recebimentos</h2><table><tr><th>Data</th><th>Cliente</th><th>NF</th><th>Descrição</th><th class="n">Valor</th></tr>${l.map(t => `<tr><td>${fmtD(t.data)}</td><td>${esc(cliNome(t.cliente))}</td><td>${esc(t.nf || '')}</td><td>${esc(t.desc)}</td><td class="n">${brl(t.valor)}</td></tr>`).join('')}</table><p style="font-size:11px;color:#666">Documento de apoio gerado pelo app a partir de dados informados pelo próprio usuário.</p>`
    );
  };

  function contaOpts(sel, soMei) {
    const l = soMei && meiContas().length ? meiContas() : db.accounts;
    return opts(
      l.map(a => [a.id, a.nome + (a.mei ? ' (MEI)' : '')]),
      sel
    );
  }
  function meiSetup() {
    const m = db.mei,
      novo = !m.ativo,
      c0 = (meiContas()[0] || {}).id || '__new';
    sheet(`<h3>${novo ? 'Ativar meu MEI' : 'Dados do MEI'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome do negócio</label><input id="m-nome" placeholder="Ex.: Ana Silva Design" value="${esc(m.nome)}"></div>
    <div class="field"><label>CNPJ (opcional)</label><input id="m-cnpj" inputmode="numeric" placeholder="00.000.000/0000-00" value="${esc(m.cnpj)}"></div>
    <div class="field"><label>Atividade</label><input id="m-ativ" placeholder="Ex.: Design gráfico, manicure, fotografia" value="${esc(m.atividade)}"></div>
    <div class="two"><div class="field"><label>Tipo de atividade</label><select id="m-tipo">${opts(
      [
        ['servicos', 'Prestação de serviços'],
        ['comercio', 'Comércio'],
        ['ambos', 'Comércio e serviços']
      ],
      m.tipo
    )}</select></div><div class="field"><label>Abertura do CNPJ</label><input type="date" id="m-ab" value="${esc(m.abertura)}"></div></div>
    <div class="field"><label>Valor do DAS mensal</label><input class="amount" id="m-das" inputmode="decimal" placeholder="${String(dasVal()).replace('.', ',')}" value="${m.das != null ? String(m.das).replace('.', ',') : ''}"><div class="small muted">Em branco, o app usa a referência de 5% do salário mínimo mais ISS/ICMS. Ajuste se o seu valor for outro.</div></div>
    <div class="field"><label>Conta bancária do MEI</label><select id="m-conta"><option value="__new" ${c0 === '__new' ? 'selected' : ''}>Criar uma nova conta PJ</option>${db.accounts.map(a => `<option value="${a.id}" ${c0 === a.id ? 'selected' : ''}>${esc(a.nome)} — ${esc(a.banco)}</option>`).join('')}</select><div class="small muted">Lançamentos nessa conta ficam no MEI e fora do seu orçamento pessoal.</div></div>
    <div class="actions">${novo ? '' : '<button class="btn danger" id="m-off">Desativar</button>'}<button class="btn" id="m-ok">Salvar</button></div>`);
    if (!novo)
      $('#m-off').onclick = () => {
        m.ativo = false;
        save();
        closeSheet();
        render();
        toast('MEI desativado. Seus dados foram mantidos.');
      };
    $('#m-ok').onclick = () => {
      const nome = $('#m-nome').value.trim();
      if (!nome) return toast('Informe o nome do negócio');
      const dv = num($('#m-das').value);
      Object.assign(m, {
        ativo: true,
        nome,
        cnpj: $('#m-cnpj').value.trim(),
        atividade: $('#m-ativ').value.trim(),
        tipo: $('#m-tipo').value,
        abertura: $('#m-ab').value,
        das: isNaN(dv) ? null : dv
      });
      const cs = $('#m-conta').value;
      if (cs === '__new')
        db.accounts.push({
          id: 'a' + Date.now(),
          nome: 'Conta MEI',
          banco: 'Conta PJ',
          tipo: 'corrente',
          cor: '#2f6f8f',
          inicial: 0,
          dono: 'p1',
          mei: true
        });
      else {
        const a = accOf(cs);
        if (a) a.mei = true;
      }
      const o = db.prefs.order.filter(i => i !== 'mei');
      o.splice(2, 0, 'mei');
      db.prefs.order = o;
      db.prefs.hidden = db.prefs.hidden.filter(i => i !== 'mei');
      save();
      closeSheet();
      tab = 'more';
      sub = 'mei';
      render();
      toast(novo ? 'MEI ativado' : 'Dados salvos');
    };
  }
  function clienteId(nome) {
    nome = nome.trim();
    if (!nome) return '';
    let c = db.mei.clientes.find(x => x.nome.toLowerCase() === nome.toLowerCase());
    if (!c) {
      c = { id: 'k' + Date.now() + Math.floor(Math.random() * 99), nome, doc: '' };
      db.mei.clientes.push(c);
    }
    return c.id;
  }
  function meiRecSheet() {
    sheet(`<h3>Novo recebimento<button data-act="close">×</button></h3><div class="field"><label>Valor recebido</label><input class="amount" id="r-v" inputmode="decimal" placeholder="0,00"></div>
    <div class="field"><label>Descrição do serviço</label><input id="r-d" placeholder="Ex.: Criação de logotipo"></div>
    <div class="field"><label>Cliente</label><select id="r-c"><option value="">Selecione</option>${db.mei.clientes.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select><input id="r-cn" placeholder="ou digite um novo cliente" style="margin-top:6px"></div>
    <div class="two"><div class="field"><label>Data</label><input type="date" id="r-dt" value="${TODAY}"></div><div class="field"><label>Nota fiscal (opcional)</label><input id="r-nf" placeholder="Nº"></div></div>
    <div class="field"><label>Caiu em qual conta?</label><select id="r-ct">${contaOpts('', true)}</select></div><div class="actions"><button class="btn" id="r-ok">Salvar</button></div>`);
    $('#r-ok').onclick = () => {
      const v = num($('#r-v').value),
        d = $('#r-d').value.trim();
      if (!(v > 0)) return toast('Informe o valor');
      if (!d) return toast('Informe a descrição');
      if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
      const cli = $('#r-cn').value.trim() ? clienteId($('#r-cn').value) : $('#r-c').value;
      db.tx.push({
        id: 't' + Date.now(),
        data: $('#r-dt').value || TODAY,
        desc: d,
        valor: v,
        cat: 'mei_rec',
        conta: $('#r-ct').value,
        emp: true,
        cliente: cli,
        ...($('#r-nf').value.trim() ? { nf: $('#r-nf').value.trim() } : {})
      });
      save();
      closeSheet();
      render();
      toast('Recebimento registrado');
    };
  }
  function meiDespSheet() {
    sheet(`<h3>Nova despesa do negócio<button data-act="close">×</button></h3><div class="field"><label>Valor</label><input class="amount" id="d-v" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Descrição</label><input id="d-d" placeholder="Ex.: Assinatura de software"></div>
    <div class="field"><label>Categoria</label><select id="d-c">${opts(MEI_CATS_OUT, 'mei_serv')}</select></div><div class="two"><div class="field"><label>Data</label><input type="date" id="d-dt" value="${TODAY}"></div><div class="field"><label>Pago com</label><select id="d-ct">${contaOpts('', true)}</select></div></div>
    <div class="actions"><button class="btn" id="d-ok">Salvar</button></div>`);
    $('#d-ok').onclick = () => {
      const v = num($('#d-v').value),
        d = $('#d-d').value.trim();
      if (!(v > 0) || !d) return toast('Informe valor e descrição');
      if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
      db.tx.push({
        id: 't' + Date.now(),
        data: $('#d-dt').value || TODAY,
        desc: d,
        valor: -v,
        cat: $('#d-c').value,
        conta: $('#d-ct').value,
        emp: true
      });
      save();
      closeSheet();
      render();
      toast('Despesa registrada');
    };
  }
  function meiRetSheet() {
    const mc = meiContas(),
      pf = db.accounts.filter(a => !a.mei);
    if (!mc.length || !pf.length) return toast('É preciso ter uma conta do MEI e uma conta pessoal');
    sheet(`<h3>Retirada para a conta pessoal<button data-act="close">×</button></h3><p class="small muted">O MEI não tem pró-labore: o que você leva para a conta pessoal é retirada de lucro. Ela sai do MEI e entra como renda na sua vida pessoal, sem contar como despesa do negócio. A parte isenta de imposto depende da atividade; confirme com seu contador.</p><div class="field"><label>Valor</label><input class="amount" id="t-v" inputmode="decimal" placeholder="0,00"></div>
    <div class="two"><div class="field"><label>Sai de</label><select id="t-de">${opts(
      mc.map(a => [a.id, a.nome]),
      mc[0].id
    )}</select></div><div class="field"><label>Entra em</label><select id="t-pa">${opts(
      pf.map(a => [a.id, a.nome]),
      pf[0].id
    )}</select></div></div><div class="field"><label>Data</label><input type="date" id="t-dt" value="${TODAY}"></div><div class="actions"><button class="btn" id="t-ok">Retirar</button></div>`);
    $('#t-ok').onclick = () => {
      const v = num($('#t-v').value);
      if (!(v > 0)) return toast('Informe o valor');
      const g = 'x' + Date.now(),
        data = $('#t-dt').value || TODAY;
      db.tx.push(
        {
          id: 't' + g + 'a',
          data,
          desc: 'Retirada do MEI',
          valor: -v,
          cat: 'mei_ret',
          conta: $('#t-de').value,
          emp: true,
          ret: g
        },
        {
          id: 't' + g + 'b',
          data,
          desc: 'Retirada de lucro do MEI',
          valor: v,
          cat: 'mei_ret',
          conta: $('#t-pa').value,
          emp: false,
          retg: g
        }
      );
      save();
      closeSheet();
      render();
      toast('Retirada registrada');
    };
  }
  function cobSheet(id) {
    const c = id ? db.mei.cobr.find(x => x.id === id) : null;
    sheet(`<h3>${c ? 'Editar cobrança' : 'Nova cobrança'}<button data-act="close">×</button></h3><div class="field"><label>Descrição</label><input id="c-d" placeholder="Ex.: Parcela 2 do projeto" value="${c ? esc(c.desc) : ''}"></div><div class="field"><label>Valor a receber</label><input class="amount" id="c-v" inputmode="decimal" placeholder="0,00" value="${c ? String(c.valor).replace('.', ',') : ''}"></div>
    <div class="field"><label>Cliente</label><select id="c-c"><option value="">Selecione</option>${db.mei.clientes.map(x => `<option value="${x.id}" ${c && c.cliente === x.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select><input id="c-cn" placeholder="ou digite um novo cliente" style="margin-top:6px"></div>
    <div class="two"><div class="field"><label>Vencimento</label><input type="date" id="c-ve" value="${c ? c.venc : TODAY}"></div><div class="field"><label>Nota fiscal</label><input id="c-nf" value="${c ? esc(c.nf || '') : ''}"></div></div><div class="actions">${c ? '<button class="btn danger" id="c-del">Excluir</button>' : ''}<button class="btn" id="c-ok">Salvar</button></div>`);
    if (c)
      $('#c-del').onclick = () => {
        db.mei.cobr = db.mei.cobr.filter(x => x.id !== c.id);
        save();
        closeSheet();
        render();
        toast('Cobrança excluída');
      };
    $('#c-ok').onclick = () => {
      const v = num($('#c-v').value),
        d = $('#c-d').value.trim();
      if (!(v > 0) || !d) return toast('Informe descrição e valor');
      const cli = $('#c-cn').value.trim() ? clienteId($('#c-cn').value) : $('#c-c').value,
        o = { desc: d, valor: v, cliente: cli, venc: $('#c-ve').value || TODAY, nf: $('#c-nf').value.trim() };
      if (c) Object.assign(c, o);
      else db.mei.cobr.push({ id: 'cb' + Date.now(), status: 'aberta', ...o });
      save();
      closeSheet();
      render();
      toast('Cobrança salva');
    };
  }
  function meiReceberSheet(id) {
    const c = db.mei.cobr.find(x => x.id === id);
    if (!c) return;
    sheet(
      `<h3>Confirmar recebimento<button data-act="close">×</button></h3><p><b>${esc(c.desc)}</b><br><span class="muted">${esc(cliNome(c.cliente) || 'Sem cliente')} · ${brl(c.valor)}</span></p><div class="two"><div class="field"><label>Recebido em</label><input type="date" id="x-dt" value="${TODAY}"></div><div class="field"><label>Conta</label><select id="x-ct">${contaOpts('', true)}</select></div></div><div class="actions"><button class="btn" id="x-ok">Confirmar</button></div>`
    );
    $('#x-ok').onclick = () => {
      if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
      const tid = 't' + Date.now();
      db.tx.push({
        id: tid,
        data: $('#x-dt').value || TODAY,
        desc: c.desc,
        valor: c.valor,
        cat: c.item && db.mei.itens.some(i => i.id === c.item) ? meiItemCat(c.item) : 'mei_rec',
        conta: $('#x-ct').value,
        emp: true,
        cliente: c.cliente,
        ...(c.contrato ? { contrato: c.contrato } : {}),
        ...(c.nf ? { nf: c.nf } : {})
      });
      c.status = 'recebida';
      c.txId = tid;
      save();
      closeSheet();
      render();
      toast('Recebimento registrado');
    };
  }
  function cliSheet(id) {
    const c = id ? db.mei.clientes.find(x => x.id === id) : null;
    sheet(
      `<h3>${c ? 'Editar cliente' : 'Novo cliente'}<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="k-n" value="${c ? esc(c.nome) : ''}"></div><div class="field"><label>CPF ou CNPJ (opcional)</label><input id="k-d" value="${c ? esc(c.doc || '') : ''}"></div><div class="actions">${c ? '<button class="btn danger" id="k-del">Excluir</button>' : ''}<button class="btn" id="k-ok">Salvar</button></div>`
    );
    if (c)
      $('#k-del').onclick = () => {
        if (db.tx.some(t => t.cliente === c.id) || db.mei.cobr.some(x => x.cliente === c.id))
          return toast('Cliente com recebimentos ou cobranças não pode ser excluído');
        db.mei.clientes = db.mei.clientes.filter(x => x.id !== c.id);
        save();
        closeSheet();
        render();
        toast('Cliente excluído');
      };
    $('#k-ok').onclick = () => {
      const n = $('#k-n').value.trim();
      if (!n) return toast('Informe o nome');
      if (c) {
        c.nome = n;
        c.doc = $('#k-d').value.trim();
      } else db.mei.clientes.push({ id: 'k' + Date.now(), nome: n, doc: $('#k-d').value.trim() });
      save();
      closeSheet();
      render();
    };
  }
  function dasPagarSheet(k) {
    sheet(
      `<h3>Pagar DAS de ${mesAno(k)}<button data-act="close">×</button></h3><div class="field"><label>Valor</label><input class="amount" id="p-v" inputmode="decimal" value="${String(dasVal()).replace('.', ',')}"></div><div class="two"><div class="field"><label>Pago em</label><input type="date" id="p-dt" value="${TODAY}"></div><div class="field"><label>Conta</label><select id="p-ct">${contaOpts('', true)}</select></div></div><p class="small muted">Gera uma despesa do MEI (imposto) e marca a competência como paga.</p><div class="actions"><button class="btn" id="p-ok">Confirmar pagamento</button></div>`
    );
    $('#p-ok').onclick = () => {
      const v = num($('#p-v').value);
      if (!(v > 0) || !db.accounts.length) return toast('Informe o valor');
      const tid = 't' + Date.now(),
        dt = $('#p-dt').value || TODAY;
      db.tx.push({
        id: tid,
        data: dt,
        desc: `DAS MEI ${mesAno(k)}`,
        valor: -v,
        cat: 'mei_das',
        conta: $('#p-ct').value,
        emp: true,
        dasMes: k
      });
      db.mei.dasPago[k] = { txId: tid, em: dt };
      save();
      closeSheet();
      render();
      toast('DAS registrado como pago');
    };
  }
  function meiExemplo() {
    const y = today.getFullYear(),
      cm = today.getMonth(),
      n0 = Date.now();
    let n = 0;
    const id = () => 'mx' + n0 + n++;
    Object.assign(db.mei, {
      ativo: true,
      nome: 'Ana Silva Design',
      cnpj: '12.345.678/0001-90',
      atividade: 'Design gráfico e identidade visual',
      tipo: 'servicos',
      abertura: '2024-03-10',
      das: null
    });
    if (!accOf('amei'))
      db.accounts.push({
        id: 'amei',
        nome: 'Conta MEI',
        banco: 'Banco Digital',
        tipo: 'corrente',
        cor: '#2f6f8f',
        inicial: 2800,
        dono: 'p1',
        mei: true
      });
    db.mei.clientes = [
      ['k1', 'Studio Aurora'],
      ['k2', 'Padaria Bom Dia'],
      ['k3', 'Clínica Vida'],
      ['k4', 'Lojas Horizonte']
    ].map(([i, nome]) => ({ id: i, nome, doc: '' }));
    const base = [4800, 5200, 5600, 5100, 6000, 5500, 5900, 6200, 5400, 6100, 5800],
      pf = db.accounts.find(a => !a.mei),
      ks = ['k1', 'k2', 'k3', 'k4'];
    for (let m = 0; m <= cm; m++) {
      if (m < cm) {
        const v = base[m] || 5600,
          a = Math.round(v * 0.6);
        db.tx.push(
          {
            id: id(),
            data: iso(y, m, 8),
            desc: 'Projeto de identidade visual',
            valor: a,
            cat: 'mei_rec',
            conta: 'amei',
            emp: true,
            cliente: ks[m % 4],
            nf: String(100 + m * 2)
          },
          {
            id: id(),
            data: iso(y, m, 22),
            desc: 'Peças para redes sociais',
            valor: v - a,
            cat: 'mei_rec',
            conta: 'amei',
            emp: true,
            cliente: ks[(m + 1) % 2],
            nf: String(101 + m * 2)
          }
        );
        db.tx.push(
          {
            id: id(),
            data: iso(y, m, 12),
            desc: 'Assinatura de software de design',
            valor: -189,
            cat: 'mei_serv',
            conta: 'amei',
            emp: true
          },
          {
            id: id(),
            data: iso(y, m, 15),
            desc: 'Internet e telefone',
            valor: -140,
            cat: 'mei_ops',
            conta: 'amei',
            emp: true
          }
        );
        if (m % 3 === 0)
          db.tx.push({
            id: id(),
            data: iso(y, m, 18),
            desc: 'Material de impressão',
            valor: -320,
            cat: 'mei_insumos',
            conta: 'amei',
            emp: true
          });
        if (pf) {
          const g = 'x' + id();
          db.tx.push(
            {
              id: id(),
              data: iso(y, m, 25),
              desc: 'Retirada do MEI',
              valor: -3500,
              cat: 'mei_ret',
              conta: 'amei',
              emp: true,
              ret: g
            },
            {
              id: id(),
              data: iso(y, m, 25),
              desc: 'Retirada de lucro do MEI',
              valor: 3500,
              cat: 'mei_ret',
              conta: pf.id,
              emp: false,
              retg: g
            }
          );
        }
        if (m <= cm - 2) {
          const tid = id(),
            k = `${y}-${pad(m + 1)}`;
          db.tx.push({
            id: tid,
            data: iso(y, m + 1, 20),
            desc: `DAS MEI ${mesAno(k)}`,
            valor: -dasVal(),
            cat: 'mei_das',
            conta: 'amei',
            emp: true,
            dasMes: k
          });
          db.mei.dasPago[k] = { txId: tid, em: iso(y, m + 1, 20) };
        }
      } else
        db.tx.push({
          id: id(),
          data: TODAY,
          desc: 'Projeto de identidade visual',
          valor: 3400,
          cat: 'mei_rec',
          conta: 'amei',
          emp: true,
          cliente: 'k1',
          nf: '130'
        });
    }
    const d = k => {
      const dt = new Date(today.getTime() + k * 864e5);
      return isoD(dt);
    };
    db.mei.cobr = [
      {
        id: 'cb1',
        cliente: 'k1',
        desc: 'Identidade visual — parcela final',
        valor: 2400,
        venc: d(6),
        nf: '',
        status: 'aberta'
      },
      {
        id: 'cb2',
        cliente: 'k2',
        desc: 'Manutenção do material gráfico',
        valor: 900,
        venc: d(-5),
        nf: '',
        status: 'aberta'
      },
      {
        id: 'cb3',
        cliente: 'k3',
        desc: 'Campanha de lançamento',
        valor: 3200,
        venc: d(20),
        nf: '',
        status: 'aberta'
      }
    ];
    const o = db.prefs.order.filter(i => i !== 'mei');
    o.splice(2, 0, 'mei');
    db.prefs.order = o;
    db.prefs.hidden = db.prefs.hidden.filter(i => i !== 'mei');
    save();
    render();
    toast('MEI de exemplo carregado');
  }
  ACT.meiexemplo = () => meiExemplo();

  /* ---------- Importação de extratos (OFX e CSV) ---------- */
  let imp = null;
  const PAG_RE =
    /pagamento (de )?(fatura|recebido|efetuado|online)|pgto (de )?fatura|pag(amento)? fatura|payment|fatura paga/;
  const FAT_RE = /fatura|cartao (de )?credito|pgto cart|pag(amento)? cart/;
  const impNorm = s => Extrato.norm(s);
  const impKey = s =>
    impNorm(s)
      .replace(/[0-9]+/g, ' ')
      .replace(/[^a-z ]/g, ' ')
      .split(/\s+/)
      .filter(x => x.length > 1)
      .slice(0, 3)
      .join(' ');
  const impIsCard = () => imp && imp.target.startsWith('c:');
  const impTargetId = () => imp.target.slice(2);
  /* importando para conta ou cartão do MEI: categorias, histórico e regras próprios do negócio */
  const impEhMei = () => {
    if (!meiOn() || !imp.target) return false;
    return imp.target.startsWith('c:') ? !!(cardOf(imp.target.slice(2)) || {}).corp : !!(accOf(imp.target.slice(2)) || {}).mei;
  };
  const impK = d => (impEhMei() ? 'm|' : '') + impKey(d);
  const REGRAS_MEI = [
    [/\b(das|simples nacional|receita federal|darf|das mei)\b/, 'mei_das'],
    [/\b(tarifa|pacote de servicos|iof|taxa|maquininha|cielo|stone|pagseguro|pagbank|sumup|getnet|rede)\b/, 'mei_taxas'],
    [/\b(contador|contabil|contabilidade)\b/, 'mei_contab'],
    [/\b(google ads|meta ads|facebook|instagram|anuncio|ads|impulsion)\b|marketing|divulgac/, 'mei_mkt'],
    [/\b(adobe|figma|notion|microsoft|workspace|zoom|slack|aws|github|dominio|hospedagem|hostinger|godaddy|canva|chatgpt|openai)\b|software|assinatura/, 'mei_serv'],
    [/\b(vivo|claro|tim|oi|net)\b|internet|telefon|fibra/, 'mei_ops'],
    [/\b(uber|99|ipiranga|shell|posto|petrobras)\b|combustiv|gasolina|pedagio|estaciona|sem parar/, 'mei_transp'],
    [/\b(correios|sedex|jadlog|loggi|melhor envio)\b|frete|entrega/, 'mei_frete'],
    [/aluguel|coworking|wework/, 'mei_alug'],
    [/\b(enel|cemig|copel|sabesp|cpfl|energisa)\b|energia|conta de luz|agua e esgoto/, 'mei_luz'],
    [/\b(udemy|alura|hotmart|coursera)\b|curso|treinamento|capacitac/, 'mei_curso'],
    [/alvara|licenca|\b(crea|crc|cau)\b|conselho/, 'mei_lic'],
    [/\b(kabum|amazon|magalu|mercado livre|dell|apple)\b|notebook|equipament|ferrament|impressora/, 'mei_equip'],
    [/fornecedor|atacado|atacadao|mercadoria|revenda|distribuidor/, 'mei_merc'],
    [/\b(freela|freelancer|prestacao de servico)\b|terceiriz/, 'mei_terc']
  ];
  const REGRAS_MEI_IN = [[/\b(venda|vendas|pedido|cielo|stone|pagseguro|pagbank|sumup|getnet|mercado pago)\b/, 'mei_venda']];
  const sugereMei = (desc, valor) => {
    const d = Extrato.norm(desc);
    for (const [re, id] of valor > 0 ? REGRAS_MEI_IN : REGRAS_MEI) if (re.test(d)) return id;
    return valor > 0 ? 'mei_rec' : 'mei_desp';
  };
  const CAT_BANCO_MEI = { transp: 'mei_transp', assin: 'mei_serv', educ: 'mei_curso', tarifas: 'mei_taxas', impostos: 'mei_das' };
  const impCents = v => Math.round(v * 100);
  function impDefaultTarget(info) {
    db.impMap = db.impMap || {};
    if (info && info.acct && db.impMap[info.acct] && impTargetOk(db.impMap[info.acct]))
      return db.impMap[info.acct];
    if (info && info.card) {
      const c = db.cards.find(x => info.acct && String(info.acct).endsWith(x.final)) || db.cards[0];
      if (c) return 'c:' + c.id;
    }
    if (db.accounts[0]) return 'a:' + db.accounts[0].id;
    return db.cards[0] ? 'c:' + db.cards[0].id : null;
  }
  const impTargetOk = t => t && (t[0] === 'a' ? !!accOf(t.slice(2)) : !!cardOf(t.slice(2)));
  function impLoad(texto, nome, o = {}) {
    const r = o.r || Extrato.parseExtrato(texto);
    if (!r.linhas.length && !(r.csv && r.csv.rows.length))
      return toast('Não encontrei lançamentos neste arquivo');
    let nova = null;
    if (soCarteira() && !db.tx.length) {
      // primeira importação: cria a conta a partir do arquivo
      const card = r.info && r.info.card,
        base =
          String((r.info && r.info.org) || nome || '')
            .replace(/\.[a-z0-9]+$/i, '')
            .replace(/[_-]+/g, ' ')
            .trim() || 'Minha conta';
      if (card) {
        nova = 'c' + Date.now();
        db.cards.push({
          id: nova,
          nome: base,
          banco: base,
          bandeira: 'Visa',
          final: '0000',
          limite: 0,
          fecha: 20,
          vence: 27,
          cor: COLORS[2],
          dono: 'p1'
        });
        o = { ...o, target: 'c:' + nova };
      } else {
        nova = 'a' + Date.now();
        db.accounts.push({
          id: nova,
          nome: base,
          banco: base,
          tipo: 'corrente',
          cor: COLORS[0],
          inicial: 0,
          dono: 'p1'
        });
        o = { ...o, target: 'a:' + nova };
      }
    }
    imp = {
      novo: nova,
      nome,
      r,
      texto,
      target: o.target || impDefaultTarget(r.info),
      invert: false,
      invTouched: false,
      linhas: []
    };
    impBuild();
    sub = 'import';
    tab = 'more';
    goTop = true;
    render();
  }
  function impBuild() {
    imp.linhas = imp.r.linhas.map((l, i) => ({
      i,
      data: l.data,
      desc: l.desc,
      base: l.valor,
      id: l.id,
      catb: l.catBanco || null,
      cat: null,
      edited: false,
      sel: true
    }));
    impAnalisa();
  }
  /** Histórico aprendido: lançamentos e compras já salvos (exceto os ainda sem classificação) + correções feitas nesta importação. */
  function impHistorico() {
    const itens = [],
      eh = impEhMei();
    db.tx.forEach(t => {
      if (t.cat && t.cat !== 'outros' && t.cat !== 'extra' && t.valor && !t.previsto && (!meiOn() || empOf(t) === eh))
        itens.push({ desc: t.desc, v: t.valor, cat: t.cat });
    });
    db.compras.forEach(c => {
      if (c.cat && c.cat !== 'outros' && c.total && (!meiOn() || !!(cardOf(c.cartao) || {}).corp === eh))
        itens.push({ desc: c.desc, v: c.estorno ? c.total : -c.total, cat: c.cat });
    });
    const ind = Aprende.construir(itens);
    (imp.aprendido || []).forEach(x => Aprende.adicionar(ind, x));
    return ind;
  }
  function impCatLinha(l, isCard) {
    imp.ind = imp.ind || impHistorico();
    l.why = null;
    const eh = impEhMei(),
      ok = id => CATS.some(c => c.id === id && (eh ? c.mei && c.id !== 'mei_ret' : !c.mei || c.id === 'mei_ret')),
      tipo = id => (CATS.find(c => c.id === id) || {}).tipo;
    const k = impK(l.desc),
      p = Aprende.prever(imp.ind, l.desc, l.valor);
    if (l.hint === 'fatura') l.cat = 'fatura';
    else if (!Aprende.ehTransf(l.desc) && db.regras['!' + k] && ok(db.regras[k])) {
      l.cat = db.regras[k];
      l.why = 'regra sua';
    } else if (p && ok(p.cat)) {
      l.cat = p.cat;
      l.why = p.why;
    } else if (!Aprende.ehTransf(l.desc) && db.regras[k] && ok(db.regras[k])) l.cat = db.regras[k];
    else if (l.catb && !Aprende.ehTransf(l.desc) && catDoBanco(l.catb) && (!eh || CAT_BANCO_MEI[catDoBanco(l.catb)])) {
      l.cat = eh ? CAT_BANCO_MEI[catDoBanco(l.catb)] : catDoBanco(l.catb);
      l.why = 'categoria do extrato: ' + l.catb;
    } else if (eh) l.cat = sugereMei(l.desc, l.valor);
    else l.cat = sugere(l.desc) || (l.valor > 0 && !isCard ? 'extra' : 'outros');
    if (eh && l.hint !== 'fatura' && !ok(l.cat)) l.cat = sugereMei(l.desc, l.valor);
    if (!eh && l.hint !== 'fatura' && !ok(l.cat)) l.cat = l.valor > 0 && !isCard ? 'extra' : 'outros';
    if (l.valor > 0 && ok(l.cat) && tipo(l.cat) === 'out' && !isCard) l.cat = eh ? 'mei_rec' : 'extra';
    if (l.valor < 0 && tipo(l.cat) === 'in') l.cat = eh ? 'mei_desp' : 'outros';
    if (['outros', 'extra', 'mei_desp', 'mei_rec'].includes(l.cat)) l.why = null;
  }
  function impAnalisa() {
    imp.ind = null;
    const isCard = impIsCard(),
      id = impTargetId();
    db.regras = db.regras || {};
    if (isCard && !imp.invTouched && imp.r.tipo === 'csv') {
      const nz = imp.linhas.filter(l => !PAG_RE.test(impNorm(l.desc)));
      imp.invert = nz.length > 0 && nz.filter(l => l.base > 0).length / nz.length > 0.6;
    }
    imp.linhas.forEach(l => {
      l.valor = imp.invert ? -l.base : l.base;
      l.dup = null;
      l.ign = null;
      l.hint = null;
      if (isCard && l.valor > 0 && PAG_RE.test(impNorm(l.desc))) l.ign = 'pagamento da fatura';
      if (!isCard && l.valor < 0 && db.cards.length && FAT_RE.test(impNorm(l.desc))) l.hint = 'fatura';
      if (!l.edited) impCatLinha(l, isCard);
    });
    // duplicidade contra o que já existe no destino. Lançamento quebrado em vários conta como UM (valor original)
    const ex = [];
    if (isCard)
      db.compras
        .filter(c => c.cartao === id && c.n === 1)
        .forEach(c => ex.push({ data: c.data, cents: impCents(-c.total), desc: c.desc, fitid: c.fitid }));
    else {
      const grp = {};
      db.tx
        .filter(t => t.conta === id && !t.previsto)
        .forEach(t => {
          if (t.conc) {
            const g =
              grp[t.conc] ||
              (grp[t.conc] = { data: t.data, cents: 0, desc: t.concDesc || t.desc, fitid: null, grp: true });
            if (!grp[t.conc].n) ex.push(g);
            g.n = (g.n || 0) + 1;
            g.cents += impCents(t.valor);
            if (t.fitid) g.fitid = t.fitid;
            if (t.data < g.data) g.data = t.data;
          } else ex.push({ data: t.data, cents: impCents(t.valor), desc: t.desc, fitid: t.fitid });
        });
    }
    const usados = new Set(),
      chave = (e, d, c, ds) => `${d}|${c}|${impNorm(ds)}`,
      marca = (l, j, tipo) => {
        usados.add(j);
        l.dup = tipo;
        l.dupQ = !!ex[j].grp;
      };
    imp.linhas.forEach(l => {
      if (l.ign || !l.id) return;
      const j = ex.findIndex((e, n) => !usados.has(n) && e.fitid === l.id);
      if (j >= 0) marca(l, j, 'exato');
    });
    imp.linhas.forEach(l => {
      if (l.ign || l.dup) return;
      const k = chave(null, l.data, impCents(l.valor), l.desc),
        j = ex.findIndex((e, n) => !usados.has(n) && chave(null, e.data, e.cents, e.desc) === k);
      if (j >= 0) marca(l, j, 'exato');
    });
    imp.linhas.forEach(l => {
      if (l.ign || l.dup) return;
      const c = impCents(l.valor);
      let j = -1,
        melhor = 9;
      ex.forEach((e, n) => {
        if (usados.has(n) || e.cents !== c || (e.fitid && l.id)) return;
        const dd = Math.abs(diffDays(e.data, l.data));
        if (dd <= 2 && dd < melhor) {
          melhor = dd;
          j = n;
        }
      });
      if (j >= 0) marca(l, j, 'prov');
    });
    imp.linhas.forEach(l => {
      l.sel = !l.ign && !l.dup;
    });
    impCasaAbertos(isCard);
  }
  /* Conferência pelo saldo do extrato: compara o saldo do app (com o que será importado) com o saldo do arquivo em cada data. */
  const r2 = v => Math.round(v * 100) / 100;
  function confere(id, saldos, extra) {
    const a = accOf(id);
    if (!a || !saldos || !saldos.length) return null;
    const pts = saldos
      .filter(q => q.data)
      .map(q => {
        const app = r2(
          a.inicial +
            sum(db.tx.filter(t => t.conta === id && !t.previsto && t.data <= q.data)) +
            sum(extra.filter(l => l.data <= q.data))
        );
        return { data: q.data, arq: q.valor, app, dif: r2(app - q.valor) };
      })
      .sort((x, y) => x.data.localeCompare(y.data));
    if (!pts.length) return null;
    const quebras = [];
    pts.forEach((q, i) => {
      const ant = i ? pts[i - 1].dif : null;
      if (ant != null && Math.abs(q.dif - ant) >= 0.01)
        quebras.push({ de: pts[i - 1].data, ate: q.data, delta: r2(q.dif - ant) });
    });
    return { a, pts, quebras, dif0: pts[0].dif, ok: pts.every(q => Math.abs(q.dif) < 0.01) };
  }
  function confereHtml(c, depois) {
    if (!c) return '';
    const n = c.pts.length,
      ult = c.pts[n - 1];
    let msg;
    if (c.ok)
      msg = `<span class="pos">✓ Confere com o saldo do extrato${n > 1 ? ` em ${n} datas` : ` (${fmtD(ult.data)})`}.</span>`;
    else if (!c.quebras.length)
      msg = `Diferença de <b class="neg">${brl(Math.abs(c.dif0))}</b> em todas as datas do extrato (${c.dif0 > 0 ? 'o app tem a mais' : 'o app tem a menos'}). Como é constante, o mais provável é o <b>saldo inicial da conta</b> não cadastrado ou desatualizado.`;
    else
      msg = `${Math.abs(c.dif0) >= 0.01 ? `Já começa com diferença de <b class="neg">${brl(Math.abs(c.dif0))}</b> (possível saldo inicial). ` : ''}A diferença <b>muda</b> ${c.quebras
        .slice(0, 3)
        .map(
          q =>
            `entre ${fmtD(q.de)} e ${fmtD(q.ate)} (${q.delta > 0 ? 'sobram' : 'faltam'} ${brl(Math.abs(q.delta))})`
        )
        .join('; ')}: confira os lançamentos desses dias.`;
    const ajusta =
      !c.ok && Math.abs(c.dif0) >= 0.01
        ? `<button class="btn sm ghost" data-act="impajusteini" data-id="${c.a.id}" data-v="${r2(c.a.inicial - c.dif0)}">Ajustar saldo inicial para ${brl(r2(c.a.inicial - c.dif0))}</button>`
        : '';
    return `<div class="card abcard" id="imp-conf"><b>Conferência com o saldo do extrato</b><div class="small" style="margin-top:4px">${msg}</div>${ajusta ? `<div style="margin-top:8px">${ajusta}</div>` : ''}${depois ? '' : `<div class="small muted" style="margin-top:6px">Considera o que está marcado para importar.</div>`}</div>`;
  }
  const impConfereAtual = () => {
    if (impIsCard() || !imp.r.info) return '';
    const sl = imp.r.info.saldos || (imp.r.info.saldo && imp.r.info.saldo.data ? [imp.r.info.saldo] : null);
    return confereHtml(
      confere(
        impTargetId(),
        sl,
        imp.linhas.filter(l => l.sel && !l.ign)
      ),
      false
    );
  };
  ACT.impajusteini = (b, d) => {
    const a = accOf(d.id),
      v = parseFloat(d.v);
    if (!a || isNaN(v)) return;
    a.inicial = v;
    save();
    toast(`Saldo inicial de ${a.nome} ajustado`);
    closeSheet();
  };
  const impCatOpts = l => {
    const out = l.valor < 0 || impIsCard(),
      eh = impEhMei(),
      ok = c => (eh ? !!c.mei && c.id !== 'mei_ret' : !c.mei || (meiOn() && c.id === 'mei_ret'));
    let lista = CATS.filter(c => c.tipo === (out ? 'out' : 'in') && ok(c)).map(c => [c.id, c.nome]);
    if (!impIsCard() && l.valor < 0 && db.cards.length)
      lista = [['fatura', 'Pagamento de fatura (cartão)'], ...lista];
    if (!lista.some(x => x[0] === l.cat)) lista.unshift([l.cat, catOf(l.cat).nome]);
    return opts(lista, l.cat);
  };
  function impStats() {
    const s = imp.linhas.filter(l => l.sel && !l.ign),
      n = imp.linhas.filter(l => l.dup).length,
      ig = imp.linhas.filter(l => l.ign).length;
    return {
      sel: s.length,
      dup: n,
      ign: ig,
      ent:
        s.filter(l => l.valor > 0 && !impIsCard()).reduce((a, l) => a + l.valor, 0) +
        (impIsCard() ? s.filter(l => l.valor > 0).reduce((a, l) => a + l.valor, 0) : 0),
      sai: -s.filter(l => l.valor < 0).reduce((a, l) => a + l.valor, 0)
    };
  }
  const impSummary = () => {
    const s = impStats();
    return `<div class="small"><b>${s.sel}</b> para importar${s.dup ? ` · ${s.dup} já existente${s.dup > 1 ? 's' : ''}` : ''}${s.ign ? ` · ${s.ign} ignorado${s.ign > 1 ? 's' : ''}` : ''}<br>${impIsCard() ? 'Compras' : 'Saídas'} <b>${brl(s.sai)}</b>${s.ent ? ` · ${impIsCard() ? 'Estornos' : 'Entradas'} <b class="pos">${brl(s.ent)}</b>` : ''}</div><button class="btn" data-act="impdo" ${s.sel ? '' : 'disabled'}>Importar ${s.sel}</button>`;
  };
  function impCsvPanel() {
    const c = imp.r.csv;
    if (!c) return '';
    const head = c.cabecalho || (c.rows[0] || []).map((_, i) => 'Coluna ' + (i + 1)),
      col = (papel, vazio) =>
        `<select id="cm-${papel}"><option value="">${vazio || '—'}</option>${head.map((h, j) => `<option value="${j}" ${c.map[papel] === j ? 'selected' : ''}>${esc(String(h).slice(0, 30) || 'Coluna ' + (j + 1))}</option>`).join('')}</select>`;
    return `<details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">Ajustar leitura do CSV</summary><div style="margin-top:10px"><div class="two"><div class="field"><label>Data</label>${col('data')}</div><div class="field"><label>Descrição</label>${col('desc')}</div></div>
    <div class="two"><div class="field"><label>Valor</label>${col('valor')}</div><div class="field"><label>Identificador</label>${col('id')}</div></div><div class="two"><div class="field"><label>Crédito</label>${col('credito')}</div><div class="field"><label>Débito</label>${col('debito')}</div></div>
    <div class="two"><div class="field"><label>Separador</label><select id="cm-delim">${opts(
      [
        [';', 'Ponto e vírgula'],
        [',', 'Vírgula'],
        ['\t', 'Tab'],
        ['|', 'Barra vertical']
      ],
      c.delim
    )}</select></div><div class="field"><label>Formato da data</label><select id="cm-modo">${opts(
      [
        ['dmy', 'dia/mês/ano'],
        ['mdy', 'mês/dia/ano']
      ],
      c.modo
    )}</select></div></div>
    <button class="btn ghost" data-act="impremap" style="width:100%">Reanalisar</button></div></details>`;
  }
  function impAbertoCard() {
    const m = imp.linhas.filter(l => l.abre),
      ex = m.filter(l => l.abre.exato).length,
      sobra = imp.abertoSobra || [];
    if (!m.length && !sobra.length) return '';
    return `<div class="card abcard"><b>Contas em aberto</b>${m.length ? `<div class="small" style="margin-top:4px">✓ ${m.length} lançamento${m.length > 1 ? 's' : ''} do extrato ${m.length > 1 ? 'batem' : 'bate'} com contas em aberto${ex < m.length ? ` (${ex} com valor exato)` : ''}. Já deixei marcada${ex === 1 ? '' : 's'} a baixa das exatas: confira abaixo.</div>` : '<div class="small muted" style="margin-top:4px">Nenhum lançamento do extrato bate com contas em aberto.</div>'}
    ${
      sobra.length
        ? `<div class="small" style="margin-top:6px"><span class="neg">Sem pagamento no extrato:</span> ${sobra
            .slice(0, 6)
            .map(i => `${esc(i.nome)} (${fmtD(i.data)} · ${brl(i.valor)})`)
            .join('; ')}${sobra.length > 6 ? '…' : ''}</div>`
        : ''
    }</div>`;
  }
  function impPreview() {
    const isCard = impIsCard(),
      lista = imp.linhas,
      MAX = 300,
      alvos = `<optgroup label="Contas">${db.accounts.map(a => `<option value="a:${a.id}" ${imp.target === 'a:' + a.id ? 'selected' : ''}>${esc(a.nome)} — ${esc(a.banco)}</option>`).join('')}</optgroup>${db.cards.length ? `<optgroup label="Cartões">${db.cards.map(c => `<option value="c:${c.id}" ${imp.target === 'c:' + c.id ? 'selected' : ''}>${esc(c.nome)} ••${esc(c.final)}</option>`).join('')}</optgroup>` : ''}`;
    const dts = lista.map(l => l.data).sort(),
      per = dts.length
        ? `${fmtD(dts[0])}/${dts[0].slice(0, 4)} a ${fmtD(dts[dts.length - 1])}/${dts[dts.length - 1].slice(0, 4)}`
        : '';
    const badge = l =>
      l.ign
        ? `<b class="ib ig">${l.ign}, ignorado</b>`
        : l.dup === 'exato'
          ? `<b class="ib du">já importado${l.dupQ ? ' (quebrado)' : ''}</b>`
          : l.dup === 'prov'
            ? `<b class="ib pv">parece já lançado${l.dupQ ? ' (quebrado)' : ''}</b>`
            : l.hint === 'fatura'
              ? '<b class="ib pv">pagamento de fatura?</b>'
              : isCard && l.valor > 0
                ? '<b class="ib es">estorno</b>'
                : '';
    const faturaPaga = isCard
      ? lista
          .filter(l => l.sel && !l.ign && l.valor < 0)
          .filter(l => paga(cardOf(impTargetId()), faturaFor(l.data, cardOf(impTargetId())))).length
      : 0;
    return `<h3 style="margin-bottom:4px">Importar extrato</h3><div class="small muted" style="margin-bottom:10px">${esc(imp.nome)} · ${imp.r.tipo.toUpperCase()} · ${lista.length} lançamentos${per ? ' · ' + per : ''}</div>
  <div class="card"><div class="field"><label>Importar para</label><select id="imp-t">${alvos}</select></div>
    ${isCard ? `<label class="chk"><input type="checkbox" id="imp-inv" ${imp.invert ? 'checked' : ''}> Os gastos aparecem como valores positivos neste arquivo (inverter sinais)</label><div class="small muted">Cada linha do extrato do cartão vira uma compra à vista, na fatura em que a data cai. Pagamentos da fatura são ignorados.</div>` : `<label class="chk"><input type="checkbox" id="imp-inv" ${imp.invert ? 'checked' : ''}> Inverter sinais (as saídas aparecem como valores positivos)</label>`}
    ${imp.r.info && imp.r.info.saldo ? `<div class="small muted" style="margin-top:6px">Saldo informado no arquivo: <b>${brl(imp.r.info.saldo.valor)}</b> em ${fmtD(imp.r.info.saldo.data)}</div>` : ''}${faturaPaga ? `<div class="small neg" style="margin-top:6px">${faturaPaga} compra(s) caem em faturas já pagas.</div>` : ''}</div>
  <div id="imp-conf-w">${impConfereAtual()}</div>${impAbertoCard()}${impCsvPanel()}<div class="impbar" id="imp-sum">${impSummary()}</div><div class="actions" style="margin:8px 0"><button class="btn sm ghost" data-act="impall">Marcar todos</button><button class="btn sm ghost" data-act="impnone">Desmarcar todos</button><button class="btn sm ghost" data-act="impnew">Só novos</button></div>
  <div class="card" style="padding:4px 12px">${lista
    .slice(0, MAX)
    .map(
      l =>
        `<div class="ir ${l.sel ? '' : 'off'}"><label class="ir-top"><input type="checkbox" class="imp-sel" data-i="${l.i}" ${l.sel ? 'checked' : ''} ${l.ign ? 'disabled' : ''}><span class="ir-d">${esc(l.desc)}</span><b class="${l.valor > 0 ? 'pos' : ''}">${l.valor > 0 ? '+' : '−'}${brl(Math.abs(l.valor)).replace('R$ ', 'R$ ')}</b></label><div class="ir-b"><span class="muted">${fmtD(l.data)}${l.catb ? ' · ' + esc(l.catb) : ''}</span>${badge(l)}${l.ign ? '' : `<select class="imp-cat" data-i="${l.i}">${impCatOpts(l)}</select>`}</div><div class="ir-why small muted" id="why-${l.i}">${l.why && !l.edited ? '✓ ' + esc(l.why) : ''}</div>${l.abre ? `<label class="chk ir-ab"><input type="checkbox" class="imp-baixa" data-i="${l.i}" ${l.baixa ? 'checked' : ''}><span><b>${l.abre.exato ? 'Bate com conta em aberto' : 'Parecida com conta em aberto'}:</b> ${esc(l.abre.nome)} · vence ${fmtD(l.abre.data)} · ${brl(l.abre.valor)}${l.abre.exato ? '' : ' (valor aproximado)'}<br><span class="muted">Marque para dar baixa nela com este pagamento.</span></span></label>` : ''}</div>`
    )
    .join(
      ''
    )}${lista.length > MAX ? `<div class="small muted" style="padding:10px 0">Mostrando os ${MAX} primeiros. Os demais seguem a seleção padrão.</div>` : ''}</div>
  <button class="btn ghost" style="width:100%;margin-top:10px" data-act="impcancel">Escolher outro arquivo</button>`;
  }
  let impErro = null;
  function impPick() {
    if (!impTargetOk(imp && imp.target)) {
    }
    const log = db.importacoes || [],
      erro = impErro
        ? `<div class="card imp-erro" role="alert"><b>${esc(impErro.titulo)}</b><p class="small" style="margin:6px 0 0">${esc(impErro.texto)}</p>${impErro.linhas && impErro.linhas.length ? `<details style="margin-top:8px"><summary class="small" style="cursor:pointer">Ver o que o app leu do arquivo</summary><pre class="small" style="white-space:pre-wrap;word-break:break-word;margin:6px 0 0;max-height:180px;overflow:auto">${esc(impErro.linhas.slice(0, 25).join('\n'))}</pre></details>` : ''}<div class="actions" style="margin-top:10px"><button class="btn ghost sm" data-act="imperroX">Entendi</button></div></div>`
        : '';
    return `<h3 style="margin-bottom:6px">Importar extrato</h3>${erro}<p class="muted small">Envie o arquivo OFX, CSV ou PDF exportado do seu banco ou do cartão. Você confere tudo antes de importar: detectamos duplicados, sugerimos categorias e o app aprende com as suas correções.</p>
    <div class="drop" id="drop">${ICON.upload}<div style="margin:6px 0 10px">Arraste um arquivo ou escolha abaixo</div><input type="file" id="file" accept=".ofx,.qfx,.csv,.txt,.pdf,text/csv,application/pdf"></div>
    <details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">Ou cole o conteúdo do extrato</summary><textarea id="imp-paste" style="margin-top:8px;min-height:110px" placeholder="Cole aqui o texto do CSV ou do OFX"></textarea><button class="btn ghost" style="width:100%;margin-top:8px" data-act="imppaste">Analisar texto</button></details>
    <button class="btn ghost" style="width:100%" data-act="demo">Usar extrato de exemplo</button>
    <p class="muted small" style="margin-top:14px">Formatos: OFX (conta e cartão), PDF do extrato ou da fatura (com texto, não escaneado) e CSV com colunas de data, descrição e valor (ou crédito e débito), em qualquer separador. Nada sai do seu aparelho.</p>
    ${log.length ? `<div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Importações anteriores</h3><p class="muted small" style="margin:4px 0 0">Excluir remove todos os lançamentos que vieram dessa importação.</p>${log.map(b => `<div class="item" data-act="impdet" data-id="${b.id}"><div class="mid"><b>${esc(b.nome)}</b><span>${fmtD(b.em)} · ${b.n} lançamento${b.n === 1 ? '' : 's'} · ${esc(b.alvoNome)}</span></div><button class="btn sm danger" data-act="impundo" data-id="${b.id}">Excluir</button></div>`).join('')}</div>` : ''}`;
  }
  SUBS.import = () => (imp ? impPreview() : impPick());

  const loadScript = src =>
    new Promise((ok, no) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = ok;
      el.onerror = () => no(new Error('script'));
      document.head.appendChild(el);
    });
  async function pdfLinhas(buf) {
    if (!window.pdfjsLib) await loadScript('vendor/pdf.min.js');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    let pwd;
    let doc;
    for (;;) {
      try {
        doc = await pdfjsLib.getDocument({ data: buf.slice(0), password: pwd }).promise;
        break;
      } catch (e) {
        if (e && e.name === 'PasswordException') {
          pwd = prompt(
            e.code === 2
              ? 'Senha incorreta. Digite a senha do PDF:'
              : 'Este PDF tem senha. Digite a senha para abrir (ela não sai do seu aparelho):'
          );
          if (pwd == null) {
            const c = new Error('cancel');
            c.cancel = true;
            throw c;
          }
        } else throw e;
      }
    }
    const out = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const tc = await (await doc.getPage(n)).getTextContent();
      out.push(
        ...Extrato.linhasDeItens(
          tc.items.map(i => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0 }))
        )
      );
    }
    return out;
  }
  async function impArquivo(file) {
    try {
      if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
        impErro = null;
        toast('Lendo o PDF…');
        const lines = await pdfLinhas(await file.arrayBuffer());
        if (!lines.length) {
          impErro = {
            titulo: 'Este PDF não tem texto para ler',
            texto:
              'Ele parece ser uma imagem escaneada ou uma foto. No app ou site do banco, baixe o extrato em OFX ou CSV, ou o PDF original (não impresso e escaneado).'
          };
          return render();
        }
        const r = Extrato.parsePDFLines(lines);
        if (!r.linhas.length) {
          impErro = {
            titulo: 'Não reconheci lançamentos neste PDF',
            texto: `Li ${lines.length} ${lines.length === 1 ? 'linha' : 'linhas'} de texto, mas nenhuma tem o formato de data, descrição e valor que o app entende. Cada banco monta o PDF de um jeito. O mais seguro é baixar o extrato em OFX ou CSV no app do banco. Dá para ver abaixo o que foi lido: se quiser que eu ensine o Juno a ler este modelo, me mande um exemplo com os dados pessoais apagados.`,
            linhas: lines
          };
          return render();
        }
        impLoad('', file.name, { r });
        if (r.info.semSinal) toast('O PDF não indica entradas e saídas: confira os sinais antes de importar');
      } else impLoad(Extrato.decode(await file.arrayBuffer()), file.name);
    } catch (x) {
      if (!(x && x.cancel)) toast('Não consegui ler este arquivo');
    }
  }
  ACT.imperroX = () => {
    impErro = null;
  };
  function impBind() {
    const f = $('#file');
    if (f)
      f.onchange = e => {
        const file = e.target.files[0];
        if (file) impArquivo(file);
      };
    const d = $('#drop');
    if (d) {
      d.ondragover = e => {
        e.preventDefault();
        d.classList.add('over');
      };
      d.ondragleave = () => d.classList.remove('over');
      d.ondrop = e => {
        e.preventDefault();
        d.classList.remove('over');
        const file = e.dataTransfer.files[0];
        if (file) impArquivo(file);
      };
    }
  }
  document.addEventListener('change', e => {
    const t = e.target;
    if (!imp || !t) return;
    if (t.id === 'imp-t') {
      imp.target = t.value;
      imp.invTouched = false;
      impAnalisa();
      render();
    } else if (t.id === 'imp-inv') {
      imp.invert = t.checked;
      imp.invTouched = true;
      imp.linhas.forEach(l => {
        l.edited = false;
      });
      impAnalisa();
      render();
    } else if (t.classList.contains('imp-sel')) {
      imp.linhas[+t.dataset.i].sel = t.checked;
      t.closest('.ir').classList.toggle('off', !t.checked);
      $('#imp-sum').innerHTML = impSummary();
      $('#imp-conf-w').innerHTML = impConfereAtual();
    } else if (t.classList.contains('imp-baixa')) {
      const l = imp.linhas[+t.dataset.i];
      l.baixa = t.checked;
      l.baixaTouched = true;
      if (t.checked && !l.edited && l.abre && CATS.some(c => c.id === l.abre.cat)) {
        l.cat = l.abre.cat;
        const s = $('.imp-cat[data-i="' + l.i + '"]');
        if (s) {
          s.innerHTML = impCatOpts(l);
          s.value = l.cat;
        }
      }
    } else if (t.classList.contains('imp-cat')) {
      const l = imp.linhas[+t.dataset.i];
      l.cat = t.value;
      l.edited = true;
      l.why = null;
      $('#why-' + l.i).textContent = '';
      (imp.aprendido = imp.aprendido || []).push({ desc: l.desc, v: l.valor, cat: l.cat, w: 3 });
      imp.ind = null;
      imp.linhas.forEach(o => {
        if (o === l || o.edited || o.ign) return;
        const antes = o.cat;
        impCatLinha(o, impIsCard());
        if (o.cat !== antes) {
          const s = $('.imp-cat[data-i="' + o.i + '"]');
          if (s) {
            s.innerHTML = impCatOpts(o);
            s.value = o.cat;
          }
        }
        const w = $('#why-' + o.i);
        if (w) w.textContent = o.why ? '✓ ' + o.why : '';
      });
    }
  });
  ACT.impall = () => {
    imp.linhas.forEach(l => {
      l.sel = !l.ign;
    });
  };
  ACT.impnone = () => {
    imp.linhas.forEach(l => {
      l.sel = false;
    });
  };
  ACT.impnew = () => {
    imp.linhas.forEach(l => {
      l.sel = !l.ign && !l.dup;
    });
  };
  ACT.impcancel = () => {
    if (imp && imp.novo) {
      db.accounts = db.accounts.filter(a => a.id !== imp.novo);
      db.cards = db.cards.filter(c => c.id !== imp.novo);
    }
    imp = null;
  };
  ACT.imppaste = () => {
    const t = ($('#imp-paste') || {}).value || '';
    if (t.trim()) impLoad(t, 'texto colado');
    else toast('Cole o conteúdo do extrato');
  };
  ACT.impremap = () => {
    const g = id => {
        const v = ($('#' + id) || {}).value;
        return v === '' || v === undefined ? undefined : +v;
      },
      map = {};
    ['data', 'desc', 'valor', 'id', 'credito', 'debito'].forEach(p => {
      const v = g('cm-' + p);
      if (v !== undefined) map[p] = v;
    });
    if (
      map.data === undefined ||
      (map.valor === undefined && map.credito === undefined && map.debito === undefined)
    )
      return toast('Escolha a coluna de data e a de valor (ou crédito/débito)');
    const r = Extrato.parseCSV(imp.texto, {
      delim: $('#cm-delim').value,
      map,
      modo: $('#cm-modo').value,
      h: imp.r.csv.h
    });
    if (!r.linhas.length) return toast('Nenhum lançamento com essas colunas');
    imp.r = r;
    imp.invTouched = false;
    impBuild();
  };
  ACT.demo = () => {
    const d = n => iso(today.getFullYear(), today.getMonth(), Math.min(n, today.getDate())),
      fmt = s => s.split('-').reverse().join('/');
    impLoad(
      `Extrato;Conta corrente\nData;Lançamento;Valor (R$)\n${fmt(d(1))};Uber *Viagem;-23,90\n${fmt(d(1))};Padaria Central;-18,50\n${fmt(d(2))};Pix recebido Maria;250,00\n${fmt(d(3))};Farmácia São João;-64,30\n${fmt(d(3))};Spotify;-23,90\n${fmt(d(4))};Supermercado Assaí;-212,45`,
      'extrato-exemplo.csv'
    );
  };

  function impFaturaAlvo(l, contaId) {
    let best = null;
    db.cards
      .filter(c => c.conta === contaId || !db.cards.some(x => x.conta === contaId))
      .forEach(c => {
        const fk = faturaFor(l.data, c);
        [keyAdd(fk, -1), fk, keyAdd(fk, 1)].forEach(k => {
          if (paga(c, k)) return;
          const dd = Math.abs(diffDays(l.data, vencDe(k, c)));
          if (dd <= 12 && (!best || dd < best.dd)) best = { c, k, dd };
        });
      });
    return best;
  }
  function impExecutar() {
    const isCard = impIsCard(),
      id = impTargetId(),
      batch = 'ib' + Date.now(),
      sel = imp.linhas.filter(l => l.sel && !l.ign);
    if (!sel.length) return;
    db.regras = db.regras || {};
    db.importacoes = db.importacoes || [];
    db.impMap = db.impMap || {};
    let n = 0,
      semFatura = 0,
      faturas = 0;
    sel.forEach((l, k) => {
      const base = { imp: batch };
      if (l.id) base.fitid = l.id;
      const uid = Date.now() + 'x' + k;
      if (isCard) {
        const c = {
          id: 'p' + uid,
          cartao: id,
          data: l.data,
          desc: l.desc,
          total: Math.round(-l.valor * 100) / 100,
          n: 1,
          cat: l.cat,
          ...base
        };
        if (l.valor > 0) c.estorno = true;
        db.compras.push(c);
      } else if (l.cat === 'fatura' && l.valor < 0) {
        const f = impFaturaAlvo(l, id),
          t = { id: 't' + uid, data: l.data, desc: l.desc, valor: l.valor, conta: id, ...base };
        if (f) {
          t.cat = 'fatura';
          t.fatura = { cartao: f.c.id, key: f.k };
          db.faturas[f.c.id + '|' + f.k] = { paga: true, em: l.data, conta: id, txId: t.id };
          faturas++;
        } else {
          t.cat = 'outros';
          semFatura++;
        }
        db.tx.push(t);
      } else
        db.tx.push({
          id: 't' + uid,
          data: l.data,
          desc: l.desc,
          valor: l.valor,
          cat: l.cat,
          conta: id,
          ...base,
          ...(l.abre && l.baixa ? l.abre.link : {})
        });
      n++;
      if (l.edited) {
        const kk = impK(l.desc);
        if (kk && kk !== 'm|') db.regras[kk] = l.cat;
      }
    });
    if (imp.r.info && imp.r.info.acct) db.impMap[imp.r.info.acct] = imp.target;
    const s = impStats(),
      dts = sel.map(l => l.data).sort(),
      alvoNome = isCard ? 'Cartão ' + cardOf(id).nome : accOf(id).nome;
    db.importacoes.unshift({
      id: batch,
      em: TODAY,
      nome: imp.nome,
      tipo: imp.r.tipo,
      alvo: imp.target,
      alvoNome,
      n,
      dup: s.dup,
      ign: s.ign,
      de: dts[0],
      ate: dts[dts.length - 1]
    });
    let conf = '';
    if (!isCard && imp.r.info) {
      const sl = imp.r.info.saldos || (imp.r.info.saldo && imp.r.info.saldo.data ? [imp.r.info.saldo] : null);
      conf = confereHtml(confere(id, sl, []), true);
    }
    save();
    const alvo = imp.target,
      p0 = parseISO(dts[0]);
    imp = null;
    sheet(
      `<h3>Importação concluída<button data-act="close">×</button></h3><p><b>${n}</b> lançamento${n === 1 ? '' : 's'} importado${n === 1 ? '' : 's'}${s.dup ? `, ${s.dup} já existente${s.dup > 1 ? 's' : ''} ignorado${s.dup > 1 ? 's' : ''}` : ''}.</p>${faturas ? `<p class="small muted">${faturas} pagamento${faturas > 1 ? 's' : ''} de fatura vinculado${faturas > 1 ? 's' : ''} ao cartão (a fatura ficou como paga).</p>` : ''}${semFatura ? `<p class="small neg">${semFatura} pagamento(s) de fatura sem fatura correspondente entraram como despesa. Importe o extrato do cartão e confira.</p>` : ''}${conf}<div class="actions"><button class="btn ghost" id="im-undo">Desfazer</button><button class="btn" id="im-ver">Ver lançamentos</button></div>`
    );
    syncNote();
    $('#im-undo').onclick = () => {
      impDesfazer(batch);
      closeSheet();
      render();
      toast('Importação desfeita');
    };
    $('#im-ver').onclick = () => {
      closeSheet();
      sub = null;
      if (alvo[0] === 'a') {
        tab = 'tx';
        acc = alvo;
        ym = { y: p0.y, m: p0.m };
      } else {
        tab = 'acc';
        accSeg = 'cartoes';
        det = { tipo: 'card', id: alvo.slice(2) };
        fk = null;
      }
      goTop = true;
      render();
    };
    render();
  }
  function impDesfazer(batch) {
    const ids = new Set(db.tx.filter(t => t.imp === batch).map(t => t.id));
    Object.keys(db.faturas).forEach(k => {
      if (ids.has(db.faturas[k].txId)) delete db.faturas[k];
    });
    db.tx = db.tx.filter(t => t.imp !== batch);
    db.compras = db.compras.filter(c => c.imp !== batch);
    db.importacoes = (db.importacoes || []).filter(b => b.id !== batch);
    save();
  }
  ACT.impdo = () => impExecutar();
  ACT.impundo = (b, d) => {
    const x = (db.importacoes || []).find(i => i.id === d.id);
    if (
      !confirm(
        'Excluir a importação' +
          (x ? ' "' + x.nome + '" (' + x.n + ' lançamentos)' : '') +
          '? Os lançamentos dela serão removidos.'
      )
    )
      return;
    const snap = snapDb();
    impDesfazer(d.id);
    toastUndo('Importação excluída', snap);
  };

  /* ---------- Eventos ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act,
      id = b.dataset.id,
      d = b.dataset;
    if (ACT[a]) {
      ACT[a](b, d);
      if (skipRender) skipRender = false;
      else render();
      return;
    }
    if (a === 'tab') {
      tab = d.tab;
      sub = null;
      det = null;
      goTop = true;
    } else if (a === 'plan') {
      tab = 'plan';
      planSeg = d.v;
      goTop = true;
    } else if (a === 'goto') {
      if (d.to === 'acc' || d.to === 'cards') {
        tab = 'acc';
        accSeg = d.to === 'acc' ? 'contas' : 'cartoes';
        det = null;
      } else {
        tab = 'more';
        sub = d.to;
      }
      goTop = true;
    } else if (a === 'back') sub = null;
    else if (a === 'aseg') accSeg = d.v;
    else if (a === 'pseg') planSeg = d.v;
    else if (a === 'acc') acc = d.v;
    else if (a === 'openacc') {
      tab = 'acc';
      accSeg = 'contas';
      det = { tipo: 'acc', id };
      goTop = true;
    } else if (a === 'opencard') {
      tab = 'acc';
      accSeg = 'cartoes';
      det = { tipo: 'card', id };
      fk = null;
      goTop = true;
    } else if (a === 'backdet') {
      det = null;
      goTop = true;
    } else if (a === 'fprev' || a === 'fnext') {
      const ks = keysOf(cardOf(det.id)),
        i = ks.indexOf(fk) + (a === 'fnext' ? 1 : -1);
      if (i >= 0 && i < ks.length) fk = ks[i];
    } else if (a === 'mprev' || a === 'mnext') {
      const dd = new Date(ym.y, ym.m + (a === 'mnext' ? 1 : -1), 1);
      ym = { y: dd.getFullYear(), m: dd.getMonth() };
    } else if (a === 'filtro') filtro = d.f;
    else if (a === 'newtx') return txSheet({ forma: d.forma });
    else if (a === 'transfer') return txSheet({ tipo: 'transf', de: d.de, para: d.para });
    else if (a === 'newcompra') return txSheet({ forma: 'c:' + id });
    else if (a === 'edit') return txSheet({ id });
    else if (a === 'newacc') return accountSheet();
    else if (a === 'editacc') return accountSheet(id);
    else if (a === 'newcard') return cardSheet();
    else if (a === 'editcard') return cardSheet(id);
    else if (a === 'payfat') return payFatSheet(id, d.k);
    else if (a === 'unpay') {
      unpay(id, d.k);
      toast('Pagamento desfeito');
    } else if (a === 'close') return closeSheet();
    else if (a === 'limit') return limSheet(id);
    else if (a === 'aporte') {
      aporteSheet(id);
      skipRender = true;
      return;
    } else if (a === 'newgoal') return newGoal();
    else if (a === 'resmeta') return newGoal({ nome: 'Reserva de emergência', alvo: +d.alvo });
    else if (a === 'custom') return customSheet();
    else if (a === 'ctab') return customSheet(d.t);
    else if (a === 'wtoggle' || a === 'wup' || a === 'wdown' || a === 'wreset') {
      const P = db.prefs;
      if (a === 'wtoggle')
        P.hidden = P.hidden.includes(id) ? P.hidden.filter(x => x !== id) : [...P.hidden, id];
      else if (a === 'wreset') {
        P.order = WIDGETS.map(w => w.id);
        P.hidden = DEF_HIDDEN.slice();
      } else {
        const i = P.order.indexOf(id),
          j = i + (a === 'wup' ? -1 : 1);
        if (j >= 0 && j < P.order.length) [P.order[i], P.order[j]] = [P.order[j], P.order[i]];
      }
      save();
      customSheet('cards');
      render();
      return;
    } else if (a === 'preset') {
      const pr = PRESETS.find(x => x.id === id);
      db.prefs.theme = { ...themeOf(pr), modo: db.prefs.theme.modo };
      applyTheme();
      save();
      customSheet('cores');
      render();
      return;
    } else if (a === 'histsim') return histSheet();
    else if (a === 'sim') {
      db = { ...seed(+d.d), prefs: db.prefs };
      save();
      closeSheet();
      sub = null;
      det = null;
      acc = 'all';
      tab = 'home';
      ym = { y: today.getFullYear(), m: today.getMonth() };
      toast('Histórico recriado');
    } else if (a === 'diag') return diag();
    else if (a === 'reset') {
      db = { ...seed(), prefs: db.prefs };
      save();
      sub = null;
      det = null;
      acc = 'all';
      toast('Dados restaurados');
    }
    render();
  });
  /* ---------- Bancos (seleção com logo), carteira padrão e exclusão de contas ---------- */
  // Marcas simplificadas (cor e sigla de cada banco). Os arquivos oficiais podem ser ligados depois em BANK_IMG.
  const BANKS = [
    { id: 'alelo', nome: 'Alelo', bg: '#00873C', fg: '#fff', t: 'al', fs: 16, alias: ['alelo'] },
    {
      id: 'sodexo',
      nome: 'Pluxee (Sodexo)',
      bg: '#1B2A6B',
      fg: '#fff',
      t: 'px',
      fs: 16,
      alias: ['pluxee', 'sodexo']
    },
    {
      id: 'ticket',
      nome: 'Ticket',
      bg: '#E30613',
      fg: '#fff',
      t: 'tk',
      fs: 16,
      alias: ['ticket', 'edenred', 'ticket restaurante']
    },
    { id: 'vr', nome: 'VR', bg: '#00A650', fg: '#fff', t: 'VR', fs: 17, alias: ['vr beneficios', 'vr'] },
    {
      id: 'flash',
      nome: 'Flash',
      bg: '#FF3E6C',
      fg: '#fff',
      t: 'fl',
      fs: 16,
      alias: ['flash beneficios', 'flash']
    },
    { id: 'caju', nome: 'Caju', bg: '#F26B21', fg: '#fff', t: 'cj', fs: 16, alias: ['caju'] },
    {
      id: 'nubank',
      nome: 'Nubank',
      bg: '#820AD1',
      fg: '#fff',
      t: 'nu',
      fs: 17,
      alias: ['nu pagamentos', 'nubank']
    },
    {
      id: 'itau',
      nome: 'Itaú',
      bg: '#EC7000',
      fg: '#003399',
      t: 'itaú',
      fs: 14,
      alias: ['itau', 'itaú unibanco', 'banco itau']
    },
    { id: 'bradesco', nome: 'Bradesco', bg: '#CC092F', fg: '#fff', t: 'B', fs: 20, alias: ['bradesco'] },
    {
      id: 'bb',
      nome: 'Banco do Brasil',
      bg: '#FCF800',
      fg: '#0038A8',
      t: 'BB',
      fs: 17,
      alias: ['banco do brasil', 'bb']
    },
    {
      id: 'caixa',
      nome: 'Caixa',
      bg: '#005CA9',
      fg: '#fff',
      t: 'CAIXA',
      fs: 9,
      alias: ['caixa economica', 'caixa econômica federal', 'cef']
    },
    { id: 'santander', nome: 'Santander', bg: '#EC0000', fg: '#fff', t: 'S', fs: 20, alias: ['santander'] },
    {
      id: 'inter',
      nome: 'Inter',
      bg: '#FF7A00',
      fg: '#fff',
      t: 'inter',
      fs: 11,
      alias: ['banco inter', 'inter']
    },
    { id: 'c6', nome: 'C6 Bank', bg: '#1A1A1A', fg: '#fff', t: 'C6', fs: 17, alias: ['c6 bank', 'c6'] },
    {
      id: 'btg',
      nome: 'BTG Pactual',
      bg: '#001E62',
      fg: '#fff',
      t: 'btg',
      fs: 14,
      alias: ['btg pactual', 'btg']
    },
    {
      id: 'mercadopago',
      nome: 'Mercado Pago',
      bg: '#009EE3',
      fg: '#fff',
      t: 'MP',
      fs: 15,
      alias: ['mercado pago', 'mercadopago']
    },
    { id: 'picpay', nome: 'PicPay', bg: '#11C76F', fg: '#fff', t: 'pp', fs: 16, alias: ['picpay'] },
    { id: 'pagbank', nome: 'PagBank', bg: '#41B53C', fg: '#fff', t: 'PB', fs: 15, alias: ['pagbank', 'pagseguro'] },
    { id: 'xp', nome: 'XP Investimentos', bg: '#111111', fg: '#FFD400', t: 'XP', fs: 16, alias: ['xp', 'xp inc', 'banco xp'] },
    { id: 'sicredi', nome: 'Sicredi', bg: '#3FA110', fg: '#fff', t: 'Sc', fs: 16, alias: ['sicredi'] },
    { id: 'sicoob', nome: 'Sicoob', bg: '#003641', fg: '#7DB61C', t: 'Sb', fs: 16, alias: ['sicoob'] },
    { id: 'banrisul', nome: 'Banrisul', bg: '#0A4DA2', fg: '#fff', t: 'Br', fs: 16, alias: ['banrisul'] },
    { id: 'neon', nome: 'Neon', bg: '#00E1FF', fg: '#0B2A3A', t: 'Ne', fs: 16, alias: ['neon'] },
    { id: 'original', nome: 'Banco Original', bg: '#1FB155', fg: '#fff', t: 'Or', fs: 16, alias: ['original', 'banco original'] },
    { id: 'next', nome: 'Next', bg: '#00FF5F', fg: '#111', t: 'nx', fs: 16, alias: ['next'] },
    { id: 'will', nome: 'Will Bank', bg: '#FFD60A', fg: '#111', t: 'Wi', fs: 16, alias: ['will', 'will bank', 'willbank'] },
    { id: 'pan', nome: 'Banco Pan', bg: '#0D6EFD', fg: '#fff', t: 'Pn', fs: 16, alias: ['pan', 'banco pan'] },
    { id: 'safra', nome: 'Safra', bg: '#0B2B5B', fg: '#C9A227', t: 'Sf', fs: 16, alias: ['safra', 'banco safra'] },
    { id: 'brb', nome: 'BRB', bg: '#1B4F9C', fg: '#fff', t: 'BR', fs: 15, alias: ['brb'] },
    { id: 'stone', nome: 'Stone', bg: '#00A868', fg: '#fff', t: 'St', fs: 16, alias: ['stone'] },
    { id: 'agibank', nome: 'Agibank', bg: '#0050C8', fg: '#fff', t: 'Ag', fs: 16, alias: ['agibank', 'agi'] }
  ];
  const BANK_IMG = {}; // ex.: { itau: 'banks/itau.svg' } para usar a logo oficial no lugar da marca simplificada
  const bankNorm = s =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim();
  const bankOf = nome => {
    const n = bankNorm(nome);
    return n ? BANKS.find(b => bankNorm(b.nome) === n || b.alias.some(a => bankNorm(a) === n)) : null;
  };
  function bankLogo(nome, size = 38, cor) {
    const b = bankOf(nome),
      px = `width:${size}px;height:${size}px`;
    if (b && BANK_IMG[b.id])
      return `<img class="bklogo" style="${px}" src="${BANK_IMG[b.id]}" alt="${esc(b.nome)}">`;
    if (b)
      return `<svg class="bklogo" style="${px}" viewBox="0 0 40 40" role="img" aria-label="${esc(b.nome)}"><rect width="40" height="40" rx="11" fill="${b.bg}"/><text x="20" y="${20 + b.fs * 0.36}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="${b.fs}" fill="${b.fg}">${esc(b.t)}</text></svg>`;
    if (String(nome).trim() === 'Carteira')
      return `<svg class="bklogo" style="${px}" viewBox="0 0 40 40" role="img" aria-label="Carteira"><rect width="40" height="40" rx="11" fill="${cor || '#7d5a3c'}"/><path d="M10 14h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2zM10 14l16-4v4M24 21h4" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
    return `<div class="dot" style="background:${cor || '#7d8a76'};${px}">${ini(nome || '?')}</div>`;
  }
  /* marca do cartão: a do banco quando conhecida, senão o ícone de cartão na cor do cartão */
  function cardMark(c, size = 38) {
    return bankOf(c.banco) ? bankLogo(c.banco, size, c.cor) : `<div class="dot" style="background:${c.cor}">${ICON.card}</div>`;
  }
  function bankPicker(prefix, atual) {
    const b = bankOf(atual),
      outro = !!atual && !b && atual !== 'Carteira';
    return `<div class="bkgrid" id="${prefix}-grid">${BANKS.map(x => `<button type="button" class="bkopt ${b && b.id === x.id ? 'on' : ''}" data-bk="${x.id}">${bankLogo(x.nome, 34)}<span>${esc(x.nome)}</span></button>`).join('')}<button type="button" class="bkopt ${outro ? 'on' : ''}" data-bk="outro"><div class="dot" style="background:#9a9a8f;width:34px;height:34px">+</div><span>Outro banco</span></button></div>
    <input id="${prefix}-banco" placeholder="Nome do banco ou instituição" value="${outro ? esc(atual) : ''}" ${outro ? '' : 'hidden'} style="margin-top:8px" autocomplete="off">`;
  }
  function wireBank(prefix, onPick) {
    const grid = $('#' + prefix + '-grid'),
      inp = $('#' + prefix + '-banco');
    if (!grid) return;
    const cur = () =>
      (grid.querySelector('.bkopt.on') || {}).dataset ? grid.querySelector('.bkopt.on').dataset.bk : null;
    grid.querySelectorAll('.bkopt').forEach(
      btn =>
        (btn.onclick = () => {
          grid.querySelectorAll('.bkopt').forEach(x => x.classList.toggle('on', x === btn));
          const id = btn.dataset.bk;
          if (id === 'outro') {
            inp.hidden = false;
            inp.value = '';
            inp.focus();
            onPick(null);
          } else {
            const b = BANKS.find(x => x.id === id);
            inp.hidden = true;
            inp.value = b.nome;
            onPick(b);
          }
        })
    );
    const bk = bankOf(inp.value);
    if (bk) inp.value = bk.nome;
    return cur;
  }
  const bancoVal = prefix => {
    const i = $('#' + prefix + '-banco');
    return i ? i.value.trim() : '';
  };

  // Carteira em dinheiro: todo perfil novo começa com ela.
  const soCarteira = () => !db.cards.length && db.accounts.every(a => a.tipo === 'carteira');

  function removeAccount(id) {
    const ids = new Set(db.tx.filter(t => t.conta === id).map(t => t.id)),
      grupos = new Set(db.tx.filter(t => t.conta === id && t.transf).map(t => t.transf));
    db.tx.forEach(t => {
      if (t.transf && grupos.has(t.transf)) ids.add(t.id);
    });
    Object.keys(db.faturas).forEach(k => {
      const f = db.faturas[k];
      if (ids.has(f.txId) || f.conta === id) delete db.faturas[k];
    });
    db.tx = db.tx.filter(t => !ids.has(t.id));
    db.recorr = db.recorr.filter(r => r.conta !== id);
    db.cards.forEach(c => {
      if (c.conta === id) c.conta = (db.accounts.find(a => a.id !== id) || {}).id;
    });
    db.accounts = db.accounts.filter(a => a.id !== id);
    if (db.impMap)
      Object.keys(db.impMap).forEach(k => {
        if (db.impMap[k] === 'a:' + id) delete db.impMap[k];
      });
    det = null;
    save();
    return ids.size;
  }
  function delAccountSheet(id) {
    const a = accOf(id);
    if (!a) return;
    const n = db.tx.filter(t => t.conta === id).length,
      nc = db.cards.filter(c => c.conta === id).length,
      nr = db.recorr.filter(r => r.conta === id).length;
    const tem = [
      n ? `${n} lançamento${n > 1 ? 's' : ''}` : '',
      nr ? `${nr} recorrência${nr > 1 ? 's' : ''}` : ''
    ]
      .filter(Boolean)
      .join(' e ');
    sheet(`<h3>Excluir conta<button data-act="close">×</button></h3><p><b>${esc(a.nome)}</b> (${esc(a.banco)})</p>
    <p class="muted small">${tem ? `Esta conta tem ${tem}, que serão excluídos junto com ela. Transferências com outras contas são desfeitas nas duas pontas.` : 'Esta conta não tem lançamentos.'}${nc ? ` Os ${nc} cartão(ões) que pagavam a fatura por ela passam para outra conta.` : ''} Não dá para desfazer.</p>
    <div class="actions"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn danger" id="da-ok">Excluir conta</button></div>`);
    $('#da-ok').onclick = () => {
      const snap = snapDb();
      removeAccount(id);
      closeSheet();
      render();
      toastUndo('Conta excluída', snap);
    };
  }
  ACT.delacc = (b, d) => delAccountSheet(d.id);

  /* ---------- Ícones das categorias (vetores de traço, minimalistas) ---------- */
  const CIC = {
    home: '<path d="M3.5 11 12 4l8.5 7M5.5 9.8V20h13V9.8M10 20v-5.5h4V20"/>',
    cart: '<path d="M3 4h2.2l2.2 10.5h10.2L19.8 7.5H6"/><circle cx="9" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>',
    fork: '<path d="M6.5 3v7a2 2 0 0 0 4 0V3M8.5 3v18M17 3c-2.2 1.6-3 4-3 7h3v11"/>',
    car: '<path d="M4.5 16v-4.5L6.7 6h10.6l2.2 5.5V16M3 16h18M7 16v3M17 16v3"/><circle cx="8" cy="12.7" r=".9"/><circle cx="16" cy="12.7" r=".9"/>',
    heart:
      '<path d="M12 20.5S4.5 16 4.5 10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 6-7.5 10.5-7.5 10.5z"/>',
    pill: '<path d="m9 16 7-7a3 3 0 0 1 4.2 4.2l-7 7A3 3 0 0 1 9 16zM12.5 12.5l4 4"/>',
    smile:
      '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c.8 1.4 2 2.1 3.5 2.1s2.7-.7 3.5-2.1"/><path d="M9 9.6h.01M15 9.6h.01"/>',
    cap: '<path d="m2.5 9.5 9.5-4.5 9.5 4.5-9.5 4.5zM6.5 11.8V16c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.2"/>',
    repeat: '<path d="m17 3 3 3-3 3M20 6H8a4 4 0 0 0-4 4v.5M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-.5"/>',
    bag: '<path d="M5 8h14l-1 12H6zM9 8V6.5a3 3 0 0 1 6 0V8"/>',
    dots: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>',
    bank: '<path d="m3 9.5 9-5.5 9 5.5M5.5 10v7.5M9.8 10v7.5M14.2 10v7.5M18.5 10v7.5M3.5 20h17"/>',
    cash: '<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.4"/>',
    trend: '<path d="m3.5 17 6-6 4 4 7-7.5M15 7.5h5.5V13"/>',
    plus: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
    bolt: '<path d="M13 3 5 13.5h6L10.5 21 19 10h-6z"/>',
    wifi: '<path d="M3 9.5a13 13 0 0 1 18 0M6 13a8.5 8.5 0 0 1 12 0M9 16.4a4 4 0 0 1 6 0"/><circle cx="12" cy="19.3" r=".7"/>',
    building:
      '<rect x="5.5" y="3.5" width="13" height="17.5" rx="1"/><path d="M9 7.5h2M13 7.5h2M9 11.5h2M13 11.5h2M10 21v-4h4v4"/>',
    tool: '<path d="M14.5 6.5a4 4 0 0 0 4.8 4.8L9.6 21 6 17.4l9.5-9.6"/><path d="m13.5 7.3 3.2 3.2"/>',
    fuel: '<path d="M5 21V5.5A1.5 1.5 0 0 1 6.5 4h6A1.5 1.5 0 0 1 14 5.5V21M4 21h11M5 11h9M14 8.5l3.2 2v6.3a1.6 1.6 0 0 0 3.3 0V9L18 6.5"/>',
    shield: '<path d="M12 3.5 19 6v5.8c0 4.3-2.9 7.3-7 8.7-4.1-1.4-7-4.4-7-8.7V6z"/>',
    parking:
      '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M10 16.5V8h3a2.6 2.6 0 0 1 0 5.2h-3"/>',
    dumbbell: '<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>',
    sparkle:
      '<path d="m12 3.5 1.9 5.2 5.1 1.9-5.1 1.9-1.9 5.2-1.9-5.2L5 10.6l5.1-1.9zM19 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    shirt:
      '<path d="m8.5 3.5-5.2 3.7 2.4 3.3 2.3-1.3V20.5h7V9.2l2.3 1.3 2.4-3.3-5.2-3.7a3.6 3.6 0 0 1-7 0z"/>',
    gift: '<rect x="3.5" y="8" width="17" height="4"/><path d="M5 12v8.5h14V12M12 8v12.5M12 8C9.5 8 8.2 5.6 9.6 4.4c1.5-1.1 2.8 1.6 2.4 3.6zm0 0c2.5 0 3.8-2.4 2.4-3.6C12.9 3.3 11.6 6 12 8z"/>',
    giveheart:
      '<path d="M12 20.5S4.5 16 4.5 10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 6-7.5 10.5-7.5 10.5z"/><path d="M12 10v4M10 12h4"/>',
    box: '<path d="m3.5 7.5 8.5-4 8.5 4-8.5 4zM3.5 7.5v9l8.5 4 8.5-4v-9M12 11.5v9"/>',
    glass: '<path d="M5 4h14l-7 9zM12 13v7M8 20h8"/>',
    plane: '<path d="m3 12 18-7.5-5.4 16-3.6-6.8zM21 4.5 12 13.2"/>',
    play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.2v5.6l4.8-2.8z"/>',
    palette:
      '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.5 0 2-.9 1.6-1.9s-.1-2.1 1.4-2.1H17a3.5 3.5 0 0 0 3.5-3.5C20.5 7.3 16.8 3.5 12 3.5z"/><path d="M8 11h.01M11 7.8h.01M15 8.5h.01"/>',
    users:
      '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.6a3 3 0 0 1 0 5.8M18 14.8c1.8.7 3 2.4 3 5.2"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20.5c0-3.7 3.1-6 7-6s7 2.3 7 6"/>',
    paw: '<circle cx="7" cy="10.5" r="1.7"/><circle cx="10.8" cy="6.5" r="1.7"/><circle cx="15.5" cy="6.8" r="1.7"/><circle cx="19" cy="11" r="1.7"/><path d="M8.2 17.5c0-2.6 1.9-4.5 4.4-4.5s4.5 1.8 4.5 4c0 1.5-1.2 2.5-2.5 2.5-1 0-1.4-.6-2.2-.6s-1.2.6-2.2.6c-1.2 0-2-.9-2-2z"/>',
    receipt: '<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9 8.5h6M9 12.5h6"/>',
    percent: '<path d="M5 19 19 5"/><circle cx="7" cy="7" r="2.2"/><circle cx="17" cy="17" r="2.2"/>',
    laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 19h19"/>',
    armchair:
      '<path d="M5.5 11V8a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v3M3.5 13.2a2 2 0 0 1 4 0V15h9v-1.8a2 2 0 0 1 4 0V19h-17zM6.5 19v1.5M17.5 19v1.5"/>',
    briefcase:
      '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7M3 13h18"/>',
    tag: '<path d="M3.5 12V4.5H11l9 9-7.5 7.5z"/><circle cx="7.8" cy="8.8" r="1"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
    swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14-4.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.5L20 15M20 20v-5h-5"/>',
    baby: '<circle cx="12" cy="12" r="8.5"/><path d="M9 10h.01M15 10h.01M9.5 14.5c1.3 1 3.7 1 5 0M12 3.5c1 .2 1.7 1 1.7 2"/>',
    coffee:
      '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 9.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2M11.5 3.5v2"/>',
    music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    paint:
      '<path d="M4.5 4h12v5h-12zM16.5 6.5H19v5.5h-9v3.5"/><rect x="8.5" y="15.5" width="3" height="5" rx=".8"/>',
    leaf: '<path d="M5 19c0-8 5-13 15-14 0 10-5 15-13 15M5 19l7-7"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
    bus: '<rect x="4.5" y="4" width="15" height="13" rx="2.5"/><path d="M4.5 11h15M8 20v-3M16 20v-3"/><circle cx="8.5" cy="14" r=".6"/><circle cx="15.5" cy="14" r=".6"/>'
  };
  // ícone padrão de cada categoria e de cada grupo
  const CAT_IC = {
    salario: 'cash',
    rendim: 'trend',
    extra: 'plus',
    moradia: 'home',
    mercado: 'cart',
    restaur: 'fork',
    transp: 'bus',
    saude: 'heart',
    lazer: 'smile',
    educ: 'cap',
    assin: 'repeat',
    compras: 'bag',
    outros: 'dots',
    divida: 'bank',
    invest: 'trend',
    reemb: 'refresh',
    fatura: 'card',
    transf: 'swap',
    luz: 'bolt',
    internet: 'wifi',
    condom: 'building',
    reforma: 'tool',
    combust: 'fuel',
    carro: 'tool',
    seguro: 'shield',
    estacion: 'parking',
    farmacia: 'pill',
    planosaude: 'shield',
    academia: 'dumbbell',
    beleza: 'sparkle',
    roupas: 'shirt',
    presentes: 'gift',
    doacoes: 'giveheart',
    delivery: 'box',
    bares: 'glass',
    viagem: 'plane',
    streaming: 'play',
    hobbies: 'palette',
    filhos: 'baby',
    escola: 'cap',
    pets: 'paw',
    impostos: 'receipt',
    tarifas: 'percent',
    eletron: 'laptop',
    decor: 'armchair',
    trabalho: 'briefcase',
    dec13: 'gift',
    freela: 'laptop',
    aluguelrec: 'home',
    benef: 'shield',
    pensao: 'heart',
    vendas: 'tag'
  };
  const GRUPO_IC = {
    Casa: 'home',
    Alimentação: 'fork',
    Transporte: 'bus',
    Saúde: 'heart',
    Lazer: 'smile',
    Educação: 'cap',
    Compras: 'bag',
    Finanças: 'bank',
    Família: 'users',
    Pessoal: 'sparkle',
    Trabalho: 'briefcase',
    Outros: 'dots',
    MEI: 'briefcase'
  };
  const icSvg = (k, px) =>
    `<svg class="cic-s" viewBox="0 0 24 24" width="${px}" height="${px}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CIC[k] || CIC.tag}</svg>`;
  const icOf = c => {
    const x = (db && db.cats && db.cats.find(y => y.id === c.id)) || c;
    return x.ic && CIC[x.ic] ? x.ic : CAT_IC[c.id] || (c.mei ? 'briefcase' : GRUPO_IC[x.g] || 'tag');
  };
  /** Ícone de categoria: traço na cor da categoria sobre fundo suave. `c` é o objeto de catOf(). */
  const catIc = (c, size = 38) =>
    `<i class="cic" style="--c:${c.cor};width:${size}px;height:${size}px">${icSvg(icOf(c), Math.round(size * 0.56))}</i>`;
  const grpIc = (g, cor, size = 34) =>
    `<i class="cic" style="--c:${cor};width:${size}px;height:${size}px">${icSvg(GRUPO_IC[g] || 'tag', Math.round(size * 0.56))}</i>`;

  /* ---------- Categorias e orçamento: telas ---------- */
  function lerNova(S) {
    const n = S.nova;
    if (!n) return;
    const v = id => {
      const e = $('#' + id);
      return e ? e.value : '';
    };
    n.nome = v('nc-nome');
    if ($('#nc-g')) n.g = v('nc-g');
    n.gn = v('nc-gn');
    n.sub = v('nc-sub');
  }
  function novaCatPanel(S, want) {
    const n = S.nova,
      gs = gruposOut(),
      temG = n.g || gs[0];
    const campos =
      want === 'in'
        ? `<div class="field"><label>Nome da categoria</label><input id="nc-nome" maxlength="40" value="${esc(n.nome)}" placeholder="Ex.: Aluguel recebido"></div>`
        : n.k === 'cat'
          ? `<div class="field"><label>Nome da categoria (grupo)</label><input id="nc-gn" maxlength="30" value="${esc(n.gn)}" placeholder="Ex.: Pets, Trabalho"></div><div class="field"><label>Primeira subcategoria dela</label><input id="nc-nome" maxlength="40" value="${esc(n.nome)}" placeholder="Ex.: Ração, Veterinário"></div>`
          : `<div class="field"><label>Nome da subcategoria</label><input id="nc-nome" maxlength="40" value="${esc(n.nome)}" placeholder="Ex.: Natação"></div><div class="field"><label>Pertence à categoria</label><select id="nc-g">${gs.map(g => `<option value="${esc(g)}" ${g === temG ? 'selected' : ''}>${esc(g)}</option>`).join('')}<option value="__novo" ${n.g === '__novo' ? 'selected' : ''}>+ Nova categoria…</option></select>${n.g === '__novo' ? `<input id="nc-gn" maxlength="30" style="margin-top:8px" value="${esc(n.gn)}" placeholder="Nome da nova categoria">` : ''}</div>`;
    return `<div class="card newcat" style="padding:12px 14px;margin:-4px 0 12px"><b>${want === 'in' ? 'Nova categoria de receita' : n.k === 'cat' ? 'Nova categoria' : 'Nova subcategoria'}</b>${campos}<div class="actions"><button type="button" class="btn ghost sm" id="nc-x">Cancelar</button><button type="button" class="btn sm" id="nc-ok">Criar</button></div></div>`;
  }
  /** Cria a categoria/subcategoria pedida no formulário; devolve o id ou null (com aviso). */
  function criarCatDoForm(S, want) {
    lerNova(S);
    const n = S.nova,
      nome = n.nome.trim();
    if (!nome) {
      toast('Dê um nome');
      return null;
    }
    let g = null;
    if (want === 'out') {
      g = n.k === 'cat' ? n.gn.trim() : n.g === '__novo' ? n.gn.trim() : n.g || gruposOut()[0];
      if (!g) {
        toast('Dê um nome à categoria');
        return null;
      }
    }
    if (db.cats.some(c => c.tipo === want && c.nome.toLowerCase() === nome.toLowerCase())) {
      toast('Já existe uma categoria com esse nome');
      return null;
    }
    const id = 'x' + Date.now().toString(36);
    db.cats.push({
      id,
      nome,
      cor: COLORS[db.cats.length % COLORS.length],
      tipo: want,
      ic: want === 'in' ? 'cash' : 'tag',
      ...(g ? { g } : {})
    });
    rebuildCats(db.cats);
    save();
    return id;
  }
  /* ctx: 'mei' mostra só categorias do negócio; 'pessoal' esconde as do MEI (exceto a retirada, que entra na pessoal) */
  function catOpts(want, sel, ctx) {
    const l = CATS.filter(
      c =>
        c.tipo === want &&
        (!c.mei || meiOn()) &&
        (ctx === 'mei' ? !!c.mei && c.id !== 'mei_ret' : ctx === 'pessoal' ? !c.mei || c.id === 'mei_ret' : true) &&
        (!c.inativo || c.id === sel)
    );
    l.sort((a, b) => (b.meiItem ? 1 : 0) - (a.meiItem ? 1 : 0));
    if (want !== 'out')
      return opts(
        l.map(c => [c.id, c.nome]),
        sel
      );
    const gs = [];
    l.forEach(c => {
      const g = c.mei ? (c.g ? 'MEI · ' + c.g : 'MEI') : c.g || grupoBase(c.id);
      let o = gs.find(x => x.g === g);
      if (!o) gs.push((o = { g, l: [] }));
      o.l.push(c);
    });
    return gs.length > 1
      ? gs
          .map(
            o =>
              `<optgroup label="${esc(o.g)}">${opts(
                o.l.map(c => [c.id, c.nome]),
                sel
              )}</optgroup>`
          )
          .join('')
      : opts(
          l.map(c => [c.id, c.nome]),
          sel
        );
  }
  const catsAtivas = tipo => db.cats.filter(c => c.tipo === tipo);
  const gruposOut = () => {
    const l = [];
    db.cats
      .filter(c => c.tipo === 'out')
      .forEach(c => {
        const g = c.g || grupoBase(c.id);
        if (!l.includes(g)) l.push(g);
      });
    LIB.filter(c => c.tipo === 'out').forEach(c => {
      if (!l.includes(c.g || grupoBase(c.id))) l.push(c.g || grupoBase(c.id));
    });
    return l;
  };
  function catSheet(id, tipo) {
    const c = id ? db.cats.find(x => x.id === id) : null;
    tipo = c ? c.tipo : tipo || 'out';
    let cor = c ? c.cor : COLORS[db.cats.length % COLORS.length];
    const grupos = gruposOut(),
      grp = c ? c.g || grupoBase(c.id) : 'Outros';
    let icSel = c ? icOf(c) : tipo === 'in' ? 'cash' : 'tag';
    const lib = c && LIB.some(x => x.id === c.id),
      ess = !!c && ESSENCIAIS.includes(c.id),
      usos = c ? catUsos(c.id) : 0,
      L = c ? db.budgets[c.id] : null;
    sheet(`<h3>${c ? 'Editar categoria' : tipo === 'in' ? 'Nova categoria de receita' : 'Nova categoria de despesa'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome</label><input id="c-nome" maxlength="40" placeholder="Ex.: Pets, Natação, Reforma" value="${c ? esc(c.nome) : ''}"></div>
    ${tipo === 'out' ? `<div class="field"><label>Limite mensal (teto de gastos)</label><input class="amount" id="c-lim" inputmode="decimal" placeholder="Sem limite" value="${L != null ? String(L).replace('.', ',') : ''}"><div class="small muted">Deixe em branco para não ter limite nesta categoria.</div></div>` : ''}
    ${tipo === 'out' ? `<div class="field"><label>Grupo (categoria principal)</label><select id="c-grp">${grupos.map(g => `<option value="${esc(g)}" ${g === grp ? 'selected' : ''}>${esc(g)}</option>`).join('')}<option value="__novo">+ Novo grupo…</option></select><input id="c-grp-n" placeholder="Nome do novo grupo" hidden style="margin-top:8px" maxlength="30"></div>` : ''}
    <div class="field"><label>Ícone</label><div class="icgrid">${Object.keys(CIC)
      .map(
        k =>
          `<button type="button" class="icb ${k === icSel ? 'on' : ''}" data-ic="${k}" aria-label="${k}">${icSvg(k, 22)}</button>`
      )
      .join('')}</div></div>
    <div class="field"><label>Cor</label>${swatches(cor)}</div>
    <div class="actions">${c && !ess ? '<button class="btn danger" id="c-del">Remover</button>' : ''}<button class="btn" id="c-ok">Salvar</button></div>
    ${c && usos ? `<p class="small muted" style="margin-top:8px">Usada em ${usos} lançamento${usos > 1 ? 's' : ''}. Para removê-la, mude antes esses lançamentos para outra categoria.</p>` : ''}`);
    wireSw(x => (cor = x));
    document.querySelectorAll('.icb').forEach(
      b =>
        (b.onclick = () => {
          icSel = b.dataset.ic;
          document.querySelectorAll('.icb').forEach(x => x.classList.toggle('on', x === b));
        })
    );
    if ($('#c-grp'))
      $('#c-grp').onchange = e => {
        $('#c-grp-n').hidden = e.target.value !== '__novo';
        if (e.target.value === '__novo') $('#c-grp-n').focus();
      };
    if (c && !ess)
      $('#c-del').onclick = () => {
        if (usos) return toast('Categoria em uso: mude os lançamentos antes de remover');
        removeCat(c.id);
        closeSheet();
        render();
        toast('Categoria removida');
      };
    $('#c-ok').onclick = () => {
      const nome = $('#c-nome').value.trim();
      if (!nome) return toast('Dê um nome à categoria');
      if (
        db.cats.some(
          x => x.tipo === tipo && x.id !== (c && c.id) && x.nome.toLowerCase() === nome.toLowerCase()
        )
      )
        return toast('Já existe uma categoria com esse nome');
      const limEl = $('#c-lim'),
        lim = limEl ? num(limEl.value) : NaN;
      if (limEl && limEl.value.trim() && !(lim >= 0)) return toast('Limite inválido');
      let g = null;
      if ($('#c-grp')) {
        g = $('#c-grp').value;
        if (g === '__novo') {
          g = $('#c-grp-n').value.trim();
          if (!g) return toast('Dê um nome ao novo grupo');
        }
      }
      let id2 = c && c.id;
      if (c) {
        c.nome = nome;
        c.cor = cor;
        c.ic = icSel;
        if (g) c.g = g;
      } else {
        id2 = 'x' + Date.now().toString(36);
        db.cats.push({ id: id2, nome, cor, tipo, ic: icSel, ...(g ? { g } : {}) });
      }
      if (limEl) {
        if (limEl.value.trim() && lim > 0) db.budgets[id2] = lim;
        else delete db.budgets[id2];
      }
      if (db.prefs.catColors) delete db.prefs.catColors[id2];
      rebuildCats(db.cats);
      save();
      closeSheet();
      render();
      toast(c ? 'Categoria atualizada' : 'Categoria criada');
    };
  }
  function removeCat(id) {
    db.cats = db.cats.filter(c => c.id !== id);
    delete db.budgets[id];
    if (db.prefs.catColors) delete db.prefs.catColors[id];
    Object.keys(db.regras || {}).forEach(k => {
      if (db.regras[k] === id) delete db.regras[k];
    });
    rebuildCats(db.cats);
    save();
  }
  function addLibCat(id) {
    const b = LIB.find(x => x.id === id);
    if (!b || db.cats.some(c => c.id === id)) return;
    db.cats.push({ id: b.id, nome: b.nome, cor: b.cor, tipo: b.tipo, g: grupoBase(b.id) });
    rebuildCats(db.cats);
    save();
  }
  ACT.cattoggle = (b, d) => {
    const on = db.cats.some(c => c.id === d.id);
    if (on) {
      if (ESSENCIAIS.includes(d.id)) return toast('Esta categoria é necessária');
      const n = catUsos(d.id);
      if (n)
        return toast(`Em uso por ${n} lançamento${n > 1 ? 's' : ''}: mude-os para outra categoria antes`);
      removeCat(d.id);
    } else addLibCat(d.id);
    render();
  };
  ACT.catnew = (b, d) => catSheet(null, d.t);
  ACT.catedit = (b, d) => catSheet(d.id);
  ACT.catseg = (b, d) => {
    catSeg = d.v;
    render();
  };
  let catSeg = 'out';
  /* ---------- Regras de categoria (o que o app aprendeu, editável) ---------- */
  MORE.push([
    56,
    'goto',
    'data-to="regras"',
    'sliders',
    'Regras de categoria',
    'Veja e corrija o que o app aprendeu'
  ]);
  SUBS.regras = () => {
    db.regras = db.regras || {};
    const ks = Object.keys(db.regras)
      .filter(k => k[0] !== '!')
      .sort();
    const all = CATS.map(c => [c.id, c.nome]);
    return `<h3 style="margin-bottom:6px">Regras de categoria</h3><p class="small muted" style="margin:0 0 10px">Quando você muda a categoria de uma linha na importação, o app lembra do fornecedor. Aqui você corrige, trava ou apaga essas regras. Regras travadas valem sempre; as demais podem ser superadas pelo histórico (valor parecido).</p>
  <div class="card">${
    ks
      .map(
        k => `<div class="rg"><div class="rg-k"><b>${esc(k)}</b></div><select class="rg-sel" data-k="${esc(k)}">${opts(all, db.regras[k])}</select>
    <label class="chk"><input type="checkbox" class="rg-lock" data-k="${esc(k)}" ${db.regras['!' + k] ? 'checked' : ''}> Sempre usar</label><button class="btn sm danger" data-act="rgdel" data-k="${esc(k)}">Apagar</button></div>`
      )
      .join('') ||
    '<div class="empty">Ainda não há regras. Ao importar um extrato e trocar a categoria de uma linha, ela aparece aqui.</div>'
  }</div>`;
  };
  ACT.rgdel = (b, d) => {
    delete db.regras[d.k];
    delete db.regras['!' + d.k];
    save();
    toast('Regra apagada');
  };
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.classList.contains('rg-sel')) {
      db.regras[t.dataset.k] = t.value;
      save();
      toast('Regra atualizada');
    } else if (t.classList.contains('rg-lock')) {
      if (t.checked) db.regras['!' + t.dataset.k] = 1;
      else delete db.regras['!' + t.dataset.k];
      save();
    }
  });
  SUBS.cats = () => {
    const lista = LIB.filter(c => c.tipo === catSeg),
      custom = db.cats.filter(c => c.tipo === catSeg && !LIB.some(x => x.id === c.id)),
      grupos = [...new Set(lista.map(c => c.g || (catSeg === 'in' ? 'Receitas' : 'Principais')))];
    const linha = c => {
      const on = db.cats.some(x => x.id === c.id),
        cur = db.cats.find(x => x.id === c.id) || c,
        n = on ? catUsos(c.id) : 0;
      return `<div class="catrow"><label class="chk" style="flex:1;margin:0"><input type="checkbox" ${on ? 'checked' : ''} ${ESSENCIAIS.includes(c.id) ? 'disabled' : ''} data-act="cattoggle" data-id="${c.id}">${catIc(cur, 26)}<span style="margin-left:8px">${esc(cur.nome)}</span>${n ? ` <span class="small muted">· ${n}</span>` : ''}</label>${on ? `<button class="btn sm ghost" data-act="catedit" data-id="${c.id}">Editar</button>` : ''}</div>`;
    };
    return `<h3 style="margin-bottom:6px">Categorias</h3><p class="small muted">Marque as categorias que fazem sentido para você. Não achou a sua? Crie uma.</p>
    ${segv(
      catSeg,
      [
        ['out', 'Despesas'],
        ['in', 'Receitas']
      ],
      'catseg'
    )}
    <div class="card"><div class="actions" style="margin:0 0 6px"><button class="btn" data-act="catnew" data-t="${catSeg}">+ Criar minha categoria</button></div>
      ${custom.length ? `<div class="small muted" style="margin:10px 0 2px">Criadas por você</div>${custom.map(c => `<div class="catrow"><span style="flex:1;display:flex;align-items:center;gap:8px">${catIc(c, 26)}${esc(c.nome)}${catUsos(c.id) ? ` <span class="small muted">· ${catUsos(c.id)}</span>` : ''}</span><button class="btn sm ghost" data-act="catedit" data-id="${c.id}">Editar</button></div>`).join('')}` : ''}</div>
    ${grupos
      .map(
        g =>
          `<div class="card"><h3 style="font-size:1rem;margin-bottom:4px">${g}</h3>${lista
            .filter(c => (c.g || (catSeg === 'in' ? 'Receitas' : 'Principais')) === g)
            .map(linha)
            .join('')}</div>`
      )
      .join('')}`;
  };
  MORE.push([55, 'goto', 'data-to="cats"', 'sliders', 'Categorias', 'Escolha e edite suas categorias']);

  /* Orçamento (grupos expansíveis) */
  const grupoAberto = (g, total) => {
    const m = db.prefs.orcAberto || {};
    return g in m ? !!m[g] : total <= 5;
  };
  const orcMarca = (g, aberto) => {
    document.querySelectorAll('.orcg').forEach(el => {
      const h = el.querySelector('.orcg-h');
      if (h && h.dataset.g === g) {
        el.classList.toggle('open', aberto);
        h.setAttribute('aria-expanded', aberto);
      }
    });
  };
  ACT.orcgrp = (b, d) => {
    db.prefs.orcAberto = db.prefs.orcAberto || {};
    const aberto = !grupoAberto(d.g, catsAtivas('out').length);
    db.prefs.orcAberto[d.g] = aberto;
    save();
    orcMarca(d.g, aberto);
    skipRender = true;
  };
  ACT.orcall = (b, d) => {
    db.prefs.orcAberto = {};
    gruposOut().forEach(g => {
      db.prefs.orcAberto[g] = d.v === '1';
      orcMarca(g, d.v === '1');
    });
    save();
    skipRender = true;
  };
  /* ---------- Orçamento: limites por mês, sobra acumulada, ritmo e previsão ---------- */
  const orcx = () => (db.prefs.orcx = db.prefs.orcx || {});
  let _gm = { v: -1, m: {} };
  function gastoMes(key) {
    if (_gm.v !== ver) _gm = { v: ver, m: {} };
    return (
      _gm.m[key] || (_gm.m[key] = gastosPorCat(allTx().filter(t => t.data.slice(0, 7) === key && isFlux(t))))
    );
  }
  /** limite definido para o mês (o específico do mês, no Pro, ou o padrão) */
  function orcBase(id, key) {
    const o = isPro() && orcx().mes && orcx().mes[key];
    if (o && id in o) return o[id];
    const e = isPro() ? vigAt(id, key) : null;
    return e ? (e.modo === 'var' ? (e.v || 0) + (fixoMes(key)[id] || 0) : e.v || 0) : db.budgets[id] || 0;
  }
  /* vigência: períodos de limite por categoria, { de: 'AAAA-MM', ate: 'AAAA-MM' | null (sem fim), v }; o mais recente que cobre o mês vale */
  const ORC_FIM = '9999-12';
  const vigDe = id => (orcx().vig && orcx().vig[id]) || [];
  function vigAt(id, key) {
    let b = null;
    vigDe(id).forEach(e => {
      if (e.de <= key && key <= (e.ate || ORC_FIM) && (!b || e.de >= b.de)) b = e;
    });
    return b;
  }
  /** grava um período e recorta os que se sobrepõem a ele (também limpa ajustes avulsos antigos dentro do período) */
  function vigSet(id, n) {
    const x = orcx(),
      fim = n.ate || ORC_FIM,
      out = [];
    x.vig = x.vig || {};
    (x.vig[id] || []).forEach(e => {
      const ef = e.ate || ORC_FIM;
      if (ef < n.de || e.de > fim) return out.push(e);
      if (e.de < n.de) out.push({ ...e, ate: keyAdd(n.de, -1) });
      if (ef > fim) out.push({ ...e, de: keyAdd(fim, 1) });
    });
    out.push({ de: n.de, ate: n.ate || null, v: n.v, modo: n.modo || 'total' });
    x.vig[id] = out.sort((a, b) => a.de.localeCompare(b.de));
    if (x.mes)
      Object.keys(x.mes).forEach(k => {
        if (k < n.de || k > fim || !x.mes[k]) return;
        delete x.mes[k][id];
        if (!Object.keys(x.mes[k]).length) delete x.mes[k];
      });
  }
  function vigRemove(id, e) {
    const x = orcx();
    if (!x.vig || !x.vig[id]) return;
    x.vig[id] = x.vig[id].filter(y => y !== e && !(y.de === e.de && y.ate === e.ate));
    if (!x.vig[id].length) delete x.vig[id];
  }
  /** sobra do que não foi gasto nos meses anteriores (só categorias com "acumular sobra" ligado, no Pro) */
  function orcCarry(id, key) {
    const x = orcx();
    if (!isPro() || !x.roll || !x.roll[id]) return 0;
    const fd = firstDate().slice(0, 7);
    let c = 0;
    for (let k = 6; k >= 1; k--) {
      const kk = keyAdd(key, -k);
      if (kk < fd) continue;
      const Lk = orcBase(id, kk);
      if (!(Lk > 0)) {
        c = 0;
        continue;
      }
      c = Math.max(0, Lk + c - (gastoMes(kk)[id] || 0));
    }
    return Math.round(c * 100) / 100;
  }
  const orcLim = (id, key) => {
    const b = orcBase(id, key);
    return b > 0 ? b + orcCarry(id, key) : 0;
  };
  /** curva média de gasto por dia do mês, por categoria, com base nos últimos 6 meses fechados */
  let _cv = { v: -1, m: {} };
  function curvasTodas(diasMes) {
    if (_cv.v !== ver) _cv = { v: ver, m: {} };
    if (_cv.m[diasMes]) return _cv.m[diasMes];
    const ks = [1, 2, 3, 4, 5, 6].map(n => keyAdd(curKey(), -n)),
      por = {};
    allTx().forEach(t => {
      const k = t.data.slice(0, 7);
      if (!ks.includes(k) || !isFlux(t)) return;
      const g = gastosPorCat([t]);
      Object.keys(g).forEach(id => {
        if (g[id] > 0) (por[id] = por[id] || []).push({ k, d: +t.data.slice(8, 10), v: g[id] });
      });
    });
    const o = {};
    Object.keys(por).forEach(id => (o[id] = Orcamento.curva(por[id], diasMes)));
    return (_cv.m[diasMes] = o);
  }
  function comprometidoMes(key) {
    const o = {};
    occsValidas(key)
      .filter(x => !x.real)
      .forEach(x => {
        const t = occPseudo(x);
        if (t.valor < 0) o[t.cat] = (o[t.cat] || 0) - t.valor;
      });
    return o;
  }
  /** análise do mês (y, m): limites, gasto, comprometido e, no Pro, ritmo e previsão de estouro */
  function orcAnalise(y, m, gp) {
    const key = ymKey(y, m),
      diasMes = new Date(y, m + 1, 0).getDate(),
      cur = y === today.getFullYear() && m === today.getMonth(),
      dia = cur ? today.getDate() : diasMes,
      pro = isPro(),
      fut = key > curKey(),
      cm = pro && (cur || fut) ? comprometidoMes(key) : {},
      fxm = cur || fut ? fixoMes(key) : {},
      ap0 = cur || fut ? comprometidoMes(key) : {},
      cvs = pro && cur ? curvasTodas(diasMes) : {};
    gp = gp || gastoMes(key);
    const rows = catsAtivas('out')
      .map(c => ({ c, L: orcLim(c.id, key) }))
      .filter(r => r.L > 0)
      .map(r => {
        const g = gp[r.c.id] || 0,
          cmp = cm[r.c.id] || 0;
        return {
          ...r,
          g,
          cmp,
          fx: fxm[r.c.id] || 0,
          ap: ap0[r.c.id] || 0,
          fp: Math.max(0, (fxm[r.c.id] || 0) - (ap0[r.c.id] || 0)),
          carry: orcCarry(r.c.id, key),
          esp: r.L * Orcamento.frac(cvs[r.c.id], dia, diasMes),
          pr:
            pro && cur
              ? Orcamento.projetar({
                  gasto: g,
                  comprometido: cmp,
                  limite: r.L,
                  dia,
                  diasMes,
                  curva: cvs[r.c.id]
                })
              : null
        };
      });
    return { key, diasMes, cur, fut, dia, rows, pro };
  }
  function proSheet(nome, txt) {
    sheet(
      `<h3>${esc(nome)} <small class="pro">PRO</small><button data-act="close">×</button></h3><p class="small" style="margin:0 0 12px">${txt}</p><div class="actions"><button class="btn gold" data-act="proplano">Conhecer o plano Pro</button></div>`
    );
  }
  ACT.proplano = () => {
    closeSheet();
    tab = 'more';
    sub = 'plano';
    goTop = true;
  };
  const PRO_ORC =
    'Orçamento avançado: ritmo do mês, previsão de estouro, limites por mês, sobra acumulada, teto de gastos com plano de corte, orçamento pela renda, projetos com teto e fechamento do mês.';
  const mesAlvo = () => keyAdd(curKey(), 1);

  /* ---------- Sugestão de orçamento: médias de 1, 3 e 6 meses, o que subiu, o que desceu ---------- */
  let sgEst = 'eq';
  function sugOrc() {
    const fd = firstDate(),
      c0 = curKey(),
      todos = [1, 2, 3, 4, 5, 6]
        .map(k => keyAdd(c0, -k))
        .filter(k => fd !== '9999-99-99' && k >= fd.slice(0, 7));
    if (!todos.length) return null;
    const tx = allTx(),
      gp = todos.map(k => gastosPorCat(tx.filter(t => compKey(t) === k))),
      med = (n, id) => {
        const l = gp.slice(0, n);
        return l.reduce((s, g) => s + (g[id] || 0), 0) / l.length;
      };
    const fixoDe = id =>
      db.recorr
        .filter(r => r.cat === id && r.tipo !== 'in' && !(r.fim && r.fim.slice(0, 7) < c0))
        .reduce((s, r) => s + r.valor, 0) +
      db.dividas
        .filter(d => (d.cat || 'divida') === id && d.parcelas - divPagas(d) > 0)
        .reduce((s, d) => s + d.valorParcela, 0);
    const alvo = (v1, a3, a6) => {
      const xs = [v1, a3, a6].filter(x => x > 0);
      if (!xs.length) return 0;
      return sgEst === 'cons'
        ? Math.max(...xs)
        : sgEst === 'enx'
          ? Math.min(...xs)
          : 0.5 * a3 + 0.3 * v1 + 0.2 * a6;
    };
    const linhas = catsAtivas('out')
      .filter(c => !c.mei)
      .map(c => {
        const v1 = med(1, c.id),
          a3 = med(Math.min(3, todos.length), c.id),
          a6 = med(todos.length, c.id),
          fixo = fixoDe(c.id),
          atual = orcBase(c.id, curKey());
        const base = alvo(v1, a3, a6),
          sug = Math.max(Math.ceil(Math.max(base, fixo) / 10) * 10, 0),
          pct = a3 > 0 ? ((v1 - a3) / a3) * 100 : v1 > 0 ? 100 : 0,
          pct2 = a6 > 0 ? ((a3 - a6) / a6) * 100 : 0;
        return {
          c,
          v1,
          a3,
          a6,
          fixo,
          atual,
          sug,
          tend: pct > 10 ? 'up' : pct < -10 ? 'down' : 'ok',
          pct,
          pct2
        };
      })
      .filter(l => l.sug > 0 || l.atual > 0)
      .sort((x, y) => y.sug - x.sug);
    return { linhas, meses: todos.length };
  }
  function sugSheet() {
    const r = sugOrc();
    if (!r) {
      sheet(
        `<h3>Sugestão de orçamento<button data-act="close">×</button></h3><div class="empty">Ainda não há histórico de gastos para sugerir um orçamento. Lance ou importe alguns meses e volte aqui.</div>`
      );
      return;
    }
    const tot = r.linhas.reduce((s, l) => s + l.sug, 0),
      atual = r.linhas.reduce((s, l) => s + l.atual, 0),
      subiu = r.linhas
        .filter(l => l.tend === 'up' && l.a3 > 0)
        .sort((x, y) => y.pct - x.pct)
        .slice(0, 3),
      desceu = r.linhas
        .filter(l => l.tend === 'down')
        .sort((x, y) => x.pct - y.pct)
        .slice(0, 3);
    const ev = [
      ['eq', 'Equilibrado'],
      ['cons', 'Conservador'],
      ['enx', 'Enxuto']
    ];
    const seta = l =>
      l.tend === 'up'
        ? `<b class="neg">▲ subiu ${Math.round(l.pct)}%</b>`
        : l.tend === 'down'
          ? `<b class="pos">▼ caiu ${Math.round(-l.pct)}%</b>`
          : '<span class="muted">● estável</span>';
    sheet(`<h3>Sugestão de orçamento<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 8px">Calculada com a média do último mês, dos últimos 3 e dos últimos ${r.meses > 3 ? r.meses : 6} meses${r.meses < 6 ? ` (você tem ${r.meses} mês${r.meses > 1 ? 'es' : ''} de histórico)` : ''}. Compromissos fixos (contas recorrentes e parcelas) entram como piso.</p>
    <div class="pjchips" style="margin-bottom:10px">${ev.map(([k, n]) => `<button class="chip ${sgEst === k ? 'on' : ''}" data-act="sgest" data-id="${k}">${n}</button>`).join('')}</div>
    <div class="small muted" style="margin-bottom:8px">${sgEst === 'eq' ? 'Peso maior para a média de 3 meses, com ajuste pelo último mês e pelos 6 meses.' : sgEst === 'cons' ? 'Usa a maior das três médias: dá folga, mas o orçamento fica mais alto.' : 'Usa a menor das três médias: aperta os gastos e exige disciplina.'}</div>
    <div class="card" style="padding:12px 14px"><div class="small muted">Total sugerido por mês</div><div class="numbig">${brl(tot)}${atual ? ` <span class="small muted">hoje: ${brl(atual)}</span>` : ''}</div>
      ${subiu.length ? `<div class="small" style="margin-top:6px"><b class="neg">O que subiu:</b> ${subiu.map(l => `${esc(l.c.nome)} (+${Math.round(l.pct)}%)`).join(', ')}</div>` : ''}${desceu.length ? `<div class="small" style="margin-top:4px"><b class="pos">O que desceu:</b> ${desceu.map(l => `${esc(l.c.nome)} (${Math.round(l.pct)}%)`).join(', ')}</div>` : ''}</div>
    ${r.linhas
      .map(l => {
        const d = l.sug - l.atual;
        return `<label class="sg-r"><input type="checkbox" class="sg-i" data-id="${l.c.id}" data-v="${l.sug}" ${l.sug > 0 && l.sug !== l.atual ? 'checked' : ''}><div class="sg-m"><div class="sg-t"><b>${esc(l.c.nome)}</b><span>${brl(l.sug)}</span></div>
      <div class="small muted">Último mês ${brl(l.v1)} · 3 meses ${brl(l.a3)} · 6 meses ${brl(l.a6)}</div><div class="small">${seta(l)}${l.fixo ? ` · <span class="muted">fixos ${brl(l.fixo)}</span>` : ''} · ${l.atual ? `limite atual ${brl(l.atual)} <em class="${d > 0 ? 'neg' : d < 0 ? 'pos' : 'muted'}">${d === 0 ? 'igual' : (d > 0 ? '+' : '−') + brl(Math.abs(d))}</em>` : '<span class="muted">sem limite hoje</span>'}</div></div></label>`;
      })
      .join('')}
    <div class="actions" style="margin-top:12px;position:sticky;bottom:0"><button class="btn" data-act="sgapply">Aplicar os selecionados</button></div>`);
  }
  ACT.sugorc = () =>
    isPro()
      ? sugSheet()
      : proSheet(
          'Sugerir orçamento',
          'O Juno calcula os limites pelas médias de 1, 3 e 6 meses do seu histórico, mostra o que subiu e o que desceu e deixa você aplicar com um toque. ' +
            PRO_ORC
        );
  ACT.orcpro = () => proSheet('Orçamento avançado', PRO_ORC);
  ACT.sgest = (b, d) => {
    sgEst = d.id;
    sugSheet();
  };
  ACT.sgapply = () => {
    let n = 0;
    document.querySelectorAll('.sg-i:checked').forEach(c => {
      const v = +c.dataset.v;
      if (v > 0) {
        db.budgets[c.dataset.id] = v;
        n++;
      }
    });
    if (n) db.prefs.orcOff = false;
    save();
    closeSheet();
    toast(n ? `Orçamento atualizado em ${n} categoria${n > 1 ? 's' : ''}` : 'Nenhuma categoria selecionada');
  };
  const orcOn = () => !db.prefs.orcOff;
  ACT.orcoff = () => {
    db.prefs.orcOff = true;
    save();
    toast('Orçamento desligado. Seus limites ficam guardados.');
  };
  /** Apaga todos os limites (padrão, por mês, por pessoa, de projetos e a renda), mantendo o histórico de fechamentos. */
  ACT.orcapagar = () => {
    if (!confirm('Apagar todo o orçamento? Os limites por categoria, por mês e por pessoa serão removidos e você começa do zero. Os lançamentos não mudam.')) return;
    db.budgets = {};
    const x = orcx();
    delete x.mes;
    delete x.vig;
    delete x.roll;
    delete x.proj;
    delete x.renda;
    db.prefs.orcPes = {};
    db.prefs.orcOff = false;
    save();
    toast('Orçamento apagado. Defina os novos limites.');
  };
  ACT.orcon = () => {
    db.prefs.orcOff = false;
    save();
  };
  const NEC = ['Casa', 'Alimentação', 'Saúde', 'Transporte', 'Educação', 'Finanças'];
  const pj = () => (orcx().proj = orcx().proj || []);
  const gastoTag = tag =>
    allTx().reduce((s, t) => (isFlux(t) && t.valor < 0 && (t.tags || []).includes(tag) ? s - eff(t) : s), 0);
  function cardRenda(an) {
    const R = orcx().renda || 0;
    if (!(R > 0))
      return `<div class="card"><h3>Orçamento pela renda</h3><p class="small muted" style="margin:4px 0 10px">Diga quanto você ganha por mês e veja se seus limites cabem na regra 50-30-20: 50% para necessidades, 30% para desejos e 20% para poupar.</p><button class="btn ghost" data-act="orcrenda">Informar minha renda</button></div>`;
    const nec = an.rows.filter(
        r => NEC.includes(r.c.g || grupoBase(r.c.id)) || (GRUPOS[r.c.id] && NEC.includes(GRUPOS[r.c.id]))
      ),
      Ln = nec.reduce((s, r) => s + r.L, 0),
      Lt = an.rows.reduce((s, r) => s + r.L, 0),
      Ld = Lt - Ln,
      Lp = R - Lt;
    const lin = (nome, v, meta) => {
      const pc = (v / R) * 100,
        ok = nome === 'Poupança' ? pc >= meta : pc <= meta;
      return `<div class="mini" style="margin:8px 0"><span style="min-width:96px">${nome}</span><div class="bar"><i class="${ok ? '' : 'warn'}" style="width:${Math.max(0, Math.min(100, pc))}%"></i></div><em>${Math.round(pc)}% <small class="muted">/ ${meta}%</small></em></div><div class="small muted" style="margin:-4px 0 0">${brl(v)}${ok ? '' : nome === 'Poupança' ? ` · faltam ${brl((R * meta) / 100 - v)} para a meta` : ` · ${brl(v - (R * meta) / 100)} acima da meta`}</div>`;
    };
    return `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Orçamento pela renda</h3><button class="chipb" data-act="orcrenda">${brl(R)}/mês</button></div>
    ${lin('Necessidades', Ln, 50)}${lin('Desejos', Ld, 30)}${lin('Poupança', Lp, 20)}<p class="small muted" style="margin:10px 0 0">Poupança = renda menos a soma dos limites. Casa, alimentação, saúde, transporte, educação e dívidas contam como necessidades.</p></div>`;
  }
  function rendaSheet() {
    const R = orcx().renda || 0,
      c0 = curKey(),
      tx = allTx(),
      ms = [1, 2, 3].map(n => keyAdd(c0, -n)).filter(k => k >= firstDate().slice(0, 7)),
      med = ms.length
        ? Math.round(
            ms.reduce((s, k) => s + rd(tx.filter(t => t.data.slice(0, 7) === k)).r, 0) / ms.length / 10
          ) * 10
        : 0;
    sheet(`<h3>Minha renda mensal<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 10px">Usada só para comparar seus limites com a regra 50-30-20. Fica no seu aparelho e na sua conta.</p>
    <div class="field"><label>Renda líquida por mês</label><input class="amount" id="rn-v" inputmode="decimal" placeholder="0,00" value="${R ? String(R).replace('.', ',') : ''}"></div>
    ${med > 0 ? `<div class="chips" style="margin-bottom:12px"><button type="button" class="chip" id="rn-m">Média das receitas dos últimos meses · ${brl(med)}</button></div>` : ''}
    <div class="actions">${R ? '<button class="btn ghost" id="rn-x">Remover</button>' : ''}<button class="btn" id="rn-ok">Salvar</button></div>`);
    const inp = $('#rn-v');
    if ($('#rn-m')) $('#rn-m').onclick = () => (inp.value = String(med).replace('.', ','));
    $('#rn-ok').onclick = () => {
      const x = num(inp.value);
      if (x > 0) orcx().renda = x;
      else delete orcx().renda;
      save();
      closeSheet();
      render();
    };
    if ($('#rn-x'))
      $('#rn-x').onclick = () => {
        delete orcx().renda;
        save();
        closeSheet();
        render();
      };
    inp.focus();
  }
  ACT.orcrenda = () => rendaSheet();
  function cardProj() {
    const l = pj();
    return `<div class="card"><h3>Projetos com teto</h3><p class="small muted" style="margin:4px 0 8px">Reforma, viagem, festa: dê um teto para tudo que você marcar com uma tag.</p>
    ${l
      .map(p => {
        const g = gastoTag(p.tag),
          pc = p.teto > 0 ? (g / p.teto) * 100 : 0;
        return `<div class="orc-r" data-act="projedit" data-id="${p.id}"><div class="orc-t"><span class="orc-n"><b>${esc(p.nome)}</b> <small class="muted">#${esc(p.tag)}</small></span><em class="${g > p.teto ? 'neg' : ''}">${brl(g)} <small>/ ${brl(p.teto)}</small></em></div><div class="bar thin"><i class="${pc > 100 ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%"></i></div><div class="orc-s ${g > p.teto ? 'neg' : ''}">${g > p.teto ? `Passou ${brl(g - p.teto)}` : `Restam ${brl(p.teto - g)}`}</div></div>`;
      })
      .join('')}
    <button class="btn ghost sm" data-act="projnew" style="width:100%;margin-top:6px">+ Novo projeto</button></div>`;
  }
  function projSheet(id) {
    const p = pj().find(x => x.id === id) || { id: '', nome: '', tag: '', teto: 0 },
      tags = [...new Set(db.tx.flatMap(t => t.tags || []))].slice(0, 30);
    sheet(`<h3>${p.id ? 'Projeto' : 'Novo projeto'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome</label><input id="pj-n" placeholder="Ex.: Reforma da cozinha" value="${esc(p.nome)}"></div>
    <div class="field"><label>Tag dos lançamentos</label><input id="pj-t" placeholder="Ex.: reforma" value="${esc(p.tag)}" autocapitalize="off">${tags.length ? `<div class="chips" style="flex-wrap:wrap;margin-top:6px">${tags.map(t => `<button type="button" class="chip" data-tg="${esc(t)}">#${esc(t)}</button>`).join('')}</div>` : '<div class="small muted" style="margin-top:6px">Marque seus lançamentos com essa tag no campo “Tags”.</div>'}</div>
    <div class="field"><label>Teto do projeto</label><input class="amount" id="pj-v" inputmode="decimal" placeholder="0,00" value="${p.teto ? String(p.teto).replace('.', ',') : ''}"></div>
    <div class="actions">${p.id ? '<button class="btn ghost" id="pj-x">Excluir</button>' : ''}<button class="btn" id="pj-ok">Salvar</button></div>`);
    document
      .querySelectorAll('[data-tg]')
      .forEach(b => (b.onclick = () => ($('#pj-t').value = b.dataset.tg)));
    $('#pj-ok').onclick = () => {
      const nome = $('#pj-n').value.trim(),
        tag = $('#pj-t').value.trim().replace(/^#/, '').toLowerCase(),
        teto = num($('#pj-v').value);
      if (!nome || !tag || !(teto > 0)) return toast('Preencha nome, tag e teto');
      if (p.id)
        Object.assign(
          pj().find(x => x.id === id),
          { nome, tag, teto }
        );
      else pj().push({ id: 'pj' + Date.now().toString(36), nome, tag, teto });
      save();
      closeSheet();
      render();
    };
    if ($('#pj-x'))
      $('#pj-x').onclick = () => {
        orcx().proj = pj().filter(x => x.id !== id);
        save();
        closeSheet();
        render();
      };
  }
  ACT.projnew = () => projSheet('');
  ACT.projedit = (b, d) => projSheet(d.id);
  /* fechamento do mês: o que passou, o que sobrou e o ajuste dos limites do mês seguinte */
  function fechSheet() {
    const cur = curKey(),
      vk = ymKey(ym.y, ym.m),
      key = vk < cur ? vk : keyAdd(cur, -1),
      y = +key.slice(0, 4),
      m = +key.slice(5) - 1,
      an = orcAnalise(y, m),
      prox = keyAdd(key, 1),
      fechado = !!(orcx().fech || {})[key];
    if (!an.rows.length) {
      sheet(
        `<h3>Fechamento de ${MESES[m]}<button data-act="close">×</button></h3><div class="empty">Não havia limites definidos nesse mês.</div>`
      );
      return;
    }
    const lim = an.rows.reduce((s, r) => s + r.L, 0),
      gas = an.rows.reduce((s, r) => s + r.g, 0),
      estouro = an.rows.filter(r => r.g > r.L).sort((a, b) => b.g - b.L - (a.g - a.L)),
      sobra = an.rows
        .filter(r => r.g <= r.L * 0.7 && r.L - r.g >= 30)
        .sort((a, b) => b.L - b.g - (a.L - a.g));
    sheet(`<h3>Fechamento de ${MESES[m]} ${y}<button data-act="close">×</button></h3>
    <div class="card" style="padding:12px 14px"><div class="small muted">Gasto contra o orçamento</div><div class="numbig">${brl(gas)} <span class="small muted">de ${brl(lim)}</span></div><div class="small ${gas > lim ? 'neg' : 'pos'}" style="margin-top:4px"><b>${gas > lim ? `Passou ${brl(gas - lim)}` : `Sobrou ${brl(lim - gas)}`}</b> · ${an.rows.length - estouro.length} de ${an.rows.length} categorias dentro do limite</div></div>
    ${estouro.length ? `<h4 style="margin:12px 0 6px">Passaram do limite</h4><p class="small muted" style="margin:0 0 6px">Marque para ajustar o limite de ${MESES[+prox.slice(5) - 1]} ao que você realmente gastou.</p>${estouro.map(r => `<label class="sg-r"><input type="checkbox" class="fc-i" data-id="${r.c.id}" data-v="${Math.ceil(r.g / 10) * 10}" checked><div class="sg-m"><div class="sg-t"><b>${esc(r.c.nome)}</b><span>${brl(Math.ceil(r.g / 10) * 10)}</span></div><div class="small muted">Limite ${brl(r.L)} · gasto ${brl(r.g)} · <b class="neg">passou ${brl(r.g - r.L)}</b></div></div></label>`).join('')}` : '<p class="small pos" style="margin:12px 0 0"><b>Nenhuma categoria passou do limite.</b></p>'}
    ${sobra.length ? `<h4 style="margin:12px 0 6px">Sobraram</h4>${sobra.map(r => `<div class="mini" style="padding:3px 0"><span>${esc(r.c.nome)}</span><em class="pos">sobrou ${brl(r.L - r.g)}</em></div>`).join('')}<p class="small muted" style="margin:4px 0 0">Dica: ligue “Acumular sobra” no limite da categoria para levar o que sobra para o mês seguinte.</p>` : ''}
    <div class="actions" style="margin-top:12px"><button class="btn" id="fc-ok">${fechado ? 'Aplicar novamente' : 'Fechar o mês'}</button></div>`);
    $('#fc-ok').onclick = () => {
      let n = 0;
      document.querySelectorAll('.fc-i:checked').forEach(c => {
        const x = orcx();
        x.mes = x.mes || {};
        (x.mes[prox] = x.mes[prox] || {})[c.dataset.id] = +c.dataset.v;
        n++;
      });
      orcx().fech = orcx().fech || {};
      orcx().fech[key] = 1;
      save();
      closeSheet();
      render();
      toast(
        n
          ? `Mês fechado. ${n} limite${n > 1 ? 's' : ''} ajustado${n > 1 ? 's' : ''} em ${MESES[+prox.slice(5) - 1]}`
          : 'Mês fechado'
      );
    };
  }
  ACT.orcfech = () =>
    isPro()
      ? fechSheet()
      : proSheet(
          'Fechamento do mês',
          'Veja o que passou e o que sobrou e ajuste os limites do mês seguinte com um toque. ' + PRO_ORC
        );
  function histSheet() {
    const c0 = curKey(),
      fd = firstDate().slice(0, 7),
      ks = [5, 4, 3, 2, 1, 0].map(n => keyAdd(c0, -n)).filter(k => k >= fd),
      meses = ks.map(k => {
        const an = orcAnalise(+k.slice(0, 4), +k.slice(5) - 1);
        return { k, an, L: an.rows.reduce((s, r) => s + r.L, 0), G: an.rows.reduce((s, r) => s + r.g, 0) };
      }),
      com = meses.filter(x => x.L > 0);
    if (!com.length) {
      sheet(
        `<h3>Histórico do orçamento<button data-act="close">×</button></h3><div class="empty">Ainda não há meses com limites definidos.</div>`
      );
      return;
    }
    const mx = Math.max(...com.map(x => Math.max(x.L, x.G)));
    const freq = {};
    com.forEach(x =>
      x.an.rows.forEach(r => {
        const o = (freq[r.c.id] = freq[r.c.id] || { c: r.c, n: 0, t: 0 });
        o.t++;
        if (r.g > r.L) o.n++;
      })
    );
    const crs = Object.values(freq)
        .filter(o => o.n >= 2)
        .sort((a, b) => b.n / b.t - a.n / a.t),
      a3 = com.slice(-3),
      b3 = com.slice(-6, -3),
      med = l => l.reduce((s, x) => s + x.G, 0) / l.length;
    sheet(`<h3>Histórico do orçamento<button data-act="close">×</button></h3>
    ${com
      .map(x => {
        const m = +x.k.slice(5) - 1;
        return `<div style="margin:10px 0"><div style="display:flex;justify-content:space-between"><b>${MESES[m].slice(0, 3)}/${x.k.slice(2, 4)}</b><span class="${x.G > x.L ? 'neg' : ''}">${brl(x.G)} <small class="muted">/ ${brl(x.L)}</small></span></div><div class="bar thin" style="position:relative"><i class="${x.G > x.L ? 'over' : x.G > x.L * 0.85 ? 'warn' : ''}" style="width:${(x.G / mx) * 100}%"></i></div></div>`;
      })
      .join('')}
    ${b3.length ? `<p class="small" style="margin:10px 0 0">Média dos últimos 3 meses: <b>${brl(med(a3))}</b> ${med(a3) > med(b3) ? `(<b class="neg">+${brl(med(a3) - med(b3))}</b> sobre os 3 anteriores)` : `(<b class="pos">−${brl(med(b3) - med(a3))}</b> sobre os 3 anteriores)`}</p>` : ''}
    ${crs.length ? `<h4 style="margin:12px 0 6px">Estouram com frequência</h4>${crs.map(o => `<div class="mini" style="padding:3px 0"><span>${esc(o.c.nome)}</span><em class="neg">${o.n} de ${o.t} meses</em></div>`).join('')}<p class="small muted" style="margin:4px 0 0">Para essas categorias, vale subir o limite ou rever o hábito.</p>` : ''}`);
  }
  ACT.orchist = () =>
    isPro()
      ? histSheet()
      : proSheet(
          'Histórico e tendência',
          'Compare seis meses de orçamento contra gasto e veja quais categorias estouram com frequência. ' +
            PRO_ORC
        );
  /* ---------- Teto de gastos: quanto cortar, onde e em quantos meses ---------- */
  /** o que já está comprometido no mês por categoria: contas fixas, parcelas de dívida, de cartão e de compras parceladas */
  const ehFixo = t => !!(t.rec || t.divida || t.parc || t.recq || (t.parcela && t.n > 1 && !t.sintetico));
  let _fxm = { v: -1, m: {} };
  function fixoMes(key) {
    if (_fxm.v !== ver) _fxm = { v: ver, m: {} };
    if (_fxm.m[key]) return _fxm.m[key];
    const o = {};
    allTx().forEach(t => {
      if (!isFlux(t) || t.valor >= 0 || t.data.slice(0, 7) !== key) return;
      if (!ehFixo(t)) return;
      const g = gastosPorCat([t]);
      Object.keys(g).forEach(c => (o[c] = (o[c] || 0) + g[c]));
    });
    const cm = comprometidoMes(key);
    Object.keys(cm).forEach(c => (o[c] = (o[c] || 0) + cm[c]));
    return (_fxm.m[key] = o);
  }
  function tetoPlano(T, N, trava) {
    const c0 = curKey(),
      fd = firstDate().slice(0, 7),
      hist = [1, 2, 3].map(k => keyAdd(c0, -k)).filter(k => k >= fd),
      mesesBase = hist.length ? hist : [c0],
      fx = [];
    for (let k = 0; k < N; k++) fx.push(fixoMes(keyAdd(c0, k)));
    const fx0 = fixoMes(c0);
    const rows = catsAtivas('out')
      .filter(c => !c.mei)
      .map(c => {
        const avg = mesesBase.reduce((s, k) => s + (gastoMes(k)[c.id] || 0), 0) / mesesBase.length,
          f0 = fx0[c.id] || 0,
          vari = Math.max(0, avg - f0),
          des = !NEC.includes(c.g || grupoBase(c.id));
        return {
          c,
          avg,
          f0,
          vari,
          des,
          trava: !!trava[c.id],
          cap: trava[c.id] ? 0 : vari * (des ? 0.8 : 0.25),
          corte: 0
        };
      })
      .filter(r => r.avg > 0 || r.f0 > 0);
    const fimN = k => rows.reduce((s, r) => s + (fx[N - 1][r.c.id] || 0) + r.vari, 0);
    const base0 = rows.reduce((s, r) => s + r.f0 + r.vari, 0),
      baseFim = fimN(),
      D = baseFim - T;
    let falta = Math.max(0, D);
    [true, false].forEach(des => {
      const g = rows.filter(r => r.des === des && r.cap > 0),
        capT = g.reduce((s, r) => s + r.cap, 0);
      if (!g.length || falta <= 0) return;
      const t = Math.min(falta, capT);
      g.forEach(r => (r.corte = Math.min(r.cap, Math.ceil(((r.cap / capT) * t) / 10) * 10)));
      falta -= g.reduce((s, r) => s + r.corte, 0);
    });
    rows.forEach(r => (r.corte = Math.min(r.corte, r.cap)));
    const meses = [];
    for (let k = 0; k < N; k++) {
      const key = keyAdd(c0, k),
        pl = {};
      rows.forEach(
        r => (pl[r.c.id] = Math.round((fx[k][r.c.id] || 0) + r.vari - r.corte * Math.min(1, (k + 1) / N)))
      );
      meses.push({ key, pl, total: Object.values(pl).reduce((s, v) => s + v, 0) });
    }
    const cortado = rows.reduce((s, r) => s + r.corte, 0);
    return {
      rows,
      meses,
      base0,
      baseFim,
      D,
      falta: Math.max(0, D - cortado),
      minimo: baseFim - rows.reduce((s, r) => s + r.cap, 0),
      fx0: Object.values(fx0).reduce((s, v) => s + v, 0),
      fxFim: Object.values(fx[N - 1]).reduce((s, v) => s + v, 0)
    };
  }
  function tetoSheet() {
    const x = orcx(),
      tt = (x.teto = x.teto || { v: 0, n: 3, trava: {} });
    tt.trava = tt.trava || {};
    sheet(`<h3>Teto de gastos<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 10px">Diga quanto quer gastar por mês. O app mostra onde cortar, respeitando parcelas e contas fixas, e distribui o corte mês a mês.</p>
    <div class="field"><label>Teto de gastos por mês</label><input class="amount" id="tt-v" inputmode="decimal" placeholder="0,00" value="${tt.v ? String(tt.v).replace('.', ',') : ''}"></div>
    <div class="field"><label>Chegar ao teto em</label><div class="chips" id="tt-n" style="flex-wrap:wrap;gap:6px">${[1, 2, 3, 4, 6].map(n => `<button type="button" class="chip ${tt.n === n ? 'on' : ''}" data-n="${n}">${n === 1 ? 'Este mês' : n + ' meses'}</button>`).join('')}</div></div>
    <div id="tt-res"></div>`);
    calcPlugAll($('#sheet'));
    const res = () => {
      const T = num($('#tt-v').value),
        box = $('#tt-res');
      if (!(T > 0)) {
        box.innerHTML = '<div class="empty">Informe o teto para ver o plano.</div>';
        return;
      }
      const p = tetoPlano(T, tt.n, tt.trava),
        cortes = p.rows.filter(r => r.corte > 0).sort((a, b) => b.corte - a.corte),
        travadas = p.rows.filter(r => r.trava || r.cap > 0).sort((a, b) => b.vari - a.vari),
        mn = k => MESES[+k.slice(5) - 1].slice(0, 3);
      const topo =
        p.D <= 0
          ? `<div class="card"><b class="pos">Seu gasto já cabe no teto.</b><div class="small muted" style="margin-top:4px">Média de ${brl(p.base0)} por mês hoje, ${brl(p.baseFim)} ${tt.n > 1 ? `em ${mn(p.meses[tt.n - 1].key)}` : 'neste mês'} com o fim de parcelas e contas.</div></div>`
          : `<div class="card"><div class="small muted">Gasto mensal hoje (média de 3 meses)</div><div class="numbig">${brl(p.base0)}</div><div class="small" style="margin-top:6px">Para chegar a <b>${brl(T)}</b>, o corte final é de <b class="neg">${brl(p.D)}</b> por mês.</div>${p.fx0 > 0 ? `<div class="small muted" style="margin-top:6px">Já comprometido em parcelas e contas fixas: ${brl(p.fx0)} neste mês${p.fxFim < p.fx0 ? `, caindo para ${brl(p.fxFim)} em ${mn(p.meses[tt.n - 1].key)}` : ''}. Isso não dá para cortar agora.</div>` : ''}${p.falta > 0.5 ? `<div class="small neg" style="margin-top:6px"><b>Mesmo cortando o máximo recomendado, faltam ${brl(p.falta)}.</b> O menor teto possível em ${tt.n} ${tt.n === 1 ? 'mês' : 'meses'} é cerca de ${brl(p.minimo)}. Tente mais meses ou libere categorias travadas.</div>` : ''}</div>`;
      const linhaCat = r =>
        `<div class="orc-r"><div class="orc-t"><span class="orc-n">${catIc(catOf(r.c.id), 26)}${esc(r.c.nome)}</span><em class="${r.corte > 0 ? 'neg' : 'muted'}">${r.corte > 0 ? '−' + brl(r.corte) : r.trava ? 'travada' : 'sem corte'}</em></div><div class="small muted">${p.meses.map(m => brl(m.pl[r.c.id])).join(' → ')}${r.f0 > 0 ? ` · ${brl(r.f0)} fixos/parcelas` : ''}</div><label class="small" style="display:flex;gap:6px;align-items:center;margin-top:4px"><input type="checkbox" data-ttlock="${r.c.id}" ${r.trava ? 'checked' : ''}> Não mexer nesta categoria</label></div>`;
      box.innerHTML = `${topo}
      ${cortes.length ? `<h4 style="margin:12px 0 6px">Onde cortar</h4><p class="small muted" style="margin:0 0 6px">Os valores mostram o gasto planejado em cada mês, começando por ${mn(p.meses[0].key)}. O corte é gradual e vai até ${tt.n === 1 ? 'o fim deste mês' : mn(p.meses[tt.n - 1].key)}.</p>${cortes.map(linhaCat).join('')}` : ''}
      ${p.meses.length > 1 ? `<h4 style="margin:12px 0 6px">Mês a mês</h4>${p.meses.map(m => `<div class="mini" style="grid-template-columns:70px 1fr auto"><span>${mn(m.key)}</span><div class="bar"><i class="${m.total > T * 1.001 ? 'warn' : ''}" style="width:${Math.min(100, (m.total / Math.max(p.base0, T)) * 100)}%"></i></div><em class="${m.total > T * 1.001 ? 'neg' : 'pos'}">${brl(m.total)}</em></div>`).join('')}<div class="small muted">Teto: ${brl(T)}</div>` : ''}
      ${
        p.rows.some(r => r.cap > 0 && r.corte === 0) && p.D > 0
          ? `<details style="margin-top:10px"><summary class="small">Categorias que ficaram de fora do corte</summary>${p.rows
              .filter(r => r.corte === 0 && r.avg > 0)
              .map(linhaCat)
              .join('')}</details>`
          : ''
      }
      ${cortes.length ? `<div class="actions" style="margin-top:12px"><button class="btn" id="tt-ap">Aplicar como limites do orçamento</button></div><p class="small muted" style="margin:6px 0 0">Cria um limite para cada mês do plano e mantém o último como limite padrão.</p>` : ''}`;
      box.querySelectorAll('[data-ttlock]').forEach(
        c =>
          (c.onchange = () => {
            if (c.checked) tt.trava[c.dataset.ttlock] = true;
            else delete tt.trava[c.dataset.ttlock];
            save();
            res();
          })
      );
      const ap = $('#tt-ap');
      if (ap)
        ap.onclick = () => {
          p.meses.forEach(m => {
            const o = (x.mes = x.mes || {});
            const d = (o[m.key] = o[m.key] || {});
            cortes.forEach(r => (d[r.c.id] = Math.ceil(m.pl[r.c.id] / 10) * 10));
          });
          const ult = p.meses[p.meses.length - 1];
          cortes.forEach(r => (db.budgets[r.c.id] = Math.ceil(ult.pl[r.c.id] / 10) * 10));
          db.prefs.orcOff = false;
          save();
          closeSheet();
          render();
          toast(`Plano aplicado em ${cortes.length} categoria${cortes.length > 1 ? 's' : ''}`);
        };
    };
    $('#tt-v').oninput = () => {
      tt.v = num($('#tt-v').value) || 0;
      res();
    };
    $('#tt-v').onchange = () => save();
    $('#tt-n').onclick = e => {
      const b = e.target.closest('[data-n]');
      if (!b) return;
      tt.n = +b.dataset.n;
      save();
      document.querySelectorAll('#tt-n .chip').forEach(c => c.classList.toggle('on', c === b));
      res();
    };
    res();
  }
  ACT.orcteto = () =>
    isPro()
      ? tetoSheet()
      : proSheet(
          'Teto de gastos',
          'Defina quanto quer gastar por mês e veja onde cortar, respeitando parcelas e contas fixas, com o corte distribuído mês a mês. ' +
            PRO_ORC
        );
  function vBud() {
    if (!orcOn())
      return `<div class="card orc-vazio"><h3>Orçamento desligado</h3><p class="small muted" style="margin:4px 0 12px">Sem orçamento por enquanto: nenhum alerta de limite aparece e o painel não mostra esse card. ${Object.keys(db.budgets).length ? 'Os limites que você já definiu ficam guardados.' : 'Quando quiser, é só ligar e definir os limites.'}</p><div class="actions"><button class="btn" data-act="orcon">Ligar orçamento</button></div></div>`;
    const an = orcAnalise(ym.y, ym.m),
      pro = an.pro,
      outs = catsAtivas('out'),
      gp = gastoMes(an.key),
      LM = {};
    an.rows.forEach(r => (LM[r.c.id] = r));
    const rows = an.rows,
      lim = rows.reduce((s, r) => s + r.L, 0),
      gas = rows.reduce((s, r) => s + r.g, 0),
      cmp = rows.reduce((s, r) => s + r.cmp, 0),
      fxTot = rows.reduce((s, r) => s + r.fx, 0),
      fut = an.fut,
      esperado = rows.reduce((s, r) => s + r.esp, 0),
      p = lim ? Math.min(100, (gas / lim) * 100) : 0,
      pcm = lim ? Math.max(0, Math.min(100 - p, (cmp / lim) * 100)) : 0,
      { cur, dia, diasMes } = an,
      resta = lim - gas,
      livre = lim - gas - cmp,
      estourou = rows.length > 0 && gas > lim,
      acima = pro && cur && !estourou && gas > esperado * 1.1 && gas > 0,
      risco = rows.filter(r => r.pr && r.pr.estoura),
      pill = estourou
        ? ['over', 'Estourou']
        : acima
          ? ['warn', 'Acima do ritmo']
          : risco.length
            ? ['warn', 'Pode estourar']
            : ['ok', pro && cur ? 'No ritmo' : 'Dentro do limite'],
      porDia = pro && cur && livre > 0 ? livre / (diasMes - dia + 1) : 0;
    const topo = rows.length
      ? plHero(
          estourou ? 'Passou do orçamento' : 'Restam no orçamento',
          brl(Math.abs(resta)),
          estourou
            ? `Você gastou ${brl(gas)} de ${brl(lim)} em ${rows.length} categoria${rows.length > 1 ? 's' : ''}.`
            : porDia
              ? `Dá para gastar cerca de <b>${brl(porDia)}</b> por dia até o fim do mês${cmp > 0 ? `, já descontando ${brl(cmp)} a vencer` : ''}.`
              : `Gasto de ${brl(gas)} em ${brl(lim)} de limite${fxTot > 0 ? `, ${Math.round((fxTot / lim) * 100)}% já comprometido em parcelas e contas fixas` : ''}.`,
          estourou ? 'over' : acima || risco.length ? 'warn' : 'ok',
          `<div class="plbar ${pcm ? 'stk' : ''}"><i style="width:${p}%"></i>${pcm ? `<i class="cm" style="width:${pcm}%"></i>` : ''}${pro && cur && !estourou ? `<b class="orc-tick" style="left:${Math.min(100, (esperado / lim) * 100)}%" title="Onde você deveria estar hoje"></b>` : ''}</div><div class="plh-f"><span>${pill[1]}</span><span>${Math.round(p)}% de ${brl(lim)}</span></div>`
        )
      : `<div class="card orc-vazio"><h3>Monte seu orçamento</h3><p class="small muted" style="margin:4px 0 12px">Defina um teto mensal para as categorias em que você quer controlar os gastos. Toque em uma categoria para colocar o limite.</p><div class="actions" style="flex-direction:column;gap:8px"><button class="btn" data-act="sugorc">Sugerir com base no meu histórico${pro ? '' : ' <small class="pro">PRO</small>'}</button><button class="btn ghost" data-act="orcoff">Não vou usar orçamento agora</button></div></div>`;
    const crit = rows
      .map(r => ({ r, pc: r.L ? (r.g / r.L) * 100 : 0 }))
      .filter(x => x.pc > 85 || (x.r.pr && x.r.pr.estoura))
      .sort((x, y) => y.pc - x.pc)
      .slice(0, 3);
    const alerta = crit.length
      ? `<div class="acalerts">${crit
          .map(({ r, pc }) => {
            const est = r.g > r.L,
              prev = !est && r.pr && r.pr.estoura;
            return `<div class="acal ${est ? 'bad' : 'warn'}" data-act="catdet" data-id="${r.c.id}" role="button"><i></i><span><b>${esc(r.c.nome)}</b> ${est ? `passou ${brl(r.g - r.L)} do limite` : prev ? `deve fechar em ${brl(r.pr.projFim)}, acima do limite de ${brl(r.L)}` : `já usou ${Math.round(pc)}% do limite`}</span><em>Ver ›</em></div>`;
          })
          .join('')}</div>`
      : '';
    const grupos = [];
    outs.forEach(c => {
      const g = c.g || grupoBase(c.id);
      let o = grupos.find(x => x.g === g);
      if (!o) grupos.push((o = { g, cats: [] }));
      o.cats.push(c);
    });
    const riscoG = o => {
      const cl = o.cats.filter(c => LM[c.id]),
        L = cl.reduce((x, c) => x + LM[c.id].L, 0);
      return L ? cl.reduce((x, c) => x + LM[c.id].g, 0) / L : -1;
    };
    grupos.sort((x, y) => riscoG(y) - riscoG(x));
    const total = outs.length;
    /** barra da categoria: com parcelas/contas fixas, separa o fixo já pago, o variável gasto e o fixo a vencer */
    const barraCat = (r, est, cls, pc) => {
      if (!(r.fx > 0)) return `<div class="bar thin"><i class="${cls}" style="width:${Math.min(100, pc)}%"></i></div>`;
      const vv = Math.max(0, r.g - r.fp),
        esc2 = Math.max(r.L, r.g + r.ap),
        w = x => `${Math.min(100, (x / esc2) * 100).toFixed(2)}%`;
      return `<div class="bar thin stk" title="Fixas e parcelas, gasto variável e o que ainda vai vencer"><i class="fixo" style="width:${w(r.fp)}"></i><i class="${est ? 'over' : cls}" style="width:${w(vv)}"></i>${r.ap > 0 ? `<i class="cm" style="width:${w(r.ap)}"></i>` : ''}</div>`;
    };
    const linhaCat = c => {
      const r = LM[c.id],
        v = r.g,
        L = r.L,
        cc = catOf(c.id),
        pc = (v / L) * 100,
        est = v > L,
        cls = est ? 'over' : pc > 85 ? 'warn' : '',
        prev = r.pr && r.pr.estoura;
      return `<div class="orc-r" data-act="catdet" data-id="${c.id}"><div class="orc-t"><span class="orc-n">${catIc(cc, 26)}${esc(c.nome)}</span><em class="${est ? 'neg' : v ? '' : 'muted'}">${brl(v)} <small>/ ${brl(L)}</small></em></div>${barraCat(r, est, cls, pc)}<div class="orc-s ${est || prev ? 'neg' : ''}">${r.fx > 0 ? `<span class="orc-badge" title="Parcelas e contas fixas deste mês">${brl(r.fx)} comprometido</span> ` : ''}${est ? `Passou ${brl(v - L)}` : prev ? `Previsão de fechar em ${brl(r.pr.projFim)}` : `Restam ${brl(L - v)}`}${r.cmp > 0 && !est && an.cur ? ` <span class="muted">· ${brl(r.cmp)} a vencer</span>` : ''}${r.fx > 0 ? ' <span class="muted">· toque para ver as parcelas</span>' : ''}${r.carry > 0 ? ` <span class="muted">· inclui ${brl(r.carry)} de sobra</span>` : ''}</div></div>`;
    };
    const bloco = o => {
      const aberto = grupoAberto(o.g, total),
        cl = o.cats.filter(c => LM[c.id]),
        sl = o.cats.filter(c => !LM[c.id]);
      const L = cl.reduce((s, c) => s + LM[c.id].L, 0),
        Gl = cl.reduce((s, c) => s + LM[c.id].g, 0),
        G = o.cats.reduce((s, c) => s + (gp[c.id] || 0), 0),
        pc = L ? (Gl / L) * 100 : 0,
        estoura = cl.some(c => LM[c.id].g > LM[c.id].L);
      const cor = catOf(o.cats[0].id).cor;
      return `<div class="orcg ${aberto ? 'open' : ''}"><div class="orcg-h" data-act="orcgrp" data-g="${esc(o.g)}" role="button" aria-expanded="${aberto}">${GRUPO_IC[o.g] ? grpIc(o.g, cor, 36) : catIc(catOf(o.cats[0].id), 36)}<div class="mid"><b>${esc(o.g)}</b><span class="small muted">${o.cats.length} categoria${o.cats.length > 1 ? 's' : ''}${estoura ? ' · <b class="neg">acima do limite</b>' : ''}</span></div><div class="val"><b class="${estoura ? 'neg' : ''}">${brl(G)}</b>${L ? `<span class="small muted">de ${brl(L)} · ${Math.round(pc)}%</span>` : ''}</div><span class="chev">›</span></div>
      ${L ? `<div class="bar orcg-bar"><i class="${pc > 100 ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%"></i></div>` : ''}
      <div class="orcg-b">${cl.map(linhaCat).join('')}${sl.length ? `<div class="orc-sem"><span class="small muted">Sem limite</span>${sl.map(c => `<button class="chipb" data-act="limit" data-id="${c.id}">${esc(c.nome)}${gp[c.id] || 0 ? ` · ${brl(gp[c.id])}` : ''}</button>`).join('')}</div>` : ''}</div></div>`;
    };
    const ferr = (act, t, s) =>
      `<button class="sugbar solid" data-act="${act}"><span class="ic">${ICON.sliders}</span><span><b>${t}</b><small>${s}</small></span><span class="go">${ICON.right}</span></button>`;
    const proBloco = pro
      ? `<h4 class="orc-sec">Planejamento avançado</h4>${orcx().renda > 0 ? cardRenda(an) : ferr('orcrenda', 'Orçamento pela renda', 'Compare seus limites com a regra 50-30-20')}${pj().length ? cardProj() : ferr('projnew', 'Projetos com teto', 'Reforma, viagem, festa: um teto para cada tag')}${ferr('orcfech', 'Fechamento do mês', 'O que passou, o que sobrou e o ajuste do mês seguinte')}${ferr('orchist', 'Histórico e tendência', 'Seis meses de orçamento contra gasto')}`
      : `<div class="card cm" style="margin-top:18px"><h3>Orçamento avançado <small class="pro">PRO</small></h3><ul class="small" style="padding-left:18px;line-height:1.7;margin:6px 0 10px"><li>Ritmo do mês pelo seu padrão de gastos e previsão de estouro</li><li>Quanto está livre depois das contas a vencer</li><li>Limites por mês, sobra acumulada e mover limite entre categorias</li><li>Teto de gastos com plano de corte, orçamento pela renda, projetos, fechamento e histórico</li></ul><button class="btn gold" data-act="proplano">Conhecer o plano Pro</button></div>`;
    const fixoPago = rows.reduce((t, r) => t + r.fp, 0),
      aVencer = rows.reduce((t, r) => t + r.ap, 0),
      varGasto = rows.reduce((t, r) => t + Math.max(0, r.g - r.fp), 0),
      livreVar = lim - gas - aVencer,
      escP = Math.max(lim, gas + aVencer),
      wp = x => `${Math.max(0, Math.min(100, (x / (escP || 1)) * 100)).toFixed(2)}%`,
      painel =
        rows.length && fixoPago + aVencer > 0
          ? `<div class="card orc-pn"><h4 style="margin:0 0 8px">Para onde vai o orçamento</h4>
      <div class="bar stk" style="height:12px"><i class="fixo" style="width:${wp(fixoPago)}"></i><i class="${estourou ? 'over' : ''}" style="width:${wp(varGasto)}"></i>${aVencer > 0 ? `<i class="cm" style="width:${wp(aVencer)}"></i>` : ''}</div>
      <div class="orc-lgd">
        <div><span class="orc-lg fixo"></span>Fixas e parcelas já pagas<b>${brl(fixoPago)}</b></div>
        <div><span class="orc-lg vari"></span>Gasto variável<b>${brl(varGasto)}</b></div>
        ${aVencer > 0 ? `<div><span class="orc-lg cm"></span>Fixas e parcelas a vencer<b>${brl(aVencer)}</b></div>` : ''}
        <div class="orc-lgl"><span class="orc-lg liv"></span>${livreVar >= 0 ? 'Livre para gastar' : 'Acima do limite'}<b class="${livreVar < 0 ? 'neg' : ''}">${brl(Math.abs(livreVar))}</b></div>
      </div>
      <div class="small muted" style="margin-top:8px">As fixas e parcelas somam <b>${brl(fixoPago + aVencer)}</b>${lim ? `, ${Math.round(((fixoPago + aVencer) / lim) * 100)}% do orçamento de ${brl(lim)}` : ''}.${livreVar < 0 && fixoPago + aVencer > lim ? ' Só elas já passam do limite: vale rever os limites ou essas contas.' : ''}</div></div>`
          : '';
    return `${topo}${painel}${alerta}
    <div class="orc-ferr"><button class="chipb" data-act="orcteto">Teto de gastos${pro ? '' : ' <small class="pro">PRO</small>'}</button><button class="chipb" data-act="sugorc">Sugerir orçamento${pro ? '' : ' <small class="pro">PRO</small>'}</button></div>
    ${grupos.length > 1 ? `<div class="orc-exp"><span>${grupos.length} grupos</span><span><a data-act="orcall" data-v="1" role="button">Expandir tudo</a> · <a data-act="orcall" data-v="0" role="button">Recolher tudo</a></span></div>` : ''}
    ${grupos.map(bloco).join('') || '<div class="empty">Nenhuma categoria de despesa ativa.</div>'}
    <div class="actions orc-acts"><button class="btn ghost" data-act="goto" data-to="cats">Escolher categorias</button><button class="btn" data-act="catnew" data-t="out">+ Nova categoria</button></div>
    ${orcPesCard()}
    ${proBloco}
    <button class="btn ghost sm" data-act="orcoff" style="width:100%;margin-top:10px">Desligar orçamento (não vou usar agora)</button>
    <button class="btn ghost sm danger" data-act="orcapagar" style="width:100%;margin-top:8px">Apagar orçamento e refazer do zero</button>`;
  }

  /* ---------- Orçamento por pessoa: um limite mensal para cada pessoa da casa (com ou sem o app) ---------- */
  const orcPes = () => (db.prefs.orcPes = db.prefs.orcPes || {});
  function orcPesLinhas(key) {
    const rows = [],
      mes = allTx().filter(t => t.data.slice(0, 7) === key && isFlux(t)),
      tot = o => Object.values(o).reduce((x, v) => x + v, 0),
      ids = db.pessoas.map(p => p.id);
    if (mes.some(t => quemOf(t) === 'comum')) ids.push('comum');
    ids.forEach(id => {
      const l = mes.filter(t => quemOf(t) === id);
      rows.push({ id, nome: id === 'comum' ? 'Compartilhado' : pessoaNome(id) || id, g: Math.max(0, tot(gastosPorCat(l))), local: true });
    });
    if (casaOn() && casaFeed && casaFeed.members) {
      const r = casaResumo(key);
      r.pessoas.forEach(([nome, v]) => rows.push({ id: 'c:' + nome, nome: nome + ' (casa)', g: v, local: false }));
    }
    return rows;
  }
  function orcPesCard() {
    if (!(db.pessoas.length > 1 || casaOn())) return '';
    if (casaOn() && !casaFeed) loadFeed();
    const key = ymKey(ym.y, ym.m),
      L = orcPes(),
      rows = orcPesLinhas(key).filter(r => r.g > 0 || L[r.id] > 0 || r.id !== 'comum');
    if (!rows.length) return '';
    const lin = r => {
      const lim = +L[r.id] || 0,
        pc = lim ? Math.min(100, (r.g / lim) * 100) : 0,
        st = !lim ? ['', 'Sem limite'] : r.g > lim ? ['over', 'Estourou'] : pc > 85 ? ['warn', 'Perto do limite'] : ['ok', 'Dentro do limite'];
      return `<div class="gr" data-act="orcpes" data-id="${esc(r.id)}" data-n="${esc(r.nome)}" style="cursor:pointer"><i class="gdot" style="background:var(--olive-dark)"></i><div class="gr-m"><div class="gr-t"><b>${esc(r.nome)}</b><span>${brl(r.g)}${lim ? ' de ' + brl(lim) : ''}</span></div>${lim ? `<div class="gr-b"><i style="width:${Math.max(3, pc)}%;background:${r.g > lim ? 'var(--bad, #c0433b)' : 'var(--olive-dark)'}"></i></div>` : ''}<div style="margin-top:4px"><span class="orc-pill ${st[0]}">${st[1]}</span></div></div></div>`;
    };
    return `<div class="card"><h3>Orçamento por pessoa <small>${MESES[ym.m]}</small></h3><p class="small muted" style="margin:2px 0 8px">Defina quanto cada pessoa pode gastar por mês. Toque em uma pessoa para ajustar o limite ou ver os lançamentos.</p>${rows.map(lin).join('')}</div>`;
  }
  ACT.orcpes = (b, d) => {
    const L = +orcPes()[d.id] || 0;
    sheet(`<h3>${esc(d.n)}<button data-act="close">×</button></h3><div class="field"><label>Limite de gastos por mês</label><input class="amount" id="op-v" inputmode="decimal" placeholder="0,00" value="${L ? String(L).replace('.', ',') : ''}"></div><div class="actions">${L ? '<button class="btn ghost danger" id="op-del">Sem limite</button>' : ''}<button class="btn" id="op-ok">Salvar</button></div>${d.id.startsWith('c:') ? '' : `<button class="btn ghost" style="width:100%;margin-top:8px" data-act="orcpesver" data-id="${esc(d.id)}" data-n="${esc(d.n)}">Ver os lançamentos do mês</button>`}`);
    $('#op-ok').onclick = () => {
      const v = num($('#op-v').value);
      if (!(v > 0)) return toast('Informe o valor do limite');
      orcPes()[d.id] = Math.round(v * 100) / 100;
      save();
      closeSheet();
      render();
    };
    if (L)
      $('#op-del').onclick = () => {
        delete orcPes()[d.id];
        save();
        closeSheet();
        render();
      };
    skipRender = true;
  };
  ACT.orcpesver = (b, d) => {
    const key = ymKey(ym.y, ym.m),
      l = allTx().filter(t => t.data.slice(0, 7) === key && isFlux(t) && t.valor < 0 && quemOf(t) === d.id);
    listaSheet(`${d.n} em ${MESES[ym.m]}`, `${l.length} lançamento${l.length === 1 ? '' : 's'} · ${brl(l.reduce((x, t) => x + Math.abs(eff(t)), 0))}. Toque em um para editar.`, l);
    skipRender = true;
  };
  /* detalhamento de uma categoria no mês: lançamentos e o que está comprometido por parcelas e contas fixas */
  function catDetSheet(id) {
    const c = catOf(id),
      key = ymKey(ym.y, ym.m),
      mn = MESES[ym.m] + ' ' + ym.y,
      L = orcLim(id, key),
      doCat = t => (t.parts && t.parts.length ? t.parts.some(p => p.cat === id) : t.cat === id),
      reais = allTx()
        .filter(t => isFlux(t) && t.data.slice(0, 7) === key && (t.valor < 0 || t.estorno) && doCat(t))
        .sort((x, y) => y.data.localeCompare(x.data) || y.id.localeCompare(x.id)),
      fixos = reais.filter(ehFixo),
      outros = reais.filter(t => !ehFixo(t)),
      pend = occsValidas(key)
        .filter(o => !o.real)
        .map(o => ({ ...occPseudo(o), orig: o.r ? o.r.id : null, div: o.d ? o.d.id : null }))
        .filter(t => t.valor < 0 && t.cat === id)
        .sort((x, y) => x.data.localeCompare(y.data)),
      gasto = gastoMes(key)[id] || 0,
      jaFixo = fixos.reduce((s, t) => s - eff(t), 0),
      aVencer = pend.reduce((s, t) => s - t.valor, 0),
      pc = L ? (gasto / L) * 100 : 0;
    const pendRow = t =>
      `<div class="item" data-act="${t.div ? 'editdiv' : 'editrec'}" data-id="${t.div || t.orig}" role="button" tabindex="0"><div class="mid"><b>${esc(t.desc)}</b><span>Previsto · vence ${fmtD(t.data)} · toque para editar ou excluir</span></div><b>−${brl(-t.valor)}</b></div>`;
    sheet(`<h3>${esc(c.nome)}<button data-act="close">×</button></h3>
    <div class="card" style="padding:12px 14px"><div class="small muted">${mn}</div><div class="numbig">${brl(gasto)}${L ? ` <span class="small muted">de ${brl(L)}</span>` : ''}</div>
      ${L ? `<div class="bar thin" style="margin-top:8px"><i class="${gasto > L ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%"></i></div><div class="small ${gasto > L ? 'neg' : ''}" style="margin-top:6px">${gasto > L ? `Passou ${brl(gasto - L)}` : `Restam ${brl(L - gasto)}`}</div>` : '<div class="small muted" style="margin-top:6px">Sem limite neste mês.</div>'}
      ${jaFixo > 0 ? `<div class="small" style="margin-top:6px"><b>${brl(jaFixo)}</b> desse gasto vêm de parcelas e contas fixas${L ? ` (${Math.round((jaFixo / L) * 100)}% do limite)` : ''}.</div>` : ''}
      ${aVencer > 0 ? `<div class="small muted" style="margin-top:4px">Ainda vão vencer <b>${brl(aVencer)}</b> em parcelas e contas fixas${L ? `: o mês fecharia em ${brl(gasto + aVencer)}` : ''}.</div>` : ''}</div>
    ${fixos.length || pend.length ? `<h4 style="margin:14px 0 4px">Parcelas e contas fixas${pend.length ? ' (inclui as que ainda vão vencer)' : ''}</h4><div class="mlist">${fixos.map(txItem).join('')}${pend.map(pendRow).join('')}</div>` : ''}
    <h4 style="margin:14px 0 4px">${outros.length ? `Lançamentos (${outros.length})` : 'Lançamentos'}</h4>
    ${outros.length ? `<div class="mlist">${outros.map(txItem).join('')}</div>` : '<div class="empty">Nenhum outro lançamento nesta categoria no mês.</div>'}
    <div class="actions" style="margin-top:12px"><button class="btn" data-act="limit" data-id="${id}">Editar limite</button></div>`);
  }
  ACT.catdet = (b, d) => {
    catDetSheet(d.id);
    skipRender = true;
  };
  /* edição rápida do limite: valor com − / +, atalhos pelo histórico, escopo (todos os meses / só este), sobra acumulada */
  function limSheet(id) {
    const pro = isPro(),
      c = catOf(id),
      key = ymKey(ym.y, ym.m),
      mn = MESES[ym.m],
      v0 = gastoMes(key)[id] || 0,
      sug = (sugOrc() || { linhas: [] }).linhas.find(l => l.c.id === id),
      ov = pro && orcx().mes && orcx().mes[key] && id in orcx().mes[key];
    const vig0 = pro && !ov ? vigAt(id, key) : null;
    const TODOS = '0000-01';
    let modo = vig0 && vig0.modo === 'var' ? 'var' : 'total',
      escopo = ov ? 'mes' : vig0 ? (vig0.de === TODOS ? 'base' : vig0.de === vig0.ate ? 'mes' : 'desde') : 'base',
      vDe = vig0 && vig0.de !== vig0.ate && vig0.de !== TODOS ? vig0.de : key,
      vAte = vig0 && vig0.de !== vig0.ate && vig0.de !== TODOS ? vig0.ate || '' : '',
      L = orcBase(id, key);
    const mesesOpc = sel => {
      const ini = keyAdd(curKey(), -6),
        ks = [];
      for (let i = 0; i < 43; i++) ks.push(keyAdd(ini, i));
      [vDe, vAte].forEach(k => k && !ks.includes(k) && ks.push(k));
      return ks.sort().map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${mesAno(k)}</option>`).join('');
    };
    const carry = orcCarry(id, key),
      fxK = k => fixoMes(k)[id] || 0,
      varK = k => Math.max(0, (gastoMes(k)[id] || 0) - (fxK(k) - (comprometidoMes(k)[id] || 0))),
      fd = firstDate().slice(0, 7),
      ant = [1, 2, 3].map(n => keyAdd(key, -n)).filter(k => k >= fd),
      mediaVar = ant.length ? ant.reduce((t, k) => t + varK(k), 0) / ant.length : 0,
      fixos = fxK(key),
      r10 = x => Math.ceil(x / 10) * 10,
      atalhosDe = m =>
        (m === 'var'
          ? [
              mediaVar > 0 ? ['Realista', r10(mediaVar)] : null,
              varK(keyAdd(key, -1)) > 0 ? ['Mês passado', r10(varK(keyAdd(key, -1)))] : null,
              varK(key) > 0 ? ['Atual', r10(varK(key))] : null
            ]
          : [
              fixos > 0 && mediaVar > 0 ? ['Realista', r10(fixos + mediaVar)] : null,
              sug && sug.a3 > 0 ? ['Média', r10(sug.a3)] : null,
              sug && sug.v1 > 0 ? ['Mês passado', r10(sug.v1)] : null,
              v0 > 0 ? ['Atual', r10(v0)] : null
            ]
        )
          .filter(Boolean)
          .filter((x, i, l) => l.findIndex(y => y[1] === x[1]) === i),
      chipsAt = m =>
        atalhosDe(m)
          .map(([n, v]) => `<button type="button" class="chip" data-lv="${v}">${n} ${brl(v).replace(',00', '')}</button>`)
          .join(''),
      temFixo = pro && (fixos > 0 || modo === 'var'),
      abre = ov || !!(orcx().roll && orcx().roll[id]);
    sheet(`<h3>${esc(c.nome)}<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 10px">Gasto em ${mn}: <b>${brl(v0)}</b>${L ? ` · limite ${brl(L)}${carry ? ` + ${brl(carry)} de sobra` : ''}` : ' · sem limite'}${vig0 && vig0.de !== '0000-01' ? ` · vale ${vig0.de === vig0.ate ? 'só em ' + mesAno(vig0.de) : 'desde ' + mesAno(vig0.de) + (vig0.ate ? ' até ' + mesAno(vig0.ate) : '')}` : ''}</p>
    ${temFixo ? `<div class="chips" style="margin-bottom:10px"><button type="button" class="chip ${modo === 'total' ? 'on' : ''}" data-modo="total">Limite total</button><button type="button" class="chip ${modo === 'var' ? 'on' : ''}" data-modo="var">Fixas + variável</button></div>` : ''}
    <div class="field"><label id="lm-lb">${modo === 'var' ? 'Parte variável (além das fixas e parcelas)' : 'Limite mensal'}</label><div class="lim-r"><button type="button" class="lim-b" id="lm-m" aria-label="Diminuir">−</button><input class="amount" id="lm-v" inputmode="decimal" placeholder="Sem limite" value="${modo === 'var' ? String(vig0.v || 0).replace('.', ',') : L ? String(L).replace('.', ',') : ''}"><button type="button" class="lim-b" id="lm-p" aria-label="Aumentar">+</button></div></div>
    <div id="lm-fx" class="small" style="margin:-4px 0 10px"></div>
    <div id="lm-at" class="chips" style="flex-wrap:wrap;margin-bottom:12px">${chipsAt(modo)}</div>
    ${
      pro
        ? `<div class="field" style="margin-bottom:10px"><label>Vale para</label><div class="chips" style="flex-wrap:wrap"><button type="button" class="chip ${escopo === 'base' ? 'on' : ''}" data-esc="base">Todos os meses</button><button type="button" class="chip ${escopo === 'desde' ? 'on' : ''}" data-esc="desde">A partir de…</button><button type="button" class="chip ${escopo === 'mes' ? 'on' : ''}" data-esc="mes">Só em ${mn}</button></div>
    <div id="lm-per" style="display:${escopo === 'desde' ? 'flex' : 'none'};gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px"><label class="small">De <select id="lm-de">${mesesOpc(vDe)}</select></label><label class="small">até <select id="lm-ate"><option value="">sem data final</option>${mesesOpc(vAte)}</select></label></div></div>`
        : ''
    }
    <details class="lm-mais" ${abre ? 'open' : ''} style="margin:0 0 12px"><summary class="small" style="cursor:pointer;color:var(--teal,#0f7c86);padding:6px 0">Mais opções</summary>
    ${
      pro
        ? `    <label class="check" style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input type="checkbox" id="lm-roll" ${orcx().roll && orcx().roll[id] ? 'checked' : ''}><span class="small">Acumular a sobra para o mês seguinte</span></label>
    <button type="button" class="btn ghost sm" id="lm-mv" style="width:100%;margin-bottom:8px">Mover limite de outra categoria</button>`
        : `<button type="button" class="btn ghost sm" data-act="orcpro" style="width:100%;margin:6px 0 8px">Limite só de um mês, sobra acumulada e mais <small class="pro">PRO</small></button>`
    }
    <button class="btn ghost sm" data-act="limitx" data-id="${id}" style="width:100%">Editar categoria (nome, ícone, grupo)</button></details>
    <div class="actions"><button class="btn" id="lm-ok" style="width:100%">Salvar</button></div>
    ${db.budgets[id] || ov || vig0 ? `<div style="text-align:center;margin-top:8px"><a class="small" id="lm-x" role="button" style="cursor:pointer">${ov || vig0 ? 'Remover este período' : 'Remover limite'}</a></div>` : ''}`);
    const inp = $('#lm-v'),
      lido = () => {
        const x = num(inp.value);
        return isNaN(x) ? 0 : x;
      },
      passo = () => (lido() >= 1000 ? 100 : 50),
      poe = x => {
        inp.value = x > 0 ? String(Math.round(x * 100) / 100).replace('.', ',') : '';
        desenha();
      },
      desenha = () => {
        const x = lido(),
          el = $('#lm-fx');
        if (modo === 'var')
          el.innerHTML = `Fixas e parcelas de ${mn}: <b>${brl(fixos)}</b> + variável <b>${brl(x)}</b> = limite de <b>${brl(fixos + x)}</b>. As fixas se ajustam sozinhas a cada mês.`;
        else if (fixos > 0)
          el.innerHTML =
            x >= fixos
              ? `Já comprometido em fixas e parcelas: <b>${brl(fixos)}</b>. Sobram <b>${brl(x - fixos)}</b> para o variável.`
              : `<span class="neg">O limite é menor que as fixas e parcelas de ${mn} (${brl(fixos)}): já nasce estourado.</span>`;
        else el.textContent = '';
      },
      bindAt = () => document.querySelectorAll('[data-lv]').forEach(b => (b.onclick = () => poe(+b.dataset.lv)));
    $('#lm-m').onclick = () => poe(Math.max(0, lido() - passo()));
    $('#lm-p').onclick = () => poe(lido() + passo());
    bindAt();
    inp.addEventListener('input', desenha);
    document.querySelectorAll('[data-modo]').forEach(
      b =>
        (b.onclick = () => {
          if (b.dataset.modo === modo) return;
          const x = lido();
          modo = b.dataset.modo;
          document.querySelectorAll('[data-modo]').forEach(o => o.classList.toggle('on', o === b));
          $('#lm-lb').textContent = modo === 'var' ? 'Parte variável (além das fixas e parcelas)' : 'Limite mensal';
          $('#lm-at').innerHTML = chipsAt(modo);
          bindAt();
          poe(modo === 'var' ? Math.max(0, x - fixos) : x + fixos);
        })
    );
    desenha();
    document.querySelectorAll('[data-esc]').forEach(
      b =>
        (b.onclick = () => {
          escopo = b.dataset.esc;
          document.querySelectorAll('[data-esc]').forEach(o => o.classList.toggle('on', o === b));
          const per = $('#lm-per');
          if (per) per.style.display = escopo === 'desde' ? 'flex' : 'none';
        })
    );
    const fim = () => {
      save();
      closeSheet();
      render();
    };
    const mesOv = () => {
      const x = orcx();
      x.mes = x.mes || {};
      return (x.mes[key] = x.mes[key] || {});
    };
    const limpaOv = () => {
      const x = orcx();
      if (x.mes && x.mes[key]) {
        delete x.mes[key][id];
        if (!Object.keys(x.mes[key]).length) delete x.mes[key];
      }
    };
    $('#lm-ok').onclick = () => {
      const x = lido();
      if (pro) {
        const o = orcx();
        o.roll = o.roll || {};
        if ($('#lm-roll').checked) o.roll[id] = true;
        else delete o.roll[id];
      }
      let aviso = 'Limite salvo';
      if (pro && (escopo !== 'base' || modo === 'var')) {
        const todos = escopo === 'base',
          de = todos ? TODOS : escopo === 'mes' ? key : $('#lm-de').value,
          ate = todos ? null : escopo === 'mes' ? key : $('#lm-ate').value || null;
        if (ate && ate < de) return toast('O mês final precisa ser depois do inicial');
        vigSet(id, { de, ate, v: x > 0 ? x : 0, modo });
        aviso = todos
          ? 'Limite salvo'
          : escopo === 'mes'
            ? `Limite de ${mn} salvo`
            : `Limite salvo a partir de ${mesAno(de)}${ate ? ' até ' + mesAno(ate) : ''}`;
      } else {
        limpaOv();
        if (orcx().vig) delete orcx().vig[id];
        if (x > 0) db.budgets[id] = x;
        else delete db.budgets[id];
      }
      fim();
      toast(x > 0 ? aviso : 'Limite removido');
    };
    const rx = $('#lm-x');
    if (rx)
      rx.onclick = () => {
        if (ov) limpaOv();
        else if (vig0) vigRemove(id, vig0);
        else delete db.budgets[id];
        fim();
        toast(ov || vig0 ? 'Período removido' : 'Limite removido');
      };
    const mv = $('#lm-mv');
    if (mv) mv.onclick = () => moverSheet(id);
    inp.focus();
  }
  /* mover limite entre categorias, só no mês exibido */
  function moverSheet(id) {
    const key = ymKey(ym.y, ym.m),
      mn = MESES[ym.m],
      an = orcAnalise(ym.y, ym.m),
      src = an.rows.filter(r => r.c.id !== id && r.L > 0).sort((a, b) => b.L - b.g - (a.L - a.g)),
      dst = catOf(id);
    if (!src.length) {
      sheet(
        `<h3>Mover limite<button data-act="close">×</button></h3><div class="empty">Não há outra categoria com limite para tirar de lá.</div>`
      );
      return;
    }
    const ini = src[0];
    sheet(`<h3>Mover limite para ${esc(dst.nome)}<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 10px">A troca vale só para ${mn}. O limite padrão das duas categorias não muda.</p>
    <div class="field"><label>Tirar de</label><select id="mv-s">${src.map(r => `<option value="${r.c.id}" data-resta="${Math.max(0, r.L - r.g)}">${esc(r.c.nome)} · restam ${brl(Math.max(0, r.L - r.g))}</option>`).join('')}</select></div>
    <div class="field"><label>Valor</label><input class="amount" id="mv-v" inputmode="decimal" placeholder="0,00" value="${Math.max(0, ini.L - ini.g) > 0 ? String(Math.floor(Math.max(0, ini.L - ini.g))).replace('.', ',') : ''}"></div>
    <div class="actions"><button class="btn" id="mv-ok">Mover</button></div>`);
    const sel = $('#mv-s');
    sel.onchange = () => {
      const r = +sel.selectedOptions[0].dataset.resta;
      $('#mv-v').value = r > 0 ? String(Math.floor(r)) : '';
    };
    $('#mv-ok').onclick = () => {
      const v = num($('#mv-v').value),
        sid = sel.value;
      if (!(v > 0)) return toast('Informe o valor');
      const sb = orcBase(sid, key);
      if (v > sb) return toast('O valor passa do limite dessa categoria');
      const x = orcx();
      x.mes = x.mes || {};
      const o = (x.mes[key] = x.mes[key] || {});
      o[sid] = Math.round((sb - v) * 100) / 100;
      o[id] = Math.round((orcBase(id, key) + v) * 100) / 100;
      save();
      closeSheet();
      render();
      toast(`${brl(v)} movidos para ${dst.nome} em ${mn}`);
    };
  }
  ACT.limitx = (b, d) => catSheet(d.id);

  /* ---------- Conta, login e sincronização com o servidor ---------- */
  const CFG = window.CM_CONFIG || {},
    REMOTE = !!(CFG.api && window.CMSync && window.CMModel);
  const OWNER = 'cm-owner';
  if (REMOTE) {
    document.body.classList.add('remote');
    SYNC = CMSync.create({
      api: CFG.api,
      model: CMModel,
      storage: LS,
      actingAs: AS,
      getDb: () => db,
      setDb: adopt,
      version: () => ver,
      device: (navigator.userAgent || '').slice(0, 100)
    });
    for (let i = MORE.length - 1; i >= 0; i--)
      if (['histsim', 'reset'].includes(MORE[i][1])) MORE.splice(i, 1);
    MORE.push([
      5,
      'goto',
      'data-to="conta"',
      'user',
      'Conta e sincronização',
      () => (SYNC.user() ? SYNC.user().email + ' · ' : '') + syncTexto(true)
    ]);
    ACT.proon = () => toast('O plano Pro é liberado pela CM na sua conta.');
    ACT.prooff = () => toast('O plano é definido pela sua conta.');
  }
  const normDb = d => {
    d.prefs = normPrefs(d.prefs);
    [
      'recorr',
      'dividas',
      'invest',
      'consent',
      'agenda',
      'accounts',
      'cards',
      'compras',
      'tx',
      'goals'
    ].forEach(k => {
      d[k] = d[k] || [];
    });
    d.faturas = d.faturas || {};
    d.budgets = d.budgets || {};
    d.pessoas = d.pessoas && d.pessoas.length ? d.pessoas : [{ id: 'p1', nome: 'Você' }];
    normMei(d);
    d.regras = d.regras || {};
    d.importacoes = d.importacoes || [];
    d.impMap = d.impMap || {};
    d.revisoes = d.revisoes || {};
    d.acertos = d.acertos || [];
    d.notifs = d.notifs || [];
    d.listas = d.listas || [];
    d.listaHist = d.listaHist || {};
    return ensureCats(d);
  };
  function adopt(d) {
    db = normDb(d);
    HIDE = !!db.prefs.oculto;
    try {
      LS.setItem(KEY, JSON.stringify(db));
    } catch (e) {}
    applyTheme();
    if (!$('#auth')) render();
  }

  function syncTexto(curto) {
    const s = SYNC.status(),
      p = SYNC.pending();
    return s === 'syncing'
      ? 'Sincronizando…'
      : s === 'offline'
        ? 'Sem conexão' +
          (curto ? '' : ' — as alterações ficam neste aparelho e são enviadas quando a internet voltar')
        : s === 'auth'
          ? 'Sessão expirada'
          : s === 'plan'
            ? 'Plano Pro necessário para o MEI'
            : s === 'error'
              ? 'Erro ao sincronizar'
              : p
                ? 'Enviando ' + p + ' alteração(ões)…'
                : 'Tudo salvo no servidor';
  }
  const AUTH_ERR = {
    invalid_credentials: 'E-mail ou senha incorretos.',
    invalid_promo: 'Código inválido. Confira com quem te indicou.',
    totp_required: 'Digite o código do app autenticador.',
    invalid_totp: 'Código incorreto ou já usado. Espere o próximo código.',
    signup_closed: 'Este e-mail não está autorizado a criar conta.',
    weak_password:
      'Senha fraca: use 8 ou mais caracteres com letras e números, sem ser uma senha comum nem conter seu e-mail.',
    invalid_handle: 'Usuário inválido: use 3 a 24 letras minúsculas, números, ponto ou _.',
    handle_taken: 'Este nome de usuário já está em uso.',
    email_taken: 'Este e-mail já tem conta. Use “Entrar”.',
    too_many_attempts: 'Muitas tentativas erradas. Aguarde 15 minutos.',
    offline: 'Sem conexão com o servidor. Verifique a internet.',
    invalid_email: 'E-mail inválido.',
    invalid_input: 'Preencha e-mail e senha.',
    invalid_token: 'Não consegui confirmar o login. Tente de novo.',
    email_not_verified: 'O e-mail dessa conta ainda não foi verificado pelo provedor.',
    social_not_configured: 'Esse tipo de login ainda não está ativo.',
    invalid_code: 'Código incorreto ou vencido. Peça um novo.',
    too_many_signups: 'Muitos cadastros deste aparelho em pouco tempo. Tente de novo mais tarde.',
    too_many_requests: 'Muitos pedidos de código. Aguarde alguns minutos.'
  };
  let authTipo = 'independente',
    authPromo = false,
    authProv = null;
  const G_SVG =
    '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
  const A_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>';
  const forcaSenha = p => {
    let n = 0;
    if (p.length >= 8) n++;
    if (p.length >= 12) n++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) n++;
    if (/\d/.test(p) && /[^\w\s]|_/.test(p)) n++;
    return Math.min(n, 4);
  };
  const carregaScript = src =>
    new Promise((ok, no) => {
      if (document.querySelector(`script[src="${src}"]`)) return ok();
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = ok;
      s.onerror = () => no(new Error('script'));
      document.head.appendChild(s);
    });
  /** Botões "Continuar com Apple/Google": só aparecem se o servidor tiver os provedores configurados. */
  async function authSocialInit(ov, err) {
    try {
      authProv = authProv || (await SYNC.req('GET', '/v1/auth/providers', null, false));
    } catch (e) {
      return;
    }
    const nat = JunoNative.is,
      ios = nat && JunoNative.plataforma() === 'ios',
      // no app nativo: Apple só no iPhone (no Android exigiria um site de retorno); Google no iPhone só com o ID do iOS
      temApple = !!authProv.apple && (!nat || ios),
      temGoogle = !!authProv.google && (!nat || !ios || !!authProv.googleIos);
    const box = ov.querySelector('#au-social');
    if (!box || !(temApple || temGoogle)) return;
    const entra = async (prov, idToken) => {
      err('');
      try {
        await depoisDoLogin(await SYNC.social(prov, idToken, authTipo));
      } catch (x) {
        err(
          AUTH_ERR[x.code] ||
            'Não foi possível entrar com ' + (prov === 'apple' ? 'a Apple' : 'o Google') + '.'
        );
      }
    };
    const nativo = async prov => {
      try {
        entra(prov, await JunoNative.entrarSocial(prov, authProv));
      } catch (e) {
        const m = String((e && e.message) || e);
        if (!/cancel|dismiss|1001|12501/i.test(m))
          err('Não foi possível entrar com ' + (prov === 'apple' ? 'a Apple' : 'o Google') + ' agora.');
      }
    };
    box.innerHTML = `${temApple ? `<button type="button" class="btn-soc apple" id="au-apple">${A_SVG}<span>Continuar com a Apple</span></button>` : ''}${temGoogle ? (nat ? `<button type="button" class="btn-soc google" id="au-gbtn">${G_SVG}<span>Continuar com o Google</span></button>` : '<div id="au-google" class="g-wrap"></div>') : ''}<div class="au-or"><span>ou com e-mail</span></div>`;
    if (temApple)
      box.querySelector('#au-apple').onclick = async () => {
        if (nat) return nativo('apple');
        try {
          await carregaScript(
            'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/pt_BR/appleid.auth.js'
          );
          AppleID.auth.init({
            clientId: authProv.apple,
            scope: 'name email',
            redirectURI: location.origin + location.pathname,
            usePopup: true
          });
          const r = await AppleID.auth.signIn();
          if (r && r.authorization) entra('apple', r.authorization.id_token);
        } catch (e) {
          if (!e || (e.error !== 'popup_closed_by_user' && e.error !== 'user_cancelled_authorize'))
            err('Não foi possível abrir o login da Apple agora.');
        }
      };
    if (!temGoogle) return;
    if (nat) {
      box.querySelector('#au-gbtn').onclick = () => nativo('google');
      return;
    }
    carregaScript('https://accounts.google.com/gsi/client')
      .then(() => {
        google.accounts.id.initialize({
          client_id: authProv.google,
          callback: r => r && r.credential && entra('google', r.credential)
        });
        const g = box.querySelector('#au-google');
        google.accounts.id.renderButton(g, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          locale: 'pt-BR',
          width: Math.min(340, Math.max(220, g.clientWidth || 300))
        });
      })
      .catch(() => {});
  }
  /** Esqueci minha senha: 1) e-mail, 2) código recebido + senha nova. */
  function authReset(ov, email, passo) {
    passo = passo || 1;
    ov.innerHTML = `<div class="obi au-card"><img src="icons/juno.svg" alt="" class="lock-logo"><div class="wordmark brand">juno</div><h2>Redefinir senha</h2>
    ${
      passo === 1
        ? `<p class="muted small" style="text-align:center">Informe o e-mail da sua conta. Vamos enviar um código de 6 dígitos para criar uma senha nova.</p>
    <form id="rs-f" novalidate><div class="field"><label>E-mail</label><input id="rs-e" type="email" autocomplete="username" inputmode="email" autocapitalize="none" value="${esc(email || '')}" required></div>`
        : `<p class="muted small" style="text-align:center">Se existir uma conta para <b>${esc(email)}</b>, enviamos um código de 6 dígitos. Ele vale por 10 minutos.</p>
    <form id="rs-f" novalidate><div class="field"><label>Código</label><input id="rs-c" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" required></div>
    <div class="field"><label>Nova senha</label><div class="pw"><input id="rs-p" type="password" autocomplete="new-password" placeholder="Mínimo de 8 caracteres" required></div><div class="small muted" style="margin-top:4px">8 ou mais caracteres, com letras e números.</div></div>
    <div class="field"><label>Confirmar nova senha</label><div class="pw"><input id="rs-p2" type="password" autocomplete="new-password" required></div></div>`
    }
    <p class="neg small" id="rs-err" role="alert" hidden></p><div class="actions"><button class="btn" id="rs-ok" type="submit">${passo === 1 ? 'Enviar código' : 'Salvar nova senha'}</button></div></form>
    <p class="small" style="text-align:center;margin-top:12px"><a href="#" id="rs-back">Voltar para entrar</a></p></div>`;
    const err = m => {
      const e = $('#rs-err');
      e.textContent = m;
      e.hidden = !m;
    };
    $('#rs-back').onclick = e => {
      e.preventDefault();
      authScreen('login');
    };
    $('#rs-f').onsubmit = async e => {
      e.preventDefault();
      const b = $('#rs-ok');
      err('');
      try {
        if (passo === 1) {
          const em = $('#rs-e').value.trim();
          if (!em) return err(AUTH_ERR.invalid_email);
          b.disabled = true;
          await SYNC.pedeCodigo(em);
          return authReset(ov, em, 2);
        }
        const code = $('#rs-c').value.trim(),
          p = $('#rs-p').value;
        if (!/^\d{6}$/.test(code)) return err('Digite o código de 6 dígitos.');
        if (p !== $('#rs-p2').value) return err('As senhas não são iguais.');
        b.disabled = true;
        await depoisDoLogin(await SYNC.redefine(email, code, p));
      } catch (x) {
        err(AUTH_ERR[x.code] || 'Não foi possível concluir (' + (x.code || 'erro') + ').');
        b.disabled = false;
      }
    };
  }
  function authScreen(modo) {
    modo = modo || 'login';
    let ov = $('#auth');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'auth';
      ov.className = 'lock auth';
      document.querySelector('.phone').appendChild(ov);
    }
    const reg = modo === 'register';
    ov.innerHTML = `<div class="obi au-card"><img src="icons/juno.svg" alt="" class="lock-logo"><div class="wordmark brand">juno</div><p class="au-tag">Suas finanças, em ordem.</p>
    <div class="au-tabs" role="tablist"><button type="button" role="tab" aria-selected="${!reg}" class="${reg ? '' : 'on'}" ${reg ? 'id="au-sw"' : ''}>Entrar</button><button type="button" role="tab" aria-selected="${reg}" class="${reg ? 'on' : ''}" ${reg ? '' : 'id="au-sw"'}>Criar conta</button></div>
    <p class="muted small au-sub">${reg ? 'Leva menos de um minuto.' : 'Seus dados ficam guardados com segurança e aparecem em qualquer aparelho.'}</p>
    <div class="au-opts">${reg ? `<label class="au-opt"><input type="checkbox" id="au-cm" ${authTipo === 'acompanhada' ? 'checked' : ''}><span>Conta assessorada <small>(clientes da CM)</small></span></label>` : ''}<label class="au-opt"><input type="checkbox" id="au-promo" ${authPromo ? 'checked' : ''}><span>Sou parceiro, cliente ou tenho um código</span></label></div>
    <div class="field au-promo-f" id="au-promo-f" ${authPromo ? '' : 'hidden'}><label>Código</label><input id="au-code" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="Digite o código recebido"></div>
    <div id="au-social" class="au-social"></div>
    <form id="au-f" novalidate>
    <div class="field"><label>E-mail</label><input id="au-e" type="email" autocomplete="username" inputmode="email" autocapitalize="none" placeholder="voce@email.com" required></div>${reg ? '<div class="field"><label>Nome de usuário <em>(opcional)</em></label><input id="au-u" autocapitalize="none" autocomplete="off" placeholder="ana.silva" maxlength="24"><div class="small muted" style="margin-top:2px">Letras, números, ponto e _. Serve para outra pessoa te encontrar e vincular a casa.</div></div>' : ''}
    <div class="field"><label>Senha</label><div class="pw"><input id="au-p" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="${reg ? 'Mínimo de 8 caracteres' : 'Sua senha'}" required><button type="button" class="pw-eye" id="au-eye" aria-label="Mostrar senha">${ICON.eye || 'ver'}</button></div>${reg ? '<div class="pw-meter" id="au-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></div><ul class="pw-req" id="au-req"><li data-r="len">8 ou mais caracteres</li><li data-r="mix">Letras e números</li><li data-r="ok">Não é uma senha comum nem contém seu e-mail</li></ul>' : ''}</div>
    ${reg ? '<div class="field"><label>Confirmar senha</label><div class="pw"><input id="au-p2" type="password" autocomplete="new-password" placeholder="Digite a senha de novo" required></div><div class="small" id="au-match" style="margin-top:4px" aria-live="polite"></div></div>' : ''}
    <p class="neg small" id="au-err" role="alert" hidden></p><div class="actions"><button class="btn" id="au-ok" type="submit">${reg ? 'Criar conta e entrar' : 'Entrar'}</button></div></form>
    ${reg ? '' : '<p class="small" style="text-align:center;margin-top:12px"><a href="#" id="au-forgot">Esqueci minha senha</a></p>'}
    ${reg ? '<p class="small muted au-lgpd">Ao criar a conta, você concorda com o uso dos seus dados descrito na <a href="privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a>.</p>' : ''}</div>`;
    const err = m => {
      const e = $('#au-err');
      e.textContent = m;
      e.hidden = !m;
    };
    if (reg)
      $('#au-cm').onchange = () => {
        authTipo = $('#au-cm').checked ? 'acompanhada' : 'independente';
      };
    $('#au-promo').onchange = () => {
      authPromo = $('#au-promo').checked;
      $('#au-promo-f').hidden = !authPromo;
      if (authPromo) $('#au-code').focus();
    };
    $('#au-sw').onclick = e => {
      e.preventDefault();
      authScreen(reg ? 'login' : 'register');
    };
    $('#au-eye').onclick = () => {
      const p = $('#au-p'),
        ver = p.type === 'password';
      p.type = ver ? 'text' : 'password';
      $('#au-eye').setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha');
      $('#au-eye').classList.toggle('on', ver);
    };
    const COMUNS = [
      '12345678',
      '123456789',
      '1234567890',
      '12341234',
      '11111111',
      '00000000',
      'password',
      'password1',
      'senha123',
      'senha1234',
      'senhasenha',
      'qwerty123',
      'abc12345',
      'abcd1234',
      'brasil123',
      'mudar123',
      'juno1234',
      'admin123',
      'iloveyou1',
      'senha@123',
      'q1w2e3r4'
    ];
    const reqs = () => {
      const p = $('#au-p').value,
        l = ($('#au-e').value.split('@')[0] || '').toLowerCase();
      return {
        len: p.length >= 8,
        mix: /[a-z]/i.test(p) && /\d/.test(p),
        ok: !!p && !COMUNS.includes(p.toLowerCase()) && !(l.length >= 4 && p.toLowerCase().includes(l))
      };
    };
    const confere = () => {
      const r = reqs(),
        p = $('#au-p').value,
        p2 = $('#au-p2').value;
      ov.querySelectorAll('#au-req li').forEach(li => li.classList.toggle('ok', !!p && r[li.dataset.r]));
      $('#au-meter').dataset.n = p ? forcaSenha(p) : 0;
      const m = $('#au-match');
      m.textContent = !p2 ? '' : p === p2 ? 'As senhas conferem.' : 'As senhas não são iguais.';
      m.className = 'small ' + (!p2 ? '' : p === p2 ? 'pos' : 'neg');
      return r.len && r.mix && r.ok && p === p2;
    };
    if (reg) {
      ['#au-p', '#au-p2', '#au-e'].forEach(s => ($(s).oninput = confere));
      $('#au-eye').addEventListener('click', () => ($('#au-p2').type = $('#au-p').type));
    }
    if ($('#au-forgot'))
      $('#au-forgot').onclick = e => {
        e.preventDefault();
        authReset(ov, $('#au-e').value.trim());
      };
    authSocialInit(ov, err);
    $('#au-f').onsubmit = async e => {
      e.preventDefault();
      const em = $('#au-e').value.trim(),
        pw = $('#au-p').value;
      if (!em || !pw) return err(AUTH_ERR.invalid_input);
      if (reg && !confere())
        return err($('#au-p2').value !== pw ? 'As senhas não são iguais.' : AUTH_ERR.weak_password);
      const code = $('#au-promo').checked ? $('#au-code').value.trim() : '';
      if ($('#au-promo').checked && !code) return err('Digite o código ou desmarque a opção.');
      const b = $('#au-ok');
      b.disabled = true;
      b.textContent = reg ? 'Criando…' : 'Entrando…';
      err('');
      try {
        let u = await (reg
          ? SYNC.register(em, pw, authTipo, ($('#au-u') || {}).value, code)
          : SYNC.login(em, pw, ($('#au-t') || {}).value));
        if (!reg && code) {
          // conta que já existe: entrou, agora aplica o código (se estiver errado, segue sem o Pro e avisa)
          try {
            u = await SYNC.req('POST', '/v1/me/promo', { code });
          } catch (x2) {
            setTimeout(() => toast(AUTH_ERR[x2.code] || 'Não foi possível aplicar o código.'), 1200);
          }
        }
        await depoisDoLogin(u);
      } catch (x) {
        if (!reg && (x.code === 'totp_required' || x.code === 'invalid_totp') && !$('#au-t')) {
          $('#au-p').closest('.field').insertAdjacentHTML('afterend', '<div class="field"><label>Código do app autenticador</label><input id="au-t" inputmode="numeric" autocomplete="one-time-code" maxlength="12" placeholder="6 dígitos ou código de recuperação"></div>');
          $('#au-t').focus();
        }
        err(AUTH_ERR[x.code] || 'Não foi possível entrar (' + (x.code || 'erro') + ').');
        b.disabled = false;
        b.textContent = reg ? 'Criar conta e entrar' : 'Entrar';
      }
    };
  }
  async function depoisDoLogin(u) {
    setPro(u.plan === 'pro');
    const dono = LS.getItem(OWNER),
      ov = $('#auth');
    let r;
    try {
      r = await SYNC.firstLoad();
    } catch (x) {
      ov.querySelector('#au-err').textContent = AUTH_ERR[x.code] || 'Falha ao carregar seus dados.';
      ov.querySelector('#au-err').hidden = false;
      return;
    }
    LS.setItem(OWNER, u.id);
    const fim = () => {
      const a = $('#auth');
      if (a) a.remove();
      render();
      startSync();
      drenaNotif();
    };
    if (r.remote) {
      adopt(r.remote);
      fim();
      toast('Dados carregados do servidor');
      if (!db.onboarded) obStart();
      return;
    }
    adopt(emptyDb(db.prefs));
    db.onboarded = true;
    save();
    fim();
  }
  let syncOn = false;
  function startSync() {
    if (syncOn) return;
    syncOn = true;
    SYNC.me()
      .then(u => {
        const p = u.plan === 'pro';
        if (p !== isPro()) {
          setPro(p);
          render();
        }
      })
      .catch(() => {});
    SYNC.sync();
    setInterval(() => {
      if (!document.hidden) SYNC.sync();
    }, 60000);
    window.addEventListener('online', () => SYNC.sync());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) SYNC.sync();
    });
  }
  if (REMOTE)
    SYNC.onStatus((s, x) => {
      if (s === 'auth' && !$('#auth')) {
        syncOn = false;
        authScreen();
      }
      if (s === 'remote')
        toast(
          `${x} ${x > 1 ? 'itens foram atualizados' : 'item foi atualizado'} em outro aparelho ou pela CM`
        );
      document.querySelectorAll('.sync-line').forEach(el => {
        el.textContent = syncTexto();
      });
      const n = $('#im-sync');
      if (n)
        n.textContent =
          s === 'syncing'
            ? 'Enviando ao banco de dados…'
            : s === 'idle'
              ? '✓ Importação salva no banco de dados'
              : s === 'offline'
                ? 'Sem conexão: a importação está neste aparelho e será enviada quando a internet voltar.'
                : 'Não foi possível enviar agora; vamos tentar de novo.';
    });
  function syncNote() {
    if (!REMOTE) return;
    const sh = document.querySelector('#sheet h3');
    if (!sh) return;
    const p = document.createElement('p');
    p.id = 'im-sync';
    p.className = 'small muted';
    p.textContent = 'Enviando ao banco de dados…';
    sh.after(p);
    SYNC.sync();
  }

  SUBS.conta = () => {
    const u = SYNC.user() || {};
    return `<h3 style="margin-bottom:10px">Conta e sincronização</h3>
  <div class="card"><div class="item" style="cursor:default"><div class="mid"><b>${esc(u.email || '')}</b><span>${u.handle ? '@' + esc(u.handle) + ' · ' : ''}${u.kind === 'acompanhada' ? 'Conta assessorada · ' : ''}Plano ${u.plan === 'pro' ? 'Pro' : 'Gratuito'}</span></div><button class="btn sm ghost" data-act="handleset">${u.handle ? 'Trocar usuário' : 'Criar usuário'}</button></div>
    <p class="small sync-line" style="margin:8px 0">${syncTexto()}</p>
    <div class="actions"><button class="btn" data-act="syncnow">Sincronizar agora</button></div></div>
  <div class="card"><h3>Acesso da CM à sua conta</h3><p class="small muted">${u.cm_access ? 'A equipe da CM pode abrir os seus dados para acompanhar e ajudar. Cada acesso fica registrado. Você pode encerrar quando quiser.' : 'Hoje só você acessa os seus dados. Se quiser que a CM acompanhe a sua conta, ative o compartilhamento.'}</p>
    <div class="actions"><button class="btn ${u.cm_access ? 'danger' : ''}" data-act="shareset" data-id="${u.cm_access ? 0 : 1}">${u.cm_access ? 'Encerrar compartilhamento com a CM' : 'Compartilhar minha conta com a CM'}</button></div></div>
  <div class="card"><h3>Segurança da conta</h3><div id="aparelhos"></div><div class="actions"><button class="btn ghost" data-act="pwsheet">Trocar senha</button><button class="btn danger" data-act="logout">Sair deste aparelho</button></div>
    <p class="small muted" style="margin-top:8px">Ao sair, os dados são removidos deste aparelho (continuam no servidor).</p></div>`;
  };
  const quando = t => {
    const m = Math.round((Date.now() - t) / 6e4);
    return m < 2
      ? 'agora'
      : m < 60
        ? m + ' min atrás'
        : m < 1440
          ? Math.round(m / 60) + ' h atrás'
          : Math.round(m / 1440) + ' dia(s) atrás';
  };
  async function loadAparelhos() {
    const el = $('#aparelhos');
    if (!el) return;
    try {
      const r = await SYNC.req('GET', '/v1/sessions');
      el.innerHTML =
        '<div class="small muted" style="margin:6px 0 4px">Aparelhos conectados</div>' +
        r.sessions
          .map(
            s =>
              `<div class="item" style="cursor:default"><div class="mid"><b>${esc((s.device || 'Aparelho').replace(/Mozilla\/5.0 \(([^)]*)\).*/, '$1').slice(0, 40))}${s.current ? ' (este)' : ''}</b><span>Último acesso ${quando(s.last_seen)}</span></div>${s.current ? '' : `<button class="btn sm danger" data-act="sessout" data-id="${esc(s.id)}">Sair</button>`}</div>`
          )
          .join('') +
        (r.sessions.length > 1
          ? '<div class="actions" style="margin:6px 0"><button class="btn ghost" data-act="sessall">Sair de todos os outros</button></div>'
          : '');
    } catch (e) {
      el.innerHTML = '';
    }
  }
  ACT.sessout = async (b, d) => {
    try {
      await SYNC.req('DELETE', '/v1/sessions/' + encodeURIComponent(d.id));
      toast('Aparelho desconectado');
    } catch (x) {
      toast('Não foi possível desconectar');
    }
    loadAparelhos();
  };
  ACT.sessall = async () => {
    if (!confirm('Sair de todos os outros aparelhos?')) return;
    try {
      await SYNC.req('DELETE', '/v1/sessions/others');
      toast('Outros aparelhos desconectados');
    } catch (x) {
      toast('Não foi possível agora');
    }
    loadAparelhos();
  };
  ACT.shareset = async (b, d) => {
    const on = d.id === '1';
    if (!on && !confirm('Encerrar o compartilhamento? A CM deixa de ver os seus dados.')) return;
    try {
      const r = await SYNC.req('POST', '/v1/account/share', { enabled: on });
      SYNC.setUser({ ...SYNC.user(), kind: r.kind, cm_access: r.cm_access });
      toast(on ? 'Compartilhamento ativado' : 'Compartilhamento encerrado');
    } catch (x) {
      toast('Não foi possível alterar agora');
    }
  };
  /* ---------- Saldo por dia, por banco ---------- */
  let sdBanco = 'all',
    sdVazios = false;
  ACT.sdbanco = (b, d) => {
    sdBanco = d.b;
  };
  ACT.sdvazios = () => {
    sdVazios = !sdVazios;
  };
  const bancoDe = a => (a.banco || a.nome || 'Conta').trim();
  SUBS.saldia = () => {
    const bancos = [...new Set(db.accounts.map(bancoDe))];
    if (sdBanco !== 'all' && !bancos.includes(sdBanco)) sdBanco = 'all';
    const contas = db.accounts.filter(a => sdBanco === 'all' || bancoDe(a) === sdBanco),
      key = ymKey(ym.y, ym.m),
      ini = key + '-01',
      fimMes = key + '-' + pad(new Date(ym.y, ym.m + 1, 0).getDate()),
      real = t => !t.previsto || t.data > TODAY,
      nav = `<div class="gd-nav"><button class="iconbtn" data-act="mprev" aria-label="Mês anterior">${ICON.left}</button><b>${MESES[ym.m]} ${ym.y}</b><button class="iconbtn" data-act="mnext" aria-label="Próximo mês" style="transform:scaleX(-1)">${ICON.left}</button></div>`,
      chips = `<div class="chips scroll"><button class="chip ${sdBanco === 'all' ? 'on' : ''}" data-act="sdbanco" data-b="all">Todos os bancos</button>${bancos.map(b => `<button class="chip ${sdBanco === b ? 'on' : ''}" data-act="sdbanco" data-b="${esc(b)}">${esc(b)}</button>`).join('')}</div>`;
    if (!db.accounts.length)
      return `<h3 style="margin-bottom:6px">Saldo por dia</h3><div class="empty">Cadastre uma conta para ver o saldo por dia.</div>`;
    // saldo de cada conta no começo do mês
    const bal = {};
    contas.forEach(a => {
      bal[a.id] = r2(a.inicial + sum(db.tx.filter(t => t.conta === a.id && t.data < ini && real(t))));
    });
    const ini0 = r2(Object.values(bal).reduce((x, y) => x + y, 0)),
      porDia = {};
    db.tx
      .filter(t => bal[t.conta] !== undefined && t.data >= ini && t.data <= fimMes && real(t))
      .forEach(t => {
        const d = (porDia[t.data] = porDia[t.data] || {});
        d[t.conta] = (d[t.conta] || 0) + t.valor;
      });
    const dias = [];
    let ent = 0,
      sai = 0;
    for (let n = 1; n <= new Date(ym.y, ym.m + 1, 0).getDate(); n++) {
      const d = key + '-' + pad(n),
        mv = porDia[d] || {};
      let mov = 0;
      contas.forEach(a => {
        const v = mv[a.id] || 0;
        bal[a.id] = r2(bal[a.id] + v);
        mov += v;
      });
      Object.values(db.tx.filter(t => bal[t.conta] !== undefined && t.data === d && real(t))).forEach(t => {
        if (t.transf) return;
        if (t.valor > 0) ent += t.valor;
        else sai += -t.valor;
      });
      dias.push({
        d,
        mov: r2(mov),
        tem: Object.keys(mv).length > 0,
        total: r2(Object.values(bal).reduce((x, y) => x + y, 0)),
        porBanco: bancos
          .map(b => [
            b,
            r2(contas.filter(a => bancoDe(a) === b).reduce((x, a) => x + bal[a.id], 0)),
            contas.some(a => bancoDe(a) === b)
          ])
          .filter(x => x[2])
      });
    }
    const fim = dias.length ? dias[dias.length - 1].total : ini0,
      vis = dias.filter(x => sdVazios || x.tem || x.d === TODAY).reverse();
    const linha = x =>
      `<div class="item" ${x.tem ? `data-act="sddia" data-d="${x.d}"` : 'style="cursor:default"'}><div class="mid"><b>${fmtDay(x.d)}${x.d > TODAY ? ' <small class="muted">(previsto)</small>' : ''}</b><span class="${x.mov > 0 ? 'pos' : ''}">${x.tem ? (x.mov === 0 ? 'movimentos que se anulam' : (x.mov > 0 ? '+' : '') + brl(x.mov)) : 'sem movimento'}</span>${sdBanco === 'all' && x.porBanco.length > 1 ? `<div class="small muted">${x.porBanco.map(([b, v]) => `${esc(b)} ${brl(v)}`).join(' · ')}</div>` : ''}</div><div class="val ${x.total < 0 ? 'neg' : ''}">${brl(x.total)}</div></div>`;
    return `<h3 style="margin-bottom:6px">Saldo por dia</h3><p class="small muted" style="margin:0 0 10px">Saldo no fim de cada dia, por banco. Considera o saldo inicial e todos os lançamentos das contas.</p>${chips}${nav}
    <div class="tiles dois"><div><span>Saldo em ${fmtD(ini)}</span><b>${brl(ini0)}</b></div><div><span>Saldo no fim do mês</span><b class="${fim < 0 ? 'neg' : ''}">${brl(fim)}</b></div><div><span>Entradas</span><b class="pos">${brl(r2(ent))}</b></div><div><span>Saídas</span><b>${brl(r2(sai))}</b></div></div>
    <div class="card" style="padding:4px 12px">${vis.map(linha).join('') || '<div class="empty">Sem movimentos neste mês.</div>'}</div>
    <label class="chk" style="margin-top:10px"><input type="checkbox" ${sdVazios ? 'checked' : ''} data-act="sdvazios"> Mostrar dias sem movimento</label><p class="small muted">Transferências entre suas contas mudam o saldo de cada banco, mas não entram em entradas e saídas.</p>`;
  };
  MORE.push([23, 'goto', 'data-to="saldia"', 'bill', 'Saldo por dia', 'Saldo no fim de cada dia, por banco']);
  /* detalhamento genérico: lista de lançamentos em uma janela, cada um editável */
  function listaSheet(titulo, resumo, txs, extra = '', antes = '') {
    const l = txs.slice().sort((a, b) => b.data.localeCompare(a.data) || String(b.id).localeCompare(String(a.id)));
    sheet(`<h3>${esc(titulo)}<button data-act="close">×</button></h3>${resumo ? `<p class="small muted" style="margin:0 0 8px">${resumo}</p>` : ''}${antes}${l.length ? `<div class="mlist" style="max-height:48vh;overflow:auto">${l.map(txItem).join('')}</div>` : '<div class="empty">Nenhum lançamento.</div>'}${extra}`);
  }
  function detSheet(titulo, linhas, extra = '') {
    sheet(`<h3>${esc(titulo)}<button data-act="close">×</button></h3><div class="mlist">${linhas.filter(x => x && x[1] != null && x[1] !== '').map(x => `<div class="item" style="cursor:default"><div class="mid"><span>${esc(x[0])}</span><b>${esc(String(x[1]))}</b></div></div>`).join('')}</div>${extra}`);
    skipRender = true;
  }
  ACT.meicobdet = (b, d) => {
    const c = db.mei.cobr.find(x => x.id === d.id);
    if (!c) return;
    if (c.status === 'aberta') return cobSheet(c.id);
    detSheet(c.desc, [['Cliente', cliNome(c.cliente) || 'Sem cliente'], ['Valor', brl(c.valor)], ['Vencimento', fmtD(c.venc)], ['Situação', 'Recebida'], ['Nota fiscal', c.nf]],
      c.txId && db.tx.some(t => t.id === c.txId) ? `<button class="btn" style="width:100%;margin-top:10px" data-act="edit" data-id="${c.txId}">Ver o lançamento do recebimento</button>` : '');
  };
  ACT.meiclitx = (b, d) => {
    const id = d.id || '',
      c = id ? db.mei.clientes.find(x => x.id === id) : null,
      l = allTx().filter(t => (t.cliente || '') === id && meiRev(t) && t.data.startsWith(meiAno + '-')),
      ab = db.mei.cobr.filter(x => (x.cliente || '') === id && x.status === 'aberta');
    listaSheet(c ? c.nome : 'Sem cliente informado', `${l.length} recebimento${l.length === 1 ? '' : 's'} em ${meiAno} · ${brl(l.reduce((s, t) => s + t.valor, 0))}${ab.length ? ` · ${ab.length} cobrança(s) em aberto (${brl(ab.reduce((s, x) => s + x.valor, 0))})` : ''}. Toque em um para editar.`, l,
      c ? `<button class="btn ghost" style="width:100%;margin-top:10px" data-act="meiclied" data-id="${c.id}">Editar cliente</button>` : '');
    skipRender = true;
  };
  ACT.dasdet = (b, d) => {
    const p = db.mei.dasPago[d.k];
    if (p && p.txId && db.tx.some(t => t.id === p.txId)) return txSheet({ id: p.txId });
    dasPagarSheet(d.k);
  };
  ACT.casacat = (b, d) => {
    const key = casaKey || curKey(), l = casaResumo(key).it.filter(t => t.cat === d.id).sort((a, c) => c.data.localeCompare(a.data));
    sheet(`<h3>${esc(casaCatNome(d.id).nome)} · ${mesAno(key)}<button data-act="close">×</button></h3><div class="mlist">${l.map(t => `<div class="item" style="cursor:default"><div class="mid"><b>${esc(t.desc || casaCatNome(t.cat).nome)}</b><span>${fmtD(t.data)} · ${esc(t.quem)}</span></div><div class="val">${brl(-t.valor)}</div></div>`).join('')}</div>`);
    skipRender = true;
  };
  ACT.casadet = (b, d) => {
    const t = casaResumo(d.m).it.sort((a, c) => c.data.localeCompare(a.data)).slice(0, 60)[+d.i];
    if (!t) return;
    detSheet(t.desc || casaCatNome(t.cat).nome, [['Valor', brl(-t.valor)], ['Data', fmtD(t.data)], ['Categoria', casaCatNome(t.cat).nome], ['Quem gastou', t.quem], ['Lançado por', t.quem !== t.por ? t.por : '']],
      t.meu && t.id && db.tx.some(x => x.id === t.id) ? `<button class="btn" style="width:100%;margin-top:10px" data-act="edit" data-id="${t.id}">Abrir no meu extrato</button>` : '');
  };
  ACT.acdet = (b, d) => {
    const s = acertoCalc().sug[+d.i];
    if (!s) return;
    const l = allTx().filter(t => !t.previsto && isFlux(t) && t.valor < 0 && t.quem === 'comum');
    listaSheet(`${pessoaNome(s.de)} deve ${brl(s.valor)} a ${pessoaNome(s.para)}`, `Soma das despesas da casa (${l.length}), divididas igualmente, menos os acertos já registrados. Toque em um lançamento para editar.`, l,
      `<button class="btn" style="width:100%;margin-top:10px" data-act="acertar" data-i="${d.i}">Registrar acerto</button>`);
    skipRender = true;
  };
  ACT.impdet = (b, d) => {
    const x = (db.importacoes || []).find(i => i.id === d.id),
      l = db.tx.filter(t => t.imp === d.id);
    listaSheet(x ? x.nome : 'Importação', `${fmtD(x ? x.em : TODAY)} · ${l.length} lançamento${l.length === 1 ? '' : 's'}. Toque em um para editar.`, l,
      `<button class="btn danger" style="width:100%;margin-top:10px" data-act="impundo" data-id="${d.id}">Excluir importação</button>`);
    skipRender = true;
  };
  ACT.agdet = (b, d) => {
    const a = db.agenda.find(x => x.id === d.id);
    if (!a) return;
    detSheet(a.tipo, [['Data', fmtD(a.data)], ['Horário', a.hora], ['Contato', a.contato], ['Situação', a.status], ['Observação', a.obs || a.nota]],
      `<button class="btn danger" style="width:100%;margin-top:10px" data-act="agdel" data-id="${a.id}">Cancelar agendamento</button>`);
  };
  ACT.consdet = (b, d) => {
    const c = db.consent.find(x => x.id === d.id);
    if (!c) return;
    detSheet('Dados compartilhados', [['Data', fmtD(c.data)], ['Situação', c.status === 'ativo' ? 'Ativo' : 'Revogado'], ...c.itens.map(i => ['Bloco', (CM_ITENS.find(x => x[0] === i) || [0, i])[1]])],
      c.status === 'ativo' ? `<button class="btn danger" style="width:100%;margin-top:10px" data-act="revogar" data-id="${c.id}">Revogar</button>` : '');
  };
  ACT.sddia = (b, d) => {
    const ids = new Set(contasLivres().concat(db.accounts.filter(a => a.tipo === 'beneficio')).map(a => a.id)),
      l = db.tx.filter(t => t.data === d.d && ids.has(t.conta) && (sdBanco === 'all' || (accOf(t.conta) && bancoDe(accOf(t.conta)) === sdBanco)));
    listaSheet(fmtDay(d.d), `${l.length} lançamento${l.length === 1 ? '' : 's'} neste dia. Toque em um para editar.`, l);
    skipRender = true;
  };
  ACT.irc = (b, d) => {
    const l = allTx().filter(t => isFlux(t) && t.data.slice(0, 4) === d.ano && t.cat === d.id);
    listaSheet(`${catOf(d.id).nome} em ${d.ano}`, `${l.length} lançamento${l.length === 1 ? '' : 's'} · ${brl(l.reduce((x, t) => x + Math.abs(eff(t)), 0))}. Toque em um para editar.`, l);
    skipRender = true;
  };
  ACT.assindet = (b, d) => {
    const a = Inteligencia.assinaturas(lancsPadrao()).find(x => x.chave === d.k);
    if (!a) return;
    const l = allTx().filter(t => isFlux(t) && t.valor < 0 && !t.parcela && Inteligencia.chave(t.desc) === d.k),
      porMes = {};
    l.forEach(t => (porMes[t.data.slice(0, 7)] = (porMes[t.data.slice(0, 7)] || 0) + Math.abs(eff(t))));
    const ks = Object.keys(porMes).sort().slice(-12),
      mx = Math.max(...ks.map(k => porMes[k]), 1),
      total = ks.reduce((x, k) => x + porMes[k], 0),
      ja = db.recorr.some(r => Inteligencia.chave(r.nome) === d.k);
    const graf = `<div class="wk" style="grid-template-columns:repeat(${ks.length},1fr);height:100px">${ks.map((k, i) => `<div class="wkc"><b>${i === ks.length - 1 ? brl(porMes[k]).replace('R$ ', '') : ''}</b><i style="height:${Math.max(3, (porMes[k] / mx) * 56)}px" class="${i === ks.length - 1 && a.aumento > 0 ? 'hi' : ''}"></i><span>${MESES[keyParts(k).m].slice(0, 3)}</span></div>`).join('')}</div>`;
    listaSheet(
      a.nome,
      `${brl(a.valor)} por mês · ${brl(a.valor * 12)} por ano · ${a.vezes} meses seguidos${a.aumento > 0 ? ` · <b class="neg">subiu ${brl(a.aumento)}</b>` : ''}. Pago nos últimos ${ks.length} meses: <b>${brl(total)}</b>.`,
      l,
      `<div class="actions" style="margin-top:12px">${ja ? '' : `<button class="btn" data-act="assinrec" data-k="${esc(d.k)}">Cadastrar como conta recorrente</button>`}<button class="btn ghost" data-act="assinver" data-k="${esc(d.k)}">Ver em Lançamentos</button></div>`,
      `<div style="margin:4px 0 10px">${graf}</div>`
    );
    skipRender = true;
  };
  /* ---------- Busca global: lançamentos, telas, contas e cartões ---------- */
  const gnorm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function gsRender(q) {
    const box = $('#gs-r');
    if (!box) return;
    const n = gnorm(q.trim());
    if (n.length < 2) {
      box.innerHTML = '<p class="small muted" style="margin:8px 2px">Digite ao menos 2 letras para buscar em lançamentos, contas, cartões e telas do app. Números buscam pelo valor.</p>';
      return;
    }
    const num = /^[\d.,]+$/.test(n) ? n.replace(/\./g, '') : null,
      tx = allTx()
        .filter(t => t.data && !t.previsto)
        .filter(t => gnorm(t.desc).includes(n) || gnorm((catOf(t.cat) || {}).nome).includes(n) || (num && String(Math.abs(t.valor).toFixed(2)).replace('.', ',').includes(num.replace('.', ',')))),
      txs = tx.sort((x, y) => y.data.localeCompare(x.data)).slice(0, 8),
      telas = MORE.filter(m => (!m[6] || m[6]()) && gnorm(m[4] + ' ' + (typeof m[5] === 'function' ? m[5]() : m[5])).includes(n)).slice(0, 5),
      contas = db.accounts.filter(a => gnorm(a.nome + ' ' + (a.banco || '')).includes(n)).slice(0, 4),
      cartoes = db.cards.filter(c => gnorm(c.nome + ' ' + (c.banco || '')).includes(n)).slice(0, 4);
    const sec = (t, h) => (h ? `<h4 style="margin:12px 2px 4px">${t}</h4>${h}` : '');
    const row = (act, attrs, t, sub) => `<button class="mrow" data-act="${act}" ${attrs}><span class="mid"><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
    const html =
      sec('Lançamentos', txs.length ? `<div class="mlist">${txs.map(txItem).join('')}</div>${tx.length > txs.length ? `<button class="btn ghost" style="width:100%;margin-top:6px" data-act="gsall" data-q="${esc(q.trim())}">Ver os ${tx.length} em Lançamentos</button>` : ''}` : '') +
      sec('Contas e cartões', contas.map(a => row('gsconta', `data-id="${a.id}"`, a.nome, 'Conta')).join('') + cartoes.map(c => row('gscard', `data-id="${c.id}"`, c.nome, 'Cartão')).join('')) +
      sec('Telas', telas.map(m => row('gsgo', `data-to="${moreKey(m)}"`, m[4], typeof m[5] === 'function' ? m[5]() : m[5])).join(''));
    box.innerHTML = html || '<div class="empty">Nada encontrado para "' + esc(q.trim()) + '".</div>';
  }
  ACT.gsearch = () => {
    sheet(`<h3>Buscar<button data-act="close">×</button></h3><label class="txsearch">${ICON.search}<input id="gs-q" type="search" placeholder="Lançamento, conta, tela…" autocomplete="off"></label><div id="gs-r" style="max-height:60vh;overflow:auto"></div>`);
    const i = $('#gs-q');
    i.addEventListener('input', () => gsRender(i.value));
    gsRender('');
    setTimeout(() => i.focus(), 80);
    skipRender = true;
  };
  ACT.gsall = (b, d) => {
    closeSheet();
    busca = d.q;
    tab = 'tx';
    txAba = 'real';
    goTop = true;
  };
  ACT.gsgo = (b, d) => {
    closeSheet();
    tab = 'more';
    sub = d.to;
    goTop = true;
  };
  ACT.gsconta = (b, d) => {
    closeSheet();
    tab = 'acc';
    accSeg = 'contas';
    det = { tipo: 'acc', id: d.id };
    goTop = true;
  };
  ACT.gscard = (b, d) => {
    closeSheet();
    tab = 'acc';
    accSeg = 'cartoes';
    det = { tipo: 'card', id: d.id };
    goTop = true;
  };
  ACT.assinver = (b, d) => {
    const a = Inteligencia.assinaturas(lancsPadrao()).find(x => x.chave === d.k);
    closeSheet();
    busca = a ? a.nome : d.k;
    tab = 'tx';
    txAba = 'real';
    goTop = true;
  };
  ACT.assinrec = (b, d) => {
    const a = Inteligencia.assinaturas(lancsPadrao()).find(x => x.chave === d.k);
    if (!a) return;
    const ult = allTx().filter(t => isFlux(t) && t.valor < 0 && Inteligencia.chave(t.desc) === d.k).sort((x, y) => y.data.localeCompare(x.data))[0];
    closeSheet();
    recSheet(null, { nome: a.nome, valor: a.valor, dia: +a.ultimo.slice(8), cat: ult && ult.cat, conta: ult && ult.conta });
  };
  /* ---------- Padrões: assinaturas, cobranças duplicadas e gasto fora do padrão ---------- */
  const lancsPadrao = () =>
    allTx()
      .filter(t => isFlux(t) && t.data)
      .map(t => ({
        desc: t.desc || '',
        valor: eff(t),
        data: t.data,
        parcela: t.parcela || t.parc || null,
        cat: t.cat
      }));
  const assinaturasHoje = () =>
    Inteligencia.assinaturas(lancsPadrao()).filter(
      a => a.ultimo >= keyAddDays(TODAY, -45) && a.ultimo <= keyAddDays(TODAY, 31)
    );
  function padroesAlertas(push) {
    if (AS) return;
    try {
      Inteligencia.duplicadas(lancsPadrao(), keyAddDays(TODAY, -7))
        .slice(0, 2)
        .forEach(d =>
          push(
            'warn',
            `Possível cobrança duplicada: ${esc(d.nome)} ${brl(d.valor)} (${d.data.slice(8)}/${d.data.slice(5, 7)})`,
            'assin'
          )
        );
      assinaturasHoje()
        .filter(a => a.aumento > 0)
        .slice(0, 2)
        .forEach(a =>
          push(
            'info',
            `${esc(a.nome)} ficou ${brl(a.aumento)} mais cara por mês (agora ${brl(a.valor)})`,
            'assin'
          )
        );
      const key = curKey(),
        h = {};
      for (let i = 0; i <= 3; i++) {
        const k = keyAdd(key, -i);
        h[k] = gastosPorCat(allTx().filter(t => compKey(t) === k));
      }
      // só avisa depois do dia 10, quando o mês já tem volume para comparar
      if (today.getDate() >= 10)
        Inteligencia.foraDoPadrao(h, key)
          .slice(0, 2)
          .forEach(o =>
            push(
              'info',
              `Gasto com ${esc(catOf(o.cat).nome)} está ${Math.round((o.valor / o.media - 1) * 100)}% acima da sua média (${brl(o.valor)} contra ${brl(o.media)})`,
              'orc'
            )
          );
    } catch (e) {}
  }
  SUBS.assin = () => {
    const l = Inteligencia.assinaturas(lancsPadrao()).filter(
        a => a.ultimo >= keyAddDays(TODAY, -45) && a.ultimo <= keyAddDays(TODAY, 31)
      ),
      tot = l.reduce((s, a) => s + a.valor, 0);
    return `<h3 style="margin-bottom:6px">Assinaturas e cobranças mensais</h3><p class="small muted" style="margin:0 0 10px">O Juno procura cobranças que se repetem todo mês nos seus lançamentos, como streaming, academia e planos.</p>
    ${l.length ? `<div class="stats" style="margin-bottom:10px"><div><span>Por mês</span><b>${brl(tot)}</b></div><div><span>Por ano</span><b>${brl(tot * 12)}</b></div><div><span>Encontradas</span><b>${l.length}</b></div></div>` : ''}
    <div class="mlist">${
      l
        .map(
          a =>
            `<div class="mrow" data-act="assindet" data-k="${esc(a.chave)}" style="cursor:pointer"><span class="tx"><b>${esc(a.nome)}</b><small>${a.vezes} meses seguidos · última em ${a.ultimo.slice(8)}/${a.ultimo.slice(5, 7)}${a.aumento > 0 ? ` · <span class="neg">subiu ${brl(a.aumento)}</span>` : ''}</small></span><b>${brl(a.valor)}</b></div>`
        )
        .join('') ||
      '<div class="empty" style="padding:16px">Ainda não encontrei cobranças mensais. Elas aparecem depois de 3 meses de lançamentos parecidos.</div>'
    }</div>
    <p class="small muted" style="margin-top:10px">Dica: se alguma você não usa mais, cancele para economizar. Para lembrar a data de cobrança, cadastre-a como conta recorrente em Planejar.</p>`;
  };
  MORE.push([
    22,
    'goto',
    'data-to="assin"',
    'bill',
    'Assinaturas',
    'Cobranças mensais encontradas nos seus gastos'
  ]);

  /* ---------- Lista de mercado: individual ou compartilhada com a casa ---------- */
  const SETORES = [
    ['hort', 'Hortifruti'],
    ['pad', 'Padaria'],
    ['aco', 'Açougue e peixaria'],
    ['lac', 'Laticínios e frios'],
    ['mer', 'Mercearia'],
    ['beb', 'Bebidas'],
    ['lim', 'Limpeza'],
    ['hig', 'Higiene'],
    ['pet', 'Pet'],
    ['out', 'Outros']
  ];
  const SETOR_PALAVRAS = [
    [
      'hort',
      /(alface|tomate|cebola|alho|batata|cenoura|banana|maca|laranja|limao|abacate|fruta|verdura|legume|pepino|abobrinha|mamao|melancia|uva|manga|brocolis|couve|ovo)/
    ],
    ['pad', /(pao|bolo|biscoito|torrada|bisnaga|broa|rosca)/],
    [
      'aco',
      /(carne|frango|peixe|linguica|bife|file|costela|presunto|bacon|salsicha|peito|coxa|moida|camarao)/
    ],
    ['lac', /(leite|queijo|iogurte|manteiga|requeijao|creme de leite|nata|margarina|mussarela|cream)/],
    ['beb', /(agua|suco|refri|cerveja|vinho|cafe|cha |energetico|refrigerante|guarana)/],
    [
      'lim',
      /(detergente|sabao|amaciante|desinfetante|agua sanitaria|esponja|saco de lixo|multiuso|limpa|alvejante|papel aluminio)/
    ],
    [
      'hig',
      /(shampoo|sabonete|creme dental|pasta de dente|escova|papel higienico|absorvente|desodorante|fralda|condicionador|fio dental)/
    ],
    ['pet', /(racao|areia|petisco)/],
    [
      'mer',
      /(arroz|feijao|macarrao|acucar|sal|oleo|farinha|molho|extrato|milho|ervilha|cereal|aveia|azeite|vinagre|tempero|lentilha|grao)/
    ]
  ];
  const setorDe = nome => {
    const n = ' ' + impNorm(nome) + ' ';
    const h = SETOR_PALAVRAS.find(([, re]) => re.test(n));
    return h ? h[0] : 'out';
  };
  const setorNome = k => (SETORES.find(s => s[0] === k) || SETORES[SETORES.length - 1])[1];
  let listaSel = null,
    listaCasa = null,
    listaCasaAt = 0,
    listaBusy = false,
    listaTimer = null;
  const listaId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const itemId = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const euNome = () => {
    const m = CASA && CASA.members && CASA.members.find(x => x.me);
    return m ? casaNome(m) : '';
  };
  /** Todas as listas visíveis: as minhas (no aparelho e na conta) e as da casa (no servidor). */
  function listasTodas() {
    const minhas = (db.listas || []).map(l => ({ id: l.id, nome: l.nome, itens: l.itens, casa: false })),
      casa = casaOn()
        ? (listaCasa || []).map(l => ({
            id: l.id,
            nome: l.name,
            itens: l.items.filter(i => !i.d),
            casa: true
          }))
        : [];
    return [...minhas, ...casa];
  }
  function listaAtual() {
    const ls = listasTodas();
    return ls.find(l => l.id === listaSel) || ls[0] || null;
  }
  async function loadListasCasa(forca) {
    if (!casaOn() || listaBusy || (!forca && Date.now() - listaCasaAt < 6000)) return;
    listaBusy = true;
    try {
      const r = await SYNC.req('GET', '/v1/household/lists');
      // não derruba uma edição que ainda não chegou ao servidor
      const pend = new Map((listaCasa || []).filter(l => l.pend).map(l => [l.id, l]));
      listaCasa = r.lists.map(l =>
        pend.has(l.id) ? { ...l, items: juntaLocal(l.items, pend.get(l.id).items), pend: true } : l
      );
      listaCasaAt = Date.now();
    } catch (e) {
      listaCasaAt = Date.now();
    }
    listaBusy = false;
    if (tab === 'more' && sub === 'lista' && $('#sheet').hidden && !emDigitacao()) render();
  }
  const emDigitacao = () => {
    const a = document.activeElement;
    return !!(a && a.id === 'ls-add' && a.value);
  };
  /** Junta dois conjuntos de itens: vale a edição mais recente de cada um. */
  function juntaLocal(a, b) {
    const m = new Map(a.map(i => [i.id, i]));
    b.forEach(i => {
      const x = m.get(i.id);
      if (!x || i.u >= x.u) m.set(i.id, i);
    });
    return [...m.values()];
  }
  let listaPushT = null;
  /** Empurra a lista compartilhada para o servidor (junta as edições de todos). */
  function listaPush(id) {
    clearTimeout(listaPushT);
    listaPushT = setTimeout(async () => {
      const l = (listaCasa || []).find(x => x.id === id);
      if (!l) return;
      try {
        const r = await SYNC.req('PUT', '/v1/household/lists/' + encodeURIComponent(id), {
          name: l.name,
          items: l.items
        });
        const i = listaCasa.findIndex(x => x.id === id);
        if (i >= 0) listaCasa[i] = r;
        if (tab === 'more' && sub === 'lista' && $('#sheet').hidden && !emDigitacao()) render();
      } catch (e) {
        if (l) l.pend = true;
        toast('Sem conexão: a lista será enviada quando voltar');
      }
    }, 350);
  }
  /** Aplica uma mudança nos itens da lista atual, individual ou da casa. */
  function listaMut(l, fn) {
    const agora = Date.now();
    if (l.casa) {
      const c = listaCasa.find(x => x.id === l.id);
      if (!c) return;
      const novos =
        fn(
          c.items.filter(i => !i.d).map(i => ({ ...i })),
          agora
        ) || [];
      // o que sumiu vira "apagado"; o que mudou leva a hora da edição
      const antes = new Map(c.items.map(i => [i.id, i])),
        saiu = c.items
          .filter(i => !i.d && !novos.some(n => n.id === i.id))
          .map(i => ({ id: i.id, d: 1, u: agora }));
      novos.forEach(n => {
        const o = antes.get(n.id);
        if (!o || JSON.stringify({ ...o, u: 0 }) !== JSON.stringify({ ...n, u: 0 })) n.u = agora;
      });
      c.items = juntaLocal(c.items, [...novos, ...saiu]);
      c.pend = true;
      listaPush(l.id);
      widgetSoon();
    } else {
      const m = db.listas.find(x => x.id === l.id);
      m.itens =
        fn(
          m.itens.map(i => ({ ...i })),
          agora
        ) || [];
      save();
    }
  }
  const itensTotal = l => l.itens.filter(i => i.p > 0).reduce((s, i) => s + i.p * (i.q || 1), 0);
  function parseItem(txt) {
    let t = txt.trim().replace(/\s+/g, ' '),
      q = 1,
      m;
    if ((m = /^(\d+(?:[.,]\d+)?)\s*(?:x|un|und|kg|g|l|ml)?\s+(.+)$/i.exec(t))) {
      q = parseFloat(m[1].replace(',', '.')) || 1;
      t = m[2];
    } else if ((m = /^(.+?)\s*[x×]\s*(\d+(?:[.,]\d+)?)$/i.exec(t))) {
      q = parseFloat(m[2].replace(',', '.')) || 1;
      t = m[1];
    }
    return { n: t.charAt(0).toUpperCase() + t.slice(1), q };
  }
  const fmtQ = q => (q && q !== 1 ? String(q).replace('.', ',') + '×' : '');
  function listaTexto(l) {
    const itens = l.itens.filter(i => i.f).map(i => '• ' + (fmtQ(i.q) ? fmtQ(i.q) + ' ' : '') + i.n);
    return [l.nome, ...itens, '', 'via Juno'].join('\n');
  }
  function listaItemHtml(i) {
    return `<div class="ls-item ${i.f ? 'falta' : ''}"><button class="ls-check" data-act="lstoggle" data-id="${i.id}" aria-pressed="${i.f ? 'true' : 'false'}" aria-label="${esc(i.n)}: ${i.f ? 'falta, toque quando repor' : 'em casa, toque quando acabar'}"><b>${esc(i.n)}${fmtQ(i.q) ? ` <small>${fmtQ(i.q)}</small>` : ''}</b><span class="ls-st">${i.f ? 'Falta' : ''}</span></button><button class="ls-x" data-act="lsdel" data-id="${i.id}" aria-label="Remover ${esc(i.n)}">×</button></div>`;
  }
  SUBS.lista = () => {
    if (casaOn() && Date.now() - listaCasaAt > 6000) loadListasCasa();
    if (!listaInit) {
      listaInit = true;
      listaTimer = setInterval(() => {
        if (tab === 'more' && sub === 'lista' && !document.hidden) loadListasCasa(true);
      }, 8000);
    }
    if (!(db.listas || []).length && !(casaOn() && (listaCasa || []).length)) {
      db.listas = [{ id: listaId(), nome: 'O que falta?', itens: [] }];
      save();
    }
    const l = listaAtual();
    if (!l) return '<h3>O que falta?</h3><div class="small muted">Carregando…</div>';
    listaSel = l.id;
    const todas = listasTodas(),
      falta = l.itens.filter(i => i.f),
      ok = l.itens.filter(i => !i.f),
      ord = (a, b) => a.n.localeCompare(b.n, 'pt-BR');
    falta.sort(ord);
    ok.sort(ord);
    return `<div class="ls-head"><h3>${esc(l.nome)}</h3><button class="ls-opc" data-act="lsopc" aria-label="Opções da lista">⋯</button></div>
    ${todas.length > 1 ? `<div class="chips scroll" style="margin-bottom:8px">${todas.map(x => `<button class="chip ${x.id === l.id ? 'on' : ''}" data-act="lssel" data-id="${x.id}">${x.casa ? '<i class="ls-dot"></i>' : ''}${esc(x.nome)}</button>`).join('')}</div>` : ''}
    <div class="ls-add"><input id="ls-add" placeholder="O que acabou? (ex.: leite)" autocomplete="off" enterkeyhint="done"><button class="btn" data-act="lsadd" aria-label="Adicionar">+</button></div>
    ${l.casa ? '<div class="small muted" style="margin:6px 2px 0"><i class="ls-dot"></i>Compartilhada com a casa</div>' : ''}
    ${l.itens.length ? '<p class="small muted" style="margin:10px 2px 6px">Toque no que acabou. Toque de novo quando repuser.</p>' : '<div class="empty">Nada por aqui. Adicione o que costuma acabar em casa.</div>'}
    ${falta.length ? `<div class="ls-sec">Faltando · ${falta.length}</div><div class="ls-box">${falta.map(listaItemHtml).join('')}</div>` : l.itens.length ? '<div class="small muted" style="margin:8px 2px">Nada faltando.</div>' : ''}
    ${ok.length ? `<div class="ls-sec">Em casa</div><div class="ls-box">${ok.map(listaItemHtml).join('')}</div>` : ''}
    ${falta.length ? '<div class="actions" style="margin-top:12px"><button class="btn ghost" data-act="lssend">Enviar o que falta</button></div>' : ''}`;
  };
  let listaInit = false;
  const addItem = txt => {
    const l = listaAtual();
    if (!l) return false;
    txt = (txt || '').trim();
    if (!txt) return false;
    // vários itens de uma vez: separados por vírgula ou linha
    const partes = txt
      .split(/[,;\n]+/)
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, 30);
    listaMut(l, (itens, agora) => {
      partes.forEach(p => {
        const { n } = parseItem(p),
          ex = itens.find(i => impNorm(i.n) === impNorm(n));
        if (ex) {
          ex.f = 1;
          ex.fb = l.casa ? euNome() : '';
        } else itens.push({ id: itemId(), n, q: 1, p: 0, s: '', f: 1, u: agora, by: l.casa ? euNome() : '' });
      });
      return itens;
    });
    return true;
  };
  ACT.lsadd = () => {
    const i = $('#ls-add');
    if (addItem(i && i.value)) setTimeout(() => $('#ls-add') && $('#ls-add').focus(), 30);
  };
  document.addEventListener('keydown', e => {
    if (e.target && e.target.id === 'ls-add' && e.key === 'Enter') {
      e.preventDefault();
      ACT.lsadd();
      render();
    }
  });
  ACT.lssel = (b, d) => {
    listaSel = d.id;
  };
  ACT.lstoggle = (b, d) => {
    const l = listaAtual();
    if (!l) return;
    listaMut(l, (itens, agora) => {
      const i = itens.find(x => x.id === d.id);
      if (i) {
        i.f = i.f ? 0 : 1;
        i.fb = i.f && l.casa ? euNome() : '';
        i.u = agora;
      }
      return itens;
    });
  };
  ACT.lsdel = (b, d) => {
    const l = listaAtual();
    if (l) listaMut(l, itens => itens.filter(i => i.id !== d.id));
  };
  ACT.lsnova = () => {
    sheet(`<h3>Nova lista<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="ln-n" placeholder="Ex.: Farmácia, Feira"></div>
    ${casaOn() ? '<label class="chk"><input type="checkbox" id="ln-c" checked> Compartilhar com a casa</label><p class="small muted" style="margin:4px 0 8px">Quem está na sua casa vê e edita esta lista. As suas contas continuam privadas.</p>' : ''}
    <div class="actions"><button class="btn" id="ln-ok">Criar lista</button></div>`);
    $('#ln-ok').onclick = async () => {
      const nome = ($('#ln-n').value || '').trim() || 'Outra lista',
        casa = !!($('#ln-c') && $('#ln-c').checked),
        id = listaId();
      if (casa) {
        try {
          const r = await SYNC.req('PUT', '/v1/household/lists/' + id, { name: nome, items: [] });
          listaCasa = [...(listaCasa || []), r];
          listaCasaAt = Date.now();
        } catch (e) {
          return toast('Não foi possível criar a lista da casa agora');
        }
      } else {
        db.listas.push({ id, nome, itens: [] });
        save();
      }
      listaSel = id;
      closeSheet();
      render();
    };
  };
  ACT.lsopc = () => {
    const l = listaAtual();
    if (!l) return;
    sheet(`<h3>Opções da lista<button data-act="close">×</button></h3>
    <div class="field"><label>Nome</label><input id="lo-n" value="${esc(l.nome)}"></div>
    <div class="actions" style="flex-wrap:wrap"><button class="btn" id="lo-ok">Salvar nome</button>${l.itens.some(i => i.f) ? '<button class="btn ghost" id="lo-clr">Limpar marcados</button>' : ''}<button class="btn danger" id="lo-del">Excluir lista</button></div>
    ${l.casa ? '' : casaOn() ? '<div class="bloco-casa" style="margin-top:14px"><p class="small muted" style="margin:0 0 8px">Esta lista é só sua. Compartilhe para quem divide a casa com você ver e marcar o que falta.</p><button class="btn ghost" id="lo-sh" style="width:100%">Compartilhar com a casa</button></div>' : '<div class="bloco-casa" style="margin-top:14px"><p class="small muted" style="margin:0 0 8px">Esta lista é só sua e fica neste aparelho. Para dividi-la com quem mora com você, crie ou entre em uma casa.</p><button class="btn ghost" id="lo-casa" style="width:100%">Ir para Casa</button></div>'}`);
    if ($('#lo-casa'))
      $('#lo-casa').onclick = () => {
        closeSheet();
        tab = 'more';
        sub = 'casa';
        goTop = true;
        render();
      };
    if ($('#lo-sh'))
      $('#lo-sh').onclick = async () => {
        const agora = Date.now(),
          mine = db.listas.find(x => x.id === l.id);
        if (!mine) return;
        try {
          const r = await SYNC.req('PUT', '/v1/household/lists/' + encodeURIComponent(l.id), {
            name: mine.nome,
            items: (mine.itens || []).map(i => ({ ...i, u: agora }))
          });
          listaCasa = [...(listaCasa || []).filter(x => x.id !== r.id), r];
          listaCasaAt = Date.now();
          db.listas = db.listas.filter(x => x.id !== l.id);
          save();
          listaSel = r.id;
          closeSheet();
          render();
          toast('Lista compartilhada com a casa');
        } catch (e) {
          toast('Não foi possível compartilhar agora');
        }
      };
    $('#lo-ok').onclick = async () => {
      const nome = $('#lo-n').value.trim();
      if (!nome) return toast('Informe o nome');
      if (l.casa) {
        const c = listaCasa.find(x => x.id === l.id);
        c.name = nome;
        c.pend = true;
        listaPush(l.id);
      } else {
        db.listas.find(x => x.id === l.id).nome = nome;
        save();
      }
      closeSheet();
      render();
    };
    if ($('#lo-clr'))
      $('#lo-clr').onclick = () => {
        listaMut(l, itens => itens.filter(i => !i.f));
        closeSheet();
        render();
      };
    $('#lo-del').onclick = async () => {
      if (!confirm(`Excluir a lista "${l.nome}"?${l.casa ? ' Ela some para todos da casa.' : ''}`)) return;
      if (l.casa) {
        try {
          await SYNC.req('DELETE', '/v1/household/lists/' + encodeURIComponent(l.id));
          listaCasa = listaCasa.filter(x => x.id !== l.id);
        } catch (e) {
          return toast('Não foi possível excluir agora');
        }
      } else {
        db.listas = db.listas.filter(x => x.id !== l.id);
        save();
      }
      listaSel = null;
      closeSheet();
      render();
    };
  };
  ACT.lssend = async () => {
    const l = listaAtual();
    if (!l) return;
    const texto = listaTexto(l);
    try {
      if (JunoNative.is && JunoNative.compartilhar) return await JunoNative.compartilhar(texto);
      if (navigator.share) return await navigator.share({ text: texto });
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
  };
  MORE.push([
    53,
    'goto',
    'data-to="lista"',
    'list',
    'O que falta?',
    'Marque o que acabou, desmarque ao repor'
  ]);

  /* ---------- Notificações do banco: valores recebidos e possíveis compras ---------- */
  const nPend = () => (db.notifs || []).filter(n => n.status === 'pendente');
  function notifInd() {
    const itens = [];
    db.tx.forEach(t => {
      if (t.cat && t.cat !== 'outros' && t.cat !== 'extra' && t.valor && !t.previsto)
        itens.push({ desc: t.desc, v: t.valor, cat: t.cat });
    });
    db.compras.forEach(c => {
      if (c.cat && c.cat !== 'outros' && c.total)
        itens.push({ desc: c.desc, v: c.estorno ? c.total : -c.total, cat: c.cat });
    });
    return Aprende.construir(itens);
  }
  function notifAdd(texto) {
    db.notifs = db.notifs || [];
    let n = 0,
      ign = 0;
    Notif.separar(texto).forEach(s => {
      const r = Notif.parse(s, TODAY);
      if (!r) {
        ign++;
        return;
      }
      if (db.notifs.some(x => x.status === 'pendente' && x.texto === r.texto)) {
        ign++;
        return;
      }
      const tn = impNorm(r.texto),
        cartao =
          (r.final ? db.cards.find(c => String(c.final) === r.final) : null) ||
          db.cards.find(c => c.nome && tn.includes(impNorm(c.nome))) ||
          null,
        forma = cartao
          ? 'c:' + cartao.id
          : r.forma === 'credito' && db.cards.length && r.tipo === 'out'
            ? 'c:' + db.cards[0].id
            : 'a:' + ((db.accounts.find(a => a.tipo !== 'beneficio') || db.accounts[0] || {}).id || '');
      const sv = r.tipo === 'in' ? r.valor : -r.valor,
        prev = Aprende.prever(notifInd(), r.desc, sv),
        reg = db.regras && db.regras[impKey(r.desc)];
      const cat =
        prev && CATS.some(c => c.id === prev.cat)
          ? prev.cat
          : reg && CATS.some(c => c.id === reg)
            ? reg
            : sugere(r.desc) || (r.tipo === 'in' ? 'extra' : 'outros');
      const dup =
        db.tx.some(
          t => !t.previsto && Math.abs(t.valor - sv) < 0.005 && Math.abs(diffDays(t.data, r.data)) <= 1
        ) ||
        db.compras.some(
          c =>
            Math.abs((c.estorno ? c.total : -c.total) - sv) < 0.005 && Math.abs(diffDays(c.data, r.data)) <= 1
        );
      db.notifs.push({
        id: 'nt' + Date.now() + n,
        ...r,
        cat,
        forma,
        dup,
        status: 'pendente',
        sug: cat,
        em: TODAY
      });
      n++;
    });
    if (n) save();
    return { n, ign };
  }
  MORE.push([
    58,
    'goto',
    'data-to="notif"',
    'bell',
    'Avisos do banco',
    () => (nPend().length ? nPend().length + ' para confirmar' : 'Cole a mensagem do banco e lance')
  ]);
  const notifLink = () => location.origin + location.pathname + '?notif=';
  SUBS.notif = () => {
    const pend = nPend();
    const item = n => {
      const out = n.tipo === 'out',
        contas = [
          ...db.accounts.map(a => ['a:' + a.id, a.nome]),
          ...db.cards.map(c => ['c:' + c.id, c.nome + ' (cartão)'])
        ];
      return `<div class="card nt" data-id="${n.id}"><div class="small muted">${out ? 'Possível compra' : 'Valor recebido'}${n.dup ? ' · <b class="neg">parece já lançado</b>' : ''} · ${fmtD(n.data)}</div>
      <div class="two"><div class="field"><label>Descrição</label><input id="nt-d-${n.id}" value="${esc(n.desc)}"></div><div class="field"><label>Valor</label><input id="nt-v-${n.id}" inputmode="decimal" value="${String(n.valor).replace('.', ',')}"></div></div>
      <div class="two"><div class="field"><label>${out ? 'Pago com' : 'Entrou em'}</label><select id="nt-f-${n.id}">${opts(contas, n.forma)}</select></div><div class="field"><label>Categoria</label><select id="nt-c-${n.id}">${catOpts(out ? 'out' : 'in', n.cat)}</select></div></div>
      <div class="small muted" style="margin-bottom:8px">“${esc(n.texto.slice(0, 110))}${n.texto.length > 110 ? '…' : ''}”</div>
      <div class="actions"><button class="btn" data-act="ntok" data-id="${n.id}">${out ? 'Lançar despesa' : 'Lançar receita'}</button><button class="btn ghost" data-act="ntno" data-id="${n.id}">Descartar</button></div></div>`;
    };
    return `<h3 style="margin-bottom:6px">Avisos do banco</h3><p class="small muted" style="margin:0 0 10px">O banco mandou um SMS, e-mail ou notificação de uma compra ou Pix? Copie a mensagem, cole aqui e o app preenche o lançamento para você confirmar.</p>
  <div class="card"><div class="field"><label>Mensagem do banco</label><textarea id="nt-txt" rows="3" placeholder="Ex.: Compra aprovada no cartão final 1234 em MERCADO BOM PRECO, R$ 87,40" style="width:100%"></textarea></div><div class="actions"><button class="btn" data-act="ntcolar">Ler mensagem</button></div></div>
  ${pend.length ? `<h3 style="margin:14px 0 6px">Para confirmar <small>${pend.length}</small>${pend.length > 1 ? ' <button class="btn ghost sm" data-act="ntnoall" style="float:right">Descartar todas</button>' : ''}</h3>${pend.map(item).join('')}` : ''}
  <details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">Quero receber sozinho, sem colar <small class="muted">(avançado)</small></summary><p class="small muted" style="margin:8px 0">Dá para configurar o celular para mandar cada aviso do banco direto para cá. Exige criar uma automação no iPhone (Atalhos) ou no Android, então só vale a pena se você gosta de configurar.</p>
  <div class="card" style="padding:12px 16px;border-left:3px solid var(--olive-dark)"><b>Antes de tudo:</b> ative as <b>notificações por SMS</b> no seu banco (e para o cartão). O app lê o SMS que chega; sem o aviso por SMS, não há texto para ler. Compras no Apple Pay não dependem disso.</div>
  <details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">iPhone: compras com Apple Pay (Carteira)</summary><div class="small" style="margin-top:8px;line-height:1.5">
    <p style="margin:0 0 6px">Cada compra com cartão da Carteira dispara um atalho que abre o app com valor, loja e cartão.</p>
    <ol style="margin:0 0 6px;padding-left:18px"><li>Atalhos → <b>Automação</b> → <b>+</b> → <b>Transação</b>.</li><li>Escolha os cartões e marque “Executar imediatamente”.</li><li>Ação <b>Abrir URL</b> com o endereço abaixo; no lugar de VALOR, LOJA e CARTÃO, use as variáveis “Valor”, “Comerciante” e “Cartão ou passe” do atalho.</li></ol>
    <code style="word-break:break-all;font-size:.72rem">${esc(location.origin + location.pathname)}?apay&amp;valor=VALOR&amp;m=LOJA&amp;c=CARTÃO</code></div></details>
  <details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">iPhone: SMS do banco (Pix, compras, depósitos)</summary><div class="small" style="margin-top:8px;line-height:1.5">
    <ol style="margin:0 0 6px;padding-left:18px"><li>Atalhos → Automação → <b>+</b> → <b>Mensagem</b>; em “Mensagem contém”, coloque uma palavra do SMS do banco (ex.: o nome do banco) ou o remetente.</li><li>Marque “Executar imediatamente”.</li><li>Ação <b>Abrir URL</b> com o endereço abaixo, usando a “Mensagem” (codificada para URL) no lugar de TEXTO.</li></ol>
    <code style="word-break:break-all;font-size:.72rem">${esc(notifLink())}TEXTO</code></div></details>
  <details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">Android</summary><div class="small" style="margin-top:8px;line-height:1.5">Use o MacroDroid ou o Tasker: gatilho “SMS recebido” (ou “Notificação recebida” do app do banco), ação “Abrir endereço” com o link do SMS acima e o texto no lugar de TEXTO. Também dá para usar “Compartilhar” em um texto e escolher o Juno.<p class="muted" style="margin:8px 0 0">O app nunca pede a senha do banco e nada é lançado sem a sua confirmação.</p></div></details></details>`;
  };
  ACT.ntcolar = () => {
    const t = ($('#nt-txt') || {}).value || '';
    if (t.trim().length < 6) return toast('Cole a mensagem do banco primeiro');
    const r = notifAdd(t);
    if (r.n) toast(r.n === 1 ? 'Lançamento preenchido: confira abaixo' : r.n + ' lançamentos preenchidos: confira abaixo');
    else toast('Não encontrei valor nessa mensagem. Tente copiar o texto completo do aviso.');
  };
  ACT.ntnoall = () => {
    nPend().forEach(n => (n.status = 'descartada'));
    save();
    toast('Notificações descartadas');
  };
  ACT.ntno = (b, d) => {
    const n = db.notifs.find(x => x.id === d.id);
    if (n) {
      n.status = 'descartada';
      save();
      toast('Descartada');
    }
  };
  ACT.ntok = (b, d) => {
    const n = db.notifs.find(x => x.id === d.id);
    if (!n) return;
    const id = d.id,
      v = num($('#nt-v-' + id).value),
      desc = $('#nt-d-' + id).value.trim(),
      f = $('#nt-f-' + id).value,
      cat = $('#nt-c-' + id).value;
    if (!(v > 0) || !desc || !f) return toast('Confira descrição, valor e conta');
    const out = n.tipo === 'out';
    if (f.startsWith('c:'))
      db.compras.push({
        id: 'p' + Date.now(),
        cartao: f.slice(2),
        data: n.data,
        desc,
        total: v,
        n: 1,
        cat,
        ...(out ? {} : { estorno: true })
      });
    else
      db.tx.push({ id: 't' + Date.now(), data: n.data, desc, valor: out ? -v : v, cat, conta: f.slice(2) });
    if (cat !== n.sug) {
      db.regras = db.regras || {};
      const k = impKey(desc);
      if (k) db.regras[k] = cat;
    }
    n.status = 'lancada';
    save();
    toast(out ? 'Despesa lançada' : 'Receita lançada');
  };
  /** Texto que chega pelo endereço (?notif=...), por atalho do celular ou pelo “Compartilhar” */
  (() => {
    try {
      const q = new URLSearchParams(location.search);
      let t = q.get('notif');
      if (!t && q.get('valor') && q.get('apay') != null)
        t = `Compra Apple Pay${q.get('c') ? ' no cartão ' + q.get('c') : ''} de R$ ${q.get('valor')} em ${q.get('m') || 'Apple Pay'}`;
      if (t) {
        if (!AS) LS.setItem('cm-notif-q', t);
        ['notif', 'apay', 'valor', 'm', 'c', 't', 'u'].forEach(k => q.delete(k));
        history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
      }
    } catch (e) {}
  })();
  function drenaNotif() {
    drenaAcao();
    try {
      const t = !AS && LS.getItem('cm-notif-q');
      if (!t) return;
      LS.removeItem('cm-notif-q');
      const r = notifAdd(t);
      tab = 'more';
      sub = 'notif';
      render();
      toast(
        r.n
          ? `${r.n} notificação${r.n > 1 ? 'ões' : ''} para confirmar`
          : 'Não reconheci compras ou valores nesse aviso'
      );
    } catch (e) {}
  }
  /* ---------- Botão + : o que você quer adicionar? ---------- */
  ACT.fabmenu = () => {
    const pend = nPend().length,
      linhas = [
        ['quick', 'data-tipo="out"', 'minus', 'Lançar despesa', 'Gasto manual, em conta ou cartão'],
        ['quick', 'data-tipo="in"', 'plus', 'Lançar receita', 'Salário, Pix recebido e outras entradas'],
        [
          'quick',
          'data-tipo="ini"',
          'plus',
          'Definir saldo inicial',
          'Saldo da conta antes de qualquer movimentação'
        ],
        ['fabgo', 'data-to="import"', 'upload', 'Importar extrato', 'OFX, CSV ou PDF do banco ou da fatura'],
        ...(pend
          ? [['fabgo', 'data-to="notif"', 'bell', 'Avisos do banco', `${pend} para confirmar`]]
          : []),
        ['fabgo', 'data-to="lista"', 'list', 'O que falta?', 'Marcar algo que acabou em casa']
      ];
    sheet(
      `<h3>Adicionar<button data-act="close">×</button></h3><div class="mlist">${linhas.map(([act, extra, ic, t, s]) => `<button class="mrow" data-act="${act}" ${extra}><span class="ic">${ICON[ic] || ICON.plus}</span><span class="tx"><b>${t}</b><small>${s}</small></span><span class="go">${ICON.right}</span></button>`).join('')}</div>`
    );
  };
  ACT.fabgo = (b, d) => {
    closeSheet();
    tab = 'more';
    sub = d.to;
    det = null;
    goTop = true;
  };

  /* ---------- Atalhos do ícone e widgets da tela inicial ---------- */
  /** ?acao=despesa|receita|falta|vencer (atalhos do ícone no navegador) e juno://acao/... (widgets do app) */
  const ACOES = ['despesa', 'receita', 'falta', 'vencer'];
  (() => {
    try {
      const q = new URLSearchParams(location.search),
        a = q.get('acao');
      if (a) {
        if (!AS && ACOES.includes(a)) LS.setItem('cm-acao-q', a);
        q.delete('acao');
        history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
      }
    } catch (e) {}
  })();
  function fazAcao(a) {
    if (AS || !ACOES.includes(a)) return;
    if (a === 'despesa' || a === 'receita') {
      if (!db.accounts.length && !db.cards.length) return toast('Adicione uma conta para começar');
      txSheet({ tipo: a === 'receita' ? 'in' : 'out', quick: true });
      return;
    }
    if (a === 'falta') {
      tab = 'more';
      sub = 'lista';
    } else {
      tab = 'plan';
      planSeg = 'agenda';
      ym = { y: today.getFullYear(), m: today.getMonth() };
    }
    det = null;
    goTop = true;
    render();
  }
  function drenaAcao() {
    try {
      const a = !AS && LS.getItem('cm-acao-q');
      if (!a) return;
      LS.removeItem('cm-acao-q');
      fazAcao(a);
    } catch (e) {}
  }
  /** O que os widgets mostram: itens em falta e contas dos próximos 7 dias. Já vem formatado. */
  function widgetDados() {
    const falta = listasTodas().flatMap(l =>
        l.itens.filter(i => i.f).map(i => (fmtQ(i.q) ? fmtQ(i.q) + ' ' : '') + i.n)
      ),
      lim = keyAddDays(TODAY, 7),
      v = compromissos(1)
        .filter(o => o.tipo !== 'in' && o.data <= lim)
        .sort((x, y) => x.data.localeCompare(y.data)),
      atras = v.filter(o => o.data < TODAY),
      prox = v.filter(o => o.data >= TODAY),
      soma = l => l.reduce((s, o) => s + (o.valor || 0), 0),
      dm = d => d.slice(8, 10) + '/' + d.slice(5, 7);
    return {
      v: 1,
      falta: { n: falta.length, itens: falta.slice(0, 8) },
      vencer: {
        total: brl(soma(v)),
        n: v.length,
        atrasadas: atras.length,
        itens: v
          .slice(0, 5)
          .map(o => ({ d: o.data < TODAY ? 'atrasada' : dm(o.data), n: o.nome, v: brl(o.valor) }))
      }
    };
  }
  let widgetT = null,
    widgetUlt = '';
  function widgetSoon() {
    if (!JunoNative.is || AS) return;
    clearTimeout(widgetT);
    widgetT = setTimeout(() => {
      try {
        const d = widgetDados(),
          j = JSON.stringify(d);
        if (j === widgetUlt) return;
        widgetUlt = j;
        JunoNative.widget(d);
      } catch (e) {}
    }, 1500);
  }
  if (JunoNative.is)
    JunoNative.aoAbrirUrl(url => {
      const m = /^juno:\/\/acao\/(\w+)/.exec(url || '');
      if (m) setTimeout(() => fazAcao(m[1]), 400);
    });

  /* ---------- Casa compartilhada: contas vinculadas, cada pessoa com o seu app ---------- */
  const manuais = () => db.pessoas.filter(p => p.semApp);
  let CASA = null,
    casaFeed = null,
    casaKey = null,
    casaCarregando = false,
    casaFeedAt = 0;
  const casaOn = () =>
    REMOTE && !AS && !!(CASA && CASA.household && CASA.members.some(m => m.me && m.status === 'active'));
  const casaNome = m => m.nickname || (m.handle ? '@' + m.handle : (m.email || '').split('@')[0]);
  async function loadCasa() {
    if (!REMOTE || AS || !SYNC.loggedIn()) return;
    try {
      CASA = await SYNC.req('GET', '/v1/household');
      casaFeed = null;
      if (!$('#auth')) render();
    } catch (e) {}
  }
  async function loadFeed() {
    if (casaCarregando || !casaOn()) return;
    casaCarregando = true;
    try {
      casaFeed = await SYNC.req('GET', '/v1/household/feed');
    } catch (e) {
      casaFeed = { members: [], erro: true };
    }
    casaFeedAt = Date.now();
    casaCarregando = false;
    render();
  }
  function casaItens() {
    const out = [];
    if (!casaFeed) return out;
    casaFeed.members.forEach(m => {
      const nm = t => {
        const p = (m.pessoas || []).find(x => x.id === t.quem);
        return p ? p.nome + ' (sem o app)' : m.nome;
      };
      m.tx.forEach(t => out.push({ ...t, quem: nm(t), por: m.nome, meu: m.me }));
      m.cards.forEach(c =>
        cardParcelas(
          c,
          m.compras.filter(p => p.cartao === c.id)
        ).forEach(p => {
          if (!p.sintetico) out.push({ ...p, quem: nm(p), por: m.nome, meu: m.me });
        })
      );
    });
    return out;
  }
  const casaCatNome = id => {
    for (const m of casaFeed ? casaFeed.members : []) {
      const c = m.cats.find(x => x.id === id);
      if (c) return c;
    }
    return catOf(id) || { nome: id, cor: '#999' };
  };
  function casaResumo(key) {
    const it = casaItens().filter(t => compKey(t) === key),
      tot = it.reduce((s, t) => s - t.valor, 0),
      pessoas = {},
      cats = {};
    it.forEach(t => {
      pessoas[t.quem] = (pessoas[t.quem] || 0) - t.valor;
      cats[t.cat] = (cats[t.cat] || 0) - t.valor;
    });
    return {
      it,
      tot,
      pessoas: Object.entries(pessoas).sort((a, b) => b[1] - a[1]),
      cats: Object.entries(cats).sort((a, b) => b[1] - a[1])
    };
  }
  MORE.push([
    52,
    'goto',
    'data-to="casa"',
    'wallet',
    'Visão da casa',
    'Gastos do casal ou da família',
    () => casaOn()
  ]);
  SUBS.casa = () => {
    if (!casaOn())
      return '<h3>Visão da casa</h3><div class="empty">Vincule a sua conta a outra pessoa em Casal e família para ver os gastos compartilhados.</div>';
    if (!casaFeed) {
      loadFeed();
      return '<h3>Visão da casa</h3><div class="small muted">Carregando…</div>';
    }
    if (Date.now() - casaFeedAt > 15000) loadFeed();
    const key = casaKey || curKey(),
      r = casaResumo(key),
      mx = r.cats[0] ? r.cats[0][1] : 1,
      soEu = casaFeed.members.filter(m => !m.me),
      pn = soEu.length;
    return `<h3 style="margin-bottom:6px">Visão da casa</h3><p class="small muted" style="margin:0 0 10px">Só entra aqui o que cada pessoa escolheu compartilhar. Na visão de cada um, aparece apenas a parte que é dele.</p>
  <div class="pjchips" style="margin-bottom:10px"><button class="chip" data-act="casames" data-id="${keyAdd(key, -1)}">‹ ${mesAno(keyAdd(key, -1))}</button><button class="chip on">${mesAno(key)}</button>${key < curKey() ? `<button class="chip" data-act="casames" data-id="${keyAdd(key, 1)}">${mesAno(keyAdd(key, 1))} ›</button>` : ''}</div>
  <div class="card casa-hero"><div class="small muted">Gastos compartilhados em ${mesAno(key)}</div><div class="numbig">${brl(r.tot)}</div>
    ${r.pessoas.length ? '<div class="small muted" style="margin-top:8px">Quem pagou</div>' : ''}${r.pessoas.map(([n, v]) => `<div class="prv" style="margin-top:8px"><div class="top"><span>${esc(n)}</span><b>${brl(v)} <em>${r.tot ? Math.round((v / r.tot) * 100) : 0}%</em></b></div><div class="bar"><i style="width:${r.tot ? (v / r.tot) * 100 : 0}%"></i></div></div>`).join('') || '<div class="empty">Nada compartilhado neste mês.</div>'}
    ${pn === 0 ? '<div class="small muted" style="margin-top:8px">A outra pessoa ainda não aceitou o convite.</div>' : ''}</div>
  ${
    r.cats.length
      ? `<div class="card"><h3>Por categoria</h3>${r.cats
          .slice(0, 10)
          .map(([id, v]) => {
            const c = casaCatNome(id);
            return `<div class="gr" data-act="casacat" data-id="${esc(id)}" style="cursor:pointer"><i class="gdot" style="background:${c.cor}"></i><div class="gr-m"><div class="gr-t"><b>${esc(c.nome)}</b><span>${brl(v)}</span></div><div class="gr-b"><i style="width:${Math.max(3, (v / mx) * 100)}%;background:${c.cor}"></i></div></div></div>`;
          })
          .join('')}</div>
  <div class="card"><h3>Lançamentos</h3>${r.it
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, 60)
    .map(
      (t, i) =>
        `<div class="item" data-act="casadet" data-i="${i}" data-m="${key}"><div class="mid"><b>${esc(t.desc || casaCatNome(t.cat).nome)}</b><span>${fmtD(t.data)} · ${esc(t.quem)}${t.meu && t.quem === t.por ? ' (você)' : t.quem !== t.por ? ' · lançado por ' + esc(t.por) : ''}</span></div><div class="val">${brl(-t.valor)}</div></div>`
    )
    .join('')}</div>`
      : ''
  }`;
  };
  ACT.casames = (b, d) => {
    casaKey = d.id;
  };
  WR.casa = () => {
    if (!casaOn()) return '';
    if (!casaFeed) {
      loadFeed();
      return '';
    }
    const r = casaResumo(curKey());
    if (!r.tot) return '';
    return `<div class="card casa-hero"><h3>Casa<small><span data-act="goto" data-to="casa" style="cursor:pointer;color:#fff">ver tudo</span></small></h3><div class="numbig">${brl(r.tot)} <span class="small muted">compartilhados no mês</span></div><div class="small muted" style="margin-top:4px">${r.pessoas.map(([n, v]) => `${esc(n)} ${brl(v)}`).join(' · ')}</div></div>`;
  };
  const shDef = () => ({ accounts: [], cards: [], cats: null, detail: true });
  function casaCard() {
    if (!REMOTE || AS) return '';
    const inv = (CASA && CASA.invites) || [];
    const convites = inv
      .map(
        i =>
          `<div class="item" style="cursor:default"><div class="mid"><b>${esc(i.from.handle ? '@' + i.from.handle : i.from.email)} convidou você</b><span>Para ver gastos compartilhados, sem abrir mão da sua conta</span></div><button class="btn sm" data-act="hhok" data-id="${esc(i.household_id)}">Aceitar</button><button class="btn sm ghost" data-act="hhno" data-id="${esc(i.household_id)}">Recusar</button></div>`
      )
      .join('');
    if (!casaOn())
      return `<div class="card"><h3>Casa compartilhada</h3><p class="small muted" style="margin:4px 0 10px">Cada pessoa continua com a sua própria conta e o seu próprio controle. Vincule a conta da outra pessoa para ver juntos só os gastos que vocês decidirem compartilhar, como aluguel e mercado. O resto continua privado.</p>${convites}
    <div class="field"><label>E-mail ou usuário da outra pessoa</label><input id="hh-to" autocapitalize="none" placeholder="ex.: maria@email.com ou @maria"></div><div class="actions"><button class="btn" data-act="hhinvite">Enviar convite</button></div></div>`;
    const eu = CASA.members.find(m => m.me),
      sh = Object.assign(shDef(), eu.share || {}),
      contas = db.accounts.filter(a => !a.mei),
      todasCats = sh.cats == null,
      outs = catsAtivas('out');
    return `<div class="card"><h3>Casa compartilhada</h3>${convites}
    ${CASA.members.map(m => `<div class="item" style="cursor:default"><div class="dot" style="background:var(--olive-dark)">${ini(casaNome(m))}</div><div class="mid"><b>${esc(casaNome(m))}${m.me ? ' (você)' : ''}</b><span>${m.status === 'invited' ? 'Convite pendente' : esc(m.email || '')}</span></div></div>`).join('')}
    <div class="field" style="margin-top:8px"><label>Convidar mais alguém</label><input id="hh-to" autocapitalize="none" placeholder="e-mail ou @usuário"></div><div class="actions"><button class="btn ghost" data-act="hhinvite">Enviar convite</button><button class="btn danger" data-act="hhleave">Sair da casa</button></div></div>
  <div class="card"><h3>Pessoas sem o app</h3><p class="small muted" style="margin:4px 0 8px">Filhos, pais ou quem mais divide despesas com vocês e não usa o app. Você lança os gastos deles escolhendo o nome em “Quem gastou”, e eles aparecem na visão da casa.</p>
    ${
      manuais()
        .map(
          p =>
            `<div class="item" data-act="pedit" data-id="${p.id}"><div class="dot" style="background:var(--olive-dark)">${ini(p.nome)}</div><div class="mid"><b>${esc(p.nome)}</b><span>Sem o app · lançamentos feitos por você</span></div></div>`
        )
        .join('') || '<div class="small muted">Ninguém ainda.</div>'
    }
    <div class="actions" style="margin-top:8px"><button class="btn ghost" data-act="pnewapp">Adicionar pessoa sem o app</button></div></div>
  <div class="card"><h3>O que eu compartilho</h3><p class="small muted" style="margin:4px 0 8px">Marque o que a casa pode ver. O que ficar desmarcado continua só seu. Dá para abrir exceções em cada lançamento.</p>
    <div class="field"><label>Como você aparece</label><input id="sh-nick" maxlength="30" placeholder="Seu nome na casa" value="${esc(eu.nickname || '')}"></div>
    <div class="small muted" style="margin:6px 0 2px">Contas</div>${contas.map(a => `<label class="chk"><input type="checkbox" class="sh-a" data-id="${esc(a.id)}" ${sh.accounts.includes(a.id) ? 'checked' : ''}> ${esc(a.nome)}</label>`).join('') || '<div class="small muted">Nenhuma conta.</div>'}
    ${db.cards.length ? `<div class="small muted" style="margin:6px 0 2px">Cartões</div>${db.cards.map(c => `<label class="chk"><input type="checkbox" class="sh-c" data-id="${esc(c.id)}" ${sh.cards.includes(c.id) ? 'checked' : ''}> ${esc(c.nome)}</label>`).join('')}` : ''}
    <div class="small muted" style="margin:6px 0 2px">Categorias de despesa</div><label class="chk"><input type="checkbox" id="sh-all" ${todasCats ? 'checked' : ''}> Todas as categorias</label>
    <div id="sh-cats" ${todasCats ? 'hidden' : ''}>${outs.map(c => `<label class="chk"><input type="checkbox" class="sh-k" data-id="${esc(c.id)}" ${(sh.cats || []).includes(c.id) ? 'checked' : ''}> ${esc(c.nome)}</label>`).join('')}</div>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="sh-det" ${sh.detail ? 'checked' : ''}> Mostrar a descrição dos lançamentos (senão aparece só a categoria)</label>
    <div class="actions" style="margin-top:10px"><button class="btn" data-act="hhsave">Salvar compartilhamento</button></div></div>`;
  }
  SUBS.pessoas = () =>
    `<h3 style="margin-bottom:6px">Casal e família</h3><p class="small muted" style="margin:0 0 12px">Cada pessoa tem o seu app, as suas contas e o seu controle. Vocês só enxergam um do outro o que cada um escolher compartilhar.</p>${
      REMOTE && !AS
        ? casaCard()
        : '<div class="card"><div class="small muted">Para vincular a sua conta a outra pessoa, entre com e-mail e senha. Assim cada um continua com o seu próprio app e escolhe o que compartilhar.</div></div>'
    }`;
  ACT.hhinvite = async () => {
    const to = ($('#hh-to') || {}).value;
    if (!to || !to.trim()) return toast('Informe o e-mail ou usuário');
    try {
      await SYNC.req('POST', '/v1/household/invite', { to: to.trim() });
      toast('Convite enviado, se existir uma conta com esse e-mail ou usuário');
      loadCasa();
    } catch (x) {
      toast(
        x.code === 'too_many_invites'
          ? 'Muitos convites hoje. Tente amanhã.'
          : x.code === 'house_full'
            ? 'A casa está cheia'
            : 'Não foi possível convidar agora'
      );
    }
  };
  ACT.hhok = async (b, d) => {
    try {
      await SYNC.req('POST', '/v1/household/respond', { household_id: d.id, accept: true });
      toast('Você entrou na casa');
    } catch (x) {
      toast(
        x.code === 'already_in_house' ? 'Saia da sua casa atual antes de aceitar' : 'Não foi possível aceitar'
      );
    }
    loadCasa();
  };
  ACT.hhno = async (b, d) => {
    try {
      await SYNC.req('POST', '/v1/household/respond', { household_id: d.id, accept: false });
      toast('Convite recusado');
    } catch (x) {}
    loadCasa();
  };
  ACT.hhleave = async () => {
    if (
      !confirm('Sair da casa? Vocês deixam de ver os gastos um do outro. Os seus dados continuam com você.')
    )
      return;
    try {
      await SYNC.req('POST', '/v1/household/leave');
      toast('Você saiu da casa');
    } catch (x) {
      toast('Não foi possível sair agora');
    }
    loadCasa();
  };
  ACT.hhsave = async () => {
    const ids = c => [...document.querySelectorAll(c + ':checked')].map(x => x.dataset.id),
      todas = $('#sh-all').checked;
    try {
      await SYNC.req('POST', '/v1/household/share', {
        accounts: ids('.sh-a'),
        cards: ids('.sh-c'),
        cats: todas ? null : ids('.sh-k'),
        detail: $('#sh-det').checked,
        nickname: ($('#sh-nick').value || '').trim()
      });
      toast('Compartilhamento salvo');
      casaFeed = null;
      loadCasa();
    } catch (x) {
      toast('Não foi possível salvar agora');
    }
  };
  document.addEventListener('change', e => {
    if (e.target.id === 'sh-all') {
      const c = $('#sh-cats');
      if (c) c.hidden = e.target.checked;
    }
  });
  ACT.handleset = () => {
    sheet(
      `<h3>Nome de usuário<button data-act="close">×</button></h3><p class="small muted">Outras pessoas podem usar o seu usuário para vincular a casa. Use 3 a 24 letras minúsculas, números, ponto ou _.</p><div class="field"><input id="hd-i" autocapitalize="none" maxlength="24" value="${esc((SYNC.user() || {}).handle || '')}"></div><div class="actions"><button class="btn" id="hd-ok">Salvar</button></div>`
    );
    $('#hd-ok').onclick = async () => {
      try {
        const r = await SYNC.req('POST', '/v1/me/handle', { handle: $('#hd-i').value });
        SYNC.setUser({ ...SYNC.user(), handle: r.handle });
        closeSheet();
        toast('Usuário salvo');
        render();
      } catch (x) {
        toast(AUTH_ERR[x.code] || 'Não foi possível salvar');
      }
    };
  };
  /* ---------- Negócio compartilhado: MEI em sociedade, cada sócio com o seu CNPJ ---------- */
  let BIZ = null,
    bizFeed = null,
    bizKey = null,
    bizCarregando = false,
    bizFeedAt = 0;
  let bizSup = false; // o servidor já tem o recurso (senão o item nem aparece em Mais)
  const bizOn = () => REMOTE && !AS && !!(BIZ && BIZ.biz && BIZ.members.some(m => m.me && m.status === 'active'));
  async function loadBiz() {
    if (!REMOTE || AS || !SYNC.loggedIn()) return;
    try {
      BIZ = await SYNC.req('GET', '/v1/biz');
      bizSup = true;
      bizFeed = null;
      if (!$('#auth')) render();
    } catch (e) {
      BIZ = BIZ || null; // servidor ainda sem o recurso: a tela explica
    }
  }
  async function loadBizFeed() {
    if (bizCarregando || !bizOn()) return;
    bizCarregando = true;
    try {
      bizFeed = await SYNC.req('GET', '/v1/biz/feed');
    } catch (e) {
      bizFeed = { members: [], erro: true };
    }
    bizFeedAt = Date.now();
    bizCarregando = false;
    render();
  }
  const bizNome = m => m.nickname || (m.handle ? '@' + m.handle : (m.email || '').split('@')[0]);
  /* lançamentos dos sócios como linhas planas: receita (valor > 0) e despesa (valor < 0), sem retirada de lucro */
  function bizItens() {
    const out = [];
    if (!bizFeed) return out;
    bizFeed.members.forEach(m => {
      const add = t => {
        if (t.ret || t.cat === 'mei_retsai' || t.cat === 'mei_ret') return;
        out.push({ ...t, por: m.nome, mid: m.id, meu: m.me, cnpj: m.cnpj, empresa: m.empresa });
      };
      m.tx.forEach(add);
      m.cards.forEach(c =>
        cardParcelas(
          c,
          m.compras.filter(p => p.cartao === c.id)
        ).forEach(p => {
          if (!p.sintetico) add(p);
        })
      );
    });
    return out;
  }
  const bizCat = id => {
    for (const m of bizFeed ? bizFeed.members : []) {
      const c = (m.cats || []).find(x => x.id === id);
      if (c) return c;
    }
    return ALL_CATS.find(c => c.id === id) || catOf(id) || { nome: id, cor: '#999' };
  };
  function bizResumo(key) {
    const it = bizItens().filter(t => compKey(t) === key),
      soc = {};
    (bizFeed ? bizFeed.members : []).forEach(m => (soc[m.id] = { m, rec: 0, des: 0 }));
    const cats = {};
    it.forEach(t => {
      const s = soc[t.mid];
      if (!s) return;
      if (t.valor > 0) s.rec += t.valor;
      else {
        s.des -= t.valor;
        cats[t.cat] = (cats[t.cat] || 0) - t.valor;
      }
    });
    const lista = Object.values(soc),
      rec = lista.reduce((x, s) => x + s.rec, 0),
      des = lista.reduce((x, s) => x + s.des, 0),
      orc = {};
    lista.forEach(s => Object.entries(s.m.orc || {}).forEach(([id, v]) => (orc[id] = (orc[id] || 0) + (+v || 0))));
    return { it, soc: lista, rec, des, lucro: rec - des, cats, orc, meta: lista.reduce((x, s) => x + (+s.m.metaLucro || 0), 0) };
  }
  MORE.push([
    53,
    'goto',
    'data-to="biz"',
    'brief',
    'Sócios do MEI',
    'Resultado somado de vários CNPJs',
    () => REMOTE && !AS && meiOn() && bizSup
  ]);
  SUBS.biz = () => {
    if (!REMOTE || AS)
      return '<h3>Sócios do MEI</h3><div class="card"><div class="small muted">Para dividir a gestão do negócio com outra pessoa, entre com e-mail e senha. Cada sócio continua com o seu app, o seu CNPJ e as suas contas.</div></div>';
    const inv = ((BIZ && BIZ.invites) || [])
      .map(
        i =>
          `<div class="item" style="cursor:default"><div class="mid"><b>${esc(i.from.handle ? '@' + i.from.handle : i.from.email)} convidou você</b><span>Para ver juntos as receitas e despesas do negócio</span></div><button class="btn sm" data-act="bizok" data-id="${esc(i.biz_id)}">Aceitar</button><button class="btn sm ghost" data-act="bizno" data-id="${esc(i.biz_id)}">Recusar</button></div>`
      )
      .join('');
    if (!bizOn())
      return `<h3 style="margin-bottom:6px">Sócios do MEI</h3><p class="small muted" style="margin:0 0 12px">Para dois ou mais MEIs que tocam serviços juntos. Cada sócio tem o seu CNPJ e o seu app. O quadro soma as receitas e despesas do negócio de todos, e ninguém vê as contas pessoais do outro.</p>${inv ? `<div class="card"><h3>Convites</h3>${inv}</div>` : ''}<div class="card"><h3>Convidar um sócio</h3><div class="field"><label>E-mail ou usuário do sócio</label><input id="bz-to" autocapitalize="none" placeholder="ex.: maria@email.com ou @maria"></div><div class="actions"><button class="btn" data-act="bizinvite">Enviar convite</button></div></div>`;
    if (!bizFeed) {
      loadBizFeed();
      return '<h3>Sócios do MEI</h3><div class="small muted">Carregando…</div>';
    }
    if (Date.now() - bizFeedAt > 15000) loadBizFeed();
    const key = bizKey || curKey(),
      R = bizResumo(key),
      eu = BIZ.members.find(m => m.me),
      sh = Object.assign({ detail: true }, eu.share || {}),
      mx = Math.max(1, ...R.soc.map(s => Math.max(s.rec, s.des)));
    const nav = `<div class="pjchips" style="margin-bottom:10px"><button class="chip" data-act="bizmes" data-id="${keyAdd(key, -1)}">‹ ${mesAno(keyAdd(key, -1))}</button><button class="chip on">${mesAno(key)}</button>${key < curKey() ? `<button class="chip" data-act="bizmes" data-id="${keyAdd(key, 1)}">${mesAno(keyAdd(key, 1))} ›</button>` : ''}</div>`;
    const hero = plHero(`Resultado do negócio em ${mesAno(key)}`, brl(R.lucro), `Receitas de <b>${brl(R.rec)}</b> menos despesas de <b>${brl(R.des)}</b>, somando ${R.soc.length} sócio${R.soc.length > 1 ? 's' : ''}${R.meta ? `. Meta de lucro conjunta: ${brl(R.meta)} (${Math.round(Math.max(0, R.lucro / R.meta) * 100)}%).` : '.'}`, R.lucro < 0 ? 'over' : '', '');
    const socios = R.soc
      .map(s => {
        const pr = R.rec ? Math.round((s.rec / R.rec) * 100) : 0;
        return `<div class="card goal" data-act="bizsoc" data-id="${esc(s.m.id)}" data-k="${key}" style="cursor:pointer"><div class="head"><div><b>${esc(s.m.empresa || s.m.nome)}${s.m.me ? ' (você)' : ''}</b><div class="small muted">${esc(s.m.nome)}${s.m.cnpj ? ' · CNPJ ' + esc(s.m.cnpj) : ''}</div></div><div class="pct ${s.rec - s.des < 0 ? 'neg' : ''}">${brl(s.rec - s.des)}</div></div><div class="bar"><i style="width:${(s.rec / mx) * 100}%"></i></div><div class="gl"><span class="small"><b class="pos">+${brl(s.rec)}</b> receitas${R.rec ? ` · ${pr}% do total` : ''}</span><span class="small"><b class="neg">−${brl(s.des)}</b> despesas</span></div></div>`;
      })
      .join('');
    const ids = [...new Set([...Object.keys(R.cats), ...Object.keys(R.orc).filter(id => R.orc[id] > 0)])].sort((a, b) => (R.cats[b] || 0) - (R.cats[a] || 0)),
      limTot = ids.reduce((x, id) => x + (R.orc[id] || 0), 0);
    const orc = ids.length
      ? `<div class="card"><h3>Despesas e orçamento do negócio${limTot ? ` <small>limite ${brl(limTot)}</small>` : ''}</h3>${ids
          .map(id => {
            const c = bizCat(id),
              g = R.cats[id] || 0,
              L = R.orc[id] || 0,
              pc = L ? Math.min(100, (g / L) * 100) : Math.min(100, (g / Math.max(1, R.des)) * 100);
            return `<div class="gr" data-act="bizcat" data-id="${esc(id)}" data-k="${key}" style="cursor:pointer"><i class="gdot" style="background:${c.cor}"></i><div class="gr-m"><div class="gr-t"><b>${esc(String(c.nome).replace('MEI · ', ''))}</b><span class="${L && g > L ? 'neg' : ''}">${brl(g)}${L ? ' de ' + brl(L) : ''}</span></div><div class="gr-b"><i style="width:${Math.max(3, pc)}%;background:${L && g > L ? 'var(--bad, #c0433b)' : c.cor}"></i></div></div></div>`;
          })
          .join('')}</div>`
      : '';
    const lanc = `<div class="card"><h3>Lançamentos do negócio</h3>${
      R.it
        .slice()
        .sort((a, b) => b.data.localeCompare(a.data))
        .slice(0, 60)
        .map((t, i) => `<div class="item" data-act="bizdet" data-i="${i}" data-m="${key}"><div class="mid"><b>${esc(t.desc || String(bizCat(t.cat).nome).replace('MEI · ', ''))}</b><span>${fmtD(t.data)} · ${esc(t.empresa || t.por)}${t.meu ? ' (você)' : ''}</span></div><div class="val ${t.valor > 0 ? 'pos' : ''}">${t.valor > 0 ? '+' : '−'}${brl(Math.abs(t.valor))}</div></div>`)
        .join('') || '<div class="empty">Nenhum lançamento do MEI neste mês.</div>'
    }</div>`;
    const membros = `<div class="card"><h3>Sócios</h3>${inv}${BIZ.members.map(m => `<div class="item" style="cursor:default"><div class="dot" style="background:var(--olive-dark)">${ini(bizNome(m))}</div><div class="mid"><b>${esc(bizNome(m))}${m.me ? ' (você)' : ''}</b><span>${m.status === 'invited' ? 'Convite pendente' : esc(m.email || 'Sócio ativo')}</span></div></div>`).join('')}<div class="field" style="margin-top:8px"><label>Convidar mais um sócio</label><input id="bz-to" autocapitalize="none" placeholder="e-mail ou @usuário"></div><div class="actions"><button class="btn ghost" data-act="bizinvite">Convidar</button><button class="btn ghost danger" data-act="bizleave">Sair do negócio</button></div></div>
  <div class="card"><h3>O que eu compartilho</h3><p class="small muted" style="margin:4px 0 8px">Os sócios veem as receitas e despesas do seu MEI (contas e cartões do MEI), com os limites do seu orçamento. Contas pessoais e retiradas de lucro nunca aparecem.</p><div class="field"><label>Como você aparece</label><input id="bz-nick" maxlength="30" placeholder="Seu nome no negócio" value="${esc(eu.nickname || '')}"></div><label class="chk"><input type="checkbox" id="bz-det" ${sh.detail ? 'checked' : ''}> Mostrar a descrição dos lançamentos (senão aparece só a categoria)</label><div class="actions" style="margin-top:10px"><button class="btn" data-act="bizsave">Salvar compartilhamento</button></div></div>`;
    return `<h3 style="margin-bottom:6px">Sócios do MEI</h3><p class="small muted" style="margin:0 0 10px">Receitas e despesas de todos os CNPJs do negócio, lado a lado.</p>${nav}${hero}${socios}${orc}${lanc}${membros}`;
  };
  const bizReq = async (path, body, okMsg, errMsg) => {
    try {
      await SYNC.req('POST', path, body);
      if (okMsg) toast(okMsg);
    } catch (x) {
      toast(x.code === 'biz_full' ? 'O negócio já está com o máximo de sócios' : x.code === 'already_in_biz' ? 'Saia do seu negócio atual antes de aceitar' : x.code === 'too_many_invites' ? 'Muitos convites hoje. Tente amanhã.' : errMsg);
    }
    loadBiz();
  };
  ACT.bizinvite = () => {
    const to = ($('#bz-to') || {}).value;
    if (!to || !to.trim()) return toast('Informe o e-mail ou usuário');
    bizReq('/v1/biz/invite', { to: to.trim() }, 'Convite enviado, se existir uma conta com esse e-mail ou usuário', 'Não foi possível convidar agora');
  };
  ACT.bizok = (b, d) => bizReq('/v1/biz/respond', { biz_id: d.id, accept: true }, 'Você entrou no negócio', 'Não foi possível aceitar');
  ACT.bizno = (b, d) => bizReq('/v1/biz/respond', { biz_id: d.id, accept: false }, 'Convite recusado', 'Não foi possível recusar');
  ACT.bizleave = () => {
    if (!confirm('Sair do negócio? Vocês deixam de ver as receitas e despesas um do outro. Os seus dados continuam com você.')) return;
    bizReq('/v1/biz/leave', {}, 'Você saiu do negócio', 'Não foi possível sair agora');
  };
  ACT.bizsave = () =>
    bizReq('/v1/biz/share', { detail: $('#bz-det').checked, nickname: ($('#bz-nick').value || '').trim() }, 'Compartilhamento salvo', 'Não foi possível salvar agora');
  ACT.bizmes = (b, d) => {
    bizKey = d.id;
  };
  const bizLinha = t => `<div class="item" style="cursor:default"><div class="mid"><b>${esc(t.desc || String(bizCat(t.cat).nome).replace('MEI · ', ''))}</b><span>${fmtD(t.data)} · ${esc(t.empresa || t.por)}</span></div><div class="val ${t.valor > 0 ? 'pos' : ''}">${t.valor > 0 ? '+' : '−'}${brl(Math.abs(t.valor))}</div></div>`;
  ACT.bizsoc = (b, d) => {
    const R = bizResumo(d.k),
      s = R.soc.find(x => x.m.id === d.id);
    if (!s) return;
    const l = R.it.filter(t => t.mid === d.id).sort((a, c) => c.data.localeCompare(a.data));
    sheet(`<h3>${esc(s.m.empresa || s.m.nome)}<button data-act="close">×</button></h3><p class="small muted" style="margin:0 0 8px">${esc(s.m.nome)}${s.m.cnpj ? ' · CNPJ ' + esc(s.m.cnpj) : ''} · ${mesAno(d.k)}<br>Receitas ${brl(s.rec)} · despesas ${brl(s.des)} · resultado ${brl(s.rec - s.des)}</p><div class="mlist" style="max-height:52vh;overflow:auto">${l.map(bizLinha).join('') || '<div class="empty">Nenhum lançamento neste mês.</div>'}</div>`);
    skipRender = true;
  };
  ACT.bizcat = (b, d) => {
    const R = bizResumo(d.k),
      l = R.it.filter(t => t.cat === d.id && t.valor < 0).sort((a, c) => c.data.localeCompare(a.data)),
      L = R.orc[d.id] || 0,
      g = R.cats[d.id] || 0;
    sheet(`<h3>${esc(String(bizCat(d.id).nome).replace('MEI · ', ''))}<button data-act="close">×</button></h3><p class="small muted" style="margin:0 0 8px">${mesAno(d.k)} · gasto ${brl(g)}${L ? ` de ${brl(L)} (soma dos limites dos sócios)` : ''}</p><div class="mlist" style="max-height:52vh;overflow:auto">${l.map(bizLinha).join('') || '<div class="empty">Nenhuma despesa nesta categoria.</div>'}</div>`);
    skipRender = true;
  };
  ACT.bizdet = (b, d) => {
    const t = bizResumo(d.m).it.sort((a, c) => c.data.localeCompare(a.data)).slice(0, 60)[+d.i];
    if (!t) return;
    detSheet(t.desc || String(bizCat(t.cat).nome).replace('MEI · ', ''), [['Valor', (t.valor > 0 ? '+' : '−') + brl(Math.abs(t.valor))], ['Data', fmtD(t.data)], ['Categoria', String(bizCat(t.cat).nome).replace('MEI · ', '')], ['Sócio', t.por], ['Empresa', t.empresa], ['CNPJ', t.cnpj]],
      t.meu && t.id && db.tx.some(x => x.id === t.id) ? `<button class="btn" style="width:100%;margin-top:10px" data-act="edit" data-id="${t.id}">Abrir no meu extrato</button>` : '');
  };
  if (REMOTE && !AS) {
    setTimeout(loadCasa, 1500);
    setTimeout(loadBiz, 1800);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        loadCasa();
        loadBiz();
      }
    });
  }
  /* ---- Revisão mensal da CM (checklist por competência; a CM edita, o cliente acompanha) ---- */
  let revKey = null;
  const REV_ITENS = () =>
    [
      ['ext', 'Extratos do mês importados'],
      ['cat', 'Lançamentos categorizados'],
      ['conc', 'Contas e cartões conciliados'],
      ['fat', 'Faturas e contas a pagar conferidas']
    ].concat(meiOn() ? [['mei', 'Notas fiscais e DAS do MEI conferidos']] : []);
  MORE.push([
    2,
    'goto',
    'data-to="revisao"',
    'bill',
    'Revisão da CM',
    () => {
      const r = (db.revisoes || {})[curKey()];
      return r && r.em ? 'Revisado em ' + fmtD(r.em) : 'Checklist mensal feito com a sua consultoria';
    },
    () =>
      REMOTE &&
      (AS || (SYNC.user() && SYNC.user().kind === 'acompanhada') || Object.keys(db.revisoes || {}).length)
  ]);
  SUBS.revisao = () => {
    db.revisoes = db.revisoes || {};
    const k = revKey || curKey(),
      r = db.revisoes[k] || { itens: {}, pend: '' },
      edit = !!AS,
      n = REV_ITENS().filter(([i]) => r.itens && r.itens[i]).length,
      tot = REV_ITENS().length;
    const meses = [0, -1, -2, -3, -4, -5].map(d => keyAdd(curKey(), d));
    return `<h3 style="margin-bottom:6px">Revisão da CM</h3><p class="small muted" style="margin:0 0 10px">${edit ? 'Marque o que já foi conferido neste mês e deixe recados para o cliente.' : 'Aqui você acompanha o que a CM já conferiu na sua conta a cada mês.'}</p>
  <div class="pjchips" style="margin-bottom:10px">${meses.map(m => `<button class="chip ${m === k ? 'on' : ''}" data-act="revmes" data-id="${m}">${mesAno(m)}</button>`).join('')}</div>
  <div class="card"><div class="small muted" style="margin-bottom:6px">${n} de ${tot} etapas concluídas${r.em ? ' · atualizado em ' + fmtD(r.em) : ''}</div><div class="bar" style="margin-bottom:10px"><i style="width:${(n / tot) * 100}%"></i></div>
    ${REV_ITENS()
      .map(
        ([i, t]) =>
          `<label class="chk"><input type="checkbox" class="rev-i" data-i="${i}" ${r.itens && r.itens[i] ? 'checked' : ''} ${edit ? '' : 'disabled'}> ${t}</label>`
      )
      .join('')}
    ${edit ? `<div class="field" style="margin-top:10px"><label>Pendências e recados para o cliente</label><textarea id="rev-p" rows="3" placeholder="Ex.: falta o extrato de ${mesAno(k)} da conta Itaú">${esc(r.pend || '')}</textarea></div><div class="actions"><button class="btn" data-act="revsave">Salvar revisão</button></div>` : r.pend ? `<div class="alert warn" style="margin-top:10px"><i></i><span><b>Pendências:</b> ${esc(r.pend)}</span></div>` : ''}</div>`;
  };
  ACT.revmes = (b, d) => {
    revKey = d.id;
  };
  ACT.revsave = () => {
    const k = revKey || curKey(),
      itens = {};
    document.querySelectorAll('.rev-i').forEach(c => {
      itens[c.dataset.i] = c.checked;
    });
    db.revisoes = db.revisoes || {};
    db.revisoes[k] = { itens, pend: ($('#rev-p') || {}).value.trim(), por: 'CM', em: TODAY };
    save();
    toast('Revisão salva');
  };
  /* ---- Equipe da CM: lista de clientes com conta acompanhada ---- */
  let cmCli = null;
  MORE.push([
    1,
    'goto',
    'data-to="clientes"',
    'user',
    'Clientes da CM',
    'Abrir contas assessoradas',
    () => REMOTE && !AS && SYNC.user() && SYNC.user().cm
  ]);
  SUBS.clientes = () => {
    if (!cmCli)
      SYNC.req('GET', '/v1/cm/clients')
        .then(r => {
          cmCli = r.clients;
          render();
        })
        .catch(() => {
          cmCli = [];
          render();
        });
    return `<h3 style="margin-bottom:10px">Clientes da CM</h3><div class="card">${cmCli ? cmCli.map(c => `<div class="item" data-act="abrircli" data-id="${esc(c.id)}"><div class="mid"><b>${esc(c.name || c.email)}</b><span>${esc(c.email)} · ${c.plan === 'pro' ? 'Pro' : 'Gratuito'}</span></div></div>`).join('') || '<div class="empty">Nenhum cliente compartilhou a conta ainda.</div>' : '<div class="small muted">Carregando…</div>'}</div><p class="small muted">Ao abrir uma conta, o acesso fica registrado e visível para o cliente. Os dados do cliente ficam só nesta aba e somem ao sair.</p>`;
  };
  ACT.abrircli = async (b, d) => {
    try {
      await SYNC.req('POST', '/v1/cm/open', { client: d.id });
      location.href = location.pathname + '?as=' + encodeURIComponent(d.id);
    } catch (x) {
      toast('Sem acesso a esta conta');
    }
  };
  ACT.sairdocli = () => {
    try {
      sessionStorage.clear();
    } catch (e) {}
    location.href = location.pathname;
  };
  if (AS) {
    document.body.classList.add('acting');
    const bar = document.createElement('div');
    bar.className = 'actbar';
    bar.innerHTML =
      '<span>Você está na conta de um cliente (acesso da CM)</span><button data-act="sairdocli">Sair</button>';
    document.body.prepend(bar);
  }
  ACT.syncnow = async () => {
    toast('Sincronizando…');
    const r = await SYNC.sync();
    toast(
      r.ok ? 'Tudo sincronizado' : r.reason === 'offline' ? 'Sem conexão' : 'Não foi possível sincronizar'
    );
    render();
  };
  ACT.logout = async () => {
    await SYNC.logout();
    try {
      LS.removeItem(KEY);
      LS.removeItem(OWNER);
      LS.removeItem(PKEY);
    } catch (e) {}
    location.reload();
  };
  ACT.pwsheet = () => {
    sheet(
      `<h3>Trocar senha<button data-act="close">×</button></h3><div class="field"><label>Senha atual</label><input id="pw-a" type="password" autocomplete="current-password"></div><div class="field"><label>Nova senha (8 ou mais caracteres)</label><input id="pw-n" type="password" autocomplete="new-password"></div><div class="actions"><button class="btn" id="pw-ok">Trocar senha</button></div>`
    );
    $('#pw-ok').onclick = async () => {
      try {
        await SYNC.req('POST', '/v1/auth/password', { current: $('#pw-a').value, next: $('#pw-n').value });
        closeSheet();
        toast('Senha alterada');
      } catch (x) {
        toast(AUTH_ERR[x.code] || 'Não foi possível trocar a senha');
      }
    };
  };

  /* ---------- Checagem de dados: vínculos incoerentes entre lançamentos e contas fixas/parcelamentos ---------- */
  MORE.push([
    57,
    'goto',
    'data-to="checagem"',
    'heart',
    'Checagem de dados',
    'Procura vínculos quebrados nos lançamentos'
  ]);
  /** Lista os problemas: cada um traz o lançamento e o motivo; `corrigivel` indica se dá para soltar o vínculo sozinho. */
  const checagemDados = () => {
    const out = [];
    const recs = new Set(db.recorr.map(r => r.id)),
      dvs = new Set(db.dividas.map(d => d.id));
    const visto = {};
    db.tx.forEach(t => {
      if (t.rec && !t.recq && !recs.has(t.rec)) out.push({ t, motivo: 'Ligado a uma conta fixa que não existe mais', corrigivel: true });
      else if (t.divida && !t.parc && !dvs.has(t.divida)) out.push({ t, motivo: 'Ligado a um parcelamento que não existe mais', corrigivel: true });
      else if (t.rec && t.recMes && !t.recq && !t.divida && !t.parc && t.data.slice(0, 7) < keyAdd(t.recMes, -2))
        out.push({ t, motivo: `Marcado como pagamento de ${t.recMes.slice(5)}/${t.recMes.slice(0, 4)}, mas a data é bem anterior`, corrigivel: true });
      else if (t.rec && t.divida && !t.parc) out.push({ t, motivo: 'Ligado ao mesmo tempo a uma conta fixa e a um parcelamento', corrigivel: true });
      if (t.rec && t.recMes && !t.recq && !t.parc && !t.divida) {
        const k = t.rec + '|' + t.recMes;
        if (visto[k]) out.push({ t, motivo: 'Dois lançamentos pagam a mesma conta fixa no mesmo mês', corrigivel: false });
        visto[k] = 1;
      }
    });
    const grupos = {};
    db.recorr.forEach(r => {
      const k = [r.tipo, (r.nome || '').trim().toLowerCase(), r.valor, r.dia, r.cat, r.conta, r.inicio, r.fim].join('|');
      (grupos[k] = grupos[k] || []).push(r);
    });
    const usos = r => db.tx.filter(t => t.rec === r.id).length;
    Object.values(grupos).forEach(g => {
      if (g.length < 2) return;
      const [fica, ...sobra] = g.slice().sort((a, b) => usos(b) - usos(a));
      sobra.forEach(r => out.push({ r, fica, motivo: 'Conta fixa repetida: existe outra igual, e as duas contam nos Previstos e no orçamento', corrigivel: true }));
    });
    return out;
  };
  SUBS.checagem = () => {
    const ps = checagemDados();
    const fix = ps.filter(p => p.corrigivel).length;
    return `<h3 style="margin-bottom:6px">Checagem de dados</h3><p class="small muted" style="margin:0 0 10px">Procura lançamentos ligados por engano a contas fixas ou parcelamentos e contas fixas repetidas, que podem esconder ou dobrar valores nos Previstos.</p>
    <div class="card">${
      ps.length
        ? ps
            .map(
              p =>
                p.r
                  ? `<div class="rg"><div class="rg-k"><b>${esc(p.r.nome)}</b> · ${brl(p.r.valor)} · dia ${p.r.dia}<div class="small muted">${esc(p.motivo)}</div></div></div>`
                  : `<div class="rg"><div class="rg-k"><b>${esc(p.t.desc)}</b> · ${fmtD(p.t.data)} · ${brl(Math.abs(p.t.valor))}<div class="small muted">${esc(p.motivo)}</div></div></div>`
            )
            .join('')
        : '<div class="empty">Tudo certo: nenhum vínculo incoerente encontrado.</div>'
    }</div>${fix ? `<div class="actions"><button class="btn" data-act="checafix">Corrigir ${fix} ${fix > 1 ? 'itens' : 'item'}</button></div><p class="small muted">Corrigir solta o vínculo ou remove a conta fixa repetida; os lançamentos continuam existindo e contando no saldo.</p>` : ''}`;
  };
  ACT.checafix = () => {
    let n = 0;
    checagemDados().forEach(p => {
      if (!p.corrigivel) return;
      if (p.r) {
        db.tx.forEach(t => {
          if (t.rec === p.r.id) t.rec = p.fica.id;
        });
        db.recorr = db.recorr.filter(x => x !== p.r);
        n++;
        return;
      }
      delete p.t.rec;
      delete p.t.divida;
      delete p.t.recMes;
      n++;
    });
    save();
    toast(n ? `${n} vínculo${n > 1 ? 's' : ''} corrigido${n > 1 ? 's' : ''}` : 'Nada a corrigir');
  };
  /* ---------- Acessibilidade: linhas clicáveis viram botões navegáveis por teclado e leitor de tela ---------- */
  const A11Y_ROT = { close: 'Fechar', fab: 'Adicionar', eye: 'Mostrar ou ocultar valores', notif: 'Notificações', bell: 'Notificações', prev: 'Anterior', next: 'Próximo', mprev: 'Mês anterior', mnext: 'Próximo mês' };
  let a11yT = 0;
  const a11yPass = () => {
    a11yT = 0;
    document.querySelectorAll('[data-act]:not([data-a11y])').forEach(el => {
      el.setAttribute('data-a11y', '1');
      const tag = el.tagName;
      if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'LABEL') {
        if (tag === 'BUTTON' && !el.getAttribute('aria-label') && !el.textContent.trim())
          el.setAttribute('aria-label', el.getAttribute('title') || A11Y_ROT[el.dataset.act] || 'Ação');
        return;
      }
      if (!el.getAttribute('role')) el.setAttribute('role', 'button');
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    });
  };
  new MutationObserver(() => {
    if (!a11yT) a11yT = requestAnimationFrame(a11yPass);
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.getAttribute && e.target.getAttribute('role') === 'button' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      e.target.click();
    }
  });
  a11yPass();

  if (AS && REMOTE && SYNC.loggedIn()) {
    document
      .querySelector('.phone')
      .insertAdjacentHTML(
        'beforeend',
        '<div id="asload" class="lock"><p class="muted">Abrindo a conta do cliente…</p></div>'
      );
    SYNC.firstLoad()
      .then(r => {
        if (!r.remote) throw 0;
        adopt(r.remote);
        db.onboarded = true;
        $('#asload').remove();
        render();
        startSync();
      })
      .catch(() => {
        $('#asload').innerHTML =
          '<div class="obi"><p class="muted">Não foi possível abrir esta conta. Ela pode ter encerrado o compartilhamento.</p><button class="btn" data-act="sairdocli">Voltar</button></div>';
      });
  } else if (REMOTE && !SYNC.loggedIn()) authScreen();
  else {
    if (!AS) rendeInvest();
    render();
    if (!db.onboarded) obStart();
    else if (db.prefs.pin && !AS) showLock();
    if (REMOTE) startSync();
    drenaNotif();
    if (db.onboarded && !ob && !db.prefs.pin) setTimeout(avisoInstalar, 1200);
  }
})();
