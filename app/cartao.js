/* Cartão de crédito: melhor dia de compra, simulador de parcelamento, assinaturas, mapa de parcelas e rotativo.
   Módulo sem DOM (usado pelo app e pelos testes). Datas ISO (AAAA-MM-DD) e competências 'AAAA-MM'. */
(function (root) {
  const r2 = v => Math.round(v * 100) / 100;
  const pad = n => String(n).padStart(2, '0');
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  const parte = k => ({ y: +k.slice(0, 4), m: +k.slice(5, 7) - 1 });
  const keyOf = (y, m) => {
    const t = y * 12 + m;
    return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
  };
  const keyAdd = (k, n) => {
    const p = parte(k);
    return keyOf(p.y, p.m + n);
  };
  const isoDe = (y, m, d) => {
    const t = y * 12 + m,
      yy = Math.floor(t / 12),
      mm = ((t % 12) + 12) % 12;
    return `${yy}-${pad(mm + 1)}-${pad(Math.min(d, dim(yy, mm)))}`;
  };
  const dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
  /** Fatura (competência = mês de fechamento) em que uma compra feita em `data` cai. */
  function faturaDe(data, card) {
    const y = +data.slice(0, 4),
      m = +data.slice(5, 7) - 1,
      d = +data.slice(8, 10);
    return keyOf(y, m + (d > card.fecha ? 1 : 0));
  }
  const fechaDe = (key, card) => {
    const p = parte(key);
    return isoDe(p.y, p.m, card.fecha);
  };
  const vencDe = (key, card) => {
    const p = parte(key);
    return isoDe(p.y, p.m + (card.vence > card.fecha ? 0 : 1), card.vence);
  };

  /** Quando vale comprar: dia a partir do qual a compra vai para a fatura seguinte e quanto tempo se tem para pagar. */
  function melhorDia(card, hoje) {
    const key = faturaDe(hoje, card),
      fecha = fechaDe(key, card),
      venc = vencDe(key, card),
      p = parte(key),
      dia = card.fecha + 1,
      // compra feita no dia seguinte ao fechamento: cai na fatura seguinte e vence 30 dias depois do fechamento + folga
      prox = keyAdd(key, 1),
      melhorPrazo = dias(isoDe(p.y, p.m, Math.min(dia, dim(p.y, p.m))), vencDe(prox, card));
    return {
      dia: dia > 31 ? 1 : dia,
      fechaEm: dias(hoje, fecha),
      fatura: key,
      vence: venc,
      prazoHoje: dias(hoje, venc),
      prazoMelhor: melhorPrazo
    };
  }
  /** Ordena os cartões pelo prazo que uma compra feita hoje dá até o pagamento. */
  function melhorCartao(cards, hoje) {
    return cards
      .map(c => ({ card: c, ...melhorDia(c, hoje) }))
      .sort((a, b) => b.prazoHoje - a.prazoHoje);
  }

  /** Simula uma compra: o que ela faz com cada fatura, com o limite e (opcional) com o teto da fatura.
      totais: { 'AAAA-MM': total já previsto na fatura } · usado: limite já usado · limite: limite do cartão. */
  function simula({ valor, n, card, hoje, totais, usado, limite, teto }) {
    n = Math.max(1, n | 0);
    const base = faturaDe(hoje, card),
      v = r2(valor / n),
      rows = [];
    let soma = 0;
    for (let i = 0; i < n; i++) {
      const par = i === n - 1 ? r2(valor - soma) : v;
      soma += par;
      const key = keyAdd(base, i),
        antes = r2((totais && totais[key]) || 0);
      rows.push({ key, parcela: par, antes, depois: r2(antes + par), venc: vencDe(key, card), acimaTeto: !!teto && antes + par > teto });
    }
    const depoisUso = r2((usado || 0) + valor);
    return {
      rows,
      parcela: v,
      usadoDepois: depoisUso,
      dispDepois: r2((limite || 0) - depoisUso),
      estoura: !!limite && depoisUso > limite,
      acimaTeto: rows.some(r => r.acimaTeto),
      maior: rows.reduce((m, r) => (r.depois > m.depois ? r : m), rows[0])
    };
  }

  const norm = s =>
    String(s || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/\d+\s*\/\s*\d+/g, ' ')
      .replace(/[^a-z ]/g, ' ')
      .replace(/\b(pagamento|compra|assinatura|mensalidade|parcela|em|de|do|da|br|com)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  /** Cobranças que se repetem todo mês no cartão. compras: [{desc,total,data,n,estorno,tags}] (já com `cartao`). */
  function assinaturas(compras, hojeKey) {
    const g = {};
    (compras || []).forEach(c => {
      if (c.estorno || (c.n || 1) > 1 || !(c.total > 0) || (c.tags || []).includes('rotativo')) return;
      const k = norm(c.desc);
      if (k.length < 3) return;
      (g[k] = g[k] || []).push({ mes: c.data.slice(0, 7), v: c.total, nome: c.desc });
    });
    const out = [];
    Object.entries(g).forEach(([k, l]) => {
      const porMes = {};
      l.forEach(x => (porMes[x.mes] = x));
      const meses = Object.keys(porMes).sort();
      if (meses.length < 3) return;
      const ult = meses[meses.length - 1];
      if (hojeKey && Math.abs(parte(hojeKey).y * 12 + parte(hojeKey).m - (parte(ult).y * 12 + parte(ult).m)) > 1) return;
      // meses seguidos nos últimos 3
      const seguidos = [0, 1, 2].every(i => porMes[keyAdd(ult, -i)]);
      if (!seguidos) return;
      const vs = meses.map(m => porMes[m].v),
        min = Math.min(...vs),
        max = Math.max(...vs);
      if (max > min * 1.6) return; // valor muito variável: provavelmente compra comum (mercado, app de comida)
      const first = vs[0],
        last = vs[vs.length - 1];
      out.push({
        nome: porMes[ult].nome,
        valor: r2(last),
        meses: meses.length,
        ultimo: ult,
        subiu: last > first * 1.05 ? Math.round((last / first - 1) * 100) : 0
      });
    });
    return out.sort((a, b) => b.valor - a.valor);
  }

  /** Mapa de parcelas: quanto de parcelamento pesa em cada fatura e quanto "libera" quando algum termina.
      itens: [{fat:'AAAA-MM', v:valor>0}] só das compras parceladas. */
  function mapaParcelas(itens, de, meses) {
    const tot = {};
    (itens || []).forEach(i => (tot[i.fat] = (tot[i.fat] || 0) + i.v));
    const out = [];
    let ant = tot[de] || 0;
    for (let i = 0; i < meses; i++) {
      const k = keyAdd(de, i),
        t = r2(tot[k] || 0);
      out.push({ key: k, total: t, libera: i > 0 && t < ant - 0.005 ? r2(ant - t) : 0 });
      ant = t;
    }
    return out;
  }

  /** Quanto custa não pagar a fatura toda: mínimo no rotativo, pagar o que der e parcelar. juros em % a.m. */
  function opcoesFatura(total, juros, minPct = 15) {
    const j = juros / 100,
      out = [{ id: 'total', nome: 'Pagar tudo', pago: r2(total), jurosTotal: 0, meses: 1, parcela: r2(total) }];
    // só o mínimo todo mês (o restante rola com juros); para quando o saldo fica pequeno ou passa de 36 meses
    let saldo = total,
      pago = 0,
      m = 0;
    while (saldo > 1 && m < 36) {
      const min = Math.max(saldo * (minPct / 100), Math.min(saldo, 30));
      pago += min;
      saldo = (saldo - min) * (1 + j);
      m++;
    }
    out.push({ id: 'minimo', nome: `Só o mínimo (${minPct}%) todo mês`, pago: r2(pago + (saldo > 1 ? saldo : 0)), jurosTotal: r2(pago + (saldo > 1 ? saldo : 0) - total), meses: m, parcela: null, emAberto: saldo > 1 ? r2(saldo) : 0 });
    [6, 12].forEach(n => {
      const pmt = j > 0 ? (total * j) / (1 - Math.pow(1 + j, -n)) : total / n;
      out.push({ id: 'parc' + n, nome: `Parcelar em ${n}x`, pago: r2(pmt * n), jurosTotal: r2(pmt * n - total), meses: n, parcela: r2(pmt) });
    });
    return out;
  }
  /** Desconto estimado ao antecipar uma parcela `k` meses (juros proporcionais). */
  const descontoAntecipar = (parcela, k, jurosMes) => r2(parcela - parcela / Math.pow(1 + jurosMes / 100, k));
  /** Média das últimas `n` faturas fechadas antes de `key` (ignora meses zerados). */
  function mediaFaturas(totais, key, n = 3) {
    const v = [];
    for (let i = 1; i <= 6 && v.length < n; i++) {
      const t = totais[keyAdd(key, -i)];
      if (t > 0) v.push(t);
    }
    return v.length ? r2(v.reduce((s, x) => s + x, 0) / v.length) : 0;
  }
  const toks = s => new Set(norm(s).split(' ').filter(w => w.length > 2));
  const afin = (a, b) => {
    const x = toks(a),
      y = toks(b);
    if (!x.size || !y.size) return 0;
    let c = 0;
    x.forEach(w => y.has(w) && c++);
    return c / Math.min(x.size, y.size);
  };
  /** Compara a fatura do banco com o que está lançado no app. ext/app: [{data, desc, valor>0, id?}].
      Casa primeiro valor igual (de preferência com a mesma descrição e datas próximas), depois valor diferente com descrição igual. */
  function conferir(ext, app) {
    const livres = app.map((a, i) => ({ ...a, i, uso: false })),
      ok = [],
      sobraE = [];
    const cand = (e, f) =>
      livres
        .filter(a => !a.uso && f(a))
        .map(a => ({ a, sc: afin(e.desc, a.desc) * 10 - Math.abs(dias(e.data, a.data)) / 10 }))
        .sort((x, y) => y.sc - x.sc)[0];
    ext.forEach(e => {
      const m = cand(e, a => Math.abs(a.valor - e.valor) < 0.005 && Math.abs(dias(e.data, a.data)) <= 10);
      if (m) {
        m.a.uso = true;
        ok.push({ e, a: m.a });
      } else sobraE.push(e);
    });
    const difer = [],
      soExt = [];
    sobraE.forEach(e => {
      const m = cand(e, a => afin(e.desc, a.desc) >= 0.6 && Math.abs(dias(e.data, a.data)) <= 10);
      if (m) {
        m.a.uso = true;
        difer.push({ e, a: m.a, dif: r2(e.valor - m.a.valor) });
      } else soExt.push(e);
    });
    const soApp = livres.filter(a => !a.uso);
    const somaE = r2(ext.reduce((t, x) => t + x.valor, 0)),
      somaA = r2(app.reduce((t, x) => t + x.valor, 0));
    return { ok, difer, soExt, soApp, somaE, somaA, dif: r2(somaE - somaA) };
  }
  const api = { conferir, faturaDe, fechaDe, vencDe, melhorDia, melhorCartao, simula, assinaturas, mapaParcelas, opcoesFatura, descontoAntecipar, mediaFaturas, keyAdd, dias };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Cartao = api;
})(typeof window !== 'undefined' ? window : globalThis);
