// CM Finanças · API (Cloudflare Worker + D1)
//
// Rotas
//   POST   /v1/me/promo         { code }                  conta existente informa um código promocional e ativa o Pro
//   POST   /v1/auth/register    { email, password, promo? } cria conta (só e-mails autorizados) e já entra; 'promo' válido (PROMO_CODES) ativa o Pro
//   POST   /v1/auth/social      { provider: 'google'|'apple', idToken, kind? }   entra (ou cria a conta) com o token do provedor
//   GET    /v1/auth/providers   quais botões de entrada estão configurados
//   POST   /v1/auth/login       { email, password }       devolve { token, user }
//   POST   /v1/auth/password    { current, next }         troca a senha
//   POST   /v1/auth/request     { email }                 (opcional) envia código de 6 dígitos por e-mail
//   POST   /v1/auth/verify      { email, code, device? }  (opcional) devolve { token, user }
//   POST   /v1/auth/reset       { email, code, password } esqueci a senha: código por e-mail (/auth/request com purpose:'reset') + senha nova
//   POST   /v1/auth/logout
//   GET    /v1/me
//   GET    /v1/sync?since=N                               alterações com seq > N (em janelas)
//   POST   /v1/sync             { changes: { tabela: [linha] } }
//   POST   /v1/import-backup    { db }                    envia o backup JSON do app (localStorage) ao servidor
//   GET    /v1/export                                     todos os dados do usuário (LGPD)
//   POST   /v1/data/wipe        { confirm: "EXCLUIR" }    apaga os dados e mantém a conta
//   DELETE /v1/account          { confirm: "EXCLUIR" }    apaga tudo (LGPD)
//   POST   /v1/billing/webhook  (assinado com HMAC)       atualiza o plano
//
// Variáveis: DB (D1), ALLOWED_ORIGIN (origens do app, separadas por vírgula),
//            REQUIRE_CM_2FA="1" (a equipe da CM só usa a administração com verificação em duas etapas ativa), CM_EMAILS (equipe da CM: pode abrir contas acompanhadas), SIGNUP_EMAILS (e-mails que podem criar conta; ALLOW_SIGNUP="1" abre para todos),
//            PRO_EMAILS (e-mails que têm o plano Pro sem cobrança), AUTH_PEPPER (segredo),
//            PBKDF2_ITER (padrão 100000, o máximo do Workers), RESEND_API_KEY e MAIL_FROM (login por código),
//            BILLING_WEBHOOK_SECRET, DEV ("1" devolve o código no JSON, só em desenvolvimento)

import { verificaToken, provedores } from './social.js';
import { TABLES, SPEC, columnsOf, MEI_TABLES, toRows, fromRows } from './model.js';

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
  const h = { 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Authorization,Content-Type,X-Acting-As', 'Access-Control-Max-Age': '86400' };
  if (o && allow.split(',').map(s => s.trim()).includes(o)) h['Access-Control-Allow-Origin'] = o;
  return h;
}
const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });

async function body(req) {
  if (Number(req.headers.get('Content-Length') || 0) > MAX_BODY) throw new HttpError(413, 'body_too_large');
  const text = await req.text(); if (text.length > MAX_BODY) throw new HttpError(413, 'body_too_large');
  try { return text ? JSON.parse(text) : {}; } catch (e) { throw bad('invalid_json'); }
}

// ------------------------------------------------------------------ senha
const list = v => String(v || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pbkdf2(password, salt, iter) {
  const k = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
}
const iterOf = env => Math.min(100000, Math.max(1000, parseInt(env.PBKDF2_ITER || '100000', 10) || 100000));
async function hashPassword(env, password) { const salt = rand(16), iter = iterOf(env); return `pbkdf2$${iter}$${b64u(salt)}$${b64u(await pbkdf2(password, salt, iter))}`; }
async function checkPassword(password, stored) {
  const [alg, iter, salt, hash] = String(stored || '').split('$'); if (alg !== 'pbkdf2') return false;
  return eq(b64u(await pbkdf2(password, unb64u(salt), parseInt(iter, 10))), hash);
}
const proAtivo = u => u.plan === 'pro' && !(u.pro_until && u.pro_until < Date.now());
const planOf = (env, u) => (proAtivo(u) || list(env.PRO_EMAILS).includes(String(u.email).toLowerCase())) ? 'pro' : 'free';
const COMUNS = new Set(['12345678', '123456789', '1234567890', '12341234', '11111111', '00000000', 'password', 'password1', 'senha123', 'senha1234', 'senhasenha', 'qwerty123', 'abc12345', 'abcd1234', 'brasil123', 'mudar123', 'juno1234', 'admin123', 'iloveyou1', 'senha@123', 'q1w2e3r4']);
/** Senha nova (cadastro e troca): 8+ caracteres, com letra e número, fora da lista de senhas comuns e sem o começo do e-mail. */
const passwordForte = (p, email) => {
  if (!passwordOk(p) || !/[a-z]/i.test(p) || !/\d/.test(p) || COMUNS.has(p.toLowerCase())) return false;
  const l = String(email || '').split('@')[0].toLowerCase();
  return !(l.length >= 4 && p.toLowerCase().includes(l));
};
const passwordOk = p => typeof p === 'string' && p.length >= 8 && p.length <= 200;

// ------------------------------------------------------------------ autenticação
const emailOk = e => typeof e === 'string' && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const audit = (env, userId, action, detail) => env.DB.prepare('INSERT INTO audit_log (user_id, at, action, detail) VALUES (?,?,?,?)').bind(userId, Date.now(), action, detail ? String(detail).slice(0, 500) : null).run();

const isCm = (env, u) => list(env.CM_EMAILS).includes(String(u.email).toLowerCase());
const meOf = (env, u) => ({ id: u.id, email: u.email, handle: u.handle || null, plan: planOf(env, u), kind: u.kind || 'independente', cm_access: u.cm_access ? 1 : 0, cm: isCm(env, u), totp: !!u.totp_enabled });


// ------------------------------------------------------------------ verificação em duas etapas (TOTP, RFC 6238)
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32enc = u8 => { let bits = '', out = ''; for (const b of u8) bits += b.toString(2).padStart(8, '0'); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return out; };
const b32dec = str => { let bits = ''; for (const c of String(str).toUpperCase().replace(/[^A-Z2-7]/g, '')) bits += B32.indexOf(c).toString(2).padStart(5, '0'); const o = []; for (let i = 0; i + 8 <= bits.length; i += 8) o.push(parseInt(bits.slice(i, i + 8), 2)); return new Uint8Array(o); };
async function hotp(secret, counter) {
  const key = await crypto.subtle.importKey('raw', b32dec(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']), buf = new ArrayBuffer(8), v = new DataView(buf);
  v.setUint32(0, Math.floor(counter / 2 ** 32)); v.setUint32(4, counter >>> 0);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf)), o = h[19] & 15, n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1e6).padStart(6, '0');
}
/** Confere o código de 6 dígitos (janela de ±1 período de 30 s). Devolve o período aceito ou null. */
export async function totpConfere(secret, code, agora = Date.now()) {
  if (!/^\d{6}$/.test(String(code))) return null; const t = Math.floor(agora / 30000);
  for (const d of [0, -1, 1]) if (await hotp(secret, t + d) === String(code)) return t + d;
  return null;
}
export const totpGera = (secret, agora = Date.now()) => hotp(secret, Math.floor(agora / 30000));
const novoSegredo = () => b32enc(crypto.getRandomValues(new Uint8Array(20)));
const novoRecovery = () => Array.from({ length: 8 }, () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => b.toString(16).padStart(2, '0')).join(''));
/** Exige o segundo fator de quem ativou: código do app (6 dígitos) ou um código de recuperação (uso único). 5 erros em 15 min travam. */
async function totpGate(env, user, totp) {
  const em = String(user.email).toLowerCase(), now = Date.now();
  const falhas = await env.DB.prepare('SELECT COUNT(*) n FROM auth_failures WHERE email = ? AND at > ?').bind(em, now - 15 * 60e3).first('n');
  if (falhas >= 5) throw new HttpError(429, 'too_many_attempts');
  const code = String(totp == null ? '' : totp).replace(/[\s-]/g, '').toLowerCase(); if (!code) throw new HttpError(401, 'totp_required');
  let ok = false;
  if (/^\d{6}$/.test(code)) { const st = await totpConfere(user.totp_secret, code); if (st !== null && st > (user.totp_last || 0)) { ok = true; await env.DB.prepare('UPDATE users SET totp_last = ? WHERE id = ?').bind(st, user.id).run(); } }
  else if (/^[0-9a-f]{10}$/.test(code)) {
    const h = await sha256(code + '|' + user.id), lista = JSON.parse(user.totp_recovery || '[]'), i = lista.indexOf(h);
    if (i >= 0) { lista.splice(i, 1); ok = true; await env.DB.prepare('UPDATE users SET totp_recovery = ? WHERE id = ?').bind(JSON.stringify(lista), user.id).run(); await audit(env, user.id, 'totp_recovery_used'); }
  }
  if (!ok) { await env.DB.prepare('INSERT INTO auth_failures (email, at) VALUES (?,?)').bind(em, now).run(); throw new HttpError(401, 'invalid_totp'); }
  await env.DB.prepare('DELETE FROM auth_failures WHERE email = ?').bind(em).run();
}
const need2fa = async (env, user) => { if (env.REQUIRE_CM_2FA === '1' && !user.totp_enabled) throw forbid('totp_setup_required'); };
async function totpSetup(env, user) {
  if (!isCm(env, user)) throw forbid('not_cm');
  const u = await env.DB.prepare('SELECT totp_enabled FROM users WHERE id = ?').bind(user.id).first(); if (u && u.totp_enabled) throw new HttpError(409, 'totp_already_enabled');
  const secret = novoSegredo(); await env.DB.prepare('UPDATE users SET totp_secret = ? WHERE id = ?').bind(secret, user.id).run();
  return json({ secret, uri: `otpauth://totp/Juno%20Admin:${encodeURIComponent(user.email)}?secret=${secret}&issuer=Juno%20Admin&digits=6&period=30` });
}
async function totpEnable(env, user, b) {
  const u = await env.DB.prepare('SELECT totp_secret, totp_enabled FROM users WHERE id = ?').bind(user.id).first(); if (!u || !u.totp_secret) throw bad('totp_not_started'); if (u.totp_enabled) throw new HttpError(409, 'totp_already_enabled');
  const st = await totpConfere(u.totp_secret, String(b.code || '').replace(/\s/g, '')); if (st === null) throw new HttpError(401, 'invalid_totp');
  const codes = novoRecovery(), hs = []; for (const c of codes) hs.push(await sha256(c + '|' + user.id));
  await env.DB.prepare('UPDATE users SET totp_enabled = 1, totp_last = ?, totp_recovery = ? WHERE id = ?').bind(st, JSON.stringify(hs), user.id).run();
  await audit(env, user.id, 'totp_enabled'); return json({ ok: true, recovery: codes });
}
async function totpDisable(env, user, b) {
  const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first(); if (!u || !u.totp_enabled) throw bad('totp_not_enabled');
  if (!(await checkPassword(String(b.password || ''), u.password_hash))) throw new HttpError(401, 'invalid_credentials');
  await totpGate(env, u, b.code);
  await env.DB.prepare('UPDATE users SET totp_enabled = 0, totp_secret = NULL, totp_recovery = NULL, totp_last = 0 WHERE id = ?').bind(user.id).run();
  await audit(env, user.id, 'totp_disabled'); return json({ ok: true });
}

