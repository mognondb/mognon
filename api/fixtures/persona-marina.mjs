// Persona fictícia para desenvolvimento: Marina Souza, 28 anos, analista administrativa, salário líquido de R$ 3.000.
// Todos os dados são inventados. As datas são relativas a "hoje", então o histórico sempre termina no mês atual.
// Uso: import { build } from './fixtures/persona-marina.mjs'; build(new Date()) -> banco no formato do app.
const pad = n => String(n).padStart(2, '0');
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const addM = (y, m, k) => {
  const t = y * 12 + m + k;
  return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
};
const ym = (y, m) => `${y}-${pad(m + 1)}`;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const PERSONA = { nome: 'Marina Souza', email: 'desenvedor@local.com', senha: 'Juno@dev2026', renda: 3000 };

export function build(hoje = new Date(), meses = 6) {
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => Math.round(a + rnd() * (b - a));
  const pick = a => a[Math.floor(rnd() * a.length)];
  const Y = hoje.getFullYear(), M = hoje.getMonth(), D = hoje.getDate();
  const TODAY = iso(Y, M, D);

  const accounts = [
    { id: 'a1', nome: 'Conta Corrente', banco: 'Banco Verde', tipo: 'corrente', cor: '#2b8a66', inicial: 350, dono: 'p1' },
    { id: 'a2', nome: 'Poupança', banco: 'Banco Verde', tipo: 'poupanca', cor: '#c97a1e', inicial: 1200, dono: 'p1' },
    { id: 'a3', nome: 'Carteira', banco: 'Dinheiro', tipo: 'carteira', cor: '#7d5a3c', inicial: 60, dono: 'p1' }
  ];
  const card = {
    id: 'c1', nome: 'Roxinho', banco: 'Banco Roxo', bandeira: 'Mastercard', final: '5521', limite: 2500,
    fecha: 3, vence: 10, conta: 'a1', cor: '#6a4c93', dono: 'p1', juros: 14, anuidade: null, adicionais: []
  };
  const recorr = [
    { id: 'r1', nome: 'Salário', tipo: 'in', valor: 3000, cat: 'salario', conta: 'a1', dia: 5, inicio: '2000-01' },
    { id: 'r2', nome: 'Aluguel (kitnet)', tipo: 'out', valor: 950, cat: 'moradia', conta: 'a1', dia: 10, inicio: '2000-01' },
    { id: 'r3', nome: 'Condomínio e água', tipo: 'out', valor: 140, cat: 'moradia', conta: 'a1', dia: 10, inicio: '2000-01' },
    { id: 'r4', nome: 'Energia elétrica', tipo: 'out', valor: 110, cat: 'moradia', conta: 'a1', dia: 15, inicio: '2000-01', variavel: true },
    { id: 'r5', nome: 'Internet', tipo: 'out', valor: 99, cat: 'moradia', conta: 'a1', dia: 20, inicio: '2000-01' },
    { id: 'r6', nome: 'Celular', tipo: 'out', valor: 55, cat: 'assin', conta: 'a1', dia: 25, inicio: '2000-01' },
    { id: 'r7', nome: 'Academia', tipo: 'out', valor: 89.9, cat: 'saude', conta: 'a1', dia: 12, inicio: '2000-01' }
  ];
  const dividas = [
    {
      id: 'd1', nome: 'Empréstimo pessoal', tipo: 'Empréstimo', credor: 'Banco Roxo',
      parcelas: 12, valorParcela: 180, taxa: 2.4, dia: 8, conta: 'a1', pagasAntes: 4
    }
  ];
  const invest = [
    { id: 'i1', nome: 'Tesouro Selic', tipo: 'Renda fixa', inst: 'Corretora Azul', aplicado: 1500, atual: 1585 },
    { id: 'i2', nome: 'CDB liquidez diária', tipo: 'Renda fixa', inst: 'Banco Verde', aplicado: 600, atual: 628 }
  ].map(i => ({
    ...i,
    hist: Array.from({ length: 8 }, (_, k) => {
      const a = addM(Y, M, k - 7);
      return { mes: ym(a.y, a.m), valor: Math.round(i.atual * (1 - 0.009 * (7 - k)) * 100) / 100 };
    })
  }));

  const tx = [], compras = [];
  let n = 0;
  const add = (data, desc, valor, cat, conta, extra) => tx.push({ id: 't' + n++, data, desc, valor, cat, conta, ...extra });
  const buy = (data, desc, total, cat, np = 1, extra) => compras.push({ id: 'p' + n++, cartao: 'c1', data, desc, total, n: np, cat, ...extra });

  for (let k = meses - 1; k >= 0; k--) {
    const a = addM(Y, M, -k), y = a.y, m = a.m, rm = ym(y, m);
    const last = k === 0 ? D : dim(y, m);
    const rc = id => ({ rec: id, recMes: rm });
    const put = (dia, ...x) => dia <= last && add(iso(y, m, dia), ...x);
    const buyp = (dia, ...x) => dia <= last && buy(iso(y, m, dia), ...x);

    put(5, 'Salário', 3000, 'salario', 'a1', rc('r1'));
    put(10, 'Aluguel (kitnet)', -950, 'moradia', 'a1', rc('r2'));
    put(10, 'Condomínio e água', -140, 'moradia', 'a1', rc('r3'));
    put(15, 'Energia elétrica', -rr(90, 135), 'moradia', 'a1', rc('r4'));
    put(20, 'Internet', -99, 'moradia', 'a1', rc('r5'));
    put(25, 'Celular', -55, 'assin', 'a1', rc('r6'));
    put(12, 'Academia', -89.9, 'saude', 'a1', rc('r7'));
    put(8, 'Empréstimo pessoal', -180, 'divida', 'a1', { divida: 'd1', recMes: rm });
    if (6 <= last) {
      const g = 'x' + n++;
      add(iso(y, m, 6), 'Conta Corrente → Poupança', -250, 'transf', 'a1', { transf: g });
      add(iso(y, m, 6), 'Conta Corrente → Poupança', 250, 'transf', 'a2', { transf: g });
    }
    if (k % 3 === 0) put(14, 'Rendimento poupança', rr(9, 16), 'rendim', 'a2');
    if (k === 4) put(22, 'Freela — arte para loja', 350, 'extra', 'a1', { tags: ['trabalho'] });
    // Pix, débito e dinheiro
    put(9, pick(['Feira livre', 'Padaria (dinheiro)', 'Sacolão']), -rr(18, 45), 'mercado', 'a3');
    put(17, 'Bilhete único (recarga)', -120, 'transp', 'a1');
    put(24, pick(['Pix — almoço com amigas', 'Pix — rachadinha pizza']), -rr(30, 60), 'restaur', 'a1');
    if (rnd() > 0.5) put(28, 'Pix — presente aniversário', -rr(40, 90), 'lazer', 'a1');
    // Cartão
    buyp(8, 'Netflix', 39.9, 'assin');
    buyp(8, 'Spotify', 21.9, 'assin');
    [2, 9, 16, 23].forEach(d => buyp(d, pick(['Supermercado Assaí', 'Atacadão', 'Mercado do bairro', 'Carrefour Bairro']), rr(70, 150), 'mercado'));
    [4, 13, 21, 27].forEach(d => buyp(d, pick(['iFood', 'Lanchonete da esquina', 'Padaria Central', 'Pizzaria Napoli']), rr(22, 52), 'restaur'));
    [7, 19].forEach(d => buyp(d, pick(['Uber', '99 Pop']), rr(14, 38), 'transp'));
    if (rnd() > 0.45) buyp(11, 'Farmácia Drogasil', rr(25, 80), 'saude');
    if (rnd() > 0.55) buyp(18, pick(['Cinema', 'Show — ingresso', 'Bar com amigas']), rr(35, 90), 'lazer');
    if (rnd() > 0.6) buyp(15, pick(['Shopee', 'Amazon', 'Renner']), rr(30, 90), 'compras');
  }
  const mAgo = (k, d) => { const a = addM(Y, M, -k); return iso(a.y, a.m, d); };
  buy(mAgo(2, 12), 'Fone bluetooth', 240, 'compras', 6, { tags: ['tecnologia'] });
  buy(mAgo(1, 9), 'Tênis de corrida', 360, 'compras', 6);
  buy(mAgo(0, Math.min(2, D)), 'Curso online de Excel', 297, 'educ', 3);
  buy(mAgo(1, 20), 'Estorno — Shopee', -34.9, 'compras', 1, { estorno: true });

  // Faturas já vencidas aparecem como pagas pela conta corrente
  const addMk = (key, k) => { const [yy, mm] = key.split('-').map(Number); const t = addM(yy, mm - 1, k); return ym(t.y, t.m); };
  const fatFor = data => { const [yy, mm, dd] = data.split('-').map(Number); const t = addM(yy, mm - 1, dd > card.fecha ? 1 : 0); return ym(t.y, t.m); };
  const venc = key => { const [yy, mm] = key.split('-').map(Number); const t = addM(yy, mm - 1, card.vence > card.fecha ? 0 : 1); return iso(t.y, t.m, card.vence); };
  const tot = {};
  compras.filter(c => c.data <= TODAY).forEach(c => {
    const base = fatFor(c.data), v = Math.round((c.total / c.n) * 100) / 100;
    for (let i = 0; i < c.n; i++) {
      const val = i === c.n - 1 ? Math.round((c.total - v * (c.n - 1)) * 100) / 100 : v, key = addMk(base, i);
      tot[key] = (tot[key] || 0) + val;
    }
  });
  const faturas = {};
  Object.keys(tot).sort().forEach(key => {
    const v = venc(key);
    if (v < TODAY) {
      const id = 'tf' + n++, [yy, mm] = key.split('-').map(Number);
      tx.push({ id, data: v, desc: `Fatura ${card.nome} ${MESES[mm - 1]}/${yy}`, valor: -Math.round(tot[key] * 100) / 100, cat: 'fatura', conta: 'a1', fatura: { cartao: 'c1', key } });
      faturas['c1|' + key] = { paga: true, em: v, conta: 'a1', txId: id };
    }
  });

  return {
    accounts, cards: [card], compras, tx, faturas, recorr, dividas, invest,
    goals: [
      { id: 'g1', nome: 'Reserva de emergência', alvo: 9000, atual: 2100, prazo: 'dez/2027' },
      { id: 'g2', nome: 'Viagem para o Nordeste', alvo: 2500, atual: 640, prazo: 'jul/2027' }
    ],
    pessoas: [{ id: 'p1', nome: 'Marina' }],
    consent: [], agenda: [], onboarded: true,
    budgets: { moradia: 1350, mercado: 520, restaur: 220, transp: 220, saude: 220, lazer: 120, assin: 130, compras: 150, educ: 100 },
    prefs: { familia: false }
  };
}
