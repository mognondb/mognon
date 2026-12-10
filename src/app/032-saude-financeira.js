  /* ---------- Saúde financeira ---------- */
  function saude() {
    const m = mediaMensal(),
      ind = [],
      hasR = m.r > 0,
      key = curKey();
    const taxa = hasR ? (m.r - m.d) / m.r : null;
    ind.push({
      id: 'poup',
      nome: 'Taxa de poupança',
      peso: 25,
      score: taxa == null ? 0 : clamp(taxa / 0.2),
      valor: taxa == null ? 'sem renda registrada' : Math.round(taxa * 100) + '% da renda',
      meta: 'meta: 20% ou mais',
      dica: 'Separe uma parte da renda assim que ela entra (pague-se primeiro) e revise os gastos variáveis.'
    });
    const par = db.dividas.filter(d => divPagas(d) < d.parcelas).reduce((s, d) => s + d.valorParcela, 0),
      comp = hasR ? par / m.r : null;
    ind.push({
      id: 'div',
      nome: 'Dívidas sobre a renda',
      peso: 20,
      score: comp == null ? (par ? 0 : 1) : lin(comp, 0.15, 0.4),
      valor:
        comp == null ? (par ? 'sem renda registrada' : 'sem dívidas') : Math.round(comp * 100) + '% da renda',
      meta: 'meta: até 30%',
      dica: 'Priorize quitar as dívidas de maior juro e simule amortizações na aba Planejar > Dívidas.'
    });
    const reserva =
        db.accounts.filter(a => a.tipo === 'poupanca').reduce((s, a) => s + saldo(a), 0) +
        db.invest
          .filter(i => i.tipo === 'Renda fixa' || i.tipo === 'Fundos')
          .reduce((s, i) => s + i.atual, 0),
      meses = m.d > 0 ? reserva / m.d : reserva > 0 ? 12 : 0;
    ind.push({
      id: 'res',
      nome: 'Reserva de emergência',
      peso: 25,
      score: clamp(meses / 6),
      valor: meses.toFixed(1).replace('.', ',') + ' meses de gastos',
      meta: 'meta: 6 meses ou mais',
      dica: 'Monte uma reserva em aplicação com liquidez diária até cobrir 6 meses de despesas.'
    });
    const L = pfCards().reduce((s, c) => s + c.limite, 0),
      U = pfCards().reduce((s, c) => s + cardStats(c).usado, 0),
      uso = L ? U / L : 0;
    ind.push({
      id: 'lim',
      nome: 'Uso do limite dos cartões',
      peso: 15,
      score: L ? lin(uso, 0.3, 0.8) : 1,
      valor: L ? Math.round(uso * 100) + '% do limite' : 'sem cartões',
      meta: 'meta: até 30%',
      dica: 'Evite concentrar parcelas no cartão: antecipe parcelas com desconto e mantenha folga de limite.'
    });
    const gp = gastosPorCat(allTx().filter(t => compKey(t) === key)),
      cs = CATS.filter(
        c => !db.prefs.orcOff && c.tipo === 'out' && orcLim(c.id, key) > 0 && (gp[c.id] || 0) > 0
      ),
      ok = cs.filter(c => gp[c.id] <= orcLim(c.id, key)).length;
    ind.push({
      id: 'orc',
      nome: 'Orçamento do mês',
      peso: 10,
      score: cs.length ? ok / cs.length : 1,
      valor: cs.length ? `${ok} de ${cs.length} categorias dentro do limite` : 'sem gastos no mês',
      meta: 'meta: todas dentro do limite',
      dica: 'Ajuste os limites à realidade e acompanhe as categorias que mais estouram.'
    });
    const atr = alertas().filter(a => a.sev === 'danger' && /venc/.test(a.txt)).length;
    ind.push({
      id: 'dia',
      nome: 'Contas em dia',
      peso: 5,
      score: clamp(1 - atr / 3),
      valor: atr ? `${atr} conta(s) atrasada(s)` : 'nenhuma atrasada',
      meta: 'meta: nenhuma atrasada',
      dica: 'Cadastre as contas fixas como recorrentes e use a agenda para não esquecer vencimentos.'
    });
    const score = Math.round(
      (ind.reduce((s, i) => s + i.peso * i.score, 0) / ind.reduce((s, i) => s + i.peso, 0)) * 100
    );
    const nivel = score >= 80 ? 'Excelente' : score >= 60 ? 'Boa' : score >= 40 ? 'Atenção' : 'Crítica',
      cor =
        score >= 80
          ? 'var(--green)'
          : score >= 60
            ? 'var(--olive)'
            : score >= 40
              ? 'var(--gold)'
              : 'var(--red)';
    return { score, nivel, cor, ind, m };
  }
  function gauge(s, w = 150) {
    const L = Math.PI * 54;
    return `<svg viewBox="0 0 140 84" width="${w}" style="stroke:none"><path d="M16 74 A54 54 0 0 1 124 74" style="fill:none;stroke:var(--bg-alt);stroke-width:12;stroke-linecap:round"/><path d="M16 74 A54 54 0 0 1 124 74" style="fill:none;stroke:${s.cor};stroke-width:12;stroke-linecap:round;stroke-dasharray:${(L * s.score) / 100} ${L}"/><text x="70" y="64" text-anchor="middle" style="fill:var(--heading);font:600 26px Fraunces,serif">${s.score}</text><text x="70" y="80" text-anchor="middle" style="fill:var(--muted);font:10px Inter">de 100</text></svg>`;
  }
  WR.saude = () => {
    if (!db.accounts.length) return '';
    const s = saude(),
      pior = s.ind.slice().sort((a, b) => a.score - b.score)[0];
    return card(
      'Saúde financeira',
      link('goto', 'data-to="saude"', 'detalhes'),
      `<div class="gwrap">${gauge(s, 130)}<div><div class="nivel" style="color:${s.cor}">${s.nivel}</div><div class="small muted">${pior.score < 0.7 ? `Ponto de atenção: <b>${pior.nome}</b> (${pior.valor}).` : 'Seus indicadores estão saudáveis.'}</div></div></div>`
    );
  };
  SUBS.saude = () => {
    const s = saude(),
      bad = s.ind.filter(i => i.score < 0.7).sort((a, b) => a.score - b.score);
    return `<h3 style="margin-bottom:10px">Saúde financeira</h3><div class="card" style="text-align:center">${gauge(s, 200)}<div class="nivel" style="color:${s.cor};font-size:1.3rem">${s.nivel}</div><div class="small muted">Calculado a partir dos seus últimos meses de lançamentos.</div></div>
    <div class="card"><h3>Indicadores</h3>${s.ind.map(i => `<div class="ind"><div class="top"><b>${i.nome}</b><span>${i.valor}</span></div><div class="bar"><i class="${i.score < 0.4 ? 'over' : i.score < 0.7 ? 'warn' : ''}" style="width:${Math.max(4, i.score * 100)}%"></i></div><div class="small muted">${i.meta}</div></div>`).join('')}</div>
    <div class="card"><h3>O que melhorar primeiro</h3>${
      bad.length
        ? bad
            .slice(0, 3)
            .map(i => `<div class="tip"><b>${i.nome}</b><span>${i.dica}</span></div>`)
            .join('')
        : '<div class="small muted">Tudo certo por aqui. Continue acompanhando mês a mês.</div>'
    }</div>
    <div class="card cm"><h3>Quer um plano sob medida?</h3><p>A CM transforma esses indicadores em um plano de ação com metas e prazos.</p><button class="btn gold" data-act="diag">Pedir diagnóstico à CM</button></div>`;
  };
  MORE.push([
    30,
    'goto',
    'data-to="saude"',
    'chat',
    'Saúde financeira',
    'Pontuação e o que melhorar primeiro'
  ]);

