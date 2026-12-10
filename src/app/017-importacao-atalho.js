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

