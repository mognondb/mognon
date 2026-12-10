  /* ---------- Casa compartilhada: contas vinculadas, cada pessoa com o seu app ---------- */
  const manuais = () => db.pessoas.filter(p => p.semApp);
  let CASA = null,
    casaFeed = null,
    casaKey = null,
    casaCarregando = false,
    casaFeedAt = 0;
  const casaOn = () =>
    REMOTE && !AS && !!(CASA && CASA.household && CASA.members.some(m => m.me && m.status === 'active'));
  const casaNome = m => m.nickname || (m.handle ? '@' + m.handle : (m.email || '').split('@')[0]);
  async function loadCasa() {
    if (!REMOTE || AS || !SYNC.loggedIn()) return;
    try {
      CASA = await SYNC.req('GET', '/v1/household');
      casaFeed = null;
      if (!$('#auth')) render();
    } catch (e) {}
  }
  async function loadFeed() {
    if (casaCarregando || !casaOn()) return;
    casaCarregando = true;
    try {
      casaFeed = await SYNC.req('GET', '/v1/household/feed');
    } catch (e) {
      casaFeed = { members: [], erro: true };
    }
    casaFeedAt = Date.now();
    casaCarregando = false;
    render();
  }
  function casaItens() {
    const out = [];
    if (!casaFeed) return out;
    casaFeed.members.forEach(m => {
      const nm = t => {
        const p = (m.pessoas || []).find(x => x.id === t.quem);
        return p ? p.nome + ' (sem o app)' : m.nome;
      };
      m.tx.forEach(t => out.push({ ...t, quem: nm(t), por: m.nome, meu: m.me }));
      m.cards.forEach(c =>
        cardParcelas(
          c,
          m.compras.filter(p => p.cartao === c.id)
        ).forEach(p => {
          if (!p.sintetico) out.push({ ...p, quem: nm(p), por: m.nome, meu: m.me });
        })
      );
    });
    return out;
  }
  const casaCatNome = id => {
    for (const m of casaFeed ? casaFeed.members : []) {
      const c = m.cats.find(x => x.id === id);
      if (c) return c;
    }
    return catOf(id) || { nome: id, cor: '#999' };
  };
  function casaResumo(key) {
    const it = casaItens().filter(t => compKey(t) === key),
      tot = it.reduce((s, t) => s - t.valor, 0),
      pessoas = {},
      cats = {};
    it.forEach(t => {
      pessoas[t.quem] = (pessoas[t.quem] || 0) - t.valor;
      cats[t.cat] = (cats[t.cat] || 0) - t.valor;
    });
    return {
      it,
      tot,
      pessoas: Object.entries(pessoas).sort((a, b) => b[1] - a[1]),
      cats: Object.entries(cats).sort((a, b) => b[1] - a[1])
    };
  }
  MORE.push([
    52,
    'goto',
    'data-to="casa"',
    'wallet',
    'Visão da casa',
    'Gastos do casal ou da família',
    () => casaOn()
  ]);
  SUBS.casa = () => {
    if (!casaOn())
      return '<h3>Visão da casa</h3><div class="empty">Vincule a sua conta a outra pessoa em Casal e família para ver os gastos compartilhados.</div>';
    if (!casaFeed) {
      loadFeed();
      return '<h3>Visão da casa</h3><div class="small muted">Carregando…</div>';
    }
    if (Date.now() - casaFeedAt > 15000) loadFeed();
    const key = casaKey || curKey(),
      r = casaResumo(key),
      mx = r.cats[0] ? r.cats[0][1] : 1,
      soEu = casaFeed.members.filter(m => !m.me),
      pn = soEu.length;
    return `<h3 style="margin-bottom:6px">Visão da casa</h3><p class="small muted" style="margin:0 0 10px">Só entra aqui o que cada pessoa escolheu compartilhar. Na visão de cada um, aparece apenas a parte que é dele.</p>
  <div class="pjchips" style="margin-bottom:10px"><button class="chip" data-act="casames" data-id="${keyAdd(key, -1)}">‹ ${mesAno(keyAdd(key, -1))}</button><button class="chip on">${mesAno(key)}</button>${key < curKey() ? `<button class="chip" data-act="casames" data-id="${keyAdd(key, 1)}">${mesAno(keyAdd(key, 1))} ›</button>` : ''}</div>
  <div class="card casa-hero"><div class="small muted">Gastos compartilhados em ${mesAno(key)}</div><div class="numbig">${brl(r.tot)}</div>
    ${r.pessoas.length ? '<div class="small muted" style="margin-top:8px">Quem pagou</div>' : ''}${r.pessoas.map(([n, v]) => `<div class="prv" style="margin-top:8px"><div class="top"><span>${esc(n)}</span><b>${brl(v)} <em>${r.tot ? Math.round((v / r.tot) * 100) : 0}%</em></b></div><div class="bar"><i style="width:${r.tot ? (v / r.tot) * 100 : 0}%"></i></div></div>`).join('') || '<div class="empty">Nada compartilhado neste mês.</div>'}
    ${pn === 0 ? '<div class="small muted" style="margin-top:8px">A outra pessoa ainda não aceitou o convite.</div>' : ''}</div>
  ${
    r.cats.length
      ? `<div class="card"><h3>Por categoria</h3>${r.cats
          .slice(0, 10)
          .map(([id, v]) => {
            const c = casaCatNome(id);
            return `<div class="gr" data-act="casacat" data-id="${esc(id)}" style="cursor:pointer"><i class="gdot" style="background:${c.cor}"></i><div class="gr-m"><div class="gr-t"><b>${esc(c.nome)}</b><span>${brl(v)}</span></div><div class="gr-b"><i style="width:${Math.max(3, (v / mx) * 100)}%;background:${c.cor}"></i></div></div></div>`;
          })
          .join('')}</div>
  <div class="card"><h3>Lançamentos</h3>${r.it
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, 60)
    .map(
      (t, i) =>
        `<div class="item" data-act="casadet" data-i="${i}" data-m="${key}"><div class="mid"><b>${esc(t.desc || casaCatNome(t.cat).nome)}</b><span>${fmtD(t.data)} · ${esc(t.quem)}${t.meu && t.quem === t.por ? ' (você)' : t.quem !== t.por ? ' · lançado por ' + esc(t.por) : ''}</span></div><div class="val">${brl(-t.valor)}</div></div>`
    )
    .join('')}</div>`
      : ''
  }`;
  };
  ACT.casames = (b, d) => {
    casaKey = d.id;
  };
  WR.casa = () => {
    if (!casaOn()) return '';
    if (!casaFeed) {
      loadFeed();
      return '';
    }
    const r = casaResumo(curKey());
    if (!r.tot) return '';
    return `<div class="card casa-hero"><h3>Casa<small><span data-act="goto" data-to="casa" style="cursor:pointer;color:#fff">ver tudo</span></small></h3><div class="numbig">${brl(r.tot)} <span class="small muted">compartilhados no mês</span></div><div class="small muted" style="margin-top:4px">${r.pessoas.map(([n, v]) => `${esc(n)} ${brl(v)}`).join(' · ')}</div></div>`;
  };
  const shDef = () => ({ accounts: [], cards: [], cats: null, detail: true });
  function casaCard() {
    if (!REMOTE || AS) return '';
    const inv = (CASA && CASA.invites) || [];
    const convites = inv
      .map(
        i =>
          `<div class="item" style="cursor:default"><div class="mid"><b>${esc(i.from.handle ? '@' + i.from.handle : i.from.email)} convidou você</b><span>Para ver gastos compartilhados, sem abrir mão da sua conta</span></div><button class="btn sm" data-act="hhok" data-id="${esc(i.household_id)}">Aceitar</button><button class="btn sm ghost" data-act="hhno" data-id="${esc(i.household_id)}">Recusar</button></div>`
      )
      .join('');
    if (!casaOn())
      return `<div class="card"><h3>Casa compartilhada</h3><p class="small muted" style="margin:4px 0 10px">Cada pessoa continua com a sua própria conta e o seu próprio controle. Vincule a conta da outra pessoa para ver juntos só os gastos que vocês decidirem compartilhar, como aluguel e mercado. O resto continua privado.</p>${convites}
    <div class="field"><label>E-mail ou usuário da outra pessoa</label><input id="hh-to" autocapitalize="none" placeholder="ex.: maria@email.com ou @maria"></div><div class="actions"><button class="btn" data-act="hhinvite">Enviar convite</button></div></div>`;
    const eu = CASA.members.find(m => m.me),
      sh = Object.assign(shDef(), eu.share || {}),
      contas = db.accounts.filter(a => !a.mei),
      todasCats = sh.cats == null,
      outs = catsAtivas('out');
    return `<div class="card"><h3>Casa compartilhada</h3>${convites}
    ${CASA.members.map(m => `<div class="item" style="cursor:default"><div class="dot" style="background:var(--olive-dark)">${ini(casaNome(m))}</div><div class="mid"><b>${esc(casaNome(m))}${m.me ? ' (você)' : ''}</b><span>${m.status === 'invited' ? 'Convite pendente' : esc(m.email || '')}</span></div></div>`).join('')}
    <div class="field" style="margin-top:8px"><label>Convidar mais alguém</label><input id="hh-to" autocapitalize="none" placeholder="e-mail ou @usuário"></div><div class="actions"><button class="btn ghost" data-act="hhinvite">Enviar convite</button><button class="btn danger" data-act="hhleave">Sair da casa</button></div></div>
  <div class="card"><h3>Pessoas sem o app</h3><p class="small muted" style="margin:4px 0 8px">Filhos, pais ou quem mais divide despesas com vocês e não usa o app. Você lança os gastos deles escolhendo o nome em “Quem gastou”, e eles aparecem na visão da casa.</p>
    ${
      manuais()
        .map(
          p =>
            `<div class="item" data-act="pedit" data-id="${p.id}"><div class="dot" style="background:var(--olive-dark)">${ini(p.nome)}</div><div class="mid"><b>${esc(p.nome)}</b><span>Sem o app · lançamentos feitos por você</span></div></div>`
        )
        .join('') || '<div class="small muted">Ninguém ainda.</div>'
    }
    <div class="actions" style="margin-top:8px"><button class="btn ghost" data-act="pnewapp">Adicionar pessoa sem o app</button></div></div>
  <div class="card"><h3>O que eu compartilho</h3><p class="small muted" style="margin:4px 0 8px">Marque o que a casa pode ver. O que ficar desmarcado continua só seu. Dá para abrir exceções em cada lançamento.</p>
    <div class="field"><label>Como você aparece</label><input id="sh-nick" maxlength="30" placeholder="Seu nome na casa" value="${esc(eu.nickname || '')}"></div>
    <div class="small muted" style="margin:6px 0 2px">Contas</div>${contas.map(a => `<label class="chk"><input type="checkbox" class="sh-a" data-id="${esc(a.id)}" ${sh.accounts.includes(a.id) ? 'checked' : ''}> ${esc(a.nome)}</label>`).join('') || '<div class="small muted">Nenhuma conta.</div>'}
    ${db.cards.length ? `<div class="small muted" style="margin:6px 0 2px">Cartões</div>${db.cards.map(c => `<label class="chk"><input type="checkbox" class="sh-c" data-id="${esc(c.id)}" ${sh.cards.includes(c.id) ? 'checked' : ''}> ${esc(c.nome)}</label>`).join('')}` : ''}
    <div class="small muted" style="margin:6px 0 2px">Categorias de despesa</div><label class="chk"><input type="checkbox" id="sh-all" ${todasCats ? 'checked' : ''}> Todas as categorias</label>
    <div id="sh-cats" ${todasCats ? 'hidden' : ''}>${outs.map(c => `<label class="chk"><input type="checkbox" class="sh-k" data-id="${esc(c.id)}" ${(sh.cats || []).includes(c.id) ? 'checked' : ''}> ${esc(c.nome)}</label>`).join('')}</div>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="sh-det" ${sh.detail ? 'checked' : ''}> Mostrar a descrição dos lançamentos (senão aparece só a categoria)</label>
    <div class="actions" style="margin-top:10px"><button class="btn" data-act="hhsave">Salvar compartilhamento</button></div></div>`;
  }
  SUBS.pessoas = () =>
    `<h3 style="margin-bottom:6px">Casal e família</h3><p class="small muted" style="margin:0 0 12px">Cada pessoa tem o seu app, as suas contas e o seu controle. Vocês só enxergam um do outro o que cada um escolher compartilhar.</p>${
      REMOTE && !AS
        ? casaCard()
        : '<div class="card"><div class="small muted">Para vincular a sua conta a outra pessoa, entre com e-mail e senha. Assim cada um continua com o seu próprio app e escolhe o que compartilhar.</div></div>'
    }`;
  ACT.hhinvite = async () => {
    const to = ($('#hh-to') || {}).value;
    if (!to || !to.trim()) return toast('Informe o e-mail ou usuário');
    try {
      await SYNC.req('POST', '/v1/household/invite', { to: to.trim() });
      toast('Convite enviado, se existir uma conta com esse e-mail ou usuário');
      loadCasa();
    } catch (x) {
      toast(
        x.code === 'too_many_invites'
          ? 'Muitos convites hoje. Tente amanhã.'
          : x.code === 'house_full'
            ? 'A casa está cheia'
            : 'Não foi possível convidar agora'
      );
    }
  };
  ACT.hhok = async (b, d) => {
    try {
      await SYNC.req('POST', '/v1/household/respond', { household_id: d.id, accept: true });
      toast('Você entrou na casa');
    } catch (x) {
      toast(
        x.code === 'already_in_house' ? 'Saia da sua casa atual antes de aceitar' : 'Não foi possível aceitar'
      );
    }
    loadCasa();
  };
  ACT.hhno = async (b, d) => {
    try {
      await SYNC.req('POST', '/v1/household/respond', { household_id: d.id, accept: false });
      toast('Convite recusado');
    } catch (x) {}
    loadCasa();
  };
  ACT.hhleave = async () => {
    if (
      !confirm('Sair da casa? Vocês deixam de ver os gastos um do outro. Os seus dados continuam com você.')
    )
      return;
    try {
      await SYNC.req('POST', '/v1/household/leave');
      toast('Você saiu da casa');
    } catch (x) {
      toast('Não foi possível sair agora');
    }
    loadCasa();
  };
  ACT.hhsave = async () => {
    const ids = c => [...document.querySelectorAll(c + ':checked')].map(x => x.dataset.id),
      todas = $('#sh-all').checked;
    try {
      await SYNC.req('POST', '/v1/household/share', {
        accounts: ids('.sh-a'),
        cards: ids('.sh-c'),
        cats: todas ? null : ids('.sh-k'),
        detail: $('#sh-det').checked,
        nickname: ($('#sh-nick').value || '').trim()
      });
      toast('Compartilhamento salvo');
      casaFeed = null;
      loadCasa();
    } catch (x) {
      toast('Não foi possível salvar agora');
    }
  };
  document.addEventListener('change', e => {
    if (e.target.id === 'sh-all') {
      const c = $('#sh-cats');
      if (c) c.hidden = e.target.checked;
    }
  });
  ACT.handleset = () => {
    sheet(
      `<h3>Nome de usuário<button data-act="close">×</button></h3><p class="small muted">Outras pessoas podem usar o seu usuário para vincular a casa. Use 3 a 24 letras minúsculas, números, ponto ou _.</p><div class="field"><input id="hd-i" autocapitalize="none" maxlength="24" value="${esc((SYNC.user() || {}).handle || '')}"></div><div class="actions"><button class="btn" id="hd-ok">Salvar</button></div>`
    );
    $('#hd-ok').onclick = async () => {
      try {
        const r = await SYNC.req('POST', '/v1/me/handle', { handle: $('#hd-i').value });
        SYNC.setUser({ ...SYNC.user(), handle: r.handle });
        closeSheet();
        toast('Usuário salvo');
        render();
      } catch (x) {
        toast(AUTH_ERR[x.code] || 'Não foi possível salvar');
      }
    };
  };
