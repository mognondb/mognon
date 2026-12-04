// CM Finanças · API (Cloudflare Worker + D1)
//
// Rotas
//   POST   /v1/auth/request     { email }                 envia código de 6 dígitos por e-mail
//   POST   /v1/auth/verify      { email, code, device? }  devolve { token, user }
//   POST   /v1/auth/logout
//   GET    /v1/me
//   GET    /v1/sync?since=N                               alterações com seq > N (em janelas)
//   POST   /v1/sync             { changes: { tabela: [linha] } }
//   POST   /v1/import-backup    { db }                    envia o backup JSON do app (localStorage) ao servidor
//   GET    /v1/export                                     todos os dados do usuário (LGPD)
//   DELETE /v1/account          { confirm: "EXCLUIR" }    apaga tudo (LGPD)
//   POST   /v1/billing/webhook  (assinado com HMAC)       atualiza o plano
//
// Variáveis: DB (D1), ALLOWED_ORIGIN, AUTH_PEPPER (segredo), RESEND_API_KEY, MAIL_FROM,
//            BILLING_WEBHOOK_SECRET, DEV ("1" devolve o código no JSON, só em desenvolvimento)

import { TABLES, SPEC, columnsOf, MEI_TABLES, toRows } from './model.js';

const enc = new TextEncoder();
const DAY = 864e5, SESSION_MS = 90 * DAY, CODE_MS = 10 * 60e3, SYNC_WINDOW = 200, MAX_ROWS = 2000, MAX_BODY = 5e6;

const sha256 = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const rand = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; };
const b64u = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const uuid = () => crypto.randomUUID();
const eq = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

class HttpError extends Error { constructor(status, code, detail) { super(code); this.status = status; this.code = code; this.detail = detail; } }
const bad = (c, d) => new HttpError(400, c, d), forbid = (c, d) => new HttpError(403, c, d);

function cors(env, req) {
  const o = req.headers.get('Origin'), allow = env.ALLOWED_ORIGIN || '';
  const h = { 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Access-Control-Max-Age': '86400' };
  if (o && allow.split(',').map(s => s.trim()).includes(o)) h['Access-Control-Allow-Origin'] = o;
  return h;
}
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });

async function body(req) {
  if (Number(req.headers.get('Content-Length') || 0) > MAX_BODY) throw new HttpError(413, 'body_too_large');
  const text = await req.text(); if (text.length > MAX_BODY) throw new HttpError(413, 'body_too_large');
  try { return text ? JSON.parse(text) : {}; } catch (e) { throw bad('invalid_json'); }
}

// ------------------------------------------------------------------ autenticação
const emailOk = e => typeof e === 'string' && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const audit = (env, userId, action, detail) => env.DB.prepare('INSERT INTO audit_log (user_id, at, action, detail) VALUES (?,?,?,?)').bind(userId, Date.now(), action, detail ? String(detail).slice(0, 500) : null).run();

async function authRequest(env, req) {
  const { email } = await body(req); if (!emailOk(email)) throw bad('invalid_email');
  const now = Date.now(), em = email.trim().toLowerCase();
  const recent = await env.DB.prepare('SELECT COUNT(*) n FROM login_codes WHERE email = ? AND created_at > ?').bind(em, now - CODE_MS).first('n');
  if (recent >= 5) throw new HttpError(429, 'too_many_requests');
  const code = String(new DataView(rand(4).buffer).getUint32(0) % 1e6).padStart(6, '0');
  await env.DB.prepare('INSERT INTO login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)').bind(em, await sha256(`${code}|${em}|${env.AUTH_PEPPER || ''}`), now + CODE_MS, now).run();
  let sent = false;
  if (env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, to: [em], subject: 'Seu código de acesso — CM Finanças', text: `Seu código é ${code}. Ele vale por 10 minutos. Se não foi você, ignore este e-mail.` }) });
    sent = r.ok;
  }
  // Resposta idêntica para qualquer e-mail: não revela se a conta existe.
  return json(env.DEV === '1' ? { ok: true, dev_code: code } : { ok: true, sent });
}

async function authVerify(env, req) {
  const { email, code, device } = await body(req); if (!emailOk(email) || !/^\d{6}$/.test(String(code))) throw bad('invalid_input');
  const now = Date.now(), em = email.trim().toLowerCase();
  const row = await env.DB.prepare('SELECT rowid, code_hash, attempts FROM login_codes WHERE email = ? AND expires_at > ? ORDER BY created_at DESC LIMIT 1').bind(em, now).first();
  if (!row) throw new HttpError(401, 'invalid_code');
  if (row.attempts >= 5) throw new HttpError(429, 'too_many_attempts');
  await env.DB.prepare('UPDATE login_codes SET attempts = attempts + 1 WHERE rowid = ?').bind(row.rowid).run();
  if (!eq(row.code_hash, await sha256(`${code}|${em}|${env.AUTH_PEPPER || ''}`))) throw new HttpError(401, 'invalid_code');
  await env.DB.prepare('DELETE FROM login_codes WHERE email = ?').bind(em).run();
  let user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(em).first();
  if (user && user.deleted_at) throw new HttpError(401, 'invalid_code');
  if (!user) { user = { id: uuid(), email: em, plan: 'free', seq: 0, created_at: now }; await env.DB.prepare('INSERT INTO users (id, email, plan, seq, created_at) VALUES (?,?,?,?,?)').bind(user.id, em, 'free', 0, now).run(); }
  const token = b64u(rand(32));
  await env.DB.prepare('INSERT INTO sessions (id, user_id, token_hash, device, created_at, last_seen, expires_at) VALUES (?,?,?,?,?,?,?)').bind(uuid(), user.id, await sha256(token), String(device || '').slice(0, 120), now, now, now + SESSION_MS).run();
  await audit(env, user.id, 'login');
  return json({ token, user: { id: user.id, email: user.email, plan: user.plan } });
}

