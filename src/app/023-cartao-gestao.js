  /* ---------- Gestão avançada do cartão ---------- */
  const PRO_CARTAO =
    'Cartão avançado: teto de gasto por fatura, conferência da fatura com o extrato do banco e comparação entre pagar o mínimo e parcelar.';
  const r2c = v => Math.round(v * 100) / 100;
  /** Total por fatura ('AAAA-MM'): só o que ainda não foi pago (ou tudo, com `todas`). `ignora` tira uma compra (edição). */
  function cartTotais(c, ignora, todas) {
    const o = {};
    cardParcelas(c).forEach(p => {
      if (ignora && p.cid === ignora) return;
      if (!todas && paga(c, p.fat)) return;
      o[p.fat] = (o[p.fat] || 0) - p.valor;
    });
    Object.keys(o).forEach(k => (o[k] = r2c(o[k])));
    return o;
  }
  /** O que uma compra faz com o limite e as faturas: usado ao lançar e no simulador. */
  function cartImpacto(c, v, n, data, ignora, semLimite) {
    const tot = cartTotais(c, ignora),
      usado = Object.values(tot).reduce((s, x) => s + x, 0),
      teto = isPro() && c.teto > 0 ? c.teto : 0,
      s = Cartao.simula({ valor: v, n, card: c, hoje: data || TODAY, totais: tot, usado, limite: c.limite, teto }),
      media = Cartao.mediaFaturas(cartTotais(c, ignora, true), s.rows[0].key),
      msgs = [];
    if (semLimite) {
    } else if (s.estoura) msgs.push(['neg', `Passa do limite do cartão em ${brl(-s.dispDepois)}.`]);
    else if (c.limite && s.usadoDepois / c.limite > 0.85)
      msgs.push(['warn', `Deixa só ${brl(s.dispDepois)} de limite (${Math.round((s.usadoDepois / c.limite) * 100)}% usado).`]);
    if (s.acimaTeto) {
      const r = s.rows.find(x => x.acimaTeto);
      msgs.push(['neg', `A fatura de ${mesAno(r.key)} vai a ${brl(r.depois)}, acima do teto de ${brl(teto)}.`]);
    }
    const r0 = s.rows[0];
    if (media > 0 && r0.depois > media * 1.25 && r0.depois - media >= 100)
      msgs.push(['warn', `A fatura de ${mesAno(r0.key)} fica ${Math.round((r0.depois / media - 1) * 100)}% acima da sua média (${brl(media)}).`]);
    return msgs.length ? `<div class="cart-alerta">${msgs.map(([k, t]) => `<div class="${k}">⚠ ${t}</div>`).join('')}</div>` : '';
  }
  function simSheet(cid) {
    if (!db.cards.length) return toast('Cadastre um cartão primeiro');
    sheet(`<h3>Posso parcelar?<button data-act="close">×</button></h3><p class="small muted" style="margin:0 0 10px">Veja o efeito da compra nas próximas faturas, no limite e no orçamento antes de fazer.</p>
    <div class="field"><label>Cartão</label><select id="sm-c">${opts(db.cards.map(c => [c.id, `${c.nome} ••${c.final}`]), cid || db.cards[0].id)}</select></div>
    <div class="two"><div class="field"><label>Valor total</label><input class="amount" id="sm-v" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Parcelas</label><select id="sm-n">${opts([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 24].map(n => [n, n + 'x']), 1)}</select></div></div>
    <div class="field"><label>Categoria (para checar o orçamento)</label><select id="sm-k">${catOpts('out', 'compras')}</select></div><div class="prevbox" id="sm-r"></div>`);
    const draw = () => {
      const c = cardOf($('#sm-c').value),
        v = num($('#sm-v').value),
        n = +$('#sm-n').value,
        el = $('#sm-r');
      if (!c || !(v > 0)) {
        el.innerHTML = '<span class="muted">Informe o valor para simular.</span>';
        return;
      }
      const tot = cartTotais(c),
        usado = Object.values(tot).reduce((s, x) => s + x, 0),
        teto = isPro() && c.teto > 0 ? c.teto : 0,
        s = Cartao.simula({ valor: v, n, card: c, hoje: TODAY, totais: tot, usado, limite: c.limite, teto }),
        mx = Math.max(...s.rows.map(r => r.depois), 1),
        md = Cartao.melhorDia(c, TODAY),
        key = curKey(),
        cat = $('#sm-k').value,
        L = orcLim(cat, key),
        gp = gastosPorCat(allTx().filter(t => compKey(t) === key))[cat] || 0,
        veredito = s.estoura ? ['neg', 'Não cabe no limite'] : s.acimaTeto ? ['neg', 'Passa do teto da fatura'] : s.dispDepois / c.limite < 0.15 ? ['warn', 'Cabe, mas aperta o limite'] : ['pos', 'Cabe no limite'];
      el.innerHTML = `<b class="${veredito[0]}">${veredito[1]}</b><br>${n}x de <b>${brl(s.parcela)}</b>${n > 1 ? ` · total ${brl(v)}` : ''}<br>Limite depois: <b class="${s.dispDepois < 0 ? 'neg' : ''}">${brl(s.dispDepois)}</b> de ${brl(c.limite)}
      ${L > 0 && !db.prefs.orcOff ? `<br>Orçamento de ${esc(catOf(cat).nome)} este mês: ${brl(gp)} de ${brl(L)} → <b class="${gp + v / n > L ? 'neg' : ''}">${brl(gp + v / n)}</b>` : ''}
      <div style="margin-top:8px">${s.rows
        .slice(0, 12)
        .map(
          r =>
            `<div class="mini fwide" title="Já previsto ${brl(r.antes)} + parcela ${brl(r.parcela)}"><span>${mesAno(r.key)}</span><div class="bar"><i class="${r.acimaTeto ? 'over' : ''}" style="width:${(r.depois / mx) * 100}%"></i></div><em>${brl(r.depois)}</em></div>`
        )
        .join('')}${s.rows.length > 12 ? `<div class="small muted">…e mais ${s.rows.length - 12} faturas.</div>` : ''}</div>
      ${md.fechaEm >= 0 && md.fechaEm <= 10 ? `<div class="small" style="margin-top:8px">Dica: este cartão fecha em ${md.fechaEm === 0 ? 'hoje' : md.fechaEm + ' dia' + (md.fechaEm > 1 ? 's' : '')}. Comprando depois do fechamento, a 1ª parcela só vence em ${fmtD(vencDe(keyAdd(md.fatura, 1), c))}.</div>` : ''}${cartImpacto(c, v, n, TODAY, null, true)}`;
    };
    ['sm-c', 'sm-n', 'sm-k'].forEach(i => ($(i.startsWith('#') ? i : '#' + i).onchange = draw));
    $('#sm-v').oninput = draw;
    draw();
  }
  function assSheet() {
    const l = [];
    db.cards.forEach(c =>
      Cartao.assinaturas(
        db.compras.filter(x => x.cartao === c.id),
        curKey()
      ).forEach(a => l.push({ ...a, card: c }))
    );
    l.sort((a, b) => b.valor - a.valor);
    const mes = l.reduce((s, a) => s + a.valor, 0);
    sheet(`<h3>Assinaturas no cartão<button data-act="close">×</button></h3>${
      l.length
        ? `<p class="small muted" style="margin:0 0 8px">Cobranças parecidas que se repetem todo mês. Cancele o que não usa mais.</p><div class="numbig" style="font-size:1.35rem">${brl(mes)}<small style="font-size:.8rem"> por mês · ${brl(mes * 12)} por ano</small></div>${l
            .map(
              a =>
                `<div class="mini" style="margin-top:8px"><span><b>${esc(a.nome)}</b><br><small class="muted">${esc(a.card.nome)} · há ${a.meses} meses${a.subiu ? ` · <b class="neg">subiu ${a.subiu}%</b>` : ''}</small></span><em>${brl(a.valor)}</em></div>`
            )
            .join('')}`
        : '<p class="muted">Não encontrei cobranças mensais repetidas nos seus cartões. O app procura valores parecidos em 3 meses seguidos.</p>'
    }`);
  }
  function opcFaturaSheet(cid, key) {
    const c = cardOf(cid),
      fi = faturaInfo(c, key),
      o = Cartao.opcoesFatura(fi.total, c.juros || 12),
      base = o.find(x => x.id === 'total').pago;
    sheet(`<h3>Pagar tudo, o mínimo ou parcelar?<button data-act="close">×</button></h3><p class="muted small">${esc(c.nome)} · fatura ${mesAno(key)} de <b>${brl(fi.total)}</b>. Estimativa com os juros do cartão (${String(c.juros || 12).replace('.', ',')}% ao mês); o banco pode cobrar IOF e multa a mais.</p>${o
      .map(
        x =>
          `<div class="card" style="padding:10px 12px;margin:8px 0"><b>${esc(x.nome)}</b><div class="small">${x.parcela && x.id !== 'total' ? `${x.meses}x de <b>${brl(x.parcela)}</b> · ` : ''}você paga <b>${brl(x.pago)}</b> no total${x.jurosTotal > 0 ? ` · <span class="neg">${brl(x.jurosTotal)} só de juros</span>` : ''}${x.id === 'minimo' ? `<br><span class="muted">${x.emAberto > 0 ? 'Ainda sobram ' + brl(x.emAberto) + ' depois de 36 meses' : 'Termina em ' + x.meses + ' meses'}</span>` : ''}</div></div>`
      )
      .join('')}<p class="small muted">Pagar o valor total evita juros. Se não der, parcelar costuma custar bem menos do que ficar no rotativo.</p>`);
  }
  async function lerLinhasExtrato(file) {
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf')
      return Extrato.parsePDFLines(await pdfLinhas(await file.arrayBuffer())).linhas;
    return Extrato.parseExtrato(Extrato.decode(await file.arrayBuffer())).linhas;
  }
  function confFaturaSheet(cid, key) {
    const c = cardOf(cid),
      fi = faturaInfo(c, key);
    sheet(`<h3>Conferir fatura<button data-act="close">×</button></h3><p class="small muted">${esc(c.nome)} · ${mesAno(key)} · ${brl(fi.total)} no app. Envie a fatura do banco (PDF, OFX ou CSV): o app aponta o que falta, o que sobra e o que tem valor diferente. O arquivo não sai do seu aparelho.</p><div class="field"><input type="file" id="cf-f" accept=".ofx,.qfx,.csv,.txt,.pdf,text/csv,application/pdf"></div><div id="cf-r"></div>`);
    $('#cf-f').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      const el = $('#cf-r');
      el.innerHTML = '<p class="muted small">Lendo…</p>';
      try {
        let ls = (await lerLinhasExtrato(f)).filter(l => !PAG_RE.test(impNorm(l.desc)) && l.valor);
        const neg = ls.filter(l => l.valor < 0).length;
        ls = ls.filter(l => (neg >= ls.length / 2 ? l.valor < 0 : l.valor > 0)); // o sinal mais comum são as compras; o outro são créditos
        if (!ls.length) {
          el.innerHTML = '<p class="neg small">Não reconheci compras neste arquivo.</p>';
          return;
        }
        const ext = ls.map(l => ({ data: l.data, desc: l.desc, valor: Math.abs(l.valor) })),
          ap = fi.parcelas.filter(p => p.valor < 0).map(p => ({ id: p.id, data: p.data, desc: p.desc, valor: -p.valor })),
          r = Cartao.conferir(ext, ap),
          lin = (x, extra) => `<div class="mini"><span>${fmtD(x.data)} · ${esc(x.desc)}</span><em>${brl(x.valor)}${extra || ''}</em></div>`;
        el.innerHTML = `<div class="prevbox"><b>Banco ${brl(r.somaE)} · App ${brl(r.somaA)}</b><br>${Math.abs(r.dif) < 0.01 ? '<span class="pos">Os totais conferem.</span>' : `<span class="neg">Diferença de ${brl(Math.abs(r.dif))} ${r.dif > 0 ? 'a mais no banco' : 'a mais no app'}.</span>`}<br>${r.ok.length} compra${r.ok.length === 1 ? ' confere' : 's conferem'}.</div>
        ${r.soExt.length ? `<h4 style="margin:12px 0 4px">Só no banco (faltam no app) · ${r.soExt.length}</h4>${r.soExt.map(x => lin(x)).join('')}<button class="btn gold" id="cf-add" style="width:100%;margin-top:8px">${r.soExt.length === 1 ? 'Lançar a compra que falta' : 'Lançar as ' + r.soExt.length + ' que faltam'}</button>` : ''}
        ${r.difer.length ? `<h4 style="margin:12px 0 4px">Valor diferente · ${r.difer.length}</h4>${r.difer.map(x => lin(x.e, ` <small class="neg">(app ${brl(x.a.valor)})</small>`)).join('')}` : ''}
        ${r.soApp.length ? `<h4 style="margin:12px 0 4px">Só no app (não aparecem no banco) · ${r.soApp.length}</h4>${r.soApp.map(x => lin(x)).join('')}<p class="small muted">Podem ser de outra fatura, lançamentos duplicados ou compras que o banco ainda não processou.</p>` : ''}`;
        const add = $('#cf-add');
        if (add)
          add.onclick = () => {
            r.soExt.forEach((x, i) =>
              db.compras.push({ id: 'p' + Date.now() + i, cartao: c.id, data: x.data, desc: x.desc, total: x.valor, n: 1, cat: sugere(x.desc) || 'outros', fat: key })
            );
            save();
            closeSheet();
            render();
            toast(`${r.soExt.length} compra${r.soExt.length > 1 ? 's lançadas' : ' lançada'} na fatura de ${mesAno(key)}`);
          };
      } catch (x) {
        el.innerHTML = '<p class="neg small">Não consegui ler este arquivo.</p>';
      }
    };
  }
  const recompensaTxt = (c, total) => {
    const p = c.pontos;
    if (!p || !(p.taxa > 0)) return '';
    return p.tipo === 'cashback'
      ? `Cashback estimado nesta fatura: <b>${brl((total * p.taxa) / 100)}</b> (${String(p.taxa).replace('.', ',')}%)`
      : `Pontos estimados nesta fatura: <b>${Math.round(total * p.taxa).toLocaleString('pt-BR')}</b>`;
  };
  /** Cartão aberto: melhor dia, teto, custos do ano, recompensa e atalhos das ferramentas. */
  function cartGestaoHtml(c, st) {
    const md = Cartao.melhorDia(c, TODAY),
      fa = faturaInfo(c, st.atual),
      pro = isPro(),
      ano = String(today.getFullYear()),
      jur = db.compras
        .filter(x => x.cartao === c.id && (x.tags || []).includes('rotativo') && x.data.slice(0, 4) === ano)
        .reduce((s, x) => s + (x.total * ((c.juros || 12) / 100)) / (1 + (c.juros || 12) / 100), 0),
      anu = c.anuidade ? c.anuidade.valor : 0,
      pct = c.teto > 0 ? Math.round((fa.total / c.teto) * 100) : 0,
      aberta = fa.status !== 'paga' && fa.total > 0 && fa.status !== 'futura',
      tetoHtml = pro
        ? c.teto > 0
          ? `<div style="margin:8px 0"><div class="small">Teto da fatura ${mesAno(st.atual)}: <b>${brl(fa.total)}</b> de ${brl(c.teto)} <b class="${pct >= 100 ? 'neg' : ''}">(${pct}%)</b></div><div class="bar"><i class="${pct >= 100 ? 'over' : pct >= 85 ? 'warn' : ''}" style="width:${Math.min(100, pct)}%"></i></div></div>`
          : '<div class="small muted" style="margin:8px 0">Defina um teto por fatura em Editar para acompanhar o ritmo aqui.</div>'
        : '<div class="small muted" style="margin:8px 0">Teto de gasto por fatura <small class="pro">PRO</small></div>',
      rw = recompensaTxt(c, fa.total);
    return `<div class="card"><h3>Gestão do cartão</h3>
    <div class="small">Melhor dia de compra: <b>dia ${md.dia}</b>, logo depois do fechamento. Uma compra de hoje entra na fatura de ${mesAno(md.fatura)} e vence em ${fmtD(md.vence)} (${md.prazoHoje} dia${md.prazoHoje === 1 ? '' : 's'}).</div>
    ${tetoHtml}${rw ? `<div class="small">${rw}</div>` : ''}
    ${anu > 0 || jur > 0 ? `<div class="small muted" style="margin-top:6px">Custo em ${ano}: anuidade ${brl(anu)}${jur > 0 ? ` + juros do rotativo ${brl(jur)}` : ''}</div>` : ''}
    <div class="two" style="margin-top:12px"><button class="btn ghost sm" data-act="simcartao" data-id="${c.id}">Posso parcelar?</button><button class="btn ghost sm" data-act="asscartao">Assinaturas</button></div>
    <div class="two" style="margin-top:8px"><button class="btn ghost sm" data-act="conffat" data-id="${c.id}" data-k="${fk}">Conferir fatura ${pro ? '' : '· PRO'}</button><button class="btn ghost sm" data-act="opcfat" data-id="${c.id}" data-k="${fk}" ${aberta || faturaInfo(c, fk).total > 0 ? '' : 'disabled'}>Mínimo ou parcelar? ${pro ? '' : '· PRO'}</button></div></div>`;
  }
  /** Tela de cartões: compromisso com parcelas, próximas faturas somadas, melhor cartão e atalhos. */
  function cartVisaoHtml() {
    if (!db.cards.length) return '';
    const mp = {},
      par = {};
    let compr = 0,
      ultimo = '';
    const itens = {};
    db.cards.forEach(c => {
      const at = faturaFor(TODAY, c);
      for (let k = 0; k < 7; k++) {
        const key = keyAdd(at, k);
        if (paga(c, key)) continue;
        const v = vencDe(key, c).slice(0, 7),
          ps = cardParcelas(c).filter(p => p.fat === key);
        mp[v] = (mp[v] || 0) - sum(ps);
        ps.filter(p => p.n > 1 && !p.sintetico).forEach(p => (par[v] = (par[v] || 0) - p.valor));
      }
      cardParcelas(c).forEach(p => {
        if (p.n > 1 && !p.sintetico && !paga(c, p.fat) && p.fat >= at) {
          compr += -p.valor;
          if (p.fat > ultimo) ultimo = p.fat;
          (itens[c.id] = itens[c.id] || []).push({ fat: vencDe(p.fat, c).slice(0, 7), v: -p.valor });
        }
      });
    });
    const meses = Object.keys(mp).sort().slice(0, 6),
      todosItens = Object.values(itens).flat(),
      mapa = meses.length ? Cartao.mapaParcelas(todosItens, meses[0], meses.length) : [],
      mx = Math.max(...meses.map(m => mp[m]), 1),
      best = Cartao.melhorCartao(db.cards, TODAY)[0];
    return `<div class="card"><h3>Próximas faturas <small>todos os cartões</small></h3>
    ${compr > 0 ? `<div class="small" style="margin-bottom:8px"><b>${brl(compr)}</b> já comprometidos em parcelas, até ${mesAno(ultimo)}.</div>` : ''}
    ${meses.map((m, i) => `<div class="mini fwide"><span>${mesAno(m)}</span><div class="bar"><i style="width:${(mp[m] / mx) * 100}%"></i></div><em>${brl(mp[m])}</em></div>${par[m] > 0 ? `<div class="small muted" style="margin:-4px 0 6px 2px">parcelas: ${brl(par[m])}${mapa[i] && mapa[i].libera > 0 ? ` · <b class="pos">libera ${brl(mapa[i].libera)} em relação ao mês anterior</b>` : ''}</div>` : ''}`).join('')}
    <div class="small" style="margin-top:8px">${db.cards.length > 1 ? `Para comprar hoje, o <b>${esc(best.card.nome)}</b> dá mais prazo: vence em ${fmtD(best.vence)} (${best.prazoHoje} dias).` : `Melhor dia de compra no ${esc(best.card.nome)}: dia <b>${best.dia}</b>, logo depois do fechamento.`}</div>
    <div class="two" style="margin-top:12px"><button class="btn ghost sm" data-act="simcartao">Posso parcelar?</button><button class="btn ghost sm" data-act="asscartao">Assinaturas</button></div></div>`;
  }
  ACT.simcartao = (b, d) => simSheet(d && d.id);
  ACT.asscartao = () => assSheet();
  ACT.opcfat = (b, d) => (isPro() ? opcFaturaSheet(d.id, d.k) : proSheet('Pagar tudo, o mínimo ou parcelar?', PRO_CARTAO));
  ACT.conffat = (b, d) => (isPro() ? confFaturaSheet(d.id, d.k) : proSheet('Conferir fatura', PRO_CARTAO));
  ACT.cartpro = () => proSheet('Cartão avançado', PRO_CARTAO);
  function cardSheet(id) {
    const c = id ? cardOf(id) : null;
    let cor = c ? c.cor : COLORS[(db.cards.length + 3) % COLORS.length];
    const dias = Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]);
    sheet(`<h3>${c ? 'Editar cartão' : 'Novo cartão de crédito'}<button data-act="close">×</button></h3>
    <div class="field"><label>Apelido do cartão</label><input id="k-nome" placeholder="Ex.: Platinum" value="${c ? esc(c.nome) : ''}"></div>
    <div class="field"><label>Banco emissor</label>${bankPicker('k', c ? c.banco : '')}</div>
    <div class="two"><div class="field"><label>Bandeira</label><select id="k-band">${opts(
      ['Visa', 'Mastercard', 'Elo', 'Amex', 'Hipercard', 'Outra'].map(x => [x, x]),
      c ? c.bandeira : 'Visa'
    )}</select></div>
    <div class="field"><label>Final (4 dígitos)</label><input id="k-final" inputmode="numeric" maxlength="4" placeholder="0000" value="${c ? esc(c.final) : ''}"></div></div>
    <div class="field"><label>Limite de crédito</label><input class="amount" id="k-lim" inputmode="decimal" placeholder="0,00" value="${c ? String(c.limite).replace('.', ',') : ''}"></div>
    <div class="two"><div class="field"><label>Fechamento da fatura</label><select id="k-fecha">${opts(dias, c ? c.fecha : 20)}</select></div><div class="field"><label>Vencimento</label><select id="k-vence">${opts(dias, c ? c.vence : 27)}</select></div></div>
    <p class="small muted" style="margin:-4px 0 12px">Compras até o dia de fechamento entram na fatura daquele mês. Depois dele, vão para a fatura seguinte.</p>
    <div class="field"><label>Conta que paga a fatura</label><select id="k-conta">${accOpts(c ? c.conta : (db.accounts[0] || {}).id)}</select></div>
    ${db.prefs.familia ? `<div class="field"><label>Titular</label><select id="k-dono">${opts([...db.pessoas.map(p => [p.id, p.nome]), ['comum', 'Compartilhado']], c ? c.dono : 'p1')}</select></div>` : ''}
    <div class="two"><div class="field"><label>Anuidade (valor por ano)</label><input id="k-anu" inputmode="decimal" placeholder="0,00" value="${c && c.anuidade ? String(c.anuidade.valor).replace('.', ',') : ''}"></div><div class="field"><label>Anuidade começa em</label><input type="month" id="k-anud" value="${c && c.anuidade ? c.anuidade.desde : curKey()}"></div></div>
    <div class="field"><label>Juros do rotativo (% ao mês)</label><input id="k-juros" inputmode="decimal" value="${c ? String(c.juros || 12).replace('.', ',') : '12'}"></div>
    <div class="field"><label>Teto de gasto por fatura (opcional)${isPro() ? '' : ' <small class="pro">PRO</small>'}</label><input id="k-teto" inputmode="decimal" placeholder="0,00" ${isPro() ? '' : 'disabled'} value="${c && c.teto > 0 ? String(c.teto).replace('.', ',') : ''}"></div>
    <div class="two"><div class="field"><label>Recompensa do cartão</label><select id="k-rw">${opts([['', 'Nenhuma'], ['cashback', 'Cashback (%)'], ['pontos', 'Pontos por R$ 1']], c && c.pontos ? c.pontos.tipo : '')}</select></div><div class="field"><label>Taxa</label><input id="k-rwt" inputmode="decimal" placeholder="Ex.: 1,5" value="${c && c.pontos && c.pontos.taxa ? String(c.pontos.taxa).replace('.', ',') : ''}"></div></div>
    <div class="field"><label>Cartões adicionais (um por linha: nome;final)</label><textarea id="k-ad" placeholder="Ex.: Maria;7710">${c ? (c.adicionais || []).map(a => `${esc(a.nome)};${esc(a.final)}`).join('\n') : ''}</textarea></div>
    ${
      meiOn() || (c && c.corp)
        ? `<div class="field"><label>Uso do cartão</label><select id="k-corp">${opts(
            [
              ['0', 'Pessoal'],
              ['1', 'Corporativo (MEI)']
            ],
            c && c.corp ? '1' : '0'
          )}</select><div class="small muted">No cartão corporativo, as compras entram como despesas do MEI e saem do seu orçamento pessoal.</div></div>`
        : ''
    }
    <div class="field"><label>Cor do cartão</label>${swatches(cor)}</div>
    <div class="actions">${c ? '<button class="btn danger" id="k-del">Excluir</button>' : ''}<button class="btn" id="k-ok">Salvar</button></div>`);
    wireSw(x => (cor = x));
    wireBank('k', b => {
      if (b) {
        cor = b.bg === '#FCF800' ? '#c97a1e' : b.bg;
        document.querySelectorAll('.swc-b').forEach(x => x.classList.remove('on'));
      }
    });
    if (c)
      $('#k-del').onclick = () => {
        if (db.compras.some(x => x.cartao === c.id)) return toast('Cartão com compras não pode ser excluído');
        db.cards = db.cards.filter(x => x.id !== c.id);
        det = null;
        save();
        closeSheet();
        render();
        toast('Cartão excluído');
      };
    $('#k-ok').onclick = () => {
      const nome = $('#k-nome').value.trim(),
        lim = num($('#k-lim').value),
        fin = $('#k-final').value.trim();
      if (!nome || !(lim > 0)) return toast('Informe apelido e limite');
      if (fin && !/^\d{4}$/.test(fin)) return toast('O final deve ter 4 dígitos');
      if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
      const anu = num($('#k-anu').value),
        ad = $('#k-ad')
          .value.split('\n')
          .map(l => l.trim())
          .filter(Boolean)
          .map((l, i) => {
            const [n, f] = l.split(/[;,]/).map(x => x.trim());
            const ex = c && (c.adicionais || []).find(a => a.nome === n);
            return { id: ex ? ex.id : 'ad' + Date.now() + i, nome: n, final: (f || '').slice(0, 4) };
          });
      const o = {
        nome,
        banco: $('#k-banco').value.trim() || 'Banco',
        bandeira: $('#k-band').value,
        final: fin || '0000',
        limite: lim,
        fecha: +$('#k-fecha').value,
        vence: +$('#k-vence').value,
        conta: $('#k-conta').value,
        corp: $('#k-corp') ? $('#k-corp').value === '1' : !!(c && c.corp),
        cor,
        juros: num($('#k-juros').value) || 12,
        anuidade: anu > 0 ? { valor: anu, desde: $('#k-anud').value || curKey() } : null,
        adicionais: ad,
        teto: isPro() ? num($('#k-teto').value) || 0 : c ? c.teto || 0 : 0,
        pontos: $('#k-rw').value && num($('#k-rwt').value) > 0 ? { tipo: $('#k-rw').value, taxa: num($('#k-rwt').value) } : null,
        dono: $('#k-dono') ? $('#k-dono').value : c ? c.dono : 'p1'
      };
      if (c) Object.assign(c, o);
      else {
        const n = { id: 'c' + Date.now(), ...o };
        db.cards.push(n);
        accSeg = 'cartoes';
        tab = 'acc';
        det = { tipo: 'card', id: n.id };
        fk = null;
        goTop = true;
      }
      save();
      closeSheet();
      render();
      toast(c ? 'Cartão atualizado' : 'Cartão adicionado');
    };
  }
  const porPortador = (c, fi) => {
    if (!c.adicionais || !c.adicionais.length) return '';
    const m = {};
    fi.parcelas.forEach(p => {
      const k = p.portador || '';
      m[k] = (m[k] || 0) - p.valor;
    });
    return `<div class="byp"><span>Por portador:</span>${Object.entries(m)
      .map(
        ([k, v]) =>
          `<b>${k ? esc((c.adicionais.find(a => a.id === k) || { nome: '?' }).nome) : 'Titular'}</b> ${brl(v)}`
      )
      .join(' · ')}</div>`;
  };
