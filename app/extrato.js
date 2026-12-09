/* Leitura de extratos (OFX e CSV). Módulo sem dependência de DOM, usado pelo app e pelos testes.
   Saída: { tipo, linhas: [{ data, desc, valor, id }], info } com valor > 0 = entrada e valor < 0 = saída. */
(function (root) {
  const norm = s =>
    String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  const MES = {
    jan: 1,
    fev: 2,
    mar: 3,
    abr: 4,
    mai: 5,
    jun: 6,
    jul: 7,
    ago: 8,
    set: 9,
    out: 10,
    nov: 11,
    dez: 12,
    feb: 2,
    apr: 4,
    may: 5,
    aug: 8,
    sep: 9,
    oct: 10,
    dec: 12
  };
  const pad = n => String(n).padStart(2, '0');
  const okDate = (y, m, d) =>
    y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate();
  const iso = (y, m, d) => (okDate(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null);

  function decode(buf) {
    let t;
    try {
      t = new TextDecoder('utf-8', { fatal: true }).decode(buf);
    } catch (e) {
      t = new TextDecoder('windows-1252').decode(buf);
    }
    return t.replace(/^﻿/, '');
  }

  /** modo: 'dmy' (padrão BR) ou 'mdy' */
  function parseDate(s, modo) {
    s = String(s || '').trim();
    let m;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return iso(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{4})\/(\d{2})\/(\d{2})/))) return iso(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})(?!\d)/))) return iso(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})(?!\d)/))) {
      let a = +m[1],
        b = +m[2],
        y = +m[3];
      if (y < 100) y += 2000;
      return modo === 'mdy' ? iso(y, a, b) : iso(y, b, a);
    }
    if ((m = norm(s).match(/^(\d{1,2})(?: de)? ([a-z]{3})[a-z]*\.?(?: de)? (\d{4})/)) && MES[m[2]])
      return iso(+m[3], MES[m[2]], +m[1]);
    return null;
  }

  /** Aceita "1.234,56", "1,234.56", "-23.90", "R$ 12,00", "(45,10)", "45,10-", "45,10 D", "45,10 C". */
  function parseNum(s) {
    if (typeof s === 'number') return s;
    s = String(s == null ? '' : s).trim();
    if (!s) return NaN;
    let neg = false;
    s = s.replace(/R\$|\s/g, '');
    if (/^\(.*\)$/.test(s)) {
      neg = true;
      s = s.slice(1, -1);
    }
    if (/[dD]$/.test(s) && /\d/.test(s)) {
      neg = true;
      s = s.slice(0, -1);
    } else if (/[cC]$/.test(s) && /\d/.test(s)) s = s.slice(0, -1);
    if (s.endsWith('-')) {
      neg = !neg;
      s = s.slice(0, -1);
    }
    if (s.startsWith('-')) {
      neg = !neg;
      s = s.slice(1);
    } else if (s.startsWith('+')) s = s.slice(1);
    if (!/^[\d.,]+$/.test(s)) return NaN;
    const lc = s.lastIndexOf(','),
      lp = s.lastIndexOf('.');
    if (lc >= 0 && lp >= 0) s = lc > lp ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (lc >= 0) s = (s.match(/,/g) || []).length > 1 ? s.replace(/,/g, '') : s.replace(',', '.');
    else if (lp >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const v = parseFloat(s);
    return isNaN(v) ? NaN : neg ? -v : v;
  }

  // ---------------------------------------------------------------- OFX
  function parseOFX(txt) {
    const tag = (b, k) => {
      const m = b.match(new RegExp('<' + k + '>([^<\\r\\n]*)', 'i'));
      return m ? m[1].trim() : '';
    };
    const linhas = [],
      blocos = txt.match(/<STMTTRN>[\s\S]*?(?:<\/STMTTRN>|(?=<STMTTRN>)|(?=<\/BANKTRANLIST>)|$)/gi) || [];
    blocos.forEach(b => {
      const data = parseDate(tag(b, 'DTPOSTED').slice(0, 8)),
        raw = tag(b, 'TRNAMT'),
        v = parseFloat(raw.replace(/\s/g, '').replace(',', '.'));
      if (!data || isNaN(v)) return;
      const nome = tag(b, 'NAME'),
        memo = tag(b, 'MEMO'),
        desc = (
          nome && memo && norm(memo) !== norm(nome) && !norm(memo).includes(norm(nome))
            ? `${nome} - ${memo}`
            : memo || nome || 'Lançamento'
        )
          .replace(/\s+/g, ' ')
          .trim();
      linhas.push({ data, desc, valor: Math.round(v * 100) / 100, id: tag(b, 'FITID') || null });
    });
    const card = /<CREDITCARDMSGSRSV1|<CCSTMTRS|<CCACCTFROM/i.test(txt);
    const bal = txt.match(/<LEDGERBAL>[\s\S]*?<BALAMT>([^<\r\n]+)[\s\S]*?<DTASOF>([^<\r\n]+)/i);
    return {
      tipo: 'ofx',
      linhas,
      info: {
        card,
        acct: tag(txt, 'ACCTID') || null,
        org: tag(txt, 'ORG') || null,
        ini: parseDate(tag(txt, 'DTSTART').slice(0, 8)),
        fim: parseDate(tag(txt, 'DTEND').slice(0, 8)),
        saldo: bal
          ? { valor: parseFloat(bal[1].replace(',', '.')), data: parseDate(bal[2].trim().slice(0, 8)) }
          : null
      }
    };
  }

  // ---------------------------------------------------------------- CSV
  function splitCSV(text, d) {
    const rows = [];
    let row = [],
      cur = '',
      q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            cur += '"';
            i++;
          } else q = false;
        } else cur += c;
      } else if (c === '"' && cur === '') q = true;
      else if (c === d) {
        row.push(cur);
        cur = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur);
        cur = '';
        if (row.some(x => x.trim() !== '')) rows.push(row);
        row = [];
      } else cur += c;
    }
    row.push(cur);
    if (row.some(x => x.trim() !== '')) rows.push(row);
    return rows;
  }
  function detectDelim(text) {
    const lines = text
      .split(/\r?\n/)
      .filter(l => l.trim())
      .slice(0, 25);
    let best = ';',
      bs = -1;
    for (const d of [';', '\t', '|', ',']) {
      const cnt = lines
        .map(l => {
          let n = 0,
            q = false;
          for (const c of l) {
            if (c === '"') q = !q;
            else if (c === d && !q) n++;
          }
          return n;
        })
        .filter(n => n > 0);
      const freq = {};
      cnt.forEach(n => {
        freq[n] = (freq[n] || 0) + 1;
      });
      const top = Math.max(0, ...Object.values(freq));
      if (top > bs) {
        bs = top;
        best = d;
      }
    }
    return best;
  }
  const PAPEIS = [
    ['saldo', /saldo|balance/],
    ['id', /identificador|^id$|fitid|documento|nsu|autentic|codigo/],
    ['data', /^data|^date|^dt\b|^dia$|data (do |de )?(lancamento|movimentacao|transacao|compra|pagamento)/],
    ['credito', /credit|entrada|receita/],
    ['debito', /debit|saida|despesa/],
    ['valor', /valor|amount|quantia|montante|^value|total/],
    ['cat', /categoria|category/],
    [
      'desc',
      /descri|histor|lancamento|titulo|title|estabelec|memo|detalhe|^nome|^name|benefici|transacao|^local/
    ]
  ];
  const papelDe = c => {
    const n = norm(c);
    if (!n) return null;
    for (const [p, re] of PAPEIS) if (re.test(n)) return p;
    return null;
  };
  function acharCabecalho(rows) {
    for (let i = 0; i < Math.min(rows.length, 40); i++) {
      const map = {};
      rows[i].forEach((c, j) => {
        const p = papelDe(c);
        if (p && map[p] === undefined) map[p] = j;
      });
      if (
        map.data !== undefined &&
        (map.valor !== undefined || map.credito !== undefined || map.debito !== undefined)
      )
        return { i, map };
    }
    return null;
  }
  function semCabecalho(rows) {
    const n = Math.max(...rows.slice(0, 30).map(r => r.length)),
      amostra = rows.slice(0, 30),
      map = {};
    const frac = (j, f) => amostra.filter(r => r[j] != null && f(r[j])).length / amostra.length;
    let best = -1;
    for (let j = 0; j < n; j++) {
      const p = frac(j, x => !!parseDate(x));
      if (p > best && p >= 0.6) {
        best = p;
        map.data = j;
      }
    }
    let bv = -1;
    for (let j = n - 1; j >= 0; j--) {
      if (j === map.data) continue;
      const p = frac(
        j,
        x => !isNaN(parseNum(x)) && /\d[.,]\d{2}\s*[dDcC]?$|^\(?-?\d+\)?$/.test(String(x).trim())
      );
      if (p > bv && p >= 0.6) {
        bv = p;
        map.valor = j;
      }
    }
    let bl = -1;
    for (let j = 0; j < n; j++) {
      if (j === map.data || j === map.valor) continue;
      const l = amostra.reduce((s, r) => s + String(r[j] || '').length, 0);
      if (l > bl) {
        bl = l;
        map.desc = j;
      }
    }
    return map.data !== undefined && map.valor !== undefined ? { i: -1, map } : null;
  }
  const SALDO_RE = /^(saldo|total|s a l d o|resumo)/;
  function linhasCSV(rows, h, map, modo) {
    const out = [];
    rows.slice(h + 1).forEach(r => {
      const data = parseDate(r[map.data], modo);
      if (!data) return;
      let v;
      if (map.valor !== undefined) v = parseNum(r[map.valor]);
      else {
        const c = parseNum(r[map.credito]),
          d = parseNum(r[map.debito]);
        v = (isNaN(c) ? 0 : Math.abs(c)) - (isNaN(d) ? 0 : Math.abs(d));
        if (isNaN(c) && isNaN(d)) v = NaN;
      }
      if (isNaN(v)) return;
      const desc = String(
        map.desc !== undefined ? r[map.desc] : r.filter((x, j) => j !== map.data && j !== map.valor).join(' ')
      )
        .replace(/\s+/g, ' ')
        .trim();
      if (!desc && map.desc !== undefined) return; // sem descrição = saldo do dia
      if (!desc) return;
      if (
        SALDO_RE.test(norm(desc)) &&
        (map.valor === undefined || Math.abs(v) < 1e-9 || /saldo/.test(norm(desc)))
      )
        return;
      out.push({
        data,
        desc,
        valor: Math.round(v * 100) / 100,
        id: map.id !== undefined && String(r[map.id] || '').trim() ? String(r[map.id]).trim() : null,
        ...(map.cat !== undefined && String(r[map.cat] || '').trim()
          ? { catBanco: String(r[map.cat]).replace(/\s+/g, ' ').trim() }
          : {})
      });
    });
    return out;
  }
  /** Saldo no fim de cada dia, quando o CSV tem coluna de saldo. */
  function saldosCSV(rows, h, map, modo) {
    if (map.saldo === undefined) return [];
    const pts = [];
    rows.slice(h + 1).forEach(r => {
      const data = parseDate(r[map.data], modo),
        v = parseNum(r[map.saldo]);
      if (data && !isNaN(v)) pts.push({ data, valor: Math.round(v * 100) / 100 });
    });
    if (pts.length < 1) return [];
    const asc = pts[0].data <= pts[pts.length - 1].data,
      m = new Map();
    pts.forEach(q => {
      if (asc || !m.has(q.data)) m.set(q.data, q);
    });
    return [...m.values()].sort((a, b) => a.data.localeCompare(b.data));
  }
  function modoData(rows, map, h) {
    // dmy por padrão; mdy só se houver evidência clara
    let a12 = 0,
      b12 = 0;
    rows.slice(h + 1).forEach(r => {
      const m = String(r[map.data] || '').match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-]\d{2,4}/);
      if (m) {
        if (+m[1] > 12) a12++;
        if (+m[2] > 12) b12++;
      }
    });
    return b12 > 0 && a12 === 0 ? 'mdy' : 'dmy';
  }
  /** opts: { delim, map, modo } para reanalisar com ajustes manuais do usuário */
  function parseCSV(text, o = {}) {
    const delim = o.delim || detectDelim(text),
      rows = splitCSV(text, delim);
    if (!rows.length)
      return { tipo: 'csv', linhas: [], info: {}, csv: { rows: [], delim, map: {}, h: -1, modo: 'dmy' } };
    let cab = o.map
      ? { i: o.h != null ? o.h : acharCabecalho(rows) ? acharCabecalho(rows).i : -1, map: o.map }
      : acharCabecalho(rows) || semCabecalho(rows);
    if (!cab) return { tipo: 'csv', linhas: [], info: {}, csv: { rows, delim, map: {}, h: -1, modo: 'dmy' } };
    const modo = o.modo || modoData(rows, cab.map, cab.i);
    const saldos = saldosCSV(rows, cab.i, cab.map, modo);
    return {
      tipo: 'csv',
      linhas: linhasCSV(rows, cab.i, cab.map, modo),
      info: saldos.length ? { saldos, saldo: saldos[saldos.length - 1] } : {},
      csv: { rows, delim, map: cab.map, h: cab.i, modo, cabecalho: cab.i >= 0 ? rows[cab.i] : null }
    };
  }

  // ---------------------------------------------------------------- PDF (texto já extraído)
  /** Agrupa os itens de texto do pdf.js ({str,x,y,w}) em linhas, de cima para baixo. */
  function linhasDeItens(items) {
    const its = items.filter(i => String(i.str).trim() !== '').sort((a, b) => b.y - a.y || a.x - b.x),
      rows = [];
    its.forEach(i => {
      const r = rows.find(r => Math.abs(r.y - i.y) <= 3);
      if (r) r.it.push(i);
      else rows.push({ y: i.y, it: [i] });
    });
    return rows
      .sort((a, b) => b.y - a.y)
      .map(r => {
        r.it.sort((a, b) => a.x - b.x);
        let t = '',
          fim = null;
        r.it.forEach(i => {
          t += (fim != null ? (i.x - fim > 6 ? '  ' : ' ') : '') + String(i.str).trim();
          fim = i.x + (i.w || 0);
        });
        return t.replace(/ {3,}/g, '  ').trim();
      })
      .filter(Boolean);
  }
  const NUM_RE = /(?:R\$\s*)?[-+(]?\s*\d{1,3}(?:\.\d{3})*,\d{2}\)?(?:\s*[-DCdc](?![A-Za-z]))?(?![\d,])/g;
  const DATA_RE =
    /^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{4}|\d{2}))?(?![\d,.]\d)|^(\d{1,2})\s+(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?(?:\s+(?:de\s+)?(\d{4}))?/i;
  const CRED_RE =
    /recebid|recebimento|credito|credit|deposito|salario|estorno|rendimento|\brend\b|^entrada\b|provento|dividendo|reembolso|devolu|cashback|resgate/;
  const IGN_RE =
    /^(saldo|total|subtotal|resumo|limite|pagamento minimo|encargos|juros|valor da fatura|fatura anterior|lancamentos? (futuros|do mes))|\bsaldo (anterior|final|do dia|disponivel|em conta)\b/;
  /** lines: array de strings (uma por linha do PDF). Devolve o mesmo formato dos outros parsers. */
  /** Layout "por dia": uma linha de data ("7 dezembro 2026") e, abaixo, cada lançamento terminando no valor com sinal
      ("Superm. Bistek  -R$ 80,98"), às vezes seguido de uma linha de detalhe ("Compra no Alimentação • 19:54"). Ex.: extratos de vale-alimentação. */
  function parseAgrupado(lines) {
    const dia = /^(\d{1,2})\s+(?:de\s+)?([a-zçãé]{3,9})\.?\s+(?:de\s+)?(\d{4})$/i,
      item = /^(.*?\S)\s+([-+−])\s*R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})$/;
    const out = [];
    let data = null;
    lines.forEach(raw => {
      const l = raw.replace(/\s+/g, ' ').trim(),
        d = dia.exec(l);
      if (d) {
        const mo = MES[norm(d[2]).slice(0, 3)];
        data = mo ? iso(+d[3], mo, +d[1]) : null;
        return;
      }
      const m = item.exec(l);
      if (!m || !data) return;
      const desc = m[1].replace(/^[-–—·\s]+|[-–—·\s]+$/g, '');
      if (!desc || IGN_RE.test(norm(desc))) return;
      const v = parseNum(m[3]);
      if (isNaN(v)) return;
      out.push({ data, desc, valor: Math.round((m[2] === '+' ? v : -v) * 100) / 100, id: null });
    });
    return out;
  }

  /** Extrato de conta do Nubank: "02 SET 2024  Total de entradas + 1.700,00" abre o dia; cada item vem sem sinal
      ("Compra no débito  Mercado  30,00") e o sinal é dado pelo bloco "Total de entradas/saídas". "Saldo do dia" e resumos são ignorados. */
  function parseNubankConta(lines) {
    const dia = /^(\d{1,2})\s+([A-Za-zçÇ]{3})\s+(\d{4})\s*Total de (entradas|saídas|saidas)\b/i,
      sec = /^Total de (entradas|saídas|saidas)\b/i,
      item = /^(.*?\S)\s+(\d{1,3}(?:\.\d{3})*,\d{2})$/;
    const out = [],
      saldos = [];
    let data = null,
      sinal = 0,
      achou = false,
      ini = null,
      pIni = null;
    lines.forEach(raw => {
      const l = raw.replace(/ {2,}/g, '  ').trim();
      let m = dia.exec(l);
      if (!data) {
        const h = /^(\d{1,2}) DE ([A-ZÇa-zç]+) DE (\d{4}) a /i.exec(l),
          si = /^Saldo inicial\s+(-?\d{1,3}(?:\.\d{3})*,\d{2})$/i.exec(l);
        if (h && MES[norm(h[2]).slice(0, 3)] && !pIni) pIni = iso(+h[3], MES[norm(h[2]).slice(0, 3)], +h[1]);
        if (si && ini == null) ini = parseNum(si[1]);
      }
      if (m) {
        const mo = MES[norm(m[2])];
        data = mo ? iso(+m[3], mo, +m[1]) : null;
        sinal = /^ent/i.test(m[4]) ? 1 : -1;
        achou = true;
        return;
      }
      if ((m = sec.exec(l))) {
        sinal = /^ent/i.test(m[1]) ? 1 : -1;
        return;
      }
      if (!data || !sinal) return;
      if (/^saldo\b|^total\b|^rendimento l/i.test(norm(l))) {
        if (/^saldo do dia/.test(norm(l))) {
          const q = item.exec(l),
            sv = q && parseNum(q[2]);
          if (sv != null && !isNaN(sv)) saldos.push({ data, valor: sv });
          sinal = 0;
        }
        return;
      }
      if (!(m = item.exec(l))) return;
      const v = parseNum(m[2]);
      if (isNaN(v)) return;
      const cru = m[1].replace(/ - [•*\d].*$/, '').replace(/\s*-\s*$/, ''),
        partes = cru.split(/ {2,}/),
        tipo = partes[0].trim();
      let det = (partes[1] || '').trim();
      if (/^\d|^Ag[eê]ncia|^Conta:/i.test(det)) det = '';
      out.push({
        data,
        desc: det ? `${tipo} - ${det}` : tipo,
        valor: Math.round(sinal * v * 100) / 100,
        id: null
      });
    });
    if (achou && ini != null && pIni) {
      const d = new Date(pIni + 'T12:00:00');
      d.setDate(d.getDate() - 1);
      saldos.unshift({ data: d.toISOString().slice(0, 10), valor: ini, inicio: true });
    }
    return achou ? { linhas: out, saldos } : null;
  }

  function parsePDFLines(lines, o = {}) {
    const nu = parseNubankConta(lines);
    if (nu && nu.linhas.length)
      return {
        tipo: 'pdf',
        linhas: nu.linhas,
        info: {
          semSinal: false,
          ref: nu.linhas[0].data,
          saldos: nu.saldos,
          saldo: nu.saldos.length ? nu.saldos[nu.saldos.length - 1] : null
        }
      };
    const hoje = o.hoje ? new Date(o.hoje) : new Date(),
      full = [];
    lines.forEach(l => {
      (l.match(/\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4}/g) || []).forEach(d => {
        const x = parseDate(d);
        if (x) full.push(x);
      });
      if (/fatura|emiss[aã]o|vencimento/i.test(l))
        (l.match(/\b\d{1,2}\s+[A-Za-z]{3}\s+\d{4}\b/g) || []).forEach(d => {
          const q = d.split(/\s+/),
            mo = MES[norm(q[1])];
          const x = mo && iso(+q[2], mo, +q[0]);
          if (x) full.push(x);
        });
    });
    const ref = full.length
      ? full.sort().slice(-1)[0]
      : iso(hoje.getFullYear(), hoje.getMonth() + 1, hoje.getDate());
    const refY = +ref.slice(0, 4),
      refM = +ref.slice(5, 7),
      cand = [];
    lines.forEach(raw => {
      const l = raw.trim(),
        m = l.match(DATA_RE);
      if (!m) return;
      let d, mo, y;
      if (m[1] !== undefined) {
        d = +m[1];
        mo = +m[2];
        y = m[3] ? +m[3] : null;
      } else {
        d = +m[4];
        mo = MES[m[5].toLowerCase()];
        y = m[6] ? +m[6] : null;
      }
      if (y != null && y < 100) y += 2000;
      const resto = l.slice(m[0].length),
        nums = [];
      let mm;
      NUM_RE.lastIndex = 0;
      while ((mm = NUM_RE.exec(resto))) nums.push({ t: mm[0], i: mm.index });
      if (nums.length) cand.push({ d, mo, y, resto, nums });
    });
    const duas = cand.length > 2 && cand.filter(c => c.nums.length >= 2).length / cand.length > 0.6; // valor + saldo
    const out = [];
    let explicit = 0;
    cand.forEach(c => {
      const n = duas && c.nums.length >= 2 ? c.nums[c.nums.length - 2] : c.nums[c.nums.length - 1];
      let y = c.y;
      if (y == null) {
        y = refY;
        if (c.mo > refM + 1) y = refY - 1;
      }
      const data = iso(y, c.mo, c.d);
      if (!data) return;
      let desc = c.resto
        .slice(0, c.nums[0].i)
        .replace(/\s+/g, ' ')
        .replace(/^[-–—·\s]+|[-–—·\s]+$/g, '');
      if (!desc) desc = c.resto.replace(NUM_RE, ' ').replace(/\s+/g, ' ').trim();
      if (!desc) return; // linha só com data e valor = saldo do dia
      if (IGN_RE.test(norm(desc)) || /^pagamento em( \d|$)/.test(norm(desc))) return;
      let v = parseNum(n.t);
      if (isNaN(v)) return;
      const sinal = /^\s*(?:R\$\s*)?[-+(]|[-DCdc]\s*$|\)$/.test(n.t.trim());
      if (sinal) explicit++;
      else v = CRED_RE.test(norm(desc)) ? Math.abs(v) : -Math.abs(v);
      out.push({ data, desc, valor: Math.round(v * 100) / 100, id: null });
    });
    const ag = parseAgrupado(lines);
    if (ag.length > out.length)
      return { tipo: 'pdf', linhas: ag, info: { semSinal: false, ref: ag[0].data } };
    return { tipo: 'pdf', linhas: out, info: { semSinal: explicit === 0, ref } };
  }

  /** Detecta o formato e lê. */
  function parseExtrato(txt) {
    return /<STMTTRN>/i.test(txt) || /<OFX>/i.test(txt) ? parseOFX(txt) : parseCSV(txt);
  }

  const api = {
    parsePDFLines,
    linhasDeItens,
    parseExtrato,
    parseOFX,
    parseCSV,
    parseNum,
    parseDate,
    decode,
    norm,
    detectDelim
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Extrato = api;
})(typeof self !== 'undefined' ? self : this);
