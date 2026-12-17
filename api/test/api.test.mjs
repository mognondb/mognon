import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { totpGera } from '../src/index.js';
import { createD1 } from '../src/d1shim.js';
import { toRows, fromRows } from '../src/model.js';

const sql = ['0001_init', '0002_account_kind', '0003_household', '0004_household_lists', '0005_admin', '0006_biz', '0007_totp'].map(n => readFileSync(new URL(`../migrations/${n}.sql`, import.meta.url), 'utf8')).join('\n');
const app = JSON.parse(readFileSync(new URL('../fixtures/app-db.json', import.meta.url), 'utf8'));
const mk = () => ({ DB: createD1([sql]), DEV: '1', AUTH_PEPPER: 'p', ALLOWED_ORIGIN: 'https://app.exemplo.com', BILLING_WEBHOOK_SECRET: 'segredo' });
const call = async (env, method, path, { token, body, headers } = {}) => {
  const res = await worker.fetch(new Request('https://api.test' + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, body: await res.json(), headers: res.headers };
};
async function login(env, email) {
  const r = await call(env, 'POST', '/v1/auth/request', { body: { email } });
  const v = await call(env, 'POST', '/v1/auth/verify', { body: { email, code: r.body.dev_code, device: 'teste' } });
  assert.equal(v.status, 200); return v.body.token;
}
const setPlan = (env, email, plan) => env.DB.raw.prepare('UPDATE users SET plan=? WHERE email=?').run(plan, email);
const acc = (id, extra = {}) => ({ id, name: 'Conta ' + id, kind: 'corrente', initial_cents: 1000, updated_at: 100, ...extra });

test('login por código: rejeita código errado, aceita o certo e não revela se o e-mail existe', async () => {
  const env = mk();
  const r = await call(env, 'POST', '/v1/auth/request', { body: { email: 'Ana@Exemplo.com' } });
  assert.equal(r.status, 200);
  const errado = await call(env, 'POST', '/v1/auth/verify', { body: { email: 'ana@exemplo.com', code: r.body.dev_code === '000000' ? '111111' : '000000' } });
  assert.equal(errado.status, 401);
  const ok = await call(env, 'POST', '/v1/auth/verify', { body: { email: 'ana@exemplo.com', code: r.body.dev_code } });
  assert.equal(ok.status, 200); assert.ok(ok.body.token.length > 30);
  const me = await call(env, 'GET', '/v1/me', { token: ok.body.token }); assert.equal(me.body.email, 'ana@exemplo.com'); assert.equal(me.body.plan, 'free');
  assert.equal((await call(env, 'GET', '/v1/me')).status, 401);
  assert.equal((await call(env, 'GET', '/v1/me', { token: 'x'.repeat(40) })).status, 401);
  // sem DEV o código não vai na resposta
  const prod = { ...env, DEV: '0' }; const p = await call(prod, 'POST', '/v1/auth/request', { body: { email: 'b@b.com' } }); assert.equal(p.body.dev_code, undefined);
});

test('bloqueia força bruta: 5 tentativas erradas travam o código', async () => {
  const env = mk(); const r = await call(env, 'POST', '/v1/auth/request', { body: { email: 'x@y.com' } });
  const certo = r.body.dev_code, errado = certo === '123456' ? '654321' : '123456';
  for (let i = 0; i < 5; i++) assert.equal((await call(env, 'POST', '/v1/auth/verify', { body: { email: 'x@y.com', code: errado } })).status, 401);
  assert.equal((await call(env, 'POST', '/v1/auth/verify', { body: { email: 'x@y.com', code: certo } })).status, 429);
});

test('sync: envia, recebe em outro aparelho e propaga exclusão', async () => {
  const env = mk(), t = await login(env, 'a@a.com');
  const push = await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [acc('a1')], transactions: [{ id: 't1', date: '2026-01-02', description: 'Mercado', amount_cents: -5000, account_id: 'a1', updated_at: 100 }] } } });
  assert.equal(push.status, 200); assert.equal(push.body.applied, 2); assert.equal(push.body.seq, 1);
  const pull = await call(env, 'GET', '/v1/sync?since=0', { token: t });
  assert.equal(pull.body.tables.accounts.length, 1); assert.equal(pull.body.tables.transactions[0].amount_cents, -5000); assert.equal(pull.body.more, false);
  assert.equal(pull.body.tables.accounts[0].user_id, undefined);
  const del = await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { transactions: [{ id: 't1', date: '2026-01-02', description: 'Mercado', amount_cents: -5000, account_id: 'a1', updated_at: 200, deleted_at: 200 }] } } });
  const inc = await call(env, 'GET', `/v1/sync?since=${pull.body.seq}`, { token: t });
  assert.equal(inc.body.tables.transactions[0].deleted_at, 200); assert.equal(inc.body.tables.accounts, undefined);
});

test('conflito: a escrita mais recente vence e a antiga é rejeitada', async () => {
  const env = mk(), t = await login(env, 'a@a.com');
  await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [acc('a1', { name: 'Nova', updated_at: 500 })] } } });
  const velho = await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [acc('a1', { name: 'Velha', updated_at: 300 })] } } });
  assert.deepEqual(velho.body.rejected, [{ table: 'accounts', id: 'a1' }]);
  const pull = await call(env, 'GET', '/v1/sync', { token: t }); assert.equal(pull.body.tables.accounts[0].name, 'Nova');
});

test('isolamento: um usuário nunca vê nem altera dados de outro', async () => {
  const env = mk(), a = await login(env, 'a@a.com'), b = await login(env, 'b@b.com');
  await call(env, 'POST', '/v1/sync', { token: a, body: { changes: { accounts: [acc('a1', { name: 'Da Ana' })] } } });
  assert.equal((await call(env, 'GET', '/v1/sync', { token: b })).body.tables.accounts, undefined);
  await call(env, 'POST', '/v1/sync', { token: b, body: { changes: { accounts: [acc('a1', { name: 'Do Bruno', updated_at: 999 })] } } });
  assert.equal((await call(env, 'GET', '/v1/sync', { token: a })).body.tables.accounts[0].name, 'Da Ana');
  const ex = await call(env, 'GET', '/v1/export', { token: b }); assert.equal(ex.body.data.accounts.length, 1); assert.equal(ex.body.data.accounts[0].name, 'Do Bruno');
});

