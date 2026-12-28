'use strict';
/* Tela inicial (escolha de cenário) e ficha de configuração da campanha apocalíptica. */
const Home = (() => {
  const SCENARIOS = [
    { id: 'apocalipse', name: 'Apocalíptico', icon: '☢', text: 'A sociedade moderna acabou. Cidades reais tomadas por ruínas e mato.', ready: true },
    { id: 'fantasia', name: 'Fantasia', icon: '🗡', text: 'Mundos, continentes, cidades e masmorras desenhados à mão.', ready: true },
    { id: 'horror', name: 'Horror cósmico', icon: '🐙', text: 'Investigação, segredos e coisas que não deveriam existir.' },
    { id: 'faroeste', name: 'Faroeste', icon: '🤠', text: 'Fronteira, poeira, ferrovias e cidades sem lei.' }
  ];
  /* Cada causa sugere o estado do mundo e as ameaças; o mestre pode mudar tudo. */
  const CAUSES = {
    zumbi: { name: 'Zumbis', ruin: 45, green: 65, flood: 0, threats: ['Mortos-vivos', 'Saqueadores', 'Fome'] },
    nuclear: { name: 'Guerra nuclear', ruin: 85, green: 25, flood: 0, threats: ['Radiação', 'Mutantes', 'Saqueadores'] },
    pandemia: { name: 'Pandemia', ruin: 20, green: 65, flood: 0, threats: ['Doenças', 'Fome', 'Cultos'] },
    clima: { name: 'Colapso climático', ruin: 45, green: 35, flood: 55, threats: ['Clima extremo', 'Sede', 'Saqueadores'] },
    maquinas: { name: 'Revolta das máquinas', ruin: 65, green: 45, flood: 0, threats: ['Máquinas', 'Fome'] },
    impacto: { name: 'Impacto de asteroide', ruin: 90, green: 30, flood: 20, threats: ['Clima extremo', 'Fome', 'Saqueadores'] },
    invasao: { name: 'Invasão alienígena', ruin: 75, green: 45, flood: 0, threats: ['Invasores', 'Saqueadores'] },
    outro: { name: 'Outro / desconhecido', ruin: 55, green: 55, flood: 0, threats: [] }
  };
  const THREATS = ['Mortos-vivos', 'Saqueadores', 'Animais selvagens', 'Radiação', 'Mutantes', 'Doenças', 'Fome', 'Sede', 'Clima extremo', 'Máquinas', 'Invasores', 'Cultos', 'Milícias'];
  const CHOICES = {
    tech: ['Primitiva: arco, lança e fogo', 'Improvisada: sucata e armas velhas', 'Remanescente: alguns geradores e rádios', 'Avançada em enclaves isolados'],
    resources: ['Desesperadora', 'Escassa', 'Racionada', 'Razoável em comunidades'],
    society: ['Sobreviventes isolados', 'Pequenos bandos', 'Comunidades muradas', 'Facções em disputa', 'Novos governos'],
    tone: ['Sobrevivência', 'Terror', 'Ação', 'Exploração e mistério', 'Intriga política', 'Esperança e reconstrução']
  };
  const DEFAULTS = {
    cause: 'zumbi', story: '', years: 30, place: '', system: '', premise: '',
    tech: CHOICES.tech[1], resources: CHOICES.resources[1], society: CHOICES.society[2], tone: CHOICES.tone[0],
    ...(({ ruin, green, flood, threats }) => ({ ruin, green, flood, threats }))(CAUSES.zumbi)
  };

  const box = () => document.getElementById('home');
  function el(tag, props = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k in node && k !== 'list') node[k] = v; else node.setAttribute(k, v);
    }
    node.append(...kids.filter(Boolean));
    return node;
  }
  const hide = () => { box().hidden = true; };
  function screen(...kids) {
    box().replaceChildren(el('div', { className: 'page' }, ...kids));
    box().hidden = false;
    box().scrollTop = 0;
  }

  function show({ worlds, onOpen, onChoose, onSatellite }) {
    const cards = SCENARIOS.map(s => el('button', {
      className: 'card', disabled: !s.ready, onclick: () => onChoose(s.id)
    }, el('span', { className: 'big', textContent: s.icon }), el('b', { textContent: s.name }),
    el('span', { textContent: s.text }), s.ready ? null : el('em', { textContent: 'Em breve' })));
    const saved = worlds.map(w => el('button', { className: 'saved', onclick: () => onOpen(w) },
      el('b', { textContent: w.name }),
      el('span', { textContent: [SCENARIOS.find(s => s.id === w.setting)?.name || 'Mundo', w.scenario && `${w.scenario.years} anos depois`, `${w.maps.length} mapa${w.maps.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ') })));
    screen(el('h1', { textContent: 'Atlas' }),
      el('button', { className: 'saved', onclick: () => Story.abrir() }, el('b', { textContent: '✍ Escrever histórias' }), el('span', { textContent: 'Campanhas, one-shots e mesas' })),
      el('button', { className: 'saved', onclick: onSatellite }, el('b', { textContent: '🛰 Florianópolis vista de satélite' }), el('span', { textContent: 'Para anotar por cima' })),
      saved.length ? el('h2', { textContent: 'Continuar campanha' }) : null,
      saved.length ? el('div', { className: 'savedList' }, ...saved) : null,
      el('h2', { textContent: 'Nova campanha: escolha o cenário' }),
      el('div', { className: 'cards' }, ...cards));
  }

  /* Ficha do cenário; serve para criar (`editing` falso) e para revisar. */
  function form({ name = '', scenario = null, editing = false, onSave, onCancel }) {
    const s = { ...DEFAULTS, ...scenario, threats: [...(scenario?.threats || DEFAULTS.threats)] };
    let touched = editing;                         // depois de ajustar à mão, a causa não sobrescreve
    const field = (label, input, hint) => el('label', {}, label, input, hint ? el('small', { textContent: hint }) : null);
    const text = (key, props) => {
      const input = el(props.rows ? 'textarea' : 'input', { ...props, value: s[key] });
      input.oninput = () => { s[key] = input.value; };
      return input;
    };
    const select = key => {
      const input = el('select', {}, ...CHOICES[key].map(v => el('option', { value: v, textContent: v, selected: s[key] === v })));
      input.onchange = () => { s[key] = input.value; };
      return input;
    };
    const sliders = {};
    const slider = (label, key, max, manual = true) => {
      const out = el('b', { textContent: s[key] });
      const input = el('input', { type: 'range', min: 0, max, value: s[key], ariaLabel: label });
      input.oninput = () => { s[key] = +input.value; out.textContent = input.value; if (manual) touched = true; };
      sliders[key] = () => { input.value = s[key]; out.textContent = s[key]; };
      return el('label', {}, el('span', {}, `${label}: `, out), input);
    };
    const threats = THREATS.map(t => {
      const check = el('input', { type: 'checkbox', checked: s.threats.includes(t), value: t });
      check.onchange = () => { touched = true; s.threats = check.checked ? [...s.threats, t] : s.threats.filter(x => x !== t); };
      return el('label', { className: 'chip' }, check, t);
    });
    const causes = Object.entries(CAUSES).map(([id, c]) => {
      const radio = el('input', { type: 'radio', name: 'cause', value: id, checked: s.cause === id });
      radio.onchange = () => {
        s.cause = id;
        if (touched) return;
        Object.assign(s, { ruin: c.ruin, green: c.green, flood: c.flood, threats: [...c.threats] });
        ['ruin', 'green', 'flood'].forEach(k => sliders[k]());
        threats.forEach(l => { l.firstChild.checked = s.threats.includes(l.firstChild.value); });
      };
      return el('label', { className: 'chip' }, radio, c.name);
    });

    const title = el('input', { value: name, required: true, maxLength: 60, placeholder: 'Ex.: Ilha dos Mortos' });
    let location = 'floripa';
    const places = [['floripa', 'Florianópolis (Centro e pontes), mapa pronto'], ['city', 'Outra cidade real'], ['later', 'Decidir depois']].map(([id, label]) => {
      const radio = el('input', { type: 'radio', name: 'location', checked: id === location });
      radio.onchange = () => {
        location = id;
        if (id === 'floripa' && !s.place) placeInput.value = s.place = 'Florianópolis';
      };
      return el('label', { className: 'chip' }, radio, label);
    });
    if (!editing) s.place = 'Florianópolis';
    const placeInput = text('place', { maxLength: 80, placeholder: 'Ex.: Florianópolis, 2 km ao redor do porto' });

    const step = (heading, ...kids) => el('fieldset', {}, el('legend', { textContent: heading }), ...kids);
    const node = el('form', { className: 'sheet' },
      step('A campanha',
        field('Nome', title),
        field('Sistema de regras', text('system', { maxLength: 60, placeholder: 'D&D, Savage Worlds, GURPS, próprio…' })),
        field('Tom', select('tone'))),
      step('O fim do mundo',
        el('div', { className: 'chips' }, ...causes),
        field('O que aconteceu', text('story', { rows: 3, placeholder: 'Como começou, o que todos sabem, o que ninguém sabe…' })),
        slider('Anos desde o fim da sociedade moderna', 'years', 150, false)),
      step('Onde se passa',
        editing ? null : el('div', { className: 'chips' }, ...places),
        field('Local da campanha', placeInput)),
      step('O mundo hoje',
        slider('Destruição', 'ruin', 100), slider('Natureza tomando conta', 'green', 100), slider('Alagamento', 'flood', 100),
        field('Tecnologia', select('tech')), field('Comida, água e remédios', select('resources')), field('Sociedade', select('society')),
        el('span', { textContent: 'Ameaças' }), el('div', { className: 'chips' }, ...threats)),
      step('Ponto de partida',
        field('Premissa', text('premise', { rows: 4, placeholder: 'Quem são os personagens, onde começam e o que precisam fazer.' }))),
      el('div', { className: 'row' },
        el('button', { type: 'button', textContent: 'Voltar', onclick: onCancel }),
        el('button', { type: 'submit', className: 'on', textContent: editing ? 'Salvar cenário' : 'Criar campanha' })));
    node.onsubmit = e => {
      e.preventDefault();
      onSave({ name: title.value.trim() || 'Sem nome', scenario: s, location });
    };
    screen(el('h1', { textContent: '☢ Campanha apocalíptica' }),
      el('p', { className: 'hint', textContent: 'Configurações básicas do cenário. Tudo pode ser mudado depois no botão "Cenário".' }), node);
  }

  return { show, form, hide };
})();
