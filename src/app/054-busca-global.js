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
