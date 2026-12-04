/* CM Finanças — protótipo navegável. Dados fictícios em localStorage. */
(() => {
const KEY = 'cm-financas-proto-v2';
const $ = s => document.querySelector(s);
const brl = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const today = new Date();
const TODAY = iso(today.getFullYear(), today.getMonth(), today.getDate());
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const DIAS = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];

const ICON = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>',
  pie: '<svg viewBox="0 0 24 24"><path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/></svg>',
  target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  left: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 6l6 6-6 6"/></svg>',
  link: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  upload: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>',
  bank: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/></svg>',
  bill: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
  chat: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  reset: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>',
};

/* ---------- Dados ---------- */
const CATS = [
  { id: 'salario', nome: 'Salário', cor: '#4f7a4a', tipo: 'in' },
  { id: 'rendim', nome: 'Rendimentos', cor: '#7d9a6b', tipo: 'in' },
  { id: 'extra', nome: 'Renda extra', cor: '#a3b18a', tipo: 'in' },
  { id: 'moradia', nome: 'Moradia', cor: '#3f4c39', tipo: 'out', limite: 3200 },
  { id: 'mercado', nome: 'Mercado', cor: '#b18a52', tipo: 'out', limite: 1500 },
  { id: 'restaur', nome: 'Restaurantes', cor: '#c9a66b', tipo: 'out', limite: 700 },
  { id: 'transp', nome: 'Transporte', cor: '#6b7d8a', tipo: 'out', limite: 600 },
  { id: 'saude', nome: 'Saúde', cor: '#b5838d', tipo: 'out', limite: 500 },
  { id: 'lazer', nome: 'Lazer', cor: '#7d5a3c', tipo: 'out', limite: 500 },
  { id: 'assin', nome: 'Assinaturas', cor: '#8a9a7b', tipo: 'out', limite: 200 },
  { id: 'compras', nome: 'Compras', cor: '#9c8f7a', tipo: 'out', limite: 600 },
  { id: 'outros', nome: 'Outros', cor: '#c4bcae', tipo: 'out', limite: 300 },
];
const REGRAS = [
  ['uber|99|posto|shell|ipiranga|metro', 'transp'], ['mercado|assai|carrefour|pao de|supermerc|atacad', 'mercado'],
  ['ifood|restaur|padaria|lanch|burger|pizza|cafe', 'restaur'], ['netflix|spotify|youtube|prime|disney|icloud', 'assin'],
  ['farmac|drogar|consulta|unimed|laborat', 'saude'], ['aluguel|condom|energia|luz|agua|internet|vivo|claro', 'moradia'],
  ['cinema|show|ingresso|viagem|hotel', 'lazer'], ['salario|salário|folha', 'salario'], ['rendimento|cdb|tesouro|dividendo', 'rendim'],
  ['amazon|shopee|mercado livre|magalu|zara|renner', 'compras'],
];
const catOf = id => { const c = CATS.find(x => x.id === id) || CATS[CATS.length - 1]; const o = db && db.prefs && db.prefs.catColors && db.prefs.catColors[c.id]; return o ? { ...c, cor: o } : c; };
const sugere = desc => { const d = desc.toLowerCase(); for (const [re, id] of REGRAS) if (new RegExp(re).test(d)) return id; return null; };

const WIDGETS = [
  { id: 'saldo', nome: 'Saldo total' },
  { id: 'resumo', nome: 'Receitas, despesas e resultado do mês' },
  { id: 'evolucao', nome: 'Evolução (receitas × despesas)' },
  { id: 'gastos', nome: 'Gastos por categoria' },
  { id: 'orcamento', nome: 'Resumo do orçamento' },
  { id: 'ultimos', nome: 'Últimos lançamentos' },
  { id: 'contas', nome: 'Próximas contas a pagar' },
  { id: 'metas', nome: 'Progresso das metas' },
  { id: 'saldos', nome: 'Contas e cartões' },
  { id: 'cm', nome: 'Convite da CM (diagnóstico)' },
];
const DEF_HIDDEN = ['orcamento', 'ultimos', 'metas', 'saldos'];
const PRESETS = [
  { id: 'oliva', nome: 'Oliva CM', p: '#3f4c39', a: '#b18a52', bg: '#f8f6f1' },
  { id: 'oceano', nome: 'Oceano', p: '#1f4e5f', a: '#d08c3c', bg: '#f4f7f8' },
  { id: 'vinho', nome: 'Vinho', p: '#6b2d3c', a: '#b8935a', bg: '#faf6f4' },
  { id: 'violeta', nome: 'Violeta', p: '#4b3f72', a: '#d29a5c', bg: '#f7f5fa' },
  { id: 'grafite', nome: 'Grafite', p: '#2e3440', a: '#c28b4a', bg: '#f5f5f4' },
];
const themeOf = t => ({ preset: t.id || t.preset, p: t.p, a: t.a, bg: t.bg });
function normPrefs(p) {
  p = p || {}; const ids = WIDGETS.map(w => w.id);
  const order = (p.order || []).filter(i => ids.includes(i)); ids.forEach(i => { if (!order.includes(i)) order.push(i); });
  return { order, hidden: (p.hidden || DEF_HIDDEN).filter(i => ids.includes(i)), theme: { ...themeOf(PRESETS[0]), ...(p.theme || {}) }, catColors: p.catColors || {} };
}
function applyTheme() {
  const t = db.prefs.theme, r = document.documentElement.style;
  r.setProperty('--olive-dark', t.p); r.setProperty('--olive', `color-mix(in srgb, ${t.p} 78%, #ffffff)`); r.setProperty('--gold', t.a);
  r.setProperty('--bg', t.bg); r.setProperty('--bg-alt', `color-mix(in srgb, ${t.bg} 93%, #000000)`); r.setProperty('--border', `color-mix(in srgb, ${t.bg} 88%, #000000)`);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t.p;
}

