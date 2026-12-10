/* Juno — app de finanças pessoais e MEI (PWA). Dados em localStorage; sincroniza com o servidor quando há conta. */
(() => {
  const APP_V = 148; // versão desta cópia do app: precisa ser igual ao cmf-vN do sw.js (há um teste que confere)
  const KEY = 'cm-financas-proto-v4';
  const AS = new URLSearchParams(location.search).get('as'); // a CM abrindo a conta de um cliente
  const LS = AS ? sessionStorage : window.localStorage; // dados do cliente ficam só nesta aba, nunca no aparelho
  if (AS) {
    try {
      ['cm-token', 'cm-user'].forEach(k => {
        const v = localStorage.getItem(k);
        if (v) sessionStorage.setItem(k, v);
      });
    } catch (e) {}
  }
  const $ = s => document.querySelector(s);
  let HIDE = false;
  const ACT = {};
  const brl = n =>
    HIDE
      ? 'R$ ••••'
      : (Math.round(n * 100) / 100 + 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = s =>
    String(s).replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const today = new Date();
  const TODAY = iso(today.getFullYear(), today.getMonth(), today.getDate());
  const MESES = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro'
  ];
  const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const ic = (d, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}">${d}</svg>`;
  const ICON = {
    home: ic('<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', 22),
    list: ic('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', 22),
    wallet: ic(
      '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16 15h2M6 6l9-3v3"/>',
      22
    ),
    pie: ic('<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>', 22),
    more: ic(
      '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
      22
    ),
    plus: ic('<path d="M12 5v14M5 12h14"/>', 24),
    left: ic('<path d="M15 6l-6 6 6 6"/>', 16),
    right: ic('<path d="M9 6l6 6-6 6"/>', 16),
    upload: ic('<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>'),
    bill: ic('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    chat: ic('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
    reset: ic('<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>'),
    card: ic('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h3"/>', 18),
    swap: ic('<path d="M7 7h12l-3-3M17 17H5l3 3"/>', 18),
    edit: ic('<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>', 16),
    search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 18),
    shield: ic(
      '<path d="M12 3.5 19 6v5.8c0 4.3-2.9 7.3-7 8.7-4.1-1.4-7-4.4-7-8.7V6z"/><path d="m9 12 2 2 4-4"/>',
      20
    ),
    people: ic(
      '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19.5c0-3.2 2.5-5 5.5-5s5.500 1.800 5.500 5"/><circle cx="17" cy="9.500" r="2.300"/><path d="M16.500 14.600c2.600-.2 4.500 1.400 4.500 4"/>',
      20
    ),
    minus: ic('<path d="M5 12h14"/>', 20),
    eye: ic('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 18),
    eyeoff: ic(
      '<path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.7A16.6 16.6 0 0 0 2 12s4 7 10 7a9.7 9.7 0 0 0 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
      18
    ),
    bell: ic('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/>', 18),
    clip: ic(
      '<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7L9.2 17.2a1.7 1.7 0 0 1-2.4-2.4L14 7.6"/>',
      14
    ),
    sliders: ic(
      '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
      18
    )
  };
  Object.assign(ICON, {
    chart: ic('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', 22),
    ir: ic('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>', 22),
    heart: ic('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', 22),
    repeat: ic('<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>', 22),
    cal: ic('<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>', 22),
    tag: ic('<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><path d="M8 8h.01"/>', 22),
    link: ic('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', 22),
    brief: ic('<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>', 22),
    star: ic('<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>', 22),
    refresh: ic('<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>', 22),
    phone: ic('<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>', 22),
    lock: ic('<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>', 22),
    cart: ic('<path d="M3 4h2l2.4 11h10.2L20 7H6"/><circle cx="9" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>', 22),
    hist: ic('<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 8v4l3 2"/>', 22)
  });

