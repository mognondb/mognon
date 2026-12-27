'use strict';
/* Cidades reais (dados do OpenStreetMap) redesenhadas como ruínas pós-apocalípticas. */
const City = (() => {
  const SIDE = 2400;                  // lado maior do mapa, em unidades
  const DEFAULTS = { years: 30, ruin: 55, green: 60, flood: 0, names: true, seed: 1 };
  const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

  /* Locais que importam numa campanha de sobrevivência. */
  const POI = [
    ['hospital', t => t.amenity === 'hospital' || t.amenity === 'clinic', 'ring', 'Hospital'],
    ['police', t => t.amenity === 'police', 'square', 'Delegacia'],
    ['fire', t => t.amenity === 'fire_station', 'square', 'Bombeiros'],
    ['market', t => t.shop === 'supermarket' || t.amenity === 'marketplace', 'circle', 'Mercado'],
    ['pharmacy', t => t.amenity === 'pharmacy', 'dot', 'Farmácia'],
    ['school', t => t.amenity === 'school' || t.amenity === 'university', 'triangle', 'Escola'],
    ['fuel', t => t.amenity === 'fuel', 'diamond', 'Posto']
  ];

  /* ---------- obtenção dos dados ---------- */
  function query(lat, lon, radius) {
    const dy = radius / 110540, dx = radius / (111320 * Math.cos(lat * Math.PI / 180));
    const box = [lat - dy, lon - dx, lat + dy, lon + dx].map(n => n.toFixed(6)).join(',');
    return `[out:json][timeout:90][bbox:${box}];(
      way[building];way[highway];way[natural~"^(water|wood|scrub|wetland|beach|coastline)$"];
      way[landuse~"^(grass|forest|meadow|cemetery|recreation_ground|reservoir)$"];way[leisure~"^(park|garden|pitch)$"];
      way[waterway~"^(river|stream|canal)$"];relation[natural=water];
      nwr[amenity~"^(hospital|clinic|police|fire_station|pharmacy|school|university|fuel|marketplace)$"];nwr[shop=supermarket];
    );out geom;`;
  }
  async function download(lat, lon, radius) {
    let failure;
    for (const server of SERVERS) {
      try {
        const res = await fetch(server, { method: 'POST', body: new URLSearchParams({ data: query(lat, lon, radius) }) });
        if (res.ok) return await res.json();
        failure = new Error(`O servidor respondeu ${res.status}.`);
      } catch (e) { failure = e; }
    }
    throw failure;
  }
  /* "-27.59, -48.55" ou o nome de um lugar. */
  async function locate(text) {
    const m = text.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (m) return [+m[1], +m[2]];
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(text)}`);
    const [hit] = await res.json();
    if (!hit) throw new Error('Lugar não encontrado.');
    return [+hit.lat, +hit.lon];
  }

  /* ---------- conversão ---------- */
  /* Aceita a resposta do Overpass (com ou sem geometria embutida) e GeoJSON. */
  function normalize(json) {
    const out = [];
    if (json?.type === 'FeatureCollection') {
      for (const f of json.features) {
        const g = f.geometry, tags = f.properties?.tags || f.properties || {};
        if (!g) continue;
        const add = line => out.push({ tags, line: line.map(([lon, lat]) => [lat, lon]) });
        if (g.type === 'Point') add([g.coordinates]);
        else if (g.type === 'LineString') add(g.coordinates);
        else if (g.type === 'Polygon' || g.type === 'MultiLineString') add(g.coordinates[0]);
        else if (g.type === 'MultiPolygon') g.coordinates.forEach(p => add(p[0]));
      }
      return out;
    }
    const nodes = new Map((json?.elements || []).filter(e => e.type === 'node').map(e => [e.id, [e.lat, e.lon]]));
    for (const e of json?.elements || []) {
      const tags = e.tags;
      if (!tags) continue;
      const points = g => g.filter(Boolean).map(p => [p.lat, p.lon]);
      if (e.type === 'node') out.push({ tags, line: [[e.lat, e.lon]] });
      else if (e.type === 'way') out.push({ tags, line: e.geometry ? points(e.geometry) : (e.nodes || []).map(n => nodes.get(n)).filter(Boolean) });
      else if (e.members) {
        for (const ring of stitch(e.members.filter(m => m.role === 'outer' && m.geometry).map(m => points(m.geometry)))) out.push({ tags, line: ring });
      }
    }
    return out;
  }
  /* Junta pedaços de contorno que se tocam nas pontas. */
  function stitch(parts) {
    const same = (a, b) => a[0] === b[0] && a[1] === b[1], rings = [];
    while (parts.length) {
      let ring = parts.pop();
      for (let grew = true; grew && !same(ring[0], ring.at(-1));) {
        grew = false;
        const i = parts.findIndex(p => same(p[0], ring.at(-1)) || same(p.at(-1), ring.at(-1)));
        if (i >= 0) {
          const next = parts.splice(i, 1)[0];
          if (!same(next[0], ring.at(-1))) next.reverse();
          ring = ring.concat(next.slice(1)); grew = true;
        }
      }
      rings.push(ring);
    }
    return rings;
  }

  function classify(tags) {
    if (tags.building) return ['b'];
    if (tags.highway) {
      const wide = /^(motorway|trunk|primary)/.test(tags.highway) ? 3 : /^(secondary|tertiary)/.test(tags.highway) ? 2
        : /^(footway|path|steps|cycleway|pedestrian|track|service)/.test(tags.highway) ? 0 : 1;
      return ['r', wide];
    }
    if (tags.natural === 'coastline') return ['c'];
    if (tags.natural === 'water' || tags.landuse === 'reservoir') return ['w'];
    if (tags.waterway) return ['s'];
    if (tags.natural === 'beach') return ['a'];
    if (tags.natural === 'wood' || tags.landuse === 'forest') return ['f'];
    if (tags.natural || tags.landuse || tags.leisure) return ['g'];
    return null;
  }

  /* Monta o mapa. `bounds` = [sul, oeste, norte, leste]; sem ele, usa a extensão dos dados. */
  function build(json, name, bounds) {
    const items = normalize(json);
    if (!bounds) {
      const all = items.flatMap(i => i.line);
      if (all.length < 3) throw new Error('O arquivo não tem dados de mapa do OpenStreetMap.');
      bounds = all.reduce(([s, w, n, e], [la, lo]) => [Math.min(s, la), Math.min(w, lo), Math.max(n, la), Math.max(e, lo)], [90, 180, -90, -180]);
    }
    const [s, w, n, e] = bounds, kx = 111320 * Math.cos((s + n) / 2 * Math.PI / 180), ky = 110540;
    const scale = SIDE / Math.max((e - w) * kx, (n - s) * ky);
    const width = Math.max(1, Math.round((e - w) * kx * scale)), height = Math.max(1, Math.round((n - s) * ky * scale));
    const project = ([lat, lon]) => [Math.round((lon - w) * kx * scale), Math.round((n - lat) * ky * scale)];
    const near = ([x, y]) => x > -300 && y > -300 && x < width + 300 && y < height + 300;
    const features = [], pois = [], seen = new Set();
    for (const { tags, line } of items) {
      if (!line.length) continue;
      const pts = line.map(project);
      const poi = POI.find(p => p[1](tags));
      if (poi) {
        const c = [0, 1].map(k => Math.round(pts.reduce((a, p) => a + p[k], 0) / pts.length));
        const id = `${poi[0]} ${tags.name || c}`;
        if (!seen.has(id) && c[0] >= 0 && c[1] >= 0 && c[0] <= width && c[1] <= height) {
          seen.add(id); pois.push({ icon: poi[2], text: tags.name || poi[3], notes: `${poi[3]} (antes do fim).`, x: c[0], y: c[1] });
        }
      }
      const kind = classify(tags);
      if (!kind || pts.length < 2 || !pts.some(near)) continue;
      const f = { k: kind[0], p: pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]).flat() };
      if (kind[1] !== undefined) f.c = kind[1];
      if (tags.bridge && tags.bridge !== 'no') f.bridge = 1;
      if (tags.name && f.k === 'r' && f.c >= 1) f.n = String(tags.name).slice(0, 60);
      features.push(f);
    }
    if (!features.length) throw new Error('Nenhuma rua ou construção encontrada nesses dados.');
    const map = Store.newMap(name, 'city', width, height);
    map.city = { features };
    map.apoc = { ...DEFAULTS, seed: Math.floor(Math.random() * 1e9) };
    /* poucos locais de cada tipo, para não cobrir o mapa */
    /* hospitais de verdade e lugares com nome têm preferência; nada amontoado */
    const count = {}, chosen = [];
    const rank = p => (/hospital|policl|pronto|comando|batalh|delegacia/i.test(p.text) ? 2 : 0) + (p.text.includes(' ') ? 1 : 0);
    for (const p of pois.sort((a, b) => rank(b) - rank(a))) {
      if ((count[p.notes] || 0) >= 3 || chosen.some(o => Math.hypot(o.x - p.x, (o.y - p.y) * 2.5) < 260)) continue;
      count[p.notes] = (count[p.notes] || 0) + 1; chosen.push(p);
    }
    map.objects = chosen.map(p => ({ id: Store.uid(), kind: 'pin', gen: true, ...p }));
    return map;
  }

  /* ---------- desenho ---------- */
  const pairs = p => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
  function pathOf(pts, close) {
    const path = new Path2D();
    pts.forEach((p, i) => i ? path.lineTo(...p) : path.moveTo(...p));
    if (close) path.closePath();
    return path;
  }

  /* Mar a partir das linhas de costa (no OpenStreetMap a água fica à direita do traçado), mais o alagamento. */
  function waterField(map, flood) {
    const { STEP } = Render.kit, nx = Math.ceil(map.w / STEP) + 1, ny = Math.ceil(map.h / STEP) + 1;
    const state = new Uint8Array(nx * ny), WATER = 1, LAND = 2, SHORE = 3, queue = [];
    const cell = (x, y) => { const i = Math.round(x / STEP), j = Math.round(y / STEP); return i >= 0 && j >= 0 && i < nx && j < ny ? j * nx + i : -1; };
    const coast = map.city.features.filter(f => f.k === 'c').map(f => pairs(f.p));
    const walk = (fn) => {
      for (const line of coast) for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1], dx = line[i][0] - ax, dy = line[i][1] - ay, len = Math.hypot(dx, dy) || 1;
        for (let d = 0; d <= len; d += STEP / 2) fn(ax + dx * d / len, ay + dy * d / len, -dy / len, dx / len);
      }
    };
    walk((x, y) => { const c = cell(x, y); if (c >= 0) state[c] = SHORE; });
    walk((x, y, rx, ry) => {
      for (const [side, value] of [[1, WATER], [-1, LAND]]) {
        const c = cell(x + rx * side * STEP * 1.8, y + ry * side * STEP * 1.8);
        if (c >= 0 && !state[c]) { state[c] = value; queue.push(c); }
      }
    });
    const around = c => [c % nx ? c - 1 : -1, c % nx < nx - 1 ? c + 1 : -1, c - nx, c + nx].filter(n => n >= 0 && n < nx * ny);
    for (let h = 0; h < queue.length; h++) {
      for (const n of around(queue[h])) if (!state[n]) { state[n] = state[queue[h]]; queue.push(n); }
    }
    /* a água avança terra adentro, de forma irregular */
    let edge = queue.filter(c => state[c] === WATER);
    state.forEach((v, c) => { if (v === SHORE && around(c).some(n => state[n] === WATER)) { state[c] = WATER; edge.push(c); } });
    for (let step = 0; step < flood * 0.6; step++) {
      const next = [];
      for (const c of edge) for (const n of around(c)) {
        if (state[n] !== WATER && Render.kit.noise((n % nx) / 14, Math.floor(n / nx) / 14, 91) < 1 - step / (flood * 0.6 || 1)) { state[n] = WATER; next.push(n); }
      }
      edge = next;
    }
    const share = new Float32Array(nx * ny);
    state.forEach((v, c) => { share[c] = v === WATER ? 1 : 0; });
    return { nx, ny, types: ['w'], share: [share], isWater: (x, y) => { const c = cell(x, y); return c >= 0 && state[c] === WATER; } };
  }

  function canopy(ctx, x, y, r, rad) {
    const { disc, blob, INK } = Render.kit;
    ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
    disc(ctx, x + rad * 0.35, y + rad * 0.45, rad, 'rgba(30,26,16,.28)', false);
    blob(ctx, x, y, rad, ['#6f7f42', '#596b35', '#84904c', '#4d5e31'][Math.floor(r(0, 4))], Math.round(x * 3 + y));
    ctx.beginPath(); ctx.arc(x, y, rad * 0.5, 0.2, 2.2); ctx.stroke();
  }
  function rubble(ctx, x, y, r, spread, amount) {
    const { INK } = Render.kit;
    ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
    for (let i = 0; i < amount; i++) {
      const px = x + r(-spread, spread), py = y + r(-spread, spread), s = r(1.2, 4);
      ctx.beginPath(); ctx.moveTo(px - s, py + r(-1, 1)); ctx.lineTo(px + r(-1, 1), py - s); ctx.lineTo(px + s, py + r(0, s)); ctx.closePath();
      ctx.fillStyle = r() < 0.5 ? '#8d8172' : '#6d6357'; ctx.fill(); ctx.stroke();
    }
  }

  function building(ctx, f, a, wet) {
    const { INK, random, hash } = Render.kit;
    const pts = pairs(f.p);
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const r = random(f.p[0], f.p[1], a.seed);
    const size = Math.max(6, ...pts.map(p => Math.hypot(p[0] - cx, p[1] - cy)));
    const fate = r(), ruin = a.ruin / 100;
    const shape = pathOf(pts, true);
    if (wet(cx, cy)) {                                   // submerso: só o contorno sob a água
      ctx.strokeStyle = 'rgba(30,45,45,.5)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.stroke(shape); ctx.setLineDash([]);
      return;
    }
    if (fate < ruin * 0.4) {                             // desabado
      ctx.fillStyle = 'rgba(70,58,44,.35)'; ctx.fill(shape);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.setLineDash([r(5, 12), r(3, 9)]); ctx.stroke(shape); ctx.setLineDash([]);
      rubble(ctx, cx, cy, r, size * 0.75, Math.min(40, Math.round(size)));
    } else {
      ctx.save(); ctx.translate(3, 4); ctx.fillStyle = 'rgba(30,26,16,.35)'; ctx.fill(shape); ctx.restore();
      ctx.fillStyle = ['#b8a98c', '#a3937a', '#c2b294', '#99887a', '#a98f78'][Math.floor(r(0, 5))];
      ctx.fill(shape);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.lineJoin = 'round'; ctx.stroke(shape);
      if (fate < ruin) {                                 // avariado: buracos no telhado e rachaduras
        ctx.save(); ctx.clip(shape);
        for (let i = 0, n = 1 + Math.floor(r(0, 3)); i < n; i++) {
          const hx = cx + r(-size, size) * 0.6, hy = cy + r(-size, size) * 0.6, hr = size * r(0.15, 0.4);
          const hole = Array.from({ length: 7 }, (_, k) => [hx + Math.cos(k) * hr * r(0.5, 1.3), hy + Math.sin(k) * hr * r(0.5, 1.3)]);
          ctx.fillStyle = fate < ruin * 0.6 ? '#2f261d' : '#54473a'; ctx.fill(pathOf(hole, true)); ctx.stroke(pathOf(hole, true));
        }
        ctx.restore();
      }
    }
    /* mato tomando a construção */
    if (hash(f.p[1], f.p[0], a.seed) < a.green / 100 * Math.min(1, a.years / 40) * 0.6) {
      for (let i = 0, n = 1 + Math.floor(r(0, 3)); i < n; i++) {
        const [px, py] = pts[Math.floor(r(0, pts.length))];
        canopy(ctx, px + r(-4, 4), py + r(-4, 4), r, r(3.5, Math.min(11, size * 0.5 + 3)));
      }
    }
  }

  function road(ctx, f, a, wet) {
    const { INK, random, line } = Render.kit;
    const pts = pairs(f.p), r = random(f.p[0], f.p[1], a.seed + 5), age = Math.min(1, a.years / 50);
    const width = [4, 9, 14, 20][f.c], path = pathOf(pts);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const trace = (color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(path); };
    if (f.c === 0) { ctx.setLineDash([4, 5]); trace('rgba(74,60,42,.65)', 2.2); ctx.setLineDash([]); return; }
    trace(INK, width + 2.4);
    trace(f.bridge ? '#a79c88' : '#7d776c', width);
    /* desgaste ao longo da via */
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, len = Math.hypot(dx, dy);
      for (let d = r(0, 20); d < len; d += r(14, 34)) {
        const x = ax + dx * d / len + r(-width, width) * 0.35, y = ay + dy * d / len + r(-width, width) * 0.35;
        const luck = r();
        if (luck < 0.4) {
          ctx.strokeStyle = 'rgba(35,28,20,.75)'; ctx.lineWidth = 0.8;
          line(ctx, x - r(2, 7), y + r(-4, 4), x, y, x + r(2, 7), y + r(-5, 5));
        } else if (luck < 0.4 + age * 0.3 * a.green / 100) {
          ctx.strokeStyle = '#4f6030'; ctx.lineWidth = 1.3;
          line(ctx, x - 4, y - 2, x - 1.5, y + 2, x, y - 4, x + 1.5, y + 2, x + 4, y - 2);
        } else if (luck > 0.93 && f.c >= 1 && !wet(x, y)) {        // carro abandonado
          ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx) + r(-0.7, 0.7));
          ctx.fillStyle = ['#8a4b36', '#56636b', '#9a9482', '#3f3a33'][Math.floor(r(0, 4))];
          ctx.fillRect(-5.5, -3, 11, 6); ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.strokeRect(-5.5, -3, 11, 6);
          ctx.fillStyle = 'rgba(20,18,14,.6)'; ctx.fillRect(-1.5, -2.2, 4, 4.4); ctx.restore();
        }
      }
    }
  }

  /* Pontes desabam: um vão com as pontas quebradas. */
  function collapse(ctx, f, a, waterColor) {
    const { random } = Render.kit;
    const pts = pairs(f.p), r = random(f.p[0], f.p[1], a.seed + 9);
    if (r() > a.ruin / 100) return;
    let total = 0;
    const lengths = pts.slice(1).map((p, i) => { const d = Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]); total += d; return d; });
    let at = total * r(0.3, 0.7), i = 0;
    while (i < lengths.length - 1 && at > lengths[i]) at -= lengths[i++];
    const t = at / (lengths[i] || 1), x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
    const gap = Math.min(total * 0.4, r(55, 120)), width = [4, 9, 14, 20][f.c] + 6;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]));
    const jag = Array.from({ length: 5 }, (_, k) => [gap / 2 + r(-5, 5), -width / 2 + width * k / 4])
      .concat(Array.from({ length: 5 }, (_, k) => [-gap / 2 + r(-5, 5), width / 2 - width * k / 4]));
    ctx.fillStyle = waterColor; ctx.fill(pathOf(jag, true));
    rubble(ctx, 0, 0, r, width / 2, 9);
    ctx.restore();
  }

  function terrain(ctx, map) {
    const { INK, paper, contour, random, noise, text, disc } = Render.kit;
    const a = { ...DEFAULTS, ...map.apoc }, feats = map.city.features, W = map.w, H = map.h;
    const of = k => feats.filter(f => f.k === k);
    paper(ctx, W, H);
    ctx.fillStyle = 'rgba(120,100,68,.28)'; ctx.fillRect(0, 0, W, H);
    const age = Math.min(1, a.years / 50), grow = a.green / 100 * age;

    /* solo tomado por capim */
    const r = random(W, H, a.seed);
    for (let y = 0; y < H; y += 26) for (let x = 0; x < W; x += 26) {
      const n = noise(x / 170, y / 170, a.seed % 997);
      if (n + grow * 0.9 > 0.75) disc(ctx, x + r(-14, 14), y + r(-14, 14), r(9, 24), 'rgba(104,120,58,.17)', false);
    }
    const green = [...of('g'), ...of('f')];
    for (const f of green) { ctx.fillStyle = f.k === 'f' ? '#78864a' : '#9aa062'; ctx.fill(pathOf(pairs(f.p), true)); }
    for (const f of of('a')) { ctx.fillStyle = '#d8c592'; ctx.fill(pathOf(pairs(f.p), true)); }

    const field = waterField(map, a.flood), sea = contour(field, () => true), color = '#77918a';
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(58,42,28,.25)'; ctx.lineWidth = 16; ctx.stroke(sea);
    ctx.fillStyle = color; ctx.fill(sea, 'evenodd');
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(sea);
    for (const f of of('w')) {
      const shape = pathOf(pairs(f.p), true);
      ctx.fillStyle = color; ctx.fill(shape); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(shape);
    }
    for (const f of of('s')) {
      const shape = pathOf(pairs(f.p));
      ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke(shape); ctx.strokeStyle = color; ctx.lineWidth = 5.5; ctx.stroke(shape);
    }
    ctx.strokeStyle = 'rgba(40,55,52,.45)'; ctx.lineWidth = 1.2;
    for (let i = 0; i < W * H / 2600; i++) {
      const x = r(0, W), y = r(0, H);
      if (field.isWater(x, y)) { ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.quadraticCurveTo(x - 4, y - 4, x, y); ctx.quadraticCurveTo(x + 4, y + 3, x + 8, y); ctx.stroke(); }
    }

    const roads = of('r').sort((x, y) => (x.bridge || 0) - (y.bridge || 0) || x.c - y.c);
    for (const f of roads) road(ctx, f, a, field.isWater);
    if (a.flood) {                                        // a água cobre os trechos alagados
      ctx.save(); ctx.clip(sea, 'evenodd'); ctx.globalAlpha = 0.62; ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); ctx.restore();
      for (const f of roads) if (f.bridge) road(ctx, f, a, field.isWater);
    }
    for (const f of roads) if (f.bridge && f.c) collapse(ctx, f, a, color);
    for (const f of of('b')) building(ctx, f, a, field.isWater);

    /* matas e parques viraram selva; o resto do mato se espalha em touceiras */
    for (const f of green) {
      const pts = pairs(f.p), q = random(f.p[0], f.p[1], a.seed);
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const step = f.k === 'f' ? 17 : 30 - grow * 12;
      for (let y = Math.max(0, Math.min(...ys)); y < Math.min(H, Math.max(...ys)); y += step) {
        for (let x = Math.max(0, Math.min(...xs)); x < Math.min(W, Math.max(...xs)); x += step) {
          const px = x + q(-6, 6), py = y + q(-6, 6);
          if (inside(pts, px, py) && !field.isWater(px, py)) canopy(ctx, px, py, q, q(6, 12));
        }
      }
    }
    for (let i = 0, n = W * H / 9000 * grow; i < n; i++) {
      const x = r(0, W), y = r(0, H);
      if (noise(x / 210, y / 210, a.seed % 991) > 0.05 && !field.isWater(x, y)) {
        for (let k = 0; k < 4; k++) canopy(ctx, x + r(-16, 16), y + r(-16, 16), r, r(3.5, 9));
      }
    }
    /* marcas de incêndio */
    for (let i = 0; i < a.ruin / 12; i++) {
      const x = r(0, W), y = r(0, H), rad = r(40, 130);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(25,18,12,.5)'); g.addColorStop(1, 'rgba(25,18,12,0)');
      ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    if (a.names) {
      const done = new Set();
      for (const f of roads.slice().reverse()) {
        if (!f.n || done.has(f.n) || done.size >= 18) continue;
        const pts = pairs(f.p), i = Math.floor((pts.length - 1) / 2);
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        const x = (ax + bx) / 2, y = (ay + by) / 2;
        if (Math.hypot(bx - ax, by - ay) < 30 || x < 60 || y < 30 || x > W - 60 || y > H - 30) continue;
        done.add(f.n);
        let angle = Math.atan2(by - ay, bx - ax);
        if (Math.abs(angle) > Math.PI / 2) angle += Math.PI;
        ctx.save(); ctx.translate(x, y); ctx.rotate(angle); text(ctx, f.n, 0, 0, 30); ctx.restore();
      }
    }
    ctx.fillStyle = '#2b1d10'; ctx.font = '24px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText('Dados do mapa © colaboradores do OpenStreetMap', W - 18, H - 18);
  }
  /* Ponto dentro de polígono (regra par-ímpar). */
  function inside(pts, x, y) {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
    }
    return hit;
  }

  return { DEFAULTS, build, download, locate, terrain };
})();
