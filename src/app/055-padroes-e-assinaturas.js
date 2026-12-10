  /* ---------- Padrões: assinaturas, cobranças duplicadas e gasto fora do padrão ---------- */
  const lancsPadrao = () =>
    allTx()
      .filter(t => isFlux(t) && t.data)
      .map(t => ({
        desc: t.desc || '',
        valor: eff(t),
        data: t.data,
        parcela: t.parcela || t.parc || null,
        cat: t.cat
      }));
  const assinaturasHoje = () =>
    Inteligencia.assinaturas(lancsPadrao()).filter(
      a => a.ultimo >= keyAddDays(TODAY, -45) && a.ultimo <= keyAddDays(TODAY, 31)
    );
  function padroesAlertas(push) {
    if (AS) return;
    try {
      Inteligencia.duplicadas(lancsPadrao(), keyAddDays(TODAY, -7))
        .slice(0, 2)
        .forEach(d =>
          push(
            'warn',
            `Possível cobrança duplicada: ${esc(d.nome)} ${brl(d.valor)} (${d.data.slice(8)}/${d.data.slice(5, 7)})`,
            'assin'
          )
        );
      assinaturasHoje()
        .filter(a => a.aumento > 0)
        .slice(0, 2)
        .forEach(a =>
          push(
            'info',
            `${esc(a.nome)} ficou ${brl(a.aumento)} mais cara por mês (agora ${brl(a.valor)})`,
            'assin'
          )
        );
      const key = curKey(),
        h = {};
      for (let i = 0; i <= 3; i++) {
        const k = keyAdd(key, -i);
        h[k] = gastosPorCat(allTx().filter(t => compKey(t) === k));
      }
      // só avisa depois do dia 10, quando o mês já tem volume para comparar
      if (today.getDate() >= 10)
        Inteligencia.foraDoPadrao(h, key)
          .slice(0, 2)
          .forEach(o =>
            push(
              'info',
              `Gasto com ${esc(catOf(o.cat).nome)} está ${Math.round((o.valor / o.media - 1) * 100)}% acima da sua média (${brl(o.valor)} contra ${brl(o.media)})`,
              'orc'
            )
          );
    } catch (e) {}
  }
  SUBS.assin = () => {
    const l = Inteligencia.assinaturas(lancsPadrao()).filter(
        a => a.ultimo >= keyAddDays(TODAY, -45) && a.ultimo <= keyAddDays(TODAY, 31)
      ),
      tot = l.reduce((s, a) => s + a.valor, 0);
    return `<h3 style="margin-bottom:6px">Assinaturas e cobranças mensais</h3><p class="small muted" style="margin:0 0 10px">O Juno procura cobranças que se repetem todo mês nos seus lançamentos, como streaming, academia e planos.</p>
    ${l.length ? `<div class="stats" style="margin-bottom:10px"><div><span>Por mês</span><b>${brl(tot)}</b></div><div><span>Por ano</span><b>${brl(tot * 12)}</b></div><div><span>Encontradas</span><b>${l.length}</b></div></div>` : ''}
    <div class="mlist">${
      l
        .map(
          a =>
            `<div class="mrow" data-act="assindet" data-k="${esc(a.chave)}" style="cursor:pointer"><span class="tx"><b>${esc(a.nome)}</b><small>${a.vezes} meses seguidos · última em ${a.ultimo.slice(8)}/${a.ultimo.slice(5, 7)}${a.aumento > 0 ? ` · <span class="neg">subiu ${brl(a.aumento)}</span>` : ''}</small></span><b>${brl(a.valor)}</b></div>`
        )
        .join('') ||
      '<div class="empty" style="padding:16px">Ainda não encontrei cobranças mensais. Elas aparecem depois de 3 meses de lançamentos parecidos.</div>'
    }</div>
    <p class="small muted" style="margin-top:10px">Dica: se alguma você não usa mais, cancele para economizar. Para lembrar a data de cobrança, cadastre-a como conta recorrente em Planejar.</p>`;
  };
  MORE.push([
    22,
    'goto',
    'data-to="assin"',
    'bill',
    'Assinaturas',
    'Cobranças mensais encontradas nos seus gastos'
  ]);