function seed(days = 400) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const accounts = [
    { id: 'a1', nome: 'Conta Corrente', banco: 'Banco Verde', tipo: 'conta', inicial: 3200 },
    { id: 'a2', nome: 'Poupança', banco: 'Banco Verde', tipo: 'poupanca', inicial: 14200 },
    { id: 'a3', nome: 'Cartão Platinum', banco: 'Banco Ouro', tipo: 'cartao', inicial: 0 },
    { id: 'a4', nome: 'Carteira', banco: 'Dinheiro', tipo: 'conta', inicial: 180 },
  ];
  const tx = []; let n = 0;
  const add = (data, desc, valor, cat, conta) => tx.push({ id: 't' + (n++), data, desc, valor, cat, conta });
  for (let k = 13; k >= 0; k--) {
    const d0 = new Date(today.getFullYear(), today.getMonth() - k, 1);
    const y = d0.getFullYear(), m = d0.getMonth();
    const last = k === 0 ? today.getDate() : new Date(y, m + 1, 0).getDate();
    const put = (dia, ...a) => { if (dia <= last) add(iso(y, m, dia), ...a); };
    put(1, 'Salário', 8500, 'salario', 'a1');
    if (k % 2 === 0) put(12, 'Rendimento CDB', 95 + Math.round(rnd() * 40), 'rendim', 'a2');
    if (k === 2) put(18, 'Freelance — projeto site', 1800, 'extra', 'a1');
    put(10, 'Aluguel', -2200, 'moradia', 'a1'); put(10, 'Condomínio', -650, 'moradia', 'a1');
    put(15, 'Energia elétrica', -(190 + Math.round(rnd() * 70)), 'moradia', 'a1');
    put(20, 'Internet fibra', -119.9, 'moradia', 'a1');
    put(8, 'Netflix', -44.9, 'assin', 'a3'); put(8, 'Spotify', -23.9, 'assin', 'a3');
    [3, 9, 14, 21, 27].forEach(d => put(d, ['Supermercado Pão de Açúcar', 'Atacadão', 'Carrefour', 'Mercado do bairro', 'Assaí'][Math.floor(rnd() * 5)], -(150 + Math.round(rnd() * 260)), 'mercado', 'a3'));
    [2, 6, 11, 16, 22, 26].forEach(d => put(d, ['iFood', 'Restaurante Sabor', 'Padaria Central', 'Burger House', 'Pizzaria Napoli'][Math.floor(rnd() * 5)], -(35 + Math.round(rnd() * 95)), 'restaur', 'a3'));
    [4, 13, 19, 25].forEach(d => put(d, ['Uber', '99 Pop', 'Posto Shell', 'Posto Ipiranga'][Math.floor(rnd() * 4)], -(22 + Math.round(rnd() * 120)), 'transp', 'a3'));
    if (rnd() > .4) put(17, 'Farmácia Drogaria', -(40 + Math.round(rnd() * 120)), 'saude', 'a3');
    if (rnd() > .5) put(23, 'Cinema + jantar', -(90 + Math.round(rnd() * 140)), 'lazer', 'a3');
    if (rnd() > .4) put(18, 'Amazon', -(60 + Math.round(rnd() * 260)), 'compras', 'a3');
    if (k === 0) put(2, 'Show — ingresso', -280, 'lazer', 'a3');
  }
  const bills = [
    { id: 'b1', nome: 'Aluguel', dia: 10, valor: 2200, cat: 'moradia' }, { id: 'b2', nome: 'Condomínio', dia: 10, valor: 650, cat: 'moradia' },
    { id: 'b3', nome: 'Energia elétrica', dia: 15, valor: 230, cat: 'moradia' }, { id: 'b4', nome: 'Internet fibra', dia: 20, valor: 119.9, cat: 'moradia' },
    { id: 'b5', nome: 'Fatura Cartão Platinum', dia: 25, valor: 2100, cat: 'outros' }, { id: 'b6', nome: 'Plano de saúde', dia: 28, valor: 480, cat: 'saude' },
  ];
  const goals = [
    { id: 'g1', nome: 'Reserva de emergência', alvo: 30000, atual: 14200, prazo: 'dez/2027' },
    { id: 'g2', nome: 'Viagem de férias', alvo: 8000, atual: 3100, prazo: 'jul/2027' },
    { id: 'g3', nome: 'Entrada do carro', alvo: 25000, atual: 4800, prazo: 'dez/2028' },
  ];
  const cut = new Date(today.getTime() - days * 864e5), cutoff = iso(cut.getFullYear(), cut.getMonth(), cut.getDate());
  return { accounts, tx: tx.filter(t => t.data >= cutoff), bills, goals, budgets: Object.fromEntries(CATS.filter(c => c.limite).map(c => [c.id, c.limite])), paid: {}, prefs: normPrefs() };
}
let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!db || !db.tx) db = seed();
db.prefs = normPrefs(db.prefs);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
applyTheme();

/* ---------- Estado de UI ---------- */
let tab = 'home', sub = null, ym = { y: today.getFullYear(), m: today.getMonth() };
let filtro = 'todos', busca = '';
const monthOf = t => t.data.slice(0, 7) === `${ym.y}-${pad(ym.m + 1)}`;
const txMonth = () => db.tx.filter(monthOf);
const sum = a => a.reduce((s, t) => s + t.valor, 0);
const saldo = a => a.inicial + sum(db.tx.filter(t => t.conta === a.id));
const gastosPorCat = list => { const o = {}; list.filter(t => t.valor < 0).forEach(t => o[t.cat] = (o[t.cat] || 0) + -t.valor); return o; };

