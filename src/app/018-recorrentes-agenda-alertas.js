  /* ---------- Recorrentes, agenda, projeção e alertas ---------- */
  const keyAddDays = (d, n) => {
    const t = new Date(d + 'T12:00:00');
    t.setDate(t.getDate() + n);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  };
  const diffDays = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const curKey = () => ymKey(today.getFullYear(), today.getMonth());
  const monthsBetween = (a, b) => {
    const x = keyParts(a),
      y = keyParts(b);
    return (y.y - x.y) * 12 + y.m - x.m;
  };
  const firstDate = () =>
    db.tx.filter(t => !(meiOn() && empOf(t))).reduce((m, t) => (t.data < m ? t.data : m), '9999-99-99');
  const divPagas = d => (d.pagasAntes || 0) + db.tx.filter(t => t.divida === d.id).length;
  const divSaldo = d => {
    const k = d.parcelas - divPagas(d),
      r = d.taxa / 100;
    if (k <= 0) return 0;
    return r ? (d.valorParcela * (1 - Math.pow(1 + r, -k))) / r : d.valorParcela * k;
  };
  /** Lançamento que pagou a recorrência naquele mês. Ignora vínculos incoerentes (um lançamento de parcela ou de
   *  muitos meses antes marcado por engano como o pagamento do mês), que fariam a conta sumir dos previstos. */
  const recReal = (r, key) =>
    db.tx.find(
      t => t.rec === r.id && t.recMes === key && !t.divida && !t.parc && t.data.slice(0, 7) >= keyAdd(key, -2)
    ) || null;
  function ocorrencias(key) {
    const out = [],
      p = keyParts(key),
      dt = dia => iso(p.y, p.m, Math.min(dia, dim(p.y, p.m)));
    db.recorr.forEach(r => {
      if (r.inicio && key < r.inicio.slice(0, 7)) return;
      if (r.fim && key > r.fim.slice(0, 7)) return;
      if ((r.pulos || []).includes(key) && !recReal(r, key)) return;
      out.push({
        id: `rec|${r.id}|${key}`,
        r,
        key,
        data: dt(r.dia),
        real: recReal(r, key)
      });
    });
    db.dividas.forEach(d => {
      const real = db.tx.find(t => t.divida === d.id && t.recMes === key) || null,
        rest = d.parcelas - divPagas(d),
        off = monthsBetween(curKey(), key);
      if (
        real ||
        (off >= 0 && off < rest + (db.tx.some(t => t.divida === d.id && t.recMes === curKey()) ? 1 : 0))
      )
        out.push({ id: `rec|${d.id}|${key}`, d, key, data: dt(d.dia), real });
    });
    return out;
  }
  const occPseudo = o =>
    o.r
      ? {
          id: o.id,
          data: o.data,
          desc: o.r.nome,
          valor: o.r.tipo === 'in' ? o.r.valor : -o.r.valor,
          cat: o.r.cat,
          conta: o.r.conta,
          previsto: true
        }
      : {
          id: o.id,
          data: o.data,
          desc: `${o.d.nome} (${divPagas(o.d) + 1}/${o.d.parcelas})`,
          valor: -o.d.valorParcela,
          cat: o.d.cat || 'divida',
          conta: o.d.conta,
          previsto: true
        };
  const occsValidas = key => {
    let fd = firstDate();
    if (fd === '9999-99-99') fd = TODAY.slice(0, 7) + '-01';
    return ocorrencias(key).filter(o => o.real || o.data >= fd);
  };
  function previstosMes() {
    return occsValidas(ymKey(ym.y, ym.m))
      .filter(o => !o.real)
      .map(occPseudo);
  }
  function contasLiquidas() {
    return pfContas().filter(
      a =>
        (a.tipo === 'corrente' || a.tipo === 'carteira') &&
        (acc.startsWith('a:') ? acc === 'a:' + a.id : true) &&
        (!db.prefs.familia || pessoa === 'all' || (a.dono || 'comum') === pessoa)
    );
  }
  /** Camada única de compromissos futuros: contas recorrentes, parcelas de dívidas e faturas de cartão ainda não pagas.
   *  Projeção, próximos vencimentos e alertas leem daqui, para todas as telas concordarem. */
  function compromissos(ate = 2) {
    const out = abertos(ate).map(o => ({ ...o, origem: o.link && o.link.rec ? 'recorr' : 'divida' }));
    db.cards.forEach(c => {
      const atual = faturaFor(TODAY, c);
      keysOf(c).forEach(k => {
        if (paga(c, k) || (ate <= 0 && k > atual)) return;
        const fi = faturaInfo(c, k);
        if (fi.total <= 0) return;
        out.push({
          id: `fat|${c.id}|${k}`,
          origem: 'fatura',
          key: k,
          data: fi.venc,
          nome: `Fatura ${c.nome}`,
          valor: fi.total,
          tipo: 'out',
          conta: c.conta,
          cartao: c.id,
          fi,
          aberta: fi.status === 'aberta',
          noPeriodo: k <= atual
        });
      });
    });
    return out.sort((x, y) => x.data.localeCompare(y.data));
  }
  function projecao(h = 0) {
    const key = curKey(),
      p = keyParts(key),
      z = addM(p.y, p.m, h),
      fim = iso(z.y, z.m, dim(z.y, z.m)),
      ids = contasLiquidas().map(a => a.id);
    const liquido = contasLiquidas().reduce((s, a) => s + saldo(a), 0);
    const todos = compromissos(h).filter(o => ids.includes(o.conta) && o.data <= fim),
      pend = todos.filter(o => o.origem !== 'fatura');
    const entradas = pend.filter(o => o.tipo === 'in').reduce((s, o) => s + o.valor, 0),
      saidas = pend.filter(o => o.tipo !== 'in').reduce((s, o) => s + o.valor, 0);
    const faturas = todos.filter(o => o.origem === 'fatura').reduce((s, o) => s + o.valor, 0);
    const projetado = liquido + entradas - saidas - faturas,
      diasRest = diffDays(TODAY, fim) + 1;
    return { liquido, entradas, saidas, faturas, projetado, diasRest, fim, pend };
  }
  let projH = 0;
  ACT.projh = (b, d) => {
    projH = +d.v;
  };
  /* chave estável do alerta: ignora valores e prazos, que mudam todo dia, e fica com o assunto (fatura, cartão, conta, mês) */
  const alertKey = a =>
    (a.go || '') +
    '|' +
    String(a.txt)
      .replace(/R\$\s?-?[\d.,]+/g, '')
      .replace(/\d+\s?%/g, '')
      .replace(/\b(em|há)\s+\d+\s+dias?\b/g, '')
      .replace(/\b(hoje|amanhã)\b/g, '')
      .replace(/vencida|venceu|vence/g, 'vence')
      .replace(/\s+/g, ' ')
      .trim();
  const alertIgn = () => (db.prefs.alertIgn = db.prefs.alertIgn || {});
  const alertas = () => alertasAll().filter(a => !alertIgn()[alertKey(a)]);
  function alertasAll() {
    const out = [],
      key = curKey(),
      push = (sev, txt, go) => out.push({ sev, txt, go });
    db.cards.forEach(c => {
      const st = cardStats(c);
      keysOf(c)
        .filter(k => !paga(c, k) && k <= st.atual)
        .forEach(k => {
          const fi = faturaInfo(c, k);
          if (fi.total <= 0 || fi.status === 'aberta') return;
          const dd = diffDays(TODAY, fi.venc);
          if (dd < 0)
            push(
              'danger',
              `Fatura ${c.nome} (${mesAno(k)}) vencida há ${-dd} dia${-dd > 1 ? 's' : ''}: ${brl(fi.total)}`,
              'card:' + c.id
            );
          else if (dd <= 7)
            push(
              'warn',
              `Fatura ${c.nome} vence ${dd === 0 ? 'hoje' : dd === 1 ? 'amanhã' : 'em ' + dd + ' dias'}: ${brl(fi.total)}`,
              'card:' + c.id
            );
        });
      const pct = Math.round((st.usado / c.limite) * 100);
      if (pct >= 80)
        push(
          pct >= 100 ? 'danger' : 'warn',
          `Limite do ${c.nome} em ${pct}% (disponível ${brl(st.disp)})`,
          'card:' + c.id
        );
      const fa = faturaInfo(c, st.atual).total,
        media = Cartao.mediaFaturas(cartTotais(c, null, true), st.atual);
      if (isPro() && c.teto > 0 && fa >= c.teto * 0.9)
        push(fa >= c.teto ? 'danger' : 'warn', `Fatura do ${c.nome} em ${Math.round((fa / c.teto) * 100)}% do teto (${brl(c.teto)})`, 'card:' + c.id);
      else if (media > 0 && fa > media * 1.25 && fa - media >= 100)
        push('warn', `Fatura do ${c.nome} está ${Math.round((fa / media - 1) * 100)}% acima da média (${brl(media)})`, 'card:' + c.id);
    });
    const gp = gastosPorCat(allTx().filter(t => compKey(t) === key));
    CATS.filter(c => !db.prefs.orcOff && c.tipo === 'out' && orcLim(c.id, key) > 0).forEach(c => {
      const pc = ((gp[c.id] || 0) / orcLim(c.id, key)) * 100;
      if (pc >= 100) push('danger', `Orçamento de ${c.nome} estourado (${Math.round(pc)}%)`, 'orc');
      else if (pc >= 85) push('warn', `Orçamento de ${c.nome} em ${Math.round(pc)}%`, 'orc');
    });
    if (isPro() && !db.prefs.orcOff)
      orcAnalise(today.getFullYear(), today.getMonth())
        .rows.filter(r => r.pr && r.pr.estoura)
        .forEach(r => push('warn', `No ritmo atual, ${r.c.nome} deve passar do limite do mês`, 'orc'));
    occsValidas(key)
      .filter(o => !o.real)
      .forEach(o => {
        const dd = diffDays(TODAY, o.data),
          t = occPseudo(o);
        if (t.valor > 0) return;
        if (dd < 0)
          push('danger', `${t.desc} venceu há ${-dd} dia${-dd > 1 ? 's' : ''} (${brl(-t.valor)})`, 'agenda');
        else if (dd <= 3)
          push(
            'warn',
            `${t.desc} vence ${dd === 0 ? 'hoje' : dd === 1 ? 'amanhã' : 'em ' + dd + ' dias'} (${brl(-t.valor)})`,
            'agenda'
          );
      });
    if (db.accounts.length) {
      const pj = projecao();
      if (pj.projetado < 0)
        push('danger', `Saldo projetado negativo no fim do mês: ${brl(pj.projetado)}`, 'agenda');
    }
    if (!AS && BIZ && BIZ.invites && BIZ.invites.length)
      push('info', `${esc(BIZ.invites[0].from.handle ? '@' + BIZ.invites[0].from.handle : BIZ.invites[0].from.email)} convidou você para dividir a gestão de um MEI`, 'biz');
    if (!AS && CASA && CASA.invites && CASA.invites.length)
      push(
        'info',
        `${esc(CASA.invites[0].from.handle ? '@' + CASA.invites[0].from.handle : CASA.invites[0].from.email)} convidou você para uma casa compartilhada`,
        'casa'
      );
    if (!AS && nPend().length)
      push(
        'info',
        `${nPend().length} notificação${nPend().length > 1 ? 'ões' : ''} do banco para confirmar`,
        'notif'
      );
    valeContas().forEach(a => {
      const i = valeInfo(a);
      if (i.acaba)
        push(
          'warn',
          `O vale ${esc(a.nome)} deve acabar antes do próximo crédito (saldo ${brl(i.saldoA)}). Tente gastar até ${brl(Math.max(0, i.porDia))} por dia.`,
          'home'
        );
    });
    padroesAlertas(push);
    meiAlertas(push);
    db.invest.forEach(i => {
      if (i.auto) return;
      const h = (i.hist || []).slice(-1)[0];
      if (i.atual > 0 && (!h || h.mes < keyAdd(curKey(), -1)))
        push(
          'info',
          `Atualize o valor de ${esc(i.nome)}: o último registro é de ${h ? mesAno(h.mes) : 'antes de começar'}`,
          'pat'
        );
    });
    if (!AS)
      [keyAdd(key, -1), key].forEach(k => {
        const r = (db.revisoes || {})[k];
        if (r && r.pend)
          push('warn', `A CM deixou uma pendência em ${mesAno(k)}: ${esc(r.pend).slice(0, 80)}`, 'rev');
      });
    if (orcOn() && (db.pessoas.length > 1 || casaOn())) {
      const L = orcPes();
      orcPesLinhas(curKey()).forEach(r => {
        if (L[r.id] > 0 && r.g > L[r.id]) push('warn', `${esc(r.nome)} passou do limite do mês: ${brl(r.g)} de ${brl(L[r.id])}`, 'orc');
      });
    }
    if (saveFail) push('danger', 'Os últimos lançamentos não foram gravados neste aparelho. Baixe um backup agora.', 'bkp');
    else if (!AS && !(SYNC && SYNC.loggedIn()) && db.tx.length >= 10 && (!db.prefs.ultBackup || diffDays(db.prefs.ultBackup, TODAY) > 14))
      push('info', 'Seus dados estão só neste aparelho e o último backup tem mais de 14 dias. Baixe uma cópia ou crie uma conta.', 'bkp');
    const o = { danger: 0, warn: 1, info: 2 };
    return out.sort((a, b) => o[a.sev] - o[b.sev]);
  }
  const alertRow = (a, i) =>
    `<div class="alert ${a.sev}" data-act="alertgo" data-i="${i}"><i></i><span>${a.txt}</span><button type="button" class="alx" data-act="alertign" data-i="${i}" aria-label="Ignorar este alerta" title="Ignorar">×</button></div>`;
  ACT.alertign = (b, d) => {
    const a = alertas()[+d.i];
    if (!a) return;
    alertIgn()[alertKey(a)] = TODAY;
    save();
    toast('Alerta ignorado. Dá para restaurar em Alertas e avisos.');
    if ($('#sheet') && /Alertas e avisos/.test(($('#sheet').innerText || '').slice(0, 40))) alertasSheet();
  };
  ACT.alertignall = () => {
    alertas().forEach(a => (alertIgn()[alertKey(a)] = TODAY));
    save();
    toast('Alertas ignorados');
    alertasSheet();
  };
  ACT.alertrest = () => {
    db.prefs.alertIgn = {};
    save();
    toast('Alertas restaurados');
    alertasSheet();
  };
