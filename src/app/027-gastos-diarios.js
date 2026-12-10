  /* ---------- Gastos diários e projeção pelo ritmo ---------- */
  /* Pontual × dia a dia: o que você marca à mão vale para aquele lançamento; o app aprende por estabelecimento
     (mesma descrição, sem números) e aplica aos outros lançamentos parecidos, antigos e futuros. */
  const chaveDesc = d => {
    const k = Extrato.norm(String(d || ''))
      .replace(/\(\s*\d+\s*\/\s*\d+\s*\)/g, ' ')
      .replace(/[0-9]+/g, ' ')
      .replace(/[^a-z ]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(w => w.length > 1)
      .slice(0, 3)
      .join(' ');
    return k.length >= 3 ? k : '';
  };
  let _pt = { v: -1 };
  const pontSet = () => {
    if (_pt.v === ver) return _pt;
    const fl = new Map(),
      ap = {};
    const add = (id, desc, f) => {
      if (f === undefined) return;
      fl.set(id, !!f);
      const k = chaveDesc(desc);
      if (!k) return;
      const o = (ap[k] = ap[k] || { p: 0, d: 0, ids: [] });
      o[f ? 'p' : 'd']++;
      o.ids.push(id);
    };
    db.tx.forEach(t => add(t.id, t.desc, t.pontual));
    db.compras.forEach(c => add(c.id, c.desc, c.pontual));
    return (_pt = { v: ver, fl, ap });
  };
  /* 'pont' (marcado), 'pont-ap' (aprendido), 'dia' (entra na média) */
  const estadoDia = (t, ps) => {
    const id = t.cid || t.id;
    if (ps.fl.has(id)) return ps.fl.get(id) ? 'pont' : 'dia';
    const a = ps.ap[chaveDesc(t.desc)];
    return a && a.p > a.d ? 'pont-ap' : 'dia';
  };
  /* despesa do dia a dia: sai do orçamento variável, não é conta fixa, parcela, anuidade nem lançamento pontual */
  const saiDia = (t, ps) => {
    if (!isFlux(t) || t.sintetico || ehFixo(t) || estadoDia(t, ps) !== 'dia') return 0;
    const v = eff(t);
    return t.estorno || v < 0 ? -v : 0;
  };
  const canalDe = t => {
    if (t.cartao) return 'k';
    const a = accOf(t.conta);
    return a && a.tipo === 'beneficio' ? 'v' : 'c';
  };
  function ritmoDados() {
    const y = today.getFullYear(),
      m = today.getMonth(),
      key = ymKey(y, m),
      d = today.getDate(),
      n = dim(y, m),
      ps = pontSet(),
      all = allTx().filter(t => t.data <= TODAY && inScopeRitmo(t));
    /* janela móvel: os últimos 30 dias (ou o histórico que existir), sem depender do mês fechar */
    const fd0 = firstDate(),
      lim30 = keyAddDays(TODAY, -29),
      W0 = fd0 && fd0 !== '9999-99-99' && fd0 > lim30 ? fd0 : lim30,
      n30 = diffDays(W0, TODAY) + 1,
      dias = Array.from({ length: n30 }, (_, i) => ({ c: 0, k: 0, v: 0, data: keyAddDays(W0, i) }));
    let fixos = 0,
      pont = 0;
    const var1 = [];
    all
      .filter(t => t.data >= W0)
      .forEach(t => {
        if (!isFlux(t)) return;
        const v = eff(t),
          out = t.estorno || v < 0 ? -v : 0;
        if (!out) return;
        const dia = diffDays(W0, t.data),
          x = saiDia(t, ps);
        if (!x) {
          if (!t.sintetico && !ehFixo(t) && estadoDia(t, ps) !== 'dia') pont += out;
          else fixos += out;
          return;
        }
        dias[dia][canalDe(t)] += x;
        var1.push({ t, x });
      });
    const somaC = dias.reduce((a, b) => a + b.c, 0),
      somaK = dias.reduce((a, b) => a + b.k, 0),
      somaV = dias.reduce((a, b) => a + b.v, 0);
    /* os 30 dias anteriores, para comparar o ritmo */
    const pIni = keyAddDays(TODAY, -59),
      pFim = keyAddDays(TODAY, -30);
    let somaP = 0;
    if (fd0 && fd0 !== '9999-99-99' && fd0 <= pFim)
      allTx()
        .filter(t => t.data >= pIni && t.data <= pFim && inScopeRitmo(t))
        .forEach(t => (somaP += saiDia(t, ps)));
    const mediaP = somaP / 30,
      tot3 = somaC + somaK + somaV,
      media = tot3 / n30,
      fCartao = tot3 ? somaK / tot3 : 0,
      fVale = tot3 ? somaV / tot3 : 0,
      mediaConta = media * (1 - fCartao - fVale),
      mediaCartao = media * fCartao,
      mediaVale = media * fVale,
      rest = n - d,
      pj = projecao(0);
    /* volatilidade: total gasto em cada bloco de 7 dias (da semana mais recente para trás) */
    const semanas = [];
    for (let b = 0; (b + 1) * 7 <= n30; b++) {
      let t = 0;
      for (let i = 0; i < 7; i++) {
        const x = dias[n30 - 1 - b * 7 - i];
        t += x.c + x.k + x.v;
      }
      semanas.unshift(t);
    }
    const wm = semanas.length ? semanas.reduce((a, b) => a + b, 0) / semanas.length : 0,
      sd = semanas.length >= 2 ? Math.sqrt(semanas.reduce((a, b) => a + (b - wm) ** 2, 0) / (semanas.length - 1)) : 0,
      cv = wm > 0 ? sd / wm : 0,
      sdConta = sd * (1 - fCartao - fVale),
      sigma = sdConta * Math.sqrt(Math.max(0, rest) / 7);
    /* padrão semanal: gasto médio de cada dia da semana nas últimas 8 semanas (precisa de 3 semanas de histórico) */
    const ini = (() => {
        const lim = keyAddDays(TODAY, -55),
          fd = firstDate();
        return fd && fd > lim ? fd : lim;
      })(),
      janela = diffDays(ini, TODAY) + 1,
      sdow = Array(7).fill(0),
      ndow = Array(7).fill(0);
    if (janela >= 21) {
      const porDia = {};
      allTx().forEach(t => {
        if (t.data >= ini && t.data <= TODAY && inScopeRitmo(t)) porDia[t.data] = (porDia[t.data] || 0) + saiDia(t, ps);
      });
      for (let i = 0; i < janela; i++) {
        const dt = keyAddDays(ini, i),
          w = new Date(dt + 'T12:00:00').getDay();
        sdow[w] += porDia[dt] || 0;
        ndow[w]++;
      }
    }
    const mdow = sdow.map((v, i) => (ndow[i] ? v / ndow[i] : 0)),
      gmed = mdow.reduce((a, b) => a + b, 0) / 7,
      fator = mdow.map(v => (gmed > 0 && janela >= 21 ? v / gmed : 1)),
      padrao = janela >= 21 && gmed > 0;
    let somaF = 0;
    for (let i = 1; i <= rest; i++) somaF += fator[new Date(iso(y, m, d + i) + 'T12:00:00').getDay()];
    const varConta = mediaConta * somaF,
      fim = pj.projetado - varConta,
      fimLo = fim - sigma,
      fimHi = fim + sigma;
    /* próximos meses: saldo do fim de cada mês, com o gasto médio nos dias que faltam */
    const meses = [1, 2, 3].map(h => {
      const k = keyAdd(key, h),
        pp = projecao(h),
        dd = Array.from({ length: h }, (_, j) => dim(keyParts(keyAdd(key, j + 1)).y, keyParts(keyAdd(key, j + 1)).m)).reduce((a, b) => a + b, 0),
        dm = dim(keyParts(k).y, keyParts(k).m),
        v = mediaConta * somaF + mediaCartao * rest + (mediaConta + mediaCartao) * dd - mediaCartao * dm;
      const fm = pp.projetado - v,
        sg = sd * Math.sqrt(Math.max(0, rest + dd) / 7);
      return { k, fim: fm, lo: fm - sg, hi: fm + sg, comp: pp.saidas + pp.faturas, ent: pp.entradas };
    });
    return { padrao, mdow, fator, meses, key, d, n, dias, n30, W0, semanas, wm, sd, cv, sdConta, sigma, fimLo, fimHi, somaC, somaK, somaV, media, mediaConta, mediaCartao, mediaVale, mediaP, fixos, pont, rest, pj, varConta, fim, var1 };
  }
  const inScopeRitmo = t => !(meiOn() && empOf(t));
  /* saldo dia a dia até o fim do mês: contas a vencer + gasto médio (com o padrão da semana) */
  function ritmoSerie(R) {
    const ids = contasLiquidas().map(a => a.id),
      y = today.getFullYear(),
      m = today.getMonth(),
      fimMes = iso(y, m, R.n),
      ev = {};
    compromissos(0)
      .filter(o => ids.includes(o.conta) && o.data <= fimMes)
      .forEach(o => {
        const k = o.data < TODAY ? TODAY : o.data;
        ev[k] = (ev[k] || 0) + (o.tipo === 'in' ? o.valor : -o.valor);
      });
    let b = R.pj.liquido;
    const serie = [b],
      lo = [b],
      hi = [b];
    let crit = null;
    for (let i = 0; i <= R.rest; i++) {
      const dt = iso(y, m, R.d + i);
      b += ev[dt] || 0;
      if (i > 0) b -= R.mediaConta * R.fator[new Date(dt + 'T12:00:00').getDay()];
      serie.push(b);
      const sg = (R.sdConta / Math.sqrt(7)) * Math.sqrt(i);
      lo.push(b - sg);
      hi.push(b + sg);
      if (b < 0 && !crit) crit = dt;
    }
    return { serie, lo, hi, crit };
  }
  function sparkBand(vals, lo, hi) {
    const W = 320,
      H = 78,
      mn = Math.min(...lo, ...vals),
      mx = Math.max(...hi, ...vals),
      rg = mx - mn || 1,
      X = i => (i / (vals.length - 1)) * W,
      Y = v => 6 + (H - 12) - ((v - mn) / rg) * (H - 12),
      ln = vals.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' '),
      bd = hi.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ') + ' ' + lo.map((v, i) => 'L' + X(lo.length - 1 - i).toFixed(1) + ' ' + Y(lo[lo.length - 1 - i]).toFixed(1)).join(' ') + ' Z',
      zero = mn < 0 && mx > 0 ? Y(0) : null;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="stroke:none">${zero !== null ? `<line x1="0" x2="${W}" y1="${zero}" y2="${zero}" stroke="#fff" stroke-width="1" stroke-dasharray="3 4" opacity=".5"/>` : ''}<path d="${bd}" fill="#fff" opacity=".2"/><path d="${ln}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(vals.length - 1)}" cy="${Y(vals[vals.length - 1])}" r="3.5" fill="#fff"/></svg>`;
  }
  function ritmoHero() {
    if (!db.accounts.length) return '';
    const R = ritmoDados(),
      { serie, lo, hi, crit } = ritmoSerie(R),
      neg = R.fim < 0;
    const varP = R.mediaP ? ((R.media - R.mediaP) / R.mediaP) * 100 : null;
    return plHero(
      'Fim do mês · pelo seu ritmo de gastos',
      brl(R.fim),
      `Gasto médio de <b>${brl(R.media)}</b> por dia, sem contar contas fixas e parcelas${R.mediaCartao > 0.5 || R.mediaVale > 0.5 ? ` (${brl(R.mediaConta)} sai da conta${R.mediaVale > 0.5 ? `, ${brl(R.mediaVale)} do vale` : ''}${R.mediaCartao > 0.5 ? ', o resto vai para o cartão' : ''})` : ''}, mais as contas a vencer.${crit ? ` O saldo fica negativo a partir de <b>${fmtD(crit)}</b>.` : ''}${R.sigma > 1 ? ` Faixa provável: <b>${brl(R.fimLo)}</b> a <b>${brl(R.fimHi)}</b>, porque suas semanas variam.` : ''}${varP !== null && Math.abs(varP) >= 5 ? ` Ritmo ${Math.abs(Math.round(varP))}% ${varP > 0 ? 'acima' : 'abaixo'} dos 30 dias anteriores.` : ''}`,
      neg ? 'over' : R.fim < R.pj.liquido * 0.15 ? 'warn' : 'ok',
      `<div class="plspark">${R.sigma > 1 ? sparkBand(serie, lo, hi) : spark(serie)}</div><div class="plver" data-act="goto" data-to="ritmo" role="button">Gastos diários e como chegamos aqui ›</div>`
    );
  }
  SUBS.ritmo = () => {
    if (!db.accounts.length) return '<div class="empty">Cadastre uma conta para ver seus gastos diários.</div>';
    const R = ritmoDados(),
      { pj } = R,
      neg = R.fim < 0,
      cen = pct => pj.projetado - R.varConta * (1 - pct);
    /* gráfico diário: últimos 30 dias + dias que faltam até o fim do mês */
    const W = 320,
      H = 90,
      OFF = 6,
      N = R.n30 + R.rest,
      mx = Math.max(R.media * 2, ...R.dias.map(x => x.c + x.k + x.v), 1),
      bw = (W / N) * 0.62,
      hh = v => (v / mx) * H,
      bars = R.dias
        .map((x, i) => {
          const cx = (W / N) * (i + 0.5),
            hc = hh(x.c),
            hk = hh(x.k),
            hv = hh(x.v);
          return `<rect x="${cx - bw / 2}" y="${OFF + H - hc - hk - hv}" width="${bw}" height="${hv}" rx="1.5" fill="#6a5bcd"/><rect x="${cx - bw / 2}" y="${OFF + H - hc - hk}" width="${bw}" height="${hk}" rx="1.5" fill="var(--gold)"/><rect x="${cx - bw / 2}" y="${OFF + H - hc}" width="${bw}" height="${hc}" rx="1.5" fill="var(--olive-dark)"/>`;
        })
        .join(''),
      ym0 = OFF + H - hh(R.media),
      yHi = OFF + H - hh(R.media + R.sd / 7),
      yLo = OFF + H - hh(Math.max(0, R.media - R.sd / 7)),
      xF = (W / N) * R.n30,
      fut = R.rest
        ? `<rect x="${xF}" y="${yHi}" width="${W - xF}" height="${Math.max(2, yLo - yHi)}" fill="rgba(14,124,134,.16)"/><text x="${xF + (W - xF) / 2}" y="${OFF + 10}" text-anchor="middle" style="fill:var(--muted);font-size:9px">projeção</text>`
        : '',
      svg = `<svg viewBox="0 0 ${W} ${OFF + H + 16}" width="100%" style="stroke:none">${fut}${bars}<line x1="0" x2="${W}" y1="${ym0}" y2="${ym0}" stroke="var(--red)" stroke-width="1" stroke-dasharray="4 4" opacity=".7"/><text x="2" y="${ym0 - 3}" style="fill:var(--red);font-size:8.5px">média ${brl(R.media)}/dia</text><text x="0" y="${OFF + H + 12}" style="fill:var(--muted);font-size:9px">${fmtD(R.dias[0].data)}</text><text x="${xF}" y="${OFF + H + 12}" text-anchor="middle" style="fill:var(--muted);font-size:9px">hoje</text><text x="${W}" y="${OFF + H + 12}" text-anchor="end" style="fill:var(--muted);font-size:9px">${fmtD(iso(today.getFullYear(), today.getMonth(), R.n))}</text></svg>`;
    const top = R.dias
        .map((x, i) => ({ i, v: x.c + x.k + x.v, data: x.data }))
        .sort((a, b) => b.v - a.v)
        .slice(0, 3),
      maiores = R.var1.slice().sort((a, b) => b.x - a.x).slice(0, 5),
      varP = R.mediaP ? ((R.media - R.mediaP) / R.mediaP) * 100 : null;
    const lin = (n, v, cls) => `<div class="mcr"><span>${n}</span><b class="${cls || ''}">${v}</b></div>`;
    return `${plHero(
      `Saldo previsto em ${MESES[today.getMonth()]}`,
      brl(R.fim),
      neg
        ? pj.projetado < 0
          ? `Mesmo sem nenhum gasto a mais, as contas e faturas a vencer (<b>${brl(pj.saidas + pj.faturas)}</b>) superam o seu saldo e as entradas previstas. Antecipe uma entrada ou mova dinheiro de uma reserva.`
          : `No ritmo de <b>${brl(R.mediaConta)}</b> por dia saindo da conta, o mês fecha no vermelho. Para fechar no zero, esse gasto teria de cair para cerca de <b>${brl(Math.max(0, pj.projetado / Math.max(1, R.rest)))}</b> por dia.`
        : `Mantendo cerca de <b>${brl(R.mediaConta)}</b> por dia saindo da conta nos ${R.rest} dias restantes, mais as contas que vão vencer, você termina o mês com este saldo.`,
      neg ? 'over' : R.fim < pj.liquido * 0.15 ? 'warn' : 'ok',
      R.sigma > 1 ? `<div class="plh-f" style="margin-top:12px"><span>Faixa provável</span><span><b>${brl(R.fimLo)}</b> a <b>${brl(R.fimHi)}</b></span></div>` : ''
    )}
    ${R.n30 < 21 ? `<div class="card alerts"><div class="alert warn" style="cursor:default"><i></i><span><b>Estimativa com pouco histórico:</b> o cálculo usa só ${R.n30} dia${R.n30 === 1 ? '' : 's'} de lançamentos. Ele fica mais confiável com 3 a 4 semanas de uso.</span></div></div>` : ''}
    <button class="btn ghost" style="width:100%;margin-bottom:10px" data-act="goto" data-to="saldia">Ver o saldo dia a dia</button>
    <div class="card"><h3>Como chegamos nesse número</h3>
      ${lin('Saldo hoje (dia a dia)', brl(pj.liquido))}
      ${lin('+ Entradas previstas', brl(pj.entradas), 'pos')}
      ${lin('− Contas e parcelas a vencer', '−' + brl(pj.saidas))}
      ${lin('− Faturas de cartão a vencer', '−' + brl(pj.faturas))}
      ${lin(`− Gastos do dia a dia (${R.rest} dias${R.padrao ? ', pelo padrão da semana' : ''} × ${brl(R.mediaConta)})`, '−' + brl(R.varConta))}
      <div class="mcr" style="border-top:2px solid rgba(128,128,128,.3)"><span><b>Saldo no fim do mês</b></span><b class="${neg ? 'neg' : 'pos'}">${brl(R.fim)}</b></div>
      ${R.sigma > 1 ? `<div class="mcr"><span>Faixa provável</span><b style="font-size:.85rem">${brl(R.fimLo)} a ${brl(R.fimHi)}</b></div>` : ''}
      ${R.mediaCartao > 0.5 ? `<div class="small muted" style="margin-top:8px">${brl(R.mediaCartao)} por dia vai para o cartão: não sai da conta agora, entra nas próximas faturas.</div>` : ''}
      ${R.mediaVale > 0.5 ? `<div class="small muted" style="margin-top:6px">${brl(R.mediaVale)} por dia sai do vale alimentação/refeição. Entra na média de gastos, mas não reduz o saldo da conta: acompanhe o vale no Painel.</div>` : ''}
    </div>
    <div class="card"><h3>Gastos por dia <small>últimos ${R.n30} dias</small></h3>${svg}
      <div class="small muted" style="display:flex;gap:14px;margin-top:2px"><span><span style="color:var(--olive-dark)">●</span> Conta</span><span><span style="color:var(--gold)">●</span> Cartão</span>${R.somaV > 0 ? '<span><span style="color:#6a5bcd">●</span> Vale</span>' : ''}</div>
      <div class="tiles" style="margin-top:10px"><div><span>Média por dia</span><b>${brl(R.media)}</b></div><div><span>30 dias antes</span><b>${R.mediaP ? brl(R.mediaP) : '—'}</b></div><div><span>Total em ${R.n30} dias</span><b>${brl(R.somaC + R.somaK + R.somaV)}</b></div></div>
      ${varP !== null && Math.abs(varP) >= 5 ? `<div class="small" style="margin-top:8px">Seu ritmo está <b class="${varP > 0 ? 'neg' : 'pos'}">${Math.abs(Math.round(varP))}% ${varP > 0 ? 'acima' : 'abaixo'}</b> dos 30 dias anteriores.</div>` : ''}
      ${top.length && top[0].v > 0 ? `<div class="small muted" style="margin-top:6px">Dias mais caros: ${top.filter(x => x.v > 0).map(x => `<b>${fmtD(x.data)}</b> (${brl(x.v)})`).join(' · ')}</div>` : ''}
    </div>
    ${R.semanas.length >= 2 ? (() => {
      const mxs = Math.max(...R.semanas, R.wm * 1.4, 1),
        mi = Math.min(...R.semanas),
        ma = Math.max(...R.semanas),
        cvp = Math.round(R.cv * 100);
      return `<div class="card"><h3>Volatilidade das semanas <small>últimos ${R.semanas.length * 7} dias</small></h3><div class="wk" style="height:120px;position:relative">${R.semanas.map((v, i) => `<div class="wkc"><b>${brl(v).replace('R$ ', '')}</b><i style="height:${Math.max(3, (v / mxs) * 74)}px" class="${v === ma ? 'hi' : ''}"></i><span>${i === R.semanas.length - 1 ? 'Esta' : i === R.semanas.length - 2 ? 'Anterior' : '−' + (R.semanas.length - 1 - i) + ' sem'}</span></div>`).join('')}</div>
      <div class="tiles" style="margin-top:10px"><div><span>Semana típica</span><b>${brl(R.wm)}</b></div><div><span>Menor</span><b>${brl(mi)}</b></div><div><span>Maior</span><b>${brl(ma)}</b></div></div>
      <div class="small" style="margin-top:8px">Suas semanas variam cerca de <b>±${cvp}%</b> em torno da média. ${cvp >= 40 ? 'É um gasto bem irregular: o saldo final pode se afastar bastante da projeção central.' : cvp >= 20 ? 'Há semanas mais pesadas que outras, e a faixa provável leva isso em conta.' : 'Seu gasto é bem regular, então a projeção tende a ser confiável.'}${R.sigma > 1 ? ` Para os ${R.rest} dias que faltam, isso dá uma faixa de <b>${brl(R.fimLo)}</b> a <b>${brl(R.fimHi)}</b> no fim do mês.` : ''}</div></div>`;
    })() : ''}
    ${R.padrao ? (() => {
      const nm = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
        mxw = Math.max(...R.mdow, 1),
        fds = (R.mdow[0] + R.mdow[6]) / 2,
        util = (R.mdow[1] + R.mdow[2] + R.mdow[3] + R.mdow[4] + R.mdow[5]) / 5,
        pc = util > 0 ? Math.round(((fds - util) / util) * 100) : 0,
        cara = R.mdow.indexOf(Math.max(...R.mdow));
      return `<div class="card"><h3>Seu padrão na semana <small>últimas 8 semanas</small></h3><div class="wk">${R.mdow.map((v, i) => `<div class="wkc"><b>${v >= 1 ? Math.round(v) : 0}</b><i style="height:${Math.max(3, (v / mxw) * 70)}px" class="${i === cara ? 'hi' : ''}"></i><span>${nm[i]}</span></div>`).join('')}</div><div class="small" style="margin-top:8px">${Math.abs(pc) >= 10 ? `Nos fins de semana você gasta <b class="${pc > 0 ? 'neg' : 'pos'}">${Math.abs(pc)}% ${pc > 0 ? 'a mais' : 'a menos'}</b> que nos dias úteis. ` : 'Seus gastos são parecidos ao longo da semana. '}A projeção já considera isso nos dias que faltam. O dia mais caro costuma ser <b>${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][cara]}</b>.</div></div>`;
    })() : ''}
    <div class="card"><h3>Próximos meses <small>estimativa</small></h3>${R.meses.map(x => `<div class="mcr"><span>Fim de ${MESES[keyParts(x.k).m]}<em class="muted">${brl(x.comp)} em contas e faturas a vencer até lá</em>${R.sd > 1 ? `<em class="muted">faixa provável: ${brl(x.lo)} a ${brl(x.hi)}</em>` : ''}</span><b class="${x.fim < 0 ? 'neg' : 'pos'}">${brl(x.fim)}</b></div>`).join('')}<div class="small muted" style="margin-top:8px">Considera as contas fixas, parcelas e faturas já conhecidas, as entradas recorrentes e o seu gasto médio diário.${R.meses.some(x => x.fim < 0) ? ' Em algum mês o saldo fica negativo: vale ajustar gastos ou entradas antes.' : ''}</div></div>
    <div class="card"><h3>E se eu gastar menos?</h3>
      ${[[0, 'Manter o ritmo'], [0.2, 'Gastar 20% menos'], [0.3, 'Gastar 30% menos']].map(([p, n]) => `<div class="mcr"><span>${n}${p ? `<em class="muted">${brl(R.mediaConta * (1 - p))} por dia</em>` : ''}${R.sigma > 1 ? `<em class="muted">faixa: ${brl(cen(p) - R.sigma * (1 - p))} a ${brl(cen(p) + R.sigma * (1 - p))}</em>` : ''}</span><b class="${cen(p) < 0 ? 'neg' : 'pos'}">${brl(cen(p))}</b></div>`).join('')}
    </div>
    ${ritmoClassifica(R)}`;
  };
  let ritmoPer = 0,
    ritmoMais = false;
  ACT.ritper = (b, d) => {
    ritmoPer = +d.v;
    ritmoMais = false;
  };
  ACT.ritmais = () => {
    ritmoMais = !ritmoMais;
  };
  /* lista de gastos para o usuário dizer o que é pontual e o que é do dia a dia (até 90 dias atrás) */
  function ritmoClassifica(R) {
    const ps = pontSet(),
      fim = keyAddDays(TODAY, -30 * ritmoPer),
      ini = keyAddDays(TODAY, -30 * ritmoPer - 29),
      cand = allTx()
        .filter(t => t.data >= ini && t.data <= fim && isFlux(t) && !t.sintetico && !ehFixo(t) && inScopeRitmo(t))
        .map(t => {
          const v = eff(t),
            x = t.estorno || v < 0 ? -v : 0;
          return { t, x, st: estadoDia(t, ps) };
        })
        .filter(o => o.x > 0)
        .sort((a, b) => b.x - a.x),
      lim = ritmoMais ? 40 : 6,
      lista = cand.slice(0, lim);
    const tag = st =>
      st === 'pont' ? '<b class="rtag p">Pontual</b>' : st === 'pont-ap' ? '<b class="rtag p">Pontual · aprendido</b>' : '<b class="rtag">Entra na média</b>';
    const row = ({ t, x, st }) =>
      `<div class="rtx"><div class="mid"><b>${esc(t.desc)}</b><span>${fmtD(t.data)} · ${esc(catOf(t.cat).nome)} · ${tag(st)}</span></div><div class="rv">${brl(x)}${
        st === 'dia'
          ? `<button class="btn ghost sm" data-act="pontual" data-v="p" data-id="${esc(t.cid || t.id)}">Pontual</button>`
          : `<button class="btn ghost sm" data-act="pontual" data-v="d" data-id="${esc(t.cid || t.id)}">É do dia a dia</button>`
      }</div></div>`;
    /* sugestões: gastos muito acima do seu padrão (Tukey: acima de Q3 + 1,5 × IQR), ainda sem decisão sua */
    const base90 = allTx()
        .filter(t => t.data >= keyAddDays(TODAY, -89) && t.data <= TODAY && isFlux(t) && !t.sintetico && !ehFixo(t) && inScopeRitmo(t))
        .map(t => {
          const v = eff(t);
          return { t, x: t.estorno || v < 0 ? -v : 0 };
        })
        .filter(o => o.x > 0 && estadoDia(o.t, ps) === 'dia'),
      vals = base90.map(o => o.x).sort((a, b) => a - b),
      q = f => (vals.length ? vals[Math.min(vals.length - 1, Math.floor(f * (vals.length - 1)))] : 0),
      corte = vals.length >= 8 ? Math.max(150, q(0.75) + 1.5 * (q(0.75) - q(0.25))) : Infinity,
      sug = base90
        .filter(o => o.x >= corte && !ps.fl.has(o.t.cid || o.t.id))
        .sort((a, b) => b.x - a.x)
        .slice(0, 3);
    const sugHtml = sug.length
      ? `<div class="card sugp"><h3>Parece pontual? <small>sugestão</small></h3><p class="small muted" style="margin:0 0 6px">Estes gastos estão bem acima do seu padrão (acima de ${brl(corte)}). Se foram únicos, tire-os da média; se são normais, o app deixa de sugerir.</p>${sug
          .map(
            ({ t, x }) =>
              `<div class="rtx"><div class="mid"><b>${esc(t.desc)}</b><span>${fmtD(t.data)} · ${esc(catOf(t.cat).nome)}</span></div><div class="rv">${brl(x)}<span class="rbt"><button class="btn sm" data-act="pontual" data-v="p" data-id="${esc(t.cid || t.id)}">Pontual</button><button class="btn ghost sm" data-act="pontual" data-v="d" data-id="${esc(t.cid || t.id)}">Normal</button></span></div></div>`
          )
          .join('')}</div>`
      : '';
    const ap = Object.entries(ps.ap)
      .filter(([, o]) => o.p > o.d)
      .sort((a, b) => b[1].p - a[1].p);
    const per = ['Últimos 30 dias', '31 a 60 dias', '61 a 90 dias'];
    return `${sugHtml}<div class="card"><h3>O que entra na média <small>você ensina o app</small></h3>
      <p class="small muted" style="margin:0 0 8px">Só entra na média o gasto do dia a dia. Contas fixas e parcelas já estão em "contas a vencer". Marque o que foi pontual (IPVA, viagem, uma compra grande): o app <b>aprende</b> e passa a tratar da mesma forma os lançamentos parecidos, antigos e futuros. Nos últimos ${R.n30} dias ficaram de fora ${brl(R.fixos)} em contas fixas e parcelas${R.pont ? ` e ${brl(R.pont)} em pontuais` : ''}.</p>
      <div class="chips" style="margin:6px 0 4px;flex-wrap:wrap">${per.map((n, i) => `<button class="chip ${ritmoPer === i ? 'on' : ''}" data-act="ritper" data-v="${i}">${n}</button>`).join('')}</div>
      ${lista.map(row).join('') || '<div class="empty">Nenhum gasto do dia a dia neste período.</div>'}
      ${cand.length > 6 ? `<button class="btn ghost sm" style="width:100%;margin-top:8px" data-act="ritmais">${ritmoMais ? 'Ver menos' : `Ver todos (${Math.min(cand.length, 40)}${cand.length > 40 ? ' maiores' : ''})`}</button>` : ''}
    </div>
    ${ap.length ? `<div class="card"><h3>O que o app aprendeu <small>${ap.length}</small></h3><p class="small muted" style="margin:0 0 6px">Estes estabelecimentos ficam fora da média. Toque em Esquecer para voltar ao normal.</p>${ap.map(([k, o]) => `<div class="rtx"><div class="mid"><b style="text-transform:capitalize">${esc(k)}</b><span>${o.p} lançamento${o.p > 1 ? 's' : ''} marcado${o.p > 1 ? 's' : ''} como pontual</span></div><div class="rv"><button class="btn ghost sm" data-act="pontesq" data-k="${esc(k)}">Esquecer</button></div></div>`).join('')}</div>` : ''}`;
  }
  ACT.pontesq = (b, d) => {
    const k = d.k;
    [...db.tx, ...db.compras].forEach(t => {
      if (chaveDesc(t.desc) === k) delete t.pontual;
    });
    save();
    toast('Esquecido: voltou a entrar na média');
  };
  ACT.pontual = (b, d) => {
    const t = db.tx.find(x => x.id === d.id) || db.compras.find(x => x.id === d.id);
    if (!t) return;
    t.pontual = d.v === 'p';
    save();
    const k = chaveDesc(t.desc),
      n = k ? [...db.tx, ...db.compras].filter(x => x.id !== t.id && chaveDesc(x.desc) === k).length : 0;
    toast(
      d.v === 'p'
        ? `Pontual. ${k && n ? `Aprendi: "${k}" fica fora da média (${n} outro${n > 1 ? 's' : ''} parecido${n > 1 ? 's' : ''}).` : 'Fora da média do dia a dia.'}`
        : 'Entra na média do dia a dia.'
    );
  };
  SUBS.gastos = () => {
    const key = ymKey(ym.y, ym.m),
      pk = keyAdd(key, -1),
      base = scope().filter(isFlux);
    /* lançamentos reais do mês + (opcional) previstos: parcelas de dívida e contas recorrentes ainda não pagas */
    const prevDe = k =>
      occsValidas(k)
        .filter(o => !o.real)
        .map(occPseudo)
        .filter(t => t.valor < 0 && inScope(t));
    const mes = (k, comPrev) => {
      const real = base.filter(t => t.data.slice(0, 7) === k);
      return comPrev ? real.concat(prevDe(k)) : real;
    };
    const l = mes(key, gdPrev),
      lp = mes(pk, gdPrev),
      gp = gastosPorCat(l),
      gq = gastosPorCat(lp);
    const soma = o => Object.values(o).reduce((s, v) => s + (v > 0 ? v : 0), 0),
      tot = soma(gp),
      totp = soma(gq),
      nPrev = prevDe(key).length;
    const nav = `<div class="gd-nav"><button class="iconbtn" data-act="mprev" aria-label="Mês anterior">${ICON.left}</button><b>${MESES[ym.m]} ${ym.y}</b><button class="iconbtn" data-act="mnext" aria-label="Próximo mês" style="transform:scaleX(-1)">${ICON.left}</button></div>`;
    const seg = `<div class="seg" style="margin-bottom:12px">${[
      ['1', 'Realizado + previsto'],
      ['0', 'Só realizado']
    ]
      .map(
        ([k, n]) =>
          `<button class="${(gdPrev ? '1' : '0') === k ? 'on' : ''}" data-act="gdprev" data-v="${k}">${n}</button>`
      )
      .join('')}</div>`;
    const cab = `<h3 style="margin-bottom:6px">Gastos por categoria</h3>${nav}${seg}`;
    if (!tot)
      return `${cab}<div class="card"><div class="empty">Sem despesas neste mês${gdPrev ? '' : nPrev ? `. Há ${nPrev} conta${nPrev > 1 ? 's' : ''} prevista${nPrev > 1 ? 's' : ''}: toque em “Realizado + previsto”` : ''}.</div></div>`;
    const pct = v => ((v / tot) * 100 < 1 ? '<1%' : Math.round((v / tot) * 100) + '%');
    const delta = (v, p) => {
      if (!totp) return '';
      if (!p) return v ? '<span class="gd-d">novo no mês</span>' : '';
      const d = v - p,
        r = Math.round((d / p) * 100);
      return `<span class="gd-d ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${Math.abs(r)}% vs ${MESES[addM(ym.y, ym.m, -1).m].slice(0, 3)}</span>`;
    };
    const grupos = {};
    Object.entries(gp)
      .filter(x => x[1] > 0.004)
      .forEach(([id, v]) => {
        const c = CATS.find(x => x.id === id) || catOf(id),
          g = c.mei ? 'MEI' : c.g || grupoBase(c.id);
        grupos[g] = grupos[g] || { g, v: 0, p: 0, l: [] };
        grupos[g].v += v;
        grupos[g].p += gq[id] || 0;
        grupos[g].l.push([id, v]);
      });
    Object.entries(gq).forEach(([id, v]) => {
      if (gp[id] > 0.004 || !(v > 0)) return;
      const c = CATS.find(x => x.id === id) || catOf(id),
        g = c.mei ? 'MEI' : c.g || grupoBase(c.id);
      if (grupos[g]) grupos[g].p += v;
    });
    const gs = Object.values(grupos).sort((a, b) => b.v - a.v),
      maior = gs[0],
      nTx = l.filter(t => t.valor < 0 || t.estorno).length;
    gs.forEach(gr => {
      gr.l.sort((a, b) => b[1] - a[1]);
      gr.cor = catOf(gr.l[0][0]).cor;
    });
    /* gráfico 1: rosca por categoria-mãe */
    const rosca = `<div class="card"><h3 style="font-size:1rem;margin-bottom:8px">Distribuição por categoria</h3><div class="dg-wrap">${donutG(
      gs.map(g => [g.cor, g.v]),
      tot
    )}</div><div class="dg-leg">${gs.map(g => `<div><i style="background:${g.cor}"></i>${esc(g.g)}<em>${pct(g.v)}</em></div>`).join('')}</div></div>`;
    /* gráfico 2: evolução dos últimos 6 meses (realizado + previsto) */
    const ks = Array.from({ length: 6 }, (_, i) => keyAdd(key, i - 5)),
      ser = ks.map(k => {
        const r = soma(gastosPorCat(mes(k, false))),
          t = gdPrev ? soma(gastosPorCat(mes(k, true))) : r;
        return { k, r, p: Math.max(0, t - r) };
      });
    const mxv = Math.max(...ser.map(x => x.r + x.p), 1),
      H = 100,
      slot = 320 / 6,
      bw = 30;
    const evo = `<div class="card"><h3 style="font-size:1rem;margin-bottom:4px">Evolução dos gastos</h3><svg viewBox="0 0 320 146" width="100%" style="stroke:none">${ser
      .map((x, i) => {
        const cx = slot * (i + 0.5),
          hr = (x.r / mxv) * H,
          hp = (x.p / mxv) * H,
          sel = x.k === key,
          yb = 118;
        return `<g data-act="gdmes" data-k="${x.k}" style="cursor:pointer"><rect x="${cx - slot / 2}" y="0" width="${slot}" height="146" fill="transparent"/><rect x="${cx - bw / 2}" y="${yb - hr}" width="${bw}" height="${Math.max(hr, x.r ? 2 : 0)}" rx="5" style="fill:var(--olive-dark);opacity:${sel ? 1 : 0.35}"/>${x.p ? `<rect x="${cx - bw / 2}" y="${yb - hr - hp}" width="${bw}" height="${hp}" rx="5" style="fill:var(--gold);opacity:${sel ? 0.85 : 0.35}"/>` : ''}<text x="${cx}" y="${yb - hr - hp - 5}" text-anchor="middle" style="fill:var(--${sel ? 'heading' : 'muted'});font:${sel ? 600 : 400} 10px Inter">${x.r + x.p ? kfmt(x.r + x.p) : ''}</text><text x="${cx}" y="136" text-anchor="middle" style="fill:var(--${sel ? 'heading' : 'muted'});font:${sel ? 600 : 400} 10px Inter">${MESES[keyParts(x.k).m].slice(0, 3)}</text></g>`;
      })
      .join('')}</svg>
    <div class="small muted" style="display:flex;gap:14px"><span><span style="color:var(--olive-dark)">●</span> Realizado</span>${gdPrev ? '<span><span style="color:var(--gold)">●</span> Previsto</span>' : ''}<span style="margin-left:auto">toque num mês para abrir</span></div></div>`;
    const txsDe = id =>
      l
        .filter(
          t =>
            (t.valor < 0 || t.estorno) &&
            (t.parts && t.parts.length ? t.parts.some(p => p.cat === id) : t.cat === id)
        )
        .sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
    const linha = ([id, v], gm) => {
      const c = catOf(id),
        lim = db.prefs.orcOff ? undefined : orcLim(id, ymKey(ym.y, ym.m)),
        aberto = gdSel === id,
        ts = aberto ? txsDe(id) : [];
      return `<div class="gd-r ${aberto ? 'on' : ''}" data-act="gdsel" data-id="${id}">${catIc(c, 30)}<div class="gr-m"><div class="gr-t"><b>${esc(c.nome)}</b><span>${brl(v)} <em>${pct(v)}</em></span></div><div class="gr-b"><i style="width:${Math.max(3, (v / gm) * 100)}%;background:${c.cor}"></i></div><div class="gd-s">${delta(v, gq[id] || 0)}${lim > 0 ? `<span class="gd-d ${v > lim ? 'up' : ''}">${Math.round((v / lim) * 100)}% do limite (${brl(lim)})</span>` : ''}</div></div></div>${aberto ? `<div class="gd-tx"><div class="small muted" style="padding:4px 0">${ts.length} lançamento${ts.length === 1 ? '' : 's'}${ts.length ? ` · média ${brl(v / ts.length)}` : ''}</div>${ts.slice(0, 15).map(txItem).join('')}${ts.length > 15 ? `<div class="small muted" style="padding:6px 0">+ ${ts.length - 15} lançamentos menores. Veja todos em Lançamentos.</div>` : ''}</div>` : ''}`;
    };
    return `${cab}
    <div class="tiles"><div><span>Total gasto</span><b>${brl(tot)}</b></div><div><span>vs mês anterior</span><b class="${!totp ? '' : tot > totp ? 'neg' : 'pos'}">${totp ? (tot > totp ? '+' : '−') + brl(Math.abs(tot - totp)) : '—'}</b></div><div><span>Lançamentos</span><b>${nTx}</b></div></div>
    <div style="height:10px"></div>${rosca}${evo}
    <p class="small muted" style="margin:4px 0 10px">Maior categoria: <b>${esc(maior.g)}</b> (${pct(maior.v)} dos gastos). Toque em uma categoria para ver os lançamentos dela.</p>
    ${gs
      .map(gr => {
        const gm = Math.max(...gr.l.map(x => x[1]));
        return `<div class="card gd"><div class="gd-h"><i class="cic" style="--c:${gr.cor};width:32px;height:32px">${icSvg(GRUPO_IC[gr.g] || 'tag', 18)}</i><div class="gr-m"><div class="gr-t"><b style="font-size:1.02rem">${esc(gr.g)}</b><span>${brl(gr.v)} <em>${pct(gr.v)}</em></span></div>${delta(gr.v, gr.p)}</div></div>${gr.l.map(x => linha(x, gm)).join('')}</div>`;
      })
      .join('')}`;
  };
  ACT.quebrar = (b, d) => quebraSheet(d.id);
  ACT.antecip = (b, d) => antecipSheet(d.id);
  ACT.estorno = (b, d) => estornoSheet(d.id);
  ACT.reemb = (b, d) => reembSheet(d.id);

