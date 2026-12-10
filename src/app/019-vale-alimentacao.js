  /* ---------- Vale alimentação / refeição ---------- */
  const valeContas = () => pfContas().filter(a => a.tipo === 'beneficio');
  const valeTxt = () => {
    const v = valeContas();
    return v.length ? ` · vale: ${brl(v.reduce((s, a) => s + saldo(a), 0))} (só alimentação)` : '';
  };
  function valeInfo(a) {
    const key = curKey(),
      p = keyParts(key),
      dm = dim(p.y, p.m),
      hoje = today.getDate(),
      saldoA = saldo(a);
    const gastoMes = -sum(
      db.tx.filter(
        t => t.conta === a.id && t.valor < 0 && !t.transf && t.data.slice(0, 7) === key && !t.previsto
      )
    );
    const ped = [0, 1]
      .map(k => {
        const kk = keyAdd(key, k);
        return db.recorr.find(r => r.origem === 'vale:' + a.id)
          ? iso(keyParts(kk).y, keyParts(kk).m, Math.min(a.vd || 5, dim(keyParts(kk).y, keyParts(kk).m)))
          : null;
      })
      .filter(Boolean);
    const prox = ped.find(d => d >= TODAY) || null,
      dias = prox ? Math.max(1, diffDays(TODAY, prox)) : Math.max(1, dm - hoje + 1);
    const ritmo = hoje > 0 ? gastoMes / Math.max(hoje, 1) : 0,
      dura = ritmo > 0 ? saldoA / ritmo : Infinity,
      credito = a.vm || 0;
    const alim = allTx().filter(
        t => ['mercado', 'restaur'].includes(t.cat) && t.valor < 0 && !t.previsto && compKey(t) === key
      ),
      total = alim.reduce((s, t) => s + Math.abs(eff(t)), 0),
      pelo = alim.filter(t => t.conta === a.id).reduce((s, t) => s + Math.abs(eff(t)), 0);
    return {
      saldoA,
      gastoMes,
      prox,
      dias,
      ritmo,
      dura,
      credito,
      total,
      pelo,
      bolso: Math.max(0, total - pelo),
      acaba: ritmo > 0 && dura < dias,
      porDia: saldoA / dias
    };
  }
  WR.vale = () => {
    const vs = valeContas();
    if (!vs.length) return '';
    return vs
      .map(a => {
        const i = valeInfo(a),
          pc = i.total ? Math.round((i.pelo / i.total) * 100) : 0;
        return card(
          `Vale · ${esc(a.nome)}`,
          link('openacc', `data-id="${a.id}"`, 'extrato'),
          `<div class="numbig">${brl(i.saldoA)}</div><div class="small muted">disponível só para alimentação</div>
      ${i.prox ? `<div class="small muted" style="margin-top:4px">Próximo crédito${i.credito ? ' de ' + brl(i.credito) : ''} ${i.prox === TODAY ? 'hoje' : 'em ' + fmtD(i.prox) + ' (' + i.dias + ' dia' + (i.dias > 1 ? 's' : '') + ')'}. ${i.prox === TODAY ? 'Confirme o crédito quando cair.' : `Dá para gastar cerca de <b>${brl(Math.max(0, i.porDia))}</b> por dia até lá.`}</div>` : '<div class="small muted" style="margin-top:4px">Informe o crédito mensal na conta para eu calcular o ritmo até o próximo vale.</div>'}
      ${i.acaba ? `<div class="alert warn" style="margin-top:8px"><i></i><span>No ritmo de ${brl(i.ritmo)} por dia, o vale acaba antes do próximo crédito. O resto da alimentação sairia do seu dinheiro livre.</span></div>` : ''}
      <div class="prv" style="margin-top:10px"><div class="top"><span>Alimentação no mês (mercado e restaurantes)</span><b>${brl(i.total)}</b></div><div class="bar"><i style="width:${pc}%"></i></div><div class="small muted">${brl(i.pelo)} pagos com o vale (${pc}%) · ${brl(i.bolso)} saíram do seu bolso</div></div>`
        );
      })
      .join('');
  };
  WR.alertas = () => {
    const al = alertas();
    if (!al.length || !db.prefs.hidden.includes('foco')) return '';
    return `<div class="card alerts"><h3>Atenção <small>${link('bell', '', al.length > 3 ? `ver todos (${al.length})` : 'ver')}</small></h3>${al.slice(0, 3).map(alertRow).join('')}</div>`;
  };
  WR.projecao = l => {
    if (!db.accounts.length) return '';
    if (l !== undefined) {
      const s2 = ritmoHero();
      if (s2) return `<div class="pcar">${s2}</div>`;
      const px = projecao(0)
        .pend.slice()
        .sort((x, y) => x.data.localeCompare(y.data))
        .slice(0, 3);
      return agendaHero(
        `${px.map(o => `<div class="plprox"><span>${fmtD(o.data)} · ${esc(o.nome)}</span><b>${o.tipo === 'in' ? '+' : '−'}${brl(o.valor)}</b></div>`).join('')}<div class="plver" data-act="plan" data-v="agenda" role="button">Ver agenda completa ›</div>`,
        true
      );
    }
    const pj = projecao(projH),
      neg = pj.projetado < 0,
      dia = pj.projetado > 0 && projH === 0 ? pj.projetado / pj.diasRest : 0;
    const prox = pj.pend.slice().sort((x, y) => x.data.localeCompare(y.data)),
      meses = {};
    prox.forEach(o => {
      const m = (meses[o.key] = meses[o.key] || { n: 0, v: 0 });
      m.n++;
      m.v += o.tipo === 'in' ? o.valor : -o.valor;
    });
    const chips = `<div class="chips pjchips" style="margin:2px 0 10px">${[
      [0, 'Este mês'],
      [3, '3 meses'],
      [6, '6 meses'],
      [12, '12 meses']
    ]
      .map(
        ([k, n]) =>
          `<button class="chip ${projH === k ? 'on' : ''}" data-act="projh" data-v="${k}">${n}</button>`
      )
      .join('')}</div>`;
    const linha = o =>
      `<div class="prox"><span class="prox-d ${o.data < TODAY ? 'late' : ''}">${fmtD(o.data)}</span><span class="prox-n">${esc(o.nome)}${o.data < TODAY ? ' <em>atrasada</em>' : ''}</span><b class="${o.tipo === 'in' ? 'pos' : ''}">${o.tipo === 'in' ? '+' : '−'}${brl(o.valor)}</b></div>`;
    return card(
      'Saldo projetado',
      `até ${fmtD(pj.fim)} · ${link('plan', 'data-v="agenda"', 'agenda')}`,
      `${chips}<div class="proj-big ${neg ? 'neg' : ''}">${brl(pj.projetado)}</div>
    <div class="small muted">${neg ? 'Atenção: as contas e faturas previstas superam o saldo disponível.' : projH === 0 ? `Você pode gastar cerca de <b>${brl(dia)}</b> por dia nos ${pj.diasRest} dias restantes.` : `Saldo estimado em ${fmtD(pj.fim)}, considerando contas fixas, parcelas e faturas previstas.`}</div>
    <div class="tiles" style="margin-top:10px"><div><span>Saldo agora</span><b>${brl(pj.liquido)}</b></div><div><span>A pagar</span><b>−${brl(pj.saidas + pj.faturas)}</b></div><div><span>A receber</span><b class="pos">+${brl(pj.entradas)}</b></div></div>
    ${prox.length ? `<div class="small muted" style="margin:12px 0 2px">Próximas contas e recebimentos</div>${prox.slice(0, 6).map(linha).join('')}${prox.length > 6 ? `<div class="small muted" style="padding:4px 0">+ ${prox.length - 6} previstos até ${fmtD(pj.fim)}.</div>` : ''}` : '<div class="small muted" style="margin-top:10px">Nenhuma conta prevista neste período. Cadastre contas fixas ou parcelas para acompanhar.</div>'}
    ${
      projH > 0 && Object.keys(meses).length
        ? `<div class="small muted" style="margin:10px 0 2px">Resultado previsto por mês</div><div class="pmeses">${Object.entries(
            meses
          )
            .map(
              ([k, m]) =>
                `<div><span>${mesAno(k)}</span><b class="${m.v < 0 ? '' : 'pos'}">${m.v < 0 ? '−' : '+'}${brl(Math.abs(m.v))}</b><em>${m.n} item${m.n > 1 ? 's' : ''}</em></div>`
            )
            .join('')}</div>`
        : ''
    }`
    );
  };
  WR.contas = () =>
    card(
      'Próximos vencimentos',
      link('plan', 'data-v="agenda"', 'agenda'),
      proximosVenc(4)
        .map(e => e.html)
        .join('') || '<div class="empty">Nada a vencer por enquanto.</div>'
    );
  function proximosVenc(n) {
    const ev = [],
      k0 = curKey(),
      fd = firstDate();
    [k0, keyAdd(k0, 1)].forEach(k =>
      occsValidas(k)
        .filter(o => !o.real)
        .forEach(o => {
          const t = occPseudo(o);
          ev.push({ data: o.data, html: txItem(t) });
        })
    );
    compromissos(0)
      .filter(o => o.origem === 'fatura' && !o.aberta)
      .forEach(o =>
        ev.push({
          data: o.data,
          html: faturaRow(
            db.cards.find(c => c.id === o.cartao),
            o.fi
          )
        })
      );
    return ev.sort((a, b) => a.data.localeCompare(b.data)).slice(0, n);
  }
  const faturaRow = (c, fi) =>
    `<div class="item" data-act="opencard" data-id="${c.id}">${cardMark(c)}<div class="mid"><b>Fatura ${esc(c.nome)}</b><span><b class="pv ${fi.status === 'vencida' ? 'late' : ''}">${STATUS[fi.status]}</b> · vence ${fmtD(fi.venc)} · ${mesAno(fi.key)}</span></div><div class="val">${brl(fi.total)}</div></div>`;

  let calDay = null;
  function eventosDia(key) {
    const m = {},
      push = (d, e) => (m[d] = m[d] || []).push(e);
    occsValidas(key).forEach(o =>
      push(o.data, o.real ? { k: 'real', t: o.real } : { k: 'prev', t: occPseudo(o) })
    );
    db.cards.forEach(c =>
      keysOf(c).forEach(fk => {
        const fi = faturaInfo(c, fk);
        if (fi.venc.slice(0, 7) === key && fi.total > 0) push(fi.venc, { k: 'fat', c, fi });
      })
    );
    (db.agenda || []).forEach(a => {
      if (a.data.slice(0, 7) === key) push(a.data, { k: 'cm', a });
    });
    return m;
  }
  function agendaHero(rodape = '', home = false) {
    if (!db.accounts.length) return '';
    const ids = contasLiquidas().map(a => a.id),
      ev = compromissos(0)
        .filter(o => ids.includes(o.conta) && o.data <= iso(today.getFullYear(), today.getMonth(), dim(today.getFullYear(), today.getMonth())))
        .sort((x, y) => x.data.localeCompare(y.data)),
      ini = contasLiquidas().reduce((x, a) => x + saldo(a), 0);
    let b = ini,
      crit = null,
      menor = ini;
    const serie = [ini];
    ev.forEach(o => {
      b += o.tipo === 'in' ? o.valor : -o.valor;
      serie.push(b);
      if (b < menor) menor = b;
      if (b < 0 && !crit) crit = { data: o.data, b, nome: o.nome };
    });
    if (serie.length < 2) return plHero('Saldo ao longo do mês', brl(ini), 'Nada a vencer neste mês.', '', rodape);
    const rica = contasLiquidas()
      .filter(a => saldo(a) > 0)
      .sort((x, y) => saldo(y) - saldo(x))[0];
    const fim = serie[serie.length - 1];
    return plHero(
      home ? 'Fim do mês · só contas a vencer' : 'Saldo previsto no fim do mês',
      brl(fim),
      crit
        ? `Seu saldo fica negativo em <b>${fmtD(crit.data)}</b> (${esc(crit.nome)}) e chega a <b>${brl(menor)}</b>. Antecipe uma entrada ou mova dinheiro antes.`
        : `Sem dia crítico: o menor saldo previsto é ${brl(menor)}.`,
      crit ? 'over' : 'ok',
      `<div class="plspark">${spark(serie)}</div>${crit && rica ? `<button class="btn sm plact" data-act="transfer" data-de="${rica.id}">Transferir de ${esc(rica.nome)}</button>` : ''}${rodape}${home ? '' : '<div class="plver" data-act="goto" data-to="ritmo" role="button">Gastos diários e projeção pelo seu ritmo ›</div>'}`
    );
  }
  function vAgenda() {
    const key = ymKey(ym.y, ym.m),
      occ = occsValidas(key),
      evs = eventosDia(key);
    const plan = tipo => occ.filter(o => (o.r ? o.r.tipo : 'out') === tipo),
      val = o => (o.r ? o.r.valor : o.d.valorParcela);
    const pi = plan('in'),
      po = plan('out'),
      pIn = pi.reduce((s, o) => s + val(o), 0),
      pOut = po.reduce((s, o) => s + val(o), 0),
      rIn = pi.filter(o => o.real).reduce((s, o) => s + Math.abs(o.real.valor), 0),
      rOut = po.filter(o => o.real).reduce((s, o) => s + Math.abs(o.real.valor), 0);
    const prb = (t, a, b, cls) =>
      `<div class="prv"><div class="top"><span>${t}</span><b>${brl(b)} <em>de ${brl(a)} previstos</em></b></div><div class="bar"><i class="${cls}" style="width:${a ? Math.min(100, (b / a) * 100) : 0}%"></i></div></div>`;
    const first = new Date(ym.y, ym.m, 1).getDay(),
      total = dim(ym.y, ym.m);
    let cells = '';
    for (let i = 0; i < first; i++) cells += '<i></i>';
    for (let d = 1; d <= total; d++) {
      const ds = iso(ym.y, ym.m, d),
        es = evs[ds] || [],
        dots = [...new Set(es.map(e => (e.k === 'prev' ? (e.t.valor > 0 ? 'in' : 'out') : e.k)))].slice(0, 4);
      cells += `<button class="cd-day ${ds === TODAY ? 'today' : ''} ${ds === calDay ? 'sel' : ''}" data-act="calday" data-d="${ds}"><span>${d}</span><div>${dots.map(k => `<i class="dt ${k}"></i>`).join('')}</div></button>`;
    }
    const sel = calDay && calDay.slice(0, 7) === key ? calDay : null,
      list = sel ? evs[sel] || [] : [];
    const evHtml = e =>
      e.k === 'fat'
        ? faturaRow(e.c, e.fi)
        : e.k === 'cm'
          ? `<div class="item" style="cursor:default"><div class="dot" style="background:var(--olive-dark)">${ICON.chat}</div><div class="mid"><b>Consultoria CM — ${esc(e.a.tipo)}</b><span>${esc(e.a.hora)} · agendado</span></div></div>`
          : txItem(e.t);
    return `${agendaHero()}${WR.projecao()}
    <div class="card"><h3>Previsto × realizado <small>${MESES[ym.m]}</small></h3>${prb('Saídas fixas', pOut, rOut, rOut > pOut * 1.05 ? 'over' : '')}${prb('Entradas fixas', pIn, rIn, '')}<div class="small muted" style="margin-top:6px">${occ.filter(o => !o.real).length} item(ns) ainda por confirmar neste mês.</div></div>
    <div class="card"><h3>Calendário <small>${MESES[ym.m]} ${ym.y}</small></h3><div class="cal">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<b class="dow">${x}</b>`).join('')}${cells}</div>
      <div class="cal-leg"><span><i class="dt out"></i>a pagar</span><span><i class="dt in"></i>a receber</span><span><i class="dt fat"></i>fatura</span><span><i class="dt real"></i>realizado</span><span><i class="dt cm"></i>CM</span></div>
      ${sel ? `<div class="day" style="margin-top:10px">${fmtDay(sel)}</div>${list.map(evHtml).join('') || '<div class="empty" style="padding:12px">Nada neste dia.</div>'}` : '<div class="small muted" style="margin-top:8px">Toque em um dia para ver o que vence, o que já foi pago e as faturas.</div>'}</div>
    <div class="card"><h3>Lançamentos recorrentes <small>${db.recorr.length}</small></h3>${
      db.recorr
        .slice()
        .sort((a, b) => a.dia - b.dia)
        .map(
          r =>
            `<div class="item" data-act="editrec" data-id="${r.id}"><div class="dot" style="background:${catOf(r.cat).cor}">${pad(r.dia)}</div><div class="mid"><b>${esc(r.nome)}</b><span>${r.fim && r.fim === r.inicio ? `${r.tipo === 'in' ? 'A receber' : 'A pagar'} · vence ${fmtD(iso(keyParts(r.inicio).y, keyParts(r.inicio).m, Math.min(r.dia, dim(keyParts(r.inicio).y, keyParts(r.inicio).m))))}` : `Todo dia ${r.dia}`} · ${esc((accOf(r.conta) || {}).nome || '')}${r.variavel ? ' · valor varia' : ''}</span></div><div class="val ${r.tipo === 'in' ? 'pos' : ''}">${r.tipo === 'in' ? '+' : '−'}${brl(r.valor)}</div></div>`
        )
        .join('') || '<div class="empty">Cadastre salário, aluguel, assinaturas e outras contas fixas.</div>'
    }
      <button class="btn ghost" style="width:100%;margin-top:10px" data-act="newrec">Nova recorrência</button></div>`;
  }
  /** Situação dos próximos meses de uma recorrência: prevista, já lançada (com a data real) ou pulada. */
  function recProx(r) {
    const k0 = curKey(),
      linhas = [0, 1, 2]
        .map(i => keyAdd(k0, i))
        .filter(k => k >= r.inicio.slice(0, 7) && !(r.fim && k > r.fim.slice(0, 7)))
        .map(k => {
          const p = keyParts(k),
            dd = iso(p.y, p.m, Math.min(r.dia, dim(p.y, p.m))),
            t = recReal(r, k);
          const st = (r.pulos || []).includes(k) && !t
            ? 'pulado'
            : t
              ? `<button class="btn ghost sm" data-act="edit" data-id="${t.id}">Lançado em ${fmtD(t.data)}</button>`
              : `previsto para ${fmtD(dd)}`;
          return `<div class="mcr"><span>${mesAno(k)}</span><em class="muted">${st}</em></div>`;
        });
    return linhas.length ? `<div class="small muted" style="margin:10px 0 4px">Próximos meses</div>${linhas.join('')}` : '';
  }
  function recSheet(id, pre) {
    const r = id ? db.recorr.find(x => x.id === id) : pre ? { _novo: true, tipo: 'out', inicio: curKey(), fim: null, ...pre } : null;
    if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
    let tipo = r ? r.tipo : 'out';
    const draw = () => {
      const cats = CATS.filter(c => c.tipo === tipo).map(c => [c.id, c.nome]);
      sheet(`<h3>${r && !r._novo ? 'Editar recorrência' : 'Nova recorrência'}<button data-act="close">×</button></h3><div class="seg" id="seg"><button class="out ${tipo === 'out' ? 'on' : ''}" data-t="out">Conta a pagar</button><button class="in ${tipo === 'in' ? 'on' : ''}" data-t="in">Receita</button></div>
      <div class="field"><label>Nome</label><input id="r-nome" placeholder="Ex.: Aluguel, Salário" value="${r ? esc(r.nome) : ''}"></div>
      <div class="field"><label>Valor</label><input class="amount" id="r-val" inputmode="decimal" placeholder="0,00" value="${r ? String(r.valor).replace('.', ',') : ''}"></div>
      <div class="two"><div class="field"><label>Dia do mês</label><select id="r-dia">${opts(
        Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]),
        r ? r.dia : 5
      )}</select></div><div class="field"><label>Categoria</label><select id="r-cat">${opts(cats, r && CATS.find(c => c.id === r.cat) && CATS.find(c => c.id === r.cat).tipo === tipo ? r.cat : cats[0][0])}</select></div></div>
      <div class="field"><label>Conta</label><select id="r-conta">${accOpts(r ? r.conta : db.accounts[0].id)}</select></div>
      <div class="two"><div class="field"><label>Começa em</label><input type="month" id="r-ini" value="${r ? r.inicio.slice(0, 7) : curKey()}"></div><div class="field"><label>Termina em (opcional)</label><input type="month" id="r-fim" value="${r && r.fim ? r.fim.slice(0, 7) : ''}"></div></div>
      <label class="chk"><input type="checkbox" id="r-var" ${r && r.variavel ? 'checked' : ''}> O valor varia todo mês (energia, água...)</label>
      ${r && !r._novo ? recProx(r) : ''}
      ${r && !r._novo && (r.pulos || []).length ? `<div class="small muted" style="margin:10px 0 4px">Meses pulados</div>${r.pulos.map(k => `<div class="mcr"><span>${mesAno(k)}</span><button class="btn ghost sm" data-act="restaurames" data-id="${r.id}" data-k="${k}">Restaurar</button></div>`).join('')}` : ''}
      <div class="actions">${r && !r._novo ? '<button class="btn danger" id="r-del">Excluir</button>' : ''}<button class="btn" id="r-ok">Salvar</button></div>`);
      $('#seg').onclick = e => {
        const b = e.target.closest('button');
        if (b) {
          tipo = b.dataset.t;
          draw();
        }
      };
      if (r && !r._novo)
        $('#r-del').onclick = () => {
          const snap = snapDb();
          db.recorr = db.recorr.filter(x => x.id !== r.id);
          save();
          closeSheet();
          render();
          toastUndo('Recorrência excluída', snap);
        };
      $('#r-ok').onclick = () => {
        const v = num($('#r-val').value),
          nome = $('#r-nome').value.trim();
        if (!nome || !(v > 0)) return toast('Informe nome e valor');
        const o = {
          nome,
          tipo,
          valor: v,
          dia: +$('#r-dia').value,
          cat: $('#r-cat').value,
          conta: $('#r-conta').value,
          inicio: $('#r-ini').value || curKey(),
          fim: $('#r-fim').value || null,
          variavel: $('#r-var').checked
        };
        if (r && !r._novo) Object.assign(r, o);
        else db.recorr.push({ id: 'r' + Date.now(), ...o });
        save();
        closeSheet();
        render();
        toast('Recorrência salva');
      };
    };
    draw();
  }
  function confirmRecSheet(oid) {
    const key = oid.split('|')[2],
      o = ocorrencias(key).find(x => x.id === oid);
    if (!o) return;
    const t = occPseudo(o),
      isIn = t.valor > 0;
    sheet(`<h3>${isIn ? 'Confirmar recebimento' : 'Confirmar pagamento'}<button data-act="close">×</button></h3><p class="muted">${esc(t.desc)} · previsto para ${fmtD(o.data)}</p>
    <div class="field"><label>Valor ${o.r && o.r.variavel ? '(informe o valor real da conta)' : ''}</label><input class="amount" id="cf-val" inputmode="decimal" value="${String(Math.abs(t.valor)).replace('.', ',')}"></div>
    <div class="field"><label>${isIn ? 'Conta de destino' : 'Pago com a conta'}</label><select id="cf-conta">${accOpts(t.conta)}</select></div><div class="field"><label>${isIn ? 'Data do recebimento' : 'Data do pagamento'}</label><input type="date" id="cf-data" value="${TODAY}"></div>
    <div class="actions"><button class="btn ${isIn ? '' : 'gold'}" id="cf-ok">${isIn ? 'Confirmar recebimento' : 'Confirmar pagamento'}</button></div>${podePular(oid) ? `<button class="btn ghost sm" style="width:100%;margin-top:8px" data-act="pularmes" data-id="${oid}">Pular este mês</button>` : ''}`);
    $('#cf-val').focus();
    $('#cf-ok').onclick = () => {
      const v = num($('#cf-val').value);
      if (!(v > 0)) return toast('Valor inválido');
      db.tx.push({
        id: 't' + Date.now(),
        data: $('#cf-data').value || TODAY,
        desc: o.r ? o.r.nome : o.d.nome,
        valor: isIn ? v : -v,
        cat: t.cat,
        conta: $('#cf-conta').value,
        ...(o.r ? { rec: o.r.id } : { divida: o.d.id }),
        ...(o.r && o.r.fim && o.r.fim === o.r.inicio
          ? { venc: o.data, ...(o.r.lanc && o.r.lanc !== ($('#cf-data').value || TODAY) ? { lanc: o.r.lanc } : {}), ...(o.r.tags ? { tags: o.r.tags } : {}), ...(o.r.quem ? { quem: o.r.quem } : {}) }
          : {}),
        recMes: key
      });
      save();
      closeSheet();
      render();
      toast(isIn ? 'Recebimento registrado' : 'Pagamento registrado');
    };
  }
  function alertasSheet() {
    const al = alertas(),
      nIgn = alertasAll().length - al.length;
    sheet(
      `<h3>Alertas e avisos<button data-act="close">×</button></h3>${al.map(alertRow).join('') || '<div class="empty">Tudo em ordem por aqui.</div>'}${al.length > 1 ? '<button class="btn ghost sm" data-act="alertignall" style="margin-top:8px;margin-right:8px">Ignorar todos</button>' : ''}${nIgn ? `<button class="btn ghost sm" data-act="alertrest" style="margin-top:8px">Mostrar ${nIgn} ignorado${nIgn > 1 ? 's' : ''} de novo</button>` : ''}<div class="small muted" style="margin-top:10px">Avisamos sobre faturas e contas a vencer, limite do cartão acima de 80%, orçamento estourando e saldo projetado negativo. ${'Notification' in window || JunoNative.is ? `<div class="actions" style="margin-top:8px"><button class="btn ${db.prefs.avisos ? 'ghost' : ''}" data-act="avisos">${db.prefs.avisos ? 'Desativar avisos neste aparelho' : 'Ativar avisos neste aparelho'}</button></div><p class="small muted">${JunoNative.is ? 'O Juno lembra de faturas e contas na véspera e no dia do vencimento, às 9h, mesmo com o app fechado.' : 'Os avisos aparecem quando você abre o app no dia (contas vencendo, faturas, orçamento). Avisos com o app fechado exigem um serviço de envio no servidor.'}</p>` : ''}</div>`
    );
  }
  ACT.bell = () => alertasSheet();
  ACT.avisos = async () => {
    if (db.prefs.avisos) {
      db.prefs.avisos = false;
      save();
      toast('Avisos desativados');
      return;
    }
    try {
      const r = JunoNative.is
        ? (await JunoNative.pedirAvisos())
          ? 'granted'
          : 'denied'
        : await Notification.requestPermission();
      db.prefs.avisos = r === 'granted';
      save();
      toast(r === 'granted' ? 'Avisos ativados neste aparelho' : 'Permissão negada no navegador');
      avisar();
    } catch (e) {
      toast('Não foi possível ativar os avisos');
    }
  };
  /** No app nativo: agenda lembretes locais (véspera e dia do vencimento, às 9h) para os próximos 30 dias. */
  async function agendaNativa() {
    if (!JunoNative.is || AS) return;
    try {
      if (!db.prefs.avisos) return JunoNative.agendar([]);
      const lim = keyAddDays(TODAY, 30),
        itens = [];
      compromissos(1)
        .filter(o => o.tipo !== 'in' && o.data >= TODAY && o.data <= lim)
        .forEach(o => {
          const quando = (d, h) => new Date(`${d}T${h}:00`),
            vesp = keyAddDays(o.data, -1),
            txt = `${o.nome} · ${brl(o.valor)}`;
          itens.push({ title: 'Vence amanhã', body: txt, at: quando(vesp, '09') });
          itens.push({ title: 'Vence hoje', body: txt, at: quando(o.data, '09') });
        });
      await JunoNative.agendar(itens.sort((x, y) => x.at - y.at));
    } catch (e) {}
  }
  async function avisar() {
    agendaNativa();
    if (JunoNative.is) return;
    try {
      if (
        !db.prefs.avisos ||
        AS ||
        !('Notification' in window) ||
        Notification.permission !== 'granted' ||
        LS.getItem('cm-avisado') === TODAY
      )
        return;
      const al = alertas().filter(x => x.sev !== 'info');
      if (!al.length) return;
      LS.setItem('cm-avisado', TODAY);
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()),
        body =
          al
            .slice(0, 3)
            .map(x => x.txt.replace(/<[^>]+>/g, ''))
            .join('\n') + (al.length > 3 ? `\n+${al.length - 3} aviso(s)` : '');
      if (reg) reg.showNotification('Juno', { body, tag: 'cm-alertas', icon: 'icons/icon-192.png' });
      else new Notification('Juno', { body });
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) avisar();
  });
  setTimeout(avisar, 2500);
  ACT.alertgo = (b, d) => {
    const a = alertas()[+d.i];
    closeSheet();
    if (!a) return;
    const g = a.go;
    if (g.startsWith('card:')) {
      tab = 'acc';
      accSeg = 'cartoes';
      det = { tipo: 'card', id: g.slice(5) };
      fk = null;
    } else if (g === 'orc') {
      tab = 'plan';
      planSeg = 'orc';
    } else if (g === 'home') {
      tab = 'home';
    } else if (g === 'notif') {
      tab = 'more';
      sub = 'notif';
    } else if (g === 'biz') {
      tab = 'more';
      sub = 'biz';
    } else if (g === 'casa') {
      tab = 'more';
      sub = 'pessoas';
    } else if (g === 'assin') {
      tab = 'more';
      sub = 'assin';
    } else if (g === 'pat') {
      tab = 'more';
      sub = 'pat';
    } else if (g === 'bkp') {
      tab = 'more';
      sub = 'seg';
    } else if (g === 'rev') {
      tab = 'more';
      sub = 'revisao';
    } else if (g === 'mei') {
      tab = 'more';
      sub = 'mei';
      meiSeg = 'res';
    } else {
      tab = 'plan';
      planSeg = 'agenda';
      ym = { y: today.getFullYear(), m: today.getMonth() };
    }
    goTop = true;
  };
  ACT.calday = (b, d) => {
    calDay = calDay === d.d ? null : d.d;
  };
  ACT.newrec = () => recSheet();
  ACT.editrec = (b, d) => recSheet(d.id);
  /** Contas fixas que se repetem todo mês nos seus lançamentos (aluguel, seguro, internet…) mas ainda não estão cadastradas
   *  como recorrentes: entram nos Previstos como estimativa, no dia em que costumam cair. */
  function fixasDetectadas() {
    if (AS) return [];
    const ck = [db.tx.length, db.recorr.length, db.dividas.length, TODAY].join('|');
    if (fixCache && fixCache.k === ck) return fixCache.v;
    const v = fixasDetectadasCalc();
    fixCache = { k: ck, v };
    return v;
  }
  function fixasDetectadasCalc() {
    const tem = new Set(db.recorr.concat(db.dividas).map(r => Inteligencia.chave(r.nome)));
    const out = [];
    Inteligencia.assinaturas(lancsPadrao()).forEach(a => {
      if (tem.has(a.chave) || a.ultimo < keyAddDays(TODAY, -75)) return;
      const last = db.tx
        .filter(t => t.valor < 0 && !t.transf && !t.previsto && Inteligencia.chave(t.desc) === a.chave)
        .sort((x, y) => y.data.localeCompare(x.data))[0];
      if (last && accOf(last.conta)) out.push({ a, last });
    });
    return out;
  }
  function fixasEstimadas(key) {
    if (key < curKey()) return [];
    const p = keyParts(key);
    return fixasDetectadas()
      .filter(({ a }) => !db.tx.some(t => t.data.slice(0, 7) === key && Inteligencia.chave(t.desc) === a.chave))
      .map(({ a, last }) => ({
        id: `fix|${a.chave}|${key}`,
        data: iso(p.y, p.m, Math.min(+last.data.slice(8, 10), dim(p.y, p.m))),
        desc: last.desc,
        valor: -a.valor,
        cat: last.cat,
        conta: last.conta,
        previsto: true,
        estimado: true
      }))
      .filter(t => key > curKey() || t.data >= TODAY);
  }
  ACT.confirmrec = (b, d) => {
    if (String(d.id).startsWith('fix|')) {
      const [, ch, key] = d.id.split('|'),
        t = fixasEstimadas(key).find(x => x.id === d.id);
      if (!t) return;
      return txSheet({
        tipo: 'out',
        forma: 'a:' + t.conta,
        pre: { desc: t.desc, val: String(Math.abs(t.valor)).replace('.', ','), cat: t.cat, data: t.data < TODAY ? t.data : TODAY, venc: t.data }
      });
    }
    confirmRecSheet(d.id);
  };
  ACT.fixascad = () => {
    const l = fixasDetectadas();
    l.forEach(({ a, last }, i) =>
      db.recorr.push({
        id: 'r' + Date.now() + i,
        nome: last.desc,
        tipo: 'out',
        valor: a.valor,
        dia: +last.data.slice(8, 10),
        cat: last.cat,
        conta: last.conta,
        inicio: curKey(),
        fim: null,
        variavel: false
      })
    );
    save();
    toast(`${l.length} conta${l.length === 1 ? '' : 's'} fixa${l.length === 1 ? '' : 's'} cadastrada${l.length === 1 ? '' : 's'}`);
  };

