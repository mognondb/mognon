'use strict';
/* Geradores aleatórios: mundo com rios e lugares (global), masmorra e vila (local). */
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

  const DEFAULTS = { shape: 'continents', land: 40, relief: 50, moisture: 50, climate: 'temperate', rivers: 8, places: true };

  /* Quanto cada formato favorece terra em (u, v), de -1 a 1. */
  const SHAPES = {
    continents: (u, v) => 0.12 - 0.3 * Math.max(Math.abs(u), Math.abs(v)) ** 4,
    pangea: (u, v) => 0.3 - 0.5 * Math.hypot(u, v),
    two: (u, v) => 0.25 - 0.55 * Math.min(Math.hypot((u - 0.5) * 1.5, v), Math.hypot((u + 0.5) * 1.5, v)),
    islands: (u, v) => -0.25 * Math.max(Math.abs(u), Math.abs(v)) ** 6,
    inland: (u, v) => -0.25 + 0.42 * Math.min(1, Math.hypot(u, v * 1.1)),
    coast: (u, v) => -0.32 * u + 0.05 * v
  };

  /* Valor abaixo do qual fica a fração `q` da lista. */
  const quantile = (list, q) => {
    const s = [...list].sort((x, y) => x - y);
    return s.length ? s[Math.max(0, Math.min(s.length - 1, Math.floor(q * s.length)))] : 0;
  };

  function neighborsOf(map, i) {
    const c = i % map.w, r = (i - c) / map.w;
    return Render.neighbors(map, c, r).filter(([a, b]) => a >= 0 && b >= 0 && a < map.w && b < map.h).map(([a, b]) => b * map.w + a);
  }
  const centerOf = (map, i) => Render.center(map, i % map.w, Math.floor(i / map.w));

  /* Inundação por prioridade: cada célula de terra ganha um caminho até o mar. */
  function drainage(map, height, isLand) {
    const parent = Array(height.length).fill(-1), seen = Array(height.length).fill(false), heap = [];
    const push = (h, i) => {
      let k = heap.push([h, i]) - 1;
      while (k && heap[(k - 1) >> 1][0] > h) { heap[k] = heap[(k - 1) >> 1]; k = (k - 1) >> 1; }
      heap[k] = [h, i];
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        let k = 0;
        for (;;) {
          let c = k * 2 + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= last[0]) break;
          heap[k] = heap[c]; k = c;
        }
        heap[k] = last;
      }
      return top;
    };
    height.forEach((h, i) => { if (!isLand[i]) { seen[i] = true; push(h, i); } });
    while (heap.length) {
      const [h, i] = pop();
      for (const n of neighborsOf(map, i)) {
        if (seen[n]) continue;
        seen[n] = true; parent[n] = i;
        push(Math.max(h, height[n]), n);
      }
    }
    return parent;
  }

  function rivers(map, cells, height, isLand, count, r) {
    const parent = drainage(map, height, isLand), used = new Set(), out = [];
    const sources = [...cells.keys()].filter(i => 'mnh'.includes(cells[i]) && parent[i] >= 0)
      .map(i => [r(), i]).sort((a, b) => a[0] - b[0]).map(s => s[1]);
    const apart = (i, list) => list.every(j => Math.hypot(centerOf(map, i)[0] - centerOf(map, j)[0], centerOf(map, i)[1] - centerOf(map, j)[1]) > Render.S * 4);
    const starts = [];
    for (const start of sources) {
      if (out.length >= count) break;
      if (!apart(start, starts)) continue;
      const course = [start];
      let i = start;
      while (isLand[i] && parent[i] >= 0) {
        i = parent[i]; course.push(i);
        if (used.has(i)) break;                  // afluente: termina no rio que encontrar
      }
      if (course.length < 5) continue;
      starts.push(start);
      course.forEach(c => isLand[c] && used.add(c));
      const pts = course.map(c => centerOf(map, c).map(Math.round));
      out.push({ id: Store.uid(), type: 'river', pts, gen: true });
    }
    return { paths: out, used };
  }

  const pick = (r, list) => list[Math.floor(r() * list.length)];
  function namer(r) {
    const used = new Set();
    const a = ['Al', 'Bar', 'Cal', 'Dor', 'Eld', 'Fen', 'Gal', 'Har', 'Ith', 'Lor', 'Mir', 'Nor', 'Or', 'Quel', 'Ran', 'Sel', 'Tar', 'Val', 'Ver', 'Zan'];
    const b = ['', 'a', 'an', 'en', 'i', 'or', 'u', 'ae'];
    const c = ['dor', 'mar', 'mir', 'nas', 'reth', 'ria', 'thal', 'vale', 'wyn', 'gard', 'lis', 'monte', 'bria', 'dun', 'ora'];
    return () => {
      for (let i = 0; i < 20; i++) {
        const n = pick(r, a) + pick(r, b) + pick(r, c);
        if (!used.has(n)) { used.add(n); return n; }
      }
      return pick(r, a) + pick(r, c);
    };
  }

  /* Grupos contíguos de células que passam no teste, do maior para o menor. */
  function groups(map, cells, test) {
    const seen = new Set(), out = [];
    cells.forEach((t, i) => {
      if (seen.has(i) || !test(t)) return;
      const group = [i], todo = [i];
      seen.add(i);
      while (todo.length) {
        for (const n of neighborsOf(map, todo.pop())) {
          if (!seen.has(n) && test(cells[n])) { seen.add(n); group.push(n); todo.push(n); }
        }
      }
      out.push(group);
    });
    return out.sort((x, y) => y.length - x.length);
  }

  function places(map, cells, river, r) {
    const out = [], name = namer(r);
    const area = map.w * map.h, [W, H] = Render.size(map);
    const far = (x, y, d) => out.every(o => Math.hypot(o.x - x, (o.y - y) * 1.6) > d);
    const settle = (icon, amount, score, dist) => {
      const ranked = [...cells.keys()].filter(i => !'oamnv'.includes(cells[i]))
        .map(i => [score(i) + r() * 2, i]).sort((x, y) => y[0] - x[0]);
      let n = 0;
      for (const [, i] of ranked) {
        if (n >= amount) break;
        const [x, y] = Render.shift(...centerOf(map, i));
        if (x < 70 || y < 50 || x > W - 70 || y > H - 60 || !far(x, y, dist)) continue;
        out.push({ id: Store.uid(), kind: 'pin', icon: icon === 'ring' && !out.length ? 'star' : icon, x, y, text: name(), gen: true });
        n++;
      }
    };
    const coast = i => neighborsOf(map, i).some(n => 'oa'.includes(cells[n]));
    settle('ring', Math.max(2, Math.round(area / 450)), i => (coast(i) ? 2 : 0) + (river.has(i) ? 2 : 0) + (cells[i] === 'g' ? 1 : 0), 190);
    settle('dot', Math.max(2, Math.round(area / 400)), i => (river.has(i) ? 1.5 : 0) + (cells[i] === 'g' ? 1 : 0), 120);
    settle('square', Math.max(1, Math.round(area / 900)), i => (cells[i] === 'h' ? 3 : 0), 150);
    settle('diamond', Math.max(1, Math.round(area / 800)), i => ('dfjpt'.includes(cells[i]) ? 3 : 0), 150);

    const label = (group, text, px) => {
      const mid = [0, 1].map(k => group.reduce((s, i) => s + centerOf(map, i)[k], 0) / group.length);
      const dist = i => Math.hypot(centerOf(map, i)[0] - mid[0], centerOf(map, i)[1] - mid[1]);
      let [x, y] = centerOf(map, group.reduce((best, i) => dist(i) < dist(best) ? i : best));
      const half = text.length * px / 4.2 + 8;
      x = Math.max(half + 12, Math.min(W - half - 12, x));
      /* procura uma altura em que o nome não cubra outro; se não houver, fica sem nome */
      for (const dy of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
        const at = Math.max(40, Math.min(H - 40, y + dy * px));
        const box = [x - half, at - px / 2, x + half, at + px / 2];
        if (boxes().some(o => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) continue;
        out.push({ id: Store.uid(), kind: 'label', x, y: at, text, px, gen: true });
        return;
      }
    };
    /* área ocupada por cada lugar (símbolo e nome) e por cada nome solto */
    const boxes = () => out.map(o => {
      const half = Math.max(16, o.text.length * (o.px || 17) / 4.2);
      return o.kind === 'pin' ? [o.x - half, o.y - 18, o.x + half, o.y + 34] : [o.x - half, o.y - o.px / 2, o.x + half, o.y + o.px / 2];
    });
    const title = (group, list, px) => group && label(group, `${pick(r, list)} ${name()}`, px);
    groups(map, cells, t => !'oa'.includes(t)).slice(0, 3).forEach(g => g.length > 40 && label(g, name().toUpperCase(), 40));
    const big = (test, min) => groups(map, cells, test).find(g => g.length >= min);
    title(big(t => t === 'o', 40), ['Mar de', 'Oceano de', 'Golfo de'], 34);
    title(big(t => 'mn'.includes(t), 10), ['Montes de', 'Serra de', 'Picos de'], 24);
    title(big(t => 'fj'.includes(t), 14), ['Bosque de', 'Floresta de', 'Matas de'], 24);
    title(big(t => t === 'd', 14), ['Ermos de', 'Deserto de', 'Areias de'], 24);
    return out;
  }

  /* Gera o mundo em `map`, preservando o que foi criado à mão (sem a marca `gen`). */
  function world(map, seed, options = {}) {
    const o = { ...DEFAULTS, ...options };
    const height = noise(seed), wet = noise(seed + 99), ridge = noise(seed + 7), warp = noise(seed + 13), heat = noise(seed + 31);
    const scale = (o.shape === 'islands' ? 11 : 5.5) / Math.max(map.w, map.h);
    const elevation = [], mountains = [], moisture = [];
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const u = x / (map.w - 1) * 2 - 1, v = y / (map.h - 1) * 2 - 1;
      const wx = x * scale + (warp(x * scale * 2, y * scale * 2) - 0.5) * 1.4;
      const wy = y * scale + (warp(x * scale * 2 + 40, y * scale * 2) - 0.5) * 1.4;
      elevation.push(height(wx, wy) + SHAPES[o.shape](u, v));
      /* cristas estreitas do ruído formam cordilheiras */
      mountains.push((1 - Math.abs(ridge(wx * 0.9, wy * 0.9) * 2 - 1)) + (height(wx, wy) - 0.5) * 0.35);
      moisture.push(wet(wx * 1.3, wy * 1.3));
    }
    const sea = quantile(elevation, 1 - o.land / 100);
    const isLand = elevation.map(e => e >= sea);
    const ridges = mountains.filter((_, i) => isLand[i]);
    const high = o.relief / 100;
    const peak = quantile(ridges, 1 - high * 0.22), foothill = quantile(ridges, 1 - high * 0.45);
    const wetland = moisture.filter((_, i) => isLand[i]);
    const share = o.moisture / 100;
    const forest = quantile(wetland, 1 - share * 0.75), dry = quantile(wetland, (1 - share) * 0.4);

    const cells = elevation.map((e, i) => {
      const x = i % map.w, y = Math.floor(i / map.w);
      if (!isLand[i]) return neighborsOf(map, i).some(n => isLand[n]) || e > sea - 0.025 ? 'a' : 'o';
      const lat = Math.abs(y / (map.h - 1) * 2 - 1) + (heat(x * scale * 2, y * scale * 2) - 0.5) * 0.35;
      const cold = { temperate: lat * 0.95, cold: lat * 0.5 + 0.45, hot: lat * 0.35 - 0.1, varied: lat * 1.25 - 0.1 }[o.climate];
      const h = mountains[i], m = moisture[i];
      const coast = neighborsOf(map, i).some(n => !isLand[n]);
      if (high && h >= peak && !coast) return cold > 0.55 ? 'n' : 'm';
      if (high && h >= foothill && !coast) return 'h';
      if (cold > 0.92) return 'n';
      if (cold > 0.72) return m >= forest ? 'f' : 't';
      if (m <= dry) return cold < 0.55 ? 'd' : 'g';
      if (m >= forest) return cold < 0.22 ? 'j' : coast && m > forest + 0.08 ? 'p' : 'f';
      return coast && m < dry + 0.08 ? 's' : 'g';
    });

    const r = rng(seed + 1);
    const water = rivers(map, cells, elevation.map((e, i) => e + mountains[i] * 0.3), isLand, o.rivers, r);
    map.cells = cells.join('');
    map.paths = [...map.paths.filter(p => !p.gen), ...water.paths];
    map.objects = [...map.objects.filter(x => !x.gen), ...(o.places ? places(map, cells, water.used, r) : [])];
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

  /* Acampamento: guarda as respostas do mestre; o desenho é feito por CampArt. */
  function camp(map, seed, o = {}) {
    const { size = 'medium', place, water, base = 'pescador', vehicle = 'horses', defense, income, energy, built, years = 30 } = o;
    map.scene = { v: 2, seed, years, size, place, water, base, vehicle, defense, income: [...(income || [])], energy: [...(energy || [])], built: [...(built || [])] };
    map.cells = 'a'.repeat(map.w * map.h);
    map.paths = [];
    map.objects = CampArt.labels(map).map(l => ({ id: Store.uid(), kind: 'label', px: 26, ...l }));
  }

  return { world, dungeon, village, camp, DEFAULTS };
})();
