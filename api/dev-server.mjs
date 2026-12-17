// Servidor local de desenvolvimento: o Worker real sobre um D1 emulado (SQLite em memória).
// Uso: node dev-server.mjs [porta]   (e-mail liberado: dev@local, senha livre com 8+ caracteres)
import http from 'node:http';
import { readFileSync } from 'node:fs';
import worker from './src/index.js';
import { createD1 } from './src/d1shim.js';
import { build, PERSONA } from './fixtures/persona-marina.mjs';
const sql = ['0001_init', '0002_account_kind', '0003_household', '0004_household_lists', '0005_admin', '0006_biz', '0007_totp'].map(n => readFileSync(new URL(`./migrations/${n}.sql`, import.meta.url), 'utf8')).join('\n');
export const env = { DB: createD1([sql]), AUTH_PEPPER: 'dev', DEV: '1', ALLOW_SIGNUP: '1', ALLOWED_ORIGIN: process.env.ALLOWED_ORIGIN || 'http://localhost:8080', PBKDF2_ITER: '1000', SIGNUP_EMAILS: process.env.SIGNUP_EMAILS || 'socio1@local.com,socio2@local.com,dev@local.com,cm@local.com,cli@local.com,ana@local.com,bia@local.com,desenvedor@local.com', PRO_EMAILS: process.env.PRO_EMAILS || 'dev@local.com,desenvedor@local.com,socio1@local.com,socio2@local.com', CM_EMAILS: process.env.CM_EMAILS || 'cm@local.com', PROMO_CODES: process.env.PROMO_CODES || 'novapromotora' };
const port = +process.argv[2] || 8788;
// Contas fictícias de desenvolvimento (Marina, salário de R$ 3.000): desenvedor@local.com (Pro), senha Juno@dev2026
async function semeia(email, dados = true) {
  const call = (path, o, tok) => worker.fetch(new Request('http://localhost:' + port + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(o) }), env);
  const r = await call('/v1/auth/register', { email, password: PERSONA.senha, device: 'dev' });
  const j = await r.json();
  if (!j.token) return console.log('Não consegui criar', email, j);
  if (dados) await call('/v1/import-backup', { db: build(new Date()) }, j.token);
}
for (const e of ['desenvedor@local.com']) await semeia(e);
await semeia('cm@local.com', false); // equipe da CM (administração em /admin/contas.html), senha Juno@dev2026
http.createServer(async (rq, rs) => {
  const chunks = []; for await (const c of rq) chunks.push(c);
  const r = await worker.fetch(new Request('http://localhost:' + port + rq.url, { method: rq.method, headers: rq.headers, body: ['GET', 'HEAD'].includes(rq.method) ? undefined : Buffer.concat(chunks) }), env);
  rs.writeHead(r.status, Object.fromEntries(r.headers)); rs.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, () => console.log('API de desenvolvimento em http://localhost:' + port));
