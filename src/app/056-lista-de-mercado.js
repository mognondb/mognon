  /* ---------- Lista de mercado: individual ou compartilhada com a casa ---------- */
  const SETORES = [
    ['hort', 'Hortifruti'],
    ['pad', 'Padaria'],
    ['aco', 'Açougue e peixaria'],
    ['lac', 'Laticínios e frios'],
    ['mer', 'Mercearia'],
    ['beb', 'Bebidas'],
    ['lim', 'Limpeza'],
    ['hig', 'Higiene'],
    ['pet', 'Pet'],
    ['out', 'Outros']
  ];
  const SETOR_PALAVRAS = [
    [
      'hort',
      /(alface|tomate|cebola|alho|batata|cenoura|banana|maca|laranja|limao|abacate|fruta|verdura|legume|pepino|abobrinha|mamao|melancia|uva|manga|brocolis|couve|ovo)/
    ],
    ['pad', /(pao|bolo|biscoito|torrada|bisnaga|broa|rosca)/],
    [
      'aco',
      /(carne|frango|peixe|linguica|bife|file|costela|presunto|bacon|salsicha|peito|coxa|moida|camarao)/
    ],
    ['lac', /(leite|queijo|iogurte|manteiga|requeijao|creme de leite|nata|margarina|mussarela|cream)/],
    ['beb', /(agua|suco|refri|cerveja|vinho|cafe|cha |energetico|refrigerante|guarana)/],
    [
      'lim',
      /(detergente|sabao|amaciante|desinfetante|agua sanitaria|esponja|saco de lixo|multiuso|limpa|alvejante|papel aluminio)/
    ],
    [
      'hig',
      /(shampoo|sabonete|creme dental|pasta de dente|escova|papel higienico|absorvente|desodorante|fralda|condicionador|fio dental)/
    ],
    ['pet', /(racao|areia|petisco)/],
    [
      'mer',
      /(arroz|feijao|macarrao|acucar|sal|oleo|farinha|molho|extrato|milho|ervilha|cereal|aveia|azeite|vinagre|tempero|lentilha|grao)/
    ]
  ];
  const setorDe = nome => {
    const n = ' ' + impNorm(nome) + ' ';
    const h = SETOR_PALAVRAS.find(([, re]) => re.test(n));
    return h ? h[0] : 'out';
  };
  const setorNome = k => (SETORES.find(s => s[0] === k) || SETORES[SETORES.length - 1])[1];
  let listaSel = null,
    listaCasa = null,
    listaCasaAt = 0,
    listaBusy = false,
    listaTimer = null;
  const listaId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const itemId = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const euNome = () => {
    const m = CASA && CASA.members && CASA.members.find(x => x.me);
    return m ? casaNome(m) : '';
  };
  /** Todas as listas visíveis: as minhas (no aparelho e na conta) e as da casa (no servidor). */
  function listasTodas() {
    const minhas = (db.listas || []).map(l => ({ id: l.id, nome: l.nome, itens: l.itens, casa: false })),
      casa = casaOn()
        ? (listaCasa || []).map(l => ({
            id: l.id,
            nome: l.name,
            itens: l.items.filter(i => !i.d),
            casa: true
          }))
        : [];
    return [...minhas, ...casa];
  }
  function listaAtual() {
    const ls = listasTodas();
    return ls.find(l => l.id === listaSel) || ls[0] || null;
  }
  async function loadListasCasa(forca) {
    if (!casaOn() || listaBusy || (!forca && Date.now() - listaCasaAt < 6000)) return;
    listaBusy = true;
    try {
      const r = await SYNC.req('GET', '/v1/household/lists');
      // não derruba uma edição que ainda não chegou ao servidor
      const pend = new Map((listaCasa || []).filter(l => l.pend).map(l => [l.id, l]));
      listaCasa = r.lists.map(l =>
        pend.has(l.id) ? { ...l, items: juntaLocal(l.items, pend.get(l.id).items), pend: true } : l
      );
      listaCasaAt = Date.now();
    } catch (e) {
      listaCasaAt = Date.now();
    }
    listaBusy = false;
    if (tab === 'more' && sub === 'lista' && $('#sheet').hidden && !emDigitacao()) render();
  }
  const emDigitacao = () => {
    const a = document.activeElement;
    return !!(a && a.id === 'ls-add' && a.value);
  };
  /** Junta dois conjuntos de itens: vale a edição mais recente de cada um. */
  function juntaLocal(a, b) {
    const m = new Map(a.map(i => [i.id, i]));
    b.forEach(i => {
      const x = m.get(i.id);
      if (!x || i.u >= x.u) m.set(i.id, i);
    });
    return [...m.values()];
  }
  let listaPushT = null;
  /** Empurra a lista compartilhada para o servidor (junta as edições de todos). */
  function listaPush(id) {
    clearTimeout(listaPushT);
    listaPushT = setTimeout(async () => {
      const l = (listaCasa || []).find(x => x.id === id);
      if (!l) return;
      try {
        const r = await SYNC.req('PUT', '/v1/household/lists/' + encodeURIComponent(id), {
          name: l.name,
          items: l.items
        });
        const i = listaCasa.findIndex(x => x.id === id);
        if (i >= 0) listaCasa[i] = r;
        if (tab === 'more' && sub === 'lista' && $('#sheet').hidden && !emDigitacao()) render();
      } catch (e) {
        if (l) l.pend = true;
        toast('Sem conexão: a lista será enviada quando voltar');
      }
    }, 350);
  }
  /** Aplica uma mudança nos itens da lista atual, individual ou da casa. */
  function listaMut(l, fn) {
    const agora = Date.now();
    if (l.casa) {
      const c = listaCasa.find(x => x.id === l.id);
      if (!c) return;
      const novos =
        fn(
          c.items.filter(i => !i.d).map(i => ({ ...i })),
          agora
        ) || [];
      // o que sumiu vira "apagado"; o que mudou leva a hora da edição
      const antes = new Map(c.items.map(i => [i.id, i])),
        saiu = c.items
          .filter(i => !i.d && !novos.some(n => n.id === i.id))
          .map(i => ({ id: i.id, d: 1, u: agora }));
      novos.forEach(n => {
        const o = antes.get(n.id);
        if (!o || JSON.stringify({ ...o, u: 0 }) !== JSON.stringify({ ...n, u: 0 })) n.u = agora;
      });
      c.items = juntaLocal(c.items, [...novos, ...saiu]);
      c.pend = true;
      listaPush(l.id);
      widgetSoon();
    } else {
      const m = db.listas.find(x => x.id === l.id);
      m.itens =
        fn(
          m.itens.map(i => ({ ...i })),
          agora
        ) || [];
      save();
    }
  }
  const itensTotal = l => l.itens.filter(i => i.p > 0).reduce((s, i) => s + i.p * (i.q || 1), 0);
  function parseItem(txt) {
    let t = txt.trim().replace(/\s+/g, ' '),
      q = 1,
      m;
    if ((m = /^(\d+(?:[.,]\d+)?)\s*(?:x|un|und|kg|g|l|ml)?\s+(.+)$/i.exec(t))) {
      q = parseFloat(m[1].replace(',', '.')) || 1;
      t = m[2];
    } else if ((m = /^(.+?)\s*[x×]\s*(\d+(?:[.,]\d+)?)$/i.exec(t))) {
      q = parseFloat(m[2].replace(',', '.')) || 1;
      t = m[1];
    }
    return { n: t.charAt(0).toUpperCase() + t.slice(1), q };
  }
  const fmtQ = q => (q && q !== 1 ? String(q).replace('.', ',') + '×' : '');
  function listaTexto(l) {
    const itens = l.itens.filter(i => i.f).map(i => '• ' + (fmtQ(i.q) ? fmtQ(i.q) + ' ' : '') + i.n);
    return [l.nome, ...itens, '', 'via Juno'].join('\n');
  }
  function listaItemHtml(i) {
    return `<div class="ls-item ${i.f ? 'falta' : ''}"><button class="ls-check" data-act="lstoggle" data-id="${i.id}" aria-pressed="${i.f ? 'true' : 'false'}" aria-label="${esc(i.n)}: ${i.f ? 'falta, toque quando repor' : 'em casa, toque quando acabar'}"><b>${esc(i.n)}${fmtQ(i.q) ? ` <small>${fmtQ(i.q)}</small>` : ''}</b><span class="ls-st">${i.f ? 'Falta' : ''}</span></button><button class="ls-x" data-act="lsdel" data-id="${i.id}" aria-label="Remover ${esc(i.n)}">×</button></div>`;
  }
  SUBS.lista = () => {
    if (casaOn() && Date.now() - listaCasaAt > 6000) loadListasCasa();
    if (!listaInit) {
      listaInit = true;
      listaTimer = setInterval(() => {
        if (tab === 'more' && sub === 'lista' && !document.hidden) loadListasCasa(true);
      }, 8000);
    }
    if (!(db.listas || []).length && !(casaOn() && (listaCasa || []).length)) {
      db.listas = [{ id: listaId(), nome: 'O que falta?', itens: [] }];
      save();
    }
    const l = listaAtual();
    if (!l) return '<h3>O que falta?</h3><div class="small muted">Carregando…</div>';
    listaSel = l.id;
    const todas = listasTodas(),
      falta = l.itens.filter(i => i.f),
      ok = l.itens.filter(i => !i.f),
      ord = (a, b) => a.n.localeCompare(b.n, 'pt-BR');
    falta.sort(ord);
    ok.sort(ord);
    return `<div class="ls-head"><h3>${esc(l.nome)}</h3><button class="ls-opc" data-act="lsopc" aria-label="Opções da lista">⋯</button></div>
    ${todas.length > 1 ? `<div class="chips scroll" style="margin-bottom:8px">${todas.map(x => `<button class="chip ${x.id === l.id ? 'on' : ''}" data-act="lssel" data-id="${x.id}">${x.casa ? '<i class="ls-dot"></i>' : ''}${esc(x.nome)}</button>`).join('')}</div>` : ''}
    <div class="ls-add"><input id="ls-add" placeholder="O que acabou? (ex.: leite)" autocomplete="off" enterkeyhint="done"><button class="btn" data-act="lsadd" aria-label="Adicionar">+</button></div>
    ${l.casa ? '<div class="small muted" style="margin:6px 2px 0"><i class="ls-dot"></i>Compartilhada com a casa</div>' : ''}
    ${l.itens.length ? '<p class="small muted" style="margin:10px 2px 6px">Toque no que acabou. Toque de novo quando repuser.</p>' : '<div class="empty">Nada por aqui. Adicione o que costuma acabar em casa.</div>'}
    ${falta.length ? `<div class="ls-sec">Faltando · ${falta.length}</div><div class="ls-box">${falta.map(listaItemHtml).join('')}</div>` : l.itens.length ? '<div class="small muted" style="margin:8px 2px">Nada faltando.</div>' : ''}
    ${ok.length ? `<div class="ls-sec">Em casa</div><div class="ls-box">${ok.map(listaItemHtml).join('')}</div>` : ''}
    ${falta.length ? '<div class="actions" style="margin-top:12px"><button class="btn ghost" data-act="lssend">Enviar o que falta</button></div>' : ''}`;
  };
  let listaInit = false;
  const addItem = txt => {
    const l = listaAtual();
    if (!l) return false;
    txt = (txt || '').trim();
    if (!txt) return false;
    // vários itens de uma vez: separados por vírgula ou linha
    const partes = txt
      .split(/[,;\n]+/)
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, 30);
    listaMut(l, (itens, agora) => {
      partes.forEach(p => {
        const { n } = parseItem(p),
          ex = itens.find(i => impNorm(i.n) === impNorm(n));
        if (ex) {
          ex.f = 1;
          ex.fb = l.casa ? euNome() : '';
        } else itens.push({ id: itemId(), n, q: 1, p: 0, s: '', f: 1, u: agora, by: l.casa ? euNome() : '' });
      });
      return itens;
    });
    return true;
  };
  ACT.lsadd = () => {
    const i = $('#ls-add');
    if (addItem(i && i.value)) setTimeout(() => $('#ls-add') && $('#ls-add').focus(), 30);
  };
  document.addEventListener('keydown', e => {
    if (e.target && e.target.id === 'ls-add' && e.key === 'Enter') {
      e.preventDefault();
      ACT.lsadd();
      render();
    }
  });
  ACT.lssel = (b, d) => {
    listaSel = d.id;
  };
  ACT.lstoggle = (b, d) => {
    const l = listaAtual();
    if (!l) return;
    listaMut(l, (itens, agora) => {
      const i = itens.find(x => x.id === d.id);
      if (i) {
        i.f = i.f ? 0 : 1;
        i.fb = i.f && l.casa ? euNome() : '';
        i.u = agora;
      }
      return itens;
    });
  };
  ACT.lsdel = (b, d) => {
    const l = listaAtual();
    if (l) listaMut(l, itens => itens.filter(i => i.id !== d.id));
  };
  ACT.lsnova = () => {
    sheet(`<h3>Nova lista<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="ln-n" placeholder="Ex.: Farmácia, Feira"></div>
    ${casaOn() ? '<label class="chk"><input type="checkbox" id="ln-c" checked> Compartilhar com a casa</label><p class="small muted" style="margin:4px 0 8px">Quem está na sua casa vê e edita esta lista. As suas contas continuam privadas.</p>' : ''}
    <div class="actions"><button class="btn" id="ln-ok">Criar lista</button></div>`);
    $('#ln-ok').onclick = async () => {
      const nome = ($('#ln-n').value || '').trim() || 'Outra lista',
        casa = !!($('#ln-c') && $('#ln-c').checked),
        id = listaId();
      if (casa) {
        try {
          const r = await SYNC.req('PUT', '/v1/household/lists/' + id, { name: nome, items: [] });
          listaCasa = [...(listaCasa || []), r];
          listaCasaAt = Date.now();
        } catch (e) {
          return toast('Não foi possível criar a lista da casa agora');
        }
      } else {
        db.listas.push({ id, nome, itens: [] });
        save();
      }
      listaSel = id;
      closeSheet();
      render();
    };
  };
  ACT.lsopc = () => {
    const l = listaAtual();
    if (!l) return;
    sheet(`<h3>Opções da lista<button data-act="close">×</button></h3>
    <div class="field"><label>Nome</label><input id="lo-n" value="${esc(l.nome)}"></div>
    <div class="actions" style="flex-wrap:wrap"><button class="btn" id="lo-ok">Salvar nome</button>${l.itens.some(i => i.f) ? '<button class="btn ghost" id="lo-clr">Limpar marcados</button>' : ''}<button class="btn danger" id="lo-del">Excluir lista</button></div>
    ${l.casa ? '' : casaOn() ? '<div class="bloco-casa" style="margin-top:14px"><p class="small muted" style="margin:0 0 8px">Esta lista é só sua. Compartilhe para quem divide a casa com você ver e marcar o que falta.</p><button class="btn ghost" id="lo-sh" style="width:100%">Compartilhar com a casa</button></div>' : '<div class="bloco-casa" style="margin-top:14px"><p class="small muted" style="margin:0 0 8px">Esta lista é só sua e fica neste aparelho. Para dividi-la com quem mora com você, crie ou entre em uma casa.</p><button class="btn ghost" id="lo-casa" style="width:100%">Ir para Casa</button></div>'}`);
    if ($('#lo-casa'))
      $('#lo-casa').onclick = () => {
        closeSheet();
        tab = 'more';
        sub = 'casa';
        goTop = true;
        render();
      };
    if ($('#lo-sh'))
      $('#lo-sh').onclick = async () => {
        const agora = Date.now(),
          mine = db.listas.find(x => x.id === l.id);
        if (!mine) return;
        try {
          const r = await SYNC.req('PUT', '/v1/household/lists/' + encodeURIComponent(l.id), {
            name: mine.nome,
            items: (mine.itens || []).map(i => ({ ...i, u: agora }))
          });
          listaCasa = [...(listaCasa || []).filter(x => x.id !== r.id), r];
          listaCasaAt = Date.now();
          db.listas = db.listas.filter(x => x.id !== l.id);
          save();
          listaSel = r.id;
          closeSheet();
          render();
          toast('Lista compartilhada com a casa');
        } catch (e) {
          toast('Não foi possível compartilhar agora');
        }
      };
    $('#lo-ok').onclick = async () => {
      const nome = $('#lo-n').value.trim();
      if (!nome) return toast('Informe o nome');
      if (l.casa) {
        const c = listaCasa.find(x => x.id === l.id);
        c.name = nome;
        c.pend = true;
        listaPush(l.id);
      } else {
        db.listas.find(x => x.id === l.id).nome = nome;
        save();
      }
      closeSheet();
      render();
    };
    if ($('#lo-clr'))
      $('#lo-clr').onclick = () => {
        listaMut(l, itens => itens.filter(i => !i.f));
        closeSheet();
        render();
      };
    $('#lo-del').onclick = async () => {
      if (!confirm(`Excluir a lista "${l.nome}"?${l.casa ? ' Ela some para todos da casa.' : ''}`)) return;
      if (l.casa) {
        try {
          await SYNC.req('DELETE', '/v1/household/lists/' + encodeURIComponent(l.id));
          listaCasa = listaCasa.filter(x => x.id !== l.id);
        } catch (e) {
          return toast('Não foi possível excluir agora');
        }
      } else {
        db.listas = db.listas.filter(x => x.id !== l.id);
        save();
      }
      listaSel = null;
      closeSheet();
      render();
    };
  };
  ACT.lssend = async () => {
    const l = listaAtual();
    if (!l) return;
    const texto = listaTexto(l);
    try {
      if (JunoNative.is && JunoNative.compartilhar) return await JunoNative.compartilhar(texto);
      if (navigator.share) return await navigator.share({ text: texto });
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
  };
  MORE.push([
    53,
    'goto',
    'data-to="lista"',
    'list',
    'O que falta?',
    'Marque o que acabou, desmarque ao repor'
  ]);

