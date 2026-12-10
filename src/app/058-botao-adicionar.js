  /* ---------- Botão + : o que você quer adicionar? ---------- */
  ACT.fabmenu = () => {
    const pend = nPend().length,
      linhas = [
        ['quick', 'data-tipo="out"', 'minus', 'Lançar despesa', 'Gasto manual, em conta ou cartão'],
        ['quick', 'data-tipo="in"', 'plus', 'Lançar receita', 'Salário, Pix recebido e outras entradas'],
        [
          'quick',
          'data-tipo="ini"',
          'plus',
          'Definir saldo inicial',
          'Saldo da conta antes de qualquer movimentação'
        ],
        ['fabgo', 'data-to="import"', 'upload', 'Importar extrato', 'OFX, CSV ou PDF do banco ou da fatura'],
        ...(pend
          ? [['fabgo', 'data-to="notif"', 'bell', 'Avisos do banco', `${pend} para confirmar`]]
          : []),
        ['fabgo', 'data-to="lista"', 'list', 'O que falta?', 'Marcar algo que acabou em casa']
      ];
    sheet(
      `<h3>Adicionar<button data-act="close">×</button></h3><div class="mlist">${linhas.map(([act, extra, ic, t, s]) => `<button class="mrow" data-act="${act}" ${extra}><span class="ic">${ICON[ic] || ICON.plus}</span><span class="tx"><b>${t}</b><small>${s}</small></span><span class="go">${ICON.right}</span></button>`).join('')}</div>`
    );
  };
  ACT.fabgo = (b, d) => {
    closeSheet();
    tab = 'more';
    sub = d.to;
    det = null;
    goTop = true;
  };

