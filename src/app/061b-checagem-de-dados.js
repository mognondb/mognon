  /* ---------- Checagem de dados: vínculos incoerentes entre lançamentos e contas fixas/parcelamentos ---------- */
  MORE.push([
    57,
    'goto',
    'data-to="checagem"',
    'heart',
    'Checagem de dados',
    'Procura vínculos quebrados nos lançamentos'
  ]);
  /** Lista os problemas: cada um traz o lançamento e o motivo; `corrigivel` indica se dá para soltar o vínculo sozinho. */
  const checagemDados = () => {
    const out = [];
    const recs = new Set(db.recorr.map(r => r.id)),
      dvs = new Set(db.dividas.map(d => d.id));
    const visto = {};
    db.tx.forEach(t => {
      if (t.rec && !t.recq && !recs.has(t.rec)) out.push({ t, motivo: 'Ligado a uma conta fixa que não existe mais', corrigivel: true });
      else if (t.divida && !t.parc && !dvs.has(t.divida)) out.push({ t, motivo: 'Ligado a um parcelamento que não existe mais', corrigivel: true });
      else if (t.rec && t.recMes && !t.recq && !t.divida && !t.parc && t.data.slice(0, 7) < keyAdd(t.recMes, -2))
        out.push({ t, motivo: `Marcado como pagamento de ${t.recMes.slice(5)}/${t.recMes.slice(0, 4)}, mas a data é bem anterior`, corrigivel: true });
      else if (t.rec && t.divida && !t.parc) out.push({ t, motivo: 'Ligado ao mesmo tempo a uma conta fixa e a um parcelamento', corrigivel: true });
      if (t.rec && t.recMes && !t.recq && !t.parc && !t.divida) {
        const k = t.rec + '|' + t.recMes;
        if (visto[k]) out.push({ t, motivo: 'Dois lançamentos pagam a mesma conta fixa no mesmo mês', corrigivel: false });
        visto[k] = 1;
      }
    });
    const grupos = {};
    db.recorr.forEach(r => {
      const k = [r.tipo, (r.nome || '').trim().toLowerCase(), r.valor, r.dia, r.cat, r.conta, r.inicio, r.fim].join('|');
      (grupos[k] = grupos[k] || []).push(r);
    });
    const usos = r => db.tx.filter(t => t.rec === r.id).length;
    Object.values(grupos).forEach(g => {
      if (g.length < 2) return;
      const [fica, ...sobra] = g.slice().sort((a, b) => usos(b) - usos(a));
      sobra.forEach(r => out.push({ r, fica, motivo: 'Conta fixa repetida: existe outra igual, e as duas contam nos Previstos e no orçamento', corrigivel: true }));
    });
    return out;
  };
  SUBS.checagem = () => {
    const ps = checagemDados();
    const fix = ps.filter(p => p.corrigivel).length;
    return `<h3 style="margin-bottom:6px">Checagem de dados</h3><p class="small muted" style="margin:0 0 10px">Procura lançamentos ligados por engano a contas fixas ou parcelamentos e contas fixas repetidas, que podem esconder ou dobrar valores nos Previstos.</p>
    <div class="card">${
      ps.length
        ? ps
            .map(
              p =>
                p.r
                  ? `<div class="rg"><div class="rg-k"><b>${esc(p.r.nome)}</b> · ${brl(p.r.valor)} · dia ${p.r.dia}<div class="small muted">${esc(p.motivo)}</div></div></div>`
                  : `<div class="rg"><div class="rg-k"><b>${esc(p.t.desc)}</b> · ${fmtD(p.t.data)} · ${brl(Math.abs(p.t.valor))}<div class="small muted">${esc(p.motivo)}</div></div></div>`
            )
            .join('')
        : '<div class="empty">Tudo certo: nenhum vínculo incoerente encontrado.</div>'
    }</div>${fix ? `<div class="actions"><button class="btn" data-act="checafix">Corrigir ${fix} ${fix > 1 ? 'itens' : 'item'}</button></div><p class="small muted">Corrigir solta o vínculo ou remove a conta fixa repetida; os lançamentos continuam existindo e contando no saldo.</p>` : ''}`;
  };
  ACT.checafix = () => {
    let n = 0;
    checagemDados().forEach(p => {
      if (!p.corrigivel) return;
      if (p.r) {
        db.tx.forEach(t => {
          if (t.rec === p.r.id) t.rec = p.fica.id;
        });
        db.recorr = db.recorr.filter(x => x !== p.r);
        n++;
        return;
      }
      delete p.t.rec;
      delete p.t.divida;
      delete p.t.recMes;
      n++;
    });
    save();
    toast(n ? `${n} vínculo${n > 1 ? 's' : ''} corrigido${n > 1 ? 's' : ''}` : 'Nada a corrigir');
  };