async function openSession(env, user, device, totp) {
  if (user.blocked_at) throw forbid('account_blocked');
  if (user.totp_enabled) await totpGate(env, user, totp);
  const now = Date.now(), token = b64u(rand(32));
  await env.DB.prepare('INSERT INTO sessions (id, user_id, token_hash, device, created_at, last_seen, expires_at) VALUES (?,?,?,?,?,?,?)').bind(uuid(), user.id, await sha256(token), String(device || '').slice(0, 120), now, now, now + SESSION_MS).run();
  await audit(env, user.id, 'login');
  return json({ token, user: meOf(env, user) });
}

/** Conta que já existe informa um código promocional: ativa o Pro (5 erros por hora por conta). */
async function aplicarPromo(env, user, b) {
  const falhas = await env.DB.prepare("SELECT COUNT(*) n FROM audit_log WHERE user_id = ? AND action = 'promo_fail' AND at > ?").bind(user.id, Date.now() - 36e5).first('n');
  if (falhas >= 5) throw new HttpError(429, 'too_many_attempts');
  if (!list(env.PROMO_CODES).includes(String((b && b.code) || '').trim().toLowerCase())) { await audit(env, user.id, 'promo_fail'); throw bad('invalid_promo'); }
  await env.DB.prepare("UPDATE users SET plan = 'pro', pro_until = NULL, pro_note = ? WHERE id = ?").bind('código promocional', user.id).run();
  await audit(env, user.id, 'promo_pro');
  return json(meOf(env, { ...user, plan: 'pro', pro_until: null }));
}

async function authRegister(env, req) {
  const { email, password, device, kind, handle, promo } = await body(req); if (!emailOk(email)) throw bad('invalid_email'); if (!passwordForte(password, email)) throw bad('weak_password');
  const tipo = kind === 'acompanhada' ? 'acompanhada' : 'independente', acesso = tipo === 'acompanhada' ? 1 : 0;
  const em = email.trim().toLowerCase();
  if (!(list(env.SIGNUP_EMAILS).includes(em) || env.ALLOW_SIGNUP === '1')) throw forbid('signup_closed');
  const ipk = await limiteCadastro(env, req);
  // código promocional (parceiros, clientes e amigos): vem de PROMO_CODES (segredo do Worker); código errado não cria a conta
  const comPro = promo != null && String(promo).trim() !== ''; if (comPro && !list(env.PROMO_CODES).includes(String(promo).trim().toLowerCase())) throw bad('invalid_promo');
  const hd = handle ? await handleCheck(env, handle, null) : null;
  const now = Date.now(); let user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(em).first();
  if (user && user.deleted_at) throw forbid('signup_closed');
  if (user && user.password_hash) throw new HttpError(409, 'email_taken');
  const ph = await hashPassword(env, password);
  if (user) await env.DB.prepare('UPDATE users SET password_hash = ?, kind = ?, cm_access = ?, handle = ? WHERE id = ?').bind(ph, tipo, acesso, hd, user.id).run();
  else { user = { id: uuid(), email: em, plan: 'free', seq: 0, kind: tipo, cm_access: acesso, handle: hd }; await env.DB.prepare('INSERT INTO users (id, email, plan, password_hash, seq, created_at, kind, cm_access, handle) VALUES (?,?,?,?,?,?,?,?,?)').bind(user.id, em, 'free', ph, 0, now, tipo, acesso, hd).run(); }
  if (comPro) { await env.DB.prepare("UPDATE users SET plan = 'pro', pro_until = NULL, pro_note = ? WHERE id = ?").bind('código promocional', user.id).run(); user.plan = 'pro'; user.pro_until = null; await audit(env, user.id, 'promo_pro'); }
  if (ipk) await audit(env, user.id, 'signup', ipk);
  return openSession(env, user, device);
}

