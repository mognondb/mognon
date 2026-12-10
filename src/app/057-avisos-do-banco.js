  /* ---------- Notificações do banco: valores recebidos e possíveis compras ---------- */
  const nPend = () => (db.notifs || []).filter(n => n.status === 'pendente');
  function notifInd() {
    const itens = [];
    db.tx.forEach(t => {
      if (t.cat && t.cat !== 'outros' && t.cat !== 'extra' && t.valor && !t.previsto)
        itens.push({ desc: t.desc, v: t.valor, cat: t.cat });
    });
    db.compras.forEach(c => {
      if (c.cat && c.cat !== 'outros' && c.total)
        itens.push({ desc: c.desc, v: c.estorno ? c.total : -c.total, cat: c.cat });
    });
    return Aprende.construir(itens);
  }
  function notifAdd(texto) {
    db.notifs = db.notifs || [];
    let n = 0,
      ign = 0;
    Notif.separar(texto).forEach(s => {
      const r = Notif.parse(s, TODAY);
      if (!r) {
        ign++;
        return;
      }
      if (db.notifs.some(x => x.status === 'pendente' && x.texto === r.texto)) {
        ign++;
        return;
      }
      const tn = impNorm(r.texto),
        cartao =
          (r.final ? db.cards.find(c => String(c.final) === r.final) : null) ||
          db.cards.find(c => c.nome && tn.includes(impNorm(c.nome))) ||
          null,
        forma = cartao
          ? 'c:' + cartao.id
          : r.forma === 'credito' && db.cards.length && r.tipo === 'out'
            ? 'c:' + db.cards[0].id
            : 'a:' + ((db.accounts.find(a => a.tipo !== 'beneficio') || db.accounts[0] || {}).id || '');
      const sv = r.tipo === 'in' ? r.valor : -r.valor,
        prev = Aprende.prever(notifInd(), r.desc, sv),
        reg = db.regras && db.regras[impKey(r.desc)];
      const cat =
        prev && CATS.some(c => c.id === prev.cat)
          ? prev.cat
          : reg && CATS.some(c => c.id === reg)
            ? reg
            : sugere(r.desc) || (r.tipo === 'in' ? 'extra' : 'outros');
      const dup =
        db.tx.some(
          t => !t.previsto && Math.abs(t.valor - sv) < 0.005 && Math.abs(diffDays(t.data, r.data)) <= 1
        ) ||
        db.compras.some(
          c =>
            Math.abs((c.estorno ? c.total : -c.total) - sv) < 0.005 && Math.abs(diffDays(c.data, r.data)) <= 1
        );
      db.notifs.push({
        id: 'nt' + Date.now() + n,
        ...r,
        cat,
        forma,
        dup,
        status: 'pendente',
        sug: cat,
        em: TODAY
      });
      n++;
    });
    if (n) save();
    return { n, ign };
  }
  MORE.push([
    58,
    'goto',
    'data-to="notif"',
    'bell',
    'Avisos do banco',
    () => (nPend().length ? nPend().length + ' para confirmar' : 'Cole a mensagem do banco e lance')
  ]);
  const notifLink = () => location.origin + location.pathname + '?notif=';
  SUBS.notif = () => {
    const pend = nPend();
    const item = n => {
      const out = n.tipo === 'out',
        contas = [
          ...db.accounts.map(a => ['a:' + a.id, a.nome]),
          ...db.cards.map(c => ['c:' + c.id, c.nome + ' (cartão)'])
        ];
      return `<div class="card nt" data-id="${n.id}"><div class="small muted">${out ? 'Possível compra' : 'Valor recebido'}${n.dup ? ' · <b class="neg">parece já lançado</b>' : ''} · ${fmtD(n.data)}</div>
      <div class="two"><div class="field"><label>Descrição</label><input id="nt-d-${n.id}" value="${esc(n.desc)}"></div><div class="field"><label>Valor</label><input id="nt-v-${n.id}" inputmode="decimal" value="${String(n.valor).replace('.', ',')}"></div></div>
      <div class="two"><div class="field"><label>${out ? 'Pago com' : 'Entrou em'}</label><select id="nt-f-${n.id}">${opts(contas, n.forma)}</select></div><div class="field"><label>Categoria</label><select id="nt-c-${n.id}">${catOpts(out ? 'out' : 'in', n.cat)}</select></div></div>
      <div class="small muted" style="margin-bottom:8px">“${esc(n.texto.slice(0, 110))}${n.texto.length > 110 ? '…' : ''}”</div>
      <div class="actions"><button class="btn" data-act="ntok" data-id="${n.id}">${out ? 'Lançar despesa' : 'Lançar receita'}</button><button class="btn ghost" data-act="ntno" data-id="${n.id}">Descartar</button></div></div>`;
    };
    return `<h3 style="margin-bottom:6px">Avisos do banco</h3><p class="small muted" style="margin:0 0 10px">O banco mandou um SMS, e-mail ou notificação de uma compra ou Pix? Copie a mensagem, cole aqui e o app preenche o lançamento para você confirmar.</p>
  <div class="card"><div class="field"><label>Mensagem do banco</label><textarea id="nt-txt" rows="3" placeholder="Ex.: Compra aprovada no cartão final 1234 em MERCADO BOM PRECO, R$ 87,40" style="width:100%"></textarea></div><div class="actions"><button class="btn" data-act="ntcolar">Ler mensagem</button></div></div>
  ${pend.length ? `<h3 style="margin:14px 0 6px">Para confirmar <small>${pend.length}</small>${pend.length > 1 ? ' <button class="btn ghost sm" data-act="ntnoall" style="float:right">Descartar todas</button>' : ''}</h3>${pend.map(item).join('')}` : ''}
  <details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">Quero receber sozinho, sem colar <small class="muted">(avançado)</small></summary><p class="small muted" style="margin:8px 0">Dá para configurar o celular para mandar cada aviso do banco direto para cá. Exige criar uma automação no iPhone (Atalhos) ou no Android, então só vale a pena se você gosta de configurar.</p>
  <div class="card" style="padding:12px 16px;border-left:3px solid var(--olive-dark)"><b>Antes de tudo:</b> ative as <b>notificações por SMS</b> no seu banco (e para o cartão). O app lê o SMS que chega; sem o aviso por SMS, não há texto para ler. Compras no Apple Pay não dependem disso.</div>
  <details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">iPhone: compras com Apple Pay (Carteira)</summary><div class="small" style="margin-top:8px;line-height:1.5">
    <p style="margin:0 0 6px">Cada compra com cartão da Carteira dispara um atalho que abre o app com valor, loja e cartão.</p>
    <ol style="margin:0 0 6px;padding-left:18px"><li>Atalhos → <b>Automação</b> → <b>+</b> → <b>Transação</b>.</li><li>Escolha os cartões e marque “Executar imediatamente”.</li><li>Ação <b>Abrir URL</b> com o endereço abaixo; no lugar de VALOR, LOJA e CARTÃO, use as variáveis “Valor”, “Comerciante” e “Cartão ou passe” do atalho.</li></ol>
    <code style="word-break:break-all;font-size:.72rem">${esc(location.origin + location.pathname)}?apay&amp;valor=VALOR&amp;m=LOJA&amp;c=CARTÃO</code></div></details>
  <details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">iPhone: SMS do banco (Pix, compras, depósitos)</summary><div class="small" style="margin-top:8px;line-height:1.5">
    <ol style="margin:0 0 6px;padding-left:18px"><li>Atalhos → Automação → <b>+</b> → <b>Mensagem</b>; em “Mensagem contém”, coloque uma palavra do SMS do banco (ex.: o nome do banco) ou o remetente.</li><li>Marque “Executar imediatamente”.</li><li>Ação <b>Abrir URL</b> com o endereço abaixo, usando a “Mensagem” (codificada para URL) no lugar de TEXTO.</li></ol>
    <code style="word-break:break-all;font-size:.72rem">${esc(notifLink())}TEXTO</code></div></details>
  <details class="card" style="padding:12px 16px"><summary style="cursor:pointer;font-weight:600">Android</summary><div class="small" style="margin-top:8px;line-height:1.5">Use o MacroDroid ou o Tasker: gatilho “SMS recebido” (ou “Notificação recebida” do app do banco), ação “Abrir endereço” com o link do SMS acima e o texto no lugar de TEXTO. Também dá para usar “Compartilhar” em um texto e escolher o Juno.<p class="muted" style="margin:8px 0 0">O app nunca pede a senha do banco e nada é lançado sem a sua confirmação.</p></div></details></details>`;
  };
  ACT.ntcolar = () => {
    const t = ($('#nt-txt') || {}).value || '';
    if (t.trim().length < 6) return toast('Cole a mensagem do banco primeiro');
    const r = notifAdd(t);
    if (r.n) toast(r.n === 1 ? 'Lançamento preenchido: confira abaixo' : r.n + ' lançamentos preenchidos: confira abaixo');
    else toast('Não encontrei valor nessa mensagem. Tente copiar o texto completo do aviso.');
  };
  ACT.ntnoall = () => {
    nPend().forEach(n => (n.status = 'descartada'));
    save();
    toast('Notificações descartadas');
  };
  ACT.ntno = (b, d) => {
    const n = db.notifs.find(x => x.id === d.id);
    if (n) {
      n.status = 'descartada';
      save();
      toast('Descartada');
    }
  };
  ACT.ntok = (b, d) => {
    const n = db.notifs.find(x => x.id === d.id);
    if (!n) return;
    const id = d.id,
      v = num($('#nt-v-' + id).value),
      desc = $('#nt-d-' + id).value.trim(),
      f = $('#nt-f-' + id).value,
      cat = $('#nt-c-' + id).value;
    if (!(v > 0) || !desc || !f) return toast('Confira descrição, valor e conta');
    const out = n.tipo === 'out';
    if (f.startsWith('c:'))
      db.compras.push({
        id: 'p' + Date.now(),
        cartao: f.slice(2),
        data: n.data,
        desc,
        total: v,
        n: 1,
        cat,
        ...(out ? {} : { estorno: true })
      });
    else
      db.tx.push({ id: 't' + Date.now(), data: n.data, desc, valor: out ? -v : v, cat, conta: f.slice(2) });
    if (cat !== n.sug) {
      db.regras = db.regras || {};
      const k = impKey(desc);
      if (k) db.regras[k] = cat;
    }
    n.status = 'lancada';
    save();
    toast(out ? 'Despesa lançada' : 'Receita lançada');
  };
  /** Texto que chega pelo endereço (?notif=...), por atalho do celular ou pelo “Compartilhar” */
  (() => {
    try {
      const q = new URLSearchParams(location.search);
      let t = q.get('notif');
      if (!t && q.get('valor') && q.get('apay') != null)
        t = `Compra Apple Pay${q.get('c') ? ' no cartão ' + q.get('c') : ''} de R$ ${q.get('valor')} em ${q.get('m') || 'Apple Pay'}`;
      if (t) {
        if (!AS) LS.setItem('cm-notif-q', t);
        ['notif', 'apay', 'valor', 'm', 'c', 't', 'u'].forEach(k => q.delete(k));
        history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
      }
    } catch (e) {}
  })();
  function drenaNotif() {
    drenaAcao();
    try {
      const t = !AS && LS.getItem('cm-notif-q');
      if (!t) return;
      LS.removeItem('cm-notif-q');
      const r = notifAdd(t);
      tab = 'more';
      sub = 'notif';
      render();
      toast(
        r.n
          ? `${r.n} notificação${r.n > 1 ? 'ões' : ''} para confirmar`
          : 'Não reconheci compras ou valores nesse aviso'
      );
    } catch (e) {}
  }
