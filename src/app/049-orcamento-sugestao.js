  /* ---------- Sugestão de orçamento: médias de 1, 3 e 6 meses, o que subiu, o que desceu ---------- */
  let sgEst = 'eq';
  function sugOrc() {
    const fd = firstDate(),
      c0 = curKey(),
      todos = [1, 2, 3, 4, 5, 6]
        .map(k => keyAdd(c0, -k))
        .filter(k => fd !== '9999-99-99' && k >= fd.slice(0, 7));
    if (!todos.length) return null;
    const tx = allTx(),
      gp = todos.map(k => gastosPorCat(tx.filter(t => compKey(t) === k))),
      med = (n, id) => {
        const l = gp.slice(0, n);
        return l.reduce((s, g) => s + (g[id] || 0), 0) / l.length;
      };
    const fixoDe = id =>
      db.recorr
        .filter(r => r.cat === id && r.tipo !== 'in' && !(r.fim && r.fim.slice(0, 7) < c0))
        .reduce((s, r) => s + r.valor, 0) +
      db.dividas
        .filter(d => (d.cat || 'divida') === id && d.parcelas - divPagas(d) > 0)
        .reduce((s, d) => s + d.valorParcela, 0);
    const alvo = (v1, a3, a6) => {
      const xs = [v1, a3, a6].filter(x => x > 0);
      if (!xs.length) return 0;
      return sgEst === 'cons'
        ? Math.max(...xs)
        : sgEst === 'enx'
          ? Math.min(...xs)
          : 0.5 * a3 + 0.3 * v1 + 0.2 * a6;
    };
    const linhas = catsAtivas('out')
      .filter(c => !c.mei)
      .map(c => {
        const v1 = med(1, c.id),
          a3 = med(Math.min(3, todos.length), c.id),
          a6 = med(todos.length, c.id),
          fixo = fixoDe(c.id),
          atual = orcBase(c.id, curKey());
        const base = alvo(v1, a3, a6),
          sug = Math.max(Math.ceil(Math.max(base, fixo) / 10) * 10, 0),
          pct = a3 > 0 ? ((v1 - a3) / a3) * 100 : v1 > 0 ? 100 : 0,
          pct2 = a6 > 0 ? ((a3 - a6) / a6) * 100 : 0;
        return {
          c,
          v1,
          a3,
          a6,
          fixo,
          atual,
          sug,
          tend: pct > 10 ? 'up' : pct < -10 ? 'down' : 'ok',
          pct,
          pct2
        };
      })
      .filter(l => l.sug > 0 || l.atual > 0)
      .sort((x, y) => y.sug - x.sug);
    return { linhas, meses: todos.length };
  }
  function sugSheet() {
    const r = sugOrc();
    if (!r) {
      sheet(
        `<h3>Sugestão de orçamento<button data-act="close">×</button></h3><div class="empty">Ainda não há histórico de gastos para sugerir um orçamento. Lance ou importe alguns meses e volte aqui.</div>`
      );
      return;
    }
    const tot = r.linhas.reduce((s, l) => s + l.sug, 0),
      atual = r.linhas.reduce((s, l) => s + l.atual, 0),
      subiu = r.linhas
        .filter(l => l.tend === 'up' && l.a3 > 0)
        .sort((x, y) => y.pct - x.pct)
        .slice(0, 3),
      desceu = r.linhas
        .filter(l => l.tend === 'down')
        .sort((x, y) => x.pct - y.pct)
        .slice(0, 3);
    const ev = [
      ['eq', 'Equilibrado'],
      ['cons', 'Conservador'],
      ['enx', 'Enxuto']
    ];
    const seta = l =>
      l.tend === 'up'
        ? `<b class="neg">▲ subiu ${Math.round(l.pct)}%</b>`
        : l.tend === 'down'
          ? `<b class="pos">▼ caiu ${Math.round(-l.pct)}%</b>`
          : '<span class="muted">● estável</span>';
    sheet(`<h3>Sugestão de orçamento<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 8px">Calculada com a média do último mês, dos últimos 3 e dos últimos ${r.meses > 3 ? r.meses : 6} meses${r.meses < 6 ? ` (você tem ${r.meses} mês${r.meses > 1 ? 'es' : ''} de histórico)` : ''}. Compromissos fixos (contas recorrentes e parcelas) entram como piso.</p>
    <div class="pjchips" style="margin-bottom:10px">${ev.map(([k, n]) => `<button class="chip ${sgEst === k ? 'on' : ''}" data-act="sgest" data-id="${k}">${n}</button>`).join('')}</div>
    <div class="small muted" style="margin-bottom:8px">${sgEst === 'eq' ? 'Peso maior para a média de 3 meses, com ajuste pelo último mês e pelos 6 meses.' : sgEst === 'cons' ? 'Usa a maior das três médias: dá folga, mas o orçamento fica mais alto.' : 'Usa a menor das três médias: aperta os gastos e exige disciplina.'}</div>
    <div class="card" style="padding:12px 14px"><div class="small muted">Total sugerido por mês</div><div class="numbig">${brl(tot)}${atual ? ` <span class="small muted">hoje: ${brl(atual)}</span>` : ''}</div>
      ${subiu.length ? `<div class="small" style="margin-top:6px"><b class="neg">O que subiu:</b> ${subiu.map(l => `${esc(l.c.nome)} (+${Math.round(l.pct)}%)`).join(', ')}</div>` : ''}${desceu.length ? `<div class="small" style="margin-top:4px"><b class="pos">O que desceu:</b> ${desceu.map(l => `${esc(l.c.nome)} (${Math.round(l.pct)}%)`).join(', ')}</div>` : ''}</div>
    ${r.linhas
      .map(l => {
        const d = l.sug - l.atual;
        return `<label class="sg-r"><input type="checkbox" class="sg-i" data-id="${l.c.id}" data-v="${l.sug}" ${l.sug > 0 && l.sug !== l.atual ? 'checked' : ''}><div class="sg-m"><div class="sg-t"><b>${esc(l.c.nome)}</b><span>${brl(l.sug)}</span></div>
      <div class="small muted">Último mês ${brl(l.v1)} · 3 meses ${brl(l.a3)} · 6 meses ${brl(l.a6)}</div><div class="small">${seta(l)}${l.fixo ? ` · <span class="muted">fixos ${brl(l.fixo)}</span>` : ''} · ${l.atual ? `limite atual ${brl(l.atual)} <em class="${d > 0 ? 'neg' : d < 0 ? 'pos' : 'muted'}">${d === 0 ? 'igual' : (d > 0 ? '+' : '−') + brl(Math.abs(d))}</em>` : '<span class="muted">sem limite hoje</span>'}</div></div></label>`;
      })
      .join('')}
    <div class="actions" style="margin-top:12px;position:sticky;bottom:0"><button class="btn" data-act="sgapply">Aplicar os selecionados</button></div>`);
  }
  ACT.sugorc = () =>
    isPro()
      ? sugSheet()
      : proSheet(
          'Sugerir orçamento',
          'O Juno calcula os limites pelas médias de 1, 3 e 6 meses do seu histórico, mostra o que subiu e o que desceu e deixa você aplicar com um toque. ' +
            PRO_ORC
        );
  ACT.orcpro = () => proSheet('Orçamento avançado', PRO_ORC);
  ACT.sgest = (b, d) => {
    sgEst = d.id;
    sugSheet();
  };
  ACT.sgapply = () => {
    let n = 0;
    document.querySelectorAll('.sg-i:checked').forEach(c => {
      const v = +c.dataset.v;
      if (v > 0) {
        db.budgets[c.dataset.id] = v;
        n++;
      }
    });
    if (n) db.prefs.orcOff = false;
    save();
    closeSheet();
    toast(n ? `Orçamento atualizado em ${n} categoria${n > 1 ? 's' : ''}` : 'Nenhuma categoria selecionada');
  };
  const orcOn = () => !db.prefs.orcOff;
  ACT.orcoff = () => {
    db.prefs.orcOff = true;
    save();
    toast('Orçamento desligado. Seus limites ficam guardados.');
  };
  /** Apaga todos os limites (padrão, por mês, por pessoa, de projetos e a renda), mantendo o histórico de fechamentos. */
  ACT.orcapagar = () => {
    if (!confirm('Apagar todo o orçamento? Os limites por categoria, por mês e por pessoa serão removidos e você começa do zero. Os lançamentos não mudam.')) return;
    db.budgets = {};
    const x = orcx();
    delete x.mes;
    delete x.vig;
    delete x.roll;
    delete x.proj;
    delete x.renda;
    db.prefs.orcPes = {};
    db.prefs.orcOff = false;
    save();
    toast('Orçamento apagado. Defina os novos limites.');
  };
  ACT.orcon = () => {
    db.prefs.orcOff = false;
    save();
  };
  const NEC = ['Casa', 'Alimentação', 'Saúde', 'Transporte', 'Educação', 'Finanças'];
  const pj = () => (orcx().proj = orcx().proj || []);
  const gastoTag = tag =>
    allTx().reduce((s, t) => (isFlux(t) && t.valor < 0 && (t.tags || []).includes(tag) ? s - eff(t) : s), 0);
  function cardRenda(an) {
    const R = orcx().renda || 0;
    if (!(R > 0))
      return `<div class="card"><h3>Orçamento pela renda</h3><p class="small muted" style="margin:4px 0 10px">Diga quanto você ganha por mês e veja se seus limites cabem na regra 50-30-20: 50% para necessidades, 30% para desejos e 20% para poupar.</p><button class="btn ghost" data-act="orcrenda">Informar minha renda</button></div>`;
    const nec = an.rows.filter(
        r => NEC.includes(r.c.g || grupoBase(r.c.id)) || (GRUPOS[r.c.id] && NEC.includes(GRUPOS[r.c.id]))
      ),
      Ln = nec.reduce((s, r) => s + r.L, 0),
      Lt = an.rows.reduce((s, r) => s + r.L, 0),
      Ld = Lt - Ln,
      Lp = R - Lt;
    const lin = (nome, v, meta) => {
      const pc = (v / R) * 100,
        ok = nome === 'Poupança' ? pc >= meta : pc <= meta;
      return `<div class="mini" style="margin:8px 0"><span style="min-width:96px">${nome}</span><div class="bar"><i class="${ok ? '' : 'warn'}" style="width:${Math.max(0, Math.min(100, pc))}%"></i></div><em>${Math.round(pc)}% <small class="muted">/ ${meta}%</small></em></div><div class="small muted" style="margin:-4px 0 0">${brl(v)}${ok ? '' : nome === 'Poupança' ? ` · faltam ${brl((R * meta) / 100 - v)} para a meta` : ` · ${brl(v - (R * meta) / 100)} acima da meta`}</div>`;
    };
    return `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Orçamento pela renda</h3><button class="chipb" data-act="orcrenda">${brl(R)}/mês</button></div>
    ${lin('Necessidades', Ln, 50)}${lin('Desejos', Ld, 30)}${lin('Poupança', Lp, 20)}<p class="small muted" style="margin:10px 0 0">Poupança = renda menos a soma dos limites. Casa, alimentação, saúde, transporte, educação e dívidas contam como necessidades.</p></div>`;
  }
  function rendaSheet() {
    const R = orcx().renda || 0,
      c0 = curKey(),
      tx = allTx(),
      ms = [1, 2, 3].map(n => keyAdd(c0, -n)).filter(k => k >= firstDate().slice(0, 7)),
      med = ms.length
        ? Math.round(
            ms.reduce((s, k) => s + rd(tx.filter(t => t.data.slice(0, 7) === k)).r, 0) / ms.length / 10
          ) * 10
        : 0;
    sheet(`<h3>Minha renda mensal<button data-act="close">×</button></h3>
    <p class="small muted" style="margin:0 0 10px">Usada só para comparar seus limites com a regra 50-30-20. Fica no seu aparelho e na sua conta.</p>
    <div class="field"><label>Renda líquida por mês</label><input class="amount" id="rn-v" inputmode="decimal" placeholder="0,00" value="${R ? String(R).replace('.', ',') : ''}"></div>
    ${med > 0 ? `<div class="chips" style="margin-bottom:12px"><button type="button" class="chip" id="rn-m">Média das receitas dos últimos meses · ${brl(med)}</button></div>` : ''}
    <div class="actions">${R ? '<button class="btn ghost" id="rn-x">Remover</button>' : ''}<button class="btn" id="rn-ok">Salvar</button></div>`);
    const inp = $('#rn-v');
    if ($('#rn-m')) $('#rn-m').onclick = () => (inp.value = String(med).replace('.', ','));
    $('#rn-ok').onclick = () => {
      const x = num(inp.value);
      if (x > 0) orcx().renda = x;
      else delete orcx().renda;
      save();
      closeSheet();
      render();
    };
    if ($('#rn-x'))
      $('#rn-x').onclick = () => {
        delete orcx().renda;
        save();
        closeSheet();
        render();
      };
    inp.focus();
  }
  ACT.orcrenda = () => rendaSheet();
  function cardProj() {
    const l = pj();
    return `<div class="card"><h3>Projetos com teto</h3><p class="small muted" style="margin:4px 0 8px">Reforma, viagem, festa: dê um teto para tudo que você marcar com uma tag.</p>
    ${l
      .map(p => {
        const g = gastoTag(p.tag),
          pc = p.teto > 0 ? (g / p.teto) * 100 : 0;
        return `<div class="orc-r" data-act="projedit" data-id="${p.id}"><div class="orc-t"><span class="orc-n"><b>${esc(p.nome)}</b> <small class="muted">#${esc(p.tag)}</small></span><em class="${g > p.teto ? 'neg' : ''}">${brl(g)} <small>/ ${brl(p.teto)}</small></em></div><div class="bar thin"><i class="${pc > 100 ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%"></i></div><div class="orc-s ${g > p.teto ? 'neg' : ''}">${g > p.teto ? `Passou ${brl(g - p.teto)}` : `Restam ${brl(p.teto - g)}`}</div></div>`;
      })
      .join('')}
    <button class="btn ghost sm" data-act="projnew" style="width:100%;margin-top:6px">+ Novo projeto</button></div>`;
  }
  function projSheet(id) {
    const p = pj().find(x => x.id === id) || { id: '', nome: '', tag: '', teto: 0 },
      tags = [...new Set(db.tx.flatMap(t => t.tags || []))].slice(0, 30);
    sheet(`<h3>${p.id ? 'Projeto' : 'Novo projeto'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome</label><input id="pj-n" placeholder="Ex.: Reforma da cozinha" value="${esc(p.nome)}"></div>
    <div class="field"><label>Tag dos lançamentos</label><input id="pj-t" placeholder="Ex.: reforma" value="${esc(p.tag)}" autocapitalize="off">${tags.length ? `<div class="chips" style="flex-wrap:wrap;margin-top:6px">${tags.map(t => `<button type="button" class="chip" data-tg="${esc(t)}">#${esc(t)}</button>`).join('')}</div>` : '<div class="small muted" style="margin-top:6px">Marque seus lançamentos com essa tag no campo “Tags”.</div>'}</div>
    <div class="field"><label>Teto do projeto</label><input class="amount" id="pj-v" inputmode="decimal" placeholder="0,00" value="${p.teto ? String(p.teto).replace('.', ',') : ''}"></div>
    <div class="actions">${p.id ? '<button class="btn ghost" id="pj-x">Excluir</button>' : ''}<button class="btn" id="pj-ok">Salvar</button></div>`);
    document
      .querySelectorAll('[data-tg]')
      .forEach(b => (b.onclick = () => ($('#pj-t').value = b.dataset.tg)));
    $('#pj-ok').onclick = () => {
      const nome = $('#pj-n').value.trim(),
        tag = $('#pj-t').value.trim().replace(/^#/, '').toLowerCase(),
        teto = num($('#pj-v').value);
      if (!nome || !tag || !(teto > 0)) return toast('Preencha nome, tag e teto');
      if (p.id)
        Object.assign(
          pj().find(x => x.id === id),
          { nome, tag, teto }
        );
      else pj().push({ id: 'pj' + Date.now().toString(36), nome, tag, teto });
      save();
      closeSheet();
      render();
    };
    if ($('#pj-x'))
      $('#pj-x').onclick = () => {
        orcx().proj = pj().filter(x => x.id !== id);
        save();
        closeSheet();
        render();
      };
  }
  ACT.projnew = () => projSheet('');
  ACT.projedit = (b, d) => projSheet(d.id);
  /* fechamento do mês: o que passou, o que sobrou e o ajuste dos limites do mês seguinte */
  function fechSheet() {
    const cur = curKey(),
      vk = ymKey(ym.y, ym.m),
      key = vk < cur ? vk : keyAdd(cur, -1),
      y = +key.slice(0, 4),
      m = +key.slice(5) - 1,
      an = orcAnalise(y, m),
      prox = keyAdd(key, 1),
      fechado = !!(orcx().fech || {})[key];
    if (!an.rows.length) {
      sheet(
        `<h3>Fechamento de ${MESES[m]}<button data-act="close">×</button></h3><div class="empty">Não havia limites definidos nesse mês.</div>`
      );
      return;
    }
    const lim = an.rows.reduce((s, r) => s + r.L, 0),
      gas = an.rows.reduce((s, r) => s + r.g, 0),
      estouro = an.rows.filter(r => r.g > r.L).sort((a, b) => b.g - b.L - (a.g - a.L)),
      sobra = an.rows
        .filter(r => r.g <= r.L * 0.7 && r.L - r.g >= 30)
        .sort((a, b) => b.L - b.g - (a.L - a.g));
    sheet(`<h3>Fechamento de ${MESES[m]} ${y}<button data-act="close">×</button></h3>
    <div class="card" style="padding:12px 14px"><div class="small muted">Gasto contra o orçamento</div><div class="numbig">${brl(gas)} <span class="small muted">de ${brl(lim)}</span></div><div class="small ${gas > lim ? 'neg' : 'pos'}" style="margin-top:4px"><b>${gas > lim ? `Passou ${brl(gas - lim)}` : `Sobrou ${brl(lim - gas)}`}</b> · ${an.rows.length - estouro.length} de ${an.rows.length} categorias dentro do limite</div></div>
    ${estouro.length ? `<h4 style="margin:12px 0 6px">Passaram do limite</h4><p class="small muted" style="margin:0 0 6px">Marque para ajustar o limite de ${MESES[+prox.slice(5) - 1]} ao que você realmente gastou.</p>${estouro.map(r => `<label class="sg-r"><input type="checkbox" class="fc-i" data-id="${r.c.id}" data-v="${Math.ceil(r.g / 10) * 10}" checked><div class="sg-m"><div class="sg-t"><b>${esc(r.c.nome)}</b><span>${brl(Math.ceil(r.g / 10) * 10)}</span></div><div class="small muted">Limite ${brl(r.L)} · gasto ${brl(r.g)} · <b class="neg">passou ${brl(r.g - r.L)}</b></div></div></label>`).join('')}` : '<p class="small pos" style="margin:12px 0 0"><b>Nenhuma categoria passou do limite.</b></p>'}
    ${sobra.length ? `<h4 style="margin:12px 0 6px">Sobraram</h4>${sobra.map(r => `<div class="mini" style="padding:3px 0"><span>${esc(r.c.nome)}</span><em class="pos">sobrou ${brl(r.L - r.g)}</em></div>`).join('')}<p class="small muted" style="margin:4px 0 0">Dica: ligue “Acumular sobra” no limite da categoria para levar o que sobra para o mês seguinte.</p>` : ''}
    <div class="actions" style="margin-top:12px"><button class="btn" id="fc-ok">${fechado ? 'Aplicar novamente' : 'Fechar o mês'}</button></div>`);
    $('#fc-ok').onclick = () => {
      let n = 0;
      document.querySelectorAll('.fc-i:checked').forEach(c => {
        const x = orcx();
        x.mes = x.mes || {};
        (x.mes[prox] = x.mes[prox] || {})[c.dataset.id] = +c.dataset.v;
        n++;
      });
      orcx().fech = orcx().fech || {};
      orcx().fech[key] = 1;
      save();
      closeSheet();
      render();
      toast(
        n
          ? `Mês fechado. ${n} limite${n > 1 ? 's' : ''} ajustado${n > 1 ? 's' : ''} em ${MESES[+prox.slice(5) - 1]}`
          : 'Mês fechado'
      );
    };
  }
  ACT.orcfech = () =>
    isPro()
      ? fechSheet()
      : proSheet(
          'Fechamento do mês',
          'Veja o que passou e o que sobrou e ajuste os limites do mês seguinte com um toque. ' + PRO_ORC
        );
  function histSheet() {
    const c0 = curKey(),
      fd = firstDate().slice(0, 7),
      ks = [5, 4, 3, 2, 1, 0].map(n => keyAdd(c0, -n)).filter(k => k >= fd),
      meses = ks.map(k => {
        const an = orcAnalise(+k.slice(0, 4), +k.slice(5) - 1);
        return { k, an, L: an.rows.reduce((s, r) => s + r.L, 0), G: an.rows.reduce((s, r) => s + r.g, 0) };
      }),
      com = meses.filter(x => x.L > 0);
    if (!com.length) {
      sheet(
        `<h3>Histórico do orçamento<button data-act="close">×</button></h3><div class="empty">Ainda não há meses com limites definidos.</div>`
      );
      return;
    }
    const mx = Math.max(...com.map(x => Math.max(x.L, x.G)));
    const freq = {};
    com.forEach(x =>
      x.an.rows.forEach(r => {
        const o = (freq[r.c.id] = freq[r.c.id] || { c: r.c, n: 0, t: 0 });
        o.t++;
        if (r.g > r.L) o.n++;
      })
    );
    const crs = Object.values(freq)
        .filter(o => o.n >= 2)
        .sort((a, b) => b.n / b.t - a.n / a.t),
      a3 = com.slice(-3),
      b3 = com.slice(-6, -3),
      med = l => l.reduce((s, x) => s + x.G, 0) / l.length;
    sheet(`<h3>Histórico do orçamento<button data-act="close">×</button></h3>
    ${com
      .map(x => {
        const m = +x.k.slice(5) - 1;
        return `<div style="margin:10px 0"><div style="display:flex;justify-content:space-between"><b>${MESES[m].slice(0, 3)}/${x.k.slice(2, 4)}</b><span class="${x.G > x.L ? 'neg' : ''}">${brl(x.G)} <small class="muted">/ ${brl(x.L)}</small></span></div><div class="bar thin" style="position:relative"><i class="${x.G > x.L ? 'over' : x.G > x.L * 0.85 ? 'warn' : ''}" style="width:${(x.G / mx) * 100}%"></i></div></div>`;
      })
      .join('')}
    ${b3.length ? `<p class="small" style="margin:10px 0 0">Média dos últimos 3 meses: <b>${brl(med(a3))}</b> ${med(a3) > med(b3) ? `(<b class="neg">+${brl(med(a3) - med(b3))}</b> sobre os 3 anteriores)` : `(<b class="pos">−${brl(med(b3) - med(a3))}</b> sobre os 3 anteriores)`}</p>` : ''}
    ${crs.length ? `<h4 style="margin:12px 0 6px">Estouram com frequência</h4>${crs.map(o => `<div class="mini" style="padding:3px 0"><span>${esc(o.c.nome)}</span><em class="neg">${o.n} de ${o.t} meses</em></div>`).join('')}<p class="small muted" style="margin:4px 0 0">Para essas categorias, vale subir o limite ou rever o hábito.</p>` : ''}`);
  }
  ACT.orchist = () =>
    isPro()
      ? histSheet()
      : proSheet(
          'Histórico e tendência',
          'Compare seis meses de orçamento contra gasto e veja quais categorias estouram com frequência. ' +
            PRO_ORC
        );
