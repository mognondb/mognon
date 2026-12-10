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

