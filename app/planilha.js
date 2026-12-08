/* Leitura de planilhas (CSV, TSV, texto colado e XLSX) para a quebra de lançamentos. Sem DOM. */
(function (root) {
  const norm = s =>
    String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim();
  /** "1.234,56", "1234.56", "R$ 1.234,56", "(100)" -> número (ou null) */
  function numero(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    let s = String(v == null ? '' : v)
      .replace(/R\$|\s/g, '')
      .trim();
    if (!s) return null;
    let neg = false;
    if (/^\(.*\)$/.test(s)) {
      neg = true;
      s = s.slice(1, -1);
    }
    if (/^-/.test(s)) {
      neg = true;
      s = s.slice(1);
    }
    if (!/^[\d.,]+$/.test(s)) return null;
    const ul = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
    if (ul >= 0 && s.length - ul - 1 <= 2) s = s.slice(0, ul).replace(/[.,]/g, '') + '.' + s.slice(ul + 1);
    else s = s.replace(/[.,]/g, '');
    const n = parseFloat(s);
    return isNaN(n) ? null : neg ? -n : n;
  }
  function dataISO(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v))) {
      const n = Math.floor(+v);
      if (n < 20000 || n > 80000) return null;
      return new Date(Date.UTC(1899, 11, 30) + n * 86400000).toISOString().slice(0, 10);
    }
    const s = String(v).trim();
    let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
    if (m) {
      const y = m[3].length === 2 ? '20' + m[3] : m[3];
      return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[0] : null;
  }
  function mesISO(v) {
    if (v == null || v === '') return null;
    const s = String(v).trim();
    let m = s.match(/^(\d{1,2})[\/-](\d{4})$/);
    if (m) return `${m[2]}-${m[1].padStart(2, '0')}`;
    m = s.match(/^(\d{4})-(\d{2})/);
    if (m) return m[1] + '-' + m[2];
    const d = dataISO(v);
    return d ? d.slice(0, 7) : null;
  }
  function dividir(texto) {
    const t = String(texto || '').replace(/^﻿/, '');
    const l1 = t.split(/\r?\n/).find(x => x.trim()) || '';
    const cont = c => l1.split(c).length - 1;
    const d = cont('\t') > 0 ? '\t' : cont(';') >= cont(',') && cont(';') > 0 ? ';' : ',';
    const rows = [];
    let row = [],
      cel = '',
      asp = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (asp) {
        if (c === '"') {
          if (t[i + 1] === '"') {
            cel += '"';
            i++;
          } else asp = false;
        } else cel += c;
      } else if (c === '"') asp = true;
      else if (c === d) {
        row.push(cel);
        cel = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && t[i + 1] === '\n') i++;
        row.push(cel);
        cel = '';
        if (row.some(x => x.trim())) rows.push(row);
        row = [];
      } else cel += c;
    }
    row.push(cel);
    if (row.some(x => x.trim())) rows.push(row);
    return rows;
  }
  const H = {
    desc: /^(descri|nome|historico|lancamento|item|fornecedor|favorecido|beneficiario|conta)/,
    valor: /^(valor|quantia|total|montante)/,
    cat: /^categ/,
    venc: /^(venc|data)/,
    comp: /^(compet|mes)/
  };
  /** tabela (matriz) -> [{desc, valor, cat, venc, comp}] com valor > 0 */
  function linhas(tab) {
    tab = (tab || []).filter(r => r && r.some(c => String(c == null ? '' : c).trim()));
    if (!tab.length) return [];
    const cab = tab[0].map(norm),
      ehCab = cab.some(c => H.valor.test(c)) || (cab.some(c => H.desc.test(c)) && numero(tab[0][1]) == null);
    let col = {};
    let dados = tab;
    if (ehCab) {
      dados = tab.slice(1);
      Object.keys(H).forEach(k => {
        const i = cab.findIndex(c => H[k].test(c));
        if (i >= 0 && !Object.values(col).includes(i)) col[k] = i;
      });
    }
    if (col.valor == null) {
      // sem cabeçalho: valor é a primeira coluna numérica, descrição a primeira de texto
      const amostra = dados.slice(0, 10);
      const n = Math.max(...amostra.map(r => r.length));
      for (let i = 0; i < n; i++) {
        const num = amostra.filter(r => numero(r[i]) != null && !dataISO(r[i])).length;
        if (num >= Math.ceil(amostra.length / 2) && col.valor == null) col.valor = i;
      }
      if (col.desc == null)
        for (let i = 0; i < n; i++)
          if (i !== col.valor && amostra.some(r => String(r[i] || '').trim() && numero(r[i]) == null)) {
            col.desc = i;
            break;
          }
      if (col.cat == null && col.desc != null)
        for (let i = 0; i < n; i++)
          if (
            i !== col.valor &&
            i !== col.desc &&
            amostra.some(r => String(r[i] || '').trim() && numero(r[i]) == null)
          ) {
            col.cat = i;
            break;
          }
    }
    if (col.valor == null) return [];
    const out = [];
    dados.forEach(r => {
      const v = numero(r[col.valor]);
      if (v == null || v === 0) return;
      const venc = col.venc != null ? dataISO(r[col.venc]) : null,
        comp = col.comp != null ? mesISO(r[col.comp]) : null;
      out.push({
        desc: col.desc != null ? String(r[col.desc] == null ? '' : r[col.desc]).trim() : '',
        valor: Math.round(Math.abs(v) * 100) / 100,
        cat: col.cat != null ? String(r[col.cat] == null ? '' : r[col.cat]).trim() : '',
        venc,
        comp
      });
    });
    return out;
  }
  /* ---------- XLSX: zip + XML, sem bibliotecas ---------- */
  async function inflar(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter();
    w.write(bytes);
    w.close();
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  async function zipArquivos(buf, nomes) {
    const u = new Uint8Array(buf),
      dv = new DataView(buf);
    let e = -1;
    for (let i = u.length - 22; i >= Math.max(0, u.length - 70000); i--)
      if (dv.getUint32(i, true) === 0x06054b50) {
        e = i;
        break;
      }
    if (e < 0) throw new Error('Arquivo não é uma planilha .xlsx válida');
    const n = dv.getUint16(e + 10, true);
    let p = dv.getUint32(e + 16, true);
    const dec = new TextDecoder(),
      out = {};
    for (let k = 0; k < n; k++) {
      const met = dv.getUint16(p + 10, true),
        csz = dv.getUint32(p + 20, true),
        nl = dv.getUint16(p + 28, true),
        el = dv.getUint16(p + 30, true),
        cl = dv.getUint16(p + 32, true),
        lo = dv.getUint32(p + 42, true),
        nome = dec.decode(u.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + el + cl;
      if (!nomes(nome)) continue;
      const lnl = dv.getUint16(lo + 26, true),
        lel = dv.getUint16(lo + 28, true),
        ini = lo + 30 + lnl + lel,
        dados = u.subarray(ini, ini + csz);
      out[nome] = dec.decode(met === 0 ? dados : await inflar(dados));
    }
    return out;
  }
  const xmlTxt = s =>
    String(s)
      .replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
      .replace(/&amp;/g, '&');
  const colN = ref => {
    let n = 0;
    for (const c of ref.replace(/\d+/g, '')) n = n * 26 + c.charCodeAt(0) - 64;
    return n - 1;
  };
  /** ArrayBuffer de um .xlsx -> matriz da primeira planilha */
  async function xlsx(buf) {
    const f = await zipArquivos(buf, n => /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(n));
    const ss = [];
    (f['xl/sharedStrings.xml'] || '').replace(/<si\b[^>]*>([\s\S]*?)<\/si>/g, (_, x) => ss.push(xmlTxt(x)));
    const nome = Object.keys(f)
      .filter(n => /worksheets/.test(n))
      .sort()[0];
    if (!nome) throw new Error('Planilha vazia');
    const rows = [];
    f[nome].replace(/<row\b[^>]*>([\s\S]*?)<\/row>/g, (_, rx) => {
      const r = [];
      rx.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (_m, at, corpo) => {
        const ref = (at.match(/\br="([A-Z]+\d+)"/) || [])[1],
          t = (at.match(/\bt="(\w+)"/) || [])[1];
        if (!ref || corpo == null) return;
        const v = (corpo.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        let val = '';
        if (t === 's') val = ss[+v] || '';
        else if (t === 'inlineStr') val = xmlTxt(corpo);
        else if (v != null) val = t === 'str' || t === 'e' ? xmlTxt(v) : +v;
        r[colN(ref)] = val;
      });
      rows.push(Array.from(r, x => (x == null ? '' : x)));
    });
    return rows;
  }
  const api = { numero, dataISO, mesISO, dividir, linhas, xlsx };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Planilha = api;
})(typeof window !== 'undefined' ? window : globalThis);
