/* CM Finanças — protótipo navegável. Dados fictícios em localStorage. */
(() => {
const KEY = 'cm-financas-proto-v3';
const $ = s => document.querySelector(s);
const brl = n => (Math.round(n * 100) / 100 + 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const today = new Date();
const TODAY = iso(today.getFullYear(), today.getMonth(), today.getDate());
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const DIAS = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const ic = (d, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}">${d}</svg>`;
const ICON = {
  home: ic('<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', 22),
  list: ic('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', 22),
  wallet: ic('<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16 15h2M6 6l9-3v3"/>', 22),
  pie: ic('<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>', 22),
  more: ic('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', 22),
  plus: ic('<path d="M12 5v14M5 12h14"/>', 24),
  left: ic('<path d="M15 6l-6 6 6 6"/>', 16), right: ic('<path d="M9 6l6 6-6 6"/>', 16),
  upload: ic('<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>'),
  bill: ic('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  chat: ic('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
  reset: ic('<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>'),
  card: ic('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h3"/>', 18),
  swap: ic('<path d="M7 7h12l-3-3M17 17H5l3 3"/>', 18),
  edit: ic('<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>', 16),
  sliders: ic('<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>', 18),
};

/* ---------- Categorias ---------- */
const CATS = [
  { id: 'salario', nome: 'Salário', cor: '#4f7a4a', tipo: 'in' },
  { id: 'rendim', nome: 'Rendimentos', cor: '#7d9a6b', tipo: 'in' },
  { id: 'extra', nome: 'Renda extra', cor: '#a3b18a', tipo: 'in' },
  { id: 'moradia', nome: 'Moradia', cor: '#3f4c39', tipo: 'out', limite: 3200 },
  { id: 'mercado', nome: 'Mercado', cor: '#b18a52', tipo: 'out', limite: 1500 },
  { id: 'restaur', nome: 'Restaurantes', cor: '#c9a66b', tipo: 'out', limite: 700 },
  { id: 'transp', nome: 'Transporte', cor: '#6b7d8a', tipo: 'out', limite: 600 },
  { id: 'saude', nome: 'Saúde', cor: '#b5838d', tipo: 'out', limite: 900 },
  { id: 'lazer', nome: 'Lazer', cor: '#7d5a3c', tipo: 'out', limite: 700 },
  { id: 'educ', nome: 'Educação', cor: '#6f8f8a', tipo: 'out', limite: 400 },
  { id: 'assin', nome: 'Assinaturas', cor: '#8a9a7b', tipo: 'out', limite: 250 },
  { id: 'compras', nome: 'Compras', cor: '#9c8f7a', tipo: 'out', limite: 1000 },
  { id: 'outros', nome: 'Outros', cor: '#c4bcae', tipo: 'out', limite: 300 },
  { id: 'fatura', nome: 'Pagamento de fatura', cor: '#9c8f7a', tipo: 'sys' },
  { id: 'transf', nome: 'Transferência', cor: '#6b7d8a', tipo: 'sys' },
];
const REGRAS = [
  ['uber|99|posto|shell|ipiranga|metro', 'transp'], ['mercado|assai|carrefour|pao de|supermerc|atacad', 'mercado'],
  ['ifood|restaur|padaria|lanch|burger|pizza|cafe', 'restaur'], ['netflix|spotify|youtube|prime|disney|icloud', 'assin'],
  ['farmac|drogar|consulta|unimed|laborat', 'saude'], ['aluguel|condom|energia|luz|agua|internet|vivo|claro', 'moradia'],
  ['cinema|show|ingresso|viagem|hotel', 'lazer'], ['curso|escola|faculdade|livro', 'educ'], ['salario|salário|folha', 'salario'],
  ['rendimento|cdb|tesouro|dividendo', 'rendim'], ['amazon|shopee|mercado livre|magalu|zara|renner|notebook|geladeira', 'compras'],
];
const catOf = id => { const c = CATS.find(x => x.id === id) || CATS.find(x => x.id === 'outros'); const o = db && db.prefs && db.prefs.catColors && db.prefs.catColors[c.id]; return o ? { ...c, cor: o } : c; };
const sugere = desc => { const d = desc.toLowerCase(); for (const [re, id] of REGRAS) if (new RegExp(re).test(d)) return id; return null; };

/* ---------- Personalização ---------- */
const WIDGETS = [
  { id: 'saldo', nome: 'Saldo total' },
  { id: 'saldos', nome: 'Saldo por conta bancária' },
  { id: 'cartoes', nome: 'Cartões: limite e faturas' },
  { id: 'resumo', nome: 'Receitas, despesas e resultado do mês' },
  { id: 'evolucao', nome: 'Evolução (receitas × despesas)' },
  { id: 'gastos', nome: 'Gastos por categoria' },
  { id: 'orcamento', nome: 'Resumo do orçamento' },
  { id: 'ultimos', nome: 'Últimos lançamentos' },
  { id: 'contas', nome: 'Próximas contas a pagar' },
  { id: 'metas', nome: 'Progresso das metas' },
  { id: 'cm', nome: 'Convite da CM (diagnóstico)' },
];
const DEF_HIDDEN = ['orcamento', 'ultimos', 'metas'];
const PRESETS = [
  { id: 'oliva', nome: 'Oliva CM', p: '#3f4c39', a: '#b18a52', bg: '#f8f6f1' },
  { id: 'oceano', nome: 'Oceano', p: '#1f4e5f', a: '#d08c3c', bg: '#f4f7f8' },
  { id: 'vinho', nome: 'Vinho', p: '#6b2d3c', a: '#b8935a', bg: '#faf6f4' },
  { id: 'violeta', nome: 'Violeta', p: '#4b3f72', a: '#d29a5c', bg: '#f7f5fa' },
  { id: 'grafite', nome: 'Grafite', p: '#2e3440', a: '#c28b4a', bg: '#f5f5f4' },
];
const COLORS = ['#4f7a4a', '#3f4c39', '#2f6f8f', '#6a4c93', '#b5838d', '#a4553f', '#b18a52', '#7d5a3c', '#2e3440', '#6b7d8a'];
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

/* ---------- Datas e lógica de cartão (competência, fechamento, vencimento) ---------- */
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return { y, m: m - 1, d }; };
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
const addM = (y, m, k) => { const t = y * 12 + m + k; return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 }; };
const ymKey = (y, m) => `${y}-${pad(m + 1)}`;
const keyParts = k => { const [y, m] = k.split('-').map(Number); return { y, m: m - 1 }; };
const keyAdd = (key, k) => { const p = keyParts(key), a = addM(p.y, p.m, k); return ymKey(a.y, a.m); };
const addMonths = (s, k) => { const { y, m, d } = parseISO(s), a = addM(y, m, k); return iso(a.y, a.m, Math.min(d, dim(a.y, a.m))); };
const fmtD = s => s.split('-').reverse().slice(0, 2).join('/');
const mesAno = k => { const p = keyParts(k); return `${MESES[p.m].slice(0, 3)}/${p.y}`; };
/* A fatura é identificada pelo mês de fechamento (competência). Compra até o dia de fechamento entra na fatura do mês; depois, na seguinte. */
const faturaFor = (data, card) => { const { y, m, d } = parseISO(data), a = addM(y, m, d > card.fecha ? 1 : 0); return ymKey(a.y, a.m); };
const fechaDe = (key, card) => { const p = keyParts(key); return iso(p.y, p.m, Math.min(card.fecha, dim(p.y, p.m))); };
const vencDe = (key, card) => { const p = keyParts(key), a = addM(p.y, p.m, card.vence > card.fecha ? 0 : 1); return iso(a.y, a.m, Math.min(card.vence, dim(a.y, a.m))); };
const cardOf = id => db.cards.find(c => c.id === id);
const accOf = id => db.accounts.find(a => a.id === id);
function parcelasDe(c, card) {
  card = card || cardOf(c.cartao); if (!card) return [];
  const base = faturaFor(c.data, card), v = Math.round(c.total / c.n * 100) / 100, out = []; let soma = 0;
  for (let i = 0; i < c.n; i++) { const val = i === c.n - 1 ? Math.round((c.total - soma) * 100) / 100 : v; soma += val;
    out.push({ id: c.id + '#' + (i + 1), cid: c.id, data: addMonths(c.data, i), desc: c.n > 1 ? `${c.desc} (${i + 1}/${c.n})` : c.desc, valor: -val, cat: c.cat, cartao: card.id, fat: keyAdd(base, i), parcela: i + 1, n: c.n }); }
  return out;
}

/* ---------- Dados ---------- */
function seed(days = 400) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const accounts = [
    { id: 'a1', nome: 'Conta Corrente', banco: 'Banco Verde', tipo: 'corrente', cor: '#4f7a4a', inicial: 800 },
    { id: 'a2', nome: 'Conta Digital', banco: 'Banco Roxo', tipo: 'corrente', cor: '#6a4c93', inicial: 400 },
    { id: 'a3', nome: 'Poupança', banco: 'Banco Verde', tipo: 'poupanca', cor: '#b18a52', inicial: 5000 },
    { id: 'a4', nome: 'Carteira', banco: 'Dinheiro', tipo: 'carteira', cor: '#7d5a3c', inicial: 600 },
  ];
  const cards = [
    { id: 'c1', nome: 'Platinum', banco: 'Banco Ouro', bandeira: 'Visa', final: '4821', limite: 12000, fecha: 20, vence: 27, conta: 'a1', cor: '#2f3e46' },
    { id: 'c2', nome: 'Roxo Gold', banco: 'Banco Roxo', bandeira: 'Mastercard', final: '9034', limite: 6000, fecha: 5, vence: 12, conta: 'a2', cor: '#6a4c93' },
  ];
  const tx = [], compras = []; let n = 0;
  const add = (data, desc, valor, cat, conta, extra) => tx.push({ id: 't' + (n++), data, desc, valor, cat, conta, ...extra });
  const buy = (data, desc, total, cat, cartao, np = 1) => compras.push({ id: 'p' + (n++), cartao, data, desc, total, n: np, cat });
  for (let k = 13; k >= 0; k--) {
    const d0 = new Date(today.getFullYear(), today.getMonth() - k, 1), y = d0.getFullYear(), m = d0.getMonth();
    const last = k === 0 ? today.getDate() : dim(y, m);
    const put = (dia, ...a) => { if (dia <= last) add(iso(y, m, dia), ...a); };
    const buyp = (dia, ...a) => { if (dia <= last) buy(iso(y, m, dia), ...a); };
    put(1, 'Salário', 8500, 'salario', 'a1');
    if (k % 2 === 0) put(12, 'Rendimento CDB', 95 + Math.round(rnd() * 40), 'rendim', 'a3');
    if (k === 2 || k === 7) put(18, 'Freelance — projeto site', 1800, 'extra', 'a2');
    if (6 <= last) { const g = 'x' + (n++); add(iso(y, m, 6), 'Conta Corrente → Conta Digital', -1200, 'transf', 'a1', { transf: g }); add(iso(y, m, 6), 'Conta Corrente → Conta Digital', 1200, 'transf', 'a2', { transf: g }); }
    if (7 <= last) { const g = 'x' + (n++); add(iso(y, m, 7), 'Conta Corrente → Poupança', -800, 'transf', 'a1', { transf: g }); add(iso(y, m, 7), 'Conta Corrente → Poupança', 800, 'transf', 'a3', { transf: g }); }
    put(10, 'Aluguel', -2200, 'moradia', 'a1'); put(10, 'Condomínio', -650, 'moradia', 'a1');
    put(15, 'Energia elétrica', -(190 + Math.round(rnd() * 70)), 'moradia', 'a1'); put(20, 'Internet fibra', -119.9, 'moradia', 'a1');
    put(28, 'Plano de saúde', -480, 'saude', 'a1'); put(25, 'Celular', -99, 'assin', 'a1'); put(12, 'Academia', -120, 'saude', 'a2');
    put(9, 'Padaria (dinheiro)', -(12 + Math.round(rnd() * 18)), 'restaur', 'a4');
    buyp(8, 'Netflix', 44.9, 'assin', 'c1'); buyp(8, 'Spotify', 23.9, 'assin', 'c2');
    [3, 9, 14, 21, 27].forEach(d => buyp(d, pick(['Supermercado Pão de Açúcar', 'Atacadão', 'Carrefour', 'Mercado do bairro', 'Assaí']), 150 + Math.round(rnd() * 260), 'mercado', 'c1'));
    [2, 6, 11, 16, 22, 26].forEach(d => buyp(d, pick(['iFood', 'Restaurante Sabor', 'Padaria Central', 'Burger House', 'Pizzaria Napoli']), 35 + Math.round(rnd() * 95), 'restaur', rnd() > .6 ? 'c2' : 'c1'));
    [4, 13, 19, 25].forEach(d => buyp(d, pick(['Uber', '99 Pop', 'Posto Shell', 'Posto Ipiranga']), 22 + Math.round(rnd() * 120), 'transp', 'c1'));
    if (rnd() > .4) buyp(17, 'Farmácia Drogaria', 40 + Math.round(rnd() * 120), 'saude', 'c2');
    if (rnd() > .5) buyp(23, 'Cinema + jantar', 90 + Math.round(rnd() * 140), 'lazer', 'c2');
    if (rnd() > .4) buyp(18, 'Amazon', 60 + Math.round(rnd() * 260), 'compras', 'c2');
    if (k === 0) buyp(2, 'Show — ingresso', 280, 'lazer', 'c2');
  }
  const mAgo = (k, d) => { const a = addM(today.getFullYear(), today.getMonth(), -k); return iso(a.y, a.m, d); };
  buy(mAgo(3, 12), 'Notebook', 4500, 'compras', 'c1', 10); buy(mAgo(5, 8), 'Geladeira', 3600, 'compras', 'c1', 12);
  buy(mAgo(2, 15), 'Viagem de férias', 3000, 'lazer', 'c2', 6); buy(mAgo(1, 3), 'Curso de inglês', 1800, 'educ', 'c2', 6);
  const cut = new Date(today.getTime() - days * 864e5), cutoff = iso(cut.getFullYear(), cut.getMonth(), cut.getDate());
  const T = tx.filter(t => t.data >= cutoff), C = compras.filter(c => c.data >= cutoff && c.data <= TODAY);
  const faturas = {};
  cards.forEach(card => { const tot = {}; C.filter(c => c.cartao === card.id).forEach(c => parcelasDe(c, card).forEach(p => { tot[p.fat] = (tot[p.fat] || 0) - p.valor; }));
    Object.keys(tot).forEach(key => { const v = vencDe(key, card); if (v < TODAY) { const id = 'tf' + (n++);
      T.push({ id, data: v, desc: `Fatura ${card.nome} ${mesAno(key)}`, valor: -Math.round(tot[key] * 100) / 100, cat: 'fatura', conta: card.conta, fatura: { cartao: card.id, key } }); faturas[card.id + '|' + key] = { paga: true, em: v, conta: card.conta, txId: id }; } }); });
  const bills = [
    { id: 'b1', nome: 'Aluguel', dia: 10, valor: 2200, cat: 'moradia', conta: 'a1' }, { id: 'b2', nome: 'Condomínio', dia: 10, valor: 650, cat: 'moradia', conta: 'a1' },
    { id: 'b3', nome: 'Energia elétrica', dia: 15, valor: 230, cat: 'moradia', conta: 'a1' }, { id: 'b4', nome: 'Internet fibra', dia: 20, valor: 119.9, cat: 'moradia', conta: 'a1' },
    { id: 'b6', nome: 'Plano de saúde', dia: 28, valor: 480, cat: 'saude', conta: 'a1' },
    { id: 'b7', nome: 'Celular', dia: 25, valor: 99, cat: 'assin', conta: 'a1' },
  ];
  const goals = [
    { id: 'g1', nome: 'Reserva de emergência', alvo: 30000, atual: 14200, prazo: 'dez/2027' },
    { id: 'g2', nome: 'Viagem de férias', alvo: 8000, atual: 3100, prazo: 'jul/2027' },
    { id: 'g3', nome: 'Entrada do carro', alvo: 25000, atual: 4800, prazo: 'dez/2028' },
  ];
  return { accounts, cards, compras: C, tx: T, faturas, bills, goals, budgets: Object.fromEntries(CATS.filter(c => c.limite).map(c => [c.id, c.limite])), paid: {}, prefs: normPrefs() };
}
let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!db || !db.tx || !db.cards) db = seed();
db.prefs = normPrefs(db.prefs);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
applyTheme();