/* ---------- Componentes ---------- */
const dot = c => `<div class="dot" style="background:${c.cor}">${esc(c.nome.slice(0, 2))}</div>`;
const fmtDay = d => { const dt = new Date(d + 'T12:00:00'); return d === TODAY ? 'Hoje' : `${DIAS[dt.getDay()]}, ${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}`; };
const txItem = t => { const c = catOf(t.cat); const a = db.accounts.find(x => x.id === t.conta);
  return `<div class="item" data-act="edit" data-id="${t.id}">${dot(c)}<div class="mid"><b>${esc(t.desc)}</b><span>${esc(c.nome)} · ${esc(a ? a.nome : '')}</span></div><div class="val ${t.valor > 0 ? 'pos' : ''}">${t.valor > 0 ? '+' : ''}${brl(t.valor)}</div></div>`; };

function donut(data, total) {
  const R = 52, C = 2 * Math.PI * R; let off = 0;
  const segs = data.map(([id, v]) => { const len = (v / total) * C; const s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${catOf(id).cor}" stroke-width="20" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`; off += len; return s; }).join('');
  return `<svg viewBox="0 0 140 140" width="132" height="132" style="stroke-width:20;stroke-linecap:butt;flex:none">${segs}<text x="70" y="66" text-anchor="middle" style="fill:#6b6b63;stroke:none;font:11px Inter">Gastos</text><text x="70" y="84" text-anchor="middle" style="fill:var(--olive-dark);stroke:none;font:600 14px Inter">${brl(total).replace(/\s/g, ' ')}</text></svg>`;
}
const D1 = 864e5;
const noon = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
const isoD = d => iso(d.getFullYear(), d.getMonth(), d.getDate());
const ddmm = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
function periodo() {
  if (!db.tx.length) return null;
  const first = db.tx.reduce((m, t) => t.data < m ? t.data : m, '9999-99-99'), start = new Date(first + 'T12:00:00');
  const eom = new Date(ym.y, ym.m + 1, 0, 12), end = eom > noon(today) ? noon(today) : eom;
  const span = Math.round((end - start) / D1) + 1; if (span < 1) return null;
  const b = []; let titulo;
  if (span >= 60) {
    const meses = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1, n = Math.min(6, meses);
    for (let i = n - 1; i >= 0; i--) { const d = new Date(end.getFullYear(), end.getMonth() - i, 1), y = d.getFullYear(), m = d.getMonth();
      b.push({ label: MESES[m].slice(0, 3), de: iso(y, m, 1), ate: iso(y, m, new Date(y, m + 1, 0).getDate()) }); }
    titulo = `Últimos ${n} meses`;
  } else if (span >= 21) {
    const n = Math.min(4, Math.floor(span / 7));
    for (let i = n - 1; i >= 0; i--) { const to = new Date(end.getTime() - i * 7 * D1), from = new Date(to.getTime() - 6 * D1); b.push({ label: ddmm(from), de: isoD(from), ate: isoD(to) }); }
    titulo = `Últimas ${n} semanas`;
  } else if (span >= 8) {
    for (let i = 1; i >= 0; i--) { const to = new Date(end.getTime() - i * 7 * D1), from = new Date(to.getTime() - 6 * D1); b.push({ label: i ? 'Semana anterior' : 'Últimos 7 dias', de: isoD(from), ate: isoD(to) }); }
    titulo = 'Últimos 7 dias × semana anterior';
  } else {
    const n = Math.min(span, 7);
    for (let i = n - 1; i >= 0; i--) { const d = new Date(end.getTime() - i * D1); b.push({ label: DIAS[d.getDay()].slice(0, 3), de: isoD(d), ate: isoD(d) }); }
    titulo = n === 1 ? 'Hoje' : `Últimos ${n} dias`;
  }
  b.forEach(x => { x.parcial = x.ate > isoD(end); const l = db.tx.filter(t => t.data >= x.de && t.data <= x.ate); x.r = sum(l.filter(t => t.valor > 0)); x.d = -sum(l.filter(t => t.valor < 0)); });
  return { b, titulo, span };
}
function bars() {
  const P = periodo(); if (!P) return { titulo: 'Evolução', html: '<div class="empty">Sem dados neste período.</div>' };
  const { b } = P, n = b.length, max = Math.max(...b.map(x => Math.max(x.r, x.d)), 1), H = 105, slot = 320 / n, bw = Math.min(18, slot / 3);
  const svg = b.map((x, i) => { const cx = slot * (i + .5);
    return `<rect x="${cx - bw - 1}" y="${H - x.r / max * H + 4}" width="${bw}" height="${x.r / max * H}" rx="4" style="fill:var(--olive)"/><rect x="${cx + 1}" y="${H - x.d / max * H + 4}" width="${bw}" height="${x.d / max * H}" rx="4" style="fill:var(--gold)"/><text x="${cx}" y="128" text-anchor="middle" style="fill:#6b6b63;font:11px Inter;text-transform:capitalize">${esc(x.label)}</text>`; }).join('');
  let delta = b[n - 1].parcial ? '<span>último período em andamento</span>' : ''; if (n >= 2 && b[n - 2].d > 0 && !b[n - 1].parcial) { const pc = Math.round((b[n - 1].d - b[n - 2].d) / b[n - 2].d * 100); delta = `<span class="${pc > 0 ? 'neg' : 'pos'}">Despesas ${pc > 0 ? '+' : ''}${pc}% vs. anterior</span>`; }
  return { titulo: P.titulo, html: `<svg viewBox="0 0 320 136" width="100%" style="stroke:none">${svg}</svg>
    <div class="small muted" style="display:flex;gap:14px;flex-wrap:wrap;margin-top:2px"><span><span style="color:var(--olive)">●</span> Receitas</span><span><span style="color:var(--gold)">●</span> Despesas</span><span style="margin-left:auto">${delta}</span></div>
    <div class="small muted" style="margin-top:6px">Base: ${P.span} ${P.span === 1 ? 'dia' : 'dias'} de histórico</div>` };
}

/* ---------- Telas ---------- */
function header() {
  const titles = { home: 'Painel', tx: 'Lançamentos', bud: 'Orçamento', goals: 'Metas', more: sub ? '' : 'Mais' };
  const showM = ['home', 'tx', 'bud'].includes(tab);
  $('#top').innerHTML = `<h2>${titles[tab]}</h2><div class="hr">${tab === 'home' ? `<button class="iconbtn" data-act="custom" aria-label="Personalizar painel">${ICON.sliders}</button>` : ''}${showM ? `<div class="month"><button data-act="mprev" aria-label="Mês anterior">${ICON.left}</button><span>${MESES[ym.m].slice(0, 3)} ${ym.y}</span><button data-act="mnext" aria-label="Próximo mês">${ICON.right}</button></div>` : ''}</div>`;
  $('#tabs').innerHTML = [['home', 'Painel', 'home'], ['tx', 'Lançamentos', 'list'], ['bud', 'Orçamento', 'pie'], ['goals', 'Metas', 'target'], ['more', 'Mais', 'more']]
    .map(([k, l, i]) => `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${ICON[i]}${l}</button>`).join('');
}

const card = (titulo, small, body) => `<div class="card"><h3>${titulo}${small ? `<small>${small}</small>` : ''}</h3>${body}</div>`;
const WR = {
  saldo: () => `<div class="card hero"><div class="lbl">Saldo total</div><div class="big">${brl(db.accounts.reduce((s, a) => s + saldo(a), 0))}</div><div class="lbl">${db.accounts.length} contas e cartões</div></div>`,
  resumo: l => { const r = sum(l.filter(t => t.valor > 0)), d = -sum(l.filter(t => t.valor < 0));
    return card('Resumo do mês', MESES[ym.m], `<div class="tiles"><div><span>Receitas</span><b class="pos">${brl(r)}</b></div><div><span>Despesas</span><b>${brl(d)}</b></div><div><span>Resultado</span><b class="${r - d < 0 ? 'neg' : 'pos'}">${brl(r - d)}</b></div></div>`); },
  evolucao: () => { const c = bars(); return card(c.titulo, '', c.html); },
  gastos: l => { const des = -sum(l.filter(t => t.valor < 0)), g = Object.entries(gastosPorCat(l)).sort((a, b) => b[1] - a[1]), top = g.slice(0, 5), resto = g.slice(5).reduce((s, x) => s + x[1], 0); if (resto) top.push(['outros', resto]);
    return card('Para onde foi o dinheiro', MESES[ym.m], des ? `<div class="donut-wrap">${donut(top, g.reduce((s, x) => s + x[1], 0))}<div class="legend">${top.map(([id, v]) => `<div><i style="background:${catOf(id).cor}"></i>${esc(catOf(id).nome)}<em>${Math.round(v / des * 100)}%</em></div>`).join('')}</div></div>` : '<div class="empty">Sem despesas neste mês.</div>'); },
  orcamento: l => { const gp = gastosPorCat(l), cats = CATS.filter(c => c.tipo === 'out' && db.budgets[c.id] != null), lim = cats.reduce((s, c) => s + db.budgets[c.id], 0), gas = cats.reduce((s, c) => s + (gp[c.id] || 0), 0), p = Math.min(100, gas / lim * 100);
    const top = cats.map(c => ({ c, pc: (gp[c.id] || 0) / db.budgets[c.id] * 100 })).sort((a, b) => b.pc - a.pc).slice(0, 3);
    return card('Orçamento', `<span data-act="tab" data-tab="bud" style="cursor:pointer;color:var(--olive-dark)">detalhes</span>`, `<div class="small muted">${brl(gas)} de ${brl(lim)}</div><div class="bar" style="margin:6px 0 10px"><i class="${gas > lim ? 'over' : p > 85 ? 'warn' : ''}" style="width:${p}%"></i></div>${top.map(({ c, pc }) => `<div class="mini"><span>${esc(c.nome)}</span><div class="bar"><i class="${pc > 100 ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%"></i></div><em>${Math.round(pc)}%</em></div>`).join('')}`); },
  ultimos: l => card('Últimos lançamentos', `<span data-act="tab" data-tab="tx" style="cursor:pointer;color:var(--olive-dark)">ver todos</span>`, l.slice().sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id)).slice(0, 5).map(txItem).join('') || '<div class="empty">Nenhum lançamento.</div>'),
  contas: () => card('Próximas contas', `<span data-act="goto" data-to="bills" style="cursor:pointer;color:var(--olive-dark)">ver todas</span>`, db.bills.filter(b => !db.paid[b.id + ym.y + ym.m]).slice(0, 3).map(billRow).join('') || '<div class="empty">Tudo pago por aqui.</div>'),
  metas: () => card('Metas', `<span data-act="tab" data-tab="goals" style="cursor:pointer;color:var(--olive-dark)">ver todas</span>`, db.goals.map(g => { const p = Math.min(100, g.atual / g.alvo * 100); return `<div class="mini wide"><span>${esc(g.nome)}</span><div class="bar"><i style="width:${p}%"></i></div><em>${Math.round(p)}%</em></div>`; }).join('')),
  saldos: () => card('Contas e cartões', '', db.accounts.map(a => { const s = saldo(a); return `<div class="item" style="cursor:default"><div class="mid"><b>${esc(a.nome)}</b><span>${esc(a.banco)}${a.tipo === 'cartao' ? ' · fatura em aberto' : ''}</span></div><div class="val ${s < 0 ? 'neg' : ''}">${brl(s)}</div></div>`; }).join('')),
  cm: () => `<div class="card cm"><h3>Quer ajuda de quem entende?</h3><p>A CM Soluções Financeiras pode analisar seus números e montar um plano sob medida.</p><button class="btn gold" data-act="diag">Pedir diagnóstico financeiro</button></div>`,
};
function vHome() {
  const l = txMonth(), P = db.prefs;
  return P.order.filter(id => !P.hidden.includes(id)).map(id => WR[id](l)).join('') || `<div class="empty">Nenhum card ativo no painel.<br><br><button class="btn" data-act="custom">Personalizar painel</button></div>`;
}