test('entrada inválida: tabela desconhecida, JSON extra quebrado, CHECK do banco', async () => {
  const env = mk(), t = await login(env, 'a@a.com');
  assert.equal((await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { users: [{ id: 'x' }] } } })).body.error, 'unknown_table');
  assert.equal((await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [acc('a1', { extra: '{quebrado' })] } } })).body.error, 'invalid_extra');
  assert.equal((await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [acc('a1', { kind: 'cripto' })] } } })).status, 409);
  // uma linha inválida derruba o lote inteiro (atômico)
  await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [acc('ok'), acc('ruim', { kind: 'cripto' })] } } });
  assert.equal((await call(env, 'GET', '/v1/export', { token: t })).body.data.accounts.length, 0);
  // não deixa gravar user_id de outro nem colunas fora da lista
  await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [acc('a9', { user_id: 'outro', seq: 99999 })] } } });
  const ex = await call(env, 'GET', '/v1/export', { token: t }); assert.equal(ex.body.data.accounts.length, 1);
});

test('plano Pro é exigido no servidor para as tabelas do MEI', async () => {
  const env = mk(), t = await login(env, 'a@a.com');
  const cli = { mei_clients: [{ id: 'k1', name: 'Cliente', updated_at: 1 }] };
  assert.equal((await call(env, 'POST', '/v1/sync', { token: t, body: { changes: cli } })).status, 402);
  setPlan(env, 'a@a.com', 'pro');
  const me = await call(env, 'GET', '/v1/me', { token: t }); assert.equal(me.body.plan, 'pro');
  assert.equal((await call(env, 'POST', '/v1/sync', { token: t, body: { changes: cli } })).status, 200);
});

test('webhook de cobrança: exige assinatura e muda o plano', async () => {
  const env = mk(), t = await login(env, 'a@a.com');
  const raw = JSON.stringify({ email: 'a@a.com', plan: 'pro', status: 'active', provider: 'hotmart', provider_ref: 'H1' });
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('segredo'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const r0 = await worker.fetch(new Request('https://api.test/v1/billing/webhook', { method: 'POST', body: raw, headers: { 'X-Signature': 'errada' } }), env); assert.equal(r0.status, 401);
  const r1 = await worker.fetch(new Request('https://api.test/v1/billing/webhook', { method: 'POST', body: raw, headers: { 'X-Signature': sig } }), env); assert.equal(r1.status, 200);
  assert.equal((await call(env, 'GET', '/v1/me', { token: t })).body.plan, 'pro');
});

test('import-backup: sobe o backup do app, e o pull reconstrói o mesmo app', async () => {
  const env = mk(), t = await login(env, 'a@a.com'); setPlan(env, 'a@a.com', 'pro');
  const r = await call(env, 'POST', '/v1/import-backup', { token: t, body: { db: app } });
  assert.equal(r.status, 200); assert.equal(r.body.rejected.length, 0);
  const rows = {}; let since = 0, more = true;
  while (more) { const p = (await call(env, 'GET', `/v1/sync?since=${since}`, { token: t })).body; Object.entries(p.tables).forEach(([k, v]) => { rows[k] = (rows[k] || []).concat(v); }); since = p.seq; more = p.more; }
  const back = fromRows(rows);
  assert.equal(back.tx.length, app.tx.length); assert.equal(back.compras.length, app.compras.length);
  const saldo = (d, id) => Math.round((d.accounts.find(a => a.id === id).inicial + d.tx.filter(x => x.conta === id).reduce((s, x) => s + x.valor, 0)) * 100);
  app.accounts.forEach(a => assert.equal(saldo(back, a.id), saldo(app, a.id)));
  // reenviar o mesmo backup é idempotente
  const r2 = await call(env, 'POST', '/v1/import-backup', { token: t, body: { db: app } }); assert.equal(r2.status, 200);
  assert.equal((await call(env, 'GET', '/v1/export', { token: t })).body.data.transactions.length, app.tx.length);
});

test('free: import-backup ignora as tabelas do MEI em vez de falhar', async () => {
  const env = mk(), t = await login(env, 'a@a.com');
  const r = await call(env, 'POST', '/v1/import-backup', { token: t, body: { db: app } }); assert.equal(r.status, 200);
  const ex = await call(env, 'GET', '/v1/export', { token: t }); assert.equal(ex.body.data.mei_clients.length, 0); assert.ok(ex.body.data.transactions.length > 0);
});

test('LGPD: excluir a conta apaga tudo e invalida a sessão', async () => {
  const env = mk(), t = await login(env, 'a@a.com');
  await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [acc('a1')] } } });
  assert.equal((await call(env, 'DELETE', '/v1/account', { token: t, body: {} })).status, 400);
  assert.equal((await call(env, 'DELETE', '/v1/account', { token: t, body: { confirm: 'EXCLUIR' } })).status, 200);
  assert.equal((await call(env, 'GET', '/v1/me', { token: t })).status, 401);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM accounts').get().n, 0);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM users WHERE email='a@a.com'").get().n, 0);
});

test('CORS só libera origens permitidas', async () => {
  const env = mk();
  const ok = await call(env, 'GET', '/v1/health', { headers: { Origin: 'https://app.exemplo.com' } }); assert.equal(ok.headers.get('Access-Control-Allow-Origin'), 'https://app.exemplo.com');
  const no = await call(env, 'GET', '/v1/health', { headers: { Origin: 'https://malicioso.com' } }); assert.equal(no.headers.get('Access-Control-Allow-Origin'), null);
});

// ---------------------------------------------------------------- login por senha
const mkp = (extra = {}) => ({ ...mk(), PBKDF2_ITER: '1000', SIGNUP_EMAILS: 'eu@exemplo.com', PRO_EMAILS: 'eu@exemplo.com', ...extra });

test('senha: só e-mail autorizado cria conta, entra, e senha errada é recusada', async () => {
  const env = mkp();
  assert.equal((await call(env, 'POST', '/v1/auth/register', { body: { email: 'outro@x.com', password: 'senhaforte1' } })).status, 403);
  assert.equal((await call(env, 'POST', '/v1/auth/register', { body: { email: 'eu@exemplo.com', password: 'curta' } })).status, 400);
  // senhas fracas: só números, só letras, comum, ou com o começo do e-mail
  for (const fraca of ['12345678', 'somenteletras', 'password1', 'exemplo12345'])
    assert.equal((await call(env, 'POST', '/v1/auth/register', { body: { email: 'exemplo@x.com', password: fraca } })).status, fraca === 'exemplo12345' ? 400 : 400);
  const r = await call(env, 'POST', '/v1/auth/register', { body: { email: 'Eu@Exemplo.com', password: 'senhaforte1' } });
  assert.equal(r.status, 200); assert.equal(r.body.user.plan, 'pro');
  assert.equal((await call(env, 'POST', '/v1/auth/register', { body: { email: 'eu@exemplo.com', password: 'senhaforte1' } })).status, 409);
  assert.equal((await call(env, 'POST', '/v1/auth/login', { body: { email: 'eu@exemplo.com', password: 'errada123' } })).status, 401);
  const l = await call(env, 'POST', '/v1/auth/login', { body: { email: 'eu@exemplo.com', password: 'senhaforte1' } });
  assert.equal(l.status, 200); assert.equal((await call(env, 'GET', '/v1/me', { token: l.body.token })).body.plan, 'pro');
});

