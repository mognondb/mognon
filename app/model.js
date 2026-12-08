/* GERADO por api/build-client.mjs a partir de api/src/model.js — não edite aqui. */
window.CMModel = (function () {
// Mapeamento entre o modelo JSON do app (objeto `db` do localStorage) e as linhas do banco.
// Módulo ES puro, sem dependências: roda no Worker, no Node (testes) e pode ser carregado pelo app.
//
// Tipos de coluna: s=texto  i=inteiro  f=real  m=dinheiro (reais no app, centavos no banco)
//                  b=booleano (0/1)  bn=booleano anulável  j=JSON  e=enum com tradução [[app, banco], ...]

const T = (table, cols, opts = {}) => ({ table, cols, ...opts });

// [coluna, chaveNoApp, tipo, (enum)]
const SPEC = {
  people: T('people', [['name', 'nome', 's']], { src: 'pessoas' }),
  accounts: T('accounts', [['name', 'nome', 's'], ['bank', 'banco', 's'], ['kind', 'tipo', 's'], ['color', 'cor', 's'], ['initial_cents', 'inicial', 'm'], ['owner_id', 'dono', 's'], ['is_mei', 'mei', 'b']], { src: 'accounts',
    // o banco só aceita 4 tipos de conta; o vale (benefício) viaja como 'carteira' com a marca benef no extra
    post: (o, row) => { if (o.tipo === 'beneficio') { row.kind = 'carteira'; const e = row.extra ? JSON.parse(row.extra) : {}; e.benef = 1; row.extra = JSON.stringify(e); } },
    fix: o => { if (o.benef) { o.tipo = 'beneficio'; delete o.benef; } } }),
  cards: T('cards', [['name', 'nome', 's'], ['bank', 'banco', 's'], ['brand', 'bandeira', 's'], ['last4', 'final', 's'], ['limit_cents', 'limite', 'm'], ['closing_day', 'fecha', 'i'], ['due_day', 'vence', 'i'], ['pay_account_id', 'conta', 's'], ['color', 'cor', 's'], ['owner_id', 'dono', 's'], ['revolving_rate', 'juros', 'f'], ['is_corporate', 'corp', 'b']], { src: 'cards' }),
  purchases: T('purchases', [['card_id', 'cartao', 's'], ['date', 'data', 's'], ['description', 'desc', 's'], ['total_cents', 'total', 'm'], ['installments', 'n', 'i'], ['category', 'cat', 's'], ['is_refund', 'estorno', 'b'], ['import_batch_id', 'imp', 's'], ['external_id', 'fitid', 's']], { src: 'compras' }),
  transactions: T('transactions', [['date', 'data', 's'], ['description', 'desc', 's'], ['amount_cents', 'valor', 'm'], ['category', 'cat', 's'], ['account_id', 'conta', 's'], ['is_business', 'emp', 'bn'], ['transfer_group', 'transf', 's'], ['recurrence_id', 'rec', 's'], ['recurrence_month', 'recMes', 's'], ['debt_id', 'divida', 's'], ['client_id', 'cliente', 's'], ['import_batch_id', 'imp', 's'], ['external_id', 'fitid', 's']], {
    src: 'tx',
    // `fatura` ({cartao, key}) vira duas colunas; `kind` é derivado das marcações.
    out(o, r) { if (o.fatura) { r.invoice_card_id = o.fatura.cartao; r.invoice_month = o.fatura.key; } r.kind = o.transf ? 'transfer' : o.fatura ? 'invoice_payment' : o.invest ? 'investment' : o.reemb ? 'reimbursement' : o.ret ? 'owner_draw' : 'normal'; return ['fatura']; },
    inn(r, o) { if (r.invoice_card_id) o.fatura = { cartao: r.invoice_card_id, key: r.invoice_month }; },
    derived: ['kind', 'invoice_card_id', 'invoice_month'],
  }),
  recurrences: T('recurrences', [['name', 'nome', 's'], ['direction', 'tipo', 's'], ['amount_cents', 'valor', 'm'], ['category', 'cat', 's'], ['account_id', 'conta', 's'], ['day', 'dia', 'i'], ['start_month', 'inicio', 's'], ['end_month', 'fim', 's'], ['is_variable', 'variavel', 'b']], { src: 'recorr' }),
  debts: T('debts', [['name', 'nome', 's'], ['kind', 'tipo', 's'], ['creditor', 'credor', 's'], ['installments', 'parcelas', 'i'], ['installment_cents', 'valorParcela', 'm'], ['monthly_rate', 'taxa', 'f'], ['due_day', 'dia', 'i'], ['account_id', 'conta', 's'], ['paid_before', 'pagasAntes', 'i']], { src: 'dividas' }),
  investments: T('investments', [['name', 'nome', 's'], ['kind', 'tipo', 's'], ['institution', 'inst', 's'], ['invested_cents', 'aplicado', 'm'], ['current_cents', 'atual', 'm']], { src: 'invest', skip: ['hist'] }),
  goals: T('goals', [['name', 'nome', 's'], ['target_cents', 'alvo', 'm'], ['current_cents', 'atual', 'm'], ['deadline', 'prazo', 's']], { src: 'goals' }),
  mei_clients: T('mei_clients', [['name', 'nome', 's'], ['document', 'doc', 's']], { src: 'mei.clientes' }),
  mei_receivables: T('mei_receivables', [['client_id', 'cliente', 's'], ['description', 'desc', 's'], ['amount_cents', 'valor', 'm'], ['due_date', 'venc', 's'], ['invoice_number', 'nf', 's'], ['status', 'status', 'e', [['aberta', 'open'], ['recebida', 'received']]], ['tx_id', 'txId', 's']], { src: 'mei.cobr' }),
  appointments: T('appointments', [['date', 'data', 's'], ['time', 'hora', 's'], ['topic', 'tipo', 's'], ['contact', 'contato', 's'], ['notes', 'obs', 's'], ['status', 'status', 's']], { src: 'agenda' }),
  consents: T('consents', [['granted_on', 'data', 's'], ['scopes', 'itens', 'j'], ['status', 'status', 'e', [['ativo', 'active'], ['revogado', 'revoked']]], ['revoked_on', 'revogadoEm', 's']], { src: 'consent' }),
  // Tabelas que no app são mapas (chave -> objeto) ou objetos únicos:
  invoices: T('invoices', [['paid', 'paga', 'b'], ['paid_on', 'em', 's'], ['account_id', 'conta', 's'], ['payment_tx_id', 'txId', 's']], { map: 'faturas', derived: ['card_id', 'ref_month'] }),
  investment_history: T('investment_history', [['value_cents', 'valor', 'm']], { derived: ['investment_id', 'month'], virtual: true }),
  budgets: T('budgets', [['limit_cents', 'limite', 'm']], { map: 'budgets', scalar: true }),
  mei_das: T('mei_das', [['tx_id', 'txId', 's'], ['paid_on', 'em', 's']], { map: 'mei.dasPago' }),
  settings: T('settings', [], { virtual: true }),
  // Tabelas só do servidor (sem origem no `db` do app): attachments, import_batches, import_rules.
  attachments: T('attachments', [['owner_kind', 'owner_kind', 's'], ['owner_id', 'owner_id', 's'], ['filename', 'filename', 's'], ['mime', 'mime', 's'], ['size_bytes', 'size_bytes', 'i'], ['r2_key', 'r2_key', 's']], { server: true }),
  import_batches: T('import_batches', [['source', 'source', 's'], ['filename', 'filename', 's'], ['target_kind', 'target_kind', 's'], ['target_id', 'target_id', 's'], ['rows_total', 'rows_total', 'i'], ['rows_new', 'rows_new', 'i'], ['rows_duplicate', 'rows_duplicate', 'i'], ['rows_skipped', 'rows_skipped', 'i'], ['period_from', 'period_from', 's'], ['period_to', 'period_to', 's'], ['undone_at', 'undone_at', 'i']], { server: true }),
  import_rules: T('import_rules', [['pattern', 'pattern', 's'], ['category', 'category', 's'], ['hits', 'hits', 'i']], { server: true }),
};

/** Colunas que o cliente pode enviar em cada tabela (lista branca do sync). */
function columnsOf(table) {
  const s = SPEC[table]; if (!s) return null;
  return ['id', ...s.cols.map(c => c[0]), ...(s.derived || []), ...(table === 'settings' ? ['value'] : []), 'extra', 'updated_at', 'deleted_at'];
}
const TABLES = Object.keys(SPEC);
const MEI_TABLES = ['mei_clients', 'mei_receivables', 'mei_das']; // exigem plano Pro

const toDb = (v, kind, en) => {
  if (kind === 'b') return v ? 1 : 0;
  if (v === undefined || v === null) return null;
  switch (kind) {
    case 'm': return Math.round(Number(v) * 100);
    case 'b': case 'bn': return v ? 1 : 0;
    case 'i': return Math.trunc(Number(v));
    case 'f': return Number(v);
    case 'j': return JSON.stringify(v);
    case 'e': { const p = en.find(x => x[0] === v); return p ? p[1] : v; }
    default: return String(v);
  }
};
const fromDb = (v, kind, en) => {
  if (v === null || v === undefined) return undefined;
  switch (kind) {
    case 'm': return v / 100;
    case 'b': case 'bn': return !!v;
    case 'j': return JSON.parse(v);
    case 'e': { const p = en.find(x => x[1] === v); return p ? p[0] : v; }
    default: return v;
  }
};

function rowOf(spec, obj, id) {
  const row = { id: String(id) }, used = new Set(['id']);
  spec.cols.forEach(([col, key, kind, en]) => { used.add(key); row[col] = toDb(obj[key], kind, en); });
  (spec.skip || []).forEach(k => used.add(k));
  if (spec.out) spec.out(obj, row).forEach(k => used.add(k));
  const extra = {}; Object.keys(obj).forEach(k => { if (!used.has(k)) extra[k] = obj[k]; });
  row.extra = Object.keys(extra).length ? JSON.stringify(extra) : null;
  if (spec.post) spec.post(obj, row);
  return row;
}
function objOf(spec, row) {
  const o = { id: row.id };
  spec.cols.forEach(([col, key, kind, en]) => {
    const v = fromDb(row[col], kind, en);
    if (v === undefined || ((kind === 'b') && v === false)) return; // ausente == falso
    o[key] = v;
  });
  if (spec.inn) spec.inn(row, o);
  if (row.extra) Object.assign(o, JSON.parse(row.extra));
  if (spec.fix) spec.fix(o);
  return o;
}

const get = (obj, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), obj);
const setp = (obj, path, v) => { const ks = path.split('.'); let a = obj; ks.slice(0, -1).forEach(k => { a = a[k] = a[k] || {}; }); a[ks[ks.length - 1]] = v; };

/** db do app -> { tabela: [linhas] } (sem user_id/seq: o servidor preenche). */
function toRows(db, now = Date.now()) {
  const out = {}; Object.keys(SPEC).forEach(t => { out[t] = []; });
  const stamp = r => { r.updated_at = now; r.deleted_at = null; return r; };
  Object.entries(SPEC).forEach(([t, s]) => {
    if (s.src) (get(db, s.src) || []).forEach(o => out[t].push(stamp(rowOf(s, o, o.id))));
    if (s.map && !s.scalar) Object.entries(get(db, s.map) || {}).forEach(([k, o]) => {
      const r = rowOf(s, o, k);
      if (t === 'invoices') { const [c, m] = k.split('|'); r.card_id = c; r.ref_month = m; }
      out[t].push(stamp(r));
    });
  });
  Object.entries(db.budgets || {}).forEach(([cat, lim]) => out.budgets.push(stamp({ id: cat, limit_cents: Math.round(lim * 100), extra: null })));
  (db.invest || []).forEach(i => (i.hist || []).forEach(h => out.investment_history.push(stamp({ id: `${i.id}|${h.mes}`, investment_id: i.id, month: h.mes, value_cents: Math.round(h.valor * 100), extra: null }))));
  const { clientes, cobr, dasPago, ...meiPerfil } = db.mei || {};
  const cfg = { prefs: db.prefs || {}, mei: meiPerfil, app: { onboarded: !!db.onboarded, regras: db.regras || {}, importacoes: db.importacoes || [], impMap: db.impMap || {}, cats: db.cats || [], revisoes: db.revisoes || {}, acertos: db.acertos || [], notifs: db.notifs || [], listas: db.listas || [], listaHist: db.listaHist || {} } };
  Object.entries(cfg).forEach(([k, v]) => out.settings.push(stamp({ id: k, value: JSON.stringify(v), extra: null })));
  return out;
}

/** { tabela: [linhas] } -> db do app. Ignora linhas com deleted_at. */
function fromRows(rows) {
  const live = t => (rows[t] || []).filter(r => !r.deleted_at);
  const db = { accounts: [], cards: [], compras: [], tx: [], faturas: {}, recorr: [], dividas: [], invest: [], goals: [], pessoas: [], consent: [], agenda: [], mei: { clientes: [], cobr: [], dasPago: {} }, budgets: {} };
  Object.entries(SPEC).forEach(([t, s]) => {
    if (s.src) setp(db, s.src, live(t).map(r => objOf(s, r)));
    if (s.map && !s.scalar) live(t).forEach(r => setp(db, s.map + '.' + r.id.replace(/\./g, '_'), (({ id, ...o }) => o)(objOf(s, r))));
  });
  live('budgets').forEach(r => { db.budgets[r.id] = r.limit_cents / 100; });
  const hist = {}; live('investment_history').forEach(h => { (hist[h.investment_id] = hist[h.investment_id] || []).push({ mes: h.month, valor: h.value_cents / 100 }); });
  db.invest.forEach(i => { i.hist = (hist[i.id] || []).sort((a, b) => a.mes.localeCompare(b.mes)); });
  live('settings').forEach(r => { const v = JSON.parse(r.value); if (r.id === 'prefs') db.prefs = v; else if (r.id === 'mei') Object.assign(db.mei, v); else if (r.id === 'app') { db.onboarded = !!v.onboarded; db.regras = v.regras || {}; db.importacoes = v.importacoes || []; db.impMap = v.impMap || {}; db.cats = v.cats || []; db.revisoes = v.revisoes || {}; db.acertos = v.acertos || []; db.notifs = v.notifs || []; db.listas = v.listas || []; db.listaHist = v.listaHist || {}; } });
  return db;
}

return { SPEC, TABLES, MEI_TABLES, columnsOf, toRows, fromRows };
})();
