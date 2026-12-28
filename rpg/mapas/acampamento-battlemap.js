const { chromium } = require('playwright');
function draw() {
  const G = 70, COLS = 40, ROWS = 30, W = G * COLS, H = G * ROWS;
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
  for (let i = 0; i < 2600; i++) { const x = R(0, W), y = R(0, H), r = R(30, 120); const gr = g.createRadialGradient(x, y, 0, x, y, r); const col = [R(62, 98), R(22, 40), R(20, 42)]; gr.addColorStop(0, hsl(...col, .38)); gr.addColorStop(1, hsl(...col, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 60000; i++) { const x = R(0, W), y = R(0, H), a = R(-2.4, -.7), l = R(4, 13); ln(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, hsl(R(60, 95), R(25, 45), R(18, 52), .55), R(1, 2.2)); }

  // ---- terra: terreiro e trilhas ----
  const dirt = (x, y, r, a = 1) => { for (let i = 0; i < r * r / 55; i++) { const t = R(0, TAU), d = Math.sqrt(rnd()) * r; ell(x + Math.cos(t) * d, y + Math.sin(t) * d, R(5, 17), R(4, 13), hsl(R(28, 38), R(30, 42), R(34, 50), R(.14, .42) * a), R(0, 3)); } };
  const roads = [[[-40, 1090], [260, 1060], [520, 1085], [800, 1025], [1150, 1010], [1400, 985], [1750, 990], [2050, 960], [2230, 975]],
    [[1230, 1010], [1160, 840], [1000, 700], [960, 560]], [[1160, 840], [1340, 700], [1500, 610], [1560, 500]],
    [[1280, 1000], [1250, 1200], [1100, 1300], [1020, 1420]], [[1280, 1000], [1480, 1150], [1600, 1300], [1610, 1430]], [[800, 1025], [760, 1200], [800, 1340]]].map(p => smooth(p));
  dirt(1320, 1030, 330, .8); dirt(1550, 960, 230, .8); dirt(1200, 1130, 220, .7);
  roads.forEach((p, i) => along(p, 16, (x, y) => dirt(x + R(-8, 8), y + R(-8, 8), i ? 36 : 62, .75)));
  for (let i = 0; i < 2600; i++) { const p = pick(roads), q = pick(p), x = q[0] + R(-55, 55), y = q[1] + R(-55, 55), r = R(1.5, 5); ell(x + 2, y + 2, r, r * .8, 'rgba(30,20,8,.3)'); ell(x, y, r, r * .8, hsl(34, R(10, 25), R(45, 65))); }

  // ---- mar, areia, espuma ----
  const coast = smooth([[2290, -60], [2230, 200], [2320, 420], [2190, 640], [2160, 860], [2230, 1010], [2140, 1230], [2260, 1450], [2200, 1700], [2300, 1900], [2250, 2160]], 4);
  along(coast, 14, (x, y) => { for (let i = 0; i < 8; i++) ell(x - R(0, 95), y + R(-14, 14), R(9, 24), R(7, 18), hsl(R(38, 46), R(30, 45), R(48, 66), .55)); });
  for (let i = 0; i < 2200; i++) { const q = pick(coast); ell(q[0] - R(4, 100), q[1] + R(-12, 12), R(1, 4), R(1, 3), hsl(36, 20, R(35, 75), .8)); }
  const sea = () => poly([...coast, [W + 50, H + 80], [W + 50, -80]]);
  g.save(); sea(); g.clip(); const gr = g.createLinearGradient(2150, 0, W, 0); gr.addColorStop(0, '#5f8f87'); gr.addColorStop(.25, '#356a6e'); gr.addColorStop(1, '#173b47'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2400; i++) { const x = R(2100, W), y = R(0, H); ell(x, y, R(14, 60), R(4, 14), hsl(R(180, 200), 35, R(16, 48), .22), R(-.2, .2)); }
  for (let i = 0; i < 650; i++) { const x = R(2250, W), y = R(0, H), w = R(16, 46); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - R(5, 10), x + w, y); stroke('rgba(200,230,225,.22)', 2.5); }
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
  const bed = (x, y, w, h, kind) => { g.save(); g.translate(x, y); g.rotate(R(-.05, .05)); dirt(w / 2, h / 2, 10);
    rect(-8, -8, w + 16, h + 16); g.fillStyle = hsl(26, 36, 24); g.fill(); stroke('rgba(30,18,6,.6)', 3);
    for (let yy = 18; yy < h; yy += 44) { for (let i = 0; i < w / 3; i++) ell(R(4, w - 4), yy + R(-12, 12), R(3, 9), R(3, 7), hsl(R(22, 34), R(30, 45), R(20, 36), .8));
      for (let xx = 18; xx < w - 8; xx += R(30, 40)) { if (rnd() < .06) continue; ell(xx + 6, yy + 8, 15, 11, 'rgba(10,8,0,.35)');
        const hue = kind === 'milho' ? R(62, 80) : R(85, 120), n = kind === 'milho' ? 6 : 9;
        for (let k = 0; k < n; k++) { const a = k / n * TAU + R(-.4, .4), l = kind === 'milho' ? R(14, 23) : R(7, 12); ell(xx + Math.cos(a) * l * .7, yy + Math.sin(a) * l * .7, l * .75, kind === 'milho' ? 3.6 : l * .48, hsl(hue, R(35, 55), R(30, 52)), a); }
        ell(xx, yy, 4, 4, kind === 'milho' ? '#c9a94a' : hsl(hue, 45, 58)); } }
    g.restore(); };
  bed(590, 640, 300, 250, 'milho'); bed(1720, 440, 360, 260, 'folha'); bed(1110, 360, 250, 170, 'folha'); bed(1150, 1490, 310, 220, 'milho'); bed(1770, 1280, 320, 250, 'folha');

  // curral e cavalos
  dirt(690, 1520, 200, 1); for (let i = 0; i < 500; i++) { const x = R(540, 680), y = R(1370, 1470), a = R(0, 3); ln(x, y, x + Math.cos(a) * 14, y + Math.sin(a) * 14, hsl(46, 60, R(45, 65), .8), 2); }
  const horse = (x, y, a, hue, l) => { g.save(); g.translate(x, y); g.rotate(a); ell(14, 18, 66, 30, 'rgba(10,8,0,.35)');
    const body = hsl(hue, 42, l), dk = hsl(hue, 42, l - 14);
    g.beginPath(); g.moveTo(-58, 0); g.bezierCurveTo(-90, 12, -100, -10, -106, 4); stroke(hsl(hue, 30, 14), 11);
    ell(-30, 0, 34, 28, body); ell(10, 0, 40, 23, body); ell(34, 0, 24, 25, body);
    poly([[42, -14], [82, -8], [82, 8], [42, 14]]); g.fillStyle = body; g.fill(); ell(92, 0, 20, 11, body); ell(108, 0, 8, 8, dk);
    ln(36, 0, 82, 0, hsl(hue, 30, 14), 8); ln(80, -9, 74, -18, dk, 6); ln(80, 9, 74, 18, dk, 6); ell(-20, -8, 20, 8, 'rgba(255,240,210,.16)'); g.restore(); };
  horse(640, 1540, -.5, 22, 32); horse(725, 1590, 2.7, 32, 55);
  const fence = pts => { along(pts, 70, (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.35)'; g.fillRect(8, 4, 72, 10); planks(0, -8, 72, 7, false, [30, 32, 40]); planks(0, 4, 72, 7, false, [30, 32, 34]); g.restore(); }); for (const [x, y] of pts) { ell(x + 6, y + 8, 12, 12, 'rgba(10,8,0,.4)'); ell(x, y, 12, 12, '#6d4c2c'); ell(x, y, 6, 6, '#a47f53'); } };
  fence([[500, 1360], [820, 1390], [830, 1690], [520, 1720], [500, 1360]]);
  planks(690, 1400, 90, 46, false, [30, 20, 34]); ell(735, 1423, 36, 14, '#3c6a70');

  // casas vistas de cima
  const roof = (cx, cy, w, h, ang, type, hue) => { g.save(); g.filter = 'blur(9px)'; g.translate(cx + 40, cy + 46); g.rotate(ang); g.fillStyle = 'rgba(8,12,4,.46)'; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); g.save(); g.translate(cx, cy); g.rotate(ang);
    const X = -w / 2, Y = -h / 2;
    planks(X + w * .18, Y + h - 8, w * .5, 56, true, [30, 28, 40]);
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
  roof(1800, 850, 500, 330, -.03, 'telha', 0);
  roof(930, 450, 290, 230, .16, 'palha', 0); roof(1540, 370, 300, 220, -.12, 'metal', 210); roof(1010, 900, 250, 200, -.09, 'madeira', 0);
  roof(1010, 1345, 250, 215, .35, 'metal', 40); roof(1640, 1520, 310, 220, -.2, 'madeira', 0);

  // objetos
  const barrel = (x, y, r = 24) => { ell(x + 10, y + 12, r, r, 'rgba(10,8,0,.4)'); ell(x, y, r, r, '#4e321c'); ell(x, y, r - 4, r - 4, '#8a5f38'); for (let k = -2; k <= 2; k++) ln(x + k * 8, y - r + 7, x + k * 8, y + r - 7, 'rgba(40,22,8,.6)', 2); g.beginPath(); g.arc(x, y, r - 7, 0, TAU); stroke('#3a3a3a', 3); };
  const crate = (x, y, z, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.4)'; g.fillRect(-z / 2 + 10, -z / 2 + 12, z, z); planks(-z / 2, -z / 2, z, z, true, [34, 40, 46]); ln(-z / 2 + 4, -z / 2 + 4, z / 2 - 4, z / 2 - 4, '#5a3c20', 7); rect(-z / 2, -z / 2, z, z); stroke('#2b1c0e', 4); g.restore(); };
  const log = (x, y, len, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.38)'; g.fillRect(-len / 2 + 8, -2, len, 24); rect(-len / 2, -13, len, 26); g.fillStyle = '#6a4526'; g.fill(); for (let i = 0; i < 8; i++) ln(R(-len / 2, 0), R(-9, 9), R(0, len / 2), R(-9, 9), 'rgba(35,20,8,.55)', 2); stroke('#2b1c0e', 3); for (const sx of [-len / 2, len / 2]) { ell(sx, 0, 8, 13, '#c29a68'); g.beginPath(); g.ellipse(sx, 0, 4, 7, 0, 0, TAU); stroke('#7d5a34', 2); } g.restore(); };
  const stone = (x, y, r) => { ell(x + r * .35, y + r * .4, r, r * .8, 'rgba(10,8,0,.35)'); const a = R(0, 3); ell(x, y, r, r * .8, hsl(R(30, 60), 8, R(42, 56)), a); ell(x - r * .25, y - r * .25, r * .55, r * .4, 'rgba(255,250,235,.25)', a); };
  // poço
  for (let k = 0; k < 14; k++) stone(1240 + Math.cos(k / 14 * TAU) * 62, 860 + Math.sin(k / 14 * TAU) * 62, 20); ell(1240, 860, 48, 48, '#14262b'); ell(1226, 848, 16, 10, 'rgba(150,200,205,.35)', -.6); planks(1160, 851, 160, 16, false, [28, 36, 30]); barrel(1335, 905, 20);
  // fogueira
  const glow = g.createRadialGradient(1430, 1140, 10, 1430, 1140, 230); glow.addColorStop(0, 'rgba(255,170,60,.55)'); glow.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = glow; g.fillRect(1180, 890, 500, 500);
  ell(1430, 1140, 50, 50, '#2a2320'); for (let k = 0; k < 12; k++) stone(1430 + Math.cos(k / 12 * TAU) * 58, 1140 + Math.sin(k / 12 * TAU) * 58, 17);
  for (const a of [.4, 1.5, 2.6]) { g.save(); g.translate(1430, 1140); g.rotate(a); g.fillStyle = '#4a2a14'; g.fillRect(-40, -7, 80, 14); g.restore(); }
  for (const [r, col] of [[30, '#d9561f'], [20, '#f2952c'], [10, '#ffe08a']]) { g.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, d = r * (k % 2 ? .55 : 1.15); g.lineTo(1430 + Math.cos(a) * d, 1140 + Math.sin(a) * d); } g.closePath(); g.fillStyle = col; g.fill(); }
  log(1320, 1140, 130, 1.55); log(1440, 1255, 140, .06); log(1545, 1130, 120, 1.7);
  // mesa e bancos
  planks(1375, 780, 130, 74, false, [30, 36, 42]); log(1440, 750, 110, 0); log(1440, 885, 110, 0); ell(1405, 815, 12, 12, '#c9c2b0'); ell(1465, 812, 9, 9, '#8a9aa0');
  for (const [x, y] of [[2085, 735], [2115, 785], [2070, 800], [860, 1010], [1185, 480], [1790, 1600]]) barrel(x, y);
  for (const [x, y, z] of [[1520, 705, 54], [2090, 865, 62], [2075, 925, 46], [835, 960, 48], [1420, 440, 50], [560, 1660, 44]]) crate(x, y, z, R(-.4, .4));
  // lenha
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) log(1105 + i * 6, 1090 + j * 30, 96 - j * 8, .05);
  // gerador
  planks(2075, 620, 96, 70, false, [95, 18, 34]); for (let i = 0; i < 5; i++) ln(2088 + i * 14, 632, 2088 + i * 14, 678, '#20241a', 5); ell(2160, 640, 10, 10, '#b33a2a'); barrel(2040, 640, 22); g.beginPath(); g.moveTo(2075, 660); g.bezierCurveTo(2000, 700, 2040, 740, 2000, 790); stroke('#17140f', 5);
  // varais de peixe e redes
  const rack = (x, y) => { g.fillStyle = 'rgba(10,8,0,.3)'; g.fillRect(x + 16, y + 16, 150, 70); for (const yy of [y, y + 40]) { ln(x - 8, yy, x + 158, yy, '#4f3319', 8); for (let i = 0; i < 7; i++) { const fx = x + 10 + i * 22; ell(fx, yy + 17, 7, 17, hsl(190, 12, R(58, 72))); poly([[fx - 8, yy + 40], [fx + 8, yy + 40], [fx, yy + 31]]); g.fillStyle = '#8d9ea0'; g.fill(); ln(fx, yy + 6, fx, yy + 28, 'rgba(50,70,75,.6)', 2); } } };
  rack(1710, 1085); rack(1910, 1095);
  g.save(); g.translate(1975, 300); g.rotate(.12); g.fillStyle = 'rgba(190,180,150,.16)'; g.fillRect(0, 0, 190, 110); for (let i = 0; i <= 190; i += 14) ln(i, 0, i - 22, 110, 'rgba(225,215,180,.6)', 1.4); for (let i = 0; i <= 190; i += 14) ln(i - 22, 0, i, 110, 'rgba(225,215,180,.6)', 1.4); rect(0, 0, 190, 110); stroke('#6b4a2a', 6); for (let i = 0; i <= 190; i += 38) ell(i, 0, 8, 8, '#c4713a'); g.restore();

  // trapiches e barcos
  const pier = (x, y, w, h) => { g.fillStyle = 'rgba(3,18,22,.45)'; g.fillRect(x + 20, y + 30, w, h); planks(x, y, w, h, true, [28, 28, 40]); for (let px = x + 60; px < x + w + 10; px += 130) for (const py of [y, y + h]) { ell(px, py, 14, 14, '#3f2a17'); ell(px, py, 7, 7, '#8d6b45'); } };
  const boat = (x, y, a, L = 200, hue = 24) => { g.save(); g.translate(x, y); g.rotate(a); const hull = k => { g.beginPath(); g.moveTo(-L / 2, -26 * k); g.bezierCurveTo(-L * .1, -52 * k, L * .25, -44 * k, L / 2 * (.9 + .1 * k), 0); g.bezierCurveTo(L * .25, 44 * k, -L * .1, 52 * k, -L / 2, 26 * k); g.closePath(); };
    g.save(); g.translate(14, 20); hull(1); g.fillStyle = 'rgba(3,18,22,.45)'; g.fill(); g.restore(); hull(1); g.fillStyle = hsl(hue, 42, 36); g.fill(); stroke('#22160b', 4); hull(.72); g.fillStyle = hsl(30, 32, 52); g.fill(); stroke('#4a3018', 3);
    for (const bx of [-L * .22, L * .08]) planks(bx, -34, 20, 68, false, [28, 34, 32]); ln(-30, -12, L * .42, 50, '#7a5830', 9); ell(L * .45, 55, 22, 9, '#7a5830', .55); g.restore(); };
  pier(2180, 945, 430, 100); pier(2180, 1400, 300, 80);
  boat(2430, 1140, .06); boat(2460, 870, -.1, 180, 200); boat(2400, 1550, .25, 190, 5); boat(2390, 370, -.75, 190);
  barrel(2225, 965, 19); crate(2285, 1015, 40, .2);

  // paliçada: toras vistas de cima
  const stake = (x, y, r) => { ell(x + 18, y + 22, r, r, 'rgba(8,10,2,.38)'); ell(x, y, r, r, '#3f2a16'); ell(x - 1, y - 1, r - 4, r - 4, hsl(R(26, 36), R(32, 45), R(38, 54))); g.beginPath(); g.arc(x - 2, y - 2, r * .42, 0, TAU); stroke('rgba(60,35,12,.6)', 2); ell(x - 2, y - 2, 3, 3, '#4a2e14'); if (rnd() < .12) ell(x + R(-6, 6), y + R(-6, 6), 9, 7, 'rgba(90,120,45,.75)'); };
  const wall = smooth([[2250, 250], [1980, 250], [1750, 170], [1450, 200], [1150, 140], [820, 260], [560, 380], [440, 620], [440, 900], [430, 1180], [380, 1420], [420, 1780], [720, 1850], [1050, 1800], [1350, 1900], [1700, 1830], [2000, 1870], [2230, 1780]], 3);
  along(wall, 31, (x, y) => { if (x < 520 && y > 955 && y < 1180) return; stake(x + R(-3, 3), y + R(-3, 3), R(18, 23)); });
  // portão aberto e torre
  for (const [y, a] of [[962, .75], [1178, -.75]]) { g.save(); g.translate(440, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.4)'; g.fillRect(-118, 4, 122, 28); planks(-122, -13, 122, 26, false, [27, 34, 34]); g.restore(); stake(440, y, 32); }
  shadow(() => rect(470, 760, 140, 140), 34, 38, .5); planks(470, 760, 140, 140, true, [30, 30, 40]); for (const [x, y] of [[470, 760], [610, 760], [470, 900], [610, 900]]) stake(x, y, 17); ln(492, 900, 492, 960, '#5a3c20', 7); ln(540, 900, 540, 960, '#5a3c20', 7); for (let y = 912; y < 965; y += 14) ln(492, y, 540, y, '#7a5830', 6);

  // vegetação
  const canopy = (x, y, r) => { ell(x + r * .42, y + r * .5, r, r * .92, 'rgba(6,14,4,.42)');
    const hue = R(75, 118), base = R(17, 26);
    for (let ring = 0; ring < 4; ring++) { const n = [14, 11, 8, 4][ring], d = r * [.74, .5, .28, .1][ring];
      for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-.3, .3), cx = x + Math.cos(a) * d - ring * 3, cy = y + Math.sin(a) * d - ring * 3.5, cr = r * R(.24, .36);
        ell(cx + 3, cy + 4, cr, cr, hsl(hue, 40, base - 8, .7));
        for (let k = 0; k < cr * 1.3; k++) { const t = R(0, TAU), q = Math.sqrt(rnd()) * cr, lx = cx + Math.cos(t) * q, ly = cy + Math.sin(t) * q, lit = (-(lx - cx) - (ly - cy)) / cr * 7; ell(lx, ly, R(5, 9), R(2.5, 4.5), hsl(hue + R(-10, 10), R(32, 52), base + ring * 6 + lit + R(-5, 6)), R(0, 3)); } } } };
  const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const area = [...wall, [2600, 1780], [2600, 250]], placed = [];
  const coastX = y => coast.reduce((b, q) => Math.abs(q[1] - y) < Math.abs(b[1] - y) ? q : b)[0];
  for (let i = 0; i < 9000; i++) { const x = R(-60, 2200), y = R(-60, H + 60), r = R(62, 118);
    if (x > coastX(y) - r - 60 || inPoly(x, y, area) || [0, 1, 2, 3, 4, 5, 6, 7].some(k => inPoly(x + Math.cos(k * TAU / 8) * (r + 34), y + Math.sin(k * TAU / 8) * (r + 34), area))) continue;
    if (x < 520 && y > 950 && y < 1185) continue; if (placed.some(p => Math.hypot(x - p[0], y - p[1]) < (r + p[2]) * .62)) continue; placed.push([x, y, r]); }
  placed.sort((a, b) => a[1] - b[1]).forEach(p => canopy(...p));
  const bush = (x, y, r) => { ell(x + 8, y + 10, r, r * .9, 'rgba(6,14,4,.4)'); for (let k = 0; k < r * 2.4; k++) { const t = R(0, TAU), q = Math.sqrt(rnd()) * r; ell(x + Math.cos(t) * q, y + Math.sin(t) * q, R(5, 9), R(3, 5), hsl(R(75, 115), R(35, 55), R(22, 46)), R(0, 3)); } };
  for (const [x, y] of [[640, 470], [700, 420], [640, 1270], [1330, 250], [1680, 260], [2070, 1620], [2000, 1720], [520, 1270], [1480, 1760], [800, 1760], [1350, 560], [2080, 1150]]) bush(x, y, R(30, 48));
  for (let i = 0; i < 240; i++) { const x = R(100, 2150), y = R(100, 2000); if (!inPoly(x, y, area)) stone(x, y, R(5, 17)); }
  for (const [x, y, r] of [[2150, 1700, 34], [2190, 1650, 20], [2130, 140, 30], [2210, 110, 22]]) stone(x, y, r);

  // luz, grão e grade
  const warm = g.createLinearGradient(0, 0, W, H); warm.addColorStop(0, 'rgba(255,225,160,.14)'); warm.addColorStop(1, 'rgba(20,30,60,.2)'); g.fillStyle = warm; g.fillRect(0, 0, W, H);
  const noise = document.createElement('canvas'); noise.width = noise.height = 256; const ng = noise.getContext('2d'), d = ng.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = R(70, 190); d.data.set([v, v, v, 255], i); } ng.putImageData(d, 0, 0);
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = .28; g.fillStyle = g.createPattern(noise, 'repeat'); g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  for (let x = G; x < W; x += G) ln(x, 0, x, H, 'rgba(10,8,4,.28)', 2); for (let y = G; y < H; y += G) ln(0, y, W, y, 'rgba(10,8,4,.28)', 2);
}
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<canvas id="c"></canvas>'); await p.evaluate(`(${draw})()`);
  const fs = require('fs');
  for (const [f, q, w] of [['battlemap.jpg', .9, 2800], ['previa.jpg', .9, 1600]]) {
    const u = await p.evaluate(([q, w]) => { const c = document.getElementById('c'), o = document.createElement('canvas'); o.width = w; o.height = w * c.height / c.width; o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', q); }, [q, w]);
    fs.writeFileSync(__dirname + '/' + f, Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log(errs); await b.close();
})();