async function authSocial(env, req) {
  const { provider, idToken, kind, device, totp } = await body(req);
  let t;
  try {
    t = await verificaToken(env, provider, idToken);
  } catch (e) {
    if (e.message === 'social_not_configured') throw new HttpError(501, 'social_not_configured');
    if (e.message === 'email_not_verified') throw forbid('email_not_verified');
    throw new HttpError(401, 'invalid_token');
  }
  const now = Date.now(); let user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(t.email).first();
  if (user && user.deleted_at) throw forbid('signup_closed');
  if (!user) {
    if (!(list(env.SIGNUP_EMAILS).includes(t.email) || env.ALLOW_SIGNUP === '1')) throw forbid('signup_closed');
    const ipk = await limiteCadastro(env, req);
    const tipo = kind === 'acompanhada' ? 'acompanhada' : 'independente', acesso = tipo === 'acompanhada' ? 1 : 0;
    user = { id: uuid(), email: t.email, plan: 'free', seq: 0, kind: tipo, cm_access: acesso, handle: null };
    await env.DB.prepare('INSERT INTO users (id, email, name, plan, password_hash, seq, created_at, kind, cm_access, handle) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(user.id, t.email, t.name, 'free', null, 0, now, tipo, acesso, null).run();
    await audit(env, user.id, 'signup_' + provider);
    if (ipk) await audit(env, user.id, 'signup', ipk);
  }
  return openSession(env, user, device, totp);
}

async function authLogin(env, req) {
  const { email, password, device, totp } = await body(req); if (!emailOk(email) || typeof password !== 'string' || !password) throw bad('invalid_input');
  const em = email.trim().toLowerCase(), now = Date.now();
  const falhas = await env.DB.prepare('SELECT COUNT(*) n FROM auth_failures WHERE email = ? AND at > ?').bind(em, now - 15 * 60e3).first('n');
  if (falhas >= 5) throw new HttpError(429, 'too_many_attempts');
  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(em).first();
  // roda o PBKDF2 mesmo sem usuário, para o tempo de resposta não revelar se o e-mail existe
  const ok = await checkPassword(password, user && !user.deleted_at && user.password_hash ? user.password_hash : 'pbkdf2$1000$AAAAAAAAAAAAAAAAAAAAAA$AAAA');
  if (!user || user.deleted_at || !user.password_hash || !ok) { await env.DB.prepare('INSERT INTO auth_failures (email, at) VALUES (?,?)').bind(em, now).run(); throw new HttpError(401, 'invalid_credentials'); }
  const sessao = await openSession(env, user, device, totp);   // quem tem 2FA só limpa as falhas depois do segundo fator
  await env.DB.prepare('DELETE FROM auth_failures WHERE email = ?').bind(em).run();
  return sessao;
}

async function authPassword(env, req, user) {
  const { current, next } = await body(req); if (!passwordForte(next, user.email)) throw bad('weak_password');
  const u = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?').bind(user.id).first();
  if (!(await checkPassword(String(current || ''), u && u.password_hash))) throw new HttpError(401, 'invalid_credentials');
  await env.DB.batch([env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashPassword(env, next), user.id), env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id <> ? AND revoked_at IS NULL').bind(Date.now(), user.id, user.sid)]);
  await audit(env, user.id, 'password_changed'); return json({ ok: true });
}

async function authRequest(env, req) {
  const { email, purpose } = await body(req); if (!emailOk(email)) throw bad('invalid_email');
  const now = Date.now(), em = email.trim().toLowerCase();
  const recent = await env.DB.prepare('SELECT COUNT(*) n FROM login_codes WHERE email = ? AND created_at > ?').bind(em, now - CODE_MS).first('n');
  if (recent >= 5) throw new HttpError(429, 'too_many_requests');
  const code = String(new DataView(rand(4).buffer).getUint32(0) % 1e6).padStart(6, '0');
  await env.DB.prepare('INSERT INTO login_codes (email, code_hash, expires_at, created_at) VALUES (?,?,?,?)').bind(em, await sha256(`${code}|${em}|${env.AUTH_PEPPER || ''}`), now + CODE_MS, now).run();
  let sent = false;
  if (env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, to: [em], subject: purpose === 'reset' ? 'Redefinir sua senha — Juno' : 'Seu código de acesso — Juno', text: `Seu código é ${code}. Ele vale por 10 minutos. ${purpose === 'reset' ? 'Use-o para criar uma senha nova no Juno. ' : ''}Se não foi você, ignore este e-mail e não compartilhe o código.` }) });
    sent = r.ok;
  }
  // Resposta idêntica para qualquer e-mail: não revela se a conta existe.
  return json(env.DEV === '1' ? { ok: true, dev_code: code } : { ok: true, sent });
}

/** Confere o código de 6 dígitos enviado por e-mail (máx. 5 tentativas) e o consome. */
async function checkCode(env, em, code) {
  const now = Date.now();
  const row = await env.DB.prepare('SELECT rowid, code_hash, attempts FROM login_codes WHERE email = ? AND expires_at > ? ORDER BY created_at DESC LIMIT 1').bind(em, now).first();
  if (!row) throw new HttpError(401, 'invalid_code');
  if (row.attempts >= 5) throw new HttpError(429, 'too_many_attempts');
  await env.DB.prepare('UPDATE login_codes SET attempts = attempts + 1 WHERE rowid = ?').bind(row.rowid).run();
  if (!eq(row.code_hash, await sha256(`${code}|${em}|${env.AUTH_PEPPER || ''}`))) throw new HttpError(401, 'invalid_code');
  await env.DB.prepare('DELETE FROM login_codes WHERE email = ?').bind(em).run();
}

async function authVerify(env, req) {
  const { email, code, device, totp } = await body(req); if (!emailOk(email) || !/^\d{6}$/.test(String(code))) throw bad('invalid_input');
  const now = Date.now(), em = email.trim().toLowerCase();
  await checkCode(env, em, code);
  let user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(em).first();
  if (user && user.deleted_at) throw new HttpError(401, 'invalid_code');
  if (!user) { user = { id: uuid(), email: em, plan: 'free', seq: 0, created_at: now }; await env.DB.prepare('INSERT INTO users (id, email, plan, seq, created_at) VALUES (?,?,?,?,?)').bind(user.id, em, 'free', 0, now).run(); }
  return openSession(env, user, device, totp);
}

