const test = require('node:test'), assert = require('assert'), A = require('../aprende.js');
const h = (desc, v, cat, w) => ({ desc, v, cat, w });
test('chave ignora ruído e mantém o destinatário', () => {
  assert.strictEqual(A.chave('PIX ENVIADO JOAO SILVA ***.456.789-** 03/11'), 'joao silva cpf456789');
  assert.strictEqual(A.chave('COMPRA DÉBITO MERCADOTEKA 1234'), 'mercadoteka');
  assert.strictEqual(A.chave('PIX ENVIADO'), '');
});
test('PIX para o mesmo CPF: valor parecido = aluguel, valor menor não', () => {
  const ind = A.construir([h('PIX ENVIADO JOAO SILVA ***.456.789-**', -1500, 'moradia')]);
  const a = A.prever(ind, 'PIX ENVIADO JOAO SILVA ***.456.789-**', -1520);
  assert.ok(a && a.cat === 'moradia');
  assert.strictEqual(A.prever(ind, 'PIX ENVIADO JOAO SILVA ***.456.789-**', -45), null);
});
test('fornecedor comercial: categoria vale para qualquer valor', () => {
  const ind = A.construir([h('COMPRA DÉBITO MERCADOTEKA', -8, 'mercado'), h('COMPRA DÉBITO MERCADOTEKA', -90, 'mercado')]);
  assert.strictEqual(A.prever(ind, 'COMPRA DEBITO MERCADOTEKA 55', -300).cat, 'mercado');
});
test('mesmo destinatário com categorias diferentes usa o valor mais próximo', () => {
  const ind = A.construir([h('PIX ENVIADO MARIA SOUZA', -1500, 'moradia'), h('PIX ENVIADO MARIA SOUZA', -80, 'beleza')]);
  assert.strictEqual(A.prever(ind, 'PIX ENVIADO MARIA SOUZA', -1490).cat, 'moradia');
  assert.strictEqual(A.prever(ind, 'PIX ENVIADO MARIA SOUZA', -82).cat, 'beleza');
  assert.strictEqual(A.prever(ind, 'PIX ENVIADO MARIA SOUZA', -400), null);
});
test('sinal diferente não casa e adicionar ensina na hora', () => {
  const ind = A.construir([h('PIX RECEBIDO JOSE LIMA', 500, 'extra')]);
  assert.strictEqual(A.prever(ind, 'PIX RECEBIDO JOSE LIMA', -500), null);
  A.adicionar(ind, h('PIX ENVIADO ANA', -200, 'pets', 3));
  assert.strictEqual(A.prever(ind, 'PIX ENVIADO ANA', -205).cat, 'pets');
});
