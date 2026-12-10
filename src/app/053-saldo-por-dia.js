  /* ---------- Saldo por dia, por banco ---------- */
  let sdBanco = 'all',
    sdVazios = false;
  ACT.sdbanco = (b, d) => {
    sdBanco = d.b;
  };
  ACT.sdvazios = () => {
    sdVazios = !sdVazios;
  };
  const bancoDe = a => (a.banco || a.nome || 'Conta').trim();
  SUBS.saldia = () => {
    const bancos = [...new Set(db.accounts.map(bancoDe))];
    if (sdBanco !== 'all' && !bancos.includes(sdBanco)) sdBanco = 'all';
    const contas = db.accounts.filter(a => sdBanco === 'all' || bancoDe(a) === sdBanco),
      key = ymKey(ym.y, ym.m),
      ini = key + '-01',
      fimMes = key + '-' + pad(new Date(ym.y, ym.m + 1, 0).getDate()),
      real = t => !t.previsto || t.data > TODAY,
      nav = `<div class="gd-nav"><button class="iconbtn" data-act="mprev" aria-label="Mês anterior">${ICON.left}</button><b>${MESES[ym.m]} ${ym.y}</b><button class="iconbtn" data-act="mnext" aria-label="Próximo mês" style="transform:scaleX(-1)">${ICON.left}</button></div>`,
      chips = `<div class="chips scroll"><button class="chip ${sdBanco === 'all' ? 'on' : ''}" data-act="sdbanco" data-b="all">Todos os bancos</button>${bancos.map(b => `<button class="chip ${sdBanco === b ? 'on' : ''}" data-act="sdbanco" data-b="${esc(b)}">${esc(b)}</button>`).join('')}</div>`;
    if (!db.accounts.length)
      return `<h3 style="margin-bottom:6px">Saldo por dia</h3><div class="empty">Cadastre uma conta para ver o saldo por dia.</div>`;
    // saldo de cada conta no começo do mês
    const bal = {};
    contas.forEach(a => {
      bal[a.id] = r2(a.inicial + sum(db.tx.filter(t => t.conta === a.id && t.data < ini && real(t))));
    });
    const ini0 = r2(Object.values(bal).reduce((x, y) => x + y, 0)),
      porDia = {};
    db.tx
      .filter(t => bal[t.conta] !== undefined && t.data >= ini && t.data <= fimMes && real(t))
      .forEach(t => {
        const d = (porDia[t.data] = porDia[t.data] || {});
        d[t.conta] = (d[t.conta] || 0) + t.valor;
      });
    const dias = [];
    let ent = 0,
      sai = 0;
    for (let n = 1; n <= new Date(ym.y, ym.m + 1, 0).getDate(); n++) {
      const d = key + '-' + pad(n),
        mv = porDia[d] || {};
      let mov = 0;
      contas.forEach(a => {
        const v = mv[a.id] || 0;
        bal[a.id] = r2(bal[a.id] + v);
        mov += v;
      });
      Object.values(db.tx.filter(t => bal[t.conta] !== undefined && t.data === d && real(t))).forEach(t => {
        if (t.transf) return;
        if (t.valor > 0) ent += t.valor;
        else sai += -t.valor;
      });
      dias.push({
        d,
        mov: r2(mov),
        tem: Object.keys(mv).length > 0,
        total: r2(Object.values(bal).reduce((x, y) => x + y, 0)),
        porBanco: bancos
          .map(b => [
            b,
            r2(contas.filter(a => bancoDe(a) === b).reduce((x, a) => x + bal[a.id], 0)),
            contas.some(a => bancoDe(a) === b)
          ])
          .filter(x => x[2])
      });
    }
    const fim = dias.length ? dias[dias.length - 1].total : ini0,
      vis = dias.filter(x => sdVazios || x.tem || x.d === TODAY).reverse();
    const linha = x =>
      `<div class="item" ${x.tem ? `data-act="sddia" data-d="${x.d}"` : 'style="cursor:default"'}><div class="mid"><b>${fmtDay(x.d)}${x.d > TODAY ? ' <small class="muted">(previsto)</small>' : ''}</b><span class="${x.mov > 0 ? 'pos' : ''}">${x.tem ? (x.mov === 0 ? 'movimentos que se anulam' : (x.mov > 0 ? '+' : '') + brl(x.mov)) : 'sem movimento'}</span>${sdBanco === 'all' && x.porBanco.length > 1 ? `<div class="small muted">${x.porBanco.map(([b, v]) => `${esc(b)} ${brl(v)}`).join(' · ')}</div>` : ''}</div><div class="val ${x.total < 0 ? 'neg' : ''}">${brl(x.total)}</div></div>`;
    return `<h3 style="margin-bottom:6px">Saldo por dia</h3><p class="small muted" style="margin:0 0 10px">Saldo no fim de cada dia, por banco. Considera o saldo inicial e todos os lançamentos das contas.</p>${chips}${nav}
    <div class="tiles dois"><div><span>Saldo em ${fmtD(ini)}</span><b>${brl(ini0)}</b></div><div><span>Saldo no fim do mês</span><b class="${fim < 0 ? 'neg' : ''}">${brl(fim)}</b></div><div><span>Entradas</span><b class="pos">${brl(r2(ent))}</b></div><div><span>Saídas</span><b>${brl(r2(sai))}</b></div></div>
    <div class="card" style="padding:4px 12px">${vis.map(linha).join('') || '<div class="empty">Sem movimentos neste mês.</div>'}</div>
    <label class="chk" style="margin-top:10px"><input type="checkbox" ${sdVazios ? 'checked' : ''} data-act="sdvazios"> Mostrar dias sem movimento</label><p class="small muted">Transferências entre suas contas mudam o saldo de cada banco, mas não entram em entradas e saídas.</p>`;
  };
  MORE.push([23, 'goto', 'data-to="saldia"', 'bill', 'Saldo por dia', 'Saldo no fim de cada dia, por banco']);
  /* detalhamento genérico: lista de lançamentos em uma janela, cada um editável */
  function listaSheet(titulo, resumo, txs, extra = '', antes = '') {
    const l = txs.slice().sort((a, b) => b.data.localeCompare(a.data) || String(b.id).localeCompare(String(a.id)));
    sheet(`<h3>${esc(titulo)}<button data-act="close">×</button></h3>${resumo ? `<p class="small muted" style="margin:0 0 8px">${resumo}</p>` : ''}${antes}${l.length ? `<div class="mlist" style="max-height:48vh;overflow:auto">${l.map(txItem).join('')}</div>` : '<div class="empty">Nenhum lançamento.</div>'}${extra}`);
  }
  function detSheet(titulo, linhas, extra = '') {
    sheet(`<h3>${esc(titulo)}<button data-act="close">×</button></h3><div class="mlist">${linhas.filter(x => x && x[1] != null && x[1] !== '').map(x => `<div class="item" style="cursor:default"><div class="mid"><span>${esc(x[0])}</span><b>${esc(String(x[1]))}</b></div></div>`).join('')}</div>${extra}`);
    skipRender = true;
  }
  ACT.meicobdet = (b, d) => {
    const c = db.mei.cobr.find(x => x.id === d.id);
    if (!c) return;
    if (c.status === 'aberta') return cobSheet(c.id);
    detSheet(c.desc, [['Cliente', cliNome(c.cliente) || 'Sem cliente'], ['Valor', brl(c.valor)], ['Vencimento', fmtD(c.venc)], ['Situação', 'Recebida'], ['Nota fiscal', c.nf]],
      c.txId && db.tx.some(t => t.id === c.txId) ? `<button class="btn" style="width:100%;margin-top:10px" data-act="edit" data-id="${c.txId}">Ver o lançamento do recebimento</button>` : '');
  };
  ACT.meiclitx = (b, d) => {
    const id = d.id || '',
      c = id ? db.mei.clientes.find(x => x.id === id) : null,
      l = allTx().filter(t => (t.cliente || '') === id && meiRev(t) && t.data.startsWith(meiAno + '-')),
      ab = db.mei.cobr.filter(x => (x.cliente || '') === id && x.status === 'aberta');
    listaSheet(c ? c.nome : 'Sem cliente informado', `${l.length} recebimento${l.length === 1 ? '' : 's'} em ${meiAno} · ${brl(l.reduce((s, t) => s + t.valor, 0))}${ab.length ? ` · ${ab.length} cobrança(s) em aberto (${brl(ab.reduce((s, x) => s + x.valor, 0))})` : ''}. Toque em um para editar.`, l,
      c ? `<button class="btn ghost" style="width:100%;margin-top:10px" data-act="meiclied" data-id="${c.id}">Editar cliente</button>` : '');
    skipRender = true;
  };
  ACT.dasdet = (b, d) => {
    const p = db.mei.dasPago[d.k];
    if (p && p.txId && db.tx.some(t => t.id === p.txId)) return txSheet({ id: p.txId });
    dasPagarSheet(d.k);
  };
  ACT.casacat = (b, d) => {
    const key = casaKey || curKey(), l = casaResumo(key).it.filter(t => t.cat === d.id).sort((a, c) => c.data.localeCompare(a.data));
    sheet(`<h3>${esc(casaCatNome(d.id).nome)} · ${mesAno(key)}<button data-act="close">×</button></h3><div class="mlist">${l.map(t => `<div class="item" style="cursor:default"><div class="mid"><b>${esc(t.desc || casaCatNome(t.cat).nome)}</b><span>${fmtD(t.data)} · ${esc(t.quem)}</span></div><div class="val">${brl(-t.valor)}</div></div>`).join('')}</div>`);
    skipRender = true;
  };
  ACT.casadet = (b, d) => {
    const t = casaResumo(d.m).it.sort((a, c) => c.data.localeCompare(a.data)).slice(0, 60)[+d.i];
    if (!t) return;
    detSheet(t.desc || casaCatNome(t.cat).nome, [['Valor', brl(-t.valor)], ['Data', fmtD(t.data)], ['Categoria', casaCatNome(t.cat).nome], ['Quem gastou', t.quem], ['Lançado por', t.quem !== t.por ? t.por : '']],
      t.meu && t.id && db.tx.some(x => x.id === t.id) ? `<button class="btn" style="width:100%;margin-top:10px" data-act="edit" data-id="${t.id}">Abrir no meu extrato</button>` : '');
  };
  ACT.acdet = (b, d) => {
    const s = acertoCalc().sug[+d.i];
    if (!s) return;
    const l = allTx().filter(t => !t.previsto && isFlux(t) && t.valor < 0 && t.quem === 'comum');
    listaSheet(`${pessoaNome(s.de)} deve ${brl(s.valor)} a ${pessoaNome(s.para)}`, `Soma das despesas da casa (${l.length}), divididas igualmente, menos os acertos já registrados. Toque em um lançamento para editar.`, l,
      `<button class="btn" style="width:100%;margin-top:10px" data-act="acertar" data-i="${d.i}">Registrar acerto</button>`);
    skipRender = true;
  };
  ACT.impdet = (b, d) => {
    const x = (db.importacoes || []).find(i => i.id === d.id),
      l = db.tx.filter(t => t.imp === d.id);
    listaSheet(x ? x.nome : 'Importação', `${fmtD(x ? x.em : TODAY)} · ${l.length} lançamento${l.length === 1 ? '' : 's'}. Toque em um para editar.`, l,
      `<button class="btn danger" style="width:100%;margin-top:10px" data-act="impundo" data-id="${d.id}">Excluir importação</button>`);
    skipRender = true;
  };
  ACT.agdet = (b, d) => {
    const a = db.agenda.find(x => x.id === d.id);
    if (!a) return;
    detSheet(a.tipo, [['Data', fmtD(a.data)], ['Horário', a.hora], ['Contato', a.contato], ['Situação', a.status], ['Observação', a.obs || a.nota]],
      `<button class="btn danger" style="width:100%;margin-top:10px" data-act="agdel" data-id="${a.id}">Cancelar agendamento</button>`);
  };
  ACT.consdet = (b, d) => {
    const c = db.consent.find(x => x.id === d.id);
    if (!c) return;
    detSheet('Dados compartilhados', [['Data', fmtD(c.data)], ['Situação', c.status === 'ativo' ? 'Ativo' : 'Revogado'], ...c.itens.map(i => ['Bloco', (CM_ITENS.find(x => x[0] === i) || [0, i])[1]])],
      c.status === 'ativo' ? `<button class="btn danger" style="width:100%;margin-top:10px" data-act="revogar" data-id="${c.id}">Revogar</button>` : '');
  };
  ACT.sddia = (b, d) => {
    const ids = new Set(contasLivres().concat(db.accounts.filter(a => a.tipo === 'beneficio')).map(a => a.id)),
      l = db.tx.filter(t => t.data === d.d && ids.has(t.conta) && (sdBanco === 'all' || (accOf(t.conta) && bancoDe(accOf(t.conta)) === sdBanco)));
    listaSheet(fmtDay(d.d), `${l.length} lançamento${l.length === 1 ? '' : 's'} neste dia. Toque em um para editar.`, l);
    skipRender = true;
  };
  ACT.irc = (b, d) => {
    const l = allTx().filter(t => isFlux(t) && t.data.slice(0, 4) === d.ano && t.cat === d.id);
    listaSheet(`${catOf(d.id).nome} em ${d.ano}`, `${l.length} lançamento${l.length === 1 ? '' : 's'} · ${brl(l.reduce((x, t) => x + Math.abs(eff(t)), 0))}. Toque em um para editar.`, l);
    skipRender = true;
  };
  ACT.assindet = (b, d) => {
    const a = Inteligencia.assinaturas(lancsPadrao()).find(x => x.chave === d.k);
    if (!a) return;
    const l = allTx().filter(t => isFlux(t) && t.valor < 0 && !t.parcela && Inteligencia.chave(t.desc) === d.k),
      porMes = {};
    l.forEach(t => (porMes[t.data.slice(0, 7)] = (porMes[t.data.slice(0, 7)] || 0) + Math.abs(eff(t))));
    const ks = Object.keys(porMes).sort().slice(-12),
      mx = Math.max(...ks.map(k => porMes[k]), 1),
      total = ks.reduce((x, k) => x + porMes[k], 0),
      ja = db.recorr.some(r => Inteligencia.chave(r.nome) === d.k);
    const graf = `<div class="wk" style="grid-template-columns:repeat(${ks.length},1fr);height:100px">${ks.map((k, i) => `<div class="wkc"><b>${i === ks.length - 1 ? brl(porMes[k]).replace('R$ ', '') : ''}</b><i style="height:${Math.max(3, (porMes[k] / mx) * 56)}px" class="${i === ks.length - 1 && a.aumento > 0 ? 'hi' : ''}"></i><span>${MESES[keyParts(k).m].slice(0, 3)}</span></div>`).join('')}</div>`;
    listaSheet(
      a.nome,
      `${brl(a.valor)} por mês · ${brl(a.valor * 12)} por ano · ${a.vezes} meses seguidos${a.aumento > 0 ? ` · <b class="neg">subiu ${brl(a.aumento)}</b>` : ''}. Pago nos últimos ${ks.length} meses: <b>${brl(total)}</b>.`,
      l,
      `<div class="actions" style="margin-top:12px">${ja ? '' : `<button class="btn" data-act="assinrec" data-k="${esc(d.k)}">Cadastrar como conta recorrente</button>`}<button class="btn ghost" data-act="assinver" data-k="${esc(d.k)}">Ver em Lançamentos</button></div>`,
      `<div style="margin:4px 0 10px">${graf}</div>`
    );
    skipRender = true;
  };