/** Esqueci a senha: com o código recebido por e-mail, define uma senha nova, encerra as outras sessões e entra. */
async function authReset(env, req) {
  const { email, code, password, device, totp } = await body(req); if (!emailOk(email) || !/^\d{6}$/.test(String(code))) throw bad('invalid_input');
  if (!passwordForte(password, email)) throw bad('weak_password');
  const em = email.trim().toLowerCase();
  await checkCode(env, em, code);
  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(em).first();
  if (!user || user.deleted_at) throw new HttpError(401, 'invalid_code');
  await env.DB.batch([env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashPassword(env, password), user.id), env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').bind(Date.now(), user.id), env.DB.prepare('DELETE FROM auth_failures WHERE email = ?').bind(em)]);
  await audit(env, user.id, 'password_reset');
  return openSession(env, user, device, totp);
}

/** Limite de cadastros novos por origem: 5 por hora (só quando a Cloudflare informa o IP). */
async function limiteCadastro(env, req) {
  const ip = req.headers.get('CF-Connecting-IP'); if (!ip) return null;
  const k = (await sha256(ip + '|' + (env.AUTH_PEPPER || ''))).slice(0, 16);
  const n = await env.DB.prepare("SELECT COUNT(*) n FROM audit_log WHERE action = 'signup' AND detail = ? AND at > ?").bind(k, Date.now() - 36e5).first('n');
  if (n >= 5) throw new HttpError(429, 'too_many_signups');
  return k;
}

async function authenticate(env, req) {
  const h = req.headers.get('Authorization') || '', m = /^Bearer (\S+)$/.exec(h); if (!m) throw new HttpError(401, 'unauthorized');
  const now = Date.now(), th = await sha256(m[1]);
  const s = await env.DB.prepare('SELECT s.id sid, s.last_seen, u.id, u.email, u.plan, u.seq, u.deleted_at, u.kind, u.cm_access, u.handle, u.pro_until, u.blocked_at, u.totp_enabled FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?').bind(th, now).first();
  if (!s || s.deleted_at) throw new HttpError(401, 'unauthorized');
  if (s.blocked_at) throw forbid('account_blocked');
  if (now - s.last_seen > 36e5) await env.DB.prepare('UPDATE sessions SET last_seen = ? WHERE id = ?').bind(now, s.sid).run();
  return { id: s.id, email: s.email, plan: planOf(env, s), sid: s.sid, tokenHash: th, kind: s.kind, cm_access: s.cm_access, handle: s.handle, totp_enabled: s.totp_enabled };
}

/** Cabeçalho X-Acting-As: a equipe da CM abre os dados de um cliente que compartilhou a conta. Só leitura/escrita de dados. */
async function dataOwner(env, req, user) {
  const as = req.headers.get('X-Acting-As'); if (!as || as === user.id) return user;
  if (!isCm(env, user)) throw forbid('not_cm'); await need2fa(env, user);
  const o = await env.DB.prepare('SELECT id, email, plan, kind, cm_access, deleted_at FROM users WHERE id = ?').bind(as).first();
  if (!o || o.deleted_at || !o.cm_access) throw forbid('no_access');
  return { id: o.id, email: o.email, plan: planOf(env, o), kind: o.kind, cm_access: 1, acting: user.email };
}
async function cmClients(env, user) {
  if (!isCm(env, user)) throw forbid('not_cm'); await need2fa(env, user);
  const r = await env.DB.prepare('SELECT id, email, name, plan, created_at FROM users WHERE cm_access = 1 AND deleted_at IS NULL AND id <> ? ORDER BY email').bind(user.id).all();
  return json({ clients: r.results });
}
async function cmOpen(env, user, b) {
  const o = await dataOwner(env, { headers: new Headers({ 'X-Acting-As': String(b.client || '') }) }, user);
  await audit(env, o.id, 'cm_open', user.email); return json({ ok: true, client: { id: o.id, email: o.email } });
}
async function setShare(env, user, b) {
  const on = b.enabled ? 1 : 0;
  await env.DB.prepare('UPDATE users SET cm_access = ?, kind = ? WHERE id = ?').bind(on, on ? 'acompanhada' : 'independente', user.id).run();
  await audit(env, user.id, on ? 'share_on' : 'share_off'); return json({ ok: true, kind: on ? 'acompanhada' : 'independente', cm_access: on });
}

// ------------------------------------------------------------------ casa compartilhada
const HANDLE_RE = /^[a-z0-9_.]{3,24}$/, MAX_CASA = 6;
async function handleCheck(env, raw, selfId) {
  const h = String(raw || '').trim().replace(/^@/, '').toLowerCase(); if (!HANDLE_RE.test(h)) throw bad('invalid_handle');
  const o = await env.DB.prepare('SELECT id FROM users WHERE handle = ? COLLATE NOCASE').bind(h).first();
  if (o && o.id !== selfId) throw new HttpError(409, 'handle_taken'); return h;
}
async function setHandle(env, user, b) {
  const h = await handleCheck(env, b.handle, user.id);
  await env.DB.prepare('UPDATE users SET handle = ? WHERE id = ?').bind(h, user.id).run(); await audit(env, user.id, 'handle_set'); return json({ ok: true, handle: h });
}
const casaAtiva = (env, uid) => env.DB.prepare("SELECT household_id FROM household_members WHERE user_id = ? AND status = 'active'").bind(uid).first('household_id');
const shareOf = s => { try { const j = JSON.parse(s || 'null'); return j && typeof j === 'object' ? j : null; } catch (e) { return null; } };
async function casaGet(env, user) {
  const hid = await casaAtiva(env, user.id), out = { household: hid || null, members: [], invites: [], me: user.id };
  if (hid) {
    const r = await env.DB.prepare('SELECT m.user_id id, m.status, m.nickname, m.share, u.email, u.handle FROM household_members m JOIN users u ON u.id = m.user_id WHERE m.household_id = ? ORDER BY m.created_at').bind(hid).all();
    out.members = r.results.map(m => ({ id: m.id, status: m.status, nickname: m.nickname, email: m.email, handle: m.handle, me: m.id === user.id, ...(m.id === user.id ? { share: shareOf(m.share) } : {}) }));
  }
  const inv = await env.DB.prepare("SELECT m.household_id, u.email, u.handle FROM household_members m JOIN users u ON u.id = m.invited_by WHERE m.user_id = ? AND m.status = 'invited'").bind(user.id).all();
  out.invites = inv.results.map(i => ({ household_id: i.household_id, from: { email: i.email, handle: i.handle } }));
  return json(out);
}
async function casaInvite(env, user, b) {
  const to = String(b.to || '').trim().toLowerCase().replace(/^@/, ''); if (!to || to.length > 254) throw bad('invalid_target');
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM household_members WHERE invited_by = ? AND created_at > ?').bind(user.id, Date.now() - DAY).first('n');
  if (n >= 10) throw new HttpError(429, 'too_many_invites');
  let hid = await casaAtiva(env, user.id);
  const total = hid ? await env.DB.prepare('SELECT COUNT(*) n FROM household_members WHERE household_id = ?').bind(hid).first('n') : 0; if (total >= MAX_CASA) throw bad('house_full');
  const target = await env.DB.prepare('SELECT id FROM users WHERE deleted_at IS NULL AND (email = ? OR handle = ? COLLATE NOCASE)').bind(to, to).first();
  // resposta idêntica exista a conta ou não: não revela quem tem conta
  if (!target || target.id === user.id) return json({ ok: true });
  const now = Date.now(), stmts = [];
  if (!hid) { hid = uuid(); stmts.push(env.DB.prepare('INSERT INTO households (id, created_by, created_at) VALUES (?,?,?)').bind(hid, user.id, now), env.DB.prepare("INSERT INTO household_members (household_id, user_id, status, created_at) VALUES (?,?,'active',?)").bind(hid, user.id, now)); }
  stmts.push(env.DB.prepare("INSERT OR IGNORE INTO household_members (household_id, user_id, status, invited_by, created_at) VALUES (?,?,'invited',?,?)").bind(hid, target.id, user.id, now));
  await env.DB.batch(stmts); await audit(env, user.id, 'house_invite'); return json({ ok: true });
}
async function casaResponder(env, user, b) {
  const row = await env.DB.prepare("SELECT household_id FROM household_members WHERE household_id = ? AND user_id = ? AND status = 'invited'").bind(String(b.household_id || ''), user.id).first();
  if (!row) throw new HttpError(404, 'not_found');
  if (!b.accept) { await env.DB.prepare('DELETE FROM household_members WHERE household_id = ? AND user_id = ?').bind(row.household_id, user.id).run(); return json({ ok: true }); }
  if (await casaAtiva(env, user.id)) throw new HttpError(409, 'already_in_house');
  const ativos = await env.DB.prepare("SELECT COUNT(*) n FROM household_members WHERE household_id = ? AND status = 'active'").bind(row.household_id).first('n'); if (ativos >= MAX_CASA) throw bad('house_full');
  await env.DB.batch([env.DB.prepare("UPDATE household_members SET status = 'active' WHERE household_id = ? AND user_id = ?").bind(row.household_id, user.id), env.DB.prepare("DELETE FROM household_members WHERE user_id = ? AND status = 'invited'").bind(user.id)]);
  await audit(env, user.id, 'house_join'); return json({ ok: true });
}
async function casaSair(env, user) {
  const hid = await casaAtiva(env, user.id); if (!hid) throw new HttpError(404, 'not_found');
  await env.DB.prepare('DELETE FROM household_members WHERE household_id = ? AND user_id = ?').bind(hid, user.id).run();
  const resta = await env.DB.prepare("SELECT COUNT(*) n FROM household_members WHERE household_id = ? AND status = 'active'").bind(hid).first('n');
  if (!resta) await env.DB.batch([env.DB.prepare('DELETE FROM household_members WHERE household_id = ?').bind(hid), env.DB.prepare('DELETE FROM household_lists WHERE household_id = ?').bind(hid), env.DB.prepare('DELETE FROM households WHERE id = ?').bind(hid)]);
  await audit(env, user.id, 'house_leave'); return json({ ok: true });
}
// ------------------------------------------------------------------ listas da casa (mercado)
const MAX_LISTAS = 20, MAX_ITENS = 300, SETE_DIAS = 7 * 864e5;
const itemLimpo = (i, agora) => {
  if (!i || typeof i !== 'object' || typeof i.id !== 'string' || !/^[\w-]{1,40}$/.test(i.id)) return null;
  const o = { id: i.id, u: Number.isFinite(i.u) ? Math.min(Math.max(0, i.u), agora + 60000) : agora };
  if (i.d) { o.d = 1; return o; }                                   // item apagado: fica como marca por alguns dias
  o.n = String(i.n == null ? '' : i.n).trim().slice(0, 80);
  if (!o.n) return null;
  o.q = Math.max(0, Math.min(999, Number(i.q) || 1));
  o.p = i.p > 0 ? Math.min(1e6, Math.round(Number(i.p) * 100) / 100) : 0;
  o.s = typeof i.s === 'string' ? i.s.slice(0, 24) : '';
  o.f = i.f ? 1 : 0;
  o.by = typeof i.by === 'string' ? i.by.slice(0, 64) : '';
  if (typeof i.fb === 'string') o.fb = i.fb.slice(0, 64);
  return o;
};
/** Junta duas listas de itens: para cada item vale a edição mais recente. */
export function juntaItens(atuais, novos, agora = Date.now()) {
  const m = new Map(atuais.map(i => [i.id, i]));
  novos.forEach(n => { const a = m.get(n.id); if (!a || n.u >= a.u) m.set(n.id, n); });
  return [...m.values()].filter(i => !i.d || agora - i.u < SETE_DIAS);
}
const listaOut = r => ({ id: r.id, name: r.name, items: JSON.parse(r.items || '[]'), updated_at: r.updated_at, created_by: r.created_by });
async function listasGet(env, user) {
  const hid = await casaAtiva(env, user.id); if (!hid) throw new HttpError(404, 'not_found');
  const r = (await env.DB.prepare('SELECT * FROM household_lists WHERE household_id = ? AND deleted_at IS NULL ORDER BY created_at').bind(hid).all()).results;
  return json({ lists: r.map(listaOut) });
}
async function listaPut(env, user, id, b) {
  const hid = await casaAtiva(env, user.id); if (!hid) throw new HttpError(404, 'not_found');
  const agora = Date.now(), ex = await env.DB.prepare('SELECT * FROM household_lists WHERE id = ?').bind(id).first();
  if (ex && ex.household_id !== hid) throw new HttpError(404, 'not_found');
  if (ex && ex.deleted_at) throw new HttpError(410, 'list_deleted');
  const novos = (Array.isArray(b.items) ? b.items : []).slice(0, MAX_ITENS * 2).map(i => itemLimpo(i, agora)).filter(Boolean);
  const itens = juntaItens(ex ? JSON.parse(ex.items || '[]') : [], novos, agora);
  if (itens.filter(i => !i.d).length > MAX_ITENS) throw bad('too_many_items');
  const nome = String(b.name == null ? (ex ? ex.name : '') : b.name).trim().slice(0, 60) || 'Lista de mercado';
  if (!ex) {
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM household_lists WHERE household_id = ? AND deleted_at IS NULL').bind(hid).first('n');
    if (n >= MAX_LISTAS) throw bad('too_many_lists');
    await env.DB.prepare('INSERT INTO household_lists (id, household_id, name, items, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?)').bind(id, hid, nome, JSON.stringify(itens), user.id, agora, agora).run();
  } else await env.DB.prepare('UPDATE household_lists SET name = ?, items = ?, updated_at = ? WHERE id = ?').bind(nome, JSON.stringify(itens), agora, id).run();
  return json(listaOut({ id, name: nome, items: JSON.stringify(itens), updated_at: agora, created_by: ex ? ex.created_by : user.id }));
}
async function listaDel(env, user, id) {
  const hid = await casaAtiva(env, user.id); if (!hid) throw new HttpError(404, 'not_found');
  await env.DB.prepare('UPDATE household_lists SET deleted_at = ? WHERE id = ? AND household_id = ?').bind(Date.now(), id, hid).run();
  return json({ ok: true });
}
const strList = (v, max = 200) => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.length <= 64).slice(0, max) : [];
async function casaShare(env, user, b) {
  const hid = await casaAtiva(env, user.id); if (!hid) throw new HttpError(404, 'not_found');
  const share = { accounts: strList(b.accounts), cards: strList(b.cards), cats: b.cats == null ? null : strList(b.cats), detail: b.detail !== false };
  const nick = b.nickname == null ? null : String(b.nickname).trim().slice(0, 30) || null;
  await env.DB.prepare('UPDATE household_members SET share = ?, nickname = ? WHERE household_id = ? AND user_id = ?').bind(JSON.stringify(share), nick, hid, user.id).run();
  await audit(env, user.id, 'house_share'); return json({ ok: true, share });
}
/** O que a casa enxerga de cada pessoa: só despesas das contas/cartões/categorias que ela marcou (ou lançamentos marcados um a um). */
export function visivelCasa(db, share) {
  const s = share || { accounts: [], cards: [], cats: [], detail: true }, okCat = c => s.cats == null || s.cats.includes(c);
  const sem = new Set((db.pessoas || []).filter(p => p.semApp).map(p => p.id));   // gastos de pessoas sem o app, lançados à mão: entram na casa por padrão
  const tx = db.tx.filter(t => !t.transf && !t.fatura && !t.invest && !t.reemb && !t.ret && t.valor < 0 && !t.previsto && t.share !== false && (t.share === true || sem.has(t.quem) || ((s.accounts || []).includes(t.conta) && okCat(t.cat))));
  const compras = db.compras.filter(p => p.share !== false && (p.share === true || sem.has(p.quem) || ((s.cards || []).includes(p.cartao) && okCat(p.cat))));
  const cardIds = new Set(compras.map(p => p.cartao)), cards = db.cards.filter(c => cardIds.has(c.id)).map(({ final, ...c }) => c);
  const strip = o => { const { anexo, tags, ...r } = o; if (s.detail === false) { r.desc = ''; } return r; };
  return { tx: tx.map(strip), compras: compras.map(strip), cards, pessoas: (db.pessoas || []).filter(p => p.semApp).map(p => ({ id: p.id, nome: p.nome })) };
}
async function casaFeed(env, user, url) {
  const hid = await casaAtiva(env, user.id); if (!hid) throw new HttpError(404, 'not_found');
  const hoje = new Date(), de = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : new Date(hoje.getFullYear(), hoje.getMonth() - 12, 1).toISOString().slice(0, 10);
  const ate = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('to') || '') ? url.searchParams.get('to') : new Date(hoje.getFullYear() + 1, hoje.getMonth(), 28).toISOString().slice(0, 10);
  const ms = (await env.DB.prepare("SELECT m.user_id id, m.nickname, m.share, u.email, u.handle FROM household_members m JOIN users u ON u.id = m.user_id WHERE m.household_id = ? AND m.status = 'active'").bind(hid).all()).results, membros = [];
  for (const m of ms) {
    const q = (t, extra = '', ...p) => env.DB.prepare(`SELECT * FROM ${t} WHERE user_id = ? AND deleted_at IS NULL ${extra}`).bind(m.id, ...p).all().then(r => r.results);
    const rows = { people: await q('people'), transactions: await q('transactions', 'AND date >= ? AND date <= ? LIMIT 6000', de, ate), purchases: await q('purchases', 'AND date <= ? LIMIT 6000', ate), cards: await q('cards'), settings: await q('settings', "AND id = 'app'") };
    const db = fromRows(rows), v = visivelCasa(db, shareOf(m.share));
    membros.push({ id: m.id, me: m.id === user.id, nome: m.nickname || m.handle || String(m.email).split('@')[0], ...v, cats: (db.cats || []).map(c => ({ id: c.id, nome: c.nome, cor: c.cor, tipo: c.tipo })) });
  }
  return json({ from: de, to: ate, members: membros });
}

