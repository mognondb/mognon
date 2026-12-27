'use strict';
/* Modelo de dados e persistência no navegador. */
const Store = (() => {
  const KEY = 'atlas-rpg-v1';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function newMap(name, type, w, h) {
    return { id: uid(), name, type, w, h, cells: BLANK[type].repeat(w * h), objects: [], paths: [] };
  }
  function newWorld(name) {
    return { id: uid(), name, desc: '', maps: [] };
  }

  /* Valida um arquivo importado antes de aceitá-lo. */
  function isValid(db) {
    return !!db && Array.isArray(db.worlds) && db.worlds.length > 0 && db.worlds.every(w =>
      typeof w.name === 'string' && Array.isArray(w.maps) && w.maps.every(m =>
        TERRAIN[m.type] && Number.isInteger(m.w) && Number.isInteger(m.h) &&
        m.w > 0 && m.h > 0 && m.w <= 200 && m.h <= 200 &&
        typeof m.cells === 'string' && m.cells.length === m.w * m.h &&
        Array.isArray(m.objects) && Array.isArray(m.paths)));
  }

  /* Lugares de versões anteriores trocam o desenho pela marca equivalente. */
  function upgrade(db) {
    const marks = { city: 'ring', village: 'dot', castle: 'square', ruin: 'diamond' };
    for (const w of db.worlds) for (const m of w.maps) {
      if (m.type !== 'global') continue;
      for (const o of m.objects) if (o.kind === 'pin' && marks[o.icon]) o.icon = marks[o.icon];
    }
    return db;
  }

  function load() {
    try {
      const db = JSON.parse(localStorage.getItem(KEY));
      return isValid(db) ? upgrade(db) : null;
    } catch { return null; }
  }
  function save(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
    catch { return false; }
  }
  return { uid, newMap, newWorld, isValid, upgrade, load, save };
})();
