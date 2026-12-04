const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const E = require('../extrato.js');
const f = n => fs.readFileSync(path.join(__dirname, 'fixtures', n));
const lerTexto = n => E.decode(f(n));
const resumo = r => r.linhas.map(l => [l.data, l.desc, l.valor, l.id]);

test('números em vários formatos', () => {
  const c = [['1.234,56', 1234.56], ['-1.234,56', -1234.56], ['1,234.56', 1234.56], ['-23.90', -23.9], ['R$ 12,00', 12], ['(45,10)', -45.1], ['45,10-', -45.1], ['45,10 D', -45.1], ['1.000,00 C', 1000], ['1.234', 1234], ['35.50', 35.5], ['0,99', 0.99], ['+7,5', 7.5]];
  c.forEach(([s, v]) => assert.equal(E.parseNum(s), v, s)); assert.ok(isNaN(E.parseNum('abc'))); assert.ok(isNaN(E.parseNum('')));
});
test('datas em vários formatos', () => {
  const c = [['03/12/2026', '2026-12-03'], ['2026-12-03', '2026-12-03'], ['3/12/26', '2026-12-03'], ['03-12-2026', '2026-12-03'], ['20261203', '2026-12-03'], ['4 de dez. de 2026', '2026-12-04'], ['04 dez 2026', '2026-12-04'], ['31/02/2026', null], ['lixo', null]];
  c.forEach(([s, v]) => assert.equal(E.parseDate(s), v, s)); assert.equal(E.parseDate('12/25/2026', 'mdy'), '2026-12-25');
});
test('CSV com vírgula, aspas e vírgula dentro do texto', () => {
  const r = E.parseCSV(lerTexto('conta-virgula.csv')); assert.equal(r.csv.delim, ',');
  assert.deepEqual(resumo(r), [['2026-12-01', 'Compra no débito - Padaria Central', -35.5, 'a1b2c3'], ['2026-12-02', 'Transferência recebida - ANA SILVA, SALÁRIO', 2500, 'd4e5f6'], ['2026-12-03', 'Pagamento de boleto - Aluguel', -1234.56, 'g7h8i9'], ['2026-12-03', 'Spotify', -12.9, 'j1k2l3']]);
});
test('CSV de banco em Latin-1 com preâmbulo, ponto e vírgula e linhas de saldo', () => {
  const buf = f('itau-latin1.csv'); const txt = E.decode(buf); assert.ok(txt.includes('Lançamento'), 'acentos preservados');
  const r = E.parseExtrato(txt); assert.equal(r.csv.delim, ';');
  assert.deepEqual(resumo(r).map(l => l.slice(1, 3)), [['PIX RECEBIDO MARIA', 250], ['MERCADO ASSAÍ', -212.45], ['DÉBITO FARMÁCIA SÃO JOÃO', -64.3]]);
});
test('CSV de cartão (gastos positivos) é lido como veio; a inversão é decisão do app', () => {
  const r = E.parseCSV(lerTexto('cartao-iso.csv')); assert.equal(r.linhas.length, 5);
  assert.deepEqual(r.linhas.map(l => l.valor), [54.9, 23.9, 39.9, -500, -89.9]); assert.equal(r.linhas[0].desc, 'Ifood *Pedido');
});
test('colunas separadas de crédito e débito', () => {
  const r = E.parseCSV(lerTexto('credito-debito.csv')); assert.deepEqual(r.linhas.map(l => [l.desc, l.valor]), [['Salário', 5000], ['Energia elétrica', -180.35]]);
});
test('sem cabeçalho: detecta colunas pelo conteúdo e entende D/C e parênteses', () => {
  const r = E.parseCSV(lerTexto('sem-cabecalho.txt')); assert.deepEqual(r.linhas.map(l => [l.desc, l.valor]), [['PADARIA CENTRAL', -45.1], ['DEPÓSITO', 1000], ['ACADEMIA', -120]]);
});
test('OFX SGML: FITID, NAME+MEMO, vírgula decimal, fuso na data, saldo e período', () => {
  const r = E.parseExtrato(lerTexto('banco.ofx')); assert.equal(r.tipo, 'ofx'); assert.equal(r.info.card, false);
  assert.deepEqual(resumo(r), [['2026-12-02', 'MERCADO ASSAI', -212.45, '2026120201'], ['2026-12-03', 'PIX RECEBIDO - MARIA SOUZA', 250, '2026120301'], ['2026-12-04', 'FARMACIA SAO JOAO', -64.3, '2026120401']]);
  assert.deepEqual(r.info.saldo, { valor: 1473.25, data: '2026-12-05' }); assert.equal(r.info.acct, '56789-0'); assert.equal(r.info.ini, '2026-12-01');
});
test('OFX XML de cartão de crédito', () => {
  const r = E.parseExtrato(lerTexto('cartao.ofx')); assert.equal(r.info.card, true); assert.equal(r.info.acct, '4821');
  assert.deepEqual(resumo(r), [['2026-11-10', 'Amazon Marketplace', -89.9, 'CC1'], ['2026-11-25', 'Pagamento de fatura', 1000, 'CC2']]);
});
test('arquivo vazio ou irreconhecível não quebra', () => {
  assert.equal(E.parseExtrato('').linhas.length, 0); assert.equal(E.parseExtrato('qualquer coisa\nsem sentido').linhas.length, 0);
});
test('CSV com datas americanas é detectado quando há evidência', () => {
  const r = E.parseCSV('Date,Amount,Description\n12/25/2026,-10.00,A\n12/26/2026,-5.00,B\n'); assert.deepEqual(r.linhas.map(l => l.data), ['2026-12-25', '2026-12-26']);
});
