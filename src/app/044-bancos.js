  /* ---------- Bancos (seleção com logo), carteira padrão e exclusão de contas ---------- */
  // Marcas simplificadas (cor e sigla de cada banco). Os arquivos oficiais podem ser ligados depois em BANK_IMG.
  const BANKS = [
    { id: 'alelo', nome: 'Alelo', bg: '#00873C', fg: '#fff', t: 'al', fs: 16, alias: ['alelo'] },
    {
      id: 'sodexo',
      nome: 'Pluxee (Sodexo)',
      bg: '#1B2A6B',
      fg: '#fff',
      t: 'px',
      fs: 16,
      alias: ['pluxee', 'sodexo']
    },
    {
      id: 'ticket',
      nome: 'Ticket',
      bg: '#E30613',
      fg: '#fff',
      t: 'tk',
      fs: 16,
      alias: ['ticket', 'edenred', 'ticket restaurante']
    },
    { id: 'vr', nome: 'VR', bg: '#00A650', fg: '#fff', t: 'VR', fs: 17, alias: ['vr beneficios', 'vr'] },
    {
      id: 'flash',
      nome: 'Flash',
      bg: '#FF3E6C',
      fg: '#fff',
      t: 'fl',
      fs: 16,
      alias: ['flash beneficios', 'flash']
    },
    { id: 'caju', nome: 'Caju', bg: '#F26B21', fg: '#fff', t: 'cj', fs: 16, alias: ['caju'] },
    {
      id: 'nubank',
      nome: 'Nubank',
      bg: '#820AD1',
      fg: '#fff',
      t: 'nu',
      fs: 17,
      alias: ['nu pagamentos', 'nubank']
    },
    {
      id: 'itau',
      nome: 'Itaú',
      bg: '#EC7000',
      fg: '#003399',
      t: 'itaú',
      fs: 14,
      alias: ['itau', 'itaú unibanco', 'banco itau']
    },
    { id: 'bradesco', nome: 'Bradesco', bg: '#CC092F', fg: '#fff', t: 'B', fs: 20, alias: ['bradesco'] },
    {
      id: 'bb',
      nome: 'Banco do Brasil',
      bg: '#FCF800',
      fg: '#0038A8',
      t: 'BB',
      fs: 17,
      alias: ['banco do brasil', 'bb']
    },
    {
      id: 'caixa',
      nome: 'Caixa',
      bg: '#005CA9',
      fg: '#fff',
      t: 'CAIXA',
      fs: 9,
      alias: ['caixa economica', 'caixa econômica federal', 'cef']
    },
    { id: 'santander', nome: 'Santander', bg: '#EC0000', fg: '#fff', t: 'S', fs: 20, alias: ['santander'] },
    {
      id: 'inter',
      nome: 'Inter',
      bg: '#FF7A00',
      fg: '#fff',
      t: 'inter',
      fs: 11,
      alias: ['banco inter', 'inter']
    },
    { id: 'c6', nome: 'C6 Bank', bg: '#1A1A1A', fg: '#fff', t: 'C6', fs: 17, alias: ['c6 bank', 'c6'] },
    {
      id: 'btg',
      nome: 'BTG Pactual',
      bg: '#001E62',
      fg: '#fff',
      t: 'btg',
      fs: 14,
      alias: ['btg pactual', 'btg']
    },
    {
      id: 'mercadopago',
      nome: 'Mercado Pago',
      bg: '#009EE3',
      fg: '#fff',
      t: 'MP',
      fs: 15,
      alias: ['mercado pago', 'mercadopago']
    },
    { id: 'picpay', nome: 'PicPay', bg: '#11C76F', fg: '#fff', t: 'pp', fs: 16, alias: ['picpay'] },
    { id: 'pagbank', nome: 'PagBank', bg: '#41B53C', fg: '#fff', t: 'PB', fs: 15, alias: ['pagbank', 'pagseguro'] },
    { id: 'xp', nome: 'XP Investimentos', bg: '#111111', fg: '#FFD400', t: 'XP', fs: 16, alias: ['xp', 'xp inc', 'banco xp'] },
    { id: 'sicredi', nome: 'Sicredi', bg: '#3FA110', fg: '#fff', t: 'Sc', fs: 16, alias: ['sicredi'] },
    { id: 'sicoob', nome: 'Sicoob', bg: '#003641', fg: '#7DB61C', t: 'Sb', fs: 16, alias: ['sicoob'] },
    { id: 'banrisul', nome: 'Banrisul', bg: '#0A4DA2', fg: '#fff', t: 'Br', fs: 16, alias: ['banrisul'] },
    { id: 'neon', nome: 'Neon', bg: '#00E1FF', fg: '#0B2A3A', t: 'Ne', fs: 16, alias: ['neon'] },
    { id: 'original', nome: 'Banco Original', bg: '#1FB155', fg: '#fff', t: 'Or', fs: 16, alias: ['original', 'banco original'] },
    { id: 'next', nome: 'Next', bg: '#00FF5F', fg: '#111', t: 'nx', fs: 16, alias: ['next'] },
    { id: 'will', nome: 'Will Bank', bg: '#FFD60A', fg: '#111', t: 'Wi', fs: 16, alias: ['will', 'will bank', 'willbank'] },
    { id: 'pan', nome: 'Banco Pan', bg: '#0D6EFD', fg: '#fff', t: 'Pn', fs: 16, alias: ['pan', 'banco pan'] },
    { id: 'safra', nome: 'Safra', bg: '#0B2B5B', fg: '#C9A227', t: 'Sf', fs: 16, alias: ['safra', 'banco safra'] },
    { id: 'brb', nome: 'BRB', bg: '#1B4F9C', fg: '#fff', t: 'BR', fs: 15, alias: ['brb'] },
    { id: 'stone', nome: 'Stone', bg: '#00A868', fg: '#fff', t: 'St', fs: 16, alias: ['stone'] },
    { id: 'agibank', nome: 'Agibank', bg: '#0050C8', fg: '#fff', t: 'Ag', fs: 16, alias: ['agibank', 'agi'] }
  ];
  const BANK_IMG = {}; // ex.: { itau: 'banks/itau.svg' } para usar a logo oficial no lugar da marca simplificada
  const bankNorm = s =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim();
  const bankOf = nome => {
    const n = bankNorm(nome);
    return n ? BANKS.find(b => bankNorm(b.nome) === n || b.alias.some(a => bankNorm(a) === n)) : null;
  };
  function bankLogo(nome, size = 38, cor) {
    const b = bankOf(nome),
      px = `width:${size}px;height:${size}px`;
    if (b && BANK_IMG[b.id])
      return `<img class="bklogo" style="${px}" src="${BANK_IMG[b.id]}" alt="${esc(b.nome)}">`;
    if (b)
      return `<svg class="bklogo" style="${px}" viewBox="0 0 40 40" role="img" aria-label="${esc(b.nome)}"><rect width="40" height="40" rx="11" fill="${b.bg}"/><text x="20" y="${20 + b.fs * 0.36}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="${b.fs}" fill="${b.fg}">${esc(b.t)}</text></svg>`;
    if (String(nome).trim() === 'Carteira')
      return `<svg class="bklogo" style="${px}" viewBox="0 0 40 40" role="img" aria-label="Carteira"><rect width="40" height="40" rx="11" fill="${cor || '#7d5a3c'}"/><path d="M10 14h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2zM10 14l16-4v4M24 21h4" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
    return `<div class="dot" style="background:${cor || '#7d8a76'};${px}">${ini(nome || '?')}</div>`;
  }
  /* marca do cartão: a do banco quando conhecida, senão o ícone de cartão na cor do cartão */
  function cardMark(c, size = 38) {
    return bankOf(c.banco) ? bankLogo(c.banco, size, c.cor) : `<div class="dot" style="background:${c.cor}">${ICON.card}</div>`;
  }
  function bankPicker(prefix, atual) {
    const b = bankOf(atual),
      outro = !!atual && !b && atual !== 'Carteira';
    return `<div class="bkgrid" id="${prefix}-grid">${BANKS.map(x => `<button type="button" class="bkopt ${b && b.id === x.id ? 'on' : ''}" data-bk="${x.id}">${bankLogo(x.nome, 34)}<span>${esc(x.nome)}</span></button>`).join('')}<button type="button" class="bkopt ${outro ? 'on' : ''}" data-bk="outro"><div class="dot" style="background:#9a9a8f;width:34px;height:34px">+</div><span>Outro banco</span></button></div>
    <input id="${prefix}-banco" placeholder="Nome do banco ou instituição" value="${outro ? esc(atual) : ''}" ${outro ? '' : 'hidden'} style="margin-top:8px" autocomplete="off">`;
  }
  function wireBank(prefix, onPick) {
    const grid = $('#' + prefix + '-grid'),
      inp = $('#' + prefix + '-banco');
    if (!grid) return;
    const cur = () =>
      (grid.querySelector('.bkopt.on') || {}).dataset ? grid.querySelector('.bkopt.on').dataset.bk : null;
    grid.querySelectorAll('.bkopt').forEach(
      btn =>
        (btn.onclick = () => {
          grid.querySelectorAll('.bkopt').forEach(x => x.classList.toggle('on', x === btn));
          const id = btn.dataset.bk;
          if (id === 'outro') {
            inp.hidden = false;
            inp.value = '';
            inp.focus();
            onPick(null);
          } else {
            const b = BANKS.find(x => x.id === id);
            inp.hidden = true;
            inp.value = b.nome;
            onPick(b);
          }
        })
    );
    const bk = bankOf(inp.value);
    if (bk) inp.value = bk.nome;
    return cur;
  }
  const bancoVal = prefix => {
    const i = $('#' + prefix + '-banco');
    return i ? i.value.trim() : '';
  };

  // Carteira em dinheiro: todo perfil novo começa com ela.
  const soCarteira = () => !db.cards.length && db.accounts.every(a => a.tipo === 'carteira');

  function removeAccount(id) {
    const ids = new Set(db.tx.filter(t => t.conta === id).map(t => t.id)),
      grupos = new Set(db.tx.filter(t => t.conta === id && t.transf).map(t => t.transf));
    db.tx.forEach(t => {
      if (t.transf && grupos.has(t.transf)) ids.add(t.id);
    });
    Object.keys(db.faturas).forEach(k => {
      const f = db.faturas[k];
      if (ids.has(f.txId) || f.conta === id) delete db.faturas[k];
    });
    db.tx = db.tx.filter(t => !ids.has(t.id));
    db.recorr = db.recorr.filter(r => r.conta !== id);
    db.cards.forEach(c => {
      if (c.conta === id) c.conta = (db.accounts.find(a => a.id !== id) || {}).id;
    });
    db.accounts = db.accounts.filter(a => a.id !== id);
    if (db.impMap)
      Object.keys(db.impMap).forEach(k => {
        if (db.impMap[k] === 'a:' + id) delete db.impMap[k];
      });
    det = null;
    save();
    return ids.size;
  }
  function delAccountSheet(id) {
    const a = accOf(id);
    if (!a) return;
    const n = db.tx.filter(t => t.conta === id).length,
      nc = db.cards.filter(c => c.conta === id).length,
      nr = db.recorr.filter(r => r.conta === id).length;
    const tem = [
      n ? `${n} lançamento${n > 1 ? 's' : ''}` : '',
      nr ? `${nr} recorrência${nr > 1 ? 's' : ''}` : ''
    ]
      .filter(Boolean)
      .join(' e ');
    sheet(`<h3>Excluir conta<button data-act="close">×</button></h3><p><b>${esc(a.nome)}</b> (${esc(a.banco)})</p>
    <p class="muted small">${tem ? `Esta conta tem ${tem}, que serão excluídos junto com ela. Transferências com outras contas são desfeitas nas duas pontas.` : 'Esta conta não tem lançamentos.'}${nc ? ` Os ${nc} cartão(ões) que pagavam a fatura por ela passam para outra conta.` : ''} Não dá para desfazer.</p>
    <div class="actions"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn danger" id="da-ok">Excluir conta</button></div>`);
    $('#da-ok').onclick = () => {
      const snap = snapDb();
      removeAccount(id);
      closeSheet();
      render();
      toastUndo('Conta excluída', snap);
    };
  }
  ACT.delacc = (b, d) => delAccountSheet(d.id);

