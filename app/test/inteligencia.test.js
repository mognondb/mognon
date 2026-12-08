const test = require('node:test'),
  assert = require('assert'),
  I = require('../inteligencia.js');
const t = (desc, valor, data, x = {}) => ({ desc, valor, data, ...x });

test('assinaturas: acha cobrança mensal e avisa quando o preço sobe', () => {
  const l = [
    t('NETFLIX.COM 1', -39.9, '2026-09-05'),
    t('Netflix.com', -39.9, '2026-10-05'),
    t('NETFLIX.COM', -44.9, '2026-11-05'),
    t('Mercado', -300, '2026-11-06'),
    t('Mercado', -80, '2026-10-09')
  ];
  const a = I.assinaturas(l);
  assert.strictEqual(a.length, 1);
  assert.strictEqual(a[0].valor, 44.9);
  assert.ok(a[0].aumento > 4.9 && a[0].aumento < 5.1);
});
test('assinaturas: ignora o que não é mensal ou varia muito', () => {
  assert.strictEqual(
    I.assinaturas([
      t('Padaria', -20, '2026-09-05'),
      t('Padaria', -90, '2026-10-05'),
      t('Padaria', -35, '2026-11-05')
    ]).length,
    0
  );
  assert.strictEqual(
    I.assinaturas([t('Uber', -20, '2026-09-05'), t('Uber', -20, '2026-09-20'), t('Uber', -20, '2026-10-02')])
      .length,
    0
  );
  assert.strictEqual(
    I.assinaturas([
      t('Salário', 5000, '2026-09-05'),
      t('Salário', 5000, '2026-10-05'),
      t('Salário', 5000, '2026-11-05')
    ]).length,
    0
  );
});
test('duplicadas: mesma compra e valor em até 2 dias', () => {
  const l = [
    t('LOJA XYZ', -120, '2026-12-01'),
    t('LOJA XYZ', -120, '2026-12-02'),
    t('Mercado', -50, '2026-12-02'),
    t('Mercado', -50, '2026-12-09')
  ];
  const d = I.duplicadas(l, '2026-11-25');
  assert.strictEqual(d.length, 1);
  assert.strictEqual(d[0].valor, 120);
  assert.strictEqual(
    I.duplicadas([t('Parc', -10, '2026-12-01', { parcela: 1 }), t('Parc', -10, '2026-12-02', { parcela: 2 })])
      .length,
    0
  );
});
test('fora do padrão: categoria acima de 1,5x a média e de R$ 100', () => {
  const g = {
    '2026-09': { lazer: 200, mercado: 800 },
    '2026-10': { lazer: 220, mercado: 820 },
    '2026-11': { lazer: 180, mercado: 790 },
    '2026-12': { lazer: 520, mercado: 900 }
  };
  const r = I.foraDoPadrao(g, '2026-12');
  assert.deepStrictEqual(
    r.map(x => x.cat),
    ['lazer']
  );
  assert.strictEqual(I.foraDoPadrao({ '2026-12': { lazer: 900 } }, '2026-12').length, 0);
});
