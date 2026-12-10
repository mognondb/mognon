  /* ---------- Orçamento específico do MEI: limites por categoria de despesa do negócio e meta de lucro ---------- */
  let meiOrcKey = null;
  const meiOrcCats = () => ALL_CATS.filter(c => c.mei && c.tipo === 'out' && c.id !== 'mei_retsai');
  function meiOrcDados(k) {
    const orc = db.mei.orc || {},
      tm = meiTx().filter(t => t.data.slice(0, 7) === k),
      gasto = {};
    tm.filter(meiDesp).forEach(t => (gasto[t.cat] = (gasto[t.cat] || 0) + Math.abs(eff(t))));
    const rec = tm.filter(meiRev).reduce((s, t) => s + t.valor, 0),
      rows = meiOrcCats()
        .map(c => ({ c, L: +orc[c.id] || 0, g: gasto[c.id] || 0 }))
        .filter(r => r.L > 0 || r.g > 0)
        .sort((a, b) => (b.L > 0) - (a.L > 0) || b.g - a.g);
    const lim = rows.reduce((s, r) => s + r.L, 0),
      gl = rows.filter(r => r.L > 0).reduce((s, r) => s + r.g, 0),
      gas = rows.reduce((s, r) => s + r.g, 0);
    return { k, rows, lim, gl, gas, rec, lucro: rec - gas, meta: +db.mei.metaLucro || 0 };
  }
  function meiOrc() {
    const k = meiOrcKey || curKey(),
      D = meiOrcDados(k),
      cur = k === curKey(),
      resta = D.lim - D.gl,
      p = D.lim ? Math.min(100, (D.gl / D.lim) * 100) : 0;
    const nav = `<div class="month" style="margin:0 auto 10px;width:max-content"><button data-act="meiorcm" data-v="-1" aria-label="Mês anterior">${ICON.left}</button><span>${mesAno(k)}</span><button data-act="meiorcm" data-v="1" aria-label="Próximo mês" ${k >= curKey() ? 'disabled' : ''}>${ICON.right}</button></div>`;
    const topo = D.lim
      ? plHero(resta < 0 ? 'Passou do orçamento do MEI' : 'Restam no orçamento do MEI', brl(Math.abs(resta)), `Despesas de ${brl(D.gl)} em ${brl(D.lim)} de limite${D.gas > D.gl ? `, mais ${brl(D.gas - D.gl)} em categorias sem limite` : ''}.`, resta < 0 ? 'over' : p > 85 ? 'warn' : 'ok', `<div class="plbar"><i style="width:${p}%"></i></div>`)
      : `<div class="card"><h3>Orçamento do MEI</h3><p class="small muted" style="margin:4px 0 10px">Defina quanto o negócio pode gastar por mês em cada categoria. Ele é separado do seu orçamento pessoal e só considera as despesas do MEI.</p><button class="btn" data-act="meiorcsug">Sugerir limites pela média dos últimos 3 meses</button></div>`;
    const metaPct = D.meta ? Math.max(0, Math.min(100, (D.lucro / D.meta) * 100)) : 0;
    const lucroCard = `<div class="card goal"><div class="head"><div><b>Meta de lucro do mês</b><div class="small muted">Receitas ${brl(D.rec)} − despesas ${brl(D.gas)}</div></div>${D.meta ? `<div class="pct">${Math.round(metaPct)}%</div>` : ''}</div>${D.meta ? `<div class="bar"><i style="width:${metaPct}%"></i></div>` : ''}<div class="foot"><div class="small"><b class="${D.lucro < 0 ? 'neg' : ''}">${brl(D.lucro)}</b> <span class="muted">${D.meta ? 'de ' + brl(D.meta) : 'de lucro até agora'}</span></div><button class="btn sm ghost" data-act="meimeta">${D.meta ? 'Editar meta' : 'Definir meta'}</button></div></div>`;
    const linhas = D.rows
      .map(r => {
        const pc = r.L ? Math.min(100, (r.g / r.L) * 100) : 0,
          st = !r.L ? ['', 'Sem limite'] : r.g > r.L ? ['over', 'Estourou'] : pc > 85 ? ['warn', 'Perto do limite'] : ['ok', 'No limite'];
        return `<div class="card goal" data-act="meiorclim" data-id="${r.c.id}" style="cursor:pointer"><div class="head"><div><b>${esc(r.c.nome.replace('MEI · ', ''))}</b><div class="small muted">${r.L ? `limite ${brl(r.L)}` : 'toque para definir um limite'}</div></div><div class="pct">${brl(r.g)}</div></div>${r.L ? `<div class="bar"><i style="width:${pc}%"></i></div>` : ''}<div class="gl"><span class="orc-pill ${st[0]}">${st[1]}</span>${r.L ? `<span class="small">${r.g > r.L ? 'Acima em ' + brl(r.g - r.L) : 'Restam ' + brl(r.L - r.g)}</span>` : ''}</div></div>`;
      })
      .join('');
    return `${nav}${topo}${lucroCard}${linhas}${D.lim ? `<div class="actions" style="margin-top:6px"><button class="btn ghost" data-act="meiorcsug">Sugerir limites pela média</button><button class="btn ghost" data-act="meiorcnovo">Limite em outra categoria</button></div>` : `<button class="btn ghost" style="width:100%" data-act="meiorcnovo">Definir limite por categoria</button>`}`;
  }
  ACT.meiorcm = (b, d) => {
    const k = keyAdd(meiOrcKey || curKey(), +d.v);
    if (k <= curKey()) meiOrcKey = k;
  };
  ACT.meiorclim = (b, d) => {
    const c = ALL_CATS.find(x => x.id === d.id);
    if (!c) return;
    const L = +(db.mei.orc || {})[c.id] || 0;
    sheet(`<h3>Limite mensal<button data-act="close">×</button></h3><p><b>${esc(c.nome.replace('MEI · ', ''))}</b></p><div class="field"><label>Limite por mês</label><input class="amount" id="mo-v" inputmode="decimal" placeholder="0,00" value="${L ? String(L).replace('.', ',') : ''}"></div><div class="actions">${L ? '<button class="btn ghost danger" id="mo-del">Remover limite</button>' : ''}<button class="btn" id="mo-ok">Salvar</button></div>`);
    $('#mo-ok').onclick = () => {
      const v = num($('#mo-v').value);
      if (!(v > 0)) return toast('Informe o valor do limite');
      (db.mei.orc = db.mei.orc || {})[c.id] = Math.round(v * 100) / 100;
      save();
      closeSheet();
      render();
    };
    if (L)
      $('#mo-del').onclick = () => {
        delete db.mei.orc[c.id];
        save();
        closeSheet();
        render();
      };
    skipRender = true;
  };
  ACT.meiorcnovo = () => {
    const l = meiOrcCats().filter(c => !((db.mei.orc || {})[c.id] > 0));
    sheet(`<h3>Em qual categoria?<button data-act="close">×</button></h3><div class="mlist">${l.map(c => `<div class="item" data-act="meiorclim" data-id="${c.id}"><div class="dot" style="background:${c.cor}"></div><div class="mid"><b>${esc(c.nome.replace('MEI · ', ''))}</b></div></div>`).join('') || '<div class="empty">Todas as categorias já têm limite.</div>'}</div>`);
    skipRender = true;
  };
  ACT.meiorcsug = () => {
    const ks = [1, 2, 3].map(i => keyAdd(curKey(), -i)),
      tot = {};
    meiTx().filter(meiDesp).forEach(t => {
      if (ks.includes(t.data.slice(0, 7))) tot[t.cat] = (tot[t.cat] || 0) + Math.abs(eff(t));
    });
    const orc = (db.mei.orc = db.mei.orc || {});
    let n = 0;
    Object.keys(tot).forEach(id => {
      if (tot[id] / 3 < 20 || orc[id] > 0) return;
      orc[id] = Math.ceil((tot[id] / 3) * 1.1 / 10) * 10;
      n++;
    });
    save();
    toast(n ? `${n} limite${n > 1 ? 's' : ''} sugerido${n > 1 ? 's' : ''} (média dos últimos 3 meses + 10%)` : 'Sem histórico suficiente para sugerir limites');
  };
  ACT.meimeta = () => {
    sheet(`<h3>Meta de lucro<button data-act="close">×</button></h3><p class="small muted">Quanto o negócio precisa deixar de lucro por mês (receitas menos despesas).</p><div class="field"><label>Lucro mensal desejado</label><input class="amount" id="mm-v" inputmode="decimal" placeholder="0,00" value="${db.mei.metaLucro ? String(db.mei.metaLucro).replace('.', ',') : ''}"></div><div class="actions"><button class="btn" id="mm-ok">Salvar</button></div>`);
    $('#mm-ok').onclick = () => {
      const v = num($('#mm-v').value);
      db.mei.metaLucro = v > 0 ? Math.round(v * 100) / 100 : 0;
      save();
      closeSheet();
      render();
    };
    skipRender = true;
  };
  SUBS.mei = () => {
    if (!isPro()) return meiPaywall();
    if (!meiOn()) return meiIntro();
    meiSync();
    return `<h3 style="margin-bottom:2px">Meu MEI</h3><div class="small muted" style="margin-bottom:10px">${esc(db.mei.nome)}${db.mei.cnpj ? ' · CNPJ ' + esc(db.mei.cnpj) : ''}</div>${segv(
      meiSeg,
      [
        ['res', 'Resumo'],
        ['rec', 'Receber'],
        ['cli', 'Clientes'],
        ['orc', 'Orçamento'],
        ['das', 'DAS'],
        ['rel', 'Relatório']
      ],
      'meiseg'
    )}${{ res: meiRes, rec: meiRec, cli: meiCli, orc: meiOrc, das: meiDas, rel: meiRel }[meiSeg]()}`;
  };
  WR.mei = () => {
    if (!meiOn()) return '';
    meiSync();
    const y = today.getFullYear(),
      lim = meiLimite(y),
      fat = meiFat(y),
      pct = lim ? fat / lim : 0,
      z = meiZona(pct),
      mk = MK(),
      cs = meiContas(),
      saldoM = cs.reduce((s, a) => s + saldo(a), 0),
      dasPend = dasKeys(y).filter(k => k <= mk && dasSt(k) !== 'pago').length * dasVal(),
      livre = Math.max(0, saldoM - dasPend);
    const slide = (tit, corpo) => `<div class="slide"><div class="small muted">${tit}</div>${corpo}</div>`;
    const s1 = slide(
      'Saldo das contas do MEI',
      cs.length
        ? `<div class="proj-big" style="font-size:1.7rem">${brl(saldoM)}</div><div class="small muted" style="margin:6px 0 8px">${cs.slice(0, 3).map(a => `${esc(a.nome)} ${brl(saldo(a))}`).join(' · ')}</div><div class="small">${dasPend ? `Reservando o DAS em aberto (${brl(dasPend)}), você pode retirar até <b>${brl(livre)}</b>.` : `Você pode retirar até <b>${brl(livre)}</b> sem desfalcar o negócio.`}</div>`
        : '<div class="small" style="margin-top:8px">Nenhuma conta marcada como MEI. Edite uma conta em <b>Contas</b> e marque “conta do MEI” para ver o saldo aqui.</div>'
    );
    const s2 = slide(
      `Faturamento ${y} · limite ${brl(lim)}`,
      `<div class="proj-big" style="font-size:1.7rem">${brl(fat)}</div><div class="bar" style="margin:8px 0 6px"><i class="${z[0] === 'ok' ? '' : z[0] === 'warn' ? 'warn' : 'over'}" style="width:${Math.min(100, pct * 100)}%"></i></div><div class="small muted">${Math.round(pct * 100)}% usado · ${z[1].toLowerCase()}${lim > fat ? `<br>Ainda pode faturar ${brl(lim - fat)}` : ''}</div>`
    );
    const pg = [];
    dasKeys(y)
      .filter(k => dasSt(k) !== 'pago')
      .sort((a, b) => dasVenc(a).localeCompare(dasVenc(b)))
      .slice(0, 2)
      .forEach(k => pg.push({ d: dasVenc(k), t: `DAS ${mesAno(k)}`, v: dasVal(), late: dasSt(k) === 'vencido' }));
    db.cards
      .filter(c => c.corp)
      .forEach(c => {
        const st = cardStats(c),
          fi = faturaInfo(c, st.atual);
        if (st.aberta > 0) pg.push({ d: fi.venc, t: `Fatura ${c.nome}`, v: st.aberta });
      });
    [mk, keyAdd(mk, 1)].forEach(k =>
      occsValidas(k)
        .filter(o => !o.real)
        .map(occPseudo)
        .filter(t => empOf(t) && t.valor < 0 && t.data >= TODAY)
        .forEach(t => pg.push({ d: t.data, t: t.desc, v: -t.valor }))
    );
    pg.sort((a, b) => a.d.localeCompare(b.d));
    const prow = (x, i) =>
      `<div class="mcr"><span>${esc(x.t)}<em class="${x.late ? 'neg' : 'muted'}">${x.late ? 'venceu ' : ''}${fmtD(x.d)}</em></span><b>${brl(x.v)}</b></div>`;
    const s3 = slide(
      'Próximos pagamentos do MEI',
      pg.slice(0, 3).map(prow).join('') || '<div class="small" style="margin-top:8px">Nada a pagar por enquanto.</div>'
    );
    const ar = db.mei.cobr.filter(c => c.status === 'aberta').sort((a, b) => a.venc.localeCompare(b.venc)),
      totAr = ar.reduce((s, c) => s + c.valor, 0);
    const s4 = slide(
      `A receber · ${brl(totAr)}`,
      ar
        .slice(0, 3)
        .map(
          c =>
            `<div class="mcr"><span>${esc(cliNome(c.cliente) || c.desc)}<em class="${c.venc < TODAY ? 'neg' : 'muted'}">${c.venc < TODAY ? 'atrasada · ' : ''}${fmtD(c.venc)}</em></span><b>${brl(c.valor)}</b></div>`
        )
        .join('') ||
        '<div class="small" style="margin-top:8px">Nenhuma cobrança em aberto. Cadastre um contrato recorrente em <b>Meu MEI → Receber</b>.</div>'
    );
    const sl = [s1, s2, s3, s4];
    return card(
      'Meu MEI',
      link('goto', 'data-to="mei"', 'abrir'),
      `<div class="car">${sl.join('')}</div><div class="cdots">${sl.map((_, i) => `<i class="${i ? '' : 'on'}" data-act="cardot" data-i="${i}"></i>`).join('')}</div>`
    );
  };
  const fitCar = c => {
    if (!c || !c.firstChild) return;
    const i = Math.round(c.scrollLeft / Math.max(1, c.firstChild.offsetWidth + 12)),
      sl = c.children[i];
    if (sl && c.parentNode.classList.contains('pcar')) c.style.height = sl.offsetHeight + 'px';
  };
  const fitCars = () => document.querySelectorAll('.pcar .car').forEach(fitCar);
  ACT.cardot = (b, d) => {
    const c = b.closest('.card,.pcar').querySelector('.car');
    c.scrollTo({ left: (c.firstChild.offsetWidth + 12) * +d.i, behavior: 'smooth' });
    skipRender = true;
  };
  document.addEventListener(
    'scroll',
    e => {
      const c = e.target;
      if (!c || !c.classList || !c.classList.contains('car')) return;
      const i = Math.round(c.scrollLeft / Math.max(1, c.firstChild.offsetWidth + 12));
      [...c.parentNode.querySelectorAll('.cdots i')].forEach((d, k) => d.classList.toggle('on', k === i));
      fitCar(c);
    },
    true
  );
  MORE.push([
    15,
    'goto',
    'data-to="mei"',
    'bill',
    'Meu MEI',
    (isPro() ? '' : 'Plano Pro · ') + 'Faturamento, DAS, clientes e cobranças'
  ]);
  MORE.push([
    5,
    'goto',
    'data-to="plano"',
    'chat',
    'Meu plano',
    isPro() ? 'Pro · MEI e cartão corporativo liberados' : 'Gratuito · conheça o plano Pro'
  ]);
  ACT.meiseg = (b, d) => {
    meiSeg = d.v;
  };
  ACT.meiano = (b, d) => {
    meiAno += +d.v;
  };
  ACT.dasntoggle = (b, d) => {
    db.mei.dasn[d.y] = b.checked;
    save();
  };
  ACT.meisetup = () => meiSetup();
  ACT.meirec = () => meiRecSheet();
  ACT.meidesp = () => meiDespSheet();
  ACT.meiret = () => meiRetSheet();
  ACT.meicobnew = () => cobSheet();
  ACT.meicobedit = (b, d) => cobSheet(d.id);
  ACT.meireceber = (b, d) => meiReceberSheet(d.id);
  ACT.meiclinew = () => cliSheet();
  ACT.meiclied = (b, d) => cliSheet(d.id);
  ACT.daspagar = (b, d) => dasPagarSheet(d.k);
  ACT.dasdesf = (b, d) => {
    const p = db.mei.dasPago[d.k];
    if (p) db.tx = db.tx.filter(t => t.id !== p.txId);
    delete db.mei.dasPago[d.k];
    save();
    toast('Pagamento desfeito');
  };
  ACT.meicsv = () => {
    const y = meiAno,
      l = meiTx()
        .filter(t => meiRev(t) && t.data.startsWith(y + '-'))
        .sort((a, b) => a.data.localeCompare(b.data));
    exportSheet(
      'Exportar receitas do MEI',
      [
        'data;cliente;nota fiscal;descrição;valor',
        ...l.map(t =>
          [
            t.data,
            '"' + cliNome(t.cliente) + '"',
            t.nf || '',
            '"' + t.desc.replace(/"/g, '""') + '"',
            t.valor.toFixed(2).replace('.', ',')
          ].join(';')
        ),
        `;;;Total;${l
          .reduce((s, t) => s + t.valor, 0)
          .toFixed(2)
          .replace('.', ',')}`
      ].join('\r\n'),
      `receitas-mei-${y}.csv`
    );
  };
  ACT.meipdf = () => {
    const y = meiAno,
      d = relMei(y),
      l = meiTx()
        .filter(t => meiRev(t) && t.data.startsWith(y + '-'))
        .sort((a, b) => a.data.localeCompare(b.data));
    imprimir(
      `<h1>Relatório de receitas do MEI — ${y}</h1><p>${esc(db.mei.nome)}${db.mei.cnpj ? ' · CNPJ ' + esc(db.mei.cnpj) : ''}</p>${tabelaH(d)}<h2>Recebimentos</h2><table><tr><th>Data</th><th>Cliente</th><th>NF</th><th>Descrição</th><th class="n">Valor</th></tr>${l.map(t => `<tr><td>${fmtD(t.data)}</td><td>${esc(cliNome(t.cliente))}</td><td>${esc(t.nf || '')}</td><td>${esc(t.desc)}</td><td class="n">${brl(t.valor)}</td></tr>`).join('')}</table><p style="font-size:11px;color:#666">Documento de apoio gerado pelo app a partir de dados informados pelo próprio usuário.</p>`
    );
  };

  function contaOpts(sel, soMei) {
    const l = soMei && meiContas().length ? meiContas() : db.accounts;
    return opts(
      l.map(a => [a.id, a.nome + (a.mei ? ' (MEI)' : '')]),
      sel
    );
  }
  function meiSetup() {
    const m = db.mei,
      novo = !m.ativo,
      c0 = (meiContas()[0] || {}).id || '__new';
    sheet(`<h3>${novo ? 'Ativar meu MEI' : 'Dados do MEI'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome do negócio</label><input id="m-nome" placeholder="Ex.: Ana Silva Design" value="${esc(m.nome)}"></div>
    <div class="field"><label>CNPJ (opcional)</label><input id="m-cnpj" inputmode="numeric" placeholder="00.000.000/0000-00" value="${esc(m.cnpj)}"></div>
    <div class="field"><label>Atividade</label><input id="m-ativ" placeholder="Ex.: Design gráfico, manicure, fotografia" value="${esc(m.atividade)}"></div>
    <div class="two"><div class="field"><label>Tipo de atividade</label><select id="m-tipo">${opts(
      [
        ['servicos', 'Prestação de serviços'],
        ['comercio', 'Comércio'],
        ['ambos', 'Comércio e serviços']
      ],
      m.tipo
    )}</select></div><div class="field"><label>Abertura do CNPJ</label><input type="date" id="m-ab" value="${esc(m.abertura)}"></div></div>
    <div class="field"><label>Valor do DAS mensal</label><input class="amount" id="m-das" inputmode="decimal" placeholder="${String(dasVal()).replace('.', ',')}" value="${m.das != null ? String(m.das).replace('.', ',') : ''}"><div class="small muted">Em branco, o app usa a referência de 5% do salário mínimo mais ISS/ICMS. Ajuste se o seu valor for outro.</div></div>
    <div class="field"><label>Conta bancária do MEI</label><select id="m-conta"><option value="__new" ${c0 === '__new' ? 'selected' : ''}>Criar uma nova conta PJ</option>${db.accounts.map(a => `<option value="${a.id}" ${c0 === a.id ? 'selected' : ''}>${esc(a.nome)} — ${esc(a.banco)}</option>`).join('')}</select><div class="small muted">Lançamentos nessa conta ficam no MEI e fora do seu orçamento pessoal.</div></div>
    <div class="actions">${novo ? '' : '<button class="btn danger" id="m-off">Desativar</button>'}<button class="btn" id="m-ok">Salvar</button></div>`);
    if (!novo)
      $('#m-off').onclick = () => {
        m.ativo = false;
        save();
        closeSheet();
        render();
        toast('MEI desativado. Seus dados foram mantidos.');
      };
    $('#m-ok').onclick = () => {
      const nome = $('#m-nome').value.trim();
      if (!nome) return toast('Informe o nome do negócio');
      const dv = num($('#m-das').value);
      Object.assign(m, {
        ativo: true,
        nome,
        cnpj: $('#m-cnpj').value.trim(),
        atividade: $('#m-ativ').value.trim(),
        tipo: $('#m-tipo').value,
        abertura: $('#m-ab').value,
        das: isNaN(dv) ? null : dv
      });
      const cs = $('#m-conta').value;
      if (cs === '__new')
        db.accounts.push({
          id: 'a' + Date.now(),
          nome: 'Conta MEI',
          banco: 'Conta PJ',
          tipo: 'corrente',
          cor: '#2f6f8f',
          inicial: 0,
          dono: 'p1',
          mei: true
        });
      else {
        const a = accOf(cs);
        if (a) a.mei = true;
      }
      const o = db.prefs.order.filter(i => i !== 'mei');
      o.splice(2, 0, 'mei');
      db.prefs.order = o;
      db.prefs.hidden = db.prefs.hidden.filter(i => i !== 'mei');
      save();
      closeSheet();
      tab = 'more';
      sub = 'mei';
      render();
      toast(novo ? 'MEI ativado' : 'Dados salvos');
    };
  }
  function clienteId(nome) {
    nome = nome.trim();
    if (!nome) return '';
    let c = db.mei.clientes.find(x => x.nome.toLowerCase() === nome.toLowerCase());
    if (!c) {
      c = { id: 'k' + Date.now() + Math.floor(Math.random() * 99), nome, doc: '' };
      db.mei.clientes.push(c);
    }
    return c.id;
  }
  function meiRecSheet() {
    sheet(`<h3>Novo recebimento<button data-act="close">×</button></h3><div class="field"><label>Valor recebido</label><input class="amount" id="r-v" inputmode="decimal" placeholder="0,00"></div>
    <div class="field"><label>Descrição do serviço</label><input id="r-d" placeholder="Ex.: Criação de logotipo"></div>
    <div class="field"><label>Cliente</label><select id="r-c"><option value="">Selecione</option>${db.mei.clientes.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select><input id="r-cn" placeholder="ou digite um novo cliente" style="margin-top:6px"></div>
    <div class="two"><div class="field"><label>Data</label><input type="date" id="r-dt" value="${TODAY}"></div><div class="field"><label>Nota fiscal (opcional)</label><input id="r-nf" placeholder="Nº"></div></div>
    <div class="field"><label>Caiu em qual conta?</label><select id="r-ct">${contaOpts('', true)}</select></div><div class="actions"><button class="btn" id="r-ok">Salvar</button></div>`);
    $('#r-ok').onclick = () => {
      const v = num($('#r-v').value),
        d = $('#r-d').value.trim();
      if (!(v > 0)) return toast('Informe o valor');
      if (!d) return toast('Informe a descrição');
      if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
      const cli = $('#r-cn').value.trim() ? clienteId($('#r-cn').value) : $('#r-c').value;
      db.tx.push({
        id: 't' + Date.now(),
        data: $('#r-dt').value || TODAY,
        desc: d,
        valor: v,
        cat: 'mei_rec',
        conta: $('#r-ct').value,
        emp: true,
        cliente: cli,
        ...($('#r-nf').value.trim() ? { nf: $('#r-nf').value.trim() } : {})
      });
      save();
      closeSheet();
      render();
      toast('Recebimento registrado');
    };
  }
  function meiDespSheet() {
    sheet(`<h3>Nova despesa do negócio<button data-act="close">×</button></h3><div class="field"><label>Valor</label><input class="amount" id="d-v" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Descrição</label><input id="d-d" placeholder="Ex.: Assinatura de software"></div>
    <div class="field"><label>Categoria</label><select id="d-c">${opts(MEI_CATS_OUT, 'mei_serv')}</select></div><div class="two"><div class="field"><label>Data</label><input type="date" id="d-dt" value="${TODAY}"></div><div class="field"><label>Pago com</label><select id="d-ct">${contaOpts('', true)}</select></div></div>
    <div class="actions"><button class="btn" id="d-ok">Salvar</button></div>`);
    $('#d-ok').onclick = () => {
      const v = num($('#d-v').value),
        d = $('#d-d').value.trim();
      if (!(v > 0) || !d) return toast('Informe valor e descrição');
      if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
      db.tx.push({
        id: 't' + Date.now(),
        data: $('#d-dt').value || TODAY,
        desc: d,
        valor: -v,
        cat: $('#d-c').value,
        conta: $('#d-ct').value,
        emp: true
      });
      save();
      closeSheet();
      render();
      toast('Despesa registrada');
    };
  }
  function meiRetSheet() {
    const mc = meiContas(),
      pf = db.accounts.filter(a => !a.mei);
    if (!mc.length || !pf.length) return toast('É preciso ter uma conta do MEI e uma conta pessoal');
    sheet(`<h3>Retirada para a conta pessoal<button data-act="close">×</button></h3><p class="small muted">O MEI não tem pró-labore: o que você leva para a conta pessoal é retirada de lucro. Ela sai do MEI e entra como renda na sua vida pessoal, sem contar como despesa do negócio. A parte isenta de imposto depende da atividade; confirme com seu contador.</p><div class="field"><label>Valor</label><input class="amount" id="t-v" inputmode="decimal" placeholder="0,00"></div>
    <div class="two"><div class="field"><label>Sai de</label><select id="t-de">${opts(
      mc.map(a => [a.id, a.nome]),
      mc[0].id
    )}</select></div><div class="field"><label>Entra em</label><select id="t-pa">${opts(
      pf.map(a => [a.id, a.nome]),
      pf[0].id
    )}</select></div></div><div class="field"><label>Data</label><input type="date" id="t-dt" value="${TODAY}"></div><div class="actions"><button class="btn" id="t-ok">Retirar</button></div>`);
    $('#t-ok').onclick = () => {
      const v = num($('#t-v').value);
      if (!(v > 0)) return toast('Informe o valor');
      const g = 'x' + Date.now(),
        data = $('#t-dt').value || TODAY;
      db.tx.push(
        {
          id: 't' + g + 'a',
          data,
          desc: 'Retirada do MEI',
          valor: -v,
          cat: 'mei_ret',
          conta: $('#t-de').value,
          emp: true,
          ret: g
        },
        {
          id: 't' + g + 'b',
          data,
          desc: 'Retirada de lucro do MEI',
          valor: v,
          cat: 'mei_ret',
          conta: $('#t-pa').value,
          emp: false,
          retg: g
        }
      );
      save();
      closeSheet();
      render();
      toast('Retirada registrada');
    };
  }
  function cobSheet(id) {
    const c = id ? db.mei.cobr.find(x => x.id === id) : null;
    sheet(`<h3>${c ? 'Editar cobrança' : 'Nova cobrança'}<button data-act="close">×</button></h3><div class="field"><label>Descrição</label><input id="c-d" placeholder="Ex.: Parcela 2 do projeto" value="${c ? esc(c.desc) : ''}"></div><div class="field"><label>Valor a receber</label><input class="amount" id="c-v" inputmode="decimal" placeholder="0,00" value="${c ? String(c.valor).replace('.', ',') : ''}"></div>
    <div class="field"><label>Cliente</label><select id="c-c"><option value="">Selecione</option>${db.mei.clientes.map(x => `<option value="${x.id}" ${c && c.cliente === x.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select><input id="c-cn" placeholder="ou digite um novo cliente" style="margin-top:6px"></div>
    <div class="two"><div class="field"><label>Vencimento</label><input type="date" id="c-ve" value="${c ? c.venc : TODAY}"></div><div class="field"><label>Nota fiscal</label><input id="c-nf" value="${c ? esc(c.nf || '') : ''}"></div></div><div class="actions">${c ? '<button class="btn danger" id="c-del">Excluir</button>' : ''}<button class="btn" id="c-ok">Salvar</button></div>`);
    if (c)
      $('#c-del').onclick = () => {
        db.mei.cobr = db.mei.cobr.filter(x => x.id !== c.id);
        save();
        closeSheet();
        render();
        toast('Cobrança excluída');
      };
    $('#c-ok').onclick = () => {
      const v = num($('#c-v').value),
        d = $('#c-d').value.trim();
      if (!(v > 0) || !d) return toast('Informe descrição e valor');
      const cli = $('#c-cn').value.trim() ? clienteId($('#c-cn').value) : $('#c-c').value,
        o = { desc: d, valor: v, cliente: cli, venc: $('#c-ve').value || TODAY, nf: $('#c-nf').value.trim() };
      if (c) Object.assign(c, o);
      else db.mei.cobr.push({ id: 'cb' + Date.now(), status: 'aberta', ...o });
      save();
      closeSheet();
      render();
      toast('Cobrança salva');
    };
  }
  function meiReceberSheet(id) {
    const c = db.mei.cobr.find(x => x.id === id);
    if (!c) return;
    sheet(
      `<h3>Confirmar recebimento<button data-act="close">×</button></h3><p><b>${esc(c.desc)}</b><br><span class="muted">${esc(cliNome(c.cliente) || 'Sem cliente')} · ${brl(c.valor)}</span></p><div class="two"><div class="field"><label>Recebido em</label><input type="date" id="x-dt" value="${TODAY}"></div><div class="field"><label>Conta</label><select id="x-ct">${contaOpts('', true)}</select></div></div><div class="actions"><button class="btn" id="x-ok">Confirmar</button></div>`
    );
    $('#x-ok').onclick = () => {
      if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
      const tid = 't' + Date.now();
      db.tx.push({
        id: tid,
        data: $('#x-dt').value || TODAY,
        desc: c.desc,
        valor: c.valor,
        cat: c.item && db.mei.itens.some(i => i.id === c.item) ? meiItemCat(c.item) : 'mei_rec',
        conta: $('#x-ct').value,
        emp: true,
        cliente: c.cliente,
        ...(c.contrato ? { contrato: c.contrato } : {}),
        ...(c.nf ? { nf: c.nf } : {})
      });
      c.status = 'recebida';
      c.txId = tid;
      save();
      closeSheet();
      render();
      toast('Recebimento registrado');
    };
  }
  function cliSheet(id) {
    const c = id ? db.mei.clientes.find(x => x.id === id) : null;
    sheet(
      `<h3>${c ? 'Editar cliente' : 'Novo cliente'}<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="k-n" value="${c ? esc(c.nome) : ''}"></div><div class="field"><label>CPF ou CNPJ (opcional)</label><input id="k-d" value="${c ? esc(c.doc || '') : ''}"></div><div class="actions">${c ? '<button class="btn danger" id="k-del">Excluir</button>' : ''}<button class="btn" id="k-ok">Salvar</button></div>`
    );
    if (c)
      $('#k-del').onclick = () => {
        if (db.tx.some(t => t.cliente === c.id) || db.mei.cobr.some(x => x.cliente === c.id))
          return toast('Cliente com recebimentos ou cobranças não pode ser excluído');
        db.mei.clientes = db.mei.clientes.filter(x => x.id !== c.id);
        save();
        closeSheet();
        render();
        toast('Cliente excluído');
      };
    $('#k-ok').onclick = () => {
      const n = $('#k-n').value.trim();
      if (!n) return toast('Informe o nome');
      if (c) {
        c.nome = n;
        c.doc = $('#k-d').value.trim();
      } else db.mei.clientes.push({ id: 'k' + Date.now(), nome: n, doc: $('#k-d').value.trim() });
      save();
      closeSheet();
      render();
    };
  }
  function dasPagarSheet(k) {
    sheet(
      `<h3>Pagar DAS de ${mesAno(k)}<button data-act="close">×</button></h3><div class="field"><label>Valor</label><input class="amount" id="p-v" inputmode="decimal" value="${String(dasVal()).replace('.', ',')}"></div><div class="two"><div class="field"><label>Pago em</label><input type="date" id="p-dt" value="${TODAY}"></div><div class="field"><label>Conta</label><select id="p-ct">${contaOpts('', true)}</select></div></div><p class="small muted">Gera uma despesa do MEI (imposto) e marca a competência como paga.</p><div class="actions"><button class="btn" id="p-ok">Confirmar pagamento</button></div>`
    );
    $('#p-ok').onclick = () => {
      const v = num($('#p-v').value);
      if (!(v > 0) || !db.accounts.length) return toast('Informe o valor');
      const tid = 't' + Date.now(),
        dt = $('#p-dt').value || TODAY;
      db.tx.push({
        id: tid,
        data: dt,
        desc: `DAS MEI ${mesAno(k)}`,
        valor: -v,
        cat: 'mei_das',
        conta: $('#p-ct').value,
        emp: true,
        dasMes: k
      });
      db.mei.dasPago[k] = { txId: tid, em: dt };
      save();
      closeSheet();
      render();
      toast('DAS registrado como pago');
    };
  }
  function meiExemplo() {
    const y = today.getFullYear(),
      cm = today.getMonth(),
      n0 = Date.now();
    let n = 0;
    const id = () => 'mx' + n0 + n++;
    Object.assign(db.mei, {
      ativo: true,
      nome: 'Ana Silva Design',
      cnpj: '12.345.678/0001-90',
      atividade: 'Design gráfico e identidade visual',
      tipo: 'servicos',
      abertura: '2024-03-10',
      das: null
    });
    if (!accOf('amei'))
      db.accounts.push({
        id: 'amei',
        nome: 'Conta MEI',
        banco: 'Banco Digital',
        tipo: 'corrente',
        cor: '#2f6f8f',
        inicial: 2800,
        dono: 'p1',
        mei: true
      });
    db.mei.clientes = [
      ['k1', 'Studio Aurora'],
      ['k2', 'Padaria Bom Dia'],
      ['k3', 'Clínica Vida'],
      ['k4', 'Lojas Horizonte']
    ].map(([i, nome]) => ({ id: i, nome, doc: '' }));
    const base = [4800, 5200, 5600, 5100, 6000, 5500, 5900, 6200, 5400, 6100, 5800],
      pf = db.accounts.find(a => !a.mei),
      ks = ['k1', 'k2', 'k3', 'k4'];
    for (let m = 0; m <= cm; m++) {
      if (m < cm) {
        const v = base[m] || 5600,
          a = Math.round(v * 0.6);
        db.tx.push(
          {
            id: id(),
            data: iso(y, m, 8),
            desc: 'Projeto de identidade visual',
            valor: a,
            cat: 'mei_rec',
            conta: 'amei',
            emp: true,
            cliente: ks[m % 4],
            nf: String(100 + m * 2)
          },
          {
            id: id(),
            data: iso(y, m, 22),
            desc: 'Peças para redes sociais',
            valor: v - a,
            cat: 'mei_rec',
            conta: 'amei',
            emp: true,
            cliente: ks[(m + 1) % 2],
            nf: String(101 + m * 2)
          }
        );
        db.tx.push(
          {
            id: id(),
            data: iso(y, m, 12),
            desc: 'Assinatura de software de design',
            valor: -189,
            cat: 'mei_serv',
            conta: 'amei',
            emp: true
          },
          {
            id: id(),
            data: iso(y, m, 15),
            desc: 'Internet e telefone',
            valor: -140,
            cat: 'mei_ops',
            conta: 'amei',
            emp: true
          }
        );
        if (m % 3 === 0)
          db.tx.push({
            id: id(),
            data: iso(y, m, 18),
            desc: 'Material de impressão',
            valor: -320,
            cat: 'mei_insumos',
            conta: 'amei',
            emp: true
          });
        if (pf) {
          const g = 'x' + id();
          db.tx.push(
            {
              id: id(),
              data: iso(y, m, 25),
              desc: 'Retirada do MEI',
              valor: -3500,
              cat: 'mei_ret',
              conta: 'amei',
              emp: true,
              ret: g
            },
            {
              id: id(),
              data: iso(y, m, 25),
              desc: 'Retirada de lucro do MEI',
              valor: 3500,
              cat: 'mei_ret',
              conta: pf.id,
              emp: false,
              retg: g
            }
          );
        }
        if (m <= cm - 2) {
          const tid = id(),
            k = `${y}-${pad(m + 1)}`;
          db.tx.push({
            id: tid,
            data: iso(y, m + 1, 20),
            desc: `DAS MEI ${mesAno(k)}`,
            valor: -dasVal(),
            cat: 'mei_das',
            conta: 'amei',
            emp: true,
            dasMes: k
          });
          db.mei.dasPago[k] = { txId: tid, em: iso(y, m + 1, 20) };
        }
      } else
        db.tx.push({
          id: id(),
          data: TODAY,
          desc: 'Projeto de identidade visual',
          valor: 3400,
          cat: 'mei_rec',
          conta: 'amei',
          emp: true,
          cliente: 'k1',
          nf: '130'
        });
    }
    const d = k => {
      const dt = new Date(today.getTime() + k * 864e5);
      return isoD(dt);
    };
    db.mei.cobr = [
      {
        id: 'cb1',
        cliente: 'k1',
        desc: 'Identidade visual — parcela final',
        valor: 2400,
        venc: d(6),
        nf: '',
        status: 'aberta'
      },
      {
        id: 'cb2',
        cliente: 'k2',
        desc: 'Manutenção do material gráfico',
        valor: 900,
        venc: d(-5),
        nf: '',
        status: 'aberta'
      },
      {
        id: 'cb3',
        cliente: 'k3',
        desc: 'Campanha de lançamento',
        valor: 3200,
        venc: d(20),
        nf: '',
        status: 'aberta'
      }
    ];
    const o = db.prefs.order.filter(i => i !== 'mei');
    o.splice(2, 0, 'mei');
    db.prefs.order = o;
    db.prefs.hidden = db.prefs.hidden.filter(i => i !== 'mei');
    save();
    render();
    toast('MEI de exemplo carregado');
  }
  ACT.meiexemplo = () => meiExemplo();

