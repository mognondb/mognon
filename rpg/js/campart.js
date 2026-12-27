'use strict';
/* Planta do acampamento. O povoado cresce em volta de uma construção que já existia:
   primeiro o núcleo, depois as casas de madeira, a horta, os cavalos e, por fim,
   um muro que acompanha o que foi construído e para onde a água já protege. */
const CampArt = (() => {
  const { S, kit } = Render;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const fbm = (x, y, s) => kit.noise(x, y, s) * 0.55 + kit.noise(x * 2.3, y * 2.3, s + 1) * 0.3 + kit.noise(x * 5.1, y * 5.1, s + 2) * 0.15;

  function segment(px, py, [ax, ay], [bx, by]) {
    const dx = bx - ax, dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  }
  const toLine = (x, y, pts) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segment(x, y, pts[i - 1], pts[i])); return d; };
  function inside([x, y], poly) {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
    }
    return hit;
  }

  /* > 0 dentro da água (profundidade em pixels) */
  function wetness(L, x, y) {
    const w = L.water, wob = (fbm(x / 70, y / 70, w.seed) - 0.5) * 46 + (fbm(x / 18, y / 18, w.seed + 4) - 0.5) * 9;
    let d = -1e9;
    if (w.coast != null) d = Math.max(d, x - w.coast - Math.sin(y / 190 + w.phase) * 46 - Math.sin(y / 71 + w.phase * 2) * 15 + wob);
    if (w.island) {
      const a = Math.atan2(y - w.island[1], x - w.island[0]), edge = 1 + 0.09 * Math.sin(a * 3 + w.phase) + 0.05 * Math.sin(a * 7);
      d = Math.max(d, (Math.hypot((x - w.island[0]) / w.island[2], (y - w.island[1]) / w.island[3]) - edge) * Math.min(w.island[2], w.island[3]) + wob);
    }
    if (w.river) d = Math.max(d, 30 - toLine(x, y, w.river) + wob * 0.5);
    if (w.pond) d = Math.max(d, w.pond[2] - Math.hypot(x - w.pond[0], (y - w.pond[1]) * 1.3) + wob * 0.4);
    return d;
  }

  const HOUSE_COUNT = { small: 3, medium: 7, large: 14 };

  function layout(map) {
    const o = map.scene, W = map.w * S, H = map.h * S;
    const stream = n => kit.random(o.seed, n, 13);             // um sorteio por assunto: construir algo não muda o resto
    const has = id => (o.built || []).includes(id), income = o.income || [], energy = o.energy || [], base = o.base || 'pescador';
    const years = o.years ?? 30, stage = years < 8 ? 0 : years < 20 ? 1 : 2;
    const fish = income.includes('fish'), farm = income.includes('farm'), hunt = income.includes('hunt');
    const island = o.place === 'Ilha', shore = island || fish || base === 'pescador' || o.place === 'Praia afastada' || o.place === 'Beira de lagoa';
    const rand = stream(1);
    const L = { o, W, H, base, years, stage, fish, farm, hunt, items: [], houses: [], plots: [], paths: [], fences: [], labels: [], wall: null, gate: null, water: { seed: o.seed % 911, phase: rand() * TAU } };

    /* ---------- água ---------- */
    const home = [W * (shore && !island ? 0.6 : 0.5), H * (0.47 + rand() * 0.08)];
    if (island) { home[0] = W * 0.56; L.water.island = [W * 0.5, H * 0.5, W * 0.41, H * 0.42]; }
    else if (o.water === 'river' && !shore) L.water.river = Array.from({ length: 30 }, (_, i) => [W * 0.74 + Math.sin(i * 0.42 + rand()) * 52, -40 + i * (H + 80) / 29]);
    else if (shore) {
      L.water.coast = home[0] + 215;
      if (o.water === 'river') L.water.river = Array.from({ length: 22 }, (_, i) => [W * 1.02 - i * W * 0.026, H * 0.04 + Math.sin(i * 0.6) * 34 + i * 3]);
    }
    if (o.water === 'spring') L.water.pond = [home[0] - 280, home[1] - H * 0.27, 40];
    const waterName = L.water.coast != null ? (o.place === 'Praia afastada' ? 'Mar' : 'Lagoa') : island ? 'Lago' : L.water.river ? 'Rio' : null;

    /* ---------- ocupação do terreno ---------- */
    const taken = [];
    const free = (x, y, rad, dry = 26) => x > rad + 40 && y > rad + 40 && x < W - rad - 40 && y < H - rad - 40
      && wetness(L, x, y) < -dry && taken.every(t => Math.hypot(t.x - x, t.y - y) > t.r + rad);
    const claim = (x, y, r) => taken.push({ x, y, r });
    const label = (text, x, y) => L.labels.push({ text, x: clamp(x, 70, W - 70), y: clamp(y, 30, H - 30) });
    const put = (type, x, y, r, extra = {}) => { const it = { type, x, y, r, a: 0, ...extra }; L.items.push(it); claim(x, y, r); return it; };
    /* procura um lugar livre em volta de um ponto, do mais perto ao mais longe */
    const spot = (rng, [ax, ay], from, to, rad, dry, extra) => {
      for (let i = 0; i < 420; i++) {
        const d = from + (to - from) * (i / 420), a = rng() * TAU, x = ax + Math.cos(a) * d * 1.15, y = ay + Math.sin(a) * d;
        if (free(x, y, rad, dry) && (!extra || extra(x, y))) return [x, y];
      }
      return null;
    };
    /* primeiro ponto na margem a partir de outro, numa direção */
    const bank = ([x, y], angle, margin) => {
      for (let d = 0; d < 900; d += 6) {
        const p = [x + Math.cos(angle) * d, y + Math.sin(angle) * d];
        if (wetness(L, ...p) > -margin) return p;
      }
      return null;
    };
    const house = (x, y, w, h, extra) => {
      const it = { type: 'house', x, y, w, h, r: Math.hypot(w, h) / 2, a: 0, roof: 'shingle', ...extra };
      L.items.push(it); L.houses.push(it); claim(x, y, Math.max(w, h) / 2 + 4);
      return it;
    };

    /* ---------- o que já existia ---------- */
    const yard = [home[0] - 150, home[1] + 14];
    claim(yard[0], yard[1], 66);                               // o terreiro fica livre
    if (base === 'pescador') house(home[0], home[1], 138, 96, { roof: 'tile', brick: true, porch: true, label: 'Casa do pescador' });
    else if (base === 'chacara') {
      house(home[0], home[1] - 40, 170, 104, { roof: 'tile', brick: true, porch: true, label: 'Casa sede' });
      house(home[0] - 40, home[1] + 110, 110, 76, { roof: 'metal', label: 'Galpão' });
    } else if (base === 'rancho') {
      house(home[0], home[1] - 70, 130, 90, { roof: 'tile', brick: true, porch: true, label: 'Casa do rancho' });
      house(home[0] - 10, home[1] + 70, 180, 116, { roof: 'metal', label: 'Celeiro' });
    } else if (base === 'vila') {
      house(home[0], home[1] - 66, 120, 86, { roof: 'tile', brick: true, label: 'Casas antigas' });
      house(home[0] + 14, home[1] + 50, 108, 80, { roof: 'tile', brick: true });
      house(home[0] - 140, home[1] - 130, 104, 82, { roof: 'tile', brick: true });
    } else if (base === 'escola') house(home[0], home[1] - 20, 104, 250, { roof: 'tile', brick: true, label: 'Escola' });
    else {
      house(home[0], home[1] - 30, 170, 96, { roof: 'flat', brick: true, label: 'Antigo posto' });
      put('pumps', home[0] - 20, home[1] + 76, 40);
    }
    put('fire', yard[0], yard[1], 30); label('Terreiro', yard[0], yard[1] + 56);
    if (o.water === 'well' || has('well')) {
      const p = spot(stream(2), yard, 62, 200, 22);
      if (p) { put('well', ...p, 22); label('Poço', p[0], p[1] - 36); }
    }

    /* o caminho do portão fica livre desde o começo */
    const gateAngle = shore && !island ? Math.PI * (0.92 + stream(10)() * 0.22) : Math.PI * (island ? 1 : 0.8 + stream(10)() * 0.4);
    for (let d = 90; d < 520; d += 34) claim(yard[0] + Math.cos(gateAngle) * d, yard[1] + Math.sin(gateAngle) * d, 17);

    /* ---------- porto ---------- */
    const docks = [];
    if (shore) {
      (island ? [0.05, 0.45] : [0.02, 0.34, -0.3]).slice(0, fish ? 3 : 1).forEach((a, i) => {
        const p = bank([home[0], home[1] + [0, 40, -50][i]], a, 6);
        if (!p) return;
        put('dock', p[0], p[1], 30, { a, len: i ? 88 : 124 }); docks.push(p);
        const along = (d, side) => [p[0] + Math.cos(a) * d - Math.sin(a) * side, p[1] + Math.sin(a) * d + Math.cos(a) * side];
        for (const [d, side] of i ? [[62, 26]] : [[84, -28], [100, 30]]) { const [x, y] = along(d, side); L.items.push({ type: 'boat', x, y, a: a + (side > 0 ? 0.08 : -0.1), r: 30 }); }
      });
      const beached = bank([home[0], home[1] + 130], 0.2, -8);
      if (beached && fish) put('boat', beached[0] - 20, beached[1], 30, { a: -2.6 });
      if (docks.length) label(fish ? 'Trapiches' : 'Trapiche', docks[0][0] + 30, docks[0][1] - 46);
    }
    if (fish) {
      const rng = stream(3);
      for (const [type, rad, n] of [['netrack', 36, 2], ['fishrack', 36, 2], ['cleaning', 26, 1]]) for (let i = 0; i < n; i++) {
        const p = spot(rng, [home[0] + 70, home[1] + 40], 80, 300, rad, 14, x => x > home[0] - 40);
        if (!p) continue;
        put(type, ...p, rad, { a: (rng() - 0.5) * 0.4 });
        if (type === 'fishrack' && !i) label('Peixe secando', p[0], p[1] + 46);
      }
    }

    /* ---------- casas de madeira que foram surgindo ---------- */
    {
      const rng = stream(4), landward = x => (shore && !island ? x < home[0] + 120 : true);
      for (let i = 0; i < (HOUSE_COUNT[o.size] ?? 7); i++) {
        const w = 74 + rng() * 40, h = 56 + rng() * 24, rad = Math.max(w, h) / 2 + 12;
        let p = null;
        for (let tries = 0; tries < 900 && !p; tries++) {      // cada casa nova encosta numa vizinha qualquer
          const from = L.houses[Math.floor(rng() ** 0.7 * L.houses.length)], a = rng() * TAU, d = 108 + rng() * (60 + tries / 4);
          const x = from.x + Math.cos(a) * d * 1.1, y = from.y + Math.sin(a) * d;
          if (free(x, y, rad, 40) && landward(x)) p = [x, y];
        }
        if (!p) continue;
        const toward = Math.atan2(yard[1] - p[1], yard[0] - p[0]);           // a porta olha para o terreiro
        const it = house(...p, w, h, { a: toward - Math.PI / 2 + (rng() - 0.5) * 1.1, roof: ['shingle', 'shingle', 'thatch', 'metal'][Math.floor(rng() * (stage ? 4 : 3))], porch: rng() < 0.35, chimney: rng() < 0.6 });
        claim(p[0], p[1], rad - 6);
        if (rng() < 0.65) it.wing = { side: rng() < 0.5 ? -1 : 1, w: 26 + rng() * 26, h: h * (0.45 + rng() * 0.4), y: (rng() - 0.5) * h * 0.55, a: (rng() - 0.5) * 0.12, roof: ['metal', 'shingle', 'thatch'][Math.floor(rng() * 3)] };
        if (!i) label('Casas novas', p[0], p[1] - it.h / 2 - 22);
      }
    }

    /* ---------- horta e lavoura ---------- */
    const plot = (rng, rx, ry, from, to, name) => {
      const p = spot(rng, yard, from, to, Math.max(rx, ry) + 6, 34, x => !shore || island || x < home[0] + 60);
      if (!p) return;
      const turn = (rng() - 0.5) * 0.7;
      const poly = Array.from({ length: 9 }, (_, i) => {
        const a = i / 9 * TAU, c = Math.cos(a), s = Math.sin(a);
        const x = Math.sign(c) * Math.abs(c) ** 0.6 * rx * (0.86 + rng() * 0.22), y = Math.sign(s) * Math.abs(s) ** 0.6 * ry * (0.86 + rng() * 0.22);
        return [p[0] + x * Math.cos(turn) - y * Math.sin(turn), p[1] + x * Math.sin(turn) + y * Math.cos(turn)];
      });
      L.plots.push({ poly, x: p[0], y: p[1], a: turn, rx, ry });
      claim(p[0], p[1], Math.min(rx, ry));
      for (const d of [-0.55, 0.55]) claim(p[0] + d * Math.cos(turn) * rx, p[1] + d * Math.sin(turn) * rx, ry * 0.8);
      if (name) label(name, p[0], p[1] + ry + 22);
    };
    {
      const rng = stream(5), scale = { small: 0.8, medium: 1, large: 1.3 }[o.size] || 1;
      if (farm || has('garden') || base === 'pescador') plot(rng, 66 * scale, 46 * scale, 100, 420, 'Horta');
      if (farm) for (let i = 0; i < 4; i++) plot(rng, (100 + rng() * 30) * scale, (66 + rng() * 20) * scale, 200, 640, i ? null : 'Lavoura');
    }

    /* ---------- cavalos ---------- */
    if (o.vehicle === 'horses') {
      const rng = stream(6), p = spot(rng, yard, 170, 560, 96, 40, x => !shore || island || x < home[0]);
      if (p) {
        const poly = Array.from({ length: 11 }, (_, i) => { const a = i / 11 * TAU, k = 0.85 + rng() * 0.25; return [p[0] + Math.cos(a) * 100 * k, p[1] + Math.sin(a) * 72 * k]; });
        L.fences.push({ poly, gate: 2 });
        claim(p[0], p[1], 92);
        const count = o.size === 'large' ? 7 : o.size === 'small' ? 2 : 4;
        for (let i = 0; i < count; i++) L.items.push({ type: 'horse', x: p[0] + Math.cos(i * 2.4) * (18 + i * 9), y: p[1] + Math.sin(i * 2.4) * (12 + i * 6), a: rng() * TAU, r: 16, tone: i });
        L.items.push({ type: 'stable', x: p[0] - 34, y: p[1] - 52, a: -0.15, r: 34 }, { type: 'trough', x: p[0] + 46, y: p[1] + 34, a: 0.3, r: 18 }, { type: 'hay', x: p[0] + 62, y: p[1] - 26, a: 0, r: 16 });
        label('Cavalos', p[0], p[1] + 90);
      }
    }
    if (o.vehicle === 'car' || o.vehicle === 'truck' || o.vehicle === 'moto') {
      const p = spot(stream(6), yard, 120, 420, 48, 30);
      if (p) { put(o.vehicle === 'moto' ? 'moto' : 'car', ...p, 44, { a: -0.3, long: o.vehicle === 'truck' }); label('Veículo', p[0], p[1] - 40); }
    }

    /* ---------- trabalho ---------- */
    const add = (rng, type, rad, name, extra, from = 100, to = 420) => {
      const p = spot(rng, yard, from, to, rad, 24);
      if (!p) return;
      put(type, ...p, rad, extra);
      if (name) label(name, p[0], p[1] - rad - 14);
    };
    {
      const rng = stream(7);
      if (hunt) {
        add(rng, 'smoker', 34, 'Defumador'); add(rng, 'meatrack', 34, null);
        for (let i = 0; i < 3; i++) add(rng, 'hide', 28, i ? null : 'Peles', { tone: i, a: rng() - 0.5 });
      }
      if (income.includes('gather')) { add(rng, 'drying', 36, 'Ervas e frutos'); for (let i = 0; i < 3; i++) add(rng, 'hive', 16, null, {}, 220, 520); }
      if (income.includes('trade')) for (let i = 0; i < 3; i++) add(rng, 'stall', 36, i ? null : 'Trocas', { tone: i, a: (rng() - 0.5) * 0.5 });
      if (income.includes('craft')) { add(rng, 'forge', 44, 'Oficina'); add(rng, 'scrap', 36, null, {}, 200, 520); }
      if (energy.includes('generator')) add(rng, 'generator', 30, 'Gerador');
      if (energy.includes('wind')) add(rng, 'windmill', 30, 'Cata-vento');
      if (stage === 2 && (energy.includes('solar') || has('solar'))) add(rng, 'solar', 30, 'Placas solares');
    }
    /* o que os jogadores constroem entra por último, sem deslocar o resto */
    {
      const rng = stream(8);
      if (has('shelter')) add(rng, 'logpile', 30, 'Madeira de reforço');
      if (has('rain')) add(rng, 'rain', 32, 'Coleta de chuva');
      if (has('infirmary')) add(rng, 'infirmary', 46, 'Enfermaria');
      if (has('traps')) for (let i = 0; i < 4; i++) add(rng, 'trap', 14, i ? null : 'Armadilhas', {}, 430, 760);
    }
    /* miudezas do dia a dia */
    {
      const rng = stream(9);
      for (const it of [...L.houses]) for (let i = 0; i < 2; i++) {
        const a = rng() * TAU, d = Math.max(it.w, it.h) / 2 + 18, x = it.x + Math.cos(a) * d, y = it.y + Math.sin(a) * d;
        const type = ['barrel', 'crate', 'woodpile', 'clothes', 'bench', 'stump'][Math.floor(rng() * 6)], rad = type === 'clothes' ? 26 : 12;
        if (free(x, y, rad, 10)) put(type, x, y, rad, { a: rng() * TAU });
      }
      for (let i = 0; i < 9; i++) { const x = yard[0] + (rng() - 0.5) * 380, y = yard[1] + (rng() - 0.5) * 300; if (wetness(L, x, y) < -20) L.items.push({ type: 'chicken', x, y, a: rng() * TAU, r: 4 }); }
    }

    /* ---------- muro: acompanha o que foi construído ---------- */
    const solid = [...L.houses.map(h => [h.x, h.y, Math.max(h.w, h.h) / 2 + 10]),
      ...L.items.filter(i => !['boat', 'dock', 'trap', 'hive', 'chicken', 'house'].includes(i.type)).map(i => [i.x, i.y, i.r]),
      ...L.plots.map(p => [p.x, p.y, Math.max(p.rx, p.ry)]), ...L.fences.flatMap(f => f.poly.map(([x, y]) => [x, y, 4]))];
    const center = [0, 1].map(k => L.houses.reduce((s, h) => s + (k ? h.y : h.x), 0) / L.houses.length);
    const N = 72;
    let reach = Array.from({ length: N }, (_, i) => {
      const a = i / N * TAU, dx = Math.cos(a), dy = Math.sin(a);
      let far = 150;
      for (const [x, y, r] of solid) {
        const along = (x - center[0]) * dx + (y - center[1]) * dy, across = Math.abs((x - center[0]) * dy - (y - center[1]) * dx);
        if (along > 0 && across < r + 46) far = Math.max(far, along + r);
      }
      return far + 30;
    });
    for (let pass = 0; pass < 4; pass++) reach = reach.map((v, i) => Math.max(v * (pass < 2 ? 0.98 : 0.94), (reach[(i + N - 1) % N] + v * 2 + reach[(i + 1) % N]) / 4));
    const ring = reach.map((v, i) => {
      const a = i / N * TAU, wob = (fbm(i / 5.5, 3.7, o.seed % 401) - 0.5) * 44;
      return [clamp(center[0] + Math.cos(a) * (v + wob), 26, W - 26), clamp(center[1] + Math.sin(a) * (v + wob), 26, H - 26)];
    });
    L.ring = ring; L.center = center; L.yard = yard;
    const defense = o.defense === 'wall' || has('palisade') ? 'wall' : o.defense === 'fence' ? 'fence' : null;

    /* portão: o lado de terra, para onde sai a trilha */
    const gi = Math.round(gateAngle / TAU * N) % N;
    L.gate = ring[gi];
    label('Portão', L.gate[0] - 6, L.gate[1] - 38);
    if (defense) {
      /* o muro para onde a água começa: a margem já é defesa */
      const fine = [], runs = [];
      let run = [];
      for (let k = 0; k < N; k++) {
        const a = ring[(gi + k) % N], b = ring[(gi + k + 1) % N];
        for (let t = 0; t < 1; t += 0.1) fine.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      const outward = p => { const d = dist(p, center) || 1; return [(p[0] - center[0]) / d, (p[1] - center[1]) / d]; };
      const toWater = p => (L.water.coast != null ? [1, 0] : outward(p));
      const guarded = p => { const [dx, dy] = toWater(p); return (L.water.coast == null || p[0] > center[0]) && [30, 70, 110, 140].some(d => wetness(L, p[0] + dx * d, p[1] + dy * d) > 8); };   // a água já protege
      /* as pontas do muro avançam até entrar na água */
      const reachWater = p => {
        const [dx, dy] = toWater(p);
        for (let d = 8; d < 210; d += 8) if (wetness(L, p[0] + dx * d, p[1] + dy * d) > 10) return Array.from({ length: d / 8 }, (_, i) => [p[0] + dx * (i + 1) * 8, p[1] + dy * (i + 1) * 8]);
        return [];
      };
      const close = () => {
        if (run.length > 6 && !(L.water.coast != null && run.every(p => p[0] > center[0]))) {   // sem tocos de muro virados para a lagoa
          const first = run[0], last = run.at(-1);
          runs.push([...(dist(first, L.gate) > 60 ? reachWater(first).reverse() : []), ...run, ...(dist(last, L.gate) > 60 ? reachWater(last) : [])]);
        }
        run = [];
      };
      for (const p of fine) {
        if (wetness(L, ...p) < -4 && dist(p, L.gate) > 30 && !guarded(p)) run.push(p);
        else close();
      }
      close();
      L.wall = { kind: defense, runs, strong: has('palisade') };
      if (runs.length) {
        const far = runs.flat().reduce((a, b) => (b[1] - b[0] * 0.6 > a[1] - a[0] * 0.6 ? b : a));   // canto de baixo, à esquerda
        label(defense === 'wall' ? 'Muro de madeira' : 'Cerca', far[0] - 40, far[1] + 30);
      }
    }
    if (has('tower')) {
      const i = (gi + 4) % N, x = center[0] + (ring[i][0] - center[0]) * 0.93, y = center[1] + (ring[i][1] - center[1]) * 0.93;
      L.items.push({ type: 'tower', x, y, a: 0.2, r: 26 }); label('Torre de vigia', x, y - 44);
    }

    /* ---------- trilhas: cada casa liga-se ao caminho mais próximo ---------- */
    const walk = (a, b, w, rng) => {
      const len = dist(a, b) || 1, n = Math.max(2, Math.round(len / 40)), bend = (rng() - 0.5) * Math.min(60, len * 0.25), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      L.paths.push({ w, pts: Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = Math.sin(t * Math.PI) * bend + (i && i < n ? (rng() - 0.5) * 9 : 0); return [a[0] + (b[0] - a[0]) * t + nx * k, a[1] + (b[1] - a[1]) * t + ny * k]; }) });
    };
    {
      const rng = stream(11);
      const doors = [...L.houses.map(h => [h.x - Math.sin(h.a) * (h.h / 2 + 8), h.y + Math.cos(h.a) * (h.h / 2 + 8)]),
        ...L.items.filter(i => ['well', 'forge', 'smoker', 'stall', 'infirmary', 'stable', 'generator'].includes(i.type)).map(i => [i.x, i.y])];
      const linked = [yard];
      while (doors.length) {
        let best = null;
        for (const d of doors) for (const l of linked) if (!best || dist(d, l) < best[2]) best = [d, l, dist(d, l)];
        walk(best[1], best[0], 7, rng);
        linked.push(best[0]); doors.splice(doors.indexOf(best[0]), 1);
      }
      for (const p of L.plots) walk(yard, [p.x, p.y], 6, rng);
      if (docks.length) walk(yard, docks[0], 10, rng);
      walk(yard, L.gate, 13, rng);
      const out = [L.gate[0] + Math.cos(gateAngle) * 80, L.gate[1] + Math.sin(gateAngle) * 80];
      walk(L.gate, out, 12, rng);
      if (!island) { walk(out, [Math.cos(gateAngle) < 0 ? -40 : W + 40, clamp(out[1] + (rng() - 0.5) * H * 0.4, 40, H - 40)], 11, rng); label('Trilha', out[0] - 90, out[1] + 46); }
    }

    if (waterName) label(waterName, ...(L.water.coast != null ? [W - 90, H * 0.16] : island ? [W * 0.09, H * 0.1] : L.water.river[5]));
    for (const h of L.houses) if (h.label) label(h.label, h.x, h.y - h.h / 2 - 20);
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < L.labels.length; i++) for (let j = 0; j < i; j++) {
      const a = L.labels[i], b = L.labels[j];
      if (Math.abs(a.x - b.x) < (a.text.length + b.text.length) * 6.5 && Math.abs(a.y - b.y) < 30) a.y = b.y + (a.y >= b.y ? 31 : -31);
    }
    return L;
  }

  const labels = map => layout(map).labels;
  const terrain = (ctx, map) => CampPaint.draw(ctx, map);
  return { terrain, labels, layout, wetness, toLine, inside };
})();
