  /* ---------- Derivados ---------- */
  let pessoa = 'all',
    showSearch = false,
    tab = 'home',
    sub = null,
    ym = { y: today.getFullYear(), m: today.getMonth() };
  let filtro = 'todos',
    busca = '',
    acc = 'all',
    accSeg = 'contas',
    planSeg = 'orc',
    det = null,
    fk = null,
    impAcc = null,
    goTop = false;
  const compKey = t => t.comp || t.data.slice(0, 7);
  const monthOf = t => t.data.slice(0, 7) === ymKey(ym.y, ym.m);
  const isFlux = t => !t.transf && !t.fatura && !t.invest && !t.reemb && !t.ret && !(meiOn() && empOf(t));
  const contasLivres = () => pfContas().filter(a => a.tipo !== 'beneficio');
  const pfContas = () => db.accounts.filter(a => !(meiOn() && a.mei));
  const pfCards = () => db.cards.filter(c => !(meiOn() && c.corp));
  function empOf(t) {
    if (t.emp !== undefined) return !!t.emp;
    if (t.cartao) {
      const k = cardOf(t.cartao);
      return !!(k && k.corp);
    }
    const a = t.conta ? accOf(t.conta) : null;
    return !!(a && a.mei);
  }
  const quemOf = t => t.quem || (origemOf(t) || {}).dono || 'comum';
  const pessoaNome = id =>
    id === 'comum' ? 'Compartilhado' : (db.pessoas.find(p => p.id === id) || {}).nome || '';
  /* valor efetivo: considera rateio (só a minha parte) e estorno (reduz despesa) */
  /* Rateio: enquanto os outros não devolvem, tudo saiu do seu bolso; cada reembolso recebido reduz o seu gasto até sobrar só a sua parte. */
  const minhaParte = (src, tot) =>
    src.minha != null && src.minha >= 0 && src.minha <= tot ? src.minha : tot / src.rachar;
  const racFrac = t => {
    if (t.valor >= 0 || t.estorno) return 0;
    const src = rachaSrc(t.id);
    if (!src || !(src.rachar > 1)) return 0;
    const f = rachaFalta(src);
    return f > 0 ? Math.min(1, rachaResta(src) / f) : 0;
  };
  const eff = t =>
    t.rachar > 1 && (t.valor < 0 || t.estorno)
      ? (() => {
          const fr = minhaParte(t, Math.abs(t.valor)) / Math.abs(t.valor);
          return t.valor * (fr + (1 - fr) * racFrac(t));
        })()
      : t.valor;
  const rd = l => {
    let r = 0,
      d = 0;
    l.forEach(t => {
      if (!isFlux(t)) return;
      const v = eff(t);
      if (t.estorno) d -= v;
      else if (v > 0) r += v;
      else d -= v;
    });
    return { r, d };
  };
  const sum = a => a.reduce((s, t) => s + t.valor, 0);
  const saldo = a => Math.round((a.inicial + sum(db.tx.filter(t => t.conta === a.id))) * 100) / 100;
  const allTx = () => {
    const o = db.tx.slice();
    db.cards.forEach(c => cardParcelas(c).forEach(p => o.push(p)));
    return o;
  };
  const scope = () => {
    let l = allTx();
    if (acc.startsWith('a:')) l = l.filter(t => t.conta === acc.slice(2));
    else if (acc.startsWith('c:')) l = l.filter(t => t.cartao === acc.slice(2));
    if (db.prefs.familia && pessoa !== 'all') l = l.filter(t => quemOf(t) === pessoa);
    return l;
  };
  function gastosPorCat(list) {
    const o = {};
    list.forEach(t => {
      if (!isFlux(t)) return;
      const v = eff(t);
      if (!(t.estorno || v < 0)) return;
      const amt = -v;
      if (t.parts && t.parts.length) {
        const tot = t.parts.reduce((s, p) => s + p.valor, 0) || 1;
        t.parts.forEach(p => {
          o[p.cat] = (o[p.cat] || 0) + (amt * p.valor) / tot;
        });
      } else o[t.cat] = (o[t.cat] || 0) + amt;
    });
    return o;
  }
  const paga = (card, key) => !!db.faturas[card.id + '|' + key];
  function cardStats(card) {
    const atual = faturaFor(TODAY, card);
    let usado = 0,
      fechada = 0,
      aberta = 0,
      futuras = 0;
    cardParcelas(card).forEach(p => {
      if (paga(card, p.fat)) return;
      const v = -p.valor;
      usado += v;
      if (p.fat < atual) fechada += v;
      else if (p.fat === atual) aberta += v;
      else futuras += v;
    });
    return { atual, usado, fechada, aberta, futuras, disp: card.limite - usado };
  }
  function keysOf(card) {
    const ks = new Set([faturaFor(TODAY, card)]);
    cardParcelas(card).forEach(p => ks.add(p.fat));
    return [...ks].sort();
  }
  function faturaInfo(card, key) {
    const parcelas = cardParcelas(card).filter(p => p.fat === key);
    parcelas.sort((a, b) => b.data.localeCompare(a.data));
    const total = Math.round(-sum(parcelas) * 100) / 100,
      fecha = fechaDe(key, card),
      venc = vencDe(key, card),
      atual = faturaFor(TODAY, card),
      pg = db.faturas[card.id + '|' + key];
    const status = pg
      ? 'paga'
      : key > atual
        ? 'futura'
        : TODAY > venc
          ? 'vencida'
          : TODAY > fecha
            ? 'fechada'
            : 'aberta';
    return { key, parcelas, total, fecha, venc, status, pg };
  }

