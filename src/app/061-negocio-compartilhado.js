  /* ---------- Negócio compartilhado: MEI em sociedade, cada sócio com o seu CNPJ ---------- */
  let BIZ = null,
    bizFeed = null,
    bizKey = null,
    bizCarregando = false,
    bizFeedAt = 0;
  let bizSup = false; // o servidor já tem o recurso (senão o item nem aparece em Mais)
  const bizOn = () => REMOTE && !AS && !!(BIZ && BIZ.biz && BIZ.members.some(m => m.me && m.status === 'active'));
  async function loadBiz() {
    if (!REMOTE || AS || !SYNC.loggedIn()) return;
    try {
      BIZ = await SYNC.req('GET', '/v1/biz');
      bizSup = true;
      bizFeed = null;
      if (!$('#auth')) render();
    } catch (e) {
      BIZ = BIZ || null; // servidor ainda sem o recurso: a tela explica
    }
  }
  async function loadBizFeed() {
    if (bizCarregando || !bizOn()) return;
    bizCarregando = true;
    try {
      bizFeed = await SYNC.req('GET', '/v1/biz/feed');
    } catch (e) {
      bizFeed = { members: [], erro: true };
    }
    bizFeedAt = Date.now();
    bizCarregando = false;
    render();
  }
  const bizNome = m => m.nickname || (m.handle ? '@' + m.handle : (m.email || '').split('@')[0]);
  /* lançamentos dos sócios como linhas planas: receita (valor > 0) e despesa (valor < 0), sem retirada de lucro */
  function bizItens() {
    const out = [];
    if (!bizFeed) return out;
    bizFeed.members.forEach(m => {
      const add = t => {
        if (t.ret || t.cat === 'mei_retsai' || t.cat === 'mei_ret') return;
        out.push({ ...t, por: m.nome, mid: m.id, meu: m.me, cnpj: m.cnpj, empresa: m.empresa });
      };
      m.tx.forEach(add);
      m.cards.forEach(c =>
        cardParcelas(
          c,
          m.compras.filter(p => p.cartao === c.id)
        ).forEach(p => {
          if (!p.sintetico) add(p);
        })
      );
    });
    return out;
  }
  const bizCat = id => {
    for (const m of bizFeed ? bizFeed.members : []) {
      const c = (m.cats || []).find(x => x.id === id);
      if (c) return c;
    }
    return ALL_CATS.find(c => c.id === id) || catOf(id) || { nome: id, cor: '#999' };
  };
  function bizResumo(key) {
    const it = bizItens().filter(t => compKey(t) === key),
      soc = {};
    (bizFeed ? bizFeed.members : []).forEach(m => (soc[m.id] = { m, rec: 0, des: 0 }));
    const cats = {};
    it.forEach(t => {
      const s = soc[t.mid];
      if (!s) return;
      if (t.valor > 0) s.rec += t.valor;
      else {
        s.des -= t.valor;
        cats[t.cat] = (cats[t.cat] || 0) - t.valor;
      }
    });
    const lista = Object.values(soc),
      rec = lista.reduce((x, s) => x + s.rec, 0),
      des = lista.reduce((x, s) => x + s.des, 0),
      orc = {};
    lista.forEach(s => Object.entries(s.m.orc || {}).forEach(([id, v]) => (orc[id] = (orc[id] || 0) + (+v || 0))));
    return { it, soc: lista, rec, des, lucro: rec - des, cats, orc, meta: lista.reduce((x, s) => x + (+s.m.metaLucro || 0), 0) };
  }
  MORE.push([
    53,
    'goto',
    'data-to="biz"',
    'brief',
    'Sócios do MEI',
    'Resultado somado de vários CNPJs',
    () => REMOTE && !AS && meiOn() && bizSup
  ]);
  SUBS.biz = () => {
    if (!REMOTE || AS)
      return '<h3>Sócios do MEI</h3><div class="card"><div class="small muted">Para dividir a gestão do negócio com outra pessoa, entre com e-mail e senha. Cada sócio continua com o seu app, o seu CNPJ e as suas contas.</div></div>';
    const inv = ((BIZ && BIZ.invites) || [])
      .map(
        i =>
          `<div class="item" style="cursor:default"><div class="mid"><b>${esc(i.from.handle ? '@' + i.from.handle : i.from.email)} convidou você</b><span>Para ver juntos as receitas e despesas do negócio</span></div><button class="btn sm" data-act="bizok" data-id="${esc(i.biz_id)}">Aceitar</button><button class="btn sm ghost" data-act="bizno" data-id="${esc(i.biz_id)}">Recusar</button></div>`
      )
      .join('');
    if (!bizOn())
      return `<h3 style="margin-bottom:6px">Sócios do MEI</h3><p class="small muted" style="margin:0 0 12px">Para dois ou mais MEIs que tocam serviços juntos. Cada sócio tem o seu CNPJ e o seu app. O quadro soma as receitas e despesas do negócio de todos, e ninguém vê as contas pessoais do outro.</p>${inv ? `<div class="card"><h3>Convites</h3>${inv}</div>` : ''}<div class="card"><h3>Convidar um sócio</h3><div class="field"><label>E-mail ou usuário do sócio</label><input id="bz-to" autocapitalize="none" placeholder="ex.: maria@email.com ou @maria"></div><div class="actions"><button class="btn" data-act="bizinvite">Enviar convite</button></div></div>`;
    if (!bizFeed) {
      loadBizFeed();
      return '<h3>Sócios do MEI</h3><div class="small muted">Carregando…</div>';
    }
    if (Date.now() - bizFeedAt > 15000) loadBizFeed();
    const key = bizKey || curKey(),
      R = bizResumo(key),
      eu = BIZ.members.find(m => m.me),
      sh = Object.assign({ detail: true }, eu.share || {}),
      mx = Math.max(1, ...R.soc.map(s => Math.max(s.rec, s.des)));
    const nav = `<div class="pjchips" style="margin-bottom:10px"><button class="chip" data-act="bizmes" data-id="${keyAdd(key, -1)}">‹ ${mesAno(keyAdd(key, -1))}</button><button class="chip on">${mesAno(key)}</button>${key < curKey() ? `<button class="chip" data-act="bizmes" data-id="${keyAdd(key, 1)}">${mesAno(keyAdd(key, 1))} ›</button>` : ''}</div>`;
    const hero = plHero(`Resultado do negócio em ${mesAno(key)}`, brl(R.lucro), `Receitas de <b>${brl(R.rec)}</b> menos despesas de <b>${brl(R.des)}</b>, somando ${R.soc.length} sócio${R.soc.length > 1 ? 's' : ''}${R.meta ? `. Meta de lucro conjunta: ${brl(R.meta)} (${Math.round(Math.max(0, R.lucro / R.meta) * 100)}%).` : '.'}`, R.lucro < 0 ? 'over' : '', '');
    const socios = R.soc
      .map(s => {
        const pr = R.rec ? Math.round((s.rec / R.rec) * 100) : 0;
        return `<div class="card goal" data-act="bizsoc" data-id="${esc(s.m.id)}" data-k="${key}" style="cursor:pointer"><div class="head"><div><b>${esc(s.m.empresa || s.m.nome)}${s.m.me ? ' (você)' : ''}</b><div class="small muted">${esc(s.m.nome)}${s.m.cnpj ? ' · CNPJ ' + esc(s.m.cnpj) : ''}</div></div><div class="pct ${s.rec - s.des < 0 ? 'neg' : ''}">${brl(s.rec - s.des)}</div></div><div class="bar"><i style="width:${(s.rec / mx) * 100}%"></i></div><div class="gl"><span class="small"><b class="pos">+${brl(s.rec)}</b> receitas${R.rec ? ` · ${pr}% do total` : ''}</span><span class="small"><b class="neg">−${brl(s.des)}</b> despesas</span></div></div>`;
      })
      .join('');
    const ids = [...new Set([...Object.keys(R.cats), ...Object.keys(R.orc).filter(id => R.orc[id] > 0)])].sort((a, b) => (R.cats[b] || 0) - (R.cats[a] || 0)),
      limTot = ids.reduce((x, id) => x + (R.orc[id] || 0), 0);
    const orc = ids.length
      ? `<div class="card"><h3>Despesas e orçamento do negócio${limTot ? ` <small>limite ${brl(limTot)}</small>` : ''}</h3>${ids
          .map(id => {
            const c = bizCat(id),
              g = R.cats[id] || 0,
              L = R.orc[id] || 0,
              pc = L ? Math.min(100, (g / L) * 100) : Math.min(100, (g / Math.max(1, R.des)) * 100);
            return `<div class="gr" data-act="bizcat" data-id="${esc(id)}" data-k="${key}" style="cursor:pointer"><i class="gdot" style="background:${c.cor}"></i><div class="gr-m"><div class="gr-t"><b>${esc(String(c.nome).replace('MEI · ', ''))}</b><span class="${L && g > L ? 'neg' : ''}">${brl(g)}${L ? ' de ' + brl(L) : ''}</span></div><div class="gr-b"><i style="width:${Math.max(3, pc)}%;background:${L && g > L ? 'var(--bad, #c0433b)' : c.cor}"></i></div></div></div>`;
          })
          .join('')}</div>`
      : '';
    const lanc = `<div class="card"><h3>Lançamentos do negócio</h3>${
      R.it
        .slice()
        .sort((a, b) => b.data.localeCompare(a.data))
        .slice(0, 60)
        .map((t, i) => `<div class="item" data-act="bizdet" data-i="${i}" data-m="${key}"><div class="mid"><b>${esc(t.desc || String(bizCat(t.cat).nome).replace('MEI · ', ''))}</b><span>${fmtD(t.data)} · ${esc(t.empresa || t.por)}${t.meu ? ' (você)' : ''}</span></div><div class="val ${t.valor > 0 ? 'pos' : ''}">${t.valor > 0 ? '+' : '−'}${brl(Math.abs(t.valor))}</div></div>`)
        .join('') || '<div class="empty">Nenhum lançamento do MEI neste mês.</div>'
    }</div>`;
    const membros = `<div class="card"><h3>Sócios</h3>${inv}${BIZ.members.map(m => `<div class="item" style="cursor:default"><div class="dot" style="background:var(--olive-dark)">${ini(bizNome(m))}</div><div class="mid"><b>${esc(bizNome(m))}${m.me ? ' (você)' : ''}</b><span>${m.status === 'invited' ? 'Convite pendente' : esc(m.email || 'Sócio ativo')}</span></div></div>`).join('')}<div class="field" style="margin-top:8px"><label>Convidar mais um sócio</label><input id="bz-to" autocapitalize="none" placeholder="e-mail ou @usuário"></div><div class="actions"><button class="btn ghost" data-act="bizinvite">Convidar</button><button class="btn ghost danger" data-act="bizleave">Sair do negócio</button></div></div>
  <div class="card"><h3>O que eu compartilho</h3><p class="small muted" style="margin:4px 0 8px">Os sócios veem as receitas e despesas do seu MEI (contas e cartões do MEI), com os limites do seu orçamento. Contas pessoais e retiradas de lucro nunca aparecem.</p><div class="field"><label>Como você aparece</label><input id="bz-nick" maxlength="30" placeholder="Seu nome no negócio" value="${esc(eu.nickname || '')}"></div><label class="chk"><input type="checkbox" id="bz-det" ${sh.detail ? 'checked' : ''}> Mostrar a descrição dos lançamentos (senão aparece só a categoria)</label><div class="actions" style="margin-top:10px"><button class="btn" data-act="bizsave">Salvar compartilhamento</button></div></div>`;
    return `<h3 style="margin-bottom:6px">Sócios do MEI</h3><p class="small muted" style="margin:0 0 10px">Receitas e despesas de todos os CNPJs do negócio, lado a lado.</p>${nav}${hero}${socios}${orc}${lanc}${membros}`;
  };
  const bizReq = async (path, body, okMsg, errMsg) => {
    try {
      await SYNC.req('POST', path, body);
      if (okMsg) toast(okMsg);
    } catch (x) {
      toast(x.code === 'biz_full' ? 'O negócio já está com o máximo de sócios' : x.code === 'already_in_biz' ? 'Saia do seu negócio atual antes de aceitar' : x.code === 'too_many_invites' ? 'Muitos convites hoje. Tente amanhã.' : errMsg);
    }
    loadBiz();
  };
  ACT.bizinvite = () => {
    const to = ($('#bz-to') || {}).value;
    if (!to || !to.trim()) return toast('Informe o e-mail ou usuário');
    bizReq('/v1/biz/invite', { to: to.trim() }, 'Convite enviado, se existir uma conta com esse e-mail ou usuário', 'Não foi possível convidar agora');
  };
  ACT.bizok = (b, d) => bizReq('/v1/biz/respond', { biz_id: d.id, accept: true }, 'Você entrou no negócio', 'Não foi possível aceitar');
  ACT.bizno = (b, d) => bizReq('/v1/biz/respond', { biz_id: d.id, accept: false }, 'Convite recusado', 'Não foi possível recusar');
  ACT.bizleave = () => {
    if (!confirm('Sair do negócio? Vocês deixam de ver as receitas e despesas um do outro. Os seus dados continuam com você.')) return;
    bizReq('/v1/biz/leave', {}, 'Você saiu do negócio', 'Não foi possível sair agora');
  };
  ACT.bizsave = () =>
    bizReq('/v1/biz/share', { detail: $('#bz-det').checked, nickname: ($('#bz-nick').value || '').trim() }, 'Compartilhamento salvo', 'Não foi possível salvar agora');
  ACT.bizmes = (b, d) => {
    bizKey = d.id;
  };
  const bizLinha = t => `<div class="item" style="cursor:default"><div class="mid"><b>${esc(t.desc || String(bizCat(t.cat).nome).replace('MEI · ', ''))}</b><span>${fmtD(t.data)} · ${esc(t.empresa || t.por)}</span></div><div class="val ${t.valor > 0 ? 'pos' : ''}">${t.valor > 0 ? '+' : '−'}${brl(Math.abs(t.valor))}</div></div>`;
  ACT.bizsoc = (b, d) => {
    const R = bizResumo(d.k),
      s = R.soc.find(x => x.m.id === d.id);
    if (!s) return;
    const l = R.it.filter(t => t.mid === d.id).sort((a, c) => c.data.localeCompare(a.data));
    sheet(`<h3>${esc(s.m.empresa || s.m.nome)}<button data-act="close">×</button></h3><p class="small muted" style="margin:0 0 8px">${esc(s.m.nome)}${s.m.cnpj ? ' · CNPJ ' + esc(s.m.cnpj) : ''} · ${mesAno(d.k)}<br>Receitas ${brl(s.rec)} · despesas ${brl(s.des)} · resultado ${brl(s.rec - s.des)}</p><div class="mlist" style="max-height:52vh;overflow:auto">${l.map(bizLinha).join('') || '<div class="empty">Nenhum lançamento neste mês.</div>'}</div>`);
    skipRender = true;
  };
  ACT.bizcat = (b, d) => {
    const R = bizResumo(d.k),
      l = R.it.filter(t => t.cat === d.id && t.valor < 0).sort((a, c) => c.data.localeCompare(a.data)),
      L = R.orc[d.id] || 0,
      g = R.cats[d.id] || 0;
    sheet(`<h3>${esc(String(bizCat(d.id).nome).replace('MEI · ', ''))}<button data-act="close">×</button></h3><p class="small muted" style="margin:0 0 8px">${mesAno(d.k)} · gasto ${brl(g)}${L ? ` de ${brl(L)} (soma dos limites dos sócios)` : ''}</p><div class="mlist" style="max-height:52vh;overflow:auto">${l.map(bizLinha).join('') || '<div class="empty">Nenhuma despesa nesta categoria.</div>'}</div>`);
    skipRender = true;
  };
  ACT.bizdet = (b, d) => {
    const t = bizResumo(d.m).it.sort((a, c) => c.data.localeCompare(a.data)).slice(0, 60)[+d.i];
    if (!t) return;
    detSheet(t.desc || String(bizCat(t.cat).nome).replace('MEI · ', ''), [['Valor', (t.valor > 0 ? '+' : '−') + brl(Math.abs(t.valor))], ['Data', fmtD(t.data)], ['Categoria', String(bizCat(t.cat).nome).replace('MEI · ', '')], ['Sócio', t.por], ['Empresa', t.empresa], ['CNPJ', t.cnpj]],
      t.meu && t.id && db.tx.some(x => x.id === t.id) ? `<button class="btn" style="width:100%;margin-top:10px" data-act="edit" data-id="${t.id}">Abrir no meu extrato</button>` : '');
  };
  if (REMOTE && !AS) {
    setTimeout(loadCasa, 1500);
    setTimeout(loadBiz, 1800);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        loadCasa();
        loadBiz();
      }
    });
  }
  /* ---- Revisão mensal da CM (checklist por competência; a CM edita, o cliente acompanha) ---- */
  let revKey = null;
  const REV_ITENS = () =>
    [
      ['ext', 'Extratos do mês importados'],
      ['cat', 'Lançamentos categorizados'],
      ['conc', 'Contas e cartões conciliados'],
      ['fat', 'Faturas e contas a pagar conferidas']
    ].concat(meiOn() ? [['mei', 'Notas fiscais e DAS do MEI conferidos']] : []);
  MORE.push([
    2,
    'goto',
    'data-to="revisao"',
    'bill',
    'Revisão da CM',
    () => {
      const r = (db.revisoes || {})[curKey()];
      return r && r.em ? 'Revisado em ' + fmtD(r.em) : 'Checklist mensal feito com a sua consultoria';
    },
    () =>
      REMOTE &&
      (AS || (SYNC.user() && SYNC.user().kind === 'acompanhada') || Object.keys(db.revisoes || {}).length)
  ]);
  SUBS.revisao = () => {
    db.revisoes = db.revisoes || {};
    const k = revKey || curKey(),
      r = db.revisoes[k] || { itens: {}, pend: '' },
      edit = !!AS,
      n = REV_ITENS().filter(([i]) => r.itens && r.itens[i]).length,
      tot = REV_ITENS().length;
    const meses = [0, -1, -2, -3, -4, -5].map(d => keyAdd(curKey(), d));
    return `<h3 style="margin-bottom:6px">Revisão da CM</h3><p class="small muted" style="margin:0 0 10px">${edit ? 'Marque o que já foi conferido neste mês e deixe recados para o cliente.' : 'Aqui você acompanha o que a CM já conferiu na sua conta a cada mês.'}</p>
  <div class="pjchips" style="margin-bottom:10px">${meses.map(m => `<button class="chip ${m === k ? 'on' : ''}" data-act="revmes" data-id="${m}">${mesAno(m)}</button>`).join('')}</div>
  <div class="card"><div class="small muted" style="margin-bottom:6px">${n} de ${tot} etapas concluídas${r.em ? ' · atualizado em ' + fmtD(r.em) : ''}</div><div class="bar" style="margin-bottom:10px"><i style="width:${(n / tot) * 100}%"></i></div>
    ${REV_ITENS()
      .map(
        ([i, t]) =>
          `<label class="chk"><input type="checkbox" class="rev-i" data-i="${i}" ${r.itens && r.itens[i] ? 'checked' : ''} ${edit ? '' : 'disabled'}> ${t}</label>`
      )
      .join('')}
    ${edit ? `<div class="field" style="margin-top:10px"><label>Pendências e recados para o cliente</label><textarea id="rev-p" rows="3" placeholder="Ex.: falta o extrato de ${mesAno(k)} da conta Itaú">${esc(r.pend || '')}</textarea></div><div class="actions"><button class="btn" data-act="revsave">Salvar revisão</button></div>` : r.pend ? `<div class="alert warn" style="margin-top:10px"><i></i><span><b>Pendências:</b> ${esc(r.pend)}</span></div>` : ''}</div>`;
  };
  ACT.revmes = (b, d) => {
    revKey = d.id;
  };
  ACT.revsave = () => {
    const k = revKey || curKey(),
      itens = {};
    document.querySelectorAll('.rev-i').forEach(c => {
      itens[c.dataset.i] = c.checked;
    });
    db.revisoes = db.revisoes || {};
    db.revisoes[k] = { itens, pend: ($('#rev-p') || {}).value.trim(), por: 'CM', em: TODAY };
    save();
    toast('Revisão salva');
  };
  /* ---- Equipe da CM: lista de clientes com conta acompanhada ---- */
  let cmCli = null;
  MORE.push([
    1,
    'goto',
    'data-to="clientes"',
    'user',
    'Clientes da CM',
    'Abrir contas assessoradas',
    () => REMOTE && !AS && SYNC.user() && SYNC.user().cm
  ]);
  SUBS.clientes = () => {
    if (!cmCli)
      SYNC.req('GET', '/v1/cm/clients')
        .then(r => {
          cmCli = r.clients;
          render();
        })
        .catch(() => {
          cmCli = [];
          render();
        });
    return `<h3 style="margin-bottom:10px">Clientes da CM</h3><div class="card">${cmCli ? cmCli.map(c => `<div class="item" data-act="abrircli" data-id="${esc(c.id)}"><div class="mid"><b>${esc(c.name || c.email)}</b><span>${esc(c.email)} · ${c.plan === 'pro' ? 'Pro' : 'Gratuito'}</span></div></div>`).join('') || '<div class="empty">Nenhum cliente compartilhou a conta ainda.</div>' : '<div class="small muted">Carregando…</div>'}</div><p class="small muted">Ao abrir uma conta, o acesso fica registrado e visível para o cliente. Os dados do cliente ficam só nesta aba e somem ao sair.</p>`;
  };
  ACT.abrircli = async (b, d) => {
    try {
      await SYNC.req('POST', '/v1/cm/open', { client: d.id });
      location.href = location.pathname + '?as=' + encodeURIComponent(d.id);
    } catch (x) {
      toast('Sem acesso a esta conta');
    }
  };
  ACT.sairdocli = () => {
    try {
      sessionStorage.clear();
    } catch (e) {}
    location.href = location.pathname;
  };
  if (AS) {
    document.body.classList.add('acting');
    const bar = document.createElement('div');
    bar.className = 'actbar';
    bar.innerHTML =
      '<span>Você está na conta de um cliente (acesso da CM)</span><button data-act="sairdocli">Sair</button>';
    document.body.prepend(bar);
  }
  ACT.syncnow = async () => {
    toast('Sincronizando…');
    const r = await SYNC.sync();
    toast(
      r.ok ? 'Tudo sincronizado' : r.reason === 'offline' ? 'Sem conexão' : 'Não foi possível sincronizar'
    );
    render();
  };
  ACT.logout = async () => {
    await SYNC.logout();
    try {
      LS.removeItem(KEY);
      LS.removeItem(OWNER);
      LS.removeItem(PKEY);
    } catch (e) {}
    location.reload();
  };
  ACT.pwsheet = () => {
    sheet(
      `<h3>Trocar senha<button data-act="close">×</button></h3><div class="field"><label>Senha atual</label><input id="pw-a" type="password" autocomplete="current-password"></div><div class="field"><label>Nova senha (8 ou mais caracteres)</label><input id="pw-n" type="password" autocomplete="new-password"></div><div class="actions"><button class="btn" id="pw-ok">Trocar senha</button></div>`
    );
    $('#pw-ok').onclick = async () => {
      try {
        await SYNC.req('POST', '/v1/auth/password', { current: $('#pw-a').value, next: $('#pw-n').value });
        closeSheet();
        toast('Senha alterada');
      } catch (x) {
        toast(AUTH_ERR[x.code] || 'Não foi possível trocar a senha');
      }
    };
  };