test('senha: 5 erros travam o login por 15 min; trocar senha derruba as outras sessões', async () => {
  const env = mkp(); await call(env, 'POST', '/v1/auth/register', { body: { email: 'eu@exemplo.com', password: 'senhaforte1' } });
  for (let i = 0; i < 5; i++) assert.equal((await call(env, 'POST', '/v1/auth/login', { body: { email: 'eu@exemplo.com', password: 'x' + i } })).status, 401);
  assert.equal((await call(env, 'POST', '/v1/auth/login', { body: { email: 'eu@exemplo.com', password: 'senhaforte1' } })).status, 429);
  const e2 = mkp(); const a = await call(e2, 'POST', '/v1/auth/register', { body: { email: 'eu@exemplo.com', password: 'senhaforte1' } });
  const b = await call(e2, 'POST', '/v1/auth/login', { body: { email: 'eu@exemplo.com', password: 'senhaforte1' } });
  assert.equal((await call(e2, 'POST', '/v1/auth/password', { token: b.body.token, body: { current: 'senhaforte1', next: 'novasenha22' } })).status, 200);
  assert.equal((await call(e2, 'GET', '/v1/me', { token: a.body.token })).status, 401);
  assert.equal((await call(e2, 'GET', '/v1/me', { token: b.body.token })).status, 200);
  assert.equal((await call(e2, 'POST', '/v1/auth/login', { body: { email: 'eu@exemplo.com', password: 'novasenha22' } })).status, 200);
});

test('wipe de dados mantém a conta e propaga exclusão', async () => {
  const env = mkp(); const r = await call(env, 'POST', '/v1/auth/register', { body: { email: 'eu@exemplo.com', password: 'senhaforte1' } }), t = r.body.token;
  await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [acc('a1')] } } });
  assert.equal((await call(env, 'POST', '/v1/data/wipe', { token: t, body: {} })).status, 400);
  assert.equal((await call(env, 'POST', '/v1/data/wipe', { token: t, body: { confirm: 'EXCLUIR' } })).status, 200);
  const p = await call(env, 'GET', '/v1/sync?since=0', { token: t }); assert.ok(p.body.tables.accounts[0].deleted_at);
});

// ---------------------------------------------------------------- conta acompanhada pela CM
test('conta acompanhada: a CM abre os dados do cliente, com trilha de auditoria; o cliente revoga', async () => {
  const env = mkp({ SIGNUP_EMAILS: 'cm@x.com,cli@x.com,ind@x.com', CM_EMAILS: 'cm@x.com' });
  const reg = (email, kind) => call(env, 'POST', '/v1/auth/register', { body: { email, password: 'senhaforte1', kind } });
  const cm = (await reg('cm@x.com')).body, cli = (await reg('cli@x.com', 'acompanhada')).body, ind = (await reg('ind@x.com', 'independente')).body;
  assert.equal(cli.user.kind, 'acompanhada'); assert.equal(cli.user.cm_access, 1); assert.equal(ind.user.cm_access, 0); assert.equal(cm.user.cm, true);
  await call(env, 'POST', '/v1/sync', { token: cli.token, body: { changes: { accounts: [acc('a1')] } } });
  // lista de clientes: só a equipe da CM, só contas acompanhadas
  assert.equal((await call(env, 'GET', '/v1/cm/clients', { token: cli.token })).status, 403);
  const lista = await call(env, 'GET', '/v1/cm/clients', { token: cm.token }); assert.deepEqual(lista.body.clients.map(c => c.email), ['cli@x.com']);
  // a CM lê os dados do cliente; um cliente não lê os de outro; conta independente não abre
  const h = id => ({ 'X-Acting-As': id });
  const p = await call(env, 'GET', '/v1/sync?since=0', { token: cm.token, headers: h(cli.user.id) }); assert.equal(p.status, 200); assert.equal(p.body.tables.accounts.length, 1);
  assert.equal((await call(env, 'GET', '/v1/sync?since=0', { token: ind.token, headers: h(cli.user.id) })).status, 403);
  assert.equal((await call(env, 'GET', '/v1/sync?since=0', { token: cm.token, headers: h(ind.user.id) })).status, 403);
  assert.equal((await call(env, 'POST', '/v1/cm/open', { token: cm.token, body: { client: cli.user.id } })).status, 200);
  const au = await env.DB.prepare("SELECT detail FROM audit_log WHERE user_id = ? AND action = 'cm_open'").bind(cli.user.id).all(); assert.equal(au.results[0].detail, 'cm@x.com');
  // o cliente encerra o compartilhamento
  assert.equal((await call(env, 'POST', '/v1/account/share', { token: cli.token, body: { enabled: false } })).body.kind, 'independente');
  assert.equal((await call(env, 'GET', '/v1/sync?since=0', { token: cm.token, headers: h(cli.user.id) })).status, 403);
  assert.equal((await call(env, 'GET', '/v1/cm/clients', { token: cm.token })).body.clients.length, 0);
});

// ---------------------------------------------------------------- aparelhos conectados e relógio
test('aparelhos: lista, encerra um, encerra os outros; sessão encerrada perde o acesso', async () => {
  const env = mkp(); const reg = await call(env, 'POST', '/v1/auth/register', { body: { email: 'eu@exemplo.com', password: 'senhaforte1', device: 'iPhone' } });
  const l2 = await call(env, 'POST', '/v1/auth/login', { body: { email: 'eu@exemplo.com', password: 'senhaforte1', device: 'Notebook' } });
  const l3 = await call(env, 'POST', '/v1/auth/login', { body: { email: 'eu@exemplo.com', password: 'senhaforte1', device: 'Tablet' } });
  const ls = await call(env, 'GET', '/v1/sessions', { token: reg.body.token }); assert.equal(ls.body.sessions.length, 3);
  assert.equal(ls.body.sessions.filter(s => s.current).length, 1); assert.equal(ls.body.sessions.find(s => s.current).device, 'iPhone');
  const nb = ls.body.sessions.find(s => s.device === 'Notebook');
  assert.equal((await call(env, 'DELETE', '/v1/sessions/' + nb.id, { token: reg.body.token })).status, 200);
  assert.equal((await call(env, 'GET', '/v1/me', { token: l2.body.token })).status, 401);
  assert.equal((await call(env, 'DELETE', '/v1/sessions/' + nb.id, { token: reg.body.token })).status, 404);
  assert.equal((await call(env, 'DELETE', '/v1/sessions/others', { token: reg.body.token })).status, 200);
  assert.equal((await call(env, 'GET', '/v1/me', { token: l3.body.token })).status, 401);
  assert.equal((await call(env, 'GET', '/v1/me', { token: reg.body.token })).status, 200);
});

