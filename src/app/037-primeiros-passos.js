  /* ---------- Primeiros passos ---------- */
  let ob = null;
  function obStart() {
    if (REMOTE) {
      db.onboarded = true;
      save();
      return;
    }
    ob = { step: 0 };
    obDraw();
  }
  function obDraw() {
    let ov = $('#ob');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'ob';
      ov.className = 'ob';
      document.querySelector('.phone').appendChild(ov);
    }
    const N = 6,
      dias = Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]),
      st = ob.step;
    const prog = `<div class="obp">${Array.from({ length: N }, (_, i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>`;
    const nav = (next, skip) =>
      `<div class="actions" style="margin-top:14px">${st > 1 ? '<button class="btn ghost" id="ob-b">Voltar</button>' : ''}${skip ? '<button class="btn ghost" id="ob-s">Pular</button>' : ''}<button class="btn" id="ob-n">${next || 'Continuar'}</button></div>`;
    let h;
    if (st === 0)
      h = `<img src="icons/juno.svg" alt="" class="lock-logo"><div class="wordmark brand">juno</div><h2>Bem-vindo</h2><p class="muted">Controle suas contas, cartões, parcelas, dívidas e metas em um só lugar. Em 2 minutos deixamos tudo pronto.</p><div class="actions" style="flex-direction:column"><button class="btn" id="ob-zero">Começar do zero</button><button class="btn ghost" id="ob-demo">Explorar com dados de exemplo</button></div><p class="small muted" style="margin-top:12px">Seus dados ficam neste aparelho. Nada é enviado à CM sem a sua autorização.</p>`;
    else if (st === 1)
      h = `<h2>Sua primeira conta</h2><p class="muted small">Cadastre a conta que você mais usa. Depois você pode adicionar outras.</p><div class="field"><label>Nome da conta</label><input id="o-n" placeholder="Ex.: Conta Corrente"></div><div class="field"><label>Banco</label><input id="o-b" placeholder="Ex.: Banco Verde"></div><div class="field"><label>Saldo atual</label><input class="amount" id="o-s" inputmode="decimal" placeholder="0,00"></div>${nav()}`;
    else if (st === 2)
      h = `<h2>Cartão de crédito</h2><p class="muted small">Opcional. Com o fechamento e o vencimento, o app calcula a fatura de cada compra e o limite disponível.</p><div class="field"><label>Apelido</label><input id="o-n" placeholder="Ex.: Platinum"></div><div class="field"><label>Limite</label><input class="amount" id="o-l" inputmode="decimal" placeholder="0,00"></div><div class="two"><div class="field"><label>Fechamento</label><select id="o-f">${opts(dias, 20)}</select></div><div class="field"><label>Vencimento</label><select id="o-v">${opts(dias, 27)}</select></div></div>${nav('Continuar', true)}`;
    else if (st === 3)
      h = `<h2>Sua renda</h2><p class="muted small">Opcional. Cadastramos como recorrente para prever o saldo do mês.</p><div class="field"><label>Renda mensal</label><input class="amount" id="o-r" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Dia do recebimento</label><select id="o-d">${opts(dias, 5)}</select></div>${nav('Continuar', true)}`;
    else if (st === 4)
      h = `<h2>Uma meta</h2><p class="muted small">Opcional. Pode ser uma reserva de emergência, uma viagem ou a quitação de uma dívida.</p><div class="field"><label>Nome da meta</label><input id="o-n" placeholder="Ex.: Reserva de emergência"></div><div class="field"><label>Valor alvo</label><input class="amount" id="o-a" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Prazo</label><input id="o-p" placeholder="Ex.: dez/2027"></div>${nav('Continuar', true)}`;
    else
      h = `<h2>Tudo pronto</h2><p class="muted">Seu painel está configurado. Dica: use o botão <b>+</b> para lançar gastos rápido e personalize os cards no ícone de ajustes do Painel.</p><label class="chk"><input type="checkbox" id="o-mei"> Sou MEI ou autônomo (recurso do plano Pro)</label><label class="chk"><input type="checkbox" id="o-pin"> Proteger o app com PIN (você define a seguir)</label><div class="actions"><button class="btn" id="ob-fim">Ir para o painel</button></div>`;
    ov.innerHTML = `<div class="obi">${st ? prog : ''}${h}</div>`;
    const q = id => $('#' + id),
      go = () => {
        ob.step++;
        obDraw();
      };
    if (st === 0) {
      q('ob-zero').onclick = () => {
        db = emptyDb(db.prefs);
        db.onboarded = false;
        go();
      };
      q('ob-demo').onclick = () => {
        db = { ...seed(), prefs: db.prefs };
        db.onboarded = true;
        save();
        ov.remove();
        ob = null;
        render();
        toast('Dados de exemplo carregados');
        setTimeout(avisoInstalar, 900);
      };
      return;
    }
    if (q('ob-b'))
      q('ob-b').onclick = () => {
        ob.step--;
        obDraw();
      };
    if (q('ob-s')) q('ob-s').onclick = go;
    if (st === 5) {
      q('ob-fim').onclick = () => {
        const mei = q('o-mei').checked;
        db.onboarded = true;
        save();
        ov.remove();
        ob = null;
        tab = mei ? 'more' : 'home';
        sub = mei ? 'mei' : null;
        render();
        if (mei && isPro()) meiSetup();
        else if (!mei) toast('Tudo pronto!');
        if (!(mei && isPro())) setTimeout(avisoInstalar, 900);
      };
      q('o-pin').onchange = e => {
        if (e.target.checked) {
          db.onboarded = true;
          save();
          ov.remove();
          ob = null;
          render();
          pinSheet();
        }
      };
      return;
    }
    q('ob-n').onclick = () => {
      if (st === 1) {
        const n = q('o-n').value.trim(),
          b = q('o-b').value.trim(),
          s = num(q('o-s').value);
        if (!n || !b) return toast('Informe nome e banco');
        db.accounts.push({
          id: 'a' + Date.now(),
          nome: n,
          banco: b,
          tipo: 'corrente',
          cor: COLORS[0],
          inicial: isNaN(s) ? 0 : s,
          dono: 'p1'
        });
      }
      if (st === 2) {
        const n = q('o-n').value.trim(),
          l = num(q('o-l').value);
        if (!n && !(l > 0)) return go();
        if (!n || !(l > 0)) return toast('Informe apelido e limite, ou toque em Pular');
        db.cards.push({
          id: 'c' + Date.now(),
          nome: n,
          banco: db.accounts[0].banco,
          bandeira: 'Visa',
          final: '0000',
          limite: l,
          fecha: +q('o-f').value,
          vence: +q('o-v').value,
          conta: db.accounts[0].id,
          cor: COLORS[3],
          dono: 'p1',
          juros: 12,
          anuidade: null,
          adicionais: []
        });
      }
      if (st === 3) {
        const r = num(q('o-r').value);
        if (!(r > 0)) return go();
        db.recorr.push({
          id: 'r' + Date.now(),
          nome: 'Salário',
          tipo: 'in',
          valor: r,
          cat: 'salario',
          conta: db.accounts[0].id,
          dia: +q('o-d').value,
          inicio: curKey()
        });
      }
      if (st === 4) {
        const n = q('o-n').value.trim(),
          a = num(q('o-a').value);
        if (!n && !(a > 0)) return go();
        if (!n || !(a > 0)) return toast('Informe nome e valor, ou toque em Pular');
        db.goals.push({
          id: 'g' + Date.now(),
          nome: n,
          alvo: a,
          atual: 0,
          prazo: q('o-p').value.trim() || 'sem prazo'
        });
      }
      save();
      go();
    };
  }
  ACT.obstart = () => {
    sheet(
      `<h3>Começar do zero<button data-act="close">×</button></h3><p class="muted">Vamos apagar os dados atuais deste aparelho e abrir o passo a passo inicial. Seu tema e suas cores são mantidos.</p><div class="actions"><button class="btn danger" id="ob-ok">Apagar e recomeçar</button></div>`
    );
    $('#ob-ok').onclick = () => {
      db = emptyDb({ theme: db.prefs.theme });
      HIDE = false;
      save();
      closeSheet();
      sub = null;
      tab = 'home';
      acc = 'all';
      render();
      obStart();
    };
  };

