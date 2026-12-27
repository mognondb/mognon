'use strict';
/* Catálogo de terrenos, símbolos e tipos de traço. Cada terreno é um caractere em map.cells. */
const TERRAIN = {
  global: {
    o: ['Oceano', '#2f5d86'], a: ['Mar raso', '#4f86ab'], s: ['Areia', '#e0cc94'],
    g: ['Planície', '#9dbb6a'], f: ['Floresta', '#4f7f4a'], j: ['Selva', '#2f6a48'],
    h: ['Colinas', '#b3a467'], m: ['Montanha', '#857b72'], n: ['Neve', '#e9eef0'],
    d: ['Deserto', '#d6ae64'], p: ['Pântano', '#667a5a'], t: ['Tundra', '#a9b5a2'],
    v: ['Vulcânico', '#5a4444']
  },
  local: {
    '.': ['Vazio', '#2a2a2e'], c: ['Piso de pedra', '#b9b2a4'], w: ['Parede', '#4b4540'],
    b: ['Madeira', '#a77c4f'], g: ['Grama', '#86a75c'], r: ['Terra', '#a68a64'],
    q: ['Água', '#4f86ab'], l: ['Lava', '#d9622b'], k: ['Calçamento', '#8f8f92'],
    s: ['Areia', '#dcc891'], x: ['Telhado', '#9a4f3f'], a: ['Mata', '#47703f']
  }
};
const BLANK = { global: 'o', local: '.' };
/* Marcas simples de cartografia, próprias para cidades e lugares. */
const MARKS = ['star', 'ring', 'dot', 'circle', 'square', 'diamond', 'triangle'];
const STAMPS = {
  star: 'Estrela (capital)', ring: 'Círculo duplo (cidade)', dot: 'Ponto (vila)', circle: 'Círculo',
  square: 'Quadrado (fortaleza)', diamond: 'Losango (ruínas)', triangle: 'Triângulo',
  city: 'Cidade', village: 'Vila', castle: 'Castelo', tower: 'Torre', temple: 'Templo',
  ruin: 'Ruína', cave: 'Caverna', mountain: 'Pico', tree: 'Árvore', camp: 'Acampamento',
  port: 'Porto', skull: 'Perigo', door: 'Porta', stairs: 'Escada', chest: 'Baú',
  table: 'Mesa', bed: 'Cama', fire: 'Fogueira', barricade: 'Barricada', horde: 'Horda', biohazard: 'Contaminação'
};
const PATHS = {
  river: { name: 'Rio', color: '#3f7cb0', width: 6, dash: [] },
  road: { name: 'Estrada', color: '#6b4a2b', width: 3, dash: [9, 6] },
  border: { name: 'Fronteira', color: '#a5262b', width: 3, dash: [14, 5, 3, 5] },
  territory: { name: 'Território', color: '#b3362b', area: true },
  route: { name: 'Rota', color: '#1f4e8c', width: 4, dash: [12, 8], city: true },
  barrier: { name: 'Barreira', color: '#2b2119', width: 5, dash: [3, 7], city: true },
  danger: { name: 'Zona infestada', color: '#9c2f22', area: true, city: true },
  safe: { name: 'Zona segura', color: '#3d6b35', area: true, city: true },
  toxic: { name: 'Zona contaminada', color: '#8a7a14', area: true, city: true }
};
