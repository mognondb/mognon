'use strict';
/* Geradores aleatórios: continentes (global), masmorra e vila (local). */
const Generate = (() => {
  function rng(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function noise(seed) {
    const hash = (x, y) => rng(seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263))();
    const smooth = t => t * t * (3 - 2 * t);
    const value = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
      const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    return (x, y) => (value(x, y) + value(x * 2, y * 2) / 2 + value(x * 4, y * 4) / 4) / 1.75;
  }

  function world(map, seed) {
    const height = noise(seed), wet = noise(seed + 99);
    const scale = 6 / Math.max(map.w, map.h);
    let out = '';
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const edge = Math.max(Math.abs(x / (map.w - 1) * 2 - 1), Math.abs(y / (map.h - 1) * 2 - 1));
      const e = height(x * scale, y * scale) - 0.3 * Math.pow(edge, 4) + 0.04;
      const m = wet(x * scale * 1.4, y * scale * 1.4);
      const cold = Math.abs(y / (map.h - 1) * 2 - 1);
      let c;
      if (e < 0.42) c = 'o';
      else if (e < 0.47) c = 'a';
      else if (e < 0.49) c = 's';
      else if (e > 0.72) c = cold > 0.5 || e > 0.78 ? 'n' : 'm';
      else if (e > 0.66) c = 'm';
      else if (e > 0.61) c = 'h';
      else if (cold > 0.82) c = 'n';
      else if (cold > 0.68) c = 't';
      else if (m < 0.38) c = 'd';
      else if (m > 0.66) c = cold < 0.25 ? 'j' : e < 0.53 ? 'p' : 'f';
      else if (m > 0.54) c = 'f';
      else c = 'g';
      out += c;
    }
    map.cells = out;
  }

  function dungeon(map, seed) {
    const r = rng(seed), int = (a, b) => a + Math.floor(r() * (b - a + 1));
    const cells = Array(map.w * map.h).fill('.');
    const set = (x, y, c) => { if (x > 0 && y > 0 && x < map.w - 1 && y < map.h - 1) cells[y * map.w + x] = c; };
    const rooms = [];
    for (let i = 0; i < 250 && rooms.length < Math.max(4, map.w * map.h / 90); i++) {
      const w = int(3, 7), h = int(3, 6), x = int(1, map.w - w - 2), y = int(1, map.h - h - 2);
      if (x < 1 || y < 1) continue;
      if (rooms.some(o => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y)) continue;
      rooms.push({ x, y, w, h });
    }
    rooms.sort((a, b) => a.x - b.x);
    rooms.forEach((o, i) => {
      for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) set(x, y, 'c');
      if (!i) return;
      const p = rooms[i - 1];
      let x = p.x + (p.w >> 1), y = p.y + (p.h >> 1);
      const tx = o.x + (o.w >> 1), ty = o.y + (o.h >> 1);
      while (x !== tx) { set(x, y, 'c'); x += Math.sign(tx - x); }
      while (y !== ty) { set(x, y, 'c'); y += Math.sign(ty - y); }
    });
    const floor = (x, y) => cells[y * map.w + x] === 'c';
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      if (floor(x, y)) continue;
      let near = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const a = x + dx, b = y + dy;
        if (a >= 0 && b >= 0 && a < map.w && b < map.h && floor(a, b)) near = true;
      }
      if (near) cells[y * map.w + x] = 'w';
    }
    map.cells = cells.join('');
    map.paths = [];
    map.objects = map.objects.filter(o => o.kind === 'pin');
  }

  function village(map, seed) {
    const r = rng(seed), int = (a, b) => a + Math.floor(r() * (b - a + 1));
    const cells = Array(map.w * map.h).fill('g');
    const at = (x, y) => cells[y * map.w + x];
    const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < map.w && y < map.h) cells[y * map.w + x] = c; };
    let road = map.h >> 1;
    for (let x = 0; x < map.w; x++) {
      if (r() < 0.2) road = Math.max(3, Math.min(map.h - 4, road + (r() < 0.5 ? -1 : 1)));
      set(x, road, 'r'); set(x, road + 1, 'r');
    }
    const cross = int(map.w >> 2, map.w - (map.w >> 2) - 1);
    for (let y = 0; y < map.h; y++) { set(cross, y, 'r'); set(cross + 1, y, 'r'); }
    const free = (x, y, w, h) => {
      for (let j = y - 1; j <= y + h; j++) for (let i = x - 1; i <= x + w; i++) {
        if (i < 0 || j < 0 || i >= map.w || j >= map.h || at(i, j) !== 'g') return false;
      }
      return true;
    };
    for (let i = 0, built = 0; i < 600 && built < map.w * map.h / 70; i++) {
      const w = int(3, 5), h = int(3, 4), x = int(1, map.w - w - 1), y = int(1, map.h - h - 1);
      if (!free(x, y, w, h)) continue;
      for (let j = y; j < y + h; j++) for (let k = x; k < x + w; k++) set(k, j, 'x');
      built++;
    }
    for (let i = 0; i < map.w * map.h / 12; i++) {
      const x = int(0, map.w - 1), y = int(0, map.h - 1);
      if (at(x, y) === 'g' && (x < 3 || y < 3 || x > map.w - 4 || y > map.h - 4)) set(x, y, 'a');
    }
    map.cells = cells.join('');
    map.paths = [];
    map.objects = map.objects.filter(o => o.kind === 'pin');
  }

  return { world, dungeon, village };
})();
