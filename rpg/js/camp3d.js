'use strict';
/* O acampamento em 3D: mesma planta do CampArt, com volume, sol e sombras. Visto de cima, um pouco inclinado. */
window.Camp3D = (() => {
  const T = window.THREE;
  if (!T) return null;
  const TAU = Math.PI * 2, TILT = 0.55;               // quanto a altura "sobe" na tela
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
      return Render.kit.noise(x / 70, y / 70, 5) * 9 * clamp((CampArt.inClearing(L, x, y) - 0.9) * 2, 0, 1);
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
    for (let i = 0; i < W * H / 90; i++) {
      const x = r() * W, y = r() * H, d = CampArt.inClearing(L, x, y), wet = CampArt.wetness(L, x, y);
      if (wet > -5 || (L.water.beach && y > L.water.beach) || busy(x, y, 3) || d < 0.4 || Render.kit.noise(x / 60, y / 60, 8) < (d < 1 ? 0.52 : 0.3)) continue;
      const s = 3 + r() * (d > 1 ? 7 : 4);
      grass.push([X(x), heightAt(x, y), Z(y), s, s, s, r() * TAU, tones[Math.floor(r() * 4)]]);
      if (d > 1.02 && r() < 0.035) { const b = 7 + r() * 8; bushes.push([X(x), heightAt(x, y) + b * 0.45, Z(y), b, b * 0.75, b, r() * TAU, greens[Math.floor(r() * 4)]]); }
    }
    for (let i = 0; i < 700; i++) {
      const x = r() * W, y = r() * H, wet = CampArt.wetness(L, x, y), rocky = L.o.place === 'Serra' || L.o.place === 'Alto de um morro';
      const bank = wet > -14 && wet < 4, outcrop = rocky && CampArt.inClearing(L, x, y) > 1.1 && Render.kit.noise(x / 150, y / 150, L.o.seed % 991 + 5) > 0.6;
      if (!bank && !outcrop && (r() > 0.05 || wet > 0 || busy(x, y, 8))) continue;
      const s = outcrop ? 6 + r() * 20 : 1.5 + r() * (bank ? 6 : 3), v = 0.7 + r() * 0.5;
      rocks.push([X(x), heightAt(x, y) + s * 0.25, Z(y), s, s * (0.5 + r() * 0.35), s * (0.7 + r() * 0.5), r() * TAU, new T.Color(0x8d877a).multiplyScalar(v)]);
    }
    instances(blades, keep(new T.MeshLambertMaterial({ side: T.DoubleSide })), grass, false);
    instances(crownGeometry(), leafMat, bushes);
    instances(new T.DodecahedronGeometry(1, 0), mat(0xffffff, { flatShading: true }), rocks);

    /* ---------- construções ---------- */
    const wood = () => mat(0xffffff, { map: tx.wood }), dark = () => mat(0x4c3421), stone = () => mat(0x8c867a, { flatShading: true });
    const barrel = (p, x, z) => { add(p, cyl(7, 7, 18, 14), mat(0x40606e, { roughness: 0.55 }), x, 9, z); add(p, cyl(7.4, 7.4, 2, 14), dark(), x, 13, z); add(p, cyl(7.4, 7.4, 2, 14), dark(), x, 5, z); };
    const crate = (p, x, z, s, y = 0) => { add(p, boxg(s, s * 0.8, s), wood(), x, y + s * 0.4, z); add(p, boxg(s + 1, 1.6, s + 1), dark(), x, y + s * 0.8, z); };
    const ART = {
      tent(g, it) {
        const color = [0x85805a, 0x5d715f, 0x9a7049, 0x666b78, 0xa8956b][it.tone || 0], c = mat(color, { map: tx.cloth });
        const a = 27, b = 20, h = 29;
        roof(g, a * 2, b * 2, 0.5, h, c, mat(color, { map: tx.cloth }).clone());
        faces([[[a + 0.4, 0.6, -8], [a + 0.4, 0.6, 8], [a + 0.4, 20, 0]]], mat(0x14100b), g);       // porta
        beam(g, [-a - 1, h + 0.5, 0], [a + 1, h + 0.5, 0], 1.1, dark());
        for (const x of [-a, a]) for (const z of [-b - 10, b + 10]) { beam(g, [x, h, 0], [x * 1.35, 0, z], 0.35, mat(0xd8cda8)); add(g, cyl(1, 1, 5, 5), dark(), x * 1.35, 2, z); }
        crate(g, -a + 4, b + 8, 9);
      },
      cabin(g) {
        const wall = mat(0xffffff, { map: tx.logs });
        add(g, boxg(64, 30, 46), wall, 0, 15, 0);
        for (const x of [-33, 33]) for (const z of [-23, 23]) add(g, cyl(3.4, 3.4, 32, 8), dark(), x, 16, z);
        roof(g, 74, 58, 29, 22, mat(0xffffff, { map: tx.shingle }).clone(), mat(0xffffff, { map: tx.logs }).clone());
        add(g, boxg(2, 22, 13), mat(0x2a1c10), 33, 11, 0);
        for (const x of [-14, 12]) add(g, boxg(11, 11, 2), mat(0x1c2730, { roughness: 0.25, metalness: 0.3 }), x, 17, 23.5);
        add(g, boxg(9, 34, 9), stone(), -20, 40, -10);
        add(g, boxg(12, 4, 18), wood(), 40, 2, 0);
      },
      house(g, it) {
        const { w, h } = it, wall = mat(0xc9bc9d, { map: tx.cloth });
        add(g, boxg(w, 46, h), wall, 0, 23, 0);
        add(g, boxg(w + 3, 6, h + 3), stone(), 0, 3, 0);
        roof(g, w + 16, h + 18, 45, 36, mat(0xffffff, { map: tx.tile }).clone(), mat(0xc9bc9d, { map: tx.cloth }).clone());
        for (let x = -w / 2 + 22; x < w / 2 - 12; x += 34) {
          const broken = r() < 0.35;
          add(g, boxg(17, 20, 2), mat(0x151b20, { roughness: 0.2, metalness: 0.4 }), x, 26, h / 2 + 0.6);
          add(g, boxg(19, 2.4, 3), dark(), x, 37, h / 2 + 1); add(g, boxg(19, 2.4, 3), dark(), x, 15, h / 2 + 1);
          if (broken) { const plank = add(g, boxg(22, 3.4, 1.6), wood(), x, 25, h / 2 + 2.4); plank.rotation.z = r() - 0.5; }
        }
        add(g, boxg(16, 28, 3), mat(0x3a2716, { map: tx.wood }), 0, 14, h / 2 + 1);
        /* buraco no telhado, com os caibros à mostra */
        const slope = Math.atan2(36, (h + 18) / 2), hole = new T.Group();
        hole.position.set(w * 0.22, 45 + 36 * 0.5 + 0.8, (h + 18) * 0.25); hole.rotation.x = slope; g.add(hole);
        const shape = new T.Shape([[-28, -14], [-8, -20], [22, -12], [30, 6], [8, 18], [-20, 12]].map(p => new T.Vector2(...p)));
        add(hole, new T.ShapeGeometry(shape).rotateX(-Math.PI / 2), mat(0x0e0a07), 0, 0.3, 0);
        for (let x = -20; x <= 22; x += 10) add(hole, boxg(2.4, 1.6, 30), dark(), x, 1, 0);
        for (const x of [-w * 0.33, w * 0.38]) { add(g, boxg(14, 26, 14), mat(0x8a5542, { map: tx.cloth }), x, 82, -8); add(g, boxg(10, 2, 10), mat(0x120d09), x, 95.5, -8); }
        add(g, boxg(w * 0.42, 4, 24), wood(), 0, 2, h / 2 + 13);                      // varanda
        for (const x of [-w * 0.2, 0.01, w * 0.2]) if (x !== 0.01) add(g, cyl(2, 2, 34, 8), wood(), x, 17, h / 2 + 23);
        const porch = add(g, boxg(w * 0.44, 2.5, 28), mat(0xffffff, { map: tx.rust, roughness: 0.6 }), 0, 35, h / 2 + 12); porch.rotation.x = 0.16;
        barrel(g, -w * 0.3, h / 2 + 12); crate(g, w * 0.32, h / 2 + 11, 14);
      },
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
      ART[it.type](g, it);
      if (L.has('shelter') && it.type === 'tent') { const tarp = add(g, boxg(34, 1.2, 46), mat(0x2f6682, { map: tx.cloth }), -18, 33, 0); tarp.rotation.z = 0.12; for (const z of [-21, 21]) add(g, cyl(1.2, 1.4, 32, 6), dark(), -34, 16, z); }
      scene.add(g);
    }

    /* paliçada ou cerca */
    if (L.defense) {
      const rx = L.rx * 1.08, ry = L.ry * 1.1, wall = L.defense === 'wall', logs = [], tips = [];
      const steps = Math.round(Math.PI * (rx + ry) / (wall ? 4.7 : 17));
      let prev = null;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps * TAU, x = L.cx + Math.cos(t) * rx, y = L.cy + Math.sin(t) * ry;
        if (Math.abs(t - Math.PI) < 0.13 || CampArt.wetness(L, x, y) > -4 || (!wall && r() < 0.08)) { prev = null; continue; }
        const h = wall ? 26 + r() * 8 : 15 + r() * 4, s = wall ? 4.4 + r() * 1.2 : 1.9, tone = new T.Color(wall ? 0xd2a878 : 0x9a7652).multiplyScalar(0.75 + r() * 0.5);
        logs.push([X(x), h / 2, Z(y), s, h, s, r() * TAU, tone]);
        if (wall) tips.push([X(x), h + 3, Z(y), s, 6, s, r() * TAU, new T.Color(0xb08a5c).multiplyScalar(0.8 + r() * 0.35)]);
        else if (prev) for (const hy of [6, 12]) beam(scene, [X(prev[0]), hy + r() * 1.5, Z(prev[1])], [X(x), hy + r() * 1.5, Z(y)], 0.9, mat(0x80613f));
        prev = [x, y];
      }
      instances(cyl(0.92, 1, 1, 8), mat(0xffffff, { map: tx.logs }), logs);
      instances(new T.ConeGeometry(0.92, 1, 8), mat(0xffffff), tips);
      if (wall) for (const s of [-1, 1]) {
        const g = new T.Group(); g.position.set(X(L.cx - rx), 0, Z(L.cy + s * ry * 0.135)); scene.add(g);
        add(g, cyl(8, 9, 54, 10), mat(0x6e5034, { map: tx.logs }), 0, 27, 0);
        const leaf = add(g, boxg(42, 34, 4), wood(), -20, 18, s * 5); leaf.rotation.y = s * 0.5;
      }
    }
    if (L.has('traps')) for (let i = 0; i < 9; i++) {
      const t = r() * TAU, x = L.cx + Math.cos(t) * L.rx * 1.19, y = L.cy + Math.sin(t) * L.ry * 1.21;
      if (CampArt.wetness(L, x, y) < -6) for (let k = -1; k <= 1; k++) beam(scene, [X(x) + k * 6 - 3, 0, Z(y) + 4], [X(x) + k * 6 + 4, 17, Z(y) - 4], 1.3, mat(0xb89566));
    }

    /* sol baixo de fim de tarde, vindo do noroeste */
    scene.add(new T.HemisphereLight(0xd3e0f5, 0x8a7a58, 2.1));
    const sun = new T.DirectionalLight(0xffe6c0, 3.0);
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
    g.drawImage(renderer.domElement, 0, 0);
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
