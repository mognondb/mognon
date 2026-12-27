'use strict';
/* O acampamento desenhado à mão: planta em tinta sobre papel, com aguadas discretas e hachuras. */
const CampInk = (() => {
  const TAU = Math.PI * 2, INK = Render.kit.INK;
  const rng = seed => Render.kit.random(seed, 2, 9);

  /* ---------- traço ---------- */
  function pen(ctx, r) {
    /* linha à mão livre: cada trecho treme um pouco */
    const path = (pts, closed, wobble) => {
      const list = closed ? [...pts, pts[0]] : pts;
      ctx.beginPath();
      list.forEach(([x, y], i) => {
        if (!i) return ctx.moveTo(x + (r() - 0.5) * wobble, y + (r() - 0.5) * wobble);
        const [px, py] = list[i - 1], n = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 16));
        for (let k = 1; k <= n; k++) ctx.lineTo(px + (x - px) * k / n + (r() - 0.5) * wobble, py + (y - py) * k / n + (r() - 0.5) * wobble);
      });
    };
    const stroke = (pts, { w = 1.1, color = INK, closed = false, wobble = 1.1, dash = [] } = {}) => {
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash); path(pts, closed, wobble); ctx.stroke(); ctx.setLineDash([]);
    };
    const shape = (pts, fill, opts = {}) => {
      if (fill) { path(pts, true, 0); ctx.fillStyle = fill; ctx.fill(); }
      stroke(pts, { closed: true, ...opts });
    };
    const rect = (x, y, w, h, fill, opts) => shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, opts);
    const circle = (x, y, rad, fill, opts = {}) => shape(Array.from({ length: 14 }, (_, i) => [x + Math.cos(i / 14 * TAU) * rad, y + Math.sin(i / 14 * TAU) * rad]), fill, { wobble: 0.6, ...opts });
    /* hachura inclinada dentro de um polígono (sombra) */
    const hatch = (pts, gap = 3.4, color = 'rgba(58,42,28,.5)') => {
      ctx.save(); path(pts, true, 0); ctx.clip();
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), span = y1 - y0;
      ctx.strokeStyle = color; ctx.lineWidth = 0.7; ctx.beginPath();
      for (let x = x0 - span; x < x1; x += gap) { ctx.moveTo(x + (r() - 0.5), y1); ctx.lineTo(x + span + (r() - 0.5), y0); }
      ctx.stroke(); ctx.restore();
    };
    return { stroke, shape, rect, circle, hatch };
  }

  /* ---------- água: aguada e linhas de margem ---------- */
  function water(ctx, L) {
    if (!Object.keys(L.water).length) return;
    const step = 3, nx = Math.ceil(L.W / step) + 1, ny = Math.ceil(L.H / step) + 1;
    const depth = new Float32Array(nx * ny);
    const canvas = document.createElement('canvas'); canvas.width = nx; canvas.height = ny;
    const g = canvas.getContext('2d'), image = g.createImageData(nx, ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const d = depth[j * nx + i] = CampArt.wetness(L, i * step, j * step);
      image.data.set([112, 140, 140, d > 0 ? 80 + Math.min(70, d) : 0], (j * nx + i) * 4);
    }
    g.putImageData(image, 0, 0);
    ctx.drawImage(canvas, 0, 0, nx * step, ny * step);
    /* curvas de nível da água (quadrados marchantes) */
    for (const [level, width, alpha] of [[0, 1.7, 1], [7, 0.8, 0.55], [17, 0.6, 0.35]]) {
      ctx.strokeStyle = `rgba(58,52,44,${alpha})`; ctx.lineWidth = width; ctx.beginPath();
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const corner = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a * step, b * step, depth[b * nx + a] - level]);
        const cut = [];
        corner.forEach(([ax, ay, av], k) => {
          const [bx, by, bv] = corner[(k + 1) % 4];
          if ((av > 0) !== (bv > 0)) { const t = av / (av - bv); cut.push([ax + (bx - ax) * t, ay + (by - ay) * t]); }
        });
        for (let k = 0; k + 1 < cut.length; k += 2) { ctx.moveTo(...cut[k]); ctx.lineTo(...cut[k + 1]); }
      }
      ctx.stroke();
    }
  }

  /* ---------- ruas ---------- */
  function offset(pts, d) {
    return pts.map(([x, y], i) => {
      const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(pts.length - 1, i + 1)], len = Math.hypot(bx - ax, by - ay) || 1;
      return [x - (by - ay) / len * d, y + (bx - ax) / len * d];
    });
  }
  function roads(ctx, L, p, r) {
    const list = [...L.roads].sort((a, b) => (a.kind === 'asphalt') - (b.kind === 'asphalt'));
    const fill = rd => { ctx.strokeStyle = rd.kind === 'asphalt' ? '#b9ae98' : '#c9a26c'; ctx.lineWidth = rd.w * 2; ctx.lineJoin = 'round'; ctx.beginPath(); rd.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };
    for (const rd of list) for (const d of [-rd.w, rd.w]) p.stroke(offset(rd.pts, d), { w: rd.kind === 'asphalt' ? 1.6 : 1.4, dash: rd.kind === 'asphalt' ? [] : [9, 3, 2, 3] });
    list.forEach(fill);                                        // o miolo apaga as bordas nos cruzamentos
    for (const rd of list) {
      if (rd.kind === 'dirt') for (const d of [-rd.w * 0.45, rd.w * 0.45]) p.stroke(offset(rd.pts, d), { w: 0.9, dash: [16, 5], color: 'rgba(90,62,34,.75)' });   // trilhos das rodas
      if (rd.kind === 'asphalt') p.stroke(rd.pts, { w: 1.3, dash: [14, 10], wobble: 0.5, color: 'rgba(58,42,28,.7)' });
      for (let i = 1; i < rd.pts.length; i++) {
        const [ax, ay] = rd.pts[i - 1], [bx, by] = rd.pts[i], len = Math.hypot(bx - ax, by - ay);
        for (let d = 0; d < len; d += 9) {
          const off = (r() - 0.5) * rd.w * 1.6, x = ax + (bx - ax) * d / len - (by - ay) / len * off, y = ay + (by - ay) * d / len + (bx - ax) / len * off;
          if (rd.kind === 'dirt') { ctx.fillStyle = 'rgba(90,62,34,.55)'; ctx.fillRect(x, y, 1.6, 1.2); }
          else if (r() < [0.03, 0.12, 0.25][L.stage]) p.stroke([[x, y], [x + r(-8, 8), y + r(-8, 8)], [x + r(-12, 12), y + r(-12, 12)]], { w: 0.7 });
        }
      }
    }
  }

  /* ---------- vegetação e lavouras ---------- */
  function tree(ctx, p, r, x, y, s) {
    const lobes = 6 + Math.floor(r() * 3), turn = r() * TAU;
    const at = i => [x + Math.cos(turn + i / lobes * TAU) * s * 0.82, y + Math.sin(turn + i / lobes * TAU) * s * 0.82];
    const crown = () => {
      ctx.beginPath(); ctx.moveTo(...at(0));
      for (let i = 0; i < lobes; i++) {
        const a = turn + (i + 0.5) / lobes * TAU;
        ctx.quadraticCurveTo(x + Math.cos(a) * s * 1.22, y + Math.sin(a) * s * 1.22, ...at(i + 1));
      }
      ctx.closePath();
    };
    ctx.save(); ctx.translate(s * 0.28, s * 0.3); crown(); ctx.fillStyle = 'rgba(58,42,28,.28)'; ctx.fill(); ctx.restore();
    crown(); ctx.fillStyle = r() < 0.5 ? '#cfc59a' : '#c3bd92'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.save(); crown(); ctx.clip(); ctx.lineWidth = 0.7; ctx.strokeStyle = 'rgba(58,42,28,.6)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + s * 0.15 + r(-3, 3), y + s * 0.15 + r(-3, 3), s * (0.25 + i * 0.16), 0.1, 1.5); ctx.stroke(); }
    ctx.restore();
  }
  function fields(ctx, L, p, r) {
    for (const f of L.fields) {
      ctx.fillStyle = ['rgba(120,130,60,.16)', 'rgba(198,160,60,.22)', 'rgba(140,150,80,.12)'][f.crop];
      ctx.fillRect(f.x, f.y, f.w, f.h);
      p.rect(f.x, f.y, f.w, f.h, null, { w: 0.9, dash: [7, 3], wobble: 1.6 });
      for (let y = f.y + 9; y < f.y + f.h - 4; y += 11) {
        p.stroke([[f.x + 5, y + 3], [f.x + f.w - 5, y + 3]], { w: 0.6, color: 'rgba(58,42,28,.4)' });
        for (let x = f.x + 9; x < f.x + f.w - 6; x += 9) {
          if (f.crop === 0) p.stroke([[x - 3, y - 4], [x, y + 2], [x + 3, y - 4]], { w: 0.8, wobble: 0.8 });
          else if (f.crop === 1) p.stroke([[x, y + 2], [x + r(-2, 2), y - 4]], { w: 0.8 });
          else p.circle(x, y - 1, 2.4, null, { w: 0.7 });
        }
      }
    }
  }
  function scatter(ctx, L, p, r) {
    const blocked = (x, y) => CampArt.wetness(L, x, y) > -8 || L.roads.some(rd => CampArt.toLine(x, y, rd.pts) < rd.w + 4) || L.fields.some(f => x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.h);
    ctx.lineCap = 'round';
    for (let i = 0; i < L.W * L.H / 620; i++) {
      const x = r(0, L.W), y = r(0, L.H), inside = CampArt.inClearing(L, x, y) < 0.95;
      if (blocked(x, y)) continue;
      if (inside) { ctx.fillStyle = 'rgba(90,66,40,.45)'; ctx.fillRect(x, y, 1.3, 1.1); if (r() > 0.12) continue; }
      p.stroke([[x - 3, y - 2], [x, y + 2], [x + 1, y - 4], [x + 2, y + 2], [x + 5, y - 2]], { w: 0.6, color: 'rgba(58,52,28,.55)', wobble: 0.5 });
    }
  }

  /* ---------- construções e objetos (planta vista de cima, sombra a sudeste) ---------- */
  function building(ctx, p, r, it, L) {
    const w = it.w, h = it.h, x = -w / 2, y = -h / 2, d = 7;
    const shade = [[x + w, y + d], [x + w + d, y + d * 1.8], [x + w + d, y + h + d], [x + d, y + h + d], [x + d * 0.3, y + h], [x + w, y + h]];
    ctx.beginPath(); shade.forEach((q, i) => i ? ctx.lineTo(...q) : ctx.moveTo(...q)); ctx.fillStyle = 'rgba(58,42,28,.25)'; ctx.fill(); p.hatch(shade, 3);
    const tone = it.timber ? '#d2b384' : { tile: '#d19a7c', shingle: '#cbb08a', metal: '#c2c2b6', flat: '#d3cab2' }[it.roof];
    p.rect(x, y, w, h, tone, { w: 1.7 });
    if (it.roof === 'flat') p.rect(x + 5, y + 5, w - 10, h - 10, null, { w: 0.8 });
    else {
      p.hatch([[x, 0], [x + w, 0], [x + w, y + h], [x, y + h]], it.roof === 'metal' ? 6 : 4.5, 'rgba(58,42,28,.3)');
      p.stroke([[x, 0], [x + w, 0]], { w: 1.7 });
      if (it.roof === 'metal') for (let v = x + 7; v < x + w - 3; v += 7) p.stroke([[v, y + 2], [v, y + h - 2]], { w: 0.55, color: 'rgba(58,42,28,.55)' });
      else for (let v = y + 7, row = 0; v < y + h - 3; v += 7, row++) {
        p.stroke([[x + 2, v], [x + w - 2, v]], { w: 0.55, color: 'rgba(58,42,28,.55)' });
        for (let u = x + 5 + (row % 2) * 5; u < x + w - 4; u += it.roof === 'tile' ? 8 : 13) p.stroke([[u, v - 5], [u, v - 1]], { w: 0.55, wobble: 0.3 });
      }
    }
    if (!it.timber) for (let i = 0; i < L.stage; i++) if (r() < 0.8) p.rect(r(x + 6, x + w - 24), r(y + 6, y + h - 18), r(10, 20), r(7, 13), '#d8ccac', { w: 0.8, dash: [3, 1.5] }); // remendos
    if (L.stage === 2 && !it.timber) for (let i = 0; i < w / 9; i++) { const vx = r(x, x + w), vy = r() < 0.6 ? y + h - r(0, 8) : y + r(0, 8); for (let k = 0; k < 3; k++) p.circle(vx + r(-4, 4), vy + r(-4, 4), r(1.6, 3.2), 'rgba(120,130,70,.55)', { w: 0.5 }); }
    if (it.chimney) { p.rect(w * 0.26, y + h * 0.18, 10, 10, '#b98d72'); p.rect(w * 0.26 + 3, y + h * 0.18 + 3, 4, 4, INK); }
    if (it.porch) { p.rect(x + w * 0.14, y + h, w * 0.72, 17, '#d9c49a'); for (let u = x + w * 0.14 + 6; u < x + w * 0.86; u += 8) p.stroke([[u, y + h + 2], [u, y + h + 15]], { w: 0.55 }); }
    else p.rect(-6, y + h - 1, 12, 5, '#8a6a46', { w: 0.8 });
    if (it.cross) { p.rect(-4, -13, 8, 26, '#7f9a72', { w: 0.8 }); p.rect(-13, -4, 26, 8, '#7f9a72', { w: 0.8 }); }
    if (it.shop) for (let i = 0; i < 6; i++) p.rect(x + w * 0.1 + i * w * 0.8 / 6, y + h, w * 0.8 / 6, 9, i % 2 ? '#e0d4b4' : '#c28c72', { w: 0.7 });
    if (L.solar && it.label === 'Casa sede') for (let i = 0; i < 2; i++) { p.rect(-26 + i * 20, 6, 17, 24, '#7f8a96'); p.stroke([[-17.5 + i * 20, 8], [-17.5 + i * 20, 28]], { w: 0.6 }); }
  }

  function items(ctx, p, r, L) {
    const barrel = (x, y) => { p.circle(x, y, 7, '#c9ba94'); p.circle(x, y, 3.6, null, { w: 0.7 }); };
    const box = (x, y, s) => { p.rect(x - s / 2, y - s / 2, s, s, '#d3bc8e', { w: 1 }); p.stroke([[x - s / 2, y - s / 2], [x + s / 2, y + s / 2]], { w: 0.7 }); p.stroke([[x - s / 2, y + s / 2], [x + s / 2, y - s / 2]], { w: 0.7 }); };
    const logs = (x, y) => { for (const dy of [-7, 0, 7]) { p.rect(x - 15, y + dy - 3.2, 30, 6.4, '#c6a474', { w: 0.9 }); p.circle(x + 15, y + dy, 3.2, '#e2c998', { w: 0.8 }); } };
    const post = (x, y) => p.circle(x, y, 2.6, '#6e5038', { w: 0.8 });
    const wheel = (x, y) => p.rect(x - 6, y - 3, 12, 6, '#4a3a2a', { w: 0.8 });
    const animal = (x, y, fill) => { p.shape([[x - 11, y - 5], [x + 6, y - 6], [x + 9, y - 2], [x + 16, y - 5], [x + 17, y + 3], [x + 9, y + 3], [x + 6, y + 6], [x - 11, y + 5]], fill, { w: 1 }); p.stroke([[x - 11, y], [x - 16, y + 3]], { w: 0.9 }); };
    const vehicle = (it, long) => {
      const len = long ? 100 : 66, x = -len / 2;
      p.rect(x + 6, -10, len, 30, 'rgba(58,42,28,.2)', { w: 0.1 });
      for (const wx of long ? [x + 14, x + 34, x + len - 16] : [x + 13, x + len - 14]) { wheel(wx, -16); wheel(wx, 16); }
      p.rect(x, -15, len, 30, it.wreck ? '#bfa084' : long ? '#bdb48c' : '#c2bb98', { w: 1.5 });
      p.rect(x + len - 30, -13, 20, 26, '#d7ccae'); p.rect(x + len - 13, -12, 6, 24, '#8d9a9a', { w: 0.8 });
      p.rect(x + 4, -11, long ? 62 : 28, 22, null, { w: 0.8 });
      if (long) for (let u = x + 14; u < x + 64; u += 10) p.stroke([[u, -11], [u, 11]], { w: 0.6 });
      if (it.wreck) { p.hatch([[x, -15], [x + len * 0.55, -15], [x + len * 0.35, 15], [x, 15]], 3); for (let i = 0; i < L.stage * 6; i++) p.circle(r(x, x + len), r() < 0.5 ? r(-18, -10) : r(10, 18), r(2, 4.5), 'rgba(120,130,70,.65)', { w: 0.5 }); }
    };
    const DRAW = {
      building: it => building(ctx, p, r, it, L),
      container: () => { p.rect(-37, -12, 86, 36, 'rgba(58,42,28,.22)', { w: 0.1 }); p.rect(-43, -18, 86, 36, '#c4a38a', { w: 1.7 }); for (let u = -35; u < 40; u += 8) p.stroke([[u, -16], [u, 16]], { w: 0.6 }); p.rect(-24, 17, 13, 5, '#8a6a46', { w: 0.8 }); },
      tent: () => { p.rect(-26, -20, 52, 40, '#d3c79f', { w: 1.4 }); p.hatch([[-26, 0], [26, 0], [26, 20], [-26, 20]], 3.5); p.stroke([[-26, 0], [26, 0]], { w: 1.5 }); for (const [x, y] of [[-26, -20], [26, -20], [-26, 20], [26, 20]]) { p.stroke([[x, y], [x * 1.35, y * 1.45]], { w: 0.6 }); post(x * 1.35, y * 1.45); } },
      fire: () => {
        for (let i = 0; i < 11; i++) p.circle(Math.cos(i / 11 * TAU) * 13, Math.sin(i / 11 * TAU) * 13, 3.8, '#c9c0a6', { w: 0.9 });
        p.shape([[-6, 5], [-7, -2], [-2, -3], [0, -11], [4, -3], [7, -5], [6, 5], [0, 8]], '#d07a3a', { w: 1 });
        for (const a of [-0.9, 1.3, 3.3]) { ctx.save(); ctx.translate(Math.cos(a) * 36, Math.sin(a) * 36); ctx.rotate(a + TAU / 4); p.rect(-17, -4, 34, 8, '#c6a474', { w: 1 }); p.circle(17, 0, 4, '#e2c998', { w: 0.8 }); ctx.restore(); }
      },
      well: () => { p.circle(0, 0, 18, '#c9c0a6', { w: 1.4 }); p.circle(0, 0, 11, '#8fa3a3'); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; p.stroke([[Math.cos(a) * 11, Math.sin(a) * 11], [Math.cos(a) * 18, Math.sin(a) * 18]], { w: 0.7 }); } p.rect(-22, -3, 44, 6, '#c6a474', { w: 0.9 }); },
      pool: () => { p.rect(-48, -30, 96, 60, '#d8d0ba', { w: 1.4 }); p.rect(-40, -22, 80, 44, '#a9bcb8'); for (const y of [-11, 2, 13]) p.stroke([[-30, y], [-18, y - 3], [-6, y], [6, y - 3]], { w: 0.6 }); for (let i = 0; i < 9; i++) p.circle(r(-34, 36), r(-17, 17), r(1.5, 3.5), '#9aa06a', { w: 0.6 }); },
      tank: () => { for (const [x, y] of [[-17, -17], [17, -17], [17, 17], [-17, 17]]) post(x, y); p.circle(0, 0, 20, '#b4c0bc', { w: 1.5 }); p.circle(0, 0, 14, null, { w: 0.7 }); p.stroke([[-20, 0], [20, 0]], { w: 0.6 }); },
      silo: () => { p.hatch([[10, -22], [56, 24], [26, 52], [-22, 12]], 3); p.circle(0, 0, 27, '#c9c6b6', { w: 1.7 }); p.circle(0, 0, 18, null, { w: 0.7 }); p.circle(0, 0, 4, INK); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p.stroke([[Math.cos(a) * 4, Math.sin(a) * 4], [Math.cos(a) * 27, Math.sin(a) * 27]], { w: 0.6 }); } },
      corral: () => { p.rect(-65, -41, 130, 82, 'rgba(160,120,70,.22)', { w: 1.2 }); for (let x = -65; x <= 65; x += 21.6) { post(x, -41); post(x, 41); } for (const y of [-14, 14]) { post(-65, y); post(65, y); } animal(-30, -10, '#b9926a'); animal(10, 14, '#e8dfc6'); animal(34, -16, '#8c6a50'); p.rect(-58, 25, 34, 9, '#c6a474', { w: 0.9 }); },
      orchard: () => { for (let x = -48; x <= 48; x += 32) for (let y = -28; y <= 28; y += 28) { tree(ctx, p, r, x, y, 12); p.circle(x - 3, y + 2, 1.6, '#c07a3a', { w: 0.5 }); p.circle(x + 4, y - 3, 1.6, '#c07a3a', { w: 0.5 }); } },
      farm: it => { p.rect(-it.w / 2, -it.h / 2, it.w, it.h, 'rgba(130,100,60,.25)', { w: 1.1 }); for (let y = -it.h / 2 + 9; y < it.h / 2 - 3; y += 11) { p.stroke([[-it.w / 2 + 5, y + 3], [it.w / 2 - 5, y + 3]], { w: 0.7 }); for (let x = -it.w / 2 + 10; x < it.w / 2 - 6; x += 10) p.circle(x, y - 1, 2.8, 'rgba(110,130,60,.6)', { w: 0.7 }); } for (let x = -it.w / 2; x <= it.w / 2; x += 16) { post(x, -it.h / 2 - 4); post(x, it.h / 2 + 4); } },
      shed: () => { DRAW.building({ w: 80, h: 52, roof: 'metal' }); p.rect(-24, 33, 36, 10, '#c6a474', { w: 0.9 }); p.stroke([[-14, 38], [2, 38]], { w: 2 }); p.circle(28, 38, 6, null, { w: 3 }); },
      stall: () => { p.rect(-26, -17, 52, 34, '#e0d4b4', { w: 1.4 }); for (let i = 0; i < 6; i += 2) p.rect(-26 + i * 52 / 6, -17, 52 / 6, 34, '#c28c72', { w: 0.6 }); p.rect(-22, 20, 44, 11, '#c6a474', { w: 0.9 }); for (let i = 0; i < 6; i++) p.circle(-17 + i * 7, 25.5, 2.8, ['#b5654a', '#98a060', '#d0b060'][i % 3], { w: 0.6 }); },
      smoker: () => { p.rect(-24, -15, 48, 30, null, { w: 1.3 }); for (const y of [-8, 0, 8]) p.stroke([[-24, y], [24, y]], { w: 0.8 }); for (let x = -18; x < 20; x += 8) for (const y of [-8, 8]) p.shape([[x, y - 4], [x + 2.5, y], [x, y + 4], [x - 2.5, y]], '#b5775a', { w: 0.6 }); for (let i = 0; i < 3; i++) p.circle(14 + i * 9, -18 - i * 9, 4 + i * 2, null, { w: 0.6 }); },
      baskets: () => { for (const [x, y] of [[-11, -5], [10, -8], [2, 10]]) { p.circle(x, y, 9, '#c9a870'); p.circle(x, y, 6, '#8a6a46', { w: 0.7 }); for (let i = 0; i < 5; i++) p.circle(x + r(-4, 4), y + r(-4, 4), 1.8, '#b5654a', { w: 0.4 }); } },
      drying: () => { p.rect(-31, -18, 62, 36, '#d9c49a', { w: 1.2 }); for (let i = 0; i < 46; i++) p.circle(r(-27, 27), r(-14, 14), r(1.5, 2.8), ['#b5654a', '#c99a50', '#98a060', '#8a6a80'][i % 4], { w: 0.4 }); },
      hives: () => { for (const [x, y] of [[-22, -6], [0, 8], [22, -6]]) { p.rect(x - 8, y - 7, 16, 14, '#e2cf9a'); p.rect(x - 4, y - 4, 8, 8, null, { w: 0.6 }); for (let i = 0; i < 4; i++) p.circle(x + r(-15, 15), y + r(-15, 15), 0.9, INK, { w: 0.4 }); } },
      infirmary: () => {},
      canopy: () => { p.rect(-70, -37, 140, 74, 'rgba(224,214,190,.9)', { w: 1.5, dash: [10, 3] }); p.stroke([[-70, -37], [70, 37]], { w: 0.6 }); p.stroke([[-70, 37], [70, -37]], { w: 0.6 }); for (const x of [-52, 52]) p.circle(x, 0, 6, '#8c8472'); for (const x of [-24, 24]) { p.rect(x - 9, -15, 18, 30, '#c9c0a6', { w: 0.9 }); p.rect(x - 5, -8, 10, 16, '#b5654a', { w: 0.9 }); } },
      court: () => { p.rect(-68, -43, 136, 86, '#d3cab2', { w: 1.3 }); p.rect(-60, -37, 120, 74, null, { w: 0.9 }); p.stroke([[0, -37], [0, 37]], { w: 0.9 }); p.circle(0, 0, 14, null, { w: 0.9 }); for (const s of [-1, 1]) p.rect(s * 60 - (s > 0 ? 10 : 0), -13, 10, 26, null, { w: 0.9 }); },
      generator: () => { p.rect(-28, -20, 56, 40, 'rgba(216,204,172,.7)', { w: 0.9, dash: [6, 3] }); p.rect(-18, -2, 30, 18, '#d0ab5a', { w: 1.4 }); for (let u = -13; u < 9; u += 5) p.stroke([[u, 1], [u, 13]], { w: 0.6 }); p.circle(18, 7, 8, '#9a9688'); p.rect(-20, -18, 34, 12, '#c28c72'); barrel(33, 8); barrel(35, -8); for (let i = 0; i < 3; i++) p.circle(-24 - i * 9, -16 - i * 8, 4 + i * 2, null, { w: 0.6 }); },
      solar: () => { for (const x of [-27, 3]) { p.rect(x, -18, 24, 36, '#8b97a2', { w: 1.3 }); for (const d of [8, 16]) p.stroke([[x + d, -18], [x + d, 18]], { w: 0.5 }); for (const d of [-6, 6]) p.stroke([[x, d], [x + 24, d]], { w: 0.5 }); } },
      windmill: () => { p.rect(-15, -15, 30, 30, null, { w: 1.1 }); p.stroke([[-15, -15], [15, 15]], { w: 0.7 }); p.stroke([[-15, 15], [15, -15]], { w: 0.7 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; p.shape([[0, 0], [Math.cos(a - 0.18) * 24, Math.sin(a - 0.18) * 24], [Math.cos(a + 0.18) * 24, Math.sin(a + 0.18) * 24]], '#d8d2c0', { w: 0.8 }); } p.circle(0, 0, 4, INK); },
      tower: () => { p.hatch([[20, -12], [52, 20], [52, 52], [20, 52], [-12, 20], [20, 20]], 3); p.rect(-21, -21, 42, 42, '#d2b886', { w: 1.6 }); for (let u = -14; u < 20; u += 7) p.stroke([[u, -19], [u, 19]], { w: 0.6 }); for (const [x, y] of [[-21, -21], [21, -21], [21, 21], [-21, 21]]) p.circle(x, y, 4, '#6e5038'); p.circle(0, 0, 5, '#8a9070'); },
      car: it => vehicle(it), truck: () => vehicle({}, true),
      moto: () => { wheel(-13, 0); wheel(13, 0); p.stroke([[-13, 0], [13, 0]], { w: 3 }); p.stroke([[9, -8], [9, 8]], { w: 1.5 }); p.rect(-7, -3, 11, 6, '#8a6a46', { w: 0.8 }); },
      cart: () => { p.rect(-21, -12, 42, 24, '#d2b886', { w: 1.4 }); for (let u = -13; u < 18; u += 8) p.stroke([[u, -12], [u, 12]], { w: 0.6 }); wheel(-4, -16); wheel(-4, 16); p.stroke([[21, -8], [48, -3]], { w: 1.4 }); p.stroke([[21, 8], [48, 3]], { w: 1.4 }); },
      dock: () => { p.rect(-35, -11, 70, 22, '#d2b886', { w: 1.4 }); for (let u = -28; u < 33; u += 7) p.stroke([[u, -11], [u, 11]], { w: 0.7 }); for (const x of [-6, 16, 35]) for (const y of [-12, 12]) post(x, y); },
      boat: () => { const hull = s => [[26 * s, 0], [14 * s, -8 * s], [-4 * s, -11 * s], [-20 * s, -8 * s], [-20 * s, 8 * s], [-4 * s, 11 * s], [14 * s, 8 * s]]; p.shape(hull(1), '#c6a474', { w: 1.5 }); p.shape(hull(0.72), '#e0cfa4', { w: 0.8 }); for (const x of [-7, 8]) p.stroke([[x, -7], [x, 7]], { w: 2.4 }); },
      netrack: () => { p.rect(-31, -13, 62, 26, null, { w: 0.7 }); ctx.save(); ctx.beginPath(); ctx.rect(-31, -13, 62, 26); ctx.clip(); for (let u = -60; u < 60; u += 7) { p.stroke([[u, -13], [u + 26, 13]], { w: 0.45, wobble: 0.4 }); p.stroke([[u + 26, -13], [u, 13]], { w: 0.45, wobble: 0.4 }); } ctx.restore(); for (const x of [-31, 0, 31]) post(x, -13); for (let i = 0; i < 6; i++) p.circle(-24 + i * 10, 17, 2.8, i % 2 ? '#c4653a' : '#e8dfc6', { w: 0.7 }); },
      fishrack: () => { for (const y of [-14, 0, 14]) { p.stroke([[-30, y - 5], [30, y - 5]], { w: 1.1 }); post(-30, y - 5); post(30, y - 5); for (let x = -23; x < 26; x += 9) { p.shape([[x, y - 4], [x + 3, y + 1], [x, y + 6], [x - 3, y + 1]], '#b9c0b8', { w: 0.7 }); p.stroke([[x - 2.5, y + 8], [x, y + 6], [x + 2.5, y + 8]], { w: 0.6 }); } } },
      buoy: () => { p.circle(0, 0, 4.5, '#c4653a', { w: 0.9 }); p.stroke([[-9, 4], [-4, 2], [4, 6], [9, 4]], { w: 0.5 }); },
      hides: it => { p.rect(-22, -17, 44, 34, null, { w: 1.2 }); p.shape([[-13, -11], [-5, -8], [0, -13], [6, -8], [14, -11], [10, 0], [14, 11], [5, 8], [0, 13], [-6, 8], [-14, 11], [-10, 0]], ['#b98f66', '#d5bd92', '#9a7452'][it.tone % 3], { w: 1 }); for (const [x, y] of [[-13, -11], [14, -11], [14, 11], [-14, 11]]) p.stroke([[x, y], [x * 1.6, y * 1.5]], { w: 0.6 }); },
      meatrack: () => { p.stroke([[-28, -6], [28, -6]], { w: 2 }); post(-28, -6); post(28, -6); for (let x = -18; x < 20; x += 12) p.shape([[x - 4, -4], [x + 4, -4], [x + 5, 5], [x, 10], [x - 5, 5]], '#a8624a', { w: 0.9 }); p.rect(-17, 18, 34, 15, '#c6a474'); for (const x of [-9, 7]) p.rect(x - 4, 22, 9, 7, '#a8624a', { w: 0.7 }); },
      kennel: () => { DRAW.building({ w: 28, h: 24, roof: 'shingle', timber: true }); animal(34, 0, '#a5845e'); animal(30, 18, '#6e5642'); },
      scrap: () => { vehicle({ wreck: true }); for (let i = 0; i < 24; i++) { const x = r(42, 84), y = r(-22, 22); p.shape([[x, y], [x + r(4, 14), y + r(-4, 4)], [x + r(2, 10), y + r(4, 10)]], ['#b08a70', '#a9aaa0', '#8f9a9c'][i % 3], { w: 0.8 }); } for (const y of [-12, 0, 12]) { p.rect(-98, y - 4, 48, 8, '#c6a474', { w: 0.9 }); p.circle(-50, y, 4, '#e2c998', { w: 0.7 }); } },
      scarecrow: () => { p.stroke([[-14, 0], [14, 0]], { w: 2 }); p.stroke([[0, -6], [0, 14]], { w: 2 }); p.circle(0, -9, 8, '#d0b060'); p.circle(0, -9, 3.6, null, { w: 0.6 }); },
      hay: () => { p.circle(0, 0, 14, '#d9bd6e', { w: 1.3 }); for (const s of [4, 8, 11]) p.circle(0, 0, s, null, { w: 0.6, wobble: 1.4 }); },
      crate: () => box(0, 0, 15), barrel: () => { barrel(0, 0); if (r() < 0.5) barrel(14, 3); }, logs: () => logs(0, 0),
      tires: () => { for (const [x, y] of [[0, 0], [13, 6]]) { p.circle(x, y, 8, '#7a6c58', { w: 1.2 }); p.circle(x, y, 3.4, '#e4d6b4', { w: 0.8 }); } },
      stump: () => { p.circle(0, 0, 8, '#c6a474'); p.circle(0, 0, 4, null, { w: 0.6 }); },
      rain: () => { p.shape([[-28, -20], [28, -18], [22, 18], [-24, 20]], '#b4c0bc', { w: 1.3 }); for (const [x, y] of [[-28, -20], [28, -18], [22, 18], [-24, 20]]) { p.stroke([[x, y], [0, 0]], { w: 0.6 }); post(x, y); } p.circle(0, 0, 7, '#8fa3a3'); },
      clothes: () => { p.stroke([[-30, 0], [30, 0]], { w: 0.8 }); post(-30, 0); post(30, 0); for (let x = -23; x < 20; x += 15) p.rect(x, 0, 11, 11, ['#b98a78', '#e0d6bc', '#98a4a8', '#a9aa80'][Math.floor(r() * 4)], { w: 0.8 }); }
    };
    for (const it of [...L.items].sort((a, b) => a.y - b.y)) {
      if (!DRAW[it.type]) continue;
      ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a || 0); if (it.s) ctx.scale(it.s, it.s);
      DRAW[it.type](it); ctx.restore();
    }
    return { barrel, box };
  }

  /* ---------- muro, cerca e portão ---------- */
  function defense(ctx, L, p, r) {
    if (!L.defense) return;
    for (const [a, b] of L.edges) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
      ctx.save(); ctx.translate(...a); ctx.rotate(Math.atan2(uy, ux));
      for (let d = 0; d < len - 6;) {
        const size = Math.min(len - d, L.defense === 'fence' ? 24 : L.stage === 2 ? 10 : r(28, 54));
        if (CampArt.wetness(L, a[0] + ux * (d + size / 2), a[1] + uy * (d + size / 2)) < -6) {
          if (L.defense === 'fence') { p.stroke([[d, 0], [d + size, 0]], { w: 0.9 }); p.stroke([[d + size / 2 - 3, -3], [d + size / 2 + 3, 3]], { w: 0.7 }); p.circle(d, 0, 2.6, '#6e5038', { w: 0.8 }); }
          else if (L.stage === 2) { p.circle(d + 5, 3, 5.4, 'rgba(58,42,28,.3)', { w: 0.1 }); p.circle(d + 5, 0, 5.4, '#c6a474', { w: 1.1 }); p.circle(d + 5, 0, 1.6, null, { w: 0.6 }); }
          else {
            const kind = r(), y = r(-6, -3);
            p.rect(d + 3, y + 5, size - 3, 10, 'rgba(58,42,28,.25)', { w: 0.1 });
            p.rect(d + 1, y, size - 3, 10, kind < 0.3 ? '#bfa084' : kind < 0.65 ? '#c2c2b6' : '#c6a474', { w: 1.3 });
            if (kind < 0.3) { p.rect(d + size * 0.55, y + 1, size * 0.25, 8, '#8d9a9a', { w: 0.7 }); for (const u of [d + 7, d + size - 9]) p.rect(u - 4, y - 3, 8, 3, INK, { w: 0.6 }); }
            else for (let u = d + 6; u < d + size - 4; u += kind < 0.65 ? 5 : 11) p.stroke([[u, y + 1], [u, y + 9]], { w: 0.6 });
          }
        }
        d += size;
      }
      ctx.restore();
    }
    const gx = L.cx - L.rx * 1.05;
    for (const s of [-1, 1]) { p.stroke([[gx, L.cy + s * 34], [gx - 26, L.cy + s * 46]], { w: 4 }); p.circle(gx, L.cy + s * 34, 6, '#6e5038'); }
    if (L.defense === 'wall' && L.stage === 2) for (const [x, y] of [[-1.05, -1.07], [1.05, -1.07], [1.05, 1.07], [-1.05, 1.07]]) {
      const px = L.cx + x * L.rx, py = L.cy + y * L.ry;
      p.rect(px - 16, py - 16, 32, 32, '#d2b886', { w: 1.6 }); p.stroke([[px - 16, py - 16], [px + 16, py + 16]], { w: 0.8 }); p.stroke([[px - 16, py + 16], [px + 16, py - 16]], { w: 0.8 });
    }
  }

  /* rosa dos ventos, no canto de baixo */
  function compass(ctx, p, x, y) {
    p.circle(x, y, 20, 'rgba(232,218,184,.85)');
    p.shape([[x, y - 28], [x + 6, y], [x, y + 28], [x - 6, y]], '#d8c59a', { w: 1 });
    p.shape([[x, y - 28], [x + 6, y], [x - 6, y]], INK, { w: 0.8 });
    p.stroke([[x - 24, y], [x + 24, y]], { w: 0.8 });
    Render.kit.text(ctx, 'N', x, y - 40, 16);
  }

  function draw(ctx, map) {
    const L = CampArt.layout(map), r = rng(L.o.seed), p = pen(ctx, r);
    ctx.save();
    ctx.lineJoin = 'round';
    Render.kit.paper(ctx, L.W, L.H);
    /* o pátio é um pouco mais claro e gasto que o entorno */
    ctx.fillStyle = 'rgba(120,130,70,.13)'; ctx.fillRect(0, 0, L.W, L.H);
    const yard = ctx.createRadialGradient(L.cx, L.cy, 20, L.cx, L.cy, L.rx * 1.15);
    yard.addColorStop(0, 'rgba(196,160,104,.45)'); yard.addColorStop(1, 'rgba(196,160,104,0)');
    ctx.fillStyle = yard; ctx.fillRect(L.cx - L.rx * 1.05, L.cy - L.ry * 1.07, L.rx * 2.1, L.ry * 2.14);
    if (L.water.beach) { ctx.fillStyle = 'rgba(225,200,140,.55)'; ctx.fillRect(0, L.water.beach - 4, L.W, 70); }
    water(ctx, L);
    fields(ctx, L, p, r);
    roads(ctx, L, p, r);
    scatter(ctx, L, p, r);
    defense(ctx, L, p, r);
    for (const [x, y, s] of CampArt.treeSpots(L).sort((a, b) => a[1] - b[1])) tree(ctx, p, r, x, y, s * 0.82);
    items(ctx, p, r, L);
    compass(ctx, p, L.W - 46, L.H - 46);
    ctx.restore();
  }

  return { draw };
})();
