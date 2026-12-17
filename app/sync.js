/* Juno — sincronização com o servidor (login + banco de dados).
 * O app continua guardando uma cópia local (funciona sem internet); cada alteração é comparada com o último
 * estado conhecido do servidor e só o que mudou é enviado. Tudo o que muda em outro aparelho chega no pull.
 * Funciona no navegador (window.CMSync) e no Node (testes). */
(function (root) {
  'use strict';
  const SERVER_ONLY = ['attachments', 'import_batches', 'import_rules'];
  const CHUNK = 400;

  function create(o) {
    const model = o.model,
      store = o.storage,
      f = o.fetch || (typeof fetch !== 'undefined' ? fetch.bind(root) : null);
    const api = String(o.api || '').replace(/\/+$/, ''),
      K = { tok: 'cm-token', st: 'cm-sync', user: 'cm-user' };
    const now = o.now || (() => Date.now());
    const jget = (k, d) => {
      try {
        const v = store.getItem(k);
        return v ? JSON.parse(v) : d;
      } catch (e) {
        return d;
      }
    };
    const jset = (k, v) => {
      try {
        store.setItem(k, JSON.stringify(v));
      } catch (e) {}
    };
    let state = jget(K.st, null) || { seq: 0, snap: {}, user: null };
    let user = jget(K.user, null),
      busy = null,
      again = false,
      timer = null,
      status = 'idle',
      pending = 0;
    const listeners = [];
    const setStatus = (s, extra) => {
      status = s;
      listeners.forEach(fn => {
        try {
          fn(s, extra);
        } catch (e) {}
      });
    };
    const persist = () => jset(K.st, state);

    async function req(method, path, body, auth = true) {
      const h = { 'Content-Type': 'application/json' },
        tok = store.getItem(K.tok);
      if (auth && tok) h.Authorization = 'Bearer ' + tok;
      if (o.actingAs && auth) h['X-Acting-As'] = o.actingAs;
      let res;
      try {
        res = await f(api + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
      } catch (e) {
        const er = new Error('offline');
        er.code = 'offline';
        throw er;
      }
      let j = {};
      try {
        j = await res.json();
      } catch (e) {}
      if (!res.ok) {
        const er = new Error(j.error || 'http_' + res.status);
        er.code = j.error || 'http_' + res.status;
        er.status = res.status;
        if (res.status === 401 && auth) {
          store.removeItem(K.tok);
          setStatus('auth');
        }
        throw er;
      }
      return j;
    }

    // ---------------------------------------------------------------- linhas
    const strip = (t, r) => {
      const c = {};
      model.columnsOf(t).forEach(k => {
        if (k !== 'updated_at' && k !== 'deleted_at') c[k] = r[k] === undefined ? null : r[k];
      });
      return JSON.stringify(c);
    };
    const index = rows => {
      const m = {};
      model.TABLES.forEach(t => {
        m[t] = {};
        (rows[t] || []).forEach(r => {
          m[t][r.id] = r;
        });
      });
      return m;
    };
    const plano = () => (user && user.plan) || 'free';
    const skip = t => SERVER_ONLY.includes(t) || (model.MEI_TABLES.includes(t) && plano() !== 'pro');

    /** Calcula o que mudou no db desde o último estado conhecido do servidor. */
    function diff(db) {
      const cur = index(model.toRows(db, 0)),
        out = {},
        t0 = now();
      let n = 0;
      model.TABLES.forEach(t => {
        if (skip(t)) return;
        const snap = state.snap[t] || {},
          list = [];
        Object.values(cur[t]).forEach(r => {
          const p = snap[r.id];
          if (!p || p.deleted_at || strip(t, p) !== strip(t, r))
            list.push({ ...r, updated_at: t0, deleted_at: null });
        });
        Object.values(snap).forEach(p => {
          if (!cur[t][p.id] && !p.deleted_at) list.push({ ...p, updated_at: t0, deleted_at: t0 });
        });
        if (list.length) {
          out[t] = list;
          n += list.length;
        }
      });
      pending = n;
      return { changes: out, n, cur };
    }

    async function push(db) {
      const { changes, n } = diff(db);
      if (!n) return 0;
      for (const t of Object.keys(changes))
        for (let i = 0; i < changes[t].length; i += CHUNK) {
          const part = changes[t].slice(i, i + CHUNK);
          await req('POST', '/v1/sync', { changes: { [t]: part } });
          state.snap[t] = state.snap[t] || {};
          part.forEach(r => {
            if (r.deleted_at) delete state.snap[t][r.id];
            else state.snap[t][r.id] = r;
          });
          pending -= part.length;
          persist();
        }
      pending = 0;
      return n;
    }

    /** Busca do servidor o que mudou desde o último sync. Devolve o novo db se algo veio de fora, senão null. */
    async function pull(db) {
      let changed = false,
        seq = state.seq,
        outros = 0;
      const incoming = {};
      for (;;) {
        const r = await req('GET', '/v1/sync?since=' + seq);
        Object.entries(r.tables || {}).forEach(([t, rows]) =>
          rows.forEach(row => {
            const mine = (state.snap[t] || {})[row.id];
            if (mine && row.updated_at < mine.updated_at) return; // o meu é mais novo
            if (mine && !mine.deleted_at && !row.deleted_at && strip(t, mine) === strip(t, row)) {
              return;
            } // eco do que eu mesmo enviei
            if (!mine && row.deleted_at) return;
            (incoming[t] = incoming[t] || []).push(row);
            changed = true;
            if (mine && !row.deleted_at) outros++;
          })
        );
        seq = r.seq;
        if (!r.more) break;
      }
      let out = null,
        nextSnap = state.snap;
      if (changed) {
        // junta o que chegou ao snapshot (formato do servidor, sem user_id) e reconstrói o db
        const all = {};
        model.TABLES.forEach(t => {
          all[t] = Object.values(state.snap[t] || {});
        });
        Object.entries(incoming).forEach(([t, rows]) => {
          const m = index({ [t]: all[t] })[t];
          rows.forEach(r => {
            m[r.id] = r;
          });
          all[t] = Object.values(m);
        });
        out = model.fromRows(all);
        nextSnap = index(model.toRows(out, 0));
        // preserva o carimbo de tempo do servidor nas linhas que vieram dele
        Object.entries(incoming).forEach(([t, rows]) =>
          rows.forEach(r => {
            const s = nextSnap[t][r.id];
            if (s) s.updated_at = r.updated_at;
          })
        );
      }
      return {
        fresh: out,
        outros,
        commit() {
          state.snap = nextSnap;
          state.seq = seq;
          persist();
        }
      };
    }

    /** Um ciclo completo: envia o que mudou, depois busca o que veio de fora. Nunca roda duas vezes ao mesmo tempo. */
    async function sync() {
      if (!store.getItem(K.tok)) return { ok: false, reason: 'auth' };
      if (busy) {
        again = true;
        return busy;
      }
      busy = (async () => {
        setStatus('syncing');
        try {
          const v0 = o.version ? o.version() : 0;
          const sent = await push(o.getDb());
          const p = await pull(o.getDb());
          // se o usuário mexeu nos dados enquanto o servidor respondia, não troca o db: tenta de novo em seguida
          if (o.version && o.version() !== v0 && p.fresh) {
            again = true;
            setStatus('idle', { sent, received: false });
            return { ok: true, sent, received: false };
          }
          p.commit();
          if (p.fresh) {
            o.setDb(p.fresh);
            if (p.outros) setStatus('remote', p.outros);
          }
          setStatus('idle', { sent, received: !!p.fresh });
          return { ok: true, sent, received: !!p.fresh };
        } catch (e) {
          setStatus(
            e.code === 'offline'
              ? 'offline'
              : e.code === 'plan_required'
                ? 'plan'
                : e.status === 401
                  ? 'auth'
                  : 'error',
            { code: e.code }
          );
          return { ok: false, reason: e.code || 'error' };
        } finally {
          busy = null;
          if (again) {
            again = false;
            schedule(300);
          }
        }
      })();
      return busy;
    }
    function schedule(ms) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(
        () => {
          timer = null;
          sync();
        },
        ms == null ? 1200 : ms
      );
    }

    // ---------------------------------------------------------------- conta
    async function enter(kind, email, password, tipo, handle, totp, promo) {
      const j = await req(
        'POST',
        '/v1/auth/' + kind,
        {
          email,
          password,
          device: o.device || '',
          ...(totp ? { totp } : {}),
          ...(tipo ? { kind: tipo } : {}),
          ...(handle ? { handle } : {}),
          ...(promo ? { promo } : {})
        },
        false
      );
      return aceita(j);
    }
    function aceita(j) {
      store.setItem(K.tok, j.token);
      if (state.user && state.user !== j.user.id) state = { seq: 0, snap: {}, user: null }; // outra conta neste aparelho: começa limpo
      state.user = j.user.id;
      user = j.user;
      jset(K.user, user);
      persist();
      return j.user;
    }
    /** Esqueci a senha: pede o código por e-mail, depois troca a senha com ele. */
    const pedeCodigo = email => req('POST', '/v1/auth/request', { email, purpose: 'reset' }, false);
    async function redefine(email, code, password) {
      return aceita(
        await req('POST', '/v1/auth/reset', { email, code, password, device: o.device || '' }, false)
      );
    }
    /** Entrar (ou criar a conta) com o token de Google ou Apple. */
    async function social(provider, idToken, tipo) {
      const j = await req(
        'POST',
        '/v1/auth/social',
        { provider, idToken, device: o.device || '', ...(tipo ? { kind: tipo } : {}) },
        false
      );
      return aceita(j);
    }
    async function me() {
      const j = await req('GET', '/v1/me');
      user = { ...user, ...j };
      jset(K.user, user);
      return user;
    }
    async function logout() {
      try {
        await req('POST', '/v1/auth/logout', {});
      } catch (e) {}
      store.removeItem(K.tok);
      store.removeItem(K.user);
      store.removeItem(K.st);
      state = { seq: 0, snap: {}, user: null };
      user = null;
      setStatus('auth');
    }

    /** Primeira carga depois de entrar: devolve { remote: db|null } — null se o servidor está vazio. */
    async function firstLoad() {
      state.seq = 0;
      state.snap = {};
      persist();
      const r = await req('GET', '/v1/sync?since=0'),
        rows = {};
      let seq = r.seq,
        more = r.more;
      const add = x =>
        Object.entries(x.tables || {}).forEach(([t, rs]) => {
          rows[t] = (rows[t] || []).concat(rs);
        });
      add(r);
      while (more) {
        const x = await req('GET', '/v1/sync?since=' + seq);
        add(x);
        seq = x.seq;
        more = x.more;
      }
      const live = (rows.transactions || [])
        .concat(rows.accounts || [], rows.cards || [], rows.purchases || [])
        .filter(x => !x.deleted_at);
      state.seq = seq;
      if (!live.length && !(rows.settings || []).some(s => !s.deleted_at)) {
        persist();
        return { remote: null };
      }
      const db = model.fromRows(rows);
      state.snap = index(model.toRows(db, 0));
      Object.entries(rows).forEach(([t, rs]) =>
        rs.forEach(x => {
          const s = (state.snap[t] || {})[x.id];
          if (s) s.updated_at = x.updated_at;
        })
      );
      persist();
      return { remote: db };
    }
    /** Servidor vazio e o usuário quer subir o que está no aparelho. */
    async function uploadAll(db) {
      state.snap = {};
      persist();
      return push(db);
    }

    return {
      sync,
      schedule,
      enter,
      social,
      pedeCodigo,
      redefine,
      me,
      logout,
      firstLoad,
      uploadAll,
      req,
      login: (e, p, totp) => enter('login', e, p, undefined, undefined, totp),
      register: (e, p, tipo, handle, promo) => enter('register', e, p, tipo, handle, undefined, promo),
      loggedIn: () => !!store.getItem(K.tok),
      user: () => user,
      status: () => status,
      pending: () => pending,
      onStatus: fn => listeners.push(fn),
      setUser: u => {
        user = u;
        jset(K.user, u);
      },
      deleteAccount: () => req('DELETE', '/v1/account', { confirm: 'EXCLUIR' }),
      wipeRemote: () => req('POST', '/v1/data/wipe', { confirm: 'EXCLUIR' }),
      reset: () => {
        state = { seq: 0, snap: {}, user: state.user };
        persist();
      }
    };
  }
  const api = { create };
  root.CMSync = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
