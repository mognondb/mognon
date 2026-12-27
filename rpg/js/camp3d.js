'use strict';
/* O acampamento em 3D: mesma planta do CampArt, com volume, sol e sombras. Visto de cima, um pouco inclinado. */
window.Camp3D = (() => {
  const T = window.THREE;
  if (!T) return null;
  const TAU = Math.PI * 2, TILT = 0.12;               // quase a pino, como uma fotografia aérea
  let renderer = null, failed = false, last = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function canvasTexture(w, h, paint, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
  }
  const speckle = (g, w, h, r, n, size, colors) => {
    for (let i = 0; i < n; i++) { g.fillStyle = colors[Math.floor(r() * colors.length)]; g.fillRect(r() * w, r() * h, r() * size + 1, r() * size + 1); }
  };

  /* ---------- texturas geradas ---------- */
  function textures(r) {
    const planks = (base, dark, rows) => (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < rows; i++) {
        const y = i * h / rows;
        g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,230,190'},${r() * 0.18})`; g.fillRect(0, y, w, h / rows);
        for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(30,18,8,.25)'; g.fillRect(r() * w, y + r() * h / rows, 10 + r() * 50, 1); }
        g.fillStyle = dark; g.fillRect(0, y, w, 3);
      }
    };
    const tiles = (colors) => (g, w, h) => {
      g.fillStyle = colors[0]; g.fillRect(0, 0, w, h);
      for (let y = 0, row = 0; y < h; y += 16, row++) for (let x = -(row % 2) * 8; x < w; x += 16) {
        g.fillStyle = colors[Math.floor(r() * colors.length)]; g.fillRect(x + 1, y, 14, 15);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 1, y + 13, 14, 3);
        g.fillStyle = 'rgba(255,225,190,.14)'; g.fillRect(x + 2, y, 4, 13);
      }
      speckle(g, w, h, r, 900, 3, ['rgba(0,0,0,.2)', 'rgba(90,110,60,.25)']);
    };
    return {
      wood: canvasTexture(256, 256, planks('#8a6844', 'rgba(35,20,8,.7)', 9)),
      logs: canvasTexture(256, 256, planks('#6f4f33', 'rgba(20,10,4,.85)', 7)),
      shingle: canvasTexture(256, 256, tiles(['#7d5c41', '#6c4d37', '#8d6b4b', '#5f4535'])),
      tile: canvasTexture(256, 256, tiles(['#a9573a', '#98492f', '#b8684a', '#874530', '#9d6248']), [4, 1.6]),
      cloth: canvasTexture(128, 128, (g, w, h) => { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h); speckle(g, w, h, r, 2600, 2, ['rgba(0,0,0,.09)', 'rgba(255,255,255,.3)']); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(80,60,35,.14)'; g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 14, 0, TAU); g.fill(); } }),
      rust: canvasTexture(256, 256, (g, w, h) => { for (let x = 0; x < w; x += 16) { g.fillStyle = '#9ea4a0'; g.fillRect(x, 0, 8, h); g.fillStyle = '#737a77'; g.fillRect(x + 8, 0, 8, h); } for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(140,72,34,${0.15 + r() * 0.45})`; g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 16, 0, TAU); g.fill(); } }),
      stripes: canvasTexture(128, 128, (g, w, h) => { for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#d9ccab' : '#9d4d38'; g.fillRect(i * w / 6, 0, w / 6, h); } speckle(g, w, h, r, 900, 3, ['rgba(60,40,20,.2)']); }),
      leaf: canvasTexture(64, 64, g => {                    // um raminho com várias folhas
        for (let i = 0; i < 11; i++) {
          g.save(); g.translate(32 + (r() - 0.5) * 36, 32 + (r() - 0.5) * 36); g.rotate(r() * TAU);
          const v = 185 + Math.floor(r() * 70); g.fillStyle = `rgb(${v},${v},${v})`;
          g.beginPath(); g.ellipse(0, 0, 11, 5, 0, 0, TAU); g.fill();
          g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-10, -0.5, 20, 1); g.restore();
        }
      })
    };
  }

  function build(map) {
    const L = CampArt.layout(map), { W, H } = L, r = Render.kit.random(L.o.seed + 101, 1, 3), tx = textures(r);
    const scene = new T.Scene(), made = [];
    const keep = x => (made.push(x), x);
    const mats = new Map();
    const mat = (color, props = {}) => {
      const key = color + JSON.stringify(Object.entries(props).map(([k, v]) => [k, v?.uuid || v]));
      if (!mats.has(key)) mats.set(key, keep(new T.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, ...props })));
      return mats.get(key);
    };
    const X = x => x - W / 2, Z = y => y - H / 2;
    const add = (parent, geometry, material, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(keep(geometry), material);
      m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
    };
    const boxg = (w, h, d) => new T.BoxGeometry(w, h, d);
    const cyl = (a, b, h, n = 10) => new T.CylinderGeometry(a, b, h, n);
    /* viga entre dois pontos */
    const beam = (p, a, b, radius, material) => {
      const from = new T.Vector3(...a), to = new T.Vector3(...b), dir = to.clone().sub(from);
      const m = add(p, cyl(radius, radius, dir.length(), 6), material);
      m.position.copy(from).addScaledVector(dir, 0.5);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
      return m;
    };
    /* sólido a partir de triângulos, com textura projetada */
    const faces = (list, material, parent) => {
      const pos = [], uv = [];
      for (const pts of list) for (let i = 2; i < pts.length; i++) for (const p of [pts[0], pts[i - 1], pts[i]]) { pos.push(...p); uv.push(p[0] / 70 + 0.5, (p[2] + p[1]) / 55 + 0.5); }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      material.side = T.DoubleSide;
      return add(parent, g, material);
    };
    /* telhado de duas águas com cumeeira no eixo x */
    const roof = (p, w, d, base, rise, material, gableMat) => {
      const a = w / 2, b = d / 2, top = base + rise;
      faces([[[-a, base, -b], [-a, top, 0], [a, top, 0], [a, base, -b]], [[-a, base, b], [a, base, b], [a, top, 0], [-a, top, 0]]], material, p);
      faces([[[-a, base, -b], [-a, base, b], [-a, top, 0]], [[a, base, b], [a, base, -b], [a, top, 0]]], gableMat, p);
    };

    /* ---------- chão: a pintura do CampArt vira a textura, com relevo ---------- */
    const margin = 60, groundScale = Math.min(1.6, 2048 / W);
    const paint = canvasTexture(Math.round(W * groundScale), Math.round(H * groundScale), g => {
      g.scale(groundScale, groundScale);
      CampArt.ground(g, L);
      const shade = (x, y, radius, alpha) => {          // sombra de contato
        const s = g.createRadialGradient(x, y, radius * 0.3, x, y, radius);
        s.addColorStop(0, `rgba(10,8,3,${alpha})`); s.addColorStop(1, 'rgba(10,8,3,0)');
        g.fillStyle = s; g.beginPath(); g.arc(x, y, radius, 0, TAU); g.fill();
      };
      for (const it of L.items) if (it.type !== 'farm') shade(it.x, it.y, (it.type === 'house' ? it.w * 0.62 : it.r * 1.25) || 24, 0.42);
    });
    const spots = CampArt.treeSpots(L);
    const nx = Math.round(W / 8), ny = Math.round(H / 8);
    const floor = new T.PlaneGeometry(W, H, nx, ny); floor.rotateX(-Math.PI / 2);
    const verts = floor.attributes.position;
    const heightAt = (x, y) => {
      const wet = CampArt.wetness(L, x, y);
      if (wet > -10) return -clamp((wet + 10) * 0.45, 0, 17);
      return Math.max(0, Render.kit.noise(x / 70, y / 70, 5)) * 9 * clamp((CampArt.inClearing(L, x, y) - 0.9) * 2, 0, 1);
    };
    for (let i = 0; i < verts.count; i++) verts.setY(i, heightAt(verts.getX(i) + W / 2, verts.getZ(i) + H / 2));
    floor.computeVertexNormals();
    add(scene, floor, mat(0xffffff, { map: paint, roughness: 1 })).castShadow = false;
    add(scene, new T.PlaneGeometry(W + margin * 2, H + margin * 2).rotateX(-Math.PI / 2), mat(0x223018), 0, -22, 0);

    if (Object.keys(L.water).length) {
      const ripples = canvasTexture(256, 256, (g, w, h) => {
        g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 500; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.18)'; g.lineWidth = 1 + r() * 3; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 4, x + 18, y); g.stroke(); }
      }, [W / 190, H / 190]);
      const water = add(scene, new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2), mat(0x2c5560, { roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.8, bumpMap: ripples, bumpScale: 2.4 }), 0, -5.5, 0);
      water.castShadow = false;
    }

    /* ---------- vegetação (instanciada) ---------- */
    const dummy = new T.Object3D();
    const instances = (geometry, material, list, cast = true) => {
      if (!list.length) return;
      const mesh = new T.InstancedMesh(keep(geometry), material, list.length);
      list.forEach(([x, y, z, sx, sy, sz, ry, color], i) => {
        dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(0, ry, 0); dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (color) mesh.setColorAt(i, color);
      });
      mesh.castShadow = cast; mesh.receiveShadow = true; scene.add(mesh); made.push(mesh);
    };
    const crownGeometry = () => {                          // copa: centenas de raminhos em tufos
      const pos = [], normal = [], uv = [], color = [];
      const lumps = [[0, 0.1, 0, 0.62]];
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + r(), d = 0.45 + r() * 0.2; lumps.push([Math.cos(a) * d, r() * 0.4 - 0.15, Math.sin(a) * d, 0.32 + r() * 0.18]); }
      for (const [cx, cy, cz, cr] of lumps) for (let i = 0; i < cr * 150; i++) {
        const u = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - u * u), depth = 0.68 + r() * 0.36;
        const n = new T.Vector3(q * Math.cos(a), Math.abs(u) * (r() < 0.82 ? 1 : -1), q * Math.sin(a));
        const c = new T.Vector3(cx, cy, cz).addScaledVector(n, cr * depth);
        const quad = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), n.clone().add(new T.Vector3(r() - 0.5, r() * 0.8, r() - 0.5)).normalize());
        const size = 0.11 + r() * 0.07, spin = r() * TAU;
        const corner = (du, dv) => new T.Vector3((du * Math.cos(spin) - dv * Math.sin(spin)) * size, (du * Math.sin(spin) + dv * Math.cos(spin)) * size, 0).applyQuaternion(quad).add(c);
        const k = clamp(0.5 + c.y * 0.55 + (depth - 0.85) * 0.9, 0.22, 1.12);
        const soft = n.clone().multiplyScalar(0.7).add(c.clone().normalize()).add(new T.Vector3(0, 0.35, 0)).normalize();
        for (const [du, dv] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
          pos.push(...corner(du, dv).toArray()); normal.push(...soft.toArray()); uv.push((du + 1) / 2, (dv + 1) / 2); color.push(k, k, k);
        }
      }
      const g = new T.BufferGeometry();
      for (const [name, data, n] of [['position', pos, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3]]) g.setAttribute(name, new T.Float32BufferAttribute(data, n));
      return g;
    };
    const leafMat = keep(new T.MeshLambertMaterial({ map: tx.leaf, vertexColors: true, alphaTest: 0.45, side: T.DoubleSide }));
    leafMat.onBeforeCompile = shader => {                   // mantém a normal "de copa" nos dois lados
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    };
    const greens = [0x5d7c34, 0x486b38, 0x758533, 0x3b5a2c, 0x99742f].map(c => new T.Color(c));
    const variants = [[], [], [], [], []], trunks = [];
    for (const [x, y, size, v, a] of spots) {
      const radius = size * 1.12, lift = size * (1.05 + r() * 0.8), base = heightAt(x, y);
      const tint = greens[v].clone().multiplyScalar(0.82 + r() * 0.42);
      variants[Math.floor(r() * 5)].push([X(x), base + lift, Z(y), radius, radius * (0.8 + r() * 0.35), radius, a, tint]);
      trunks.push([X(x), base + lift / 2, Z(y), size * 0.13, lift, size * 0.13, 0]);
    }
    for (const list of variants) instances(crownGeometry(), leafMat, list);
    instances(cyl(0.7, 1, 1, 7), mat(0x4a3524), trunks);

    /* capim, arbustos e pedras */
    const blades = (() => {
      const pos = [], normal = [];
      for (let i = 0; i < 9; i++) {
        const a = r() * TAU, d = r() * 0.7, x = Math.cos(a) * d, z = Math.sin(a) * d, lean = 0.5;
        pos.push(x - 0.09, 0, z, x + 0.09, 0, z, x + Math.cos(a) * lean, 0.7 + r() * 0.5, z + Math.sin(a) * lean);
        for (let k = 0; k < 3; k++) normal.push(0, 1, 0);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
      return g;
    })();
    const grass = [], bushes = [], rocks = [], busy = (x, y, pad) => L.taken.some(t => Math.hypot(t.x - x, t.y - y) < t.r * 0.8 + pad) || L.paths.some(p => CampArt.toLine(x, y, p.pts) < p.w + pad);
    const tones = [0x7d8f3c, 0x97934a, 0x5f7a2e, 0xb3a366].map(c => new T.Color(c));
    const onRoad = (x, y) => L.roads.some(rd => CampArt.toLine(x, y, rd.pts) < rd.w + 4) || L.fields.some(f => x > f.x - 4 && x < f.x + f.w + 4 && y > f.y - 4 && y < f.y + f.h + 4);
    for (let i = 0; i < W * H / 90; i++) {
      const x = r() * W, y = r() * H, d = CampArt.inClearing(L, x, y), wet = CampArt.wetness(L, x, y);
      if (onRoad(x, y) || wet > -5 || (L.water.beach && y > L.water.beach) || busy(x, y, 3) || d < 0.4 || Render.kit.noise(x / 60, y / 60, 8) < (d < 1 ? [0.66, 0.52, 0.42][L.stage] : [0.45, 0.3, 0.18][L.stage])) continue;
      const s = 3 + r() * (d > 1 ? 7 : 4);
      grass.push([X(x), heightAt(x, y), Z(y), s, s, s, r() * TAU, tones[Math.floor(r() * 4)]]);
      if (d > 1.02 && r() < [0.01, 0.035, 0.09][L.stage]) { const b = 7 + r() * 8; bushes.push([X(x), heightAt(x, y) + b * 0.45, Z(y), b, b * 0.75, b, r() * TAU, greens[Math.floor(r() * 4)]]); }
    }
    for (let i = 0; i < 700; i++) {
      const x = r() * W, y = r() * H, wet = CampArt.wetness(L, x, y), rocky = L.o.place === 'Serra' || L.o.place === 'Alto de um morro';
      const bank = wet > -14 && wet < 4, outcrop = rocky && CampArt.inClearing(L, x, y) > 1.1 && Render.kit.noise(x / 150, y / 150, L.o.seed % 991 + 5) > 0.6;
      if (onRoad(x, y)) continue;
      if (!bank && !outcrop && (r() > 0.05 || wet > 0 || busy(x, y, 8))) continue;
      const s = outcrop ? 6 + r() * 20 : 1.5 + r() * (bank ? 6 : 3), v = 0.7 + r() * 0.5;
      rocks.push([X(x), heightAt(x, y) + s * 0.25, Z(y), s, s * (0.5 + r() * 0.35), s * (0.7 + r() * 0.5), r() * TAU, new T.Color(0x8d877a).multiplyScalar(v)]);
    }
    instances(blades, keep(new T.MeshLambertMaterial({ side: T.DoubleSide })), grass, false);
    instances(crownGeometry(), leafMat, bushes);
    instances(new T.DodecahedronGeometry(1, 0), mat(0xffffff, { flatShading: true }), rocks);

    /* plantações: milho, trigo e hortaliças */
    const corn = [], wheat = [], greens2 = [];
    for (const f of L.fields) for (let y = f.y + 6; y < f.y + f.h - 3; y += f.crop === 1 ? 6 : 11) for (let x = f.x + 6; x < f.x + f.w - 4; x += f.crop === 1 ? 5 : 8) {
      const s = 0.75 + r() * 0.5, px = X(x + (r() - 0.5) * 3), pz = Z(y + (r() - 0.5) * 2);
      if (f.crop === 0) corn.push([px, 7 * s, pz, 3.2 * s, 14 * s, 3.2 * s, r() * TAU, new T.Color(0x78a23a).multiplyScalar(0.8 + r() * 0.4)]);
      else if (f.crop === 1) wheat.push([px, 3.5 * s, pz, 2 * s, 7 * s, 2 * s, r() * TAU, new T.Color(0xe0bd55).multiplyScalar(0.85 + r() * 0.3)]);
      else greens2.push([px, 2.5 * s, pz, 4 * s, 3 * s, 4 * s, r() * TAU, new T.Color(r() < 0.12 ? 0xd98a2b : 0x7fae3c).multiplyScalar(0.8 + r() * 0.4)]);
    }
    instances(new T.ConeGeometry(1, 1, 5), mat(0xffffff, { flatShading: true }), corn);
    instances(new T.ConeGeometry(1, 1, 4), mat(0xffffff, { flatShading: true }), wheat);
    instances(new T.IcosahedronGeometry(1, 0), mat(0xffffff, { flatShading: true }), greens2);

    /* ---------- construções ---------- */
    const wood = () => mat(0xffffff, { map: tx.wood }), dark = () => mat(0x4c3421), stone = () => mat(0x8c867a, { flatShading: true });
    const barrel = (p, x, z) => { add(p, cyl(7, 7, 18, 14), mat(0x40606e, { roughness: 0.55 }), x, 9, z); add(p, cyl(7.4, 7.4, 2, 14), dark(), x, 13, z); add(p, cyl(7.4, 7.4, 2, 14), dark(), x, 5, z); };
    const crate = (p, x, z, s, y = 0) => { add(p, boxg(s, s * 0.8, s), wood(), x, y + s * 0.4, z); add(p, boxg(s + 1, 1.6, s + 1), dark(), x, y + s * 0.8, z); };
    const wheel = (g, x, z, radius, flat) => { add(g, cyl(radius, radius, 6, 14).rotateX(Math.PI / 2), mat(0x151417), x, flat ? radius * 0.55 : radius, z); add(g, cyl(radius * 0.45, radius * 0.45, 6.6, 10).rotateX(Math.PI / 2), mat(0x8a8d8f, { metalness: 0.7, roughness: 0.4 }), x, flat ? radius * 0.55 : radius, z); };
    /* caminhonete (ou carcaça enferrujada e tomada pelo mato) */
    const vehicle = (g, color, wreck, stage = 1) => {
      const paint = mat(color, wreck ? { map: tx.rust, roughness: 0.9 } : { roughness: 0.42, metalness: 0.45 });
      const glass = mat(wreck ? 0x0f1010 : 0x1c2a30, { roughness: 0.15, metalness: 0.55 });
      add(g, boxg(66, 11, 29), paint, 0, 13, 0);
      add(g, boxg(26, 13, 27), paint, 4, 24, 0); add(g, boxg(27, 9, 25), glass, 4, 24.5, 0); add(g, boxg(25, 2, 27.4), paint, 4, 31, 0);
      for (const z of [-13.5, 13.5]) add(g, boxg(22, 7, 2), paint, -21, 22, z);
      add(g, boxg(2, 7, 29), paint, -32, 22, 0); add(g, boxg(3, 5, 30), mat(0x2b2c2e, { metalness: 0.6 }), 34, 11, 0);
      for (const x of [-21, 21]) for (const z of [-15, 15]) wheel(g, x, z, 8.5, wreck);
      if (!wreck) { add(g, boxg(14, 8, 16), wood(), -20, 22, 0); for (const z of [-9, 9]) add(g, boxg(2, 4, 5), mat(0x332b12, { emissive: 0xffd27a, emissiveIntensity: 0.35 }), 33.6, 15, z); }
      else for (let i = 0; i < [0, 9, 26][stage]; i++) { const moss = add(g, new T.IcosahedronGeometry(3 + r() * 5, 0), mat(0x47652a, { flatShading: true }), (r() - 0.5) * 66, 6 + r() * 14, (r() < 0.5 ? -1 : 1) * (13 + r() * 6)); moss.scale.y = 0.6; }
    };
    const ART = {
      /* casa, galpão, escola, loja ou anexo: construção antiga, remendada e habitada */
      building(g, it) {
        const { w, h, tall } = it;
        const wall = mat(it.wall, { map: it.barn && it.wall < 0x990000 ? tx.logs : tx.cloth });
        add(g, boxg(w, tall, h), wall, 0, tall / 2, 0);
        add(g, boxg(w + 3, 5, h + 3), stone(), 0, 2.5, 0);
        const rise = Math.min(34, h * 0.36), metalRoof = () => mat(0xffffff, { map: tx.rust, roughness: 0.55, metalness: 0.2 }).clone();
        if (it.roof === 'flat') {
          add(g, boxg(w + 8, 4, h + 8), mat(0x9a958a, { map: tx.cloth }), 0, tall + 2, 0);
          for (const z of [-h / 2 - 3, h / 2 + 3]) add(g, boxg(w + 8, 7, 3), mat(0x8d8578), 0, tall + 6, z);
        } else {
          const skin = it.roof === 'metal' ? metalRoof() : mat(0xffffff, { map: it.roof === 'tile' ? tx.tile : tx.shingle }).clone();
          roof(g, w + 12, h + 14, tall - 1, rise, skin, wall.clone());
          const slope = Math.atan2(rise + 1, (h + 14) / 2);
          for (let i = 0; i < [0, 3, 3][L.stage]; i++) if (!it.timber && r() < 0.7) {   // remendos de chapa
            const side = r() < 0.5 ? 1 : -1, t = 0.3 + r() * 0.45;
            const patchSheet = add(g, boxg(14 + r() * 20, 0.8, 12 + r() * 12), mat([0x8f9896, 0x9a5a38, 0x4d6c7a][i], { roughness: 0.6, metalness: 0.3 }), (r() - 0.5) * w * 0.8, tall - 1 + rise * t + 1.4, side * (h + 14) / 2 * (1 - t));
            patchSheet.rotation.x = side * slope;
          }
          if (L.stage === 2 && !it.timber) for (let i = 0; i < w / 4; i++) {   // musgo no telhado antigo
            const side = r() < 0.5 ? 1 : -1, t = r() * r();
            add(g, new T.IcosahedronGeometry(2 + r() * 4, 0), mat(0x55722f, { flatShading: true }), (r() - 0.5) * w, tall - 1 + rise * t, side * (h + 14) / 2 * (1 - t)).scale.y = 0.3;
          }
          if (L.solar && it.label === 'Casa sede') {                       // poucas placas, só na casa principal
            for (let x = -w * 0.2; x < 0; x += 24) { const panel = add(g, boxg(21, 1.4, h * 0.34), mat(L.stage === 2 && r() < 0.25 ? 0x6c7076 : 0x1c2e4a, { roughness: 0.18, metalness: 0.55 }), x, tall + rise * 0.5 + 2, (h + 14) * 0.25); panel.rotation.x = slope; }
          }
        }
        const front = h / 2 + 0.7, lit = () => L.powered ? mat(0x2a2410, { emissive: 0xffc860, emissiveIntensity: 0.55 }) : mat(0x151b20, { roughness: 0.2, metalness: 0.4 });
        if (it.barn) {
          for (const s of [-1, 1]) { add(g, boxg(Math.min(26, w * 0.22), tall * 0.72, 2), mat(0x5a3b24, { map: tx.wood }), s * Math.min(14, w * 0.12), tall * 0.36, front); }
          add(g, boxg(Math.min(58, w * 0.5), 3, 3), dark(), 0, tall * 0.75, front + 1);
        } else {
          for (let x = -w / 2 + 16; x < w / 2 - 10; x += it.school ? 26 : 32) {
            if (Math.abs(x) < 13) continue;
            add(g, boxg(14, 15, 1.6), r() < 0.55 ? lit() : mat(0x151b20), x, tall * 0.56, front);
            add(g, boxg(17, 2, 3), dark(), x, tall * 0.56 - 9, front + 0.6);
            if (!it.timber && r() < [0.65, 0.25, 0.05][L.stage]) { const board = add(g, boxg(19, 3.4, 1.6), wood(), x, tall * 0.56, front + 1.6); board.rotation.z = r() - 0.5; }
          }
          add(g, boxg(14, tall * 0.66, 2.4), mat(0x6b4a2c, { map: tx.wood }), 0, tall * 0.33, front);
        }
        if (L.stage === 2 && !it.timber) for (let i = 0; i < w / 7; i++) {       // trepadeiras subindo pelas paredes
          const x = (r() < 0.5 ? -1 : 1) * (w / 2 - r() * w * 0.22);
          add(g, new T.IcosahedronGeometry(2.5 + r() * 4, 0), mat([0x47662a, 0x5a7d33][i % 2], { flatShading: true }), x, r() * r() * tall, h / 2 + 1);
        }
        if (it.timber) for (const x of [-w / 2, -w / 6, w / 6, w / 2]) add(g, boxg(3, tall, 3), dark(), x, tall / 2, h / 2 + 1);
        if (it.porch) {
          add(g, boxg(w * 0.7, 3, 22), wood(), 0, 1.5, h / 2 + 12);
          for (const x of [-w * 0.33, -w * 0.11, w * 0.11, w * 0.33]) add(g, cyl(1.8, 2, tall * 0.72, 8), wood(), x, tall * 0.36, h / 2 + 22);
          const cover = add(g, boxg(w * 0.74, 2.2, 27), metalRoof(), 0, tall * 0.75, h / 2 + 12); cover.rotation.x = 0.18;
        }
        if (it.shop) { const awning = add(g, boxg(w * 0.85, 2, 18), mat(0xffffff, { map: tx.stripes }), 0, tall * 0.8, h / 2 + 8); awning.rotation.x = 0.3; }
        if (it.chimney) { add(g, boxg(10, rise + 14, 10), mat(0x8a5542, { map: tx.cloth }), w * 0.32, tall + rise * 0.6, -h * 0.14); add(g, boxg(7, 1, 7), mat(0x120d09), w * 0.32, tall + rise * 1.1 + 8, -h * 0.14); }
        if (it.cross) { const slope = Math.atan2(rise, (h + 14) / 2); for (const [cw, cd] of [[6, 16], [18, 5]]) { const m = add(g, boxg(cw, 0.8, cd), mat(0x2f8a4a), 0, tall + rise * 0.5 + 1.6, (h + 14) * 0.25); m.rotation.x = slope; } }
        if (L.has('shelter')) for (let i = -2; i <= 2; i++) add(g, boxg(9, 5, 6), mat(0x9b8a62, { map: tx.cloth }), 22 + i * 9, 2.5, h / 2 + 5);
      },
      container(g, it) {
        const color = (it.plain ? [0x6e463a, 0x46555c, 0x585c48, 0x76664a] : [0x8a4632, 0x3f6070, 0x67704a, 0xa07a3c])[it.tone % 4], c = mat(color, { map: tx.rust, roughness: 0.65, metalness: 0.15 });
        add(g, boxg(86, 32, 36), c, 0, 16, 0);
        add(g, boxg(90, 2.5, 40), mat(color, { roughness: 0.7 }), 0, 33, 0);
        if (it.plain) { for (let x = -39; x <= 39; x += 13) add(g, boxg(2, 31, 38), mat(0x3b332c, { metalness: 0.4 }), x, 16, 0); return; }   // no muro: fechado
        add(g, boxg(13, 23, 2), mat(0x2b1d12, { map: tx.wood }), -18, 12, 18.6);
        add(g, boxg(16, 11, 2), L.powered ? mat(0x2a2410, { emissive: 0xffc860, emissiveIntensity: 0.5 }) : mat(0x151b20), 16, 19, 18.6);
        add(g, cyl(2.4, 2.4, 14, 8), dark(), 30, 40, -8);
        const awning = add(g, boxg(34, 1.4, 18), mat(0x6d6a55, { map: tx.cloth }), -18, 27, 27); awning.rotation.x = 0.25;
      },
      pool(g) {
        add(g, boxg(96, 4, 60), mat(0xc4bba6, { map: tx.cloth }), 0, 2, 0);
        const water = add(g, boxg(80, 1, 44), mat(0x2f6a74, { roughness: 0.12, metalness: 0.35 }), 0, 4.4, 0); water.castShadow = false;
        for (let i = 0; i < 14; i++) add(g, new T.CircleGeometry(1.5 + r() * 3, 8).rotateX(-Math.PI / 2), mat(0x52702f), (r() - 0.5) * 70, 5.1, (r() - 0.5) * 38);
        beam(g, [40, 12, 0], [66, 20, 8], 1.6, mat(0x50565a, { metalness: 0.5 })); add(g, boxg(12, 12, 10), mat(0x55606a, { metalness: 0.4 }), 56, 6, 10);
      },
      orchard(g) {
        for (let x = -48; x <= 48; x += 32) for (let z = -26; z <= 26; z += 26) {
          add(g, cyl(1.8, 2.4, 14, 6), mat(0x4a3524), x, 7, z);
          const crown = add(g, new T.IcosahedronGeometry(11 + r() * 3, 1), mat(0x4f7a2e, { flatShading: true }), x, 20, z); crown.scale.y = 0.75;
          for (let i = 0; i < 6; i++) add(g, new T.SphereGeometry(1.8, 6, 4), mat(0xd9822b), x + (r() - 0.5) * 18, 22 + r() * 6, z + (r() - 0.5) * 18);
        }
      },
      silo(g) {
        add(g, cyl(27, 27, 96, 20), mat(0xbfc3bd, { map: tx.rust, roughness: 0.5, metalness: 0.35 }), 0, 48, 0);
        add(g, new T.SphereGeometry(27, 20, 8, 0, TAU, 0, Math.PI / 2), mat(0x8d938f, { roughness: 0.45, metalness: 0.45 }), 0, 96, 0);
        for (let y = 6; y < 96; y += 8) beam(g, [-6, y, 28], [6, y, 28], 0.7, dark());
      },
      corral(g) {
        add(g, new T.PlaneGeometry(130, 82).rotateX(-Math.PI / 2), mat(0x8a6a48, { map: tx.cloth }), 0, 0.6, 0).castShadow = false;
        const pts = [[-65, -41], [65, -41], [65, 41], [-65, 41], [-65, -41]];
        for (let i = 0; i < 4; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; for (let k = 0; k <= 5; k++) add(g, cyl(2.2, 2.4, 20, 6), dark(), ax + (bx - ax) * k / 5, 10, az + (bz - az) * k / 5); for (const y of [8, 16]) beam(g, [ax, y, az], [bx, y, bz], 1.2, wood()); }
        for (const [x, z, color] of [[-30, -10, 0x6b4128], [8, 12, 0xd8cdb8], [34, -14, 0x3b2a1e]]) {   // gado e cavalos
          add(g, boxg(26, 13, 12), mat(color), x, 16, z); add(g, boxg(9, 9, 8), mat(color), x + 16, 23, z);
          for (const dx of [-9, 9]) for (const dz of [-4, 4]) add(g, cyl(1.6, 1.6, 11, 6), mat(color), x + dx, 5, z + dz);
        }
        add(g, boxg(34, 7, 10), wood(), -42, 4, 28);
      },
      court(g) {
        add(g, boxg(136, 1.6, 86), mat(0x7d8a86, { map: tx.cloth }), 0, 0.8, 0);
        const line = mat(0xe4e0d0);
        for (const [x, z, lw, ld] of [[0, -38, 124, 2], [0, 38, 124, 2], [-62, 0, 2, 78], [62, 0, 2, 78], [0, 0, 2, 78]]) add(g, boxg(lw, 0.6, ld), line, x, 1.9, z);
        add(g, new T.TorusGeometry(14, 1, 6, 24).rotateX(Math.PI / 2), line, 0, 2, 0);
        for (const s of [-1, 1]) { for (const z of [-12, 12]) add(g, cyl(1.4, 1.4, 22, 6), line, s * 60, 11, z); beam(g, [s * 60, 22, -12], [s * 60, 22, 12], 1.4, line); }
      },
      canopy(g) {
        for (const x of [-52, 52]) add(g, cyl(4, 4, 46, 10), mat(0xc7c2b4), x, 23, 0);
        add(g, boxg(140, 9, 74), mat(0xd6d0c0, { map: tx.cloth }), 0, 50, 0);
        add(g, boxg(142, 4, 76), mat(0xb4432f), 0, 45, 0);
        for (let i = 0; i < 9; i++) add(g, boxg(8 + r() * 16, 0.8, 8 + r() * 14), mat(0x8a5a3c), (r() - 0.5) * 110, 55, (r() - 0.5) * 55);
        for (const x of [-24, 24]) { add(g, boxg(16, 4, 30), stone(), x, 2, 14); add(g, boxg(11, 24, 8), mat(0x9d3f2c, { map: tx.rust }), x, 15, 46); }
      },
      tank(g) {
        for (const [x, z] of [[-13, -13], [13, -13], [13, 13], [-13, 13]]) beam(g, [x * 1.2, 0, z * 1.2], [x, 54, z], 2, wood());
        add(g, cyl(19, 19, 30, 18), mat(0x3f6f9a, { roughness: 0.5 }), 0, 70, 0); add(g, cyl(5, 19.5, 6, 18), mat(0x35607f), 0, 88, 0);
        beam(g, [16, 56, 0], [20, 0, 8], 1.4, mat(0x44484c, { metalness: 0.6 }));
      },
      generator(g) {
        for (const [x, z] of [[-24, -16], [24, -16], [-24, 16], [24, 16]]) add(g, cyl(2, 2, 28, 6), dark(), x, 14, z);
        const top = add(g, boxg(58, 2, 40), mat(0xffffff, { map: tx.rust, roughness: 0.55, metalness: 0.2 }), 0, 30, -8); top.rotation.x = 0.12;
        add(g, boxg(28, 17, 17), mat(0xc58a1f, { roughness: 0.5, metalness: 0.3 }), -4, 10, 8);
        add(g, cyl(8, 8, 14, 12), mat(0x2b2d30, { metalness: 0.6 }), 14, 10, 8).rotation.z = Math.PI / 2;
        add(g, cyl(2.4, 2.4, 30, 8), mat(0x26272a), -14, 30, 4);
        for (let i = 0; i < 4; i++) { const puff = add(g, new T.SphereGeometry(4 + i * 2.4, 8, 6), mat(0x8c8a84, { transparent: true, opacity: 0.34 - i * 0.06 }), -16 - i * 7, 48 + i * 8, 2); puff.castShadow = false; }
        barrel(g, 34, 10); barrel(g, 36, -6);
        add(g, cyl(9, 9, 34, 14).rotateZ(Math.PI / 2), mat(0x9d3f2c, { map: tx.rust, roughness: 0.6 }), -4, 12, -18);
        for (let i = 0; i < 3; i++) add(g, boxg(6, 11, 9), mat(0x6d7a3a), 26 - i * 9, 6, 24);
      },
      solar(g) {
        for (const x of [-15, 15]) for (const z of [0]) {
          add(g, cyl(1.6, 1.6, 12, 6), mat(0x5a5f62, { metalness: 0.6 }), x, 6, z);
          const panel = add(g, boxg(25, 1.6, 28), mat(0x1b3052, { roughness: 0.16, metalness: 0.6 }), x, 15, z); panel.rotation.x = 0.42;
          const frame = add(g, boxg(27, 1, 30), mat(0xb9bdbd, { metalness: 0.7, roughness: 0.4 }), x, 14, z); frame.rotation.x = 0.42;
        }
      },
      windmill(g) {
        for (const [x, z] of [[-14, -14], [14, -14], [14, 14], [-14, 14]]) beam(g, [x, 0, z], [x * 0.2, 120, z * 0.2], 1.4, mat(0x6d7275, { metalness: 0.6, roughness: 0.5 }));
        add(g, cyl(4, 4, 8, 8), dark(), 0, 122, 0);
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, blade = add(g, boxg(6, 22, 1), mat(0xc8ccc8, { metalness: 0.5, roughness: 0.45 }), Math.cos(a) * 16, 122 + Math.sin(a) * 16, 5); blade.rotation.z = a - Math.PI / 2; }
        add(g, boxg(2, 14, 22), mat(0x9a5a38), 0, 122, -16);
      },
      car(g, it) {
        vehicle(g, it.wreck ? it.color : [0x9a3b34, 0x4f6b58, 0x6a6248][L.stage], it.wreck, L.stage);
        if (!it.wreck && L.stage === 2) for (const z of [-15.6, 15.6]) add(g, boxg(30, 9, 1.6), wood(), -14, 15, z);   // lataria refeita com tábuas
      },
      tent(g, it) {
        const color = [0x85805a, 0x5d715f, 0x9a7049, 0x666b78][it.tone % 4], c = mat(color, { map: tx.cloth });
        roof(g, 52, 40, 0.5, 29, c, mat(color, { map: tx.cloth }).clone());
        faces([[[26.4, 0.6, -8], [26.4, 0.6, 8], [26.4, 20, 0]]], mat(0x14100b), g);
        for (const x of [-26, 26]) for (const z of [-30, 30]) beam(g, [x, 29, 0], [x * 1.35, 0, z], 0.35, mat(0xd8cda8));
        crate(g, -22, 30, 10);
      },
      cart(g) {
        add(g, boxg(42, 3, 24), wood(), 0, 13, 0);
        for (const z of [-12, 12]) add(g, boxg(42, 9, 2), wood(), 0, 19, z);
        for (const z of [-15, 15]) add(g, new T.TorusGeometry(9, 1.8, 6, 16), mat(0x3a2717), -4, 11, z);
        for (const z of [-8, 8]) beam(g, [21, 13, z], [48, 4, z], 1.3, dark());
        for (let i = 0; i < 5; i++) add(g, boxg(10, 7, 9), mat(0xb6a06a, { map: tx.cloth }), -12 + i * 6, 19, (r() - 0.5) * 12);
      },
      truck(g) {
        const paint = mat(0x6d5b3a, { roughness: 0.55, metalness: 0.3 });
        add(g, boxg(32, 28, 34), paint, 34, 23, 0); add(g, boxg(2, 11, 28), mat(0x1c2a30, { roughness: 0.2, metalness: 0.5 }), 50.5, 29, 0);
        add(g, boxg(70, 6, 36), dark(), -18, 14, 0);
        add(g, boxg(66, 24, 34), mat(0x6a7052, { map: tx.cloth }), -20, 29, 0);
        for (const x of [-40, -18, 34]) for (const z of [-18, 18]) wheel(g, x, z, 10);
        for (const z of [-10, 10]) beam(g, [52, 9, z], [62, 14, z * 1.5], 2, mat(0x3a3c3e, { metalness: 0.6 }));
      },
      moto(g) {
        for (const x of [-12, 12]) { const t = add(g, new T.TorusGeometry(6.5, 2.2, 8, 16), mat(0x17161a), x, 8, 0); t.castShadow = true; }
        beam(g, [-12, 8, 0], [0, 15, 0], 2, mat(0x8d3b2b, { metalness: 0.4 })); beam(g, [0, 15, 0], [12, 8, 0], 2, mat(0x8d3b2b, { metalness: 0.4 }));
        add(g, boxg(13, 4, 5), mat(0x1d1712), -3, 18, 0); beam(g, [12, 8, 0], [9, 23, 0], 1.2, dark()); beam(g, [9, 23, -7], [9, 23, 7], 1, dark());
      },
      tires(g) { for (const [x, z, n] of [[0, 0, 3], [14, 5, 2]]) for (let i = 0; i < n; i++) add(g, new T.TorusGeometry(6, 2.6, 8, 14).rotateX(Math.PI / 2), mat(0x1b1a1d), x, 3 + i * 5, z); },
      fire(g, it) {
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; const s = add(g, new T.DodecahedronGeometry(4 + r() * 1.6), stone(), Math.cos(a) * 14, 2.5, Math.sin(a) * 14); s.rotation.set(r() * 3, r() * 3, 0); }
        for (const a of [0.3, 1.9, 4]) beam(g, [Math.cos(a) * 11, 2, Math.sin(a) * 11], [-Math.cos(a) * 3, 9, -Math.sin(a) * 3], 2.4, mat(0x33200f));
        for (const [radius, height, color] of [[6, 17, 0xff6a14], [4, 14, 0xffa022], [2, 10, 0xffe68a]]) { const f = add(g, new T.ConeGeometry(radius, height, 9), mat(0x000000, { emissive: color, emissiveIntensity: 1.4 }), 0, height / 2 + 2, 0); f.castShadow = false; }
        const light = new T.PointLight(0xff8a30, 9000, 210, 1.8); light.position.set(0, 24, 0); g.add(light);
        for (const a of [-0.9, 1.3, 3.3]) { const x = Math.cos(a) * 40, z = Math.sin(a) * 40, dx = -Math.sin(a) * 17, dz = Math.cos(a) * 17; beam(g, [x - dx, 5, z - dz], [x + dx, 5, z + dz], 5, mat(0xd0a87e, { map: tx.logs })); }
        const pot = add(g, new T.SphereGeometry(5, 12, 8), mat(0x1d1d1f, { metalness: 0.6, roughness: 0.4 }), 9, 17, 0);
        beam(g, [-13, 0, 0], [0, 28, 0], 0.9, dark()); beam(g, [13, 0, 0], [0, 28, 0], 0.9, dark()); pot.scale.y = 0.8;
      },
      farm(g, it) {
        const { w, h } = it, leaves = [], colors = [new T.Color(0x6e9a34), new T.Color(0x86ad44), new T.Color(0x517d2b)];
        add(g, boxg(w, 2, h), mat(0x513823, { map: tx.cloth }), 0, 1, 0);
        for (let z = -h / 2 + 8; z < h / 2 - 4; z += 15) {
          const ridge = add(g, cyl(4.5, 4.5, w - 8, 8), mat(0x6a4a30, { map: tx.cloth }), 0, 1.5, z); ridge.rotation.z = Math.PI / 2;
          for (let x = -w / 2 + 9; x < w / 2 - 6; x += 9 + r() * 4) if (r() > 0.1) { const s = 0.7 + r() * 0.7; leaves.push([x, 7 + s, z, s * 6, s * 5, s * 6, r() * TAU, colors[Math.floor(r() * 3)]]); }
        }
        for (const [x, y, z, sx, sy, sz, ry, color] of leaves) {
          const m = add(g, new T.IcosahedronGeometry(1, 0), mat(color.getHex(), { flatShading: true }), x, y, z); m.scale.set(sx * 0.8, sy * 0.7, sz * 0.8); m.rotation.y = ry;
        }
        for (const z of [-h / 2 - 5, h / 2 + 5]) { for (let x = -w / 2 - 5; x <= w / 2 + 5; x += 16) add(g, cyl(1.6, 1.8, 15, 6), dark(), x, 7, z); beam(g, [-w / 2 - 5, 12, z], [w / 2 + 5, 12, z], 0.8, wood()); }
      },
      shed(g) {
        for (const [x, z] of [[-36, -22], [36, -22], [-36, 22], [36, 22]]) add(g, cyl(2.4, 2.4, 34, 8), dark(), x, 17, z);
        const top = add(g, boxg(84, 2.5, 56), mat(0xffffff, { map: tx.rust, roughness: 0.55, metalness: 0.25 }), 0, 35, -6); top.rotation.x = 0.14;
        add(g, boxg(74, 26, 2), wood(), 0, 13, -23);
        add(g, boxg(42, 3, 14), wood(), 0, 14, 24); for (const x of [-18, 18]) add(g, boxg(3, 14, 10), dark(), x, 7, 24);
        crate(g, -28, 2, 14); barrel(g, 28, 4);
        for (const x of [20, 34]) { const t = add(g, new T.TorusGeometry(7, 3, 8, 16), mat(0x17161a), x, 3, 34); t.rotation.x = Math.PI / 2; }
      },
      stall(g) {
        for (const [x, z] of [[-24, -15], [24, -15], [-24, 15], [24, 15]]) add(g, cyl(1.6, 1.6, 30, 6), dark(), x, 15, z);
        const top = add(g, boxg(58, 2, 40), mat(0xffffff, { map: tx.stripes }), 0, 31, 0); top.rotation.x = 0.18;
        add(g, boxg(46, 12, 13), wood(), 0, 6, 22);
        [0xc4563a, 0x7a9a3c, 0xd9b24a, 0x9b9b9b, 0xb56f3c].forEach((c, i) => add(g, new T.SphereGeometry(3.4, 8, 6), mat(c), -17 + i * 8.5, 14.5, 22));
      },
      smoker(g) {
        for (const x of [-23, 23]) for (const z of [-11, 11]) add(g, cyl(1.8, 2, 30, 6), dark(), x, 15, z);
        for (const z of [-11, 0, 11]) { beam(g, [-25, 28, z], [25, 28, z], 1.2, wood()); for (let x = -18; x < 19; x += 8) add(g, boxg(3, 10, 1.6), mat(0x8c4630), x, 22, z); }
        add(g, cyl(9, 11, 3, 10), mat(0x1b1512), 0, 1.5, 0);
      },
      baskets(g) {
        for (const [x, z] of [[-11, -5], [10, -9], [2, 10]]) {
          add(g, cyl(9, 7, 11, 12), mat(0xa47a46, { map: tx.wood }), x, 5.5, z);
          for (let i = 0; i < 8; i++) add(g, new T.SphereGeometry(2.6, 7, 5), mat([0x9b3b3b, 0xc98b2d, 0x6f8f3a][Math.floor(r() * 3)]), x + (r() - 0.5) * 10, 11.5 + r() * 2, z + (r() - 0.5) * 10);
        }
      },
      infirmary(g) {
        const c = mat(0xe6e0cc, { map: tx.cloth });
        add(g, boxg(60, 16, 40), c, 0, 8, 0);
        roof(g, 64, 44, 16, 17, mat(0xece7d4, { map: tx.cloth }).clone(), mat(0xd9d3bd, { map: tx.cloth }).clone());
        const green = mat(0x2f8a4a), slope = Math.atan2(17, 22);
        for (const [w, d] of [[8, 20], [22, 7]]) { const m = add(g, boxg(w, 0.8, d), green, 0, 25.4, 11); m.rotation.x = slope; }
        add(g, boxg(1.4, 14, 14), mat(0x171310), 30.4, 7, 0);
        crate(g, 36, 14, 10);
      },
      well(g) {
        for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, s = add(g, boxg(8, 15, 7), stone(), Math.cos(a) * 15, 7, Math.sin(a) * 15); s.rotation.y = -a + Math.PI / 2; }
        add(g, cyl(12, 12, 1, 20), mat(0x10262a, { roughness: 0.15, metalness: 0.4 }), 0, 8, 0);
        for (const x of [-18, 18]) add(g, cyl(2, 2, 40, 7), dark(), x, 20, 0);
        roof(g, 46, 26, 38, 10, mat(0xffffff, { map: tx.shingle }).clone(), mat(0x6b4b30).clone());
        beam(g, [-18, 30, 0], [18, 30, 0], 1.8, wood()); beam(g, [0, 30, 0], [0, 14, 6], 0.5, mat(0xc9b98e)); add(g, cyl(4, 3, 6, 10), wood(), 0, 11, 6);
      },
      rain(g) {
        for (const [x, z] of [[-28, -20], [28, -18], [22, 18], [-24, 20]]) add(g, cyl(1.6, 1.8, 28, 6), dark(), x, 14, z);
        faces([[[-28, 28, -20], [28, 28, -18], [0, 14, 0]], [[28, 28, -18], [22, 28, 18], [0, 14, 0]], [[22, 28, 18], [-24, 28, 20], [0, 14, 0]], [[-24, 28, 20], [-28, 28, -20], [0, 14, 0]]], mat(0x3b6c8c, { map: tx.cloth, roughness: 0.6 }).clone(), g);
        barrel(g, 0, 2); barrel(g, 30, 24);
      },
      tower(g) {
        for (const [x, z] of [[-20, -20], [20, -20], [20, 20], [-20, 20]]) beam(g, [x * 1.25, 0, z * 1.25], [x, 86, z], 2.6, wood());
        for (const y of [28, 56]) for (const s of [-1, 1]) { beam(g, [-23, y - 16, 23 * s], [23, y + 8, 23 * s], 1.2, dark()); beam(g, [23 * s, y - 16, -23], [23 * s, y + 8, 23], 1.2, dark()); }
        add(g, boxg(52, 4, 52), wood(), 0, 72, 0);
        for (const [x, z, w, d] of [[0, -25, 52, 3], [0, 25, 52, 3], [-25, 0, 3, 52], [25, 0, 3, 52]]) add(g, boxg(w, 3, d), dark(), x, 86, z);
        add(g, cyl(4, 5, 12, 8), mat(0x43523a), 4, 80, 4); add(g, new T.SphereGeometry(4, 10, 8), mat(0xc59a72), 4, 89, 4);
      },
      dock(g) {
        for (let x = -36; x < 38; x += 8) { const p = add(g, boxg(7, 2.4, 24 + r() * 3), wood(), x, 1, 0); p.rotation.y = (r() - 0.5) * 0.08; }
        for (const x of [-6, 16, 36]) for (const z of [-13, 13]) add(g, cyl(2.6, 2.6, 24, 8), dark(), x, -6, z);
      },
      boat(g) {
        const outline = s => new T.Shape([[26, 0], [12, -10], [-20, -9], [-20, 9], [12, 10]].map(([x, z]) => new T.Vector2(x * s, z * s)));
        const hull = add(g, new T.ExtrudeGeometry(outline(1), { depth: 8, bevelEnabled: true, bevelSize: 2, bevelThickness: 2 }).rotateX(Math.PI / 2), mat(0x72452b, { map: tx.wood }), 0, 3, 0);
        hull.castShadow = true;
        add(g, new T.ShapeGeometry(outline(0.78)).rotateX(-Math.PI / 2), mat(0x3a2616), 0, 5.6, 0);
        for (const x of [-7, 8]) add(g, boxg(4, 1.6, 16), wood(), x, 7, 0);
        beam(g, [-18, 8, 3], [16, 7, -5], 0.9, mat(0xc3a878));
      },
      netrack(g) {
        for (const x of [-30, 0, 30]) { add(g, cyl(1.6, 1.8, 34, 6), dark(), x, 17, 0); }
        beam(g, [-30, 33, 0], [30, 33, 0], 1.1, wood());
        const net = mat(0x2f4a44, { wireframe: true });
        const sheet = add(g, new T.PlaneGeometry(58, 30, 16, 9), net, 0, 18, 3); sheet.rotation.x = -0.35;
        for (let i = 0; i < 6; i++) add(g, new T.SphereGeometry(2.6, 8, 6), mat(i % 2 ? 0xd9622b : 0xe8e4d8), -25 + i * 10, 4, 10 + r() * 4);
        barrel(g, 42, 4); crate(g, -44, 8, 12);
      },
      fishrack(g) {
        for (const z of [-16, 0, 16]) { for (const x of [-30, 30]) add(g, cyl(1.6, 1.8, 26, 6), dark(), x, 13, z); beam(g, [-30, 25, z], [30, 25, z], 1, wood());
          for (let x = -25; x < 28; x += 7) { const fish = add(g, new T.SphereGeometry(3, 8, 6), mat([0xb9c4c6, 0xa9b0a8, 0xc9a070][Math.floor(r() * 3)], { metalness: 0.3, roughness: 0.45 }), x, 19, z); fish.scale.set(0.55, 1.9, 0.9); } }
        add(g, boxg(30, 9, 16), wood(), 0, 5, 34); for (let i = 0; i < 5; i++) { const fish = add(g, new T.SphereGeometry(3, 8, 6), mat(0xbcc7cb, { metalness: 0.4, roughness: 0.35 }), -10 + i * 5, 11, 34); fish.scale.set(0.7, 0.5, 2); }
      },
      buoy(g) { add(g, new T.SphereGeometry(4.5, 10, 8), mat(0xd9622b, { roughness: 0.5 }), 0, -3, 0); add(g, cyl(0.5, 0.5, 12, 5), dark(), 0, 3, 0); },
      hides(g, it) {
        for (const x of [-20, 20]) add(g, cyl(2, 2.2, 38, 7), dark(), x, 19, 0);
        for (const y of [6, 36]) beam(g, [-21, y, 0], [21, y, 0], 1.6, wood());
        const skin = new T.Shape([[-13, -12], [-6, -9], [0, -13], [7, -9], [14, -12], [10, 0], [14, 12], [5, 9], [0, 13], [-6, 9], [-14, 12], [-10, 0]].map(p => new T.Vector2(...p)));
        const m = add(g, new T.ShapeGeometry(skin), mat([0x9a6b42, 0xc4a57a, 0x6f4a30][it.tone % 3], { side: T.DoubleSide, map: tx.cloth }), 0, 21, 0); m.rotation.x = -0.45;
      },
      meatrack(g) {
        for (const x of [-26, 26]) { beam(g, [x, 0, -10], [x, 36, 0], 1.6, dark()); beam(g, [x, 0, 10], [x, 36, 0], 1.6, dark()); }
        beam(g, [-28, 36, 0], [28, 36, 0], 1.8, wood());
        for (let x = -18; x < 20; x += 12) { const meat = add(g, new T.SphereGeometry(4.5, 8, 6), mat(0x93402f), x, 24, 0); meat.scale.set(0.8, 1.9, 0.8); }
        add(g, boxg(34, 10, 16), wood(), 0, 5, 24); for (const x of [-9, 6]) add(g, boxg(9, 3, 7), mat(0x93402f), x, 11.5, 24);
      },
      kennel(g) {
        add(g, boxg(26, 18, 22), wood(), -18, 9, -8); 
        add(g, boxg(30, 3, 27), mat(0x6c4d37, { map: tx.shingle }), -18, 20, -8); add(g, boxg(9, 11, 1), mat(0x120d09), -18, 6, 3.5);
        for (const [x, z, color] of [[10, 6, 0x6b4a2c], [24, -10, 0x2e2620]]) { add(g, boxg(15, 7, 7), mat(color), x, 8, z); add(g, boxg(6, 6, 6), mat(color), x + 9, 13, z); for (const dx of [-5, 5]) for (const dz of [-2, 2]) add(g, cyl(1, 1, 6, 5), mat(color), x + dx, 3, z + dz); }
      },
      drying(g) {
        add(g, boxg(62, 4, 36), wood(), 0, 10, 0); for (const x of [-28, 28]) for (const z of [-15, 15]) add(g, cyl(1.6, 1.8, 10, 6), dark(), x, 5, z);
        for (let i = 0; i < 70; i++) add(g, new T.SphereGeometry(1.8 + r(), 6, 4), mat([0x9b3b3b, 0xc98b2d, 0x6f8f3a, 0x7a3f6d][Math.floor(r() * 4)]), (r() - 0.5) * 56, 13.5, (r() - 0.5) * 30);
      },
      hives(g) { for (const [x, z] of [[-22, -6], [0, 8], [22, -6]]) { add(g, boxg(15, 6, 13), dark(), x, 3, z); for (let i = 0; i < 3; i++) add(g, boxg(14, 6.4, 12), mat(i % 2 ? 0xd8b25a : 0xe9e0c6, { map: tx.wood }), x, 9 + i * 7, z); add(g, boxg(18, 2.5, 16), mat(0x7a5a3a), x, 30, z); } },
      scrap(g) {
        vehicle(g, 0x8a4a30, true, 0);
        for (let i = 0; i < 26; i++) { const m = add(g, boxg(5 + r() * 18, 2 + r() * 5, 4 + r() * 10), mat([0x8a5a3c, 0x73787c, 0x4d6c7a, 0xa2a6a2][Math.floor(r() * 4)], { metalness: 0.55, roughness: 0.55 }), 62 + (r() - 0.5) * 36, 2 + r() * 12, (r() - 0.5) * 36); m.rotation.set(r() * 0.6, r() * TAU, r() * 0.6); }
        for (let y = 0; y < 3; y++) for (let z = -12; z <= 12; z += 8) beam(g, [-100, 4 + y * 7, z], [-52, 4 + y * 7, z], 3.4, mat(0xe8c49a, { map: tx.logs }));
      },
      scarecrow(g) { beam(g, [0, 0, 0], [0, 34, 0], 1.6, dark()); beam(g, [-13, 24, 0], [13, 24, 0], 1.4, dark()); add(g, boxg(16, 13, 6), mat(0x8d4a3a, { map: tx.cloth }), 0, 22, 0); add(g, new T.SphereGeometry(5, 10, 8), mat(0xd8c089), 0, 34, 0); add(g, cyl(3, 9, 4, 12), mat(0xb89146), 0, 39, 0); },
      hay(g) { add(g, cyl(15, 15, 20, 16).rotateZ(Math.PI / 2), mat(0xd3ab4a, { map: tx.cloth }), 0, 14, 0); },
      crate(g) { crate(g, 0, 0, 15); if (r() < 0.4) crate(g, 2, -1, 10, 12); },
      barrel(g) { barrel(g, 0, 0); if (r() < 0.5) barrel(g, 15, 3); },
      logs(g) { for (const [z, y] of [[-7, 4], [0, 4], [7, 4], [-3.5, 10], [3.5, 10]]) beam(g, [-14, y, z], [14, y, z], 3.6, mat(0xe8c49a, { map: tx.logs })); },
      stump(g) { add(g, cyl(7, 9, 9, 12), mat(0x5a4029, { map: tx.logs }), 0, 4.5, 0); add(g, cyl(6.4, 6.4, 0.6, 12), mat(0xc29a68), 0, 9.2, 0); beam(g, [-2, 10, 0], [10, 20, 0], 1, dark()); add(g, boxg(5, 6, 2), mat(0x9a9ea2, { metalness: 0.7, roughness: 0.35 }), -1, 11, 0); },
      clothes(g) {
        for (const x of [-30, 30]) add(g, cyl(1.6, 1.8, 30, 6), dark(), x, 15, 0);
        beam(g, [-30, 28, 0], [30, 28, 0], 0.4, mat(0xd8cfae));
        for (let x = -22; x < 24; x += 15) { const cloth = add(g, boxg(11, 14, 0.8), mat([0x8d5a4a, 0xd5cbb0, 0x4f6473, 0x6d7049][Math.floor(r() * 4)], { map: tx.cloth }), x, 20.5, 0); cloth.rotation.x = (r() - 0.5) * 0.4; }
      }
    };
    for (const it of L.items) {
      const g = new T.Group();
      g.position.set(X(it.x), 0, Z(it.y));
      g.rotation.y = -it.a;
      if (it.s) g.scale.setScalar(it.s);
      ART[it.type](g, it);
      scene.add(g);
    }

    /* muro de sucata (chapas, tábuas e carcaças) ou cerca de arame */
    if (L.defense) {
      const wall = L.defense === 'wall';
      for (const [a, b] of L.edges) {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, angle = -Math.atan2(uy, ux);
        const panel = (from, size, paint) => {
          const x = a[0] + ux * (from + size / 2), y = a[1] + uy * (from + size / 2);
          if (CampArt.wetness(L, x, y) > -4) return;
          const g = new T.Group(); g.position.set(X(x), 0, Z(y)); g.rotation.y = angle; scene.add(g);
          paint(g, size);
        };
        for (let d = 0; d < len - 4;) {
          const roll = r() * [0.55, 1, 1][L.stage], size = Math.min(len - d, wall ? (L.stage === 2 ? 40 : roll < 0.14 && len - d > 88 ? 88 : 30 + r() * 22) : 34);
          if (wall && L.stage === 2) panel(d, size, (g, w) => {       // paliçada sobre alicerce de pedra
            for (let x = -w / 2; x < w / 2; x += 9) {
              add(g, boxg(9.4, 9 + r() * 3, 11), stone(), x + 4.5, 5, 0);
              const h = 28 + r() * 5;
              add(g, cyl(4.2, 4.6, h, 8), mat(0xd2a878, { map: tx.logs }), x + 4.5, 8 + h / 2, 0);
              add(g, new T.ConeGeometry(4.2, 6, 8), mat(0xb89066), x + 4.5, 11 + h, 0);
            }
            beam(g, [-w / 2, 26, 6], [w / 2, 26, 6], 1.6, dark());
          });
          else if (wall && size === 88) panel(d, size, g => ART.container(g, { tone: Math.floor(r() * 4), plain: true }));
          else if (wall && roll < 0.24 && size > 34) panel(d, size, g => { vehicle(g, L.stage ? 0x8a4a30 : 0x3d5f8a, true, L.stage); add(g, boxg(size, 8, 6), wood(), 0, 30, 0); });
          else if (wall) panel(d, size, (g, w) => {
            const metal = r() < 0.6, height = 28 + r() * 10;
            add(g, boxg(w - 1, height, 5), mat(metal ? [0xc9cdc9, 0xb58a70, 0x8fa6ae][Math.floor(r() * 3)] : 0xc19a70, { map: metal ? tx.rust : tx.wood, roughness: 0.75 }), 0, height / 2, 0);
            for (const x of [-w / 2 + 2, w / 2 - 2]) add(g, cyl(2.6, 3, height + 8, 8), dark(), x, (height + 8) / 2, 0);
            for (let x = -w / 2; x < w / 2; x += 9) beam(g, [x, height + 2, 0], [x + 5, height + 7, 0], 0.5, mat(0x55585c, { metalness: 0.7 }));
          });
          else panel(d, size, (g, w) => { add(g, cyl(2.2, 2.4, 20, 7), dark(), -w / 2, 10, 0); for (const y of [7, 12, 17]) beam(g, [-w / 2, y, 0], [w / 2, y, 0], 0.45, mat(0x7c7468, { metalness: 0.5 })); });
          d += size;
        }
        if (wall && L.stage === 0) for (let d = 12; d < len; d += 26) {   // sacos de areia da época do aperto
          const x = a[0] + ux * d, y = a[1] + uy * d, nx = (L.cx - x) / Math.hypot(L.cx - x, L.cy - y), ny = (L.cy - y) / Math.hypot(L.cx - x, L.cy - y);
          if (r() < 0.6 && CampArt.wetness(L, x, y) < -12) add(scene, boxg(15, 7, 9), mat(0x9b8a62, { map: tx.cloth }), X(x + nx * 13), 3.5, Z(y + ny * 13)).rotation.y = angle;
        }
        if (wall && L.stage === 2) {                                    // plataformas de guarda nos cantos
          const g = new T.Group(); g.position.set(X(a[0] + ux * 26), 0, Z(a[1] + uy * 26)); scene.add(g);
          for (const [x, z] of [[-12, -12], [12, -12], [12, 12], [-12, 12]]) add(g, cyl(2, 2.4, 52, 7), dark(), x, 26, z);
          add(g, boxg(32, 3, 32), wood(), 0, 44, 0);
          roof(g, 36, 36, 62, 10, mat(0xffffff, { map: tx.shingle }).clone(), mat(0x6b4b30).clone());
          for (const [x, z] of [[-12, -12], [12, -12], [12, 12], [-12, 12]]) add(g, cyl(1.2, 1.2, 20, 6), dark(), x, 54, z);
        }
      }
      const gx = L.cx - L.rx * 1.05;                              // portão: duas folhas de chapa entreabertas
      for (const s of [-1, 1]) {
        const g = new T.Group(); g.position.set(X(gx), 0, Z(L.cy + s * 36)); scene.add(g);
        add(g, cyl(5, 6, wall ? 48 : 30, 10), mat(0x6e5034, { map: tx.logs }), 0, wall ? 24 : 15, 0);
        const leaf = add(g, boxg(34, wall ? 32 : 18, 3), wall ? mat(0xb9bcb8, { map: tx.rust, roughness: 0.7 }) : wood(), -15, wall ? 17 : 10, -s * 6);
        leaf.rotation.y = -s * 0.45;
      }
    }
    /* fiação entre a fonte de energia e as construções */
    const source = L.items.find(i => i.type === 'generator' || i.type === 'solar' || i.type === 'windmill');
    if (source) for (const it of L.items.filter(i => i.type === 'building' || i.type === 'container')) {
      const mx = (source.x + it.x) / 2, my = (source.y + it.y) / 2, high = it.tall || 32;
      beam(scene, [X(source.x), 42, Z(source.y)], [X(mx), 34, Z(my)], 0.45, mat(0x14120f));
      beam(scene, [X(mx), 34, Z(my)], [X(it.x), high, Z(it.y)], 0.45, mat(0x14120f));
    }
    if (L.has('traps')) for (let i = 0; i < 9; i++) {
      const t = r() * TAU, x = L.cx + Math.cos(t) * L.rx * 1.19, y = L.cy + Math.sin(t) * L.ry * 1.21;
      if (CampArt.wetness(L, x, y) < -6) for (let k = -1; k <= 1; k++) beam(scene, [X(x) + k * 6 - 3, 0, Z(y) + 4], [X(x) + k * 6 + 4, 17, Z(y) - 4], 1.3, mat(0xb89566));
    }

    /* sol baixo de fim de tarde, vindo do noroeste */
    scene.add(new T.HemisphereLight(0xdfe4ea, 0x8b8470, 2.7));
    const sun = new T.DirectionalLight(0xfff3e0, 1.9);
    sun.position.set(-600, 720, -420);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const reach = Math.hypot(W, H) * 0.56;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 2600 });
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 1.2; sun.shadow.radius = 3;
    scene.add(sun);
    return { L, scene, made: [...made, ...Object.values(tx), paint, sun.shadow] };
  }

  function render(map) {
    const W = map.w * Render.S, H = map.h * Render.S;
    const scale = Math.min(2.5, Math.sqrt(6e6 / (W * H)));
    renderer ||= new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(Math.round(W * scale), Math.round(H * scale), false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    const { L, scene, made } = build(map);
    const D = 1500, camera = new T.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 4000);
    camera.position.set(0, D, 0); camera.up.set(0, 0, -1); camera.lookAt(0, 0, 0);
    /* projeção oblíqua: o chão fica exatamente onde o mapa marca, e o que tem altura sobe na tela */
    camera.projectionMatrix.multiply(new T.Matrix4().set(1, 0, 0, 0, 0, 1, TILT, TILT * D, 0, 0, 1, 0, 0, 0, 0, 1));
    renderer.render(scene, camera);
    const out = document.createElement('canvas');
    out.width = renderer.domElement.width; out.height = renderer.domElement.height;
    const g = out.getContext('2d');
    g.filter = 'saturate(.52) contrast(1.04)';            // cores apagadas, de fotografia
    g.drawImage(renderer.domElement, 0, 0);
    g.filter = 'none';
    const noise = Render.kit.random(3, 1, 4);
    for (let i = 0; i < out.width * out.height / 22; i++) { g.fillStyle = noise() < 0.5 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,245,.09)'; g.fillRect(noise() * out.width, noise() * out.height, 2, 2); }
    const edge = g.createRadialGradient(out.width / 2, out.height / 2, out.height * 0.35, out.width / 2, out.height / 2, out.width * 0.68);
    edge.addColorStop(0, 'rgba(8,12,6,0)'); edge.addColorStop(1, 'rgba(8,12,6,.3)');
    g.fillStyle = edge; g.fillRect(0, 0, out.width, out.height);
    for (const x of made) x.dispose?.();
    return out;
  }

  /* Desenha no mapa; devolve false se o 3D não estiver disponível. */
  function draw(ctx, map) {
    if (failed) return false;
    const key = `${map.w}x${map.h}|${JSON.stringify(map.scene)}`;
    try {
      if (last?.key !== key) last = { key, canvas: render(map) };
    } catch (e) { console.warn('3D indisponível, usando o desenho 2D.', e); failed = true; return false; }
    ctx.drawImage(last.canvas, 0, 0, map.w * Render.S, map.h * Render.S);
    return true;
  }

  return { draw };
})();
