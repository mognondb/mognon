  /* ---------- Relatórios e exportação ---------- */
  let relSeg = 'mes',
    relN = 6;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lin = (x, good, bad) => clamp((bad - x) / (bad - good));
  function relMeses() {
    const fd = firstDate(),
      ini = fd === '9999-99-99' ? curKey() : fd.slice(0, 7),
      out = [];
    for (let k = relN - 1; k >= 0; k--) {
      const key = keyAdd(curKey(), -k);
      if (key >= ini) out.push(key);
    }
    return out.length ? out : [curKey()];
  }
  function relDados() {
    const all = allTx(),
      keys = relMeses(),
      a = keys[0],
      z = keys[keys.length - 1],
      inR = (t, x, y) => t.data.slice(0, 7) >= x && t.data.slice(0, 7) <= y,
      rng = all.filter(t => inR(t, a, z));
    if (relSeg === 'mes')
      return {
        titulo: 'Mês a mês',
        cab: [
          ['Mês', 'txt'],
          ['Receitas', 'brl'],
          ['Despesas', 'brl'],
          ['Resultado', 'brl'],
          ['Poupança', 'pct']
        ],
        linhas: keys.map(k => {
          const q = rd(all.filter(t => t.data.slice(0, 7) === k));
          return [mesAno(k), q.r, q.d, q.r - q.d, q.r ? ((q.r - q.d) / q.r) * 100 : null];
        })
      };
    if (relSeg === 'cat') {
      const g = gastosPorCat(rng),
        pk = keys.map(k => keyAdd(k, -keys.length)),
        pg = gastosPorCat(all.filter(t => inR(t, pk[0], pk[pk.length - 1]))),
        tot = Object.values(g).reduce((s, v) => s + v, 0) || 1;
      return {
        titulo: 'Por categoria',
        cab: [
          ['Categoria', 'txt'],
          ['Total', 'brl'],
          ['% do total', 'pct'],
          ['Período anterior', 'brl'],
          ['Variação', 'pct']
        ],
        linhas: Object.entries(g)
          .sort((x, y) => y[1] - x[1])
          .map(([c, v]) => [
            catOf(c).nome,
            v,
            (v / tot) * 100,
            pg[c] || 0,
            pg[c] ? ((v - pg[c]) / pg[c]) * 100 : null
          ])
      };
    }
    if (relSeg === 'conta') {
      const L = db.accounts.map(c => {
        const q = rd(db.tx.filter(t => t.conta === c.id && inR(t, a, z)));
        return [c.nome + ' — ' + c.banco, q.r, q.d, saldo(c)];
      });
      db.cards.forEach(c => {
        const q = rd(rng.filter(t => t.cartao === c.id));
        L.push([`Cartão ${c.nome} ••${c.final}`, 0, q.d, -cardStats(c).usado]);
      });
      return {
        titulo: 'Por conta e cartão',
        cab: [
          ['Conta ou cartão', 'txt'],
          ['Entradas', 'brl'],
          ['Saídas', 'brl'],
          ['Saldo / fatura em aberto', 'brl']
        ],
        linhas: L
      };
    }
    const tg = {};
    rng.forEach(t => {
      if (!isFlux(t) || !(t.valor < 0) || !t.tags) return;
      t.tags.forEach(x => {
        tg[x] = (tg[x] || 0) - eff(t);
      });
    });
    return {
      titulo: 'Por tag',
      cab: [
        ['Tag', 'txt'],
        ['Despesas', 'brl']
      ],
      linhas: Object.entries(tg)
        .sort((x, y) => y[1] - x[1])
        .map(([k, v]) => ['#' + k, v])
    };
  }
  const cellH = (v, t) =>
    t === 'brl' ? brl(v) : t === 'pct' ? (v == null ? '—' : Math.round(v) + '%') : esc(v);
  const cellC = (v, t) =>
    t === 'brl'
      ? v.toFixed(2).replace('.', ',')
      : t === 'pct'
        ? v == null
          ? ''
          : v.toFixed(1).replace('.', ',')
        : '"' + String(v).replace(/"/g, '""') + '"';
  const tabelaH = d =>
    `<table class="rt"><thead><tr>${d.cab.map(([n, t]) => `<th class="${t === 'txt' ? '' : 'n'}">${n}</th>`).join('')}</tr></thead><tbody>${d.linhas.map(l => `<tr>${l.map((v, i) => `<td class="${d.cab[i][1] === 'txt' ? '' : 'n'} ${d.cab[i][1] !== 'txt' && v < 0 ? 'neg' : ''}">${cellH(v, d.cab[i][1])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${d.cab.length}" class="empty">Sem dados no período.</td></tr>`}</tbody></table>`;
  const csvDe = d =>
    [
      d.cab.map(c => c[0]).join(';'),
      ...d.linhas.map(l => l.map((v, i) => cellC(v, d.cab[i][1])).join(';'))
    ].join('\r\n');
  function lancamentosCSV() {
    const keys = relMeses(),
      a = keys[0],
      z = keys[keys.length - 1];
    const rows = allTx()
      .filter(t => t.data.slice(0, 7) >= a && t.data.slice(0, 7) <= z)
      .sort((x, y) => x.data.localeCompare(y.data))
      .map(t => {
        const o = origemOf(t);
        return [
          t.data,
          '"' + t.desc.replace(/"/g, '""') + '"',
          catOf(t.cat).nome,
          o ? o.nome : '',
          t.cartao ? 'cartão' : 'conta',
          t.valor.toFixed(2).replace('.', ','),
          (t.tags || []).join(' '),
          t.transf ? 'transferência' : t.fatura ? 'pagamento de fatura' : t.valor > 0 ? 'receita' : 'despesa'
        ].join(';');
      });
    return ['data;descrição;categoria;conta ou cartão;meio;valor;tags;tipo', ...rows].join('\r\n');
  }
  function exportSheet(titulo, texto, nome, mime = 'text/csv') {
    sheet(
      `<h3>${titulo}<button data-act="close">×</button></h3><p class="small muted">Arquivo: <b>${esc(nome)}</b>. Se o download não iniciar no seu navegador, use "Copiar" e cole no Excel ou no bloco de notas.</p><textarea readonly id="ex-t" style="min-height:150px;font-size:.74rem">${esc(texto)}</textarea><div class="actions"><button class="btn ghost" id="ex-cp">Copiar</button><button class="btn" id="ex-dl">Baixar arquivo</button></div>`
    );
    $('#ex-cp').onclick = async () => {
      try {
        await navigator.clipboard.writeText(texto);
        toast('Copiado para a área de transferência');
      } catch (e) {
        $('#ex-t').select();
        toast('Selecione o texto e copie');
      }
    };
    $('#ex-dl').onclick = () => {
      if (JunoNative.is) {
        JunoNative.salvar(nome, (mime === 'text/csv' ? '\ufeff' : '') + texto).catch(() =>
          toast('Não foi possível salvar o arquivo')
        );
        return;
      }
      try {
        const bl = new Blob([(mime === 'text/csv' ? '﻿' : '') + texto], { type: mime + ';charset=utf-8' }),
          u = URL.createObjectURL(bl),
          a = document.createElement('a');
        a.href = u;
        a.download = nome;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 2000);
        toast('Download iniciado');
      } catch (e) {
        toast('Download indisponível aqui. Use Copiar.');
      }
    };
  }
  function imprimir(html) {
    let pa = $('#printarea');
    if (!pa) {
      pa = document.createElement('div');
      pa.id = 'printarea';
      document.body.appendChild(pa);
    }
    pa.innerHTML = html;
    try {
      window.print();
    } catch (e) {
      toast('Impressão indisponível neste ambiente. Use a exportação para Excel.');
    }
  }
  const periodoTxt = () => {
    const k = relMeses();
    return `${mesAno(k[0])} a ${mesAno(k[k.length - 1])}`;
  };
  /* O que mudou: categorias que mais subiram e caíram frente ao mês anterior (até o mesmo dia) */
  function mudouDados() {
    const lim = mesCur() ? pad(today.getDate()) : '99',
      k = ymKey(ym.y, ym.m),
      soma = l => {
        const o = {};
        l.filter(t => t.valor < 0 && !t.previsto).forEach(t => (o[t.cat] = (o[t.cat] || 0) + Math.abs(eff(t))));
        return o;
      },
      a = soma(scope().filter(t => t.data.slice(0, 7) === k && t.data.slice(8, 10) <= lim && isFlux(t))),
      b = soma(mesAnt());
    const l = [...new Set([...Object.keys(a), ...Object.keys(b)])].map(id => ({ id, a: a[id] || 0, b: b[id] || 0, dif: (a[id] || 0) - (b[id] || 0) })).filter(x => Math.abs(x.dif) >= 20);
    return { k, subiu: l.filter(x => x.dif > 0).sort((x, y) => y.dif - x.dif).slice(0, 3), caiu: l.filter(x => x.dif < 0).sort((x, y) => x.dif - y.dif).slice(0, 3) };
  }
  ACT.mudcat = (b, d) => {
    const lim = mesCur() ? pad(today.getDate()) : '99',
      k = ymKey(ym.y, ym.m),
      l = scope().filter(t => isFlux(t) && t.cat === d.id && t.valor < 0 && ((t.data.slice(0, 7) === k && t.data.slice(8, 10) <= lim) || (d.ant && mesAnt().includes(t))));
    const cur = l.filter(t => t.data.slice(0, 7) === k);
    listaSheet(`${catOf(d.id).nome} em ${MESES[ym.m]}`, `${cur.length} lançamento${cur.length === 1 ? '' : 's'} · ${brl(cur.reduce((x, t) => x + Math.abs(eff(t)), 0))}. Toque em um para editar.`, cur);
    skipRender = true;
  };
  function mudouCard() {
    const m = mudouDados();
    if (!m.subiu.length && !m.caiu.length) return '';
    const lin = (x, up) => `<div class="item" data-act="mudcat" data-id="${x.id}"><div class="dot" style="background:${catOf(x.id).cor || 'var(--olive-dark)'}"></div><div class="mid"><b>${esc(catOf(x.id).nome)}</b><span>${brl(x.b)} → ${brl(x.a)}${x.b > 0 ? ` (${x.dif > 0 ? '+' : ''}${Math.round((x.dif / x.b) * 100)}%)` : ' (novo)'}</span></div><div class="val ${up ? 'neg' : 'pos'}">${x.dif > 0 ? '+' : '−'}${brl(Math.abs(x.dif))}</div></div>`;
    return `<div class="card"><h3>O que mudou <small>vs. mês anterior${mesCur() ? ' até o mesmo dia' : ''}</small></h3>${m.subiu.length ? `<div class="small muted" style="margin:4px 0">Gastaram mais</div>${m.subiu.map(x => lin(x, true)).join('')}` : ''}${m.caiu.length ? `<div class="small muted" style="margin:8px 0 4px">Gastaram menos</div>${m.caiu.map(x => lin(x, false)).join('')}` : ''}</div>`;
  }
  SUBS.rel = () => {
    const d = relDados();
    return `<h3 style="margin-bottom:10px">Relatórios</h3>${segv(
      relSeg,
      [
        ['mes', 'Mês a mês'],
        ['cat', 'Categoria'],
        ['conta', 'Conta'],
        ['tag', 'Tag']
      ],
      'relseg'
    )}
    <div class="chips">${[3, 6, 12].map(n => `<button class="chip ${relN === n ? 'on' : ''}" data-act="reln" data-n="${n}">${n} meses</button>`).join('')}</div>
    <div class="card" style="padding:12px 8px;margin-top:6px"><h3 style="padding:0 8px">${d.titulo} <small>${periodoTxt()}</small></h3><div class="rtw">${tabelaH(d)}</div></div>
    ${mudouCard()}
    <div class="actions" style="margin-bottom:10px"><button class="btn" data-act="relcsv">Exportar para Excel (CSV)</button><button class="btn ghost" data-act="relpdf">Gerar PDF</button></div>
    <div class="actions"><button class="btn ghost" data-act="lancsv">Exportar todos os lançamentos</button><button class="btn gold" data-act="diag">Enviar à CM</button></div>
    <p class="small muted" style="margin-top:10px">Os valores seguem a mesma regra do painel: transferências e pagamentos de fatura não entram como despesa, e compras parceladas pesam pela parcela de cada mês.</p>`;
  };
  ACT.relseg = (b, d) => {
    relSeg = d.v;
  };
  ACT.reln = (b, d) => {
    relN = +d.n;
  };
  ACT.relcsv = () => {
    const d = relDados();
    exportSheet('Exportar para Excel', csvDe(d), `relatorio-${relSeg}-${curKey()}.csv`);
  };
  ACT.lancsv = () => exportSheet('Exportar lançamentos', lancamentosCSV(), `lancamentos-${curKey()}.csv`);
  ACT.relpdf = () => {
    const d = relDados(),
      s = saude();
    imprimir(
      `<h1>Juno — Relatório financeiro</h1><p>${d.titulo} · ${periodoTxt()} · gerado em ${fmtD(TODAY)}/${today.getFullYear()}</p>${tabelaH(d)}<h2>Saúde financeira: ${s.score}/100 (${s.nivel})</h2><ul>${s.ind.map(i => `<li><b>${i.nome}:</b> ${i.valor} (${i.meta})</li>`).join('')}</ul><p style="font-size:11px;color:#666">Documento gerado pelo app. Dados informados pelo próprio usuário.</p>`
    );
  };
  MORE.push([
    10,
    'goto',
    'data-to="rel"',
    'bill',
    'Relatórios',
    'Mês a mês, categoria, conta, tag · Excel e PDF'
  ]);

