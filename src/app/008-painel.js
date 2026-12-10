  /* ---------- Painel ---------- */
  const card = (titulo, small, body) =>
    `<div class="card"><h3>${titulo}${small ? `<small>${small}</small>` : ''}</h3>${body}</div>`;
  const link = (a, extra, t) =>
    `<span data-act="${a}" ${extra} style="cursor:pointer;color:var(--olive-dark)">${t}</span>`;
  const hero = (l1, big, l2) =>
    `<div class="card hero"><div class="lbl">${l1}</div><div class="big">${big}</div><div class="lbl">${l2}</div></div>`;
  const aRow = (a, extra = '') => {
    return `<div class="item" data-act="openacc" data-id="${a.id}">${bankLogo(a.banco, 38, a.cor)}<div class="mid"><b>${esc(a.nome)}</b><span>${a.tipo === 'carteira' ? 'Dinheiro em mãos' : esc(a.banco) + ' · ' + TIPOS[a.tipo]}</span></div><div class="val ${saldo(a) < 0 ? 'neg' : ''}">${brl(saldo(a))}</div></div>`;
  };
  const usoBar = (st, card) => {
    const sc = Math.max(card.limite, st.usado);
    return `<div class="lbar"><i style="width:${((st.fechada + st.aberta) / sc) * 100}%;background:var(--olive-dark)"></i><i style="width:${(st.futuras / sc) * 100}%;background:var(--gold)"></i></div>`;
  };
  const WR = {
    saldo: () => {
      const tf = db.cards.reduce((s, c) => {
        const st = cardStats(c);
        return s + st.fechada + st.aberta;
      }, 0);
      if (acc.startsWith('c:')) {
        const c = cardOf(acc.slice(2)),
          st = cardStats(c);
        return hero(
          `Limite disponível · ${esc(c.nome)}`,
          brl(st.disp),
          `Usado ${brl(st.usado)} de ${brl(c.limite)}`
        );
      }
      if (acc.startsWith('a:')) {
        const a = accOf(acc.slice(2));
        return hero(`Saldo · ${esc(a.nome)}`, brl(saldo(a)), esc(a.banco));
      }
      return hero(
        'Saldo total em contas',
        brl(contasLivres().reduce((s, a) => s + saldo(a), 0)),
        (() => {
          const cl = contasLivres(),
            cor = cl.filter(a => a.tipo === 'corrente' || a.tipo === 'carteira').reduce((x, a) => x + saldo(a), 0),
            res = cl.filter(a => a.tipo !== 'corrente' && a.tipo !== 'carteira').reduce((x, a) => x + saldo(a), 0);
          return `${cl.length} contas${res ? ` · ${brl(cor)} no dia a dia · ${brl(res)} em reservas` : ''} · faturas a pagar: ${brl(tf)}${valeTxt()}`;
        })()
      );
    },
    saldos: () =>
      card(
        'Minhas contas',
        link('goto', 'data-to="acc"', 'gerenciar'),
        db.accounts.map(a => aRow(a)).join('') || '<div class="empty">Nenhuma conta cadastrada.</div>'
      ),
    cartoes: () =>
      card(
        'Cartões de crédito',
        link('goto', 'data-to="cards"', 'ver todos'),
        db.cards
          .map(c => {
            const st = cardStats(c),
              fi = faturaInfo(c, st.atual);
            return `<div class="cmini" data-act="opencard" data-id="${c.id}"><div class="cm-top"><span class="chipc" style="background:${c.cor}">${esc(c.nome)} ••${esc(c.final)}</span><b>${brl(st.aberta + st.fechada)}</b></div>${usoBar(st, c)}<div class="cm-foot"><span>Disponível ${brl(st.disp)}</span><span>Vence ${fmtD(fi.venc)}</span></div></div>`;
          })
          .join('') || '<div class="empty">Nenhum cartão cadastrado.</div>'
      ),
    resumo: l => {
      const { r, d } = rd(l);
      return `<div class="card reslin"><div><span>Receitas</span><b class="pos">${brl(r)}</b></div><div><span>Despesas</span><b>${brl(d)}</b></div><div><span>Resultado de ${MESES[ym.m].slice(0, 3)}</span><b class="${r - d < 0 ? 'neg' : 'pos'}">${brl(r - d)}</b></div></div>`;
    },
    evolucao: () => {
      const c = bars();
      return card(c.titulo, '', c.html);
    },
    gastos: l => {
      const g = Object.entries(gastosPorCat(l))
          .filter(x => x[1] > 0.004)
          .sort((a, b) => b[1] - a[1]),
        tot = g.reduce((s, x) => s + x[1], 0);
      const pv = occsValidas(ymKey(ym.y, ym.m))
        .filter(o => !o.real)
        .map(occPseudo)
        .filter(t => t.valor < 0 && inScope(t))
        .reduce((s, t) => s - t.valor, 0);
      if (!tot)
        return card(
          'Para onde foi o dinheiro',
          MESES[ym.m],
          `<div class="empty">Sem despesas neste mês.</div>${pv ? `<button class="btn ghost" data-act="goto" data-to="gastos" style="width:100%">Ver ${brl(pv)} previstos</button>` : ''}`
        );
      const top = g.slice(0, 4),
        resto = g.slice(4),
        g0 = gastosPorCat(mesAnt()),
        PAL = ['#0e7c86', '#c97a1e', '#6a5bcd', '#2b8a66'],
        corDe = id => PAL[top.findIndex(x => x[0] === id)] || '#c9ccd1',
        rv = resto.reduce((s, x) => s + x[1], 0),
        pc = v => ((v / tot) * 100 < 1 ? '<1%' : Math.round((v / tot) * 100) + '%'),
        mx = top[0][1];
      const fatias = top.map(([id, v]) => [corDe(id), v]).concat(rv ? [['#c9ccd1', rv]] : []);
      const lin = ([id, v]) =>
        `<div class="gr" data-act="gdopen" data-id="${id}"><i class="gdot" style="background:${corDe(id)}"></i><div class="gr-m"><div class="gr-t"><b>${esc(catOf(id).nome)}</b><span>${brl(v)} <em>${pc(v)}</em></span></div><div class="gr-v">${(() => {
          const p = varPct(v, g0[id] || 0);
          return p !== null && Math.abs(p) >= 10 ? `${setaVar(p, false)} <span class="muted">vs. mês passado</span>` : '<span class="muted">estável vs. mês passado</span>';
        })()}</div></div></div>`;
      return card(
        'Para onde foi o dinheiro',
        MESES[ym.m],
        `<div class="dg-wrap">${donutG(fatias, tot)}</div>${top.map(lin).join('')}${rv ? `<div class="gr" data-act="gdopen" data-id=""><i class="gdot" style="background:#c9ccd1"></i><div class="gr-m"><div class="gr-t"><b>Demais categorias <small>(${resto.length})</small></b><span>${brl(rv)} <em>${pc(rv)}</em></span></div></div></div>` : ''}${pv ? `<div class="small muted" style="margin:6px 0 0">Mais ${brl(pv)} previstos neste mês (parcelas e contas fixas).</div>` : ''}<button class="btn ghost" data-act="goto" data-to="gastos" style="width:100%;margin-top:10px">Ver detalhamento por categoria</button>`
      );
    },
    orcamento: () => {
      if (db.prefs.orcOff) return '';
      const l = fluxMonth(),
        gp = gastosPorCat(l),
        wk = ymKey(ym.y, ym.m),
        cats = catsAtivas('out').filter(c => orcLim(c.id, wk) > 0);
      if (!cats.length)
        return card(
          'Orçamento',
          '',
          `<div class="small muted">Você ainda não definiu limites de gastos.</div><div class="actions" style="margin-top:8px"><button class="btn" data-act="plan" data-v="orc">Definir meu orçamento</button></div>`
        );
      const lim = cats.reduce((s, c) => s + orcLim(c.id, wk), 0),
        gas = cats.reduce((s, c) => s + (gp[c.id] || 0), 0),
        p = Math.min(100, (gas / lim) * 100);
      const top = cats
        .map(c => ({ c, pc: ((gp[c.id] || 0) / orcLim(c.id, wk)) * 100 }))
        .sort((a, b) => b.pc - a.pc)
        .slice(0, 4);
      return card(
        'Orçamento',
        link('plan', 'data-v="orc"', 'editar'),
        `<div class="small muted">${brl(gas)} de ${brl(lim)}</div><div class="bar" style="margin:6px 0 10px"><i class="${gas > lim ? 'over' : p > 85 ? 'warn' : ''}" style="width:${p}%"></i></div>${top.map(({ c, pc }) => `<div class="mini" data-act="limit" data-id="${c.id}" style="cursor:pointer"><span>${esc(c.nome)}</span><div class="bar"><i class="${pc > 100 ? 'over' : pc > 85 ? 'warn' : ''}" style="width:${Math.min(100, pc)}%"></i></div><em>${Math.round(pc)}%</em></div>`).join('')}`
      );
    },
    ultimos: (l, raw) =>
      card(
        'Últimos lançamentos',
        link('tab', 'data-tab="tx"', 'ver todos'),
        raw
          .filter(t => !(t.transf && t.valor > 0) && t.data <= TODAY)
          .sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id))
          .slice(0, 5)
          .map(txItem)
          .join('') || '<div class="empty">Nenhum lançamento.</div>'
      ),

    metas: () =>
      card(
        'Metas',
        link('plan', 'data-v="metas"', 'ver todas'),
        db.goals
          .map(g => {
            const p = Math.min(100, (g.atual / g.alvo) * 100);
            return `<div class="mini wide"><span>${esc(g.nome)}</span><div class="bar"><i style="width:${p}%"></i></div><em>${Math.round(p)}%</em></div>`;
          })
          .join('')
      ),
    cm: () =>
      `<div class="card cm"><h3>Quer ajuda de quem entende?</h3><p>A CM Soluções Financeiras pode analisar seus números e montar um plano sob medida.</p><button class="btn gold" data-act="diag">Pedir diagnóstico financeiro</button></div>`
  };
  function previstosMes() {
    return [];
  }
  const inScope = t => {
    if (acc.startsWith('a:') && t.conta !== acc.slice(2)) return false;
    if (acc.startsWith('c:')) return false;
    if (db.prefs.familia && pessoa !== 'all' && quemOf(t) !== pessoa) return false;
    return true;
  };
  const fluxMonth = () => allTx().filter(monthOf).filter(isFlux);
  function boasVindas() {
    const sem = soCarteira(),
      vazio = !db.tx.length && !db.compras.length;
    if (!sem && !vazio) return '';
    return `<div class="card welcome"><h3>${sem ? 'Bem-vindo ao Juno' : 'Sua conta está pronta'}</h3>
    <p class="small muted" style="margin:4px 0 12px">${sem ? 'Comece pelo que for mais fácil para você. Você pode fazer tudo depois, em qualquer ordem.' : 'Agora é só lançar seus gastos ou trazer o extrato do banco.'}</p>
    <div class="actions" style="flex-direction:column;gap:8px">${sem ? '<button class="btn" data-act="newacc">Adicionar conta bancária</button><button class="btn ghost" data-act="newcard">Adicionar cartão de crédito</button>' : '<button class="btn" data-act="quick">Lançar receita ou despesa</button>'}
    <button class="btn ghost" data-act="goto" data-to="import">Importar extrato (OFX, CSV ou PDF)</button></div>${sem ? '<p class="small muted" style="margin-top:10px">Ao importar um extrato, a conta é criada para você se ainda não existir.</p>' : ''}</div>`;
  }
