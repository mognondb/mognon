/* Orçamento avançado: curva de gasto por dia do mês e previsão de estouro. Módulo sem DOM (app e testes). */
(function (root) {
  const r2 = v => Math.round(v * 100) / 100;
  /** itens: [{k:'AAAA-MM', d:dia, v:valor gasto > 0}] de meses passados. Devolve a fração média gasta até cada dia
      (índices 0..diasMes) ou null se houver menos de 2 meses com gasto. */
  function curva(itens, diasMes) {
    const meses = {};
    (itens || []).forEach(i => {
      if (!(i.v > 0)) return;
      const m = (meses[i.k] = meses[i.k] || { tot: 0, dia: {} });
      const d = Math.min(Math.max(1, i.d | 0), 31);
      m.dia[d] = (m.dia[d] || 0) + i.v;
      m.tot += i.v;
    });
    const ks = Object.keys(meses).sort().slice(-6);
    if (ks.length < 2) return null;
    const out = new Array(diasMes + 1).fill(0);
    ks.forEach(k => {
      const m = meses[k];
      let c = 0;
      for (let d = 1; d <= diasMes; d++) {
        c += m.dia[d] || 0;
        out[d] += c / m.tot;
      }
      // dias além de diasMes (ex.: mês de 31 dias numa base de 28) entram no último dia
      for (let d = diasMes + 1; d <= 31; d++) if (m.dia[d]) out[diasMes] += m.dia[d] / m.tot;
    });
    for (let d = 1; d <= diasMes; d++) out[d] = Math.min(1, out[d] / ks.length);
    for (let d = 1; d <= diasMes; d++) if (out[d] < out[d - 1]) out[d] = out[d - 1];
    out[diasMes] = 1;
    return out;
  }
  /** Fração esperada até o dia: pela curva do histórico ou linear. */
  const frac = (cv, dia, diasMes) => (cv ? cv[Math.min(dia, diasMes)] : dia / diasMes);
  /** gasto: até hoje; comprometido: contas e parcelas ainda por pagar; devolve a projeção do mês e o dia provável do estouro. */
  function projetar(o) {
    const { gasto, comprometido = 0, limite, dia, diasMes, curva: cv } = o;
    const f = frac(cv, dia, diasMes),
      ritmo = dia >= 5 && f >= 0.1 && gasto > 0 ? gasto / f : null,
      fixos = gasto + comprometido,
      projFim = r2(Math.max(fixos, ritmo || 0));
    let diaEstouro = null;
    if (ritmo && gasto <= limite)
      for (let d = dia + 1; d <= diasMes; d++)
        if (ritmo * frac(cv, d, diasMes) >= limite) {
          diaEstouro = d;
          break;
        }
    return {
      projFim,
      ritmo: ritmo == null ? null : r2(ritmo),
      porFixos: gasto <= limite && fixos > limite,
      estoura: gasto <= limite && projFim > limite,
      diaEstouro
    };
  }
  const api = { curva, projetar, frac };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Orcamento = api;
})(typeof window !== 'undefined' ? window : globalThis);
