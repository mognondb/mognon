const { chromium } = require('playwright');
function draw(GRID) {
  const G = 70, COLS = 64, ROWS = 48, W = G * COLS, H = G * ROWS;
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
  // ---- terra: terreiro e trilhas ----
  const dirt = (x, y, r, a = 1) => { for (let i = 0; i < r * r / 55; i++) { const t = R(0, TAU), d = Math.sqrt(rnd()) * r; ell(x + Math.cos(t) * d, y + Math.sin(t) * d, R(5, 17), R(4, 13), hsl(R(28, 38), R(30, 42), R(34, 50), R(.14, .42) * a), R(0, 3)); } };
  // vila agrupada em volta da praça
  const YX = 2080, YY = 1130;
  const HOUSES = [[930,975,'madeira',0], [1345,590,'palha',0], [1700,465,'metal',205], [2045,660,'telha',0], [2450,480,'palha',0], [2790,735,'madeira',0],
    [1400,905,'telha',0], [870,1405,'metal',40], [1260,1470,'palha',0], [1665,1595,'madeira',0], [2440,1620,'telha',0], [2810,1475,'metal',205]].map(([x, y, type, hue]) =>
      [x, y, Math.atan2(YY - y, (YX - x) * .6) - Math.PI / 2 + R(-.2, .2), R(200, 228), R(148, 166), type, hue, 1]);
  HOUSES.forEach((a, i) => HOUSES.slice(i + 1).forEach(b => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 300) console.log('perto', a[0], a[1], b[0], b[1], d | 0); }));
  HOUSES.push([3360, 800, .06, 500, 310, 'telha', 0, 1]);
  const door = ([x, y, a, w, h]) => [x - Math.sin(a) * (h / 2 + 50), y + Math.cos(a) * (h / 2 + 50)];
  const main = smooth([[-40, 1180], [480, 1150], [900, 1150], [1400, 1100], [2080, 1130], [2700, 1190], [3200, 1180], [3600, 1300], [3920, 1330]]);
  const toFarm = smooth([[2080, 1130], [2150, 1500], [2080, 1800], [2090, 2120], [2030, 2260], [1600, 2255], [760, 2260]]);
  const eastPath = smooth([[2700, 1190], [3070, 1330], [3130, 1600], [3240, 1800], [3230, 2100], [3200, 2250], [2600, 2265], [2030, 2260]]);
  const roads = [main, toFarm, eastPath, ...HOUSES.map(h => { const d = door(h); const e = [YX + R(-150, 150), YY + R(-70, 70)], m = u => [d[0] + (e[0] - d[0]) * u + R(-75, 75), d[1] + (e[1] - d[1]) * u + R(-60, 60)]; return smooth([d, m(.33), m(.66), e]); }),
    smooth([[1150, 1150], [1080, 880], [1000, 760]]), smooth([[3200, 2250], [3450, 2430], [3520, 2580]])];
  const coreK = (x, y) => { const a = Math.atan2(y - 1085, x - 2090), w = 1 + .09 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 5) + .04 * Math.sin(a * 11); return Math.hypot((x - 2090) / 1200, (y - 1085) / 640) / w; };
  g.save(); g.filter = 'blur(34px)'; g.beginPath(); for (let i = 0; i < 120; i++) { const a = i / 120 * TAU, w = 1 + .09 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 5) + .04 * Math.sin(a * 11); g.lineTo(2090 + Math.cos(a) * 1130 * w, 1085 + Math.sin(a) * 595 * w); } g.closePath(); g.fillStyle = 'rgba(132,101,62,.94)'; g.fill(); g.restore();
  for (let i = 0; i < 5200; i++) { const x = R(750, 3450), y = R(350, 1850), k = coreK(x, y); if (k > 1.08) continue; const r = R(12, 48); ell(x, y, r, r * R(.5, .8), hsl(R(26, 40), R(26, 42), R(30, 50), R(.1, .3) * (k > .9 ? .5 : 1)), R(0, 3)); }
  for (let i = 0; i < 9000; i++) { const x = R(750, 3450), y = R(350, 1850); if (coreK(x, y) > 1) continue; const r = R(1, 4.5); ell(x + 1.5, y + 2, r, r * .75, 'rgba(35,22,8,.3)'); ell(x, y, r, r * .75, hsl(R(28, 42), R(10, 24), R(38, 64))); }
  for (let i = 0; i < 700; i++) { const x = R(800, 3400), y = R(400, 1800); if (coreK(x, y) > .95) continue; const a = R(0, 3); ln(x, y, x + Math.cos(a) * R(8, 18), y + Math.sin(a) * R(8, 18), hsl(R(40, 48), 45, R(50, 66), .6), 1.8); }
  for (let i = 0; i < 220; i++) { const x = R(750, 3450), y = R(350, 1850), k = coreK(x, y); if (k > 1.12 || k < .72) continue; for (let n = 0; n < 9; n++) { const gx = x + R(-20, 20), gy = y + R(-12, 12); ln(gx, gy, gx + R(-7, 7), gy - R(7, 16), hsl(R(66, 100), R(30, 48), R(28, 44), .85), 2.2); } }
  dirt(YX - 150, YY, 300, .9); dirt(YX + 150, YY + 30, 290, .9); dirt(YX, YY - 110, 220, .7); dirt(YX, YY + 130, 220, .7);
  roads.forEach((p, i) => along(p, 14, (x, y) => dirt(x + R(-7, 7), y + R(-7, 7), i ? 34 : 52, i ? .65 : .85)));
  for (let i = 0; i < 4600; i++) { const p = pick(roads), q = pick(p), x = q[0] + R(-34, 34), y = q[1] + R(-34, 34), r = R(1.5, 5); ell(x + 2, y + 2, r, r * .8, 'rgba(30,20,8,.3)'); ell(x, y, r, r * .8, hsl(34, R(10, 25), R(45, 65))); }

  for (let i = 0; i < 2300; i++) { const a = R(0, TAU), d = Math.sqrt(rnd()), x = YX + 60 + Math.cos(a) * d * 500, y = YY + 20 + Math.sin(a) * d * 250; if (rnd() < (d - .75) * 3) continue; const r = R(9, 19), an = R(0, 3); ell(x + 3, y + 3, r, r * .78, 'rgba(35,22,8,.4)', an); ell(x, y, r, r * .78, hsl(R(28, 46), R(12, 22), R(34, 50)), an); ell(x - r * .2, y - r * .22, r * .55, r * .35, 'rgba(255,245,220,.13)', an); }
  // ---- rio ----
  const river = smooth([[-90, 1900], [230, 2010], [560, 2105], [920, 1975], [1300, 1850], [1700, 1925], [2085, 1990], [2450, 2110], [2850, 2100], [3230, 1955], [3560, 1840], [3870, 1930], [4220, 2010]], 4);
  const nr = river.map((p, i) => { const a = river[Math.max(0, i - 1)], b = river[Math.min(river.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; });
  const HW = river.map(([x]) => 132 + 26 * Math.sin(x / 310) + 14 * Math.sin(x / 97) + Math.max(0, x - 3500) * .14);
  const idx = x => river.reduce((b, q, i) => Math.abs(q[0] - x) < Math.abs(river[b][0] - x) ? i : b, 0);
  const at = (x, o = 0) => { const i = idx(x); return [river[i][0] + nr[i][0] * o * HW[i], river[i][1] + nr[i][1] * o * HW[i], Math.atan2(-nr[i][0], nr[i][1]), HW[i]]; };
  const riverDist = (x, y) => { let m = 1e9; for (let i = 0; i < river.length; i++) m = Math.min(m, Math.hypot(x - river[i][0], y - river[i][1]) - HW[i] + 105); return m; };
  const edge = k => { const L = [], R2 = []; river.forEach((p, i) => { const w = HW[i] * k; L.push([p[0] - nr[i][0] * (w + 7 * Math.sin(i * .9) + 5 * Math.sin(i * 2.3)), p[1] - nr[i][1] * (w + 7 * Math.sin(i * .9) + 5 * Math.sin(i * 2.3))]); R2.push([p[0] + nr[i][0] * (w + 7 * Math.sin(i * 1.1 + 2)), p[1] + nr[i][1] * (w + 7 * Math.sin(i * 1.1 + 2))]); }); return [...L, ...R2.reverse()]; };
  g.save(); g.filter = 'blur(12px)'; poly(edge(1.3)); g.fillStyle = 'rgba(48,34,16,.55)'; g.fill(); g.restore();
  poly(edge(1.13)); g.fillStyle = '#8b7047'; g.fill(); poly(edge(1.06)); g.fillStyle = '#b59a66'; g.fill();
  g.save(); poly(edge(1)); g.clip(); g.fillStyle = '#7fc0a2'; g.fillRect(0, 1500, W, 1000);
  const flow = (k, col, blur, off = 0) => { g.save(); g.filter = `blur(${blur}px)`; river.forEach((p, i) => { if (!i) return; const q = river[i - 1]; ln(q[0] + nr[i - 1][0] * off * HW[i - 1], q[1] + nr[i - 1][1] * off * HW[i - 1], p[0] + nr[i][0] * off * HW[i], p[1] + nr[i][1] * off * HW[i], col, HW[i] * k); }); g.restore(); };
  for (let i = 0; i < 1500; i++) { const j = Math.floor(R(0, river.length)), o = (rnd() < .5 ? -1 : 1) * R(.55, .98), px = river[j][0] + nr[j][0] * o * HW[j] + R(-25, 25), py = river[j][1] + nr[j][1] * o * HW[j] + R(-6, 6), r = R(4, 13); ell(px + 3, py + 4, r, r * .75, 'rgba(10,45,40,.3)'); ell(px, py, r, r * .75, hsl(R(30, 90), R(14, 30), R(38, 62)), R(0, 3)); }
  flow(1.62, 'rgba(58,152,140,.62)', 14); flow(1.18, 'rgba(26,112,128,.85)', 20); flow(.68, 'rgba(14,78,110,.92)', 22); flow(.26, 'rgba(8,52,90,.9)', 16, .08);
  // reflexo do céu e sombra das margens
  flow(.2, 'rgba(150,225,235,.28)', 16, -.34); flow(.3, 'rgba(3,26,40,.45)', 14, -1.02);
  // peixes
  for (let i = 0; i < 38; i++) { const [x, y, a] = at(R(150, 3800), R(-.55, .55)); g.save(); g.translate(x, y); g.rotate(a + R(-.25, .25)); ell(0, 0, 15, 5, 'rgba(4,28,45,.55)'); poly([[-13, 0], [-24, -7], [-24, 7]]); g.fillStyle = 'rgba(4,28,45,.55)'; g.fill(); g.restore(); }
  // correnteza
  for (let i = 0; i < 1100; i++) { const x = R(-60, 4000), o = R(-.88, .88), L = R(30, 120), ph = R(0, 6); g.beginPath(); for (let k = 0; k <= 8; k++) { const [px, py] = at(x + L * k / 8, o); g.lineTo(px, py + Math.sin(ph + k * .9) * 3.5); } const lg = rnd(); stroke(lg < .12 ? 'rgba(240,255,252,.7)' : lg < .55 ? 'rgba(170,232,228,.3)' : 'rgba(6,50,78,.3)', R(1.5, 3.6)); }
  for (let i = 0; i < 320; i++) { const [x, y] = at(R(0, 3900), R(-.6, .2)); ln(x - 6, y, x + 6, y, 'rgba(255,255,240,.75)', 2.4); if (rnd() < .2) ln(x, y - 6, x, y + 6, 'rgba(255,255,240,.6)', 2); }
  const boulder = (x, y, r) => { const ang = R(-.3, .3); ell(x + r * .4, y + r * .45, r * 1.1, r * .8, 'rgba(2,24,32,.5)', ang);
    for (let k = 0; k < 90; k++) { const a = R(1.7, 4.6), d = r * R(1, 1.45); ell(x + Math.cos(a) * d, y + Math.sin(a) * d * .8, R(2, 7), R(1.5, 4), `rgba(240,255,252,${R(.35, .9)})`); }
    for (let k = 0; k < 26; k++) { const L = R(r, r * 3.6), oy = R(-r * .9, r * .9); g.beginPath(); g.moveTo(x + r * .5, y + oy * .6); g.quadraticCurveTo(x + L * .6, y + oy * 1.3, x + L, y + oy); stroke(`rgba(232,252,248,${R(.15, .55)})`, R(1.5, 4)); }
    ell(x, y, r, r * .78, hsl(R(30, 50), 10, 40), ang); ell(x - r * .16, y - r * .18, r * .72, r * .5, hsl(40, 10, 55), ang); ell(x - r * .32, y - r * .32, r * .34, r * .2, 'rgba(255,248,230,.45)', ang); if (rnd() < .7) ell(x + R(-r, r) * .3, y - r * .2, r * .38, r * .22, hsl(95, 45, 36, .85), ang); };
  // corredeira e pedras soltas
  for (const [x, o, r] of [[660, -.35, 30], [710, .3, 40], [760, -.05, 19], [800, .55, 24], [630, .62, 17], [2900, .28, 34], [2955, -.3, 24], [3000, .55, 18], [1480, .48, 21]]) { const [px, py] = at(x, o); boulder(px, py, r); }
  // cascata antes da paliçada
  { const casc = []; for (let o = -1.1; o <= 1.1; o += .1) { const [x, y] = at(285 + Math.sin(o * 7) * 16, o); casc.push([x, y]); }
    casc.forEach(([x, y]) => { for (let k = 0; k < 16; k++) { const yy = y + R(-14, 14), L = R(30, 130); g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + L * .5, yy + R(-4, 8), x + L, yy + R(4, 20)); stroke(`rgba(235,252,250,${R(.25, .75)})`, R(2, 5)); } });
    casc.forEach(([x, y]) => { for (let k = 0; k < 14; k++) ell(x + R(20, 75), y + R(-14, 22), R(3, 11), R(3, 9), `rgba(245,255,253,${R(.2, .65)})`); });
    casc.forEach(([x, y]) => { boulder(x - 6, y + R(-5, 5), R(17, 27)); }); }
  g.restore();
  // espuma na linha d'água
  const rim = edge(1); g.save(); g.setLineDash([22, 14, 8, 18]); poly(rim); stroke('rgba(225,248,238,.55)', 5); g.restore();
  // margens: pedras, relva caída sobre a água, juncos e flores
  river.forEach((p, i) => { if (!i) return; for (const sd of [-1, 1]) for (let m = 0; m < 3; m++) { const q = river[i - 1], u = rnd(), bx = q[0] + (p[0] - q[0]) * u, by = q[1] + (p[1] - q[1]) * u, o = sd * HW[i] * R(1, 1.2), px = bx + nr[i][0] * o, py = by + nr[i][1] * o, k = rnd();
    if (k < .2) { const r = R(8, 22); ell(px + 5, py + 7, r, r * .8, 'rgba(8,20,10,.4)'); ell(px, py, r, r * .78, hsl(R(30, 60), 9, R(36, 54)), R(0, 3)); ell(px - r * .25, py - r * .28, r * .55, r * .34, 'rgba(255,250,235,.28)'); }
    else if (k < .62) for (let n = 0; n < 8; n++) ell(px + R(-13, 13), py + R(-10, 10), R(5, 12), R(2.5, 5), hsl(R(72, 115), R(38, 56), R(24, 46)), R(0, 3));
    else if (k < .7) for (let n = 0; n < 11; n++) { const gx = px + R(-13, 13), gy = py + R(-6, 8); ln(gx, gy, gx + R(-9, 9), gy - R(18, 40), hsl(R(68, 100), R(36, 56), R(32, 52)), 3); if (rnd() < .22) ell(gx + R(-4, 4), gy - 32, 3.5, 9, '#7a4f2a'); }
    else if (k < .74) { const col = pick(['#f4d35e', '#f2a3b3', '#e8e4f4', '#8fb8f0']); for (let n = 0; n < 7; n++) ell(px + R(-14, 14), py + R(-10, 10), 4, 4, col); } } });
  // vitórias-régias nos remansos
  for (const [x, o] of [[880, -.72], [1180, .74], [1950, -.74], [2900, .7], [3450, -.72], [3700, .68]]) { const [cx, cy] = at(x, o); for (let i = 0; i < 9; i++) { const lx = cx + R(-55, 55), ly = cy + R(-18, 18), r = R(10, 17), st = R(0, TAU); ell(lx + 5, ly + 7, r, r * .85, 'rgba(3,30,35,.4)'); g.beginPath(); g.moveTo(lx, ly); g.arc(lx, ly, r, st + .45, st + TAU); g.closePath(); g.fillStyle = hsl(R(92, 122), R(42, 58), R(34, 48)); g.fill(); for (let k = 0; k < 5; k++) ln(lx, ly, lx + Math.cos(st + 1 + k) * r * .8, ly + Math.sin(st + 1 + k) * r * .8, 'rgba(220,240,160,.35)', 1.2); if (rnd() < .28) { for (let k = 0; k < 7; k++) ell(lx + Math.cos(k * .9) * 6, ly + Math.sin(k * .9) * 6, 6, 3.4, '#f6dbe6', k * .9); ell(lx, ly, 4, 4, '#f2c14e'); } } }
  // patos
  for (const [x, o] of [[1420, -.1], [1475, .12], [1530, -.2], [2350, .2], [2395, .02]]) { const [px, py, a] = at(x, o); g.save(); g.translate(px, py); g.rotate(a); for (const d of [-1, 1]) { ln(-10, d * 7, -58, d * 26, 'rgba(220,248,244,.45)', 2.5); } ell(4, 8, 17, 11, 'rgba(3,30,40,.4)'); ell(0, 0, 18, 11, pick(['#f2ecdc', '#9a7248', '#f2ecdc'])); ell(-3, -1, 10, 6, 'rgba(120,90,60,.45)'); ell(16, 0, 8, 7, '#2f6b45'); poly([[22, -3], [31, 0], [22, 3]]); g.fillStyle = '#e8a33a'; g.fill(); g.restore(); }

  // ---- mar, areia, espuma ----
  const coast = smooth([[4010, -60], [3900, 300], [4020, 650], [3860, 950], [3800, 1300], [3900, 1650], [3810, 1900], [3930, 2200], [3850, 2550], [4000, 2900], [3940, 3420]], 4);
  along(coast, 14, (x, y) => { for (let i = 0; i < 8; i++) ell(x - R(0, 95), y + R(-14, 14), R(9, 24), R(7, 18), hsl(R(38, 46), R(30, 45), R(48, 66), .55)); });
  for (let i = 0; i < 2200; i++) { const q = pick(coast); ell(q[0] - R(4, 100), q[1] + R(-12, 12), R(1, 4), R(1, 3), hsl(36, 20, R(35, 75), .8)); }
  const sea = () => poly([...coast, [W + 50, H + 80], [W + 50, -80]]);
  g.save(); sea(); g.clip(); const gr = g.createLinearGradient(3800, 0, W, 0); gr.addColorStop(0, '#79c2ad'); gr.addColorStop(.18, '#3f978f'); gr.addColorStop(.45, '#24707c'); gr.addColorStop(1, '#123e55'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2400; i++) { const x = R(3750, W), y = R(0, H); ell(x, y, R(14, 60), R(4, 14), hsl(R(180, 200), 35, R(16, 48), .22), R(-.2, .2)); }
  for (let i = 0; i < 1000; i++) { const x = R(3900, W), y = R(0, H), w = R(16, 46); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - R(5, 10), x + w, y); stroke('rgba(200,230,225,.22)', 2.5); }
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

  const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  // uma só fazenda coletiva: talhões vizinhos, cerca única
  const V = [ [[800,2350],[1340,2330],[1860,2345],[2400,2335],[2900,2370]], [[780,2690],[1350,2660],[1860,2685],[2385,2665],[2920,2690]], [[880,3010],[1350,3000],[1855,3030],[2390,3010],[2860,2990]] ];
  const KINDS = [['milho','folha','folha','abobora'], ['milho','trigo','abobora','folha']];
  const soft = (p, j = 14) => { const q = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; q.push(a); for (const u of [.25, .5, .75]) q.push([a[0] + (b[0] - a[0]) * u + R(-j, j), a[1] + (b[1] - a[1]) * u + R(-j, j)]); }); return smooth([...q, q[0]], 3); };
  const outline = soft([...V[0], V[1][4], ...[...V[2]].reverse(), V[1][0]], 26);
  poly(outline); g.fillStyle = '#6b4c2d'; g.fill(); g.lineWidth = 46; g.strokeStyle = 'rgba(107,76,45,.75)'; g.lineJoin = 'round'; g.stroke();
  for (let i = 0; i < 5200; i++) { const x = R(770, 2930), y = R(2320, 3040); if (inPoly(x, y, outline)) ell(x, y, R(2, 6), R(2, 4), hsl(R(26, 38), R(28, 40), R(30, 52), .7)); }
  KINDS.forEach((row, j) => row.forEach((kind, i) => {
    const c = [V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]], cx = c.reduce((a, p) => a + p[0], 0) / 4, cy = c.reduce((a, p) => a + p[1], 0) / 4;
    const q = c.map(([x, y]) => [x + Math.sign(cx - x) * 30, y + Math.sign(cy - y) * 26]);
    g.save(); poly(soft(q, 13)); g.fillStyle = hsl(26, 37, 24); g.fill(); g.clip();
    const x0 = cx - 320, x1 = cx + 320, tilt = R(-.03, .03);
    for (let yy = cy - 210; yy < cy + 210; yy += kind === 'trigo' ? 30 : 48) { const Y = x => yy + (x - cx) * tilt; ln(x0, Y(x0), x1, Y(x1), hsl(24, 38, 32), kind === 'trigo' ? 16 : 27);
      for (let x = x0; x < x1; x += kind === 'trigo' ? 9 : 38) { const px = x + R(-4, 4), py = Y(x) + R(-4, 4);
        if (kind === 'trigo') { for (let k = 0; k < 4; k++) { const bx = px + R(-6, 6), by = py + R(-8, 8); ln(bx, by, bx + R(-5, 5), by - R(10, 18), hsl(R(40, 50), R(50, 68), R(42, 64)), 2.6); ell(bx, by - 15, 2.5, 5, '#d8b257'); } continue; }
        if (rnd() < .06) continue; ell(px + 6, py + 8, 14, 10, 'rgba(10,8,0,.35)'); const hue = kind === 'milho' ? R(60, 78) : kind === 'abobora' ? R(95, 115) : R(85, 128), n = kind === 'milho' ? 6 : 9;
        for (let k = 0; k < n; k++) { const a = k / n * TAU + R(-.3, .3), l = kind === 'milho' ? R(15, 22) : R(8, 12); ell(px + Math.cos(a) * l * .7, py + Math.sin(a) * l * .7, l * .75, kind === 'milho' ? 3.8 : l * .5, hsl(hue, R(35, 55), R(28, 52)), a); }
        ell(px, py, 4, 4, kind === 'milho' ? '#d9b84e' : hsl(hue, 45, 60)); if (kind === 'abobora' && rnd() < .5) { ell(px + 12, py + 7, 9, 8, '#d9822f'); ell(px + 10, py + 5, 3, 3, '#f0b25c'); } } }
    g.restore(); }));
  // canal de irrigação tirado do rio
  for (const ch of [smooth([[1860, 2045], [1850, 2200], [1862, 2345], [1860, 2685], [1855, 3030]])]) { g.beginPath(); ch.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); stroke('#6e5a38', 40); stroke('#3f7173', 24); along(ch, 30, (x, y) => ln(x - 5, y, x + 5, y + 12, 'rgba(210,240,232,.4)', 2)); }
  const farmFence = [...outline.filter((p, i) => i % 9 === 0), outline[0]].map(([x, y]) => [x + (x < 1850 ? -46 : 46), y + (y < 2670 ? -40 : 40)]);
  for (let i = 0; i < farmFence.length - 1; i++) { const [a, b] = [farmFence[i], farmFence[i + 1]]; if (Math.abs(a[1] - b[1]) < 60 && a[1] < 2400 && Math.min(a[0], b[0]) < 1900 && Math.max(a[0], b[0]) > 1500) continue; ln(a[0] + 5, a[1] + 8, b[0] + 5, b[1] + 8, 'rgba(10,8,0,.3)', 8); ln(a[0], a[1], b[0], b[1], '#8a6a42', 7); along([a, b], 70, (x, y) => { ell(x, y, 9, 9, '#5d4026'); ell(x - 1, y - 1, 4, 4, '#a98658'); }); }
  planks(1808, 2228, 106, 62, true, [30, 32, 40]);
  // espantalhos
  for (const [x, y] of [[1340, 2680], [2390, 2670]]) { ell(x + 14, y + 18, 26, 20, 'rgba(10,8,0,.35)'); ln(x - 36, y, x + 36, y, '#7a5830', 9); ell(x, y, 17, 14, '#8d5a4c'); ell(x, y, 13, 13, '#d8b257'); ell(x, y, 7, 7, '#a9853a'); }

  // curral e cavalos
  dirt(3520, 2740, 220, 1);
  const horse = (x, y, a, hue, l) => { g.save(); g.translate(x, y); g.rotate(a); ell(14, 18, 66, 30, 'rgba(10,8,0,.35)'); const body = hsl(hue, 42, l), dk = hsl(hue, 42, l - 14);
    g.beginPath(); g.moveTo(-58, 0); g.bezierCurveTo(-90, 12, -100, -10, -106, 4); stroke(hsl(hue, 30, 14), 11);
    for (const [lx, ly] of [[-36, -26], [-36, 26], [28, -24], [28, 24]]) ell(lx, ly, 9, 8, dk);
    ell(-30, 0, 34, 28, body); ell(10, 0, 40, 23, body); ell(34, 0, 24, 25, body); poly([[42, -14], [82, -8], [82, 8], [42, 14]]); g.fillStyle = body; g.fill(); ell(92, 0, 20, 11, body); ell(108, 0, 8, 8, dk);
    ln(36, 0, 82, 0, hsl(hue, 30, 14), 8); ln(80, -9, 74, -18, dk, 6); ln(80, 9, 74, 18, dk, 6); ell(-20, -8, 20, 8, 'rgba(255,240,210,.16)'); g.restore(); };
  for (let i = 0; i < 420; i++) { const x = R(3400, 3620), y = R(2600, 2660), a = R(0, 3); ln(x, y, x + Math.cos(a) * 14, y + Math.sin(a) * 14, hsl(46, 60, R(45, 65), .8), 2); }
  horse(3440, 2745, -.35, 22, 32); horse(3590, 2845, 2.75, 32, 55);
  const fence = pts => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); g.save(); g.translate(...a); g.rotate(ang); g.fillStyle = 'rgba(10,8,0,.3)'; g.fillRect(6, 8, d, 12); planks(0, -8, d, 7, false, [30, 32, 40]); planks(0, 4, d, 7, false, [30, 32, 34]); g.restore(); } for (const [x, y] of pts) { ell(x + 6, y + 8, 12, 12, 'rgba(10,8,0,.4)'); ell(x, y, 12, 12, '#6d4c2c'); ell(x, y, 6, 6, '#a47f53'); } };
  fence([[3330, 2610], [3520, 2560], [3710, 2630], [3730, 2850], [3600, 2940], [3380, 2910], [3300, 2760], [3330, 2610]]);
  planks(3620, 2620, 80, 42, false, [30, 20, 34]); ell(3660, 2641, 32, 12, '#3c6a70');

  // casas vistas de cima
  const roof = (cx, cy, w, h, ang, type, hue, face = 1) => { g.save(); g.filter = 'blur(9px)'; g.translate(cx + 40, cy + 46); g.rotate(ang); g.fillStyle = 'rgba(8,12,4,.46)'; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); g.save(); g.translate(cx, cy); g.rotate(ang);
    const X = -w / 2, Y = -h / 2;
    { g.restore(); g.save();
      const ca = Math.cos(ang), sa = Math.sin(ang), P = [[X + 10, Y + 10], [-X - 10, Y + 10], [-X - 10, -Y - 10], [X + 10, -Y - 10]].map(([u, v]) => [cx + u * ca - v * sa, cy + u * sa + v * ca]), D = 34;
      for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], nx = b[1] - a[1], ny = a[0] - b[0]; if (ny <= 0) continue;
        const face = [a, b, [b[0], b[1] + D], [a[0], a[1] + D]]; poly(face); g.fillStyle = hsl(27, 34, nx > 0 ? 23 : 31); g.fill(); stroke('#1d1208', 4);
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (k, dy) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + dy];
        for (let k = 22; k < len; k += 24) ln(...at(k / len, 3), ...at(k / len, D - 3), 'rgba(20,10,3,.5)', 2);
        for (let k = 46; k < len - 30; k += 74) { const [wx, wy] = at(k / len, D * .42), gl = g.createRadialGradient(wx, wy + 24, 2, wx, wy + 24, 66); gl.addColorStop(0, 'rgba(255,170,70,.2)'); gl.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = gl; g.fillRect(wx - 66, wy - 42, 132, 132);
          poly([at((k - 13) / len, 8), at((k + 13) / len, 8), at((k + 13) / len, 27), at((k - 13) / len, 27)]); g.fillStyle = '#ffcf6b'; g.fill(); stroke('#2b1b0c', 5); ln(...at(k / len, 8), ...at(k / len, 27), '#2b1b0c', 3); }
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
  HOUSES.forEach(([x, y, a, w, h, type, hue, f]) => roof(x, y, w, h, a, type, hue, f));
  // celeiro comunitário e galinheiro
  roof(3175, 2435, 350, 215, -.04, 'metal', 20, -1); roof(3050, 2880, 210, 150, .05, 'palha', 0, -1);
  for (let i = 0; i < 16; i++) { const x = R(3000, 3240), y = R(2715, 2738); ell(x + 5, y + 6, 13, 9, 'rgba(10,8,0,.3)'); ell(x, y, 13, 9, pick(['#e9e2cf', '#b9783c', '#6d5a4a']), R(0, 3)); ell(x + 9, y - 3, 6, 5, '#e9e2cf'); ell(x + 13, y - 6, 3, 3, '#c23a2a'); }
  for (const [x, y] of HOUSES.filter(h => h[5] === 'telha').map(([x, y, a, w, h]) => { const u = w * .24 + 23, v = 47 - h / 2; return [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]; })) for (let k = 0; k < 16; k++) { const r = 14 + k * 3.4, gx = x + k * 14 + R(-8, 8), gy = y - k * 17 + R(-8, 8), gr = g.createRadialGradient(gx, gy, 0, gx, gy, r); gr.addColorStop(0, 'rgba(235,232,225,.2)'); gr.addColorStop(1, 'rgba(235,232,225,0)'); g.fillStyle = gr; g.fillRect(gx - r, gy - r, r * 2, r * 2); }

  // objetos
  const barrel = (x, y, r = 24) => { ell(x + 10, y + 12, r, r, 'rgba(10,8,0,.4)'); ell(x, y, r, r, '#4e321c'); ell(x, y, r - 4, r - 4, '#8a5f38'); for (let k = -2; k <= 2; k++) ln(x + k * 8, y - r + 7, x + k * 8, y + r - 7, 'rgba(40,22,8,.6)', 2); g.beginPath(); g.arc(x, y, r - 7, 0, TAU); stroke('#3a3a3a', 3); };
  const crate = (x, y, z, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.4)'; g.fillRect(-z / 2 + 10, -z / 2 + 12, z, z); planks(-z / 2, -z / 2, z, z, true, [34, 40, 46]); ln(-z / 2 + 4, -z / 2 + 4, z / 2 - 4, z / 2 - 4, '#5a3c20', 7); rect(-z / 2, -z / 2, z, z); stroke('#2b1c0e', 4); g.restore(); };
  const log = (x, y, len, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.38)'; g.fillRect(-len / 2 + 8, -2, len, 24); rect(-len / 2, -13, len, 26); g.fillStyle = '#6a4526'; g.fill(); for (let i = 0; i < 8; i++) ln(R(-len / 2, 0), R(-9, 9), R(0, len / 2), R(-9, 9), 'rgba(35,20,8,.55)', 2); stroke('#2b1c0e', 3); for (const sx of [-len / 2, len / 2]) { ell(sx, 0, 8, 13, '#c29a68'); g.beginPath(); g.ellipse(sx, 0, 4, 7, 0, 0, TAU); stroke('#7d5a34', 2); } g.restore(); };
  const stone = (x, y, r) => { ell(x + r * .35, y + r * .4, r, r * .8, 'rgba(10,8,0,.35)'); const a = R(0, 3); ell(x, y, r, r * .8, hsl(R(30, 60), 8, R(42, 56)), a); ell(x - r * .25, y - r * .25, r * .55, r * .4, 'rgba(255,250,235,.25)', a); };
  // poço
  const WX = 1780, WY = 1060;
  for (let k = 0; k < 14; k++) stone(WX + Math.cos(k / 14 * TAU) * 62, WY + Math.sin(k / 14 * TAU) * 62, 20); ell(WX, WY, 48, 48, '#14262b'); ell(WX - 14, WY - 12, 16, 10, 'rgba(150,200,205,.35)', -.6); planks(WX - 80, WY - 9, 160, 16, false, [28, 36, 30]); barrel(WX + 95, WY + 45, 20);
  // fogueira
  const FX = 2140, FY = 1170;
  const glow = g.createRadialGradient(FX, FY, 10, FX, FY, 260); glow.addColorStop(0, 'rgba(255,170,60,.55)'); glow.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = glow; g.fillRect(FX - 260, FY - 260, 520, 520);
  ell(FX, FY, 50, 50, '#2a2320'); for (let k = 0; k < 12; k++) stone(FX + Math.cos(k / 12 * TAU) * 58, FY + Math.sin(k / 12 * TAU) * 58, 17);
  for (const a of [.4, 1.5, 2.6]) { g.save(); g.translate(FX, FY); g.rotate(a); g.fillStyle = '#4a2a14'; g.fillRect(-40, -7, 80, 14); g.restore(); }
  for (const [r, col] of [[30, '#d9561f'], [20, '#f2952c'], [10, '#ffe08a']]) { g.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, d = r * (k % 2 ? .55 : 1.15); g.lineTo(FX + Math.cos(a) * d, FY + Math.sin(a) * d); } g.closePath(); g.fillStyle = col; g.fill(); }
  log(FX - 115, FY, 130, 1.57); log(FX, FY + 115, 140, 0); log(FX + 115, FY, 130, 1.57);
  // mesas coletivas, varais, depósitos
  for (const [x, y] of [[2440, 1060], [2440, 1190]]) { planks(x - 130, y - 28, 260, 56, false, [30, 36, 42]); log(x, y - 52, 230, 0); for (let i = 0; i < 5; i++) ell(x - 100 + i * 50, y, 11, 11, pick(['#c9c2b0', '#8a9aa0', '#b9784a'])); }
  const roupa = (x, y, len, a) => { g.save(); g.translate(x, y); g.rotate(a); ell(8, 10, 10, 10, 'rgba(10,8,0,.35)'); ell(len + 8, 10, 10, 10, 'rgba(10,8,0,.35)'); ln(0, 0, len, 0, '#d8d0b8', 2.5); for (let px = 16; px < len - 36; px += 44) { g.fillStyle = 'rgba(10,8,0,.25)'; g.fillRect(px + 12, 14, 32, 26); g.fillStyle = pick(['#c9bda0', '#8d5a4c', '#5f7488', '#a8a26a', '#d8d2c2']); g.fillRect(px, -3, 32, R(26, 40)); } ell(0, 0, 9, 9, '#5d4026'); ell(len, 0, 9, 9, '#5d4026'); g.restore(); };
  // lavadouro na beira do rio
  { const [x, y, a] = at(960, -1.02); g.save(); g.translate(x, y); g.rotate(a); planks(-120, -36, 240, 76, false, [30, 28, 42]); for (const [u, c] of [[-70, '#c9bda0'], [0, '#8d5a4c'], [72, '#5f7488']]) ell(u, R(-8, 12), 24, 15, c, R(0, 3)); for (const u of [-112, 112]) ell(u, 36, 11, 11, '#4a2f18'); g.restore(); roupa(640, 1700, 200, .1); }
  // barris e caixas
  for (const [x, y] of [[3055, 760], [3062, 822], [3668, 900], [3662, 962], [3425, 2340], [3442, 2400], [1185, 700]]) barrel(x, y, R(20, 26));
  for (const [x, y, z] of [[3055, 895, 52], [3420, 2470, 50], [3470, 2510, 36], [1180, 640, 40]]) crate(x, y, z, R(-.4, .4));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { const x = 2990 + i * 64, y = 2680 + k * 0; if (k) continue; g.fillStyle = 'rgba(10,8,0,.35)'; g.fillRect(x - 18, y - 12, 58, 46); rect(x - 26, y - 22, 56, 44); g.fillStyle = '#d9b84e'; g.fill(); stroke('#8a6a2a', 3); ln(x - 8, y - 22, x - 8, y + 22, '#8a6a2a', 3); ln(x + 12, y - 22, x + 12, y + 22, '#8a6a2a', 3); }
  // oficina e lenha
  dirt(900, 640, 170, 1); for (let j = 0; j < 4; j++) log(895 + R(-6, 6), 540 + j * 28, 130, -.05); for (let j = 0; j < 3; j++) log(1090, 440 + j * 28, 110, .1);
  planks(860, 690, 170, 86, false, [30, 30, 36]); ell(895, 728, 18, 18, '#4a4a48'); ln(925, 715, 995, 755, '#8a8a85', 9);
  // gerador
  planks(3690, 650, 100, 76, false, [95, 18, 34]); for (let i = 0; i < 5; i++) ln(3704 + i * 15, 664, 3704 + i * 15, 712, '#20241a', 5); ell(3774, 670, 10, 10, '#b33a2a'); barrel(3700, 765, 22); barrel(3752, 772, 22); g.beginPath(); g.moveTo(3690, 690); g.bezierCurveTo(3650, 700, 3660, 780, 3610, 800); stroke('#17140f', 6);
  // varais de peixe e redes
  const rack = (x, y) => { g.fillStyle = 'rgba(10,8,0,.3)'; g.fillRect(x + 16, y + 16, 150, 70); for (const yy of [y, y + 40]) { ln(x - 8, yy, x + 158, yy, '#4f3319', 8); for (let i = 0; i < 7; i++) { const fx = x + 10 + i * 22; ell(fx, yy + 17, 7, 17, hsl(190, 12, R(58, 72))); poly([[fx - 8, yy + 40], [fx + 8, yy + 40], [fx, yy + 31]]); g.fillStyle = '#8d9ea0'; g.fill(); ln(fx, yy + 6, fx, yy + 28, 'rgba(50,70,75,.6)', 2); } } };
  rack(3560, 1470); rack(3600, 1590);
  g.save(); g.translate(3500, 1090); g.rotate(.2); g.fillStyle = 'rgba(190,180,150,.16)'; g.fillRect(0, 0, 190, 110); for (let i = 0; i <= 190; i += 14) { ln(i, 0, i - 22, 110, 'rgba(225,215,180,.6)', 1.4); ln(i - 22, 0, i, 110, 'rgba(225,215,180,.6)', 1.4); } rect(0, 0, 190, 110); stroke('#6b4a2a', 6); for (let i = 0; i <= 190; i += 38) ell(i, 0, 8, 8, '#c4713a'); g.restore();

  // trapiches e barcos
  const pier = (x, y, w, h) => { g.fillStyle = 'rgba(3,18,22,.45)'; g.fillRect(x + 20, y + 30, w, h); planks(x, y, w, h, true, [28, 28, 40]); for (let px = x + 60; px < x + w + 10; px += 130) for (const py of [y, y + h]) { ell(px, py, 14, 14, '#3f2a17'); ell(px, py, 7, 7, '#8d6b45'); } };
  const boat = (x, y, a, L = 200, hue = 24) => { g.save(); g.translate(x, y); g.rotate(a); const hull = k => { g.beginPath(); g.moveTo(-L / 2, -26 * k); g.bezierCurveTo(-L * .1, -52 * k, L * .25, -44 * k, L / 2 * (.9 + .1 * k), 0); g.bezierCurveTo(L * .25, 44 * k, -L * .1, 52 * k, -L / 2, 26 * k); g.closePath(); };
    g.save(); g.translate(14, 20); hull(1); g.fillStyle = 'rgba(3,18,22,.45)'; g.fill(); g.restore(); hull(1); g.fillStyle = hsl(hue, 42, 36); g.fill(); stroke('#22160b', 4); hull(.72); g.fillStyle = hsl(30, 32, 52); g.fill(); stroke('#4a3018', 3);
    for (const bx of [-L * .22, L * .08]) planks(bx, -34, 20, 68, false, [28, 34, 32]); ln(-30, -12, L * .42, 50, '#7a5830', 9); ell(L * .45, 55, 22, 9, '#7a5830', .55); g.restore(); };
  // pontes
  const bridge = x => { const [px, py, a, hw] = at(x), len = hw * 2 + 120;
    g.save(); g.filter = 'blur(10px)'; g.translate(px + 46, py + 30); g.rotate(a); g.fillStyle = 'rgba(2,18,26,.55)'; g.beginPath(); g.moveTo(-70, -len / 2 + 30); g.quadraticCurveTo(-20, 0, -70, len / 2 - 30); g.lineTo(80, len / 2 - 30); g.quadraticCurveTo(130, 0, 80, -len / 2 + 30); g.fill(); g.restore();
    g.save(); g.translate(px, py); g.rotate(a);
    for (const e of [-1, 1]) for (let k = 0; k < 16; k++) { const sx = R(-92, 92), sy = e * len / 2 + R(-18, 18), r = R(14, 22); ell(sx + 4, sy + 5, r, r * .8, 'rgba(10,8,0,.4)'); ell(sx, sy, r, r * .8, hsl(36, 9, R(44, 60))); ell(sx - 4, sy - 4, r * .5, r * .35, 'rgba(255,248,230,.3)'); }
    planks(-74, -len / 2, 148, len, false, [27, 40, 41]);
    const lg = g.createLinearGradient(0, -len / 2, 0, len / 2); lg.addColorStop(0, 'rgba(20,8,0,.5)'); lg.addColorStop(.42, 'rgba(255,230,180,.28)'); lg.addColorStop(.58, 'rgba(255,230,180,.22)'); lg.addColorStop(1, 'rgba(20,8,0,.55)'); g.fillStyle = lg; g.fillRect(-74, -len / 2, 148, len);
    for (const sx of [-76, 76]) { ln(sx + 8, -len / 2 + 6, sx + 8, len / 2 + 6, 'rgba(10,5,0,.4)', 12); ln(sx, -len / 2, sx, len / 2, '#3d2613', 17); ln(sx - 3, -len / 2, sx - 3, len / 2, '#b48a58', 6); for (let k = 0; k <= 5; k++) { const yy = -len / 2 + k * len / 5; ell(sx + 6, yy + 8, 15, 15, 'rgba(10,5,0,.4)'); ell(sx, yy, 15, 15, '#3d2613'); ell(sx - 2, yy - 2, 8, 8, '#c49a66'); } }
    g.restore(); };
  bridge(2085); bridge(3228);
  // moinho d'água
  { const [x, y] = at(2660, -1.08);
    for (let k = 0; k < 70; k++) ell(x + R(-70, 75), y + R(75, 215), R(3, 11), R(3, 8), `rgba(240,255,252,${R(.2, .7)})`);
    g.save(); g.translate(x, y + 105); g.fillStyle = 'rgba(2,20,28,.5)'; g.fillRect(-20, -85, 92, 200);
    planks(-42, -100, 84, 200, false, [28, 40, 30]); for (let yy = -96; yy <= 96; yy += 24) { ln(-58, yy, 58, yy + 4, '#2f1d0e', 11); ln(-58, yy - 3, 58, yy + 1, '#a47c4e', 4); }
    for (const sx of [-44, 44]) ln(sx, -100, sx, 100, '#3d2613', 9); ln(0, -150, 0, 30, '#2f1d0e', 20); ell(0, 0, 17, 17, '#5b5248'); g.restore();
    roof(x - 6, y - 72, 210, 150, 0, 'telha', 0); }
  // barco amarrado na margem
  { const [x, y, a] = at(2330, -.82); boat(x, y, a + .08, 170, 28); }

  // trapiches e barcos
  pier(3790, 1290, 520, 104); pier(3760, 800, 320, 80); pier(3810, 2350, 300, 80);
  boat(4090, 1490, .04); boat(4130, 1170, -.08, 180, 200); boat(4060, 2510, .25, 190, 5); boat(4070, 640, -.2, 180, 100); boat(4100, 2770, -.6, 200); boat(3700, 1885, .05, 160, 200);
  barrel(3835, 1310, 19); crate(3900, 1365, 40, .2); barrel(4260, 1320, 19);

  // paliçada: toras vistas de cima
  const stake = (x, y, r) => { ell(x + 18, y + 22, r, r, 'rgba(8,10,2,.38)'); ell(x, y, r, r, '#3f2a16'); ell(x - 1, y - 1, r - 4, r - 4, hsl(R(26, 36), R(32, 45), R(38, 54))); g.beginPath(); g.arc(x - 2, y - 2, r * .42, 0, TAU); stroke('rgba(60,35,12,.6)', 2); ell(x - 2, y - 2, 3, 3, '#4a2e14'); if (rnd() < .12) ell(x + R(-6, 6), y + R(-6, 6), 9, 7, 'rgba(90,120,45,.75)'); };
  const wall = smooth([[3960, 420], [3600, 300], [3100, 260], [2500, 190], [1900, 240], [1400, 200], [850, 420], [520, 700], [490, 1150], [560, 1500], [520, 2060], [460, 2300], [380, 2550], [600, 2980], [1100, 3150], [1700, 3170], [2250, 3060], [2800, 3170], [3400, 3090], [3870, 2990]], 3);
  along(wall, 31, (x, y) => { if (x < 700 && y > 1035 && y < 1265) return; if (riverDist(x, y) < 104) { ell(x, y, 8, 8, '#4a2f18'); ell(x - 1, y - 1, 4, 4, '#a98658'); return; } stake(x + R(-2, 2), y + R(-2, 2), R(19, 23)); });
  const tower = (x, y) => { shadow(() => rect(x, y, 150, 150), 34, 38, .5); planks(x, y, 150, 150, true, [30, 30, 40]); for (const [px, py] of [[x, y], [x + 150, y], [x, y + 150], [x + 150, y + 150]]) stake(px, py, 18); rect(x + 14, y + 14, 122, 122); stroke('#5a3c20', 7); ln(x + 40, y + 150, x + 40, y + 205, '#5a3c20', 7); ln(x + 92, y + 150, x + 92, y + 205, '#5a3c20', 7); for (let yy = y + 164; yy < y + 210; yy += 14) ln(x + 40, yy, x + 92, yy, '#7a5830', 6); };
  for (const [y, a] of [[1038, .8], [1262, -.8]]) { g.save(); g.translate(560, y); g.rotate(a); g.fillStyle = 'rgba(10,8,0,.4)'; g.fillRect(-138, 4, 142, 28); planks(-142, -13, 142, 26, false, [27, 34, 34]); g.restore(); stake(560, y, 34); }
  tower(610, 800); tower(3620, 420);
  const tocha = (x, y) => { const gr = g.createRadialGradient(x, y, 4, x, y, 130); gr.addColorStop(0, 'rgba(255,180,70,.45)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = gr; g.fillRect(x - 130, y - 130, 260, 260); ell(x + 6, y + 8, 10, 10, 'rgba(10,8,0,.4)'); ell(x, y, 10, 10, '#3a2614'); for (const [r, col] of [[10, '#d9561f'], [7, '#f2952c'], [3.5, '#ffe08a']]) poly([[x - r * .7, y], [x, y - r * 1.8], [x + r * .7, y], [x, y + r * .6]]), g.fillStyle = col, g.fill(); };
  for (const [x, y] of [[620, 1040], [620, 1270], [1520, 1030], [2730, 1100], [1980, 1780], [3330, 1780], [3720, 1260]]) tocha(x, y);

  // vegetação
  const canopy = (x, y, r) => { ell(x + r * .42, y + r * .5, r, r * .92, 'rgba(6,14,4,.42)');
    const flor = rnd() < .07, hue = R(72, 128), base = R(22, 32);
    for (let ring = 0; ring < 4; ring++) { const n = [14, 11, 8, 4][ring], d = r * [.74, .5, .28, .1][ring];
      for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-.3, .3), cx = x + Math.cos(a) * d - ring * 3, cy = y + Math.sin(a) * d - ring * 3.5, cr = r * R(.24, .36);
        ell(cx + 3, cy + 4, cr, cr, hsl(hue, 40, base - 8, .7));
        for (let k = 0; k < cr * 1.3; k++) { const t = R(0, TAU), q = Math.sqrt(rnd()) * cr, lx = cx + Math.cos(t) * q, ly = cy + Math.sin(t) * q, lit = (-(lx - cx) - (ly - cy)) / cr * 7; ell(lx, ly, R(5, 9), R(2.5, 4.5), hsl(hue + R(-10, 10) - lit * .8, R(34, 54), base + ring * 6 + lit + R(-5, 6)), R(0, 3)); } } }
    if (flor) { const col = pick(['#f3a6c0', '#f6d365', '#f08a5d']); for (let k = 0; k < r * 1.6; k++) { const a = R(0, TAU), d = Math.sqrt(rnd()) * r * .8; ell(x + Math.cos(a) * d - 8, y + Math.sin(a) * d - 8, R(2.5, 5), R(2.5, 5), col); } }
    const hl = g.createRadialGradient(x - r * .4, y - r * .45, 0, x - r * .4, y - r * .45, r); hl.addColorStop(0, 'rgba(255,238,150,.22)'); hl.addColorStop(1, 'rgba(255,238,150,0)'); ell(x, y, r, r, hl); };
  const area = [...wall, [4300, 2990], [4300, 420]], placed = [];
  const coastX = y => coast.reduce((b, q) => Math.abs(q[1] - y) < Math.abs(b[1] - y) ? q : b)[0];
  for (let i = 0; i < 24000; i++) { const x = R(-60, 3900), y = R(-60, H + 60), r = R(62, 118);
    if (x > coastX(y) - r - 60 || inPoly(x, y, area) || [0, 1, 2, 3, 4, 5, 6, 7].some(k => inPoly(x + Math.cos(k * TAU / 8) * (r + 34), y + Math.sin(k * TAU / 8) * (r + 34), area))) continue;
    if (((x < 700 && y > 1035 && y < 1265) || riverDist(x, y) < r + 90)) continue; if (placed.some(p => Math.hypot(x - p[0], y - p[1]) < (r + p[2]) * .62)) continue; placed.push([x, y, r]); }
  placed.sort((a, b) => a[1] - b[1]).forEach(p => canopy(...p));
  const bush = (x, y, r) => { ell(x + 8, y + 10, r, r * .9, 'rgba(6,14,4,.4)'); for (let k = 0; k < r * 2.4; k++) { const t = R(0, TAU), q = Math.sqrt(rnd()) * r; ell(x + Math.cos(t) * q, y + Math.sin(t) * q, R(5, 9), R(3, 5), hsl(R(75, 115), R(35, 55), R(22, 46)), R(0, 3)); } };
  const palm = (x, y, r) => { ell(x + r * .5, y + r * .6, r * .8, r * .6, 'rgba(6,14,4,.35)'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R(-.25, .25), ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r, mx = x + Math.cos(a) * r * .6, my = y + Math.sin(a) * r * .6 - 8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx - Math.sin(a) * r * .28, my + Math.cos(a) * r * .28, ex, ey); g.quadraticCurveTo(mx + Math.sin(a) * r * .28, my - Math.cos(a) * r * .28, x, y); g.fillStyle = hsl(R(80, 105), R(40, 55), R(28, 44)); g.fill(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, ex, ey); stroke('rgba(225,235,150,.45)', 2.5); } ell(x, y, 12, 12, '#6d4c2c'); };
  const RECTS = [[2500, 1740, 2830, 2000], [550, 720, 800, 1020], [3580, 380, 3810, 640], [700, 400, 1220, 800], [3000, 600, 3780, 1020], [2290, 970, 2600, 1260], [3450, 1040, 3730, 1250], [3520, 1420, 3780, 1680], [600, 1640, 900, 1780], [690, 2210, 3000, 3100], [2900, 2230, 3780, 3060]];
  const POSTS = [];
  const busy = (x, y, m) => HOUSES.some(h => Math.hypot(x - h[0], y - h[1]) < h[3] * .7 + m + 20) || RECTS.some(([a, b, c, d]) => x > a - m && x < c + m && y > b - m && y < d + m) || POSTS.some(p => Math.hypot(x - p[0], y - p[1]) < m + 30) || riverDist(x, y) < 130 + m || roads.some(p => p.some(q => Math.hypot(x - q[0], y - q[1]) < m + 30)) || Math.hypot((x - 2090) / 1200, (y - 1085) / 640) < 1.02 + m / 900;
  const green = []; for (let i = 0; i < 6000 && green.length < 62; i++) { const x = R(560, 3800), y = R(320, 3080), kind = rnd(), r = kind < .12 ? R(70, 105) : kind < .3 ? R(52, 70) : R(22, 40); if (!inPoly(x, y, area) || x > coastX(y) - r - 90 || busy(x, y, r + 14) || wall.some(q => Math.hypot(x - q[0], y - q[1]) < r + 34) || green.some(o => Math.hypot(x - o[0], y - o[1]) < r + o[2] + 40)) continue; green.push([x, y, r, kind]); }
  green.sort((a, b) => a[1] - b[1]).forEach(([x, y, r, k]) => k < .12 ? canopy(x, y, r) : k < .3 ? palm(x, y, r) : (bush(x, y, r), bush(x + r * 1.2, y + r * .4, r * .7), bush(x - r * .9, y + r * .7, r * .55), (() => { const col = pick(['#f2a3b3', '#f4d35e', '#e8e4f4', '#e8743b']); for (let m = 0; m < 14; m++) ell(x + R(-r * 1.6, r * 1.8), y + R(-r * .4, r * 1.4), 3.8, 3.8, col); })()));
  for (let i = 0; i < 380; i++) { const x = R(100, 3760), y = R(100, 3300); if (!inPoly(x, y, area)) stone(x, y, R(5, 17)); }
  for (const [x, y, r] of [[3890, 3080, 36], [3940, 3020, 22], [3900, 260, 30], [3950, 210, 22]]) stone(x, y, r);

  // salgueiros nas margens
  const willow = (x, y, r) => { ell(x + r * .45, y + r * .55, r * .9, r * .72, 'rgba(4,18,12,.42)');
    for (let ring = 0; ring < 3; ring++) for (let k = 0; k < [120, 90, 45][ring]; k++) { const a = R(0, TAU), d0 = r * R(0, [.5, .3, .15][ring]), L = r * R(.45, .65) * (1 - ring * .18), sx = x + Math.cos(a) * d0 - ring * 5, sy = y + Math.sin(a) * d0 - ring * 7, ex = sx + Math.cos(a) * L, ey = sy + Math.sin(a) * L + 14;
      g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + Math.cos(a) * L * .8, sy + Math.sin(a) * L * .8 - 8, ex, ey); stroke(hsl(R(68, 92), R(38, 56), R(24, 36) + ring * 8 - Math.cos(a - .8) * 7, .92), R(3, 6)); } };
  for (const [x, o, r] of [[780, -1.6, 70], [1060, 1.5, 76], [1520, -1.55, 66], [3500, 1.5, 70]]) { const [px, py] = at(x, o); willow(px, py, r); }
  // sombras de nuvens e raios de sol
  g.save(); g.filter = 'blur(70px)'; for (const [x, y, rx, ry] of [[500, 2900, 520, 260], [3600, 300, 480, 240], [1200, 150, 420, 200]]) ell(x, y, rx, ry, 'rgba(10,20,50,.26)', -.4);
  g.globalCompositeOperation = 'soft-light'; for (const [x, w] of [[500, 190], [1350, 110], [2250, 240]]) { poly([[x, -100], [x + w, -100], [x + w + 1900, H + 100], [x + 1900, H + 100]]); g.fillStyle = 'rgba(255,232,170,.5)'; g.fill(); } g.restore();

  // luz de fim de tarde
  const copy = document.createElement('canvas'); copy.width = W; copy.height = H; copy.getContext('2d').drawImage(c, 0, 0);
  g.filter = 'saturate(.94) contrast(1.05) brightness(.98)'; g.drawImage(copy, 0, 0); g.filter = 'none';
  g.globalCompositeOperation = 'soft-light'; const sun = g.createLinearGradient(0, 0, W, H); sun.addColorStop(0, 'rgba(255,200,110,.45)'); sun.addColorStop(.5, 'rgba(230,170,140,.12)'); sun.addColorStop(1, 'rgba(50,60,150,.6)'); g.fillStyle = sun; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'screen';
  for (const [x, y, r] of [[YX + 60, YY + 40, 620], [3300, 850, 380], [2085, 1990, 300], [3200, 2400, 340]]) { const gl = g.createRadialGradient(x, y, 0, x, y, r); gl.addColorStop(0, 'rgba(255,160,70,.13)'); gl.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = gl; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 45; i++) { const x = R(560, 3750), y = R(300, 3100), r = R(3, 6), gl = g.createRadialGradient(x, y, 0, x, y, r * 3); gl.addColorStop(0, 'rgba(255,240,150,.7)'); gl.addColorStop(1, 'rgba(255,220,100,0)'); g.fillStyle = gl; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); }
  g.globalCompositeOperation = 'source-over';
  const vg = g.createRadialGradient(W * .46, H / 2, H * .45, W * .46, H / 2, W * .66); vg.addColorStop(0, 'rgba(10,8,20,0)'); vg.addColorStop(1, 'rgba(20,10,35,.34)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  if (GRID) { for (let x = G; x < W; x += G) ln(x, 0, x, H, 'rgba(10,8,4,.15)', 2); for (let y = G; y < H; y += G) ln(0, y, W, y, 'rgba(10,8,4,.15)', 2); }
}
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => console.log(m.text()));
  await p.setContent('<canvas id="c"></canvas>'); const fs = require('fs');
  for (const GRID of [false, true]) {
  await p.evaluate(`(${draw})(${GRID})`);
  for (const [f, q, w] of [[GRID ? 'grade.jpg' : 'limpo.jpg', .86, 4480], [GRID ? 'previa_grade.jpg' : 'previa8.jpg', .9, 1900]]) {
    const u = await p.evaluate(([q, w]) => { const c = document.getElementById('c'), o = document.createElement('canvas'); o.width = w; o.height = w * c.height / c.width; o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', q); }, [q, w]);
    fs.writeFileSync(__dirname + '/' + f, Buffer.from(u.split(',')[1], 'base64'));
  }
  }
  console.log(errs); await b.close();
})();
