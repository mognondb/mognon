'use strict';
/* Acampamento: moradores, estoque, estruturas, expedições e a passagem dos dias.
   A regra central: o que o acampamento produz nunca basta, então é preciso explorar. */
const Camp = (() => {
  const STOCK = { food: 'Comida', water: 'Água', meds: 'Remédios', ammo: 'Munição', fuel: 'Combustível', parts: 'Materiais' };
  const PLACES = {
    'Mata fechada': 'Uma clareira escondida, a dias da estrada mais próxima.',
    'Alto de um morro': 'Vê-se longe, mas a água fica lá embaixo.',
    'Ilha': 'Só se chega de barco.',
    'Praia afastada': 'Há peixe, mas o vento destrói abrigos.',
    'Serra': 'Frio, neblina e trilhas que somem.',
    'Beira de lagoa': 'Água parada, peixe e nenhum vizinho à vista.'
  };
  const SIZES = { small: { name: 'Pequeno (até 15)', people: 12, map: [44, 33] }, medium: { name: 'Médio (cerca de 30)', people: 30, map: [58, 44] }, large: { name: 'Grande (cerca de 60)', people: 60, map: [76, 58] } };
  const MAX_PEOPLE = 90;
  /* Um povoado maior planta, pesca e acha mais, na proporção das bocas que alimenta. */
  const scale = c => Math.max(1, living(c).length / 10);
  /* Fontes de renda: ajudam, mas nenhuma sustenta o grupo. */
  const INCOME = {
    hunt: { name: 'Caça', food: 2, text: '+2 comida por dia' },
    fish: { name: 'Pesca', food: 2, text: '+2 comida por dia' },
    farm: { name: 'Plantio', food: 0, text: 'começa com uma horta (+2 comida)', built: 'garden' },
    gather: { name: 'Coleta na mata', food: 1, parts: 0.3, text: '+1 comida e, às vezes, materiais' },
    trade: { name: 'Troca com viajantes', food: 1, meds: 0.12, text: '+1 comida e, raramente, remédios' },
    craft: { name: 'Oficina e consertos', parts: 1, text: '+1 material por dia' }
  };
  const WATER = { river: { name: 'Rio', water: 3 }, spring: { name: 'Nascente', water: 2 }, well: { name: 'Poço', built: 'well' }, rain: { name: 'Chuva', built: 'rain' }, none: { name: 'Nenhuma por perto' } };
  /* O que já existia e o grupo ocupou. */
  const BASES = {
    pescador: { name: 'Casa de pescador', text: 'Uma casa de tijolos longe de tudo; o resto foi erguido em madeira ao redor.' },
    chacara: { name: 'Chácara', text: 'Casa sede, galpão, pomar e a piscina virando cisterna.' },
    rancho: { name: 'Rancho', text: 'Casa, celeiro grande, silo e curral.' },
    vila: { name: 'Grupo de casas', text: 'Algumas casas vizinhas cercadas num só terreno.' },
    escola: { name: 'Escola rural', text: 'Salas viram dormitórios e a quadra, área comum.' },
    posto: { name: 'Posto de estrada', text: 'Loja, cobertura das bombas e borracharia.' }
  };
  const ENERGY = { generator: 'Gerador a gasolina ou diesel', solar: 'Placas solares (raro: 20+ anos)', wind: 'Cata-vento' };
  const VEHICLES = {
    none: { name: 'Nenhum', fuel: 0 }, moto: { name: 'Motos', fuel: 1, loot: 0.7 },
    car: { name: 'Caminhonete', fuel: 2, loot: 1.2 }, horses: { name: 'Cavalos', fuel: 0, loot: 1.3 }, truck: { name: 'Caminhão e caminhonete', fuel: 4, loot: 1.8 }
  };
  const age = years => years < 8 ? 'Ocupação recente' : years < 20 ? 'Acampamento adaptado' : 'Povoado consolidado';
  const DEFENSE = { none: 'Nenhuma', fence: 'Cerca de arame', wall: 'Muro de madeira' };
  const ROLES = ['Caça', 'Medicina', 'Mecânica', 'Cultivo', 'Vigia', 'Batedor', 'Cozinha', 'Construção', 'Sem função'];
  const HEALTH = ['Saudável', 'Ferido', 'Doente', 'Morto'];
  const STRUCTURES = {
    shelter: { name: 'Reforço das construções', cost: 8, stamp: 'camp', text: 'O moral não cai com o mau tempo.' },
    solar: { name: 'Placas solares', cost: 24, stamp: 'square', text: 'Exige técnica rara (povoados com 20+ anos). Energia sem gastar combustível.' },
    garden: { name: 'Horta', cost: 6, stamp: 'tree', text: '+2 comida por dia.' },
    traps: { name: 'Armadilhas', cost: 4, stamp: 'barricade', text: '+1 comida por dia.' },
    rain: { name: 'Coletor de chuva', cost: 5, stamp: 'chest', text: 'Metade dos dias, +4 água.' },
    well: { name: 'Poço', cost: 14, stamp: 'ring', text: '+3 água por dia.' },
    infirmary: { name: 'Enfermaria', cost: 10, stamp: 'bed', text: 'Feridos e doentes se recuperam mais rápido.' },
    palisade: { name: 'Muro reforçado', cost: 16, stamp: 'barricade', text: 'Evita ataques noturnos.' },
    tower: { name: 'Torre de vigia', cost: 9, stamp: 'tower', text: 'Avisa da chegada de estranhos.' }
  };
  const TARGETS = {
    Hospital: { meds: [4, 12], parts: [0, 4] },
    Mercado: { food: [20, 55], water: [15, 40] },
    Posto: { fuel: [5, 20], food: [0, 8] },
    Delegacia: { ammo: [10, 40], parts: [0, 5] },
    Escola: { parts: [6, 16], food: [0, 12] },
    Farmácia: { meds: [2, 9] },
    Bombeiros: { parts: [4, 12], meds: [1, 5], water: [0, 15] },
    Outro: { parts: [3, 12], food: [0, 15], water: [0, 10] }
  };
  const NAMES = ['Ana', 'Bento', 'Caio', 'Dalva', 'Elias', 'Flora', 'Guto', 'Helena', 'Iara', 'Jonas', 'Lia', 'Mauro', 'Nina', 'Otto', 'Rosa', 'Tainá', 'Vito', 'Zeca', 'Alice', 'Breno', 'Cida', 'Davi', 'Ester', 'Fábio', 'Gil', 'Hugo', 'Inês', 'Joca', 'Lucas', 'Marta', 'Nando', 'Olga', 'Pedro', 'Raí', 'Sônia', 'Téo', 'Vera', 'Yara'];

  const int = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = list => list[Math.floor(Math.random() * list.length)];

  const startBuilt = a => [(a.income.includes('farm') || a.base === 'pescador') && 'garden', WATER[a.water]?.built, a.defense === 'wall' && 'palisade'].filter(Boolean);
  const DEFAULTS = { name: 'Refúgio', size: 'medium', place: 'Beira de lagoa', travel: 3, people: 30, income: ['fish'], water: 'well', base: 'pescador', energy: [], vehicle: 'horses', defense: 'wall' };

  function create(answers) {
    const a = { ...DEFAULTS, ...answers }, { name, place, travel, people } = a;
    const shuffled = [...NAMES].sort(() => Math.random() - 0.5);
    const names = Array.from({ length: people }, (_, i) => i < shuffled.length ? shuffled[i] : `${shuffled[i % shuffled.length]} II`);
    return {
      name, place, travel, day: 1, morale: 70, built: startBuilt(a), trips: [], mapId: null, previous: null,
      size: a.size, income: a.income, water: a.water, base: a.base, energy: a.energy, vehicle: a.vehicle, defense: a.defense,
      people: names.map((n, i) => ({ id: Store.uid(), name: n, role: ROLES[i % (ROLES.length - 1)], health: HEALTH[0] })),
      stock: { food: people * 7, water: people * 6, meds: Math.max(3, Math.round(people / 4)), ammo: people * 2, fuel: a.vehicle === 'horses' ? 6 : 16, parts: 12 },
      log: ['Dia 1: o grupo se estabeleceu no acampamento.']
    };
  }

  const away = c => new Set(c.trips.flatMap(t => t.members));
  const living = c => c.people.filter(p => p.health !== 'Morto');
  const present = c => living(c).filter(p => !away(c).has(p.id));
  /* Produção média por dia (estruturas, fontes de renda e de água). */
  const income = (c, k) => (c.income || []).reduce((s, id) => s + (INCOME[id]?.[k] || 0), 0);
  const output = c => ({
    food: Math.round(((c.built.includes('garden') ? 2 : 0) + (c.built.includes('traps') ? 1 : 0) + income(c, 'food')) * scale(c)),
    water: Math.round(((c.built.includes('rain') ? 2 : 0) + (c.built.includes('well') ? 3 : 0) + (WATER[c.water]?.water || 0)) * scale(c))
  });
  const daysLeft = (c, k) => {
    const net = present(c).length - output(c)[k];
    return net > 0 ? Math.floor(c.stock[k] / net) : Infinity;
  };
  const note = (c, text) => { c.log.unshift(`Dia ${c.day}: ${text}`); c.log.length = Math.min(c.log.length, 80); };

  const EVENTS = [
    c => { c.stock.water += 8; return 'Chuva forte encheu os baldes (+8 água).'; },
    c => { const n = Math.min(c.stock.food, int([3, 8])); c.stock.food -= n; return `Bichos atacaram a despensa (−${n} comida).`; },
    c => { const p = pick(present(c).filter(p => p.health === 'Saudável')); if (!p) return null; p.health = 'Doente'; return `${p.name} acordou com febre.`; },
    c => { if (c.built.includes('palisade')) return 'Algo rondou a paliçada durante a noite e foi embora.'; const n = Math.min(c.stock.ammo, int([2, 8])); c.stock.ammo -= n; c.morale -= 8; return `Ataque noturno. Gastaram ${n} de munição.`; },
    c => c.built.includes('tower') ? 'A torre avistou fumaça ao longe. Há mais alguém por perto?' : 'Um estranho ferido apareceu pedindo abrigo.',
    () => 'O rádio chiou uma voz por alguns segundos e sumiu.',
    c => { if (c.built.includes('shelter')) return 'Temporal durante a noite, mas os reforços aguentaram.'; c.morale -= 6; return 'Um temporal arrancou chapas dos telhados. O moral caiu.'; }
  ];

  function passDay(c, years = 30) {
    c.previous = null;
    c.previous = JSON.stringify(c);
    c.day++;
    const eaters = present(c).length, out = output(c);
    c.stock.food += out.food;
    c.stock.water += Math.round(((c.built.includes('rain') && Math.random() < 0.5 ? 4 : 0) + (c.built.includes('well') ? 3 : 0) + (WATER[c.water]?.water || 0)) * scale(c));
    for (const k of ['parts', 'meds']) {                    // frações viram chance de ganhar uma unidade
      const rate = income(c, k);
      c.stock[k] += Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
    }
    let hungry = false;
    const energy = c.energy || [];
    if (energy.includes('wind') || (years >= 20 && (energy.includes('solar') || c.built.includes('solar')))) c.morale += 1;
    else if (energy.includes('generator')) {
      if (c.stock.fuel > 0) { c.stock.fuel--; c.morale += 1; }
      else { c.morale -= 3; note(c, 'O gerador parou: acabou o combustível.'); }
    }
    for (const k of ['food', 'water']) {
      if (c.stock[k] < eaters) { hungry = true; note(c, `${STOCK[k]} não deu para todos.`); c.morale -= k === 'water' ? 15 : 10; c.stock[k] = 0; }
      else c.stock[k] -= eaters;
    }
    if (!hungry) c.morale += 2;

    for (const p of present(c)) {
      if (p.health === 'Saudável') continue;
      const treated = c.stock.meds > 0;
      const chance = (c.built.includes('infirmary') ? 0.45 : 0.2) + (treated ? 0.25 : 0);
      if (treated) c.stock.meds--;
      if (Math.random() < chance) { p.health = 'Saudável'; note(c, `${p.name} se recuperou.`); }
      else if (!treated && hungry && Math.random() < 0.15) { p.health = 'Morto'; c.morale -= 20; note(c, `${p.name} não resistiu.`); }
    }

    for (const t of [...c.trips]) if (--t.left <= 0) comeBack(c, t, true);
    if (present(c).length && Math.random() < 0.3) { const text = pick(EVENTS)(c); if (text) note(c, text); }
    c.morale = Math.max(0, Math.min(100, c.morale));
    return c;
  }

  /* Com veículo e combustível a viagem encurta. */
  function plan(c) {
    const v = VEHICLES[c.vehicle] || VEHICLES.none, fuel = v.fuel * c.travel;
    const ride = c.vehicle === 'horses', drive = fuel > 0 && c.stock.fuel >= fuel;
    return { drive, ride, fuel: drive ? fuel : 0, days: drive ? c.travel + 1 : ride ? Math.ceil(c.travel * 1.4) + 1 : c.travel * 2 + 1, loot: drive || ride ? v.loot : 1 };
  }

  function send(c, { target, type, members }) {
    const { days, fuel, loot } = plan(c), need = members.length * days;
    c.stock.fuel -= fuel;
    const food = Math.min(c.stock.food, need), water = Math.min(c.stock.water, need);
    c.stock.food -= food; c.stock.water -= water;
    c.trips.push({ id: Store.uid(), target, type, members, days, left: days, loot, short: food < need || water < need });
    note(c, `Expedição partiu para ${target} (${days} dias, levando ${food} comida e ${water} água${fuel ? `, usando ${fuel} de combustível` : ''}).`);
    c.previous = null;
  }
  function comeBack(c, trip, loot) {
    c.trips = c.trips.filter(t => t !== trip);
    if (!loot) return note(c, `A expedição de ${trip.target} voltou. Resultado decidido na mesa.`);
    const found = [];
    for (const [k, range] of Object.entries(TARGETS[trip.type] || TARGETS.Outro)) {
      const n = Math.round(int(range) * (trip.loot || 1) * (k === 'food' || k === 'water' ? scale(c) / 1.5 + 0.34 : 1));
      if (n) { c.stock[k] += n; found.push(`${n} ${STOCK[k].toLowerCase()}`); }
    }
    const hurt = [];
    for (const p of c.people) {
      if (!trip.members.includes(p.id) || p.health === 'Morto') continue;
      if (Math.random() < (trip.short ? 0.3 : 0.14)) { p.health = 'Ferido'; hurt.push(p.name); }
    }
    note(c, `Expedição voltou de ${trip.target} com ${found.join(', ') || 'as mãos vazias'}.${hurt.length ? ` Feridos: ${hurt.join(', ')}.` : ''}`);
  }

  /* Lugares das cidades da campanha que valem uma expedição. */
  function destinations(world) {
    return world.maps.filter(m => m.type === 'city').flatMap(m => m.objects.filter(o => o.kind === 'pin' && o.text)
      .map(o => ({ name: o.text, type: Object.keys(TARGETS).find(t => (o.notes || '').startsWith(t)) || 'Outro' })));
  }

  /* ---------- tela ---------- */
  function show(ctx) {
    const { el, world, save, close } = ctx;
    const box = document.getElementById('home');
    const top = box.hidden ? 0 : box.scrollTop;
    const page = (...kids) => {
      box.replaceChildren(el('div', { className: 'page' }, ...kids.filter(Boolean)));
      box.hidden = false;
      box.scrollTop = top;
    };
    const again = () => { save(); show(ctx); };
    const field = (label, input) => el('label', {}, label, input);
    const options = (list, value) => list.map(v => el('option', { value: v, textContent: v, selected: v === value }));
    const step = (title, ...kids) => el('fieldset', {}, el('legend', { textContent: title }), ...kids.filter(Boolean));
    const c = world.camp;
    if (c && !c.base) Object.assign(c, { base: 'pescador', energy: [], vehicle: 'horses' });   // acampamentos antigos

    if (!c || ctx.editing) {
      const a = { ...DEFAULTS, ...c, people: c ? living(c).length : DEFAULTS.people };
      a.income = [...a.income]; a.energy = [...(a.energy || [])];
      const radios = (key, list) => el('div', { className: 'chips' }, ...Object.entries(list).map(([id, v]) => {
        const input = el('input', { type: 'radio', name: key, checked: a[key] === id, value: id });
        input.onchange = () => { a[key] = id; if (key === 'size' && !c) { a.people = SIZES[id].people; people.value = a.people; } };
        return el('label', { className: 'chip' }, input, v.name || v);
      }));
      const incomes = el('div', { className: 'chips' }, ...Object.entries(INCOME).map(([id, v]) => {
        const input = el('input', { type: 'checkbox', checked: a.income.includes(id), value: id });
        input.onchange = () => {
          a.income = input.checked ? [...a.income, id] : a.income.filter(x => x !== id);
          if (a.income.length > 2) { a.income = a.income.filter(x => x !== id); input.checked = false; }
        };
        return el('label', { className: 'chip', title: v.text }, input, `${v.name}: ${v.text}`);
      }));
      const name = el('input', { value: a.name, required: true, maxLength: 60 });
      const place = el('select', {}, ...options(Object.keys(PLACES), a.place));
      const hint = el('small', { textContent: PLACES[place.value] });
      place.onchange = () => { hint.textContent = PLACES[place.value]; };
      const travel = el('input', { type: 'number', min: 1, max: 15, value: a.travel, required: true });
      const people = el('input', { type: 'number', min: 2, max: MAX_PEOPLE, value: a.people, required: true, disabled: !!c });
      const form = el('form', { className: 'sheet' },
        step('Tamanho', field('Nome do acampamento', name), radios('size', SIZES), field('Quantas pessoas', people)),
        step('Localização', field('Onde fica', place), hint, field('Dias de caminhada até a civilização', travel)),
        step('Fonte de renda (até duas)', incomes),
        step('De onde vem a água', radios('water', WATER)),
        step('O que o grupo ocupou', radios('base', BASES), el('small', { textContent: Object.values(BASES).map(b => `${b.name}: ${b.text}`).join(' ') })),
        step('Energia', el('div', { className: 'chips' }, ...Object.entries(ENERGY).map(([id, text]) => {
          const early = id === 'solar' && (world.scenario?.years ?? 30) < 20;
          if (early) a.energy = a.energy.filter(x => x !== 'solar');
          const input = el('input', { type: 'checkbox', checked: a.energy.includes(id), disabled: early, value: id });
          input.onchange = () => { a.energy = input.checked ? [...a.energy, id] : a.energy.filter(x => x !== id); };
          return el('label', { className: 'chip' }, input, text);
        }))),
        step('Veículos e defesa', radios('vehicle', VEHICLES), el('span', { textContent: 'Defesa' }), radios('defense', DEFENSE)),
        el('div', { className: 'row' }, el('button', { type: 'button', textContent: 'Voltar', onclick: () => { if (c) { ctx.editing = false; show(ctx); } else close(); } }),
          el('button', { type: 'submit', className: 'on', textContent: c ? 'Salvar e redesenhar o mapa' : 'Criar acampamento e mapa' })));
      form.onsubmit = e => {
        e.preventDefault();
        const answers = { ...a, name: name.value.trim() || 'Refúgio', place: place.value, travel: Math.max(1, +travel.value), people: Math.max(2, Math.min(MAX_PEOPLE, +people.value)) };
        if (c) {                                            // mantém moradores, estoque e diário
          const { people: _, ...rest } = answers;
          const before = startBuilt({ ...DEFAULTS, ...c });   // o que veio das respostas antigas sai junto com elas
          const built = [...new Set([...c.built.filter(id => !before.includes(id)), ...startBuilt(answers)])];
          Object.assign(c, rest, { built, previous: null });
          ctx.editing = false;
        } else world.camp = create(answers);
        ctx.makeMap(world.camp);
        again();
      };
      return page(el('h1', { textContent: c ? `⛺ ${c.name}` : '⛺ Novo acampamento' }),
        el('p', { className: 'hint', textContent: `${world.scenario?.years ? `${world.scenario.years} anos depois, ` : ''}um grupo se instalou em volta de uma construção que já existia, longe de tudo, e foi crescendo. O que produzem não sustenta todo mundo: cedo ou tarde alguém terá de sair.` }), form);
    }

    /* resumo e alertas */
    const stat = (label, value, warn) => el('div', { className: warn ? 'stat warn' : 'stat' }, el('b', { textContent: value }), el('span', { textContent: label }));
    const lasts = k => { const d = daysLeft(c, k); return d === Infinity ? '∞' : `${d} d`; };
    const trip = plan(c).days;
    const alerts = [];
    for (const k of ['food', 'water']) {
      const d = daysLeft(c, k);
      if (d <= trip) alerts.push(`${STOCK[k]} para ${d} dia(s), e uma expedição leva ${trip}. É hora de sair.`);
    }
    if (!c.stock.meds && living(c).some(p => p.health !== 'Saudável')) alerts.push('Há feridos ou doentes e não há remédios.');
    if (c.stock.parts < 4) alerts.push('Sem materiais para construir.');

    const stock = Object.entries(STOCK).map(([k, label]) => {
      const input = el('input', { type: 'number', min: 0, value: c.stock[k], ariaLabel: label });
      input.onchange = () => { c.stock[k] = Math.max(0, Math.round(+input.value) || 0); c.previous = null; again(); };
      return field(label, input);
    });

    const out = away(c);
    const people = c.people.map(p => {
      const name = el('input', { value: p.name, maxLength: 40, ariaLabel: 'Nome do morador' });
      name.onchange = () => { p.name = name.value.trim() || p.name; again(); };
      const role = el('select', { ariaLabel: `Função de ${p.name}` }, ...options(ROLES, p.role));
      role.onchange = () => { p.role = role.value; again(); };
      const health = el('select', { ariaLabel: `Saúde de ${p.name}` }, ...options(HEALTH, p.health));
      health.onchange = () => { p.health = health.value; c.previous = null; again(); };
      return el('div', { className: 'person' }, name, role, health, el('small', { textContent: out.has(p.id) ? 'em expedição' : '' }));
    });

    const structures = Object.entries(STRUCTURES).map(([id, s]) => {
      const done = c.built.includes(id);
      return el('div', { className: 'build' }, el('div', {}, el('b', { textContent: s.name }), el('small', { textContent: s.text })),
        el('button', {
          textContent: done ? 'Construído' : id === 'solar' && (world.scenario?.years ?? 30) < 20 ? 'Ninguém sabe instalar ainda' : `Construir (${s.cost} materiais)`,
          disabled: done || c.stock.parts < s.cost || (id === 'solar' && (world.scenario?.years ?? 30) < 20),
          onclick: () => { c.stock.parts -= s.cost; c.built.push(id); c.previous = null; note(c, `${s.name}: construção terminada.`); ctx.addToMap(c); again(); }
        }));
    });

    /* nova expedição */
    const known = destinations(world);
    const target = el('input', { maxLength: 80, placeholder: 'Destino', ariaLabel: 'Destino', value: known[0]?.name || '' });
    const type = el('select', { ariaLabel: 'Tipo de lugar' }, ...options(Object.keys(TARGETS), known[0]?.type || 'Outro'));
    const list = el('datalist', { id: 'places' }, ...known.map(d => el('option', { value: d.name })));
    target.setAttribute('list', 'places');
    target.oninput = () => { const hit = known.find(d => d.name === target.value); if (hit) type.value = hit.type; };
    const ready = present(c).filter(p => p.health === 'Saudável');
    const checks = ready.map(p => el('label', { className: 'chip' }, el('input', { type: 'checkbox', value: p.id }), `${p.name} (${p.role})`));
    const problem = el('small', { role: 'status' });
    const expedition = step('Expedições',
      ...c.trips.map(t => el('div', { className: 'build' },
        el('div', {}, el('b', { textContent: t.target }), el('small', { textContent: `${t.members.map(id => c.people.find(p => p.id === id)?.name).join(', ')} · volta em ${t.left} dia(s)` })),
        el('button', { textContent: 'Voltou (decidido na mesa)', onclick: () => { comeBack(c, t, false); c.previous = null; again(); } }))),
      el('p', { className: 'hint', textContent: `Ida, busca e volta: ${trip} dias${plan(c).drive ? ` de ${VEHICLES[c.vehicle].name.toLowerCase()} (${plan(c).fuel} de combustível)` : plan(c).ride ? ' a cavalo' : ' a pé'}. Cada pessoa leva 1 comida e 1 água por dia.` }),
      field('Para onde', target), list, field('O que há lá', type),
      el('div', { className: 'chips' }, ...checks), problem,
      el('button', { textContent: 'Enviar expedição', onclick: () => {
        const members = checks.map(l => l.firstChild).filter(i => i.checked).map(i => i.value);
        if (!target.value.trim() || !members.length) { problem.textContent = 'Escolha o destino e pelo menos uma pessoa saudável.'; return; }
        send(c, { target: target.value.trim(), type: type.value, members });
        again();
      } }));

    page(
      el('h1', { textContent: `⛺ ${c.name}` }),
      el('p', { className: 'hint', textContent: [world.scenario?.years != null ? `${age(world.scenario.years)} (${world.scenario.years} anos)` : null, `${SIZES[c.size]?.name || 'Médio'}`, c.place, `${c.travel} dia(s) da civilização`,
        `Renda: ${(c.income || []).map(id => INCOME[id]?.name).join(' e ') || 'nenhuma'}`, `Água: ${WATER[c.water]?.name || '—'}`,
        BASES[c.base]?.name, `Energia: ${(c.energy || []).map(id => ENERGY[id]).join(', ') || 'nenhuma'}`, `Veículos: ${VEHICLES[c.vehicle]?.name || 'Nenhum'}`, `Defesa: ${DEFENSE[c.defense] || '—'}`].filter(Boolean).join(' · ') }),
      el('div', { className: 'row start' },
        el('button', { textContent: 'Voltar ao mapa', onclick: close }),
        el('button', { textContent: 'Ver mapa do acampamento', onclick: () => ctx.openMap(c) }),
        el('button', { textContent: 'Mudar características', onclick: () => { ctx.editing = true; box.scrollTop = 0; box.hidden = true; show(ctx); } }),
        el('button', { textContent: 'Desfazer último dia', disabled: !c.previous, onclick: () => { world.camp = JSON.parse(c.previous); again(); } }),
        el('button', { className: 'on', textContent: 'Passar um dia →', onclick: () => { passDay(c, world.scenario?.years ?? 30); again(); } })),
      el('div', { className: 'stats' }, stat('Dia', c.day), stat('Pessoas aqui', `${present(c).length}/${living(c).length}`),
        stat('Comida dura', lasts('food'), daysLeft(c, 'food') <= trip), stat('Água dura', lasts('water'), daysLeft(c, 'water') <= trip),
        stat('Moral', `${c.morale}%`, c.morale < 40)),
      alerts.length ? el('ul', { className: 'alerts' }, ...alerts.map(a => el('li', { textContent: a }))) : null,
      el('div', { className: 'sheet' },
        expedition,
        step('Estoque', el('div', { className: 'stockGrid' }, ...stock)),
        step('Moradores', ...people, el('button', { textContent: '+ Novo morador', onclick: () => {
          c.people.push({ id: Store.uid(), name: pick(NAMES), role: ROLES.at(-1), health: HEALTH[0] });
          c.previous = null; again();
        } })),
        step('Estruturas', ...structures),
        step('Diário', el('ul', { className: 'log' }, ...c.log.map(t => el('li', { textContent: t }))))));
  }

  return { show, create, passDay, send, daysLeft, STRUCTURES, SIZES };
})();
