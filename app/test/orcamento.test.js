const test = require('node:test'),
  assert = require('assert'),
  O = require('../orcamento.js');

test('curva: aluguel no dia 5 puxa o gasto para o começo do mês', () => {
  const it = [];
  ['2026-09', '2026-10', '2026-11'].forEach(k => {
    it.push({ k, d: 5, v: 1000 }, { k, d: 20, v: 1000 });
  });
  const c = O.curva(it, 30);
  assert.strictEqual(c.length, 31);
  assert.ok(Math.abs(c[5] - 0.5) < 1e-9);
  assert.ok(Math.abs(c[19] - 0.5) < 1e-9);
  assert.strictEqual(c[30], 1);
  assert.strictEqual(O.curva(it.slice(0, 2), 30), null); // só 1 mês de histórico
});
test('projetar: ritmo, estouro e dia provável', () => {
  // linear: no dia 10 de 30 já gastou 600 de 1000 => projeção 1800
  const p = O.projetar({ gasto: 600, limite: 1000, dia: 10, diasMes: 30, curva: null });
  assert.strictEqual(p.estoura, true);
  assert.strictEqual(p.projFim, 1800);
  assert.strictEqual(p.diaEstouro, 17); // 1800*17/30 = 1020
  // dentro do ritmo
  assert.strictEqual(O.projetar({ gasto: 300, limite: 1000, dia: 10, diasMes: 30 }).estoura, false);
  // comprometido já passa do limite
  const q = O.projetar({ gasto: 400, comprometido: 700, limite: 1000, dia: 3, diasMes: 30 });
  assert.strictEqual(q.porFixos, true);
  assert.strictEqual(q.estoura, true);
  // já estourou: não é previsão
  assert.strictEqual(O.projetar({ gasto: 1200, limite: 1000, dia: 10, diasMes: 30 }).estoura, false);
});
