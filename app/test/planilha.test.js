const test = require('node:test'),
  assert = require('node:assert'),
  P = require('../planilha.js'),
  zlib = require('node:zlib');
test('numero em formato brasileiro e americano', () => {
  assert.strictEqual(P.numero('R$ 1.234,56'), 1234.56);
  assert.strictEqual(P.numero('1234.5'), 1234.5);
  assert.strictEqual(P.numero('1.234'), 1234);
  assert.strictEqual(P.numero('(100,00)'), -100);
  assert.strictEqual(P.numero('abc'), null);
});
test('CSV com cabeçalho, ponto e vírgula e datas', () => {
  const t =
    'Descrição;Valor;Categoria;Vencimento\nAluguel;"1.500,00";Moradia;05/01/2027\nLuz;210,40;Contas;10/01/2027\n';
  const l = P.linhas(P.dividir(t));
  assert.strictEqual(l.length, 2);
  assert.deepStrictEqual(l[0], {
    desc: 'Aluguel',
    valor: 1500,
    cat: 'Moradia',
    venc: '2027-01-05',
    comp: null
  });
  assert.strictEqual(l[1].valor, 210.4);
});
test('texto colado do Excel (tab) sem cabeçalho', () => {
  const l = P.linhas(P.dividir('Mercado\t350,10\nFarmácia\t80,00'));
  assert.deepStrictEqual(
    l.map(x => [x.desc, x.valor]),
    [
      ['Mercado', 350.1],
      ['Farmácia', 80]
    ]
  );
});
test('XLSX mínimo', async () => {
  const crc = b => {
    let c,
      t = [];
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    let r = 0xffffffff;
    for (const x of b) r = t[(r ^ x) & 255] ^ (r >>> 8);
    return (r ^ 0xffffffff) >>> 0;
  };
  const arqs = {
    'xl/sharedStrings.xml':
      '<sst><si><t>Descrição</t></si><si><t>Valor</t></si><si><t>Água &amp; luz</t></si></sst>',
    'xl/worksheets/sheet1.xml':
      '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>123.45</v></c></row></sheetData></worksheet>'
  };
  const partes = [],
    cds = [];
  let off = 0;
  for (const [n, c] of Object.entries(arqs)) {
    const nb = Buffer.from(n),
      raw = Buffer.from(c),
      z = zlib.deflateRawSync(raw),
      h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(8, 8);
    h.writeUInt32LE(crc(raw), 14);
    h.writeUInt32LE(z.length, 18);
    h.writeUInt32LE(raw.length, 22);
    h.writeUInt16LE(nb.length, 26);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(z.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nb.length, 28);
    cd.writeUInt32LE(off, 42);
    partes.push(h, nb, z);
    cds.push(Buffer.concat([cd, nb]));
    off += 30 + nb.length + z.length;
  }
  const cdb = Buffer.concat(cds),
    e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0);
  e.writeUInt16LE(2, 10);
  e.writeUInt32LE(cdb.length, 12);
  e.writeUInt32LE(off, 16);
  const zip = Buffer.concat([...partes, cdb, e]);
  const ab = zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.length);
  const m = await P.xlsx(ab);
  assert.deepStrictEqual(m, [
    ['Descrição', 'Valor'],
    ['Água & luz', 123.45]
  ]);
  assert.strictEqual(P.linhas(m)[0].valor, 123.45);
});
