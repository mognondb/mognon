'use strict';
/* Geometria e desenho no estilo "feito à mão": pergaminho, nanquim e aquarela.
   Toda irregularidade é calculada a partir da posição, então o traço não muda entre redesenhos. */
const Render = (() => {
  const S = 32;                       // tamanho base de uma célula
  const HW = S, HH = S * 2 / Math.sqrt(3), ROW = HH * 0.75;
  const INK = '#3a2a1c', PAPER = '#e9dcb9';
  const FONT = '"IM Fell English", Georgia, serif';

  /* ---------- geometria ---------- */
  function center(map, col, row) {
    if (map.type === 'local') return [col * S + S / 2, row * S + S / 2];
    return [col * HW + HW / 2 + (row & 1 ? HW / 2 : 0), row * ROW + HH / 2];
  }
  function size(map) {
    if (map.type === 'local') return [map.w * S, map.h * S];
    return [map.w * HW + HW / 2, (map.h - 1) * ROW + HH];
  }
  /* Célula sob um ponto (coordenadas do mapa), ou null. */
  function cellAt(map, x, y) {
    let best = null;
    if (map.type === 'local') best = [Math.floor(x / S), Math.floor(y / S)];
    else {
      const guess = Math.round((y - HH / 2) / ROW);
      let min = Infinity;
      for (let r = guess - 1; r <= guess + 1; r++) {
        const c = Math.round((x - HW / 2 - (r & 1 ? HW / 2 : 0)) / HW);
        const [cx, cy] = center(map, c, r), d = (cx - x) ** 2 + (cy - y) ** 2;
        if (d < min) { min = d; best = [c, r]; }
      }
    }
    const [c, r] = best;
    return c >= 0 && r >= 0 && c < map.w && r < map.h ? best : null;
  }
  function neighbors(map, c, r) {
    if (map.type === 'local') return [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]];
    const s = r & 1 ? 0 : -1;
    return [[c - 1, r], [c + 1, r], [c + s, r - 1], [c + s + 1, r - 1], [c + s, r + 1], [c + s + 1, r + 1]];
  }

  /* ---------- acaso determinístico ---------- */
  function hash(a, b = 0, c = 0) {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function random(a, b, c) {
    let n = 0;
    return (min = 0, max = 1) => min + (max - min) * hash(a * 7919 + ++n, b, c);
  }

  /* ---------- contornos de regiões ---------- */
  /* Contornos (polígonos fechados) das células que satisfazem `test`. */
  function loops(map, test) {
    const local = map.type === 'local', edges = new Map();
    const key = p => `${Math.round(p[0])},${Math.round(p[1])}`;
    for (let r = 0; r < map.h; r++) for (let c = 0; c < map.w; c++) {
      if (!test(map.cells[r * map.w + c])) continue;
      const [x, y] = center(map, c, r), s = r & 1 ? 0 : -1, w = HW / 2, h = HH / 2, q = S / 2;
      const pts = local ? [[x - q, y - q], [x + q, y - q], [x + q, y + q], [x - q, y + q]]
        : [[x, y - h], [x + w, y - h / 2], [x + w, y + h / 2], [x, y + h], [x - w, y + h / 2], [x - w, y - h / 2]];
      const near = local ? [[c, r - 1], [c + 1, r], [c, r + 1], [c - 1, r]]
        : [[c + s + 1, r - 1], [c + 1, r], [c + s + 1, r + 1], [c + s, r + 1], [c - 1, r], [c + s, r - 1]];
      near.forEach(([a, b], i) => {
        if (a >= 0 && b >= 0 && a < map.w && b < map.h && test(map.cells[b * map.w + a])) return;
        const from = pts[i], to = pts[(i + 1) % pts.length], k = key(from);
        if (!edges.has(k)) edges.set(k, []);
        edges.get(k).push([from, to]);
      });
    }
    const out = [];
    for (const list of edges.values()) {
      while (list.length) {
        let [from, to] = list.pop();
        const loop = [from], start = key(from);
        while (key(to) !== start) {
          const next = edges.get(key(to))?.pop();
          if (!next) break;
          loop.push(next[0]); to = next[1];
        }
        out.push(loop);
      }
    }
    return out;
  }
  /* Entorta um contorno. Bordas compartilhadas entre regiões entortam igual. */
  function rough(loop, wobble, bend, depth) {
    const moved = loop.map(([x, y]) => {
      const a = Math.round(x), b = Math.round(y);
      return [x + (hash(a, b, 1) - 0.5) * wobble, y + (hash(a, b, 2) - 0.5) * wobble];
    });
    const out = [];
    const split = (p, q, d) => {
      if (!d) { out.push(p); return; }
      const [a, b] = p[0] < q[0] || (p[0] === q[0] && p[1] < q[1]) ? [p, q] : [q, p];
      const t = (hash(Math.round(a[0] * 7 + a[1]), Math.round(b[0] * 7 + b[1]), d) - 0.5) * bend;
      const m = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * t, (a[1] + b[1]) / 2 + (b[0] - a[0]) * t];
      split(p, m, d - 1); split(m, q, d - 1);
    };
    moved.forEach((p, i) => split(p, moved[(i + 1) % moved.length], depth));
    return out;
  }
  function region(map, test, wobble, bend, depth = 2) {
    const path = new Path2D();
    for (const loop of loops(map, test)) {
      rough(loop, wobble, bend, depth).forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y));
      path.closePath();
    }
    return path;
  }

  /* ---------- traços básicos ---------- */
  function line(ctx, ...p) {
    ctx.beginPath(); ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.stroke();
  }
  function disc(ctx, x, y, r, fill, stroke = true) {
    ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, 7);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) ctx.stroke();
  }
  function blob(ctx, x, y, r, fill, seed) {
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, m = (i - 0.5) / n * Math.PI * 2;
      const k = r * (1.18 + hash(seed, i % n) * 0.18);
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (!i) ctx.moveTo(px, py); else ctx.quadraticCurveTo(x + Math.cos(m) * k, y + Math.sin(m) * k, px, py);
    }
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.stroke();
  }

  /* Grão e manchas do papel, gerados uma única vez. */
  let grain;
  function paperGrain(ctx) {
    if (!grain) {
      grain = document.createElement('canvas');
      grain.width = grain.height = 256;
      const g = grain.getContext('2d'), r = random(5, 9, 1);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = r() < 0.6 ? `rgba(96,66,30,${r(0.04, 0.16)})` : `rgba(255,250,230,${r(0.05, 0.22)})`;
        g.fillRect(r(0, 256), r(0, 256), r(0.5, 1.8), r(0.5, 1.8));
      }
    }
    return ctx.createPattern(grain, 'repeat');
  }
  function paper(ctx, w, h) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h);
    const r = random(w, h, 3);
    for (let i = 0; i < 26; i++) {
      const x = r(0, w), y = r(0, h), rad = r(60, 260);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, r() < 0.55 ? 'rgba(150,108,50,.13)' : 'rgba(255,248,224,.22)');
      g.addColorStop(1, 'rgba(150,108,50,0)');
      ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  /* Aquarela: cor translúcida com borda que se espalha. */
  function wash(ctx, path, color, alpha = 0.6) {
    ctx.save();
    ctx.fillStyle = ctx.strokeStyle = color; ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha * 0.16;
    for (const w of [14, 8]) { ctx.lineWidth = w; ctx.stroke(path); }
    ctx.globalAlpha = alpha; ctx.fill(path, 'evenodd');
    ctx.globalAlpha = alpha * 0.35; ctx.lineWidth = 2; ctx.stroke(path);
    ctx.restore();
  }

  /* ---------- mapa global ---------- */
  const water = t => t === 'o' || t === 'a';
  const WASH = {
    g: '#a3b86a', f: '#6f8c4a', j: '#4d7d4e', h: '#b39a5c', m: '#9b8569', n: '#f7f6ef',
    d: '#dfae5a', s: '#ead49a', p: '#76835a', t: '#a7b19a', v: '#8a5a4a'
  };

  /* Linha quebrada entre dois pontos, por deslocamento do ponto médio. */
  function crag(a, b, rough, r, depth = 3) {
    if (!depth) return [a, b];
    const t = r(-rough, rough);
    const m = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * t, (a[1] + b[1]) / 2 + (b[0] - a[0]) * t];
    return [...crag(a, m, rough, r, depth - 1), ...crag(m, b, rough, r, depth - 1).slice(1)];
  }
  const trail = (ctx, pts, move = true) => pts.forEach((p, i) => i || !move ? ctx.lineTo(...p) : ctx.moveTo(...p));
  const along = (pts, t) => {
    const k = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))), f = t * (pts.length - 1) - k;
    return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f];
  };
  /* Traço de pena: grosso no começo, fino no fim. */
  function quill(ctx, pts, from, to) {
    for (let i = 1; i < pts.length; i++) {
      ctx.lineWidth = from + (to - from) * (i / (pts.length - 1));
      line(ctx, ...pts[i - 1], ...pts[i]);
    }
  }

  /* Montanha iluminada pela esquerda, com crista, contrafortes e base que some no terreno. */
  function mountain(ctx, x, y, w, h, r, snowy, fire) {
    const top = [x + r(-0.12, 0.12) * w, y - h];
    const left = [x - w / 2, y + r(-2, 4)], right = [x + w / 2, y + r(-2, 4)];
    /* encostas côncavas: íngremes no alto, abrindo na base */
    const flank = end => {
      const bend = [top[0] + (end[0] - top[0]) * r(0.34, 0.46), top[1] + (end[1] - top[1]) * r(0.52, 0.66)];
      return [...crag(top, bend, 0.11, r), ...crag(bend, end, 0.09, r).slice(1)];
    };
    const west = flank(left), east = flank(right);
    const foot = [x + r(-0.08, 0.2) * w, y + r(1, 6)];
    const ridge = crag(top, foot, 0.17, r);

    const tone = snowy ? ['#f7f6f0', '#d9d8cf'] : ['#e6d6b0', '#bfa47a'];
    const fade = (color, hold) => {
      const g = ctx.createLinearGradient(0, top[1], 0, y + 6);
      g.addColorStop(0, color); g.addColorStop(hold, color); g.addColorStop(1, color + '00');
      return g;
    };
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = INK;
    ctx.beginPath(); trail(ctx, west.slice().reverse()); trail(ctx, east, false); ctx.lineTo(x, y + 8); ctx.closePath();
    ctx.fillStyle = fade(tone[0], 0.6); ctx.fill();
    ctx.beginPath(); trail(ctx, east); ctx.lineTo(...foot); trail(ctx, ridge.slice().reverse(), false); ctx.closePath();
    ctx.fillStyle = fade(snowy ? '#aab3b5' : '#8a6c4a', 0.45); ctx.fill();

    /* hachuras da face sombreada, descendo da crista */
    ctx.globalAlpha = 0.75;
    for (let i = 1, n = Math.round(h / 4); i < n; i++) {
      const t = i / n + r(-0.03, 0.03), a = along(ridge, t), b = along(east, Math.min(1, t * 0.9 + 0.12));
      const reach = r(0.3, 0.75), end = [a[0] + (b[0] - a[0]) * reach, a[1] + (b[1] - a[1]) * reach + r(0, 3)];
      quill(ctx, crag(a, end, 0.12, r, 2), 1.1, 0.2);
    }
    /* sulcos na face iluminada */
    ctx.globalAlpha = 0.55;
    for (let i = 0, n = 2 + Math.round(r(0, 2)); i < n; i++) {
      const t = (i + 1) / (n + 1.5), a = along(west, t), b = [a[0] + r(0.02, 0.14) * w, a[1] + r(0.2, 0.4) * h];
      quill(ctx, crag(a, [b[0], Math.min(b[1], y)], 0.2, r, 2), 0.9, 0.15);
    }
    /* contraforte */
    const from = along(ridge, r(0.3, 0.5));
    quill(ctx, crag(from, [from[0] - r(0.14, 0.26) * w, y + r(-2, 3)], 0.16, r), 1.1, 0.2);
    ctx.globalAlpha = 1;

    if (snowy) {                                      // neve no pico, com borda recortada
      const cut = r(0.3, 0.44), l = along(west, cut), e = along(east, cut), m = along(ridge, cut + 0.14);
      ctx.beginPath(); trail(ctx, west.filter(p => p[1] <= l[1]).reverse()); trail(ctx, east.filter(p => p[1] <= e[1]), false);
      trail(ctx, [e, ...crag(e, m, 0.35, r, 2), ...crag(m, l, 0.35, r, 2)], false); ctx.closePath();
      ctx.fillStyle = '#fbfaf5'; ctx.fill();
      ctx.lineWidth = 0.6; ctx.beginPath(); trail(ctx, [...crag(e, m, 0.3, r, 2), ...crag(m, l, 0.3, r, 2)]); ctx.stroke();
    }
    quill(ctx, west, 1.7, 0.3);
    quill(ctx, east, 2.1, 0.4);
    quill(ctx, ridge.slice(0, -2), 1.5, 0.2);
    /* pedras soltas ao pé */
    for (let i = 0; i < 3; i++) disc(ctx, x + r(-0.5, 0.5) * w, y + r(3, 8), r(0.6, 1.4), INK, false);
    if (fire) {
      ctx.fillStyle = '#c8502a'; ctx.beginPath(); ctx.ellipse(top[0], top[1] + 3, 5, 2.4, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(70,55,50,.7)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.bezierCurveTo(top[0] - 9, top[1] - 9, top[0] + 10, top[1] - 14, top[0] + 2, top[1] - 24); ctx.stroke();
    }
    ctx.restore();
  }

  /* Quanto mais cercada de montanhas, maior o pico; as bordas viram contrafortes. */
  function peaks(ctx, map, t, x, y, r, col, row) {
    const high = c => c === 'm' || c === 'n';
    const around = neighbors(map, col, row)
      .filter(([a, b]) => a >= 0 && b >= 0 && a < map.w && b < map.h && high(map.cells[b * map.w + a])).length;
    const chance = around >= 5 ? 0.55 : around >= 2 ? 0.7 : 0.95;
    if (r() > chance) {                              // vão entre picos: só rochas e encostas baixas
      if (r() < 0.6) mountain(ctx, x + r(-8, 8), y + r(4, 10), r(20, 28), r(9, 14), r, false);
      return;
    }
    const w = 34 + around * 5 + r(-6, 12), h = w * r(0.56, 0.84), px = x + r(-7, 7), py = y + r(3, 11);
    if (r() < 0.45) mountain(ctx, px + (r() < 0.5 ? -1 : 1) * w * 0.3, py - r(5, 10), w * 0.7, h * 0.72, r, t === 'n');
    mountain(ctx, px, py, w, h, r, t === 'n' || (around >= 4 && r() < 0.35));
  }

  function leafTree(ctx, x, y, s, color, seed) {
    ctx.fillStyle = 'rgba(58,42,28,.22)';
    ctx.beginPath(); ctx.ellipse(x + 3, y + s * 1.25, s, s * 0.45, 0, 0, 7); ctx.fill();
    line(ctx, x, y + s * 0.5, x, y + s * 1.4);
    blob(ctx, x, y, s, color, seed);
    ctx.beginPath(); ctx.arc(x + s * 0.1, y + s * 0.05, s * 0.6, 0.2, 1.9); ctx.stroke();
  }
  function pine(ctx, x, y, s, color) {
    line(ctx, x, y + s * 0.6, x, y + s * 1.3);
    ctx.beginPath(); ctx.moveTo(x, y - s * 1.5); ctx.lineTo(x + s * 0.55, y - s * 0.4); ctx.lineTo(x + s * 0.25, y - s * 0.4);
    ctx.lineTo(x + s * 0.85, y + s * 0.7); ctx.lineTo(x - s * 0.85, y + s * 0.7); ctx.lineTo(x - s * 0.25, y - s * 0.4);
    ctx.lineTo(x - s * 0.55, y - s * 0.4); ctx.closePath();
    ctx.fillStyle = color; ctx.fill(); ctx.stroke();
    line(ctx, x, y - s, x + s * 0.4, y + s * 0.5);
  }
  function palm(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x + 2, y + s * 1.6); ctx.quadraticCurveTo(x - 2, y + s * 0.6, x, y - 2); ctx.stroke();
    for (const [dx, dy] of [[-1.5, 0.3], [-1, -0.7], [0.2, -1], [1.2, -0.5], [1.5, 0.5]]) {
      ctx.beginPath(); ctx.moveTo(x, y - 2);
      ctx.quadraticCurveTo(x + dx * s * 0.8, y - 2 + dy * s - 4, x + dx * s, y - 2 + dy * s);
      ctx.quadraticCurveTo(x + dx * s * 0.4, y - 2 + dy * s * 0.4, x, y - 2);
      ctx.fillStyle = '#5f8a4a'; ctx.fill(); ctx.stroke();
    }
  }

  function symbol(ctx, map, t, x, y, r, col, row) {
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.lineCap = ctx.lineJoin = 'round';
    const jx = () => x + r(-7, 7), jy = () => y + r(-6, 6), seed = col * 131 + row;
    if (t === 'm' || (t === 'n' && r() < 0.6)) {
      peaks(ctx, map, t, x, y, r, col, row);
    } else if (t === 'v') {
      if (r() < 0.6) mountain(ctx, x, y + 6, r(36, 48), r(24, 32), r, false, true);
      else line(ctx, jx(), jy(), jx(), jy(), jx(), jy());
    } else if (t === 'h') {
      for (let i = 0; i < 2; i++) {
        const cx = x + (i ? r(2, 8) : r(-9, -1)), cy = y + (i ? r(3, 8) : r(-5, 0)), rw = r(7, 11);
        ctx.beginPath(); ctx.moveTo(cx - rw, cy); ctx.quadraticCurveTo(cx - rw * 0.3, cy - rw * 1.3, cx + rw, cy); ctx.stroke();
        for (let k = 0; k < 3; k++) line(ctx, cx + k * 3, cy - rw * 0.5 + k * 1.6, cx + k * 3 - 1.5, cy - 0.5);
      }
    } else if (t === 'f') {
      const conifer = r() < 0.3;
      for (const [dx, dy] of [[-8, -7], [7, -6], [-1, 1], [-11, 6], [10, 6]]) {
        const tx = x + dx + r(-2.5, 2.5), ty = y + dy + r(-2.5, 2.5), green = r() < 0.5 ? '#8ba260' : '#74904f';
        if (conifer) pine(ctx, tx, ty, r(4.5, 6), green); else leafTree(ctx, tx, ty, r(4.5, 6.2), green, seed + dx);
      }
    } else if (t === 'j') {
      for (const [dx, dy] of [[-8, -5], [8, -3], [0, 5]]) {
        if (r() < 0.45) palm(ctx, x + dx, y + dy - 2, r(7, 9));
        else leafTree(ctx, x + dx + r(-2, 2), y + dy + r(-2, 2), r(5.5, 7.5), '#5f8552', seed + dx);
      }
    } else if (t === 'p') {
      for (let i = 0; i < 2; i++) {
        const cx = jx(), cy = jy();
        line(ctx, cx - 8, cy + 3, cx + 8, cy + 3); line(ctx, cx - 5, cy + 6, cx + 4, cy + 6);
        for (const d of [-3, 0, 3]) line(ctx, cx + d * 0.5, cy + 3, cx + d, cy - r(2, 6));
      }
    } else if (t === 'd') {
      if (r() < 0.6) {
        const cx = jx(), cy = jy();
        ctx.beginPath(); ctx.moveTo(cx - 11, cy + 3); ctx.quadraticCurveTo(cx - 3, cy - 7, cx + 3, cy - 2); ctx.quadraticCurveTo(cx + 7, cy + 2, cx + 12, cy + 3); ctx.stroke();
        line(ctx, cx + 1, cy - 3, cx - 1, cy + 2);
      }
      for (let i = 0; i < 5; i++) disc(ctx, x + r(-14, 14), y + r(-12, 12), 0.7, INK, false);
    } else if (t === 's') {
      for (let i = 0; i < 4; i++) disc(ctx, x + r(-13, 13), y + r(-11, 11), 0.6, INK, false);
    } else if (t === 'g' || t === 't') {
      if (r() < (t === 'g' ? 0.3 : 0.45)) {
        const cx = jx(), cy = jy();
        line(ctx, cx - 4, cy - 2, cx - 1.5, cy + 2, cx, cy - 4, cx + 1.5, cy + 2, cx + 4, cy - 2);
      }
      if (t === 't' && r() < 0.12) pine(ctx, jx(), jy(), 4, '#90a083');
    } else if (water(t) && r() < (t === 'o' ? 0.07 : 0.03)) {
      const cx = jx(), cy = jy();
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.moveTo(cx - 9, cy); ctx.quadraticCurveTo(cx - 5, cy - 4, cx - 1, cy); ctx.quadraticCurveTo(cx + 3, cy - 4, cx + 7, cy); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function compass(ctx, x, y, R) {
    ctx.save();
    ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    disc(ctx, 0, 0, R * 0.62, null); disc(ctx, 0, 0, R * 0.56, null);
    for (let i = 0; i < 8; i++) {
      const long = i % 2 === 0, len = long ? R : R * 0.55;
      ctx.save(); ctx.rotate(i * Math.PI / 4);
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(side * R * 0.14, -R * 0.14); ctx.lineTo(0, -len); ctx.closePath();
        ctx.fillStyle = side < 0 ? INK : PAPER; ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    text(ctx, 'N', 0, -R - 11, 17);
    ctx.restore();
  }
  /* Primeiro canto com água livre recebe a rosa dos ventos. */
  function compassSpot(map) {
    const [w, h] = size(map), m = 76;
    return [[w - m, h - m], [m, h - m], [w - m, m + 16], [m, m + 16]].find(([x, y]) => {
      for (let dx = -48; dx <= 48; dx += 24) for (let dy = -60; dy <= 48; dy += 24) {
        const c = cellAt(map, x + dx, y + dy);
        if (c && !water(map.cells[c[1] * map.w + c[0]])) return false;
      }
      return true;
    });
  }

  function globalTerrain(ctx, map, W, H) {
    const land = region(map, t => !water(t), 12, 0.42, 3);
    const sea = new Path2D(); sea.rect(0, 0, W, H);
    wash(ctx, sea, '#8fa9a6', 0.5);
    wash(ctx, region(map, t => t === 'o', 14, 0.3), '#5f8791', 0.26);
    /* linhas concêntricas ao redor das costas */
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [width, alpha] of [[25, 0.18], [17, 0.3], [9.5, 0.5]]) {
      ctx.globalAlpha = alpha; ctx.strokeStyle = INK; ctx.lineWidth = width; ctx.stroke(land);
      ctx.globalAlpha = 1; ctx.strokeStyle = '#b9c6b6'; ctx.lineWidth = width - 1.8; ctx.stroke(land);
    }
    ctx.restore();
    ctx.fillStyle = PAPER; ctx.fill(land, 'evenodd');
    ctx.save();
    ctx.clip(land, 'evenodd');
    ctx.fillStyle = 'rgba(190,160,100,.12)'; ctx.fillRect(0, 0, W, H);
    for (const [t, color] of Object.entries(WASH)) {
      if (map.cells.includes(t)) wash(ctx, region(map, c => c === t, 14, 0.35), color, t === 'n' ? 0.85 : 0.6);
    }
    ctx.strokeStyle = 'rgba(96,66,30,.18)'; ctx.lineWidth = 14; ctx.stroke(land);
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.9; ctx.lineJoin = 'round'; ctx.stroke(land);
  }

  /* ---------- mapa local ---------- */
  const FILL = {
    c: '#d9d0b8', w: '#5d5147', b: '#c39a64', g: '#a9b96f', r: '#bd9c6c', q: '#86a9ab',
    l: '#d8702f', k: '#b7b1a2', s: '#e6d29c', x: '#b0604a', a: '#8b9e5c'
  };
  const BUILT = 'cwbkx';            // materiais construídos têm contorno mais reto

  function localCell(ctx, map, t, col, row) {
    const [x, y] = center(map, col, row), r = random(col, row, t.charCodeAt(0));
    const a = x - S / 2, b = y - S / 2;
    ctx.strokeStyle = INK; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = 0.8; ctx.globalAlpha = 0.6;
    if (t === 'c') {                                   // lajotas irregulares
      const cut = r(12, 20);
      line(ctx, a + r(0, 3), b + cut, a + S - r(0, 3), b + cut + r(-1.5, 1.5));
      line(ctx, a + r(8, 24), b + r(0, 2), a + r(8, 24), b + cut - 1);
      line(ctx, a + r(6, 26), b + cut + 1, a + r(6, 26), b + S - r(0, 2));
      if (r() < 0.14) line(ctx, x + r(-8, 0), y + r(-8, 0), x + r(-3, 3), y + r(-3, 3), x + r(0, 8), y + r(0, 8));
    } else if (t === 'b') {                            // tábuas e veios
      for (let i = 0; i < 4; i++) {
        const py = b + i * 8;
        line(ctx, a, py + r(-0.6, 0.6), a + S, py + r(-0.6, 0.6));
        if (r() < 0.4) { const j = a + r(4, 28); line(ctx, j, py, j, py + 8); }
        ctx.globalAlpha = 0.3;
        line(ctx, a + r(0, 10), py + 4, a + r(14, 30), py + r(3, 5));
        ctx.globalAlpha = 0.6;
      }
    } else if (t === 'w') {
      ctx.globalAlpha = 0.45; ctx.strokeStyle = '#e9dcb9';
      for (let i = -1; i < 4; i++) line(ctx, a + i * 9 + r(0, 3), b + S - 3, a + i * 9 + 12, b + 3);
    } else if (t === 'g') {
      for (let i = 0; i < 2; i++) {
        const cx = x + r(-11, 11), cy = y + r(-11, 11);
        line(ctx, cx - 3, cy - 1, cx - 1, cy + 2, cx, cy - 3, cx + 1, cy + 2, cx + 3, cy - 1);
      }
    } else if (t === 'r') {
      for (let i = 0; i < 6; i++) disc(ctx, x + r(-14, 14), y + r(-14, 14), r(0.5, 1.8), i < 2 ? '#d8c29a' : INK, i < 2);
    } else if (t === 's') {
      for (let i = 0; i < 9; i++) disc(ctx, x + r(-14, 14), y + r(-14, 14), 0.6, INK, false);
    } else if (t === 'k') {                            // pedras de calçamento
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        ctx.beginPath();
        ctx.ellipse(a + 5 + j * 11 + (i % 2) * 4 + r(-1, 1), b + 5 + i * 11 + r(-1, 1), r(3.8, 5), r(3, 4.4), r(-0.5, 0.5), 0, 7);
        ctx.fillStyle = r() < 0.5 ? '#c8c2b2' : '#a29c8e'; ctx.fill(); ctx.stroke();
      }
    } else if (t === 'q') {
      const cx = x + r(-7, 7), cy = y + r(-10, 10);
      ctx.beginPath(); ctx.moveTo(cx - 8, cy); ctx.quadraticCurveTo(cx - 4, cy - 4, cx, cy); ctx.quadraticCurveTo(cx + 4, cy + 3, cx + 8, cy); ctx.stroke();
    } else if (t === 'l') {
      for (let i = 0; i < 2; i++) {
        const cx = x + r(-9, 9), cy = y + r(-9, 9);
        disc(ctx, cx, cy, r(3, 7), 'rgba(255,214,90,.75)', false);
        line(ctx, cx - 9, cy + r(-4, 4), cx - 3, cy + r(4, 8), cx + 7, cy + r(2, 7));
      }
    }
    ctx.globalAlpha = 1;
  }

  /* Hachura em volta das paredes, como nas plantas de masmorra desenhadas à mão. */
  function hatching(ctx, map) {
    const at = (c, r) => c >= 0 && r >= 0 && c < map.w && r < map.h ? map.cells[r * map.w + c] : '.';
    ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
    for (let row = 0; row < map.h; row++) for (let col = 0; col < map.w; col++) {
      if (at(col, row) !== '.') continue;
      let near = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (at(col + dx, row + dy) === 'w') near = true;
      if (!near) continue;
      const [x, y] = center(map, col, row), r = random(col, row, 77);
      for (const [ox, oy] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) {
        const angle = r(0, Math.PI), dx = Math.cos(angle), dy = Math.sin(angle);
        const cx = x + ox + r(-3, 3), cy = y + oy + r(-3, 3);
        for (let k = -1; k <= 1; k++) {
          line(ctx, cx - dy * k * 4 - dx * r(5, 9), cy + dx * k * 4 - dy * r(5, 9), cx - dy * k * 4 + dx * r(5, 9), cy + dx * k * 4 + dy * r(5, 9));
        }
      }
    }
  }

  /* Cada grupo de células de telhado vira uma construção, com cumeeira e telhas. */
  function roofs(ctx, map) {
    const seen = new Set();
    for (let i = 0; i < map.cells.length; i++) {
      if (map.cells[i] !== 'x' || seen.has(i)) continue;
      const todo = [i], group = new Set([i]);
      seen.add(i);
      let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
      while (todo.length) {
        const n = todo.pop(), c = n % map.w, r = (n - c) / map.w;
        x0 = Math.min(x0, c * S); y0 = Math.min(y0, r * S); x1 = Math.max(x1, c * S + S); y1 = Math.max(y1, r * S + S);
        for (const [a, b] of neighbors(map, c, r)) {
          const k = b * map.w + a;
          if (a >= 0 && b >= 0 && a < map.w && b < map.h && map.cells[k] === 'x' && !seen.has(k)) { seen.add(k); group.add(k); todo.push(k); }
        }
      }
      const shape = region({ ...map, cells: Array.from(map.cells, (_, k) => group.has(k) ? 'x' : '.').join('') }, t => t === 'x', 2.5, 0.05, 1);
      ctx.save();
      ctx.translate(7, 8); ctx.fillStyle = 'rgba(58,42,28,.3)'; ctx.fill(shape, 'evenodd');
      ctx.restore();
      const r = random(x0, y0, 11), wide = x1 - x0 >= y1 - y0;
      ctx.fillStyle = ['#b0604a', '#9d6b4c', '#7f7a72', '#a8553f', '#b58a50'][Math.floor(r(0, 5))];
      ctx.fill(shape, 'evenodd');
      ctx.save();
      ctx.clip(shape, 'evenodd');
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      ctx.fillStyle = 'rgba(40,24,12,.25)';
      if (wide) ctx.fillRect(x0 - 4, my, x1 - x0 + 8, y1 - my + 4); else ctx.fillRect(mx, y0 - 4, x1 - mx + 4, y1 - y0 + 8);
      ctx.strokeStyle = 'rgba(58,42,28,.55)'; ctx.lineWidth = 0.8;
      const [u0, u1, v0, v1] = wide ? [x0, x1, y0, y1] : [y0, y1, x0, x1];
      const seg = (u, v, u2, w2) => wide ? line(ctx, u, v, u2, w2) : line(ctx, v, u, w2, u2);
      for (let v = v0 + 6, row = 0; v < v1; v += 6, row++) {
        seg(u0, v + r(-0.8, 0.8), u1, v + r(-0.8, 0.8));
        for (let u = u0 + (row % 2) * 4 + 3; u < u1; u += 8) seg(u + r(-1, 1), v - 6, u + r(-1, 1), v);
      }
      ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
      const ridge = wide ? [x0 + (y1 - y0) * 0.35, my, x1 - (y1 - y0) * 0.35, my] : [mx, y0 + (x1 - x0) * 0.35, mx, y1 - (x1 - x0) * 0.35];
      line(ctx, ...ridge);
      ctx.lineWidth = 1.4;
      line(ctx, x0, y0, ridge[0], ridge[1]); line(ctx, x1, y1, ridge[2], ridge[3]);
      if (wide) { line(ctx, x0, y1, ridge[0], ridge[1]); line(ctx, x1, y0, ridge[2], ridge[3]); }
      else { line(ctx, x1, y0, ridge[0], ridge[1]); line(ctx, x0, y1, ridge[2], ridge[3]); }
      ctx.restore();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(shape);
      ctx.fillStyle = '#8d8478'; ctx.fillRect(x0 + 9, y0 + 7, 8, 9); ctx.lineWidth = 1.3; ctx.strokeRect(x0 + 9, y0 + 7, 8, 9);
    }
  }

  function localTerrain(ctx, map) {
    hatching(ctx, map);
    const order = 'sgrakcbqlw';        // do fundo para a frente
    for (const t of order) {
      if (!map.cells.includes(t)) continue;
      const built = BUILT.includes(t);
      const shape = region(map, c => c === t || (t === 'g' && (c === 'a' || c === 'x')), built ? 1.6 : 8, built ? 0.05 : 0.28, built ? 1 : 3);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.fillStyle = FILL[t]; ctx.fill(shape, 'evenodd');
      ctx.clip(shape, 'evenodd');
      ctx.strokeStyle = t === 'q' ? 'rgba(240,244,232,.55)' : 'rgba(58,42,28,.14)';
      ctx.lineWidth = t === 'q' ? 11 : 12; ctx.stroke(shape);
      if (t === 'q') { ctx.strokeStyle = 'rgba(58,42,28,.35)'; ctx.lineWidth = 9; ctx.stroke(shape); ctx.strokeStyle = FILL.q; ctx.lineWidth = 7.5; ctx.stroke(shape); }
      for (let i = 0; i < map.cells.length; i++) {
        if (map.cells[i] === t) localCell(ctx, map, t, i % map.w, Math.floor(i / map.w));
      }
      ctx.restore();
      ctx.strokeStyle = INK; ctx.lineJoin = 'round';
      ctx.lineWidth = t === 'w' ? 2.6 : t === 'q' || t === 'l' ? 1.8 : built ? 1.2 : 0.6;
      ctx.stroke(shape);
    }
    if (map.cells.includes('x')) roofs(ctx, map);
    /* copas das árvores, desenhadas de cima para baixo para se sobreporem */
    for (let i = 0; i < map.cells.length; i++) {
      if (map.cells[i] !== 'a') continue;
      const col = i % map.w, row = Math.floor(i / map.w), [x, y] = center(map, col, row), r = random(col, row, 21);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
      for (const [dx, dy] of [[-7, -5], [8, 1], [-4, 9]]) {
        const cx = x + dx + r(-3, 3), cy = y + dy + r(-3, 3), rad = r(9, 12);
        disc(ctx, cx + 4, cy + 5, rad, 'rgba(58,42,28,.25)', false);
        blob(ctx, cx, cy, rad, ['#8ea45e', '#799350', '#9aab66'][Math.floor(r(0, 3))], i + dx);
        ctx.beginPath(); ctx.arc(cx + 1, cy + 1, rad * 0.55, 0.1, 2); ctx.stroke();
      }
    }
  }

  /* ---------- camada de terreno ---------- */
  /* Rios fazem parte do terreno, para que montanhas à frente possam encobri-los.
     O traço ainda sendo desenhado (`live`) fica na camada de cima. */
  const inTerrain = (p, live) => p.type === 'river' && p.id !== live;
  function riverCells(map, rivers) {
    const set = new Set();
    for (const p of rivers) p.pts.forEach(([ax, ay], i) => {
      const [bx, by] = p.pts[i + 1] || [ax, ay], steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 10) || 1;
      for (let k = 0; k <= steps; k++) {
        const c = cellAt(map, ax + (bx - ax) * k / steps, ay + (by - ay) * k / steps);
        if (c) set.add(c[1] * map.w + c[0]);
      }
    });
    return set;
  }

  function terrain(ctx, map, { grid = false, live = null } = {}) {
    const [W, H] = size(map), local = map.type === 'local';
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    paper(ctx, W, H);
    if (local) localTerrain(ctx, map); else globalTerrain(ctx, map, W, H);
    ctx.fillStyle = paperGrain(ctx); ctx.fillRect(0, 0, W, H);
    if (grid) {
      ctx.strokeStyle = 'rgba(58,42,28,.25)'; ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let r = 0; r < map.h; r++) for (let c = 0; c < map.w; c++) {
        const [x, y] = center(map, c, r), w = HW / 2, h = HH / 2;
        if (local) ctx.rect(x - S / 2, y - S / 2, S, S);
        else { ctx.moveTo(x, y - h); ctx.lineTo(x + w, y - h / 2); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x, y + h); ctx.lineTo(x - w, y + h / 2); }
      }
      ctx.stroke();
    }
    const rivers = map.paths.filter(p => inTerrain(p, live));
    rivers.forEach(p => drawPath(ctx, p));
    if (!local) {
      const valley = riverCells(map, rivers);              // sem símbolos sobre o leito
      for (let row = 0; row < map.h; row++) for (let col = 0; col < map.w; col++) {
        const [x, y] = center(map, col, row), t = map.cells[row * map.w + col];
        if (!valley.has(row * map.w + col)) symbol(ctx, map, t, x, y, random(col, row, t.charCodeAt(0)), col, row);
      }
      const spot = compassSpot(map);
      if (spot) compass(ctx, spot[0], spot[1], 44);
    }
    /* bordas escurecidas e moldura */
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.hypot(W, H) * 0.55);
    g.addColorStop(0, 'rgba(110,70,25,0)'); g.addColorStop(1, 'rgba(110,70,25,.38)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7; ctx.strokeRect(3.5, 3.5, W - 7, H - 7);
    ctx.lineWidth = 1.2; ctx.strokeRect(11, 11, W - 22, H - 22);
    ctx.restore();
  }

  /* ---------- símbolos colocados à mão, em uma caixa de -12 a 12 ---------- */
  function stamp(ctx, icon, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.fillStyle = '#f1e5c4';
    let n = 0;
    /* polígono com traço tremido, passado duas vezes como a pena */
    const poly = (p, fill = true) => {
      const pts = [];
      for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]);
      const trace = (amp, closed) => {
        ctx.beginPath(); ctx.moveTo(...pts[0]);
        for (let i = 1; i < pts.length + (closed ? 1 : 0); i++) {
          const a = pts[i - 1], b = pts[i % pts.length];
          ctx.quadraticCurveTo((a[0] + b[0]) / 2 + (hash(++n, i) - 0.5) * amp, (a[1] + b[1]) / 2 + (hash(i, ++n) - 0.5) * amp, ...b);
        }
      };
      trace(1.4, fill); if (fill) ctx.fill(); ctx.lineWidth = 1.3; ctx.stroke();
      trace(2.2, fill); ctx.lineWidth = 0.45; ctx.stroke();
    };
    const box = (a, b, w, h) => poly([a, b, a + w, b, a + w, b + h, a, b + h]);
    const circle = (a, b, r) => { ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(a, b, r, 0, 7); ctx.fill(); ctx.stroke(); };
    const red = () => { ctx.fillStyle = '#a8503a'; };
    const dark = () => { ctx.fillStyle = INK; };
    const shade = (a, b, w, h) => { ctx.lineWidth = 0.6; for (let i = 1.5; i < w; i += 1.8) line(ctx, a + i, b + 1, a + i - 1, b + h - 1); };
    /* sombra no chão */
    if (!['door', 'stairs', 'table', 'bed', 'chest'].includes(icon)) {
      ctx.save(); ctx.fillStyle = 'rgba(58,42,28,.25)'; ctx.beginPath(); ctx.ellipse(3, 10, 14, 4, 0, 0, 7); ctx.fill(); ctx.restore();
    }
    switch (icon) {
      case 'city': box(-12, -2, 8, 12); box(4, -5, 8, 15); box(-4, -9, 8, 19); shade(8, -5, 4, 15); red(); poly([-13, -2, -8, -8, -3, -2]); poly([3, -5, 8, -11, 13, -5]); poly([-5, -9, 0, -17, 5, -9]); dark(); box(-1.5, 4, 3, 6); box(-1, -5, 2, 3); box(-9, 2, 2, 3); box(7, 0, 2, 3); break;
      case 'village': box(-11, 0, 9, 9); box(2, 1, 9, 8); shade(-6, 0, 4, 9); red(); poly([-13, 0, -7, -8, 0, 0]); poly([1, 1, 6, -6, 13, 1]); dark(); box(-9, 4, 3, 5); box(5, 4, 3, 5); break;
      case 'castle': poly([-13, 10, -13, -9, -10, -9, -10, -6, -8, -6, -8, -9, -5, -9, -5, -1, -3, -1, -3, -5, 3, -5, 3, -1, 5, -1, 5, -9, 8, -9, 8, -6, 10, -6, 10, -9, 13, -9, 13, 10]); shade(7, -5, 6, 15); poly([0, -5, 0, -15], false); red(); poly([0, -15, 8, -13, 0, -11]); dark(); poly([-3, 10, -3, 5, 0, 2, 3, 5, 3, 10]); box(-10, -2, 2, 4); box(8, -2, 2, 4); break;
      case 'tower': poly([-6, 11, -4, -6, 4, -6, 6, 11]); shade(1, -5, 4, 16); red(); poly([-7, -6, 0, -17, 7, -6]); dark(); box(-1.5, -2, 3, 4); poly([-2, 11, -2, 7, 2, 7, 2, 11]); break;
      case 'temple': poly([-13, -4, 0, -13, 13, -4]); box(-10, -4, 3, 12); box(-1.5, -4, 3, 12); box(7, -4, 3, 12); box(-12, 8, 24, 3); circle(0, -7.5, 1.6); break;
      case 'ruin': poly([-11, 10, -10, -8, -8, -6, -7, -11, -5, -9, -4, 10]); shade(-7, -7, 3, 16); poly([3, 10, 3, -1, 6, -4, 7, 0, 9, -2, 9, 10]); box(-2, 7, 4, 3); poly([10, 10, 13, 7, 15, 10]); break;
      case 'cave': poly([-14, 10, -11, -1, -5, -8, 3, -9, 10, -3, 14, 10]); dark(); poly([-5, 10, -5, 4, -1, 0, 3, 1, 6, 5, 6, 10]); poly([-8, 0, -4, -3], false); poly([6, -2, 9, 3], false); break;
      case 'mountain': poly([-15, 10, -8, -1, -2, -13, 4, -2, 10, 10]); poly([1, 10, 8, -4, 16, 10]); shade(0, -6, 5, 15); dark(); poly([-6, -5, -2, -13, 2, -5, 0, -6, -2, -4, -4, -6]); break;
      case 'tree': poly([-1.5, 11, -1, 3, 1, 3, 1.5, 11]); ctx.fillStyle = '#7f9a55'; blob(ctx, 0, -4, 9, ctx.fillStyle, 4); poly([1, -1, 5, -3, 6, -6], false); break;
      case 'camp': poly([-13, 9, 0, -10, 13, 9]); poly([-2, -13, 0, -10, 2, -13], false); shade(3, -1, 7, 10); dark(); poly([-4, 9, 0, 0, 4, 9]); break;
      case 'port': circle(0, -9, 3); ctx.lineWidth = 2.2; line(ctx, 0, -6, 0, 11); line(ctx, -6, -2, 6, -2); ctx.beginPath(); ctx.moveTo(-10, 3); ctx.quadraticCurveTo(-8, 11, 0, 11); ctx.quadraticCurveTo(8, 11, 10, 3); ctx.stroke(); poly([-12, 6, -10, 3, -7, 5], false); poly([12, 6, 10, 3, 7, 5], false); break;
      case 'skull': circle(0, -3, 9); box(-5, 4, 10, 6); dark(); circle(-3.5, -3, 2.2); circle(3.5, -3, 2.2); poly([-1, 2, 0, 0, 1, 2]); poly([-2, 7, -2, 10], false); poly([2, 7, 2, 10], false); break;
      case 'door': ctx.fillStyle = '#b08455'; box(-12, -4, 24, 8); shade(-12, -4, 24, 8); dark(); circle(6, 0, 1.5); break;
      case 'stairs': box(-12, -12, 24, 24); for (let i = -7; i < 12; i += 5) poly([-12, i, 12, i], false); poly([0, 9, 0, -9], false); poly([-3, -5, 0, -9, 3, -5], false); break;
      case 'chest': ctx.fillStyle = '#b08455'; box(-11, -7, 22, 15); poly([-11, -2, 11, -2], false); poly([-7, -7, -7, 8], false); poly([7, -7, 7, 8], false); ctx.fillStyle = '#d9a441'; box(-2.5, -4, 5, 6); break;
      case 'table': ctx.fillStyle = '#b08455'; circle(0, 0, 9); ctx.lineWidth = 0.6; line(ctx, -7, -3, 7, -3); line(ctx, -8, 3, 8, 3); ctx.fillStyle = '#f1e5c4'; circle(-12.5, 0, 3); circle(12.5, 0, 3); circle(0, -12.5, 3); circle(0, 12.5, 3); break;
      case 'bed': box(-8, -12, 16, 24); ctx.fillStyle = '#fbf5e2'; box(-5, -10, 10, 5); red(); box(-8, -3, 16, 15); poly([-8, 1, 8, 0], false); break;
      case 'fire': for (let i = 0; i < 6; i++) { ctx.fillStyle = '#b9b2a4'; circle(Math.cos(i) * 10, 7 + Math.sin(i) * 3.5, 2.6); } ctx.fillStyle = '#e07a30'; poly([0, -13, 4, -6, 7, -2, 5, 6, 0, 8, -5, 6, -6, 0, -2, -5]); ctx.fillStyle = '#f6c558'; poly([0, -3, 3, 3, 0, 7, -3, 3]); break;
    }
    ctx.restore();
  }

  /* ---------- traços livres ---------- */
  function drawPath(ctx, p) {
    const style = PATHS[p.type];
    if (!style || p.pts.length < 2) return;
    const pts = [p.pts[0]];
    for (let i = 1; i < p.pts.length; i++) {                 // acrescenta meandros
      const [ax, ay] = p.pts[i - 1], [bx, by] = p.pts[i];
      const t = (hash(Math.round(ax), Math.round(ay), 31) - 0.5) * (p.type === 'river' ? 0.55 : 0.2);
      pts.push([(ax + bx) / 2 - (by - ay) * t, (ay + by) / 2 + (bx - ax) * t], [bx, by]);
    }
    const curve = (from = 0) => {
      ctx.beginPath(); ctx.moveTo(...pts[from]);
      for (let i = from + 1; i < pts.length - 1; i++) {
        ctx.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      }
      ctx.lineTo(...pts.at(-1));
    };
    const stroke = (color, width, dash = []) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.stroke(); };
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    if (p.type === 'river') {                                // engrossa da nascente à foz
      for (const [color, extra] of [[INK, 2.6], ['#86a9ab', 0]]) {
        for (let i = 0; i < pts.length - 1; i++) {
          const a = i ? [(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2] : pts[0];
          const b = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
          ctx.beginPath(); ctx.moveTo(...a); ctx.quadraticCurveTo(...pts[i], ...b);
          if (i === pts.length - 2) ctx.lineTo(...pts[i + 1]);
          stroke(color, 1.2 + 6 * Math.sqrt((i + 1) / pts.length) + extra);
        }
      }
    } else if (p.type === 'road') {
      curve(); stroke('rgba(233,220,185,.75)', 5.5);
      stroke(style.color, 2.4, [8, 5]);
    } else {
      curve(); stroke('rgba(165,38,43,.22)', 12);
      stroke(style.color, 2.4, style.dash);
    }
    ctx.restore();
  }

  function text(ctx, str, x, y, px) {
    ctx.save();
    ctx.font = `${px}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, px / 4.5);
    ctx.strokeStyle = 'rgba(236,224,190,.92)'; ctx.fillStyle = '#2b1d10';
    ctx.strokeText(str, x, y); ctx.fillText(str, x, y);
    ctx.restore();
  }

  function pin(ctx, o, selected) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.fillStyle = 'rgba(58,42,28,.3)'; ctx.beginPath(); ctx.ellipse(3, 1, 8, 3, 0, 0, 7); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-13, -15, -11, -27, 0, -27);
    ctx.bezierCurveTo(11, -27, 12, -14, 0, 0);
    ctx.fillStyle = o.link ? '#c8932f' : '#9c3527';
    ctx.strokeStyle = selected ? '#fff' : INK; ctx.lineWidth = 1.8;
    ctx.fill(); ctx.stroke();
    disc(ctx, 0, -18, 4, PAPER);
    ctx.restore();
    if (o.text) text(ctx, o.text, o.x, o.y + 12, 17);
  }

  /* Traços e objetos, desenhados sobre o terreno. */
  function objects(ctx, map, selected, live) {
    map.paths.forEach(p => { if (!inTerrain(p, live)) drawPath(ctx, p); });
    const ring = (x, y, r) => {
      ctx.save(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#fff'; disc(ctx, x, y, r, null);
      ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.setLineDash([5, 4]); disc(ctx, x, y, r, null); ctx.restore();
    };
    for (const o of map.objects) if (o.kind === 'stamp') {
      stamp(ctx, o.icon, o.x, o.y, o.scale || 1);
      if (o.id === selected) ring(o.x, o.y, 19 * (o.scale || 1));
    }
    for (const o of map.objects) if (o.kind === 'label') {
      text(ctx, o.text, o.x, o.y, o.px || 24);
      if (o.id === selected) ring(o.x, o.y, 26);
    }
    for (const o of map.objects) if (o.kind === 'pin') {
      if (!o.icon) { pin(ctx, o, o.id === selected); continue; }
      stamp(ctx, o.icon, o.x, o.y, 1.15);                  // lugar representado por um símbolo
      if (o.id === selected) ring(o.x, o.y, 21);
      if (o.text) text(ctx, o.text, o.x, o.y + 23, 17);
    }
  }

  /* O terreno é caro de desenhar: fica guardado em uma imagem até mudar.
     `draft` usa resolução menor para o pincel acompanhar o arrasto. */
  let cache = {};
  function cached(map, grid, draft, live) {
    const key = `${map.id}|${grid}|${map.cells}|${JSON.stringify(map.paths.filter(p => inTerrain(p, live)))}`;
    if (cache.key === key && (cache.draft === draft || !cache.draft)) return cache.canvas;
    const [w, h] = size(map), k = Math.min(draft ? 0.8 : 3, Math.sqrt((draft ? 2e6 : 9e6) / (w * h)));
    const canvas = cache.canvas || document.createElement('canvas');
    canvas.width = Math.ceil(w * k); canvas.height = Math.ceil(h * k);
    const g = canvas.getContext('2d');
    g.scale(k, k);
    terrain(g, map, { grid, live });
    cache = { key, draft, canvas };
    return canvas;
  }
  const invalidate = () => { cache.key = null; };

  function draw(ctx, map, { grid = false, selected = null, draft = false, live = null } = {}) {
    const [w, h] = size(map);
    ctx.drawImage(cached(map, grid, draft, live), 0, 0, w, h);
    objects(ctx, map, selected, live);
  }
  /* Desenho direto, sem a imagem guardada (exportação). */
  function full(ctx, map, options) { terrain(ctx, map, options); objects(ctx, map); }

  return { S, center, size, cellAt, neighbors, draw, full, stamp, invalidate };
})();