function vTx() {
  let l = txMonth().sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  if (filtro === 'in') l = l.filter(t => t.valor > 0); if (filtro === 'out') l = l.filter(t => t.valor < 0);
  if (busca) l = l.filter(t => (t.desc + catOf(t.cat).nome).toLowerCase().includes(busca.toLowerCase()));
  let h = '', last = '';
  l.forEach(t => { if (t.data !== last) { h += `<div class="day">${fmtDay(t.data)}</div>`; last = t.data; } h += txItem(t); });
  return `<input class="search" id="q" placeholder="Buscar lançamento ou categoria" value="${esc(busca)}">
    <div class="chips">${[['todos', 'Todos'], ['in', 'Receitas'], ['out', 'Despesas']].map(([k, n]) => `<button class="chip ${filtro === k ? 'on' : ''}" data-act="filtro" data-f="${k}">${n}</button>`).join('')}</div>
    <div>${h || '<div class="empty">Nenhum lançamento encontrado.</div>'}</div>
    <button class="fab" data-act="new" aria-label="Novo lançamento">${ICON.plus}</button>`;
}

function vBud() {
  const gp = gastosPorCat(txMonth()), cats = CATS.filter(c => c.tipo === 'out' && db.budgets[c.id] != null);
  const lim = cats.reduce((s, c) => s + db.budgets[c.id], 0), gas = cats.reduce((s, c) => s + (gp[c.id] || 0), 0), p = Math.min(100, gas / lim * 100);
  return `<div class="card"><div class="small muted">Gasto no mês</div><div style="font-family:Fraunces,serif;font-size:1.8rem;color:var(--olive-dark)">${brl(gas)} <span class="small muted" style="font-family:Inter">de ${brl(lim)}</span></div>
      <div class="bar" style="margin:10px 0 6px"><i class="${gas > lim ? 'over' : p > 85 ? 'warn' : ''}" style="width:${p}%"></i></div>
      <div class="small ${lim - gas < 0 ? 'neg' : 'muted'}">${lim - gas >= 0 ? `Ainda disponível: ${brl(lim - gas)}` : `Estourou ${brl(gas - lim)}`}</div></div>
    <div class="card" style="padding:4px 16px"><div class="small muted" style="padding:10px 0 0">Toque em uma categoria para ajustar o limite.</div>${cats.map(c => { const v = gp[c.id] || 0, L = db.budgets[c.id], pc = v / L * 100;
      return `<div class="bud" data-act="limit" data-id="${c.id}"><div class="top"><b style="font-weight:500">${esc(c.nome)}</b><span>${brl(v)} / ${brl(L)}</span></div><div class="bar"><i class="${pc > 100 ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%;${pc <= 85 ? 'background:' + c.cor : ''}"></i></div></div>`; }).join('')}</div>`;
}

