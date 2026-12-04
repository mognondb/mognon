/* Aprendizado de categorias a partir do histórico (sem DOM; usado pelo app e pelos testes).
   Cada lançamento passado vira uma observação { k: chave do fornecedor, v: valor absoluto, s: sinal, cat, w: peso }.
   Para um lançamento novo, procura o mesmo fornecedor/destinatário e, quando for transferência (PIX/TED),
   exige também um valor parecido: assim "PIX para fulano R$ 1.500" = aluguel, mas "PIX para fulano R$ 40" não. */
(function (root) {
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const GEN = new Set('pix pagamento pagto pgto pag de do da dos das e compra compras debito credito transferencia transf transferido ted doc enviado enviada envio recebido recebida recebimento para por via em no na qr code copia cola ref cod pf pj ltda sa me eireli epp conta corrente online mobile internet banking app'.split(' '));
  const TRANSF_RE = /\b(pix|ted|doc|transf\w*|tev)\b/;
  const COMPRA_RE = /\b(compra|debito em conta|cartao|pagamento de boleto|boleto|tarifa|saque)\b/;

  /** Identificador do fornecedor/destinatário: nome sem ruído + fragmento de CPF/CNPJ, quando houver. */
  function chave(desc) {
    let s = norm(desc); const toks = [];
    s = s.replace(/\*{3}\.?(\d{3})\.?(\d{3})-?\*{2}/g, (m, a, b) => { toks.push('cpf' + a + b); return ' '; });
    s = s.replace(/\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/g, m => { toks.push('doc' + m.replace(/\D/g, '')); return ' '; });
    const words = s.replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !GEN.has(w));
    return words.slice(0, 4).concat(toks.slice(0, 1)).join(' ').trim();
  }
  const ehTransf = desc => { const n = norm(desc); return TRANSF_RE.test(n) && !/\bcompra\b/.test(n); };
  const tol = v => Math.max(v * 0.15, 5);

  /** items: [{ desc, v (com sinal), cat, w? }] -> índice */
  function construir(items) {
    const idx = {}, pre = {};
    items.forEach(it => {
      const k = chave(it.desc); if (!k || !it.cat) return;
      const o = { k, v: Math.abs(it.v), s: it.v < 0 ? -1 : 1, cat: it.cat, w: it.w || 1 };
      (idx[k] = idx[k] || []).push(o);
      const p = k.split(' ').slice(0, 2).join(' '); if (p !== k && k.split(' ').length > 2) (pre[p] = pre[p] || []).push(o);
    });
    return { idx, pre };
  }
  function adicionar(ind, it) { const k = chave(it.desc); if (!k) return; const o = { k, v: Math.abs(it.v), s: it.v < 0 ? -1 : 1, cat: it.cat, w: it.w || 1 }; (ind.idx[k] = ind.idx[k] || []).push(o); }

  /** Devolve { cat, why, n } ou null. */
  function prever(ind, desc, valor) {
    const k = chave(desc); if (!k) return null;
    const s = valor < 0 ? -1 : 1, abs = Math.abs(valor), transf = ehTransf(desc);
    let obs = (ind.idx[k] || []).filter(o => o.s === s);
    if (!obs.length) { const p = k.split(' ').slice(0, 2).join(' '); obs = ((ind.idx[p] || []).concat(ind.pre[p] || [])).filter(o => o.s === s); }
    if (!obs.length) return null;
    const por = {}; obs.forEach(o => { const g = por[o.cat] = por[o.cat] || { cat: o.cat, w: 0, n: 0, vals: [] }; g.w += o.w; g.n += 1; g.vals.push(o.v); });
    const gs = Object.values(por), total = gs.reduce((t, g) => t + g.w, 0);
    const dist = g => Math.min(...g.vals.map(v => Math.abs(v - abs) / (v || 1)));
    const perto = g => g.vals.some(v => Math.abs(v - abs) <= tol(v));
    let esc = null, why = '';
    if (gs.length === 1 && !transf) { esc = gs[0]; why = esc.n > 1 ? `Igual a ${esc.n} lançamentos anteriores` : 'Igual a um lançamento anterior'; }
    else {
      const ok = gs.filter(perto).sort((a, b) => b.w - a.w || dist(a) - dist(b));
      if (ok.length) { esc = ok[0]; why = transf ? 'Mesmo destinatário e valor parecido com um anterior' : 'Mesmo fornecedor e valor parecido com um anterior'; }
      else if (!transf) { const top = gs.sort((a, b) => b.w - a.w)[0]; if (top.w / total >= .7) { esc = top; why = 'Categoria mais usada com este fornecedor'; } }
    }
    return esc ? { cat: esc.cat, why, n: esc.n } : null;
  }
  const api = { chave, ehTransf, construir, adicionar, prever, norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Aprende = api;
})(typeof window !== 'undefined' ? window : globalThis);
