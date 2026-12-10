  /* ---------- Importação de extratos (OFX e CSV) ---------- */
  let imp = null;
  const PAG_RE =
    /pagamento (de )?(fatura|recebido|efetuado|online)|pgto (de )?fatura|pag(amento)? fatura|payment|fatura paga/;
  const FAT_RE = /fatura|cartao (de )?credito|pgto cart|pag(amento)? cart/;
  const impNorm = s => Extrato.norm(s);
  const impKey = s =>
    impNorm(s)
      .replace(/[0-9]+/g, ' ')
      .replace(/[^a-z ]/g, ' ')
      .split(/\s+/)
      .filter(x => x.length > 1)
      .slice(0, 3)
      .join(' ');
  const impIsCard = () => imp && imp.target.startsWith('c:');
  const impTargetId = () => imp.target.slice(2);
  /* importando para conta ou cartão do MEI: categorias, histórico e regras próprios do negócio */
  const impEhMei = () => {
    if (!meiOn() || !imp.target) return false;
    return imp.target.startsWith('c:') ? !!(cardOf(imp.target.slice(2)) || {}).corp : !!(accOf(imp.target.slice(2)) || {}).mei;
  };
  const impK = d => (impEhMei() ? 'm|' : '') + impKey(d);
  const REGRAS_MEI = [
    [/\b(das|simples nacional|receita federal|darf|das mei)\b/, 'mei_das'],
    [/\b(tarifa|pacote de servicos|iof|taxa|maquininha|cielo|stone|pagseguro|pagbank|sumup|getnet|rede)\b/, 'mei_taxas'],
    [/\b(contador|contabil|contabilidade)\b/, 'mei_contab'],
    [/\b(google ads|meta ads|facebook|instagram|anuncio|ads|impulsion)\b|marketing|divulgac/, 'mei_mkt'],
    [/\b(adobe|figma|notion|microsoft|workspace|zoom|slack|aws|github|dominio|hospedagem|hostinger|godaddy|canva|chatgpt|openai)\b|software|assinatura/, 'mei_serv'],
    [/\b(vivo|claro|tim|oi|net)\b|internet|telefon|fibra/, 'mei_ops'],
    [/\b(uber|99|ipiranga|shell|posto|petrobras)\b|combustiv|gasolina|pedagio|estaciona|sem parar/, 'mei_transp'],
    [/\b(correios|sedex|jadlog|loggi|melhor envio)\b|frete|entrega/, 'mei_frete'],
    [/aluguel|coworking|wework/, 'mei_alug'],
    [/\b(enel|cemig|copel|sabesp|cpfl|energisa)\b|energia|conta de luz|agua e esgoto/, 'mei_luz'],
    [/\b(udemy|alura|hotmart|coursera)\b|curso|treinamento|capacitac/, 'mei_curso'],
    [/alvara|licenca|\b(crea|crc|cau)\b|conselho/, 'mei_lic'],
    [/\b(kabum|amazon|magalu|mercado livre|dell|apple)\b|notebook|equipament|ferrament|impressora/, 'mei_equip'],
    [/fornecedor|atacado|atacadao|mercadoria|revenda|distribuidor/, 'mei_merc'],
    [/\b(freela|freelancer|prestacao de servico)\b|terceiriz/, 'mei_terc']
  ];
  const REGRAS_MEI_IN = [[/\b(venda|vendas|pedido|cielo|stone|pagseguro|pagbank|sumup|getnet|mercado pago)\b/, 'mei_venda']];
  const sugereMei = (desc, valor) => {
    const d = Extrato.norm(desc);
    for (const [re, id] of valor > 0 ? REGRAS_MEI_IN : REGRAS_MEI) if (re.test(d)) return id;
    return valor > 0 ? 'mei_rec' : 'mei_desp';
  };
  const CAT_BANCO_MEI = { transp: 'mei_transp', assin: 'mei_serv', educ: 'mei_curso', tarifas: 'mei_taxas', impostos: 'mei_das' };
  const impCents = v => Math.round(v * 100);
  function impDefaultTarget(info) {
    db.impMap = db.impMap || {};
    if (info && info.acct && db.impMap[info.acct] && impTargetOk(db.impMap[info.acct]))
      return db.impMap[info.acct];
    if (info && info.card) {
      const c = db.cards.find(x => info.acct && String(info.acct).endsWith(x.final)) || db.cards[0];
      if (c) return 'c:' + c.id;
    }
    if (db.accounts[0]) return 'a:' + db.accounts[0].id;
    return db.cards[0] ? 'c:' + db.cards[0].id : null;
  }
  const impTargetOk = t => t && (t[0] === 'a' ? !!accOf(t.slice(2)) : !!cardOf(t.slice(2)));
  function impLoad(texto, nome, o = {}) {
    const r = o.r || Extrato.parseExtrato(texto);
    if (!r.linhas.length && !(r.csv && r.csv.rows.length))
      return toast('Não encontrei lançamentos neste arquivo');
    let nova = null;
    if (soCarteira() && !db.tx.length) {
      // primeira importação: cria a conta a partir do arquivo
      const card = r.info && r.info.card,
        base =
          String((r.info && r.info.org) || nome || '')
            .replace(/\.[a-z0-9]+$/i, '')
            .replace(/[_-]+/g, ' ')
            .trim() || 'Minha conta';
      if (card) {
        nova = 'c' + Date.now();
        db.cards.push({
          id: nova,
          nome: base,
          banco: base,
          bandeira: 'Visa',
          final: '0000',
          limite: 0,
          fecha: 20,
          vence: 27,
          cor: COLORS[2],
          dono: 'p1'
        });
        o = { ...o, target: 'c:' + nova };
      } else {
        nova = 'a' + Date.now();
        db.accounts.push({
          id: nova,
          nome: base,
          banco: base,
          tipo: 'corrente',
          cor: COLORS[0],
          inicial: 0,
          dono: 'p1'
        });
        o = { ...o, target: 'a:' + nova };
      }
    }
    imp = {
      novo: nova,
      nome,
      r,
      texto,
      target: o.target || impDefaultTarget(r.info),
      invert: false,
      invTouched: false,
      linhas: []
    };
    impBuild();
    sub = 'import';
    tab = 'more';
    goTop = true;
    render();
  }
  function impBuild() {
    imp.linhas = imp.r.linhas.map((l, i) => ({
      i,
      data: l.data,
      desc: l.desc,
      base: l.valor,
      id: l.id,
      catb: l.catBanco || null,
      cat: null,
      edited: false,
      sel: true
    }));
    impAnalisa();
  }
  /** Histórico aprendido: lançamentos e compras já salvos (exceto os ainda sem classificação) + correções feitas nesta importação. */
  function impHistorico() {
    const itens = [],
      eh = impEhMei();
    db.tx.forEach(t => {
      if (t.cat && t.cat !== 'outros' && t.cat !== 'extra' && t.valor && !t.previsto && (!meiOn() || empOf(t) === eh))
        itens.push({ desc: t.desc, v: t.valor, cat: t.cat });
    });
    db.compras.forEach(c => {
      if (c.cat && c.cat !== 'outros' && c.total && (!meiOn() || !!(cardOf(c.cartao) || {}).corp === eh))
        itens.push({ desc: c.desc, v: c.estorno ? c.total : -c.total, cat: c.cat });
    });
    const ind = Aprende.construir(itens);
    (imp.aprendido || []).forEach(x => Aprende.adicionar(ind, x));
    return ind;
  }
  function impCatLinha(l, isCard) {
    imp.ind = imp.ind || impHistorico();
    l.why = null;
    const eh = impEhMei(),
      ok = id => CATS.some(c => c.id === id && (eh ? c.mei && c.id !== 'mei_ret' : !c.mei || c.id === 'mei_ret')),
      tipo = id => (CATS.find(c => c.id === id) || {}).tipo;
    const k = impK(l.desc),
      p = Aprende.prever(imp.ind, l.desc, l.valor);
    if (l.hint === 'fatura') l.cat = 'fatura';
    else if (!Aprende.ehTransf(l.desc) && db.regras['!' + k] && ok(db.regras[k])) {
      l.cat = db.regras[k];
      l.why = 'regra sua';
    } else if (p && ok(p.cat)) {
      l.cat = p.cat;
      l.why = p.why;
    } else if (!Aprende.ehTransf(l.desc) && db.regras[k] && ok(db.regras[k])) l.cat = db.regras[k];
    else if (l.catb && !Aprende.ehTransf(l.desc) && catDoBanco(l.catb) && (!eh || CAT_BANCO_MEI[catDoBanco(l.catb)])) {
      l.cat = eh ? CAT_BANCO_MEI[catDoBanco(l.catb)] : catDoBanco(l.catb);
      l.why = 'categoria do extrato: ' + l.catb;
    } else if (eh) l.cat = sugereMei(l.desc, l.valor);
    else l.cat = sugere(l.desc) || (l.valor > 0 && !isCard ? 'extra' : 'outros');
    if (eh && l.hint !== 'fatura' && !ok(l.cat)) l.cat = sugereMei(l.desc, l.valor);
    if (!eh && l.hint !== 'fatura' && !ok(l.cat)) l.cat = l.valor > 0 && !isCard ? 'extra' : 'outros';
    if (l.valor > 0 && ok(l.cat) && tipo(l.cat) === 'out' && !isCard) l.cat = eh ? 'mei_rec' : 'extra';
    if (l.valor < 0 && tipo(l.cat) === 'in') l.cat = eh ? 'mei_desp' : 'outros';
    if (['outros', 'extra', 'mei_desp', 'mei_rec'].includes(l.cat)) l.why = null;
  }
  function impAnalisa() {
    imp.ind = null;
    const isCard = impIsCard(),
      id = impTargetId();
    db.regras = db.regras || {};
    if (isCard && !imp.invTouched && imp.r.tipo === 'csv') {
      const nz = imp.linhas.filter(l => !PAG_RE.test(impNorm(l.desc)));
      imp.invert = nz.length > 0 && nz.filter(l => l.base > 0).length / nz.length > 0.6;
    }
    imp.linhas.forEach(l => {
      l.valor = imp.invert ? -l.base : l.base;
      l.dup = null;
      l.ign = null;
      l.hint = null;
      if (isCard && l.valor > 0 && PAG_RE.test(impNorm(l.desc))) l.ign = 'pagamento da fatura';
      if (!isCard && l.valor < 0 && db.cards.length && FAT_RE.test(impNorm(l.desc))) l.hint = 'fatura';
      if (!l.edited) impCatLinha(l, isCard);
    });
    // duplicidade contra o que já existe no destino. Lançamento quebrado em vários conta como UM (valor original)
    const ex = [];
    if (isCard)
      db.compras
        .filter(c => c.cartao === id && c.n === 1)
        .forEach(c => ex.push({ data: c.data, cents: impCents(-c.total), desc: c.desc, fitid: c.fitid }));
    else {
      const grp = {};
      db.tx
        .filter(t => t.conta === id && !t.previsto)
        .forEach(t => {
          if (t.conc) {
            const g =
              grp[t.conc] ||
              (grp[t.conc] = { data: t.data, cents: 0, desc: t.concDesc || t.desc, fitid: null, grp: true });
            if (!grp[t.conc].n) ex.push(g);
            g.n = (g.n || 0) + 1;
            g.cents += impCents(t.valor);
            if (t.fitid) g.fitid = t.fitid;
            if (t.data < g.data) g.data = t.data;
          } else ex.push({ data: t.data, cents: impCents(t.valor), desc: t.desc, fitid: t.fitid });
        });
    }
    const usados = new Set(),
      chave = (e, d, c, ds) => `${d}|${c}|${impNorm(ds)}`,
      marca = (l, j, tipo) => {
        usados.add(j);
        l.dup = tipo;
        l.dupQ = !!ex[j].grp;
      };
    imp.linhas.forEach(l => {
      if (l.ign || !l.id) return;
      const j = ex.findIndex((e, n) => !usados.has(n) && e.fitid === l.id);
      if (j >= 0) marca(l, j, 'exato');
    });
    imp.linhas.forEach(l => {
      if (l.ign || l.dup) return;
      const k = chave(null, l.data, impCents(l.valor), l.desc),
        j = ex.findIndex((e, n) => !usados.has(n) && chave(null, e.data, e.cents, e.desc) === k);
      if (j >= 0) marca(l, j, 'exato');
    });
    imp.linhas.forEach(l => {
      if (l.ign || l.dup) return;
      const c = impCents(l.valor);
      let j = -1,
        melhor = 9;
      ex.forEach((e, n) => {
        if (usados.has(n) || e.cents !== c || (e.fitid && l.id)) return;
        const dd = Math.abs(diffDays(e.data, l.data));
        if (dd <= 2 && dd < melhor) {
          melhor = dd;
          j = n;
        }
      });
      if (j >= 0) marca(l, j, 'prov');
    });
    imp.linhas.forEach(l => {
      l.sel = !l.ign && !l.dup;
    });
    impCasaAbertos(isCard);
  }
  /* Conferência pelo saldo do extrato: compara o saldo do app (com o que será importado) com o saldo do arquivo em cada data. */
  const r2 = v => Math.round(v * 100) / 100;
  function confere(id, saldos, extra) {
    const a = accOf(id);
    if (!a || !saldos || !saldos.length) return null;
    const pts = saldos
      .filter(q => q.data)
      .map(q => {
        const app = r2(
          a.inicial +
            sum(db.tx.filter(t => t.conta === id && !t.previsto && t.data <= q.data)) +
            sum(extra.filter(l => l.data <= q.data))
        );
        return { data: q.data, arq: q.valor, app, dif: r2(app - q.valor) };
      })
      .sort((x, y) => x.data.localeCompare(y.data));
    if (!pts.length) return null;
    const quebras = [];
    pts.forEach((q, i) => {
      const ant = i ? pts[i - 1].dif : null;
      if (ant != null && Math.abs(q.dif - ant) >= 0.01)
        quebras.push({ de: pts[i - 1].data, ate: q.data, delta: r2(q.dif - ant) });
    });
    return { a, pts, quebras, dif0: pts[0].dif, ok: pts.every(q => Math.abs(q.dif) < 0.01) };
  }
  function confereHtml(c, depois) {
    if (!c) return '';
    const n = c.pts.length,
      ult = c.pts[n - 1];
    let msg;
    if (c.ok)
      msg = `<span class="pos">✓ Confere com o saldo do extrato${n > 1 ? ` em ${n} datas` : ` (${fmtD(ult.data)})`}.</span>`;
    else if (!c.quebras.length)
      msg = `Diferença de <b class="neg">${brl(Math.abs(c.dif0))}</b> em todas as datas do extrato (${c.dif0 > 0 ? 'o app tem a mais' : 'o app tem a menos'}). Como é constante, o mais provável é o <b>saldo inicial da conta</b> não cadastrado ou desatualizado.`;
    else
      msg = `${Math.abs(c.dif0) >= 0.01 ? `Já começa com diferença de <b class="neg">${brl(Math.abs(c.dif0))}</b> (possível saldo inicial). ` : ''}A diferença <b>muda</b> ${c.quebras
        .slice(0, 3)
        .map(
          q =>
            `entre ${fmtD(q.de)} e ${fmtD(q.ate)} (${q.delta > 0 ? 'sobram' : 'faltam'} ${brl(Math.abs(q.delta))})`
        )
        .join('; ')}: confira os lançamentos desses dias.`;
    const ajusta =
      !c.ok && Math.abs(c.dif0) >= 0.01
        ? `<button class="btn sm ghost" data-act="impajusteini" data-id="${c.a.id}" data-v="${r2(c.a.inicial - c.dif0)}">Ajustar saldo inicial para ${brl(r2(c.a.inicial - c.dif0))}</button>`
        : '';
    return `<div class="card abcard" id="imp-conf"><b>Conferência com o saldo do extrato</b><div class="small" style="margin-top:4px">${msg}</div>${ajusta ? `<div style="margin-top:8px">${ajusta}</div>` : ''}${depois ? '' : `<div class="small muted" style="margin-top:6px">Considera o que está marcado para importar.</div>`}</div>`;
  }
  const impConfereAtual = () => {
    if (impIsCard() || !imp.r.info) return '';
    const sl = imp.r.info.saldos || (imp.r.info.saldo && imp.r.info.saldo.data ? [imp.r.info.saldo] : null);
    return confereHtml(
      confere(
        impTargetId(),
        sl,
        imp.linhas.filter(l => l.sel && !l.ign)
      ),
      false
    );
  };
  ACT.impajusteini = (b, d) => {
    const a = accOf(d.id),
      v = parseFloat(d.v);
    if (!a || isNaN(v)) return;
    a.inicial = v;
    save();
    toast(`Saldo inicial de ${a.nome} ajustado`);
    closeSheet();
  };
  const impCatOpts = l => {
    const out = l.valor < 0 || impIsCard(),
      eh = impEhMei(),
      ok = c => (eh ? !!c.mei && c.id !== 'mei_ret' : !c.mei || (meiOn() && c.id === 'mei_ret'));
    let lista = CATS.filter(c => c.tipo === (out ? 'out' : 'in') && ok(c)).map(c => [c.id, c.nome]);
    if (!impIsCard() && l.valor < 0 && db.cards.length)
      lista = [['fatura', 'Pagamento de fatura (cartão)'], ...lista];
    if (!lista.some(x => x[0] === l.cat)) lista.unshift([l.cat, catOf(l.cat).nome]);
    return opts(lista, l.cat);
  };
  function impStats() {
    const s = imp.linhas.filter(l => l.sel && !l.ign),
      n = imp.linhas.filter(l => l.dup).length,
      ig = imp.linhas.filter(l => l.ign).length;
    return {
      sel: s.length,
      dup: n,
      ign: ig,
      ent:
        s.filter(l => l.valor > 0 && !impIsCard()).reduce((a, l) => a + l.valor, 0) +
        (impIsCard() ? s.filter(l => l.valor > 0).reduce((a, l) => a + l.valor, 0) : 0),
      sai: -s.filter(l => l.valor < 0).reduce((a, l) => a + l.valor, 0)
    };
  }
  const impSummary = () => {
    const s = impStats();
    return `<div class="small"><b>${s.sel}</b> para importar${s.dup ? ` · ${s.dup} já existente${s.dup > 1 ? 's' : ''}` : ''}${s.ign ? ` · ${s.ign} ignorado${s.ign > 1 ? 's' : ''}` : ''}<br>${impIsCard() ? 'Compras' : 'Saídas'} <b>${brl(s.sai)}</b>${s.ent ? ` · ${impIsCard() ? 'Estornos' : 'Entradas'} <b class="pos">${brl(s.ent)}</b>` : ''}</div><button class="btn" data-act="impdo" ${s.sel ? '' : 'disabled'}>Importar ${s.sel}</button>`;
  };
  function impCsvPanel() {
    const c = imp.r.csv;
    if (!c) return '';
    const head = c.cabecalho || (c.rows[0] || []).map((_, i) => 'Coluna ' + (i + 1)),
      col = (papel, vazio) =>
        `<select id="cm-${papel}"><option value="">${vazio || '—'}</option>${head.map((h, j) => `<option value="${j}" ${c.map[papel] === j ? 'selected' : ''}>${esc(String(h).slice(0, 30) || 'Coluna ' + (j + 1))}</option>`).join('')}</select>`;
    return `<details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">Ajustar leitura do CSV</summary><div style="margin-top:10px"><div class="two"><div class="field"><label>Data</label>${col('data')}</div><div class="field"><label>Descrição</label>${col('desc')}</div></div>
    <div class="two"><div class="field"><label>Valor</label>${col('valor')}</div><div class="field"><label>Identificador</label>${col('id')}</div></div><div class="two"><div class="field"><label>Crédito</label>${col('credito')}</div><div class="field"><label>Débito</label>${col('debito')}</div></div>
    <div class="two"><div class="field"><label>Separador</label><select id="cm-delim">${opts(
      [
        [';', 'Ponto e vírgula'],
        [',', 'Vírgula'],
        ['\t', 'Tab'],
        ['|', 'Barra vertical']
      ],
      c.delim
    )}</select></div><div class="field"><label>Formato da data</label><select id="cm-modo">${opts(
      [
        ['dmy', 'dia/mês/ano'],
        ['mdy', 'mês/dia/ano']
      ],
      c.modo
    )}</select></div></div>
    <button class="btn ghost" data-act="impremap" style="width:100%">Reanalisar</button></div></details>`;
  }
  function impAbertoCard() {
    const m = imp.linhas.filter(l => l.abre),
      ex = m.filter(l => l.abre.exato).length,
      sobra = imp.abertoSobra || [];
    if (!m.length && !sobra.length) return '';
    return `<div class="card abcard"><b>Contas em aberto</b>${m.length ? `<div class="small" style="margin-top:4px">✓ ${m.length} lançamento${m.length > 1 ? 's' : ''} do extrato ${m.length > 1 ? 'batem' : 'bate'} com contas em aberto${ex < m.length ? ` (${ex} com valor exato)` : ''}. Já deixei marcada${ex === 1 ? '' : 's'} a baixa das exatas: confira abaixo.</div>` : '<div class="small muted" style="margin-top:4px">Nenhum lançamento do extrato bate com contas em aberto.</div>'}
    ${
      sobra.length
        ? `<div class="small" style="margin-top:6px"><span class="neg">Sem pagamento no extrato:</span> ${sobra
            .slice(0, 6)
            .map(i => `${esc(i.nome)} (${fmtD(i.data)} · ${brl(i.valor)})`)
            .join('; ')}${sobra.length > 6 ? '…' : ''}</div>`
        : ''
    }</div>`;
  }
  function impPreview() {
    const isCard = impIsCard(),
      lista = imp.linhas,
      MAX = 300,
      alvos = `<optgroup label="Contas">${db.accounts.map(a => `<option value="a:${a.id}" ${imp.target === 'a:' + a.id ? 'selected' : ''}>${esc(a.nome)} — ${esc(a.banco)}</option>`).join('')}</optgroup>${db.cards.length ? `<optgroup label="Cartões">${db.cards.map(c => `<option value="c:${c.id}" ${imp.target === 'c:' + c.id ? 'selected' : ''}>${esc(c.nome)} ••${esc(c.final)}</option>`).join('')}</optgroup>` : ''}`;
    const dts = lista.map(l => l.data).sort(),
      per = dts.length
        ? `${fmtD(dts[0])}/${dts[0].slice(0, 4)} a ${fmtD(dts[dts.length - 1])}/${dts[dts.length - 1].slice(0, 4)}`
        : '';
    const badge = l =>
      l.ign
        ? `<b class="ib ig">${l.ign}, ignorado</b>`
        : l.dup === 'exato'
          ? `<b class="ib du">já importado${l.dupQ ? ' (quebrado)' : ''}</b>`
          : l.dup === 'prov'
            ? `<b class="ib pv">parece já lançado${l.dupQ ? ' (quebrado)' : ''}</b>`
            : l.hint === 'fatura'
              ? '<b class="ib pv">pagamento de fatura?</b>'
              : isCard && l.valor > 0
                ? '<b class="ib es">estorno</b>'
                : '';
    const faturaPaga = isCard
      ? lista
          .filter(l => l.sel && !l.ign && l.valor < 0)
          .filter(l => paga(cardOf(impTargetId()), faturaFor(l.data, cardOf(impTargetId())))).length
      : 0;
    return `<h3 style="margin-bottom:4px">Importar extrato</h3><div class="small muted" style="margin-bottom:10px">${esc(imp.nome)} · ${imp.r.tipo.toUpperCase()} · ${lista.length} lançamentos${per ? ' · ' + per : ''}</div>
  <div class="card"><div class="field"><label>Importar para</label><select id="imp-t">${alvos}</select></div>
    ${isCard ? `<label class="chk"><input type="checkbox" id="imp-inv" ${imp.invert ? 'checked' : ''}> Os gastos aparecem como valores positivos neste arquivo (inverter sinais)</label><div class="small muted">Cada linha do extrato do cartão vira uma compra à vista, na fatura em que a data cai. Pagamentos da fatura são ignorados.</div>` : `<label class="chk"><input type="checkbox" id="imp-inv" ${imp.invert ? 'checked' : ''}> Inverter sinais (as saídas aparecem como valores positivos)</label>`}
    ${imp.r.info && imp.r.info.saldo ? `<div class="small muted" style="margin-top:6px">Saldo informado no arquivo: <b>${brl(imp.r.info.saldo.valor)}</b> em ${fmtD(imp.r.info.saldo.data)}</div>` : ''}${faturaPaga ? `<div class="small neg" style="margin-top:6px">${faturaPaga} compra(s) caem em faturas já pagas.</div>` : ''}</div>
  <div id="imp-conf-w">${impConfereAtual()}</div>${impAbertoCard()}${impCsvPanel()}<div class="impbar" id="imp-sum">${impSummary()}</div><div class="actions" style="margin:8px 0"><button class="btn sm ghost" data-act="impall">Marcar todos</button><button class="btn sm ghost" data-act="impnone">Desmarcar todos</button><button class="btn sm ghost" data-act="impnew">Só novos</button></div>
  <div class="card" style="padding:4px 12px">${lista
    .slice(0, MAX)
    .map(
      l =>
        `<div class="ir ${l.sel ? '' : 'off'}"><label class="ir-top"><input type="checkbox" class="imp-sel" data-i="${l.i}" ${l.sel ? 'checked' : ''} ${l.ign ? 'disabled' : ''}><span class="ir-d">${esc(l.desc)}</span><b class="${l.valor > 0 ? 'pos' : ''}">${l.valor > 0 ? '+' : '−'}${brl(Math.abs(l.valor)).replace('R$ ', 'R$ ')}</b></label><div class="ir-b"><span class="muted">${fmtD(l.data)}${l.catb ? ' · ' + esc(l.catb) : ''}</span>${badge(l)}${l.ign ? '' : `<select class="imp-cat" data-i="${l.i}">${impCatOpts(l)}</select>`}</div><div class="ir-why small muted" id="why-${l.i}">${l.why && !l.edited ? '✓ ' + esc(l.why) : ''}</div>${l.abre ? `<label class="chk ir-ab"><input type="checkbox" class="imp-baixa" data-i="${l.i}" ${l.baixa ? 'checked' : ''}><span><b>${l.abre.exato ? 'Bate com conta em aberto' : 'Parecida com conta em aberto'}:</b> ${esc(l.abre.nome)} · vence ${fmtD(l.abre.data)} · ${brl(l.abre.valor)}${l.abre.exato ? '' : ' (valor aproximado)'}<br><span class="muted">Marque para dar baixa nela com este pagamento.</span></span></label>` : ''}</div>`
    )
    .join(
      ''
    )}${lista.length > MAX ? `<div class="small muted" style="padding:10px 0">Mostrando os ${MAX} primeiros. Os demais seguem a seleção padrão.</div>` : ''}</div>
  <button class="btn ghost" style="width:100%;margin-top:10px" data-act="impcancel">Escolher outro arquivo</button>`;
  }
  let impErro = null;
  function impPick() {
    if (!impTargetOk(imp && imp.target)) {
    }
    const log = db.importacoes || [],
      erro = impErro
        ? `<div class="card imp-erro" role="alert"><b>${esc(impErro.titulo)}</b><p class="small" style="margin:6px 0 0">${esc(impErro.texto)}</p>${impErro.linhas && impErro.linhas.length ? `<details style="margin-top:8px"><summary class="small" style="cursor:pointer">Ver o que o app leu do arquivo</summary><pre class="small" style="white-space:pre-wrap;word-break:break-word;margin:6px 0 0;max-height:180px;overflow:auto">${esc(impErro.linhas.slice(0, 25).join('\n'))}</pre></details>` : ''}<div class="actions" style="margin-top:10px"><button class="btn ghost sm" data-act="imperroX">Entendi</button></div></div>`
        : '';
    return `<h3 style="margin-bottom:6px">Importar extrato</h3>${erro}<p class="muted small">Envie o arquivo OFX, CSV ou PDF exportado do seu banco ou do cartão. Você confere tudo antes de importar: detectamos duplicados, sugerimos categorias e o app aprende com as suas correções.</p>
    <div class="drop" id="drop">${ICON.upload}<div style="margin:6px 0 10px">Arraste um arquivo ou escolha abaixo</div><input type="file" id="file" accept=".ofx,.qfx,.csv,.txt,.pdf,text/csv,application/pdf"></div>
    <details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">Ou cole o conteúdo do extrato</summary><textarea id="imp-paste" style="margin-top:8px;min-height:110px" placeholder="Cole aqui o texto do CSV ou do OFX"></textarea><button class="btn ghost" style="width:100%;margin-top:8px" data-act="imppaste">Analisar texto</button></details>
    <button class="btn ghost" style="width:100%" data-act="demo">Usar extrato de exemplo</button>
    <p class="muted small" style="margin-top:14px">Formatos: OFX (conta e cartão), PDF do extrato ou da fatura (com texto, não escaneado) e CSV com colunas de data, descrição e valor (ou crédito e débito), em qualquer separador. Nada sai do seu aparelho.</p>
    ${log.length ? `<div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Importações anteriores</h3><p class="muted small" style="margin:4px 0 0">Excluir remove todos os lançamentos que vieram dessa importação.</p>${log.map(b => `<div class="item" data-act="impdet" data-id="${b.id}"><div class="mid"><b>${esc(b.nome)}</b><span>${fmtD(b.em)} · ${b.n} lançamento${b.n === 1 ? '' : 's'} · ${esc(b.alvoNome)}</span></div><button class="btn sm danger" data-act="impundo" data-id="${b.id}">Excluir</button></div>`).join('')}</div>` : ''}`;
  }
  SUBS.import = () => (imp ? impPreview() : impPick());

  const loadScript = src =>
    new Promise((ok, no) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = ok;
      el.onerror = () => no(new Error('script'));
      document.head.appendChild(el);
    });
  async function pdfLinhas(buf) {
    if (!window.pdfjsLib) await loadScript('vendor/pdf.min.js');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    let pwd;
    let doc;
    for (;;) {
      try {
        doc = await pdfjsLib.getDocument({ data: buf.slice(0), password: pwd }).promise;
        break;
      } catch (e) {
        if (e && e.name === 'PasswordException') {
          pwd = prompt(
            e.code === 2
              ? 'Senha incorreta. Digite a senha do PDF:'
              : 'Este PDF tem senha. Digite a senha para abrir (ela não sai do seu aparelho):'
          );
          if (pwd == null) {
            const c = new Error('cancel');
            c.cancel = true;
            throw c;
          }
        } else throw e;
      }
    }
    const out = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const tc = await (await doc.getPage(n)).getTextContent();
      out.push(
        ...Extrato.linhasDeItens(
          tc.items.map(i => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0 }))
        )
      );
    }
    return out;
  }
  async function impArquivo(file) {
    try {
      if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
        impErro = null;
        toast('Lendo o PDF…');
        const lines = await pdfLinhas(await file.arrayBuffer());
        if (!lines.length) {
          impErro = {
            titulo: 'Este PDF não tem texto para ler',
            texto:
              'Ele parece ser uma imagem escaneada ou uma foto. No app ou site do banco, baixe o extrato em OFX ou CSV, ou o PDF original (não impresso e escaneado).'
          };
          return render();
        }
        const r = Extrato.parsePDFLines(lines);
        if (!r.linhas.length) {
          impErro = {
            titulo: 'Não reconheci lançamentos neste PDF',
            texto: `Li ${lines.length} ${lines.length === 1 ? 'linha' : 'linhas'} de texto, mas nenhuma tem o formato de data, descrição e valor que o app entende. Cada banco monta o PDF de um jeito. O mais seguro é baixar o extrato em OFX ou CSV no app do banco. Dá para ver abaixo o que foi lido: se quiser que eu ensine o Juno a ler este modelo, me mande um exemplo com os dados pessoais apagados.`,
            linhas: lines
          };
          return render();
        }
        impLoad('', file.name, { r });
        if (r.info.semSinal) toast('O PDF não indica entradas e saídas: confira os sinais antes de importar');
      } else impLoad(Extrato.decode(await file.arrayBuffer()), file.name);
    } catch (x) {
      if (!(x && x.cancel)) toast('Não consegui ler este arquivo');
    }
  }
  ACT.imperroX = () => {
    impErro = null;
  };
  function impBind() {
    const f = $('#file');
    if (f)
      f.onchange = e => {
        const file = e.target.files[0];
        if (file) impArquivo(file);
      };
    const d = $('#drop');
    if (d) {
      d.ondragover = e => {
        e.preventDefault();
        d.classList.add('over');
      };
      d.ondragleave = () => d.classList.remove('over');
      d.ondrop = e => {
        e.preventDefault();
        d.classList.remove('over');
        const file = e.dataTransfer.files[0];
        if (file) impArquivo(file);
      };
    }
  }
  document.addEventListener('change', e => {
    const t = e.target;
    if (!imp || !t) return;
    if (t.id === 'imp-t') {
      imp.target = t.value;
      imp.invTouched = false;
      impAnalisa();
      render();
    } else if (t.id === 'imp-inv') {
      imp.invert = t.checked;
      imp.invTouched = true;
      imp.linhas.forEach(l => {
        l.edited = false;
      });
      impAnalisa();
      render();
    } else if (t.classList.contains('imp-sel')) {
      imp.linhas[+t.dataset.i].sel = t.checked;
      t.closest('.ir').classList.toggle('off', !t.checked);
      $('#imp-sum').innerHTML = impSummary();
      $('#imp-conf-w').innerHTML = impConfereAtual();
    } else if (t.classList.contains('imp-baixa')) {
      const l = imp.linhas[+t.dataset.i];
      l.baixa = t.checked;
      l.baixaTouched = true;
      if (t.checked && !l.edited && l.abre && CATS.some(c => c.id === l.abre.cat)) {
        l.cat = l.abre.cat;
        const s = $('.imp-cat[data-i="' + l.i + '"]');
        if (s) {
          s.innerHTML = impCatOpts(l);
          s.value = l.cat;
        }
      }
    } else if (t.classList.contains('imp-cat')) {
      const l = imp.linhas[+t.dataset.i];
      l.cat = t.value;
      l.edited = true;
      l.why = null;
      $('#why-' + l.i).textContent = '';
      (imp.aprendido = imp.aprendido || []).push({ desc: l.desc, v: l.valor, cat: l.cat, w: 3 });
      imp.ind = null;
      imp.linhas.forEach(o => {
        if (o === l || o.edited || o.ign) return;
        const antes = o.cat;
        impCatLinha(o, impIsCard());
        if (o.cat !== antes) {
          const s = $('.imp-cat[data-i="' + o.i + '"]');
          if (s) {
            s.innerHTML = impCatOpts(o);
            s.value = o.cat;
          }
        }
        const w = $('#why-' + o.i);
        if (w) w.textContent = o.why ? '✓ ' + o.why : '';
      });
    }
  });
  ACT.impall = () => {
    imp.linhas.forEach(l => {
      l.sel = !l.ign;
    });
  };
  ACT.impnone = () => {
    imp.linhas.forEach(l => {
      l.sel = false;
    });
  };
  ACT.impnew = () => {
    imp.linhas.forEach(l => {
      l.sel = !l.ign && !l.dup;
    });
  };
  ACT.impcancel = () => {
    if (imp && imp.novo) {
      db.accounts = db.accounts.filter(a => a.id !== imp.novo);
      db.cards = db.cards.filter(c => c.id !== imp.novo);
    }
    imp = null;
  };
  ACT.imppaste = () => {
    const t = ($('#imp-paste') || {}).value || '';
    if (t.trim()) impLoad(t, 'texto colado');
    else toast('Cole o conteúdo do extrato');
  };
  ACT.impremap = () => {
    const g = id => {
        const v = ($('#' + id) || {}).value;
        return v === '' || v === undefined ? undefined : +v;
      },
      map = {};
    ['data', 'desc', 'valor', 'id', 'credito', 'debito'].forEach(p => {
      const v = g('cm-' + p);
      if (v !== undefined) map[p] = v;
    });
    if (
      map.data === undefined ||
      (map.valor === undefined && map.credito === undefined && map.debito === undefined)
    )
      return toast('Escolha a coluna de data e a de valor (ou crédito/débito)');
    const r = Extrato.parseCSV(imp.texto, {
      delim: $('#cm-delim').value,
      map,
      modo: $('#cm-modo').value,
      h: imp.r.csv.h
    });
    if (!r.linhas.length) return toast('Nenhum lançamento com essas colunas');
    imp.r = r;
    imp.invTouched = false;
    impBuild();
  };
  ACT.demo = () => {
    const d = n => iso(today.getFullYear(), today.getMonth(), Math.min(n, today.getDate())),
      fmt = s => s.split('-').reverse().join('/');
    impLoad(
      `Extrato;Conta corrente\nData;Lançamento;Valor (R$)\n${fmt(d(1))};Uber *Viagem;-23,90\n${fmt(d(1))};Padaria Central;-18,50\n${fmt(d(2))};Pix recebido Maria;250,00\n${fmt(d(3))};Farmácia São João;-64,30\n${fmt(d(3))};Spotify;-23,90\n${fmt(d(4))};Supermercado Assaí;-212,45`,
      'extrato-exemplo.csv'
    );
  };

  function impFaturaAlvo(l, contaId) {
    let best = null;
    db.cards
      .filter(c => c.conta === contaId || !db.cards.some(x => x.conta === contaId))
      .forEach(c => {
        const fk = faturaFor(l.data, c);
        [keyAdd(fk, -1), fk, keyAdd(fk, 1)].forEach(k => {
          if (paga(c, k)) return;
          const dd = Math.abs(diffDays(l.data, vencDe(k, c)));
          if (dd <= 12 && (!best || dd < best.dd)) best = { c, k, dd };
        });
      });
    return best;
  }
  function impExecutar() {
    const isCard = impIsCard(),
      id = impTargetId(),
      batch = 'ib' + Date.now(),
      sel = imp.linhas.filter(l => l.sel && !l.ign);
    if (!sel.length) return;
    db.regras = db.regras || {};
    db.importacoes = db.importacoes || [];
    db.impMap = db.impMap || {};
    let n = 0,
      semFatura = 0,
      faturas = 0;
    sel.forEach((l, k) => {
      const base = { imp: batch };
      if (l.id) base.fitid = l.id;
      const uid = Date.now() + 'x' + k;
      if (isCard) {
        const c = {
          id: 'p' + uid,
          cartao: id,
          data: l.data,
          desc: l.desc,
          total: Math.round(-l.valor * 100) / 100,
          n: 1,
          cat: l.cat,
          ...base
        };
        if (l.valor > 0) c.estorno = true;
        db.compras.push(c);
      } else if (l.cat === 'fatura' && l.valor < 0) {
        const f = impFaturaAlvo(l, id),
          t = { id: 't' + uid, data: l.data, desc: l.desc, valor: l.valor, conta: id, ...base };
        if (f) {
          t.cat = 'fatura';
          t.fatura = { cartao: f.c.id, key: f.k };
          db.faturas[f.c.id + '|' + f.k] = { paga: true, em: l.data, conta: id, txId: t.id };
          faturas++;
        } else {
          t.cat = 'outros';
          semFatura++;
        }
        db.tx.push(t);
      } else
        db.tx.push({
          id: 't' + uid,
          data: l.data,
          desc: l.desc,
          valor: l.valor,
          cat: l.cat,
          conta: id,
          ...base,
          ...(l.abre && l.baixa ? l.abre.link : {})
        });
      n++;
      if (l.edited) {
        const kk = impK(l.desc);
        if (kk && kk !== 'm|') db.regras[kk] = l.cat;
      }
    });
    if (imp.r.info && imp.r.info.acct) db.impMap[imp.r.info.acct] = imp.target;
    const s = impStats(),
      dts = sel.map(l => l.data).sort(),
      alvoNome = isCard ? 'Cartão ' + cardOf(id).nome : accOf(id).nome;
    db.importacoes.unshift({
      id: batch,
      em: TODAY,
      nome: imp.nome,
      tipo: imp.r.tipo,
      alvo: imp.target,
      alvoNome,
      n,
      dup: s.dup,
      ign: s.ign,
      de: dts[0],
      ate: dts[dts.length - 1]
    });
    let conf = '';
    if (!isCard && imp.r.info) {
      const sl = imp.r.info.saldos || (imp.r.info.saldo && imp.r.info.saldo.data ? [imp.r.info.saldo] : null);
      conf = confereHtml(confere(id, sl, []), true);
    }
    save();
    const alvo = imp.target,
      p0 = parseISO(dts[0]);
    imp = null;
    sheet(
      `<h3>Importação concluída<button data-act="close">×</button></h3><p><b>${n}</b> lançamento${n === 1 ? '' : 's'} importado${n === 1 ? '' : 's'}${s.dup ? `, ${s.dup} já existente${s.dup > 1 ? 's' : ''} ignorado${s.dup > 1 ? 's' : ''}` : ''}.</p>${faturas ? `<p class="small muted">${faturas} pagamento${faturas > 1 ? 's' : ''} de fatura vinculado${faturas > 1 ? 's' : ''} ao cartão (a fatura ficou como paga).</p>` : ''}${semFatura ? `<p class="small neg">${semFatura} pagamento(s) de fatura sem fatura correspondente entraram como despesa. Importe o extrato do cartão e confira.</p>` : ''}${conf}<div class="actions"><button class="btn ghost" id="im-undo">Desfazer</button><button class="btn" id="im-ver">Ver lançamentos</button></div>`
    );
    syncNote();
    $('#im-undo').onclick = () => {
      impDesfazer(batch);
      closeSheet();
      render();
      toast('Importação desfeita');
    };
    $('#im-ver').onclick = () => {
      closeSheet();
      sub = null;
      if (alvo[0] === 'a') {
        tab = 'tx';
        acc = alvo;
        ym = { y: p0.y, m: p0.m };
      } else {
        tab = 'acc';
        accSeg = 'cartoes';
        det = { tipo: 'card', id: alvo.slice(2) };
        fk = null;
      }
      goTop = true;
      render();
    };
    render();
  }
  function impDesfazer(batch) {
    const ids = new Set(db.tx.filter(t => t.imp === batch).map(t => t.id));
    Object.keys(db.faturas).forEach(k => {
      if (ids.has(db.faturas[k].txId)) delete db.faturas[k];
    });
    db.tx = db.tx.filter(t => t.imp !== batch);
    db.compras = db.compras.filter(c => c.imp !== batch);
    db.importacoes = (db.importacoes || []).filter(b => b.id !== batch);
    save();
  }
  ACT.impdo = () => impExecutar();
  ACT.impundo = (b, d) => {
    const x = (db.importacoes || []).find(i => i.id === d.id);
    if (
      !confirm(
        'Excluir a importação' +
          (x ? ' "' + x.nome + '" (' + x.n + ' lançamentos)' : '') +
          '? Os lançamentos dela serão removidos.'
      )
    )
      return;
    const snap = snapDb();
    impDesfazer(d.id);
    toastUndo('Importação excluída', snap);
  };