function vGoals() {
  return db.goals.map(g => { const p = Math.min(100, g.atual / g.alvo * 100);
    return `<div class="card goal"><div class="head"><div><b>${esc(g.nome)}</b><div class="small muted">Meta para ${esc(g.prazo)}</div></div><div class="pct">${Math.round(p)}%</div></div>
      <div class="bar"><i style="width:${p}%"></i></div>
      <div class="foot"><div class="small"><b>${brl(g.atual)}</b> <span class="muted">de ${brl(g.alvo)}</span></div><button class="btn sm" data-act="aporte" data-id="${g.id}">Aportar</button></div></div>`; }).join('')
    + `<button class="btn ghost" style="width:100%" data-act="newgoal">Nova meta</button>`;
}

const billRow = b => { const key = b.id + ym.y + ym.m, paid = db.paid[key];
  return `<div class="item" style="cursor:default"><div class="dot" style="background:${paid ? '#7d9a6b' : 'var(--gold)'}">${pad(b.dia)}</div><div class="mid"><b>${esc(b.nome)}</b><span>${paid ? 'Paga' : 'Vence dia ' + pad(b.dia)}</span></div><div class="val">${brl(b.valor)}</div>${paid ? '' : `<button class="btn sm" data-act="pay" data-id="${b.id}">Pagar</button>`}</div>`; };

