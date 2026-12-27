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
    const yard = [home[0] - 236, home[1] + 10];
    claim(yard[0], yard[1], 104);                               // o terreiro fica livre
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
      const p = [yard[0] - 26, yard[1] - 72];
      put('well', ...p, 22); label('Poço', p[0], p[1] - 36);
    }

    /* o caminho do portão fica livre desde o começo */
    const gateAngle = shore && !island ? Math.PI * (0.92 + stream(10)() * 0.22) : Math.PI * (island ? 1 : 0.8 + stream(10)() * 0.4);
    for (let d = 120; d < 620; d += 36) claim(yard[0] + Math.cos(gateAngle) * d, yard[1] + Math.sin(gateAngle) * d, 24);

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
    if (fish) {                                                // varais e redes em fileiras, entre a casa e a água
      const rng = stream(3);
      const rows = [['netrack', 34, 46, -112], ['netrack', 34, 124, -112], ['fishrack', 34, 46, 112], ['fishrack', 34, 124, 112], ['cleaning', 26, -36, 110]];
      for (const [type, rad, dx, dy] of rows) {
        let x = home[0] + dx;
        const y = home[1] + dy + (rng() - 0.5) * 8;
        while (wetness(L, x + 30, y) > -14 && x > home[0] - 60) x -= 14;
        put(type, x, y, rad, { a: (rng() - 0.5) * 0.08 });
        if (type === 'fishrack' && dx === 46) label('Peixe secando', x + 40, y + 48);
      }
    }

    /* ---------- casas de madeira: arcos em volta do terreiro, todas de porta para ele ---------- */
    {
      const rng = stream(4), landward = x => (shore && !island ? x < home[0] + 80 : true);
      const slots = [[-92, 1], [-130, 1], [-54, 1], [88, 1], [-160, 1], [52, 1], [-111, 2], [-73, 2], [-143, 2], [72, 2], [108, 2], [-36, 2], [40, 2], [-166, 2], [-20, 2], [20, 2]];
      let built = 0;
      for (const [deg, ring] of slots) {
        if (built >= (HOUSE_COUNT[o.size] ?? 7)) break;
        const w = 80 + rng() * 26, h = 60 + rng() * 14, rad = Math.max(w, h) / 2 + 24;
        let p = null;
        for (let tries = 0; tries < 60 && !p; tries++) {       // o lugar ideal primeiro; se não couber, um pouco ao lado
          const a = (deg + (rng() - 0.5) * (8 + tries)) * Math.PI / 180, d = (ring === 1 ? 232 : 392) + (rng() - 0.5) * (26 + tries * 3);
          const x = yard[0] + Math.cos(a) * d * 1.08, y = yard[1] + Math.sin(a) * d;
          if (free(x, y, rad, 44) && landward(x)) p = [x, y];
        }
        if (!p) continue;
        built++;
        const toward = Math.atan2(yard[1] - p[1], yard[0] - p[0]);
        const it = house(...p, w, h, { a: toward - Math.PI / 2 + (rng() - 0.5) * 0.2, roof: ['shingle', 'shingle', 'thatch', 'metal'][Math.floor(rng() * (stage ? 4 : 3))], porch: rng() < 0.35, chimney: rng() < 0.6 });
        claim(p[0], p[1], rad - 4);
        if (rng() < 0.55) it.wing = { side: rng() < 0.5 ? -1 : 1, w: 24 + rng() * 18, h: h * (0.5 + rng() * 0.3), y: (rng() - 0.5) * h * 0.3, a: (rng() - 0.5) * 0.06, roof: ['metal', 'shingle', 'thatch'][Math.floor(rng() * 3)] };
        if (built === 1) label('Casas novas', p[0], p[1] - it.h / 2 - 22);
      }
      for (let tries = 0; built < (HOUSE_COUNT[o.size] ?? 7) && tries < 1500; tries++) {   // o que não coube nos arcos
        const a = rng() * TAU, d = 250 + tries / 3, x = yard[0] + Math.cos(a) * d * 1.08, y = yard[1] + Math.sin(a) * d;
        if (!free(x, y, 68, 44) || !landward(x)) continue;
        house(x, y, 86, 64, { a: Math.atan2(yard[1] - y, yard[0] - x) - Math.PI / 2, chimney: true });
        claim(x, y, 64); built++;
      }
    }

    /* ---------- horta e lavoura ---------- */
    /* lugar preferido em volta do terreiro; se estiver ocupado, o mais próximo livre */
    const place = (rng, deg, d, rad, dry) => {
      const a = deg * Math.PI / 180, ideal = [yard[0] + Math.cos(a) * d * 1.08, yard[1] + Math.sin(a) * d];
      if (free(...ideal, rad, dry)) return ideal;
      return spot(rng, ideal, 30, 460, rad, dry, x => !shore || island || x < home[0] + 60);
    };
    const plot = (rng, rx, ry, from, to, name, at) => {
      const p = at ? place(rng, at[0], at[1], Math.max(rx, ry) + 6, 34) : spot(rng, yard, from, to, Math.max(rx, ry) + 6, 34, x => !shore || island || x < home[0] + 60);
      if (!p) return;
      const turn = (rng() - 0.5) * 0.18;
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
      if (farm || has('garden') || base === 'pescador') plot(rng, 74 * scale, 50 * scale, 100, 420, 'Horta', [112, 250]);
      if (farm) for (let i = 0; i < 4; i++) plot(rng, (100 + rng() * 30) * scale, (66 + rng() * 20) * scale, 330, 700, i ? null : 'Lavoura');
    }

    /* ---------- cavalos ---------- */
    if (o.vehicle === 'horses') {
      const rng = stream(6), p = place(rng, 146, 340, 104, 40);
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
    const workshop = [yard[0] + 150, yard[1] + 250];          // o trabalho fica junto, num canto
    const add = (rng, type, rad, name, extra, from, to) => {
      const p = from ? spot(rng, yard, from, to, rad, 24) : spot(rng, workshop, 0, 420, rad + 8, 24, x => !shore || island || x < home[0] + 80);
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
      if (income.includes('gather')) { add(rng, 'drying', 36, 'Ervas e frutos'); for (let i = 0; i < 3; i++) add(rng, 'hive', 16, null, {}, 420, 640); }
      if (income.includes('trade')) for (let i = 0; i < 3; i++) add(rng, 'stall', 36, i ? null : 'Trocas', { tone: i, a: (rng() - 0.5) * 0.5 });
      if (income.includes('craft')) { add(rng, 'forge', 44, 'Oficina'); add(rng, 'scrap', 36, null, {}); }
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
      for (const it of [...L.houses]) {                        // lenha, barris e varal ao lado da casa, alinhados com ela
        const type = ['barrel', 'crate', 'woodpile', 'woodpile', 'clothes', 'bench'][Math.floor(rng() * 6)];
        const side = it.wing ? -it.wing.side : rng() < 0.5 ? -1 : 1, d = it.w / 2 + (type === 'clothes' ? 34 : 16);
        const x = it.x + side * Math.cos(it.a) * d, y = it.y + side * Math.sin(it.a) * d;
        if (wetness(L, x, y) < -12) L.items.push({ type, x, y, r: 12, a: type === 'clothes' ? it.a + Math.PI / 2 : it.a });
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
        if (along > 0 && across < r + 62) far = Math.max(far, along + r);
      }
      return far + 56;
    });
    for (let pass = 0; pass < 4; pass++) reach = reach.map((v, i) => Math.max(v * (pass < 2 ? 0.98 : 0.94), (reach[(i + N - 1) % N] + v * 2 + reach[(i + 1) % N]) / 4));
    const ring = reach.map((v, i) => {
      const a = i / N * TAU, wob = (fbm(i / 5.5, 3.7, o.seed % 401) - 0.5) * 34;
      return [clamp(center[0] + Math.cos(a) * (v + wob), 26, W - 26), clamp(center[1] + Math.sin(a) * (v + wob), 26, H - 26)];
    });
    L.ring = ring; L.center = center; L.yard = yard;
    const defense = o.defense === 'wall' || has('palisade') ? 'wall' : o.defense === 'fence' ? 'fence' : null;

    /* portão: o lado de terra, para onde sai a trilha */
    /* o ponto do muro que fica na direção do caminho, visto do terreiro */
    const off = q => Math.abs(Math.atan2(Math.sin(Math.atan2(q[1] - yard[1], q[0] - yard[0]) - gateAngle), Math.cos(Math.atan2(q[1] - yard[1], q[0] - yard[0]) - gateAngle)));
    const gi = ring.reduce((best, q, i) => (off(q) < off(ring[best]) ? i : best), 0);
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
        const [d, near] = best, reach = dist(d, yard);          // perto do terreiro, a trilha sai direto dele
        walk(reach < 330 ? [yard[0] + (d[0] - yard[0]) / reach * 70, yard[1] + (d[1] - yard[1]) / reach * 70] : near, d, 7, rng);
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
