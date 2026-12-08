// Entrar com Google e com Apple: confere o ID token (JWT RS256) contra as chaves públicas do provedor.
// Configuração (variáveis do Worker, separadas por vírgula; a primeira é a usada no navegador):
//   GOOGLE_CLIENT_IDS  IDs de cliente OAuth do Google (web, iOS, Android)
//   APPLE_CLIENT_IDS   Services ID (web) e o bundle id do app (iOS)
const FONTES = {
  google: { jwks: 'https://www.googleapis.com/oauth2/v3/certs', iss: ['https://accounts.google.com', 'accounts.google.com'], ids: 'GOOGLE_CLIENT_IDS' },
  apple: { jwks: 'https://appleid.apple.com/auth/keys', iss: ['https://appleid.apple.com'], ids: 'APPLE_CLIENT_IDS' }
};
const lista = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean);
const dec = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
const json = s => JSON.parse(new TextDecoder().decode(dec(s)));
const cache = new Map();

export const provedores = env => ({
  google: lista(env.GOOGLE_CLIENT_IDS)[0] || null,
  apple: lista(env.APPLE_CLIENT_IDS)[0] || null,
  googleIos: env.GOOGLE_IOS_CLIENT_ID || null // só o app iOS usa: inicia o login; o token sai para o ID web
});

async function chaves(env, prov) {
  if (env.SOCIAL_JWKS && env.SOCIAL_JWKS[prov]) return env.SOCIAL_JWKS[prov].keys; // testes
  const c = cache.get(prov);
  if (c && c.at > Date.now() - 3600e3) return c.keys;
  const r = await fetch(FONTES[prov].jwks);
  if (!r.ok) throw new Error('jwks');
  const { keys } = await r.json();
  cache.set(prov, { at: Date.now(), keys });
  return keys;
}

/** Devolve { email, name } do token ou lança Error('invalid_token' | 'social_not_configured' | 'email_not_verified'). */
export async function verificaToken(env, prov, token) {
  const f = FONTES[prov];
  if (!f) throw new Error('invalid_token');
  const ids = lista(env[f.ids]);
  if (!ids.length) throw new Error('social_not_configured');
  const p = typeof token === 'string' ? token.split('.') : [];
  if (p.length !== 3) throw new Error('invalid_token');
  let h, c;
  try {
    h = json(p[0]);
    c = json(p[1]);
  } catch (e) {
    throw new Error('invalid_token');
  }
  if (h.alg !== 'RS256') throw new Error('invalid_token');
  let jwk = (await chaves(env, prov)).find(k => k.kid === h.kid);
  if (!jwk && !env.SOCIAL_JWKS) {
    cache.delete(prov); // o provedor pode ter girado as chaves
    jwk = (await chaves(env, prov)).find(k => k.kid === h.kid);
  }
  if (!jwk) throw new Error('invalid_token');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, dec(p[2]), new TextEncoder().encode(p[0] + '.' + p[1]));
  const agora = Date.now() / 1000;
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!ok || !f.iss.includes(c.iss) || !aud.some(a => ids.includes(a)) || !(c.exp > agora - 30)) throw new Error('invalid_token');
  if (!c.email || !(c.email_verified === true || c.email_verified === 'true')) throw new Error('email_not_verified');
  return { email: String(c.email).toLowerCase(), name: c.name ? String(c.name).slice(0, 80) : null };
}
