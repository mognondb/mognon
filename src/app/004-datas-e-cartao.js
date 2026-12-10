  /* ---------- Datas e lógica de cartão (competência, fechamento, vencimento) ---------- */
  const parseISO = s => {
    const [y, m, d] = s.split('-').map(Number);
    return { y, m: m - 1, d };
  };
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  const addM = (y, m, k) => {
    const t = y * 12 + m + k;
    return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
  };
  const ymKey = (y, m) => `${y}-${pad(m + 1)}`;
  const keyParts = k => {
    const [y, m] = k.split('-').map(Number);
    return { y, m: m - 1 };
  };
  const keyAdd = (key, k) => {
    const p = keyParts(key),
      a = addM(p.y, p.m, k);
    return ymKey(a.y, a.m);
  };
  const addMonths = (s, k) => {
    const { y, m, d } = parseISO(s),
      a = addM(y, m, k);
    return iso(a.y, a.m, Math.min(d, dim(a.y, a.m)));
  };
  const fmtD = s => s.split('-').reverse().slice(0, 2).join('/');
  const mesAno = k => {
    const p = keyParts(k);
    return `${MESES[p.m].slice(0, 3)}/${p.y}`;
  };
  /* A fatura é identificada pelo mês de fechamento (competência). Compra até o dia de fechamento entra na fatura do mês; depois, na seguinte. */
  const faturaFor = (data, card) => {
    const { y, m, d } = parseISO(data),
      a = addM(y, m, d > card.fecha ? 1 : 0);
    return ymKey(a.y, a.m);
  };
  const fechaDe = (key, card) => {
    const p = keyParts(key);
    return iso(p.y, p.m, Math.min(card.fecha, dim(p.y, p.m)));
  };
  const vencDe = (key, card) => {
    const p = keyParts(key),
      a = addM(p.y, p.m, card.vence > card.fecha ? 0 : 1);
    return iso(a.y, a.m, Math.min(card.vence, dim(a.y, a.m)));
  };
  const cardOf = id => db.cards.find(c => c.id === id);
  const accOf = id => db.accounts.find(a => a.id === id);
  function parcelasDe(c, card) {
    card = card || cardOf(c.cartao);
    if (!card) return [];
    const base = c.fat || faturaFor(c.data, card),
      n = c.n,
      v = Math.round((c.total / n) * 100) / 100,
      out = [];
    let soma = 0;
    for (let i = 0; i < n; i++) {
      let val = i === n - 1 ? Math.round((c.total - soma) * 100) / 100 : v;
      soma += val;
      let fat = keyAdd(base, i),
        data = addMonths(c.data, i);
      if (c.ant && i + 1 >= c.ant.de) {
        fat = c.ant.key;
        data = c.ant.data;
        val = Math.round(val * (1 - c.ant.desc / 100) * 100) / 100;
      }
      out.push({
        id: c.id + '#' + (i + 1),
        cid: c.id,
        data,
        desc: n > 1 ? `${c.desc} (${i + 1}/${n})` : c.desc,
        valor: -val,
        cat: c.cat,
        cartao: card.id,
        fat,
        parcela: i + 1,
        n,
        estorno: !!c.estorno,
        tags: c.tags,
        portador: c.portador,
        parts: c.parts,
        rachar: c.rachar,
        anexo: c.anexo,
        quem: c.quem
      });
    }
    return out;
  }
  /* todas as parcelas de um cartão: compras + anuidade (diluída em 12x) */
  function cardParcelas(card, compras) {
    const out = [];
    (compras || db.compras).forEach(c => {
      if (c.cartao === card.id) parcelasDe(c, card).forEach(p => out.push(p));
    });
    if (card.anuidade && card.anuidade.valor > 0) {
      const n = 12,
        v = Math.round((card.anuidade.valor / n) * 100) / 100;
      for (let i = 0; i < n; i++) {
        const key = keyAdd(card.anuidade.desde, i);
        out.push({
          id: 'anu:' + card.id + ':' + key,
          cid: 'anu',
          data: fechaDe(key, card),
          desc: `Anuidade (${i + 1}/${n})`,
          valor: -v,
          cat: 'outros',
          cartao: card.id,
          fat: key,
          parcela: i + 1,
          n,
          sintetico: true,
          tags: ['anuidade']
        });
      }
    }
    return out;
  }