/* ---------- Derivados ---------- */
let tab = 'home', sub = null, ym = { y: today.getFullYear(), m: today.getMonth() };
let filtro = 'todos', busca = '', acc = 'all', accSeg = 'contas', planSeg = 'orc', det = null, fk = null, impAcc = null, goTop = false;
const monthOf = t => t.data.slice(0, 7) === ymKey(ym.y, ym.m);
const isFlux = t => !t.transf && !t.fatura;
const sum = a => a.reduce((s, t) => s + t.valor, 0);
const saldo = a => Math.round((a.inicial + sum(db.tx.filter(t => t.conta === a.id))) * 100) / 100;
const allTx = () => { const o = db.tx.slice(); db.compras.forEach(c => parcelasDe(c).forEach(p => o.push(p))); return o; };
const scope = () => { let l = allTx(); if (acc.startsWith('a:')) l = l.filter(t => t.conta === acc.slice(2)); else if (acc.startsWith('c:')) l = l.filter(t => t.cartao === acc.slice(2)); return l; };
const gastosPorCat = list => { const o = {}; list.filter(t => t.valor < 0).forEach(t => o[t.cat] = (o[t.cat] || 0) + -t.valor); return o; };
const paga = (card, key) => !!db.faturas[card.id + '|' + key];
function cardStats(card) {
  const atual = faturaFor(TODAY, card); let usado = 0, fechada = 0, aberta = 0, futuras = 0;
  db.compras.filter(c => c.cartao === card.id).forEach(c => parcelasDe(c, card).forEach(p => { if (paga(card, p.fat)) return; const v = -p.valor; usado += v;
    if (p.fat < atual) fechada += v; else if (p.fat === atual) aberta += v; else futuras += v; }));
  return { atual, usado, fechada, aberta, futuras, disp: card.limite - usado };
}
function keysOf(card) { const ks = new Set([faturaFor(TODAY, card)]); db.compras.filter(c => c.cartao === card.id).forEach(c => parcelasDe(c, card).forEach(p => ks.add(p.fat))); return [...ks].sort(); }
function faturaInfo(card, key) {
  const parcelas = []; db.compras.filter(c => c.cartao === card.id).forEach(c => parcelasDe(c, card).forEach(p => { if (p.fat === key) parcelas.push(p); }));
  parcelas.sort((a, b) => b.data.localeCompare(a.data));
  const total = Math.round(-sum(parcelas) * 100) / 100, fecha = fechaDe(key, card), venc = vencDe(key, card), atual = faturaFor(TODAY, card), pg = db.faturas[card.id + '|' + key];
  const status = pg ? 'paga' : key > atual ? 'futura' : TODAY > venc ? 'vencida' : TODAY > fecha ? 'fechada' : 'aberta';
  return { key, parcelas, total, fecha, venc, status, pg };
}