test('relógio adiantado de um aparelho não vence as edições seguintes', async () => {
  const env = mkp(); const t = (await call(env, 'POST', '/v1/auth/register', { body: { email: 'eu@exemplo.com', password: 'senhaforte1' } })).body.token;
  const futuro = Date.now() + 365 * 864e5;
  await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [{ ...acc('a1'), name: 'Relógio adiantado', updated_at: futuro }] } } });
  const r = await call(env, 'POST', '/v1/sync', { token: t, body: { changes: { accounts: [{ ...acc('a1'), name: 'Edição correta', updated_at: Date.now() + 10000 }] } } });
  assert.equal(r.body.rejected.length, 0);
});

// ---------------------------------------------------------------- casa compartilhada (contas vinculadas)
test('casa: convite por usuário ou e-mail, aceite, e cada um mostra só o que marcou', async () => {
  const env = mkp({ SIGNUP_EMAILS: 'ana@x.com,bia@x.com,solo@x.com' });
  const reg = (email, handle) => call(env, 'POST', '/v1/auth/register', { body: { email, password: 'senhaforte1', handle } });
  const ana = (await reg('ana@x.com', 'ana.s')).body, bia = (await reg('bia@x.com', 'bia_m')).body; await reg('solo@x.com');
  assert.equal(ana.user.handle, 'ana.s');
  assert.equal((await reg('solo2@x.com', 'ana.s')).status, 403);                                         // e-mail fora da lista continua barrado
  assert.equal((await call(env, 'POST', '/v1/me/handle', { token: bia.token, body: { handle: 'ANA.S' } })).status, 409);   // usuário único
  assert.equal((await call(env, 'POST', '/v1/me/handle', { token: bia.token, body: { handle: 'x' } })).status, 400);
  // Ana lança despesas: aluguel (1000) na conta a1, mercado (200) na conta pessoal a2
  const tx = (id, conta, cat, valor, desc, extra = {}) => ({ id, date: '2026-12-01', description: desc, amount_cents: valor, category: cat, account_id: conta, kind: 'normal', updated_at: 100, ...extra });
  await call(env, 'POST', '/v1/sync', { token: ana.token, body: { changes: { accounts: [acc('a1'), acc('a2')], transactions: [tx('t1', 'a1', 'moradia', -100000, 'Aluguel'), tx('t2', 'a2', 'mercado', -20000, 'Mercado da Ana'), tx('t3', 'a1', 'saude', -5000, 'Consulta', { extra: JSON.stringify({ share: false }) })] } } });
  // sem casa: nada de feed
  assert.equal((await call(env, 'GET', '/v1/household/feed', { token: ana.token })).status, 404);
  // convite desconhecido não revela nada; convite real por @usuário
  assert.equal((await call(env, 'POST', '/v1/household/invite', { token: ana.token, body: { to: 'ninguem@x.com' } })).status, 200);
  assert.equal((await call(env, 'POST', '/v1/household/invite', { token: ana.token, body: { to: '@bia_m' } })).status, 200);
  const bi = await call(env, 'GET', '/v1/household', { token: bia.token }); assert.equal(bi.body.invites.length, 1); assert.equal(bi.body.household, null);
  assert.equal((await call(env, 'GET', '/v1/household/feed', { token: bia.token })).status, 404);      // convidado ainda não vê nada
  assert.equal((await call(env, 'POST', '/v1/household/respond', { token: bia.token, body: { household_id: bi.body.invites[0].household_id, accept: true } })).status, 200);
  // Ana ainda não marcou nada: privado por padrão
  let f = await call(env, 'GET', '/v1/household/feed', { token: bia.token }); assert.equal(f.body.members.find(m => !m.me).tx.length, 0);
  // Ana compartilha só a conta a1; a consulta ficou fora com share:false
  assert.equal((await call(env, 'POST', '/v1/household/share', { token: ana.token, body: { accounts: ['a1'], cards: [], cats: null, nickname: 'Ana' } })).status, 200);
  f = await call(env, 'GET', '/v1/household/feed', { token: bia.token });
  const da = f.body.members.find(m => !m.me); assert.deepEqual(da.tx.map(t => t.desc), ['Aluguel']); assert.equal(da.nome, 'Ana'); assert.equal(da.tx[0].valor, -1000);
  // pessoa sem o app: o gasto lançado em nome dela aparece na casa mesmo numa conta não compartilhada
  await call(env, 'POST', '/v1/sync', { token: ana.token, body: { changes: { people: [{ id: 'p1', name: 'Vó Lia', extra: JSON.stringify({ semApp: true }), updated_at: 200 }], transactions: [tx('t4', 'a2', 'saude', -3000, 'Farmácia da Vó', { updated_at: 200, extra: JSON.stringify({ quem: 'p1' }) })] } } });
  f = await call(env, 'GET', '/v1/household/feed', { token: bia.token });
  const dm = f.body.members.find(m => !m.me); assert.ok(dm.tx.some(t => t.desc === 'Farmácia da Vó')); assert.deepEqual(dm.pessoas, [{ id: 'p1', nome: 'Vó Lia' }]);
  // filtro por categoria e esconder descrição
  await call(env, 'POST', '/v1/household/share', { token: ana.token, body: { accounts: ['a1', 'a2'], cats: ['mercado'], detail: false } });
  f = await call(env, 'GET', '/v1/household/feed', { token: bia.token }); const d2 = f.body.members.find(m => !m.me).tx.filter(t => t.cat !== 'saude' || t.id !== 't4'); assert.equal(d2.length, 1); assert.equal(d2[0].cat, 'mercado'); assert.equal(d2[0].desc, '');
  // quem não está na casa não vê; sair corta o acesso
  const solo = (await call(env, 'POST', '/v1/auth/login', { body: { email: 'solo@x.com', password: 'senhaforte1' } })).body;
  assert.equal((await call(env, 'GET', '/v1/household/feed', { token: solo.token })).status, 404);
  assert.equal((await call(env, 'POST', '/v1/household/leave', { token: ana.token })).status, 200);
  f = await call(env, 'GET', '/v1/household/feed', { token: bia.token }); assert.equal(f.body.members.length, 1);
  // apagar a conta remove os vínculos
  await call(env, 'POST', '/v1/household/invite', { token: bia.token, body: { to: 'ana@x.com' } });
  assert.equal((await call(env, 'DELETE', '/v1/account', { token: bia.token, body: { confirm: 'EXCLUIR' } })).status, 200);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM household_members WHERE user_id = ?').bind(bia.user.id).first('n')), 0);
});

