  /* ---------- Acerto de contas do casal/família ---------- */
  function acertoCalc() {
    const ps = db.pessoas.map(p => p.id),
      n = ps.length,
      net = Object.fromEntries(ps.map(p => [p, 0]));
    allTx().forEach(t => {
      if (t.previsto || !isFlux(t) || t.valor >= 0 || t.quem !== 'comum') return;
      const o = origemOf(t),
        pg = o && o.dono;
      if (!ps.includes(pg)) return;
      const v = Math.abs(eff(t));
      net[pg] += v;
      ps.forEach(p => {
        net[p] -= v / n;
      });
    });
    (db.acertos || []).forEach(x => {
      if (x.de in net) net[x.de] += x.valor;
      if (x.para in net) net[x.para] -= x.valor;
    });
    const dev = ps
        .filter(p => net[p] < -0.5)
        .map(p => ({ p, v: -net[p] }))
        .sort((a, b) => b.v - a.v),
      cre = ps
        .filter(p => net[p] > 0.5)
        .map(p => ({ p, v: net[p] }))
        .sort((a, b) => b.v - a.v),
      sug = [];
    dev.forEach(d => {
      let r = d.v;
      cre.forEach(c => {
        if (r < 0.5 || c.v < 0.5) return;
        const x = Math.min(r, c.v);
        sug.push({ de: d.p, para: c.p, valor: Math.round(x * 100) / 100 });
        r -= x;
        c.v -= x;
      });
    });
    return { net, sug };
  }
  MORE.push([
    51,
    'goto',
    'data-to="acerto"',
    'swap',
    'Acerto de contas',
    () => (db.prefs.familia ? 'Quem deve a quem na casa' : 'Rachas e reembolsos a receber')
  ]);
  SUBS.acerto = () => {
    const { net, sug } = acertoCalc(),
      rach = rachasPend(),
      aRec = rach.reduce((s, p) => s + p.resta, 0);
    return `<h3 style="margin-bottom:6px">Acerto de contas</h3>${
      db.prefs.familia
        ? `<p class="small muted" style="margin:0 0 10px">Despesas marcadas como “Compartilhado” em “Quem gastou” são divididas por igual entre as ${db.pessoas.length} pessoas. Quem pagou de uma conta própria recebe a diferença.</p>
  <div class="card"><h3>Entre a casa</h3>${sug.length ? sug.map((s, i) => `<div class="item" data-act="acdet" data-i="${i}"><div class="mid"><b>${esc(pessoaNome(s.de))} deve ${brl(s.valor)} a ${esc(pessoaNome(s.para))}</b></div><button class="btn sm" data-act="acertar" data-i="${i}">Registrar acerto</button></div>`).join('') : '<div class="empty">Tudo certo: ninguém deve nada.</div>'}
    ${
      (db.acertos || []).length
        ? `<div class="small muted" style="margin-top:8px">Acertos já registrados: ${(db.acertos || [])
            .slice(-3)
            .map(x => `${fmtD(x.data)} ${esc(pessoaNome(x.de))} → ${esc(pessoaNome(x.para))} ${brl(x.valor)}`)
            .join(' · ')}</div>`
        : ''
    }</div>`
        : '<div class="card"><div class="small muted">Ative o modo casal e família em Mais → Casal e família para dividir despesas entre as pessoas da casa.</div></div>'
    }
  <div class="card"><h3>A receber de outras pessoas <small>${brl(aRec)}</small></h3><div class="small muted" style="margin-bottom:6px">Despesas que você dividiu (racha) e ainda não recebeu de volta. Ao receber (Pix, dinheiro), toque na despesa e registre ou vincule o Pix.</div>${rach.map(p => `<div class="item" data-act="reemb" data-id="${p.src.id}"><div class="mid"><b>${esc(p.src.desc)}</b><span>${fmtD(p.data)} · dividida por ${p.src.rachar}${rachaRecebido(p.src) > 0 ? ` · já recebido ${brl(rachaRecebido(p.src))}` : ''}</span></div><div class="val">${brl(p.resta)}</div></div>`).join('') || '<div class="empty">Nada a receber.</div>'}</div>`;
  };
  ACT.acertar = (b, d) => {
    const s = acertoCalc().sug[+d.i];
    if (!s) return;
    db.acertos = db.acertos || [];
    db.acertos.push({ id: 'z' + Date.now(), data: TODAY, de: s.de, para: s.para, valor: s.valor });
    save();
    toast('Acerto registrado');
  };

