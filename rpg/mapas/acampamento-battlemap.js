const { chromium } = require('playwright');
function draw() {
  const G = 70, COLS = 52, ROWS = 38, W = G * COLS, H = G * ROWS;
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
  g.fillStyle = hsl(78, 28, 30); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 4200; i++) { const x = R(0, W), y = R(0, H), r = R(30, 120); const gr = g.createRadialGradient(x, y, 0, x, y, r); const col = [R(62, 98), R(22, 40), R(20, 42)]; gr.addColorStop(0, hsl(...col, .38)); gr.addColorStop(1, hsl(...col, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 85000; i++) { const x = R(0, W), y = R(0, H), a = R(-2.4, -.7), l = R(4, 13); ln(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, hsl(R(60, 95), R(25, 45), R(18, 52), .55), R(1, 2.2)); }

  for (let i = 0; i < 420; i++) { const x = R(0, W), y = R(0, H), col = pick(['#e8e0b0', '#e7b7c2', '#d9d4ee', '#f0c75e']); for (let k = 0; k < 6; k++) ell(x + R(-22, 22), y + R(-16, 16), 3.2, 3.2, col); }
  // ---- terra: terreiro e trilhas ----
  const dirt = (x, y, r, a = 1) => { for (let i = 0; i < r * r / 55; i++) { const t = R(0, TAU), d = Math.sqrt(rnd()) * r; ell(x + Math.cos(t) * d, y + Math.sin(t) * d, R(5, 17), R(4, 13), hsl(R(28, 38), R(30, 42), R(34, 50), R(.14, .42) * a), R(0, 3)); } };
  const main = smooth([[-40, 1360], [300, 1340], [700, 1330], [1200, 1340], [1650, 1330], [2200, 1335], [2700, 1345], [3080, 1340]]);
  const cross = smooth([[1650, 470], [1640, 900], [1650, 1330], [1660, 1800], [1650, 2240]]);
  const north = smooth([[720, 835], [1200, 825], [1650, 835], [2000, 800], [2500, 790], [2850, 800]]);
  const south = smooth([[720, 1860], [1200, 1870], [1650, 1855], [2100, 1870], [2650, 1860]]);
  const roads = [main, cross, north, south];
  dirt(1650, 1330, 360, 1); dirt(1650, 1330, 250, 1); dirt(1500, 1260, 200, .7); dirt(1820, 1420, 200, .7);
  roads.forEach((p, i) => along(p, 15, (x, y) => dirt(x + R(-6, 6), y + R(-6, 6), i ? 40 : 60, i ? .7 : .85)));
  for (const [hx, hy, ry] of [[860,620,835],[1240,620,830],[2070,590,800],[2440,590,795],[870,1010,835],[1240,1010,830],[870,1650,1860],[1240,1650,1870],[2070,1650,1870],[2440,1650,1865]]) along([[hx, hy + (ry > hy ? 110 : -110)], [hx, ry]], 16, (x, y) => dirt(x + R(-5, 5), y, 24, .7));
  along([[2350, 1170], [2350, 1335]], 16, (x, y) => dirt(x, y, 30, .8));
  for (let i = 0; i < 4200; i++) { const p = pick(roads), q = pick(p), x = q[0] + R(-48, 48), y = q[1] + R(-48, 48), r = R(1.5, 5); ell(x + 2, y + 2, r, r * .8, 'rgba(30,20,8,.3)'); ell(x, y, r, r * .8, hsl(34, R(10, 25), R(45, 65))); }

  // ---- mar, areia, espuma ----
  const coast = smooth([[3150, -60], [3070, 250], [3160, 520], [3040, 800], [3000, 1100], [3060, 1340], [2990, 1580], [3090, 1850], [3050, 2150], [3170, 2420], [3100, 2720]], 4);
  along(coast, 14, (x, y) => { for (let i = 0; i < 8; i++) ell(x - R(0, 95), y + R(-14, 14), R(9, 24), R(7, 18), hsl(R(38, 46), R(30, 45), R(48, 66), .55)); });
  for (let i = 0; i < 2200; i++) { const q = pick(coast); ell(q[0] - R(4, 100), q[1] + R(-12, 12), R(1, 4), R(1, 3), hsl(36, 20, R(35, 75), .8)); }
  const sea = () => poly([...coast, [W + 50, H + 80], [W + 50, -80]]);
  g.save(); sea(); g.clip(); const gr = g.createLinearGradient(2990, 0, W, 0); gr.addColorStop(0, '#5f8f87'); gr.addColorStop(.25, '#356a6e'); gr.addColorStop(1, '#173b47'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2400; i++) { const x = R(2950, W), y = R(0, H); ell(x, y, R(14, 60), R(4, 14), hsl(R(180, 200), 35, R(16, 48), .22), R(-.2, .2)); }
  for (let i = 0; i < 850; i++) { const x = R(3080, W), y = R(0, H), w = R(16, 46); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - R(5, 10), x + w, y); stroke('rgba(200,230,225,.22)', 2.5); }
  for (const [off, a, w] of [[6, .85, 7], [30, .45, 4], [62, .22, 3]]) along(coast, 22, (x, y) => { if (rnd() < .8) { g.beginPath(); g.moveTo(x + off + R(-5, 5), y); g.quadraticCurveTo(x + off + R(-12, 12), y + 14, x + off + R(-5, 5), y + 28); stroke(`rgba(232,244,238,${a})`, R(w * .5, w)); } });
  g.restore();

  // ---- sombras e objetos ----
  const shadow = (fn, dx = 26, dy = 30, a = .34) => { g.save(); g.shadowColor = `rgba(8,12,4,${a})`; g.shadowBlur = 16; g.shadowOffsetX = dx + 5000; g.shadowOffsetY = dy; g.translate(-5000, 0); g.fillStyle = '#000'; fn(); g.fill(); g.restore(); };
  const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  const planks = (x, y, w, h, vert, base = [28, 34, 38]) => { rect(x, y, w, h); g.fillStyle = hsl(...base); g.fill(); const n = Math.round((vert ? w : h) / 17), st = (vert ? w : h) / n;
    for (let i = 0; i < n; i++) { const l = base[2] + R(-7, 9); g.fillStyle = hsl(base[0] + R(-4, 4), base[1], l); vert ? g.fillRect(x + i * st, y, st - 2, h) : g.fillRect(x, y + i * st, w, st - 2);
      for (let k = 0; k < 3; k++) vert ? ln(x + i * st + R(3, st - 5), y + R(4, h / 2), x + i * st + R(3, st - 5), y + R(h / 2, h - 4), hsl(25, 35, l - 14, .5), 1.2) : ln(x + R(4, w / 2), y + i * st + R(3, st - 5), x + R(w / 2, w - 4), y + i * st + R(3, st - 5), hsl(25, 35, l - 14, .5), 1.2);
      vert ? (ell(x + i * st + st / 2 - 1, y + 7, 2, 2, '#2a1d10'), ell(x + i * st + st / 2 - 1, y + h - 7, 2, 2, '#2a1d10')) : (ell(x + 7, y + i * st + st / 2 - 1, 2, 2, '#2a1d10'), ell(x + w - 7, y + i * st + st / 2 - 1, 2, 2, '#2a1d10')); }
    rect(x, y, w, h); stroke('#2b1c0e', 3.5); };

  // roças
  const bed = (x, y, w, h, kind) => { g.save(); g.translate(x, y);
    rect(-16, -16, w + 32, h + 32); g.fillStyle = hsl(28, 34, 30); g.fill(); rect(-8, -8, w + 16, h + 16); g.fillStyle = hsl(26, 36, 23); g.fill();
    for (let yy = 26; yy < h; yy += 48) { g.fillStyle = hsl(24, 38, 30); g.fillRect(2, yy - 15, w - 4, 30); for (let i = 0; i < w / 3; i++) ell(R(4, w - 4), yy + R(-13, 13), R(3, 8), R(3, 6), hsl(R(22, 34), R(30, 45), R(18, 36), .8));
      for (let xx = 24; xx < w - 14; xx += 40) { ell(xx + 6, yy + 8, 15, 11, 'rgba(10,8,0,.35)');
        const hue = kind === 'milho' ? R(62, 78) : kind === 'abobora' ? R(95, 115) : R(85, 125), n = kind === 'milho' ? 6 : 9;
        for (let k = 0; k < n; k++) { const a = k / n * TAU + R(-.3, .3), l = kind === 'milho' ? R(15, 22) : R(8, 12); ell(xx + Math.cos(a) * l * .7, yy + Math.sin(a) * l * .7, l * .75, kind === 'milho' ? 3.8 : l * .5, hsl(hue, R(35, 55), R(30, 52)), a); }
        ell(xx, yy, 4, 4, kind === 'milho' ? '#d9b84e' : hsl(hue, 45, 60)); if (kind === 'abobora' && rnd() < .5) { ell(xx + 12, yy + 7, 9, 8, '#d9822f'); ell(xx + 10, yy + 5, 3, 3, '#f0b25c'); } } }
    g.restore();
    for (const [a, b, c, d] of [[x - 22, y - 22, x + w + 22, y - 22], [x - 22, y + h + 22, x + w + 22, y + h + 22], [x - 22, y - 22, x - 22, y + h + 22], [x + w + 22, y - 22, x + w + 22, y + h + 22]]) { ln(a + 6, b + 8, c + 6, d + 8, 'rgba(10,8,0,.3)', 7); ln(a, b, c, d, '#8a6a42', 6); along([[a, b], [c, d]], 62, (px, py) => { ell(px, py, 8, 8, '#5d4026'); ell(px - 1, py - 1, 4, 4, '#a98658'); }); ell(c, d, 8, 8, '#5d4026'); } };
  bed(730, 2040, 340, 210, 'milho'); bed(1170, 2040, 340, 210, 'folha'); bed(1800, 2040, 340, 210, 'abobora'); bed(2240, 2040, 340, 210, 'folha');

  // curral e cavalos
  dirt(2790, 2070, 190, 1);
  const horse = (x, y, a, hue, l) => { g.save(); g.translate(x, y); g.rotate(a); ell(14, 18, 66, 30, 'rgba(10,8,0,.35)'); const body = hsl(hue, 42, l), dk = hsl(hue, 42, l - 14);
    g.beginPath(); g.moveTo(-58, 0); g.bezierCurveTo(-90, 12, -100, -10, -106, 4); stroke(hsl(hue, 30, 14), 11);
    for (const [lx, ly] of [[-36, -26], [-36, 26], [28, -24], [28, 24]]) ell(lx, ly, 9, 8, dk);
    ell(-30, 0, 34, 28, body); ell(10, 0, 40, 23, body); ell(34, 0, 24, 25, body); poly([[42, -14], [82, -8], [82, 8], [42, 14]]); g.fillStyle = body; g.fill(); ell(92, 0, 20, 11, body); ell(108, 0, 8, 8, dk);
    ln(36, 0, 82, 0, hsl(hue, 30, 14), 8); ln(80, -9, 74, -18, dk, 6); ln(80, 9, 74, 18, dk, 6); ell(-20, -8, 20, 8, 'rgba(255,240,210,.16)'); g.restore(); };
  for (let i = 0; i < 380; i++) { const x = R(2680, 2900), y = R(1960, 2020), a = R(0, 3); ln(x, y, x + Math.cos(a) * 14, y + Math.sin(a) * 14, hsl(46, 60, R(45, 65), .8), 2); }
  horse(2770, 2080, -.4, 22, 32); horse(2800, 2180, 2.8, 32, 55);
  const fence = pts => { along(pts, 70, (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.35)'; g.fillRect(8, 4, 72, 10); planks(0, -8, 72, 7, false, [30, 32, 40]); planks(0, 4, 72, 7, false, [30, 32, 34]); g.restore(); }); for (const [x, y] of pts) { ell(x + 6, y + 8, 12, 12, 'rgba(10,8,0,.4)'); ell(x, y, 12, 12, '#6d4c2c'); ell(x, y, 6, 6, '#a47f53'); } };
  fence([[2660, 1940], [2940, 1940], [2940, 2250], [2660, 2250], [2660, 1940]]);
  planks(2840, 1960, 80, 42, false, [30, 20, 34]); ell(2880, 1981, 32, 12, '#3c6a70');

  // casas vistas de cima
  const roof = (cx, cy, w, h, ang, type, hue, face = 1) => { g.save(); g.filter = 'blur(9px)'; g.translate(cx + 40, cy + 46); g.rotate(ang); g.fillStyle = 'rgba(8,12,4,.46)'; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); g.save(); g.translate(cx, cy); g.rotate(ang);
    const X = -w / 2, Y = -h / 2;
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
    planks(X - 4, -8, w + 8, 16, false, [26, 26, 28]);
    rect(X, Y, w, h); stroke('#22160b', 5); ln(X + 3, Y + 4, X + w - 3, Y + 4, 'rgba(255,235,200,.35)', 3);
    if (type === 'telha') { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X + w * .74 + 14, Y + 40, 46, 46); rect(X + w * .74, Y + 24, 46, 46); g.fillStyle = '#9a5a44'; g.fill(); stroke('#22160b', 4); ell(X + w * .74 + 23, Y + 47, 13, 13, '#1c130d'); }
    else if (rnd() < .7) { g.save(); g.translate(R(X + 30, X + w - 90), R(Y + 24, Y + 60)); g.rotate(R(-.2, .2)); planks(0, 0, R(50, 70), R(40, 54), true, [200, 10, 42]); g.restore(); }
    g.restore(); };
  roof(860, 620, 280, 210, .02, 'madeira', 0); roof(1240, 615, 290, 215, -.025, 'palha', 0); roof(2070, 590, 290, 210, .02, 'metal', 205); roof(2440, 590, 290, 215, -.02, 'madeira', 0);
  roof(870, 1010, 290, 215, -.02, 'telha', 0, -1); roof(1240, 1010, 270, 210, .025, 'metal', 40, -1);
  roof(2350, 1020, 500, 310, -.015, 'telha', 0);
  roof(870, 1650, 290, 215, .02, 'palha', 0); roof(1240, 1650, 280, 210, -.02, 'madeira', 0); roof(2070, 1650, 290, 215, .015, 'telha', 0); roof(2440, 1650, 280, 210, -.025, 'metal', 205);
  // fumaça das chaminés
  for (const [x, y] of [[2495, 900], [960, 965], [2150, 1595]]) for (let k = 0; k < 16; k++) { const r = 14 + k * 3.4, gx = x + k * 14 + R(-8, 8), gy = y - k * 17 + R(-8, 8), gr = g.createRadialGradient(gx, gy, 0, gx, gy, r); gr.addColorStop(0, 'rgba(235,232,225,.2)'); gr.addColorStop(1, 'rgba(235,232,225,0)'); g.fillStyle = gr; g.fillRect(gx - r, gy - r, r * 2, r * 2); }

  // objetos
  const barrel = (x, y, r = 24) => { ell(x + 10, y + 12, r, r, 'rgba(10,8,0,.4)'); ell(x, y, r, r, '#4e321c'); ell(x, y, r - 4, r - 4, '#8a5f38'); for (let k = -2; k <= 2; k++) ln(x + k * 8, y - r + 7, x + k * 8, y + r - 7, 'rgba(40,22,8,.6)', 2); g.beginPath(); g.arc(x, y, r - 7, 0, TAU); stroke('#3a3a3a', 3); };
  const crate = (x, y, z, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.4)'; g.fillRect(-z / 2 + 10, -z / 2 + 12, z, z); planks(-z / 2, -z / 2, z, z, true, [34, 40, 46]); ln(-z / 2 + 4, -z / 2 + 4, z / 2 - 4, z / 2 - 4, '#5a3c20', 7); rect(-z / 2, -z / 2, z, z); stroke('#2b1c0e', 4); g.restore(); };
  const log = (x, y, len, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.38)'; g.fillRect(-len / 2 + 8, -2, len, 24); rect(-len / 2, -13, len, 26); g.fillStyle = '#6a4526'; g.fill(); for (let i = 0; i < 8; i++) ln(R(-len / 2, 0), R(-9, 9), R(0, len / 2), R(-9, 9), 'rgba(35,20,8,.55)', 2); stroke('#2b1c0e', 3); for (const sx of [-len / 2, len / 2]) { ell(sx, 0, 8, 13, '#c29a68'); g.beginPath(); g.ellipse(sx, 0, 4, 7, 0, 0, TAU); stroke('#7d5a34', 2); } g.restore(); };
  const stone = (x, y, r) => { ell(x + r * .35, y + r * .4, r, r * .8, 'rgba(10,8,0,.35)'); const a = R(0, 3); ell(x, y, r, r * .8, hsl(R(30, 60), 8, R(42, 56)), a); ell(x - r * .25, y - r * .25, r * .55, r * .4, 'rgba(255,250,235,.25)', a); };
  // poço
  const WX = 1500, WY = 1200;
  for (let k = 0; k < 14; k++) stone(WX + Math.cos(k / 14 * TAU) * 62, WY + Math.sin(k / 14 * TAU) * 62, 20); ell(WX, WY, 48, 48, '#14262b'); ell(WX - 14, WY - 12, 16, 10, 'rgba(150,200,205,.35)', -.6); planks(WX - 80, WY - 9, 160, 16, false, [28, 36, 30]); barrel(WX + 95, WY + 45, 20);
  // fogueira
  const FX = 1800, FY = 1460;
  const glow = g.createRadialGradient(FX, FY, 10, FX, FY, 260); glow.addColorStop(0, 'rgba(255,170,60,.55)'); glow.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = glow; g.fillRect(FX - 260, FY - 260, 520, 520);
  ell(FX, FY, 50, 50, '#2a2320'); for (let k = 0; k < 12; k++) stone(FX + Math.cos(k / 12 * TAU) * 58, FY + Math.sin(k / 12 * TAU) * 58, 17);
  for (const a of [.4, 1.5, 2.6]) { g.save(); g.translate(FX, FY); g.rotate(a); g.fillStyle = '#4a2a14'; g.fillRect(-40, -7, 80, 14); g.restore(); }
  for (const [r, col] of [[30, '#d9561f'], [20, '#f2952c'], [10, '#ffe08a']]) { g.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, d = r * (k % 2 ? .55 : 1.15); g.lineTo(FX + Math.cos(a) * d, FY + Math.sin(a) * d); } g.closePath(); g.fillStyle = col; g.fill(); }
  log(FX - 115, FY, 130, 1.57); log(FX, FY + 115, 140, 0); log(FX + 115, FY, 130, 1.57);
  // mesas compridas
  for (const [x, y] of [[1730, 1140], [1730, 1230]]) { planks(x, y, 210, 50, false, [30, 36, 42]); log(x + 105, y - 20, 180, 0); for (let i = 0; i < 4; i++) ell(x + 30 + i * 50, y + 25, 11, 11, pick(['#c9c2b0', '#8a9aa0', '#b9784a'])); }
  log(1835, 1300, 180, 0);
  // varais de roupa
  const roupa = (x, y, len) => { ell(x + 8, y + 10, 10, 10, 'rgba(10,8,0,.35)'); ell(x + len + 8, y + 10, 10, 10, 'rgba(10,8,0,.35)'); ln(x, y, x + len, y, '#d8d0b8', 2.5); for (let px = x + 16; px < x + len - 36; px += 44) { g.fillStyle = 'rgba(10,8,0,.25)'; g.fillRect(px + 12, y + 14, 32, 26); g.fillStyle = pick(['#c9bda0', '#8d5a4c', '#5f7488', '#a8a26a', '#d8d2c2']); g.fillRect(px, y - 3, 32, R(26, 40)); } ell(x, y, 9, 9, '#5d4026'); ell(x + len, y, 9, 9, '#5d4026'); };
  roupa(990, 735, 130); roupa(2180, 725, 140); roupa(990, 1760, 130); roupa(2190, 1762, 130);
  for (const [x, y] of [[705, 690], [1410, 560], [1900, 520], [2620, 670], [700, 1080], [1395, 1070], [2640, 1150], [2660, 1110], [700, 1720], [1410, 1590], [1900, 1700], [2620, 1590], [2900, 1420]]) barrel(x, y, R(20, 25));
  for (const [x, y, z] of [[710, 750, 46], [1400, 640, 52], [1915, 600, 48], [2625, 730, 56], [715, 1140, 44], [2650, 870, 60], [1420, 1730, 50], [1890, 1590, 46], [2900, 1270, 56], [2885, 1215, 42]]) crate(x, y, z, R(-.3, .3));
  // oficina e lenha
  dirt(700, 1960, 90, 1); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) log(620 + i * 110, 1925 + j * 24, 100, .02);
  for (let j = 0; j < 3; j++) log(2760, 640 + j * 30, 120, -.02);
  planks(2740, 730, 150, 80, false, [30, 30, 36]); ell(2770, 765, 18, 18, '#4a4a48'); ln(2800, 750, 2860, 790, '#8a8a85', 9); crate(2910, 770, 40, .1);
  // gerador
  planks(2680, 960, 110, 80, false, [95, 18, 34]); for (let i = 0; i < 6; i++) ln(2694 + i * 14, 974, 2694 + i * 14, 1026, '#20241a', 5); ell(2778, 982, 10, 10, '#b33a2a'); barrel(2710, 1075, 24); barrel(2765, 1080, 24); g.beginPath(); g.moveTo(2680, 1000); g.bezierCurveTo(2630, 1010, 2640, 1060, 2590, 1040); stroke('#17140f', 6);
  // varais de peixe e redes
  const rack = (x, y) => { g.fillStyle = 'rgba(10,8,0,.3)'; g.fillRect(x + 16, y + 16, 150, 70); for (const yy of [y, y + 40]) { ln(x - 8, yy, x + 158, yy, '#4f3319', 8); for (let i = 0; i < 7; i++) { const fx = x + 10 + i * 22; ell(fx, yy + 17, 7, 17, hsl(190, 12, R(58, 72))); poly([[fx - 8, yy + 40], [fx + 8, yy + 40], [fx, yy + 31]]); g.fillStyle = '#8d9ea0'; g.fill(); ln(fx, yy + 6, fx, yy + 28, 'rgba(50,70,75,.6)', 2); } } };
  rack(2690, 1460); rack(2690, 1570);
  g.save(); g.translate(2730, 460); g.rotate(.1); g.fillStyle = 'rgba(190,180,150,.16)'; g.fillRect(0, 0, 190, 110); for (let i = 0; i <= 190; i += 14) { ln(i, 0, i - 22, 110, 'rgba(225,215,180,.6)', 1.4); ln(i - 22, 0, i, 110, 'rgba(225,215,180,.6)', 1.4); } rect(0, 0, 190, 110); stroke('#6b4a2a', 6); for (let i = 0; i <= 190; i += 38) ell(i, 0, 8, 8, '#c4713a'); g.restore();

  // trapiches e barcos
  const pier = (x, y, w, h) => { g.fillStyle = 'rgba(3,18,22,.45)'; g.fillRect(x + 20, y + 30, w, h); planks(x, y, w, h, true, [28, 28, 40]); for (let px = x + 60; px < x + w + 10; px += 130) for (const py of [y, y + h]) { ell(px, py, 14, 14, '#3f2a17'); ell(px, py, 7, 7, '#8d6b45'); } };
  const boat = (x, y, a, L = 200, hue = 24) => { g.save(); g.translate(x, y); g.rotate(a); const hull = k => { g.beginPath(); g.moveTo(-L / 2, -26 * k); g.bezierCurveTo(-L * .1, -52 * k, L * .25, -44 * k, L / 2 * (.9 + .1 * k), 0); g.bezierCurveTo(L * .25, 44 * k, -L * .1, 52 * k, -L / 2, 26 * k); g.closePath(); };
    g.save(); g.translate(14, 20); hull(1); g.fillStyle = 'rgba(3,18,22,.45)'; g.fill(); g.restore(); hull(1); g.fillStyle = hsl(hue, 42, 36); g.fill(); stroke('#22160b', 4); hull(.72); g.fillStyle = hsl(30, 32, 52); g.fill(); stroke('#4a3018', 3);
    for (const bx of [-L * .22, L * .08]) planks(bx, -34, 20, 68, false, [28, 34, 32]); ln(-30, -12, L * .42, 50, '#7a5830', 9); ell(L * .45, 55, 22, 9, '#7a5830', .55); g.restore(); };
  pier(2990, 1290, 500, 104); pier(2980, 1730, 320, 80); pier(2990, 830, 300, 80);
  boat(3270, 1490, .04); boat(3300, 1170, -.08, 180, 200); boat(3220, 1900, .2, 190, 5); boat(3200, 700, -.15, 180, 100); boat(3300, 2150, -.5, 200);
  barrel(3035, 1310, 19); crate(3100, 1365, 40, .2); barrel(3440, 1320, 19);

  // paliçada: toras vistas de cima
  const stake = (x, y, r) => { ell(x + 18, y + 22, r, r, 'rgba(8,10,2,.38)'); ell(x, y, r, r, '#3f2a16'); ell(x - 1, y - 1, r - 4, r - 4, hsl(R(26, 36), R(32, 45), R(38, 54))); g.beginPath(); g.arc(x - 2, y - 2, r * .42, 0, TAU); stroke('rgba(60,35,12,.6)', 2); ell(x - 2, y - 2, 3, 3, '#4a2e14'); if (rnd() < .12) ell(x + R(-6, 6), y + R(-6, 6), 9, 7, 'rgba(90,120,45,.75)'); };
  const wall = smooth([[3110, 370], [2850, 370], [2400, 320], [1900, 350], [1500, 310], [1000, 340], [640, 420], [530, 650], [520, 1000], [520, 1340], [520, 1700], [540, 2180], [700, 2390], [1200, 2410], [1650, 2380], [2200, 2420], [2750, 2390], [3090, 2330]], 3);
  along(wall, 31, (x, y) => { if (x < 600 && y > 1225 && y < 1455) return; stake(x + R(-2, 2), y + R(-2, 2), R(19, 23)); });
  const tower = (x, y) => { shadow(() => rect(x, y, 150, 150), 34, 38, .5); planks(x, y, 150, 150, true, [30, 30, 40]); for (const [px, py] of [[x, y], [x + 150, y], [x, y + 150], [x + 150, y + 150]]) stake(px, py, 18); rect(x + 14, y + 14, 122, 122); stroke('#5a3c20', 7); ln(x + 40, y + 150, x + 40, y + 205, '#5a3c20', 7); ln(x + 92, y + 150, x + 92, y + 205, '#5a3c20', 7); for (let yy = y + 164; yy < y + 210; yy += 14) ln(x + 40, yy, x + 92, yy, '#7a5830', 6); };
  for (const [y, a] of [[1232, .8], [1448, -.8]]) { g.save(); g.translate(520, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.4)'; g.fillRect(-138, 4, 142, 28); planks(-142, -13, 142, 26, false, [27, 34, 34]); g.restore(); stake(520, y, 34); }
  tower(560, 1010); tower(2860, 2000 - 1580);
  // tochas
  const tocha = (x, y) => { const gr = g.createRadialGradient(x, y, 4, x, y, 120); gr.addColorStop(0, 'rgba(255,180,70,.45)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = gr; g.fillRect(x - 120, y - 120, 240, 240); ell(x, y, 11, 11, '#3a2614'); ell(x, y, 6, 6, '#ffb84a'); };
  for (const [x, y] of [[610, 1220], [610, 1460], [1570, 1250], [1740, 1250], [1565, 750], [1730, 1940], [2930, 1330]]) tocha(x, y);

  // vegetação
  const canopy = (x, y, r) => { ell(x + r * .42, y + r * .5, r, r * .92, 'rgba(6,14,4,.42)');
    const hue = R(75, 118), base = R(17, 26);
    for (let ring = 0; ring < 4; ring++) { const n = [14, 11, 8, 4][ring], d = r * [.74, .5, .28, .1][ring];
      for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-.3, .3), cx = x + Math.cos(a) * d - ring * 3, cy = y + Math.sin(a) * d - ring * 3.5, cr = r * R(.24, .36);
        ell(cx + 3, cy + 4, cr, cr, hsl(hue, 40, base - 8, .7));
        for (let k = 0; k < cr * 1.3; k++) { const t = R(0, TAU), q = Math.sqrt(rnd()) * cr, lx = cx + Math.cos(t) * q, ly = cy + Math.sin(t) * q, lit = (-(lx - cx) - (ly - cy)) / cr * 7; ell(lx, ly, R(5, 9), R(2.5, 4.5), hsl(hue + R(-10, 10), R(32, 52), base + ring * 6 + lit + R(-5, 6)), R(0, 3)); } } } };
  const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const area = [...wall, [3500, 2330], [3500, 370]], placed = [];
  const coastX = y => coast.reduce((b, q) => Math.abs(q[1] - y) < Math.abs(b[1] - y) ? q : b)[0];
  for (let i = 0; i < 16000; i++) { const x = R(-60, 3100), y = R(-60, H + 60), r = R(62, 118);
    if (x > coastX(y) - r - 60 || inPoly(x, y, area) || [0, 1, 2, 3, 4, 5, 6, 7].some(k => inPoly(x + Math.cos(k * TAU / 8) * (r + 34), y + Math.sin(k * TAU / 8) * (r + 34), area))) continue;
    if (x < 640 && y > 1225 && y < 1455) continue; if (placed.some(p => Math.hypot(x - p[0], y - p[1]) < (r + p[2]) * .62)) continue; placed.push([x, y, r]); }
  placed.sort((a, b) => a[1] - b[1]).forEach(p => canopy(...p));
  const bush = (x, y, r) => { ell(x + 8, y + 10, r, r * .9, 'rgba(6,14,4,.4)'); for (let k = 0; k < r * 2.4; k++) { const t = R(0, TAU), q = Math.sqrt(rnd()) * r; ell(x + Math.cos(t) * q, y + Math.sin(t) * q, R(5, 9), R(3, 5), hsl(R(75, 115), R(35, 55), R(22, 46)), R(0, 3)); } };
  const palm = (x, y, r) => { ell(x + r * .5, y + r * .6, r * .8, r * .6, 'rgba(6,14,4,.35)'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R(-.25, .25), ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r, mx = x + Math.cos(a) * r * .6, my = y + Math.sin(a) * r * .6 - 8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx - Math.sin(a) * r * .28, my + Math.cos(a) * r * .28, ex, ey); g.quadraticCurveTo(mx + Math.sin(a) * r * .28, my - Math.cos(a) * r * .28, x, y); g.fillStyle = hsl(R(80, 105), R(40, 55), R(28, 44)); g.fill(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, ex, ey); stroke('rgba(225,235,150,.45)', 2.5); } ell(x, y, 12, 12, '#6d4c2c'); };
  for (const [x, y, r] of [[660, 560, 70], [1440, 440, 60], [1850, 420, 66], [2660, 500, 55], [650, 1900, 70], [1580, 2300, 55], [2610, 1940, 62], [2930, 1800, 70], [2940, 1100, 60], [1360, 1520, 54], [1930, 1050, 52], [3000, 2270, 66]]) palm(x, y, r);
  for (const [x, y] of [[720, 500], [1060, 470], [1530, 560], [2250, 440], [700, 850], [1430, 930], [1900, 930], [2640, 1240], [690, 1520], [1500, 1790], [1810, 1760], [2620, 1760], [1100, 2320], [1950, 2320], [2500, 2330], [2920, 1900], [2900, 560], [1060, 1520]]) bush(x, y, R(24, 40));
  for (let i = 0; i < 380; i++) { const x = R(100, 2980), y = R(100, 2620); if (!inPoly(x, y, area)) stone(x, y, R(5, 17)); }
  for (const [x, y, r] of [[3030, 2420, 36], [3070, 2360, 22], [3040, 200, 30], [3100, 160, 22]]) stone(x, y, r);

  // luz, grão e grade
  const warm = g.createLinearGradient(0, 0, W, H); warm.addColorStop(0, 'rgba(255,214,140,.2)'); warm.addColorStop(1, 'rgba(30,30,70,.18)'); g.fillStyle = warm; g.fillRect(0, 0, W, H);
  const noise = document.createElement('canvas'); noise.width = noise.height = 256; const ng = noise.getContext('2d'), d = ng.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = R(70, 190); d.data.set([v, v, v, 255], i); } ng.putImageData(d, 0, 0);
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = .28; g.fillStyle = g.createPattern(noise, 'repeat'); g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  const vg = g.createRadialGradient(W * .46, H / 2, H * .35, W * .46, H / 2, W * .66); vg.addColorStop(0, 'rgba(10,8,20,0)'); vg.addColorStop(1, 'rgba(10,8,20,.42)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  for (let x = G; x < W; x += G) ln(x, 0, x, H, 'rgba(10,8,4,.2)', 2); for (let y = G; y < H; y += G) ln(0, y, W, y, 'rgba(10,8,4,.2)', 2);
}
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<canvas id="c"></canvas>'); await p.evaluate(`(${draw})()`);
  const fs = require('fs');
  for (const [f, q, w] of [['battlemap2.jpg', .88, 3640], ['previa2.jpg', .9, 1820]]) {
    const u = await p.evaluate(([q, w]) => { const c = document.getElementById('c'), o = document.createElement('canvas'); o.width = w; o.height = w * c.height / c.width; o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', q); }, [q, w]);
    fs.writeFileSync(__dirname + '/' + f, Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log(errs); await b.close();
})();
