const test = require('node:test'), assert = require('assert'), N = require('../notif.js');
const p = (t, h = '2026-12-07') => N.parse(t, h);
const eq = (r, o) => Object.entries(o).forEach(([k, v]) => assert.strictEqual(r[k], v, `${k}: ${JSON.stringify(r)}`));

test('compra aprovada com valor e estabelecimento', () => {
  eq(p('Compra aprovada no valor de R$ 45,90 em PADARIA CENTRAL.'), { tipo: 'out', valor: 45.9, desc: 'PADARIA CENTRAL', forma: '' });
  eq(p('Compra aprovada no cartão final 1234: R$ 89,90 em UBER *TRIP em 05/12 às 14:32.'), { tipo: 'out', valor: 89.9, desc: 'UBER *TRIP', final: '1234', data: '2026-12-05', forma: 'credito' });
  eq(p('Compra aprovada BRADESCO CARTOES: Cartao final 4821 em 05/12/2026 as 10:15, no valor de R$ 1.120,00, em LOJA XYZ.'), { tipo: 'out', valor: 1120, desc: 'LOJA XYZ', final: '4821', data: '2026-12-05' });
});
test('Pix e transferência recebidos', () => {
  eq(p('Pix recebido de MARIA SILVA R$ 100,00'), { tipo: 'in', valor: 100, desc: 'Pix recebido MARIA SILVA', forma: 'pix' });
  eq(p('Você recebeu uma transferência de R$ 1.500,00 de JOAO SILVA.'), { tipo: 'in', valor: 1500, desc: 'Transferência recebida JOAO SILVA' });
  eq(p('Pix recebido! Maria te enviou R$ 50,00.'), { tipo: 'in', valor: 50, desc: 'Pix recebido Maria' });
});
test('Pix enviado e pagamento', () => {
  eq(p('Você pagou R$ 30,00 para LOJA DA ESQUINA via Pix'), { tipo: 'out', valor: 30, desc: 'Pix enviado LOJA DA ESQUINA', forma: 'pix' });
  eq(p('Pix enviado: R$ 1.500,00 para JOAO SILVA em 03/12'), { tipo: 'out', valor: 1500, data: '2026-12-03' });
});
test('avisos que não são lançamentos são ignorados', () => {
  assert.strictEqual(p('Seu saldo atual é de R$ 1.234,56'), null);
  assert.strictEqual(p('Sua fatura fechou em R$ 2.300,00 e vence dia 10'), null);
  assert.strictEqual(p('Pagamento da fatura de R$ 2.300,00 recebido'), null);
  assert.strictEqual(p('Promoção: empréstimo com taxa especial'), null);
  assert.strictEqual(p(''), null);
});
test('ignora limite disponível e pega o valor da compra', () => {
  eq(p('Compra aprovada em MERCADO BOM R$ 120,30. Limite disponível R$ 3.000,00'), { tipo: 'out', valor: 120.3, desc: 'MERCADO BOM' });
});
test('estorno entra como entrada', () => {
  eq(p('Estorno de compra de R$ 80,00 em LOJA X'), { tipo: 'in', valor: 80, estorno: true });
});
test('data sem ano no futuro vira ano passado; sem data usa hoje', () => {
  eq(p('Compra aprovada R$ 10,00 em LOJA em 20/12', '2026-12-07'), { data: '2025-12-20' });
  eq(p('Compra aprovada R$ 10,00 em LOJA', '2026-12-07'), { data: '2026-12-07' });
});
test('separa vários avisos colados', () => {
  assert.strictEqual(N.separar('Compra aprovada R$ 10,00 em A\nPix recebido R$ 5,00 de B').length, 2);
  assert.strictEqual(N.separar('Compra aprovada\nR$ 10,00 em A\n\nPix recebido R$ 5,00 de B').length, 2);
});
