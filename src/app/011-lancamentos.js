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

