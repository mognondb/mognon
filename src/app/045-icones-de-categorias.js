  /* ---------- Ícones das categorias (vetores de traço, minimalistas) ---------- */
  const CIC = {
    home: '<path d="M3.5 11 12 4l8.5 7M5.5 9.8V20h13V9.8M10 20v-5.5h4V20"/>',
    cart: '<path d="M3 4h2.2l2.2 10.5h10.2L19.8 7.5H6"/><circle cx="9" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>',
    fork: '<path d="M6.5 3v7a2 2 0 0 0 4 0V3M8.5 3v18M17 3c-2.2 1.6-3 4-3 7h3v11"/>',
    car: '<path d="M4.5 16v-4.5L6.7 6h10.6l2.2 5.5V16M3 16h18M7 16v3M17 16v3"/><circle cx="8" cy="12.7" r=".9"/><circle cx="16" cy="12.7" r=".9"/>',
    heart:
      '<path d="M12 20.5S4.5 16 4.5 10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 6-7.5 10.5-7.5 10.5z"/>',
    pill: '<path d="m9 16 7-7a3 3 0 0 1 4.2 4.2l-7 7A3 3 0 0 1 9 16zM12.5 12.5l4 4"/>',
    smile:
      '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c.8 1.4 2 2.1 3.5 2.1s2.7-.7 3.5-2.1"/><path d="M9 9.6h.01M15 9.6h.01"/>',
    cap: '<path d="m2.5 9.5 9.5-4.5 9.5 4.5-9.5 4.5zM6.5 11.8V16c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.2"/>',
    repeat: '<path d="m17 3 3 3-3 3M20 6H8a4 4 0 0 0-4 4v.5M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-.5"/>',
    bag: '<path d="M5 8h14l-1 12H6zM9 8V6.5a3 3 0 0 1 6 0V8"/>',
    dots: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>',
    bank: '<path d="m3 9.5 9-5.5 9 5.5M5.5 10v7.5M9.8 10v7.5M14.2 10v7.5M18.5 10v7.5M3.5 20h17"/>',
    cash: '<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.4"/>',
    trend: '<path d="m3.5 17 6-6 4 4 7-7.5M15 7.5h5.5V13"/>',
    plus: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
    bolt: '<path d="M13 3 5 13.5h6L10.5 21 19 10h-6z"/>',
    wifi: '<path d="M3 9.5a13 13 0 0 1 18 0M6 13a8.5 8.5 0 0 1 12 0M9 16.4a4 4 0 0 1 6 0"/><circle cx="12" cy="19.3" r=".7"/>',
    building:
      '<rect x="5.5" y="3.5" width="13" height="17.5" rx="1"/><path d="M9 7.5h2M13 7.5h2M9 11.5h2M13 11.5h2M10 21v-4h4v4"/>',
    tool: '<path d="M14.5 6.5a4 4 0 0 0 4.8 4.8L9.6 21 6 17.4l9.5-9.6"/><path d="m13.5 7.3 3.2 3.2"/>',
    fuel: '<path d="M5 21V5.5A1.5 1.5 0 0 1 6.5 4h6A1.5 1.5 0 0 1 14 5.5V21M4 21h11M5 11h9M14 8.5l3.2 2v6.3a1.6 1.6 0 0 0 3.3 0V9L18 6.5"/>',
    shield: '<path d="M12 3.5 19 6v5.8c0 4.3-2.9 7.3-7 8.7-4.1-1.4-7-4.4-7-8.7V6z"/>',
    parking:
      '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M10 16.5V8h3a2.6 2.6 0 0 1 0 5.2h-3"/>',
    dumbbell: '<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>',
    sparkle:
      '<path d="m12 3.5 1.9 5.2 5.1 1.9-5.1 1.9-1.9 5.2-1.9-5.2L5 10.6l5.1-1.9zM19 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    shirt:
      '<path d="m8.5 3.5-5.2 3.7 2.4 3.3 2.3-1.3V20.5h7V9.2l2.3 1.3 2.4-3.3-5.2-3.7a3.6 3.6 0 0 1-7 0z"/>',
    gift: '<rect x="3.5" y="8" width="17" height="4"/><path d="M5 12v8.5h14V12M12 8v12.5M12 8C9.5 8 8.2 5.6 9.6 4.4c1.5-1.1 2.8 1.6 2.4 3.6zm0 0c2.5 0 3.8-2.4 2.4-3.6C12.9 3.3 11.6 6 12 8z"/>',
    giveheart:
      '<path d="M12 20.5S4.5 16 4.5 10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 6-7.5 10.5-7.5 10.5z"/><path d="M12 10v4M10 12h4"/>',
    box: '<path d="m3.5 7.5 8.5-4 8.5 4-8.5 4zM3.5 7.5v9l8.5 4 8.5-4v-9M12 11.5v9"/>',
    glass: '<path d="M5 4h14l-7 9zM12 13v7M8 20h8"/>',
    plane: '<path d="m3 12 18-7.5-5.4 16-3.6-6.8zM21 4.5 12 13.2"/>',
    play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.2v5.6l4.8-2.8z"/>',
    palette:
      '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.5 0 2-.9 1.6-1.9s-.1-2.1 1.4-2.1H17a3.5 3.5 0 0 0 3.5-3.5C20.5 7.3 16.8 3.5 12 3.5z"/><path d="M8 11h.01M11 7.8h.01M15 8.5h.01"/>',
    users:
      '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 5.6a3 3 0 0 1 0 5.8M18 14.8c1.8.7 3 2.4 3 5.2"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20.5c0-3.7 3.1-6 7-6s7 2.3 7 6"/>',
    paw: '<circle cx="7" cy="10.5" r="1.7"/><circle cx="10.8" cy="6.5" r="1.7"/><circle cx="15.5" cy="6.8" r="1.7"/><circle cx="19" cy="11" r="1.7"/><path d="M8.2 17.5c0-2.6 1.9-4.5 4.4-4.5s4.5 1.8 4.5 4c0 1.5-1.2 2.5-2.5 2.5-1 0-1.4-.6-2.2-.6s-1.2.6-2.2.6c-1.2 0-2-.9-2-2z"/>',
    receipt: '<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9 8.5h6M9 12.5h6"/>',
    percent: '<path d="M5 19 19 5"/><circle cx="7" cy="7" r="2.2"/><circle cx="17" cy="17" r="2.2"/>',
    laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 19h19"/>',
    armchair:
      '<path d="M5.5 11V8a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v3M3.5 13.2a2 2 0 0 1 4 0V15h9v-1.8a2 2 0 0 1 4 0V19h-17zM6.5 19v1.5M17.5 19v1.5"/>',
    briefcase:
      '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7M3 13h18"/>',
    tag: '<path d="M3.5 12V4.5H11l9 9-7.5 7.5z"/><circle cx="7.8" cy="8.8" r="1"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
    swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14-4.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.5L20 15M20 20v-5h-5"/>',
    baby: '<circle cx="12" cy="12" r="8.5"/><path d="M9 10h.01M15 10h.01M9.5 14.5c1.3 1 3.7 1 5 0M12 3.5c1 .2 1.7 1 1.7 2"/>',
    coffee:
      '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 9.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2M11.5 3.5v2"/>',
    music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    paint:
      '<path d="M4.5 4h12v5h-12zM16.5 6.5H19v5.5h-9v3.5"/><rect x="8.5" y="15.5" width="3" height="5" rx=".8"/>',
    leaf: '<path d="M5 19c0-8 5-13 15-14 0 10-5 15-13 15M5 19l7-7"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
    bus: '<rect x="4.5" y="4" width="15" height="13" rx="2.5"/><path d="M4.5 11h15M8 20v-3M16 20v-3"/><circle cx="8.5" cy="14" r=".6"/><circle cx="15.5" cy="14" r=".6"/>'
  };
  // ícone padrão de cada categoria e de cada grupo
  const CAT_IC = {
    salario: 'cash',
    rendim: 'trend',
    extra: 'plus',
    moradia: 'home',
    mercado: 'cart',
    restaur: 'fork',
    transp: 'bus',
    saude: 'heart',
    lazer: 'smile',
    educ: 'cap',
    assin: 'repeat',
    compras: 'bag',
    outros: 'dots',
    divida: 'bank',
    invest: 'trend',
    reemb: 'refresh',
    fatura: 'card',
    transf: 'swap',
    luz: 'bolt',
    internet: 'wifi',
    condom: 'building',
    reforma: 'tool',
    combust: 'fuel',
    carro: 'tool',
    seguro: 'shield',
    estacion: 'parking',
    farmacia: 'pill',
    planosaude: 'shield',
    academia: 'dumbbell',
    beleza: 'sparkle',
    roupas: 'shirt',
    presentes: 'gift',
    doacoes: 'giveheart',
    delivery: 'box',
    bares: 'glass',
    viagem: 'plane',
    streaming: 'play',
    hobbies: 'palette',
    filhos: 'baby',
    escola: 'cap',
    pets: 'paw',
    impostos: 'receipt',
    tarifas: 'percent',
    eletron: 'laptop',
    decor: 'armchair',
    trabalho: 'briefcase',
    dec13: 'gift',
    freela: 'laptop',
    aluguelrec: 'home',
    benef: 'shield',
    pensao: 'heart',
    vendas: 'tag'
  };
  const GRUPO_IC = {
    Casa: 'home',
    Alimentação: 'fork',
    Transporte: 'bus',
    Saúde: 'heart',
    Lazer: 'smile',
    Educação: 'cap',
    Compras: 'bag',
    Finanças: 'bank',
    Família: 'users',
    Pessoal: 'sparkle',
    Trabalho: 'briefcase',
    Outros: 'dots',
    MEI: 'briefcase'
  };
  const icSvg = (k, px) =>
    `<svg class="cic-s" viewBox="0 0 24 24" width="${px}" height="${px}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CIC[k] || CIC.tag}</svg>`;
  const icOf = c => {
    const x = (db && db.cats && db.cats.find(y => y.id === c.id)) || c;
    return x.ic && CIC[x.ic] ? x.ic : CAT_IC[c.id] || (c.mei ? 'briefcase' : GRUPO_IC[x.g] || 'tag');
  };
  /** Ícone de categoria: traço na cor da categoria sobre fundo suave. `c` é o objeto de catOf(). */
  const catIc = (c, size = 38) =>
    `<i class="cic" style="--c:${c.cor};width:${size}px;height:${size}px">${icSvg(icOf(c), Math.round(size * 0.56))}</i>`;
  const grpIc = (g, cor, size = 34) =>
    `<i class="cic" style="--c:${cor};width:${size}px;height:${size}px">${icSvg(GRUPO_IC[g] || 'tag', Math.round(size * 0.56))}</i>`;