function vMore() {
  if (sub === 'accounts') return `<button class="back" data-act="back">${ICON.left} Voltar</button><div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Contas e cartões</h3>${db.accounts.map(a => { const s = saldo(a);
    return `<div class="item" style="cursor:default"><div class="dot" style="background:var(--olive)">${ICON.bank.replace('width="20" height="20"', 'width="18" height="18"').replace('<svg', '<svg style="stroke:#fff"')}</div><div class="mid"><b>${esc(a.nome)}</b><span>${esc(a.banco)}${a.tipo === 'cartao' ? ' · fatura em aberto' : ''}</span></div><div class="val ${s < 0 ? 'neg' : ''}">${brl(s)}</div></div>`; }).join('')}</div>`;
  if (sub === 'bills') return `<button class="back" data-act="back">${ICON.left} Voltar</button><div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Contas a pagar <small>${MESES[ym.m]}</small></h3>${db.bills.map(billRow).join('')}</div>`;
  if (sub === 'import') return `<button class="back" data-act="back">${ICON.left} Voltar</button><h3 style="margin-bottom:6px">Importar extrato</h3><p class="muted small">Envie o arquivo OFX ou CSV exportado do seu banco. Detectamos duplicados e sugerimos categorias.</p>
    <div class="drop">${ICON.upload}<div style="margin:6px 0 10px">Arraste um arquivo ou escolha abaixo</div><input type="file" id="file" accept=".ofx,.csv,.txt"></div>
    <button class="btn ghost" style="width:100%" data-act="demo">Usar extrato de exemplo</button><p class="muted small" style="margin-top:14px">CSV aceito: <code>data;descrição;valor</code> (ex.: 03/12/2026;Uber;-24,90).</p>`;
  const it = (act, ic, t, s, cls = '') => `<button class="menu-item ${cls}" data-act="${act}"><div class="ic">${ICON[ic]}</div><div><b>${t}</b><span>${s}</span></div></button>`;
  return it('goto" data-to="accounts', 'bank', 'Contas e cartões', 'Saldos e faturas') + it('goto" data-to="bills', 'bill', 'Contas a pagar', 'Vencimentos e recorrências')
    + it('goto" data-to="import', 'upload', 'Importar extrato', 'OFX ou CSV')
    + it('diag', 'chat', 'Diagnóstico com a CM', 'Fale com a CM Soluções Financeiras')
    + it('histsim', 'bank', 'Tamanho do histórico (demo)', 'Veja como o painel se adapta')
    + it('reset', 'reset', 'Restaurar dados de exemplo', 'Apaga suas alterações neste protótipo');
}

function render() {
  header();
  const v = { home: vHome, tx: vTx, bud: vBud, goals: vGoals, more: vMore }[tab]();
  const el = $('#view'), st = el.scrollTop; el.innerHTML = v; el.scrollTop = st;
  const q = $('#q'); if (q) q.oninput = e => { busca = e.target.value; const p = e.target.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); };
  const f = $('#file'); if (f) f.onchange = e => { const file = e.target.files[0]; if (!file) return; const r = new FileReader(); r.onload = () => importar(String(r.result), file.name); r.readAsText(file, 'latin1'); };
}

/* ---------- Folhas (modais) ---------- */
function sheet(html) { const s = $('#sheet'); s.hidden = false; s.innerHTML = `<div class="sheet">${html}</div>`; s.onclick = e => { if (e.target === s) closeSheet(); }; }
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2200); }
const num = s => { const v = parseFloat(String(s).replace(/\./g, '').replace(',', '.')); return isNaN(v) ? NaN : v; };