// ---------------------------------------------------------------- lista de mercado da casa
test('lista da casa: só membros, edições de duas pessoas se juntam item a item, apagar vira marca', async () => {
  const env = mkp({ SIGNUP_EMAILS: 'ana@x.com,bia@x.com,solo@x.com' });
  const reg = (email, handle) => call(env, 'POST', '/v1/auth/register', { body: { email, password: 'senhaforte1', handle } });
  const ana = (await reg('ana@x.com', 'ana.s')).body, bia = (await reg('bia@x.com', 'bia_m')).body, solo = (await reg('solo@x.com')).body;
  const L = (tk, m, p, body) => call(env, m, p, { token: tk, body });
  assert.equal((await L(ana.token, 'GET', '/v1/household/lists')).status, 404);                          // sem casa não há lista
  await L(ana.token, 'POST', '/v1/household/invite', { to: '@bia_m' });
  const inv = (await L(bia.token, 'GET', '/v1/household')).body.invites[0].household_id;
  await L(bia.token, 'POST', '/v1/household/respond', { household_id: inv, accept: true });
  const agora = Date.now();
  let r = await L(ana.token, 'PUT', '/v1/household/lists/mercado-1', { name: 'Mercado', items: [{ id: 'i1', n: 'Leite', q: 2, u: agora, by: 'ana' }, { id: 'i2', n: 'Pão', u: agora }] });
  assert.equal(r.status, 200); assert.equal(r.body.items.length, 2);
  // a Bia marca o leite e acrescenta arroz, enquanto a Ana apaga o pão: nada se perde
  r = await L(bia.token, 'PUT', '/v1/household/lists/mercado-1', { items: [{ id: 'i1', n: 'Leite', q: 2, f: 1, u: agora + 10, fb: 'bia' }, { id: 'i3', n: 'Arroz', u: agora + 10 }] });
  r = await L(ana.token, 'PUT', '/v1/household/lists/mercado-1', { items: [{ id: 'i2', d: 1, u: agora + 20 }] });
  const lst = (await L(bia.token, 'GET', '/v1/household/lists')).body.lists[0];
  assert.equal(lst.name, 'Mercado');
  assert.deepEqual(lst.items.filter(i => !i.d).map(i => i.n).sort(), ['Arroz', 'Leite']);
  assert.equal(lst.items.find(i => i.id === 'i1').f, 1);
  assert.equal(lst.items.find(i => i.id === 'i2').d, 1);                                                 // marca de apagado viaja junto
  // edição mais antiga não vence a mais nova
  r = await L(ana.token, 'PUT', '/v1/household/lists/mercado-1', { items: [{ id: 'i1', n: 'Leite velho', u: agora - 5000 }] });
  assert.equal(r.body.items.find(i => i.id === 'i1').n, 'Leite');
  // texto é limpo e limitado
  r = await L(ana.token, 'PUT', '/v1/household/lists/mercado-1', { items: [{ id: 'i9', n: 'x'.repeat(500), q: 99999, p: -3, u: agora + 30 }, { id: '../x', n: 'ruim' }, { n: 'sem id' }] });
  const i9 = r.body.items.find(i => i.id === 'i9'); assert.equal(i9.n.length, 80); assert.equal(i9.q, 999); assert.equal(i9.p, 0); assert.equal(r.body.items.length, 4);
  // quem não está na casa não lê nem escreve, nem acerta o id de outra casa
  assert.equal((await L(solo.token, 'GET', '/v1/household/lists')).status, 404);
  assert.equal((await L(solo.token, 'PUT', '/v1/household/lists/mercado-1', { items: [] })).status, 404);
  // apagar a lista e sair da casa limpam tudo
  assert.equal((await L(bia.token, 'DELETE', '/v1/household/lists/mercado-1')).status, 200);
  assert.equal((await L(ana.token, 'GET', '/v1/household/lists')).body.lists.length, 0);
  assert.equal((await L(ana.token, 'PUT', '/v1/household/lists/mercado-1', { items: [] })).status, 410);
});

test('entrar com Google/Apple: confere assinatura, destinatário e e-mail verificado; cria ou entra', async () => {
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
  const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const tok = async (claims, alg = 'RS256') => {
    const h = b64({ alg, kid: 'k1' }), p = b64({ iss: 'https://accounts.google.com', aud: 'cli-google', exp: Date.now() / 1000 + 600, email: 'g@exemplo.com', email_verified: true, name: 'Gê', ...claims });
    const sig = Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(h + '.' + p))).toString('base64url');
    return `${h}.${p}.${sig}`;
  };
  const env = { ...mk(), ALLOW_SIGNUP: '1', GOOGLE_CLIENT_IDS: 'cli-google', APPLE_CLIENT_IDS: 'br.app.juno', SOCIAL_JWKS: { google: { keys: [jwk] }, apple: { keys: [jwk] } } };
  const pv = await call(env, 'GET', '/v1/auth/providers'); assert.deepEqual(pv.body, { google: 'cli-google', apple: 'br.app.juno', googleIos: null });
  const sem = await call(mk(), 'GET', '/v1/auth/providers'); assert.deepEqual(sem.body, { google: null, apple: null, googleIos: null });
  assert.equal((await call(mk(), 'POST', '/v1/auth/social', { body: { provider: 'google', idToken: await tok({}) } })).status, 501);
  const ok = await call(env, 'POST', '/v1/auth/social', { body: { provider: 'google', idToken: await tok({}) } });
  assert.equal(ok.status, 200); assert.equal(ok.body.user.email, 'g@exemplo.com');
  const de = await call(env, 'GET', '/v1/me', { token: ok.body.token }); assert.equal(de.status, 200);
  const de2 = await call(env, 'POST', '/v1/auth/social', { body: { provider: 'google', idToken: await tok({}) } });
  assert.equal(de2.body.user.id, ok.body.user.id); // segunda vez entra na mesma conta
  for (const ruim of [await tok({ aud: 'outro' }), await tok({ exp: 1 }), await tok({ iss: 'https://evil.com' }), (await tok({})).slice(0, -4) + 'AAAA', 'lixo'])
    assert.equal((await call(env, 'POST', '/v1/auth/social', { body: { provider: 'google', idToken: ruim } })).status, 401);
  assert.equal((await call(env, 'POST', '/v1/auth/social', { body: { provider: 'google', idToken: await tok({ email_verified: false, email: 'x@x.com' }) } })).status, 403);
  const ap = await call(env, 'POST', '/v1/auth/social', { body: { provider: 'apple', idToken: await tok({ iss: 'https://appleid.apple.com', aud: 'br.app.juno', email: 'a@icloud.com', email_verified: 'true' }) } });
  assert.equal(ap.status, 200);
  const fechado = { ...env, ALLOW_SIGNUP: '0', SIGNUP_EMAILS: '' };
  assert.equal((await call(fechado, 'POST', '/v1/auth/social', { body: { provider: 'google', idToken: await tok({ email: 'novo@x.com' }) } })).status, 403);
});

