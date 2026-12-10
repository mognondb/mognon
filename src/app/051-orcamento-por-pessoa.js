  /* ---------- Orçamento por pessoa: um limite mensal para cada pessoa da casa (com ou sem o app) ---------- */
  const orcPes = () => (db.prefs.orcPes = db.prefs.orcPes || {});
  function orcPesLinhas(key) {
    const rows = [],
      mes = allTx().filter(t => t.data.slice(0, 7) === key && isFlux(t)),
      tot = o => Object.values(o).reduce((x, v) => x + v, 0),
      ids = db.pessoas.map(p => p.id);
    if (mes.some(t => quemOf(t) === 'comum')) ids.push('comum');
    ids.forEach(id => {
      const l = mes.filter(t => quemOf(t) === id);
      rows.push({ id, nome: id === 'comum' ? 'Compartilhado' : pessoaNome(id) || id, g: Math.max(0, tot(gastosPorCat(l))), local: true });
    });
    if (casaOn() && casaFeed && casaFeed.members) {
      const r = casaResumo(key);
      r.pessoas.forEach(([nome, v]) => rows.push({ id: 'c:' + nome, nome: nome + ' (casa)', g: v, local: false }));
    }
    return rows;
  }
  function orcPesCard() {
    if (!(db.pessoas.length > 1 || casaOn())) return '';
    if (casaOn() && !casaFeed) loadFeed();
    const key = ymKey(ym.y, ym.m),
      L = orcPes(),
      rows = orcPesLinhas(key).filter(r => r.g > 0 || L[r.id] > 0 || r.id !== 'comum');
    if (!rows.length) return '';
    const lin = r => {
      const lim = +L[r.id] || 0,
        pc = lim ? Math.min(100, (r.g / lim) * 100) : 0,
        st = !lim ? ['', 'Sem limite'] : r.g > lim ? ['over', 'Estourou'] : pc > 85 ? ['warn', 'Perto do limite'] : ['ok', 'Dentro do limite'];
      return `<div class="gr" data-act="orcpes" data-id="${esc(r.id)}" data-n="${esc(r.nome)}" style="cursor:pointer"><i class="gdot" style="background:var(--olive-dark)"></i><div class="gr-m"><div class="gr-t"><b>${esc(r.nome)}</b><span>${brl(r.g)}${lim ? ' de ' + brl(lim) : ''}</span></div>${lim ? `<div class="gr-b"><i style="width:${Math.max(3, pc)}%;background:${r.g > lim ? 'var(--bad, #c0433b)' : 'var(--olive-dark)'}"></i></div>` : ''}<div style="margin-top:4px"><span class="orc-pill ${st[0]}">${st[1]}</span></div></div></div>`;
    };
    return `<div class="card"><h3>Orçamento por pessoa <small>${MESES[ym.m]}</small></h3><p class="small muted" style="margin:2px 0 8px">Defina quanto cada pessoa pode gastar por mês. Toque em uma pessoa para ajustar o limite ou ver os lançamentos.</p>${rows.map(lin).join('')}</div>`;
  }
  ACT.orcpes = (b, d) => {
    const L = +orcPes()[d.id] || 0;
    sheet(`<h3>${esc(d.n)}<button data-act="close">×</button></h3><div class="field"><label>Limite de gastos por mês</label><input class="amount" id="op-v" inputmode="decimal" placeholder="0,00" value="${L ? String(L).replace('.', ',') : ''}"></div><div class="actions">${L ? '<button class="btn ghost danger" id="op-del">Sem limite</button>' : ''}<button class="btn" id="op-ok">Salvar</button></div>${d.id.startsWith('c:') ? '' : `<button class="btn ghost" style="width:100%;margin-top:8px" data-act="orcpesver" data-id="${esc(d.id)}" data-n="${esc(d.n)}">Ver os lançamentos do mês</button>`}`);
    $('#op-ok').onclick = () => {
      const v = num($('#op-v').value);
      if (!(v > 0)) return toast('Informe o valor do limite');
      orcPes()[d.id] = Math.round(v * 100) / 100;
      save();
      closeSheet();
      render();
    };
    if (L)
      $('#op-del').onclick = () => {
        delete orcPes()[d.id];
        save();
        closeSheet();
        render();
      };
    skipRender = true;
  };
  ACT.orcpesver = (b, d) => {
    const key = ymKey(ym.y, ym.m),
      l = allTx().filter(t => t.data.slice(0, 7) === key && isFlux(t) && t.valor < 0 && quemOf(t) === d.id);
    listaSheet(`${d.n} em ${MESES[ym.m]}`, `${l.length} lançamento${l.length === 1 ? '' : 's'} · ${brl(l.reduce((x, t) => x + Math.abs(eff(t)), 0))}. Toque em um para editar.`, l);
    skipRender = true;
  };
  /* detalhamento de uma categoria no mês: lançamentos e o que está comprometido por parcelas e contas fixas */
  function catDetSheet(id) {
    const c = catOf(id),
      key = ymKey(ym.y, ym.m),
      mn = MESES[ym.m] + ' ' + ym.y,
      L = orcLim(id, key),
      doCat = t => (t.parts && t.parts.length ? t.parts.some(p => p.cat === id) : t.cat === id),
      reais = allTx()
        .filter(t => isFlux(t) && t.data.slice(0, 7) === key && (t.valor < 0 || t.estorno) && doCat(t))
        .sort((x, y) => y.data.localeCompare(x.data) || y.id.localeCompare(x.id)),
      fixos = reais.filter(ehFixo),
      outros = reais.filter(t => !ehFixo(t)),
      pend = occsValidas(key)
        .filter(o => !o.real)
        .map(o => ({ ...occPseudo(o), orig: o.r ? o.r.id : null, div: o.d ? o.d.id : null }))
        .filter(t => t.valor < 0 && t.cat === id)
        .sort((x, y) => x.data.localeCompare(y.data)),
      gasto = gastoMes(key)[id] || 0,
      jaFixo = fixos.reduce((s, t) => s - eff(t), 0),
      aVencer = pend.reduce((s, t) => s - t.valor, 0),
      pc = L ? (gasto / L) * 100 : 0;
    const pendRow = t =>
      `<div class="item" data-act="${t.div ? 'editdiv' : 'editrec'}" data-id="${t.div || t.orig}" role="button" tabindex="0"><div class="mid"><b>${esc(t.desc)}</b><span>Previsto · vence ${fmtD(t.data)} · toque para editar ou excluir</span></div><b>−${brl(-t.valor)}</b></div>`;
    sheet(`<h3>${esc(c.nome)}<button data-act="close">×</button></h3>
    <div class="card" style="padding:12px 14px"><div class="small muted">${mn}</div><div class="numbig">${brl(gasto)}${L ? ` <span class="small muted">de ${brl(L)}</span>` : ''}</div>
      ${L ? `<div class="bar thin" style="margin-top:8px"><i class="${gasto > L ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%"></i></div><div class="small ${gasto > L ? 'neg' : ''}" style="margin-top:6px">${gasto > L ? `Passou ${brl(gasto - L)}` : `Restam ${brl(L - gasto)}`}</div>` : '<div class="small muted" style="margin-top:6px">Sem limite neste mês.</div>'}
      ${jaFixo > 0 ? `<div class="small" style="margin-top:6px"><b>${brl(jaFixo)}</b> desse gasto vêm de parcelas e contas fixas${L ? ` (${Math.round((jaFixo / L) * 100)}% do limite)` : ''}.</div>` : ''}
      ${aVencer > 0 ? `<div class="small muted" style="margin-top:4px">Ainda vão vencer <b>${brl(aVencer)}</b> em parcelas e contas fixas${L ? `: o mês fecharia em ${brl(gasto + aVencer)}` : ''}.</div>` : ''}</div>
    ${fixos.length || pend.length ? `<h4 style="margin:14px 0 4px">Parcelas e contas fixas${pend.length ? ' (inclui as que ainda vão vencer)' : ''}</h4><div class="mlist">${fixos.map(txItem).join('')}${pend.map(pendRow).join('')}</div>` : ''}
    <h4 style="margin:14px 0 4px">${outros.length ? `Lançamentos (${outros.length})` : 'Lançamentos'}</h4>
    ${outros.length ? `<div class="mlist">${outros.map(txItem).join('')}</div>` : '<div class="empty">Nenhum outro lançamento nesta categoria no mês.</div>'}
    <div class="actions" style="margin-top:12px"><button class="btn" data-act="limit" data-id="${id}">Editar limite</button></div>`);
  }
  ACT.catdet = (b, d) => {
    catDetSheet(d.id);
    skipRender = true;
  };
  /* edição rápida do limite: valor com − / +, atalhos pelo histórico, escopo (todos os meses / só este), sobra acumulada */
  function limSheet(id) {
    const pro = isPro(),
      c = catOf(id),
      key = ymKey(ym.y, ym.m),
      mn = MESES[ym.m],
      v0 = gastoMes(key)[id] || 0,
      sug = (sugOrc() || { linhas: [] }).linhas.find(l => l.c.id === id),
      ov = pro && orcx().mes && orcx().mes[key] && id in orcx().mes[key];
    const vig0 = pro && !ov ? vigAt(id, key) : null;
    const TODOS = '0000-01';
    let modo = vig0 && vig0.modo === 'var' ? 'var' : 'total',
      escopo = ov ? 'mes' : vig0 ? (vig0.de === TODOS ? 'base' : vig0.de === vig0.ate ? 'mes' : 'desde') : 'base',
      vDe = vig0 && vig0.de !== vig0.ate && vig0.de !== TODOS ? vig0.de : key,
      vAte = vig0 && vig0.de !== vig0.ate && vig0.de !== TODOS ? vig0.ate || '' : '',
      L = orcBase(id, key);
    const mesesOpc = sel => {
      const ini = keyAdd(curKey(), -6),
        ks = [];
      for (let i = 0; i < 43; i++) ks.push(keyAdd(ini, i));
      [vDe, vAte].forEach(k => k && !ks.includes(k) && ks.push(k));
      return ks.sort().map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${mesAno(k)}</option>`).join('');
    };
    const carry = orcCarry(id, key),
      fxK = k => fixoMes(k)[id] || 0,
      varK = k => Math.max(0, (gastoMes(k)[id] || 0) - (fxK(k) - (comprometidoMes(k)[id] || 0))),
      fd = firstDate().slice(0, 7),
      ant = [1, 2, 3].map(n => keyAdd(key, -n)).filter(k => k >= fd),
      mediaVar = ant.length ? ant.reduce((t, k) => t + varK(k), 0) / ant.length : 0,
      fixos = fxK(key),
      r10 = x => Math.ceil(x / 10) * 10,
      atalhosDe = m =>
        (m === 'var'
          ? [
              mediaVar > 0 ? ['Realista', r10(mediaVar)] : null,
              varK(keyAdd(key, -1)) > 0 ? ['Mês passado', r10(varK(keyAdd(key, -1)))] : null,
              varK(key) > 0 ? ['Atual', r10(varK(key))] : null
            ]
          : [
              fixos > 0 && mediaVar > 0 ? ['Realista', r10(fixos + mediaVar)] : null,
              sug && sug.a3 > 0 ? ['Média', r10(sug.a3)] : null,
              sug && sug.v1 > 0 ? ['Mês passado', r10(sug.v1)] : null,
              v0 > 0 ? ['Atual', r10(v0)] : null
            ]
        )
          .filter(Boolean)
          .filter((x, i, l) => l.findIndex(y => y[1] === x[1]) === i),
      chipsAt = m =>
        atalhosDe(m)
          .map(([n, v]) => `<button type="button" class="chip" data-lv="${v}">${n} ${brl(v).replace(',00', '')}</button>`)
          .join(''),
      temFixo = pro && (fixos > 0 || modo === 'var'),
      abre = ov || !!(orcx().roll && orcx().roll[id]);
    sheet(`<h3>${esc(c.nome)}<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 10px">Gasto em ${mn}: <b>${brl(v0)}</b>${L ? ` · limite ${brl(L)}${carry ? ` + ${brl(carry)} de sobra` : ''}` : ' · sem limite'}${vig0 && vig0.de !== '0000-01' ? ` · vale ${vig0.de === vig0.ate ? 'só em ' + mesAno(vig0.de) : 'desde ' + mesAno(vig0.de) + (vig0.ate ? ' até ' + mesAno(vig0.ate) : '')}` : ''}</p>
    ${temFixo ? `<div class="chips" style="margin-bottom:10px"><button type="button" class="chip ${modo === 'total' ? 'on' : ''}" data-modo="total">Limite total</button><button type="button" class="chip ${modo === 'var' ? 'on' : ''}" data-modo="var">Fixas + variável</button></div>` : ''}
    <div class="field"><label id="lm-lb">${modo === 'var' ? 'Parte variável (além das fixas e parcelas)' : 'Limite mensal'}</label><div class="lim-r"><button type="button" class="lim-b" id="lm-m" aria-label="Diminuir">−</button><input class="amount" id="lm-v" inputmode="decimal" placeholder="Sem limite" value="${modo === 'var' ? String(vig0.v || 0).replace('.', ',') : L ? String(L).replace('.', ',') : ''}"><button type="button" class="lim-b" id="lm-p" aria-label="Aumentar">+</button></div></div>
    <div id="lm-fx" class="small" style="margin:-4px 0 10px"></div>
    <div id="lm-at" class="chips" style="flex-wrap:wrap;margin-bottom:12px">${chipsAt(modo)}</div>
    ${
      pro
        ? `<div class="field" style="margin-bottom:10px"><label>Vale para</label><div class="chips" style="flex-wrap:wrap"><button type="button" class="chip ${escopo === 'base' ? 'on' : ''}" data-esc="base">Todos os meses</button><button type="button" class="chip ${escopo === 'desde' ? 'on' : ''}" data-esc="desde">A partir de…</button><button type="button" class="chip ${escopo === 'mes' ? 'on' : ''}" data-esc="mes">Só em ${mn}</button></div>
    <div id="lm-per" style="display:${escopo === 'desde' ? 'flex' : 'none'};gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px"><label class="small">De <select id="lm-de">${mesesOpc(vDe)}</select></label><label class="small">até <select id="lm-ate"><option value="">sem data final</option>${mesesOpc(vAte)}</select></label></div></div>`
        : ''
    }
    <details class="lm-mais" ${abre ? 'open' : ''} style="margin:0 0 12px"><summary class="small" style="cursor:pointer;color:var(--teal,#0f7c86);padding:6px 0">Mais opções</summary>
    ${
      pro
        ? `    <label class="check" style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input type="checkbox" id="lm-roll" ${orcx().roll && orcx().roll[id] ? 'checked' : ''}><span class="small">Acumular a sobra para o mês seguinte</span></label>
    <button type="button" class="btn ghost sm" id="lm-mv" style="width:100%;margin-bottom:8px">Mover limite de outra categoria</button>`
        : `<button type="button" class="btn ghost sm" data-act="orcpro" style="width:100%;margin:6px 0 8px">Limite só de um mês, sobra acumulada e mais <small class="pro">PRO</small></button>`
    }
    <button class="btn ghost sm" data-act="limitx" data-id="${id}" style="width:100%">Editar categoria (nome, ícone, grupo)</button></details>
    <div class="actions"><button class="btn" id="lm-ok" style="width:100%">Salvar</button></div>
    ${db.budgets[id] || ov || vig0 ? `<div style="text-align:center;margin-top:8px"><a class="small" id="lm-x" role="button" style="cursor:pointer">${ov || vig0 ? 'Remover este período' : 'Remover limite'}</a></div>` : ''}`);
    const inp = $('#lm-v'),
      lido = () => {
        const x = num(inp.value);
        return isNaN(x) ? 0 : x;
      },
      passo = () => (lido() >= 1000 ? 100 : 50),
      poe = x => {
        inp.value = x > 0 ? String(Math.round(x * 100) / 100).replace('.', ',') : '';
        desenha();
      },
      desenha = () => {
        const x = lido(),
          el = $('#lm-fx');
        if (modo === 'var')
          el.innerHTML = `Fixas e parcelas de ${mn}: <b>${brl(fixos)}</b> + variável <b>${brl(x)}</b> = limite de <b>${brl(fixos + x)}</b>. As fixas se ajustam sozinhas a cada mês.`;
        else if (fixos > 0)
          el.innerHTML =
            x >= fixos
              ? `Já comprometido em fixas e parcelas: <b>${brl(fixos)}</b>. Sobram <b>${brl(x - fixos)}</b> para o variável.`
              : `<span class="neg">O limite é menor que as fixas e parcelas de ${mn} (${brl(fixos)}): já nasce estourado.</span>`;
        else el.textContent = '';
      },
      bindAt = () => document.querySelectorAll('[data-lv]').forEach(b => (b.onclick = () => poe(+b.dataset.lv)));
    $('#lm-m').onclick = () => poe(Math.max(0, lido() - passo()));
    $('#lm-p').onclick = () => poe(lido() + passo());
    bindAt();
    inp.addEventListener('input', desenha);
    document.querySelectorAll('[data-modo]').forEach(
      b =>
        (b.onclick = () => {
          if (b.dataset.modo === modo) return;
          const x = lido();
          modo = b.dataset.modo;
          document.querySelectorAll('[data-modo]').forEach(o => o.classList.toggle('on', o === b));
          $('#lm-lb').textContent = modo === 'var' ? 'Parte variável (além das fixas e parcelas)' : 'Limite mensal';
          $('#lm-at').innerHTML = chipsAt(modo);
          bindAt();
          poe(modo === 'var' ? Math.max(0, x - fixos) : x + fixos);
        })
    );
    desenha();
    document.querySelectorAll('[data-esc]').forEach(
      b =>
        (b.onclick = () => {
          escopo = b.dataset.esc;
          document.querySelectorAll('[data-esc]').forEach(o => o.classList.toggle('on', o === b));
          const per = $('#lm-per');
          if (per) per.style.display = escopo === 'desde' ? 'flex' : 'none';
        })
    );
    const fim = () => {
      save();
      closeSheet();
      render();
    };
    const mesOv = () => {
      const x = orcx();
      x.mes = x.mes || {};
      return (x.mes[key] = x.mes[key] || {});
    };
    const limpaOv = () => {
      const x = orcx();
      if (x.mes && x.mes[key]) {
        delete x.mes[key][id];
        if (!Object.keys(x.mes[key]).length) delete x.mes[key];
      }
    };
    $('#lm-ok').onclick = () => {
      const x = lido();
      if (pro) {
        const o = orcx();
        o.roll = o.roll || {};
        if ($('#lm-roll').checked) o.roll[id] = true;
        else delete o.roll[id];
      }
      let aviso = 'Limite salvo';
      if (pro && (escopo !== 'base' || modo === 'var')) {
        const todos = escopo === 'base',
          de = todos ? TODOS : escopo === 'mes' ? key : $('#lm-de').value,
          ate = todos ? null : escopo === 'mes' ? key : $('#lm-ate').value || null;
        if (ate && ate < de) return toast('O mês final precisa ser depois do inicial');
        vigSet(id, { de, ate, v: x > 0 ? x : 0, modo });
        aviso = todos
          ? 'Limite salvo'
          : escopo === 'mes'
            ? `Limite de ${mn} salvo`
            : `Limite salvo a partir de ${mesAno(de)}${ate ? ' até ' + mesAno(ate) : ''}`;
      } else {
        limpaOv();
        if (orcx().vig) delete orcx().vig[id];
        if (x > 0) db.budgets[id] = x;
        else delete db.budgets[id];
      }
      fim();
      toast(x > 0 ? aviso : 'Limite removido');
    };
    const rx = $('#lm-x');
    if (rx)
      rx.onclick = () => {
        if (ov) limpaOv();
        else if (vig0) vigRemove(id, vig0);
        else delete db.budgets[id];
        fim();
        toast(ov || vig0 ? 'Período removido' : 'Limite removido');
      };
    const mv = $('#lm-mv');
    if (mv) mv.onclick = () => moverSheet(id);
    inp.focus();
  }
  /* mover limite entre categorias, só no mês exibido */
  function moverSheet(id) {
    const key = ymKey(ym.y, ym.m),
      mn = MESES[ym.m],
      an = orcAnalise(ym.y, ym.m),
      src = an.rows.filter(r => r.c.id !== id && r.L > 0).sort((a, b) => b.L - b.g - (a.L - a.g)),
      dst = catOf(id);
    if (!src.length) {
      sheet(
        `<h3>Mover limite<button data-act="close">×</button></h3><div class="empty">Não há outra categoria com limite para tirar de lá.</div>`
      );
      return;
    }
    const ini = src[0];
    sheet(`<h3>Mover limite para ${esc(dst.nome)}<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 10px">A troca vale só para ${mn}. O limite padrão das duas categorias não muda.</p>
    <div class="field"><label>Tirar de</label><select id="mv-s">${src.map(r => `<option value="${r.c.id}" data-resta="${Math.max(0, r.L - r.g)}">${esc(r.c.nome)} · restam ${brl(Math.max(0, r.L - r.g))}</option>`).join('')}</select></div>
    <div class="field"><label>Valor</label><input class="amount" id="mv-v" inputmode="decimal" placeholder="0,00" value="${Math.max(0, ini.L - ini.g) > 0 ? String(Math.floor(Math.max(0, ini.L - ini.g))).replace('.', ',') : ''}"></div>
    <div class="actions"><button class="btn" id="mv-ok">Mover</button></div>`);
    const sel = $('#mv-s');
    sel.onchange = () => {
      const r = +sel.selectedOptions[0].dataset.resta;
      $('#mv-v').value = r > 0 ? String(Math.floor(r)) : '';
    };
    $('#mv-ok').onclick = () => {
      const v = num($('#mv-v').value),
        sid = sel.value;
      if (!(v > 0)) return toast('Informe o valor');
      const sb = orcBase(sid, key);
      if (v > sb) return toast('O valor passa do limite dessa categoria');
      const x = orcx();
      x.mes = x.mes || {};
      const o = (x.mes[key] = x.mes[key] || {});
      o[sid] = Math.round((sb - v) * 100) / 100;
      o[id] = Math.round((orcBase(id, key) + v) * 100) / 100;
      save();
      closeSheet();
      render();
      toast(`${brl(v)} movidos para ${dst.nome} em ${mn}`);
    };
  }
  ACT.limitx = (b, d) => catSheet(d.id);

