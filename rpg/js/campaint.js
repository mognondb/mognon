'use strict';
/* Pintura do acampamento, vista exatamente de cima: cores de terra, textura, luz do noroeste.
   Sem contornos pretos nem volumes falsos. */
const CampPaint = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const rgb = (c, a = 1) => `rgba(${c.map(v => Math.round(clamp(v, 0, 255))).join(',')},${a})`;
  const fbm = (x, y, s) => Render.kit.noise(x, y, s) * 0.55 + Render.kit.noise(x * 2.3, y * 2.3, s + 1) * 0.3 + Render.kit.noise(x * 5.1, y * 5.1, s + 2) * 0.15;
  const unit = (x, y, s) => fbm(x, y, s) * 0.5 + 0.5;          // fbm vai de -1 a 1; aqui de 0 a 1
  const rng = seed => Render.kit.random(seed, 4, 21);
  const SUN = [9, 12];                                         // para onde a sombra cai

  const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  const trace = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
  const dot = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const oval = (g, x, y, rx, ry, a, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
  const bar = (g, x1, y1, x2, y2, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };

  /* camada borrada: desenha em escala reduzida e amplia uma vez só (muito mais rápido que filtrar traço a traço) */
  function soft(g, L, factor, fn) {
    const c = document.createElement('canvas'); c.width = Math.ceil(L.W / factor); c.height = Math.ceil(L.H / factor);
    const s = c.getContext('2d'); s.scale(1 / factor, 1 / factor); s.lineCap = 'round'; s.lineJoin = 'round';
    fn(s);
    g.save(); g.imageSmoothingQuality = 'high'; g.filter = `blur(${factor}px)`; g.drawImage(c, 0, 0, c.width * factor, c.height * factor); g.restore();
  }

  /* onde se pisa todo dia o capim some: em volta das casas, no terreiro, nas trilhas e no trabalho */
  function wear(L) {
    const k = 6, w = Math.ceil(L.W / k), h = Math.ceil(L.H / k), r = rng(L.o.seed + 31);
    const raw = document.createElement('canvas'); raw.width = w; raw.height = h;
    const a = raw.getContext('2d'); a.scale(1 / k, 1 / k); a.lineCap = 'round'; a.lineJoin = 'round';
    const blot = (x, y, rad, alpha) => { for (let i = 0; i < 5; i++) oval(a, x + r(-rad, rad) * 0.6, y + r(-rad, rad) * 0.6, rad * r(0.45, 0.9), rad * r(0.35, 0.7), r(0, 3), `rgba(0,0,0,${alpha * 0.55})`); };
    blot(L.yard[0], L.yard[1], 175, 0.95);
    for (const it of L.houses) { blot(it.x, it.y, Math.max(it.w, it.h) * 0.72, 0.6); blot(it.x - Math.sin(it.a) * it.h * 0.8, it.y + Math.cos(it.a) * it.h * 0.8, 34, 0.9); }
    for (const it of L.items) if (!['house', 'boat', 'dock', 'trap', 'hive', 'chicken', 'horse'].includes(it.type)) blot(it.x, it.y, it.r + 16, 0.5);
    for (const f of L.fences) blot(f.poly.reduce((s, q) => s + q[0], 0) / f.poly.length, f.poly.reduce((s, q) => s + q[1], 0) / f.poly.length, 90, 0.9);
    a.strokeStyle = 'rgba(0,0,0,.55)';
    for (const p of L.paths) { a.lineWidth = p.w * 2.4; trace(a, p.pts); a.stroke(); }
    const soft = document.createElement('canvas'); soft.width = w; soft.height = h;
    const b = soft.getContext('2d', { willReadFrequently: true }); b.filter = 'blur(2px)'; b.drawImage(raw, 0, 0);
    const data = b.getImageData(0, 0, w, h).data;
    return (x, y) => data[(clamp(Math.floor(y / k), 0, h - 1) * w + clamp(Math.floor(x / k), 0, w - 1)) * 4 + 3] / 255;
  }

  /* ---------- chão e água, ponto a ponto ---------- */
  function ground(g, L, scale) {
    const step = 2, w = Math.ceil(L.W / step), h = Math.ceil(L.H / step), seed = L.o.seed % 991;
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const c2 = canvas.getContext('2d'), image = c2.createImageData(w, h);
    const worn = wear(L), sandy = L.o.place === 'Praia afastada', rocky = L.o.place === 'Serra' || L.o.place === 'Alto de um morro';
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = i * step, y = j * step;
      const n = fbm(x / 46, y / 46, seed), big = fbm(x / 210, y / 210, seed + 5), fine = fbm(x / 7, y / 7, seed + 8) - 0.5;
      let c = mix([72, 82, 48], [118, 116, 68], clamp((big - 0.3) * 2.2, 0, 1));              // capim
      c = mix(c, [140, 126, 82], clamp((n - 0.56) * 4, 0, 1));                                // capim seco
      c = mix(c, [58, 72, 42], clamp((0.42 - n) * 4, 0, 1));                                  // moitas
      const warpX = fbm(x / 26, y / 26, seed + 21) * 30, warpY = fbm(x / 26, y / 26, seed + 22) * 30;
      const use = clamp((worn(x + warpX, y + warpY) - 0.28 + fbm(x / 11, y / 11, seed + 23) * 0.34) * 2.1, 0, 0.94);
      c = mix(c, mix([128, 104, 72], [166, 142, 104], fbm(x / 22, y / 22, seed + 9)), use);                    // terra batida
      if (use > 0.5) c = mix(c, [96, 76, 52], clamp((unit(x / 37, y / 37, seed + 25) - 0.66) * 6, 0, 0.8));      // barro úmido
      if (rocky) c = mix(c, mix([108, 104, 94], [150, 145, 132], fine + 0.5), clamp((fbm(x / 110, y / 110, seed + 12) - 0.58) * 12, 0, 1));
      const wet = CampArt.wetness(L, x, y);
      const band = sandy ? 70 : 24;
      if (wet > -band) {
        const t = clamp((wet + band) / (band * 0.6) + (n - 0.5) * 0.8, 0, 1);
        c = mix(c, mix([166, 148, 110], [196, 178, 136], n), sandy ? t : t * 0.8);
        if (wet > -7) c = mix(c, [112, 96, 68], clamp((wet + 7) / 7, 0, 1));                    // areia molhada
      }
      if (wet > 0) {
        const d = clamp(wet / 110, 0, 1);
        c = mix([104, 116, 92], [34, 62, 66], Math.pow(d, 0.55));
        const ripple = fbm(x / 34 + fbm(x / 60, y / 60, seed + 2) * 2, y / 9, seed + 11) - 0.5;
        c = c.map(v => v + ripple * 20);
        if (wet < 2.5) c = mix(c, [190, 196, 178], 0.45);
      }
      const k = (j * w + i) * 4;
      for (let q = 0; q < 3; q++) image.data[k + q] = clamp(c[q] + fine * (wet > 0 ? 6 : 34), 0, 255);
      image.data[k + 3] = 255;
    }
    c2.putImageData(image, 0, 0);
    g.drawImage(canvas, 0, 0, w * step, h * step);
  }

  function paths(g, L) {
    const r = rng(L.o.seed + 3);
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [grow, color, factor] of [[1.1, 'rgba(134,108,74,.4)', 4], [0.6, 'rgba(160,134,96,.55)', 3], [0.26, 'rgba(182,160,120,.5)', 2]]) {
      soft(g, L, factor, s => {
        for (const p of L.paths) for (let i = 1; i < p.pts.length; i++) {
          const [ax, ay] = p.pts[i - 1], [bx, by] = p.pts[i], len = Math.hypot(bx - ax, by - ay);
          for (let d = 0; d < len; d += 4) {
            const x = ax + (bx - ax) * d / len, y = ay + (by - ay) * d / len, wide = 0.55 + unit(x / 34, y / 34, 61) * 0.95;
            dot(s, x + fbm(x / 19, y / 19, 62) * 7, y + fbm(x / 19, y / 19, 63) * 7, p.w * grow * wide, color);
          }
        }
      });
    }
    for (const p of L.paths) for (let i = 1; i < p.pts.length; i++) {
      const [ax, ay] = p.pts[i - 1], [bx, by] = p.pts[i], len = Math.hypot(bx - ax, by - ay);
      for (let d = 0; d < len; d += 3) dot(g, ax + (bx - ax) * d / len + r(-p.w * 0.6, p.w * 0.6), ay + (by - ay) * d / len + r(-p.w * 0.6, p.w * 0.6), r(0.4, 1.3), r() < 0.5 ? 'rgba(92,72,46,.55)' : 'rgba(200,182,146,.5)');
    }
    g.restore();
  }

  /* capim em tufos, pedrinhas, juncos na margem e reflexos */
  function detail(g, L) {
    const r = rng(L.o.seed + 5);
    const mask = document.createElement('canvas'); mask.width = Math.ceil(L.W / 4); mask.height = Math.ceil(L.H / 4);
    const m = mask.getContext('2d', { willReadFrequently: true }); m.scale(0.25, 0.25); m.lineCap = 'round'; m.strokeStyle = '#000';
    for (const p of L.paths) { m.lineWidth = p.w * 2; trace(m, p.pts); m.stroke(); }
    const data = m.getImageData(0, 0, mask.width, mask.height).data;
    const trodden = (x, y) => data[(Math.floor(y / 4) * mask.width + Math.floor(x / 4)) * 4 + 3] > 0;
    for (let n = 0; n < L.W * L.H / 110; n++) {
      const x = r(0, L.W), y = r(0, L.H), wet = CampArt.wetness(L, x, y);
      if (wet > 5) { if (r() < 0.035) bar(g, x, y, x + r(5, 16), y + r(-1, 1), 1, 'rgba(198,214,200,.22)'); continue; }
      if (wet > -9) { if (r() < 0.22) for (let i = 0; i < 6; i++) bar(g, x + r(-4, 4), y + r(-3, 3), x + r(-7, 7), y - r(4, 11), 1.1, rgb([r(74, 128), r(92, 124), 48])); else if (r() < 0.15) dot(g, x, y, r(1, 3), rgb([r(100, 140), r(96, 130), 100])); continue; }
      if (Math.hypot((x - L.yard[0]) / 1.3, y - L.yard[1]) < 120 || trodden(x, y)) { if (r() < 0.1) dot(g, x, y, r(0.6, 1.8), 'rgba(100,84,60,.6)'); continue; }
      const t = r();
      for (let i = 0; i < 4; i++) bar(g, x + r(-2, 2), y, x + r(-5, 5), y - r(2, 7), 0.9, t < 0.5 ? 'rgba(48,66,28,.5)' : t < 0.82 ? 'rgba(150,152,84,.45)' : 'rgba(186,164,104,.45)');
      if (t > 0.985) dot(g, x, y - 4, 1.4, r() < 0.5 ? 'rgba(222,214,170,.85)' : 'rgba(186,120,150,.8)');
      if (r() < 0.004) { const s = r(3, 7); oval(g, x + 3, y + 3, s, s * 0.75, 0.4, 'rgba(20,22,12,.3)'); oval(g, x, y, s, s * 0.75, 0.4, '#8b877a'); oval(g, x - 1.5, y - 1.5, s * 0.55, s * 0.4, 0.4, '#a8a495'); }
    }
  }

  /* contorno tremido: nada no povoado é traçado com régua */
  function rough(pts, amount, seed) {
    const out = [];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 14));
      for (let k = 0; k < n; k++) {
        const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n;
        out.push([x + fbm(x / 23, y / 23, seed) * amount * 0.7, y + fbm(x / 23, y / 23, seed + 1) * amount * 0.7]);
      }
    });
    return out;
  }

  function plots(g, L) {
    const r = rng(L.o.seed + 7);
    for (const p of L.plots) {
      const edge = rough(p.poly, 26, 71);
      soft(g, L, 4, s => { poly(s, edge); s.fillStyle = '#6a5138'; s.fill(); });
      g.save(); poly(g, edge); g.clip(); g.translate(p.x, p.y); g.rotate(p.a);
      let row = 0;
      for (let y = -p.ry * 1.2; y < p.ry * 1.2; y += 13, row++) {
        const kind = Math.floor((row + p.x) / 2) % 4, bend = x => Math.sin(x / 38 + row) * 3.4 + Math.sin(x / 17 + row * 3) * 1.6;
        g.strokeStyle = 'rgba(48,32,20,.55)'; g.lineWidth = 5; g.beginPath(); for (let x = -p.rx * 1.2; x <= p.rx * 1.2; x += 8) g.lineTo(x, y + 6 + bend(x)); g.stroke();
        for (let x = -p.rx * 1.2; x < p.rx * 1.2; x += r(6, 10)) {
          const s = r(2.6, 5), py = y + bend(x) + r(-1.2, 1.2);
          if (r() < 0.07) continue;
          oval(g, x + 2, py + 2.5, s, s * 0.8, 0, 'rgba(30,20,10,.35)');
          const base = [[86, 112, 50], [112, 132, 58], [72, 100, 58], [150, 134, 66]][kind];
          for (let i = 0; i < 5; i++) oval(g, x + r(-s, s) * 0.7, py + r(-s, s) * 0.7, s * r(0.4, 0.75), s * r(0.25, 0.45), r(0, 3), rgb(mix(base, [190, 196, 118], r(0, 0.45))));
          if (kind === 2 && r() < 0.12) dot(g, x, py, 2.2, '#b9603a');
        }
      }
      g.restore();
      /* cerquinha da horta */
      edge.forEach((a, i) => {
        const b = edge[(i + 1) % edge.length];
        if (r() < 0.82) { bar(g, a[0] + 3, a[1] + 4, b[0] + 3, b[1] + 4, 1.6, 'rgba(20,16,8,.25)'); bar(g, ...a, ...b, r(1, 2.2), '#8a7452'); }
        dot(g, a[0] + r(-1.5, 1.5), a[1] + r(-1.5, 1.5), r(1.8, 3), '#5f4b33');
      });
    }
  }

  function paddocks(g, L) {
    const r = rng(L.o.seed + 9);
    for (const f of L.fences) {
      const edge = rough(f.poly, 22, 73);
      soft(g, L, 6, s => { poly(s, edge); s.fillStyle = 'rgba(128,104,72,.85)'; s.fill(); });
      g.save(); poly(g, edge); g.clip();
      const xs = f.poly.map(p => p[0]), ys = f.poly.map(p => p[1]);
      for (let i = 0; i < 26; i++) oval(g, r(Math.min(...xs), Math.max(...xs)), r(Math.min(...ys), Math.max(...ys)), r(5, 17), r(3, 9), r(0, 3), r() < 0.5 ? 'rgba(78,58,38,.35)' : 'rgba(112,120,62,.3)');
      for (let i = 0; i < 700; i++) { const x = r(Math.min(...xs), Math.max(...xs)), y = r(Math.min(...ys), Math.max(...ys)); bar(g, x, y, x + r(-4, 4), y + r(-3, 3), 1, r() < 0.5 ? 'rgba(80,62,40,.5)' : 'rgba(188,166,112,.45)'); }
      g.restore();
      edge.forEach((a, i) => {
        if (Math.floor(i * f.poly.length / edge.length) === f.gate) return;
        const b = edge[(i + 1) % edge.length];
        bar(g, a[0] + 4, a[1] + 6, b[0] + 4, b[1] + 6, 3, 'rgba(20,16,8,.28)');
        for (const d of [-2.5, 2.5]) bar(g, a[0] + r(-1, 1), a[1] + d + r(-1.5, 1.5), b[0] + r(-1, 1), b[1] + d + r(-1.5, 1.5), r(1.4, 2.6), rgb(mix([108, 86, 58], [160, 136, 98], r())));
        dot(g, a[0], a[1], r(2.6, 4), '#54422c');
      });
    }
  }

  /* muro de troncos fincados, visto de cima: uma fileira de topos irregulares */
  function wall(g, L) {
    if (!L.wall) return;
    const r = rng(L.o.seed + 11), fence = L.wall.kind === 'fence';
    soft(g, L, 3, s => { s.strokeStyle = 'rgba(18,14,8,.42)'; s.lineWidth = fence ? 4 : 13; for (const run of L.wall.runs) { trace(s, run.map(([x, y]) => [x + SUN[0], y + SUN[1]])); s.stroke(); } });
    for (const run of L.wall.runs) {
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      if (L.wall.strong) { g.strokeStyle = '#6d5638'; g.lineWidth = 17; trace(g, run); g.stroke(); }
      if (fence) { g.strokeStyle = '#77644a'; g.lineWidth = 2; trace(g, run); g.stroke(); }
      let carry = 0;
      const gap = fence ? 19 : 7.2;
      for (let i = 1; i < run.length; i++) {
        const [ax, ay] = run[i - 1], [bx, by] = run[i], len = Math.hypot(bx - ax, by - ay);
        for (; carry < len; carry += gap) {
          const x = ax + (bx - ax) * carry / len + r(-2.2, 2.2), y = ay + (by - ay) * carry / len + r(-2.2, 2.2), s = fence ? r(2.6, 3.8) : r(3, 6.2), tone = r();
          if (!fence && r() < 0.055) { const nx = -(by - ay) / len, ny = (bx - ax) / len, side = (x - L.center[0]) * nx + (y - L.center[1]) * ny > 0 ? -1 : 1; bar(g, x, y, x + nx * side * r(13, 21) + r(-4, 4), y + ny * side * r(13, 21) + r(-4, 4), r(3, 4.4), '#6d5639'); }   // escora por dentro
          dot(g, x, y, s + 0.8, '#3f2f1e');
          dot(g, x, y, s, rgb(mix([116, 92, 62], [164, 136, 94], tone)));
          dot(g, x - s * 0.22, y - s * 0.25, s * 0.55, rgb(mix([160, 134, 94], [196, 170, 126], tone)));
          dot(g, x, y, 1, 'rgba(70,50,30,.75)');
        }
        carry -= len;
      }
      for (const [x, y] of [run[0], run.at(-1)]) dot(g, x, y, 6.5, '#4c3a25');
      g.restore();
    }
    const [gx, gy] = L.gate, a = Math.atan2(gy - L.center[1], gx - L.center[0]);
    g.save(); g.translate(gx, gy); g.rotate(a);
    for (const s of [-1, 1]) { bar(g, 0, s * 30, -24, s * 40, 6, '#7a6240'); dot(g, 1, s * 31, 8, '#46351f'); dot(g, -1, s * 31 - 2, 4.5, '#8a7048'); }
    g.restore();
  }

  /* ---------- telhados ---------- */
  function roof(g, it, r, L) {
    const { w, h } = it, x = -w / 2, y = -h / 2;
    const tones = { tile: [[150, 78, 54], [176, 100, 68]], shingle: [[104, 88, 68], [142, 122, 94]], thatch: [[148, 126, 76], [184, 162, 104]], metal: [[122, 126, 122], [158, 160, 150]], flat: [[138, 132, 118], [160, 154, 138]] }[it.roof];
    const along = it.w >= it.h;                                 // cumeeira no lado maior
    if (!along) g.rotate(Math.PI / 2);
    const W = along ? w : h, H = along ? h : w, X = -W / 2, Y = -H / 2;
    const sag = it.brick ? 1.5 : r(-4, 4), j = it.brick ? 1.2 : 3;
    const outline = [[X + r(-j, j), Y + r(-j, j)], [X + W * 0.33, Y + r(-j, j)], [X + W * 0.67, Y + r(-j, j)], [X + W + r(-j, j), Y + r(-j, j)],
      [X + W + r(-j, j) + sag, 0], [X + W + r(-j, j), Y + H + r(-j, j)], [X + W * 0.6, Y + H + r(-j, j)], [X + W * 0.28, Y + H + r(-j, j)], [X + r(-j, j), Y + H + r(-j, j)], [X + r(-j, j) - sag, 0]];
    g.save(); poly(g, outline); g.clip();
    g.fillStyle = rgb(tones[0]); g.fillRect(X - 6, Y - 6, W + 12, H + 12);
    if (it.roof === 'thatch') {
      for (let i = 0; i < W * H / 7; i++) { const px = r(X, X + W - 2), py = r(Y, Y + H), len = r(4, 11); bar(g, px, py, px + r(-1.5, 1.5), clamp(py + (py < 0 ? -len : len), Y - 2, Y + H + 2), 1, rgb(mix(...tones, r(-0.4, 1.4)))); }
    } else if (it.roof === 'metal') {
      for (let u = X; u < X + W; u += 6) { g.fillStyle = rgb(mix(...tones, r())); g.fillRect(u, Y, 4, H); g.fillStyle = 'rgba(30,30,28,.28)'; g.fillRect(u + 4, Y, 1.4, H); }
      for (let i = 0; i < 6; i++) oval(g, r(X, X + W), r(Y, Y + H), r(3, 11), r(2, 6), r(0, 3), rgb([132, 80, 48], r(0.25, 0.6)));
    } else if (it.roof === 'flat') {
      for (let i = 0; i < 200; i++) dot(g, r(X, X + W), r(Y, Y + H), r(0.6, 2.4), rgb(mix(...tones, r(-0.6, 1.6)), 0.6));
      g.strokeStyle = '#a7a08c'; g.lineWidth = 6; g.strokeRect(X + 3, Y + 3, W - 6, H - 6);
    } else {
      const rowH = it.roof === 'tile' ? 6.5 : 8, unit = it.roof === 'tile' ? 6 : 11;
      for (let v = Y, row = 0; v < Y + H; v += rowH, row++) {
        for (let u = X - (row % 2) * unit / 2; u < X + W; u += unit) {
          const from = Math.max(u, X), to = Math.min(u + unit - 0.9, X + W);
          if (to <= from) continue;
          g.fillStyle = rgb(mix(...tones, r(-0.25, 1.15))); g.fillRect(from, v, to - from, Math.min(rowH - 1, Y + H - v));
        }
        g.fillStyle = 'rgba(30,18,10,.35)'; g.fillRect(X, v + rowH - 1.2, W, 1.2);
      }
    }
    if (it.roof !== 'flat') {
      /* a água voltada para o sul fica na sombra; a cumeeira pega luz */
      const lit = g.createLinearGradient(0, Y, 0, Y + H);
      lit.addColorStop(0, 'rgba(255,236,196,.16)'); lit.addColorStop(0.47, 'rgba(255,236,196,.05)'); lit.addColorStop(0.53, 'rgba(14,10,6,.34)'); lit.addColorStop(1, 'rgba(14,10,6,.2)');
      g.fillStyle = lit; g.fillRect(X, Y, W, H);
      g.strokeStyle = rgb(mix(tones[1], [230, 210, 170], 0.3)); g.lineWidth = 3.4; g.beginPath(); g.moveTo(X, 0); g.quadraticCurveTo(0, sag * 1.6, X + W, 0); g.stroke();
    }
    for (let i = 0; i < 9; i++) oval(g, r(X, X + W), r(Y, Y + H), r(5, 20), r(3, 11), r(0, 3), r() < 0.6 ? 'rgba(22,16,8,.13)' : 'rgba(240,226,190,.09)');   // manchas do tempo
    /* idade: remendos e musgo */
    for (let i = 0; i < L.stage + (it.brick ? 1 : 0); i++) if (r() < 0.7) { const pw = r(10, 22), ph = r(7, 14); g.fillStyle = rgb(mix([120, 100, 74], [160, 158, 146], r()), 0.92); g.fillRect(r(X + 3, X + W - pw - 3), r(Y + 3, Y + H - ph - 3), pw, ph); }
    for (let i = 0; i < L.stage * (it.brick ? 90 : 34); i++) { const edge = r() < 0.5 ? Y + r(0, H * 0.22) : Y + H - r(0, H * 0.2); dot(g, X + Math.pow(r(), 1.8) * W, edge, r(0.7, 2.6), rgb([r(80, 110), r(100, 120), 52], r(0.3, 0.75))); }
    g.restore();
    g.strokeStyle = 'rgba(28,18,10,.45)'; g.lineWidth = 1.2; poly(g, outline); g.stroke();
    if (!along) g.rotate(-Math.PI / 2);
    if (it.chimney || it.brick) {
      const cx = w * 0.24, cy = -h * 0.24;
      g.fillStyle = 'rgba(14,10,6,.4)'; g.fillRect(cx + 4, cy + 6, 14, 14);
      g.fillStyle = '#8d5a45'; g.fillRect(cx, cy, 14, 14); g.fillStyle = '#1d140e'; g.fillRect(cx + 4, cy + 4, 6, 6);
      g.save(); g.filter = 'blur(5px)'; for (let i = 1; i < 5; i++) dot(g, cx + 7 + i * 10, cy + 7 - i * 8, 4 + i * 2.6, `rgba(214,210,200,${0.3 - i * 0.055})`); g.restore();
    }
  }
  function house(g, it, r, L) {
    const { w, h } = it;
    if (it.wing) {                                              // puxado encostado numa lateral
      const q = it.wing;
      g.save(); g.translate(q.side * (w / 2 + q.w / 2 - 8), q.y); g.rotate(q.a);
      roof(g, { w: q.w, h: q.h, roof: q.roof }, r, L); g.restore();
    }
    if (it.porch) {
      g.fillStyle = '#8a7150'; g.fillRect(-w * 0.4, h / 2, w * 0.8, 24);
      for (let u = -w * 0.4 + 7; u < w * 0.4; u += 8) bar(g, u, h / 2 + 2, u, h / 2 + 22, 0.9, 'rgba(50,34,18,.6)');
      for (const u of [-w * 0.4, -w * 0.13, w * 0.13, w * 0.4]) dot(g, u, h / 2 + 23, 3.2, '#54402a');
    }
    if (it.brick) {                                             // paredes de tijolo aparecem sob o beiral
      g.fillStyle = '#9a5b43'; g.fillRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 9);
      for (let u = -w / 2 - 3; u < w / 2; u += 9) bar(g, u, h / 2 + 2, u, h / 2 + 6, 1, 'rgba(230,200,170,.55)');
    }
    g.fillStyle = '#2b1d12'; g.fillRect(-9, h / 2 - 1, 18, 7);
    roof(g, it, r, L);
  }

  /* ---------- objetos (todos vistos de cima) ---------- */
  function plank(g, x, y, w, h, color = [138, 112, 78]) {
    g.fillStyle = rgb(color); g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,232,190,.2)'; g.fillRect(x, y, w, Math.min(2, h));
    g.strokeStyle = 'rgba(40,26,14,.6)'; g.lineWidth = 0.9; g.strokeRect(x, y, w, h);
  }
  const log = (g, x, y, len, t = 6) => { plank(g, x - len / 2, y - t / 2, len, t, [120, 92, 60]); oval(g, x + len / 2, y, t * 0.38, t / 2, 0, '#c6a574'); };

  function object(g, it, r, L) {
    const D = {
      house: () => house(g, it, r, L),
      fire: () => {
        const glow = g.createRadialGradient(0, 0, 4, 0, 0, 70); glow.addColorStop(0, 'rgba(255,170,70,.45)'); glow.addColorStop(1, 'rgba(255,170,70,0)'); g.fillStyle = glow; g.fillRect(-70, -70, 140, 140);
        for (let i = 0; i < 12; i++) oval(g, Math.cos(i / 12 * TAU) * 13, Math.sin(i / 12 * TAU) * 13, 4.6, 3.8, i, i % 2 ? '#8e897b' : '#77736a');
        dot(g, 0, 0, 9, '#35251a'); for (let i = 0; i < 16; i++) dot(g, r(-5, 5), r(-5, 5), r(1, 2.8), ['#e8772e', '#f4b344', '#c2451f'][i % 3]);
        for (const a of [0.7, 2.6, 4.6]) { g.save(); g.translate(Math.cos(a) * 34, Math.sin(a) * 34); g.rotate(a + TAU / 4); log(g, 0, 0, 30, 9); g.restore(); }
      },
      well: () => { dot(g, 0, 0, 19, '#6f6a5e'); for (let i = 0; i < 13; i++) oval(g, Math.cos(i / 13 * TAU) * 15, Math.sin(i / 13 * TAU) * 15, 4.6, 3.8, i / 13 * TAU, rgb(mix([128, 122, 110], [176, 170, 154], r()))); dot(g, 0, 0, 10.5, '#152124'); plank(g, -23, -3, 46, 5); dot(g, -21, -1, 4, '#54402a'); dot(g, 21, -1, 4, '#54402a'); dot(g, 3, 8, 4.5, '#7a5c3c'); },
      dock: () => {
        for (let u = -16; u < it.len; u += 8) plank(g, u, -13 + r(-1.5, 1.5), 7, 26, mix([112, 92, 66], [156, 134, 98], r()));
        for (let u = 4; u <= it.len; u += 30) for (const v of [-13, 13]) { dot(g, u, v, 4.2, '#3f3020'); dot(g, u - 1, v - 1, 2.4, '#7d6646'); }
        g.strokeStyle = '#b9a375'; g.lineWidth = 1.4; g.beginPath(); g.arc(it.len - 16, 6, 5, 0, TAU); g.stroke();
      },
      boat: () => {
        const hull = s => { g.beginPath(); g.moveTo(34 * s, 0); g.quadraticCurveTo(14 * s, -17 * s, -26 * s, -11 * s); g.lineTo(-28 * s, 11 * s); g.quadraticCurveTo(14 * s, 17 * s, 34 * s, 0); g.closePath(); };
        hull(1); g.fillStyle = ['#5d6a63', '#70503a', '#8a8069'][Math.floor(r() * 3)]; g.fill(); g.strokeStyle = '#2a1c10'; g.lineWidth = 1.2; g.stroke();
        hull(0.76); g.fillStyle = '#8c7150'; g.fill(); g.fillStyle = 'rgba(20,12,6,.3)'; g.fill();
        for (const u of [-13, 7]) plank(g, u, -10, 6, 20, [164, 138, 100]);
        bar(g, -18, -3, 20, 6, 1.8, '#c2a878'); oval(g, 22, 6.5, 6, 2.6, 0.2, '#c2a878');
        if (r() < 0.6) for (let i = 0; i < 14; i++) oval(g, -22 + r(-3, 5), r(-7, 7), 3.6, 1.3, r(0, 3), '#8b8f7a');
      },
      netrack: () => {
        for (const u of [-32, 0, 32]) dot(g, u, -14, 3.4, '#4a3824');
        bar(g, -33, -14, 33, -14, 3, '#7a6242');
        g.save(); g.beginPath(); g.moveTo(-31, -13); g.lineTo(31, -13); g.lineTo(27, 18); g.quadraticCurveTo(0, 26, -28, 17); g.closePath(); g.fillStyle = 'rgba(62,78,66,.32)'; g.fill(); g.clip();
        for (let u = -70; u < 70; u += 6) { bar(g, u, -14, u + 30, 26, 0.7, 'rgba(216,204,168,.65)'); bar(g, u + 30, -14, u, 26, 0.7, 'rgba(216,204,168,.65)'); }
        g.restore();
        for (let i = 0; i < 9; i++) dot(g, -27 + i * 6.8, 18 + Math.sin(i * 0.4) * 5, 2.8, i % 3 ? '#a98c5c' : '#b0572f');
      },
      fishrack: () => {
        for (const v of [-13, 2, 17]) { bar(g, -30, v, 30, v, 2.6, '#6f5a3c'); dot(g, -31, v, 3.2, '#4a3824'); dot(g, 31, v, 3.2, '#4a3824');
          for (let u = -25; u < 27; u += 6.5) { const c = rgb(mix([150, 140, 120], [196, 150, 96], r())); oval(g, u + 1.5, v + 8, 2.2, 6.4, 0.1, 'rgba(14,10,6,.3)'); oval(g, u, v + 5, 2.2, 6.4, r(-0.12, 0.12), c); bar(g, u - 2, v + 12.5, u + 2, v + 12.5, 1.2, c); } }
      },
      cleaning: () => { plank(g, -20, -12, 40, 24, [150, 126, 90]); for (let i = 0; i < 5; i++) { oval(g, r(-12, 12), r(-7, 7), 7, 2.6, r(-0.5, 0.5), '#98a09a'); } bar(g, 9, -7, 17, 3, 1.6, '#3b3b3b'); oval(g, -26, 12, 9, 9, 0, '#6d5b40'); oval(g, -26, 12, 6, 6, 0, '#8e948a'); },
      horse: () => {
        const coat = [[92, 62, 40], [54, 40, 30], [150, 122, 92], [116, 76, 48], [176, 164, 144]][it.tone % 5];
        oval(g, 6, 9, 17, 8, 0, 'rgba(14,10,6,.33)');
        for (const [u, v] of [[-9, -6], [-9, 6], [8, -6], [8, 6]]) oval(g, u, v, 2.6, 2.6, 0, rgb(mix(coat, [20, 14, 10], 0.5)));
        oval(g, -5, 0, 11, 7.6, 0, rgb(coat)); oval(g, 6, 0, 9, 6.6, 0, rgb(coat)); oval(g, -2, -2.4, 10, 3, 0, rgb(mix(coat, [235, 215, 180], 0.28)));
        oval(g, 15, 0, 6.5, 3.8, 0, rgb(coat)); oval(g, 21, 0, 5.6, 3.2, 0, rgb(mix(coat, [30, 20, 14], 0.18)));
        for (const v of [-2.8, 2.8]) oval(g, 17, v, 2.2, 1.1, 0, rgb(coat));
        bar(g, 8, 0, 18, 0, 2.6, rgb(mix(coat, [12, 8, 6], 0.65))); bar(g, -15, 0, -22, 2, 3.6, rgb(mix(coat, [12, 8, 6], 0.6)));
      },
      stable: () => { plank(g, -36, -20, 72, 40, [112, 94, 68]); for (let v = -18; v < 20; v += 6) bar(g, -35, v, 35, v + r(-1, 1), 1, 'rgba(46,32,18,.6)'); for (let i = 0; i < 30; i++) dot(g, r(-36, 36), r(-20, -12), r(1, 2.4), 'rgba(92,110,56,.6)'); },
      trough: () => { plank(g, -20, -7, 40, 14); g.fillStyle = '#4c6266'; g.fillRect(-16, -4, 32, 8); },
      hay: () => { for (let i = 0; i < 130; i++) { const a = r(0, TAU), d = Math.sqrt(r()) * 17; bar(g, Math.cos(a) * d, Math.sin(a) * d * 0.8, Math.cos(a) * d + r(-6, 6), Math.sin(a) * d * 0.8 + r(-4, 4), 1.1, rgb(mix([150, 118, 56], [218, 190, 110], r()))); } },
      woodpile: () => { for (let v = -10; v <= 10; v += 6.6) log(g, r(-2, 2), v, 28, 6); },
      logpile: () => { for (let v = -16; v <= 16; v += 8) log(g, r(-3, 3), v, 52, 7.5); plank(g, -22, -20, 4, 40, [90, 72, 50]); plank(g, 18, -20, 4, 40, [90, 72, 50]); },
      barrel: () => { dot(g, 0, 0, 8.5, '#6b4c30'); dot(g, -1, -1, 6.4, '#9a7750'); g.strokeStyle = '#3c3a36'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 6.6, 0, TAU); g.stroke(); bar(g, -5, 0, 5, 0, 0.8, 'rgba(50,34,18,.6)'); },
      crate: () => { plank(g, -8, -8, 16, 16, [150, 124, 86]); bar(g, -7, -7, 7, 7, 1.6, '#6d563a'); },
      bench: () => { plank(g, -15, -4, 30, 8); },
      stump: () => {
        const s = r(3.5, 7.5), ragged = k => Array.from({ length: 9 }, (_, i) => { const d = s * k * r(0.7, 1.25); return [Math.cos(i / 9 * TAU) * d, Math.sin(i / 9 * TAU) * d]; });
        for (let i = 0; i < 3; i++) bar(g, 0, 0, r(-s * 2, s * 2), r(-s * 2, s * 2), 1.6, '#54422c');   // raízes
        poly(g, ragged(1.25)); g.fillStyle = '#54422c'; g.fill();
        poly(g, ragged(0.85)); g.fillStyle = rgb(mix([122, 100, 68], [164, 138, 96], r())); g.fill();
        bar(g, -s * 0.5, r(-2, 2), s * 0.4, r(-2, 2), 0.8, 'rgba(60,44,26,.7)');
      },
      clothes: () => { dot(g, -26, 0, 3.2, '#4a3824'); dot(g, 26, 0, 3.2, '#4a3824'); bar(g, -26, 0, 26, 0, 1, '#cbbd96'); for (let u = -22; u < 16; u += r(10, 15)) { g.fillStyle = rgb([[150, 92, 74], [198, 188, 162], [92, 108, 120], [124, 122, 82]][Math.floor(r() * 4)]); g.fillRect(u, 0, r(8, 12), r(8, 15)); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(u, 0, 8, 2.5); } },
      chicken: () => { const c = r() < 0.5 ? '#d8d0b8' : r() < 0.5 ? '#9a5c34' : '#4c4038'; oval(g, 2, 3, 4.6, 3.2, 0, 'rgba(14,10,6,.3)'); oval(g, 0, 0, 4.6, 3.3, 0, c); dot(g, 4.2, 0, 2.2, c); dot(g, 6.4, 0, 0.9, '#d6932e'); dot(g, 4.4, -0.4, 0.9, '#a8321f'); },
      smoker: () => { plank(g, -22, -17, 44, 34, [96, 76, 54]); for (let u = -20; u < 22; u += 6) bar(g, u, -16, u, 16, 1, 'rgba(30,20,10,.6)'); dot(g, 9, -5, 6, '#221a14'); g.save(); g.filter = 'blur(6px)'; for (let i = 0; i < 6; i++) dot(g, 11 + i * 11, -8 - i * 9, 5 + i * 3, `rgba(216,212,202,${0.45 - i * 0.065})`); g.restore(); },
      meatrack: () => { for (const v of [-10, 8]) { bar(g, -27, v, 27, v, 2.6, '#6f5a3c'); dot(g, -28, v, 3.4, '#4a3824'); dot(g, 28, v, 3.4, '#4a3824'); for (let u = -20; u < 22; u += 10) oval(g, u, v + 6, 3.4, 7, r(-0.15, 0.15), rgb(mix([112, 46, 34], [156, 82, 56], r()))); } },
      hide: () => {
        for (const [u, v] of [[-23, -19], [23, -19], [23, 19], [-23, 19]]) dot(g, u, v, 3, '#4a3824');
        g.strokeStyle = '#7a6242'; g.lineWidth = 2.4; g.strokeRect(-23, -19, 46, 38);
        const pts = [[-14, -13], [-4, -10], [2, -15], [8, -10], [16, -12], [11, 0], [15, 13], [5, 9], [-1, 15], [-7, 9], [-16, 12], [-11, -1]];
        for (const [u, v] of pts) bar(g, u, v, u * 1.5, v * 1.4, 0.7, '#c2b08a');
        poly(g, pts); g.fillStyle = ['#8f6644', '#b59a74', '#6d4c33'][it.tone % 3]; g.fill(); oval(g, -1, 0, 7, 9, 0.2, 'rgba(255,236,200,.15)');
      },
      drying: () => { plank(g, -33, -21, 66, 42, [128, 104, 72]); for (let u = -29; u < 30; u += 7) bar(g, u, -20, u, 20, 0.7, 'rgba(50,34,18,.5)'); for (let i = 0; i < 110; i++) { const zone = Math.floor(r() * 3); oval(g, -22 + zone * 22 + r(-9, 9), r(-16, 16), r(1.4, 3), r(1, 2), r(0, 3), rgb(mix([[126, 58, 42], [166, 128, 54], [86, 104, 54]][zone], [210, 180, 120], r(0, 0.3)))); } },
      hive: () => { plank(g, -9, -9, 18, 18, [176, 160, 122]); plank(g, -6, -6, 12, 12, [196, 182, 146]); for (let i = 0; i < 6; i++) dot(g, r(-17, 17), r(-17, 17), 0.9, '#2e2414'); },
      stall: () => { for (let u = -28; u < 28; u += 9.4) plank(g, u, -20, 9.4, 30, [[[148, 78, 58], [196, 184, 154]], [[92, 112, 104], [196, 184, 154]], [[150, 122, 66], [120, 96, 66]]][it.tone % 3][Math.round((u + 28) / 9.4) % 2]); plank(g, -26, 14, 52, 14); for (let i = 0; i < 22; i++) dot(g, r(-22, 22), r(17, 25), r(1.6, 3), ['#a8552f', '#8a9444', '#c79a40', '#6d3f52'][i % 4]); },
      forge: () => { plank(g, -44, -28, 62, 52, [108, 100, 88]); for (let u = -42; u < 18; u += 6) bar(g, u, -27, u, 23, 1.2, 'rgba(40,38,34,.45)'); dot(g, 31, -12, 11, '#5b554c'); dot(g, 31, -12, 6, '#d8692a'); oval(g, 32, 12, 9, 4, 0.2, '#3a3a3c'); for (let i = 0; i < 9; i++) bar(g, r(20, 44), r(18, 30), r(20, 44), r(18, 30), 2, '#6e6258'); },
      scrap: () => { for (let i = 0; i < 40; i++) { g.save(); g.translate(r(-28, 28), r(-20, 20)); g.rotate(r(0, TAU)); plank(g, -r(3, 11), -r(1.5, 4), r(8, 20), r(3, 7), [[134, 86, 58], [112, 116, 114], [82, 104, 112], [152, 150, 138]][Math.floor(r() * 4)]); g.restore(); } g.strokeStyle = '#26221d'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(r(-24, 24), r(-18, 18), 7, 0, TAU); g.stroke(); } },
      generator: () => { plank(g, -18, -11, 34, 22, [156, 122, 52]); dot(g, -8, 0, 6, '#3b3c3d'); plank(g, 2, -7, 11, 14, [70, 72, 74]); for (const v of [-9, 8]) { dot(g, 25, v, 7.5, '#5c6a3c'); dot(g, 24, v - 1, 4, '#7d8c54'); } bar(g, 16, 0, 22, 6, 1.6, '#1c1c1c'); },
      solar: () => { for (const u of [-28, 3]) { g.fillStyle = '#26333f'; g.fillRect(u, -20, 26, 40); g.strokeStyle = '#8b949a'; g.lineWidth = 1; g.strokeRect(u, -20, 26, 40); for (let v = -10; v < 20; v += 10) bar(g, u, v, u + 26, v, 0.6, '#5d6b78'); bar(g, u + 13, -20, u + 13, 20, 0.6, '#5d6b78'); } },
      windmill: () => { bar(g, -16, -16, 16, 16, 3, '#5f4b32'); bar(g, -16, 16, 16, -16, 3, '#5f4b32'); for (let i = 0; i < 6; i++) { g.save(); g.rotate(i / 6 * TAU); plank(g, 6, -5, 22, 9, [168, 164, 150]); g.restore(); } dot(g, 0, 0, 5, '#3b3c3d'); },
      rain: () => { poly(g, [[-30, -21], [30, -19], [23, 20], [-25, 21]]); g.fillStyle = '#7d8a82'; g.fill(); for (const [u, v] of [[-30, -21], [30, -19], [23, 20], [-25, 21]]) { bar(g, u, v, 0, 2, 1.2, 'rgba(30,34,30,.5)'); dot(g, u, v, 3.4, '#4a3824'); } dot(g, 0, 2, 10, '#5d4830'); dot(g, 0, 2, 7, '#4d6670'); },
      infirmary: () => { plank(g, -44, -30, 88, 60, [188, 180, 158]); bar(g, -44, 0, 44, 0, 3, '#e0d8c0'); g.fillStyle = 'rgba(14,10,6,.22)'; g.fillRect(-44, 1, 88, 29); g.fillStyle = '#8c3f34'; g.fillRect(-5, -23, 10, 24); g.fillRect(-12, -16, 24, 10); },
      tower: () => { for (const [u, v] of [[-22, -22], [22, -22], [22, 22], [-22, 22]]) dot(g, u, v, 5.5, '#3f3020'); for (let u = -20; u < 20; u += 8) plank(g, u, -20, 8, 40, mix([120, 98, 68], [158, 134, 96], r())); g.strokeStyle = '#54402a'; g.lineWidth = 4; g.strokeRect(-21, -21, 42, 42); },
      trap: () => { g.strokeStyle = '#8c7650'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.stroke(); bar(g, -8, -8, 8, 8, 1, '#5f4b32'); dot(g, 0, 0, 2, '#3a2c1c'); },
      pumps: () => { g.fillStyle = 'rgba(150,146,132,.85)'; g.fillRect(-58, -24, 116, 50); for (const u of [-24, 24]) { plank(g, u - 8, -15, 16, 32, [132, 66, 52]); dot(g, u, -6, 4, '#c9c2ac'); } },
      car: () => { const len = it.long ? 108 : 74; g.save(); for (const u of [-len / 2 + 16, len / 2 - 16]) for (const v of [-19, 19]) { g.fillStyle = '#1d1b18'; g.fillRect(u - 8, v - 4, 16, 8); } plank(g, -len / 2, -18, len, 36, [92, 104, 82]); plank(g, len / 2 - 34, -15, 18, 30, [118, 128, 108]); g.fillStyle = '#39474c'; g.fillRect(len / 2 - 16, -14, 6, 28); if (it.long) for (let u = -len / 2 + 6; u < 4; u += 9) plank(g, u, -14, 8, 28, [126, 110, 78]); g.restore(); },
      moto: () => { bar(g, -18, 0, 18, 0, 6, '#22201c'); plank(g, -9, -5, 18, 10, [116, 62, 46]); bar(g, 11, -11, 11, 11, 2.4, '#3b3b3b'); }
    };
    D[it.type]?.();
  }

  /* sombra: a silhueta do objeto deslocada e borrada */
  function shadows(g, L) {
    const size = { house: null, well: [19, 19], barrel: [8, 8], crate: [8, 8], woodpile: [15, 13], logpile: [27, 20], stump: [7, 7], tower: [26, 26], stable: [36, 20], stall: [28, 22], car: [40, 20], generator: [22, 12], forge: [40, 28], netrack: [32, 8], infirmary: [44, 30], boat: [30, 12], hive: [9, 9] };
    soft(g, L, 3, g => {
    g.fillStyle = 'rgba(16,12,6,.42)';
    for (const it of L.items) {
      g.save();
      const tall = it.type === 'house' ? (it.brick ? 1.9 : 1.4) : it.type === 'tower' ? 3 : 0.8;
      g.translate(it.x + SUN[0] * tall, it.y + SUN[1] * tall); g.rotate(it.a || 0);
      if (it.type === 'house') { g.fillRect(-it.w / 2, -it.h / 2, it.w, it.h + (it.porch ? 16 : 0)); if (it.wing) g.fillRect(it.wing.side * (it.w / 2 + it.wing.w / 2 - 8) - it.wing.w / 2, it.wing.y - it.wing.h / 2, it.wing.w, it.wing.h); }
      else if (size[it.type]) g.fillRect(-size[it.type][0], -size[it.type][1], size[it.type][0] * 2, size[it.type][1] * 2);
      g.restore();
    }
    });
  }

  /* ---------- árvores ---------- */
  let sprites = null;
  function treeSprites() {
    if (sprites) return sprites;
    const r = rng(77);
    const tones = [[[34, 50, 28], [112, 128, 62]], [[42, 56, 30], [132, 136, 66]], [[28, 46, 34], [86, 112, 70]], [[46, 52, 28], [142, 126, 60]], [[36, 54, 30], [104, 134, 68]], [[24, 40, 30], [70, 98, 62]]];
    sprites = Array.from({ length: 18 }, (_, n) => {
      const [dark, light] = tones[n % 6];
      const c = document.createElement('canvas'); c.width = c.height = 160;
      const g = c.getContext('2d'); g.translate(80, 80);
      const clumps = Array.from({ length: 9 + Math.floor(r(0, 8)) }, (_, i) => { const a = i * 2.4 + r(-0.8, 0.8), d = i < 2 ? r(0, 12) : r(16, 52); return [Math.cos(a) * d * r(0.75, 1.1), Math.sin(a) * d * r(0.75, 1.1), i < 2 ? r(24, 34) : r(11, 25)]; });
      for (const [x, y, s] of clumps) for (let i = 0; i < 22; i++) { const a = r(0, TAU); oval(g, x + Math.cos(a) * s * 0.85, y + Math.sin(a) * s * 0.85, r(3, 6), r(2, 3.5), a, rgb(dark)); }
      for (const [x, y, s] of clumps) dot(g, x, y, s * 0.82, rgb(dark));
      for (const [x, y, s] of clumps) for (let i = 0; i < s * 8; i++) {
        const a = r(0, TAU), d = Math.sqrt(r()) * s * 1.06, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
        const lit = clamp(0.5 - ((px - x) + (py - y)) / (s * 2.2) - (px + py) / 190 + r(-0.25, 0.25), 0, 1);
        oval(g, px, py, r(2.2, n % 6 === 5 ? 3 : 4.4), r(1.2, 2.4), r(0, 3), rgb(mix(dark, light, lit)));
      }
      for (let i = 0; i < 4; i++) { g.globalCompositeOperation = 'destination-out'; dot(g, r(-34, 34), r(-34, 34), r(2, 5), 'rgba(0,0,0,.7)'); g.globalCompositeOperation = 'source-over'; }   // falhas na copa
      return c;
    });
    return sprites;
  }
  function treeSpots(L) {
    const r = rng(L.o.seed + 17), trees = [], gap = L.hunt ? 31 : 34, seed = L.o.seed % 887;
    for (let y = -20; y < L.H + 40; y += gap) for (let x = -20; x < L.W + 40; x += gap) {
      const px = x + r(-18, 18), py = y + r(-18, 18), size = r() < 0.12 ? r(46, 62) : r(17, 45), kind = Math.floor(r() * 18), keep = r();
      const dense = fbm(px / 260, py / 260, seed);             // clareiras naturais
      if (dense < (L.hunt ? 0.2 : L.farm ? 0.36 : 0.27) && keep < 0.88) continue;
      if (CampArt.wetness(L, px, py) > -size * 0.85) continue;
      if (CampArt.inside([px, py], L.ring)) continue;
      const rim = Math.min(...L.ring.map(q => Math.hypot(q[0] - px, q[1] - py)));
      if (rim < size * 0.9 + (keep < 0.75 ? (L.hunt ? 14 : 50) : 8)) continue;      // cortaram a mata perto do muro
      if (L.paths.some(p => CampArt.toLine(px, py, p.pts) < p.w + size * 0.55)) continue;
      if (L.items.some(it => Math.hypot(it.x - px, it.y - py) < it.r + size * 0.8)) continue;
      trees.push([px, py, size, kind]);
    }
    return trees.sort((a, b) => a[1] - b[1]);
  }
  function forest(g, L) {
    const r = rng(L.o.seed + 19), trees = treeSpots(L), art = treeSprites();
    soft(g, L, 6, c => { for (const [x, y, s] of trees) dot(c, x + s * 0.34, y + s * 0.42, s * 0.92, 'rgba(14,18,8,.45)'); });
    /* tocos onde a mata foi derrubada */
    for (let i = 0; i < 26; i++) {
      const q = L.ring[Math.floor(r() * L.ring.length)], a = Math.atan2(q[1] - L.center[1], q[0] - L.center[0]), d = r(16, 70);
      const x = q[0] + Math.cos(a) * d + r(-14, 14), y = q[1] + Math.sin(a) * d + r(-14, 14);
      if (CampArt.wetness(L, x, y) < -14 && !L.paths.some(p => CampArt.toLine(x, y, p.pts) < p.w + 6)) { g.save(); g.translate(x, y); object(g, { type: 'stump' }, r, L); g.restore(); }
    }
    for (const [x, y, s, kind] of trees) { g.save(); g.translate(x, y); g.rotate(r(-0.5, 0.5)); g.scale(r(0.85, 1.15), r(0.85, 1.15)); g.drawImage(art[kind], -s * 1.15, -s * 1.15, s * 2.3, s * 2.3); g.restore(); }
  }

  /* o mato retoma cada canto: ao pé das casas e do muro, na beira da mata, com bananeiras no quintal e pedras na margem */
  function flora(g, L) {
    const r = rng(L.o.seed + 41), art = treeSprites();
    const clear = (x, y, gap) => CampArt.wetness(L, x, y) < -10 && !L.paths.some(p => CampArt.toLine(x, y, p.pts) < p.w + gap)
      && !L.houses.some(h => { const c = Math.cos(h.a), s = Math.sin(h.a), u = (x - h.x) * c + (y - h.y) * s, v = -(x - h.x) * s + (y - h.y) * c; return Math.abs(u) < h.w / 2 + 4 && Math.abs(v) < h.h / 2 + 4; })
      && !L.items.some(i => i.type !== 'house' && Math.hypot(i.x - x, i.y - y) < i.r + gap * 0.6)
      && !L.plots.some(p => CampArt.inside([x, y], p.poly)) && !L.fences.some(f => CampArt.inside([x, y], f.poly));
    const tuft = (x, y, s) => { oval(g, x + s * 0.3, y + s * 0.45, s, s * 0.7, 0.4, 'rgba(14,18,8,.3)'); for (let i = 0; i < s * 2.6; i++) { const a = r(0, TAU), d = Math.sqrt(r()) * s; oval(g, x + Math.cos(a) * d, y + Math.sin(a) * d, r(1.6, 3.4), r(0.9, 1.8), a, rgb(mix([52, 72, 34], [132, 142, 72], clamp(r() - Math.sin(a) * 0.3, 0, 1)))); } };
    const banana = (x, y) => {
      oval(g, x + 9, y + 12, 24, 19, 0.4, 'rgba(14,18,8,.3)');
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + r(-0.7, 0.7), len = r(11, 26), tx = x + Math.cos(a) * len * 0.55, ty = y + Math.sin(a) * len * 0.55;
        oval(g, tx, ty, len * 0.55, r(4, 6.5), a, rgb(mix([52, 78, 36], [112, 128, 62], r())));
        bar(g, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 0.8, 'rgba(170,178,108,.4)');
        if (r() < 0.25) oval(g, x + Math.cos(a) * len, y + Math.sin(a) * len, 5, 2.5, a, '#8a7a42');   // ponta seca
      }
      dot(g, x, y, 3, '#5b6b30');
    };
    for (const h of L.houses) {
      for (let i = 0; i < 26; i++) {
        const side = Math.floor(r(0, 4)), u = side < 2 ? r(-0.55, 0.55) * h.w : (side === 2 ? -1 : 1) * (h.w / 2 + r(3, 12)), v = side < 2 ? (side ? 1 : -1) * (h.h / 2 + r(3, 12)) : r(-0.55, 0.55) * h.h;
        const x = h.x + u * Math.cos(h.a) - v * Math.sin(h.a), y = h.y + u * Math.sin(h.a) + v * Math.cos(h.a);
        if (clear(x, y, 5)) tuft(x, y, r(3, 7));
      }
      for (let i = 0; i < 5; i++) {
        const a = r(0, TAU), d = Math.max(h.w, h.h) / 2 + r(22, 42), x = h.x + Math.cos(a) * d, y = h.y + Math.sin(a) * d;
        if (r() < 0.45 && clear(x, y, 18)) { banana(x, y); if (clear(x + 22, y + 8, 14)) banana(x + 22, y + 8); break; }
      }
    }
    for (const run of L.wall?.runs || []) for (let i = 0; i < run.length; i += 2) {
      const [x, y] = run[i], a = Math.atan2(y - L.center[1], x - L.center[0]), d = r() < 0.75 ? r(8, 24) : r(-20, -8);
      if (r() < 0.55 && clear(x + Math.cos(a) * d, y + Math.sin(a) * d, 8)) tuft(x + Math.cos(a) * d, y + Math.sin(a) * d, r(3, 10));
    }
    for (let i = 0; i < 9000; i++) {                             // moitas em manchas pela clareira e pela mata
      const x = r(0, L.W), y = r(0, L.H);
      if (unit(x / 90, y / 90, L.o.seed % 613) < 0.55) continue;
      if (CampArt.inside([x, y], L.ring) || !clear(x, y, 14)) continue;          // dentro do muro o mato é capinado
      tuft(x, y, r(3, 9));
    }
    for (let i = 0; i < 5; i++) {                                // árvores de sombra que ficaram dentro do povoado
      const x = L.center[0] + r(-320, 320), y = L.center[1] + r(-260, 260), s = r(20, 31);
      if (!CampArt.inside([x, y], L.ring) || !clear(x, y, s + 6)) continue;
      soft(g, L, 6, c => dot(c, x + s * 0.4, y + s * 0.5, s, 'rgba(14,18,8,.45)'));
      g.drawImage(art[Math.floor(r(0, 18))], x - s * 1.15, y - s * 1.15, s * 2.3, s * 2.3);
    }
    /* margem: pedras em grupos e juncos */
    for (let y = 0; y < L.H; y += 9) for (let x = 0; x < L.W; x += 9) {
      const px = x + r(-4, 4), py = y + r(-4, 4), wet = CampArt.wetness(L, px, py);
      if (wet < -14 || wet > 12 || L.items.some(i => ['dock', 'boat'].includes(i.type) && Math.hypot(i.x - px, i.y - py) < (i.len || 40) + 14) || L.paths.some(p => CampArt.toLine(px, py, p.pts) < p.w + 6)) continue;
      const patch = unit(px / 75, py / 75, L.o.seed % 419);
      if (patch > 0.6 && r() < 0.5) { const s = r(2, r() < 0.12 ? 13 : 7); oval(g, px + 2.5, py + 3.5, s, s * 0.75, 0.5, 'rgba(10,14,10,.35)'); const a = r(0, 3); oval(g, px, py, s, s * r(0.6, 0.9), a, rgb(mix([94, 92, 82], [146, 140, 124], r()))); oval(g, px - s * 0.25, py - s * 0.3, s * 0.5, s * 0.35, a, 'rgba(220,214,192,.3)'); }
      else if (patch < 0.42 && r() < 0.4) for (let i = 0; i < 9; i++) { const bx = px + r(-6, 6), by = py + r(-4, 4); bar(g, bx, by, bx + r(-4, 4), by - r(6, 15), 1.1, rgb(mix([86, 98, 44], [168, 156, 92], r()))); }
    }
  }

  /* ---------- quadro completo ---------- */
  const cache = new Map();
  function paint(map) {
    const L = CampArt.layout(map), scale = Math.min(2, Math.sqrt(5e6 / (L.W * L.H)));
    const canvas = document.createElement('canvas'); canvas.width = Math.round(L.W * scale); canvas.height = Math.round(L.H * scale);
    const g = canvas.getContext('2d'); g.scale(scale, scale);
    const r = rng(L.o.seed);
    ground(g, L, scale);
    paths(g, L);
    detail(g, L);
    plots(g, L);
    paddocks(g, L);
    shadows(g, L);
    const flat = ['dock', 'boat'], late = ['tower'];
    const draw = it => { g.save(); g.translate(it.x, it.y); g.rotate(it.a || 0); object(g, it, rng(L.o.seed + Math.round(it.x * 7 + it.y * 13)), L); g.restore(); };
    for (const it of L.items) if (flat.includes(it.type)) draw(it);
    for (const it of L.items.filter(it => !flat.includes(it.type) && !late.includes(it.type) && it.type !== 'house')) draw(it);
    for (const it of L.houses) draw(it);
    wall(g, L);
    flora(g, L);
    for (const it of L.items) if (late.includes(it.type)) draw(it);
    forest(g, L);
    /* luz quente, borda escurecida e grão de tinta */
    const light = g.createLinearGradient(0, 0, L.W, L.H);
    light.addColorStop(0, 'rgba(255,214,150,.13)'); light.addColorStop(1, 'rgba(40,52,70,.14)');
    g.fillStyle = light; g.fillRect(0, 0, L.W, L.H);
    const vignette = g.createRadialGradient(L.W / 2, L.H / 2, Math.min(L.W, L.H) * 0.4, L.W / 2, L.H / 2, Math.hypot(L.W, L.H) * 0.58);
    vignette.addColorStop(0, 'rgba(10,8,4,0)'); vignette.addColorStop(1, 'rgba(10,8,4,.42)');
    g.fillStyle = vignette; g.fillRect(0, 0, L.W, L.H);
    for (let i = 0; i < L.W * L.H / 14; i++) { g.fillStyle = r() < 0.55 ? 'rgba(14,10,4,.13)' : 'rgba(255,246,220,.08)'; g.fillRect(r(0, L.W), r(0, L.H), r(0.6, 2.2), r(0.6, 1.6)); }
    return { canvas, L };
  }

  function draw(ctx, map) {
    const key = JSON.stringify([map.w, map.h, map.scene]);
    if (!cache.has(key)) {
      if (cache.size > 2) cache.delete(cache.keys().next().value);
      cache.set(key, paint(map));
    }
    const { canvas, L } = cache.get(key);
    ctx.drawImage(canvas, 0, 0, L.W, L.H);
  }

  return { draw };
})();
