  /* ---------- Dívidas, investimentos e patrimônio ---------- */
  function mediaMensal() {
    const keys = [1, 2, 3].map(k => keyAdd(curKey(), -k)),
      fd = firstDate(),
      all = allTx();
    let n = 0,
      r = 0,
      d = 0;
    keys.forEach(k => {
      if (k + '-28' < fd) return;
      const q = rd(all.filter(t => t.data.slice(0, 7) === k));
      if (q.r || q.d) {
        n++;
        r += q.r;
        d += q.d;
      }
    });
    if (!n) {
      const q = rd(all.filter(t => t.data.slice(0, 7) === curKey()));
      return { r: q.r, d: q.d, n: 1 };
    }
    return { r: r / n, d: d / n, n };
  }
  const nPagar = (S, P, r) =>
    r > 0
      ? P <= r * S
        ? Infinity
        : Math.ceil(-Math.log(1 - (r * S) / P) / Math.log(1 + r))
      : Math.ceil(S / P);
  const fimDiv = d => {
    const k = d.parcelas - divPagas(d);
    return k > 0 ? mesAno(keyAdd(curKey(), k - 1)) : 'quitada';
  };
  /** Quanto ainda falta pagar, por categoria: parcelas de dívidas + parcelas futuras de compras no cartão. */
  function dividasPorCat() {
    const por = {},
      add = (cat, it) => {
        const g = (por[cat] = por[cat] || { cat, v: 0, itens: [] });
        g.v += it.total;
        g.itens.push(it);
      };
    db.dividas.forEach(d => {
      const rest = d.parcelas - divPagas(d);
      if (rest <= 0) return;
      add(d.cat || 'divida', {
        nome: d.nome,
        rest,
        parc: d.valorParcela,
        total: rest * d.valorParcela,
        fim: fimDiv(d),
        orig: 'Dívida',
        act: `data-act="editdiv" data-id="${d.id}"`
      });
    });
    db.cards.forEach(c => {
      const m = {};
      cardParcelas(c).forEach(p => {
        if (p.sintetico || !(p.n > 1) || p.estorno || paga(c, p.fat)) return;
        const x = (m[p.cid] = m[p.cid] || { p, rest: 0, total: 0, fim: p.fat });
        x.rest++;
        x.total += -p.valor;
        if (p.fat > x.fim) x.fim = p.fat;
      });
      Object.values(m).forEach(x =>
        add(x.p.cat || 'outros', {
          nome: x.p.desc.replace(/\s*\(\d+\/\d+\)$/, ''),
          rest: x.rest,
          parc: x.total / x.rest,
          total: x.total,
          fim: mesAno(x.fim),
          orig: 'Cartão ' + c.nome,
          act: `data-act="edit" data-id="${x.p.cid}"`
        })
      );
    });
    return Object.values(por).sort((a, b) => b.v - a.v);
  }
  let dvSel = null;
  ACT.dvsel = (b, d) => {
    dvSel = dvSel === d.id ? null : d.id;
  };
  function dividaCatCard() {
    const gs = dividasPorCat(),
      tot = gs.reduce((s, g) => s + g.v, 0);
    if (!tot) return '';
    const pc = v => ((v / tot) * 100 < 1 ? '<1%' : Math.round((v / tot) * 100) + '%'),
      mx = gs[0].v,
      n = gs.reduce((s, g) => s + g.itens.length, 0);
    return `<div class="card"><h3>Dívida por categoria</h3><div class="small muted" style="margin:-4px 0 8px">Quanto ainda falta pagar em parcelas, somando dívidas e compras parceladas no cartão.</div>
    <div class="numbig">${brl(tot)} <span class="small muted">em ${n} parcelamento${n > 1 ? 's' : ''}</span></div>
    <div class="stackbar">${gs.map(g => `<i style="flex:${g.v};background:${catOf(g.cat).cor}" title="${esc(catOf(g.cat).nome)}"></i>`).join('')}</div>
    ${gs
      .map(g => {
        const c = catOf(g.cat),
          ab = dvSel === g.cat;
        return `<div class="gd-r ${ab ? 'on' : ''}" data-act="dvsel" data-id="${g.cat}">${catIc(c, 30)}<div class="gr-m"><div class="gr-t"><b>${esc(c.nome)}</b><span>${brl(g.v)} <em>${pc(g.v)}</em></span></div><div class="gr-b"><i style="width:${Math.max(3, (g.v / mx) * 100)}%;background:${c.cor}"></i></div><div class="gd-s"><span class="gd-d">${g.itens.length} parcelamento${g.itens.length > 1 ? 's' : ''}</span></div></div></div>
      ${
        ab
          ? `<div class="gd-tx">${g.itens
              .sort((x, y) => y.total - x.total)
              .map(
                i =>
                  `<div class="item" ${i.act}><div class="mid"><b>${esc(i.nome)}</b><span>${i.rest} parcela${i.rest > 1 ? 's' : ''} de ${brl(i.parc)} · até ${i.fim} · ${esc(i.orig)}</span></div><div class="val">${brl(i.total)}</div></div>`
              )
              .join('')}</div>`
          : ''
      }`;
      })
      .join('')}</div>`;
  }
  function vDividas() {
    const ativas = db.dividas.filter(d => divPagas(d) < d.parcelas),
      tot = ativas.reduce((s, d) => s + divSaldo(d), 0),
      par = ativas.reduce((s, d) => s + d.valorParcela, 0),
      m = mediaMensal(),
      pc = m.r ? (par / m.r) * 100 : 0,
      contr = db.dividas.reduce((a, d) => a + d.parcelas * d.valorParcela, 0),
      pago = db.dividas.reduce((a, d) => a + Math.min(divPagas(d), d.parcelas) * d.valorParcela, 0);
    const maiorJ = ativas.length > 1 ? ativas.slice().sort((x, y) => y.taxa - x.taxa)[0] : null;
    const fimMax = ativas.length ? ativas.map(d => d.parcelas - divPagas(d)).reduce((x, y) => Math.max(x, y), 0) : 0;
    const dh = db.dividas.length
      ? plHero(
          'Falta pagar',
          brl(contr - pago),
          ativas.length
            ? `Parcelas de <b>${brl(par)}</b> por mês, ${Math.round(pc)}% da sua renda${pc > 30 ? ': acima dos 30% recomendados.' : ', dentro do limite saudável de 30%.'} Livre de dívidas em <b>${mesAno(keyAdd(curKey(), fimMax - 1))}</b>.`
            : 'Nenhuma dívida ativa. Tudo quitado.',
          pc > 30 ? 'warn' : 'ok',
          `<div class="plbar"><i style="width:${contr ? Math.min(100, (pago / contr) * 100) : 0}%"></i></div><div class="plh-f"><span>Total contratado ${brl(contr)}</span><span>Já pago ${brl(pago)}</span><span>Saldo devedor hoje ${brl(tot)}</span></div>`
        )
      : `<div class="card"><h3>Dívidas</h3><div class="small muted">Cadastre financiamentos e empréstimos para acompanhar o saldo devedor e simular a quitação.</div></div>`;
    return `${dh}
    ${dividaCatCard()}
    ${
      db.dividas
        .map(d => {
          const pg = divPagas(d),
            p = Math.min(100, (pg / d.parcelas) * 100);
          return `<div class="card" data-act="editdiv" data-id="${d.id}" style="cursor:pointer"><div class="inst-top"><b style="font-family:Fraunces,serif;font-size:1.05rem">${esc(d.nome)}</b><span>${brl(divSaldo(d))}</span></div>${maiorJ && maiorJ.id === d.id && d.taxa > 0 ? '<div class="small" style="margin:-2px 0 6px"><span class="orc-pill warn">Maior juro: priorize esta</span></div>' : ''}<div class="small muted" style="margin-bottom:8px">${esc(d.tipo)} · ${esc(d.credor)} · juros ${String(d.taxa).replace('.', ',')}% a.m.<br>Total ${brl(d.parcelas * d.valorParcela)} · pago ${brl(Math.min(pg, d.parcelas) * d.valorParcela)} · falta ${brl((d.parcelas - Math.min(pg, d.parcelas)) * d.valorParcela)}</div>
        <div class="bar"><i style="width:${p}%"></i></div><div class="small muted" style="margin-top:6px">${Math.min(pg, d.parcelas)} de ${d.parcelas} parcelas pagas · ${d.parcelas - Math.min(pg, d.parcelas)} restantes · ${brl(d.valorParcela)}/mês · termina em ${fimDiv(d)}</div></div>`;
        })
        .join('') ||
      '<div class="empty">Nenhuma dívida cadastrada. Cadastre financiamentos e empréstimos para acompanhar o saldo devedor e simular a quitação.</div>'
    }
    <button class="btn ghost" style="width:100%" data-act="newdiv">Nova dívida ou financiamento</button>`;
  }
  function divSheet(id) {
    const d = id ? db.dividas.find(x => x.id === id) : null;
    if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
    const tp = ['Financiamento', 'Empréstimo', 'Cartão (rotativo ou parcelado)', 'Outra'].map(x => [x, x]),
      f = (k, def) => (d ? d[k] : def);
    sheet(`<h3>${d ? 'Editar dívida' : 'Nova dívida'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome</label><input id="d-nome" placeholder="Ex.: Financiamento do apartamento" value="${d ? esc(d.nome) : ''}"></div>
    <div class="two"><div class="field"><label>Tipo</label><select id="d-tipo">${opts(tp, f('tipo', 'Financiamento'))}</select></div><div class="field"><label>Credor</label><input id="d-cred" placeholder="Banco" value="${d ? esc(d.credor) : ''}"></div></div>
    <div class="two"><div class="field"><label>Nº de parcelas</label><input id="d-n" type="number" min="1" value="${f('parcelas', '')}"></div><div class="field"><label>Valor da parcela</label><input id="d-p" inputmode="decimal" value="${d ? String(d.valorParcela).replace('.', ',') : ''}"></div></div>
    <div class="two"><div class="field"><label>Juros (% ao mês)</label><input id="d-t" inputmode="decimal" value="${d ? String(d.taxa).replace('.', ',') : ''}"></div><div class="field"><label>Dia do vencimento</label><select id="d-dia">${opts(
      Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]),
      f('dia', 10)
    )}</select></div></div>
    <div class="field"><label>Categoria do gasto</label><select id="d-cat">${catOpts('out', d && d.cat ? d.cat : 'divida')}</select></div>
    <div class="two"><div class="field"><label>Conta que paga</label><select id="d-conta">${accOpts(d ? d.conta : db.accounts[0].id)}</select></div><div class="field"><label>Parcelas já pagas antes do app</label><input id="d-pa" type="number" min="0" value="${f('pagasAntes', 0)}"></div></div>
    ${d ? `<div class="prevbox"><b>Saldo devedor estimado: ${brl(divSaldo(d))}</b><br>${divPagas(d)} de ${d.parcelas} pagas · termina em ${fimDiv(d)}</div><div class="xrow"><button class="btn ghost sm" data-act="simdiv" data-id="${d.id}">Simular quitação</button><button class="btn ghost sm" data-act="amortdiv" data-id="${d.id}">Amortizar</button></div>` : ''}
    <div class="actions">${d ? '<button class="btn danger" id="d-del">Excluir</button>' : ''}<button class="btn" id="d-ok">Salvar</button></div>`);
    if (d)
      $('#d-del').onclick = () => {
        db.dividas = db.dividas.filter(x => x.id !== d.id);
        save();
        closeSheet();
        render();
        toast('Dívida excluída');
      };
    $('#d-ok').onclick = () => {
      const nome = $('#d-nome').value.trim(),
        n = +$('#d-n').value,
        p = num($('#d-p').value),
        t = num($('#d-t').value);
      if (!nome || !(n > 0) || !(p > 0)) return toast('Informe nome, parcelas e valor da parcela');
      const o = {
        nome,
        tipo: $('#d-tipo').value,
        credor: $('#d-cred').value.trim() || '—',
        parcelas: n,
        valorParcela: p,
        taxa: isNaN(t) ? 0 : t,
        dia: +$('#d-dia').value,
        conta: $('#d-conta').value,
        pagasAntes: +$('#d-pa').value || 0,
        cat: $('#d-cat').value
      };
      if (d) Object.assign(d, o);
      else db.dividas.push({ id: 'd' + Date.now(), ...o });
      save();
      closeSheet();
      render();
      toast('Dívida salva');
    };
  }
  function simDivSheet(id) {
    const d = db.dividas.find(x => x.id === id);
    if (!d) return;
    const S = divSaldo(d),
      P = d.valorParcela,
      r = d.taxa / 100,
      k = d.parcelas - divPagas(d);
    if (k <= 0) return toast('Esta dívida já está quitada');
    sheet(`<h3>Simular quitação<button data-act="close">×</button></h3><p class="muted small">${esc(d.nome)} · saldo devedor estimado ${brl(S)} · ${k} parcelas restantes de ${brl(P)}.</p>
    <div class="two"><div class="field"><label>Pagar a mais por mês</label><input id="sm-e" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Amortização única hoje</label><input id="sm-a" inputmode="decimal" placeholder="0,00"></div></div><div class="prevbox" id="sm-r"></div>
    <div class="small muted">Estimativa pela tabela Price com a taxa informada. Peça ao credor o valor de quitação e o desconto de juros antecipados.</div>`);
    const calc = () => {
      const E = num($('#sm-e').value) || 0,
        A = Math.min(S, num($('#sm-a').value) || 0),
        n0 = nPagar(S - A, P + E, r),
        totAtual = P * k,
        tot =
          (P + E) * Math.max(0, n0 - 1) +
          Math.min(
            P + E,
            (S - A) * Math.pow(1 + r, n0) - (((P + E) * (Math.pow(1 + r, n0) - 1)) / (r || 1)) * (r ? 1 : 0)
          );
      const total2 = isFinite(n0) ? A + (P + E) * n0 : Infinity,
        econ = totAtual - total2;
      $('#sm-r').innerHTML =
        `Hoje: <b>${k} meses</b> · total a pagar ${brl(totAtual)} (juros ${brl(totAtual - S)})<br>${isFinite(n0) ? `Com a simulação: <b>${n0} meses</b> (${k - n0 > 0 ? `<span class="pos">${k - n0} a menos</span>` : 'igual'}) · termina em ${mesAno(keyAdd(curKey(), n0 - 1))}<br>Economia estimada de juros: <b class="${econ > 0 ? 'pos' : ''}">${brl(Math.max(0, econ))}</b>` : '<span class="neg">Com este valor a dívida não amortiza.</span>'}<br>Quitar tudo hoje custaria cerca de <b>${brl(S)}</b>.`;
    };
    $('#sm-e').oninput = calc;
    $('#sm-a').oninput = calc;
    calc();
  }
  function amortSheet(id) {
    const d = db.dividas.find(x => x.id === id);
    if (!d) return;
    const S = divSaldo(d),
      P = d.valorParcela,
      r = d.taxa / 100;
    sheet(`<h3>Amortizar dívida<button data-act="close">×</button></h3><p class="muted small">${esc(d.nome)} · saldo ${brl(S)}. O valor entra como pagamento extra e reduz o número de parcelas restantes (a parcela continua a mesma).</p>
    <div class="field"><label>Valor da amortização</label><input class="amount" id="am-v" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Pago com a conta</label><select id="am-c">${accOpts(d.conta)}</select></div><div class="prevbox" id="am-p"></div><div class="actions"><button class="btn" id="am-ok">Amortizar</button></div>`);
    const calc = () => {
      const A = Math.min(S, num($('#am-v').value) || 0),
        n = nPagar(S - A, P, r);
      $('#am-p').innerHTML =
        A > 0
          ? `Saldo depois: <b>${brl(S - A)}</b><br>Parcelas restantes: de ${d.parcelas - divPagas(d)} para <b>${S - A <= 0.5 ? 0 : n}</b>`
          : 'Informe o valor para ver o efeito.';
    };
    $('#am-v').oninput = calc;
    calc();
    $('#am-ok').onclick = () => {
      const A = num($('#am-v').value);
      if (!(A > 0) || A > S + 0.01) return toast('Valor inválido');
      const n = A >= S - 0.5 ? 0 : nPagar(S - A, P, r);
      db.tx.push({
        id: 't' + Date.now(),
        data: TODAY,
        desc: 'Amortização — ' + d.nome,
        valor: -A,
        cat: 'divida',
        conta: $('#am-c').value
      });
      d.parcelas = divPagas(d) + n;
      save();
      closeSheet();
      render();
      toast(n ? 'Amortização registrada' : 'Dívida quitada');
    };
  }
  ACT.newdiv = () => divSheet();
  ACT.editdiv = (b, d) => divSheet(d.id);
  ACT.simdiv = (b, d) => simDivSheet(d.id);
  ACT.amortdiv = (b, d) => amortSheet(d.id);

  const endOf = key => {
    const p = keyParts(key);
    return iso(p.y, p.m, dim(p.y, p.m));
  };
  function patrimonioEm(key) {
    const asof = key === curKey() ? TODAY : endOf(key);
    const contas = pfContas().reduce(
      (s, a) => s + a.inicial + sum(db.tx.filter(t => t.conta === a.id && t.data <= asof)),
      0
    );
    const inv = db.invest.reduce((s, i) => {
      const hs = (i.hist || []).filter(h => h.mes <= key);
      return s + (key === curKey() ? i.atual : hs.length ? hs[hs.length - 1].valor : 0);
    }, 0);
    const div = db.dividas.reduce((s, d) => {
      const k =
          d.parcelas - ((d.pagasAntes || 0) + db.tx.filter(t => t.divida === d.id && t.data <= asof).length),
        r = d.taxa / 100;
      return s + (k <= 0 ? 0 : r ? (d.valorParcela * (1 - Math.pow(1 + r, -k))) / r : d.valorParcela * k);
    }, 0);
    let fat = 0;
    db.cards.forEach(c =>
      cardParcelas(c).forEach(p => {
        if (fechaDe(p.fat, c) > asof) return;
        const pg = db.faturas[c.id + '|' + p.fat];
        if (pg && pg.em <= asof) return;
        fat -= p.valor;
      })
    );
    return { contas, inv, div, fat, liq: contas + inv - div - fat };
  }
  function serieLiquida() {
    const fd = firstDate();
    if (fd === '9999-99-99') return [];
    const ini = fd.slice(0, 7),
      out = [];
    for (let k = 11; k >= 0; k--) {
      const key = keyAdd(curKey(), -k);
      if (key >= ini) out.push({ key, v: patrimonioEm(key).liq });
    }
    return out;
  }
  function linha(serie, h = 110) {
    if (serie.length < 2)
      return '<div class="small muted">Precisamos de pelo menos 2 meses de histórico para mostrar a evolução.</div>';
    const W = 320,
      vs = serie.map(x => x.v),
      mn = Math.min(...vs),
      mx = Math.max(...vs),
      rg = mx - mn || 1,
      X = i => 8 + (i * (W - 16)) / (serie.length - 1),
      Y = v => 10 + (1 - (v - mn) / rg) * (h - 30);
    const pts = serie.map((x, i) => `${X(i).toFixed(1)},${Y(x.v).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 ${W} ${h}" width="100%" style="stroke:none"><polygon points="${X(0)},${h - 18} ${pts} ${X(serie.length - 1)},${h - 18}" style="fill:var(--olive);opacity:.18"/><polyline points="${pts}" style="fill:none;stroke:var(--olive-dark);stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round"/><circle cx="${X(serie.length - 1)}" cy="${Y(vs[vs.length - 1])}" r="4" style="fill:var(--gold)"/>
    <text x="8" y="${h - 4}" style="fill:var(--muted);font:10px Inter">${mesAno(serie[0].key)}</text><text x="${W - 8}" y="${h - 4}" text-anchor="end" style="fill:var(--muted);font:10px Inter">${mesAno(serie[serie.length - 1].key)}</text></svg>`;
  }
  const TIPOS_INV = ['Renda fixa', 'Renda variável', 'Fundos', 'Previdência', 'Cripto', 'Outro'];
  const INV_COR = {
    'Renda fixa': '#2b8a66',
    'Renda variável': '#c97a1e',
    Fundos: '#6a4c93',
    Previdência: '#2f6f8f',
    Cripto: '#c0433b',
    Outro: '#9c8f7a'
  };
  SUBS.pat = () => {
    const pa = patrimonioEm(curKey()),
      ser = serieLiquida(),
      tot = db.invest.reduce((s, i) => s + i.atual, 0),
      apl = db.invest.reduce((s, i) => s + i.aplicado, 0),
      aloc = {};
    db.invest.forEach(i => {
      aloc[i.tipo] = (aloc[i.tipo] || 0) + i.atual;
    });
    const alocL = Object.entries(aloc).sort((a, b) => b[1] - a[1]);
    const var12 = ser.length > 1 ? ser[ser.length - 1].v - ser[0].v : 0;
    return `<h3 style="margin-bottom:10px">Patrimônio e investimentos</h3>${hero('Patrimônio líquido', brl(pa.liq), ser.length > 1 ? `${var12 >= 0 ? '+' : '−'}${brl(Math.abs(var12))} desde ${mesAno(ser[0].key)}` : 'contas + investimentos − dívidas − faturas')}
    <div class="card"><h3>Evolução do patrimônio</h3>${linha(ser)}</div>
    <div class="card"><h3>Composição</h3><div class="lg"><div><i style="background:var(--olive-dark)"></i>Contas<em>${brl(pa.contas)}</em></div><div><i style="background:var(--gold)"></i>Investimentos<em>${brl(pa.inv)}</em></div><div><i style="background:var(--red)"></i>Dívidas<em>−${brl(pa.div)}</em></div><div><i style="background:var(--muted)"></i>Faturas fechadas<em>−${brl(pa.fat)}</em></div></div></div>
    <div class="card"><h3>Investimentos <small>${brl(tot)}${apl ? ` · ${tot >= apl ? '+' : ''}${((tot / apl - 1) * 100).toFixed(1).replace('.', ',')}%` : ''}</small></h3>
      ${alocL.length ? `<div class="alloc">${alocL.map(([t, v]) => `<i style="width:${(v / tot) * 100}%;background:${INV_COR[t] || '#999'}" title="${esc(t)}"></i>`).join('')}</div><div class="cal-leg" style="margin-bottom:6px">${alocL.map(([t, v]) => `<span><i class="dt" style="background:${INV_COR[t] || '#999'}"></i>${esc(t)} ${Math.round((v / tot) * 100)}%</span>`).join('')}</div>` : ''}
      ${
        db.invest
          .map(i => {
            const g = i.atual - i.aplicado;
            return `<div class="item" data-act="editinv" data-id="${i.id}"><div class="dot" style="background:${INV_COR[i.tipo] || '#999'}">${esc(i.nome.slice(0, 2))}</div><div class="mid"><b>${esc(i.nome)}</b><span>${esc(i.tipo)} · ${esc(i.inst || '')} · <b class="${g >= 0 ? 'pos' : 'neg'}">${g >= 0 ? '+' : ''}${i.aplicado ? ((g / i.aplicado) * 100).toFixed(1).replace('.', ',') : '0'}%</b></span></div><div class="val">${brl(i.atual)}</div></div>`;
          })
          .join('') ||
        '<div class="empty">Cadastre seus investimentos para acompanhar a evolução do patrimônio.</div>'
      }
      <button class="btn ghost" style="width:100%;margin-top:10px" data-act="newinv">Novo investimento</button></div>`;
  };
  function invSheet(id) {
    const i = id ? db.invest.find(x => x.id === id) : null;
    sheet(`<h3>${i ? 'Editar investimento' : 'Novo investimento'}<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="iv-n" placeholder="Ex.: Tesouro Selic" value="${i ? esc(i.nome) : ''}"></div>
    <div class="two"><div class="field"><label>Tipo</label><select id="iv-t">${opts(
      TIPOS_INV.map(x => [x, x]),
      i ? i.tipo : 'Renda fixa'
    )}</select></div><div class="field"><label>Instituição</label><input id="iv-i" value="${i ? esc(i.inst || '') : ''}"></div></div>
    <div class="two"><div class="field"><label>Total aplicado</label><input id="iv-a" inputmode="decimal" value="${i ? String(i.aplicado).replace('.', ',') : ''}"></div><div class="field"><label>Valor atual</label><input id="iv-v" inputmode="decimal" value="${i ? String(i.atual).replace('.', ',') : ''}"></div></div>
    <div class="two"><div class="field"><label>Rendimento estimado (% ao ano)</label><input id="iv-tx" inputmode="decimal" placeholder="Ex.: 10,5" value="${i && i.taxa ? String(i.taxa).replace('.', ',') : ''}"></div><div class="field"><label>&nbsp;</label><label class="chk"><input type="checkbox" id="iv-au" ${i && i.auto ? 'checked' : ''}> Atualizar o valor sozinho</label></div></div>
    <div class="small muted" style="margin:-4px 0 8px">Para renda fixa: o app faz o valor atual crescer dia a dia nessa taxa. Confira com o extrato da corretora de vez em quando.</div>
    ${i ? `<div class="xrow"><button class="btn ghost sm" data-act="aporteinv" data-id="${i.id}">Fazer aporte</button></div>` : ''}<div class="actions">${i ? '<button class="btn danger" id="iv-del">Excluir</button>' : ''}<button class="btn" id="iv-ok">Salvar</button></div>`);
    if (i)
      $('#iv-del').onclick = () => {
        db.invest = db.invest.filter(x => x.id !== i.id);
        save();
        closeSheet();
        render();
        toast('Investimento excluído');
      };
    $('#iv-ok').onclick = () => {
      const nome = $('#iv-n').value.trim(),
        a = num($('#iv-a').value),
        v = num($('#iv-v').value);
      if (!nome || !(v >= 0) || !(a >= 0)) return toast('Informe nome, valor aplicado e valor atual');
      const tx = num($('#iv-tx').value) || 0,
        o = {
          nome,
          tipo: $('#iv-t').value,
          inst: $('#iv-i').value.trim(),
          aplicado: a,
          atual: v,
          taxa: tx,
          auto: !!$('#iv-au').checked && tx > 0,
          ate: TODAY
        };
      const t = i || { id: 'i' + Date.now(), hist: [] };
      Object.assign(t, o);
      t.hist = (t.hist || []).filter(h => h.mes !== curKey());
      t.hist.push({ mes: curKey(), valor: v });
      t.hist.sort((x, y) => x.mes.localeCompare(y.mes));
      if (!i) db.invest.push(t);
      save();
      closeSheet();
      render();
      toast('Investimento salvo');
    };
  }
  function aporteInvSheet(id) {
    const i = db.invest.find(x => x.id === id);
    if (!i || !db.accounts.length) return;
    sheet(`<h3>Aporte em ${esc(i.nome)}<button data-act="close">×</button></h3><p class="muted small">O dinheiro sai da conta e passa a fazer parte do patrimônio. Aportes não contam como despesa.</p>
    <div class="field"><label>Valor</label><input class="amount" id="ap-v" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Conta de origem</label><select id="ap-c">${accOpts(db.accounts[0].id)}</select></div><div class="actions"><button class="btn" id="ap-ok">Aportar</button></div>`);
    $('#ap-ok').onclick = () => {
      const v = num($('#ap-v').value);
      if (!(v > 0)) return toast('Valor inválido');
      db.tx.push({
        id: 't' + Date.now(),
        data: TODAY,
        desc: 'Aplicação — ' + i.nome,
        valor: -v,
        cat: 'invest',
        conta: $('#ap-c').value,
        invest: i.id
      });
      i.aplicado += v;
      i.atual += v;
      i.hist = (i.hist || []).filter(h => h.mes !== curKey());
      i.hist.push({ mes: curKey(), valor: i.atual });
      save();
      closeSheet();
      render();
      toast('Aporte registrado');
    };
  }
  /** Rendimento automático: faz o valor atual crescer na taxa anual estimada desde a última atualização. */
  function rendeInvest() {
    let mudou = false;
    db.invest.forEach(i => {
      if (!i.auto || !(i.taxa > 0) || !i.atual) return;
      const dias = diffDays(i.ate || TODAY, TODAY);
      if (dias < 1) return;
      i.atual = Math.round(i.atual * Math.pow(1 + i.taxa / 100, dias / 365) * 100) / 100;
      i.ate = TODAY;
      i.hist = (i.hist || []).filter(h => h.mes !== curKey());
      i.hist.push({ mes: curKey(), valor: i.atual });
      i.hist.sort((x, y) => x.mes.localeCompare(y.mes));
      mudou = true;
    });
    if (mudou && !AS) {
      save();
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      rendeInvest();
      render();
    }
  });
  ACT.newinv = () => invSheet();
  ACT.editinv = (b, d) => invSheet(d.id);
  ACT.aporteinv = (b, d) => aporteInvSheet(d.id);
  WR.patrimonio = () => {
    const pa = patrimonioEm(curKey()),
      ser = serieLiquida();
    return card(
      'Patrimônio líquido',
      link('goto', 'data-to="pat"', 'detalhes'),
      `<div class="proj-big">${brl(pa.liq)}</div>${linha(ser, 90)}<div class="small muted">Contas ${brl(pa.contas)} · investimentos ${brl(pa.inv)} · dívidas −${brl(pa.div)}</div>`
    );
  };
  MORE.push([
    20,
    'goto',
    'data-to="pat"',
    'wallet',
    'Patrimônio e investimentos',
    'Evolução patrimonial e carteira'
  ]);