function txSheet(id) {
  const t = id ? db.tx.find(x => x.id === id) : null; let tipo = t ? (t.valor > 0 ? 'in' : 'out') : 'out';
  const opts = ct => CATS.filter(c => c.tipo === ct).map(c => `<option value="${c.id}" ${t && t.cat === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('');
  sheet(`<h3>${t ? 'Editar lançamento' : 'Novo lançamento'}<button data-act="close">×</button></h3>
    <div class="seg" id="seg"><button class="out ${tipo === 'out' ? 'on' : ''}" data-t="out">Despesa</button><button class="in ${tipo === 'in' ? 'on' : ''}" data-t="in">Receita</button></div>
    <div class="field"><label>Valor</label><input class="amount" id="f-val" inputmode="decimal" placeholder="0,00" value="${t ? String(Math.abs(t.valor)).replace('.', ',') : ''}"></div>
    <div class="field"><label>Descrição</label><input id="f-desc" placeholder="Ex.: Uber, Mercado, Salário" value="${t ? esc(t.desc) : ''}"></div>
    <div class="field"><label>Categoria</label><select id="f-cat"></select></div>
    <div class="field"><label>Conta ou cartão</label><select id="f-conta">${db.accounts.map(a => `<option value="${a.id}" ${t && t.conta === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>
    <div class="field"><label>Data</label><input type="date" id="f-data" value="${t ? t.data : TODAY}"></div>
    <div class="actions">${t ? '<button class="btn danger" id="f-del">Excluir</button>' : ''}<button class="btn" id="f-ok">Salvar</button></div>`);
  const fill = () => { $('#f-cat').innerHTML = opts(tipo === 'in' ? 'in' : 'out'); };
  fill();
  $('#seg').onclick = e => { const b = e.target.closest('button'); if (!b) return; tipo = b.dataset.t; document.querySelectorAll('#seg button').forEach(x => x.classList.toggle('on', x === b)); fill(); };
  $('#f-desc').oninput = e => { const c = sugere(e.target.value); const cat = CATS.find(x => x.id === c); if (cat && cat.tipo === tipo) $('#f-cat').value = c; };
  if (t) $('#f-del').onclick = () => { db.tx = db.tx.filter(x => x.id !== id); save(); closeSheet(); render(); toast('Lançamento excluído'); };
  $('#f-ok').onclick = () => {
    const v = num($('#f-val').value), desc = $('#f-desc').value.trim();
    if (!(v > 0) || !desc) { toast('Informe valor e descrição'); return; }
    const o = { data: $('#f-data').value || TODAY, desc, valor: tipo === 'in' ? v : -v, cat: $('#f-cat').value, conta: $('#f-conta').value };
    if (t) Object.assign(t, o); else db.tx.push({ id: 't' + Date.now(), ...o });
    const d = o.data.split('-'); ym = { y: +d[0], m: +d[1] - 1 };
    save(); closeSheet(); render(); toast(t ? 'Lançamento atualizado' : 'Lançamento salvo');
  };
}
function valueSheet(title, label, valor, onOk, extra = '') {
  sheet(`<h3>${title}<button data-act="close">×</button></h3>${extra}<div class="field"><label>${label}</label><input class="amount" id="v-val" inputmode="decimal" value="${valor}" placeholder="0,00"></div><div class="actions"><button class="btn" id="v-ok">Salvar</button></div>`);
  $('#v-val').focus(); $('#v-ok').onclick = () => { const v = num($('#v-val').value); if (!(v >= 0)) { toast('Valor inválido'); return; } onOk(v); save(); closeSheet(); render(); };
}
function newGoal() {
  sheet(`<h3>Nova meta<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="g-nome" placeholder="Ex.: Troca de notebook"></div>
    <div class="field"><label>Valor alvo</label><input class="amount" id="g-alvo" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Prazo</label><input id="g-prazo" placeholder="Ex.: jun/2027"></div><div class="actions"><button class="btn" id="g-ok">Criar meta</button></div>`);
  $('#g-ok').onclick = () => { const alvo = num($('#g-alvo').value), nome = $('#g-nome').value.trim(); if (!nome || !(alvo > 0)) { toast('Informe nome e valor'); return; }
    db.goals.push({ id: 'g' + Date.now(), nome, alvo, atual: 0, prazo: $('#g-prazo').value.trim() || 'sem prazo' }); save(); closeSheet(); render(); toast('Meta criada'); };
}
function diag() {
  sheet(`<h3>Diagnóstico financeiro<button data-act="close">×</button></h3><p class="muted">A CM Soluções Financeiras analisa seus lançamentos e devolve um plano com prioridades, metas e próximos passos.</p>
    <div class="field"><label>Como prefere ser contatado?</label><select id="d-c"><option>WhatsApp</option><option>E-mail</option><option>Ligação</option></select></div>
    <div class="field"><label>O que mais pesa hoje?</label><select><option>Organizar o orçamento</option><option>Sair de dívidas</option><option>Começar a investir</option><option>Planejar uma meta grande</option></select></div>
    <p class="small muted">No produto final, o compartilhamento dos seus dados com a CM só acontece com o seu consentimento, e você pode revogar quando quiser.</p>
    <div class="actions"><button class="btn gold" id="d-ok">Enviar pedido</button></div>`);
  $('#d-ok').onclick = () => { closeSheet(); toast('Pedido enviado (simulação)'); };
}
function customSheet(aba = 'cards') {
  const P = db.prefs, t = P.theme;
  const seg = `<div class="seg"><button class="${aba === 'cards' ? 'on' : ''}" data-act="ctab" data-t="cards">Cards</button><button class="${aba === 'cores' ? 'on' : ''}" data-act="ctab" data-t="cores">Cores</button></div>`;
  let body;
  if (aba === 'cards') {
    body = `<p class="muted small">Ative, desative e mude a ordem do que aparece no Painel.</p>` + P.order.map((id, i) => { const w = WIDGETS.find(x => x.id === id), on = !P.hidden.includes(id);
      return `<div class="wrow"><label class="sw"><input type="checkbox" data-act="wtoggle" data-id="${id}" ${on ? 'checked' : ''}><span></span></label><div class="wn ${on ? '' : 'off'}">${w.nome}</div><button class="mv" data-act="wup" data-id="${id}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">▲</button><button class="mv" data-act="wdown" data-id="${id}" ${i === P.order.length - 1 ? 'disabled' : ''} aria-label="Descer">▼</button></div>`; }).join('')
      + `<div class="actions"><button class="btn ghost" data-act="wreset">Restaurar padrão</button><button class="btn" data-act="close">Concluir</button></div>`;
  } else {
    body = `<p class="muted small">Escolha um tema pronto ou ajuste cada cor.</p><div class="presets">${PRESETS.map(p => `<button class="preset ${t.preset === p.id ? 'on' : ''}" data-act="preset" data-id="${p.id}"><span style="background:${p.p}"></span><span style="background:${p.a}"></span><span style="background:${p.bg};border:1px solid #d8d2c8"></span><em>${p.nome}</em></button>`).join('')}</div>
      <div class="colors"><div class="field"><label>Principal</label><input type="color" id="c-p" value="${t.p}"></div><div class="field"><label>Destaque</label><input type="color" id="c-a" value="${t.a}"></div><div class="field"><label>Fundo</label><input type="color" id="c-bg" value="${t.bg}"></div></div>
      <p class="small muted">Dica: use um tom escuro como cor principal e um tom claro como fundo, para o texto continuar legível. As cores das categorias mudam em Orçamento, tocando na categoria.</p>
      <div class="actions"><button class="btn ghost" data-act="preset" data-id="oliva">Padrão da CM</button><button class="btn" data-act="close">Concluir</button></div>`;
  }
  sheet(`<h3>Personalizar<button data-act="close">×</button></h3>${seg}${body}`);
  if (aba === 'cores') [['c-p', 'p'], ['c-a', 'a'], ['c-bg', 'bg']].forEach(([id, k]) => { $('#' + id).oninput = e => { P.theme[k] = e.target.value; P.theme.preset = 'custom'; applyTheme(); save(); document.querySelectorAll('.preset').forEach(x => x.classList.remove('on')); }; });
}
function histSheet() {
  sheet(`<h3>Tamanho do histórico<button data-act="close">×</button></h3><p class="muted small">Recria os dados de exemplo com períodos diferentes, para você ver como o painel se adapta: meses, semanas ou dias.</p>
    ${[[400, 'Mais de 1 ano', 'últimos 6 meses'], [90, '3 meses', 'meses disponíveis'], [30, '1 mês', 'últimas semanas'], [14, '2 semanas', '7 dias × semana anterior'], [5, '5 dias', 'dia a dia']].map(([d, n, s]) => `<button class="menu-item" data-act="sim" data-d="${d}"><div><b>${n}</b><span>Gráfico: ${s}</span></div></button>`).join('')}`);
}

/* ---------- Importação ---------- */
function parseDate(s) { s = s.trim(); let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (m) return `${m[3]}-${m[2]}-${m[1]}`; m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return s.slice(0, 10); m = s.match(/^(\d{4})(\d{2})(\d{2})/); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; }
function parseExtrato(txt) {
  const out = [];
  if (/<STMTTRN>/i.test(txt)) { (txt.match(/<STMTTRN>[\s\S]*?(<\/STMTTRN>|(?=<STMTTRN>)|$)/gi) || []).forEach(b => { const g = k => (b.match(new RegExp('<' + k + '>([^<\\r\\n]+)', 'i')) || [])[1];
    const d = parseDate(g('DTPOSTED') || ''), v = parseFloat((g('TRNAMT') || '').replace(',', '.')); if (d && !isNaN(v)) out.push({ data: d, desc: (g('MEMO') || g('NAME') || 'Lançamento').trim(), valor: v }); }); return out; }
  txt.split(/\r?\n/).forEach(l => { const p = l.split(/;|\t|,(?=\S)/); if (p.length < 3) return; const d = parseDate(p[0]); const v = num(p[p.length - 1].replace(/[R$\s]/g, '')); if (d && !isNaN(v)) out.push({ data: d, desc: p.slice(1, -1).join(' ').replace(/"/g, '').trim(), valor: v }); });
  return out;
}
function importar(txt, nome) {
  const lista = parseExtrato(txt); if (!lista.length) { toast('Não encontrei lançamentos no arquivo'); return; }
  const conta = db.accounts.find(a => a.tipo === 'conta').id; let novos = 0, dup = 0;
  lista.forEach(i => { if (db.tx.some(t => t.data === i.data && t.valor === i.valor && t.desc.toLowerCase() === i.desc.toLowerCase())) { dup++; return; }
    db.tx.push({ id: 't' + Date.now() + novos, data: i.data, desc: i.desc, valor: i.valor, cat: sugere(i.desc) || (i.valor > 0 ? 'extra' : 'outros'), conta }); novos++; });
  save(); sub = null; tab = 'tx'; const d = lista[0].data.split('-'); ym = { y: +d[0], m: +d[1] - 1 }; render();
  toast(`${novos} importados, ${dup} duplicados ignorados`);
}
function demo() {
  const d = (n) => iso(today.getFullYear(), today.getMonth(), Math.min(n, today.getDate()));
  const fmt = s => s.split('-').reverse().join('/');
  importar(`data;descricao;valor\n${fmt(d(1))};Uber *Viagem;-23,90\n${fmt(d(1))};Padaria Central;-18,50\n${fmt(d(2))};Pix recebido Maria;250,00\n${fmt(d(3))};Farmácia São João;-64,30\n${fmt(d(3))};Spotify;-23,90\n${fmt(d(4))};Supermercado Assaí;-212,45`, 'exemplo.csv');
}

/* ---------- Eventos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, id = b.dataset.id;
  if (a === 'tab') { tab = b.dataset.tab; sub = null; } else if (a === 'goto') { sub = b.dataset.to; if (tab !== 'more') tab = 'more'; }
  else if (a === 'back') sub = null;
  else if (a === 'mprev' || a === 'mnext') { const d = new Date(ym.y, ym.m + (a === 'mnext' ? 1 : -1), 1); ym = { y: d.getFullYear(), m: d.getMonth() }; }
  else if (a === 'filtro') filtro = b.dataset.f;
  else if (a === 'new') return txSheet();
  else if (a === 'edit') return txSheet(id);
  else if (a === 'close') return closeSheet();
  else if (a === 'limit') { const c = catOf(id); return valueSheet(c.nome, 'Limite mensal', String(db.budgets[id]).replace('.', ','), v => { db.budgets[id] = v; db.prefs.catColors[id] = $('#v-cor').value; },
    `<div class="field"><label>Cor da categoria</label><input type="color" id="v-cor" value="${c.cor}"></div>`); }
  else if (a === 'aporte') { const g = db.goals.find(x => x.id === id); return valueSheet('Aportar em ' + g.nome, 'Valor do aporte', '', v => { g.atual += v; toast('Aporte registrado'); }); }
  else if (a === 'newgoal') return newGoal();
  else if (a === 'pay') { const bl = db.bills.find(x => x.id === id); db.paid[id + ym.y + ym.m] = true;
    db.tx.push({ id: 't' + Date.now(), data: TODAY, desc: bl.nome, valor: -bl.valor, cat: bl.cat, conta: 'a1' }); save(); toast('Conta paga e lançada'); }
  else if (a === 'custom') return customSheet();
  else if (a === 'ctab') return customSheet(b.dataset.t);
  else if (a === 'wtoggle' || a === 'wup' || a === 'wdown' || a === 'wreset') { const P = db.prefs;
    if (a === 'wtoggle') P.hidden = P.hidden.includes(id) ? P.hidden.filter(x => x !== id) : [...P.hidden, id];
    else if (a === 'wreset') { P.order = WIDGETS.map(w => w.id); P.hidden = DEF_HIDDEN.slice(); }
    else { const i = P.order.indexOf(id), j = i + (a === 'wup' ? -1 : 1); if (j >= 0 && j < P.order.length) [P.order[i], P.order[j]] = [P.order[j], P.order[i]]; }
    save(); customSheet('cards'); render(); return; }
  else if (a === 'preset') { const pr = PRESETS.find(x => x.id === id); db.prefs.theme = themeOf(pr); applyTheme(); save(); customSheet('cores'); render(); return; }
  else if (a === 'histsim') return histSheet();
  else if (a === 'sim') { db = { ...seed(+b.dataset.d), prefs: db.prefs }; save(); closeSheet(); sub = null; tab = 'home'; ym = { y: today.getFullYear(), m: today.getMonth() }; toast('Histórico recriado'); }
  else if (a === 'diag') return diag();
  else if (a === 'demo') return demo();
  else if (a === 'reset') { db = { ...seed(), prefs: db.prefs }; save(); sub = null; toast('Dados restaurados'); }
  render();
});
render();
})();
