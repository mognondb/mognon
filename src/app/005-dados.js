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

