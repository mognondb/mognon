  /* ---------- Pessoas (casal e família) ---------- */

  function pessoaSheet(id, semApp) {
    const p = id ? db.pessoas.find(x => x.id === id) : null;
    semApp = semApp || !!(p && p.semApp);
    sheet(
      `<h3>${p ? 'Editar pessoa' : semApp ? 'Pessoa sem o app' : 'Nova pessoa'}<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="pe-n" value="${p ? esc(p.nome) : ''}" placeholder="Ex.: Maria"></div><div class="actions">${p && db.pessoas.length > 1 ? '<button class="btn danger" id="pe-del">Remover</button>' : ''}<button class="btn" id="pe-ok">Salvar</button></div>`
    );
    if (p && db.pessoas.length > 1)
      $('#pe-del').onclick = () => {
        if (db.accounts.some(a => a.dono === p.id) || db.cards.some(c => c.dono === p.id))
          return toast('Mude o titular das contas e cartões antes de remover');
        db.pessoas = db.pessoas.filter(x => x.id !== p.id);
        if (pessoa === p.id) pessoa = 'all';
        save();
        closeSheet();
        render();
        toast('Pessoa removida');
      };
    $('#pe-ok').onclick = () => {
      const n = $('#pe-n').value.trim();
      if (!n) return toast('Informe o nome');
      if (p) p.nome = n;
      else db.pessoas.push({ id: 'p' + Date.now(), nome: n, ...(semApp ? { semApp: true } : {}) });
      save();
      closeSheet();
      render();
    };
  }
  ACT.pnew = () => pessoaSheet();
  ACT.pnewapp = () => pessoaSheet(null, true);
  ACT.pedit = (b, d) => pessoaSheet(d.id);
  MORE.push([
    50,
    'goto',
    'data-to="pessoas"',
    'wallet',
    'Casal e família',
    'Vincule outra pessoa e escolha o que compartilhar'
  ]);