/* ---------- Componentes ---------- */
const dot = c => `<div class="dot" style="background:${c.cor}">${esc(c.nome.slice(0, 2))}</div>`;
const dotc = cor => `<i class="cd" style="background:${cor}"></i>`;
const ini = s => esc(s.trim().slice(0, 2));
const TIPOS = { corrente: 'Conta corrente', poupanca: 'Poupança', carteira: 'Carteira', investimento: 'Investimentos' };
const fmtDay = d => { const dt = new Date(d + 'T12:00:00'); return d === TODAY ? 'Hoje' : `${DIAS[dt.getDay()]}, ${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}`; };
const origemOf = t => t.cartao ? cardOf(t.cartao) : accOf(t.conta);
const txItem = t => {
  const o = origemOf(t), org = o ? `${dotc(o.cor)}${esc(o.nome)}` : '', sg = t.valor > 0 ? '+' : '−'; let av, sub, cls = '';
  if (t.transf) { av = `<div class="dot" style="background:#6b7d8a">${ICON.swap}</div>`; sub = `Transferência · ${org}`; cls = 'muted'; }
  else if (t.fatura) { av = `<div class="dot" style="background:#9c8f7a">${ICON.card}</div>`; sub = `Pagamento de fatura · ${org}`; cls = 'muted'; }
  else { const c = catOf(t.cat); av = dot(c); sub = `${esc(c.nome)} · ${org}`; cls = t.valor > 0 ? 'pos' : ''; }
  return `<div class="item" data-act="edit" data-id="${t.id}">${av}<div class="mid"><b>${esc(t.desc)}</b><span>${sub}</span></div><div class="val ${cls}">${sg}${brl(Math.abs(t.valor)).replace(/^-/, '')}</div></div>`;
};
const chipsFiltro = () => {
  if (acc !== 'all' && !(acc.startsWith('a:') ? accOf(acc.slice(2)) : cardOf(acc.slice(2)))) acc = 'all';
  return `<div class="chips scroll"><button class="chip ${acc === 'all' ? 'on' : ''}" data-act="acc" data-v="all">Tudo</button>${db.accounts.map(a => `<button class="chip ${acc === 'a:' + a.id ? 'on' : ''}" data-act="acc" data-v="a:${a.id}">${dotc(a.cor)}${esc(a.nome)}</button>`).join('')}${db.cards.map(c => `<button class="chip ${acc === 'c:' + c.id ? 'on' : ''}" data-act="acc" data-v="c:${c.id}">${dotc(c.cor)}${esc(c.nome)}</button>`).join('')}</div>`;
};

