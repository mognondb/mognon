'use strict';
/* Geometria (hexágonos no mapa global, quadrados no local) e desenho no canvas. */
const Render = (() => {
  const S = 32;                       // tamanho base de uma célula
  const HW = S, HH = S * 2 / Math.sqrt(3), ROW = HH * 0.75;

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

  function hex(ctx, x, y) {
    const w = HW / 2 + 0.4, h = HH / 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y - h); ctx.lineTo(x + w, y - h / 2); ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x, y + h); ctx.lineTo(x - w, y + h / 2); ctx.lineTo(x - w, y - h / 2);
    ctx.closePath();
  }

  /* Pequenos ornamentos sobre o terreno. */
  function texture(ctx, t, x, y, type) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#0005';
    ctx.fillStyle = '#0003';
    const line = (...p) => {
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      ctx.stroke();
    };
    const dot = (a, b, r) => { ctx.beginPath(); ctx.arc(a, b, r, 0, 7); ctx.fill(); };
    if (type === 'global') {
      if (t === 'm' || t === 'n') line(-10, 6, -2, -7, 6, 6), line(2, 0, 6, -4, 11, 6);
      else if (t === 'h') line(-10, 4, -5, -2, 0, 4), line(0, 6, 5, 0, 10, 6);
      else if (t === 'f' || t === 'j') dot(-6, 2, 4.5), dot(5, -4, 4.5), dot(4, 7, 4.5);
      else if (t === 'o') line(-8, 1, -4, -2, 0, 1, 4, -2);
      else if (t === 'p') line(-9, 3, -1, 3), line(2, -3, 10, -3), line(-5, 3, -5, -2);
      else if (t === 'd') line(-8, 4, -2, 1, 4, 4);
      else if (t === 'v') line(-9, 7, -3, -5, 3, -5, 9, 7), dot(0, -9, 3);
    } else {
      if (t === 'b') line(-16, -5, 16, -5), line(-16, 6, 16, 6);
      else if (t === 'w') line(-16, 0, 16, 0), line(0, -16, 0, 0), line(-8, 0, -8, 16);
      else if (t === 'x') line(-16, -7, 16, -7), line(-16, 2, 16, 2), line(-16, 11, 16, 11);
      else if (t === 'a') dot(-5, -3, 8), dot(6, 5, 8);
      else if (t === 'k') ctx.strokeRect(-11, -11, 10, 10), ctx.strokeRect(2, 2, 10, 10);
      else if (t === 'q') line(-9, 1, -4, -2, 1, 1, 6, -2);
    }
    ctx.restore();
  }

  /* Símbolos desenhados em uma caixa de -12 a 12. */
  function stamp(ctx, icon, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2b2119'; ctx.fillStyle = '#f4ead0';
    const poly = (p, fill = true) => {
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      ctx.closePath(); if (fill) ctx.fill(); ctx.stroke();
    };
    const box = (a, b, w, h) => poly([a, b, a + w, b, a + w, b + h, a, b + h]);
    const circle = (a, b, r) => { ctx.beginPath(); ctx.arc(a, b, r, 0, 7); ctx.fill(); ctx.stroke(); };
    const red = () => { ctx.fillStyle = '#a84332'; };
    const dark = () => { ctx.fillStyle = '#2b2119'; };
    switch (icon) {
      case 'city': box(-11, -2, 8, 12); box(3, -5, 8, 15); box(-4, -10, 8, 20); red(); poly([-5, -10, 0, -15, 5, -10]); break;
      case 'village': box(-10, 0, 8, 8); box(2, 0, 8, 8); red(); poly([-12, 0, -6, -7, 0, 0]); poly([0, 0, 6, -7, 12, 0]); break;
      case 'castle': poly([-12, 10, -12, -9, -8, -9, -8, -5, -5, -5, -5, -9, -1, -9, -1, -2, 1, -2, 1, -9, 5, -9, 5, -5, 8, -5, 8, -9, 12, -9, 12, 10]); dark(); box(-3, 3, 6, 7); break;
      case 'tower': box(-5, -6, 10, 17); red(); poly([-8, -6, 0, -15, 8, -6]); dark(); box(-1.5, -1, 3, 4); break;
      case 'temple': poly([-12, -4, 0, -12, 12, -4]); box(-9, -4, 3, 12); box(-1.5, -4, 3, 12); box(6, -4, 3, 12); box(-12, 8, 24, 3); break;
      case 'ruin': poly([-10, 10, -10, -8, -7, -5, -5, -10, -4, 10]); poly([3, 10, 3, -1, 6, -4, 8, 0, 9, -2, 9, 10]); box(-2, 7, 4, 3); break;
      case 'cave': ctx.beginPath(); ctx.arc(0, 8, 12, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); dark(); ctx.beginPath(); ctx.arc(0, 8, 6, Math.PI, 0); ctx.fill(); break;
      case 'mountain': poly([-14, 10, -2, -12, 10, 10]); poly([0, 10, 8, -3, 15, 10]); dark(); poly([-6, -5, -2, -12, 2, -5, -1, -6]); break;
      case 'tree': box(-1.5, 4, 3, 8); ctx.fillStyle = '#3f7a42'; circle(0, -3, 9); break;
      case 'camp': poly([-12, 9, 0, -10, 12, 9]); dark(); poly([-4, 9, 0, 0, 4, 9]); break;
      case 'port': circle(0, -9, 3); ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 11); ctx.moveTo(-6, -2); ctx.lineTo(6, -2); ctx.moveTo(-10, 3); ctx.quadraticCurveTo(-8, 11, 0, 11); ctx.quadraticCurveTo(8, 11, 10, 3); ctx.lineWidth = 2.6; ctx.stroke(); break;
      case 'skull': circle(0, -3, 9); box(-5, 4, 10, 6); dark(); circle(-3.5, -3, 2); circle(3.5, -3, 2); break;
      case 'door': ctx.fillStyle = '#a77c4f'; box(-12, -4, 24, 8); dark(); circle(6, 0, 1.5); break;
      case 'stairs': box(-12, -12, 24, 24); for (let i = -7; i < 12; i += 5) poly([-12, i, 12, i], false); break;
      case 'chest': ctx.fillStyle = '#a77c4f'; box(-11, -7, 22, 15); poly([-11, -2, 11, -2], false); ctx.fillStyle = '#d9a441'; box(-2.5, -4, 5, 6); break;
      case 'table': ctx.fillStyle = '#a77c4f'; circle(0, 0, 9); ctx.fillStyle = '#f4ead0'; circle(-12, 0, 3); circle(12, 0, 3); break;
      case 'bed': box(-8, -12, 16, 24); red(); box(-8, -3, 16, 15); break;
      case 'fire': ctx.fillStyle = '#e8742c'; poly([0, -12, 7, -1, 6, 8, 0, 11, -6, 8, -7, 0, -2, -4]); ctx.fillStyle = '#ffd25a'; poly([0, -2, 3, 5, 0, 9, -3, 5]); break;
    }
    ctx.restore();
  }

  function drawPath(ctx, p) {
    const style = PATHS[p.type], pts = p.pts;
    if (!style || pts.length < 2) return;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = style.color; ctx.lineWidth = style.width; ctx.setLineDash(style.dash);
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    }
    ctx.lineTo(pts.at(-1)[0], pts.at(-1)[1]);
    ctx.stroke();
    ctx.restore();
  }

  function text(ctx, str, x, y, px, weight = 700) {
    ctx.save();
    ctx.font = `${weight} ${px}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = px / 4;
    ctx.strokeStyle = '#f4ead0'; ctx.fillStyle = '#2b2119';
    ctx.strokeText(str, x, y); ctx.fillText(str, x, y);
    ctx.restore();
  }

  function pin(ctx, o, selected) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-13, -15, -10, -27, 0, -27);
    ctx.bezierCurveTo(10, -27, 13, -15, 0, 0);
    ctx.fillStyle = o.link ? '#d9a441' : '#b33a3a';
    ctx.strokeStyle = selected ? '#fff' : '#2b2119'; ctx.lineWidth = 2;
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -18, 4, 0, 7); ctx.fillStyle = '#f4ead0'; ctx.fill();
    ctx.restore();
    if (o.text) text(ctx, o.text, o.x, o.y + 10, 13);
  }

  /* Desenha o mapa inteiro em coordenadas do mapa; `view` limita as células desenhadas. */
  function draw(ctx, map, { grid = true, selected = null, view = null } = {}) {
    const colors = TERRAIN[map.type], local = map.type === 'local';
    const rowH = local ? S : ROW;
    const [x0, y0, x1, y1] = view || [0, 0, ...size(map)];
    const c0 = Math.max(0, Math.floor(x0 / S) - 1), c1 = Math.min(map.w - 1, Math.ceil(x1 / S));
    const r0 = Math.max(0, Math.floor(y0 / rowH) - 1), r1 = Math.min(map.h - 1, Math.ceil(y1 / rowH));
    ctx.lineWidth = 1;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const t = map.cells[r * map.w + c], [x, y] = center(map, c, r);
      ctx.fillStyle = (colors[t] || colors[BLANK[map.type]])[1];
      if (local) ctx.fillRect(x - S / 2, y - S / 2, S + 0.5, S + 0.5);
      else { hex(ctx, x, y); ctx.fill(); }
      texture(ctx, t, x, y, map.type);
      if (grid) {
        ctx.strokeStyle = '#0000002e'; ctx.lineWidth = 1;
        if (local) ctx.strokeRect(x - S / 2, y - S / 2, S, S);
        else { hex(ctx, x, y); ctx.stroke(); }
      }
    }
    map.paths.forEach(p => drawPath(ctx, p));
    const sel = o => o.id === selected;
    const ring = (x, y, r) => {
      ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.restore();
    };
    for (const o of map.objects) if (o.kind === 'stamp') {
      stamp(ctx, o.icon, o.x, o.y, o.scale || 1);
      if (sel(o)) ring(o.x, o.y, 18 * (o.scale || 1));
    }
    for (const o of map.objects) if (o.kind === 'label') {
      text(ctx, o.text, o.x, o.y, o.px || 20);
      if (sel(o)) ring(o.x, o.y, 24);
    }
    for (const o of map.objects) if (o.kind === 'pin') pin(ctx, o, sel(o));
  }

  return { S, center, size, cellAt, neighbors, draw, stamp };
})();
