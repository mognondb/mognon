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
    return o && id in o ? o[id] : db.budgets[id] || 0;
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