test('esqueci a senha: código por e-mail troca a senha, derruba sessões antigas e exige senha forte', async () => {
  const env = mk(); env.ALLOW_SIGNUP = '1';
  const r = await call(env, 'POST', '/v1/auth/register', { body: { email: 'rec@exemplo.com', password: 'Senhaboa123' } }); assert.equal(r.status, 200);
  const velho = r.body.token;
  const rq = await call(env, 'POST', '/v1/auth/request', { body: { email: 'rec@exemplo.com', purpose: 'reset' } }); const code = rq.body.dev_code;
  assert.equal((await call(env, 'POST', '/v1/auth/reset', { body: { email: 'rec@exemplo.com', code: code === '000000' ? '111111' : '000000', password: 'Novasenha456' } })).status, 401);
  assert.equal((await call(env, 'POST', '/v1/auth/reset', { body: { email: 'rec@exemplo.com', code, password: '12345678' } })).status, 400);
  const ok = await call(env, 'POST', '/v1/auth/reset', { body: { email: 'rec@exemplo.com', code, password: 'Novasenha456' } });
  assert.equal(ok.status, 200); assert.ok(ok.body.token);
  assert.equal((await call(env, 'GET', '/v1/me', { token: velho })).status, 401); // sessão antiga encerrada
  assert.equal((await call(env, 'POST', '/v1/auth/login', { body: { email: 'rec@exemplo.com', password: 'Senhaboa123' } })).status, 401);
  assert.equal((await call(env, 'POST', '/v1/auth/login', { body: { email: 'rec@exemplo.com', password: 'Novasenha456' } })).status, 200);
  assert.equal((await call(env, 'POST', '/v1/auth/reset', { body: { email: 'rec@exemplo.com', code, password: 'Outrasenha789' } })).status, 401); // código já usado
});

test('cadastro: no máximo 5 contas novas por hora por origem', async () => {
  const env = mk(); env.ALLOW_SIGNUP = '1';
  const reg = i => call(env, 'POST', '/v1/auth/register', { headers: { 'CF-Connecting-IP': '203.0.113.9' }, body: { email: `u${i}@exemplo.com`, password: 'Senhaboa123' } });
  for (let i = 0; i < 5; i++) assert.equal((await reg(i)).status, 200);
  assert.equal((await reg(5)).status, 429);
  const outro = await call(env, 'POST', '/v1/auth/register', { headers: { 'CF-Connecting-IP': '203.0.113.10' }, body: { email: 'v@exemplo.com', password: 'Senhaboa123' } });
  assert.equal(outro.status, 200);
});

test('administração da CM: lista, Pro com validade, bloqueio, exclusão e auditoria; sem acesso a dados financeiros', async () => {
  const env = { ...mk(), CM_EMAILS: 'cm@x.com' };
  const cm = await login(env, 'cm@x.com'), t = await login(env, 'cli@x.com'), outro = await login(env, 'outro@x.com');
  const ad = (m, p, o = {}) => call(env, m, '/v1/admin' + p, { token: cm, ...o });
  // quem não é da CM não entra
  assert.equal((await call(env, 'GET', '/v1/admin/users', { token: t })).status, 403);
  const l = await ad('GET', '/users?q=cli'); assert.equal(l.status, 200); assert.equal(l.body.users.length, 1);
  const id = l.body.users[0].id; assert.equal(l.body.users[0].plan, 'free');
  // Pro exige motivo; com validade vencida/ inválida é recusado
  assert.equal((await ad('POST', `/users/${id}/plan`, { body: { plan: 'pro' } })).status, 400);
  assert.equal((await ad('POST', `/users/${id}/plan`, { body: { plan: 'pro', reason: 'teste', until: '2020-01-01' } })).status, 400);
  const on = await ad('POST', `/users/${id}/plan`, { body: { plan: 'pro', reason: 'parceria', until: '2999-12-31' } });
  assert.equal(on.status, 200); assert.equal(on.body.user.plan, 'pro');
  assert.equal((await call(env, 'GET', '/v1/me', { token: t })).body.plan, 'pro');
  // validade vencida volta para o gratuito sem ninguém mexer
  env.DB.raw.prepare('UPDATE users SET pro_until = 1000 WHERE id = ?').run(id);
  assert.equal((await call(env, 'GET', '/v1/me', { token: t })).body.plan, 'free');
  // bloqueio derruba as sessões e impede novo login; a equipe não bloqueia a si nem a outros da equipe
  const me = (await call(env, 'GET', '/v1/me', { token: cm })).body;
  assert.equal((await ad('POST', `/users/${me.id}/block`, { body: { blocked: true, reason: 'teste' } })).status, 403);
  assert.equal((await ad('POST', `/users/${id}/block`, { body: { blocked: true } })).status, 400);
  assert.equal((await ad('POST', `/users/${id}/block`, { body: { blocked: true, reason: 'fraude' } })).status, 200);
  assert.equal((await call(env, 'GET', '/v1/me', { token: t })).status, 401);
  const r = await call(env, 'POST', '/v1/auth/request', { body: { email: 'cli@x.com' } });
  assert.equal((await call(env, 'POST', '/v1/auth/verify', { body: { email: 'cli@x.com', code: r.body.dev_code } })).status, 403);
  assert.equal((await ad('POST', `/users/${id}/block`, { body: { blocked: false } })).status, 200);
  // dados financeiros continuam inacessíveis pelo painel
  assert.equal((await ad('GET', `/users/${id}/sync`)).status, 404);
  // exclusão exige confirmar o e-mail e motivo; a auditoria registra e não guarda o e-mail
  const oid = (await ad('GET', '/users?q=outro')).body.users[0].id;
  assert.equal((await ad('POST', `/users/${oid}/delete`, { body: { confirm: 'errado@x.com', reason: 'pedido do titular' } })).status, 400);
  assert.equal((await ad('POST', `/users/${oid}/delete`, { body: { confirm: 'outro@x.com', reason: 'pedido do titular' } })).status, 200);
  assert.equal((await call(env, 'GET', '/v1/me', { token: outro })).status, 401);
  const ev = (await ad('GET', '/audit')).body.events.map(e => e.action);
  for (const a of ['admin_pro_on', 'admin_block', 'admin_unblock', 'admin_delete']) assert.ok(ev.includes(a), a);
  assert.ok(!JSON.stringify((await ad('GET', '/audit')).body).includes('outro@x.com'));
});

