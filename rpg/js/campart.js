'use strict';
/* Acampamento visto de cima: chão, água, árvores e construções desenhados livremente, sem quadrados. */
const CampArt = (() => {
  const { S, kit } = Render;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const disc = (ctx, x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
  const rng = seed => kit.random(seed, 1, 7);
  const fbm = (x, y, s) => kit.noise(x, y, s) * 0.55 + kit.noise(x * 2.3, y * 2.3, s + 1) * 0.3 + kit.noise(x * 5.1, y * 5.1, s + 2) * 0.15;

  function segment(px, py, [ax, ay], [bx, by]) {
    const dx = bx - ax, dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  }
  const toLine = (x, y, pts) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segment(x, y, pts[i - 1], pts[i])); return d; };
  const wander = (from, to, steps, amount, r) => Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, k = i && i < steps ? amount : 0;
    return [from[0] + (to[0] - from[0]) * t + (r() - 0.5) * k, from[1] + (to[1] - from[1]) * t + (r() - 0.5) * k];
  });

  /* ---------- onde fica cada coisa ---------- */
  function layout(map) {
    const o = map.scene, W = map.w * S, H = map.h * S, r = rng(o.seed);
    const has = id => (o.built || []).includes(id), income = o.income || [];
    const cx = W * 0.47, cy = H * 0.5, ry = Math.min(W / 2.7, H / 2.3) * 0.8, rx = ry * 1.28;
    const at = (u, v) => [cx + u * rx, cy + v * ry];
    const L = { o, W, H, cx, cy, rx, ry, has, taken: [], items: [], labels: [], paths: [], water: {} };

    const free = (x, y, rad) => L.taken.every(t => Math.hypot(t.x - x, t.y - y) > t.r + rad);
    const put = (type, [x, y], rad, extra = {}) => { const it = { type, x, y, r: rad, a: (r() - 0.5) * 0.5, ...extra }; L.items.push(it); L.taken.push(it); return it; };
    const label = (text, x, y) => L.labels.push({ text, x, y });

    /* água */
    const riverX = Math.min(W - 70, cx + rx + 85);
    if (o.water === 'river') {
      L.water.river = Array.from({ length: 25 }, (_, i) => [riverX + Math.sin(i * 0.55 + r()) * 26 + (r() - 0.5) * 16, -30 + i * (H + 60) / 24]);
      label('Rio', riverX + 4, 40);
    } else if (o.water === 'spring') {
      const [x, y] = at(0.86, -0.62);
      L.water.pond = [x, y, 40]; label('Nascente', x, y - 54);
    }
    if (o.place === 'Praia afastada') L.water.beach = H - 105;
    if (o.place === 'Ilha') L.water.island = [Math.min(W / 2 - 24, rx + 120), Math.min(H / 2 - 20, ry + 95)];

    /* saída */
    if (o.place !== 'Ilha') {
      L.paths.push({ pts: wander([-20, cy + (r() - 0.5) * 120], [cx - rx * 0.8, cy], 9, 34, r), w: 15 });
      L.paths.push({ pts: [[cx - rx * 0.8, cy], [cx, cy]], w: 16 });
      label('Trilha', 46, L.paths[0].pts[0][1] - 30);
    } else {
      const edge = cx - (L.water.island[0] - 34);
      L.paths.push({ pts: wander([edge, cy], [cx, cy], 7, 24, r), w: 14 });
      put('dock', [edge - 30, cy], 30, { a: 0 }); put('boat', [edge - 62, cy + 26], 18, { a: 0.2 });
      label('Atracadouro', edge - 6, cy - 34);
    }

    put('fire', at(0, 0), 52);
    label('Fogueira', cx, cy + 50);

    /* água artificial e renda */
    if (o.water === 'well' || has('well')) { const p = at(0.3, -0.08); put('well', p, 26); label('Poço', p[0], p[1] + 38); }
    if (o.water === 'rain' || has('rain')) { const p = at(0.27, 0.27); put('rain', p, 34); label('Coletores de chuva', p[0], p[1] + 38); }
    if (income.includes('farm') || has('garden')) {
      const p = at(0.46, 0.5), w = rx * 0.55, h = ry * 0.42;
      put('farm', p, Math.min(w, h) * 0.62, { w, h, a: -0.05 }); label('Horta', p[0], p[1] + h / 2 + 18);
    }
    if (income.includes('craft')) { const p = at(0.6, -0.4); put('shed', p, 48, { a: 0.06 }); label('Oficina', p[0], p[1] - 66); }
    if (income.includes('trade')) { const p = at(-0.74, -0.14); put('stall', p, 34); label('Trocas', p[0], p[1] - 36); }
    if (income.includes('hunt')) { const p = at(-0.55, 0.52); put('smoker', p, 34); label('Defumador', p[0], p[1] + 42); }
    if (income.includes('gather')) { const p = at(-0.8, 0.24); put('baskets', p, 22); label('Coleta', p[0], p[1] + 30); }
    if (has('infirmary')) { const p = at(-0.2, 0.34); put('infirmary', p, 36); label('Enfermaria', p[0], p[1] + 44); }
    if (has('tower')) { const p = at(-0.9, -0.36); put('tower', p, 30, { a: 0 }); label('Torre', p[0], p[1] - 74); }
    if (income.includes('fish')) {
      let p;
      if (L.water.river) p = [riverX - 34, cy + ry * 0.45];
      else if (L.water.beach) p = [cx - rx * 0.25, L.water.beach + 66];
      else if (L.water.island) p = [cx + L.water.island[0] - 6, cy];
      else { p = at(0.9, 0.35); L.water.fish = [p[0] + 34, p[1], 46]; }
      const vertical = !!L.water.beach;
      L.items.push({ type: 'dock', x: p[0], y: p[1], a: vertical ? Math.PI / 2 : 0 });
      L.items.push({ type: 'boat', x: p[0] + (vertical ? 30 : 26), y: p[1] + (vertical ? 14 : 34), a: vertical ? 1.4 : 1.7 });
      label('Pesca', p[0], p[1] - 34);
    }

    /* moradia */
    const count = { small: [3, 2], medium: [5, 4], large: [8, 6] }[o.size] || [5, 4];
    const spots = [[-0.5, -0.45], [0, -0.68], [0.42, -0.6], [-0.4, 0.62], [0.05, 0.7], [-0.72, -0.5], [0.72, -0.05], [-0.28, -0.24], [0.68, 0.18], [0.3, -0.34], [-0.55, 0.2]];
    let houses = [];
    if (o.shelter === 'house') {
      const p = at(-0.22, -0.5), w = rx * 0.92, h = ry * 0.46;
      const house = { type: 'house', x: p[0], y: p[1], w, h, a: 0.03, beds: count[0] };
      L.items.push(house); houses = [house];
      for (const dx of [-0.3, 0, 0.3]) L.taken.push({ x: p[0] + dx * w, y: p[1], r: h * 0.62 });
      label('Casarão', p[0], p[1] - h / 2 - 62);
    } else {
      const cabins = o.shelter === 'cabins';
      for (const s of spots) {
        if (houses.length >= (cabins ? count[1] : count[0])) break;
        const p = at(...s), rad = cabins ? 46 : 32;
        if (free(p[0], p[1], rad * 0.8)) houses.push(put(cabins ? 'cabin' : 'tent', p, rad, { a: Math.atan2(cy - p[1], cx - p[0]) + (r() - 0.5) * 0.5, tone: Math.floor(r() * 5) }));
      }
    }
    /* trilhas gastas entre a fogueira e cada lugar */
    for (const it of L.items) if (!['fire', 'dock', 'boat', 'tower'].includes(it.type)) {
      L.paths.push({ pts: wander([cx, cy], [it.x, it.y + (it.type === 'house' ? it.h / 2 : 0)], 5, 22, r), w: 8 });
    }
    /* miudezas */
    for (let i = 0, tries = 0; i < 14 && tries < 300; tries++) {
      const p = at((r() - 0.5) * 1.6, (r() - 0.5) * 1.6), type = ['crate', 'crate', 'barrel', 'logs', 'stump', 'clothes'][Math.floor(r() * 6)];
      const rad = type === 'clothes' ? 30 : 13;
      if (free(p[0], p[1], rad) && toLine(p[0], p[1], L.paths[0].pts) > 24) { put(type, p, rad, { a: r() * TAU }); i++; }
    }
    L.defense = o.defense === 'wall' || has('palisade') ? 'wall' : o.defense === 'fence' ? 'fence' : null;
    return L;
  }

  /* ---------- chão e água (calculados ponto a ponto) ---------- */
  function wetness(L, x, y) {              // > 0 dentro da água (profundidade em pixels)
    const w = L.water, wob = (fbm(x / 40, y / 40, 90) - 0.5) * 16;
    let d = -1e9;
    if (w.river) d = Math.max(d, 27 - toLine(x, y, w.river) + wob);
    for (const p of [w.pond, w.fish]) if (p) d = Math.max(d, p[2] - Math.hypot(x - p[0], (y - p[1]) * 1.3) + wob);
    if (w.beach) d = Math.max(d, y - (w.beach + 48) + wob * 2.5);
    if (w.island) d = Math.max(d, (Math.hypot((x - L.cx) / w.island[0], (y - L.cy) / w.island[1]) - 0.96 + (fbm(x / 90, y / 90, 91) - 0.5) * 0.18) * Math.min(...w.island));
    return d;
  }
  const inClearing = (L, x, y) => Math.hypot((x - L.cx) / L.rx, (y - L.cy) / L.ry) + (fbm(x / 80, y / 80, L.o.seed % 97) - 0.5) * 0.42;

  function ground(ctx, L) {
    const step = 2, w = Math.ceil(L.W / step), h = Math.ceil(L.H / step), seed = L.o.seed % 991;
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d'), image = g.createImageData(w, h);
    const rocky = L.o.place === 'Serra' || L.o.place === 'Alto de um morro';
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = i * step, y = j * step;
      const n = fbm(x / 34, y / 34, seed), big = fbm(x / 150, y / 150, seed + 5), fine = kit.hash(i, j, seed) - 0.5;
      const d = inClearing(L, x, y);
      let c = mix([52, 62, 34], [78, 76, 44], n);                                              // chão da mata
      if (d < 1.12) c = mix(c, mix([108, 122, 60], [154, 140, 82], big * 1.6 - 0.3), clamp((1.12 - d) * 4, 0, 1));
      let dirt = clamp((0.46 - d + (n - 0.5) * 0.75) * 2.6, 0, 1) * 0.92;                       // chão batido no centro
      for (const p of L.paths) dirt = Math.max(dirt, clamp((p.w * 1.15 - toLine(x, y, p.pts) + (n - 0.5) * 9) / 8, 0, 1) * (p.w > 10 ? 1 : 0.8));
      c = mix(c, mix([140, 112, 78], [172, 144, 104], fbm(x / 14, y / 14, seed + 9)), dirt);
      if (rocky && d > 1.05) c = mix(c, mix([112, 108, 98], [156, 150, 138], n), clamp((big - 0.56) * 9, 0, 1));
      const wet = wetness(L, x, y);
      const sand = L.water.beach ? clamp((y - L.water.beach + (n - 0.5) * 40) / 16, 0, 1) : L.water.island || L.water.river || L.water.pond ? clamp((wet + 20) / 10, 0, 1) : 0;
      c = mix(c, L.water.beach || L.water.island ? mix([204, 182, 132], [226, 208, 160], n) : mix([112, 96, 66], [140, 122, 86], n), sand);
      if (wet > 0) {
        const deep = clamp(wet / 46, 0, 1), foam = wet < 3 ? 0.35 : 0;
        c = mix(mix([112, 130, 104], [42, 74, 82], Math.sqrt(deep)), [214, 220, 206], foam);
        c = c.map(v => v + (fbm(x / 26, y / 9, seed + 11) - 0.5) * 16);
      }
      const k = (j * w + i) * 4;
      for (let q = 0; q < 3; q++) image.data[k + q] = clamp(c[q] + fine * (wet > 0 ? 5 : 20), 0, 255);
      image.data[k + 3] = 255;
    }
    g.putImageData(image, 0, 0);
    ctx.drawImage(canvas, 0, 0, w * step, h * step);

    /* capim, pedrinhas e reflexos */
    const r = rng(seed + 3);
    ctx.lineCap = 'round';
    for (let n = 0; n < L.W * L.H / 260; n++) {
      const x = r() * L.W, y = r() * L.H, wet = wetness(L, x, y);
      if (wet > 6) {
        if (r() < 0.12) { ctx.strokeStyle = 'rgba(225,236,230,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 4, y - 2, x + 9, y); ctx.stroke(); }
        continue;
      }
      if (wet > -8) { if (r() < 0.25) disc(ctx, x, y, 1 + r() * 3, r() < 0.5 ? '#8f8674' : '#6f6a5c'); continue; }
      const d = inClearing(L, x, y);
      if (L.paths.some(p => toLine(x, y, p.pts) < p.w) || d < 0.3) { if (r() < 0.2) disc(ctx, x, y, 0.6 + r() * 1.4, r() < 0.5 ? '#8a7454' : '#b8a37c'); continue; }
      ctx.strokeStyle = r() < 0.5 ? 'rgba(60,80,32,.55)' : 'rgba(176,170,100,.45)'; ctx.lineWidth = 0.9;
      ctx.beginPath(); for (let b = -1; b <= 1; b++) { ctx.moveTo(x, y); ctx.lineTo(x + b * 2.5 + r(), y - 3 - r() * 3); } ctx.stroke();
    }
  }

  /* ---------- árvores ---------- */
  function canopies() {
    const greens = [[[34, 52, 26], [118, 138, 62]], [[28, 48, 32], [96, 126, 70]], [[46, 56, 22], [146, 142, 60]], [[24, 42, 26], [84, 112, 54]], [[58, 50, 24], [164, 132, 66]]];
    return greens.map(([dark, light], v) => {
      const R = 30, k = 3, canvas = document.createElement('canvas'); canvas.width = canvas.height = R * 2 * k;
      const g = canvas.getContext('2d'); g.scale(k, k); g.translate(R, R);
      const r = rng(400 + v);
      const clumps = Array.from({ length: 16 }, () => { const a = r() * TAU, d = Math.sqrt(r()) * 17; return [Math.cos(a) * d, Math.sin(a) * d, 6 + r() * 5]; });
      for (const [x, y, s] of clumps) disc(g, x, y, s * 0.9, `rgba(${dark},.9)`);
      for (const [x, y, s] of clumps.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1])).reverse()) {
        for (let i = 0; i < 70; i++) {
          const a = r() * TAU, d = Math.sqrt(r()) * s * 1.12, dx = Math.cos(a) * d, dy = Math.sin(a) * d;
          const lit = clamp(0.5 - (dx + dy) / (s * 2.6) - (x + y) / 80 + (r() - 0.5) * 0.35, 0, 1);
          g.fillStyle = `rgb(${mix(dark, light, lit).map(Math.round)})`;
          g.beginPath(); g.ellipse(x + dx, y + dy, 2.1, 1.3, a, 0, TAU); g.fill();
        }
      }
      return canvas;
    });
  }
  let sprites = null;

  function treeSpots(L) {
    const r = rng(L.o.seed + 17), trees = [], rocky = L.o.place === 'Serra' || L.o.place === 'Alto de um morro';
    for (let y = -10; y < L.H + 30; y += 25) for (let x = -10; x < L.W + 30; x += 25) {
      const px = x + (r() - 0.5) * 24, py = y + (r() - 0.5) * 24, size = 17 + r() * 13, v = r() < 0.04 ? 4 : Math.floor(r() * 4), skip = r();
      if (inClearing(L, px, py) < 1.14 + size / 400 || wetness(L, px, py) > -size * 0.8) continue;
      if (L.water.beach && py > L.water.beach - size * 0.6) continue;
      if (L.paths.some(p => toLine(px, py, p.pts) < p.w + size * 0.45)) continue;
      if (L.taken.some(t => Math.hypot(t.x - px, t.y - py) < t.r + size * 0.6)) continue;
      if (rocky && fbm(px / 150, py / 150, L.o.seed % 991 + 5) > 0.6 && skip < 0.8) continue;
      if (skip < 0.06) continue;
      trees.push([px, py, size, v, r() * TAU]);
    }
    return trees;
  }

  function forest(ctx, L) {
    sprites ||= canopies();
    const trees = treeSpots(L);
    ctx.save();
    ctx.fillStyle = 'rgba(12,18,8,.42)';
    for (const [x, y, s] of trees) { ctx.beginPath(); ctx.ellipse(x + s * 0.45, y + s * 0.5, s * 0.85, s * 0.72, 0.7, 0, TAU); ctx.fill(); }
    for (const [x, y, s, v, a] of trees.sort((a, b) => a[1] - b[1])) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(a) * 0.5); ctx.drawImage(sprites[v], -s * 1.15, -s * 1.15, s * 2.3, s * 2.3); ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- construções (vistas de cima, sol a noroeste) ---------- */
  function poly(ctx, pts, fill, stroke = 'rgba(30,20,12,.55)') {
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.8; ctx.stroke(); }
  }
  const box = (ctx, x, y, w, h, fill, stroke) => poly(ctx, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, stroke);
  const stick = (ctx, x1, y1, x2, y2, width, color) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  /* sombra projetada: sempre para sudeste, seja qual for o giro do objeto */
  function shadow(ctx, a, w, h, height) {
    ctx.save(); ctx.rotate(-a);
    const c = Math.cos(a), s = Math.sin(a), corners = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [x * c - y * s, x * s + y * c]);
    for (let k = 1; k <= 4; k++) poly(ctx, corners.map(([x, y]) => [x + height * k / 4, y + height * k / 4]), 'rgba(15,12,6,.11)', null);
    ctx.restore();
  }
  function gable(ctx, a, w, h, color, rows, r) {          // telhado de duas águas, cumeeira no eixo x
    const north = Math.cos(a) >= 0 ? 1.18 : 0.78, south = north > 1 ? 0.76 : 1.16;
    const tint = k => `rgb(${color.map(v => Math.round(clamp(v * k, 0, 255)))})`;
    box(ctx, -w / 2, -h / 2, w, h / 2, tint(north)); box(ctx, -w / 2, 0, w, h / 2, tint(south));
    for (let y = -h / 2 + rows; y < h / 2; y += rows) stick(ctx, -w / 2, y, w / 2, y, 0.8, 'rgba(25,15,8,.3)');
    for (let i = 0; i < w * h / 40; i++) box(ctx, -w / 2 + r() * (w - 5), -h / 2 + r() * (h - 3), 2 + r() * 4, rows * 0.7, r() < 0.5 ? 'rgba(20,12,6,.2)' : 'rgba(255,240,210,.12)', null);
    stick(ctx, -w / 2, 0, w / 2, 0, 3, tint(0.6));
  }

  const ART = {
    tent(ctx, it) {
      const color = [[126, 118, 80], [88, 104, 90], [150, 110, 72], [96, 100, 112], [164, 146, 108]][it.tone || 0], w = 52, h = 36;
      for (const [x, y] of [[-w / 2 - 9, -h / 2 - 8], [w / 2 + 9, -h / 2 - 8], [-w / 2 - 9, h / 2 + 8], [w / 2 + 9, h / 2 + 8]]) { stick(ctx, x * 0.66, y * 0.66, x, y, 0.7, 'rgba(230,220,190,.55)'); disc(ctx, x, y, 1.6, '#4a3825'); }
      shadow(ctx, it.a, w, h * 0.8, 13);
      const t = k => `rgb(${color.map(v => Math.round(clamp(v * k, 0, 255)))})`, lit = Math.cos(it.a) >= 0;
      poly(ctx, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 - 5, 0], [-w / 2 + 5, 0]], t(lit ? 1.2 : 0.75));
      poly(ctx, [[-w / 2 + 5, 0], [w / 2 - 5, 0], [w / 2, h / 2], [-w / 2, h / 2]], t(lit ? 0.75 : 1.18));
      poly(ctx, [[-w / 2, -h / 2], [-w / 2 + 5, 0], [-w / 2, h / 2]], t(0.9));
      poly(ctx, [[w / 2, -h / 2], [w / 2, h / 2], [w / 2 - 5, 0]], '#2a2118');               // entrada, virada para a fogueira
      stick(ctx, -w / 2 + 5, 0, w / 2 - 5, 0, 1.6, t(1.35));
      for (const x of [-12, 4]) stick(ctx, x, -h / 2 + 2, x + 3, h / 2 - 2, 0.8, 'rgba(20,14,8,.22)');
    },
    cabin(ctx, it, L, r) {
      shadow(ctx, it.a, 74, 58, 22);
      box(ctx, -37, -29, 74, 58, '#3d2b1c');
      gable(ctx, it.a, 70, 54, [134, 96, 62], 6, r);
      box(ctx, -22, -20, 9, 9, '#77736a'); box(ctx, -20, -18, 5, 5, '#211b14', null);
      box(ctx, 37, -8, 9, 16, '#9b7a50');                                                      // degrau da porta
    },
    house(ctx, it, L, r) {
      const { w, h } = it;
      shadow(ctx, it.a, w, h, 34);
      box(ctx, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, '#8d8576');
      gable(ctx, it.a, w, h, [150, 82, 58], 7, r);
      const hx = w * 0.18, hy = h * 0.08;                                                     // buraco no telhado
      const hole = [[hx, hy], [hx + w * 0.1, hy - 4], [hx + w * 0.19, hy + h * 0.1], [hx + w * 0.14, hy + h * 0.3], [hx + w * 0.02, hy + h * 0.24], [hx - 6, hy + h * 0.14]];
      poly(ctx, hole, '#1d1610');
      for (let x = hx + 4; x < hx + w * 0.16; x += 13) stick(ctx, x, hy + 2, x - 3, hy + h * 0.24, 2.4, '#6b4e33');
      for (const [x, y] of [[-w * 0.34, -h * 0.26], [w * 0.38, -h * 0.2]]) { box(ctx, x + 5, y + 6, 14, 14, 'rgba(15,10,5,.35)', null); box(ctx, x, y, 14, 14, '#8a5a46'); box(ctx, x + 3, y + 3, 8, 8, '#1c140e', null); }
      for (let i = 0; i < 30; i++) disc(ctx, -w / 2 + r() * w * 0.34, h / 2 - r() * h * 0.3, 1 + r() * 4, `rgba(88,112,52,${0.35 + r() * 0.4})`); // musgo
      box(ctx, -w * 0.18, h / 2 + 3, w * 0.36, 17, '#8f6e48');
      for (let x = -w * 0.18 + 6; x < w * 0.18; x += 8) stick(ctx, x, h / 2 + 4, x, h / 2 + 19, 0.8, 'rgba(40,25,12,.5)');
    },
    fire(ctx, it, L, r) {
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 62);
      glow.addColorStop(0, 'rgba(255,170,70,.42)'); glow.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = glow; ctx.fillRect(-62, -62, 124, 124);
      for (let i = 0; i < 60; i++) disc(ctx, (r() - 0.5) * 30, (r() - 0.5) * 30, r() * 2.4, 'rgba(45,38,32,.6)');
      for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; disc(ctx, Math.cos(a) * 14 + 2, Math.sin(a) * 14 + 2, 4.6, 'rgba(20,12,6,.35)'); disc(ctx, Math.cos(a) * 14, Math.sin(a) * 14, 4.2, r() < 0.5 ? '#8e887c' : '#6f6a60'); }
      for (const a of [0.3, 1.9, 4]) stick(ctx, -Math.cos(a) * 10, -Math.sin(a) * 10, Math.cos(a) * 10, Math.sin(a) * 10, 4, '#3a2718');
      for (const [x, y, s, c] of [[0, 0, 7, '#d9521c'], [-1, -2, 4.5, '#f59425'], [1, 0, 2.5, '#ffe083']]) disc(ctx, x, y, s, c);
      for (const a of [-0.9, 1.3, 3.3]) {                                                     // troncos para sentar
        const x = Math.cos(a) * 38, y = Math.sin(a) * 38, dx = -Math.sin(a) * 16, dy = Math.cos(a) * 16;
        stick(ctx, x - dx + 4, y - dy + 4, x + dx + 4, y + dy + 4, 9, 'rgba(15,10,5,.3)');
        stick(ctx, x - dx, y - dy, x + dx, y + dy, 9, '#6e4d30'); stick(ctx, x - dx, y - dy - 2, x + dx, y + dy - 2, 2, '#9a7650');
        disc(ctx, x + dx, y + dy, 4, '#c29c6c');
      }
    },
    farm(ctx, it, L, r) {
      const { w, h } = it;
      box(ctx, -w / 2, -h / 2, w, h, '#6b4c32');
      for (let y = -h / 2 + 8; y < h / 2 - 4; y += 14) {
        stick(ctx, -w / 2 + 5, y + 4, w / 2 - 5, y + 4, 5, 'rgba(35,22,12,.45)'); stick(ctx, -w / 2 + 5, y, w / 2 - 5, y, 5, '#896543');
        for (let x = -w / 2 + 9; x < w / 2 - 6; x += 9 + r() * 4) {
          if (r() < 0.1) continue;
          const green = r() < 0.5 ? '#5f8a34' : '#7ba23f';
          for (let i = 0; i < 4; i++) { ctx.fillStyle = i < 2 ? '#3f6426' : green; ctx.beginPath(); ctx.ellipse(x + (r() - 0.5) * 5, y + (r() - 0.5) * 4, 3.4, 1.8, r() * TAU, 0, TAU); ctx.fill(); }
        }
      }
      for (let x = -w / 2 - 5; x <= w / 2 + 5; x += 14) { disc(ctx, x, -h / 2 - 5, 2.2, '#5a3f28'); disc(ctx, x, h / 2 + 5, 2.2, '#5a3f28'); }
      stick(ctx, -w / 2 - 5, -h / 2 - 5, w / 2 + 5, -h / 2 - 5, 1, '#7d5c3a'); stick(ctx, -w / 2 - 5, h / 2 + 5, w / 2 + 5, h / 2 + 5, 1, '#7d5c3a');
    },
    shed(ctx, it, L, r) {
      shadow(ctx, it.a, 76, 50, 18);
      for (let x = -38; x < 38; x += 6) box(ctx, x, -25, 6, 50, (x / 6) % 2 ? '#8d9390' : '#a5aaa4', null);
      for (let i = 0; i < 26; i++) disc(ctx, -36 + r() * 72, -23 + r() * 46, 1 + r() * 5, `rgba(150,80,40,${0.2 + r() * 0.35})`);
      box(ctx, -38, -25, 76, 50, 'rgba(0,0,0,0)');
      box(ctx, -24, 30, 30, 11, '#7b5a3a'); box(ctx, -18, 32, 9, 5, '#4a4a48'); stick(ctx, -4, 35, 3, 37, 2, '#b9b9b0');
      for (const x of [20, 32]) { ctx.strokeStyle = '#1f1d1b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, 37, 6, 0, TAU); ctx.stroke(); }
    },
    stall(ctx, it) {
      shadow(ctx, it.a, 52, 34, 15);
      for (let i = 0; i < 6; i++) box(ctx, -26 + i * 52 / 6, -17, 52 / 6, 34, i % 2 ? '#d8cba8' : '#9c4b36', null);
      box(ctx, -26, -17, 52, 34, 'rgba(0,0,0,0)');
      box(ctx, -20, 21, 40, 10, '#8a673f');
      ['#c4563a', '#7a9a3c', '#d9b24a', '#8d8d8d', '#b56f3c'].forEach((c, i) => disc(ctx, -15 + i * 7.5, 26, 3, c));
    },
    smoker(ctx) {
      shadow(ctx, 0, 46, 24, 8);
      for (const x of [-23, 23]) { stick(ctx, x, -13, x, 13, 4, '#6b4a2c'); }
      for (const y of [-9, 0, 9]) stick(ctx, -23, y, 23, y, 2, '#8a6640');
      for (let x = -18; x < 19; x += 7) for (const y of [-8, 1, 9]) { ctx.fillStyle = '#8e4a34'; ctx.beginPath(); ctx.ellipse(x, y, 2.2, 4, 0.2, 0, TAU); ctx.fill(); }
      const smoke = ctx.createRadialGradient(4, -12, 2, 10, -20, 30);
      smoke.addColorStop(0, 'rgba(215,212,200,.45)'); smoke.addColorStop(1, 'rgba(215,212,200,0)');
      ctx.fillStyle = smoke; ctx.fillRect(-30, -52, 80, 64);
    },
    baskets(ctx, it, L, r) {
      for (const [x, y] of [[-10, -4], [9, -8], [2, 9]]) {
        disc(ctx, x + 3, y + 3, 9, 'rgba(15,10,5,.3)'); disc(ctx, x, y, 9, '#a67c48'); disc(ctx, x, y, 6.5, '#4a3420');
        for (let i = 0; i < 9; i++) disc(ctx, x + (r() - 0.5) * 9, y + (r() - 0.5) * 9, 2, ['#9b3b3b', '#c98b2d', '#6f8f3a'][Math.floor(r() * 3)]);
      }
    },
    infirmary(ctx, it) {
      shadow(ctx, it.a, 60, 40, 16);
      box(ctx, -30, -20, 60, 20, '#ece7d6'); box(ctx, -30, 0, 60, 20, '#c3bda9');
      stick(ctx, -30, 0, 30, 0, 2, '#f8f4e6');
      box(ctx, -5, -15, 10, 30, '#3f8a52', null); box(ctx, -15, -5, 30, 10, '#3f8a52', null);
    },
    well(ctx) {
      disc(ctx, 6, 6, 20, 'rgba(15,10,5,.3)');
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; disc(ctx, Math.cos(a) * 15, Math.sin(a) * 15, 5.2, i % 2 ? '#9a9486' : '#7d776b'); }
      disc(ctx, 0, 0, 12, '#14211f'); disc(ctx, -3, -3, 4, 'rgba(130,170,170,.35)');
      stick(ctx, -20, 0, 20, 0, 4, '#6e4d30'); stick(ctx, 0, 0, 0, 7, 1, '#c9b98e'); disc(ctx, 0, 9, 4, '#8a673f');
    },
    rain(ctx) {
      shadow(ctx, 0, 48, 34, 10);
      poly(ctx, [[-28, -20], [28, -18], [22, 18], [-24, 20]], '#3f6f8f');
      poly(ctx, [[-28, -20], [28, -18], [0, 0]], '#4f84a6', null); poly(ctx, [[-24, 20], [22, 18], [0, 0]], '#335a75', null);
      disc(ctx, 0, 0, 9, '#2c2a26'); disc(ctx, 0, 0, 6.5, '#6f97a0');
      for (const [x, y] of [[-28, -20], [28, -18], [22, 18], [-24, 20]]) disc(ctx, x, y, 3, '#5a3f28');
    },
    tower(ctx) {
      for (const [x, y] of [[-18, -18], [18, -18], [18, 18], [-18, 18]]) stick(ctx, x, y, x + 34, y + 34, 5, 'rgba(15,10,5,.28)');
      box(ctx, 14, 14, 40, 40, 'rgba(15,10,5,.25)', null);
      box(ctx, -22, -22, 44, 44, '#9a7750');
      for (let x = -16; x < 22; x += 7) stick(ctx, x, -21, x, 21, 0.8, 'rgba(45,28,12,.55)');
      ctx.strokeStyle = '#5c4028'; ctx.lineWidth = 3; ctx.strokeRect(-22, -22, 44, 44);
      for (const [x, y] of [[-22, -22], [22, -22], [22, 22], [-22, 22]]) disc(ctx, x, y, 4, '#4a3220');
      disc(ctx, 2, 3, 6, '#3d4a35'); disc(ctx, 1, 1, 3.5, '#c59a72');
    },
    dock(ctx, it) {
      shadow(ctx, it.a, 70, 20, 6);
      box(ctx, -35, -11, 70, 22, '#8d6d48');
      for (let x = -29; x < 35; x += 7) stick(ctx, x, -10, x + 1, 10, 0.9, 'rgba(40,25,12,.6)');
      for (const x of [-6, 16, 34]) for (const y of [-12, 12]) disc(ctx, x, y, 3, '#4a3220');
    },
    boat(ctx) {
      const hull = (s, fill) => { ctx.beginPath(); ctx.moveTo(24 * s, 0); ctx.quadraticCurveTo(6, -14 * s, -20 * s, -8 * s); ctx.lineTo(-20 * s, 8 * s); ctx.quadraticCurveTo(6, 14 * s, 24 * s, 0); ctx.fillStyle = fill; ctx.fill(); };
      ctx.save(); ctx.translate(4, 5); hull(1, 'rgba(10,20,20,.3)'); ctx.restore();
      hull(1, '#7a4b30'); hull(0.76, '#a98459'); stick(ctx, -6, -8, -6, 8, 3, '#6b4a2c'); stick(ctx, 8, -8, 8, 8, 3, '#6b4a2c'); stick(ctx, -16, 2, 14, -3, 1.6, '#c8ad7e');
    },
    crate(ctx) { shadow(ctx, 0, 15, 15, 5); box(ctx, -8, -8, 15, 15, '#a47f50'); stick(ctx, -7, -7, 6, 6, 1.4, '#6d5030'); stick(ctx, -7, 6, 6, -7, 1.4, '#6d5030'); },
    barrel(ctx) { disc(ctx, 4, 4, 9, 'rgba(15,10,5,.3)'); disc(ctx, 0, 0, 9, '#4b6a7a'); disc(ctx, 0, 0, 6.5, '#5f8292'); disc(ctx, 2, -2, 1.8, '#26343c'); },
    logs(ctx) { shadow(ctx, 0, 26, 16, 6); for (const y of [-6, 0, 6]) { stick(ctx, -12, y, 12, y, 5.5, '#73513a'); disc(ctx, 12, y, 2.8, '#c7a374'); } },
    stump(ctx) { disc(ctx, 3, 3, 8, 'rgba(15,10,5,.28)'); disc(ctx, 0, 0, 8, '#5d432b'); disc(ctx, 0, 0, 6, '#c09a6a'); ctx.strokeStyle = 'rgba(90,60,35,.6)'; ctx.lineWidth = 0.7; for (const s of [2, 4]) { ctx.beginPath(); ctx.arc(0.5, 0, s, 0, TAU); ctx.stroke(); } },
    clothes(ctx, it, L, r) {
      stick(ctx, -28, 0, 28, 0, 0.8, '#d8cfae');
      for (const x of [-28, 28]) disc(ctx, x, 0, 2.6, '#4a3220');
      for (let x = -24; x < 18; x += 14) { const c = ['#8d5a4a', '#d5cbb0', '#4f6473', '#6d7049'][Math.floor(r() * 4)]; box(ctx, x + 4, 5, 10, 11, 'rgba(15,10,5,.22)', null); box(ctx, x, -1, 10, 11, c); }
    }
  };

  function defense(ctx, L) {
    if (!L.defense) return;
    const r = rng(L.o.seed + 29), rx = L.rx * 1.08, ry = L.ry * 1.1;
    const steps = Math.round(Math.PI * (rx + ry) / (L.defense === 'wall' ? 8 : 24));
    let last = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps * TAU, x = L.cx + Math.cos(t) * rx, y = L.cy + Math.sin(t) * ry;
      const open = Math.abs(t - Math.PI) < 0.13 || wetness(L, x, y) > -4 || (L.defense === 'fence' && r() < 0.08);
      if (open) { last = null; continue; }
      if (L.defense === 'wall') {                              // toras fincadas, vistas de cima
        const s = 5.4 + r() * 1.4;
        disc(ctx, x + 8, y + 8, s, 'rgba(15,10,5,.3)'); disc(ctx, x, y, s, '#4f3823'); disc(ctx, x - 0.7, y - 0.7, s * 0.66, r() < 0.5 ? '#a9845a' : '#8f6d47');
      } else {
        if (last) for (const d of [0, 4]) stick(ctx, last[0], last[1] + d, x, y + d, 1.3, d ? '#5f4a32' : '#8c7150');
        disc(ctx, x + 5, y + 5, 3, 'rgba(15,10,5,.3)'); disc(ctx, x, y, 3.4, '#6a4c30');
        last = [x, y];
      }
    }
    if (L.defense === 'wall') for (const y of [-1, 1]) { const gx = L.cx - rx, gy = L.cy + y * ry * 0.135; box(ctx, gx - 9, gy - 9, 18, 18, '#6e5034'); disc(ctx, gx, gy, 4, '#3d2b1b'); }
  }

  function terrain(ctx, map) {
    if (window.Camp3D?.draw(ctx, map)) return;               // 3D quando o navegador tem WebGL
    const L = layout(map), { W, H } = L;
    ground(ctx, L);
    const paint = it => {
      const r = rng(L.o.seed + Math.round(it.x * 7 + it.y * 13));
      ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a); ART[it.type](ctx, it, L, r); ctx.restore();
    };
    const order = ['farm', 'dock', 'boat'];
    L.items.filter(it => order.includes(it.type)).forEach(paint);
    defense(ctx, L);
    if (L.has('traps')) {                                     // laços e estacas ao redor da trilha
      const r = rng(L.o.seed + 41);
      for (let i = 0; i < 9; i++) {
        const t = r() * TAU, x = L.cx + Math.cos(t) * L.rx * 1.19, y = L.cy + Math.sin(t) * L.ry * 1.21;
        if (wetness(L, x, y) > -6) continue;
        for (let k = -1; k <= 1; k++) stick(ctx, x + k * 6 - 4, y + 5, x + k * 6 + 3, y - 6, 2, '#c4a271');
      }
    }
    forest(ctx, L);
    L.items.filter(it => !order.includes(it.type)).sort((a, b) => a.y - b.y).forEach(paint);
    if (L.has('shelter')) {                                   // lonas e toras extras sobre a moradia
      for (const it of L.items.filter(i => i.type === 'tent')) { ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a); poly(ctx, [[-30, -21], [8, -21], [2, 0], [-30, 0]], 'rgba(52,96,120,.8)'); stick(ctx, -28, -19, -2, -3, 3, '#6b4a2c'); ctx.restore(); }
    }

    /* luz de fim de tarde e bordas escurecidas */
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const light = ctx.createLinearGradient(0, 0, W, H);
    light.addColorStop(0, 'rgba(255,224,160,.75)'); light.addColorStop(1, 'rgba(40,60,110,.6)');
    ctx.fillStyle = light; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    const edge = ctx.createRadialGradient(L.cx, L.cy, L.ry, L.cx, L.cy, Math.hypot(W, H) * 0.62);
    edge.addColorStop(0, 'rgba(8,12,6,0)'); edge.addColorStop(1, 'rgba(8,12,6,.55)');
    ctx.fillStyle = edge; ctx.fillRect(0, 0, W, H);
  }

  /* nomes sempre dentro do mapa */
  const labels = map => {
    const W = map.w * S, H = map.h * S;
    return layout(map).labels.map(l => ({ text: l.text, x: clamp(l.x, l.text.length * 5 + 10, W - l.text.length * 5 - 10), y: clamp(l.y, 22, H - 22) }));
  };
  return { terrain, labels, layout, ground, treeSpots, wetness, inClearing, toLine };
})();
