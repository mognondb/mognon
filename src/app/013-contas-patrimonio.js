  /* ---------- Contas: patrimônio, grupos, alertas e ações rápidas ---------- */
  let acReord = false;
  const GRP_CONTA = {
    corrente: ['cc', 'Contas correntes', '#0e7c86'],
    poupanca: ['rs', 'Reservas e investimentos', '#6a5bcd'],
    investimento: ['rs', 'Reservas e investimentos', '#6a5bcd'],
    carteira: ['din', 'Dinheiro', '#c97a1e'],
    beneficio: ['vl', 'Benefícios (vale)', '#2b8a66']
  };
  const grpDe = a => {
    const g = GRP_CONTA[a.tipo] || GRP_CONTA.corrente;
    return { id: g[0], nome: g[1], cor: g[2] };
  };
  const temMeiAcc = () => meiOn() && (meiContas().length > 0 || db.tx.some(empOf));
  const cenAtual = () => (temMeiAcc() && db.prefs.txCen === 'mei' ? 'mei' : 'pessoal');
  const cenSegHtml = () =>
    temMeiAcc()
      ? `<div class="seg txcen"><button class="${cenAtual() === 'mei' ? '' : 'on'}" data-act="txcen" data-v="pessoal">${ICON.home || ''} Pessoal</button><button class="${cenAtual() === 'mei' ? 'on' : ''}" data-act="txcen" data-v="mei">${ICON.bill || ''} MEI</button></div>`
      : '';
  const contasCen = () => db.accounts.filter(a => !meiOn() || !!a.mei === (cenAtual() === 'mei'));
  const deltaMes = a =>
    sum(db.tx.filter(t => t.conta === a.id && t.data.slice(0, 7) === curKey() && t.data <= TODAY));
  const venceEm = (a, dias) =>
    compromissos(0)
      .filter(o => o.tipo !== 'in' && o.conta === a.id && diffDays(TODAY, o.data) <= dias)
      .reduce((x, o) => x + o.valor, 0);
  const ultMov = a => db.tx.filter(t => t.conta === a.id && t.data <= TODAY).reduce((m, t) => (t.data > m ? t.data : m), '');
  function contasAlertas(contas) {
    const out = [];
    const rica = a => contas.filter(x => x.id !== a.id && x.tipo !== 'beneficio' && saldo(x) > 0).sort((p, q) => saldo(q) - saldo(p))[0];
    contas.forEach(a => {
      if (a.tipo === 'beneficio') return;
      const sd = saldo(a),
        r = rica(a);
      if (sd < 0)
        out.push({ sev: 'bad', t: `<b>${esc(a.nome)}</b> está negativa em <b>${brl(-sd)}</b>.`, bt: r ? 'Transferir' : '', act: r ? `data-act="transfer" data-de="${r.id}" data-para="${a.id}"` : '' });
      else {
        const dv = venceEm(a, 10);
        if (dv > sd + 0.004)
          out.push({ sev: 'warn', t: `<b>${esc(a.nome)}</b> não cobre <b>${brl(dv)}</b> que vencem em 10 dias (saldo ${brl(sd)}).`, bt: r ? 'Transferir' : '', act: r ? `data-act="transfer" data-de="${r.id}" data-para="${a.id}"` : '' });
      }
      const um = ultMov(a);
      if (um && a.tipo === 'corrente' && diffDays(um, TODAY) > 45)
        out.push({ sev: 'info', t: `<b>${esc(a.nome)}</b> sem movimentos há ${diffDays(um, TODAY)} dias. Atualize com o extrato.`, bt: 'Importar', act: 'data-act="acimp"' });
    });
    const o = { bad: 0, warn: 1, info: 2 };
    return out.sort((x, y) => o[x.sev] - o[y.sev]).slice(0, 3);
  }
  function vContas() {
    const ehMei = cenAtual() === 'mei',
      contas = contasCen(),
      tot = contas.reduce((x, a) => x + saldo(a), 0),
      dm = contas.reduce((x, a) => x + deltaMes(a), 0);
    const gr = {};
    contas.forEach(a => {
      const g = grpDe(a),
        o = (gr[g.id] = gr[g.id] || { ...g, l: [], tot: 0 });
      o.l.push(a);
      o.tot += saldo(a);
    });
    const grs = Object.values(gr).sort((x, y) => y.tot - x.tot),
      pos = grs.filter(g => g.tot > 0),
      soma = pos.reduce((x, g) => x + g.tot, 0);
    let pill1, pill2;
    if (ehMei) {
      const y = today.getFullYear(),
        dasPend = db.mei.ativo ? dasKeys(y).filter(k => k <= curKey() && dasSt(k) !== 'pago').length * dasVal() : 0;
      pill1 = ['Livre após o DAS', brl(Math.max(0, tot - dasPend))];
      pill2 = ['DAS em aberto', brl(dasPend)];
    } else {
      const pj = projecao(0);
      pill1 = [`Fecha ${MESES[today.getMonth()].slice(0, 3)} em`, brl(pj.projetado)];
      pill2 = ['A vencer no mês', brl(pj.saidas + pj.faturas)];
    }
    const hero = `<div class="card hero acthero"><div class="lbl">${ehMei ? 'Saldo do MEI' : 'Patrimônio em contas'}</div><div class="big">${brl(tot)}</div><div class="lbl">${dm >= 0 ? '▲' : '▼'} ${brl(Math.abs(dm))} em ${MESES[today.getMonth()]}</div>
      ${soma > 0 ? `<div class="compbar">${pos.map(g => `<i style="width:${(g.tot / soma) * 100}%;background:${g.cor}"></i>`).join('')}</div><div class="complg">${pos.map(g => `<span><i style="background:${g.cor}"></i>${esc(g.nome)} ${Math.round((g.tot / soma) * 100)}%</span>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:12px"><div class="pill"><span>${pill1[0]}</span><b>${pill1[1]}</b></div><div class="pill"><span>${pill2[0]}</span><b>${pill2[1]}</b></div></div></div>`;
    const al = contasAlertas(contas).map(
      x => `<div class="acal ${x.sev}"><i></i><span>${x.t}</span>${x.bt ? `<button class="btn sm" ${x.act}>${x.bt}</button>` : ''}</div>`
    );
    const rows = g =>
      g.l
        .map((a, i) => {
          const sd = saldo(a),
            d = deltaMes(a),
            dv = a.tipo === 'beneficio' ? 0 : venceEm(a, 10),
            tag = sd < 0 ? '<b class="pv late">Negativa</b>' : dv > sd ? '<b class="pv late">Não cobre vencimentos</b>' : '';
          return `<div class="acrow" ${acReord ? '' : `data-act="openacc" data-id="${a.id}"`}>${bankLogo(a.banco, 40, a.cor)}<div class="mid"><b>${esc(a.nome)}</b><span>${a.tipo === 'carteira' ? 'Dinheiro em mãos' : esc(a.banco) + ' · ' + TIPOS[a.tipo]}${a.mei && !ehMei ? '' : ''} ${tag}</span></div>${
            acReord
              ? `<div class="mv"><button data-act="accmove" data-id="${a.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">▲</button><button data-act="accmove" data-id="${a.id}" data-d="1" ${i === g.l.length - 1 ? 'disabled' : ''} aria-label="Descer">▼</button></div>`
              : `<div class="val ${sd < 0 ? 'neg' : ''}">${brl(sd)}<small class="${d < 0 ? 'neg' : d > 0 ? 'pos' : ''}">${d ? (d > 0 ? '▲ ' : '▼ ') + brl(Math.abs(d)) : 'sem variação'}</small></div>`
          }</div>`;
        })
        .join('');
    return `${cenSegHtml()}${hero}${al.length ? `<div class="acalerts">${al.join('')}</div>` : ''}
    <div class="aclist-h"><span>${contas.length} conta${contas.length === 1 ? '' : 's'}</span><span data-act="acreord" role="button">${acReord ? 'Concluir' : 'Reordenar'}</span></div>
    ${grs.map(g => `<div class="acgh"><span>${esc(g.nome)}</span><b>${brl(g.tot)}</b></div><div class="card acgrp">${rows(g)}</div>`).join('') || '<div class="empty">Nenhuma conta neste cenário.</div>'}
    <div class="actions"><button class="btn ghost" data-act="transfer">${ICON.swap} Transferir</button><button class="btn" data-act="newacc">Adicionar conta</button></div>`;
  }
  ACT.acreord = () => {
    acReord = !acReord;
  };
  ACT.accmove = (b, d) => {
    const a = accOf(d.id),
      g = grpDe(a).id,
      l = contasCen().filter(x => grpDe(x).id === g),
      i = l.findIndex(x => x.id === a.id),
      o = l[i + +d.d];
    if (!o) return;
    const ia = db.accounts.indexOf(a),
      io = db.accounts.indexOf(o);
    [db.accounts[ia], db.accounts[io]] = [db.accounts[io], db.accounts[ia]];
    save();
  };
  ACT.acimp = () => {
    closeSheet();
    tab = 'more';
    sub = 'import';
    goTop = true;
  };
  ACT.accverlanc = (b, d) => {
    const a = accOf(d.id);
    closeSheet();
    if (!a) return;
    db.prefs.txCen = a.mei ? 'mei' : 'pessoal';
    acc = 'a:' + a.id;
    txAba = 'real';
    tab = 'tx';
    det = null;
    goTop = true;
    save();
  };
  function acoesConta(id) {
    const a = accOf(id);
    if (!a) return;
    sheet(`<h3>${esc(a.nome)}<button data-act="close">×</button></h3><div class="mlist">
      <button class="mrow" data-act="newtx" data-forma="a:${a.id}"><span class="tx"><b>Novo lançamento</b></span></button>
      <button class="mrow" data-act="transfer" data-de="${a.id}"><span class="tx"><b>Transferir daqui</b></span></button>
      <button class="mrow" data-act="acimp"><span class="tx"><b>Importar extrato</b></span></button>
      <button class="mrow" data-act="accverlanc" data-id="${a.id}"><span class="tx"><b>Ver lançamentos</b></span></button>
      <button class="mrow" data-act="editacc" data-id="${a.id}"><span class="tx"><b>Editar conta</b></span></button></div>`);
  }
  function spark(vals) {
    const W = 320,
      H = 70,
      mn = Math.min(...vals),
      mx = Math.max(...vals),
      rg = mx - mn || 1,
      pt = vals.map((v, i) => [(i / (vals.length - 1)) * W, 6 + (H - 12) - ((v - mn) / rg) * (H - 12)]),
      ln = pt.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ');
    const zero = mn < 0 && mx > 0 ? 6 + (H - 12) - ((0 - mn) / rg) * (H - 12) : null;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="stroke:none"><defs><linearGradient id="spg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--olive-dark)" stop-opacity=".25"/><stop offset="1" stop-color="var(--olive-dark)" stop-opacity="0"/></linearGradient></defs>${zero !== null ? `<line x1="0" x2="${W}" y1="${zero}" y2="${zero}" stroke="var(--red)" stroke-width="1" stroke-dasharray="3 4" opacity=".6"/>` : ''}<path d="${ln} L${W} ${H} L0 ${H} Z" fill="url(#spg)"/><path d="${ln}" fill="none" stroke="var(--olive-dark)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pt[pt.length - 1][0]}" cy="${pt[pt.length - 1][1]}" r="3.5" fill="var(--olive-dark)"/></svg>`;
  }
  function cardTile(c, click) {
    const st = cardStats(c),
      fi = faturaInfo(c, st.atual),
      pct = Math.round((st.usado / c.limite) * 100);
    return `<div class="ccard" style="--c:${c.cor}" ${click ? `data-act="opencard" data-id="${c.id}"` : ''}>
    <div class="cc-top"><b style="display:flex;align-items:center;gap:8px">${bankOf(c.banco) ? bankLogo(c.banco, 24) : ''}${esc(c.nome)}</b><span>${c.corp ? 'Corporativo · ' : ''}${esc(c.bandeira)}</span></div><div class="cc-num">•••• •••• •••• ${esc(c.final)}<em>${esc(c.banco)}</em></div>
    <div class="cc-bar"><i style="width:${Math.min(100, pct)}%"></i></div>
    <div class="cc-row"><div><span>Usado (${pct}%)</span><b>${brl(st.usado)}</b></div><div><span>Disponível</span><b>${brl(st.disp)}</b></div><div><span>Fatura atual</span><b>${brl(st.aberta)}</b></div></div>
    <div class="cc-foot">Fecha ${fmtD(fi.fecha)} · Vence ${fmtD(fi.venc)}</div></div>`;
  }
  function vCartoes() {
    const cartoes = db.cards.filter(c => !meiOn() || !!c.corp === (cenAtual() === 'mei')),
      L = cartoes.reduce((s, c) => s + c.limite, 0),
      st = cartoes.map(cardStats),
      U = st.reduce((s, x) => s + x.usado, 0),
      A = st.reduce((s, x) => s + x.fechada + x.aberta, 0);
    return `${
      cartoes.length
        ? `<div class="card"><h3>Visão geral dos cartões</h3><div class="tiles"><div><span>Limite total</span><b>${brl(L)}</b></div><div><span>Usado</span><b>${brl(U)}</b></div><div><span>Disponível</span><b class="${L - U < 0 ? 'neg' : 'pos'}">${brl(L - U)}</b></div></div>
      <div class="bar" style="margin:12px 0 6px"><i class="${U > L ? 'over' : U / L > 0.85 ? 'warn' : ''}" style="width:${Math.min(100, (U / L) * 100)}%"></i></div><div class="small muted">Faturas a pagar agora: <b>${brl(A)}</b> · parcelas futuras: <b>${brl(U - A)}</b></div></div>`
        : ''
    }
    ${cartVisaoHtml()}${cartoes.map(c => cardTile(c, true)).join('') || '<div class="empty">Nenhum cartão cadastrado ainda.</div>'}<div class="actions"><button class="btn" data-act="newcard">Adicionar cartão</button></div>`;
  }
  function vAccDet() {
    const a = accOf(det.id);
    if (!a) {
      det = null;
      return vAcc();
    }
    const { r, d } = rd(db.tx.filter(t => t.conta === a.id && thisMonth(t)));
    const list = db.tx
      .filter(t => t.conta === a.id)
      .sort((x, y) => y.data.localeCompare(x.data) || y.id.localeCompare(x.id))
      .slice(0, 8);
    const atual = saldo(a),
      serie = [];
    for (let i = 30; i >= 0; i--) {
      const dt = keyAddDays(TODAY, -i);
      serie.push(atual - sum(db.tx.filter(t => t.conta === a.id && t.data > dt && t.data <= TODAY)));
    }
    const mn = Math.min(...serie),
      iMn = serie.indexOf(mn),
      var30 = atual - serie[0];
    const prox = compromissos(1)
      .filter(o => o.conta === a.id && diffDays(TODAY, o.data) <= 30)
      .slice(0, 4);
    return `<button class="back" data-act="backdet">${ICON.left} Contas</button>
    <div class="card hero" style="background:linear-gradient(135deg,${a.cor},color-mix(in srgb,${a.cor} 70%,#fff))"><div class="lbl">${esc(a.banco)} · ${TIPOS[a.tipo]}</div><div class="big" style="margin-bottom:2px">${brl(atual)}</div><div class="lbl">${esc(a.nome)}</div>
      <div class="row" style="margin-top:12px"><div class="pill"><span>Entradas no mês</span><b>${brl(r)}</b></div><div class="pill"><span>Saídas no mês</span><b>${brl(d)}</b></div></div></div>
    <div class="acacts"><button class="btn" data-act="newtx" data-forma="a:${a.id}">Novo lançamento</button><button class="btn ghost" data-act="transfer" data-de="${a.id}">${ICON.swap} Transferir</button><button class="btn ghost" data-act="acimp">Importar extrato</button><button class="btn ghost" data-act="editacc" data-id="${a.id}">Editar conta</button></div>
    <div class="card"><h3>Saldo nos últimos 30 dias<small>${var30 >= 0 ? '▲' : '▼'} ${brl(Math.abs(var30))}</small></h3>${spark(serie)}<div class="small muted" style="margin-top:6px">${mn < atual - 0.004 ? `Menor saldo: <b>${brl(mn)}</b> em ${fmtD(keyAddDays(TODAY, -(30 - iMn)))}` : 'Hoje é o menor saldo do período'}</div></div>
    ${prox.length ? `<div class="card"><h3>Próximos vencimentos<small>30 dias</small></h3>${prox.map(o => `<div class="mcr"><span>${esc(o.nome)}<em class="muted">${fmtD(o.data)}</em></span><b>${o.tipo === 'in' ? '+' : '−'}${brl(o.valor)}</b></div>`).join('')}</div>` : ''}
    <div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Últimos lançamentos<small><span data-act="accverlanc" data-id="${a.id}" style="cursor:pointer;color:var(--olive-dark);text-transform:none;letter-spacing:0">ver todos ›</span></small></h3>${list.map(txItem).join('') || '<div class="empty">Sem lançamentos nesta conta.</div>'}</div>`;
  }
  const STATUS = { aberta: 'Aberta', fechada: 'Fechada', vencida: 'Vencida', paga: 'Paga', futura: 'Futura' };
  function vCardDet() {
    const c = cardOf(det.id);
    if (!c) {
      det = null;
      return vAcc();
    }
    const st = cardStats(c),
      keys = keysOf(c);
    if (!fk || !keys.includes(fk)) {
      const abertas = keys.filter(k => !paga(c, k) && k <= st.atual);
      fk = abertas.length ? abertas[0] : st.atual;
    }
    const fi = faturaInfo(c, fk),
      i = keys.indexOf(fk),
      sc = Math.max(c.limite, st.usado);
    const par = db.compras
      .filter(x => x.cartao === c.id && x.n > 1)
      .map(x => {
        const ps = parcelasDe(x, c),
          pend = ps.filter(p => !paga(c, p.fat));
        return { x, pagas: ps.length - pend.length, rest: -sum(pend), v: ps[0] ? -ps[0].valor : 0 };
      })
      .filter(r => r.pagas < r.x.n)
      .sort((a, b) => b.rest - a.rest);
    const prox = [];
    for (let k = 0; k < 6; k++) {
      const key = keyAdd(st.atual, k);
      prox.push({ key, total: faturaInfo(c, key).total });
    }
    const pmax = Math.max(...prox.map(p => p.total), 1),
      mapaP = Cartao.mapaParcelas(
        cardParcelas(c)
          .filter(p => p.n > 1 && !p.sintetico && !paga(c, p.fat))
          .map(p => ({ fat: p.fat, v: -p.valor })),
        st.atual,
        6
      );
    return `<button class="back" data-act="backdet">${ICON.left} Cartões</button>${cardTile(c, false)}
    <div class="actions" style="margin:0 0 14px"><button class="btn gold" data-act="newcompra" data-id="${c.id}">Nova compra</button><button class="btn ghost" data-act="editcard" data-id="${c.id}" style="flex:0 0 auto">${ICON.edit} Editar</button></div>
    <div class="cinfo">${c.anuidade ? `<span>Anuidade ${brl(c.anuidade.valor)}/ano (12x ${brl(c.anuidade.valor / 12)})</span>` : ''}<span>Rotativo ${String(c.juros || 12).replace('.', ',')}% a.m.</span>${(c.adicionais || []).map(a => `<span>Adicional: ${esc(a.nome)} ••${esc(a.final)}</span>`).join('')}</div>
    ${cartGestaoHtml(c, st)}
    <div class="card"><h3>Limite de crédito</h3><div class="lbar big"><i style="width:${((st.fechada + st.aberta) / sc) * 100}%;background:var(--olive-dark)"></i><i style="width:${(st.futuras / sc) * 100}%;background:var(--gold)"></i></div>
      <div class="lg"><div><i style="background:var(--olive-dark)"></i>Faturas a pagar<em>${brl(st.fechada + st.aberta)}</em></div><div><i style="background:var(--gold)"></i>Parcelas futuras<em>${brl(st.futuras)}</em></div><div><i style="background:var(--bg-alt);border:1px solid var(--border)"></i>Disponível<em class="${st.disp < 0 ? 'neg' : 'pos'}">${brl(st.disp)}</em></div><div class="tot"><span>Limite total</span><em>${brl(c.limite)}</em></div></div></div>
    <div class="card"><div class="fnav"><button data-act="fprev" ${i <= 0 ? 'disabled' : ''} aria-label="Fatura anterior">${ICON.left}</button><div><b>Fatura ${mesAno(fk)}</b><span class="badge ${fi.status}">${STATUS[fi.status]}</span></div><button data-act="fnext" ${i >= keys.length - 1 ? 'disabled' : ''} aria-label="Próxima fatura">${ICON.right}</button></div>
      <div class="tiles"><div><span>Competência</span><b>${mesAno(fk)}</b></div><div><span>Fecha / vence</span><b>${fmtD(fi.fecha)} · ${fmtD(fi.venc)}</b></div><div><span>Total</span><b>${brl(fi.total)}</b></div></div>
      ${porPortador(c, fi)}${
        fi.status === 'paga'
          ? `<div class="paidbox">${fi.pg.parcial ? 'Paga parcialmente' : 'Paga'} em ${fmtD(fi.pg.em)} com ${esc((accOf(fi.pg.conta) || {}).nome || 'conta')}${fi.pg.parcial ? ` · ${brl(fi.pg.restante)} rolaram para a próxima fatura (rotativo)` : ''} <button class="btn sm ghost" data-act="unpay" data-id="${c.id}" data-k="${fk}">Desfazer</button></div>`
          : fi.total > 0 && fi.status !== 'futura'
            ? `<button class="btn gold" style="width:100%;margin-top:12px" data-act="payfat" data-id="${c.id}" data-k="${fk}">Pagar fatura · ${brl(fi.total)}</button>${fi.status === 'aberta' ? '<div class="small muted" style="margin-top:6px">Fatura ainda aberta: o valor pode mudar até o fechamento.</div>' : ''}`
            : ''
      }
      <div style="margin-top:6px">${fi.parcelas.map(txItem).join('') || '<div class="empty">Sem compras nesta fatura.</div>'}</div></div>
    <div class="card"><h3>Parcelamentos ativos <small>${brl(par.reduce((s, r) => s + r.rest, 0))} a pagar</small></h3>${par.map(r => `<div class="inst" data-act="edit" data-id="${r.x.id}"><div class="inst-top"><b>${esc(r.x.desc)}</b><span>${brl(r.rest)}</span></div><div class="bar"><i style="width:${(r.pagas / r.x.n) * 100}%"></i></div><div class="small muted">${r.pagas} de ${r.x.n} pagas · ${r.x.n}x de ${brl(r.v)} · restam ${r.x.n - r.pagas}</div></div>`).join('') || '<div class="empty">Nenhuma compra parcelada em andamento.</div>'}</div>
    <div class="card"><h3>Próximas faturas <small>previsão</small></h3>${prox.map((p, i) => `<div class="mini fwide"><span>${mesAno(p.key)}</span><div class="bar"><i style="width:${(p.total / pmax) * 100}%"></i></div><em>${brl(p.total)}</em></div>${mapaP[i].total > 0 ? `<div class="small muted" style="margin:-4px 0 6px 2px">parcelas: ${brl(mapaP[i].total)}${mapaP[i].libera > 0 ? ` · <b class="pos">libera ${brl(mapaP[i].libera)}</b>` : ''}</div>` : ''}`).join('')}</div>`;
  }

