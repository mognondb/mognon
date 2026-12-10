  /* ---------- Planejar (orçamento e metas) ---------- */
  /* hero comum das abas do Planejar: um número e uma frase de direção */
  const plHero = (lbl, big, sub, tone, extra) =>
    `<div class="card plh ${tone || ''}"><div class="plh-l">${lbl}</div><div class="plh-b">${big}</div><div class="plh-s">${sub}</div>${extra || ''}</div>`;
  const prazoMeses = pz => {
    const m = /^([a-zç]{3})[a-zç]*\/(\d{4})$/i.exec((pz || '').trim());
    if (!m) return null;
    const i = MESES.findIndex(x => x.slice(0, 3).toLowerCase() === m[1].toLowerCase());
    if (i < 0) return null;
    return (+m[2] - today.getFullYear()) * 12 + (i - today.getMonth());
  };
  const metaInfo = g => {
    const falta = Math.max(0, g.alvo - g.atual),
      pm = prazoMeses(g.prazo),
      meses = pm === null ? null : Math.max(1, pm + 1),
      mensal = falta && meses ? falta / meses : 0;
    return { falta, pm, meses, mensal, ok: falta <= 0, venc: pm !== null && pm < 0 && falta > 0 };
  };
  function aporteSheet(id) {
    const g = db.goals.find(x => x.id === id);
    if (!g) return;
    const mi = metaInfo(g),
      sug = mi.mensal ? Math.ceil(mi.mensal / 10) * 10 : 0;
    sheet(`<h3>Aportar em ${esc(g.nome)}<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 10px">${brl(g.atual)} de ${brl(g.alvo)}${mi.mensal ? ` · para chegar em ${esc(g.prazo)}, guarde cerca de <b>${brl(mi.mensal)}</b> por mês` : ''}</p>
    <div class="field"><label>Valor do aporte</label><input class="amount" id="ap-v" inputmode="decimal" placeholder="0,00" value="${sug ? String(sug).replace('.', ',') : ''}"></div>
    <div class="actions"><button class="btn" id="ap-ok">Aportar</button></div>`);
    $('#ap-ok').onclick = () => {
      const v = num($('#ap-v').value);
      if (!(v > 0)) return toast('Informe o valor');
      g.atual += v;
      save();
      closeSheet();
      render();
      toast('Aporte registrado');
    };
  }
  function vGoals() {
    const L = db.goals.map(g => ({ g, mi: metaInfo(g) })),
      guard = db.goals.reduce((x, g) => x + g.atual, 0),
      alvo = db.goals.reduce((x, g) => x + g.alvo, 0),
      mens = L.reduce((x, o) => x + o.mi.mensal, 0),
      mm = mediaMensal(),
      sobra = Math.max(0, mm.r - mm.d),
      aperta = mens > 0 && sobra > 0 && mens > sobra,
      venc = L.filter(o => o.mi.venc).length;
    /* ligação com a projeção: sobra prevista no fim do mês e reserva de emergência de 6 meses de gastos */
    let proj = null;
    try {
      if (db.accounts.length) proj = ritmoDados();
    } catch (e) {}
    const guardaRes = db.accounts.filter(a => a.tipo === 'poupanca').reduce((x, a) => x + saldo(a), 0) + db.invest.filter(i => i.tipo === 'Renda fixa' || i.tipo === 'Fundos').reduce((x, i) => x + i.atual, 0),
      temRes = db.goals.some(g => /reserva|emerg/i.test(g.nome)),
      alvoRes = mm.d * 6,
      mesesRes = mm.d > 0 ? guardaRes / mm.d : 0;
    const resCard = mm.d > 0 ? `<div class="card goal"><div class="head"><div><b>Reserva de emergência ideal</b><div class="small muted">6 meses das suas despesas médias (${brl(mm.d)}/mês)</div></div><div class="pct">${Math.round(Math.min(100, (guardaRes / alvoRes) * 100))}%</div></div><div class="bar"><i style="width:${Math.min(100, (guardaRes / alvoRes) * 100)}%"></i></div><div class="foot"><div class="small"><b>${brl(guardaRes)}</b> <span class="muted">em poupança, renda fixa e fundos · cobre ${mesesRes.toFixed(1).replace('.', ',')} ${mesesRes >= 1.05 || mesesRes < 0.95 ? 'meses' : 'mês'}</span></div>${temRes ? '' : `<button class="btn sm" data-act="resmeta" data-alvo="${Math.round(alvoRes)}">Criar meta</button>`}</div>${guardaRes >= alvoRes ? '<div class="gl"><span class="orc-pill ok">Reserva completa</span></div>' : `<div class="gl"><span class="small muted">Faltam ${brl(alvoRes - guardaRes)} para os 6 meses</span></div>`}</div>` : '';
    const projTxt = proj && mens > 0 ? `<div class="plh-f" style="margin-top:10px"><span>${proj.fim > 0 ? `Pela projeção, o mês fecha com <b>${brl(proj.fim)}</b> de sobra${proj.fim >= mens ? ': dá para aportar as metas deste mês.' : `: cobre ${Math.round((proj.fim / mens) * 100)}% do aporte do mês.`}` : 'Pela projeção, o mês fecha sem sobra: ajuste os gastos antes de aportar.'}</span></div>` : '';
    const hero = db.goals.length
      ? plHero(
          'Guardado nas metas',
          brl(guard),
          mens > 0
            ? `Para cumprir os prazos, guarde cerca de <b>${brl(mens)}</b> por mês${aperta ? `. Isso passa da sua sobra média (${brl(sobra)}): revise algum prazo.` : sobra > 0 ? `, o que cabe na sua sobra média de ${brl(sobra)}.` : '.'}${venc ? ` ${venc} meta${venc > 1 ? 's' : ''} com prazo vencido.` : ''}`
            : 'Todas as metas concluídas. Que tal criar a próxima?',
          aperta || venc ? 'warn' : '',
          `<div class="plbar"><i style="width:${alvo ? Math.min(100, (guard / alvo) * 100) : 0}%"></i></div><div class="plh-f"><span>${Math.round(alvo ? (guard / alvo) * 100 : 0)}% de ${brl(alvo)}</span></div>${projTxt}`
        )
      : '';
    return (
      hero +
      resCard +
      L.map(({ g, mi }) => {
        const p = Math.min(100, (g.atual / g.alvo) * 100),
          st = mi.ok
            ? ['ok', 'Concluída']
            : mi.venc
              ? ['over', 'Prazo vencido']
              : sobra > 0 && mi.mensal > sobra
                ? ['warn', 'Aperta']
                : mi.pm === null
                  ? ['', 'Sem prazo']
                  : ['ok', 'Dentro do prazo'];
        return `<div class="card goal"><div class="head"><div><b>${esc(g.nome)}</b><div class="small muted">Meta para ${esc(g.prazo)}${mi.meses && !mi.ok ? ` · ${mi.meses} ${mi.meses === 1 ? 'mês' : 'meses'}` : ''}</div></div><div class="pct">${Math.round(p)}%</div></div>
      <div class="bar"><i style="width:${p}%"></i></div>
      <div class="foot"><div class="small"><b>${brl(g.atual)}</b> <span class="muted">de ${brl(g.alvo)}</span></div><button class="btn sm" data-act="aporte" data-id="${g.id}">Aportar</button></div>
      <div class="gl"><span class="orc-pill ${st[0]}">${st[1]}</span>${mi.mensal ? `<span class="small">Guarde <b>${brl(mi.mensal)}</b>/mês</span>` : mi.ok ? '' : `<span class="small muted">Faltam ${brl(mi.falta)}</span>`}</div></div>`;
      }).join('') +
      `<button class="btn ghost" style="width:100%" data-act="newgoal">Nova meta</button>`
    );
  }
  const vPlan = () =>
    segv(
      planSeg,
      [
        ['orc', 'Orçamento'],
        ['metas', 'Metas'],
        ['agenda', 'Agenda'],
        ['div', 'Dívidas']
      ],
      'pseg'
    ) + { orc: vBud, metas: vGoals, agenda: vAgenda, div: vDividas }[planSeg]();