function donut(data, total) {
  const R = 52, C = 2 * Math.PI * R; let off = 0;
  const segs = data.map(([id, v]) => { const len = (v / total) * C; const s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${catOf(id).cor}" stroke-width="20" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`; off += len; return s; }).join('');
  return `<svg viewBox="0 0 140 140" width="132" height="132" style="stroke-width:20;stroke-linecap:butt;flex:none">${segs}<text x="70" y="66" text-anchor="middle" style="fill:#6b6b63;stroke:none;font:11px Inter">Gastos</text><text x="70" y="84" text-anchor="middle" style="fill:var(--olive-dark);stroke:none;font:600 14px Inter">${brl(total).replace(/\s/g, ' ')}</text></svg>`;
}
const D1 = 864e5, noon = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12), isoD = d => iso(d.getFullYear(), d.getMonth(), d.getDate()), ddmm = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
function periodo() {
  const base = scope().filter(isFlux); if (!base.length) return null;
  const first = base.reduce((m, t) => t.data < m ? t.data : m, '9999-99-99'), start = new Date(first + 'T12:00:00');
  const eom = new Date(ym.y, ym.m + 1, 0, 12), end = eom > noon(today) ? noon(today) : eom;
  const span = Math.round((end - start) / D1) + 1; if (span < 1) return null;
  const b = []; let titulo;
  if (span >= 60) {
    const meses = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1, n = Math.min(6, meses);
    for (let i = n - 1; i >= 0; i--) { const d = new Date(end.getFullYear(), end.getMonth() - i, 1), y = d.getFullYear(), m = d.getMonth(); b.push({ label: MESES[m].slice(0, 3), de: iso(y, m, 1), ate: iso(y, m, dim(y, m)) }); }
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
  b.forEach(x => { x.parcial = x.ate > isoD(end); const l = base.filter(t => t.data >= x.de && t.data <= x.ate); x.r = sum(l.filter(t => t.valor > 0)); x.d = -sum(l.filter(t => t.valor < 0)); });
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

/* ---------- Painel ---------- */
const card = (titulo, small, body) => `<div class="card"><h3>${titulo}${small ? `<small>${small}</small>` : ''}</h3>${body}</div>`;
const link = (a, extra, t) => `<span data-act="${a}" ${extra} style="cursor:pointer;color:var(--olive-dark)">${t}</span>`;
const hero = (l1, big, l2) => `<div class="card hero"><div class="lbl">${l1}</div><div class="big">${big}</div><div class="lbl">${l2}</div></div>`;
const aRow = (a, extra = '') => { return `<div class="item" data-act="openacc" data-id="${a.id}"><div class="dot" style="background:${a.cor}">${ini(a.banco)}</div><div class="mid"><b>${esc(a.nome)}</b><span>${esc(a.banco)} · ${TIPOS[a.tipo]}</span></div><div class="val ${saldo(a) < 0 ? 'neg' : ''}">${brl(saldo(a))}</div></div>`; };
const usoBar = (st, card) => { const sc = Math.max(card.limite, st.usado); return `<div class="lbar"><i style="width:${(st.fechada + st.aberta) / sc * 100}%;background:var(--olive-dark)"></i><i style="width:${st.futuras / sc * 100}%;background:var(--gold)"></i></div>`; };
const WR = {
  saldo: () => { const tf = db.cards.reduce((s, c) => { const st = cardStats(c); return s + st.fechada + st.aberta; }, 0);
    if (acc.startsWith('c:')) { const c = cardOf(acc.slice(2)), st = cardStats(c); return hero(`Limite disponível · ${esc(c.nome)}`, brl(st.disp), `Usado ${brl(st.usado)} de ${brl(c.limite)}`); }
    if (acc.startsWith('a:')) { const a = accOf(acc.slice(2)); return hero(`Saldo · ${esc(a.nome)}`, brl(saldo(a)), esc(a.banco)); }
    return hero('Saldo total em contas', brl(db.accounts.reduce((s, a) => s + saldo(a), 0)), `${db.accounts.length} contas · faturas a pagar: ${brl(tf)}`); },
  saldos: () => card('Minhas contas', link('goto', 'data-to="acc"', 'gerenciar'), db.accounts.map(a => aRow(a)).join('') || '<div class="empty">Nenhuma conta cadastrada.</div>'),
  cartoes: () => card('Cartões de crédito', link('goto', 'data-to="cards"', 'ver todos'), db.cards.map(c => { const st = cardStats(c), fi = faturaInfo(c, st.atual);
    return `<div class="cmini" data-act="opencard" data-id="${c.id}"><div class="cm-top"><span class="chipc" style="background:${c.cor}">${esc(c.nome)} ••${esc(c.final)}</span><b>${brl(st.aberta + st.fechada)}</b></div>${usoBar(st, c)}<div class="cm-foot"><span>Disponível ${brl(st.disp)}</span><span>Vence ${fmtD(fi.venc)}</span></div></div>`; }).join('') || '<div class="empty">Nenhum cartão cadastrado.</div>'),
  resumo: l => { const r = sum(l.filter(t => t.valor > 0)), d = -sum(l.filter(t => t.valor < 0));
    return card('Resumo do mês', MESES[ym.m], `<div class="tiles"><div><span>Receitas</span><b class="pos">${brl(r)}</b></div><div><span>Despesas</span><b>${brl(d)}</b></div><div><span>Resultado</span><b class="${r - d < 0 ? 'neg' : 'pos'}">${brl(r - d)}</b></div></div>`); },
  evolucao: () => { const c = bars(); return card(c.titulo, '', c.html); },
  gastos: l => { const des = -sum(l.filter(t => t.valor < 0)), g = Object.entries(gastosPorCat(l)).sort((a, b) => b[1] - a[1]), top = g.slice(0, 5), resto = g.slice(5).reduce((s, x) => s + x[1], 0); if (resto) top.push(['outros', resto]);
    return card('Para onde foi o dinheiro', MESES[ym.m], des ? `<div class="donut-wrap">${donut(top, g.reduce((s, x) => s + x[1], 0))}<div class="legend">${top.map(([id, v]) => `<div><i style="background:${catOf(id).cor}"></i>${esc(catOf(id).nome)}<em>${Math.round(v / des * 100)}%</em></div>`).join('')}</div></div>` : '<div class="empty">Sem despesas neste mês.</div>'); },
  orcamento: () => { const l = fluxMonth(), gp = gastosPorCat(l), cats = CATS.filter(c => c.tipo === 'out' && db.budgets[c.id] != null), lim = cats.reduce((s, c) => s + db.budgets[c.id], 0), gas = cats.reduce((s, c) => s + (gp[c.id] || 0), 0), p = Math.min(100, gas / lim * 100);
    const top = cats.map(c => ({ c, pc: (gp[c.id] || 0) / db.budgets[c.id] * 100 })).sort((a, b) => b.pc - a.pc).slice(0, 3);
    return card('Orçamento', link('plan', 'data-v="orc"', 'detalhes'), `<div class="small muted">${brl(gas)} de ${brl(lim)}</div><div class="bar" style="margin:6px 0 10px"><i class="${gas > lim ? 'over' : p > 85 ? 'warn' : ''}" style="width:${p}%"></i></div>${top.map(({ c, pc }) => `<div class="mini"><span>${esc(c.nome)}</span><div class="bar"><i class="${pc > 100 ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%"></i></div><em>${Math.round(pc)}%</em></div>`).join('')}`); },
  ultimos: (l, raw) => card('Últimos lançamentos', link('tab', 'data-tab="tx"', 'ver todos'), raw.filter(t => !(t.transf && t.valor > 0)).sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id)).slice(0, 5).map(txItem).join('') || '<div class="empty">Nenhum lançamento.</div>'),
  contas: () => card('Próximas contas', link('goto', 'data-to="bills"', 'ver todas'), db.bills.filter(b => !db.paid[b.id + ym.y + ym.m]).slice(0, 3).map(billRow).join('') || '<div class="empty">Tudo pago por aqui.</div>'),
  metas: () => card('Metas', link('plan', 'data-v="metas"', 'ver todas'), db.goals.map(g => { const p = Math.min(100, g.atual / g.alvo * 100); return `<div class="mini wide"><span>${esc(g.nome)}</span><div class="bar"><i style="width:${p}%"></i></div><em>${Math.round(p)}%</em></div>`; }).join('')),
  cm: () => `<div class="card cm"><h3>Quer ajuda de quem entende?</h3><p>A CM Soluções Financeiras pode analisar seus números e montar um plano sob medida.</p><button class="btn gold" data-act="diag">Pedir diagnóstico financeiro</button></div>`,
};
const fluxMonth = () => allTx().filter(monthOf).filter(isFlux);
function vHome() {
  const raw = scope().filter(monthOf), l = raw.filter(isFlux), P = db.prefs;
  const body = P.order.filter(id => !P.hidden.includes(id)).map(id => WR[id](l, raw)).join('') || `<div class="empty">Nenhum card ativo no painel.<br><br><button class="btn" data-act="custom">Personalizar painel</button></div>`;
  return chipsFiltro() + body;
}

/* ---------- Lançamentos ---------- */
function vTx() {
  const raw = scope().filter(monthOf); let l = raw.slice();
  if (acc === 'all') l = l.filter(t => !(t.transf && t.valor > 0));
  const fl = raw.filter(isFlux), rec = sum(fl.filter(t => t.valor > 0)), des = -sum(fl.filter(t => t.valor < 0));
  if (filtro === 'in') l = l.filter(t => t.valor > 0 && isFlux(t)); if (filtro === 'out') l = l.filter(t => t.valor < 0 && isFlux(t));
  if (busca) l = l.filter(t => (t.desc + catOf(t.cat).nome).toLowerCase().includes(busca.toLowerCase()));
  l.sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  let h = '', last = ''; l.forEach(t => { if (t.data !== last) { h += `<div class="day">${fmtDay(t.data)}</div>`; last = t.data; } h += txItem(t); });
  return `${chipsFiltro()}<input class="search" id="q" placeholder="Buscar lançamento ou categoria" value="${esc(busca)}">
    <div class="chips">${[['todos', 'Todos'], ['in', 'Receitas'], ['out', 'Despesas']].map(([k, n]) => `<button class="chip ${filtro === k ? 'on' : ''}" data-act="filtro" data-f="${k}">${n}</button>`).join('')}</div>
    <div class="small muted" style="margin:6px 2px 0">Receitas <b class="pos">${brl(rec)}</b> · Despesas <b>${brl(des)}</b></div>
    <div>${h || '<div class="empty">Nenhum lançamento encontrado.</div>'}</div><button class="fab" data-act="new" aria-label="Novo lançamento">${ICON.plus}</button>`;
}

/* ---------- Contas e cartões ---------- */
const segv = (cur, items, act) => `<div class="seg">${items.map(([k, n]) => `<button class="${cur === k ? 'on' : ''}" data-act="${act}" data-v="${k}">${n}</button>`).join('')}</div>`;
const thisMonth = t => t.data.slice(0, 7) === ymKey(today.getFullYear(), today.getMonth());
function vAcc() {
  if (det) return det.tipo === 'acc' ? vAccDet() : vCardDet();
  return segv(accSeg, [['contas', 'Contas'], ['cartoes', 'Cartões']], 'aseg') + (accSeg === 'contas' ? vContas() : vCartoes());
}
function vContas() {
  const tot = db.accounts.reduce((s, a) => s + saldo(a), 0);
  return `${hero('Saldo total em contas', brl(tot), `${db.accounts.length} contas`)}
    ${db.accounts.map(a => { const l = db.tx.filter(t => t.conta === a.id && thisMonth(t) && isFlux(t)), r = sum(l.filter(t => t.valor > 0)), d = -sum(l.filter(t => t.valor < 0));
      return `<div class="card acc" data-act="openacc" data-id="${a.id}" style="border-left:5px solid ${a.cor}"><div class="acc-top"><div class="dot" style="background:${a.cor}">${ini(a.banco)}</div><div class="mid"><b>${esc(a.nome)}</b><span>${esc(a.banco)} · ${TIPOS[a.tipo]}</span></div><div class="val ${saldo(a) < 0 ? 'neg' : ''}">${brl(saldo(a))}</div></div>
      <div class="acc-foot"><span>Entradas no mês <b class="pos">${brl(r)}</b></span><span>Saídas <b>${brl(d)}</b></span></div></div>`; }).join('')}
    <div class="actions"><button class="btn ghost" data-act="transfer">${ICON.swap} Transferir</button><button class="btn" data-act="newacc">Adicionar conta</button></div>`;
}
function cardTile(c, click) {
  const st = cardStats(c), fi = faturaInfo(c, st.atual), pct = Math.round(st.usado / c.limite * 100);
  return `<div class="ccard" style="--c:${c.cor}" ${click ? `data-act="opencard" data-id="${c.id}"` : ''}>
    <div class="cc-top"><b>${esc(c.nome)}</b><span>${esc(c.bandeira)}</span></div><div class="cc-num">•••• •••• •••• ${esc(c.final)}<em>${esc(c.banco)}</em></div>
    <div class="cc-bar"><i style="width:${Math.min(100, pct)}%"></i></div>
    <div class="cc-row"><div><span>Usado (${pct}%)</span><b>${brl(st.usado)}</b></div><div><span>Disponível</span><b>${brl(st.disp)}</b></div><div><span>Fatura atual</span><b>${brl(st.aberta)}</b></div></div>
    <div class="cc-foot">Fecha ${fmtD(fi.fecha)} · Vence ${fmtD(fi.venc)}</div></div>`;
}
function vCartoes() {
  const L = db.cards.reduce((s, c) => s + c.limite, 0), st = db.cards.map(cardStats), U = st.reduce((s, x) => s + x.usado, 0), A = st.reduce((s, x) => s + x.fechada + x.aberta, 0);
  return `${db.cards.length ? `<div class="card"><h3>Visão geral dos cartões</h3><div class="tiles"><div><span>Limite total</span><b>${brl(L)}</b></div><div><span>Usado</span><b>${brl(U)}</b></div><div><span>Disponível</span><b class="${L - U < 0 ? 'neg' : 'pos'}">${brl(L - U)}</b></div></div>
      <div class="bar" style="margin:12px 0 6px"><i class="${U > L ? 'over' : U / L > .85 ? 'warn' : ''}" style="width:${Math.min(100, U / L * 100)}%"></i></div><div class="small muted">Faturas a pagar agora: <b>${brl(A)}</b> · parcelas futuras: <b>${brl(U - A)}</b></div></div>` : ''}
    ${db.cards.map(c => cardTile(c, true)).join('') || '<div class="empty">Nenhum cartão cadastrado ainda.</div>'}<div class="actions"><button class="btn" data-act="newcard">Adicionar cartão</button></div>`;
}
function vAccDet() {
  const a = accOf(det.id); if (!a) { det = null; return vAcc(); }
  const l = db.tx.filter(t => t.conta === a.id && thisMonth(t) && isFlux(t)), r = sum(l.filter(t => t.valor > 0)), d = -sum(l.filter(t => t.valor < 0));
  const list = db.tx.filter(t => t.conta === a.id).sort((x, y) => y.data.localeCompare(x.data) || y.id.localeCompare(x.id)).slice(0, 30);
  return `<button class="back" data-act="backdet">${ICON.left} Contas</button>
    <div class="card hero" style="background:linear-gradient(135deg,${a.cor},color-mix(in srgb,${a.cor} 70%,#fff))"><div class="lbl">${esc(a.banco)} · ${TIPOS[a.tipo]}</div><div class="big" style="margin-bottom:2px">${brl(saldo(a))}</div><div class="lbl">${esc(a.nome)}</div>
      <div class="row" style="margin-top:12px"><div class="pill"><span>Entradas no mês</span><b>${brl(r)}</b></div><div class="pill"><span>Saídas no mês</span><b>${brl(d)}</b></div></div></div>
    <div class="actions" style="margin:0 0 14px"><button class="btn" data-act="newtx" data-forma="a:${a.id}">Novo lançamento</button><button class="btn ghost" data-act="transfer" data-de="${a.id}">Transferir</button><button class="btn ghost" data-act="editacc" data-id="${a.id}" style="flex:0 0 auto">${ICON.edit}</button></div>
    <div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Últimos lançamentos</h3>${list.map(txItem).join('') || '<div class="empty">Sem lançamentos nesta conta.</div>'}</div>`;
}
const STATUS = { aberta: 'Aberta', fechada: 'Fechada', vencida: 'Vencida', paga: 'Paga', futura: 'Futura' };
function vCardDet() {
  const c = cardOf(det.id); if (!c) { det = null; return vAcc(); }
  const st = cardStats(c), keys = keysOf(c);
  if (!fk || !keys.includes(fk)) { const abertas = keys.filter(k => !paga(c, k) && k <= st.atual); fk = abertas.length ? abertas[0] : st.atual; }
  const fi = faturaInfo(c, fk), i = keys.indexOf(fk), sc = Math.max(c.limite, st.usado);
  const par = db.compras.filter(x => x.cartao === c.id && x.n > 1).map(x => { const ps = parcelasDe(x, c), pend = ps.filter(p => !paga(c, p.fat)); return { x, pagas: ps.length - pend.length, rest: -sum(pend), v: ps[0] ? -ps[0].valor : 0 }; }).filter(r => r.pagas < r.x.n).sort((a, b) => b.rest - a.rest);
  const prox = []; for (let k = 0; k < 6; k++) { const key = keyAdd(st.atual, k); prox.push({ key, total: faturaInfo(c, key).total }); } const pmax = Math.max(...prox.map(p => p.total), 1);
  return `<button class="back" data-act="backdet">${ICON.left} Cartões</button>${cardTile(c, false)}
    <div class="actions" style="margin:0 0 14px"><button class="btn gold" data-act="newcompra" data-id="${c.id}">Nova compra</button><button class="btn ghost" data-act="editcard" data-id="${c.id}" style="flex:0 0 auto">${ICON.edit} Editar</button></div>
    <div class="card"><h3>Limite de crédito</h3><div class="lbar big"><i style="width:${(st.fechada + st.aberta) / sc * 100}%;background:var(--olive-dark)"></i><i style="width:${st.futuras / sc * 100}%;background:var(--gold)"></i></div>
      <div class="lg"><div><i style="background:var(--olive-dark)"></i>Faturas a pagar<em>${brl(st.fechada + st.aberta)}</em></div><div><i style="background:var(--gold)"></i>Parcelas futuras<em>${brl(st.futuras)}</em></div><div><i style="background:var(--bg-alt);border:1px solid var(--border)"></i>Disponível<em class="${st.disp < 0 ? 'neg' : 'pos'}">${brl(st.disp)}</em></div><div class="tot"><span>Limite total</span><em>${brl(c.limite)}</em></div></div></div>
    <div class="card"><div class="fnav"><button data-act="fprev" ${i <= 0 ? 'disabled' : ''} aria-label="Fatura anterior">${ICON.left}</button><div><b>Fatura ${mesAno(fk)}</b><span class="badge ${fi.status}">${STATUS[fi.status]}</span></div><button data-act="fnext" ${i >= keys.length - 1 ? 'disabled' : ''} aria-label="Próxima fatura">${ICON.right}</button></div>
      <div class="tiles"><div><span>Competência</span><b>${mesAno(fk)}</b></div><div><span>Fecha / vence</span><b>${fmtD(fi.fecha)} · ${fmtD(fi.venc)}</b></div><div><span>Total</span><b>${brl(fi.total)}</b></div></div>
      ${fi.status === 'paga' ? `<div class="paidbox">Paga em ${fmtD(fi.pg.em)} com ${esc((accOf(fi.pg.conta) || {}).nome || 'conta')} <button class="btn sm ghost" data-act="unpay" data-id="${c.id}" data-k="${fk}">Desfazer</button></div>`
        : fi.total > 0 && fi.status !== 'futura' ? `<button class="btn gold" style="width:100%;margin-top:12px" data-act="payfat" data-id="${c.id}" data-k="${fk}">Pagar fatura · ${brl(fi.total)}</button>${fi.status === 'aberta' ? '<div class="small muted" style="margin-top:6px">Fatura ainda aberta: o valor pode mudar até o fechamento.</div>' : ''}` : ''}
      <div style="margin-top:6px">${fi.parcelas.map(txItem).join('') || '<div class="empty">Sem compras nesta fatura.</div>'}</div></div>
    <div class="card"><h3>Parcelamentos ativos <small>${brl(par.reduce((s, r) => s + r.rest, 0))} a pagar</small></h3>${par.map(r => `<div class="inst" data-act="edit" data-id="${r.x.id}"><div class="inst-top"><b>${esc(r.x.desc)}</b><span>${brl(r.rest)}</span></div><div class="bar"><i style="width:${r.pagas / r.x.n * 100}%"></i></div><div class="small muted">${r.pagas} de ${r.x.n} pagas · ${r.x.n}x de ${brl(r.v)} · restam ${r.x.n - r.pagas}</div></div>`).join('') || '<div class="empty">Nenhuma compra parcelada em andamento.</div>'}</div>
    <div class="card"><h3>Próximas faturas <small>previsão</small></h3>${prox.map(p => `<div class="mini fwide"><span>${mesAno(p.key)}</span><div class="bar"><i style="width:${p.total / pmax * 100}%"></i></div><em>${brl(p.total)}</em></div>`).join('')}</div>`;
}

/* ---------- Planejar (orçamento e metas) ---------- */
function vBud() {
  const gp = gastosPorCat(fluxMonth()), cats = CATS.filter(c => c.tipo === 'out' && db.budgets[c.id] != null);
  const lim = cats.reduce((s, c) => s + db.budgets[c.id], 0), gas = cats.reduce((s, c) => s + (gp[c.id] || 0), 0), p = Math.min(100, gas / lim * 100);
  return `<div class="card"><div class="small muted">Gasto no mês (contas e cartões)</div><div style="font-family:Fraunces,serif;font-size:1.8rem;color:var(--olive-dark)">${brl(gas)} <span class="small muted" style="font-family:Inter">de ${brl(lim)}</span></div>
      <div class="bar" style="margin:10px 0 6px"><i class="${gas > lim ? 'over' : p > 85 ? 'warn' : ''}" style="width:${p}%"></i></div>
      <div class="small ${lim - gas < 0 ? 'neg' : 'muted'}">${lim - gas >= 0 ? `Ainda disponível: ${brl(lim - gas)}` : `Estourou ${brl(gas - lim)}`}</div></div>
    <div class="card" style="padding:4px 16px"><div class="small muted" style="padding:10px 0 0">Toque em uma categoria para ajustar limite e cor. Compras parceladas pesam em cada mês pela parcela.</div>${cats.map(c => { const v = gp[c.id] || 0, L = db.budgets[c.id], pc = v / L * 100, cc = catOf(c.id);
      return `<div class="bud" data-act="limit" data-id="${c.id}"><div class="top"><b style="font-weight:500">${esc(c.nome)}</b><span>${brl(v)} / ${brl(L)}</span></div><div class="bar"><i class="${pc > 100 ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%;${pc <= 85 ? 'background:' + cc.cor : ''}"></i></div></div>`; }).join('')}</div>`;
}
function vGoals() {
  return db.goals.map(g => { const p = Math.min(100, g.atual / g.alvo * 100);
    return `<div class="card goal"><div class="head"><div><b>${esc(g.nome)}</b><div class="small muted">Meta para ${esc(g.prazo)}</div></div><div class="pct">${Math.round(p)}%</div></div>
      <div class="bar"><i style="width:${p}%"></i></div>
      <div class="foot"><div class="small"><b>${brl(g.atual)}</b> <span class="muted">de ${brl(g.alvo)}</span></div><button class="btn sm" data-act="aporte" data-id="${g.id}">Aportar</button></div></div>`; }).join('')
    + `<button class="btn ghost" style="width:100%" data-act="newgoal">Nova meta</button>`;
}
const vPlan = () => segv(planSeg, [['orc', 'Orçamento'], ['metas', 'Metas']], 'pseg') + (planSeg === 'orc' ? vBud() : vGoals());

const billRow = b => { const key = b.id + ym.y + ym.m, pg = db.paid[key];
  return `<div class="item" style="cursor:default"><div class="dot" style="background:${pg ? '#7d9a6b' : 'var(--gold)'}">${pad(b.dia)}</div><div class="mid"><b>${esc(b.nome)}</b><span>${pg ? 'Paga' : 'Vence dia ' + pad(b.dia)}${b.conta && accOf(b.conta) ? ' · ' + esc(accOf(b.conta).nome) : ''}</span></div><div class="val">${brl(b.valor)}</div>${pg ? '' : `<button class="btn sm" data-act="pay" data-id="${b.id}">Pagar</button>`}</div>`; };

function vMore() {
  if (sub === 'bills') return `<button class="back" data-act="back">${ICON.left} Voltar</button><div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Contas a pagar <small>${MESES[ym.m]}</small></h3>${db.bills.map(billRow).join('')}</div>`;
  if (sub === 'import') { if (!impAcc || !accOf(impAcc)) impAcc = db.accounts[0] && db.accounts[0].id;
    return `<button class="back" data-act="back">${ICON.left} Voltar</button><h3 style="margin-bottom:6px">Importar extrato</h3><p class="muted small">Envie o arquivo OFX ou CSV exportado do seu banco. Escolha a conta de destino: detectamos duplicados e sugerimos categorias.</p>
    <div class="field"><label>Importar para a conta</label><select id="imp-acc">${db.accounts.map(a => `<option value="${a.id}" ${impAcc === a.id ? 'selected' : ''}>${esc(a.nome)} — ${esc(a.banco)}</option>`).join('')}</select></div>
    <div class="drop">${ICON.upload}<div style="margin:6px 0 10px">Arraste um arquivo ou escolha abaixo</div><input type="file" id="file" accept=".ofx,.csv,.txt"></div>
    <button class="btn ghost" style="width:100%" data-act="demo">Usar extrato de exemplo</button><p class="muted small" style="margin-top:14px">CSV aceito: <code>data;descrição;valor</code> (ex.: 03/12/2026;Uber;-24,90).</p>`; }
  const it = (act, extra, i, t, s) => `<button class="menu-item" data-act="${act}" ${extra}><div class="ic">${ICON[i]}</div><div><b>${t}</b><span>${s}</span></div></button>`;
  return it('goto', 'data-to="bills"', 'bill', 'Contas a pagar', 'Vencimentos e recorrências') + it('goto', 'data-to="import"', 'upload', 'Importar extrato', 'OFX ou CSV, por conta')
    + it('diag', '', 'chat', 'Diagnóstico com a CM', 'Fale com a CM Soluções Financeiras') + it('histsim', '', 'wallet', 'Tamanho do histórico (demo)', 'Veja como o painel se adapta') + it('reset', '', 'reset', 'Restaurar dados de exemplo', 'Apaga suas alterações neste protótipo');
}

/* ---------- Estrutura ---------- */
function header() {
  const titles = { home: 'Painel', tx: 'Lançamentos', acc: det ? '' : 'Contas', plan: 'Planejar', more: sub ? '' : 'Mais' };
  const showM = tab === 'home' || tab === 'tx' || (tab === 'plan' && planSeg === 'orc');
  $('#top').innerHTML = `<h2>${titles[tab]}</h2><div class="hr">${tab === 'home' ? `<button class="iconbtn" data-act="custom" aria-label="Personalizar painel">${ICON.sliders}</button>` : ''}${showM ? `<div class="month"><button data-act="mprev" aria-label="Mês anterior">${ICON.left}</button><span>${MESES[ym.m].slice(0, 3)} ${ym.y}</span><button data-act="mnext" aria-label="Próximo mês">${ICON.right}</button></div>` : ''}</div>`;
  $('#tabs').innerHTML = [['home', 'Painel', 'home'], ['tx', 'Lançamentos', 'list'], ['acc', 'Contas', 'wallet'], ['plan', 'Planejar', 'pie'], ['more', 'Mais', 'more']]
    .map(([k, l, i]) => `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${ICON[i]}${l}</button>`).join('');
}
function render() {
  header();
  const v = { home: vHome, tx: vTx, acc: vAcc, plan: vPlan, more: vMore }[tab]();
  const el = $('#view'), st = el.scrollTop; el.innerHTML = v; el.scrollTop = goTop ? 0 : st; goTop = false;
  const q = $('#q'); if (q) q.oninput = e => { busca = e.target.value; const p = e.target.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); };
  const f = $('#file'); if (f) f.onchange = e => { const file = e.target.files[0]; if (!file) return; const r = new FileReader(); r.onload = () => importar(String(r.result)); r.readAsText(file, 'latin1'); };
  const ia = $('#imp-acc'); if (ia) ia.onchange = e => impAcc = e.target.value;
}

