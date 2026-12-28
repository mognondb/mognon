'use strict';
/* Interface: ferramentas, painéis, navegação e histórico. */
(async () => {
  const $ = id => document.getElementById(id);
  const canvas = $('canvas'), ctx = canvas.getContext('2d');

  /* Criação de elementos sem innerHTML, para textos do usuário nunca virarem HTML. */
  function el(tag, props = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k in node) node[k] = v; else node.setAttribute(k, v);
    }
    node.append(...kids.filter(Boolean));
    return node;
  }

  const TOOLS = [
    ['pan', 'Mover'], ['select', 'Selecionar'], ['brush', 'Pincel'], ['fill', 'Balde'],
    ['path', 'Traçar'], ['stamp', 'Símbolo'], ['label', 'Nome'], ['pin', 'Marcador'],
    ['erase', 'Apagar']
  ];
  const HINTS = {
    pan: 'Arraste para mover. Roda do mouse ou dois dedos para aproximar.',
    select: 'Clique em um símbolo, nome ou marcador; arraste para reposicionar.',
    brush: 'Arraste para pintar o terreno.',
    fill: 'Clique para preencher uma área do mesmo terreno.',
    path: 'Arraste para desenhar traços. Para uma zona, contorne a área.',
    stamp: 'Clique para colocar o símbolo.',
    label: 'Clique onde o nome deve aparecer.',
    pin: 'Marcadores guardam anotações e podem abrir outro mapa.',
    erase: 'Clique em um símbolo, nome, marcador ou traço para removê-lo.'
  };

  let db = await Store.load() || { worlds: [] };
  let world = db.worlds.find(w => w.id === db.current) || db.worlds[0];
  let map = null;
  const ui = { tool: 'pan', terrain: { global: 'g', local: 'c' }, brush: 1, path: 'river', stamp: 'ring', grid: false, selected: null, faction: null, baseFor: null };
  const view = { x: 0, y: 0, z: 1 };
  const history = new Map();          // id do mapa -> { undo: [], redo: [] }

  /* ---------- persistência e histórico ---------- */
  let saveTimer, saveFailed = false;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 300);
  }
  async function flush() {
    clearTimeout(saveTimer);
    if (!world) return;
    db.current = world.id;
    world.currentMap = map?.id;
    saveFailed = !await Store.save(db);
    if (saveFailed) status('Não foi possível salvar no navegador. Use "Salvar cópia".');
  }
  const snapshot = () => JSON.stringify({ cells: map.cells, objects: map.objects, paths: map.paths, apoc: map.apoc });
  const stacks = () => history.get(map.id) || history.set(map.id, { undo: [], redo: [] }).get(map.id);
  function commit(before) {
    if (before === snapshot()) return;
    const h = stacks();
    h.undo.push(before); if (h.undo.length > 60) h.undo.shift();
    h.redo = [];
    persist(); buttons(); panel();
  }
  function change(fn) { const before = snapshot(); fn(); commit(before); draw(); }
  function travel(from, to) {
    if (!map) return;
    const h = stacks();
    if (!h[from].length) return;
    h[to].push(snapshot());
    Object.assign(map, JSON.parse(h[from].pop()));
    persist(); buttons(); panel(); draw();
  }

  /* ---------- vista ---------- */
  let queued = false;
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const dpr = devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!map) return;
      ctx.setTransform(dpr * view.z, 0, 0, dpr * view.z, dpr * view.x, dpr * view.y);
      Render.draw(ctx, map, { grid: ui.grid, selected: ui.selected, draft: drag?.mode === 'brush', live: drag?.path?.id, factions: world.factions });
      if (hover && ui.tool === 'brush') {
        const radius = (ui.brush - 1) * Render.S + Render.S / 2;
        for (const [color, width] of [['#fff', 3], ['#3a2a1c', 1]]) {
          ctx.strokeStyle = color; ctx.lineWidth = width / view.z;
          ctx.beginPath(); ctx.arc(...hover, radius, 0, 7); ctx.stroke();
        }
      }
    });
  }
  function fit() {
    if (!map) return;
    const [w, h] = Render.size(map);
    view.z = Math.min(canvas.clientWidth / w, canvas.clientHeight / h) * 0.95 || 1;
    view.x = (canvas.clientWidth - w * view.z) / 2;
    view.y = (canvas.clientHeight - h * view.z) / 2;
    draw();
  }
  function zoomAt(sx, sy, factor) {
    const z = Math.min(6, Math.max(0.1, view.z * factor)), k = z / view.z;
    view.x = sx - (sx - view.x) * k; view.y = sy - (sy - view.y) * k; view.z = z;
    draw();
  }

  /* ---------- painéis ---------- */
  function status(msg) { $('status').textContent = msg || ''; }
  function buttons() {
    const h = map && history.get(map.id);
    $('undo').disabled = !h?.undo.length;
    $('redo').disabled = !h?.redo.length;
    $('png').disabled = !map;
  }
  function header() {
    $('scenarioBtn').hidden = $('campBtn').hidden = world.setting !== 'apocalipse';
    $('cityNew').hidden = world.setting === 'fantasia';
    $('worldSel').replaceChildren(...db.worlds.map(w => el('option', { value: w.id, textContent: w.name, selected: w === world })));
  }
  function mapList() {
    $('mapList').replaceChildren(...world.maps.map(m => el('li', {}, el('button', {
      className: m === map ? 'on' : '', onclick: () => open(m.id), title: m.name
    }, el('span', { className: 'tag', textContent: { global: '⬢', local: '▦', city: '☢', sat: '🛰' }[m.type] }), m.name))));
  }
  function toolbar() {
    const usable = TOOLS.filter(([id]) => (map?.type !== 'city' && map?.type !== 'sat' && !map?.scene) || (id !== 'brush' && id !== 'fill'));
    if (!usable.some(([id]) => id === ui.tool)) ui.tool = 'pan';
    if (map && !pathTypes().includes(ui.path)) ui.path = pathTypes()[0];
    $('tools').replaceChildren(...usable.map(([id, name]) => el('button', {
      textContent: name, className: ui.tool === id ? 'on' : '', onclick: () => setTool(id)
    })));
    const box = $('options');
    box.replaceChildren();
    if (!map) return;
    const choice = (label, on, pick, icon) => el('button', { className: on ? 'on' : '', onclick: () => { pick(); toolbar(); } }, icon, label);
    if (ui.tool === 'brush' || ui.tool === 'fill') {
      box.append(el('h2', { textContent: 'Terreno' }), el('div', { className: 'palette' },
        ...Object.entries(TERRAIN[map.type]).map(([k, [name, color]]) => choice(name, ui.terrain[map.type] === k,
          () => { ui.terrain[map.type] = k; }, el('span', { className: 'swatch', style: `background:${color}` })))));
      if (ui.tool === 'brush') box.append(el('h2', { textContent: 'Tamanho do pincel' }), el('input', {
        type: 'range', min: 1, max: 6, value: ui.brush, ariaLabel: 'Tamanho do pincel',
        oninput: e => { ui.brush = +e.target.value; }
      }));
    } else if (ui.tool === 'path') {
      box.append(el('h2', { textContent: 'Tipo de traço' }), el('div', { className: 'palette' },
        ...pathTypes().map(k => choice(PATHS[k].name, ui.path === k,
          () => { ui.path = k; }, el('span', { className: 'swatch', style: `background:${PATHS[k].color}` })))));
      if (ui.path === 'territory') box.append(el('h2', { textContent: 'De quem' }), ...(world.factions.length
        ? [el('div', { className: 'palette' }, ...world.factions.map(f => choice(f.name, territoryOwner() === f.id,
          () => { ui.faction = f.id; panel(); }, el('span', { className: 'swatch', style: `background:${f.color}` }))))]
        : [el('p', { className: 'hint', textContent: 'Crie uma facção no painel da direita.' })]));
    } else if (ui.tool === 'stamp') {
      box.append(el('h2', { textContent: 'Símbolo' }), el('div', { className: 'palette' },
        ...Object.entries(STAMPS).map(([k, name]) => {
          const c = el('canvas', { width: 48, height: 48 });
          Render.stamp(c.getContext('2d'), k, 24, 24, 1.5);
          return choice(name, ui.stamp === k, () => { ui.stamp = k; }, c);
        })));
    }
    box.append(el('p', { className: 'hint', textContent: HINTS[ui.tool] }));
  }
  const pathTypes = () => Object.keys(PATHS).filter(k => k === 'territory' || (map?.type === 'city' || map?.type === 'sat' ? PATHS[k].city : !PATHS[k].city))
    .sort((a, b) => (a === 'territory') - (b === 'territory'));
  const territoryOwner = () => world.factions.some(f => f.id === ui.faction) ? ui.faction : world.factions[0]?.id;
  function setTool(id) { ui.tool = id; ui.baseFor = null; toolbar(); }

  function field(label, input) { return el('label', {}, label, input); }

  /* Painel da direita: item selecionado ou informações do mapa. */
  function panel() {
    const box = $('right');
    box.replaceChildren();
    const context = {
      el, field, box, world, map, current: world.factions.find(f => f.id === ui.faction),
      open: id => { ui.faction = id; ui.selected = null; panel(); toolbar(); draw(); },
      save: persist, redraw: draw, remove: removeFaction,
      drawTerritory: id => {
        ui.faction = id; ui.path = 'territory'; setTool('path');
        status('Arraste contornando a área da facção.');
      },
      placeBase: id => { setTool('pin'); ui.baseFor = id; status('Clique no local da sede.'); }
    };
    const o = map?.objects.find(i => i.id === ui.selected);
    if (!o && context.current) return Factions.sheet(context);
    if (!map) return Factions.list(context);
    /* Uma edição de texto conta como um único passo no histórico. */
    const bind = (input, apply) => {
      let before;
      input.addEventListener('focus', () => { before = snapshot(); });
      input.addEventListener('input', () => { before ??= snapshot(); delete o.gen; apply(input.value); persist(); draw(); });
      input.addEventListener('change', () => { if (before) commit(before); before = undefined; });
      return input;
    };
    if (o) {
      const form = el('div', { className: 'form' });
      form.append(el('h2', { textContent: { pin: 'Marcador', label: 'Nome', stamp: 'Símbolo' }[o.kind] }));
      if (o.kind !== 'stamp') form.append(field('Texto', bind(el('input', { value: o.text || '', maxLength: 80 }), v => { o.text = v; })));
      if (o.kind === 'label') form.append(field('Tamanho', bind(el('input', { type: 'range', min: 12, max: 64, value: o.px || 24 }), v => { o.px = +v; })));
      if (o.kind === 'stamp') form.append(field('Tamanho', bind(el('input', { type: 'range', min: 0.6, max: 4, step: 0.1, value: o.scale || 1 }), v => { o.scale = +v; })));
      if (o.kind === 'pin') {
        form.append(field('Anotações (história, NPCs, segredos…)', bind(el('textarea', { value: o.notes || '' }), v => { o.notes = v; })));
        const others = world.maps.filter(m => m !== map);
        const sel = el('select', {}, el('option', { value: '', textContent: 'Nenhum' }),
          ...others.map(m => el('option', { value: m.id, textContent: m.name, selected: m.id === o.link })));
        sel.onchange = () => change(() => { o.link = sel.value || undefined; delete o.gen; });
        const icon = el('select', {}, el('option', { value: '', textContent: 'Alfinete' }),
          ...Object.entries(STAMPS).map(([k, n]) => el('option', { value: k, textContent: n, selected: k === o.icon })));
        icon.onchange = () => change(() => { o.icon = icon.value || undefined; delete o.gen; });
        form.append(field('Aparência no mapa', icon));
        form.append(field('Mapa ligado', sel));
        if (others.some(m => m.id === o.link)) form.append(el('button', { textContent: 'Abrir mapa ligado →', onclick: () => open(o.link) }));
        else form.append(el('button', { textContent: '+ Criar mapa local daqui', onclick: () => mapDialog(o) }));
      }
      form.append(el('button', { className: 'danger', textContent: 'Excluir', onclick: () => remove(o) }));
      box.append(form);
      return;
    }
    box.append(el('h2', { textContent: 'Este mapa' }));
    const name = el('input', { value: map.name, maxLength: 60, ariaLabel: 'Nome do mapa' });
    name.onchange = () => { map.name = name.value.trim() || map.name; name.value = map.name; mapList(); persist(); };
    if (map.type === 'city') {
      box.append(el('div', { className: 'form' }, name, ...cityControls(),
        el('button', { textContent: map.src.endsWith('30anos.jpg') ? 'Ver a ilha de hoje' : 'Ver 30 anos depois', onclick: () => {
          map.src = map.src.endsWith('30anos.jpg') ? 'mapas/floripa-satelite.jpg' : 'mapas/floripa-30anos.jpg';
          persist(); panel(); draw();
        } }),
        el('button', { className: 'danger', textContent: 'Excluir mapa', onclick: deleteMap })));
      Factions.list(context);
      placeList(box);
      return;
    }
    if (map.type === 'sat') {
      box.append(el('div', { className: 'form' }, name,
        el('p', { className: 'hint', textContent: 'Foto de satélite. Use Marcador, Nome, Símbolo e Traçar para anotar por cima.' }),
        el('button', { className: 'danger', textContent: 'Excluir mapa', onclick: deleteMap })));
      Factions.list(context);
      placeList(box);
      return;
    }
    const gridToggle = el('button', { textContent: ui.grid ? 'Ocultar grade' : 'Mostrar grade', onclick: () => { ui.grid = !ui.grid; panel(); draw(); } });
    const kinds = map.scene ? [] : map.type === 'global' ? [['world', 'Gerar mundo…']] : [['dungeon', 'Gerar masmorra'], ['village', 'Gerar vila']];
    box.append(el('div', { className: 'form' }, name,
      el('p', { className: 'hint', textContent: `${map.scene ? 'Acampamento' : map.type === 'global' ? 'Global (hexágonos)' : 'Local (quadrados)'} · ${map.w} × ${map.h}` }),
      map.scene ? null : gridToggle,
      ...kinds.map(([k, label]) => el('button', {
        textContent: label,
        onclick: () => {
          if (k === 'world') return worldGenerator();
          change(() => Generate[k](map, Math.floor(Math.random() * 1e9))); status('Mapa gerado. Use ↶ para voltar ao anterior.');
        }
      })),
      el('button', { className: 'danger', textContent: 'Excluir mapa', onclick: deleteMap })));
    Factions.list(context);
    placeList(box);
  }
  function removeFaction(f) {
    confirmDialog('Excluir facção?', `"${f.name}", seus territórios e sedes serão removidos.`, () => {
      world.factions = world.factions.filter(x => x !== f);
      world.factions.forEach(x => delete x.relations[f.id]);
      for (const m of world.maps) {
        m.paths = m.paths.filter(p => p.faction !== f.id);
        m.objects.forEach(o => { if (o.faction === f.id) delete o.faction; });
        history.delete(m.id);
      }
      ui.faction = null;
      persist(); buttons(); toolbar(); panel(); draw();
    });
  }
  function cityControls() {
    const a = map.apoc;
    const slider = (label, key, max) => {
      const out = el('b', { textContent: a[key] });
      const input = el('input', { type: 'range', min: 0, max, value: a[key], ariaLabel: label });
      input.oninput = () => { out.textContent = input.value; };
      input.onchange = () => change(() => { map.apoc = { ...a, [key]: +input.value }; });
      return el('label', {}, el('span', {}, `${label}: `, out), input);
    };
    return [
      el('h2', { textContent: 'Fim do mundo' }),
      slider('Anos depois', 'years', 100), slider('Destruição', 'ruin', 100),
      slider('Vegetação', 'green', 100), slider('Alagamento', 'flood', 100),
      el('button', { textContent: a.names ? 'Ocultar nomes das ruas' : 'Mostrar nomes das ruas', onclick: () => change(() => { map.apoc = { ...a, names: !a.names }; }) }),
      el('button', { textContent: 'Sortear outros estragos', onclick: () => change(() => { map.apoc = { ...a, seed: Math.floor(Math.random() * 1e9) }; }) })
    ];
  }
  function placeList(box) {
    const pins = map.objects.filter(i => i.kind === 'pin');
    box.append(el('h2', { textContent: 'Lugares marcados' }));
    if (!pins.length) box.append(el('p', { className: 'hint', textContent: 'Use a ferramenta Marcador para registrar cidades, masmorras e segredos.' }));
    box.append(el('ul', { className: 'pins' }, ...pins.map(p => el('li', {}, el('button', {
      textContent: p.text || 'Sem nome',
      onclick: () => {
        ui.selected = p.id;
        view.x = canvas.clientWidth / 2 - p.x * view.z; view.y = canvas.clientHeight / 2 - p.y * view.z;
        panel(); draw();
      }
    })))));
  }

  /* Muda o acampamento desenhado e acrescenta ou tira só os nomes afetados. */
  function changeScene(m, change) {
    const texts = () => new Set(CampArt.labels(m).map(l => l.text));
    const before = texts();
    Object.assign(m.scene, change);
    const after = texts();
    m.objects = m.objects.filter(o => !(o.kind === 'label' && before.has(o.text) && !after.has(o.text)));
    for (const l of CampArt.labels(m)) if (!before.has(l.text)) m.objects.push({ id: Store.uid(), kind: 'label', px: 26, ...l });
    history.delete(m.id);
  }
  function open(id) {
    map = world.maps.find(m => m.id === id) || world.maps[0] || null;
    const years = world.scenario?.years;                       // o acampamento envelhece junto com o cenário
    if (map?.scene && years != null && map.scene.years !== years) changeScene(map, { years });
    ui.selected = null; ui.baseFor = null;
    mapList(); toolbar(); panel(); buttons(); status(''); fit(); persist();
  }
  function openWorld(w) {
    Home.hide();
    world = w; world.factions ||= []; ui.faction = null; header(); open(w.currentMap);
    if (!map) status('Esta campanha ainda não tem mapas. Use "+ Novo mapa" ou "Cidade real".');
  }

  /* ---------- mapa de satélite ---------- */
  function openSatellite() {
    let w = db.worlds.find(x => x.maps.some(m => m.type === 'sat'));
    if (!w) {
      w = world || Store.newWorld('Florianópolis');
      if (!db.worlds.includes(w)) db.worlds.push(w);
      const m = Store.newMap('Florianópolis (satélite)', 'global', 1, 1);
      Object.assign(m, { type: 'sat', w: 3496, h: 6706, cells: '', src: 'mapas/floripa-satelite.jpg' });
      w.maps.push(m);
    }
    const sat = w.maps.find(m => m.type === 'sat');
    if (!sat.seeded) {                                     // a comunidade dos protagonistas, uma vez só
      sat.seeded = true;
      sat.objects.push(
        { id: Store.uid(), kind: 'pin', x: 782, y: 6210, text: 'A Comuna', notes: 'A comunidade dos protagonistas. Cerca de 20 pessoas em volta de um antigo restaurante de praia e das casas de pescador. Só se chega por trilha no mato ou pelo mar.' },
        { id: Store.uid(), kind: 'pin', x: 802, y: 5991, text: 'Caieira da Barra do Sul', notes: 'Vizinhos com quem se troca. A estrada acaba aqui e começa a trilha.' });
      sat.paths.push({ id: Store.uid(), type: 'route', pts: [[802, 5991], [808, 6024], [797, 6064], [792, 6111], [788, 6151], [782, 6191], [782, 6210]] });
    }
    for (const o of sat.objects) if (o.kind === 'pin' && o.text === 'Naufragados') o.text = 'A Comuna';   // nome novo
    if (!sat.sea) { sat.sea = true; sat.src = 'mapas/floripa-30anos.jpg'; }     // o mar subiu
    if (!sat.options) {                                   // lugares possíveis para A Comuna
      sat.options = true;
      /* o ponto no litoral foi descartado */
      sat.objects = sat.objects.filter(o => !(o.kind === 'pin' && o.text === 'A Comuna' && o.x === 782 && o.y === 6210));
      sat.paths = sat.paths.filter(q => !(q.type === 'route' && q.pts.at(-1)?.[0] === 782 && q.pts.at(-1)?.[1] === 6210));
      sat.objects.push(
        { id: Store.uid(), kind: 'pin', x: 2018, y: 1804, text: '1 · Vale do norte', notes: 'Cerca de 40 m de altura. Bem plano, longe de construções. A água do mar alto chega a 700 m.' },
        { id: Store.uid(), kind: 'pin', x: 1562, y: 2188, text: '2 · Morros de Ratones', notes: 'Cerca de 200 m. Escondido e longe do mar, mas com pouco terreno plano.' },
        { id: Store.uid(), kind: 'pin', x: 1490, y: 3676, text: '3 · Maciço da Costeira', notes: 'Cerca de 190 m. O mais longe de construções. Cidade em ruínas dos dois lados do morro.' },
        { id: Store.uid(), kind: 'pin', x: 962, y: 5140, text: '4 · Sertão do Peri', notes: 'Cerca de 120 m. O mais plano, bom para plantar. Há construções antigas e estrada perto.' });
    }
    if (!sat.costa) {
      sat.costa = true;
      sat.objects.push({ id: Store.uid(), kind: 'pin', x: 1964, y: 2406, text: 'A Comuna (Costa da Lagoa)', notes: 'Margem oeste da Lagoa da Conceição, ao pé do morro. Casas na encosta, canoas escondidas na beira. Peixe, siri e camarão na lagoa; água doce nos riachos do morro. Sem estrada: só trilha ou barco.' });
    }
    if (!sat.chosen) {                                      // lugar escolhido: Praia do Saquinho
      sat.chosen = true;
      const velhos = ['782,6210', '2018,1804', '1562,2188', '1490,3676', '962,5140', '1964,2406'];
      sat.objects = sat.objects.filter(o => !(o.kind === 'pin' && velhos.includes(`${o.x},${o.y}`)));
      sat.paths = sat.paths.filter(q => !(q.type === 'route' && q.pts.at(-1)?.join() === '782,6210'));
      sat.objects = sat.objects.filter(o => !(o.kind === 'pin' && o.text === 'Caieira da Barra do Sul' && o.y > 5500));
      sat.objects.push({ id: Store.uid(), kind: 'pin', x: 2190, y: 2078, text: 'A Comuna', notes: 'Praia do Saquinho, na Costa da Lagoa, ao pé do morro, junto à ruína do Castelinho. Sem estrada: só barco ou trilha. Com o mar alto, a praia e o trapiche somem e as casas sobem a encosta. Lagoa salgada para peixe; água doce do morro.' });
    }
    w.currentMap = w.maps.find(m => m.type === 'sat').id;
    openWorld(w);
  }

  /* ---------- tela inicial e cenário ---------- */
  const goHome = () => Home.show({ worlds: db.worlds, onOpen: openWorld, onChoose: newCampaign, onSatellite: openSatellite });
  const stateOf = s => ({ years: s.years, ruin: s.ruin, green: s.green, flood: s.flood });

  function newCampaign(setting) {
    if (setting === 'fantasia') {
      const w = { ...Store.newWorld('Novo mundo'), setting };
      const g = Store.newMap('Mapa do mundo', 'global', 48, 34);
      Generate.world(g, Math.floor(Math.random() * 1e9));
      w.maps.push(g);
      db.worlds.push(w);
      return openWorld(w);
    }
    Home.form({
      onCancel: goHome,
      onSave: async ({ name, scenario, location }) => {
        const w = { ...Store.newWorld(name), setting, scenario, desc: scenario.premise };
        db.worlds.push(w);
        openWorld(w);
        if (location === 'floripa') {
          status('Carregando Florianópolis…');
          try { addCity(await readyCity()); } catch { status('Não foi possível carregar a cidade pronta.'); }
        } else if (location === 'city') cityDialog();
      }
    });
  }
  /* ---------- acampamento ---------- */
  function showCamp() {
    const campMap = c => world.maps.find(m => m.id === c.mapId);
    /* cria o mapa conforme as respostas; ao refazer, mantém o que o mestre marcou */
    function makeMap(c) {
      const [w, h] = (Camp.SIZES[c.size] || Camp.SIZES.medium).map;
      let m = campMap(c);
      const structures = Object.values(Camp.STRUCTURES).map(s => s.name);
      const kept = m ? m.objects.filter(o => o.kind === 'pin' && !structures.includes(o.text)) : [];
      if (!m) { m = Store.newMap('', 'local', w, h); c.mapId = m.id; world.maps.push(m); }
      Object.assign(m, { name: `Acampamento: ${c.name}`, w, h });
      Generate.camp(m, Math.floor(Math.random() * 1e9), { ...c, people: c.people.length, years: world.scenario?.years });
      m.objects.push(...kept);
      history.delete(m.id);
      mapList();
    }
    Camp.show({
      el, world, save: persist, makeMap,
      close: () => { Home.hide(); if (!map) open(world.camp?.mapId); else { mapList(); panel(); draw(); } },
      openMap: c => {
        if (campMap(c)?.scene?.v !== 2) makeMap(c);
        Home.hide(); open(c.mapId);
      },
      /* a estrutura construída aparece no mapa, em volta da fogueira */
      addToMap: (c, structure) => {
        const m = campMap(c);
        if (!m) return;
        if (m.scene) changeScene(m, { built: [...c.built] });
      }
    });
  }

  function editScenario() {
    const before = stateOf(world.scenario);
    Home.form({
      name: world.name, scenario: world.scenario, editing: true,
      onCancel: () => { Home.hide(); draw(); },
      onSave: ({ name, scenario }) => {
        world.name = name; world.scenario = scenario; world.desc = scenario.premise;
        /* só o que mudou na ficha é reaplicado aos mapas de cidade */
        const changed = Object.fromEntries(Object.entries(stateOf(scenario)).filter(([k, v]) => v !== before[k]));
        if (Object.keys(changed).length) for (const m of world.maps) if (m.type === 'city') { m.apoc = { ...m.apoc, ...changed }; history.delete(m.id); }
        openWorld(world);
        status('Cenário salvo.');
      }
    });
  }

  function remove(o) {
    change(() => {
      map.objects = map.objects.filter(i => i !== o);
      if (ui.selected === o.id) ui.selected = null;
    });
    panel();
  }

  /* ---------- cidade real ---------- */
  async function readyCity() {
    if (!window.ATLAS_CITY) await new Promise((onload, onerror) => document.head.append(el('script', { src: 'data/florianopolis.js', onload, onerror })));
    const city = structuredClone(window.ATLAS_CITY);
    city.id = Store.uid();
    city.objects.forEach(o => { o.id = Store.uid(); });
    return city;
  }
  function addCity(city) {
    if (world.scenario) city.apoc = { ...city.apoc, ...stateOf(world.scenario) };
    world.maps.push(city);
    open(city.id);
    status('Cidade criada. Ajuste o estrago no painel à direita.');
  }
  function cityDialog() {
    const online = !window.claude?.use;           // dentro do artefato a página não acessa outros sites
    const place = el('input', { placeholder: 'Ex.: Praça XV, Florianópolis  ou  -27.597, -48.549', maxLength: 120 });
    const radius = el('select', {}, ...[[500, '1 km × 1 km'], [800, '1,6 km × 1,6 km'], [1200, '2,4 km × 2,4 km']]
      .map(([v, n]) => el('option', { value: v, textContent: n, selected: v === 800 })));
    const file = el('input', { type: 'file', accept: '.json,.geojson,application/json' });
    const note = el('p', { className: 'hint', role: 'status' });
    const d = $('dialog');
    const create = el('button', { type: 'submit', className: 'on', textContent: 'Criar' });
    const form = el('form', { className: 'form' }, el('h3', { textContent: 'Cidade real em ruínas' }),
      online ? field('Lugar ou coordenadas', place) : el('p', { className: 'hint', textContent: 'Nesta prévia a página não consegue baixar mapas. Envie um arquivo exportado do OpenStreetMap (overpass-turbo.eu).' }),
      online ? field('Área', radius) : null,
      field(online ? 'Ou um arquivo do OpenStreetMap (JSON ou GeoJSON)' : 'Arquivo (JSON ou GeoJSON)', file),
      note, el('div', { className: 'row' }, el('button', { type: 'button', textContent: 'Cancelar', onclick: () => d.close() }), create));
    form.onsubmit = async e => {
      e.preventDefault();
      create.disabled = true;
      try {
        const f = file.files[0], query = place.value.trim();
        if (f) addCity(City.build(JSON.parse(await f.text()), f.name.replace(/\.\w+$/, '')));
        else if (online && query) {
          note.textContent = 'Baixando o mapa… pode levar um minuto.';
          const [lat, lon] = await City.locate(query), r = +radius.value;
          const dy = r / 110540, dx = r / (111320 * Math.cos(lat * Math.PI / 180));
          addCity(City.build(await City.download(lat, lon, r), query, [lat - dy, lon - dx, lat + dy, lon + dx]));
        } else { note.textContent = 'Escolha um lugar ou um arquivo.'; create.disabled = false; return; }
        d.close();
      } catch (err) {
        note.textContent = err instanceof SyntaxError ? 'O arquivo não é um JSON válido.' : `Não deu certo: ${err.message}`;
        create.disabled = false;
      }
    };
    /* cidade já incluída no app, para começar sem baixar nada */
    const ready = el('button', { type: 'button', textContent: 'Usar Florianópolis (Centro e pontes), pronta' });
    ready.onclick = async () => {
      ready.disabled = true;
      try { const city = await readyCity(); d.close(); addCity(city); }
      catch { note.textContent = 'Não foi possível carregar a cidade pronta.'; ready.disabled = false; }
    };
    form.querySelector('h3').after(ready);
    d.replaceChildren(form);
    d.showModal();
  }

  /* ---------- gerador de mundos ---------- */
  let lastOptions = {};
  function worldGenerator() {
    const target = map, o = { ...Generate.DEFAULTS, ...lastOptions };
    let seed = Math.floor(Math.random() * 1e9), draftMap, timer;
    const d = $('dialog'), preview = el('canvas', { className: 'preview' });
    const render = () => {
      draftMap = { ...target, paths: [...target.paths], objects: [...target.objects] };
      Generate.world(draftMap, seed, o);
      const [w, h] = Render.size(draftMap), k = 900 / w;
      preview.width = 900; preview.height = Math.round(h * k);
      const g = preview.getContext('2d');
      g.scale(k, k);
      Render.full(g, draftMap, {});
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(render, 150); };
    const select = (label, key, options) => {
      const s = el('select', {}, ...options.map(([v, n]) => el('option', { value: v, textContent: n, selected: o[key] === v })));
      s.onchange = () => { o[key] = s.value; later(); };
      return field(label, s);
    };
    const slider = (label, key, min, max) => {
      const out = el('b', { textContent: o[key] });
      const s = el('input', { type: 'range', min, max, value: o[key], ariaLabel: label });
      s.oninput = () => { o[key] = +s.value; out.textContent = s.value; later(); };
      return el('label', {}, el('span', {}, `${label}: `, out), s);
    };
    const places = el('input', { type: 'checkbox', checked: o.places });
    places.onchange = () => { o.places = places.checked; later(); };
    const controls = el('div', { className: 'controls' },
      select('Formato', 'shape', [['continents', 'Continentes'], ['pangea', 'Supercontinente'], ['two', 'Dois continentes'], ['islands', 'Arquipélago'], ['inland', 'Mar interior'], ['coast', 'Litoral']]),
      select('Clima', 'climate', [['temperate', 'Temperado'], ['cold', 'Gelado'], ['hot', 'Quente'], ['varied', 'Dos polos ao equador']]),
      slider('Terra (%)', 'land', 10, 80), slider('Montanhas', 'relief', 0, 100),
      slider('Umidade', 'moisture', 0, 100), slider('Rios', 'rivers', 0, 25),
      el('label', { className: 'check' }, places, 'Cidades e nomes'));
    const close = () => { clearTimeout(timer); d.close(); };
    d.className = 'large';
    d.onclose = () => { d.className = ''; d.onclose = null; };
    d.replaceChildren(el('div', { className: 'form' }, el('h3', { textContent: 'Gerar mundo' }), preview, controls,
      el('p', { className: 'hint', textContent: 'O que você criou à mão é mantido; o terreno e o que foi gerado antes são substituídos.' }),
      el('div', { className: 'row' },
        el('button', { textContent: 'Sortear outro', onclick: () => { seed = Math.floor(Math.random() * 1e9); render(); } }),
        el('button', { textContent: 'Cancelar', onclick: close }),
        el('button', { className: 'on', textContent: 'Usar este mapa', onclick: () => {
          clearTimeout(timer); render(); close(); lastOptions = o;
          change(() => { target.cells = draftMap.cells; target.paths = draftMap.paths; target.objects = draftMap.objects; ui.selected = null; });
          panel(); status('Mundo gerado. Use ↶ para voltar ao anterior.');
        } }))));
    d.showModal();
    render();
  }

  /* ---------- diálogos ---------- */
  function dialog(title, fields, okLabel, onOk, extra) {
    const d = $('dialog');
    const form = el('form', { className: 'form' }, el('h3', { textContent: title }), ...fields,
      el('div', { className: 'row' }, extra,
        el('button', { type: 'button', textContent: 'Cancelar', onclick: () => d.close() }),
        el('button', { type: 'submit', className: 'on', textContent: okLabel })));
    form.onsubmit = e => { e.preventDefault(); d.close(); onOk(); };
    d.replaceChildren(form);
    d.showModal();
  }
  const confirmDialog = (title, message, onOk) => dialog(title, [el('p', { textContent: message })], 'Excluir', onOk);

  function mapDialog(fromPin) {
    const name = el('input', { required: true, maxLength: 60, value: fromPin?.text || '' });
    const type = el('select', {},
      el('option', { value: 'global', textContent: 'Global: mundo, continente, região' }),
      el('option', { value: 'local', textContent: 'Local: cidade, masmorra, taverna' }));
    const sizes = el('select', {});
    const gen = el('select', {});
    const fill = () => {
      const g = type.value === 'global';
      sizes.replaceChildren(...(g ? [[30, 22, 'Pequeno'], [48, 34, 'Médio'], [80, 56, 'Grande']] : [[20, 15, 'Pequeno'], [32, 24, 'Médio'], [56, 42, 'Grande']])
        .map(([w, h, n], i) => el('option', { value: `${w}x${h}`, textContent: `${n} (${w} × ${h})`, selected: i === 1 })));
      gen.replaceChildren(...[['', 'Em branco'], ...(g ? [['world', 'Gerador de mundos…']] : [['dungeon', 'Masmorra aleatória'], ['village', 'Vila aleatória']])]
        .map(([v, n]) => el('option', { value: v, textContent: n })));
    };
    type.onchange = fill;
    if (fromPin) type.value = 'local';
    fill();
    dialog('Novo mapa', [field('Nome', name), field('Tipo', type), field('Tamanho', sizes), field('Começar com', gen)], 'Criar', () => {
      const [w, h] = sizes.value.split('x').map(Number);
      const m = Store.newMap(name.value.trim() || 'Sem nome', type.value, w, h);
      if (gen.value && gen.value !== 'world') Generate[gen.value](m, Math.floor(Math.random() * 1e9));
      world.maps.push(m);
      if (fromPin) change(() => { fromPin.link = m.id; delete fromPin.gen; });
      open(m.id);
      if (gen.value === 'world') setTimeout(worldGenerator);
    });
  }

  function deleteMap() {
    confirmDialog('Excluir mapa?', `"${map.name}" será apagado. Isso não pode ser desfeito.`, () => {
      world.maps = world.maps.filter(m => m !== map);
      for (const m of world.maps) m.objects.forEach(o => { if (o.link === map.id) delete o.link; });
      history.delete(map.id);
      open();
    });
  }

  function worldDialog(target) {
    const name = el('input', { required: true, maxLength: 60, value: target?.name || '' });
    const desc = el('textarea', { value: target?.desc || '' });
    const del = target && db.worlds.length > 1 && el('button', {
      type: 'button', className: 'danger', textContent: 'Excluir mundo',
      onclick: () => confirmDialog('Excluir mundo?', `"${target.name}" e todos os seus mapas serão apagados.`, () => {
        db.worlds = db.worlds.filter(w => w !== target);
        openWorld(db.worlds[0]);
      })
    });
    dialog(target ? 'Editar mundo' : 'Novo mundo', [field('Nome', name), field('Premissa, deuses, eras…', desc)], 'Salvar', () => {
      const w = target || Store.newWorld('');
      w.name = name.value.trim() || 'Sem nome';
      w.desc = desc.value;
      if (!target) db.worlds.push(w);
      openWorld(w);
    }, del);
  }

  /* ---------- ferramentas no mapa ---------- */
  function paint(x, y) {
    const hit = Render.cellAt(map, x, y);
    if (!hit) return;
    const cells = map.cells.split(''), t = ui.terrain[map.type];
    let ring = [hit];
    const seen = new Set([hit.join()]);
    for (let i = 0; i < ui.brush; i++) {
      const next = [];
      for (const [c, r] of ring) {
        cells[r * map.w + c] = t;
        for (const [a, b] of Render.neighbors(map, c, r)) {
          if (a >= 0 && b >= 0 && a < map.w && b < map.h && !seen.has(`${a},${b}`)) { seen.add(`${a},${b}`); next.push([a, b]); }
        }
      }
      ring = next;
    }
    map.cells = cells.join('');
  }
  function flood(x, y) {
    const hit = Render.cellAt(map, x, y);
    if (!hit) return;
    const cells = map.cells.split(''), t = ui.terrain[map.type];
    const from = cells[hit[1] * map.w + hit[0]];
    if (from === t) return;
    const todo = [hit];
    while (todo.length) {
      const [c, r] = todo.pop();
      if (c < 0 || r < 0 || c >= map.w || r >= map.h || cells[r * map.w + c] !== from) continue;
      cells[r * map.w + c] = t;
      todo.push(...Render.neighbors(map, c, r));
    }
    map.cells = cells.join('');
  }
  function objectAt(x, y) {
    const slack = 8 / view.z, k = Render.zoomOf(map);
    const order = { pin: 0, label: 1, stamp: 2 };
    return [...map.objects].reverse().sort((a, b) => order[a.kind] - order[b.kind]).find(o => {
      const px = o.x + (x - o.x) / k, py = o.y + (y - o.y) / k;       // desfaz a ampliação das marcas
      if (o.kind === 'pin') return Math.hypot(o.x - px, o.y - (o.icon ? 0 : 16) - py) < 16 + slack;
      if (o.kind === 'label') return Math.abs(o.x - px) < (o.text.length * (o.px || 24)) / 4.2 + slack && Math.abs(o.y - py) < (o.px || 24) / 2 + slack;
      return Math.hypot(o.x - px, o.y - py) < 14 * (o.scale || 1) + slack;
    });
  }
  function pathAt(x, y) {
    const near = ([ax, ay], [bx, by]) => {
      const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
      const t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
      return Math.hypot(ax + t * dx - x, ay + t * dy - y) < 8 + 6 / view.z;
    };
    return [...map.paths].reverse().find(p => p.pts.some((pt, i) => (i || PATHS[p.type]?.area) && near(p.pts.at(i - 1), pt)));
  }
  function territoryAt(x, y) {
    return [...map.paths].reverse().find(p => p.type === 'territory' && p.pts.reduce((hit, [ax, ay], i) => {
      const [bx, by] = p.pts[(i + 1) % p.pts.length];
      return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !hit : hit;
    }, false));
  }
  const inside = (x, y) => { const [w, h] = Render.size(map); return x >= 0 && y >= 0 && x <= w && y <= h; };

  /* ---------- ponteiro ---------- */
  const pointers = new Map();
  let drag = null, space = false, hover = null;
  const screen = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const world2 = ([sx, sy]) => [(sx - view.x) / view.z, (sy - view.y) / view.z];

  canvas.addEventListener('pointerdown', e => {
    document.activeElement?.blur();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, screen(e));
    if (!map) return;
    if (pointers.size === 2) {                  // pinça: cancela o traço em andamento
      if (drag?.before) Object.assign(map, JSON.parse(drag.before));
      drag = null; draw();
      return;
    }
    const s = screen(e), [x, y] = world2(s);
    if (e.button === 1 || e.button === 2 || space || ui.tool === 'pan') { drag = { mode: 'pan', last: s }; return; }
    const before = snapshot();
    if (ui.tool === 'brush') { drag = { mode: 'brush', before, last: [x, y] }; paint(x, y); }
    else if (ui.tool === 'fill') { flood(x, y); commit(before); }
    else if (ui.tool === 'path' && inside(x, y)) {
      const p = { id: Store.uid(), type: ui.path, pts: [[x, y]] };
      if (ui.path === 'territory') {
        if (!territoryOwner()) { status('Crie uma facção antes de desenhar territórios.'); return; }
        p.faction = territoryOwner();
      }
      map.paths.push(p);
      drag = { mode: 'path', before, path: p };
    } else if (ui.tool === 'select') {
      const o = objectAt(x, y);
      ui.selected = o?.id || null;
      /* clicar numa sede ou dentro de um território abre a ficha da facção */
      ui.faction = o ? null : territoryAt(x, y)?.faction || null;
      drag = o ? { mode: 'move', before, o, dx: o.x - x, dy: o.y - y } : { mode: 'pan', last: s };
      panel();
    } else if (ui.tool === 'erase') {
      const o = objectAt(x, y);
      if (o) remove(o);
      else { const p = pathAt(x, y); if (p) change(() => { map.paths = map.paths.filter(i => i !== p); }); }
    } else if (inside(x, y) && (ui.tool === 'stamp' || ui.tool === 'pin' || ui.tool === 'label')) {
      drag = { mode: 'place', at: [x, y], start: s };   // coloca ao soltar
    }
    draw();
  });

  canvas.addEventListener('pointerleave', () => { hover = null; draw(); });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch') {
      const b = screen(e);
      hover = [(b[0] - view.x) / view.z, (b[1] - view.y) / view.z];
      if (ui.tool === 'brush') draw();
    }
    if (!pointers.has(e.pointerId)) return;
    const s = screen(e), prev = pointers.get(e.pointerId);
    if (pointers.size === 2) {
      const other = [...pointers].find(([id]) => id !== e.pointerId)[1];
      const mid = p => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2];
      const dist = p => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1;
      const a = mid(prev), b = mid(s);
      view.x += b[0] - a[0]; view.y += b[1] - a[1];
      zoomAt(b[0], b[1], dist(s) / dist(prev));
    }
    pointers.set(e.pointerId, s);
    if (!drag || pointers.size > 1) return;
    const [x, y] = world2(s);
    if (drag.mode === 'pan') {
      view.x += s[0] - drag.last[0]; view.y += s[1] - drag.last[1]; drag.last = s;
    } else if (drag.mode === 'brush') {
      const [px, py] = drag.last, steps = Math.ceil(Math.hypot(x - px, y - py) / (Render.S / 2)) || 1;
      for (let i = 1; i <= steps; i++) paint(px + (x - px) * i / steps, py + (y - py) * i / steps);
      drag.last = [x, y];
    } else if (drag.mode === 'path') {
      const last = drag.path.pts.at(-1);
      if (Math.hypot(x - last[0], y - last[1]) > 10) drag.path.pts.push([Math.round(x), Math.round(y)]);
    } else if (drag.mode === 'move') {
      drag.o.x = x + drag.dx; drag.o.y = y + drag.dy; delete drag.o.gen;
    }
    draw();
  });

  function release(e) {
    pointers.delete(e.pointerId);
    const d = drag; drag = null;
    if (!d || !map) return;
    if (d.mode === 'path' && d.path.pts.length < 2) map.paths = map.paths.filter(p => p !== d.path);
    if (d.mode === 'place' && e.type === 'pointerup') place(...d.at);
    if (d.before) commit(d.before);
    draw();
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  function place(x, y) {
    const add = o => {
      change(() => { map.objects.push(o); });
      ui.selected = o.kind === 'stamp' ? null : o.id;
      panel(); draw();
    };
    const base = { id: Store.uid(), x, y };
    const owner = ui.tool === 'pin' && world.factions.find(f => f.id === ui.baseFor);
    if (owner) {
      ui.baseFor = null; status('');
      add({ ...base, kind: 'pin', faction: owner.id, text: `Sede: ${owner.name}` });
    } else if (ui.tool === 'stamp') {
      add({ ...base, kind: 'stamp', icon: ui.stamp, scale: 1 });
    } else {
      const pin = ui.tool === 'pin';
      const name = el('input', { required: !pin, maxLength: 80 });
      dialog(pin ? 'Novo marcador' : 'Novo nome', [field(pin ? 'Nome do lugar' : 'Texto', name)], 'Adicionar',
        () => add({ ...base, kind: pin ? 'pin' : 'label', text: name.value.trim() }));
    }
  }

  canvas.addEventListener('wheel', e => { e.preventDefault(); zoomAt(...screen(e), Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  addEventListener('keydown', e => {
    if (!$('story').hidden) return;                       // escrevendo histórias: atalhos do mapa não valem
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('dialog').open || !$('home').hidden) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? travel('redo', 'undo') : travel('undo', 'redo'); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); travel('redo', 'undo'); }
    else if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); space = true; }
    else if ((k === 'delete' || k === 'backspace') && ui.selected) {
      const o = map.objects.find(i => i.id === ui.selected);
      if (o) remove(o);
    }
  });
  addEventListener('keyup', e => { if (e.key === ' ') space = false; });

  /* ---------- arquivos ---------- */
  /* Dentro de um artefato do Claude o download passa pela capacidade "downloads". */
  async function download(filename, data) {
    try {
      if (window.claude?.use) {
        const api = await window.claude.use('downloads');
        if (!api) return status('Download indisponível nesta visualização.');
        await api.save({ filename, data });
      } else {
        const url = URL.createObjectURL(data);
        el('a', { href: url, download: filename }).click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch { status('Download cancelado.'); }
  }
  const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\W+/g, '-').toLowerCase() || 'mapa';

  $('png').onclick = () => {
    const [w, h] = Render.size(map);
    const foto = map.type === 'sat';
    const k = foto ? 1 : Math.min(2, 8000 / Math.max(w, h));
    const c = el('canvas', { width: Math.ceil(w * k), height: Math.ceil(h * k) });
    const g = c.getContext('2d');
    g.scale(k, k);
    Render.full(g, map, { grid: ui.grid, factions: world.factions });
    c.toBlob(b => b && download(`${slug(map.name)}.${foto ? 'jpg' : 'png'}`, b), foto ? 'image/jpeg' : 'image/png', 0.9);
  };
  $('backup').onclick = () => { flush(); download('atlas-mundos.json', new Blob([JSON.stringify(db)], { type: 'application/json' })); };
  $('restore').onclick = () => $('file').click();
  $('file').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let data;
    try { data = JSON.parse(await f.text()); } catch { data = null; }
    if (!Store.isValid(data)) return status('Este arquivo não é uma cópia válida do Atlas.');
    /* Acrescenta sem apagar o que já existe; mundos repetidos viram uma segunda versão. */
    for (const w of data.worlds) {
      if (db.worlds.some(x => x.id === w.id)) { w.id = Store.uid(); w.name += ' (cópia)'; }
      db.worlds.push(w);
    }
    Store.upgrade(data);
    history.clear();
    openWorld(data.worlds[0]);
    status('Cópia aberta.');
  };

  $('worldSel').onchange = e => openWorld(db.worlds.find(w => w.id === e.target.value));
  $('worldNew').onclick = goHome;
  $('homeBtn').onclick = goHome;
  $('scenarioBtn').onclick = editScenario;
  $('campBtn').onclick = showCamp;
  $('worldEdit').onclick = () => worldDialog(world);
  $('mapNew').onclick = () => mapDialog();
  $('cityNew').onclick = cityDialog;
  $('undo').onclick = () => travel('undo', 'redo');
  $('redo').onclick = () => travel('redo', 'undo');
  $('zoomIn').onclick = () => zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, 1.3);
  $('zoomOut').onclick = () => zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, 1 / 1.3);
  $('zoomFit').onclick = fit;
  addEventListener('pagehide', flush);
  let lastWidth = 0;                  // reenquadra quando a largura muda (ex.: girar o celular)
  new ResizeObserver(() => {
    if (canvas.clientWidth !== lastWidth) { lastWidth = canvas.clientWidth; fit(); } else draw();
  }).observe(canvas);

  Render.onPhoto(draw);
  if (world) header();
  goHome();
  $('storyBtn').onclick = () => Story.abrir();
  Story.iniciar({ onMaps: () => { draw(); } });
  /* Redesenha quando a fonte manuscrita terminar de carregar. */
  document.fonts?.load('20px "IM Fell English"').then(() => { Render.invalidate(); draw(); }).catch(() => {});
})();
