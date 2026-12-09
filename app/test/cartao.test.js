const test = require('node:test'),
  assert = require('assert'),
  C = require('../cartao.js');
const card = { fecha: 3, vence: 10, limite: 2500 };

test('fatura: compra depois do fechamento cai na fatura seguinte', () => {
  assert.equal(C.faturaDe('2026-12-03', card), '2026-12');
  assert.equal(C.faturaDe('2026-12-04', card), '2027-01');
  assert.equal(C.vencDe('2027-01', card), '2027-01-10');
  // vencimento antes do fechamento: vence no mês seguinte
  assert.equal(C.vencDe('2026-12', { fecha: 20, vence: 5 }), '2027-01-05');
});

test('melhor dia: o dia seguinte ao fechamento dá o maior prazo', () => {
  const m = C.melhorDia(card, '2026-12-09');
  assert.equal(m.dia, 4);
  assert.equal(m.fatura, '2027-01');
  assert.equal(m.prazoHoje, 32);
  assert.ok(m.prazoMelhor >= 36);
  const r = C.melhorCartao([card, { fecha: 20, vence: 27, limite: 1000 }], '2026-12-21');
  assert.equal(r[0].card.fecha, 20); // compra do dia 21 acabou de passar do fechamento do cartão 2: vence só em 27/01
});

test('simulador: parcelas por fatura, limite e teto', () => {
  const s = C.simula({ valor: 1000, n: 3, card, hoje: '2026-12-09', totais: { '2027-01': 500, '2027-03': 1300 }, usado: 1800, limite: 2500, teto: 1400 });
  assert.deepEqual(s.rows.map(r => r.key), ['2027-01', '2027-02', '2027-03']);
  assert.equal(s.parcela, 333.33);
  assert.equal(s.rows[2].parcela, 333.34);
  assert.equal(s.estoura, true);
  assert.equal(s.dispDepois, -300);
  assert.equal(s.acimaTeto, true);
  assert.equal(s.maior.key, '2027-03');
});

test('assinaturas: cobrança mensal parecida; mercado variável e parcelas ficam de fora', () => {
  const mk = (d, mes, v, x = {}) => ({ desc: d, total: v, data: mes + '-08', n: 1, ...x });
  const ms = ['2026-10', '2026-11', '2026-12'];
  const compras = [
    ...ms.map((m, i) => mk('Netflix', m, i === 2 ? 55.9 : 39.9)),
    ...ms.map(m => mk('Spotify', m, 21.9)),
    ...ms.map((m, i) => mk('Supermercado', m, [80, 310, 150][i])),
    ...ms.map(m => mk('Fone', m, 50, { n: 6 })),
    mk('Academia', '2026-12', 90)
  ];
  const r = C.assinaturas(compras, '2026-12');
  assert.deepEqual(r.map(x => x.nome), ['Netflix', 'Spotify']);
  assert.equal(r[0].subiu, 40);
});

test('mapa de parcelas: mostra quando o peso cai', () => {
  const it = [{ fat: '2027-01', v: 300 }, { fat: '2027-01', v: 100 }, { fat: '2027-02', v: 300 }, { fat: '2027-02', v: 100 }, { fat: '2027-03', v: 300 }];
  const r = C.mapaParcelas(it, '2027-01', 4);
  assert.deepEqual(r.map(x => x.total), [400, 400, 300, 0]);
  assert.deepEqual(r.map(x => x.libera), [0, 0, 100, 300]);
});

test('opções da fatura: o mínimo custa muito mais que parcelar', () => {
  const o = C.opcoesFatura(1000, 12);
  const por = id => o.find(x => x.id === id);
  assert.equal(por('total').jurosTotal, 0);
  assert.ok(por('minimo').jurosTotal > por('parc12').jurosTotal);
  assert.ok(por('parc6').jurosTotal < por('parc12').jurosTotal);
  assert.ok(Math.abs(por('parc12').parcela * 12 - por('parc12').pago) < 0.2);
});

test('desconto ao antecipar e média das faturas', () => {
  assert.ok(C.descontoAntecipar(100, 3, 12) > 25 && C.descontoAntecipar(100, 3, 12) < 30);
  assert.equal(C.mediaFaturas({ '2026-09': 900, '2026-10': 1000, '2026-11': 1100 }, '2026-12'), 1000);
});

test('conferência da fatura: casa por valor, aponta o que falta, sobra e difere', () => {
  const ext = [
    { data: '2026-12-02', desc: 'PADARIA CENTRAL', valor: 23.5 },
    { data: '2026-12-05', desc: 'UBER *TRIP', valor: 18.9 },
    { data: '2026-12-06', desc: 'NETFLIX.COM', valor: 55.9 },
    { data: '2026-12-07', desc: 'LOJA NOVA', valor: 99 }
  ];
  const app = [
    { id: 'a', data: '2026-12-02', desc: 'Padaria Central', valor: 23.5 },
    { id: 'b', data: '2026-12-05', desc: 'Uber', valor: 18.9 },
    { id: 'c', data: '2026-12-06', desc: 'Netflix', valor: 39.9 },
    { id: 'd', data: '2026-12-01', desc: 'Farmácia', valor: 40 }
  ];
  const r = C.conferir(ext, app);
  assert.equal(r.ok.length, 2);
  assert.deepEqual(r.difer.map(x => [x.a.id, x.dif]), [['c', 16]]);
  assert.deepEqual(r.soExt.map(x => x.desc), ['LOJA NOVA']);
  assert.deepEqual(r.soApp.map(x => x.id), ['d']);
  assert.equal(r.dif, 75);
});