// ---------------------------------------------------------------- negócio compartilhado (MEI em sociedade)
test('negócio: dois sócios com CNPJs diferentes veem receitas e despesas do MEI um do outro, e só do MEI', async () => {
  const env = mkp({ SIGNUP_EMAILS: 'ana@x.com,bia@x.com,solo@x.com' });
  const reg = (email, handle) => call(env, 'POST', '/v1/auth/register', { body: { email, password: 'senhaforte1', handle } });
  const ana = (await reg('ana@x.com', 'ana.s')).body, bia = (await reg('bia@x.com', 'bia_m')).body, solo = (await reg('solo@x.com')).body;
  const tx = (id, conta, cat, valor, desc, extra = {}) => ({ id, date: '2026-12-01', description: desc, amount_cents: valor, category: cat, account_id: conta, kind: 'normal', updated_at: 100, ...extra });
  const mei = (nome, cnpj, orc) => ({ id: 'mei', value: JSON.stringify({ ativo: true, nome, cnpj, orc, metaLucro: 3000 }), updated_at: 100 });
  await call(env, 'POST', '/v1/sync', { token: ana.token, body: { changes: { accounts: [acc('m1', { is_mei: 1 }), acc('p1')], transactions: [tx('t1', 'm1', 'mei_rec', 500000, 'Projeto site'), tx('t2', 'm1', 'mei_insumos', -20000, 'Licenças'), tx('t3', 'p1', 'mercado', -9000, 'Mercado pessoal'), tx('t4', 'm1', 'mei_retsai', -100000, 'Retirada', { kind: 'transfer', transfer_group: 'g1' })], settings: [mei('Ana Design', '11.111.111/0001-11', { mei_insumos: 500 })] } } });
  await call(env, 'POST', '/v1/sync', { token: bia.token, body: { changes: { accounts: [acc('m2', { is_mei: 1 })], transactions: [tx('u1', 'm2', 'mei_rec', 300000, 'Consultoria'), tx('u2', 'm2', 'mei_frete', -5000, 'Frete')], settings: [mei('Bia Consultoria', '22.222.222/0001-22', {})] } } });
  assert.equal((await call(env, 'GET', '/v1/biz/feed', { token: ana.token })).status, 404);               // sem negócio, sem feed
  assert.equal((await call(env, 'POST', '/v1/biz/invite', { token: ana.token, body: { to: 'ninguem@x.com' } })).status, 200);
  assert.equal((await call(env, 'POST', '/v1/biz/invite', { token: ana.token, body: { to: '@bia_m' } })).status, 200);
  const bi = await call(env, 'GET', '/v1/biz', { token: bia.token }); assert.equal(bi.body.invites.length, 1); assert.equal(bi.body.biz, null);
  assert.equal((await call(env, 'GET', '/v1/biz/feed', { token: bia.token })).status, 404);                // convidado ainda não vê nada
  assert.equal((await call(env, 'POST', '/v1/biz/respond', { token: bia.token, body: { biz_id: bi.body.invites[0].biz_id, accept: true } })).status, 200);
  const f = await call(env, 'GET', '/v1/biz/feed', { token: bia.token });
  assert.equal(f.body.members.length, 2);
  const da = f.body.members.find(m => !m.me), db_ = f.body.members.find(m => m.me);
  assert.equal(da.cnpj, '11.111.111/0001-11'); assert.equal(da.empresa, 'Ana Design'); assert.equal(da.orc.mei_insumos, 500);
  assert.deepEqual(da.tx.map(t => t.desc).sort(), ['Licenças', 'Projeto site']);                           // nada de conta pessoal nem transferência
  assert.equal(db_.cnpj, '22.222.222/0001-22'); assert.equal(db_.tx.length, 2);
  // esconder a descrição
  await call(env, 'POST', '/v1/biz/share', { token: ana.token, body: { detail: false, nickname: 'Ana' } });
  const f2 = await call(env, 'GET', '/v1/biz/feed', { token: bia.token }); const a2 = f2.body.members.find(m => !m.me);
  assert.ok(a2.tx.every(t => t.desc === '')); assert.equal(a2.nome, 'Ana'); assert.equal(a2.tx.find(t => t.cat === 'mei_rec').valor, 5000);
  // quem não está no negócio não vê; casa e negócio são independentes; sair corta o acesso
  assert.equal((await call(env, 'GET', '/v1/biz/feed', { token: solo.token })).status, 404);
  assert.equal((await call(env, 'GET', '/v1/household', { token: ana.token })).body.household, null);
  assert.equal((await call(env, 'POST', '/v1/biz/leave', { token: bia.token })).status, 200);
  assert.equal((await call(env, 'GET', '/v1/biz/feed', { token: bia.token })).status, 404);
});

