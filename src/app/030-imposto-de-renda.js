  /* ---------- Imposto de Renda: ficha de apoio do ano-calendário ---------- */
  let irAno = null;
  const irDados = ano => {
    const y = String(ano),
      TX = allTx().filter(t => t.data && t.data.slice(0, 4) === y && !t.previsto && isFlux(t));
    const por = (cats, sinal) => {
      const m = {};
      TX.filter(t => cats.includes(t.cat) && (sinal > 0 ? t.valor > 0 : t.valor < 0)).forEach(t => {
        m[t.cat] = (m[t.cat] || 0) + Math.abs(eff(t));
      });
      return m;
    };
    const rend = por(['salario', 'rendim', 'extra'], 1),
      ded = por(['saude', 'educ'], -1);
    const itens = cat =>
      TX.filter(t => t.cat === cat && t.valor < 0)
        .sort((a, b) => Math.abs(eff(b)) - Math.abs(eff(a)))
        .slice(0, 8);
    const mei = meiOn()
      ? TX.filter(t => (catOf(t.cat) || {}).mei && t.valor > 0).reduce((s, t) => s + t.valor, 0)
      : 0;
    const pa = patrimonioEm(+y >= today.getFullYear() ? curKey() : `${y}-12`);
    return {
      ano: y,
      rend,
      ded,
      itens,
      mei,
      bens: { contas: pa.contas, inv: pa.inv },
      div: pa.div + pa.fat,
      invList: db.invest
        .map(i => ({
          nome: i.nome,
          tipo: i.tipo,
          inst: i.inst,
          v:
            +y >= today.getFullYear()
              ? i.atual
              : ((i.hist || []).filter(h => h.mes <= `${y}-12`).slice(-1)[0] || {}).valor || 0
        }))
        .filter(x => x.v > 0)
    };
  };
  const irCSV = d => {
    const L = [['Ficha de apoio ao Imposto de Renda', d.ano], [], ['Rendimentos recebidos', 'Valor']];
    Object.entries(d.rend).forEach(([c, v]) => L.push([catOf(c).nome, v.toFixed(2)]));
    L.push([], ['Despesas possivelmente dedutíveis', 'Valor']);
    Object.entries(d.ded).forEach(([c, v]) => L.push([catOf(c).nome, v.toFixed(2)]));
    L.push([], ['Bens e direitos em 31/12', 'Valor'], ['Saldo em contas', d.bens.contas.toFixed(2)]);
    d.invList.forEach(i =>
      L.push(['Investimento: ' + i.nome + (i.inst ? ' (' + i.inst + ')' : ''), i.v.toFixed(2)])
    );
    L.push([], ['Dívidas e ônus em 31/12', d.div.toFixed(2)]);
    if (d.mei) L.push([], ['Receitas do MEI no ano', d.mei.toFixed(2)]);
    return L.map(r => r.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(';')).join('\n');
  };
  MORE.push([
    14,
    'goto',
    'data-to="ir"',
    'bill',
    'Imposto de Renda',
    'Ficha de apoio com rendimentos, saúde, educação e bens'
  ]);
  SUBS.ir = () => {
    const ano = irAno || today.getFullYear() - 1,
      d = irDados(ano),
      anos = [0, 1, 2].map(k => today.getFullYear() - k),
      tot = o => Object.values(o).reduce((s, v) => s + v, 0);
    const bloco = (t, o, nota) =>
      `<div class="card"><h3>${t} <small>${brl(tot(o))}</small></h3>${
        Object.entries(o)
          .sort((a, b) => b[1] - a[1])
          .map(
            ([c, v]) =>
              `<div class="item" data-act="irc" data-id="${c}" data-ano="${ano}"><div class="mid"><b>${esc(catOf(c).nome)}</b></div><div class="val">${brl(v)}</div></div>`
          )
          .join('') || '<div class="empty">Nada lançado neste ano.</div>'
      }${nota ? `<div class="small muted" style="margin-top:6px">${nota}</div>` : ''}</div>`;
    return `<h3 style="margin-bottom:6px">Imposto de Renda</h3><p class="small muted" style="margin:0 0 10px">Ficha de apoio feita com os seus lançamentos. Ela organiza os números; a declaração e o que pode ou não ser deduzido devem ser conferidos com a CM e com os seus comprovantes.</p>
  <div class="pjchips" style="margin-bottom:10px">${anos.map(y => `<button class="chip ${String(y) === d.ano ? 'on' : ''}" data-act="irano" data-id="${y}">${y}</button>`).join('')}</div>
  ${bloco('Rendimentos recebidos', d.rend, 'Salários, rendimentos e renda extra lançados no ano. Informe também o informe de rendimentos do empregador e do banco.')}
  ${bloco('Despesas possivelmente dedutíveis', d.ded, 'Saúde (consultas, exames, planos) e educação têm regras e limites próprios na declaração. Guarde os recibos.')}
  ${Object.keys(d.ded)
    .map(
      c =>
        `<div class="card"><h3>Maiores lançamentos · ${esc(catOf(c).nome)}</h3>${d
          .itens(c)
          .map(
            t =>
              `<div class="item" data-act="edit" data-id="${t.id}"><div class="mid"><b>${esc(t.desc)}</b><span>${fmtD(t.data)}</span></div><div class="val">${brl(Math.abs(eff(t)))}</div></div>`
          )
          .join('')}</div>`
    )
    .join('')}
  <div class="card"><h3>Bens e direitos em 31/12</h3><div class="item" style="cursor:default"><div class="mid"><b>Saldo em contas</b></div><div class="val">${brl(d.bens.contas)}</div></div>${d.invList.map(i => `<div class="item" style="cursor:default"><div class="mid"><b>${esc(i.nome)}</b><span>${esc(i.tipo)}${i.inst ? ' · ' + esc(i.inst) : ''}</span></div><div class="val">${brl(i.v)}</div></div>`).join('')}</div>
  <div class="card"><h3>Dívidas e ônus em 31/12 <small>${brl(d.div)}</small></h3><div class="small muted">Saldo devedor de financiamentos, empréstimos e faturas em aberto.</div></div>
  ${d.mei ? `<div class="card"><h3>Receitas do MEI no ano <small>${brl(d.mei)}</small></h3><div class="small muted">A declaração anual do MEI (DASN-SIMEI) é separada. Confirme com a CM como informar a parte isenta.</div></div>` : ''}
  <div class="actions"><button class="btn" data-act="ircsv">Exportar para Excel (CSV)</button></div>`;
  };
  ACT.irano = (b, d) => {
    irAno = +d.id;
  };
  ACT.ircsv = () =>
    exportSheet(
      'Exportar ficha do IR',
      irCSV(irDados(irAno || today.getFullYear() - 1)),
      `ficha-ir-${irAno || today.getFullYear() - 1}.csv`
    );