// ------------------------------------------------------------------ negócio compartilhado (MEI em sociedade)
const MAX_BIZ = 5;
const bizAtivo = (env, uid) => env.DB.prepare("SELECT biz_id FROM biz_members WHERE user_id = ? AND status = 'active'").bind(uid).first('biz_id');
async function bizGet(env, user) {
  const bid = await bizAtivo(env, user.id), out = { biz: bid || null, members: [], invites: [], me: user.id };
  if (bid) {
    const r = await env.DB.prepare('SELECT m.user_id id, m.status, m.nickname, m.share, u.email, u.handle FROM biz_members m JOIN users u ON u.id = m.user_id WHERE m.biz_id = ?').bind(bid).all();
    out.members = r.results.map(m => ({ id: m.id, me: m.id === user.id, status: m.status, nickname: m.nickname, email: m.id === user.id ? m.email : null, handle: m.handle, share: m.id === user.id ? shareOf(m.share) : undefined }));
  }
  const inv = await env.DB.prepare("SELECT m.biz_id, u.email, u.handle FROM biz_members m JOIN users u ON u.id = m.invited_by WHERE m.user_id = ? AND m.status = 'invited'").bind(user.id).all();
  out.invites = inv.results.map(i => ({ biz_id: i.biz_id, from: { email: i.email, handle: i.handle } }));
  return json(out);
}
async function bizInvite(env, user, b) {
  const to = String(b.to || '').trim().toLowerCase().replace(/^@/, ''); if (!to || to.length > 254) throw bad('invalid_target');
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM biz_members WHERE invited_by = ? AND created_at > ?').bind(user.id, Date.now() - DAY).first('n');
  if (n >= 10) throw new HttpError(429, 'too_many_invites');
  let bid = await bizAtivo(env, user.id);
  const total = bid ? await env.DB.prepare('SELECT COUNT(*) n FROM biz_members WHERE biz_id = ?').bind(bid).first('n') : 0; if (total >= MAX_BIZ) throw bad('biz_full');
  const target = await env.DB.prepare('SELECT id FROM users WHERE deleted_at IS NULL AND (email = ? OR handle = ? COLLATE NOCASE)').bind(to, to).first();
  if (!target || target.id === user.id) return json({ ok: true });
  const now = Date.now(), stmts = [];
  if (!bid) { bid = uuid(); stmts.push(env.DB.prepare('INSERT INTO biz_groups (id, created_by, created_at) VALUES (?,?,?)').bind(bid, user.id, now), env.DB.prepare("INSERT INTO biz_members (biz_id, user_id, status, created_at) VALUES (?,?,'active',?)").bind(bid, user.id, now)); }
  stmts.push(env.DB.prepare("INSERT OR IGNORE INTO biz_members (biz_id, user_id, status, invited_by, created_at) VALUES (?,?,'invited',?,?)").bind(bid, target.id, user.id, now));
  await env.DB.batch(stmts); await audit(env, user.id, 'biz_invite'); return json({ ok: true });
}
async function bizResponder(env, user, b) {
  const row = await env.DB.prepare("SELECT biz_id FROM biz_members WHERE biz_id = ? AND user_id = ? AND status = 'invited'").bind(String(b.biz_id || ''), user.id).first();
  if (!row) throw new HttpError(404, 'not_found');
  if (!b.accept) { await env.DB.prepare('DELETE FROM biz_members WHERE biz_id = ? AND user_id = ?').bind(row.biz_id, user.id).run(); return json({ ok: true }); }
  if (await bizAtivo(env, user.id)) throw new HttpError(409, 'already_in_biz');
  const ativos = await env.DB.prepare("SELECT COUNT(*) n FROM biz_members WHERE biz_id = ? AND status = 'active'").bind(row.biz_id).first('n'); if (ativos >= MAX_BIZ) throw bad('biz_full');
  await env.DB.batch([env.DB.prepare("UPDATE biz_members SET status = 'active' WHERE biz_id = ? AND user_id = ?").bind(row.biz_id, user.id), env.DB.prepare("DELETE FROM biz_members WHERE user_id = ? AND status = 'invited'").bind(user.id)]);
  await audit(env, user.id, 'biz_join'); return json({ ok: true });
}
async function bizSair(env, user) {
  const bid = await bizAtivo(env, user.id); if (!bid) throw new HttpError(404, 'not_found');
  await env.DB.prepare('DELETE FROM biz_members WHERE biz_id = ? AND user_id = ?').bind(bid, user.id).run();
  const resta = await env.DB.prepare("SELECT COUNT(*) n FROM biz_members WHERE biz_id = ? AND status = 'active'").bind(bid).first('n');
  if (!resta) await env.DB.batch([env.DB.prepare('DELETE FROM biz_members WHERE biz_id = ?').bind(bid), env.DB.prepare('DELETE FROM biz_groups WHERE id = ?').bind(bid)]);
  await audit(env, user.id, 'biz_leave'); return json({ ok: true });
}
async function bizShare(env, user, b) {
  const bid = await bizAtivo(env, user.id); if (!bid) throw new HttpError(404, 'not_found');
  const share = { detail: b.detail !== false }, nick = b.nickname == null ? null : String(b.nickname).trim().slice(0, 30) || null;
  await env.DB.prepare('UPDATE biz_members SET share = ?, nickname = ? WHERE biz_id = ? AND user_id = ?').bind(JSON.stringify(share), nick, bid, user.id).run();
  await audit(env, user.id, 'biz_share'); return json({ ok: true, share });
}
/** O que o negócio enxerga de cada sócio: só o que é do MEI dele (contas MEI, cartões corporativos ou lançamentos marcados como empresa). */
export function visivelBiz(db, share) {
  const s = share || { detail: true }, contasMei = new Set((db.accounts || []).filter(a => a.mei).map(a => a.id)), cartoesMei = new Set((db.cards || []).filter(c => c.corp).map(c => c.id));
  const emp = t => t.emp !== undefined ? !!t.emp : t.cartao ? cartoesMei.has(t.cartao) : contasMei.has(t.conta);
  const strip = o => { const { anexo, tags, ...r } = o; if (s.detail === false) r.desc = ''; return r; };
  const tx = db.tx.filter(t => emp(t) && !t.transf && !t.fatura && !t.invest && !t.reemb && !t.previsto && t.share !== false).map(strip);
  const compras = db.compras.filter(p => emp({ cartao: p.cartao, emp: p.emp }) && p.share !== false).map(strip), cardIds = new Set(compras.map(p => p.cartao));
  return { tx, compras, cards: db.cards.filter(c => cardIds.has(c.id)).map(({ final, ...c }) => c) };
}
async function bizFeed(env, user, url) {
  const bid = await bizAtivo(env, user.id); if (!bid) throw new HttpError(404, 'not_found');
  const hoje = new Date(), de = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : new Date(hoje.getFullYear(), hoje.getMonth() - 12, 1).toISOString().slice(0, 10);
  const ate = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('to') || '') ? url.searchParams.get('to') : new Date(hoje.getFullYear() + 1, hoje.getMonth(), 28).toISOString().slice(0, 10);
  const ms = (await env.DB.prepare("SELECT m.user_id id, m.nickname, m.share, u.email, u.handle FROM biz_members m JOIN users u ON u.id = m.user_id WHERE m.biz_id = ? AND m.status = 'active'").bind(bid).all()).results, membros = [];
  for (const m of ms) {
    const q = (t, extra = '', ...p) => env.DB.prepare(`SELECT * FROM ${t} WHERE user_id = ? AND deleted_at IS NULL ${extra}`).bind(m.id, ...p).all().then(r => r.results);
    const rows = { accounts: await q('accounts'), transactions: await q('transactions', 'AND date >= ? AND date <= ? LIMIT 6000', de, ate), purchases: await q('purchases', 'AND date <= ? LIMIT 6000', ate), cards: await q('cards'), settings: await q('settings', "AND id IN ('app','mei')") };
    const db = fromRows(rows), v = visivelBiz(db, shareOf(m.share)), mei = db.mei || {};
    membros.push({ id: m.id, me: m.id === user.id, nome: m.nickname || m.handle || String(m.email).split('@')[0], empresa: mei.nome || null, cnpj: mei.cnpj || null, orc: mei.orc || {}, metaLucro: +mei.metaLucro || 0, ...v, cats: (db.cats || []).map(c => ({ id: c.id, nome: c.nome, cor: c.cor, tipo: c.tipo })) });
  }
  return json({ from: de, to: ate, members: membros });
}