// ---------------------------------------------------------------- verificação em duas etapas (TOTP)
test('2FA: só a equipe ativa; login exige o código, recusa reuso, aceita recuperação uma vez e trava após 5 erros', async () => {
  const env = mkp({ SIGNUP_EMAILS: 'cm@x.com,cli@x.com', CM_EMAILS: 'cm@x.com' });
  const reg = email => call(env, 'POST', '/v1/auth/register', { body: { email, password: 'senhaforte1' } });
  const cm = (await reg('cm@x.com')).body, cli = (await reg('cli@x.com')).body;
  assert.equal(cm.user.totp, false);
  assert.equal((await call(env, 'POST', '/v1/auth/2fa/setup', { token: cli.token })).status, 403);          // cliente comum não ativa
  const st = await call(env, 'POST', '/v1/auth/2fa/setup', { token: cm.token }); assert.equal(st.status, 200); assert.match(st.body.uri, /^otpauth:\/\/totp\//);
  assert.equal((await call(env, 'POST', '/v1/auth/2fa/enable', { token: cm.token, body: { code: '000000' } })).status, 401);
  const en = await call(env, 'POST', '/v1/auth/2fa/enable', { token: cm.token, body: { code: await totpGera(st.body.secret) } });
  assert.equal(en.status, 200); assert.equal(en.body.recovery.length, 8);
  const login = (body) => call(env, 'POST', '/v1/auth/login', { body: { email: 'cm@x.com', password: 'senhaforte1', ...body } });
  assert.equal((await login({})).body.error, 'totp_required');                                              // senha certa, falta o código
  assert.equal((await login({ totp: '123456' })).status, 401);
  // o código de agora já foi usado no ativar: precisa esperar o próximo período (simulado atrasando o último aceito)
  env.DB.raw.prepare('UPDATE users SET totp_last = 0 WHERE email = ?').run('cm@x.com');
  const ok = await login({ totp: await totpGera(st.body.secret) }); assert.equal(ok.status, 200); assert.equal(ok.body.user.totp, true);
  assert.equal((await login({ totp: await totpGera(st.body.secret) })).status, 401);                         // reuso do mesmo código
  const rec = en.body.recovery[0];
  assert.equal((await login({ totp: rec })).status, 200);                                                    // código de recuperação funciona
  assert.equal((await login({ totp: rec })).status, 401);                                                    // ...mas só uma vez
  // trava: 5 erros e nem o código certo entra
  for (let i = 0; i < 5; i++) await login({ totp: '999999' });
  env.DB.raw.prepare('UPDATE users SET totp_last = 0 WHERE email = ?').run('cm@x.com');
  assert.equal((await login({ totp: await totpGera(st.body.secret) })).status, 429);
});

test('2FA: REQUIRE_CM_2FA bloqueia a administração da equipe sem 2FA, e libera depois de ativar', async () => {
  const env = mkp({ SIGNUP_EMAILS: 'cm@x.com', CM_EMAILS: 'cm@x.com', REQUIRE_CM_2FA: '1' });
  const cm = (await call(env, 'POST', '/v1/auth/register', { body: { email: 'cm@x.com', password: 'senhaforte1' } })).body;
  const r = await call(env, 'GET', '/v1/admin/users', { token: cm.token }); assert.equal(r.status, 403); assert.equal(r.body.error, 'totp_setup_required');
  const st = await call(env, 'POST', '/v1/auth/2fa/setup', { token: cm.token }); assert.equal(st.status, 200);      // o setup continua acessível
  await call(env, 'POST', '/v1/auth/2fa/enable', { token: cm.token, body: { code: await totpGera(st.body.secret) } });
  const tk = (await (async () => { env.DB.raw.prepare('UPDATE users SET totp_last = 0 WHERE email = ?').run('cm@x.com'); return call(env, 'POST', '/v1/auth/login', { body: { email: 'cm@x.com', password: 'senhaforte1', totp: await totpGera(st.body.secret) } }); })()).body.token;
  assert.equal((await call(env, 'GET', '/v1/admin/users', { token: tk })).status, 200);
  // desativar exige senha e código
  env.DB.raw.prepare('UPDATE users SET totp_last = 0 WHERE email = ?').run('cm@x.com');
  assert.equal((await call(env, 'POST', '/v1/auth/2fa/disable', { token: tk, body: { password: 'errada123', code: await totpGera(st.body.secret) } })).status, 401);
});

test('2FA: o TOTP bate com os vetores do RFC 6238', async () => {
  const seg = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';              // "12345678901234567890" em base32
  assert.equal(await totpGera(seg, 59e3), '287082');
  assert.equal(await totpGera(seg, 1111111109e3), '081804');
  assert.equal(await totpGera(seg, 1234567890e3), '005924');
});

test('cadastro com código promocional ativa o Pro; código errado não cria a conta e sem código fica no gratuito', async () => {
  const env = { ...mk(), ALLOW_SIGNUP: '1', PROMO_CODES: 'NovaPromotora, outro' };
  const reg = (email, extra = {}) => call(env, 'POST', '/v1/auth/register', { body: { email, password: 'Senh4Forte!9', device: 't', ...extra } });
  const ok = await reg('amigo@x.com', { promo: ' novapromotora ' });
  assert.equal(ok.status, 200); assert.equal(ok.body.user.plan, 'pro');
  const me = await call(env, 'GET', '/v1/me', { token: ok.body.token });
  assert.equal(me.body.plan, 'pro');
  const ruim = await reg('amigo2@x.com', { promo: 'errado' });
  assert.equal(ruim.status, 400); assert.equal(ruim.body.error, 'invalid_promo');
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) n FROM users WHERE email=?').get('amigo2@x.com').n, 0);
  const free = await reg('comum@x.com');
  assert.equal(free.status, 200); assert.equal(free.body.user.plan, 'free');
  const semLista = await call({ ...env, PROMO_CODES: '' }, 'POST', '/v1/auth/register', { body: { email: 'z@x.com', password: 'Senh4Forte!9', promo: 'novapromotora' } });
  assert.equal(semLista.status, 400);
});

test('conta que já existe ativa o Pro com código promocional, com limite de tentativas erradas', async () => {
  const env = { ...mk(), PROMO_CODES: 'novapromotora' };
  const t = await login(env, 'velho@x.com');
  assert.equal((await call(env, 'GET', '/v1/me', { token: t })).body.plan, 'free');
  const sem = await call(env, 'POST', '/v1/me/promo', { body: { code: 'novapromotora' } });
  assert.equal(sem.status, 401);
  const ruim = await call(env, 'POST', '/v1/me/promo', { token: t, body: { code: 'nada' } });
  assert.equal(ruim.status, 400); assert.equal(ruim.body.error, 'invalid_promo');
  const ok = await call(env, 'POST', '/v1/me/promo', { token: t, body: { code: ' NovaPromotora ' } });
  assert.equal(ok.status, 200); assert.equal(ok.body.plan, 'pro');
  assert.equal((await call(env, 'GET', '/v1/me', { token: t })).body.plan, 'pro');
  const u2 = await login(env, 'outro@x.com');
  for (let i = 0; i < 5; i++) assert.equal((await call(env, 'POST', '/v1/me/promo', { token: u2, body: { code: 'x' + i } })).status, 400);
  assert.equal((await call(env, 'POST', '/v1/me/promo', { token: u2, body: { code: 'novapromotora' } })).status, 429);
});
