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
