  /* ---------- Folhas (modais) ---------- */
  function sheet(html) {
    const s = $('#sheet'),
      old = !s.hidden && s.firstElementChild,
      st = old ? old.scrollTop : 0;
    s.hidden = false;
    s.innerHTML = `<div class="sheet">${html}</div>`;
    document.querySelector('.phone').classList.add('sheet-open');
    if (old) {
      const n = s.firstElementChild;
      n.style.animation = 'none';
      n.scrollTop = st;
    }
    s.onclick = e => {
      if (e.target === s) closeSheet();
    };
    calcPlugAll(s);
  }
  /* calculadora em qualquer campo de valor das folhas: monta a conta, usa o resultado ou escolhe um dos números dela */
  function calcPlugAll(raiz) {
    raiz.querySelectorAll('input[inputmode="decimal"]').forEach(inp => {
      if (
        inp.dataset.calc ||
        inp.closest('.calc-r, .lim-r') ||
        inp.closest('[id^=q-]') ||
        /^(q-|lm-|mv-|rn-)/.test(inp.id)
      )
        return;
      inp.dataset.calc = '1';
      const w = document.createElement('div');
      w.className = 'calc-w';
      inp.replaceWith(w);
      w.appendChild(inp);
      const bt = document.createElement('button');
      bt.type = 'button';
      bt.className = 'calc-t calc-sm';
      bt.setAttribute('aria-label', 'Calculadora');
      bt.innerHTML =
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/></svg>';
      w.appendChild(bt);
      let pad = null;
      const termos = () => {
        const v = inp.value,
          ts = [...new Set((v.match(/\d[\d.]*(?:,\d+)?/g) || []).filter(t => !isNaN(num(t))))],
          r = /[+\-−×÷*/()]/.test(v.replace(/^\s*-/, '')) ? num(v) : NaN,
          box = pad.querySelector('.calc-ts');
        box.innerHTML =
          (!isNaN(r)
            ? `<button type="button" class="chip on" data-v="${String(Math.round(r * 100) / 100).replace('.', ',')}">= ${brl(r)} · usar resultado</button>`
            : '') +
          (ts.length > 1 || (ts.length === 1 && !isNaN(r))
            ? ts.map(t => `<button type="button" class="chip" data-v="${t}">usar ${t}</button>`).join('')
            : '');
      };
      bt.onclick = () => {
        if (pad) {
          pad.remove();
          pad = null;
          bt.classList.remove('on');
          return;
        }
        bt.classList.add('on');
        pad = document.createElement('div');
        pad.className = 'calc-box';
        pad.innerHTML = `<div class="calc-pad">${['C', '⌫', '(', ')', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', ',', '=', '+'].map(k => `<button type="button" data-k="${k}" class="${'÷×−+='.includes(k) ? 'op' : ''}">${k}</button>`).join('')}</div><div class="calc-ts chips" style="flex-wrap:wrap;margin-bottom:8px"></div><div class="small muted" style="margin:-2px 0 8px">Ex.: 1500 − 320,50 + 80. Toque em um resultado ou em um dos números para usá-lo como valor.</div>`;
        w.after(pad);
        termos();
        pad.onclick = e => {
          const t = e.target.closest('.chip[data-v]');
          if (t) {
            inp.value = t.dataset.v;
            return termos();
          }
          const b = e.target.closest('button[data-k]');
          if (!b) return;
          const k = b.dataset.k;
          if (k === 'C') inp.value = '';
          else if (k === '⌫') inp.value = inp.value.slice(0, -1);
          else if (k === '=') {
            const v = num(inp.value);
            if (isNaN(v)) return toast('Conta inválida');
            inp.value = String(Math.round(v * 100) / 100).replace('.', ',');
          } else inp.value += k;
          termos();
        };
      };
      inp.addEventListener('input', () => pad && termos());
    });
  }
  function closeSheet() {
    document.querySelector('.phone').classList.remove('sheet-open');
    $('#sheet').hidden = true;
    $('#sheet').innerHTML = '';
  }
  function toast(m) {
    const t = $('#toast');
    t.textContent = m;
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => (t.hidden = true), Math.min(7000, 2400 + String(m).length * 45));
  }
  /* Desfazer: guarda uma cópia dos dados antes de excluir e oferece restaurar por alguns segundos */
  let undoSnap = null;
  const snapDb = () => JSON.stringify(db);
  function toastUndo(m, snap) {
    undoSnap = snap;
    const t = $('#toast');
    t.innerHTML = `${esc(m)} <button class="tundo" data-act="undo">Desfazer</button>`;
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => {
      t.hidden = true;
      undoSnap = null;
    }, 8000);
  }
  ACT.undo = () => {
    if (!undoSnap) return;
    const snap = undoSnap;
    undoSnap = null;
    $('#toast').hidden = true;
    adopt(JSON.parse(snap));
    save();
    closeSheet();
    toast('Exclusão desfeita');
  };
  const num = s => {
    const t = String(s).trim();
    if (/^[\d.,]+\s*[-+*/×÷x−]\s*[\d.,(-]|^-?\(/.test(t)) {
      const e = t
        .replace(/\./g, '')
        .replace(/,/g, '.')
        .replace(/[×x]/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-');
      if (/^[\d.+\-*/() ]+$/.test(e))
        try {
          const v = Function('"use strict";return (' + e + ')')();
          return isFinite(v) ? Math.round(v * 100) / 100 : NaN;
        } catch (x) {
          return NaN;
        }
      return NaN;
    }
    const v = parseFloat(t.replace(/\./g, '').replace(',', '.'));
    return isNaN(v) ? NaN : v;
  };
  const swatches = sel =>
    `<div class="swc">${COLORS.map(c => `<button type="button" class="swc-b ${c === sel ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}</div>`;
  const wireSw = cb =>
    document.querySelectorAll('.swc-b').forEach(
      b =>
        (b.onclick = () => {
          document.querySelectorAll('.swc-b').forEach(x => x.classList.toggle('on', x === b));
          cb(b.dataset.c);
        })
    );
  const opts = (arr, sel) =>
    arr
      .map(
        ([v, n]) => `<option value="${v}" ${String(sel) === String(v) ? 'selected' : ''}>${esc(n)}</option>`
      )
      .join('');
  const accOpts = sel =>
    opts(
      db.accounts.map(a => [a.id, `${a.nome} — ${a.banco}`]),
      sel
    );

  function accountSheet(id) {
    const a = id ? accOf(id) : null;
    let cor = a ? a.cor : COLORS[db.accounts.length % COLORS.length];
    sheet(`<h3>${a ? 'Editar conta' : 'Nova conta bancária'}<button data-act="close">×</button></h3>
    <div class="field"><label>Nome da conta</label><input id="a-nome" placeholder="Ex.: Conta Corrente" value="${a ? esc(a.nome) : ''}"></div>
    <div class="field"><label>Banco ou instituição</label>${bankPicker('a', a ? a.banco : '')}</div>
    <div class="field"><label>Tipo</label><select id="a-tipo">${opts(Object.entries(TIPOS), a ? a.tipo : 'corrente')}</select></div>
    <div class="field"><label>Saldo inicial</label><input id="a-ini" inputmode="decimal" placeholder="0,00" value="${a ? String(a.inicial).replace('.', ',') : ''}"></div>${a ? `<div style="margin:-6px 0 12px"><button type="button" class="chipb" id="a-fin">Definir pelo saldo final (o que o banco mostra hoje)</button><div id="a-finbox" hidden style="margin-top:8px"><div class="field" style="margin-bottom:6px"><label>Saldo final no banco</label><input id="a-fv" inputmode="decimal" placeholder="0,00"></div><div class="small muted" id="a-fh"></div><button type="button" class="btn ghost sm" id="a-fu" style="margin-top:6px">Calcular saldo inicial</button></div></div>` : ''}
    <div id="a-vale" ${a && a.tipo === 'beneficio' ? '' : 'hidden'}><div class="two"><div class="field"><label>Crédito mensal</label><input id="a-vm" inputmode="decimal" placeholder="Ex.: 900,00" value="${a && a.vm ? String(a.vm).replace('.', ',') : ''}"></div><div class="field"><label>Dia do crédito</label><select id="a-vd">${opts(
      Array.from({ length: 31 }, (_, i) => [i + 1, 'Dia ' + (i + 1)]),
      a && a.vd ? a.vd : 5
    )}</select></div></div><div class="small muted" style="margin:-4px 0 8px">O vale só vale para alimentação (mercado e restaurantes). Ele fica fora do seu saldo livre e o app avisa se o saldo não chegar até o próximo crédito.</div></div>
    ${db.prefs.familia ? `<div class="field"><label>Titular</label><select id="a-dono">${opts([...db.pessoas.map(p => [p.id, p.nome]), ['comum', 'Compartilhado']], a ? a.dono : 'p1')}</select></div>` : ''}
    ${
      meiOn() || (a && a.mei)
        ? `<div class="field"><label>Uso da conta</label><select id="a-mei">${opts(
            [
              ['0', 'Pessoal'],
              ['1', 'MEI (empresa)']
            ],
            a && a.mei ? '1' : '0'
          )}</select></div>`
        : ''
    }
    <div class="field"><label>Cor de identificação</label>${swatches(cor)}</div>
    <div class="actions">${a ? '<button class="btn danger" id="a-del">Excluir</button>' : ''}<button class="btn" id="a-ok">Salvar</button></div>`);
    const fin = $('#a-fin');
    if (fin) {
      const mov = Math.round(sum(db.tx.filter(t => t.conta === a.id)) * 100) / 100;
      fin.onclick = () => {
        $('#a-finbox').hidden = !$('#a-finbox').hidden;
        calcPlugAll($('#a-finbox'));
        $('#a-fh').textContent =
          `Movimentações já lançadas nesta conta: ${brl(mov)}. O saldo inicial será o saldo final menos esse valor.`;
        $('#a-fv').focus();
      };
      $('#a-fu').onclick = () => {
        const f = num($('#a-fv').value);
        if (isNaN(f)) return toast('Informe o saldo final');
        const ini = Math.round((f - mov) * 100) / 100;
        $('#a-ini').value = String(ini).replace('.', ',');
        $('#a-fh').innerHTML =
          `Saldo inicial: <b>${brl(ini)}</b> (${brl(f)} ${mov < 0 ? '+' : '−'} ${brl(Math.abs(mov))}). Toque em Salvar para aplicar.`;
      };
    }
    wireSw(c => (cor = c));
    wireBank('a', b => {
      if (b) {
        cor = b.bg === '#FCF800' ? '#c97a1e' : b.bg;
        document.querySelectorAll('.swc-b').forEach(x => x.classList.remove('on'));
        if (!$('#a-nome').value.trim() || $('#a-nome').dataset.auto) {
          $('#a-nome').value = b.nome;
          $('#a-nome').dataset.auto = '1';
        }
      }
    });
    $('#a-nome').oninput = e => {
      delete e.target.dataset.auto;
    };
    $('#a-tipo').onchange = e => {
      $('#a-vale').hidden = e.target.value !== 'beneficio';
      if (e.target.value === 'beneficio' && !$('#a-nome').value.trim()) {
        $('#a-nome').value = 'Vale alimentação';
        $('#a-nome').dataset.auto = '1';
      }
    };
    if (a) $('#a-del').onclick = () => delAccountSheet(a.id);
    $('#a-ok').onclick = () => {
      const nome = $('#a-nome').value.trim();
      let banco = bancoVal('a');
      if ($('#a-tipo').value === 'carteira' && !banco) banco = 'Carteira';
      if (!nome || !banco)
        return toast(!nome ? 'Informe o nome da conta' : 'Escolha o banco ou toque em “Outro banco”');
      const ini0 = num($('#a-ini').value),
        o = {
          nome,
          banco,
          tipo: $('#a-tipo').value,
          inicial: isNaN(ini0) ? 0 : ini0,
          cor,
          dono: $('#a-dono') ? $('#a-dono').value : a ? a.dono : 'p1',
          mei: $('#a-mei') ? $('#a-mei').value === '1' : !!(a && a.mei)
        };
      if (o.tipo === 'beneficio') {
        o.vm = num($('#a-vm').value) || 0;
        o.vd = +$('#a-vd').value || 5;
      } else {
        o.vm = 0;
      }
      let acc1 = a;
      if (a) Object.assign(a, o);
      else {
        acc1 = { id: 'a' + Date.now(), ...o };
        db.accounts.push(acc1);
      }
      db.recorr = db.recorr || [];
      const orig = 'vale:' + acc1.id,
        ex = db.recorr.find(r => r.origem === orig);
      if (o.tipo === 'beneficio' && o.vm > 0) {
        const r = {
          nome: 'Crédito ' + nome,
          tipo: 'in',
          valor: o.vm,
          dia: o.vd,
          cat: 'vale',
          conta: acc1.id,
          variavel: false,
          origem: orig
        };
        if (ex) Object.assign(ex, r);
        else db.recorr.push({ id: 'r' + Date.now(), inicio: TODAY, ...r });
      } else if (ex) db.recorr = db.recorr.filter(r => r !== ex);
      save();
      closeSheet();
      render();
      toast(a ? 'Conta atualizada' : 'Conta adicionada');
    };
  }

  const pagoAlguma = cp => {
    const c = cardOf(cp.cartao);
    return !!c && parcelasDe(cp, c).some(p => paga(c, p.fat));
  };

  function infoSheet(t) {
    if (t.ret || t.retg) {
      sheet(
        `<h3>Retirada do MEI<button data-act="close">×</button></h3><p class="muted">${brl(Math.abs(t.valor))} em ${fmtD(t.data)}. A retirada sai do negócio e entra como renda pessoal; não conta como despesa do MEI.</p><div class="actions"><button class="btn danger" id="i-del">Excluir retirada</button></div>`
      );
      $('#i-del').onclick = () => {
        const g = t.ret || t.retg;
        db.tx = db.tx.filter(x => x.ret !== g && x.retg !== g);
        save();
        closeSheet();
        render();
        toast('Retirada excluída');
      };
      return;
    }
    if (t.transf) {
      sheet(
        `<h3>Transferência entre contas<button data-act="close">×</button></h3><p><b>${esc(t.desc)}</b></p><p class="muted">${brl(Math.abs(t.valor))} em ${fmtD(t.data)}. Transferências não contam como receita nem despesa.</p><div class="actions"><button class="btn danger" id="i-del">Excluir</button><button class="btn" data-act="close">Fechar</button></div>`
      );
      $('#i-del').onclick = () => {
        db.tx = db.tx.filter(x => x.transf !== t.transf);
        save();
        closeSheet();
        render();
        toast('Transferência excluída');
      };
      return;
    }
    if (t.reemb || t.invest) {
      const orig = t.reembDe && rachaSrc(t.reembDe);
      sheet(
        `<h3>${t.reemb ? 'Reembolso recebido' : 'Aplicação'}<button data-act="close">×</button></h3><p><b>${esc(t.desc)}</b></p><p class="muted">${brl(Math.abs(t.valor))} em ${fmtD(t.data)}.${t.reemb ? ` ${orig ? `Reembolso do rateio “${esc(orig.desc)}”.` : ''} Não conta como receita.` : ' Não conta como despesa nem receita.'}</p><div class="actions"><button class="btn danger" id="i-del">Excluir</button>${t.reemb ? '<button class="btn ghost" id="i-unl">Tratar como receita comum</button>' : ''}<button class="btn" data-act="close">Fechar</button></div>`
      );
      $('#i-del').onclick = () => {
        const snap = snapDb();
        db.tx = db.tx.filter(x => x.id !== t.id);
        save();
        closeSheet();
        render();
        toastUndo('Lançamento excluído', snap);
      };
      const un = $('#i-unl');
      if (un)
        un.onclick = () => {
          delete t.reemb;
          delete t.reembDe;
          t.cat = 'salario';
          save();
          closeSheet();
          render();
          toast('Agora conta como receita');
        };
      return;
    }
    sheet(
      `<h3>Pagamento de fatura<button data-act="close">×</button></h3><p><b>${esc(t.desc)}</b></p><p class="muted">${brl(Math.abs(t.valor))} debitados de ${esc((accOf(t.conta) || {}).nome || 'conta')} em ${fmtD(t.data)}. Não conta como despesa, pois as compras já entraram pelo cartão.</p><div class="actions"><button class="btn danger" id="i-del">Desfazer pagamento</button><button class="btn" data-act="close">Fechar</button></div>`
    );
    $('#i-del').onclick = () => {
      unpay(t.fatura.cartao, t.fatura.key);
      closeSheet();
      render();
      toast('Pagamento desfeito');
    };
  }

  function newGoal(pre) {
    sheet(`<h3>Nova meta<button data-act="close">×</button></h3><div class="field"><label>Nome</label><input id="g-nome" placeholder="Ex.: Troca de notebook"></div>
    <div class="field"><label>Valor alvo</label><input class="amount" id="g-alvo" inputmode="decimal" placeholder="0,00"></div><div class="field"><label>Prazo</label><input id="g-prazo" placeholder="Ex.: jun/2027"></div><div class="actions"><button class="btn" id="g-ok">Criar meta</button></div>`);
    if (pre) {
      $('#g-nome').value = pre.nome;
      $('#g-alvo').value = String(Math.round(pre.alvo)).replace('.', ',');
    }
    $('#g-ok').onclick = () => {
      const alvo = num($('#g-alvo').value),
        nome = $('#g-nome').value.trim();
      if (!nome || !(alvo > 0)) {
        toast('Informe nome e valor');
        return;
      }
      db.goals.push({
        id: 'g' + Date.now(),
        nome,
        alvo,
        atual: 0,
        prazo: $('#g-prazo').value.trim() || 'sem prazo'
      });
      save();
      closeSheet();
      render();
      toast('Meta criada');
    };
  }
  function diag() {
    sheet(`<h3>Diagnóstico financeiro<button data-act="close">×</button></h3><p class="muted">A CM Soluções Financeiras analisa seus lançamentos e devolve um plano com prioridades, metas e próximos passos.</p>
    <div class="field"><label>Como prefere ser contatado?</label><select><option>WhatsApp</option><option>E-mail</option><option>Ligação</option></select></div>
    <div class="field"><label>O que mais pesa hoje?</label><select><option>Organizar o orçamento</option><option>Sair de dívidas</option><option>Controlar cartões e parcelas</option><option>Começar a investir</option><option>Planejar uma meta grande</option></select></div>
    <p class="small muted">No produto final, o compartilhamento dos seus dados com a CM só acontece com o seu consentimento, e você pode revogar quando quiser.</p>
    <div class="actions"><button class="btn gold" id="d-ok">Enviar pedido</button></div>`);
    $('#d-ok').onclick = () => {
      closeSheet();
      toast('Pedido enviado (simulação)');
    };
  }
  function customSheet(aba = 'cards') {
    const P = db.prefs,
      t = P.theme;
    const seg = `<div class="seg"><button class="${aba === 'cards' ? 'on' : ''}" data-act="ctab" data-t="cards">Cards</button><button class="${aba === 'cores' ? 'on' : ''}" data-act="ctab" data-t="cores">Cores</button></div>`;
    let body;
    if (aba === 'cards') {
      body =
        `<p class="muted small">Ative, desative e mude a ordem do que aparece no Painel.</p>` +
        P.order
          .map((id, i) => {
            const w = WIDGETS.find(x => x.id === id),
              on = !P.hidden.includes(id);
            return `<div class="wrow"><label class="sw"><input type="checkbox" data-act="wtoggle" data-id="${id}" ${on ? 'checked' : ''}><span></span></label><div class="wn ${on ? '' : 'off'}">${w.nome}</div><button class="mv" data-act="wup" data-id="${id}" ${i === 0 ? 'disabled' : ''} aria-label="Subir">▲</button><button class="mv" data-act="wdown" data-id="${id}" ${i === P.order.length - 1 ? 'disabled' : ''} aria-label="Descer">▼</button></div>`;
          })
          .join('') +
        `<div class="actions"><button class="btn ghost" data-act="wreset">Restaurar padrão</button><button class="btn" data-act="close">Concluir</button></div>`;
    } else {
      body = `<p class="muted small">Escolha a aparência, um tema pronto ou ajuste cada cor.</p><div class="seg">${[
        ['claro', 'Claro'],
        ['escuro', 'Escuro'],
        ['auto', 'Automático']
      ]
        .map(
          ([k, n]) =>
            `<button class="${(t.modo || 'claro') === k ? 'on' : ''}" data-act="modo" data-v="${k}">${n}</button>`
        )
        .join(
          ''
        )}</div><div class="presets">${PRESETS.map(p => `<button class="preset ${t.preset === p.id ? 'on' : ''}" data-act="preset" data-id="${p.id}"><span style="background:${p.p}"></span><span style="background:${p.a}"></span><span style="background:${p.bg};border:1px solid #d8d2c8"></span><em>${p.nome}</em></button>`).join('')}</div>
      <div class="colors"><div class="field"><label>Principal</label><input type="color" id="c-p" value="${t.p}"></div><div class="field"><label>Destaque</label><input type="color" id="c-a" value="${t.a}"></div><div class="field"><label>Fundo</label><input type="color" id="c-bg" value="${t.bg}"></div></div>
      <p class="small muted">Dica: use um tom escuro como cor principal e um tom claro como fundo, para o texto continuar legível. As cores das categorias mudam em Planejar, tocando na categoria; as de contas e cartões, ao editá-los.</p>
      <div class="actions"><button class="btn ghost" data-act="preset" data-id="oliva">Padrão da CM</button><button class="btn" data-act="close">Concluir</button></div>`;
    }
    sheet(`<h3>Personalizar<button data-act="close">×</button></h3>${seg}${body}`);
    if (aba === 'cores')
      [
        ['c-p', 'p'],
        ['c-a', 'a'],
        ['c-bg', 'bg']
      ].forEach(([id, k]) => {
        $('#' + id).oninput = e => {
          P.theme[k] = e.target.value;
          P.theme.preset = 'custom';
          applyTheme();
          save();
          document.querySelectorAll('.preset').forEach(x => x.classList.remove('on'));
        };
      });
  }
  function histSheet() {
    sheet(`<h3>Tamanho do histórico<button data-act="close">×</button></h3><p class="muted small">Recria os dados de exemplo com períodos diferentes, para você ver como o painel se adapta: meses, semanas ou dias.</p>
    ${[
      [400, 'Mais de 1 ano', 'últimos 6 meses'],
      [90, '3 meses', 'meses disponíveis'],
      [30, '1 mês', 'últimas semanas'],
      [14, '2 semanas', '7 dias × semana anterior'],
      [5, '5 dias', 'dia a dia']
    ]
      .map(
        ([d, n, s]) =>
          `<button class="menu-item" data-act="sim" data-d="${d}"><div><b>${n}</b><span>Gráfico: ${s}</span></div></button>`
      )
      .join('')}`);
  }

