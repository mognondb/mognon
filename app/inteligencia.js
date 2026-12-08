/* Padrões nos lançamentos: assinaturas (cobranças mensais), cobranças duplicadas e gasto fora do padrão.
   Módulo sem DOM, usado pelo app e pelos testes. Cada lançamento: { desc, valor (negativo = gasto), data 'AAAA-MM-DD', cat? }. */
(function (root) {
  const norm = s =>
    String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase();
  /** Chave de agrupamento: primeiras palavras da descrição, sem números e símbolos ("Netflix 12/2026" e "Netflix 01/2027" são iguais). */
  const chave = s =>
    norm(s)
      .replace(/[0-9]+/g, ' ')
      .replace(/[^a-z ]/g, ' ')
      .split(/\s+/)
      .filter(x => x.length > 1)
      .slice(0, 3)
      .join(' ');
  const dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

  /** Cobranças que se repetem todo mês (3 ou mais vezes, ~30 dias entre elas, valor parecido). */
  function assinaturas(lancs) {
    const g = {};
    lancs.forEach(t => {
      if (!(t.valor < 0) || !t.data || t.parcela || /\(\d+\/\d+\)|\b\d+\/\d+\b|parcela/i.test(t.desc || '')) return;
      const k = chave(t.desc);
      if (k) (g[k] = g[k] || []).push(t);
    });
    const out = [];
    Object.entries(g).forEach(([k, l]) => {
      l.sort((a, b) => a.data.localeCompare(b.data));
      // um lançamento por mês (a última cobrança do mês)
      const mes = {};
      l.forEach(t => (mes[t.data.slice(0, 7)] = t));
      const ms = Object.values(mes);
      if (ms.length < 3) return;
      const gaps = ms.slice(1).map((t, i) => dias(ms[i].data, t.data));
      if (!gaps.every(d => d >= 24 && d <= 38)) return;
      const vs = ms.map(t => -t.valor),
        med = vs.slice().sort((a, b) => a - b)[Math.floor(vs.length / 2)];
      if (!vs.every(v => Math.abs(v - med) <= med * 0.2)) return;
      const ult = ms[ms.length - 1],
        ant = ms[ms.length - 2];
      out.push({
        chave: k,
        nome: ult.desc,
        valor: -ult.valor,
        ultimo: ult.data,
        vezes: ms.length,
        aumento: -ult.valor > -ant.valor * 1.05 ? -ult.valor + ant.valor : 0
      });
    });
    return out.sort((a, b) => b.valor - a.valor);
  }

  /** Mesma descrição e valor em até 2 dias (compra cobrada duas vezes). Só olha os lançamentos de `desde` em diante. */
  function duplicadas(lancs, desde) {
    const l = lancs.filter(t => t.valor < 0 && t.data).sort((a, b) => a.data.localeCompare(b.data)),
      out = [];
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1],
        b = l[i];
      if (desde && b.data < desde) continue;
      if (
        chave(a.desc) &&
        chave(a.desc) === chave(b.desc) &&
        a.valor === b.valor &&
        dias(a.data, b.data) <= 2 &&
        !a.parcela &&
        !b.parcela
      )
        out.push({ nome: b.desc, valor: -b.valor, data: b.data });
    }
    return out;
  }

  /** Categorias em que o mês atual passou de 1,5x a média dos meses anteriores (e mais de R$ 100). gastos: { 'AAAA-MM': { cat: valor } } */
  function foraDoPadrao(gastos, mesAtual, janela = 3) {
    const ant = Object.keys(gastos)
      .filter(m => m < mesAtual)
      .sort()
      .slice(-janela);
    if (ant.length < 2) return [];
    const atual = gastos[mesAtual] || {},
      out = [];
    Object.entries(atual).forEach(([cat, v]) => {
      const media = ant.reduce((s, m) => s + ((gastos[m] || {})[cat] || 0), 0) / ant.length;
      if (media > 0 && v > media * 1.5 && v - media >= 100) out.push({ cat, valor: v, media });
    });
    return out.sort((a, b) => b.valor - b.media - (a.valor - a.media));
  }

  const api = { assinaturas, duplicadas, foraDoPadrao, chave };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Inteligencia = api;
})(typeof window !== 'undefined' ? window : globalThis);
