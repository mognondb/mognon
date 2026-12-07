/* Leitura de notificações e avisos de banco (texto copiado ou recebido por atalho).
   Reconhece compras aprovadas, Pix e transferências enviados ou recebidos, saques e depósitos.
   Módulo sem DOM, usado pelo app e pelos testes. */
(function (root) {
  const norm = s =>
    String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase();
  const pad = n => String(n).padStart(2, '0');
  const valorDe = s => {
    const n = parseFloat(String(s).replace(/\./g, '').replace(',', '.'));
    return isNaN(n) ? NaN : n;
  };
  const VAL_RE = /R\$\s*(\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d+(?:,\d{2})?)/gi;
  const IGNORA_ANTES = /(limite|saldo|dispon[ií]vel|parcela|total da fatura|fatura)\s*(?:de|:|é|atual)?\s*$/i;

  function acharValor(t) {
    let m;
    VAL_RE.lastIndex = 0;
    while ((m = VAL_RE.exec(t))) {
      const antes = t.slice(Math.max(0, m.index - 28), m.index);
      if (IGNORA_ANTES.test(antes)) continue;
      const v = valorDe(m[1]);
      if (v > 0) return v;
    }
    return NaN;
  }
  const isData = s => /^\d{1,2}\/\d{1,2}/.test(s);
  const LIMPA = s =>
    s
      .replace(/[\s.\-–—:]+$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

  function acharNome(t, tipo) {
    let m;
    if (
      (m = t.match(/([A-ZÀ-Ú][\wÀ-ú.'\-]*(?:\s+[A-ZÀ-Ú][\wÀ-ú.'\-]*)*)\s+te\s+(?:enviou|transferiu|pagou)/))
    )
      return LIMPA(m[1]);
    const reDe =
      /\b(?:de|do|da|para|pra|com)\s+([A-ZÀ-Ú][\wÀ-ú.'*&\-]*(?:\s+(?!R\$)[A-ZÀ-Ú0-9][\wÀ-ú.'*&\-]*)*)/g;
    const reEm = /\b(?:em|no|na)\s+([A-Z0-9][A-Z0-9*&'\-.]*(?:\s+(?!R\$)[A-Z0-9*&'\-.]+)*)/g;
    const prefereEm = /compra|aprovad|d[eé]bito|cr[eé]dito|cart[aã]o/i.test(t) && !/pix|transfer/i.test(t);
    for (const re of prefereEm ? [reEm, reDe] : [reDe, reEm]) {
      re.lastIndex = 0;
      while ((m = re.exec(t))) {
        const nome = LIMPA(m[1]),
          seg = t[m.index + m[0].length];
        if (
          nome &&
          seg !== '/' &&
          !isData(nome) &&
          !/^(R|RS)\b/.test(nome) &&
          nome.length >= 2 &&
          !/^(conta|sua|seu|valor|hora|dia)$/i.test(nome)
        )
          return nome;
      }
    }
    return '';
  }

  function parse(texto, hoje) {
    const t = String(texto || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!t) return null;
    const n = norm(t);
    const valor = acharValor(t);
    if (!(valor > 0)) return null;
    if (/fatura/.test(n) && /(pagamento|paga|pago|vence|fechou|dispon)/.test(n) && !/compra/.test(n))
      return null; // aviso ou pagamento de fatura, não é um gasto
    const estorno = /(estorno|estornad|reembolso|devolu)/.test(n);
    const entrada =
      estorno ||
      /(recebeu|recebid[oa]|te enviou|te transferiu|te pagou|credito em conta|credito de|deposito|salario|rendimento)/.test(
        n
      );
    const saida = /(compra|aprovad|pagamento|pagou|debito|enviou|enviad[oa]|saque|transferiu|boleto)/.test(n);
    if (!entrada && !saida) return null;
    const tipo = entrada ? 'in' : 'out';
    const forma = /pix/.test(n)
      ? 'pix'
      : /boleto/.test(n)
        ? 'boleto'
        : /saque/.test(n)
          ? 'saque'
          : /(transfer|ted\b|doc\b)/.test(n)
            ? 'transferencia'
            : /credito|cart[aã]o|cartao/.test(n) && !/debito/.test(n)
              ? 'credito'
              : /debito/.test(n)
                ? 'debito'
                : '';
    const fin = t.match(/(?:final|cart[aã]o|\*{2,4})\s*[:\-]?\s*(\d{4})\b/i);
    const nome = acharNome(t, tipo);
    const rot =
      {
        pix: tipo === 'in' ? 'Pix recebido' : 'Pix enviado',
        transferencia: tipo === 'in' ? 'Transferência recebida' : 'Transferência enviada',
        boleto: 'Pagamento de boleto',
        saque: 'Saque',
        credito: 'Compra no cartão',
        debito: 'Compra no débito'
      }[forma] || (tipo === 'in' ? (estorno ? 'Estorno' : 'Valor recebido') : 'Compra');
    const desc = nome
      ? forma === 'pix' || forma === 'transferencia'
        ? `${rot} ${nome}`
        : estorno
          ? `Estorno ${nome}`
          : nome
      : rot;
    const ref = hoje ? new Date(hoje + 'T12:00:00') : new Date();
    let data = `${ref.getFullYear()}-${pad(ref.getMonth() + 1)}-${pad(ref.getDate())}`;
    const d = t.match(/(?<![\d,.])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d,])/);
    if (d) {
      let y = d[3] ? +d[3] : ref.getFullYear();
      if (y < 100) y += 2000;
      const mo = +d[2],
        dd = +d[1];
      if (mo >= 1 && mo <= 12 && dd >= 1 && dd <= 31) {
        let c = new Date(y, mo - 1, dd, 12);
        if (!d[3] && c - ref > 864e5) c = new Date(y - 1, mo - 1, dd, 12);
        data = `${c.getFullYear()}-${pad(c.getMonth() + 1)}-${pad(c.getDate())}`;
      }
    }
    return {
      tipo,
      valor,
      desc: desc.slice(0, 80),
      forma,
      final: fin ? fin[1] : '',
      data,
      estorno,
      texto: t.slice(0, 300)
    };
  }

  /** Separa vários avisos colados de uma vez (linhas em branco ou uma notificação por linha). */
  function separar(texto) {
    const out = [];
    String(texto || '')
      .split(/\n\s*\n+/)
      .forEach(b => {
        b = b.trim();
        if (!b) return;
        const ls = b
          .split('\n')
          .map(x => x.trim())
          .filter(Boolean);
        if (ls.length > 1 && ls.every(l => /R\$/.test(l))) ls.forEach(l => out.push(l));
        else out.push(ls.join(' '));
      });
    return out;
  }
  const api = { parse, separar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Notif = api;
})(typeof window !== 'undefined' ? window : globalThis);
