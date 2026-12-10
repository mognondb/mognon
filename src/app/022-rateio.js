  /* ---------- Rateio: pagar por todos e receber depois ---------- */
  const rachaSrc = id => {
    const t = db.tx.find(x => x.id === id);
    return t || db.compras.find(x => x.id === String(id).split('#')[0]) || null;
  };
  const rachaTotal = src => (src.total != null && src.cartao ? src.total : Math.abs(src.valor));
  const rachaFalta = src => Math.round((rachaTotal(src) - minhaParte(src, rachaTotal(src))) * 100) / 100;
  const rachaRecebido = src =>
    Math.round(db.tx.filter(x => x.reembDe === src.id).reduce((s, x) => s + x.valor, 0) * 100) / 100;
  const rachaResta = src =>
    src.reembolsado ? 0 : Math.max(0, Math.round((rachaFalta(src) - rachaRecebido(src)) * 100) / 100);
  const rachasPend = () => {
    const vistos = {},
      out = [];
    allTx()
      .filter(t => t.rachar > 1 && t.valor < 0 && !t.previsto)
      .forEach(t => {
        const src = rachaSrc(t.id);
        if (!src || vistos[src.id] || rachaResta(src) < 0.01) return;
        vistos[src.id] = 1;
        out.push({ src, data: t.data, resta: rachaResta(src) });
      });
    return out.sort((x, y) => y.data.localeCompare(x.data));
  };
  const pixLivres = () =>
    db.tx
      .filter(
        t =>
          t.valor > 0 &&
          !t.transf &&
          !t.reemb &&
          !t.fatura &&
          !t.invest &&
          !t.ret &&
          !t.retg &&
          !t.previsto &&
          !t.rec &&
          !t.divida
      )
      .sort((x, y) => y.data.localeCompare(x.data))
      .slice(0, 40);
  function vincula(tx, src) {
    tx.reemb = true;
    tx.cat = 'reemb';
    tx.reembDe = src.id;
    save();
  }
  function reembSheet(id) {
    const src = rachaSrc(id);
    if (!src) return;
    const falta = rachaFalta(src),
      rec = rachaRecebido(src),
      resta = rachaResta(src),
      livres = pixLivres();
    sheet(`<h3>Receber o rateio<button data-act="close">×</button></h3><p class="muted small">${esc(src.desc)}: você pagou ${brl(rachaTotal(src))} e a sua parte é ${brl(minhaParte(src, rachaTotal(src)))}${src.minha == null ? ` (dividido por ${src.rachar})` : ''}. As outras pessoas devem ${brl(falta)}${rec > 0 ? ` · já recebido ${brl(rec)}` : ''} · <b>falta ${brl(resta)}</b>. O que elas devolvem entra na conta mas não conta como receita.</p>
    ${livres.length ? `<div class="field"><label>Esse Pix já está nos seus lançamentos?</label><select id="rb-pix"><option value="">Não, registrar um novo recebimento</option>${livres.map(x => `<option value="${x.id}">${fmtD(x.data)} · ${esc(x.desc)} · ${brl(x.valor)}</option>`).join('')}</select></div>` : ''}
    <div id="rb-novo"><div class="field"><label>Valor recebido</label><input class="amount" id="rb-v" inputmode="decimal" value="${String(resta || falta).replace('.', ',')}"></div><div class="field"><label>Quem pagou (opcional)</label><input id="rb-q" placeholder="Ex.: João"></div><div class="field"><label>Conta que recebeu</label><select id="rb-c">${accOpts(src.conta || db.accounts[0].id)}</select></div><div class="field"><label>Data</label><input type="date" id="rb-d" value="${TODAY}"></div></div>
    <div class="actions"><button class="btn" id="rb-ok">Registrar</button></div>${resta >= 0.01 ? '<button class="btn ghost" id="rb-fim" style="width:100%;margin-top:8px">Não vou receber o restante (assumir o que falta)</button>' : ''}`);
    const fim = $('#rb-fim');
    if (fim)
      fim.onclick = () => {
        src.minha = r2(rachaTotal(src) - rec);
        save();
        closeSheet();
        render();
        toast('Rateio encerrado: o restante ficou como gasto seu');
      };
    const pix = $('#rb-pix');
    if (pix) pix.onchange = () => ($('#rb-novo').hidden = !!pix.value);
    $('#rb-ok').onclick = () => {
      if (pix && pix.value) {
        const x = db.tx.find(q => q.id === pix.value);
        if (!x) return;
        vincula(x, src);
      } else {
        const v = num($('#rb-v').value);
        if (!(v > 0)) return toast('Valor inválido');
        const q = $('#rb-q').value.trim();
        db.tx.push({
          id: 't' + Date.now(),
          data: $('#rb-d').value || TODAY,
          desc: 'Reembolso' + (q ? ' de ' + q : '') + ': ' + src.desc,
          valor: v,
          cat: 'reemb',
          conta: $('#rb-c').value,
          reemb: true,
          reembDe: src.id
        });
      }
      save();
      closeSheet();
      render();
      toast(rachaResta(src) < 0.01 ? 'Rateio quitado' : `Registrado · falta ${brl(rachaResta(src))}`);
    };
  }
  ACT.reembvinc = (b, d) => {
    const x = db.tx.find(q => q.id === d.id),
      pend = rachasPend();
    if (!x) return;
    if (!pend.length) return toast('Nenhum rateio pendente. Marque uma despesa como dividida primeiro');
    sheet(`<h3>Esse Pix é de um rateio<button data-act="close">×</button></h3><p class="muted small">${esc(x.desc)} · ${brl(x.valor)} em ${fmtD(x.data)}. Escolha a despesa que ele reembolsa: deixa de contar como receita.</p>
    <div class="mlist">${pend.map(p => `<button class="mrow" data-rv="${p.src.id}"><b>${esc(p.src.desc)}</b><span class="small muted">${fmtD(p.data)} · falta ${brl(p.resta)}</span></button>`).join('')}</div>`);
    document.querySelectorAll('[data-rv]').forEach(
      bt =>
        (bt.onclick = () => {
          const src = rachaSrc(bt.dataset.rv);
          if (!src) return;
          vincula(x, src);
          closeSheet();
          render();
          toast(rachaResta(src) < 0.01 ? 'Rateio quitado' : `Vinculado · falta ${brl(rachaResta(src))}`);
        })
    );
  };
  function payFatSheet(cid, key) {
    const c = cardOf(cid),
      fi = faturaInfo(c, key),
      i = (c.juros || 12) / 100;
    sheet(`<h3>Pagar fatura<button data-act="close">×</button></h3><p class="muted">${esc(c.nome)} · competência ${mesAno(key)} · vence ${fmtD(fi.venc)}</p>
    <div class="field"><label>Total da fatura</label><div class="numbig" style="font-size:1.35rem">${brl(fi.total)}</div></div>
    <div class="field"><label>Valor a pagar</label><input class="amount" id="pf-v" inputmode="decimal" value="${String(fi.total).replace('.', ',')}"></div><div class="prevbox" id="pf-sim" hidden></div>
    <div class="field"><label>Pagar com</label><select id="pf-conta">${accOpts(c.conta)}</select><div class="small" id="pf-hint" style="margin-top:4px"></div></div><div class="field"><label>Data do pagamento</label><input type="date" id="pf-data" value="${TODAY}"></div>
    <div class="actions"><button class="btn gold" id="pf-ok">Confirmar pagamento</button></div>`);
    const sim = () => {
      const v = num($('#pf-v').value),
        el = $('#pf-sim'),
        rest = fi.total - (v || 0);
      if (!(v > 0) || rest <= 0.009) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      const pmt = n => (rest * i) / (1 - Math.pow(1 + i, -n));
      el.innerHTML = `<b>Pagamento parcial: ${brl(rest)} ficam em aberto.</b><br>Rotativo (${c.juros || 12}% a.m.): vira <b>${brl(rest * (1 + i))}</b> na próxima fatura (juros de ${brl(rest * i)}).<br>Parcelando o restante com a mesma taxa: 3x de <b>${brl(pmt(3))}</b> · 6x de <b>${brl(pmt(6))}</b> · 12x de <b>${brl(pmt(12))}</b>.<br><span class="muted">Estimativa com a taxa informada no cartão. Confirme as condições no seu banco.</span>`;
    };
    const hint = () => {
      const v = num($('#pf-v').value) || 0,
        a = accOf($('#pf-conta').value),
        el = $('#pf-hint');
      if (!a || !(v > 0)) {
        el.innerHTML = '';
        return;
      }
      const s = saldo(a);
      if (s >= v) {
        el.innerHTML = `<span class="pos">Saldo de ${brl(s)}: cobre o pagamento e sobram ${brl(s - v)}.</span>`;
        return;
      }
      const alt = db.accounts.filter(x => x.id !== a.id && x.tipo !== 'beneficio' && x.tipo !== 'investimento' && saldo(x) >= v).sort((x, y) => saldo(y) - saldo(x))[0];
      el.innerHTML = `<span class="neg">Saldo de ${brl(s)}: não cobre ${brl(v)}.</span>${alt ? ` Sugestão: <a href="#" id="pf-alt">${esc(alt.nome)}</a> (saldo ${brl(saldo(alt))}).` : ' Transfira dinheiro para a conta antes do vencimento.'}`;
      if (alt)
        $('#pf-alt').onclick = e => {
          e.preventDefault();
          $('#pf-conta').value = alt.id;
          hint();
        };
    };
    $('#pf-v').oninput = () => {
      sim();
      hint();
    };
    $('#pf-conta').onchange = hint;
    sim();
    hint();
    $('#pf-ok').onclick = () => {
      const v = num($('#pf-v').value);
      if (!(v > 0) || v > fi.total + 0.009) return toast('Informe um valor válido, até o total da fatura');
      const conta = $('#pf-conta').value,
        data = $('#pf-data').value || TODAY,
        id = 'tf' + Date.now(),
        rest = Math.round((fi.total - v) * 100) / 100;
      db.tx.push({
        id,
        data,
        desc: `Fatura ${c.nome} ${mesAno(key)}${rest > 0 ? ' (parcial)' : ''}`,
        valor: -v,
        cat: 'fatura',
        conta,
        fatura: { cartao: c.id, key }
      });
      const pg = { paga: true, em: data, conta, txId: id };
      if (rest > 0.009) {
        const rid = 'p' + Date.now();
        db.compras.push({
          id: rid,
          cartao: c.id,
          data,
          desc: `Saldo rotativo ${mesAno(key)}`,
          total: Math.round(rest * (1 + i) * 100) / 100,
          n: 1,
          cat: 'outros',
          tags: ['rotativo'],
          fat: keyAdd(key, 1)
        });
        pg.parcial = true;
        pg.restante = rest;
        pg.rotId = rid;
      }
      db.faturas[c.id + '|' + key] = pg;
      save();
      closeSheet();
      render();
      toast(
        rest > 0.009
          ? 'Pagamento parcial registrado; o restante foi para a próxima fatura'
          : 'Fatura paga e limite liberado'
      );
    };
  }
  function unpay(cid, key) {
    const pg = db.faturas[cid + '|' + key];
    if (!pg) return;
    db.tx = db.tx.filter(x => x.id !== pg.txId);
    if (pg.rotId) db.compras = db.compras.filter(x => x.id !== pg.rotId);
    delete db.faturas[cid + '|' + key];
    save();
  }
