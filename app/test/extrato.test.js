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

// ---- PDF (texto extraído)
(function () {
  const E = require('../extrato.js'), assert = require('assert');
  const r = E.parsePDFLines(['Fatura  Vencimento 10/03/2026', '05/02 Mercado Extra  123,45', '06/02 Pagamento recebido  1.200,00', '07/02 Netflix  -39,90', 'Saldo anterior 5,00', '31 DEZ Padaria 12,00', 'Total 200,00']);
  assert.strictEqual(r.tipo, 'pdf'); assert.strictEqual(r.linhas.length, 4);
  assert.deepStrictEqual(r.linhas.map(l => l.valor), [-123.45, 1200, -39.9, -12]);
  assert.strictEqual(r.linhas[3].data, '2025-12-31');
  const r2 = E.parsePDFLines(['01/03/2026 Salário  3.000,00  3.500,00', '02/03/2026 Aluguel  1.000,00 D  2.500,00', '03/03/2026 Cafe 10,00 D 2.490,00']);
  assert.deepStrictEqual(r2.linhas.map(l => l.valor), [3000, -1000, -10]);
  const ls = E.linhasDeItens([{ str: '05/02', x: 10, y: 700, w: 30 }, { str: 'Mercado', x: 60, y: 700.5, w: 40 }, { str: '12,00', x: 300, y: 700, w: 30 }, { str: 'Outro', x: 10, y: 680, w: 20 }]);
  assert.deepStrictEqual(ls, ['05/02  Mercado  12,00', 'Outro']);
  console.log('pdf ok');
})();
(function () { const E = require('../extrato.js'), assert = require('assert');
  const r = E.parsePDFLines(['01/12/2026  4.721,56', '01/12/2026 COMPRA DÉBITO MERCADOTEKA  -8,00']); assert.strictEqual(r.linhas.length, 1);
  const c = E.parseCSV('Data;Descrição;Valor\n01/12/2026;;4.721,56\n01/12/2026;Mercado;-8,00\n'); assert.strictEqual(c.linhas.length, 1); console.log('saldo ok'); })();

test('PDF com lançamentos agrupados por dia (data em uma linha, valor com sinal no fim de cada lançamento)', () => {
  const r = E.parsePDFLines(['Vale', 'Alimentação', 'Saldo disponível', 'R$ 191,54', '7 dezembro 2026', 'Mercado Central  -R$ 80,98', 'Compra no Alimentação • 19:54', '5 dezembro 2026', 'Disponibilizacao De Valor  +R$ 100,00', 'Alimentação • 00:00', '29 novembro 2026', 'PDF gerado em 08/12/2026 11:55', 'Padaria do Bairro  -R$ 1.015,86', 'Compra no Alimentação • 21:51']);
  assert.strictEqual(r.linhas.length, 3);
  assert.deepStrictEqual(r.linhas.map(x => [x.data, x.desc, x.valor]), [['2026-12-07', 'Mercado Central', -80.98], ['2026-12-05', 'Disponibilizacao De Valor', 100], ['2026-11-29', 'Padaria do Bairro', -1015.86]]);
  assert.strictEqual(r.info.semSinal, false);
});

test('Nubank conta: sinal pelo bloco de entradas/saídas, sem saldo do dia', () => {
  const r = E.parsePDFLines(['01 DE ABRIL DE 2024 a 14 DE ABRIL DE 2024  VALORES EM R$', 'Saldo inicial  3.149,34', 'Rendimento líquido  +5,50', 'Total de entradas  +19.430,00', 'Total de saídas  -13.486,34', 'Saldo final do período  9.098,50', 'Movimentações',
    '01 ABR 2024  Total de entradas  + 5.990,00', 'Transferência recebida pelo Pix  AUGUSTO CERQUEIRA DA COSTA - •••.205.535-•• -  5.990,00', 'PAGSEGURO INTERNET IP S.A. (0290) Agência: 1', 'Conta: 41262537-8',
    'Total de saídas  - 6.333,07', 'Transferência enviada pelo Pix  Cosme Cardoso Ramos Filho - •••.973.315-•• - NU  250,00', 'PAGAMENTOS - IP (0260) Agência: 1 Conta:', '28125309-9', 'Compra no débito  Sao Rafael Postos de S  30,00', 'Compra no débito  Mercado Fernandes  7,40',
    'Saldo do dia  107,94', '04 SET 2024  Total de saídas  - 42,00', 'Compra no débito  21,00', 'Saldo do dia  65,94', '1 de 7']);
  assert.deepStrictEqual(r.linhas.map(x => [x.data, x.desc, x.valor]), [
    ['2024-04-01', 'Transferência recebida pelo Pix - AUGUSTO CERQUEIRA DA COSTA', 5990], ['2024-04-01', 'Transferência enviada pelo Pix - Cosme Cardoso Ramos Filho', -250],
    ['2024-04-01', 'Compra no débito - Sao Rafael Postos de S', -30], ['2024-04-01', 'Compra no débito - Mercado Fernandes', -7.4], ['2024-09-04', 'Compra no débito', -21]]);
});