/** Aparelhos conectados: o dono vê as sessões abertas e pode encerrar qualquer uma. */
async function listSessions(env, user) {
  const r = await env.DB.prepare('SELECT id, device, created_at, last_seen FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ? ORDER BY last_seen DESC').bind(user.id, Date.now()).all();
  return json({ sessions: r.results.map(s => ({ ...s, current: s.id === user.sid })) });
}
async function revokeSession(env, user, id) {
  const r = await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL').bind(Date.now(), id, user.id).run();
  if (!(r.meta && r.meta.changes)) throw new HttpError(404, 'not_found');
  await audit(env, user.id, 'session_revoked'); return json({ ok: true });
}
async function revokeOthers(env, user) {
  await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id <> ? AND revoked_at IS NULL').bind(Date.now(), user.id, user.sid).run();
  await audit(env, user.id, 'sessions_revoked_all'); return json({ ok: true });
}

// ------------------------------------------------------------------ sincronização
async function pull(env, user, since) {
  const seq = await env.DB.prepare('SELECT seq FROM users WHERE id = ?').bind(user.id).first('seq');
  const upper = Math.min(seq, since + SYNC_WINDOW), tables = {};
  const res = await env.DB.batch(TABLES.map(t => env.DB.prepare(`SELECT * FROM ${t} WHERE user_id = ? AND seq > ? AND seq <= ?`).bind(user.id, since, upper)));
  TABLES.forEach((t, i) => { const rows = res[i].results || []; if (rows.length) tables[t] = rows.map(({ user_id, ...r }) => r); });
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
    const r = sanitize(t, raw); r.updated_at = Math.min(Number(r.updated_at) || Date.now(), Date.now() + 5000);   // relógio adiantado não vence para sempre
    const cols = Object.keys(r).filter(c => c !== 'id'), all = ['user_id', 'id', 'seq', ...cols];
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
async function wipeData(env, user) {
  const seq = await env.DB.prepare('UPDATE users SET seq = seq + 1 WHERE id = ? RETURNING seq').bind(user.id).first('seq'), now = Date.now();
  await env.DB.batch(TABLES.map(t => env.DB.prepare(`UPDATE ${t} SET deleted_at = ?, updated_at = ?, seq = ? WHERE user_id = ? AND deleted_at IS NULL`).bind(now, now, seq, user.id)));
  await audit(env, user.id, 'data_wiped'); return seq;
}
async function wipeAccount(env, user) {
  const stmts = TABLES.map(t => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(user.id));
  stmts.push(env.DB.prepare('DELETE FROM household_members WHERE user_id = ?').bind(user.id), env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id), env.DB.prepare('DELETE FROM subscriptions WHERE user_id = ?').bind(user.id),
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

// ------------------------------------------------------------------ administração (equipe da CM)
// Só dados da CONTA (e-mail, plano, situação, sessões, auditoria). Nunca lançamentos, saldos ou contas bancárias:
// o acesso aos dados financeiros continua dependendo do compartilhamento que o próprio cliente autoriza.
const adminOut = (env, r) => ({ id: r.id, email: r.email, name: r.name, plan: planOf(env, r), plan_source: list(env.PRO_EMAILS).includes(String(r.email).toLowerCase()) ? 'env' : r.plan === 'pro' ? 'admin' : 'free',
  pro_until: r.pro_until || null, pro_note: r.pro_note || null, kind: r.kind, cm_access: r.cm_access ? 1 : 0, blocked_at: r.blocked_at || null, blocked_reason: r.blocked_reason || null,
  created_at: r.created_at, last_seen: r.last_seen || null, is_cm: isCm(env, r) });
const ADMIN_COLS = 'u.id, u.email, u.name, u.plan, u.pro_until, u.pro_note, u.kind, u.cm_access, u.blocked_at, u.blocked_reason, u.created_at, (SELECT MAX(last_seen) FROM sessions WHERE user_id = u.id) last_seen';
async function adminAlvo(env, id) {
  const r = await env.DB.prepare(`SELECT ${ADMIN_COLS} FROM users u WHERE u.id = ? AND u.deleted_at IS NULL`).bind(id).first();
  if (!r) throw new HttpError(404, 'not_found'); return r;
}
const motivoOk = r => { const t = String(r || '').trim(); if (t.length < 3) throw bad('reason_required'); return t.slice(0, 200); };
async function adminLog(env, admin, alvo, acao, det) { await audit(env, alvo.id, 'admin_' + acao, JSON.stringify({ by: admin.email, ...det })); }
async function admin(env, user, req, url, path, m) {
  if (!isCm(env, user)) throw forbid('not_cm'); await need2fa(env, user);
  if (path === '/v1/admin/users' && m === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase().replace(/[%_]/g, ''), lim = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '50', 10) || 50)), off = Math.max(0, parseInt(url.searchParams.get('offset') || '0', 10) || 0);
    const f = url.searchParams.get('filter'), conds = ['u.deleted_at IS NULL'], bind = [];
    if (q) { conds.push('(u.email LIKE ? OR LOWER(COALESCE(u.name, \'\')) LIKE ?)'); bind.push(`%${q}%`, `%${q}%`); }
    if (f === 'pro') conds.push("u.plan = 'pro'"); if (f === 'blocked') conds.push('u.blocked_at IS NOT NULL'); if (f === 'free') conds.push("u.plan = 'free'");
    const where = conds.join(' AND '), total = await env.DB.prepare(`SELECT COUNT(*) n FROM users u WHERE ${where}`).bind(...bind).first('n');
    const rows = await env.DB.prepare(`SELECT ${ADMIN_COLS} FROM users u WHERE ${where} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`).bind(...bind, lim, off).all();
    return json({ total, users: rows.results.map(r => adminOut(env, r)) });
  }
  if (path === '/v1/admin/audit' && m === 'GET') {
    const uid = url.searchParams.get('user'), lim = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') || '100', 10) || 100));
    const r = uid ? await env.DB.prepare("SELECT a.id, a.user_id, u.email, a.at, a.action, a.detail FROM audit_log a LEFT JOIN users u ON u.id = a.user_id WHERE a.action LIKE 'admin_%' AND a.user_id = ? ORDER BY a.id DESC LIMIT ?").bind(uid, lim).all()
      : await env.DB.prepare("SELECT a.id, a.user_id, u.email, a.at, a.action, a.detail FROM audit_log a LEFT JOIN users u ON u.id = a.user_id WHERE a.action LIKE 'admin_%' ORDER BY a.id DESC LIMIT ?").bind(lim).all();
    return json({ events: r.results });
  }
  const mt = /^\/v1\/admin\/users\/([\w-]{1,64})(?:\/(plan|block|sessions|delete))?$/.exec(path); if (!mt) throw new HttpError(404, 'not_found');
  const alvo = await adminAlvo(env, mt[1]), acao = mt[2];
  if (!acao && m === 'GET') {
    const sess = await env.DB.prepare('SELECT COUNT(*) n FROM sessions WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?').bind(alvo.id, Date.now()).first('n');
    const ev = await env.DB.prepare("SELECT id, at, action, detail FROM audit_log WHERE user_id = ? ORDER BY id DESC LIMIT 30").bind(alvo.id).all();
    return json({ user: adminOut(env, alvo), sessions: sess, events: ev.results });
  }
  if (m !== 'POST') throw new HttpError(404, 'not_found');
  const b = await body(req), eu = String(alvo.email).toLowerCase() === String(user.email).toLowerCase(), staff = isCm(env, alvo);
  if (acao === 'plan') {
    const plano = b.plan === 'pro' ? 'pro' : b.plan === 'free' ? 'free' : null; if (!plano) throw bad('invalid_plan');
    const motivo = motivoOk(b.reason); let ate = null;
    if (plano === 'pro' && b.until) { ate = Date.parse(b.until + 'T23:59:59Z'); if (!(ate > Date.now())) throw bad('invalid_until'); }
    if (plano === 'free' && list(env.PRO_EMAILS).includes(String(alvo.email).toLowerCase())) throw bad('plan_by_env', 'Este e-mail tem Pro fixo na configuração do servidor.');
    await env.DB.prepare('UPDATE users SET plan = ?, pro_until = ?, pro_note = ? WHERE id = ?').bind(plano, plano === 'pro' ? ate : null, plano === 'pro' ? motivo : null, alvo.id).run();
    await adminLog(env, user, alvo, plano === 'pro' ? 'pro_on' : 'pro_off', { reason: motivo, until: ate ? b.until : null });
  } else if (acao === 'block') {
    if (eu || staff) throw forbid('cannot_block_staff');
    if (b.blocked) {
      const motivo = motivoOk(b.reason);
      await env.DB.batch([env.DB.prepare('UPDATE users SET blocked_at = ?, blocked_reason = ? WHERE id = ?').bind(Date.now(), motivo, alvo.id), env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').bind(Date.now(), alvo.id)]);
      await adminLog(env, user, alvo, 'block', { reason: motivo });
    } else { await env.DB.prepare('UPDATE users SET blocked_at = NULL, blocked_reason = NULL WHERE id = ?').bind(alvo.id).run(); await adminLog(env, user, alvo, 'unblock', {}); }
  } else if (acao === 'sessions') {
    await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').bind(Date.now(), alvo.id).run(); await adminLog(env, user, alvo, 'sessions_revoked', {});
  } else if (acao === 'delete') {
    if (eu || staff) throw forbid('cannot_delete_staff');
    if (String(b.confirm || '').toLowerCase() !== String(alvo.email).toLowerCase()) throw bad('confirmation_required');
    const motivo = motivoOk(b.reason); await adminLog(env, user, alvo, 'delete', { reason: motivo }); await wipeAccount(env, alvo);
    return json({ ok: true });
  } else throw new HttpError(404, 'not_found');
  return json({ ok: true, user: adminOut(env, await adminAlvo(env, alvo.id)) });
}

// ------------------------------------------------------------------ roteador
export default {
  async fetch(req, env) {
    const c = cors(env, req), url = new URL(req.url), path = url.pathname.replace(/\/+$/, ''), m = req.method;
    if (m === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    try {
      let res;
      if (path === '/v1/auth/register' && m === 'POST') res = await authRegister(env, req);
      else if (path === '/v1/auth/login' && m === 'POST') res = await authLogin(env, req);
      else if (path === '/v1/auth/social' && m === 'POST') res = await authSocial(env, req);
      else if (path === '/v1/auth/providers' && m === 'GET') res = json(provedores(env));
      else if (path === '/v1/auth/reset' && m === 'POST') res = await authReset(env, req);
      else if (path === '/v1/auth/request' && m === 'POST') res = await authRequest(env, req);
      else if (path === '/v1/auth/verify' && m === 'POST') res = await authVerify(env, req);
      else if (path === '/v1/billing/webhook' && m === 'POST') res = await billingWebhook(env, req);
      else if (path === '/v1/health') res = json({ ok: true });
      else if (path.startsWith('/v1/')) {
        const user = await authenticate(env, req);
        if (path === '/v1/me' && m === 'GET') res = json(meOf(env, user));
        else if (path === '/v1/cm/clients' && m === 'GET') res = await cmClients(env, user);
        else if (path.startsWith('/v1/admin/')) res = await admin(env, user, req, url, path, m);
        else if (path === '/v1/cm/open' && m === 'POST') res = await cmOpen(env, user, await body(req));
        else if (path === '/v1/account/share' && m === 'POST') res = await setShare(env, user, await body(req));
        else if (path === '/v1/me/promo' && m === 'POST') res = await aplicarPromo(env, user, await body(req));
        else if (path === '/v1/me/handle' && m === 'POST') res = await setHandle(env, user, await body(req));
        else if (path === '/v1/household' && m === 'GET') res = await casaGet(env, user);
        else if (path === '/v1/household/invite' && m === 'POST') res = await casaInvite(env, user, await body(req));
        else if (path === '/v1/household/respond' && m === 'POST') res = await casaResponder(env, user, await body(req));
        else if (path === '/v1/household/leave' && m === 'POST') res = await casaSair(env, user);
        else if (path === '/v1/household/share' && m === 'POST') res = await casaShare(env, user, await body(req));
        else if (path === '/v1/household/feed' && m === 'GET') res = await casaFeed(env, user, url);
        else if (path === '/v1/auth/2fa/setup' && m === 'POST') res = await totpSetup(env, user);
        else if (path === '/v1/auth/2fa/enable' && m === 'POST') res = await totpEnable(env, user, await body(req));
        else if (path === '/v1/auth/2fa/disable' && m === 'POST') res = await totpDisable(env, user, await body(req));
        else if (path === '/v1/biz' && m === 'GET') res = await bizGet(env, user);
        else if (path === '/v1/biz/invite' && m === 'POST') res = await bizInvite(env, user, await body(req));
        else if (path === '/v1/biz/respond' && m === 'POST') res = await bizResponder(env, user, await body(req));
        else if (path === '/v1/biz/leave' && m === 'POST') res = await bizSair(env, user);
        else if (path === '/v1/biz/share' && m === 'POST') res = await bizShare(env, user, await body(req));
        else if (path === '/v1/biz/feed' && m === 'GET') res = await bizFeed(env, user, url);
        else if (path === '/v1/household/lists' && m === 'GET') res = await listasGet(env, user);
        else if (/^\/v1\/household\/lists\/[\w-]{1,40}$/.test(path) && m === 'PUT') res = await listaPut(env, user, path.slice(20), await body(req));
        else if (/^\/v1\/household\/lists\/[\w-]{1,40}$/.test(path) && m === 'DELETE') res = await listaDel(env, user, path.slice(20));
        else if (path === '/v1/sessions' && m === 'GET') res = await listSessions(env, user);
        else if (path === '/v1/sessions/others' && m === 'DELETE') res = await revokeOthers(env, user);
        else if (path.startsWith('/v1/sessions/') && m === 'DELETE') res = await revokeSession(env, user, decodeURIComponent(path.slice(13)));
        else if (path === '/v1/auth/password' && m === 'POST') res = await authPassword(env, req, user);
        else if (path === '/v1/data/wipe' && m === 'POST') { if ((await body(req)).confirm !== 'EXCLUIR') throw bad('confirmation_required'); res = json({ ok: true, seq: await wipeData(env, user) }); }
        else if (path === '/v1/auth/logout' && m === 'POST') { await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').bind(Date.now(), user.sid).run(); res = json({ ok: true }); }
        else if (path === '/v1/sync' && m === 'GET') res = json(await pull(env, await dataOwner(env, req, user), Math.max(0, parseInt(url.searchParams.get('since') || '0', 10) || 0)));
        else if (path === '/v1/sync' && m === 'POST') res = json(await applyChanges(env, await dataOwner(env, req, user), (await body(req)).changes));
        else if (path === '/v1/import-backup' && m === 'POST') { const { db } = await body(req); if (!db || !Array.isArray(db.tx)) throw bad('invalid_backup'); const rows = toRows(db); if (user.plan !== 'pro') MEI_TABLES.forEach(t => { rows[t] = []; }); res = json(await applyChanges(env, user, rows)); }
        else if (path === '/v1/export' && m === 'GET') res = json(await exportAll(env, await dataOwner(env, req, user)));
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
