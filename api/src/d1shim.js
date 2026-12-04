// Mini-implementação da API do D1 sobre node:sqlite, só para testes locais.
// (Em produção o Worker recebe o binding real `env.DB`.)
import { DatabaseSync } from 'node:sqlite';

export function createD1(sqlFiles = []) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  sqlFiles.forEach(sql => db.exec(sql));
  const stmt = (sql, params = []) => ({
    bind: (...p) => stmt(sql, p),
    first: async col => { const r = db.prepare(sql).get(...params); return r ? (col ? r[col] : { ...r }) : null; },
    all: async () => ({ results: db.prepare(sql).all(...params).map(r => ({ ...r })) }),
    run: async () => { const i = db.prepare(sql).run(...params); return { meta: { changes: i.changes, last_row_id: Number(i.lastInsertRowid) } }; },
    _exec: () => { const s = db.prepare(sql); return /^\s*(select|with|pragma)/i.test(sql) || /returning/i.test(sql) ? { results: s.all(...params).map(r => ({ ...r })) } : { meta: { changes: s.run(...params).changes } }; },
  });
  return {
    raw: db,
    prepare: sql => stmt(sql),
    exec: async sql => { db.exec(sql); },
    batch: async list => { db.exec('BEGIN'); try { const out = list.map(s => s._exec()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } },
  };
}
