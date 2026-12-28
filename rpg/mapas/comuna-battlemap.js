const { chromium } = require('playwright');
function draw(GRID) {
  const G = 70, COLS = 64, ROWS = 56, W = G * COLS, H = G * ROWS;
  const c = document.getElementById('c'); c.width = W; c.height = H; const g = c.getContext('2d');
  let s = 12345; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), R = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
  const TAU = Math.PI * 2;
  const hsl = (h, sa, l, a = 1) => `hsla(${h},${sa}%,${l}%,${a})`;
  const ell = (x, y, rx, ry, fill, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = fill; g.fill(); };
  const poly = p => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); };
  const stroke = (col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); };
  const ln = (x1, y1, x2, y2, col, w) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); stroke(col, w); };
  const along = (pts, step, fn) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / step)); for (let k = 0; k < n; k++) fn(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, Math.atan2(b[1] - a[1], b[0] - a[0])); } };
  const smooth = (p, n = 3) => { for (let t = 0; t < n; t++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(p[p.length - 1]); p = o; } return p; };

  // ---- chão: capim em camadas ----
  g.fillStyle = hsl(84, 38, 34); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 6200; i++) { const x = R(0, W), y = R(0, H), r = R(30, 120); const gr = g.createRadialGradient(x, y, 0, x, y, r); const col = [R(66, 112), R(26, 46), R(22, 40)]; gr.addColorStop(0, hsl(...col, .38)); gr.addColorStop(1, hsl(...col, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 125000; i++) { const x = R(0, W), y = R(0, H), a = R(-2.4, -.7), l = R(4, 13); ln(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, hsl(R(68, 108), R(30, 52), R(20, 48), .55), R(1, 2.2)); }

  for (let i = 0; i < 700; i++) { const x = R(0, W), y = R(0, H), col = pick(['#e8e0b0', '#e7b7c2', '#d9d4ee', '#f0c75e']); for (let k = 0; k < 6; k++) ell(x + R(-22, 22), y + R(-16, 16), 3.2, 3.2, col); }
  for (let i = 0; i < 1500; i++) { const x = R(0, W), y = R(0, H), hu = R(70, 110); ell(x + 5, y + 6, 14, 9, 'rgba(15,30,5,.22)'); for (let k = 0; k < 16; k++) { const a = R(-3, -.15), l = R(10, 26); g.beginPath(); g.moveTo(x + R(-8, 8), y); g.quadraticCurveTo(x + Math.cos(a) * l * .4, y + Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l * .8); stroke(hsl(hu + R(-10, 10), R(32, 50), R(24, 46), .85), 2.4); } }
  const dirt = (x, y, r, a = 1) => { for (let i = 0; i < r * r / 55; i++) { const t = R(0, TAU), d = Math.sqrt(rnd()) * r; ell(x + Math.cos(t) * d, y + Math.sin(t) * d, R(5, 17), R(4, 13), hsl(R(28, 38), R(30, 42), R(34, 50), R(.14, .42) * a), R(0, 3)); } };
  const shadow = (fn, dx = 26, dy = 30, a = .34) => { g.save(); g.shadowColor = `rgba(8,12,4,${a})`; g.shadowBlur = 16; g.shadowOffsetX = dx + 5000; g.shadowOffsetY = dy; g.translate(-5000, 0); g.fillStyle = '#000'; fn(); g.fill(); g.restore(); };
  const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  const planks = (x, y, w, h, vert, base = [28, 34, 38]) => { rect(x, y, w, h); g.fillStyle = hsl(...base); g.fill(); const n = Math.round((vert ? w : h) / 17), st = (vert ? w : h) / n;
    for (let i = 0; i < n; i++) { const l = base[2] + R(-7, 9); g.fillStyle = hsl(base[0] + R(-4, 4), base[1], l); vert ? g.fillRect(x + i * st, y, st - 2, h) : g.fillRect(x, y + i * st, w, st - 2);
      for (let k = 0; k < 3; k++) vert ? ln(x + i * st + R(3, st - 5), y + R(4, h / 2), x + i * st + R(3, st - 5), y + R(h / 2, h - 4), hsl(25, 35, l - 14, .5), 1.2) : ln(x + R(4, w / 2), y + i * st + R(3, st - 5), x + R(w / 2, w - 4), y + i * st + R(3, st - 5), hsl(25, 35, l - 14, .5), 1.2);
      vert ? (ell(x + i * st + st / 2 - 1, y + 7, 2, 2, '#2a1d10'), ell(x + i * st + st / 2 - 1, y + h - 7, 2, 2, '#2a1d10')) : (ell(x + 7, y + i * st + st / 2 - 1, 2, 2, '#2a1d10'), ell(x + w - 7, y + i * st + st / 2 - 1, 2, 2, '#2a1d10')); }
    rect(x, y, w, h); stroke('#2b1c0e', 3.5); };

  const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const boulder = (x, y, r) => { const ang = R(-.3, .3); ell(x + r * .4, y + r * .45, r * 1.1, r * .8, 'rgba(2,24,32,.5)', ang);
    for (let k = 0; k < 90; k++) { const a = R(1.7, 4.6), d = r * R(1, 1.45); ell(x + Math.cos(a) * d, y + Math.sin(a) * d * .8, R(2, 7), R(1.5, 4), `rgba(240,255,252,${R(.35, .9)})`); }
    for (let k = 0; k < 26; k++) { const L = R(r, r * 3.6), oy = R(-r * .9, r * .9); g.beginPath(); g.moveTo(x + r * .5, y + oy * .6); g.quadraticCurveTo(x + L * .6, y + oy * 1.3, x + L, y + oy); stroke(`rgba(232,252,248,${R(.15, .55)})`, R(1.5, 4)); }
    ell(x, y, r, r * .78, hsl(R(30, 50), 10, 40), ang); ell(x - r * .16, y - r * .18, r * .72, r * .5, hsl(40, 10, 55), ang); ell(x - r * .32, y - r * .32, r * .34, r * .2, 'rgba(255,248,230,.45)', ang); if (rnd() < .7) ell(x + R(-r, r) * .3, y - r * .2, r * .38, r * .22, hsl(95, 45, 36, .85), ang); };
  // casas vistas de cima
  const roof = (cx, cy, w, h, ang, type, hue, face = 1) => { g.save(); g.filter = 'blur(9px)'; g.translate(cx + 40, cy + 46); g.rotate(ang); g.fillStyle = 'rgba(8,12,4,.46)'; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); g.save(); g.translate(cx, cy); g.rotate(ang);
    const X = -w / 2, Y = -h / 2;
    { g.restore(); g.save();
      const ca = Math.cos(ang), sa = Math.sin(ang), P = [[X + 10, Y + 10], [-X - 10, Y + 10], [-X - 10, -Y - 10], [X + 10, -Y - 10]].map(([u, v]) => [cx + u * ca - v * sa, cy + u * sa + v * ca]), D = 34;
      for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], nx = b[1] - a[1], ny = a[0] - b[0]; if (ny <= 0) continue;
        const face = [a, b, [b[0], b[1] + D], [a[0], a[1] + D]]; poly(face); g.fillStyle = hsl(27, 34, nx > 0 ? 23 : 31); g.fill(); stroke('#1d1208', 4);
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (k, dy) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + dy];
        for (let k = 22; k < len; k += 24) ln(...at(k / len, 3), ...at(k / len, D - 3), 'rgba(20,10,3,.5)', 2);
        for (let k = 46; k < len - 30; k += 74) { const [wx, wy] = at(k / len, D * .42), gl = g.createRadialGradient(wx, wy + 24, 2, wx, wy + 24, 66); gl.addColorStop(0, 'rgba(255,170,70,0)'); gl.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = gl; g.fillRect(wx - 66, wy - 42, 132, 132);
          poly([at((k - 13) / len, 8), at((k + 13) / len, 8), at((k + 13) / len, 27), at((k - 13) / len, 27)]); g.fillStyle = '#241a10'; g.fill(); stroke('#2b1b0c', 5); ln(...at(k / len, 8), ...at(k / len, 27), '#2b1b0c', 3); }
        for (let k = 8; k < len; k += 26) { const [sx, sy] = at(k / len, D + 3); ell(sx, sy, R(10, 15), R(7, 10), hsl(R(30, 50), 10, R(36, 56))); }
        if (rnd() < .9) for (let k = 20; k < len; k += R(34, 70)) { const [fx, fy] = at(k / len, D + 14), col = pick(['#f2a3b3', '#f4d35e', '#e8e4f4', '#e8743b', '#b69ae0']); for (let m = 0; m < 7; m++) ell(fx + R(-14, 14), fy + R(-7, 7), R(6, 10), R(4, 6), hsl(R(80, 120), 45, R(24, 42)), R(0, 3)); for (let m = 0; m < 5; m++) ell(fx + R(-13, 13), fy + R(-9, 5), 3.6, 3.6, col); }
      }
      g.restore(); g.save(); g.translate(cx, cy); g.rotate(ang); }
    planks(X + w * .25, face > 0 ? Y + h - 8 : Y - 46, w * .5, 54, true, [30, 28, 40]);
    for (const [y0, hh, lk] of [[Y, h / 2, 9], [0, h / 2, -7]]) {
      rect(X, y0, w, hh); g.fillStyle = type === 'metal' ? hsl(hue, 9, 50 + lk) : type === 'palha' ? hsl(42, 40, 44 + lk) : type === 'telha' ? hsl(14, 50, 40 + lk) : hsl(26, 24, 34 + lk); g.fill();
      g.save(); rect(X, y0, w, hh); g.clip();
      if (type === 'metal') { for (let x = X; x < X + w; x += 15) { ln(x, y0, x, y0 + hh, 'rgba(20,20,22,.45)', 3); ln(x + 6, y0, x + 6, y0 + hh, 'rgba(255,255,255,.2)', 3); }
        for (let i = 0; i < 14; i++) ell(R(X, X + w), R(y0, y0 + hh), R(6, 26), R(8, 34), hsl(R(16, 26), 60, R(28, 40), R(.15, .5))); ln(X, y0 + hh * R(.3, .7), X + w, y0 + hh * R(.3, .7), 'rgba(20,20,20,.4)', 3); }
      else if (type === 'palha') { for (let i = 0; i < w * hh / 34; i++) { const x = R(X, X + w), y = R(y0, y0 + hh); ln(x, y, x + R(-4, 4), y + R(10, 24), hsl(R(36, 48), R(35, 55), R(26, 66) + lk, .85), 2.2); } for (let y = y0 + 34; y < y0 + hh; y += 40) ln(X, y, X + w, y + R(-4, 4), 'rgba(50,30,8,.4)', 4); }
      else { const sw = type === 'telha' ? 20 : 30, sh = type === 'telha' ? 26 : 30;
        for (let row = 0, y = y0; y < y0 + hh; y += sh, row++) for (let x = X - (row % 2) * sw / 2; x < X + w; x += sw) { g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + 1, y + sh - 8); g.quadraticCurveTo(x + sw / 2, y + sh + (type === 'telha' ? 5 : -2), x + sw - 1, y + sh - 8); g.lineTo(x + sw - 1, y); g.closePath();
            g.fillStyle = type === 'telha' ? hsl(R(9, 20), R(42, 58), R(33, 49) + lk) : hsl(R(22, 34), R(18, 30), R(27, 43) + lk); g.fill(); stroke('rgba(30,12,4,.55)', 1.6); } }
      for (let i = 0; i < 9; i++) ell(R(X, X + w), R(y0, y0 + hh), R(5, 22), R(4, 14), hsl(R(75, 100), 35, R(25, 40), .4)); g.restore(); }
    for (const [y0, a0, a1] of [[Y, 'rgba(10,5,0,.26)', 'rgba(255,238,195,.34)'], [0, 'rgba(255,220,160,.05)', 'rgba(10,5,0,.42)']]) { const lg = g.createLinearGradient(0, y0, 0, y0 + h / 2); lg.addColorStop(0, a0); lg.addColorStop(1, a1); g.fillStyle = lg; g.fillRect(X, y0, w, h / 2); }
    planks(X - 4, -8, w + 8, 16, false, [26, 26, 28]); for (let x = X + 10; x < X + w; x += 34) { ell(x, -1, 14, 9, type === 'telha' ? '#8e3f2a' : '#5b3b20'); ell(x - 3, -4, 7, 4, 'rgba(255,230,190,.3)'); }
    rect(X, Y, w, h); stroke('#22160b', 5); ln(X + 3, Y + 4, X + w - 3, Y + 4, 'rgba(255,235,200,.35)', 3);
    if (type === 'telha') { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X + w * .74 + 14, Y + 40, 46, 46); rect(X + w * .74, Y + 24, 46, 46); g.fillStyle = '#9a5a44'; g.fill(); stroke('#22160b', 4); ell(X + w * .74 + 23, Y + 47, 13, 13, '#1c130d'); }
    else if (rnd() < .7) { g.save(); g.translate(R(X + 30, X + w - 90), R(Y + 24, Y + 60)); g.rotate(R(-.2, .2)); planks(0, 0, R(50, 70), R(40, 54), true, [200, 10, 42]); g.restore(); }
    g.restore(); };
  const barrel = (x, y, r = 24) => { ell(x + 10, y + 12, r, r, 'rgba(10,8,0,.4)'); ell(x, y, r, r, '#4e321c'); ell(x, y, r - 4, r - 4, '#8a5f38'); for (let k = -2; k <= 2; k++) ln(x + k * 8, y - r + 7, x + k * 8, y + r - 7, 'rgba(40,22,8,.6)', 2); g.beginPath(); g.arc(x, y, r - 7, 0, TAU); stroke('#3a3a3a', 3); };
  const crate = (x, y, z, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.4)'; g.fillRect(-z / 2 + 10, -z / 2 + 12, z, z); planks(-z / 2, -z / 2, z, z, true, [34, 40, 46]); ln(-z / 2 + 4, -z / 2 + 4, z / 2 - 4, z / 2 - 4, '#5a3c20', 7); rect(-z / 2, -z / 2, z, z); stroke('#2b1c0e', 4); g.restore(); };
  const log = (x, y, len, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.38)'; g.fillRect(-len / 2 + 8, -2, len, 24); rect(-len / 2, -13, len, 26); g.fillStyle = '#6a4526'; g.fill(); for (let i = 0; i < 8; i++) ln(R(-len / 2, 0), R(-9, 9), R(0, len / 2), R(-9, 9), 'rgba(35,20,8,.55)', 2); stroke('#2b1c0e', 3); for (const sx of [-len / 2, len / 2]) { ell(sx, 0, 8, 13, '#c29a68'); g.beginPath(); g.ellipse(sx, 0, 4, 7, 0, 0, TAU); stroke('#7d5a34', 2); } g.restore(); };
  const stone = (x, y, r) => { ell(x + r * .35, y + r * .4, r, r * .8, 'rgba(10,8,0,.35)'); const a = R(0, 3); ell(x, y, r, r * .8, hsl(R(30, 60), 8, R(42, 56)), a); ell(x - r * .25, y - r * .25, r * .55, r * .4, 'rgba(255,250,235,.25)', a); };
  const roupa = (x, y, len, a) => { g.save(); g.translate(x, y); g.rotate(a); ell(8, 10, 10, 10, 'rgba(10,8,0,.35)'); ell(len + 8, 10, 10, 10, 'rgba(10,8,0,.35)'); ln(0, 0, len, 0, '#d8d0b8', 2.5); for (let px = 16; px < len - 36; px += 44) { g.fillStyle = 'rgba(10,8,0,.25)'; g.fillRect(px + 12, 14, 32, 26); g.fillStyle = pick(['#c9bda0', '#8d5a4c', '#5f7488', '#a8a26a', '#d8d2c2']); g.fillRect(px, -3, 32, R(26, 40)); } ell(0, 0, 9, 9, '#5d4026'); ell(len, 0, 9, 9, '#5d4026'); g.restore(); };
  const rack = (x, y) => { g.fillStyle = 'rgba(10,8,0,.3)'; g.fillRect(x + 16, y + 16, 150, 70); for (const yy of [y, y + 40]) { ln(x - 8, yy, x + 158, yy, '#4f3319', 8); for (let i = 0; i < 7; i++) { const fx = x + 10 + i * 22; ell(fx, yy + 17, 7, 17, hsl(190, 12, R(58, 72))); poly([[fx - 8, yy + 40], [fx + 8, yy + 40], [fx, yy + 31]]); g.fillStyle = '#8d9ea0'; g.fill(); ln(fx, yy + 6, fx, yy + 28, 'rgba(50,70,75,.6)', 2); } } };
  const pier = (x, y, w, h) => { g.fillStyle = 'rgba(3,18,22,.45)'; g.fillRect(x + 20, y + 30, w, h); planks(x, y, w, h, true, [28, 28, 40]); for (let px = x + 60; px < x + w + 10; px += 130) for (const py of [y, y + h]) { ell(px, py, 14, 14, '#3f2a17'); ell(px, py, 7, 7, '#8d6b45'); } };
  const boat = (x, y, a, L = 200, hue = 24) => { g.save(); g.translate(x, y); g.rotate(a); const hull = k => { g.beginPath(); g.moveTo(-L / 2, -26 * k); g.bezierCurveTo(-L * .1, -52 * k, L * .25, -44 * k, L / 2 * (.9 + .1 * k), 0); g.bezierCurveTo(L * .25, 44 * k, -L * .1, 52 * k, -L / 2, 26 * k); g.closePath(); };
    g.save(); g.translate(14, 20); hull(1); g.fillStyle = 'rgba(3,18,22,.45)'; g.fill(); g.restore(); hull(1); g.fillStyle = hsl(hue, 42, 36); g.fill(); stroke('#22160b', 4); hull(.72); g.fillStyle = hsl(30, 32, 52); g.fill(); stroke('#4a3018', 3);
    for (const bx of [-L * .22, L * .08]) planks(bx, -34, 20, 68, false, [28, 34, 32]); ln(-30, -12, L * .42, 50, '#7a5830', 9); ell(L * .45, 55, 22, 9, '#7a5830', .55); g.restore(); };
  const stake = (x, y, r) => { ell(x + 18, y + 22, r, r, 'rgba(8,10,2,.38)'); ell(x, y, r, r, '#3f2a16'); ell(x - 1, y - 1, r - 4, r - 4, hsl(R(26, 36), R(32, 45), R(38, 54))); g.beginPath(); g.arc(x - 2, y - 2, r * .42, 0, TAU); stroke('rgba(60,35,12,.6)', 2); ell(x - 2, y - 2, 3, 3, '#4a2e14'); if (rnd() < .12) ell(x + R(-6, 6), y + R(-6, 6), 9, 7, 'rgba(90,120,45,.75)'); };
  const canopy = (x, y, r) => { ell(x + r * .42, y + r * .5, r, r * .92, 'rgba(6,14,4,.42)');
    const flor = rnd() < .07, hue = R(72, 128), base = R(22, 32);
    for (let ring = 0; ring < 4; ring++) { const n = [14, 11, 8, 4][ring], d = r * [.74, .5, .28, .1][ring];
      for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-.3, .3), cx = x + Math.cos(a) * d - ring * 3, cy = y + Math.sin(a) * d - ring * 3.5, cr = r * R(.24, .36);
        ell(cx + 3, cy + 4, cr, cr, hsl(hue, 40, base - 8, .7));
        for (let k = 0; k < cr * 1.3; k++) { const t = R(0, TAU), q = Math.sqrt(rnd()) * cr, lx = cx + Math.cos(t) * q, ly = cy + Math.sin(t) * q, lit = (-(lx - cx) - (ly - cy)) / cr * 7; ell(lx, ly, R(5, 9), R(2.5, 4.5), hsl(hue + R(-10, 10) - lit * .8, R(34, 54), base + ring * 6 + lit + R(-5, 6)), R(0, 3)); } } }
    if (flor) { const col = pick(['#f3a6c0', '#f6d365', '#f08a5d']); for (let k = 0; k < r * 1.6; k++) { const a = R(0, TAU), d = Math.sqrt(rnd()) * r * .8; ell(x + Math.cos(a) * d - 8, y + Math.sin(a) * d - 8, R(2.5, 5), R(2.5, 5), col); } }
    const hl = g.createRadialGradient(x - r * .4, y - r * .45, 0, x - r * .4, y - r * .45, r); hl.addColorStop(0, 'rgba(255,238,150,.22)'); hl.addColorStop(1, 'rgba(255,238,150,0)'); ell(x, y, r, r, hl); };
  const bush = (x, y, r) => { ell(x + 8, y + 10, r, r * .9, 'rgba(6,14,4,.4)'); for (let k = 0; k < r * 2.4; k++) { const t = R(0, TAU), q = Math.sqrt(rnd()) * r; ell(x + Math.cos(t) * q, y + Math.sin(t) * q, R(5, 9), R(3, 5), hsl(R(75, 115), R(35, 55), R(22, 46)), R(0, 3)); } };
  const palm = (x, y, r) => { ell(x + r * .5, y + r * .6, r * .8, r * .6, 'rgba(6,14,4,.35)'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R(-.25, .25), ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r, mx = x + Math.cos(a) * r * .6, my = y + Math.sin(a) * r * .6 - 8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx - Math.sin(a) * r * .28, my + Math.cos(a) * r * .28, ex, ey); g.quadraticCurveTo(mx + Math.sin(a) * r * .28, my - Math.cos(a) * r * .28, x, y); g.fillStyle = hsl(R(80, 105), R(40, 55), R(28, 44)); g.fill(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, ex, ey); stroke('rgba(225,235,150,.45)', 2.5); } ell(x, y, 12, 12, '#6d4c2c'); };
  // ---------- planta tirada da imagem de satélite: S() converte o print em pixels do mapa ----------
  const S = (x, y) => [(x - 130) * 6, (y - 560) * 6], Sa = a => a.map(p => S(...p));
  const path = p => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); };
  const oldShore = smooth(Sa([[60, 1075], [130, 1008], [200, 952], [262, 932], [340, 962], [428, 984], [505, 1025], [572, 1074], [596, 1112], [620, 1170], [632, 1240], [630, 1320]]), 4);
  const shore = smooth(Sa([[60, 1052], [130, 984], [200, 927], [268, 904], [340, 932], [412, 957], [492, 997], [562, 1048], [600, 1098], [634, 1160], [650, 1235], [648, 1320]]), 4);
  const lake = [...shore, S(60, 1340)];
  const clearing = smooth(Sa([[445, 808], [500, 774], [562, 786], [570, 828], [535, 868], [598, 858], [628, 900], [578, 950], [604, 1012], [600, 1050], [545, 1030], [470, 985], [418, 968], [382, 925], [338, 880], [348, 840], [388, 840], [430, 872], [445, 808]]), 3);
  const creek = smooth(Sa([[352, 540], [372, 640], [340, 720], [330, 800], [300, 860], [318, 905], [305, 945]]), 4);
  const trails = [
    smooth(Sa([[95, 990], [190, 915], [270, 880], [350, 895], [420, 935], [500, 940], [545, 985], [600, 1020], [648, 1060], [672, 1085]]), 3),
    smooth(Sa([[500, 940], [480, 880], [470, 820], [480, 750], [450, 680], [470, 610], [440, 540]]), 3),
    smooth(Sa([[545, 930], [590, 870], [640, 800], [680, 770]]), 3),
    smooth(Sa([[420, 935], [360, 850], [350, 790], [390, 750]]), 3),
    smooth(Sa([[600, 870], [670, 880], [720, 930], [700, 990]]), 3)];
  trails.forEach(p => along(p, 14, (x, y) => dirt(x + R(-6, 6), y + R(-6, 6), 30, .8)));
  // terra batida entre as construções
  for (const [x, y, r] of [[500, 935, 330], [545, 975, 270], [470, 915, 240], [515, 900, 220], [460, 955, 170], [580, 960, 160]]) { dirt(...S(x, y), r, 1); dirt(...S(x, y), r * .8, 1); }
  // ---- hortas pequenas e espalhadas ----
  const bed = (sx, sy, w, h, a, kind) => { const [x, y] = S(sx, sy); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = hsl(26, 37, 24); g.fillRect(-w / 2, -h / 2, w, h); for (let yy = -h / 2 + 18; yy < h / 2; yy += 34) { ln(-w / 2 + 8, yy, w / 2 - 8, yy, hsl(24, 38, 33), 18); for (let xx = -w / 2 + 20; xx < w / 2 - 10; xx += 28) { const hue = kind ? R(62, 78) : R(90, 125); for (let k = 0; k < 7; k++) { const t = k / 7 * TAU + R(-.3, .3); ell(xx + Math.cos(t) * 8, yy + Math.sin(t) * 8, 10, kind ? 3.5 : 6, hsl(hue, R(36, 56), R(28, 50)), t); } } } g.restore(); };
  bed(478, 838, 340, 190, -.35, 0); bed(522, 812, 250, 150, -.35, 1); bed(565, 898, 190, 150, .2, 0); bed(400, 885, 210, 120, .5, 1);
  // ---- riacho do morro ----
  path(creek); stroke('#8b7047', 74); path(creek); stroke('#4f8f88', 46); path(creek); stroke('#1e6470', 22);
  along(creek, 26, (x, y) => { ln(x - 8, y, x + 6, y + 9, 'rgba(225,250,245,.55)', 2.5); for (const d of [-1, 1]) if (rnd() < .5) stone(x + d * R(28, 44), y + R(-10, 10), R(7, 17)); });
  // ---- lagoa salobra, com o mar alto ----
  g.save(); g.filter = 'blur(14px)'; path(shore); stroke('rgba(60,45,20,.6)', 90); g.restore();
  path(shore); stroke('#b59a66', 66);
  g.save(); poly(lake); g.clip(); g.fillStyle = '#2b6b6c'; g.fillRect(0, 0, W, H);
  const fade = (w, col, blur) => { g.save(); g.filter = `blur(${blur}px)`; path(shore); stroke(col, w); g.restore(); };
  g.save(); g.filter = 'blur(120px)'; poly(smooth(Sa([[60, 1180], [220, 1045], [330, 1060], [480, 1130], [580, 1200], [610, 1330], [60, 1340]]))); g.fillStyle = 'rgba(10,38,58,.92)'; g.fill(); g.restore();
  fade(380, 'rgba(84,150,126,.55)', 34); fade(150, 'rgba(150,180,128,.6)', 20);
  // praia antiga e trapiche, agora debaixo d'água
  path(oldShore); stroke('rgba(206,186,130,.45)', 62);
  g.save(); g.globalAlpha = .5; { const [x, y] = S(572, 1072); g.translate(x, y); g.rotate(2.06); planks(0, -38, 300, 76, true, [34, 26, 34]); for (let u = 20; u <= 290; u += 90) for (const v of [-40, 40]) ell(u, v, 13, 13, '#2c1d10'); } g.restore();
  g.save(); g.filter = 'blur(2px)'; { const [x, y] = S(550, 1095); for (let i = 0; i < 26; i++) ell(x + R(-120, 140), y + R(-120, 160), R(10, 30), R(8, 20), 'rgba(40,70,60,.35)', R(0, 3)); } g.restore();
  for (let i = 0; i < 1500; i++) { const x = R(0, W), y = R(2000, H), w = R(16, 50); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - R(3, 8), x + w, y); stroke(rnd() < .5 ? 'rgba(190,230,222,.16)' : 'rgba(4,30,44,.2)', R(1.5, 3.5)); }
  for (let i = 0; i < 34; i++) { const x = R(100, 3300), y = R(3000, H - 80), a = R(0, TAU); g.save(); g.translate(x, y); g.rotate(a); ell(0, 0, 17, 5.5, 'rgba(3,22,34,.55)'); poly([[-14, 0], [-27, -8], [-27, 8]]); g.fillStyle = 'rgba(3,22,34,.55)'; g.fill(); g.restore(); }
  g.restore();
  path(shore); g.setLineDash([24, 14, 9, 18]); stroke('rgba(230,248,238,.6)', 6); g.setLineDash([]);
  along(shore, 26, (x, y) => { const k = rnd(); if (k < .3) stone(x + R(-22, 22), y + R(-26, 6), R(7, 20)); else if (k < .55) for (let n = 0; n < 8; n++) { const gx = x + R(-20, 20), gy = y + R(-26, 4); ln(gx, gy, gx + R(-8, 8), gy - R(16, 36), hsl(R(68, 100), R(34, 52), R(30, 50)), 3); } });
  // ---- objetos da vila ----
  const net = (sx, sy, a) => { g.save(); g.translate(...S(sx, sy)); g.rotate(a); g.fillStyle = 'rgba(190,180,150,.2)'; g.fillRect(0, 0, 180, 100); for (let i = 0; i <= 180; i += 14) { ln(i, 0, i - 20, 100, 'rgba(225,215,180,.6)', 1.4); ln(i - 20, 0, i, 100, 'rgba(225,215,180,.6)', 1.4); } rect(0, 0, 180, 100); stroke('#6b4a2a', 6); g.restore(); };
  net(462, 952, .45); rack(...S(503, 968));
  // fogo coberto
  { const [x, y] = S(490, 920); for (let k = 0; k < 11; k++) stone(x + Math.cos(k / 11 * TAU) * 46, y + Math.sin(k / 11 * TAU) * 46, 15); ell(x, y, 38, 38, '#2a2320'); for (const [r, col] of [[20, '#b84a1a'], [11, '#e8862a']]) ell(x, y, r, r * .8, col); log(x - 100, y, 110, 1.57); log(x, y + 92, 120, 0); log(x + 100, y, 110, 1.57); }
  for (const [x, y] of [[522, 938], [526, 927], [578, 990], [452, 902]]) barrel(...S(x, y), R(19, 24));
  for (const [x, y, z] of [[516, 975, 44], [452, 915, 38], [662, 765, 46]]) crate(...S(x, y), z, R(-.4, .4));
  for (let j = 0; j < 4; j++) log(S(596, 940)[0], S(596, 940)[1] + j * 28, 120, -.1);
  roupa(...S(548, 872), 210, .25);
  // ---- construções ----
  // as duas que já existem: a redonda na clareira e a casa na mata
  const HOUSES = [];
  const add = (sx, sy, a, w, h, type, hue = 0) => HOUSES.push([...S(sx, sy), a, w, h, type, hue]);
  add(685, 742, .5, 260, 190, 'metal', 205);
  // casas novas, em degraus na encosta
  add(418, 790, .35, 190, 140, 'palha'); add(372, 735, -.1, 175, 135, 'madeira'); add(505, 728, -.15, 200, 140, 'palha'); add(590, 790, .45, 185, 135, 'madeira'); add(645, 868, .9, 180, 135, 'metal', 40); add(405, 945, .55, 170, 125, 'madeira');
  HOUSES.forEach(([x, y]) => dirt(x, y, 150, .6));
  HOUSES.forEach(([x, y, a, w, h, type, hue]) => roof(x, y, w, h, a, type, hue, 1));
  { const [x, y] = S(542, 955), r = 165; g.save(); g.filter = 'blur(10px)'; ell(x + 44, y + 52, r, r, 'rgba(8,12,4,.5)'); g.restore();
    ell(x, y + 26, r, r, '#3f2a18');
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU; poly([[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(b) * r, y + Math.sin(b) * r]]); g.fillStyle = hsl(15, 48, 42 - Math.cos((a + b) / 2 - 4) * -11); g.fill(); stroke('#2a150a', 3); }
    for (let k = 34; k < r; k += 26) for (let t = 0; t < TAU; t += 22 / k) { g.beginPath(); g.arc(x + Math.cos(t) * k, y + Math.sin(t) * k, 11, t - .9, t + .9); stroke('rgba(50,18,6,.5)', 2); }
    ell(x, y, 24, 24, '#5b3b20'); ell(x - 6, y - 7, 11, 9, '#b9895a'); }
  // ---- Castelinho em ruínas ----
  { const [x, y] = S(682, 1062); dirt(x, y, 220, .9); g.save(); g.translate(x, y); g.rotate(-.18);
    g.save(); g.filter = 'blur(12px)'; g.fillStyle = 'rgba(8,12,4,.55)'; g.fillRect(-120, -100, 340, 320); g.restore();
    g.fillStyle = '#4f4434'; g.fillRect(-150, -140, 300, 280);
    for (let i = 0; i < 240; i++) ell(R(-140, 140), R(-130, 130), R(3, 11), R(3, 8), hsl(R(30, 50), 10, R(24, 46)), R(0, 3));
    for (let i = 0; i < 6; i++) planks(-110 + i * 16, 20 + R(-10, 10), 13, R(60, 100), true, [26, 30, 30]);
    const block = (bx, by) => { const w = R(30, 46), h = R(24, 36); g.fillStyle = 'rgba(8,8,4,.45)'; g.fillRect(bx - w / 2 + 12, by - h / 2 + 16, w, h); g.fillStyle = hsl(R(28, 42), R(10, 20), R(42, 60)); g.fillRect(bx - w / 2, by - h / 2, w, h); g.strokeStyle = '#2d261c'; g.lineWidth = 3; g.strokeRect(bx - w / 2, by - h / 2, w, h); };
    for (let u = -150; u <= 150; u += 34) { block(u, -140); if (u < -20 || u > 70) block(u, 140); }
    for (let v = -106; v <= 106; v += 34) { block(-150, v); if (v < 40) block(150, v); }
    for (let u = -150; u <= -10; u += 34) block(u, -8);
    for (const [u, v] of [[-150, -140], [150, -140], [-150, 140]]) { ell(u + 14, v + 18, 52, 52, 'rgba(8,8,4,.45)'); ell(u, v, 52, 52, '#776c58'); for (let k = 0; k < 9; k++) block(u + Math.cos(k / 9 * TAU) * 40, v + Math.sin(k / 9 * TAU) * 40); ell(u, v, 24, 24, '#2b251c'); }
    for (let i = 0; i < 46; i++) block(R(100, 260), R(90, 230));
    for (let i = 0; i < 380; i++) { const e = rnd() < .5, u = e ? pick([-150, 150]) + R(-30, 30) : R(-160, 160), v = e ? R(-150, 150) : pick([-140, 140]) + R(-28, 28); if (u > -40 && v > -40) continue; ell(u, v, R(5, 10), R(3, 6), hsl(R(80, 125), 45, R(20, 40)), R(0, 3)); }
    g.restore(); }
  // ---- canoas escondidas ----
  { const [x, y] = S(232, 945); boat(x, y, -.55, 190, 28); boat(x + 110, y - 8, -.3, 170, 90); }
  boat(...S(352, 965), .3, 160, 200);
  // ---- mata ----
  const canopyPts = [];
  const near = (p, x, y, m) => p.some(q => Math.hypot(x - q[0], y - q[1]) < m);
  const dense = p => { const o = []; along(p, 30, (x, y) => o.push([x, y])); return o; };
  const T = trails.map(dense), C = dense(creek), Sh = dense(shore), Cl = dense(clearing);
  const [RX, RY] = S(542, 955), [KX, KY] = S(682, 1062), canoes = [S(232, 945), S(262, 935), S(352, 965)];
  const free = (x, y, r) => inPoly(x, y, lake) || near(Sh, x, y, r * .75) || inPoly(x, y, clearing) || near(Cl, x, y, r * .7) || T.some(p => near(p, x, y, r * .55)) || near(C, x, y, r * .7) || HOUSES.some(h => Math.hypot(x - h[0], y - h[1]) < h[3] * .55 + r * .6) || Math.hypot(x - RX, y - RY) < 170 + r * .8 || Math.hypot(x - KX, y - KY) < 230 + r * .6 || near(canoes, x, y, r * .8 + 50);
  for (let i = 0; i < 30000; i++) { const x = R(-60, W + 60), y = R(-60, H + 60), r = R(54, 108); if (free(x, y, r)) continue; if (canopyPts.some(p => Math.hypot(x - p[0], y - p[1]) < (r + p[2]) * .6)) continue; canopyPts.push([x, y, r]); }
  canopyPts.sort((a, b) => a[1] - b[1]).forEach(p => canopy(...p));
  // bananeiras e palmeiras
  for (const [sx, sy, n] of [[668, 1112, 14], [150, 975, 9], [720, 800, 7], [625, 985, 5]]) for (let i = 0; i < n; i++) palm(...S(sx + R(-30, 30), sy + R(-24, 24)), R(55, 90));
  // árvores soltas e moitas na clareira
  for (const [x, y, r] of [[537, 800, 62], [548, 835, 74], [447, 958, 58], [458, 940, 50], [600, 965, 80], [590, 1000, 66], [360, 862, 56]]) canopy(...S(x, y), r);
  for (let i = 0, n = 0; i < 900 && n < 60; i++) { const x = R(S(340, 0)[0], S(625, 0)[0]), y = R(S(0, 778)[1], S(0, 1030)[1]); if (!inPoly(x, y, clearing) || HOUSES.some(h => Math.hypot(x - h[0], y - h[1]) < 170) || Math.hypot(x - RX, y - RY) < 260 || T.some(p => near(p, x, y, 60)) || inPoly(x, y, lake)) continue; n++; bush(x, y, R(12, 26)); }
  // vigia no Castelinho e no morro
  { const [x, y] = S(690, 640); shadow(() => rect(x - 70, y - 70, 140, 140), 34, 38, .5); planks(x - 70, y - 70, 140, 140, true, [30, 30, 36]); for (const [u, v] of [[-70, -70], [70, -70], [-70, 70], [70, 70]]) stake(x + u, y + v, 17); rect(x - 55, y - 55, 110, 110); stroke('#5a3c20', 7); }
  // ---- luz ----
  const copy = document.createElement('canvas'); copy.width = W; copy.height = H; copy.getContext('2d').drawImage(c, 0, 0);
  g.filter = 'saturate(.94) contrast(1.05) brightness(.99)'; g.drawImage(copy, 0, 0); g.filter = 'none';
  g.globalCompositeOperation = 'soft-light'; const sun = g.createLinearGradient(0, 0, W, H); sun.addColorStop(0, 'rgba(255,200,110,.45)'); sun.addColorStop(.5, 'rgba(230,170,140,.12)'); sun.addColorStop(1, 'rgba(50,60,150,.55)'); g.fillStyle = sun; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  g.save(); g.filter = 'blur(70px)'; for (const [x, y, rx, ry] of [[500, 300, 520, 280], [3900, 3500, 520, 300]]) ell(x, y, rx, ry, 'rgba(10,20,50,.24)', -.4); g.restore();
  const vg = g.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, W * .68); vg.addColorStop(0, 'rgba(10,8,20,0)'); vg.addColorStop(1, 'rgba(20,10,35,.34)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  if (GRID) { for (let x = G; x < W; x += G) ln(x, 0, x, H, 'rgba(10,8,4,.16)', 2); for (let y = G; y < H; y += G) ln(0, y, W, y, 'rgba(10,8,4,.16)', 2); }
  if (GRID === 2) { [['Castelinho (ruína)', 682, 1018], ['Casa comunal', 542, 1000], ['Fogo coberto', 470, 903], ['Horta', 500, 822], ['Casas na encosta', 505, 695], ['Casa velha da mata', 700, 712], ['Vigia do morro', 690, 615], ['Riacho: água doce', 290, 760], ['Canoas escondidas', 250, 985], ['Trapiche submerso', 505, 1125], ['Trilha para Ratones', 440, 590], ['Lagoa salgada', 320, 1140]].forEach(([t, x, y]) => { g.font = 'bold 66px DejaVu Serif, serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = 'rgba(25,16,8,.9)'; g.strokeText(t, ...S(x, y)); g.fillStyle = '#fff4dc'; g.fillText(t, ...S(x, y)); }); }
}
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<canvas id="c"></canvas>'); const fs = require('fs');
  for (const [mode, f, w] of [[0, 'comuna-battlemap.jpg', 4480], [1, 'comuna-battlemap-grade.jpg', 4480], [2, 'comuna-battlemap-nomes.jpg', 2400]]) {
    await p.evaluate(`(${draw})(${mode})`);
    const u = await p.evaluate(w => { const c = document.getElementById('c'), o = document.createElement('canvas'); o.width = w; o.height = w * c.height / c.width; o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', .87); }, w);
    fs.writeFileSync(__dirname + '/' + f, Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log(errs); await b.close();
})();