/* ---------- Folhas (modais) ---------- */
function sheet(html) { const s = $('#sheet'); s.hidden = false; s.innerHTML = `<div class="sheet">${html}</div>`; s.onclick = e => { if (e.target === s) closeSheet(); }; }
function closeSheet() { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2400); }
const num = s => { const v = parseFloat(String(s).replace(/\./g, '').replace(',', '.')); return isNaN(v) ? NaN : v; };
const swatches = sel => `<div class="swc">${COLORS.map(c => `<button type="button" class="swc-b ${c === sel ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}</div>`;
const wireSw = cb => document.querySelectorAll('.swc-b').forEach(b => b.onclick = () => { document.querySelectorAll('.swc-b').forEach(x => x.classList.toggle('on', x === b)); cb(b.dataset.c); });
const opts = (arr, sel) => arr.map(([v, n]) => `<option value="${v}" ${String(sel) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('');
const accOpts = sel => opts(db.accounts.map(a => [a.id, `${a.nome} — ${a.banco}`]), sel);

function accountSheet(id) {
  const a = id ? accOf(id) : null; let cor = a ? a.cor : COLORS[db.accounts.length % COLORS.length];
  sheet(`<h3>${a ? 'Editar conta' : 'Nova conta bancária'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome da conta</label><input id="a-nome" placeholder="Ex.: Conta Corrente" value="${a ? esc(a.nome) : ''}"></div>
    <div class="field"><label>Banco ou instituição</label><input id="a-banco" placeholder="Ex.: Banco Verde" value="${a ? esc(a.banco) : ''}"></div>
    <div class="field"><label>Tipo</label><select id="a-tipo">${opts(Object.entries(TIPOS), a ? a.tipo : 'corrente')}</select></div>
    <div class="field"><label>Saldo inicial</label><input id="a-ini" inputmode="decimal" placeholder="0,00" value="${a ? String(a.inicial).replace('.', ',') : ''}"></div>
    <div class="field"><label>Cor de identificação</label>${swatches(cor)}</div>
    <div class="actions">${a ? '<button class="btn danger" id="a-del">Excluir</button>' : ''}<button class="btn" id="a-ok">Salvar</button></div>`);
  wireSw(c => cor = c);
  if (a) $('#a-del').onclick = () => { if (db.tx.some(t => t.conta === a.id) || db.cards.some(c => c.conta === a.id)) return toast('Conta com lançamentos ou cartões vinculados não pode ser excluída'); db.accounts = db.accounts.filter(x => x.id !== a.id); det = null; save(); closeSheet(); render(); toast('Conta excluída'); };
  $('#a-ok').onclick = () => { const nome = $('#a-nome').value.trim(), banco = $('#a-banco').value.trim(); if (!nome || !banco) return toast('Informe nome e banco');
    const ini0 = num($('#a-ini').value), o = { nome, banco, tipo: $('#a-tipo').value, inicial: isNaN(ini0) ? 0 : ini0, cor };
    if (a) Object.assign(a, o); else db.accounts.push({ id: 'a' + Date.now(), ...o });
    save(); closeSheet(); render(); toast(a ? 'Conta atualizada' : 'Conta adicionada'); };
}
function cardSheet(id) {
  const c = id ? cardOf(id) : null; let cor = c ? c.cor : COLORS[(db.cards.length + 3) % COLORS.length];
  const dias = Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]);
  sheet(`<h3>${c ? 'Editar cartão' : 'Novo cartão de crédito'}<button data-act="close">×</button></h3>
    <div class="field"><label>Apelido do cartão</label><input id="k-nome" placeholder="Ex.: Platinum" value="${c ? esc(c.nome) : ''}"></div>
    <div class="field"><label>Banco emissor</label><input id="k-banco" placeholder="Ex.: Banco Ouro" value="${c ? esc(c.banco) : ''}"></div>
    <div class="two"><div class="field"><label>Bandeira</label><select id="k-band">${opts(['Visa', 'Mastercard', 'Elo', 'Amex', 'Hipercard', 'Outra'].map(x => [x, x]), c ? c.bandeira : 'Visa')}</select></div>
    <div class="field"><label>Final (4 dígitos)</label><input id="k-final" inputmode="numeric" maxlength="4" placeholder="0000" value="${c ? esc(c.final) : ''}"></div></div>
    <div class="field"><label>Limite de crédito</label><input class="amount" id="k-lim" inputmode="decimal" placeholder="0,00" value="${c ? String(c.limite).replace('.', ',') : ''}"></div>
    <div class="two"><div class="field"><label>Fechamento da fatura</label><select id="k-fecha">${opts(dias, c ? c.fecha : 20)}</select></div><div class="field"><label>Vencimento</label><select id="k-vence">${opts(dias, c ? c.vence : 27)}</select></div></div>
    <p class="small muted" style="margin:-4px 0 12px">Compras até o dia de fechamento entram na fatura daquele mês. Depois dele, vão para a fatura seguinte.</p>
    <div class="field"><label>Conta que paga a fatura</label><select id="k-conta">${accOpts(c ? c.conta : (db.accounts[0] || {}).id)}</select></div>
    <div class="field"><label>Cor do cartão</label>${swatches(cor)}</div>
    <div class="actions">${c ? '<button class="btn danger" id="k-del">Excluir</button>' : ''}<button class="btn" id="k-ok">Salvar</button></div>`);
  wireSw(x => cor = x);
  if (c) $('#k-del').onclick = () => { if (db.compras.some(x => x.cartao === c.id)) return toast('Cartão com compras não pode ser excluído'); db.cards = db.cards.filter(x => x.id !== c.id); det = null; save(); closeSheet(); render(); toast('Cartão excluído'); };
  $('#k-ok').onclick = () => { const nome = $('#k-nome').value.trim(), lim = num($('#k-lim').value), fin = $('#k-final').value.trim();
    if (!nome || !(lim > 0)) return toast('Informe apelido e limite'); if (fin && !/^\d{4}$/.test(fin)) return toast('O final deve ter 4 dígitos'); if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
    const o = { nome, banco: $('#k-banco').value.trim() || 'Banco', bandeira: $('#k-band').value, final: fin || '0000', limite: lim, fecha: +$('#k-fecha').value, vence: +$('#k-vence').value, conta: $('#k-conta').value, cor };
    if (c) Object.assign(c, o); else { const n = { id: 'c' + Date.now(), ...o }; db.cards.push(n); accSeg = 'cartoes'; tab = 'acc'; det = { tipo: 'card', id: n.id }; fk = null; goTop = true; }
    save(); closeSheet(); render(); toast(c ? 'Cartão atualizado' : 'Cartão adicionado'); };
}
const pagoAlguma = cp => { const c = cardOf(cp.cartao); return !!c && parcelasDe(cp, c).some(p => paga(c, p.fat)); };
function txSheet(o = {}) {
  let t = null, cp = null;
  if (o.id) { t = db.tx.find(x => x.id === o.id) || null; if (!t) cp = db.compras.find(x => x.id === String(o.id).split('#')[0]) || null; }
  if (t && (t.transf || t.fatura)) return infoSheet(t);
  if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
  const editing = !!(t || cp), a0 = db.accounts[0].id, br = v => String(v).replace('.', ',');
  const S = { tipo: t ? (t.valor > 0 ? 'in' : 'out') : cp ? 'out' : (o.tipo || 'out'), val: t ? br(Math.abs(t.valor)) : cp ? br(cp.total) : '', desc: t ? t.desc : cp ? cp.desc : '', cat: t ? t.cat : cp ? cp.cat : null,
    forma: cp ? 'c:' + cp.cartao : t ? 'a:' + t.conta : (o.forma || 'a:' + a0), n: cp ? cp.n : 1, data: t ? t.data : cp ? cp.data : TODAY, de: o.de || a0, para: '' };
  const capture = () => ['val', 'desc', 'cat', 'forma', 'n', 'data', 'de', 'para'].forEach(k => { const e = $('#f-' + k); if (e) S[k] = e.value; });
  const draw = () => {
    if (S.tipo === 'in' && S.forma.startsWith('c:')) S.forma = 'a:' + a0;
    const want = S.tipo === 'in' ? 'in' : 'out', ci = CATS.find(c => c.id === S.cat); if (!ci || ci.tipo !== want) S.cat = S.tipo === 'in' ? 'salario' : 'outros';
    if (S.para === S.de || !accOf(S.para)) S.para = (db.accounts.find(a => a.id !== S.de) || {}).id || '';
    const isCard = S.forma.startsWith('c:');
    const formaOpts = `<optgroup label="Contas">${db.accounts.map(a => `<option value="a:${a.id}" ${S.forma === 'a:' + a.id ? 'selected' : ''}>${esc(a.nome)} — ${esc(a.banco)}</option>`).join('')}</optgroup>${S.tipo === 'out' && db.cards.length ? `<optgroup label="Cartões de crédito">${db.cards.map(c => `<option value="c:${c.id}" ${S.forma === 'c:' + c.id ? 'selected' : ''}>${esc(c.nome)} •• ${esc(c.final)}</option>`).join('')}</optgroup>` : ''}`;
    const valor = `<div class="field"><label>${isCard ? 'Valor total da compra' : 'Valor'}</label><input class="amount" id="f-val" inputmode="decimal" placeholder="0,00" value="${esc(S.val)}"></div>`;
    let body;
    if (S.tipo === 'transf') body = db.accounts.length < 2 ? '<p class="muted">Cadastre ao menos duas contas para transferir entre elas.</p>' : `${valor}<div class="field"><label>De</label><select id="f-de">${accOpts(S.de)}</select></div><div class="field"><label>Para</label><select id="f-para">${opts(db.accounts.filter(a => a.id !== S.de).map(a => [a.id, `${a.nome} — ${a.banco}`]), S.para)}</select></div><div class="field"><label>Data</label><input type="date" id="f-data" value="${S.data}"></div>`;
    else body = `${valor}<div class="field"><label>Descrição</label><input id="f-desc" placeholder="Ex.: Uber, Mercado, Salário" value="${esc(S.desc)}"></div>
      <div class="field"><label>Categoria</label><select id="f-cat">${opts(CATS.filter(c => c.tipo === want).map(c => [c.id, c.nome]), S.cat)}</select></div>
      <div class="field"><label>${S.tipo === 'in' ? 'Conta de destino' : 'Pago com'}</label><select id="f-forma">${formaOpts}</select></div>
      ${isCard ? `<div class="field"><label>Parcelas</label><select id="f-n">${Array.from({ length: 24 }, (_, i) => `<option value="${i + 1}" ${+S.n === i + 1 ? 'selected' : ''}>${i ? i + 1 + 'x' : 'À vista (1x)'}</option>`).join('')}</select></div>` : ''}
      <div class="field"><label>${isCard ? 'Data da compra' : 'Data'}</label><input type="date" id="f-data" value="${S.data}"></div>${isCard ? '<div class="prevbox" id="prev"></div>' : ''}`;
    sheet(`<h3>${editing ? (cp ? 'Editar compra no cartão' : 'Editar lançamento') : 'Novo lançamento'}<button data-act="close">×</button></h3>
      ${editing ? '' : `<div class="seg" id="seg"><button class="out ${S.tipo === 'out' ? 'on' : ''}" data-t="out">Despesa</button><button class="in ${S.tipo === 'in' ? 'on' : ''}" data-t="in">Receita</button><button class="${S.tipo === 'transf' ? 'on' : ''}" data-t="transf">Transferir</button></div>`}
      ${cp && cp.n > 1 ? `<p class="small muted" style="margin:-4px 0 10px">Compra parcelada em ${cp.n}x. Alterar valor, parcelas ou data refaz todas as parcelas.</p>` : ''}${body}
      <div class="actions">${editing ? '<button class="btn danger" id="f-del">Excluir</button>' : ''}<button class="btn" id="f-ok">${S.tipo === 'transf' ? 'Transferir' : 'Salvar'}</button></div>`);
    const seg = $('#seg'); if (seg) seg.onclick = e => { const b = e.target.closest('button'); if (!b) return; capture(); S.tipo = b.dataset.t; draw(); };
    ['f-forma', 'f-de'].forEach(i => { const e = $('#' + i); if (e) e.onchange = () => { capture(); draw(); }; });
    const dsc = $('#f-desc'); if (dsc) dsc.oninput = e => { const c = sugere(e.target.value), cat = CATS.find(x => x.id === c); if (cat && cat.tipo === want) $('#f-cat').value = c; };
    ['f-val', 'f-data'].forEach(i => { const e = $('#' + i); if (e) e.oninput = prev; }); const nn = $('#f-n'); if (nn) nn.onchange = prev;
    prev();
    const del = $('#f-del'); if (del) del.onclick = () => { if (cp && pagoAlguma(cp)) return toast('Compra com parcelas já pagas não pode ser excluída');
      db.tx = db.tx.filter(x => !t || x.id !== t.id); db.compras = db.compras.filter(x => !cp || x.id !== cp.id); save(); closeSheet(); render(); toast('Lançamento excluído'); };
    $('#f-ok').onclick = save1;
  };
  function prev() {
    const el = $('#prev'); if (!el) return; capture(); const c = cardOf(S.forma.slice(2)), v = num(S.val), n = +S.n || 1;
    if (!c || !(v > 0)) { el.innerHTML = '<span class="muted">Informe o valor para ver em qual fatura a compra cai.</span>'; return; }
    const key = faturaFor(S.data || TODAY, c), st = cardStats(c), base = cp && cp.cartao === c.id ? cp.total : 0, disp = st.disp + base - v;
    el.innerHTML = `<b>${n}x de ${brl(v / n)}</b><br>1ª parcela na fatura de <b>${mesAno(key)}</b> · vence ${fmtD(vencDe(key, c))}${n > 1 ? `<br>Última parcela em ${mesAno(keyAdd(key, n - 1))}` : ''}<br><span class="${disp < 0 ? 'neg' : ''}">Limite disponível após a compra: <b>${brl(disp)}</b>${disp < 0 ? ' (acima do limite)' : ''}</span>`;
  }
  function save1() {
    capture(); const v = num(S.val); if (!(v > 0)) return toast('Informe um valor'); const data = S.data || TODAY;
    if (S.tipo === 'transf') { if (!S.de || !S.para || S.de === S.para) return toast('Escolha duas contas diferentes'); const g = 'x' + Date.now(), A = accOf(S.de), B = accOf(S.para), d = `${A.nome} → ${B.nome}`;
      db.tx.push({ id: 't' + Date.now() + 'a', data, desc: d, valor: -v, cat: 'transf', conta: A.id, transf: g }, { id: 't' + Date.now() + 'b', data, desc: d, valor: v, cat: 'transf', conta: B.id, transf: g }); }
    else { if (!S.desc.trim()) return toast('Informe a descrição'); if (cp && pagoAlguma(cp)) return toast('Compra com parcelas já pagas não pode ser alterada');
      db.tx = db.tx.filter(x => !t || x.id !== t.id); db.compras = db.compras.filter(x => !cp || x.id !== cp.id);
      if (S.forma.startsWith('c:')) db.compras.push({ id: cp ? cp.id : 'p' + Date.now(), cartao: S.forma.slice(2), data, desc: S.desc.trim(), total: v, n: +S.n || 1, cat: S.cat });
      else db.tx.push({ id: t ? t.id : 't' + Date.now(), data, desc: S.desc.trim(), valor: S.tipo === 'in' ? v : -v, cat: S.cat, conta: S.forma.slice(2) }); }
    const dd = parseISO(data); ym = { y: dd.y, m: dd.m }; save(); closeSheet(); render(); toast(editing ? 'Lançamento atualizado' : S.tipo === 'transf' ? 'Transferência realizada' : 'Lançamento salvo');
  }
  draw();
}
function infoSheet(t) {
  if (t.transf) { sheet(`<h3>Transferência entre contas<button data-act="close">×</button></h3><p><b>${esc(t.desc)}</b></p><p class="muted">${brl(Math.abs(t.valor))} em ${fmtD(t.data)}. Transferências não contam como receita nem despesa.</p><div class="actions"><button class="btn danger" id="i-del">Excluir</button><button class="btn" data-act="close">Fechar</button></div>`);
    $('#i-del').onclick = () => { db.tx = db.tx.filter(x => x.transf !== t.transf); save(); closeSheet(); render(); toast('Transferência excluída'); }; return; }
  sheet(`<h3>Pagamento de fatura<button data-act="close">×</button></h3><p><b>${esc(t.desc)}</b></p><p class="muted">${brl(Math.abs(t.valor))} debitados de ${esc((accOf(t.conta) || {}).nome || 'conta')} em ${fmtD(t.data)}. Não conta como despesa, pois as compras já entraram pelo cartão.</p><div class="actions"><button class="btn danger" id="i-del">Desfazer pagamento</button><button class="btn" data-act="close">Fechar</button></div>`);
  $('#i-del').onclick = () => { unpay(t.fatura.cartao, t.fatura.key); closeSheet(); render(); toast('Pagamento desfeito'); };
}
function unpay(cid, key) { const pg = db.faturas[cid + '|' + key]; if (!pg) return; db.tx = db.tx.filter(x => x.id !== pg.txId); delete db.faturas[cid + '|' + key]; save(); }
function payFatSheet(cid, key) {
  const c = cardOf(cid), fi = faturaInfo(c, key);
  sheet(`<h3>Pagar fatura<button data-act="close">×</button></h3><p class="muted">${esc(c.nome)} · competência ${mesAno(key)} · vence ${fmtD(fi.venc)}</p>
    <div class="field"><label>Valor da fatura</label><div style="font-family:Fraunces,serif;font-size:1.7rem;color:var(--olive-dark)">${brl(fi.total)}</div></div>
    <div class="field"><label>Pagar com</label><select id="pf-conta">${accOpts(c.conta)}</select></div><div class="field"><label>Data do pagamento</label><input type="date" id="pf-data" value="${TODAY}"></div>
    <div class="actions"><button class="btn gold" id="pf-ok">Confirmar pagamento</button></div>`);
  $('#pf-ok').onclick = () => { const conta = $('#pf-conta').value, data = $('#pf-data').value || TODAY, id = 'tf' + Date.now();
    db.tx.push({ id, data, desc: `Fatura ${c.nome} ${mesAno(key)}`, valor: -fi.total, cat: 'fatura', conta, fatura: { cartao: c.id, key } }); db.faturas[c.id + '|' + key] = { paga: true, em: data, conta, txId: id };
    save(); closeSheet(); render(); toast('Fatura paga e limite liberado'); };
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
    <div class="field"><label>Como prefere ser contatado?</label><select><option>WhatsApp</option><option>E-mail</option><option>Ligação</option></select></div>
    <div class="field"><label>O que mais pesa hoje?</label><select><option>Organizar o orçamento</option><option>Sair de dívidas</option><option>Controlar cartões e parcelas</option><option>Começar a investir</option><option>Planejar uma meta grande</option></select></div>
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
      <p class="small muted">Dica: use um tom escuro como cor principal e um tom claro como fundo, para o texto continuar legível. As cores das categorias mudam em Planejar, tocando na categoria; as de contas e cartões, ao editá-los.</p>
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
function importar(txt) {
  const lista = parseExtrato(txt); if (!lista.length) { toast('Não encontrei lançamentos no arquivo'); return; }
  const conta = (accOf(impAcc) || db.accounts[0]).id; let novos = 0, dup = 0;
  lista.forEach(i => { if (db.tx.some(t => t.conta === conta && t.data === i.data && t.valor === i.valor && t.desc.toLowerCase() === i.desc.toLowerCase())) { dup++; return; }
    db.tx.push({ id: 't' + Date.now() + novos, data: i.data, desc: i.desc, valor: i.valor, cat: sugere(i.desc) || (i.valor > 0 ? 'extra' : 'outros'), conta }); novos++; });
  save(); sub = null; tab = 'tx'; acc = 'a:' + conta; const d = parseISO(lista[0].data); ym = { y: d.y, m: d.m }; render();
  toast(`${novos} importados, ${dup} duplicados ignorados`);
}
function demo() {
  const d = n => iso(today.getFullYear(), today.getMonth(), Math.min(n, today.getDate())), fmt = s => s.split('-').reverse().join('/');
  importar(`data;descricao;valor\n${fmt(d(1))};Uber *Viagem;-23,90\n${fmt(d(1))};Padaria Central;-18,50\n${fmt(d(2))};Pix recebido Maria;250,00\n${fmt(d(3))};Farmácia São João;-64,30\n${fmt(d(3))};Spotify;-23,90\n${fmt(d(4))};Supermercado Assaí;-212,45`);
}

/* ---------- Eventos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, id = b.dataset.id, d = b.dataset;
  if (a === 'tab') { tab = d.tab; sub = null; det = null; goTop = true; }
  else if (a === 'plan') { tab = 'plan'; planSeg = d.v; goTop = true; }
  else if (a === 'goto') { if (d.to === 'acc' || d.to === 'cards') { tab = 'acc'; accSeg = d.to === 'acc' ? 'contas' : 'cartoes'; det = null; } else { tab = 'more'; sub = d.to; } goTop = true; }
  else if (a === 'back') sub = null;
  else if (a === 'aseg') accSeg = d.v; else if (a === 'pseg') planSeg = d.v; else if (a === 'acc') acc = d.v;
  else if (a === 'openacc') { tab = 'acc'; accSeg = 'contas'; det = { tipo: 'acc', id }; goTop = true; }
  else if (a === 'opencard') { tab = 'acc'; accSeg = 'cartoes'; det = { tipo: 'card', id }; fk = null; goTop = true; }
  else if (a === 'backdet') { det = null; goTop = true; }
  else if (a === 'fprev' || a === 'fnext') { const ks = keysOf(cardOf(det.id)), i = ks.indexOf(fk) + (a === 'fnext' ? 1 : -1); if (i >= 0 && i < ks.length) fk = ks[i]; }
  else if (a === 'mprev' || a === 'mnext') { const dd = new Date(ym.y, ym.m + (a === 'mnext' ? 1 : -1), 1); ym = { y: dd.getFullYear(), m: dd.getMonth() }; }
  else if (a === 'filtro') filtro = d.f;
  else if (a === 'new') return txSheet({ forma: acc !== 'all' ? acc : undefined });
  else if (a === 'newtx') return txSheet({ forma: d.forma });
  else if (a === 'transfer') return txSheet({ tipo: 'transf', de: d.de });
  else if (a === 'newcompra') return txSheet({ forma: 'c:' + id });
  else if (a === 'edit') return txSheet({ id });
  else if (a === 'newacc') return accountSheet(); else if (a === 'editacc') return accountSheet(id);
  else if (a === 'newcard') return cardSheet(); else if (a === 'editcard') return cardSheet(id);
  else if (a === 'payfat') return payFatSheet(id, d.k);
  else if (a === 'unpay') { unpay(id, d.k); toast('Pagamento desfeito'); }
  else if (a === 'close') return closeSheet();
  else if (a === 'limit') { const c = catOf(id); return valueSheet(c.nome, 'Limite mensal', String(db.budgets[id]).replace('.', ','), v => { db.budgets[id] = v; db.prefs.catColors[id] = $('#v-cor').value; },
    `<div class="field"><label>Cor da categoria</label><input type="color" id="v-cor" value="${c.cor}"></div>`); }
  else if (a === 'aporte') { const g = db.goals.find(x => x.id === id); return valueSheet('Aportar em ' + g.nome, 'Valor do aporte', '', v => { g.atual += v; toast('Aporte registrado'); }); }
  else if (a === 'newgoal') return newGoal();
  else if (a === 'pay') { const bl = db.bills.find(x => x.id === id); db.paid[id + ym.y + ym.m] = true;
    db.tx.push({ id: 't' + Date.now(), data: TODAY, desc: bl.nome, valor: -bl.valor, cat: bl.cat, conta: bl.conta && accOf(bl.conta) ? bl.conta : db.accounts[0].id }); save(); toast('Conta paga e lançada'); }
  else if (a === 'custom') return customSheet();
  else if (a === 'ctab') return customSheet(d.t);
  else if (a === 'wtoggle' || a === 'wup' || a === 'wdown' || a === 'wreset') { const P = db.prefs;
    if (a === 'wtoggle') P.hidden = P.hidden.includes(id) ? P.hidden.filter(x => x !== id) : [...P.hidden, id];
    else if (a === 'wreset') { P.order = WIDGETS.map(w => w.id); P.hidden = DEF_HIDDEN.slice(); }
    else { const i = P.order.indexOf(id), j = i + (a === 'wup' ? -1 : 1); if (j >= 0 && j < P.order.length) [P.order[i], P.order[j]] = [P.order[j], P.order[i]]; }
    save(); customSheet('cards'); render(); return; }
  else if (a === 'preset') { const pr = PRESETS.find(x => x.id === id); db.prefs.theme = themeOf(pr); applyTheme(); save(); customSheet('cores'); render(); return; }
  else if (a === 'histsim') return histSheet();
  else if (a === 'sim') { db = { ...seed(+d.d), prefs: db.prefs }; save(); closeSheet(); sub = null; det = null; acc = 'all'; tab = 'home'; ym = { y: today.getFullYear(), m: today.getMonth() }; toast('Histórico recriado'); }
  else if (a === 'diag') return diag();
  else if (a === 'demo') return demo();
  else if (a === 'reset') { db = { ...seed(), prefs: db.prefs }; save(); sub = null; det = null; acc = 'all'; toast('Dados restaurados'); }
  render();
});
render();
})();
