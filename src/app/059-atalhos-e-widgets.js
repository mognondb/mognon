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

