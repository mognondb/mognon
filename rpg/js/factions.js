'use strict';
/* Comunidades e facções: dados da campanha, lista e ficha no painel da direita. */
const Factions = (() => {
  const KINDS = ['Comunidade murada', 'Bando de saqueadores', 'Força militar', 'Culto', 'Comerciantes', 'Governo', 'Nômades'];
  const ATTITUDES = ['Desconhecida', 'Amigável', 'Cautelosa', 'Neutra', 'Hostil'];
  const RELATIONS = ['Sem contato', 'Aliados', 'Comércio', 'Neutros', 'Tensão', 'Guerra'];
  const RESOURCES = ['Comida', 'Água', 'Remédios', 'Armas', 'Munição', 'Combustível', 'Energia', 'Sementes', 'Oficina', 'Barcos'];
  const COLORS = ['#b3362b', '#2f6db0', '#3f7d3a', '#b7791f', '#7a4a9e', '#1f8a86', '#a8456f', '#4d4d4d'];

  function create(list) {
    const used = new Set(list.map(f => f.color));
    return {
      id: Store.uid(), name: `Facção ${list.length + 1}`, color: COLORS.find(c => !used.has(c)) || COLORS[list.length % COLORS.length],
      kind: KINDS[0], leader: '', people: '', attitude: ATTITUDES[0], has: [], needs: [], notes: '', secret: '', relations: {}
    };
  }

  /* ctx: { el, field, box, world, map, current, open, save, redraw, drawTerritory, placeBase, remove } */
  function list({ el, box, world, open }) {
    box.append(el('h2', { textContent: 'Comunidades e facções' }),
      el('ul', { className: 'pins' }, ...world.factions.map(f => el('li', {}, el('button', { className: 'faction', onclick: () => open(f.id) },
        el('span', { className: 'swatch', style: `background:${f.color}` }), f.name)))),
      el('button', { className: 'wide', textContent: '+ Nova facção', onclick: () => {
        const f = create(world.factions);
        world.factions.push(f);
        open(f.id);
      } }));
  }

  function sheet(c) {
    const { el, field, box, world, map, current: f } = c;
    const text = (label, key, props = {}) => {
      const input = el(props.rows ? 'textarea' : 'input', { ...props, value: f[key] });
      input.oninput = () => { f[key] = input.value; c.save(); if (key === 'name') c.redraw(); };
      return field(label, input);
    };
    const select = (label, key, values) => {
      const input = el('select', {}, ...values.map(v => el('option', { value: v, textContent: v, selected: f[key] === v })));
      input.onchange = () => { f[key] = input.value; c.save(); };
      return field(label, input);
    };
    const chips = (label, key) => el('div', {}, el('h2', { textContent: label }), el('div', { className: 'chips' }, ...RESOURCES.map(r => {
      const check = el('input', { type: 'checkbox', checked: f[key].includes(r) });
      check.onchange = () => { f[key] = check.checked ? [...f[key], r] : f[key].filter(x => x !== r); c.save(); };
      return el('label', { className: 'chip' }, check, r);
    })));
    const color = el('input', { type: 'color', value: f.color });
    color.oninput = () => { f.color = color.value; c.save(); c.redraw(); };
    const others = world.factions.filter(o => o !== f);
    const relations = others.map(o => {
      const input = el('select', { ariaLabel: `Relação com ${o.name}` }, ...RELATIONS.map(v => el('option', { value: v, textContent: v, selected: (f.relations[o.id] || RELATIONS[0]) === v })));
      input.onchange = () => { f.relations[o.id] = o.relations[f.id] = input.value; c.save(); };
      return field(o.name, input);
    });
    box.append(el('div', { className: 'form' },
      el('button', { textContent: '← Voltar', onclick: () => c.open(null) }),
      el('h2', { textContent: 'Facção' }),
      text('Nome', 'name', { maxLength: 60 }),
      field('Cor no mapa', color),
      map ? el('button', { className: 'on', textContent: 'Desenhar território', onclick: () => c.drawTerritory(f.id) }) : null,
      map ? el('button', { textContent: 'Marcar sede no mapa', onclick: () => c.placeBase(f.id) }) : null,
      select('Tipo', 'kind', KINDS), text('Liderança', 'leader', { maxLength: 80 }),
      text('Quantas pessoas', 'people', { maxLength: 30 }),
      select('Postura com os personagens', 'attitude', ATTITUDES),
      chips('Tem de sobra', 'has'), chips('Precisa de', 'needs'),
      text('Como vivem', 'notes', { rows: 4 }), text('Segredo (só o mestre)', 'secret', { rows: 3 }),
      others.length ? el('h2', { textContent: 'Relações' }) : null, ...relations,
      el('button', { className: 'danger', textContent: 'Excluir facção', onclick: () => c.remove(f) })));
  }

  return { list, sheet, create };
})();
