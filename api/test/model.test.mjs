import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createD1 } from '../src/d1shim.js';
import { toRows, fromRows, columnsOf, SPEC } from '../src/model.js';

const sql = ['0001_init', '0002_account_kind', '0003_household', '0004_household_lists', '0005_admin', '0006_biz', '0007_totp'].map(n => readFileSync(new URL(`../migrations/${n}.sql`, import.meta.url), 'utf8')).join('\n');
const app = JSON.parse(readFileSync(new URL('../fixtures/app-db.json', import.meta.url), 'utf8'));
const U = 'u1';

// remove falsos/nulos e ordena chaves, para comparar objetos de forma canônica
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== false && v[k] != null).map(k => [k, canon(v[k])])) : v;

async function carrega() {
  const d1 = createD1([sql]);
  d1.raw.prepare("INSERT INTO users (id,email,created_at) VALUES (?,?,?)").run(U, 'a@b.c', 1);
  const rows = toRows(app, 1000);
  for (const [t, list] of Object.entries(rows)) {
    for (const r of list) {
      const cols = Object.keys(r).filter(c => columnsOf(t).includes(c)), all = ['user_id', 'seq', ...cols];
      d1.raw.prepare(`INSERT INTO ${t} (${all.join(',')}) VALUES (${all.map(() => '?').join(',')})`).run(U, 1, ...cols.map(c => r[c]));
    }
  }
  return { d1, rows };
}

test('todas as linhas entram no esquema (tipos, CHECKs, NOT NULL)', async () => {
  const { d1, rows } = await carrega();
  for (const t of Object.keys(rows)) {
    const n = d1.raw.prepare(`SELECT COUNT(*) n FROM ${t} WHERE user_id=?`).get(U).n;
    assert.equal(n, rows[t].length, t);
  }
});

test('ida e volta: app -> banco -> app não perde nada', async () => {
  const { d1 } = await carrega();
  const lidas = {};
  for (const t of Object.keys(SPEC)) lidas[t] = d1.raw.prepare(`SELECT * FROM ${t} WHERE user_id=?`).all(U).map(r => ({ ...r }));
  const volta = fromRows(lidas);
  for (const k of ['accounts', 'cards', 'compras', 'tx', 'recorr', 'dividas', 'goals', 'pessoas', 'consent', 'agenda']) {
    const ord = a => a.slice().sort((x, y) => x.id.localeCompare(y.id));
    assert.deepEqual(canon(ord(volta[k])), canon(ord(app[k])), k);
  }
  assert.deepEqual(canon(volta.faturas), canon(app.faturas), 'faturas');
  assert.deepEqual(canon(volta.budgets), canon(app.budgets), 'budgets');
  assert.deepEqual(canon(volta.mei.dasPago), canon(app.mei.dasPago), 'dasPago');
  assert.deepEqual(canon(volta.mei.cobr.sort((a, b) => a.id.localeCompare(b.id))), canon(app.mei.cobr.slice().sort((a, b) => a.id.localeCompare(b.id))), 'cobr');
  assert.deepEqual(canon(volta.mei.clientes), canon(app.mei.clientes), 'clientes');
  assert.deepEqual(canon(volta.invest.sort((a, b) => a.id.localeCompare(b.id))), canon(app.invest.slice().sort((a, b) => a.id.localeCompare(b.id))), 'invest');
  assert.deepEqual(canon(volta.prefs), canon(app.prefs), 'prefs');
  assert.equal(volta.mei.nome, app.mei.nome);
});

test('v_account_balance bate com o saldo calculado pelo app', async () => {
  const { d1 } = await carrega();
  for (const a of app.accounts) {
    const esperado = Math.round((a.inicial + app.tx.filter(t => t.conta === a.id).reduce((s, t) => s + t.valor, 0)) * 100);
    const got = d1.raw.prepare('SELECT balance_cents b FROM v_account_balance WHERE user_id=? AND account_id=?').get(U, a.id).b;
    assert.equal(got, esperado, a.nome);
  }
});

test('integridade: sem órfãos e transferências fechadas', async () => {
  const { d1 } = await carrega();
  assert.deepEqual(d1.raw.prepare('SELECT * FROM v_integridade_orfaos').all(), []);
  assert.deepEqual(d1.raw.prepare('SELECT * FROM v_integridade_transferencias').all(), []);
});

test('v_monthly_flow exclui transferências, faturas, retiradas e o MEI', async () => {
  const { d1 } = await carrega();
  const mei = new Set(app.accounts.filter(a => a.mei).map(a => a.id));
  const normal = t => !t.transf && !t.fatura && !t.invest && !t.reemb && !t.ret && !(t.emp !== undefined ? t.emp : mei.has(t.conta));
  const esperado = {}; app.tx.filter(normal).forEach(t => { const m = t.data.slice(0, 7); esperado[m] = esperado[m] || [0, 0]; if (t.valor > 0) esperado[m][0] += Math.round(t.valor * 100); else esperado[m][1] -= Math.round(t.valor * 100); });
  d1.raw.prepare('SELECT * FROM v_monthly_flow WHERE user_id=?').all(U).forEach(r => assert.deepEqual([r.income_cents, r.expense_cents], esperado[r.month], r.month));
});

test('índice único impede importar o mesmo FITID duas vezes na mesma conta', async () => {
  const { d1 } = await carrega();
  const ins = () => d1.raw.prepare("INSERT INTO transactions (user_id,id,date,description,amount_cents,account_id,external_id,seq,updated_at) VALUES (?,?,?,?,?,?,?,?,?)").run(U, 'x' + Math.random(), '2026-12-01', 'X', -100, app.accounts[0].id, 'FIT1', 1, 1);
  ins(); assert.throws(ins, /UNIQUE/);
});

test('categorias personalizadas e regras de importação viajam nas configurações', async () => {
  const { toRows, fromRows } = await import('../src/model.js');
  const db = { accounts: [], cards: [], compras: [], tx: [], cats: [{ id: 'x1', nome: 'Pets', cor: '#a38a5b', tipo: 'out' }], budgets: { x1: 300 }, prefs: {}, mei: {} };
  const back = fromRows(toRows(db));
  assert.deepEqual(back.cats, db.cats); assert.equal(back.budgets.x1, 300);
});

test('conta de vale (benefício) viaja como carteira e volta como benefício, com crédito mensal', async () => {
  const { toRows, fromRows } = await import('../src/model.js');
  const db = { accounts: [{ id: 'a1', nome: 'Alelo', banco: 'Alelo', tipo: 'beneficio', inicial: 300, cor: '#000', dono: 'p1', vm: 900, vd: 5 }], tx: [], cards: [], compras: [], recorr: [], dividas: [], invest: [], goals: [], pessoas: [], budgets: {}, faturas: {}, prefs: {} };
  const rows = toRows(db); assert.equal(rows.accounts[0].kind, 'carteira');
  const back = fromRows(Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.map(x => ({ ...x, deleted_at: null }))])));
  assert.deepEqual(back.accounts[0], { id: 'a1', nome: 'Alelo', banco: 'Alelo', tipo: 'beneficio', cor: '#000', inicial: 300, dono: 'p1', vm: 900, vd: 5 });
});
