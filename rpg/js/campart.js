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
  /* O grupo ocupa uma propriedade que já existia: construções alinhadas, pátio, muro e portão. */
  function layout(map) {
    const o = map.scene, W = map.w * S, H = map.h * S, r = rng(o.seed);
    const has = id => (o.built || []).includes(id), income = o.income || [], energy = o.energy || [], base = o.base || 'chacara';
    const years = o.years ?? 30, stage = years < 8 ? 0 : years < 20 ? 1 : 2;   // recente, adaptado, consolidado
    const cx = W * 0.47, cy = H * 0.5, ry = Math.min(W / 2.7, H / 2.3) * 0.82, rx = ry * 1.32, k = ry / 260;
    const at = (u, v) => [cx + u * rx, cy + v * ry];
    const L = { o, W, H, cx, cy, rx, ry, base, has, years, stage, taken: [], items: [], labels: [], paths: [], water: {} };

    const free = (x, y, rad) => L.taken.every(t => Math.hypot(t.x - x, t.y - y) > t.r + rad);
    const put = (type, [x, y], rad, extra = {}) => { const it = { type, x, y, r: rad, a: (r() - 0.5) * 0.08, ...extra }; L.items.push(it); L.taken.push(it); return it; };
    const label = (text, x, y) => L.labels.push({ text, x, y });
    /* construção retangular: ocupa o terreno com vários círculos */
    const building = ([x, y], w, h, extra = {}) => {
      const it = { type: 'building', x, y, w, h, r: Math.max(w, h) / 2, a: (r() - 0.5) * 0.03, wall: 0xc9bc9d, roof: 'tile', tall: 40, ...extra };
      L.items.push(it);
      const along = w >= h, len = along ? w : h, rad = Math.min(w, h) * 0.6, n = Math.max(1, Math.ceil(len / rad / 1.2));
      for (let i = 0; i < n; i++) { const d = n === 1 ? 0 : (i / (n - 1) - 0.5) * (len - rad); L.taken.push({ x: x + (along ? d : 0), y: y + (along ? 0 : d), r: rad }); }
      if (it.label) label(it.label, x, y - h / 2 - it.tall * 0.55 - 30);
      return it;
    };

    /* água */
    const riverX = Math.min(W - 60, cx + rx * 1.06 + 74);
    if (o.water === 'river') {
      L.water.river = Array.from({ length: 25 }, (_, i) => [riverX + Math.sin(i * 0.55 + r()) * 20 + (r() - 0.5) * 12, -30 + i * (H + 60) / 24]);
      label('Rio', riverX + 4, 40);
    } else if (o.water === 'spring') {
      const [x, y] = at(0.86, -0.82);
      L.water.pond = [x, y, 36 * k]; label('Nascente', x, y - 50);
    }
    if (o.place === 'Praia afastada') L.water.beach = H - 92;
    if (o.place === 'Ilha') L.water.island = [Math.min(W / 2 - 14, rx * 1.4), Math.min(H / 2 - 12, ry * 1.4)];

    /* acesso: estrada de terra até o portão, a oeste */
    if (o.place !== 'Ilha') {
      L.paths.push({ pts: [...wander([-20, cy + (r() - 0.5) * 90], [cx - rx * 1.05, cy], 6, [8, 26, 34][stage], r), [cx - rx * 0.6, cy], [cx, cy]], w: [25, 19, 13][stage] });
      L.asphalt = [1, 0.5, 0][stage];
      label('Estrada', 50, L.paths[0].pts[0][1] - 32);
    } else {
      const edge = cx - (L.water.island[0] - 34);
      L.paths.push({ pts: [[edge, cy], [cx - rx * 0.6, cy], [cx, cy]], w: 16 });
      put('dock', [edge - 30, cy], 30, { a: 0 }); put('boat', [edge - 62, cy + 26], 18, { a: 0.2 });
      label('Atracadouro', edge - 6, cy - 34);
    }

    /* a propriedade que foi ocupada */
    const metal = { roof: 'metal', wall: 0x8f7a62 };
    if (base === 'chacara') {
      building(at(-0.12, -0.6), rx * 0.66, ry * 0.36, { label: 'Casa sede', porch: true, chimney: true, wall: 0xd8cbaa });
      building(at(0.6, -0.56), rx * 0.42, ry * 0.4, { ...metal, label: 'Galpão', barn: true, tall: 46 });
      put('pool', at(-0.72, -0.5), 46 * k, { a: 0 }); label('Piscina (cisterna)', ...at(-0.72, -0.78));
      put('orchard', at(0.5, 0.55), 54 * k, { a: 0 });
    } else if (base === 'rancho') {
      building(at(-0.55, -0.58), rx * 0.44, ry * 0.32, { label: 'Casa do rancho', porch: true, chimney: true });
      building(at(0.18, -0.57), rx * 0.62, ry * 0.46, { label: 'Celeiro', barn: true, roof: 'metal', wall: 0x8c4a38, tall: 52 });
      put('silo', at(0.72, -0.62), 32 * k, { a: 0 }); label('Silo', ...at(0.72, -0.9));
      put('corral', at(0.55, 0.52), 62 * k, { a: 0 }); label('Curral', ...at(0.55, 0.84));
    } else if (base === 'vila') {
      const walls = [0xd8cbaa, 0xbfa98a, 0xa9b4b0, 0xc8a08a, 0xcfc6ae];
      [[-0.66, -0.57], [-0.12, -0.6], [0.42, -0.57], [-0.5, 0.6], [0.08, 0.62]].slice(0, o.size === 'small' ? 3 : 5).forEach((p, i) =>
        building(at(...p), rx * 0.36, ry * 0.32, { wall: walls[i], roof: ['tile', 'shingle', 'metal'][i % 3], chimney: i % 2 === 0, porch: i === 1, label: i === 1 ? 'Casa comum' : '' }));
    } else if (base === 'escola') {
      building(at(0, -0.66), rx * 1.3, ry * 0.3, { label: 'Escola', wall: 0xd9c690, school: true });
      building(at(-0.74, -0.34), rx * 0.26, ry * 0.3, { wall: 0xd9c690 });
      building(at(0.74, -0.34), rx * 0.26, ry * 0.3, { wall: 0xd9c690 });
      put('court', at(0.5, 0.52), 62 * k, { a: 0 }); label('Quadra', ...at(0.5, 0.86));
    } else {
      building(at(-0.35, -0.62), rx * 0.54, ry * 0.3, { label: 'Loja (moradia)', roof: 'flat', wall: 0xcfc8b4, shop: true, tall: 34 });
      put('canopy', at(0.34, -0.52), 70 * k, { a: 0 }); label('Antigas bombas', ...at(0.34, -0.9));
      building(at(0.76, -0.56), rx * 0.3, ry * 0.3, { ...metal, label: 'Borracharia', barn: true });
    }

    put('fire', at(-0.06, 0.04), 40 * k);
    label('Pátio', cx - 0.06 * rx, cy + 0.04 * ry + 50);

    /* água, renda e melhorias */
    if (o.water === 'well' || has('well')) { const p = at(0.22, -0.1); put('well', p, 24); label('Poço', p[0], p[1] + 38); }
    if (o.water === 'rain' || has('rain')) { const p = at(0.24, 0.2); put('rain', p, 32); label('Coleta de chuva', p[0], p[1] + 38); }
    if (o.water !== 'none') put('tank', at(-0.42, -0.34), 24 * k, { a: 0 });
    if (income.includes('farm') || has('garden')) {
      const p = base === 'escola' ? at(-0.45, 0.62) : base === 'rancho' || base === 'chacara' ? at(0.06, 0.62) : at(0.55, 0.45), w = rx * 0.46, h = ry * 0.36;
      put('farm', p, Math.min(w, h) * 0.62, { w, h, a: 0 }); label('Horta', p[0], p[1] + h / 2 + 18);
      for (const dx of [-0.34, 0.34]) L.taken.push({ x: p[0] + dx * w, y: p[1], r: h * 0.55 });
    }
    if (income.includes('craft')) { const p = at(0.56, -0.14); put('shed', p, 46 * k, { a: 0 }); label('Oficina', p[0], p[1] - 62); }
    if (income.includes('trade')) { const p = base === 'escola' ? at(-0.34, -0.24) : at(-0.78, -0.2); put('stall', p, 32); label('Trocas', p[0], p[1] - 40); }
    if (income.includes('hunt')) { const p = at(-0.2, 0.36); put('smoker', p, 32); label('Defumador', p[0], p[1] + 42); }
    if (income.includes('gather')) { const p = at(-0.44, 0.24); put('baskets', p, 20); label('Coleta', p[0], p[1] + 30); }
    if (has('infirmary')) { const p = [[0.14, 0.34], [-0.25, 0.3], [0.3, 0.14], [0.55, 0.16], [-0.45, -0.1]].map(q => at(...q)).find(q => free(q[0], q[1], 30 * k)) || at(0.14, 0.34); building(p, rx * 0.22, ry * 0.2, { wall: 0xe6e0cc, roof: 'metal', cross: true, tall: 28 }); label('Enfermaria', p[0], p[1] + 44); }
    if (has('tower')) { const p = at(-0.9, -0.82); put('tower', p, 28, { a: 0 }); label('Torre de vigia', p[0], p[1] - 74); }
    if (income.includes('fish')) {
      let p;
      if (L.water.river) p = [riverX - 30, cy + ry * 0.45];
      else if (L.water.beach) p = [cx - rx * 0.25, L.water.beach + 58];
      else if (L.water.island) p = [cx + L.water.island[0] - 6, cy];
      else { p = at(0.94, 0.3); L.water.fish = [p[0] + 34, p[1], 40]; }
      const vertical = !!L.water.beach;
      L.items.push({ type: 'dock', x: p[0], y: p[1], a: vertical ? Math.PI / 2 : 0 });
      L.items.push({ type: 'boat', x: p[0] + (vertical ? 30 : 26), y: p[1] + (vertical ? 14 : 34), a: vertical ? 1.4 : 1.7 });
      label('Pesca', p[0], p[1] - 34);
    }

    /* energia */
    if (energy.includes('generator')) { const p = at(0.84, -0.26); put('generator', p, 30 * k, { a: 0 }); label('Gerador', p[0], p[1] + 40); }
    if (energy.includes('solar') || has('solar')) { const p = at(0.82, 0.24); put('solar', p, 40 * k, { a: 0 }); label('Painéis solares', p[0], p[1] + 46); }
    if (energy.includes('wind')) { const p = at(-0.92, 0.78); put('windmill', p, 24, { a: 0 }); label('Cata-vento', p[0], p[1] - 92); }
    L.powered = energy.length > 0 || has('solar');

    /* veículos estacionados perto do portão; carcaças abandonadas na estrada */
    if (o.vehicle && o.vehicle !== 'none') {
      const p = at(-0.68, 0.28);
      if (o.vehicle === 'moto') { put('moto', p, 16, { a: -0.2 }); put('moto', [p[0] + 34, p[1] + 8], 16, { a: 0.15 }); }
      else put('car', p, 34, { a: -0.12, color: 0x4f6b58 });
      if (o.vehicle === 'truck') put('truck', at(-0.6, 0.45), 50 * k, { a: 0.06 });
      label('Veículos', p[0], p[1] - 34);
    }
    if (o.place !== 'Ilha') for (let i = 0; i < [4, 2, 2][stage]; i++) {
      const x = 40 + (i % 2) * 70 + (i > 1 ? 34 : 0) + r() * 20, y = cy + (i % 2 ? 58 : -66) * (i > 1 ? 1.6 : 1);
      if (x < cx - rx * 1.1 - 20) put('car', [x, y], 30, { a: r() * 1.4 - 0.7, wreck: true, color: (stage ? [0x8a4a30, 0x6f7270] : [0x9a3b34, 0x3d5f8a, 0xd0cdc4, 0x44474a])[i % (stage ? 2 : 4)] });
    }
    /* depois de duas décadas há tração animal e mais plantação */
    if (stage === 2) {
      const slot = list => list.map(q => at(...q)).find(q => free(q[0], q[1], 30 * k));
      put('cart', slot([[-0.5, 0.42], [-0.3, 0.5], [-0.6, -0.05]]) || at(-0.5, 0.42), 24, { a: 0.3 });
      const stable = base !== 'rancho' && slot([[0.8, 0.52], [-0.8, 0.66], [0.34, 0.14], [-0.55, -0.14]]);
      if (stable) { put('corral', stable, 40 * k, { a: 0, s: 0.62 }); label('Estrebaria', stable[0], stable[1] + 40); }
      const extra = income.includes('farm') && slot([[0.62, 0.2], [0.34, 0.2], [-0.5, 0.45]]);
      if (extra) put('farm', extra, 34 * k, { w: rx * 0.26, h: ry * 0.22, a: 0 });
    }

    /* casas anexas e contêineres para quem não cabe na construção principal */
    const annexes = ({ small: 0, medium: 2, large: 5 }[o.size] ?? 2) + (stage === 0 ? 1 : 0);
    for (const p of [[-0.42, 0.66], [0.04, 0.68], [0.8, -0.04], [-0.76, 0.68], [0.82, 0.62], [0.42, -0.2], [-0.45, -0.22]]) {
      if (L.items.filter(i => i.annex).length >= annexes) break;
      const [x, y] = at(...p);
      if (!free(x, y, 34 * k)) continue;
      const n = L.items.filter(i => i.annex).length;
      if (stage === 0 && !(n % 2)) put('tent', [x, y], 32 * k, { annex: true, tone: n, a: (r() - 0.5) * 0.3 });
      else if (stage === 2) building([x, y], rx * 0.25, ry * 0.23, { annex: true, roof: 'shingle', wall: 0xc29460, timber: true, chimney: true, tall: 32 });
      else if (n % 2) put('container', [x, y], 40 * k, { annex: true, tone: n, a: (r() - 0.5) * 0.12 });
      else building([x, y], rx * 0.24, ry * 0.22, { annex: true, roof: n ? 'metal' : 'shingle', wall: 0xbfa98a, tall: 30 });
    }

    /* trilhas gastas do pátio até cada lugar */
    const hub = [cx - 0.06 * rx, cy + 0.04 * ry];
    for (const it of L.items) if (['building', 'shed', 'well', 'corral', 'generator', 'farm', 'container'].includes(it.type)) {
      L.paths.push({ pts: wander(hub, [it.x, it.y + (it.h ? it.h / 2 : 0)], 4, 14, r), w: 8 });
    }
    /* miudezas */
    for (let i = 0, tries = 0; i < 16 && tries < 400; tries++) {
      const p = at((r() - 0.5) * 1.8, (r() - 0.5) * 1.8), type = ['crate', 'barrel', 'barrel', 'logs', 'tires', 'clothes'][Math.floor(r() * 6)];
      const rad = type === 'clothes' ? 30 : 13;
      if (free(p[0], p[1], rad) && toLine(p[0], p[1], L.paths[0].pts) > 30) { put(type, p, rad, { a: type === 'clothes' ? 0 : r() * TAU }); i++; }
    }

    /* perímetro: retângulo com portão a oeste */
    L.defense = o.defense === 'wall' || has('palisade') ? 'wall' : o.defense === 'fence' ? 'fence' : null;
    const x0 = cx - rx * 1.05, x1 = cx + rx * 1.05, y0 = cy - ry * 1.07, y1 = cy + ry * 1.07;
    L.edges = [[[x0, cy - 34], [x0, y0]], [[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, cy + 34]]];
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
  const inClearing = (L, x, y) => Math.pow(Math.abs((x - L.cx) / L.rx) ** 5 + Math.abs((y - L.cy) / L.ry) ** 5, 0.2) + (fbm(x / 80, y / 80, L.o.seed % 97) - 0.5) * 0.3;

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
      if (L.asphalt && x < L.cx - L.rx * 1.05) {                       // o que sobrou do asfalto
        const road = clamp((L.paths[0].w - toLine(x, y, L.paths[0].pts)) / 5, 0, 1);
        const whole = fbm(x / 22, y / 22, seed + 13) < 0.25 + L.asphalt * 0.5 ? 1 : 0;
        const crack = Math.abs(fbm(x / 17, y / 17, seed + 15) - 0.5) < 0.012;
        c = mix(c, crack ? [40, 40, 38] : [92, 92, 90], road * whole * 0.95);
      }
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
      if (Math.abs(px - L.cx) < L.rx * 1.05 + size && Math.abs(py - L.cy) < L.ry * 1.07 + size) continue;
      if (inClearing(L, px, py) < [1.24, 1.14, 1.04][L.stage] + size / 400 || wetness(L, px, py) > -size * 0.8) continue;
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
    building(ctx, it, L, r) {
      shadow(ctx, it.a, it.w, it.h, it.tall * 0.7);
      gable(ctx, it.a, it.w, it.h, { tile: [160, 88, 62], shingle: [128, 94, 66], metal: [146, 150, 146], flat: [150, 146, 136] }[it.roof], 7, r);
      if (it.cross) { box(ctx, -4, -12, 8, 24, '#3f8a52', null); box(ctx, -12, -4, 24, 8, '#3f8a52', null); }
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
    ctx.save();
    ctx.setLineDash(L.defense === 'wall' ? [] : [3, 9]);
    for (const [a, b] of L.edges) if (wetness(L, ...b) <= -4) {
      stick(ctx, a[0] + 6, a[1] + 6, b[0] + 6, b[1] + 6, 9, 'rgba(15,10,5,.3)');
      stick(ctx, ...a, ...b, L.defense === 'wall' ? 9 : 4, L.defense === 'wall' ? '#7b5f45' : '#6a4c30');
    }
    ctx.restore();
  }

  function terrain(ctx, map) {
    if (window.Camp3D?.draw(ctx, map)) return;               // 3D quando o navegador tem WebGL
    const L = layout(map), { W, H } = L;
    ground(ctx, L);
    const paint = it => {
      const r = rng(L.o.seed + Math.round(it.x * 7 + it.y * 13));
      ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a);
      if (ART[it.type]) ART[it.type](ctx, it, L, r);
      else { shadow(ctx, it.a, it.r * 1.4, it.r, 10); box(ctx, -it.r * 0.7, -it.r / 2, it.r * 1.4, it.r, '#8a8578'); }
      ctx.restore();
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
