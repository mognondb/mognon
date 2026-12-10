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

