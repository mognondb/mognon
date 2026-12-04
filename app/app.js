/* CM Finanças — protótipo navegável. Dados fictícios em localStorage. */
(() => {
const KEY = 'cm-financas-proto-v1';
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
const catOf = id => CATS.find(c => c.id === id) || CATS[CATS.length - 1];
const sugere = desc => { const d = desc.toLowerCase(); for (const [re, id] of REGRAS) if (new RegExp(re).test(d)) return id; return null; };

function seed() {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const accounts = [
    { id: 'a1', nome: 'Conta Corrente', banco: 'Banco Verde', tipo: 'conta', inicial: 3200 },
    { id: 'a2', nome: 'Poupança', banco: 'Banco Verde', tipo: 'poupanca', inicial: 14200 },
    { id: 'a3', nome: 'Cartão Platinum', banco: 'Banco Ouro', tipo: 'cartao', inicial: 0 },
    { id: 'a4', nome: 'Carteira', banco: 'Dinheiro', tipo: 'conta', inicial: 180 },
  ];
  const tx = []; let n = 0;
  const add = (data, desc, valor, cat, conta) => tx.push({ id: 't' + (n++), data, desc, valor, cat, conta });
  for (let k = 5; k >= 0; k--) {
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
  return { accounts, tx, bills, goals, budgets: Object.fromEntries(CATS.filter(c => c.limite).map(c => [c.id, c.limite])), paid: {} };
}
let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!db || !db.tx) db = seed();
const save = () => localStorage.setItem(KEY, JSON.stringify(db));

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
  return `<svg viewBox="0 0 140 140" width="132" height="132" style="stroke-width:20;stroke-linecap:butt;flex:none">${segs}<text x="70" y="66" text-anchor="middle" style="fill:#6b6b63;stroke:none;font:11px Inter">Gastos</text><text x="70" y="84" text-anchor="middle" style="fill:#3f4c39;stroke:none;font:600 14px Inter">${brl(total).replace(/\s/g, ' ')}</text></svg>`;
}
function bars() {
  const ms = []; for (let k = 5; k >= 0; k--) { const d = new Date(ym.y, ym.m - k, 1); ms.push({ y: d.getFullYear(), m: d.getMonth() }); }
  const data = ms.map(({ y, m }) => { const l = db.tx.filter(t => t.data.slice(0, 7) === `${y}-${pad(m + 1)}`); return { m, r: sum(l.filter(t => t.valor > 0)), d: -sum(l.filter(t => t.valor < 0)) }; });
  const max = Math.max(...data.map(d => Math.max(d.r, d.d)), 1), H = 110;
  return `<svg viewBox="0 0 320 140" width="100%" style="stroke:none">${data.map((d, i) => { const x = 14 + i * 52;
    return `<rect x="${x}" y="${H - d.r / max * H + 4}" width="16" height="${d.r / max * H}" rx="4" fill="#5f6f52"/><rect x="${x + 19}" y="${H - d.d / max * H + 4}" width="16" height="${d.d / max * H}" rx="4" fill="#b18a52"/><text x="${x + 17}" y="132" text-anchor="middle" style="fill:#6b6b63;font:11px Inter;text-transform:capitalize">${MESES[d.m].slice(0, 3)}</text>`; }).join('')}</svg>
    <div class="small muted" style="display:flex;gap:14px;margin-top:2px"><span><span style="color:#5f6f52">●</span> Receitas</span><span><span style="color:#b18a52">●</span> Despesas</span></div>`;
}

/* ---------- Telas ---------- */
function header() {
  const titles = { home: 'Painel', tx: 'Lançamentos', bud: 'Orçamento', goals: 'Metas', more: sub ? '' : 'Mais' };
  const showM = ['home', 'tx', 'bud'].includes(tab);
  $('#top').innerHTML = `<h2>${titles[tab]}</h2>${showM ? `<div class="month"><button data-act="mprev" aria-label="Mês anterior">${ICON.left}</button><span>${MESES[ym.m].slice(0, 3)} ${ym.y}</span><button data-act="mnext" aria-label="Próximo mês">${ICON.right}</button></div>` : ''}`;
  $('#tabs').innerHTML = [['home', 'Painel', 'home'], ['tx', 'Lançamentos', 'list'], ['bud', 'Orçamento', 'pie'], ['goals', 'Metas', 'target'], ['more', 'Mais', 'more']]
    .map(([k, l, i]) => `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${ICON[i]}${l}</button>`).join('');
}

function vHome() {
  const l = txMonth(), rec = sum(l.filter(t => t.valor > 0)), des = -sum(l.filter(t => t.valor < 0));
  const total = db.accounts.reduce((s, a) => s + saldo(a), 0);
  const g = Object.entries(gastosPorCat(l)).sort((a, b) => b[1] - a[1]); const top = g.slice(0, 5), resto = g.slice(5).reduce((s, x) => s + x[1], 0);
  if (resto) top.push(['outros', resto]);
  const prox = db.bills.filter(b => !db.paid[b.id + ym.y + ym.m]).slice(0, 3);
  return `<div class="card hero"><div class="lbl">Saldo total</div><div class="big">${brl(total)}</div>
      <div class="row"><div class="pill"><span>Receitas do mês</span><b>${brl(rec)}</b></div><div class="pill"><span>Despesas do mês</span><b>${brl(des)}</b></div></div></div>
    <div class="card"><h3>Para onde foi o dinheiro <small>${MESES[ym.m]}</small></h3>${des ? `<div class="donut-wrap">${donut(top, g.reduce((s, x) => s + x[1], 0))}<div class="legend">${top.map(([id, v]) => `<div><i style="background:${catOf(id).cor}"></i>${esc(catOf(id).nome)}<em>${Math.round(v / des * 100)}%</em></div>`).join('')}</div></div>` : '<div class="empty">Sem despesas neste mês.</div>'}</div>
    <div class="card"><h3>Últimos 6 meses</h3>${bars()}</div>
    <div class="card"><h3>Próximas contas <small data-act="goto" data-to="bills" style="cursor:pointer;color:#3f4c39">ver todas</small></h3>${prox.map(billRow).join('') || '<div class="empty">Tudo pago por aqui.</div>'}</div>
    <div class="card promo"><div class="ic">${ICON.link}</div><div><b>Sincronização automática <span class="tag">Premium</span></b><p>Conecte seus bancos pelo Open Finance e pare de lançar à mão. Em breve.</p></div></div>
    <div class="card cm"><h3>Quer ajuda de quem entende?</h3><p>A CM Soluções Financeiras pode analisar seus números e montar um plano sob medida.</p><button class="btn gold" data-act="diag">Pedir diagnóstico financeiro</button></div>`;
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
  return `<div class="card"><div class="small muted">Gasto no mês</div><div style="font-family:Fraunces,serif;font-size:1.8rem;color:#3f4c39">${brl(gas)} <span class="small muted" style="font-family:Inter">de ${brl(lim)}</span></div>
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
  return `<div class="item" style="cursor:default"><div class="dot" style="background:${paid ? '#7d9a6b' : '#b18a52'}">${pad(b.dia)}</div><div class="mid"><b>${esc(b.nome)}</b><span>${paid ? 'Paga' : 'Vence dia ' + pad(b.dia)}</span></div><div class="val">${brl(b.valor)}</div>${paid ? '' : `<button class="btn sm" data-act="pay" data-id="${b.id}">Pagar</button>`}</div>`; };

function vMore() {
  if (sub === 'accounts') return `<button class="back" data-act="back">${ICON.left} Voltar</button><div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Contas e cartões</h3>${db.accounts.map(a => { const s = saldo(a);
    return `<div class="item" style="cursor:default"><div class="dot" style="background:#5f6f52">${ICON.bank.replace('width="20" height="20"', 'width="18" height="18"').replace('<svg', '<svg style="stroke:#fff"')}</div><div class="mid"><b>${esc(a.nome)}</b><span>${esc(a.banco)}${a.tipo === 'cartao' ? ' · fatura em aberto' : ''}</span></div><div class="val ${s < 0 ? 'neg' : ''}">${brl(s)}</div></div>`; }).join('')}</div>`;
  if (sub === 'bills') return `<button class="back" data-act="back">${ICON.left} Voltar</button><div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Contas a pagar <small>${MESES[ym.m]}</small></h3>${db.bills.map(billRow).join('')}</div>`;
  if (sub === 'import') return `<button class="back" data-act="back">${ICON.left} Voltar</button><h3 style="margin-bottom:6px">Importar extrato</h3><p class="muted small">Envie o arquivo OFX ou CSV exportado do seu banco. Detectamos duplicados e sugerimos categorias.</p>
    <div class="drop">${ICON.upload}<div style="margin:6px 0 10px">Arraste um arquivo ou escolha abaixo</div><input type="file" id="file" accept=".ofx,.csv,.txt"></div>
    <button class="btn ghost" style="width:100%" data-act="demo">Usar extrato de exemplo</button><p class="muted small" style="margin-top:14px">CSV aceito: <code>data;descrição;valor</code> (ex.: 03/12/2026;Uber;-24,90).</p>`;
  const it = (act, ic, t, s, cls = '') => `<button class="menu-item ${cls}" data-act="${act}"><div class="ic">${ICON[ic]}</div><div><b>${t}</b><span>${s}</span></div></button>`;
  return it('goto" data-to="accounts', 'bank', 'Contas e cartões', 'Saldos e faturas') + it('goto" data-to="bills', 'bill', 'Contas a pagar', 'Vencimentos e recorrências')
    + it('goto" data-to="import', 'upload', 'Importar extrato', 'OFX ou CSV, sem custo')
    + it('diag', 'chat', 'Diagnóstico com a CM', 'Fale com a CM Soluções Financeiras')
    + it('premium', 'lock', 'Open Finance <span class="tag">Premium</span>', 'Conexão automática com seus bancos', 'lock')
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
function premium() {
  sheet(`<h3>Open Finance <span class="tag">Premium</span><button data-act="close">×</button></h3><p class="muted">Conecte suas contas e cartões com autorização do Banco Central, e os lançamentos chegam sozinhos.</p>
    <ul class="muted" style="padding-left:18px"><li>Sincronização automática de extratos e faturas</li><li>Consentimento por banco, revogável a qualquer momento</li><li>Alertas inteligentes de gasto fora do padrão</li></ul>
    <p class="small muted">Disponível em uma próxima fase. Enquanto isso, use a importação de extrato, que é gratuita.</p><div class="actions"><button class="btn" data-act="close">Entendi</button></div>`);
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
  else if (a === 'limit') { const c = catOf(id); return valueSheet(c.nome, 'Limite mensal', String(db.budgets[id]).replace('.', ','), v => db.budgets[id] = v, ''); }
  else if (a === 'aporte') { const g = db.goals.find(x => x.id === id); return valueSheet('Aportar em ' + g.nome, 'Valor do aporte', '', v => { g.atual += v; toast('Aporte registrado'); }); }
  else if (a === 'newgoal') return newGoal();
  else if (a === 'pay') { const bl = db.bills.find(x => x.id === id); db.paid[id + ym.y + ym.m] = true;
    db.tx.push({ id: 't' + Date.now(), data: TODAY, desc: bl.nome, valor: -bl.valor, cat: bl.cat, conta: 'a1' }); save(); toast('Conta paga e lançada'); }
  else if (a === 'diag') return diag();
  else if (a === 'premium') return premium();
  else if (a === 'demo') return demo();
  else if (a === 'reset') { if (confirm('Restaurar os dados de exemplo?')) { db = seed(); save(); sub = null; toast('Dados restaurados'); } else return; }
  render();
});
render();
})();
