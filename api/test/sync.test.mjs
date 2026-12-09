import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import worker from '../src/index.js';
import { createD1 } from '../src/d1shim.js';
import * as model from '../src/model.js';

const { create } = createRequire(import.meta.url)('../../app/sync.js');
const sql = ['0001_init', '0002_account_kind', '0003_household', '0004_household_lists', '0005_admin', '0006_biz', '0007_totp'].map(n => readFileSync(new URL(`../migrations/${n}.sql`, import.meta.url), 'utf8')).join('\n');
const seed = JSON.parse(readFileSync(new URL('../fixtures/app-db.json', import.meta.url), 'utf8'));
const env = () => ({ DB: createD1([sql]), AUTH_PEPPER: 'p', ALLOWED_ORIGIN: '*', PBKDF2_ITER: '1000', SIGNUP_EMAILS: 'eu@x.com', PRO_EMAILS: 'eu@x.com' });
const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
// "aparelho": um db em memória + armazenamento próprio, conversando com o Worker sem rede
function device(e, net = { up: true }) {
  const d = { db: null, v: 0, storage: mem() };
  d.fetch = async (url, init) => { if (!net.up) throw new TypeError('rede'); return worker.fetch(new Request(url, init), e); };
  d.sync = create({ api: 'https://api.test', model, storage: d.storage, fetch: d.fetch, getDb: () => d.db, setDb: x => { d.db = x; }, version: () => d.v });
  d.edit = fn => { fn(d.db); d.v++; };
  return d;
}
const clone = x => JSON.parse(JSON.stringify(x));

test('entra, sobe os dados do aparelho e o outro aparelho recebe tudo igual', async () => {
  const e = env(), a = device(e), b = device(e);
  a.db = clone(seed); await a.sync.register('eu@x.com', 'senhaforte1'); await a.sync.firstLoad(); const n = await a.sync.uploadAll(a.db); assert.ok(n > 10);
  await b.sync.login('eu@x.com', 'senhaforte1'); const { remote } = await b.sync.firstLoad(); assert.ok(remote);
  assert.equal(remote.tx.length, seed.tx.length); assert.equal(remote.accounts.length, seed.accounts.length); assert.equal(remote.cards.length, seed.cards.length);
  b.db = remote;
  // nada mudou: nenhuma linha pendente nos dois lados
  assert.equal((await a.sync.sync()).sent, 0); assert.equal((await b.sync.sync()).sent, 0);
});

test('lançamento novo, edição e exclusão viajam entre aparelhos; importação vai direto ao banco', async () => {
  const e = env(), a = device(e), b = device(e);
  a.db = clone(seed); await a.sync.register('eu@x.com', 'senhaforte1'); await a.sync.firstLoad(); await a.sync.uploadAll(a.db);
  await b.sync.login('eu@x.com', 'senhaforte1'); b.db = (await b.sync.firstLoad()).remote;
  // A importa 3 lançamentos (lote) e edita outro
  a.edit(db => { db.tx.push(...[1, 2, 3].map(i => ({ id: 'imp' + i, data: '2026-03-0' + i, desc: 'IMPORTADO ' + i, valor: -10 * i, cat: 'outros', conta: db.accounts[0].id, imp: 'lote1', fitid: 'F' + i }))); db.tx[0].desc = 'Editado em A'; });
  const r = await a.sync.sync(); assert.ok(r.ok); assert.equal(r.sent, 4);
  const got = await b.sync.sync(); assert.ok(got.received);
  assert.equal(b.db.tx.filter(t => t.imp === 'lote1').length, 3); assert.equal(b.db.tx.find(t => t.id === 'imp2').fitid, 'F2');
  assert.ok(b.db.tx.some(t => t.desc === 'Editado em A'));
  // B exclui o lote inteiro (desfazer importação) e A recebe
  b.edit(db => { db.tx = db.tx.filter(t => t.imp !== 'lote1'); });
  assert.equal((await b.sync.sync()).sent, 3); await a.sync.sync();
  assert.equal(a.db.tx.filter(t => t.imp === 'lote1').length, 0);
});

test('offline: acumula e envia quando a rede volta; regras e histórico de importação sobrevivem', async () => {
  const e = env(), net = { up: true }, a = device(e, net), b = device(e);
  a.db = clone(seed); await a.sync.register('eu@x.com', 'senhaforte1'); await a.sync.firstLoad(); await a.sync.uploadAll(a.db);
  net.up = false; a.edit(db => { db.tx.push({ id: 'off1', data: '2026-03-05', desc: 'sem rede', valor: -5, cat: 'outros', conta: db.accounts[0].id }); db.regras = { 'PADARIA': 'mercado' }; db.importacoes = [{ id: 'lote9', n: 1 }]; });
  const f = await a.sync.sync(); assert.equal(f.ok, false); assert.equal(a.sync.status(), 'offline');
  net.up = true; const ok = await a.sync.sync(); assert.equal(ok.sent > 0, true);
  await b.sync.login('eu@x.com', 'senhaforte1'); const rem = (await b.sync.firstLoad()).remote;
  assert.ok(rem.tx.some(t => t.id === 'off1')); assert.deepEqual(rem.regras, { PADARIA: 'mercado' }); assert.equal(rem.importacoes[0].id, 'lote9');
});

test('edição durante a sincronização não é sobrescrita; senha errada e outra conta no aparelho', async () => {
  const e = env(), a = device(e), b = device(e);
  a.db = clone(seed); await a.sync.register('eu@x.com', 'senhaforte1'); await a.sync.firstLoad(); await a.sync.uploadAll(a.db);
  await b.sync.login('eu@x.com', 'senhaforte1'); b.db = (await b.sync.firstLoad()).remote;
  b.edit(db => { db.tx.push({ id: 'novoB', data: '2026-03-06', desc: 'de B', valor: -1, cat: 'outros', conta: db.accounts[0].id }); }); await b.sync.sync();
  // A edita enquanto o pull traz o novoB: o setDb não pode apagar a edição local
  const orig = a.fetch; a.fetch = async (u, i) => { if (u.includes('since=')) a.edit(db => { db.tx[1].desc = 'edição local'; }); return orig(u, i); };
  a.sync = create({ api: 'https://api.test', model, storage: a.storage, fetch: a.fetch, getDb: () => a.db, setDb: x => { a.db = x; }, version: () => a.v });
  await a.sync.sync(); assert.equal(a.db.tx[1].desc, 'edição local'); a.fetch = orig;
  a.sync = create({ api: 'https://api.test', model, storage: a.storage, fetch: orig, getDb: () => a.db, setDb: x => { a.db = x; }, version: () => a.v });
  await a.sync.sync(); await a.sync.sync(); assert.ok(a.db.tx.some(t => t.id === 'novoB')); assert.ok(a.db.tx.some(t => t.desc === 'edição local'));
  await assert.rejects(device(e).sync.login('eu@x.com', 'errada123'), { code: 'invalid_credentials' });
});
