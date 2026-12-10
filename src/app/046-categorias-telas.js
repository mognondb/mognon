  /* ---------- Categorias e orçamento: telas ---------- */
  function lerNova(S) {
    const n = S.nova;
    if (!n) return;
    const v = id => {
      const e = $('#' + id);
      return e ? e.value : '';
    };
    n.nome = v('nc-nome');
    if ($('#nc-g')) n.g = v('nc-g');
    n.gn = v('nc-gn');
    n.sub = v('nc-sub');
  }
  function novaCatPanel(S, want) {
    const n = S.nova,
      gs = gruposOut(),
      temG = n.g || gs[0];
    const campos =
      want === 'in'
        ? `<div class="field"><label>Nome da categoria</label><input id="nc-nome" maxlength="40" value="${esc(n.nome)}" placeholder="Ex.: Aluguel recebido"></div>`
        : n.k === 'cat'
          ? `<div class="field"><label>Nome da categoria (grupo)</label><input id="nc-gn" maxlength="30" value="${esc(n.gn)}" placeholder="Ex.: Pets, Trabalho"></div><div class="field"><label>Primeira subcategoria dela</label><input id="nc-nome" maxlength="40" value="${esc(n.nome)}" placeholder="Ex.: Ração, Veterinário"></div>`
          : `<div class="field"><label>Nome da subcategoria</label><input id="nc-nome" maxlength="40" value="${esc(n.nome)}" placeholder="Ex.: Natação"></div><div class="field"><label>Pertence à categoria</label><select id="nc-g">${gs.map(g => `<option value="${esc(g)}" ${g === temG ? 'selected' : ''}>${esc(g)}</option>`).join('')}<option value="__novo" ${n.g === '__novo' ? 'selected' : ''}>+ Nova categoria…</option></select>${n.g === '__novo' ? `<input id="nc-gn" maxlength="30" style="margin-top:8px" value="${esc(n.gn)}" placeholder="Nome da nova categoria">` : ''}</div>`;
    return `<div class="card newcat" style="padding:12px 14px;margin:-4px 0 12px"><b>${want === 'in' ? 'Nova categoria de receita' : n.k === 'cat' ? 'Nova categoria' : 'Nova subcategoria'}</b>${campos}<div class="actions"><button type="button" class="btn ghost sm" id="nc-x">Cancelar</button><button type="button" class="btn sm" id="nc-ok">Criar</button></div></div>`;
  }
  /** Cria a categoria/subcategoria pedida no formulário; devolve o id ou null (com aviso). */
  function criarCatDoForm(S, want) {
    lerNova(S);
    const n = S.nova,
      nome = n.nome.trim();
    if (!nome) {
      toast('Dê um nome');
      return null;
    }
    let g = null;
    if (want === 'out') {
      g = n.k === 'cat' ? n.gn.trim() : n.g === '__novo' ? n.gn.trim() : n.g || gruposOut()[0];
      if (!g) {
        toast('Dê um nome à categoria');
        return null;
      }
    }
    if (db.cats.some(c => c.tipo === want && c.nome.toLowerCase() === nome.toLowerCase())) {
      toast('Já existe uma categoria com esse nome');
      return null;
    }
    const id = 'x' + Date.now().toString(36);
    db.cats.push({
      id,
      nome,
      cor: COLORS[db.cats.length % COLORS.length],
      tipo: want,
      ic: want === 'in' ? 'cash' : 'tag',
      ...(g ? { g } : {})
    });
    rebuildCats(db.cats);
    save();
    return id;
  }
  /* ctx: 'mei' mostra só categorias do negócio; 'pessoal' esconde as do MEI (exceto a retirada, que entra na pessoal) */
  function catOpts(want, sel, ctx) {
    const l = CATS.filter(
      c =>
        c.tipo === want &&
        (!c.mei || meiOn()) &&
        (ctx === 'mei' ? !!c.mei && c.id !== 'mei_ret' : ctx === 'pessoal' ? !c.mei || c.id === 'mei_ret' : true) &&
        (!c.inativo || c.id === sel)
    );
    l.sort((a, b) => (b.meiItem ? 1 : 0) - (a.meiItem ? 1 : 0));
    if (want !== 'out')
      return opts(
        l.map(c => [c.id, c.nome]),
        sel
      );
    const gs = [];
    l.forEach(c => {
      const g = c.mei ? (c.g ? 'MEI · ' + c.g : 'MEI') : c.g || grupoBase(c.id);
      let o = gs.find(x => x.g === g);
      if (!o) gs.push((o = { g, l: [] }));
      o.l.push(c);
    });
    return gs.length > 1
      ? gs
          .map(
            o =>
              `<optgroup label="${esc(o.g)}">${opts(
                o.l.map(c => [c.id, c.nome]),
                sel
              )}</optgroup>`
          )
          .join('')
      : opts(
          l.map(c => [c.id, c.nome]),
          sel
        );
  }
  const catsAtivas = tipo => db.cats.filter(c => c.tipo === tipo);
  const gruposOut = () => {
    const l = [];
    db.cats
      .filter(c => c.tipo === 'out')
      .forEach(c => {
        const g = c.g || grupoBase(c.id);
        if (!l.includes(g)) l.push(g);
      });
    LIB.filter(c => c.tipo === 'out').forEach(c => {
      if (!l.includes(c.g || grupoBase(c.id))) l.push(c.g || grupoBase(c.id));
    });
    return l;
  };
  function catSheet(id, tipo) {
    const c = id ? db.cats.find(x => x.id === id) : null;
    tipo = c ? c.tipo : tipo || 'out';
    let cor = c ? c.cor : COLORS[db.cats.length % COLORS.length];
    const grupos = gruposOut(),
      grp = c ? c.g || grupoBase(c.id) : 'Outros';
    let icSel = c ? icOf(c) : tipo === 'in' ? 'cash' : 'tag';
    const lib = c && LIB.some(x => x.id === c.id),
      ess = !!c && ESSENCIAIS.includes(c.id),
      usos = c ? catUsos(c.id) : 0,
      L = c ? db.budgets[c.id] : null;
    sheet(`<h3>${c ? 'Editar categoria' : tipo === 'in' ? 'Nova categoria de receita' : 'Nova categoria de despesa'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome</label><input id="c-nome" maxlength="40" placeholder="Ex.: Pets, Natação, Reforma" value="${c ? esc(c.nome) : ''}"></div>
    ${tipo === 'out' ? `<div class="field"><label>Limite mensal (teto de gastos)</label><input class="amount" id="c-lim" inputmode="decimal" placeholder="Sem limite" value="${L != null ? String(L).replace('.', ',') : ''}"><div class="small muted">Deixe em branco para não ter limite nesta categoria.</div></div>` : ''}
    ${tipo === 'out' ? `<div class="field"><label>Grupo (categoria principal)</label><select id="c-grp">${grupos.map(g => `<option value="${esc(g)}" ${g === grp ? 'selected' : ''}>${esc(g)}</option>`).join('')}<option value="__novo">+ Novo grupo…</option></select><input id="c-grp-n" placeholder="Nome do novo grupo" hidden style="margin-top:8px" maxlength="30"></div>` : ''}
    <div class="field"><label>Ícone</label><div class="icgrid">${Object.keys(CIC)
      .map(
        k =>
          `<button type="button" class="icb ${k === icSel ? 'on' : ''}" data-ic="${k}" aria-label="${k}">${icSvg(k, 22)}</button>`
      )
      .join('')}</div></div>
    <div class="field"><label>Cor</label>${swatches(cor)}</div>
    <div class="actions">${c && !ess ? '<button class="btn danger" id="c-del">Remover</button>' : ''}<button class="btn" id="c-ok">Salvar</button></div>
    ${c && usos ? `<p class="small muted" style="margin-top:8px">Usada em ${usos} lançamento${usos > 1 ? 's' : ''}. Para removê-la, mude antes esses lançamentos para outra categoria.</p>` : ''}`);
    wireSw(x => (cor = x));
    document.querySelectorAll('.icb').forEach(
      b =>
        (b.onclick = () => {
          icSel = b.dataset.ic;
          document.querySelectorAll('.icb').forEach(x => x.classList.toggle('on', x === b));
        })
    );
    if ($('#c-grp'))
      $('#c-grp').onchange = e => {
        $('#c-grp-n').hidden = e.target.value !== '__novo';
        if (e.target.value === '__novo') $('#c-grp-n').focus();
      };
    if (c && !ess)
      $('#c-del').onclick = () => {
        if (usos) return toast('Categoria em uso: mude os lançamentos antes de remover');
        removeCat(c.id);
        closeSheet();
        render();
        toast('Categoria removida');
      };
    $('#c-ok').onclick = () => {
      const nome = $('#c-nome').value.trim();
      if (!nome) return toast('Dê um nome à categoria');
      if (
        db.cats.some(
          x => x.tipo === tipo && x.id !== (c && c.id) && x.nome.toLowerCase() === nome.toLowerCase()
        )
      )
        return toast('Já existe uma categoria com esse nome');
      const limEl = $('#c-lim'),
        lim = limEl ? num(limEl.value) : NaN;
      if (limEl && limEl.value.trim() && !(lim >= 0)) return toast('Limite inválido');
      let g = null;
      if ($('#c-grp')) {
        g = $('#c-grp').value;
        if (g === '__novo') {
          g = $('#c-grp-n').value.trim();
          if (!g) return toast('Dê um nome ao novo grupo');
        }
      }
      let id2 = c && c.id;
      if (c) {
        c.nome = nome;
        c.cor = cor;
        c.ic = icSel;
        if (g) c.g = g;
      } else {
        id2 = 'x' + Date.now().toString(36);
        db.cats.push({ id: id2, nome, cor, tipo, ic: icSel, ...(g ? { g } : {}) });
      }
      if (limEl) {
        if (limEl.value.trim() && lim > 0) db.budgets[id2] = lim;
        else delete db.budgets[id2];
      }
      if (db.prefs.catColors) delete db.prefs.catColors[id2];
      rebuildCats(db.cats);
      save();
      closeSheet();
      render();
      toast(c ? 'Categoria atualizada' : 'Categoria criada');
    };
  }
  function removeCat(id) {
    db.cats = db.cats.filter(c => c.id !== id);
    delete db.budgets[id];
    if (db.prefs.catColors) delete db.prefs.catColors[id];
    Object.keys(db.regras || {}).forEach(k => {
      if (db.regras[k] === id) delete db.regras[k];
    });
    rebuildCats(db.cats);
    save();
  }
  function addLibCat(id) {
    const b = LIB.find(x => x.id === id);
    if (!b || db.cats.some(c => c.id === id)) return;
    db.cats.push({ id: b.id, nome: b.nome, cor: b.cor, tipo: b.tipo, g: grupoBase(b.id) });
    rebuildCats(db.cats);
    save();
  }
  ACT.cattoggle = (b, d) => {
    const on = db.cats.some(c => c.id === d.id);
    if (on) {
      if (ESSENCIAIS.includes(d.id)) return toast('Esta categoria é necessária');
      const n = catUsos(d.id);
      if (n)
        return toast(`Em uso por ${n} lançamento${n > 1 ? 's' : ''}: mude-os para outra categoria antes`);
      removeCat(d.id);
    } else addLibCat(d.id);
    render();
  };
  ACT.catnew = (b, d) => catSheet(null, d.t);
  ACT.catedit = (b, d) => catSheet(d.id);
  ACT.catseg = (b, d) => {
    catSeg = d.v;
    render();
  };
  let catSeg = 'out';