async function authenticate(env, req) {
  const h = req.headers.get('Authorization') || '', m = /^Bearer (\S+)$/.exec(h); if (!m) throw new HttpError(401, 'unauthorized');
  const now = Date.now(), th = await sha256(m[1]);
  const s = await env.DB.prepare('SELECT s.id sid, s.last_seen, u.id, u.email, u.plan, u.seq, u.deleted_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?').bind(th, now).first();
  if (!s || s.deleted_at) throw new HttpError(401, 'unauthorized');
  if (now - s.last_seen > 36e5) await env.DB.prepare('UPDATE sessions SET last_seen = ? WHERE id = ?').bind(now, s.sid).run();
  return { id: s.id, email: s.email, plan: s.plan, sid: s.sid };
}

// ------------------------------------------------------------------ sincronização
async function pull(env, user, since) {
  const seq = await env.DB.prepare('SELECT seq FROM users WHERE id = ?').bind(user.id).first('seq');
  const upper = Math.min(seq, since + SYNC_WINDOW), tables = {};
  for (const t of TABLES) {
    const { results } = await env.DB.prepare(`SELECT * FROM ${t} WHERE user_id = ? AND seq > ? AND seq <= ?`).bind(user.id, since, upper).all();
    if (results.length) tables[t] = results.map(({ user_id, ...r }) => r);
  }
  return { seq: upper, latest: seq, more: upper < seq, tables };
}

function sanitize(table, r) {
  const cols = columnsOf(table), out = {};
  if (typeof r !== 'object' || r === null || typeof r.id !== 'string' || !r.id || r.id.length > 80) throw bad('invalid_row', { table });
  for (const c of cols) if (r[c] !== undefined) out[c] = r[c];
  if (out.extra != null) { if (typeof out.extra !== 'string' || out.extra.length > 20000) throw bad('invalid_extra', { table, id: r.id }); try { JSON.parse(out.extra); } catch (e) { throw bad('invalid_extra', { table, id: r.id }); } }
  out.updated_at = Number.isInteger(out.updated_at) ? out.updated_at : Date.now();
  out.deleted_at = Number.isInteger(out.deleted_at) ? out.deleted_at : null;
  if (table === 'settings' && (typeof out.value !== 'string' || out.value.length > 100000)) throw bad('invalid_settings', { id: r.id });
  return out;
}

export async function applyChanges(env, user, changes) {
  const names = Object.keys(changes || {}); if (!names.length) return { seq: await env.DB.prepare('SELECT seq FROM users WHERE id = ?').bind(user.id).first('seq'), applied: 0, rejected: [] };
  for (const t of names) {
    if (!SPEC[t]) throw bad('unknown_table', { table: t });
    if (!Array.isArray(changes[t]) || changes[t].length > MAX_ROWS) throw bad('too_many_rows', { table: t, max: MAX_ROWS });
    if (MEI_TABLES.includes(t) && changes[t].length && user.plan !== 'pro') throw new HttpError(402, 'plan_required', { table: t });
  }
  const seq = (await env.DB.prepare('UPDATE users SET seq = seq + 1 WHERE id = ? RETURNING seq').bind(user.id).first('seq'));
  const stmts = [], meta = [];
  for (const t of names) for (const raw of changes[t]) {
    const r = sanitize(t, raw), cols = Object.keys(r).filter(c => c !== 'id'), all = ['user_id', 'id', 'seq', ...cols];
    const sets = [...cols, 'seq'].map(c => `${c} = excluded.${c}`).join(', ');
    stmts.push(env.DB.prepare(`INSERT INTO ${t} (${all.join(', ')}) VALUES (${all.map(() => '?').join(', ')}) ON CONFLICT (user_id, id) DO UPDATE SET ${sets} WHERE excluded.updated_at >= ${t}.updated_at`).bind(user.id, r.id, seq, ...cols.map(c => r[c])));
    meta.push([t, r.id]);
  }
  let res;
  try { res = await env.DB.batch(stmts); } catch (e) { throw new HttpError(409, 'conflict', String(e.message || e).slice(0, 200)); }
  const rejected = []; res.forEach((x, i) => { if (!(x.meta && x.meta.changes)) rejected.push({ table: meta[i][0], id: meta[i][1] }); });
  return { seq, applied: stmts.length - rejected.length, rejected };
}