test('Nubank fatura: ano pela emissão, ignora pagamento da fatura e notas', () => {
  const r = E.parsePDFLines(['ADRIANO VIEIRA DA SILVA', 'FATURA 10 NOV 2023  EMISSÃO E ENVIO 03 NOV 2023', 'TRANSAÇÕES  DE 03 OUT A 03 NOV  VALORES EM R$', '03 OUT  Duty Dufry Free Shop - 2/4  159,75', '06 OUT  Pagamento em 06 OUT  597,59', '08 OUT  Ppro *Microsoft  49,99', '15 OUT  Htm*Curso Pedago  54,00', 'R$ 4,21 de juros).', '20 OUT  Uber *Uber *Trip  29,91', '4 de 5']);
  assert.deepStrictEqual(r.linhas.map(x => [x.data, x.desc, x.valor]), [['2023-10-03', 'Duty Dufry Free Shop - 2/4', -159.75], ['2023-10-08', 'Ppro *Microsoft', -49.99], ['2023-10-15', 'Htm*Curso Pedago', -54], ['2023-10-20', 'Uber *Uber *Trip', -29.91]]);
});

test('saldos por dia: Nubank (saldo do dia + saldo inicial) e CSV com coluna de saldo', () => {
  const r = E.parsePDFLines(['01 DE SETEMBRO DE 2024 a 30 DE SETEMBRO DE 2024', 'Saldo inicial  1.807,94', '02 SET 2024  Total de entradas  + 1.700,00', 'Transferência Recebida  1.700,00', 'Total de saídas  - 3.400,00', 'Transferência enviada pelo Pix  1.700,00', 'Transferência enviada pelo Pix  1.700,00', 'Saldo do dia  107,94']);
  assert.deepStrictEqual(r.info.saldos.map(s => [s.data, s.valor]), [['2024-08-31', 1807.94], ['2024-09-02', 107.94]]);
  const c = E.parseExtrato('Data;Descrição;Valor;Saldo\n02/09/2024;A;-10,00;90,00\n02/09/2024;B;-5,00;85,00\n03/09/2024;C;-1,00;84,00\n');
  assert.deepStrictEqual(c.info.saldos.map(s => [s.data, s.valor]), [['2024-09-02', 85], ['2024-09-03', 84]]);
});

test('PDF sem sinal: rendimento abreviado e "entrada" contam como crédito', () => {
  const r = E.parsePDFLines(['Extrato Itaú 10/12/2026', '03/12 ENTRADA REND PAGO APLIC AUT APR 0,02', '04/12 REND PAGO APLIC AUT 0,03', '05/12 Mercado 20,00']);
  assert.deepStrictEqual(r.linhas.map(l => l.valor), [0.02, 0.03, -20]);
});

test('CSV: guarda a categoria que o banco informa na linha', () => {
  const E = require('../extrato.js');
  const r = E.parseCSV(
    'Data;Descrição;Categoria;Valor\n05/12/2026;PADARIA CENTRAL;Alimentação;-23,50\n07/12/2026;LOJA X;;-50,00\n'
  );
  assert.equal(r.linhas.length, 2);
  assert.equal(r.linhas[0].catBanco, 'Alimentação');
  assert.equal(r.linhas[1].catBanco, undefined);
});
