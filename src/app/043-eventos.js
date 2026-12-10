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