// ------------------------------------------------------------------ LGPD
async function exportAll(env, user) {
  const data = {}; for (const t of TABLES) { const { results } = await env.DB.prepare(`SELECT * FROM ${t} WHERE user_id = ? AND deleted_at IS NULL`).bind(user.id).all(); data[t] = results.map(({ user_id, ...r }) => r); }
  await audit(env, user.id, 'export');
  return { exported_at: new Date().toISOString(), user: { id: user.id, email: user.email, plan: user.plan }, data };
}
async function wipeAccount(env, user) {
  const stmts = TABLES.map(t => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(user.id));
  stmts.push(env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id), env.DB.prepare('DELETE FROM subscriptions WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM login_codes WHERE email = ?').bind(user.email), env.DB.prepare('UPDATE users SET email = ?, name = NULL, deleted_at = ? WHERE id = ?').bind(`excluido+${user.id}@invalid`, Date.now(), user.id));
  await env.DB.batch(stmts); await audit(env, user.id, 'account_deleted');
}

// ------------------------------------------------------------------ cobrança
async function billingWebhook(env, req) {
  const raw = await req.text(), sig = req.headers.get('X-Signature') || '';
  const key = await crypto.subtle.importKey('raw', enc.encode(env.BILLING_WEBHOOK_SECRET || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(raw)))].map(b => b.toString(16).padStart(2, '0')).join('');
  if (!env.BILLING_WEBHOOK_SECRET || !eq(mac, sig)) throw new HttpError(401, 'bad_signature');
  const b = JSON.parse(raw), em = String(b.email || '').toLowerCase(), plan = b.plan === 'pro' && ['active', 'trialing'].includes(b.status) ? 'pro' : 'free';
  const u = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(em).first(); if (!u) return json({ ok: true, ignored: 'unknown_user' });
  await env.DB.batch([
    env.DB.prepare('INSERT INTO subscriptions (user_id, plan, status, provider, provider_ref, current_period_end, updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT (user_id) DO UPDATE SET plan=excluded.plan, status=excluded.status, provider=excluded.provider, provider_ref=excluded.provider_ref, current_period_end=excluded.current_period_end, updated_at=excluded.updated_at')
      .bind(u.id, b.plan === 'pro' ? 'pro' : 'free', b.status, b.provider || null, b.provider_ref || null, b.current_period_end || null, Date.now()),
    env.DB.prepare('UPDATE users SET plan = ? WHERE id = ?').bind(plan, u.id)]);
  await audit(env, u.id, 'plan_changed', plan);
  return json({ ok: true, plan });
}

// ------------------------------------------------------------------ roteador
export default {
  async fetch(req, env) {
    const c = cors(env, req), url = new URL(req.url), path = url.pathname.replace(/\/+$/, ''), m = req.method;
    if (m === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    try {
      let res;
      if (path === '/v1/auth/request' && m === 'POST') res = await authRequest(env, req);
      else if (path === '/v1/auth/verify' && m === 'POST') res = await authVerify(env, req);
      else if (path === '/v1/billing/webhook' && m === 'POST') res = await billingWebhook(env, req);
      else if (path === '/v1/health') res = json({ ok: true });
      else if (path.startsWith('/v1/')) {
        const user = await authenticate(env, req);
        if (path === '/v1/me' && m === 'GET') res = json({ id: user.id, email: user.email, plan: user.plan });
        else if (path === '/v1/auth/logout' && m === 'POST') { await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').bind(Date.now(), user.sid).run(); res = json({ ok: true }); }
        else if (path === '/v1/sync' && m === 'GET') res = json(await pull(env, user, Math.max(0, parseInt(url.searchParams.get('since') || '0', 10) || 0)));
        else if (path === '/v1/sync' && m === 'POST') res = json(await applyChanges(env, user, (await body(req)).changes));
        else if (path === '/v1/import-backup' && m === 'POST') { const { db } = await body(req); if (!db || !Array.isArray(db.tx)) throw bad('invalid_backup'); const rows = toRows(db); if (user.plan !== 'pro') MEI_TABLES.forEach(t => { rows[t] = []; }); res = json(await applyChanges(env, user, rows)); }
        else if (path === '/v1/export' && m === 'GET') res = json(await exportAll(env, user));
        else if (path === '/v1/account' && m === 'DELETE') { if ((await body(req)).confirm !== 'EXCLUIR') throw bad('confirmation_required'); await wipeAccount(env, user); res = json({ ok: true }); }
        else throw new HttpError(404, 'not_found');
      } else throw new HttpError(404, 'not_found');
      Object.entries(c).forEach(([k, v]) => res.headers.set(k, v));
      return res;
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (!(e instanceof HttpError)) console.error(e);
      return json({ error: e instanceof HttpError ? e.code : 'internal_error', ...(e.detail ? { detail: e.detail } : {}) }, status, c);
    }
  },
};
