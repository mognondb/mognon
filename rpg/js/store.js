'use strict';
/* Modelo de dados e persistência no navegador. */
const Store = (() => {
  const KEY = 'atlas-rpg-v1';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function newMap(name, type, w, h) {
    return { id: uid(), name, type, w, h, cells: type === 'city' ? '' : BLANK[type].repeat(w * h), objects: [], paths: [] };
  }
  function newWorld(name) {
    return { id: uid(), name, desc: '', maps: [], factions: [] };
  }

  /* Valida um arquivo importado antes de aceitá-lo. */
  function isValid(db) {
    return !!db && Array.isArray(db.worlds) && db.worlds.every(w =>
      typeof w.name === 'string' && Array.isArray(w.maps) && w.maps.every(m =>
        Number.isInteger(m.w) && Number.isInteger(m.h) && m.w > 0 && m.h > 0 &&
        Array.isArray(m.objects) && Array.isArray(m.paths) && (m.type === 'sat' ? m.w <= 10000 && m.h <= 10000 && /^mapas\/[\w-]+\.jpg$/.test(m.src) : m.type === 'city'
          ? m.w <= 4000 && m.h <= 4000 && Array.isArray(m.city?.features) && m.city.features.every(f => Array.isArray(f.p))
          : !!TERRAIN[m.type] && m.w <= 200 && m.h <= 200 && typeof m.cells === 'string' && m.cells.length === m.w * m.h)));
  }

  /* Lugares de versões anteriores trocam o desenho pela marca equivalente. */
  function upgrade(db) {
    const marks = { city: 'ring', village: 'dot', castle: 'square', ruin: 'diamond' };
    for (const w of db.worlds) {
      const c = w.camp;
      if (c && !(Array.isArray(c.people) && Array.isArray(c.built) && Array.isArray(c.trips) && Array.isArray(c.log) && c.stock)) delete w.camp;
      w.factions = (Array.isArray(w.factions) ? w.factions : []).filter(f => f && typeof f.name === 'string');
      for (const f of w.factions) {
        if (!/^#[0-9a-f]{6}$/i.test(f.color)) f.color = '#b3362b';
        f.has ||= []; f.needs ||= []; f.relations ||= {};
      }
    }
    for (const w of db.worlds) for (const m of w.maps) {
      if (m.type !== 'global') continue;
      for (const o of m.objects) if (o.kind === 'pin' && marks[o.icon]) o.icon = marks[o.icon];
    }
    return db;
  }

  /* IndexedDB comporta cidades inteiras; o localStorage fica de reserva. */
  let handle;
  const idb = () => handle ??= new Promise((ok, fail) => {
    const req = indexedDB.open(KEY, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('data');
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
  async function transaction(mode, run) {
    const tx = (await idb()).transaction('data', mode), req = run(tx.objectStore('data'));
    return new Promise((ok, fail) => { tx.oncomplete = () => ok(req.result); tx.onerror = tx.onabort = () => fail(tx.error); });
  }

  async function load() {
    for (const read of [() => transaction('readonly', s => s.get('db')), () => localStorage.getItem(KEY)]) {
      try {
        const db = JSON.parse(await read());
        if (isValid(db)) return upgrade(db);
      } catch { /* tenta a próxima fonte */ }
    }
    return null;
  }
  async function save(db) {
    const text = JSON.stringify(db);
    try { await transaction('readwrite', s => s.put(text, 'db')); localStorage.removeItem(KEY); return true; }
    catch {
      try { localStorage.setItem(KEY, text); return true; } catch { return false; }
    }
  }
  return { uid, newMap, newWorld, isValid, upgrade, load, save };
})();
