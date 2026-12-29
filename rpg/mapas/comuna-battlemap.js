/* Battlemap da Comuna (Praia do Saquinho), em estilo de foto aérea. node comuna-battlemap.js */
const { chromium } = require('playwright');
function draw(MODE) {
  const G = 70, W = G * 64, H = G * 58;
  const c = document.getElementById('c'); c.width = W; c.height = H; const g = c.getContext('2d');
  let s = 4321; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), R = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)];
  const TAU = Math.PI * 2, hsl = (h, sa, l, a = 1) => `hsla(${h},${sa}%,${l}%,${a})`;
  const ell = (x, y, rx, ry, fill, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = fill; g.fill(); };
  const path = p => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); };
  const poly = p => { path(p); g.closePath(); };
  const fill = col => { g.fillStyle = col; g.fill(); };
  const stroke = (col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); };
  const ln = (x1, y1, x2, y2, col, w) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); stroke(col, w); };
  const smooth = (p, n = 3) => { for (let t = 0; t < n; t++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(p[p.length - 1]); p = o; } return p; };
  const along = (p, step, fn) => { let rest = 0; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]); for (; rest < d; rest += step) fn(a[0] + (b[0] - a[0]) * rest / d, a[1] + (b[1] - a[1]) * rest / d, an); rest -= d; } };
  const dense = p => { const o = []; along(p, 24, (x, y) => o.push([x, y])); return o; };
  const near = (p, x, y, m) => p.some(q => Math.abs(x - q[0]) < m && Math.hypot(x - q[0], y - q[1]) < m);
  const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const soft = (fn, blur, dx = 0, dy = 0) => { g.save(); g.filter = `blur(${blur}px)`; g.translate(dx, dy); fn(); g.restore(); };
  // S() converte pontos da imagem de satélite (print do celular) em pixels do mapa
  const S = (x, y) => [(x - 130) * 6, (y - 560) * 6], Sa = a => a.map(p => S(...p));

  const oldShore = smooth(Sa([[60, 1075], [130, 1008], [200, 952], [262, 932], [340, 962], [428, 984], [505, 1025], [572, 1074], [596, 1112], [620, 1170], [632, 1240], [630, 1320]]), 4);
  const shore = smooth(Sa([[60, 1052], [130, 984], [200, 927], [268, 904], [340, 932], [412, 962], [492, 1003], [562, 1056], [600, 1108], [634, 1170], [650, 1240], [648, 1320]]), 4);
  const lake = [...shore, S(60, 1340)];
  const clearing = smooth(Sa([[402, 938], [350, 912], [320, 892], [336, 850], [344, 790], [368, 735], [412, 702], [456, 686], [505, 678], [566, 680], [628, 690], [684, 708], [720, 755], [722, 820], [716, 880], [728, 945], [722, 1010], [700, 1030], [652, 1018], [628, 1040], [600, 1064], [560, 1044], [548, 1002], [500, 994], [452, 962], [402, 938]]), 3);
  const creek = smooth(Sa([[352, 520], [372, 640], [340, 720], [330, 800], [300, 860], [318, 905], [305, 940]]), 4);
  const wall = smooth(Sa([[252, 882], [272, 800], [318, 722], [372, 682], [450, 655], [540, 662], [625, 672], [712, 702], [748, 780], [736, 880], [748, 990], [738, 1095], [690, 1140], [638, 1148], [616, 1092], [575, 1046], [510, 996], [430, 952], [350, 920], [290, 896], [252, 882]]), 3);
  const trails = [
    smooth(Sa([[95, 990], [185, 915], [255, 884], [340, 895], [400, 912], [465, 950]]), 3),
    smooth(Sa([[450, 655], [470, 600], [440, 540], [455, 480]]), 3),
    smooth(Sa([[450, 655], [458, 710], [440, 752]]), 3),
    // caminhos que ligam os grupos de casas
    smooth(Sa([[470, 950], [438, 912], [446, 872], [422, 838], [432, 796], [460, 768], [454, 738]]), 3),
    smooth(Sa([[432, 796], [488, 772], [520, 742], [556, 726]]), 3),
    smooth(Sa([[535, 985], [580, 968], [606, 930], [650, 918], [668, 885]]), 3),
    smooth(Sa([[606, 930], [612, 882], [590, 842], [606, 800], [618, 752]]), 3),
    smooth(Sa([[628, 925], [668, 975], [680, 1030]]), 3),
    smooth(Sa([[590, 975], [588, 1020], [582, 1052]]), 3),
    smooth(Sa([[612, 790], [645, 755], [672, 748]]), 3),
    smooth(Sa([[432, 796], [400, 808], [378, 832], [380, 872], [412, 902]]), 3),
    smooth(Sa([[454, 738], [470, 712], [530, 702], [585, 724], [618, 752], [672, 768], [682, 820], [668, 882]]), 3),
    smooth(Sa([[650, 918], [682, 958], [672, 984], [640, 980], [590, 975]]), 3)];
  const T = trails.map(dense), C = dense(creek), Sh = dense(shore), Wl = dense(wall), Cl = dense(clearing);

  const ruido = (cel, sem) => { const n = document.createElement('canvas'), nw = Math.ceil(W / cel) + 2, nh = Math.ceil(H / cel) + 2; n.width = nw; n.height = nh; const q = n.getContext('2d'), d = q.createImageData(nw, nh); let z = sem; for (let i = 0; i < d.data.length; i += 4) { z = (z * 16807) % 2147483647; const v = z / 2147483647 * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } q.putImageData(d, 0, 0); return n; };
  const veu = (cel, sem, alfa, modo = 'overlay') => { g.save(); g.globalCompositeOperation = modo; g.globalAlpha = alfa; g.imageSmoothingQuality = 'high'; const n = ruido(cel, sem); g.drawImage(n, 0, 0, n.width * cel, n.height * cel); g.restore(); };
  const tufo = (x, y, h, l, a = .8) => { for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * 2, y); g.quadraticCurveTo(x + k * 4, y - 7, x + k * 6 + R(-3, 3), y - R(9, 16)); stroke(hsl(h + R(-8, 8), R(22, 36), l + R(-6, 10), a), 2); } };
  // ---------- chão da mata ----------
  g.fillStyle = '#1d261d'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 5000; i++) ell(R(0, W), R(0, H), R(20, 70), R(16, 55), hsl(R(90, 130), R(14, 24), R(9, 19), .6), R(0, 3));
  // ---------- clareira: capim curto e claro ----------
  soft(() => { poly(clearing); fill('#64704a'); stroke('#4b5939', 60); }, 16);
  g.save(); poly(clearing); g.clip();
  for (let i = 0; i < 2600; i++) ell(R(1200, 3700), R(700, 3100), R(12, 55), R(8, 36), hsl(R(66, 100), R(18, 28), R(32, 49), .3), R(0, 3));
  for (let i = 0; i < 26000; i++) { const x = R(1200, 3700), y = R(700, 3100); ell(x, y, R(1.5, 4), R(1.5, 4), hsl(R(60, 105), R(18, 34), R(24, 58), .5)); }
  g.restore();
  g.save(); poly(clearing); g.clip(); veu(150, 11, .26); veu(46, 23, .3); veu(13, 37, .22);
  for (let i = 0; i < 5200; i++) { const x = R(1100, 3800), y = R(500, 3100); tufo(x, y, 82, rnd() < .5 ? 27 : 44); }
  for (let i = 0; i < 700; i++) { const x = R(1100, 3800), y = R(500, 3100), cor = pick(['#e8e2c8', '#d9b25a', '#c7a0b8']); for (let k = 0; k < 4; k++) ell(x + R(-14, 14), y + R(-10, 10), 3, 3, cor); }
  g.restore();
  // ---------- faixa limpa por fora do muro (uns 5 m): ninguém chega sem ser visto ----------
  const FAIXA = 270, fora = (x, y) => !inPoly(x, y, wall);
  g.save(); g.beginPath(); g.rect(0, 0, W, H); wall.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.clip('evenodd');
  soft(() => { path(wall); stroke('#55563a', FAIXA * 2); }, 14);
  soft(() => { path(wall); stroke('#6b6144', FAIXA * .9); }, 40);
  along(wall, 9, (x, y) => { for (let k = 0; k < 3; k++) { const t = R(0, TAU), d = Math.sqrt(rnd()) * FAIXA; ell(x + Math.cos(t) * d, y + Math.sin(t) * d, R(3, 12), R(2, 8), hsl(R(34, 80), R(16, 30), R(27, 48), .55), R(0, 3)); } });
  along(wall, 62, (x, y) => { const t = R(0, TAU), d = R(60, FAIXA - 30), px = x + Math.cos(t) * d, py = y + Math.sin(t) * d, r = R(9, 17); if (near(Wl, px, py, 45) || !fora(px, py)) return;
    ell(px + 5, py + 7, r, r, 'rgba(8,8,2,.45)'); ell(px, py, r, r, '#4a3622'); ell(px, py, r * .68, r * .68, '#9a7a52'); ell(px, py, r * .25, r * .25, '#6d5236'); });
  veu(90, 41, .3); veu(14, 53, .25);
  along(wall, 11, (x, y) => { const t = R(0, TAU), d = R(50, FAIXA), px = x + Math.cos(t) * d, py = y + Math.sin(t) * d; if (near(Wl, px, py, 45)) return; const q = rnd();
    if (q < .5) tufo(px, py, 70, 34, .7); else if (q < .62) ln(px, py, px + R(-34, 34), py + R(-24, 24), 'rgba(70,50,30,.75)', R(3, 6)); else if (q < .68) { const r = R(5, 12); ell(px + 4, py + 5, r, r * .75, 'rgba(8,8,2,.4)'); ell(px, py, r, r * .75, hsl(40, 8, R(40, 58))); } });
  g.restore();
  // ---------- trilhas de terra batida ----------
  const earth = (x, y, r, a = .5) => { for (let i = 0; i < r * r / 70; i++) { const t = R(0, TAU), d = Math.sqrt(rnd()) * r; ell(x + Math.cos(t) * d, y + Math.sin(t) * d, R(4, 14), R(3, 10), hsl(R(30, 40), R(20, 30), R(38, 54), R(.12, .45) * a * 2), R(0, 3)); } };
  trails.forEach((p, i) => along(p, 16, (x, y) => earth(x + R(-5, 5), y + R(-5, 5), i >= 3 && i <= 6 ? 26 : 22, .5)));
  earth(...S(535, 972), 190, .6); earth(...S(478, 962), 170, .6); earth(...S(682, 1045), 200, .45);

  // ---------- horta: um canteiro só, de contorno irregular, com sulcos curvos ----------
  const plot = smooth(Sa([[462, 878], [444, 842], [468, 812], [462, 786], [498, 774], [520, 794], [548, 766], [580, 772], [574, 806], [556, 826], [584, 860], [574, 890], [596, 912], [578, 950], [548, 930], [532, 952], [500, 944], [508, 912], [478, 904], [462, 878]]), 3);
  soft(() => { poly(plot); fill('#57452f'); stroke('#6c5a3d', 40); }, 6);
  g.save(); poly(plot); g.clip();
  const crops = [[S(455, 830), 100, 32, 34], [S(520, 812), 72, 40, 44], [S(578, 838), 118, 30, 32], [S(468, 896), 58, 44, 40], [S(535, 884), 92, 36, 38], [S(578, 915), 48, 48, 48], [S(512, 930), 80, 26, 30], [S(548, 848), 40, 34, 36]];
  const cropAt = (x, y) => crops.reduce((b, k) => Math.hypot(x - k[0][0], y - k[0][1]) < Math.hypot(x - b[0][0], y - b[0][1]) ? k : b);
  const [ox, oy] = S(505, 1010);
  for (let r = 140; r < 1500; r += 34) for (let t = -TAU * .5; t < 0; t += 25 / r) {
    const x = ox + Math.cos(t) * r * 1.15 + Math.sin(t * 9 + r) * 6, y = oy + Math.sin(t) * r + Math.sin(t * 13) * 14;
    if (!inPoly(x, y, plot)) continue; const [, hue, sa, li] = cropAt(x + R(-50, 50), y + R(-50, 50));
    ell(x, y + 14, 16, 7, 'rgba(45,30,15,.45)', t + 1.57);
    if (rnd() < .08) continue; ell(x + 4, y + 5, 12, 10, 'rgba(10,12,5,.35)');
    for (let k = 0; k < 4; k++) ell(x + R(-7, 7), y + R(-7, 7), R(5, 10), R(4, 8), hsl(hue + R(-10, 10), sa, li + R(-8, 9)), R(0, 3)); }
  g.restore();
  // veredas tortas dentro da horta
  for (const p of [[[448, 848], [478, 854], [502, 838], [524, 860], [552, 856], [578, 872]], [[524, 860], [506, 898], [520, 946]], [[502, 838], [522, 808], [556, 786]]]) along(dense(smooth(Sa(p), 3)), 12, (x, y) => earth(x, y, 14, .6));
  // cerca viva de varas em volta
  along(plot, 30, (x, y) => { if (rnd() < .82) { ell(x + 5, y + 6, 8, 8, 'rgba(10,8,0,.35)'); ell(x + R(-4, 4), y + R(-4, 4), R(5, 8), R(5, 8), hsl(30, 25, R(28, 46))); } });

  // ---------- riacho ----------
  path(creek); stroke('#56513c', 58); path(creek); stroke('#3b5350', 36); path(creek); stroke('#2c4346', 16);
  along(creek, 30, (x, y) => { if (rnd() < .7) ell(x + R(-24, 24), y + R(-10, 10), R(5, 12), R(4, 9), hsl(40, 8, R(38, 58))); ln(x - 5, y, x + 4, y + 7, 'rgba(210,230,225,.35)', 2); });

  // ---------- lagoa: água escura, rasa e esverdeada na enseada ----------
  path(shore); stroke('#8d7f5c', 40);
  g.save(); poly(lake); g.clip(); g.fillStyle = '#2c343b'; g.fillRect(0, 0, W, H);
  soft(() => { path(shore); stroke('rgba(78,88,66,.75)', 190); }, 50);
  soft(() => ell(...S(250, 980), 620, 420, 'rgba(95,96,62,.6)', -.4), 110);
  for (let i = 0; i < 2600; i++) ell(R(0, 3200), R(2100, H), R(20, 80), R(5, 18), hsl(R(200, 215), 12, R(18, 27), .18), R(-.15, .15));
  for (let i = 0; i < 16000; i++) ell(R(0, 3200), R(2100, H), R(2, 7), R(1, 2), `rgba(190,205,210,${R(.03, .14)})`);
  soft(() => ell(...S(160, 1300), 1700, 1200, 'rgba(12,22,34,.75)', -.5), 220);
  veu(240, 61, .13); veu(60, 67, .1);
  for (let i = 0; i < 4200; i++) { const x = R(0, 3400), y = R(1900, H), l = R(14, 46); g.beginPath(); g.moveTo(x - l, y + R(-3, 3)); g.quadraticCurveTo(x, y - R(3, 9), x + l, y + R(-3, 3)); stroke(`rgba(${rnd() < .7 ? '170,200,212' : '8,16,24'},${R(.05, .19)})`, R(1.5, 3.5)); }
  soft(() => { path(shore); stroke('rgba(150,178,150,.35)', 90); }, 26);
  // a praia antiga e o trapiche, debaixo d'água
  path(oldShore); stroke('rgba(160,140,95,.3)', 54);
  g.save(); g.globalAlpha = .42; g.translate(...S(578, 1080)); g.rotate(2.06); for (let u = 0; u < 320; u += 17) { g.fillStyle = hsl(32, 16, R(40, 58)); g.fillRect(u, -30, 14, 60); } for (let u = 10; u < 320; u += 95) for (const v of [-32, 32]) ell(u, v, 11, 11, '#1c140c'); g.restore();
  g.restore();
  path(shore); g.setLineDash([18, 16, 6, 24]); stroke('rgba(225,235,222,.6)', 6); g.setLineDash([]);
  along(shore, 13, (x, y) => { ell(x + R(-16, 16), y + R(-22, 8), R(2, 7), R(2, 5), hsl(40, R(10, 24), R(44, 72), .85), R(0, 3)); });

  // casas novas, para 50 adultos e 10 crianças
  const NOVAS = [[370, 786, .35, 140, 100, 'palha'], [396, 838, -.4, 105, 84, 'madeira'], [356, 858, 1.5, 130, 96, 'barro'], [424, 716, -.7, 100, 80, 'madeira'],
    [486, 696, .15, 125, 92, 'madeira'], [592, 708, -.2, 140, 100, 'palha'], [652, 724, .5, 110, 86, 'barro'], [702, 796, 1.45, 150, 105, 'palha'],
    [700, 846, 1.7, 110, 84, 'madeira'], [632, 824, 1.3, 120, 90, 'barro'], [704, 966, .9, 140, 100, 'palha'], [698, 1010, -.2, 105, 82, 'zinco'],
    [590, 742, .6, 130, 96, 'madeira'], [624, 876, 1.9, 100, 80, 'palha']];
  // ---------- a praça: festas e assembleias ----------
  { const [x, y] = S(645, 978), r = 265;
    along(dense(Sa([[568, 962], [603, 972]])), 14, (u, v) => earth(u, v, 34, .6));
    soft(() => ell(x, y, r + 18, r + 18, '#7d6a48'), 14); ell(x, y, r, r, '#93805a');
    for (let i = 0; i < 2600; i++) { const t = R(0, TAU), d = Math.sqrt(rnd()) * r; ell(x + Math.cos(t) * d, y + Math.sin(t) * d, R(2, 9), R(2, 7), hsl(R(30, 46), R(18, 30), R(36, 62), .55), R(0, 3)); }
    for (let k = 0; k < 64; k++) { const a = k / 64 * TAU; ell(x + Math.cos(a) * r + 5, y + Math.sin(a) * r + 6, 13, 11, 'rgba(8,8,2,.4)'); ell(x + Math.cos(a) * r, y + Math.sin(a) * r, R(11, 15), R(9, 13), hsl(38, 8, R(48, 64)), a); }
    // bancos em roda, com passagem
    for (const [raio, n] of [[118, 9], [180, 13]]) for (let k = 0; k < n; k++) { const a = .55 + k / n * TAU * .82; g.save(); g.translate(x + Math.cos(a) * raio, y + Math.sin(a) * raio); g.rotate(a + Math.PI / 2); g.fillStyle = 'rgba(5,5,0,.4)'; g.fillRect(-26, -4, 62, 22); g.fillStyle = hsl(28, 30, R(32, 42)); g.fillRect(-32, -11, 62, 21); g.restore(); }
    // fogueira no centro
    for (let k = 0; k < 12; k++) ell(x + Math.cos(k / 12 * TAU) * 40, y + Math.sin(k / 12 * TAU) * 40, 14, 12, hsl(35, 8, R(44, 60))); ell(x, y, 34, 34, '#231c17'); ell(x, y, 16, 14, '#c4611f'); ell(x - 3, y - 3, 7, 6, '#f0a53a');
    // tablado de quem fala
    g.save(); g.translate(x + 196, y - 8); g.fillStyle = 'rgba(5,5,0,.45)'; g.fillRect(-28, -62, 74, 150); for (let v = -75; v < 75; v += 19) { g.fillStyle = hsl(30, 28, R(36, 50)); g.fillRect(-36, v, 70, 17); } g.strokeStyle = '#2c1e10'; g.lineWidth = 5; g.strokeRect(-36, -75, 70, 150); g.restore();
    // varais de bandeirolas das festas
    const postes = [-2.45, -1.15, .15, 1.45, 2.75].map(a => [x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6)]);
    postes.forEach((q, i) => { const n = postes[(i + 1) % postes.length], mx = (q[0] + n[0]) / 2 + (x - (q[0] + n[0]) / 2) * .22, my = (q[1] + n[1]) / 2 + (y - (q[1] + n[1]) / 2) * .22;
      g.beginPath(); g.moveTo(...q); g.quadraticCurveTo(mx, my, ...n); stroke('rgba(40,28,14,.7)', 3);
      for (let t = .08; t < .95; t += .085) { const u = 1 - t, bx = u * u * q[0] + 2 * u * t * mx + t * t * n[0], by = u * u * q[1] + 2 * u * t * my + t * t * n[1]; poly([[bx - 10, by], [bx + 10, by], [bx, by + 22]]); fill(['#b9532c', '#d9b25a', '#5f7f8c', '#e6ddc4'][Math.floor(rnd() * 4)]); } });
    for (const [u, v] of postes) { ell(u + 8, v + 10, 16, 16, 'rgba(5,5,0,.45)'); ell(u, v, 15, 15, '#3b2b1a'); ell(u - 2, v - 2, 8, 8, '#a38258'); } }
  // ---------- telhados vistos de cima ----------
  const roof = (x, y, a, w, h, kind) => {
    soft(() => { g.translate(x + 30, y + 36); g.rotate(a); g.fillStyle = 'rgba(5,8,4,.6)'; g.fillRect(-w / 2, -h / 2, w, h); }, 8);
    g.save(); g.translate(x, y); g.rotate(a);
    const base = { barro: [16, 34, 40], palha: [42, 24, 44], zinco: [205, 6, 56], madeira: [28, 16, 34] }[kind];
    for (const [y0, l] of [[-h / 2, 8], [0, -8]]) { g.fillStyle = hsl(base[0], base[1], base[2] + l); g.fillRect(-w / 2, y0, w, h / 2);
      g.save(); g.beginPath(); g.rect(-w / 2, y0, w, h / 2); g.clip();
      for (let u = -w / 2; u < w / 2; u += kind === 'palha' ? 6 : 16) ln(u + R(-2, 2), y0, u + R(-3, 3), y0 + h / 2, hsl(base[0], base[1], base[2] + l + R(-16, 12), .75), kind === 'palha' ? 3 : 2.5);
      for (let i = 0; i < 22; i++) ell(R(-w / 2, w / 2), y0 + R(0, h / 2), R(4, 18), R(3, 12), kind === 'zinco' ? hsl(20, 40, R(26, 40), .4) : hsl(R(75, 105), 22, R(20, 36), .4));
      g.restore(); }
    const luz = g.createLinearGradient(0, -h / 2, 0, h / 2); luz.addColorStop(0, 'rgba(255,238,200,.05)'); luz.addColorStop(.49, 'rgba(255,238,200,.26)'); luz.addColorStop(.51, 'rgba(0,0,0,.3)'); luz.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = luz; g.fillRect(-w / 2, -h / 2, w, h);
    for (let u = -w / 2 + 4; u < w / 2; u += 13) { ln(u, -h / 2 - R(0, 5), u, -h / 2 + 3, 'rgba(20,14,8,.7)', 4); ln(u, h / 2 - 3, u, h / 2 + R(0, 5), 'rgba(20,14,8,.7)', 4); }
    ln(-w / 2, 0, w / 2, 0, hsl(base[0], base[1], base[2] + 22), 7); g.strokeStyle = 'rgba(20,14,8,.8)'; g.lineWidth = 4; g.strokeRect(-w / 2, -h / 2, w, h); g.restore(); };
  // grupos de casas que foram crescendo, uns colados, outros sozinhos
  [[436, 752, -.95, 190, 128, 'palha'], [414, 778, .5, 118, 92, 'madeira'], [461, 728, -.25, 100, 82, 'barro'],
   [522, 722, .12, 200, 138, 'palha'], [556, 708, -.5, 122, 96, 'madeira'], [546, 746, 1.62, 88, 70, 'zinco'],
   [618, 766, .72, 165, 118, 'barro'],
   [660, 874, 1.38, 180, 125, 'zinco'], [682, 902, .25, 120, 92, 'palha'], [388, 748, 2.2, 140, 100, 'madeira'], [672, 934, 1.1, 80, 68, 'madeira'],
   [398, 890, .62, 150, 108, 'palha'], [392, 915, -.3, 82, 66, 'madeira'],
   ...NOVAS].forEach(([x, y, ...a]) => { earth(...S(x, y), 120, .4); roof(...S(x, y), ...a); });
  roof(...S(685, 742), .5, 255, 185, 'zinco');
  // a casa comunal redonda
  { const [x, y] = S(541, 960), r = 150; soft(() => ell(x + 34, y + 40, r, r, 'rgba(5,8,4,.6)'), 10);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .2, b = a + TAU / 10; poly([[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(b) * r, y + Math.sin(b) * r]]); fill(hsl(17, 36, 40 - Math.cos((a + b) / 2 - 4) * -10)); stroke('rgba(40,20,10,.8)', 3); }
    for (let i = 0; i < 260; i++) { const t = R(0, TAU), d = Math.sqrt(rnd()) * r * .93; ell(x + Math.cos(t) * d, y + Math.sin(t) * d, R(3, 9), R(2, 6), hsl(R(10, 90), 22, R(24, 48), .45), t); }
    ell(x, y, 20, 20, '#5d4a35'); }
  // Castelinho: ruína de pedra sem telhado
  { const [x, y] = S(684, 1064); g.save(); g.translate(x, y); g.rotate(-.2);
    soft(() => { g.fillStyle = 'rgba(5,8,4,.6)'; g.fillRect(-90, -80, 270, 250); }, 10);
    g.fillStyle = '#4a4438'; g.fillRect(-135, -125, 270, 250);
    for (let i = 0; i < 500; i++) ell(R(-130, 130), R(-120, 120), R(3, 10), R(3, 8), hsl(R(36, 100), R(8, 22), R(20, 40)), R(0, 3));
    const wallS = (x1, y1, x2, y2) => along([[x1, y1], [x2, y2]], 22, (u, v) => { if (rnd() < .12) return; ell(u + 10, v + 12, 17, 15, 'rgba(5,5,0,.5)'); ell(u + R(-4, 4), v + R(-4, 4), R(13, 18), R(11, 16), hsl(R(34, 46), R(8, 16), R(46, 64)), R(0, 3)); });
    wallS(-135, -125, 135, -125); wallS(-135, -125, -135, 125); wallS(135, -125, 135, 40); wallS(-135, 125, -20, 125); wallS(70, 125, 135, 125); wallS(-135, -10, -10, -10);
    for (const [u, v] of [[-135, -125], [135, -125]]) { ell(u + 14, v + 18, 46, 46, 'rgba(5,5,0,.45)'); ell(u, v, 46, 46, '#8a8270'); ell(u, v, 24, 24, '#332e24'); }
    for (let i = 0; i < 70; i++) ell(R(60, 240), R(70, 220), R(5, 17), R(4, 13), hsl(40, 9, R(36, 58)), R(0, 3));
    g.restore(); }
  // miudezas
  { const [x, y] = S(478, 966); for (let k = 0; k < 10; k++) ell(x + Math.cos(k / 10 * TAU) * 34, y + Math.sin(k / 10 * TAU) * 34, 13, 11, hsl(35, 8, R(44, 60))); ell(x, y, 27, 27, '#231c17'); ell(x, y, 11, 10, '#c4611f');
    for (const [dx, dy, a] of [[-74, 0, 1.57], [0, 70, 0], [74, 0, 1.57]]) { g.save(); g.translate(x + dx, y + dy); g.rotate(a); g.fillStyle = 'rgba(5,5,0,.4)'; g.fillRect(-40, -2, 88, 20); g.fillStyle = '#6d5036'; g.fillRect(-44, -10, 88, 19); g.restore(); } }
  for (const [x, y] of [[571, 938], [578, 950], [505, 985], [640, 940]]) { const [px, py] = S(x, y); ell(px + 7, py + 9, 17, 17, 'rgba(5,5,0,.45)'); ell(px, py, 17, 17, '#705236'); ell(px, py, 9, 9, '#8c6c4a'); }
  for (const [x, y] of [[505, 958], [510, 972]]) { const [px, py] = S(x, y); ln(px - 40, py, px + 50, py + 14, '#3d2b19', 6); for (let i = 0; i < 6; i++) ell(px - 30 + i * 14, py + 10 + i * 2, 4.5, 13, hsl(195, 8, R(58, 72))); }
  const boat = (x, y, a, l = 120) => { g.save(); g.translate(x, y); g.rotate(a); const hull = k => { g.beginPath(); g.moveTo(-l / 2, -14 * k); g.quadraticCurveTo(0, -32 * k, l / 2, 0); g.quadraticCurveTo(0, 32 * k, -l / 2, 14 * k); g.closePath(); }; g.save(); g.translate(10, 14); hull(1); fill('rgba(3,8,10,.5)'); g.restore(); hull(1); fill('#7c5b3d'); stroke('#241708', 3); hull(.6); fill('#49341f'); for (const u of [-l * .18, l * .12]) ln(u, -15, u, 15, '#a3855f', 7); g.restore(); };
  boat(...S(212, 945), -.55); boat(...S(235, 934), -.4, 105); boat(...S(246, 956), -.65, 100); boat(...S(556, 1068), .6, 110);

  // ---------- muro: paliçada com pedras no pé ----------
  const gates = [S(255, 884), S(450, 655), S(582, 1052)], atGate = (x, y) => gates.some(q => Math.hypot(x - q[0], y - q[1]) < 62);
  along(wall, 20, (x, y) => { if (!atGate(x, y)) earth(x, y, 30, .22); });
  along(wall, 17, (x, y) => { if (!atGate(x, y)) ell(x + 17, y + 21, 14, 13, 'rgba(4,6,2,.5)'); });
  along(wall, 34, (x, y, a) => { if (!atGate(x, y) && rnd() < .6) for (const d of [-1, 1]) if (rnd() < .5) ell(x - Math.sin(a) * d * 20, y + Math.cos(a) * d * 20, R(7, 13), R(6, 10), hsl(38, 8, R(38, 54)), R(0, 3)); });
  along(wall, 15, (x, y) => { if (atGate(x, y)) return; const px = x + R(-3, 3), py = y + R(-3, 3), r = R(11, 15); ell(px, py, r, r, '#3b2b1a'); ell(px - 2, py - 2, r - 3, r - 3, hsl(R(28, 38), R(24, 36), R(42, 60))); ell(px - 2, py - 2, 3, 3, '#5a442a'); });
  const tower = (x, y, a, z = 74) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(4,6,2,.5)'; g.fillRect(-z + 34, -z + 40, z * 2, z * 2); for (let u = -z; u < z; u += 21) { g.fillStyle = hsl(30, 26, R(34, 50)); g.fillRect(u, -z, 19, z * 2); } g.strokeStyle = '#2c1e10'; g.lineWidth = 9; g.strokeRect(-z, -z, z * 2, z * 2); for (const [u, v] of [[-z, -z], [z, -z], [-z, z], [z, z]]) { ell(u, v, 15, 15, '#2c1e10'); ell(u - 2, v - 2, 8, 8, '#a38258'); } g.restore(); };
  // portões: dois batentes e uma folha entreaberta
  for (const [p, a] of [[gates[0], -1.3], [gates[1], -.05], [gates[2], .72]]) { g.save(); g.translate(...p); g.rotate(a); for (const d of [-1, 1]) { ell(d * 64 + 8, 10, 22, 22, 'rgba(4,6,2,.5)'); ell(d * 64, 0, 22, 22, '#3b2b1a'); ell(d * 64 - 3, -3, 13, 13, '#8f6f48'); } g.translate(-60, 0); g.rotate(.5); g.fillStyle = '#6f5234'; g.fillRect(0, -9, 100, 18); g.strokeStyle = '#2c1e10'; g.lineWidth = 3; g.strokeRect(0, -9, 100, 18); g.restore(); }
  tower(...S(728, 728), .5); tower(...S(300, 748), -.75); tower(...S(628, 1122), .9, 58);

  // ---------- mata ----------
  const houses = [[436, 752, 110], [414, 778, 75], [461, 728, 65], [522, 722, 120], [556, 708, 75], [546, 746, 55], [618, 766, 100], [660, 874, 105], [682, 902, 75], [388, 748, 90], [672, 934, 55], [398, 890, 90], [392, 915, 55], [685, 742, 150], [541, 960, 170], [684, 1064, 210], ...NOVAS.map(([x, y, , w]) => [x, y, w * .62]), [645, 978, 265]].map(([x, y, r]) => [...S(x, y), r]);
  //, 838, 100], [392, 778, 110], [443, 726, 100], [472, 716, 60], [528, 718, 120], [603, 744, 100], [652, 822, 110], [668, 900, 95], [660, 930, 60], [404, 892, 80], [685, 742, 150], [541, 960, 170], [684, 1064, 210]].map(([x, y, r]) => [...S(x, y), r]);
  const boats = [S(212, 945), S(240, 945)], towers = [S(728, 728), S(300, 748)];
  const blocked = (x, y, r) => (fora(x, y) && near(Wl, x, y, FAIXA + r * .7)) || inPoly(x, y, lake) || near(Sh, x, y, r * .7) || inPoly(x, y, clearing) || near(Cl, x, y, r * .6) || T.some(p => near(p, x, y, r * .5 + 14)) || near(C, x, y, r * .6 + 12) || near(Wl, x, y, r * .75 + 24) || houses.some(h => Math.hypot(x - h[0], y - h[1]) < h[2] + r * .55) || boats.some(q => Math.hypot(x - q[0], y - q[1]) < 90 + r * .7) || towers.some(q => Math.hypot(x - q[0], y - q[1]) < 90 + r * .6);
  const crown = (x, y, r, hue, li) => {
    ell(x + r * .5, y + r * .62, r, r * .9, 'rgba(3,8,4,.55)');
    ell(x, y, r * .86, r * .8, hsl(hue, 20, li - 7), R(0, 3));
    for (let k = 0; k < r * 1.5; k++) { const t = R(0, TAU), q = Math.sqrt(rnd()) * r, lit = -(Math.cos(t) + Math.sin(t)) * q / r; ell(x + Math.cos(t) * q, y + Math.sin(t) * q, R(3, 7), R(2.5, 5.5), hsl(hue + R(-8, 8), R(15, 28), li + lit * 9 + R(-5, 6)), R(0, 3)); }
    // tufos de folha: sombra embaixo, luz em cima à esquerda
    for (let k = 0; k < 7; k++) { const t = R(0, TAU), q = R(.15, .7) * r, cx = x + Math.cos(t) * q - r * .08, cy = y + Math.sin(t) * q - r * .1, rr = r * R(.2, .34), sol = -(Math.cos(t) + Math.sin(t)) * q / r;
      ell(cx + rr * .4, cy + rr * .5, rr, rr * .85, 'rgba(6,16,8,.42)');
      for (let j = 0; j < rr * 1.3; j++) { const a = R(0, TAU), d = Math.sqrt(rnd()) * rr; ell(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R(2.5, 6), R(2, 4.5), hsl(hue - 6 + R(-6, 10), R(20, 34), li + 7 + sol * 8 - (Math.cos(a) + Math.sin(a)) * d / rr * 6), a); } } };
  const tone = (x, y) => Math.sin(x / 420 + y / 610) + Math.sin(x / 173 - y / 290) * .6;   // manchas de mata mais clara e mais escura
  const trees = [];
  for (let y = -40; y < H + 60; y += 44) for (let x = -40; x < W + 60; x += 44) { const px = x + R(-21, 21), py = y + R(-21, 21), r = rnd() < .08 ? R(46, 66) : R(25, 42); if (!blocked(px, py, r)) trees.push([px, py, r]); }
  trees.sort((a, b) => a[1] - b[1]).forEach(([x, y, r]) => { const t = tone(x, y); crown(x, y, r, 108 - t * 9 + R(-8, 8), 22 + t * 3 + R(-3, 4) + (rnd() < .05 ? 7 : 0)); });
  // bambus e bananeiras, mais claros, como na imagem
  const palm = (x, y, r) => { ell(x + r * .5, y + r * .6, r * .8, r * .6, 'rgba(3,8,4,.45)'); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + R(-.3, .3); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * r * .6, y + Math.sin(a) * r * .6 - 10, x + Math.cos(a) * r, y + Math.sin(a) * r); stroke(hsl(R(78, 98), R(22, 32), R(30, 45)), R(8, 14)); } };
  for (const [sx, sy, n] of [[668, 1108, 16], [150, 978, 10], [778, 802, 9], [210, 700, 7]]) for (let i = 0; i < n; i++) { const [x, y] = S(sx + R(-32, 32), sy + R(-24, 24)); if (!near(Wl, x, y, fora(x, y) ? FAIXA + 60 : 70)) palm(x, y, R(44, 74)); }
  // moitas e poucas árvores dentro do muro
  for (const [x, y, r] of [[418, 868, 46], [408, 848, 34], [486, 708, 44], [596, 728, 50], [630, 812, 56], [646, 826, 38], [694, 862, 40], [634, 995, 52], [604, 1005, 34], [384, 800, 42], [446, 910, 30]].filter(([x, y]) => !houses.some(h => Math.hypot(S(x, y)[0] - h[0], S(x, y)[1] - h[1]) < h[2] + 70))) { crown(...S(x, y), r, R(95, 112), 24); crown(S(x, y)[0] + R(-50, 50), S(x, y)[1] + R(-40, 40), r * .7, R(95, 112), 26); }
  for (let i = 0, n = 0; i < 2000 && n < 90; i++) { const x = R(1300, 3600), y = R(800, 3000); if (!inPoly(x, y, clearing) || inPoly(x, y, plot) || inPoly(x, y, lake) || near(Wl, x, y, 50) || T.some(p => near(p, x, y, 45)) || houses.some(h => Math.hypot(x - h[0], y - h[1]) < h[2] + 20)) continue; n++; crown(x, y, R(10, 22), R(85, 110), 29); }

  // ---------- acabamento: nitidez, grão, luz da tarde e bordas escuras ----------
  const copy = document.createElement('canvas'); copy.width = W; copy.height = H; copy.getContext('2d').drawImage(c, 0, 0);
  g.filter = 'saturate(1.06) contrast(1.08) brightness(1.08)'; g.drawImage(copy, 0, 0); g.filter = 'none';
  { const macio = document.createElement('canvas'); macio.width = W; macio.height = H; const q = macio.getContext('2d'); q.filter = 'blur(7px)'; q.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, W, H), m = q.getImageData(0, 0, W, H).data, v = d.data; let z = 99;
    for (let i = 0; i < v.length; i += 4) { z = (z * 16807) % 2147483647; const grao = (z / 2147483647 - .5) * 11; for (let k = 0; k < 3; k++) v[i + k] = v[i + k] + (v[i + k] - m[i + k]) * .5 + grao; }
    g.putImageData(d, 0, 0); }
  veu(330, 71, .16, 'soft-light'); veu(5, 83, .1);
  const sol = g.createLinearGradient(0, 0, W, H); sol.addColorStop(0, 'rgba(255,200,120,.34)'); sol.addColorStop(.5, 'rgba(255,220,170,.06)'); sol.addColorStop(1, 'rgba(40,70,120,.34)');
  g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = sol; g.fillRect(0, 0, W, H); g.restore();
  const borda = g.createRadialGradient(W * .52, H * .45, H * .34, W * .52, H * .45, W * .74); borda.addColorStop(0, 'rgba(0,0,0,0)'); borda.addColorStop(1, 'rgba(4,8,6,.5)'); g.fillStyle = borda; g.fillRect(0, 0, W, H);
  if (MODE) { for (let x = G; x < W; x += G) ln(x, 0, x, H, 'rgba(235,240,230,.13)', 2); for (let y = G; y < H; y += G) ln(0, y, W, y, 'rgba(235,240,230,.13)', 2); }
  if (MODE === 2) { [['Castelinho (ruína)', 684, 1100], ['Casa comunal', 541, 996], ['Praça', 645, 940], ['Fogo', 462, 948], ['Horta', 512, 862], ['Casa velha', 672, 716], ['Portão do morro', 450, 636], ['Portão das canoas', 222, 864], ['Portão da água', 530, 1086], ['Canoas', 232, 982], ['Riacho (água doce)', 290, 630], ['Vigia', 318, 724], ['Vigia', 726, 690], ['Lagoa salgada', 340, 1150]].forEach(([t, x, y]) => { g.font = 'bold 64px DejaVu Sans, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 13; g.strokeStyle = 'rgba(10,10,8,.85)'; g.strokeText(t, ...S(x, y)); g.fillStyle = '#fff'; g.fillText(t, ...S(x, y)); }); }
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
