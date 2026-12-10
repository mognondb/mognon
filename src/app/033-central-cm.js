  /* ---------- Central da CM: diagnóstico, consultoria e conteúdos ---------- */
  const CM_ITENS = [
    ['resumo', 'Resumo mensal de receitas e despesas'],
    ['cats', 'Gastos por categoria'],
    ['contas', 'Contas e saldos'],
    ['cartoes', 'Cartões e dívidas'],
    ['patrimonio', 'Investimentos e patrimônio'],
    ['saude', 'Saúde financeira e diagnóstico automático']
  ];
  function relatorioCM(it) {
    const L = [],
      all = allTx(),
      keys = relMeses(),
      fm = n => n.toFixed(2).replace('.', ','),
      s = saude();
    L.push(
      'RELATÓRIO FINANCEIRO — compartilhado com a CM Soluções Financeiras',
      `Gerado em ${fmtD(TODAY)}/${today.getFullYear()} · período ${periodoTxt()}`,
      ''
    );
    if (it.includes('resumo')) {
      L.push('RESUMO MENSAL');
      keys.forEach(k => {
        const q = rd(all.filter(t => t.data.slice(0, 7) === k));
        L.push(
          `${mesAno(k)}: receitas R$ ${fm(q.r)} · despesas R$ ${fm(q.d)} · resultado R$ ${fm(q.r - q.d)}`
        );
      });
      L.push('');
    }
    if (it.includes('cats')) {
      const g = gastosPorCat(
          all.filter(t => t.data.slice(0, 7) >= keys[0] && t.data.slice(0, 7) <= keys[keys.length - 1])
        ),
        tot = Object.values(g).reduce((a, b) => a + b, 0) || 1;
      L.push('GASTOS POR CATEGORIA');
      Object.entries(g)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .forEach(([c, v]) => L.push(`${catOf(c).nome}: R$ ${fm(v)} (${Math.round((v / tot) * 100)}%)`));
      L.push('');
    }
    if (it.includes('contas')) {
      L.push('CONTAS');
      db.accounts.forEach(a => L.push(`${a.nome} (${a.banco}): R$ ${fm(saldo(a))}`));
      L.push('');
    }
    if (it.includes('cartoes')) {
      L.push('CARTÕES E DÍVIDAS');
      db.cards.forEach(c => {
        const st = cardStats(c);
        L.push(
          `Cartão ${c.nome}: limite R$ ${fm(c.limite)} · usado R$ ${fm(st.usado)} (${Math.round((st.usado / c.limite) * 100)}%)`
        );
      });
      db.dividas.forEach(d =>
        L.push(
          `${d.nome}: saldo devedor R$ ${fm(divSaldo(d))} · parcela R$ ${fm(d.valorParcela)} · ${d.parcelas - divPagas(d)} parcelas restantes`
        )
      );
      L.push('');
    }
    if (it.includes('patrimonio')) {
      const p = patrimonioEm(curKey());
      L.push(
        'PATRIMÔNIO',
        `Patrimônio líquido: R$ ${fm(p.liq)} (contas R$ ${fm(p.contas)} + investimentos R$ ${fm(p.inv)} − dívidas R$ ${fm(p.div)})`
      );
      db.invest.forEach(i => L.push(`${i.nome} (${i.tipo}): R$ ${fm(i.atual)}`));
      L.push('');
    }
    if (it.includes('saude')) {
      L.push(`SAÚDE FINANCEIRA: ${s.score}/100 (${s.nivel})`);
      s.ind.forEach(i => L.push(`- ${i.nome}: ${i.valor} (${i.meta})`));
      L.push('', 'DIAGNÓSTICO AUTOMÁTICO (preliminar)');
      const f = s.ind.filter(i => i.score >= 0.85),
        a = s.ind.filter(i => i.score < 0.6);
      L.push(
        'Pontos fortes: ' +
          (f.length ? f.map(i => i.nome).join(', ') : 'nenhum indicador no nível ideal ainda') +
          '.',
        'Pontos de atenção: ' + (a.length ? a.map(i => i.nome).join(', ') : 'nenhum crítico') + '.'
      );
      a.slice(0, 3).forEach(i => L.push('Recomendação: ' + i.dica));
      L.push('');
    }
    L.push(
      'Este relatório foi gerado a partir de dados informados pelo próprio usuário e não substitui a análise da equipe da CM.'
    );
    return L.join('\n');
  }
  function diagSheet(step = 0, sel = []) {
    if (step === 0) {
      sheet(`<h3>Diagnóstico com os seus dados<button data-act="close">×</button></h3><p class="muted small">Escolha o que você quer compartilhar com a CM Soluções Financeiras. Só o que você marcar entra no relatório.</p>
      ${CM_ITENS.map(([k, n]) => `<label class="chk"><input type="checkbox" class="dg" value="${k}" ${sel.includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}
      <label class="chk" style="margin-top:10px;align-items:flex-start"><input type="checkbox" id="dg-ok"> <span class="small">Autorizo a CM Soluções Financeiras a acessar os dados selecionados para elaborar meu diagnóstico, conforme a LGPD. Posso revogar este consentimento a qualquer momento em Segurança e privacidade.</span></label>
      <div class="actions"><button class="btn" id="dg-go">Gerar relatório</button></div>`);
      $('#dg-go').onclick = () => {
        const it = [...document.querySelectorAll('.dg:checked')].map(x => x.value);
        if (!it.length) return toast('Marque ao menos um item');
        if (!$('#dg-ok').checked) return toast('É preciso autorizar o compartilhamento');
        diagSheet(1, it);
      };
      return;
    }
    const txt = relatorioCM(sel);
    sheet(
      `<h3>Relatório para a CM<button data-act="close">×</button></h3><div class="report">${esc(txt)}</div><div class="actions"><button class="btn ghost" id="dg-cp">Copiar</button><button class="btn gold" id="dg-send">Enviar à CM</button></div><p class="small muted" style="margin-top:8px">O envio registra o seu consentimento e o relatório fica disponível para a sua equipe na CM.</p>`
    );
    $('#dg-cp').onclick = async () => {
      try {
        await navigator.clipboard.writeText(txt);
        toast('Relatório copiado');
      } catch (e) {
        toast('Selecione o texto e copie');
      }
    };
    $('#dg-send').onclick = () => {
      db.consent.push({ id: 'cs' + Date.now(), data: TODAY, itens: sel, status: 'ativo' });
      save();
      closeSheet();
      render();
      toast('Enviado (simulação). Consentimento registrado.');
    };
  }
  const HORAS = ['09:00', '10:30', '14:00', '15:30', '17:00'];
  function agendarSheet() {
    const dias = [];
    for (let i = 1; dias.length < 10; i++) {
      const d = new Date(today.getTime() + i * 864e5);
      if (d.getDay() % 6) dias.push([isoD(d), `${DIAS[d.getDay()]}, ${ddmm(d)}`]);
    }
    sheet(`<h3>Agendar consultoria<button data-act="close">×</button></h3><div class="field"><label>Assunto</label><select id="ag-t">${opts(
      [
        'Diagnóstico financeiro inicial',
        'Organização do orçamento',
        'Plano para quitar dívidas',
        'Controle de cartões e parcelas',
        'Investimentos e reserva',
        'Outro'
      ].map(x => [x, x]),
      'Diagnóstico financeiro inicial'
    )}</select></div>
    <div class="two"><div class="field"><label>Dia</label><select id="ag-d">${opts(dias, dias[0][0])}</select></div><div class="field"><label>Horário</label><select id="ag-h">${opts(
      HORAS.map(x => [x, x]),
      '10:30'
    )}</select></div></div>
    <div class="field"><label>Como prefere ser contatado?</label><select id="ag-c">${opts(
      ['WhatsApp', 'E-mail', 'Ligação'].map(x => [x, x]),
      'WhatsApp'
    )}</select></div><div class="field"><label>Observações</label><textarea id="ag-o" placeholder="Conte rapidamente o que você precisa"></textarea></div>
    <p class="small muted">Demonstração: o pedido fica registrado aqui e aparece na agenda. No produto final, a equipe da CM confirma o horário pelo canal escolhido.</p><div class="actions"><button class="btn gold" id="ag-ok">Solicitar agendamento</button></div>`);
    $('#ag-ok').onclick = () => {
      db.agenda.push({
        id: 'ag' + Date.now(),
        data: $('#ag-d').value,
        hora: $('#ag-h').value,
        tipo: $('#ag-t').value,
        contato: $('#ag-c').value,
        obs: $('#ag-o').value.trim(),
        status: 'solicitado'
      });
      save();
      closeSheet();
      render();
      toast('Solicitação registrada na sua agenda');
    };
  }
  let conteudos = null;
  function carregarConteudos() {
    if (conteudos !== null) return;
    conteudos = [];
    fetch('../assets/data/infoprodutos.json')
      .then(r => (r.ok ? r.json() : []))
      .then(j => {
        conteudos = (j || []).filter(x => x.ativo !== false);
        conteudos.ok = true;
        if (tab === 'more' && sub === 'cm') render();
      })
      .catch(() => {});
  }
  SUBS.cm = () => {
    carregarConteudos();
    const ag = db.agenda.slice().sort((a, b) => a.data.localeCompare(b.data)),
      cons = db.consent.filter(c => c.status === 'ativo');
    return `<h3 style="margin-bottom:10px">Fale com a CM</h3><div class="card cm"><h3>CM Soluções Financeiras</h3><p>Transforme os seus números em um plano de ação com quem entende.</p><div class="actions" style="margin:0"><button class="btn gold" data-act="diag">Diagnóstico com meus dados</button><button class="btn ghost" style="border-color:#fff;color:#fff" data-act="agendar">Agendar consultoria</button></div></div>
    <div class="card"><h3>Meus agendamentos</h3>${ag.map(a => `<div class="item" data-act="agdet" data-id="${a.id}"><div class="dot" style="background:var(--olive-dark)">${pad(+a.data.slice(8))}</div><div class="mid"><b>${esc(a.tipo)}</b><span>${fmtD(a.data)} às ${esc(a.hora)} · ${esc(a.contato)} · ${a.status}</span></div><button class="btn sm danger" data-act="agdel" data-id="${a.id}">Cancelar</button></div>`).join('') || '<div class="empty">Nenhum agendamento ainda.</div>'}</div>
    <div class="card"><h3>Dados compartilhados <small>${cons.length} ativo(s)</small></h3>${db.consent.map(c => `<div class="item" data-act="consdet" data-id="${c.id}"><div class="mid"><b>${fmtD(c.data)} · ${c.itens.length} bloco(s) de dados</b><span>${c.itens.map(i => (CM_ITENS.find(x => x[0] === i) || [0, i])[1]).join(', ')}</span></div>${c.status === 'ativo' ? `<button class="btn sm danger" data-act="revogar" data-id="${c.id}">Revogar</button>` : '<span class="small muted">revogado</span>'}</div>`).join('') || '<div class="small muted">Você ainda não compartilhou dados com a CM.</div>'}</div>
    <div class="card"><h3>Conteúdos da CM</h3>${conteudos && conteudos.length ? conteudos.map(c => `<div class="item" style="cursor:default"><div class="mid"><b>${esc(c.nome)}</b><span>${esc(c.descricao || '')}</span></div><a class="btn sm ghost" href="${/^https?:/.test(c.link) ? esc(c.link) : '../' + esc(c.link)}" target="_blank" rel="noopener" style="text-decoration:none">${esc(c.precoLabel || 'Abrir')}</a></div>`).join('') : '<div class="small muted">Planilhas gratuitas e e-books da CM ficam disponíveis no site da CM. Nesta pré-visualização o catálogo não está conectado.</div>'}</div>
    <div class="card"><h3>Contato</h3><div class="small">E-mail: <b>contato@cmsolucoesfinanceiras.com.br</b><br>Instagram: <b>@cm.financeiro</b></div></div>`;
  };
  ACT.diag = () => diagSheet();
  ACT.agendar = () => agendarSheet();
  ACT.agdel = (b, d) => {
    db.agenda = db.agenda.filter(x => x.id !== d.id);
    save();
    toast('Agendamento cancelado');
  };
  ACT.revogar = (b, d) => {
    const c = db.consent.find(x => x.id === d.id);
    if (c) {
      c.status = 'revogado';
      c.revogadoEm = TODAY;
      save();
      toast('Consentimento revogado. A CM não tem mais acesso a esses dados.');
    }
  };
  WR.cm = () => {
    const nx = db.agenda.filter(a => a.data >= TODAY).sort((a, b) => a.data.localeCompare(b.data))[0];
    return `<div class="card cm"><h3>${nx ? 'Sua consultoria com a CM' : 'Quer ajuda de quem entende?'}</h3><p>${nx ? `${esc(nx.tipo)} · ${fmtD(nx.data)} às ${esc(nx.hora)} (${nx.status}).` : 'A CM Soluções Financeiras analisa os seus números e monta um plano sob medida.'}</p><div class="actions" style="margin:0"><button class="btn gold" data-act="diag">Diagnóstico</button><button class="btn ghost" style="border-color:#fff;color:#fff" data-act="agendar">Agendar</button></div></div>`;
  };
  MORE.push([40, 'goto', 'data-to="cm"', 'chat', 'Fale com a CM', 'Diagnóstico, consultoria e conteúdos']);

