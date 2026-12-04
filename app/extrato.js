/* Leitura de extratos (OFX e CSV). Módulo sem dependência de DOM, usado pelo app e pelos testes.
   Saída: { tipo, linhas: [{ data, desc, valor, id }], info } com valor > 0 = entrada e valor < 0 = saída. */
(function (root) {
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const MES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12, feb: 2, apr: 4, may: 5, aug: 8, sep: 9, oct: 10, dec: 12 };
  const pad = n => String(n).padStart(2, '0');
  const okDate = (y, m, d) => y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate();
  const iso = (y, m, d) => okDate(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;

  function decode(buf) { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('windows-1252').decode(buf); } return t.replace(/^﻿/, ''); }

  /** modo: 'dmy' (padrão BR) ou 'mdy' */
  function parseDate(s, modo) {
    s = String(s || '').trim(); let m;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return iso(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{4})\/(\d{2})\/(\d{2})/))) return iso(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})(?!\d)/))) return iso(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})(?!\d)/))) { let a = +m[1], b = +m[2], y = +m[3]; if (y < 100) y += 2000; return modo === 'mdy' ? iso(y, a, b) : iso(y, b, a); }
    if ((m = norm(s).match(/^(\d{1,2})(?: de)? ([a-z]{3})[a-z]*\.?(?: de)? (\d{4})/)) && MES[m[2]]) return iso(+m[3], MES[m[2]], +m[1]);
    return null;
  }

  /** Aceita "1.234,56", "1,234.56", "-23.90", "R$ 12,00", "(45,10)", "45,10-", "45,10 D", "45,10 C". */
  function parseNum(s) {
    if (typeof s === 'number') return s; s = String(s == null ? '' : s).trim(); if (!s) return NaN;
    let neg = false; s = s.replace(/R\$|\s/g, '');
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (/[dD]$/.test(s) && /\d/.test(s)) { neg = true; s = s.slice(0, -1); } else if (/[cC]$/.test(s) && /\d/.test(s)) s = s.slice(0, -1);
    if (s.endsWith('-')) { neg = !neg; s = s.slice(0, -1); } if (s.startsWith('-')) { neg = !neg; s = s.slice(1); } else if (s.startsWith('+')) s = s.slice(1);
    if (!/^[\d.,]+$/.test(s)) return NaN;
    const lc = s.lastIndexOf(','), lp = s.lastIndexOf('.');
    if (lc >= 0 && lp >= 0) s = lc > lp ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (lc >= 0) s = (s.match(/,/g) || []).length > 1 ? s.replace(/,/g, '') : s.replace(',', '.');
    else if (lp >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const v = parseFloat(s); return isNaN(v) ? NaN : (neg ? -v : v);
  }

  // ---------------------------------------------------------------- OFX
  function parseOFX(txt) {
    const tag = (b, k) => { const m = b.match(new RegExp('<' + k + '>([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
    const linhas = [], blocos = txt.match(/<STMTTRN>[\s\S]*?(?:<\/STMTTRN>|(?=<STMTTRN>)|(?=<\/BANKTRANLIST>)|$)/gi) || [];
    blocos.forEach(b => {
      const data = parseDate(tag(b, 'DTPOSTED').slice(0, 8)), raw = tag(b, 'TRNAMT'), v = parseFloat(raw.replace(/\s/g, '').replace(',', '.'));
      if (!data || isNaN(v)) return;
      const nome = tag(b, 'NAME'), memo = tag(b, 'MEMO'), desc = (nome && memo && norm(memo) !== norm(nome) && !norm(memo).includes(norm(nome)) ? `${nome} - ${memo}` : (memo || nome || 'Lançamento')).replace(/\s+/g, ' ').trim();
      linhas.push({ data, desc, valor: Math.round(v * 100) / 100, id: tag(b, 'FITID') || null });
    });
    const card = /<CREDITCARDMSGSRSV1|<CCSTMTRS|<CCACCTFROM/i.test(txt);
    const bal = txt.match(/<LEDGERBAL>[\s\S]*?<BALAMT>([^<\r\n]+)[\s\S]*?<DTASOF>([^<\r\n]+)/i);
    return { tipo: 'ofx', linhas, info: { card, acct: tag(txt, 'ACCTID') || null, org: tag(txt, 'ORG') || null, ini: parseDate(tag(txt, 'DTSTART').slice(0, 8)), fim: parseDate(tag(txt, 'DTEND').slice(0, 8)), saldo: bal ? { valor: parseFloat(bal[1].replace(',', '.')), data: parseDate(bal[2].trim().slice(0, 8)) } : null } };
  }

  // ---------------------------------------------------------------- CSV
  function splitCSV(text, d) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"' && cur === '') q = true;
      else if (c === d) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(x => x.trim() !== '')) rows.push(row); row = []; }
      else cur += c;
    }
    row.push(cur); if (row.some(x => x.trim() !== '')) rows.push(row);
    return rows;
  }
  function detectDelim(text) {
    const lines = text.split(/\r?\n/).filter(l => l.trim()).slice(0, 25); let best = ';', bs = -1;
    for (const d of [';', '\t', '|', ',']) {
      const cnt = lines.map(l => { let n = 0, q = false; for (const c of l) { if (c === '"') q = !q; else if (c === d && !q) n++; } return n; }).filter(n => n > 0);
      const freq = {}; cnt.forEach(n => { freq[n] = (freq[n] || 0) + 1; }); const top = Math.max(0, ...Object.values(freq));
      if (top > bs) { bs = top; best = d; }
    }
    return best;
  }
  const PAPEIS = [
    ['saldo', /saldo|balance/], ['id', /identificador|^id$|fitid|documento|nsu|autentic|codigo/], ['data', /^data|^date|^dt\b|^dia$|data (do |de )?(lancamento|movimentacao|transacao|compra|pagamento)/],
    ['credito', /credit|entrada|receita/], ['debito', /debit|saida|despesa/], ['valor', /valor|amount|quantia|montante|^value|total/], ['cat', /categoria|category/],
    ['desc', /descri|histor|lancamento|titulo|title|estabelec|memo|detalhe|^nome|^name|benefici|transacao|^local/],
  ];
  const papelDe = c => { const n = norm(c); if (!n) return null; for (const [p, re] of PAPEIS) if (re.test(n)) return p; return null; };
  function acharCabecalho(rows) {
    for (let i = 0; i < Math.min(rows.length, 40); i++) {
      const map = {}; rows[i].forEach((c, j) => { const p = papelDe(c); if (p && map[p] === undefined) map[p] = j; });
      if (map.data !== undefined && (map.valor !== undefined || map.credito !== undefined || map.debito !== undefined)) return { i, map };
    }
    return null;
  }
  function semCabecalho(rows) {
    const n = Math.max(...rows.slice(0, 30).map(r => r.length)), amostra = rows.slice(0, 30), map = {};
    const frac = (j, f) => amostra.filter(r => r[j] != null && f(r[j])).length / amostra.length;
    let best = -1; for (let j = 0; j < n; j++) { const p = frac(j, x => !!parseDate(x)); if (p > best && p >= .6) { best = p; map.data = j; } }
    let bv = -1; for (let j = n - 1; j >= 0; j--) { if (j === map.data) continue; const p = frac(j, x => !isNaN(parseNum(x)) && /\d[.,]\d{2}\s*[dDcC]?$|^\(?-?\d+\)?$/.test(String(x).trim())); if (p > bv && p >= .6) { bv = p; map.valor = j; } }
    let bl = -1; for (let j = 0; j < n; j++) { if (j === map.data || j === map.valor) continue; const l = amostra.reduce((s, r) => s + String(r[j] || '').length, 0); if (l > bl) { bl = l; map.desc = j; } }
    return map.data !== undefined && map.valor !== undefined ? { i: -1, map } : null;
  }
  const SALDO_RE = /^(saldo|total|s a l d o|resumo)/;
  function linhasCSV(rows, h, map, modo) {
    const out = [];
    rows.slice(h + 1).forEach(r => {
      const data = parseDate(r[map.data], modo); if (!data) return;
      let v; if (map.valor !== undefined) v = parseNum(r[map.valor]); else { const c = parseNum(r[map.credito]), d = parseNum(r[map.debito]); v = (isNaN(c) ? 0 : Math.abs(c)) - (isNaN(d) ? 0 : Math.abs(d)); if (isNaN(c) && isNaN(d)) v = NaN; }
      if (isNaN(v)) return;
      const desc = String(map.desc !== undefined ? r[map.desc] : r.filter((x, j) => j !== map.data && j !== map.valor).join(' ')).replace(/\s+/g, ' ').trim() || 'Lançamento';
      if (SALDO_RE.test(norm(desc)) && (map.valor === undefined || Math.abs(v) < 1e-9 || /saldo/.test(norm(desc)))) return;
      out.push({ data, desc, valor: Math.round(v * 100) / 100, id: map.id !== undefined && String(r[map.id] || '').trim() ? String(r[map.id]).trim() : null });
    });
    return out;
  }
  function modoData(rows, map, h) { // dmy por padrão; mdy só se houver evidência clara
    let a12 = 0, b12 = 0; rows.slice(h + 1).forEach(r => { const m = String(r[map.data] || '').match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-]\d{2,4}/); if (m) { if (+m[1] > 12) a12++; if (+m[2] > 12) b12++; } });
    return b12 > 0 && a12 === 0 ? 'mdy' : 'dmy';
  }
  /** opts: { delim, map, modo } para reanalisar com ajustes manuais do usuário */
  function parseCSV(text, o = {}) {
    const delim = o.delim || detectDelim(text), rows = splitCSV(text, delim); if (!rows.length) return { tipo: 'csv', linhas: [], info: {}, csv: { rows: [], delim, map: {}, h: -1, modo: 'dmy' } };
    let cab = o.map ? { i: o.h != null ? o.h : acharCabecalho(rows) ? acharCabecalho(rows).i : -1, map: o.map } : (acharCabecalho(rows) || semCabecalho(rows));
    if (!cab) return { tipo: 'csv', linhas: [], info: {}, csv: { rows, delim, map: {}, h: -1, modo: 'dmy' } };
    const modo = o.modo || modoData(rows, cab.map, cab.i);
    return { tipo: 'csv', linhas: linhasCSV(rows, cab.i, cab.map, modo), info: {}, csv: { rows, delim, map: cab.map, h: cab.i, modo, cabecalho: cab.i >= 0 ? rows[cab.i] : null } };
  }

  /** Detecta o formato e lê. */
  function parseExtrato(txt) { return /<STMTTRN>/i.test(txt) || /<OFX>/i.test(txt) ? parseOFX(txt) : parseCSV(txt); }

  const api = { parseExtrato, parseOFX, parseCSV, parseNum, parseDate, decode, norm, detectDelim };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Extrato = api;
})(typeof self !== 'undefined' ? self : this);
