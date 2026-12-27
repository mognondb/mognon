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

  const HOUSE_COUNT = { small: 5, medium: 12, large: 22 };
  /* curva suave que passa pelos pontos dados (Catmull-Rom) */
  function smooth(points) {
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
      const n = Math.max(2, Math.round(dist(p1, p2) / 18));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(q => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t3)));
      }
    }
    out.push(points.at(-1));
    return out;
  }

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
    put('fire', yard[0] + 50, yard[1] + 48, 30); label('Terreiro', yard[0] - 50, yard[1] + 40);
    if (o.water === 'well' || has('well')) {
      const p = [yard[0] - 52, yard[1] - 50];
      put('well', ...p, 22); label('Poço', p[0], p[1] - 36);
    }

    /* o caminho do portão fica livre desde o começo */
    const gateAngle = Math.PI;                                  // a rua principal segue para o oeste, terra adentro

    /* ---------- o traçado das ruas: curvas, saindo de pontos diferentes ---------- */
    const bends = stream(12), j = n => (bends() - 0.5) * n, rel = (dx, dy) => [yard[0] + dx, yard[1] + dy], lean = bends() < 0.5 ? -1 : 1;
    const main = smooth([rel(-760, j(90)), rel(-560, 34 * lean + j(30)), rel(-390, -30 * lean + j(30)), rel(-210, 26 * lean + j(24)), rel(0, 0), rel(130, j(30)), [home[0] - 72, home[1]]]);
    const north = smooth([rel(-70, 4), rel(-34 + j(40), -130), rel(-112 * lean + j(40), -262), rel(-60 + j(50), -392), rel(-150 * lean + j(60), -520), rel(j(80), -620)]);
    const south = smooth([rel(36, 6), rel(78 + j(40), 132), rel(-6 + j(50), 262), rel(70 * lean + j(40), 388), rel(-20 + j(60), 510), rel(j(80), 610)]);
    const backs = o.size === 'large' ? [-1, 1].map(s => {
      const lane = s < 0 ? north : south, from = lane.reduce((a, b) => (Math.abs(Math.abs(b[1] - yard[1]) - 280) < Math.abs(Math.abs(a[1] - yard[1]) - 280) ? b : a));
      return smooth([from, [from[0] - 130, from[1] + 34 * s + j(30)], [from[0] - 260, from[1] - 8 * s + j(30)], [from[0] - 400, from[1] + 36 * s + j(30)], [from[0] - 500, from[1] + j(30)]]);
    }) : [];
    const streets = [main, north, south, ...backs];
    const onStreet = (p, list = streets) => {
      let best = null;
      for (const pts of list) for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, t = clamp(((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), q = [ax + dx * t, ay + dy * t];
        if (!best || dist(q, p) < dist(best, p)) best = q;
      }
      return best;
    };
    const awayFromStreets = (x, y, gap) => streets.every(pts => toLine(x, y, pts) > gap);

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
        put(type, x + (rng() - 0.5) * 16, y + (rng() - 0.5) * 22, rad, { a: (rng() - 0.5) * 0.45 });
        if (type === 'fishrack' && dx === 46) label('Peixe secando', x + 40, y + 48);
      }
    }

    /* ---------- casas de madeira: acompanham as curvas, cada uma do seu jeito ---------- */
    const lots = [];
    {
      const rng = stream(4), want = HOUSE_COUNT[o.size] ?? 12, jit = n => (rng() - 0.5) * n;
      const dry = x => !shore || island || x < home[0] + 60;
      /* lugares possíveis dos dois lados de cada rua; os mais perto do terreiro são ocupados primeiro */
      const spots = [];
      streets.forEach(pts => {
        for (let i = 1; i < pts.length; i++) for (const side of [-1, 1]) {
          const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay) || 1;
          const off = 66 + rng() * 44, x = bx - (by - ay) / len * off * side + jit(14), y = by + (bx - ax) / len * off * side + jit(14);
          spots.push({ x, y, road: [bx, by], key: Math.hypot(x - yard[0], y - yard[1]) + rng() * 120 });
        }
      });
      spots.sort((a, b) => a.key - b.key);
      for (const s of spots) {
        if (lots.length >= want) break;
        const w = 74 + rng() * 30, h = 54 + rng() * 20, wing = rng() < 0.4, room = Math.max(w, h) / 2 + (wing ? 22 : 8) + rng() * 16;
        if (!dry(s.x) || !free(s.x, s.y, room, 40) || !awayFromStreets(s.x, s.y, h / 2 + 24)) continue;
        if (L.houses.some(c => c.brick && Math.abs(c.x - s.x) < (c.w + w) / 2 + 34 && Math.abs(c.y - s.y) < (c.h + h) / 2 + 46)) continue;   // folga da casa antiga
        const q = onStreet([s.x, s.y]), toward = Math.atan2(q[1] - s.y, q[0] - s.x);       // porta para a rua
        const it = house(s.x, s.y, w, h, { a: toward - Math.PI / 2 + jit(0.3), roof: ['shingle', 'shingle', 'thatch', 'metal'][Math.floor(rng() * (stage ? 4 : 3))], porch: rng() < 0.4, chimney: rng() < 0.6 });
        if (wing) it.wing = { side: rng() < 0.5 ? -1 : 1, w: 22 + rng() * 18, h: h * (0.45 + rng() * 0.35), y: jit(h * 0.3), a: jit(0.1), roof: ['metal', 'shingle', 'thatch'][Math.floor(rng() * 3)] };
        claim(s.x, s.y, room - 4);
        lots.push({ it, x: s.x, y: s.y });
      }
      if (lots.length) { const far = lots.reduce((a, b) => (b.x < a.x ? b : a)); label('Casas novas', far.x, far.y - far.it.h / 2 - 26); }
    }
    /* as ruas vão só até onde há quem more; o resto do terreno fica livre */
    const used = [north, south, ...backs].map(pts => {
      let last = 0;
      for (const l of lots) {
        const q = onStreet([l.x, l.y]), own = onStreet([l.x, l.y], [pts]);
        if (dist(q, own) < 2) last = Math.max(last, pts.reduce((a, p, i) => (dist(p, own) < dist(pts[a], own) ? i : a), 0));
      }
      return last ? pts.slice(0, last + 2) : [];
    });
    for (const pts of [main, ...used]) for (let i = 0; i < pts.length; i += 2) if (dist(pts[i], yard) > 110) claim(pts[i][0], pts[i][1], 13);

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
      if (farm || has('garden') || base === 'pescador') plot(rng, 74 * scale, 50 * scale, 100, 420, 'Horta', [118, 270]);
      if (farm) for (let i = 0; i < 4; i++) plot(rng, (100 + rng() * 30) * scale, (66 + rng() * 20) * scale, 330, 700, i ? null : 'Lavoura');
    }

    /* ---------- cavalos ---------- */
    if (o.vehicle === 'horses') {
      const rng = stream(6), p = place(rng, 137, 430, 104, 40);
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
    const workshop = [yard[0] + 270, yard[1] + 260];          // o trabalho fica junto, num canto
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
        const d = it.h / 2 + 17, x = it.x + Math.sin(it.a) * d, y = it.y - Math.cos(it.a) * d;   // nos fundos
        if (!it.brick && free(x, y, 8, 12)) L.items.push({ type, x, y, r: 12, a: it.a });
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

    /* ---------- ruas de chão e entradas ---------- */
    const walk = (a, b, w, rng, curve = 0.04) => {
      const len = dist(a, b) || 1, n = Math.max(2, Math.round(len / 40)), bend = (rng() - 0.5) * Math.min(60, len * curve), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      L.paths.push({ w, pts: Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = Math.sin(t * Math.PI) * bend + (i && i < n ? (rng() - 0.5) * 4 : 0); return [a[0] + (b[0] - a[0]) * t + nx * k, a[1] + (b[1] - a[1]) * t + ny * k]; }) });
    };
    {
      const rng = stream(11);
      /* a principal entra pelo portão */
      const inner = main.filter(p => p[0] > L.gate[0] + 30);
      L.paths.push({ w: 14, pts: [L.gate, ...inner] });
      used.forEach((pts, i) => { if (pts.length > 1) L.paths.push({ w: i < 2 ? 10 : 8, pts }); });
      if (docks.length) walk([home[0] + 72, home[1]], docks[0], 9, rng);
      const roads = L.paths.filter(p => p.w >= 8).map(p => p.pts);
      for (const { it } of lots) {
        const front = it.h / 2 + (it.porch ? 24 : 6), door = [it.x - Math.sin(it.a) * front, it.y + Math.cos(it.a) * front], to = onStreet(door, roads);
        if (to && dist(door, to) < 150) walk(to, door, 5, rng, 0.2);
      }
      for (const i of L.items.filter(i => ['stable', 'forge', 'smoker', 'infirmary', 'stall'].includes(i.type))) walk(onStreet([i.x, i.y], roads), [i.x, i.y], 6, rng, 0.2);
      for (const p of L.plots) { const to = onStreet([p.x, p.y], roads); if (dist(to, [p.x, p.y]) < 260) walk(to, [p.x, p.y], 5, rng, 0.2); }
      /* para fora do portão, a trilha serpenteia pela mata */
      const west = L.gate, out = [west[0] - 100, west[1] + (rng() - 0.5) * 70];
      walk(west, out, 12, rng, 0.25);
      if (!island) { walk(out, [-40, clamp(out[1] + (rng() - 0.5) * H * 0.3, 40, H - 40)], 11, rng, 0.3); label('Trilha', out[0] - 70, out[1] + 46); }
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
