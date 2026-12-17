  /* ---------- MEI: controle da empresa para quem presta serviço autônomo ---------- */
  const MEI_LIMITE_MES = 6750,
    MEI_SM = 1621,
    MK = () => curKey();
  const meiRev = t => empOf(t) && t.valor > 0 && !t.ret && !t.transf && !t.invest && !t.reemb && !t.fatura;
  const meiDesp = t => empOf(t) && t.valor < 0 && !t.ret && t.cat !== 'mei_retsai' && !t.transf && !t.invest && !t.fatura;
  const meiTx = () => allTx().filter(t => empOf(t));
  const meiContas = () => db.accounts.filter(a => a.mei);
  const cliNome = id => {
    const c = (db.mei.clientes || []).find(x => x.id === id);
    return c ? c.nome : '';
  };
  const MEI_CATS_OUT = ALL_CATS.filter(c => c.mei && c.tipo === 'out' && c.id !== 'mei_das').map(c => [c.id, c.nome.replace('MEI · ', '')]);
  function meiMesesAtivos(y) {
    const ab = db.mei.abertura;
    if (!ab) return 12;
    const ay = +ab.slice(0, 4),
      am = +ab.slice(5, 7);
    return y < ay ? 0 : y === ay ? 13 - am : 12;
  }
  const meiLimite = y => MEI_LIMITE_MES * meiMesesAtivos(y);
  const meiFat = y =>
    meiTx()
      .filter(t => meiRev(t) && t.data.startsWith(y + '-'))
      .reduce((s, t) => s + t.valor, 0);
  const meiDespAno = y =>
    -meiTx()
      .filter(t => meiDesp(t) && t.data.startsWith(y + '-'))
      .reduce((s, t) => s + t.valor, 0);
  function meiProj(y) {
    const fat = meiFat(y),
      at = meiMesesAtivos(y);
    if (y !== today.getFullYear()) return { fat, proj: fat, at };
    const ab = db.mei.abertura,
      ini = ab && +ab.slice(0, 4) === y ? +ab.slice(5, 7) - 1 : 0,
      ef = today.getMonth() - ini + today.getDate() / dim(y, today.getMonth());
    return { fat, at, proj: ef > 0 ? (fat / ef) * at : fat };
  }
  function meiZona(pct) {
    return pct < 0.8
      ? ['ok', 'Dentro do limite']
      : pct <= 1
        ? ['warn', 'Perto do limite']
        : pct <= 1.2
          ? ['over', 'Acima do limite (até 20%)']
          : ['bad', 'Acima de 20% do limite'];
  }
  const dasVal = () =>
    db.mei.das != null
      ? db.mei.das
      : Math.round((MEI_SM * 0.05 + ({ servicos: 5, comercio: 1, ambos: 6 }[db.mei.tipo] || 5)) * 100) / 100;
  const dasVenc = key => {
    const n = keyAdd(key, 1),
      p = keyParts(n);
    return iso(p.y, p.m, 20);
  };
  function dasKeys(y) {
    const ab = db.mei.abertura,
      ini = ab && +ab.slice(0, 4) === y ? +ab.slice(5, 7) : ab && +ab.slice(0, 4) > y ? 13 : 1,
      out = [];
    for (let m = ini; m <= 12; m++) out.push(`${y}-${pad(m)}`);
    return out;
  }
  function dasSt(key) {
    if (db.mei.dasPago[key]) return 'pago';
    const dd = diffDays(TODAY, dasVenc(key));
    return dd < 0 ? 'vencido' : dd <= 10 ? 'proximo' : 'futuro';
  }
  /* contratos e serviços recorrentes: gera a cobrança do mês atual e do próximo, uma vez por mês */
  function meiGerar() {
    let mud = false;
    const k0 = curKey(),
      k1 = keyAdd(k0, 1);
    (db.mei.contratos || []).forEach(ct => {
      if (ctTipo(ct) === 'out') {
        const orig = 'contrato:' + ct.id,
          r = (db.recorr = db.recorr || []).find(x => x.origem === orig),
          conta = accOf(ct.conta) ? ct.conta : (meiContas()[0] || {}).id;
        if (!ct.ativo || !conta) {
          if (r) {
            db.recorr = db.recorr.filter(x => x !== r);
            mud = true;
          }
          return;
        }
        const nv = {
          nome: ct.desc,
          tipo: 'out',
          valor: ct.valor,
          dia: ct.dia,
          cat: ct.cat || 'mei_desp',
          conta,
          fim: ct.fim ? ct.fim.slice(0, 7) : null,
          variavel: false,
          origem: orig
        };
        if (!r) {
          db.recorr.push({ id: 'r' + Date.now() + Math.floor(Math.random() * 1e3), inicio: ct.inicio.slice(0, 7) > k0 ? ct.inicio.slice(0, 7) : k0, ...nv });
          mud = true;
        } else if (Object.keys(nv).some(k => r[k] !== nv[k])) {
          Object.assign(r, nv);
          mud = true;
        }
        return;
      }
      if (!ct.ativo) return;
      ct.gerados = ct.gerados || [];
      [k0, k1].forEach(k => {
        if (k < ct.inicio.slice(0, 7) || (ct.fim && k > ct.fim.slice(0, 7)) || ct.gerados.includes(k)) return;
        const p = keyParts(k);
        db.mei.cobr.push({
          id: 'cb' + Date.now() + Math.floor(Math.random() * 1e4),
          status: 'aberta',
          desc: `${ct.desc} (${mesAno(k)})`,
          valor: ct.valor,
          cliente: ct.cliente,
          venc: iso(p.y, p.m, Math.min(ct.dia, dim(p.y, p.m))),
          contrato: ct.id,
          item: ct.item || '',
          mes: k
        });
        ct.gerados.push(k);
        mud = true;
      });
    });
    if (mud) save();
  }
  function meiSync() {
    meiGerar();
    db.mei.cobr.forEach(c => {
      if (c.status === 'recebida' && !db.tx.some(t => t.id === c.txId)) {
        c.status = 'aberta';
        delete c.txId;
      }
    });
    Object.keys(db.mei.dasPago).forEach(k => {
      if (!db.tx.some(t => t.id === db.mei.dasPago[k].txId)) delete db.mei.dasPago[k];
    });
  }
  function meiAlertas(push) {
    if (!meiOn()) return;
    meiSync();
    const y = today.getFullYear();
    dasKeys(y).forEach(k => {
      const st = dasSt(k);
      if (st === 'pago' || st === 'futuro') return;
      const dd = diffDays(TODAY, dasVenc(k));
      if (k < keyAdd(MK(), -13)) return;
      push(
        dd < 0 ? 'danger' : 'warn',
        dd < 0
          ? `DAS do MEI (${mesAno(k)}) vencido há ${-dd} dia${-dd > 1 ? 's' : ''}: ${brl(dasVal())}`
          : `DAS do MEI (${mesAno(k)}) vence ${dd === 0 ? 'hoje' : dd === 1 ? 'amanhã' : 'em ' + dd + ' dias'}: ${brl(dasVal())}`,
        'mei'
      );
    });
    const lim = meiLimite(y);
    if (lim) {
      const pct = meiFat(y) / lim,
        z = meiZona(pct);
      if (pct >= 0.8)
        push(
          pct > 1 ? 'danger' : 'warn',
          `Faturamento do MEI em ${Math.round(pct * 100)}% do limite anual (${z[1].toLowerCase()})`,
          'mei'
        );
    }
    const at = db.mei.cobr.filter(c => c.status === 'aberta' && c.venc < TODAY);
    if (at.length)
      push(
        'warn',
        `${at.length} cobrança${at.length > 1 ? 's' : ''} de cliente em atraso (${brl(at.reduce((s, c) => s + c.valor, 0))})`,
        'mei'
      );
    const m = today.getMonth() + 1,
      ant = y - 1;
    if (m <= 5 && !db.mei.dasn[ant] && db.mei.abertura && +db.mei.abertura.slice(0, 4) <= ant && m >= 4)
      push(
        m === 5 && today.getDate() > 25 ? 'danger' : 'warn',
        `Declaração anual do MEI (DASN-SIMEI ${ant}) até 31/05`,
        'mei'
      );
  }
  let meiSeg = 'res',
    meiAno = today.getFullYear();
  const meiTiles = a =>
    `<div class="tiles">${a.map(([l, v, c]) => `<div><span>${l}</span><b class="${c || ''}">${v}</b></div>`).join('')}</div>`;
  const PRO_ITENS = [
    'Sincronização entre aparelhos e backup na nuvem',
    'Casal e família: casa compartilhada, acerto de contas e listas em conjunto',
    'Relatórios e exportação: relatório mensal, ficha do Imposto de Renda e exportação para Excel (CSV)',
    'Orçamento avançado: ritmo do mês, previsão de estouro, limites por mês, sobra acumulada, renda 50-30-20, projetos e fechamento',
    'Cartão avançado: teto por fatura, conferência da fatura com o extrato e comparação entre pagar o mínimo e parcelar',
    'Módulo MEI: faturamento contra o limite, DAS, cobranças, clientes, retirada de lucro e relatório de receitas'
  ];
  /* telas do Mais que são do plano Pro */
  const PRO_SUBS = {
    rel: 'Relatórios e exportação',
    ir: 'Ficha do Imposto de Renda',
    pessoas: 'Casal e família',
    casa: 'Casa compartilhada'
  };
  function proGate(nome) {
    return `<h3 style="margin-bottom:10px">${esc(nome)} <small class="pro">PRO</small></h3><div class="card cm"><h3>Recurso do plano Pro</h3><p class="small">${esc(nome)} faz parte do plano Pro. Seus dados continuam guardados e voltam a aparecer quando o plano estiver ativo.</p></div>
  <div class="card"><h3>O que o plano Pro inclui</h3><ul class="small" style="padding-left:18px;line-height:1.8;margin:6px 0">${PRO_ITENS.map(i => `<li>${i}</li>`).join('')}</ul></div>
  <div class="actions"><button class="btn gold" data-act="goplano">Conhecer o plano Pro</button></div>`;
  }
  function meiPaywall() {
    const tem =
      db.mei &&
      (db.mei.ativo || db.tx.some(t => t.emp) || db.accounts.some(a => a.mei) || db.cards.some(c => c.corp));
    return `<h3 style="margin-bottom:10px">Meu MEI <small class="pro">PRO</small></h3><div class="card cm"><h3>Recurso do plano Pro</h3><p>Controle completo do seu negócio como MEI, separado das finanças pessoais.</p></div>
  <div class="card"><h3>O que o plano Pro inclui</h3><ul class="small" style="padding-left:18px;line-height:1.8;margin:6px 0">${PRO_ITENS.map(i => `<li>${i}</li>`).join('')}</ul></div>${tem ? '<p class="small muted">Seus dados de MEI continuam guardados e voltam assim que o plano for reativado. Enquanto isso, contas e cartões do MEI contam como pessoais.</p>' : ''}
  <div class="actions"><button class="btn gold" data-act="goplano">Conhecer o plano Pro</button></div>`;
  }
  function planoSheetInfo() {}
  SUBS.plano =
    () => `<h3 style="margin-bottom:10px">Meu plano</h3><div class="card"><div class="small muted">Plano atual</div><div class="proj-big" style="font-size:1.6rem">${isPro() ? 'Pro' : 'Gratuito'}</div></div>
  <div class="card"><h3>Gratuito</h3><ul class="small" style="padding-left:18px;line-height:1.8;margin:6px 0"><li>Contas, cartões, parcelas e orçamento básico (limite por categoria e aviso de estouro)</li><li>Metas, dívidas, investimentos e patrimônio</li><li>Agenda, alertas e saúde financeira</li><li>Cópia dos seus dados (JSON) e diagnóstico com a CM</li></ul></div>
  <div class="card ${isPro() ? '' : 'cm'}"><h3>Pro <small class="pro">PRO</small></h3><ul class="small" style="padding-left:18px;line-height:1.8;margin:6px 0">${PRO_ITENS.map(i => `<li>${i}</li>`).join('')}</ul><div class="small ${isPro() ? 'muted' : ''}">Valor do plano: R$ 7,90 por usuário ao mês.</div>
  <div class="actions" style="margin-top:10px">${isPro() ? '<button class="btn ghost" data-act="prooff">Voltar ao gratuito</button>' : '<button class="btn gold" data-act="proon">Ativar Pro (demonstração)</button>'}</div></div>
  ${REMOTE && SYNC.loggedIn() && !isPro() ? `<div class="card"><h4 style="margin:0 0 6px">Tem um código?</h4><p class="small muted" style="margin:0 0 8px">Parceiros, clientes e amigos recebem um código que libera o plano Pro.</p><div class="actions" style="gap:8px"><input id="pm-code" placeholder="Digite o código" autocapitalize="none" autocomplete="off" spellcheck="false" style="flex:1;min-width:0"><button class="btn" data-act="promoaplicar">Aplicar</button></div></div>` : ''}
  <p class="small muted">Nesta demonstração não há cobrança: o botão só liga e desliga o plano neste aparelho. Ao desligar, seus dados do MEI ficam guardados.</p>`;
  ACT.promoaplicar = async () => {
    const code = ($('#pm-code') || {}).value || '';
    if (!code.trim()) return toast('Digite o código');
    try {
      const u = await SYNC.req('POST', '/v1/me/promo', { code: code.trim() });
      setPro(u.plan === 'pro');
      render();
      toast('Plano Pro ativado!');
    } catch (x) {
      toast(AUTH_ERR[x.code] || 'Não foi possível aplicar o código.');
    }
  };
  ACT.goplano = () => {
    sub = 'plano';
    goTop = true;
  };
  ACT.proon = () => {
    setPro(true);
    toast('Plano Pro ativado (demonstração)');
  };
  ACT.prooff = () => {
    setPro(false);
    toast('Plano gratuito. Dados do MEI preservados.');
  };
  function meiIntro() {
    return `<h3 style="margin-bottom:10px">Meu MEI</h3><div class="card"><h3>Controle do seu negócio, separado da vida pessoal</h3><p class="small muted">Para quem presta serviço como autônomo e tem CNPJ de MEI. Seus recebimentos e gastos do negócio ficam fora das contas pessoais, e o app acompanha:</p>
  <ul class="small" style="padding-left:18px;line-height:1.7;margin:8px 0 12px"><li>faturamento do ano contra o limite do MEI</li><li>DAS mensal, com vencimento e pagamento</li><li>cobranças a receber e clientes</li><li>despesas, lucro e retirada de lucro</li><li>relatório de receitas e lembrete da declaração anual</li></ul>
  <div class="actions"><button class="btn gold" data-act="meisetup">Ativar meu MEI</button><button class="btn ghost" data-act="meiexemplo">Ver com exemplo</button></div></div>
  <p class="small muted">Os valores e prazos seguem as regras gerais do MEI e servem de apoio. Confirme o valor do DAS e as regras vigentes no Portal do Empreendedor.</p>`;
  }
  function meiRes() {
    const y = today.getFullYear(),
      P = meiProj(y),
      lim = meiLimite(y),
      pct = lim ? P.fat / lim : 0,
      z = meiZona(pct),
      mk = MK(),
      tm = meiTx().filter(t => t.data.slice(0, 7) === mk);
    const rec = tm.filter(meiRev).reduce((s, t) => s + t.valor, 0),
      des = -tm.filter(meiDesp).reduce((s, t) => s + t.valor, 0),
      ret = -tm.filter(t => t.ret || (t.cat === 'mei_retsai' && t.valor < 0)).reduce((s, t) => s + t.valor, 0);
    const saldoM = meiContas().reduce((s, a) => s + saldo(a), 0),
      dasPend = dasKeys(y).filter(k => k <= mk && dasSt(k) !== 'pago').length * dasVal(),
      livre = Math.max(0, saldoM - dasPend);
    const faltam = Math.max(0, lim - P.fat),
      mesesRest = Math.max(1, 12 - today.getMonth()),
      aReceber = db.mei.cobr.filter(c => c.status === 'aberta').reduce((s, c) => s + c.valor, 0);
    const msg = {
      ok: `Você ainda pode faturar ${brl(faltam)} neste ano, cerca de ${brl(faltam / mesesRest)} por mês até dezembro.`,
      warn: `Atenção: faltam ${brl(faltam)} para o limite. No ritmo atual você fecha o ano em ${brl(P.proj)}.`,
      over: 'Você passou do limite, mas em até 20%: o MEI continua, com DAS complementar sobre o excedente, e deve migrar para ME no ano seguinte.',
      bad: 'Acima de 20% do limite o desenquadramento vale desde 1º de janeiro. Procure um contador com urgência.'
    }[z[0]];
    return `<div class="card"><h3>Faturamento ${y} <small>${z[1]}</small></h3><div class="proj-big">${brl(P.fat)}</div><div class="small muted">limite proporcional de ${brl(lim)}${P.at < 12 ? ` (${P.at} meses de atividade)` : ''}</div>
    <div class="bar" style="margin:10px 0 6px"><i class="${z[0] === 'ok' ? '' : z[0] === 'warn' ? 'warn' : 'over'}" style="width:${Math.min(100, pct * 100)}%"></i></div><div class="small ${z[0] === 'ok' ? 'muted' : 'neg'}">${Math.round(pct * 100)}% usado · projeção do ano: ${brl(P.proj)}</div><div class="small" style="margin-top:6px">${msg}</div></div>
  <div class="actions" style="margin-bottom:10px"><button class="btn" data-act="meirec">+ Recebimento</button><button class="btn ghost" data-act="meidesp">+ Despesa</button></div>
  <div class="card"><h3>${MESES[today.getMonth()]} <small>mês atual</small></h3>${meiTiles([
    ['Receitas', brl(rec), 'pos'],
    ['Despesas e DAS', brl(des)],
    ['Lucro', brl(rec - des), rec - des < 0 ? 'neg' : 'pos']
  ])}
    <div class="small muted" style="margin-top:8px">Retirado para você neste mês: <b>${brl(ret)}</b> · A receber de clientes: <b>${brl(aReceber)}</b></div></div>
  <div class="card"><h3>Conta do MEI</h3><div class="proj-big" style="font-size:1.6rem">${brl(saldoM)}</div><div class="small muted">Reservando o DAS em aberto (${brl(dasPend)}), você pode retirar até <b>${brl(livre)}</b> sem desfalcar o negócio.</div><div class="actions" style="margin-top:8px"><button class="btn ghost" data-act="meiret" ${meiContas().length ? '' : 'disabled'}>Retirar para minha conta pessoal</button></div></div>
  <div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Últimos lançamentos do MEI</h3>${
    meiTx()
      .filter(t => t.data <= TODAY)
      .sort((a, b) => b.data.localeCompare(a.data))
      .slice(0, 6)
      .map(txItem)
      .join('') || '<div class="empty">Nenhum lançamento ainda. Registre o primeiro recebimento.</div>'
  }</div>
  ${
    db.cards.some(c => c.corp)
      ? `<div class="card"><h3>Cartão corporativo</h3>${db.cards
          .filter(c => c.corp)
          .map(c => {
            const st = cardStats(c),
              fi = faturaInfo(c, st.atual);
            return `<div class="item" data-act="opencard" data-id="${c.id}">${cardMark(c)}<div class="mid"><b>${esc(c.nome)}</b><span>Fatura atual ${brl(st.aberta)} · vence ${fmtD(fi.venc)} · limite livre ${brl(st.disp)}</span></div></div>`;
          })
          .join('')}</div>`
      : ''
  }
  <button class="btn ghost" style="width:100%" data-act="meisetup">Dados do MEI e configurações</button>`;
  }
  const ctTipo = c => c.tipo || 'in';
  const contratosAtivos = () => (db.mei.contratos || []).filter(c => c.ativo && ctTipo(c) === 'in' && (!c.fim || c.fim >= TODAY));
  const mrr = () => contratosAtivos().reduce((s, c) => s + c.valor, 0);
  function itensCard() {
    const y = today.getFullYear(),
      l = db.mei.itens || [];
    return `<div class="card"><h3>Serviços e produtos<small>${l.filter(i => !i.arquivado).length}</small></h3>${
      l
        .map(i => {
          const tot = meiTx()
            .filter(t => t.cat === meiItemCat(i.id) && meiRev(t) && t.data.startsWith(y + '-'))
            .reduce((s, t) => s + t.valor, 0);
          return `<div class="item" data-act="itemed" data-id="${i.id}"><div class="dot" style="background:${i.tipo === 'produto' ? 'var(--gold)' : 'var(--olive-dark)'}">${ini(i.nome)}</div><div class="mid"><b>${esc(i.nome)}</b><span>${i.tipo === 'produto' ? 'Produto' : 'Serviço'}${i.preco ? ' · ' + brl(i.preco) : ''}${i.arquivado ? ' · arquivado' : ''}</span></div><b>${brl(tot)}<small class="muted" style="display:block;font-weight:400;text-align:right">em ${y}</small></b></div>`;
        })
        .join('') ||
      '<div class="small muted" style="margin-bottom:8px">Cadastre o que você vende. Cada serviço ou produto vira uma categoria de receita nos lançamentos, e você vê quanto cada um faturou.</div>'
    }<button class="btn ghost" style="width:100%;margin-top:8px" data-act="itemnew">+ Cadastrar serviço ou produto</button></div>`;
  }
  function itemSheet(id) {
    const it = id ? db.mei.itens.find(x => x.id === id) : null,
      usado = it && db.tx.some(t => t.cat === meiItemCat(it.id));
    sheet(`<h3>${it ? 'Editar' : 'Novo'} serviço ou produto<button data-act="close">×</button></h3>
    <div class="field"><label>Nome</label><input id="i-n" placeholder="Ex.: Manutenção de site, Bolo de pote" value="${it ? esc(it.nome) : ''}"></div>
    <div class="two"><div class="field"><label>Tipo</label><select id="i-t"><option value="servico" ${it && it.tipo === 'produto' ? '' : 'selected'}>Serviço</option><option value="produto" ${it && it.tipo === 'produto' ? 'selected' : ''}>Produto</option></select></div>
    <div class="field"><label>Preço padrão (opcional)</label><input class="amount" style="font-size:1.1rem" id="i-p" inputmode="decimal" placeholder="0,00" value="${it && it.preco ? String(it.preco).replace('.', ',') : ''}"></div></div>
    ${it ? `<label class="chk"><input type="checkbox" id="i-a" ${it.arquivado ? 'checked' : ''}> Arquivar (não aparece mais para escolher, mas o histórico fica)</label>` : ''}
    <div class="actions">${it && !usado ? '<button class="btn danger" id="i-del">Excluir</button>' : ''}<button class="btn" id="i-ok">Salvar</button></div>`);
    if (it && !usado)
      $('#i-del').onclick = () => {
        db.mei.itens = db.mei.itens.filter(x => x.id !== it.id);
        meiItensCats();
        save();
        closeSheet();
        render();
        toast('Excluído');
      };
    $('#i-ok').onclick = () => {
      const nome = $('#i-n').value.trim();
      if (!nome) return toast('Informe o nome');
      const o = { nome, tipo: $('#i-t').value, preco: num($('#i-p').value) || 0 };
      if (it) Object.assign(it, o, { arquivado: $('#i-a').checked });
      else db.mei.itens.push({ id: 'i' + Date.now(), arquivado: false, ...o });
      meiItensCats();
      save();
      closeSheet();
      render();
      toast('Salvo. Já aparece como categoria nos lançamentos do MEI.');
    };
  }
  ACT.itemnew = () => itemSheet();
  ACT.itemed = (b, d) => itemSheet(d.id);
  function contratosCard() {
    const l = db.mei.contratos || [];
    return `<div class="card"><h3>Contratos recorrentes<small>${brl(mrr())}/mês</small></h3>${
      l
        .map(
          c =>
            `<div class="item" data-act="cted" data-id="${c.id}"><div class="dot" style="background:var(--olive-dark)">${ini(cliNome(c.cliente) || c.desc)}</div><div class="mid"><b>${esc(c.desc)}</b><span>${ctTipo(c) === 'out' ? 'A pagar' : 'A receber'} · ${esc(cliNome(c.cliente) || (ctTipo(c) === 'out' ? 'Fornecedor' : 'Sem cliente'))} · dia ${c.dia}${c.ativo ? '' : ' · pausado'}${c.fim ? ' · até ' + fmtD(c.fim) : ''}</span></div><b class="${ctTipo(c) === 'out' ? '' : 'pos'}">${ctTipo(c) === 'out' ? '−' : ''}${brl(c.valor)}</b></div>`
        )
        .join('') ||
      '<div class="small muted" style="margin-bottom:8px">Cadastre um contrato ou serviço fixo (manutenção, mensalidade, consultoria) e o app cria a cobrança de cada mês sozinho.</div>'
    }<button class="btn" style="width:100%;margin-top:8px" data-act="ctnew">+ Novo contrato ou serviço recorrente</button></div>`;
  }
  function ctSheet(id) {
    const c = id ? db.mei.contratos.find(x => x.id === id) : null;
    const tp = c ? ctTipo(c) : 'in',
      itens = (db.mei.itens || []).filter(i => !i.arquivado || (c && c.item === i.id));
    sheet(`<h3>${c ? 'Editar contrato' : 'Novo contrato recorrente'}<button data-act="close">×</button></h3>
    <div class="seg" id="k-tp"><button type="button" class="${tp === 'in' ? 'on' : ''}" data-tp="in">A receber</button><button type="button" class="${tp === 'out' ? 'on' : ''}" data-tp="out">A pagar</button></div>
    <div class="field"><label>Serviço ou contrato</label><input id="k-d" placeholder="Ex.: Manutenção mensal do site" value="${c ? esc(c.desc) : ''}"></div>
    <div class="field" id="k-itf"><label>Serviço ou produto do catálogo</label><select id="k-it"><option value="">Nenhum (receita de serviços)</option>${itens.map(i => `<option value="${i.id}" ${c && c.item === i.id ? 'selected' : ''}>${esc(i.nome)}</option>`).join('')}</select></div>
    <div class="field" id="k-ctf"><label>Categoria da despesa</label><select id="k-ct">${catOpts('out', c && c.cat ? c.cat : 'mei_desp', 'mei')}</select></div>
    <div class="field" id="k-cof"><label>Conta que paga</label><select id="k-co">${meiContas().map(a => `<option value="${a.id}" ${c && c.conta === a.id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>
    <div class="field"><label id="k-cl">Cliente</label><select id="k-c"><option value="">Selecione</option>${db.mei.clientes.map(x => `<option value="${x.id}" ${c && c.cliente === x.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select><input id="k-cn" placeholder="ou digite um novo cliente" style="margin-top:6px"></div>
    <div class="two"><div class="field"><label>Valor por mês</label><input class="amount" id="k-v" inputmode="decimal" placeholder="0,00" value="${c ? String(c.valor).replace('.', ',') : ''}"></div><div class="field"><label>Dia do vencimento</label><input type="number" id="k-dia" min="1" max="31" value="${c ? c.dia : today.getDate()}"></div></div>
    <div class="two"><div class="field"><label>Início</label><input type="date" id="k-i" value="${c ? c.inicio : TODAY}"></div><div class="field"><label>Término (opcional)</label><input type="date" id="k-f" value="${c && c.fim ? c.fim : ''}"></div></div>
    ${c ? `<label class="chk"><input type="checkbox" id="k-a" ${c.ativo ? 'checked' : ''}> Contrato ativo (gera lançamentos todo mês)</label>` : ''}
    <div class="small muted" style="margin:8px 0" id="k-hint"></div>
    <div class="actions">${c ? '<button class="btn danger" id="k-del">Excluir</button>' : ''}<button class="btn" id="k-ok">Salvar</button></div>`);
    let tpA = tp;
    const pinta = () => {
      $('#k-itf').style.display = tpA === 'in' ? '' : 'none';
      $('#k-ctf').style.display = tpA === 'out' ? '' : 'none';
      $('#k-cof').style.display = tpA === 'out' ? '' : 'none';
      $('#k-cl').textContent = tpA === 'out' ? 'Fornecedor (opcional)' : 'Cliente';
      $('#k-hint').textContent =
        tpA === 'out'
          ? 'A despesa aparece todo mês em Previstos, na conta escolhida, para você confirmar o pagamento.'
          : 'A cobrança do mês aparece em Receber; ao confirmar o recebimento ela entra no faturamento.';
      $('#k-tp')
        .querySelectorAll('button')
        .forEach(b => b.classList.toggle('on', b.dataset.tp === tpA));
    };
    $('#k-tp').onclick = e => {
      const b = e.target.closest('button[data-tp]');
      if (!b) return;
      tpA = b.dataset.tp;
      pinta();
    };
    pinta();
    if (c)
      $('#k-del').onclick = () => {
        db.recorr = (db.recorr || []).filter(r => r.origem !== 'contrato:' + c.id);
        db.mei.contratos = db.mei.contratos.filter(x => x.id !== c.id);
        save();
        closeSheet();
        render();
        toast('Contrato excluído. As cobranças já criadas continuam.');
      };
    $('#k-ok').onclick = () => {
      const v = num($('#k-v').value),
        d = $('#k-d').value.trim(),
        dia = Math.min(31, Math.max(1, +$('#k-dia').value || 1));
      if (!(v > 0) || !d) return toast('Informe o serviço e o valor');
      const cli = $('#k-cn').value.trim() ? clienteId($('#k-cn').value) : $('#k-c').value,
        o = {
          tipo: tpA,
          desc: d,
          valor: v,
          dia,
          cliente: cli,
          inicio: $('#k-i').value || TODAY,
          fim: $('#k-f').value || null,
          item: tpA === 'in' ? $('#k-it').value : '',
          cat: tpA === 'out' ? $('#k-ct').value : '',
          conta: tpA === 'out' ? $('#k-co').value : ''
        };
      if (tpA === 'out' && !o.conta) return toast('Cadastre e marque uma conta como MEI para pagar despesas do negócio');
      if (c) {
        Object.assign(c, o, { ativo: $('#k-a').checked });
        db.mei.cobr
          .filter(x => x.contrato === c.id && x.status === 'aberta' && x.venc >= TODAY)
          .forEach(x => {
            x.valor = v;
            x.cliente = cli;
            x.item = o.item;
          });
      } else db.mei.contratos.push({ id: 'ct' + Date.now(), ativo: true, gerados: [], ...o });
      meiGerar();
      save();
      closeSheet();
      render();
      toast('Contrato salvo');
    };
  }
  ACT.ctnew = () => ctSheet();
  ACT.cted = (b, d) => ctSheet(d.id);
  function meiRec() {
    const ab = db.mei.cobr.filter(c => c.status === 'aberta').sort((a, b) => a.venc.localeCompare(b.venc)),
      rc = db.mei.cobr
        .filter(c => c.status === 'recebida')
        .sort((a, b) => b.venc.localeCompare(a.venc))
        .slice(0, 5),
      tot = ab.reduce((s, c) => s + c.valor, 0),
      at = ab.filter(c => c.venc < TODAY).reduce((s, c) => s + c.valor, 0);
    const row = c => {
      const late = c.status === 'aberta' && c.venc < TODAY,
        dd = diffDays(TODAY, c.venc);
      return `<div class="item" data-act="meicobdet" data-id="${c.id}"><div class="mid"><b>${esc(c.desc)}</b><span>${esc(cliNome(c.cliente) || 'Sem cliente')} · ${c.status === 'recebida' ? 'recebida' : late ? `<b class="pv late">atrasada ${-dd} dia${-dd > 1 ? 's' : ''}</b>` : dd === 0 ? 'vence hoje' : `vence em ${fmtD(c.venc)}`}${c.nf ? ' · NF ' + esc(c.nf) : ''}</span></div><div style="text-align:right"><b>${brl(c.valor)}</b>${c.status === 'aberta' ? `<div style="margin-top:4px"><button class="btn sm" data-act="meireceber" data-id="${c.id}">Receber</button> <button class="btn sm ghost" data-act="meicobedit" data-id="${c.id}">Editar</button></div>` : ''}</div></div>`;
    };
    return `<div class="card">${meiTiles([
      ['A receber', brl(tot)],
      ['Em atraso', brl(at), at ? 'neg' : ''],
      ['Cobranças', ab.length]
    ])}</div>${itensCard()}${contratosCard()}<button class="btn ghost" style="width:100%;margin-bottom:10px" data-act="meicobnew">Nova cobrança avulsa</button>
  <div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Em aberto</h3>${ab.map(row).join('') || '<div class="empty">Nenhuma cobrança em aberto.</div>'}</div>${rc.length ? `<div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Recebidas recentemente</h3>${rc.map(row).join('')}</div>` : ''}`;
  }
  function meiCli() {
    const y = today.getFullYear(),
      rv = meiTx().filter(t => meiRev(t) && t.data.startsWith(y + '-')),
      tot = rv.reduce((s, t) => s + t.valor, 0) || 1,
      by = {};
    rv.forEach(t => {
      const k = t.cliente || '';
      by[k] = by[k] || { v: 0, n: 0 };
      by[k].v += t.valor;
      by[k].n++;
    });
    const cl = db.mei.clientes
        .map(c => ({
          c,
          v: (by[c.id] || {}).v || 0,
          n: (by[c.id] || {}).n || 0,
          ab: db.mei.cobr
            .filter(x => x.cliente === c.id && x.status === 'aberta')
            .reduce((s, x) => s + x.valor, 0)
        }))
        .sort((a, b) => b.v - a.v),
      top = cl[0],
      sem = by[''];
    return `${top && top.v / tot > 0.5 && cl.length > 1 ? `<div class="card alerts"><div class="alert warn" style="cursor:default"><i></i><span><b>Concentração de renda:</b> ${esc(top.c.nome)} responde por ${Math.round((top.v / tot) * 100)}% do faturamento. Depender de um só cliente é um risco para quem é autônomo.</span></div></div>` : ''}
  <button class="btn" style="width:100%;margin-bottom:10px" data-act="meiclinew">Novo cliente</button><div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">Clientes em ${y} <small>por faturamento</small></h3>
  ${cl.map(x => `<div class="item" data-act="meiclitx" data-id="${x.c.id}"><div class="dot" style="background:var(--olive-dark)">${ini(x.c.nome)}</div><div class="mid"><b>${esc(x.c.nome)}</b><span>${x.n} recebimento${x.n === 1 ? '' : 's'} · ${Math.round((x.v / tot) * 100)}% do total${x.ab ? ' · a receber ' + brl(x.ab) : ''}</span></div><b>${brl(x.v)}</b></div>`).join('') || '<div class="empty">Cadastre seus clientes para saber quem mais gera receita.</div>'}
  ${sem ? `<div class="item" data-act="meiclitx" data-id=""><div class="mid"><b>Sem cliente informado</b><span>${sem.n} recebimento(s)</span></div><b>${brl(sem.v)}</b></div>` : ''}</div>`;
  }
  function meiDas() {
    const y = meiAno,
      ks = dasKeys(y),
      pago = ks.filter(k => dasSt(k) === 'pago').length,
      lab = { pago: 'pago', vencido: 'vencido', proximo: 'vence em breve', futuro: 'a vencer' };
    return `<div class="month" style="margin:0 auto 10px;width:max-content"><button data-act="meiano" data-v="-1" aria-label="Ano anterior">${ICON.left}</button><span>${y}</span><button data-act="meiano" data-v="1" aria-label="Próximo ano">${ICON.right}</button></div>
  <div class="card" style="padding:4px 16px"><h3 style="padding-top:14px">DAS mensal <small>${pago} de ${ks.length} pagos · ${brl(dasVal())} por mês</small></h3>${
    ks
      .map(k => {
        const st = dasSt(k),
          p = db.mei.dasPago[k];
        return `<div class="item" data-act="dasdet" data-k="${k}"><div class="mid"><b>${mesAno(k)}</b><span>vence ${fmtD(dasVenc(k))} · <b class="${st === 'vencido' ? 'neg' : st === 'pago' ? 'pos' : ''}">${st === 'pago' ? 'pago em ' + fmtD(p.em) : lab[st]}</b></span></div>${st === 'pago' ? `<button class="btn sm ghost" data-act="dasdesf" data-k="${k}">Desfazer</button>` : `<button class="btn sm" data-act="daspagar" data-k="${k}">Marcar pago</button>`}</div>`;
      })
      .join('') || '<div class="empty">Sem competências neste ano.</div>'
  }</div>
  <div class="card"><h3>Declaração anual (DASN-SIMEI) <small>ano-base ${y}</small></h3><div class="small">Prazo: <b>31/05/${y + 1}</b><br>Faturamento a declarar: <b>${brl(meiFat(y))}</b></div><label class="chk"><input type="checkbox" ${db.mei.dasn[y] ? 'checked' : ''} data-act="dasntoggle" data-y="${y}"> Já entreguei esta declaração</label></div>
  <p class="small muted">O valor do DAS é a referência de 5% do salário mínimo mais ISS (serviços) ou ICMS (comércio). Se o seu valor for diferente, ajuste em "Dados do MEI". Para gerar a guia, use o Portal do Empreendedor (gov.br/empreendedor) ou o aplicativo MEI.</p>`;
  }
  function relMei(y) {
    const L = Array.from({ length: 12 }, (_, m) => {
      const k = `${y}-${pad(m + 1)}`,
        tm = meiTx().filter(t => t.data.slice(0, 7) === k),
        r = tm.filter(meiRev).reduce((s, t) => s + t.valor, 0),
        das = -tm.filter(t => t.cat === 'mei_das').reduce((s, t) => s + t.valor, 0),
        d = -tm.filter(meiDesp).reduce((s, t) => s + t.valor, 0);
      return [MESES[m], r, d, das, r - d];
    });
    L.push(['Total', ...[1, 2, 3, 4].map(i => L.reduce((s, l) => s + l[i], 0))]);
    return {
      titulo: `Receitas e despesas do MEI em ${y}`,
      cab: [
        ['Mês', 'txt'],
        ['Receita bruta', 'brl'],
        ['Despesas', 'brl'],
        ['  dos quais DAS', 'brl'],
        ['Lucro', 'brl']
      ],
      linhas: L
    };
  }
  const meiRel =
    () => `<div class="month" style="margin:0 auto 10px;width:max-content"><button data-act="meiano" data-v="-1" aria-label="Ano anterior">${ICON.left}</button><span>${meiAno}</span><button data-act="meiano" data-v="1" aria-label="Próximo ano">${ICON.right}</button></div>
  <div class="card" style="padding:12px 8px"><div class="rtw">${tabelaH(relMei(meiAno))}</div></div><div class="actions"><button class="btn" data-act="meicsv">Exportar receitas (CSV)</button><button class="btn ghost" data-act="meipdf">Gerar PDF</button></div>
  <p class="small muted" style="margin-top:10px">O relatório de receita bruta mensal lista cada recebimento com data, cliente e nota fiscal, e serve de apoio à declaração anual. Guarde também as notas fiscais emitidas.</p>`;
