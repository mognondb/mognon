  /* ---------- Cartão avançado, tags, comprovantes e divisão ---------- */
  function lerAnexo(file, cb) {
    if (!file) return;
    const fr = new FileReader();
    if (file.type.startsWith('image/')) {
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, 900 / Math.max(img.width, img.height)),
            c = document.createElement('canvas');
          c.width = Math.round(img.width * k);
          c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          cb({ nome: file.name, tipo: 'image/jpeg', dados: c.toDataURL('image/jpeg', 0.72) });
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    } else if (file.size <= 300 * 1024) {
      fr.onload = () => cb({ nome: file.name, tipo: file.type || 'application/pdf', dados: fr.result });
      fr.readAsDataURL(file);
    } else toast('Arquivo grande demais (máximo de 300 KB para PDF; fotos são reduzidas sozinhas)');
  }
  const parseTags = s => [
    ...new Set(
      String(s || '')
        .split(/[,;#]/)
        .map(x => x.trim().toLowerCase())
        .filter(Boolean)
    )
  ];
  function txSheet(o = {}) {
    let t = null,
      cp = null;
    if (o.id) {
      t = db.tx.find(x => x.id === o.id) || null;
      if (!t) cp = db.compras.find(x => x.id === String(o.id).split('#')[0]) || null;
    }
    if (t && (t.transf || t.fatura || t.invest || t.reemb || t.ret || t.retg)) return infoSheet(t);
    if (cp && String(o.id).startsWith('anu')) return;
    if (!db.accounts.length) return toast('Cadastre uma conta primeiro');
    const src = t || cp,
      editing = !!src,
      a0 = db.accounts[0].id,
      br = v => String(v).replace('.', ',');
    const S = {
      tipo: t ? (t.valor > 0 ? 'in' : 'out') : cp ? 'out' : o.tipo || 'out',
      val: t ? br(Math.abs(t.valor)) : cp ? br(cp.total) : (o.pre && o.pre.val) || '',
      desc: src ? src.desc : (o.pre && o.pre.desc) || '',
      cat: src ? src.cat : (o.pre && o.pre.cat) || null,
      forma: cp ? 'c:' + cp.cartao : t ? 'a:' + t.conta : o.forma || formaPadrao(o.tipo || 'out') || 'a:' + a0,
      ftocou: !!(o.forma || editing),
      n: cp ? cp.n : 1,
      data: src ? src.data : (o.pre && o.pre.data) || TODAY,
      venc: t && t.venc ? t.venc : (o.pre && o.pre.venc) || '',
      lanc: t && t.lanc ? t.lanc : src ? src.data : (o.pre && o.pre.data) || TODAY,
      pago: true,
      dauto: !(t && t.lanc && t.lanc !== t.data),
      de: o.de || a0,
      para: o.para || '',
      tags: src && src.tags ? src.tags.join(', ') : '',
      share: src && src.share === true ? '1' : src && src.share === false ? '0' : '',
      quem: src && src.quem ? src.quem : '',
      portador: cp && cp.portador ? cp.portador : '',
      anexo: src && src.anexo ? src.anexo : null,
      rc: t ? rcDeTx(t) : RC0(),
      modo: src && src.parts ? 'parts' : src && src.rachar > 1 ? 'rachar' : 'nao',
      nr: src && src.rachar > 1 ? src.rachar : 2,
      minha: src && src.minha != null ? String(src.minha).replace('.', ',') : '',
      parts: src && src.parts ? src.parts.map(p => ({ cat: p.cat, valor: br(p.valor) })) : [],
      contrato: src && src.contrato ? src.contrato : ''
    };
    /* vínculo com uma conta recorrente/parcelada que ainda existe (se ela foi apagada, o lançamento fica livre) */
    const ligadoA = () => {
      if (!t || S.desvinc) return null;
      if (t.rec && !t.recq) {
        const r = db.recorr.find(x => x.id === t.rec);
        if (r) return { nome: r.nome, tipo: 'recorrência' };
      }
      if (t.divida && !t.parc) {
        const d = db.dividas.find(x => x.id === t.divida);
        if (d) return { nome: d.nome, tipo: 'parcelamento' };
      }
      return null;
    };
    const rcAtivo = () => !S.forma.startsWith('c:') && S.tipo !== 'transf' && S.tipo !== 'ini' && !ligadoA();
    let rcFut = 0;
    const pushTx = obj => {
      if (t && !ligadoA() && ((t.rec && !t.recq) || (t.divida && !t.parc))) {
        delete obj.rec;
        delete obj.divida;
        delete obj.recMes;
      }
      if (rcAtivo()) {
        if (t) {
          quebraLimpaDiv([t]);
          delete obj.parc;
          delete obj.recq;
          if (t.recq) {
            delete obj.rec;
            delete obj.recMes;
          }
          if (t.parc) {
            delete obj.divida;
            delete obj.recMes;
            obj.desc = obj.desc.replace(/\s*\(\d+\/\d+\)$/, '');
          }
        }
        if (S.rc.parc || S.rc.rep) {
          const r = rcCriar(S.rc, {
            desc: obj.desc,
            v: Math.abs(obj.valor),
            cat: obj.cat,
            conta: obj.conta,
            tipo: obj.valor > 0 ? 'in' : 'out',
            data: obj.data,
            origem: obj.id
          });
          Object.assign(obj, r.f);
          rcFut = r.futuras;
          if (S.rc.parc) obj.desc = `${obj.desc} (${S.rc.pn}/${S.rc.pm})`;
        }
      }
      db.tx.push(obj);
    };
    const capture0 = () => {
      const e = $('#f-cat');
      const keep = S.cat;
      capture();
      S.cat = keep;
    };
    const capture = () => {
      if ($('#rc-h')) rcLer('rc', S.rc);
      [
        'val',
        'desc',
        'cat',
        'forma',
        'n',
        'data',
        'venc',
        'lanc',
        'de',
        'para',
        'tags',
        'quem',
        'portador',
        'modo',
        'nr',
        'minha',
        'share'
      ].forEach(k => {
        const e = $('#f-' + k);
        if (e) S[k] = e.value;
      });
      if ($('#f-lanc')) S.pago = $('#f-pago').checked;
      if (S.modo === 'parts') {
        const r = [];
        for (let i = 0; $('#pt-c' + i); i++)
          r.push({ cat: $('#pt-c' + i).value, valor: $('#pt-v' + i).value });
        if (r.length) S.parts = r;
      }
    };
    const dicaDatas = () =>
      S.pago
        ? `${S.tipo === 'in' ? 'Recebido' : 'Pago'} em ${fmtD(S.data || S.lanc || TODAY)}${S.venc ? ' · vencimento ' + fmtD(S.venc) : ''}. O saldo já considera este valor.`
        : S.venc
          ? `Vira ${S.tipo === 'in' ? 'conta a receber' : 'conta a pagar'} em ${fmtD(S.venc)} e só mexe no saldo quando você confirmar.`
          : `Informe o vencimento: a conta fica prevista até você marcar como ${S.tipo === 'in' ? 'recebida' : 'paga'}.`;
    const catsOut = CATS.filter(c => c.tipo === 'out' && (!c.mei || meiOn())).map(c => [c.id, c.nome]);
    const draw = () => {
      if ((S.tipo === 'in' || S.tipo === 'ini') && S.forma.startsWith('c:')) S.forma = 'a:' + a0;
      const want = S.tipo === 'in' ? 'in' : 'out',
        ci = CATS.find(c => c.id === S.cat);
      if (!ci || ci.tipo !== want) S.cat = S.tipo === 'in' ? 'salario' : 'outros';
      const emp0 = meiOn() && (S.forma.startsWith('c:') ? !!(cardOf(S.forma.slice(2)) || {}).corp : !!(accOf(S.forma.slice(2)) || {}).mei),
        ctxCat = meiOn() ? (emp0 ? 'mei' : 'pessoal') : undefined,
        eMeiCat = !!(CATS.find(c => c.id === S.cat) || {}).mei;
      if (ctxCat === 'mei' && (!eMeiCat || S.cat === 'mei_ret') && (S.tipo === 'in' || S.tipo === 'out')) S.cat = S.tipo === 'in' ? 'mei_rec' : 'mei_desp';
      else if (ctxCat === 'pessoal' && eMeiCat && S.cat !== 'mei_ret') S.cat = S.tipo === 'in' ? 'salario' : 'outros';
      if (S.para === S.de || !accOf(S.para)) S.para = (db.accounts.find(a => a.id !== S.de) || {}).id || '';
      const isCard = S.forma.startsWith('c:'),
        card = isCard ? cardOf(S.forma.slice(2)) : null,
        fam = db.prefs.familia;
      const cts = meiOn() && emp0 && !isCard ? (db.mei.contratos || []).filter(x => ctTipo(x) === S.tipo && (x.ativo || x.id === S.contrato)) : [];
      if (S.contrato && !cts.some(x => x.id === S.contrato)) S.contrato = '';
      const ctSel = cts.length
        ? `<div class="field"><label>Vincular a um contrato recorrente</label><select id="f-ct"><option value="">Nenhum</option>${cts.map(x => `<option value="${x.id}" ${S.contrato === x.id ? 'selected' : ''}>${esc(x.desc)} · ${brl(x.valor)}/mês</option>`).join('')}</select></div>`
        : '';
      const rcOn = rcAtivo();
      if (S.tipo === 'in') S.rc.parc = false;
      const formaOpts = `<optgroup label="Contas">${db.accounts.map(a => `<option value="a:${a.id}" ${S.forma === 'a:' + a.id ? 'selected' : ''}>${esc(a.nome)} — ${esc(a.banco)}</option>`).join('')}</optgroup>${S.tipo === 'out' && db.cards.length ? `<optgroup label="Cartões de crédito">${db.cards.map(c => `<option value="c:${c.id}" ${S.forma === 'c:' + c.id ? 'selected' : ''}>${esc(c.nome)} •• ${esc(c.final)}</option>`).join('')}</optgroup>` : ''}`;
      const calcBtn = `<button type="button" class="calc-t ${S.calc ? 'on' : ''}" id="calc-t" aria-label="Calculadora" title="Calculadora"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/></svg></button>`;
      const calcPad = S.calc
        ? `<div class="calc-pad" id="calc-pad">${['C', '⌫', '(', ')', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', ',', '=', '+'].map(k => `<button type="button" data-k="${k}" class="${'÷×−+='.includes(k) ? 'op' : ''}">${k}</button>`).join('')}</div><div class="small muted" style="margin:-6px 0 10px">Ex.: 150 − 47,90. Toque em = para usar o resultado.</div>`
        : '';
      const valor = `<div class="field"><label>${isCard ? 'Valor total da compra' : 'Valor'}</label><div class="calc-r"><input class="amount" id="f-val" inputmode="decimal" placeholder="0,00" value="${esc(S.val)}">${calcBtn}</div></div>${calcPad}`;
      let body;
      if (S.tipo === 'ini')
        body = `<div class="field"><label>Valor do saldo inicial</label><div class="calc-r"><input class="amount" id="f-val" inputmode="decimal" placeholder="0,00" value="${esc(S.val)}">${calcBtn}</div></div>${calcPad}<div class="field"><label>Conta</label><select id="f-forma">${db.accounts.map(a => `<option value="a:${a.id}" ${S.forma === 'a:' + a.id ? 'selected' : ''}>${esc(a.nome)} — ${esc(a.banco)}</option>`).join('')}</select></div><p class="small muted">Sem data: o saldo inicial vale desde antes de qualquer movimentação da conta. Substitui o saldo inicial atual (${brl((accOf(S.forma.slice(2)) || {}).inicial || 0)}).</p>`;
      else if (S.tipo === 'transf')
        body =
          db.accounts.length < 2
            ? '<p class="muted">Cadastre ao menos duas contas para transferir entre elas.</p>'
            : `${valor}<div class="field"><label>De</label><select id="f-de">${accOpts(S.de)}</select></div><div class="field"><label>Para</label><select id="f-para">${opts(
                db.accounts.filter(a => a.id !== S.de).map(a => [a.id, `${a.nome} — ${a.banco}`]),
                S.para
              )}</select></div><div class="field"><label>Data</label><input type="date" id="f-data" value="${S.data}"></div>`;
      else {
        const parts =
          S.modo === 'parts'
            ? `<div class="parts">${S.parts.map((p, i) => `<div class="prow"><select id="pt-c${i}">${opts(catsOut, p.cat)}</select><input id="pt-v${i}" inputmode="decimal" value="${esc(p.valor)}" placeholder="0,00"><button type="button" class="mv" data-pdel="${i}" aria-label="Remover">×</button></div>`).join('')}<button type="button" class="btn sm ghost" id="pt-add">+ categoria</button><div class="small" id="pt-diff"></div></div>`
            : '';
        const dividir =
          S.tipo === 'out'
            ? `<div class="field"><label>Dividir esta despesa</label><select id="f-modo">${opts(
                [
                  ['nao', 'Não dividir'],
                  ['rachar', 'Paguei por outras pessoas (receber depois)'],
                  ['parts', 'Dividir em categorias']
                ],
                S.modo
              )}</select></div>
        ${S.modo === 'rachar' ? `<div class="field"><label>Dividida entre quantas pessoas (incluindo você)</label><input type="number" min="2" max="30" id="f-nr" value="${S.nr}"><div class="small muted" id="rprev"></div></div><div class="field"><label>Sua parte em R$ (opcional)</label><input id="f-minha" inputmode="decimal" placeholder="Em branco = divisão igual" value="${esc(S.minha)}"><div class="small muted">Preencha se a divisão não for igual. O restante é o que os outros devem te devolver, em qualquer proporção.</div></div>` : ''}${parts}`
            : '';
        body = `${valor}<div class="field"><label>Descrição</label><input id="f-desc" placeholder="Ex.: Uber, Mercado, Salário" value="${esc(S.desc)}"></div>
      <div class="field"><label>Categoria${S.modo === 'parts' ? ' principal' : ''}</label><button type="button" class="catb" id="f-catb"><span></span><i>▾</i></button><select id="f-cat" style="display:none">${catOpts(want, S.cat, ctxCat)}<option value="__nova" disabled>──────────</option>${want === 'out' ? '<option value="__sub">+ Nova subcategoria…</option>' : ''}<option value="__cat">+ ${want === 'out' ? 'Nova categoria (grupo)' : 'Nova categoria'}…</option></select></div>${S.nova ? novaCatPanel(S, want) : ''}
      <div class="field"><label>${S.tipo === 'in' ? 'Conta de destino' : 'Pago com'}</label><select id="f-forma">${formaOpts}</select>${S.tipo === 'in' || S.tipo === 'out' ? (formaPadrao(S.tipo) === S.forma ? `<div class="small muted" style="margin-top:4px">✓ Conta padrão para ${S.tipo === 'in' ? 'receitas' : 'despesas'}</div>` : `<button type="button" class="linkb" id="f-pad" style="margin-top:4px">Usar como padrão para ${S.tipo === 'in' ? 'receitas' : 'despesas'}</button>`) : ''}</div>${ctSel}
      ${isCard ? `<div class="field"><label>Parcelas</label><select id="f-n">${Array.from({ length: 24 }, (_, i) => `<option value="${i + 1}" ${+S.n === i + 1 ? 'selected' : ''}>${i ? i + 1 + 'x' : 'À vista (1x)'}</option>`).join('')}</select></div>` : ''}
      ${isCard && card && card.adicionais && card.adicionais.length ? `<div class="field"><label>Quem usou o cartão</label><select id="f-portador">${opts([['', 'Titular'], ...card.adicionais.map(a => [a.id, 'Adicional — ' + a.nome])], S.portador)}</select></div>` : ''}
      ${!fam && casaOn() && manuais().length ? `<div class="field"><label>Quem ${S.tipo === 'in' ? 'recebeu' : 'gastou'}</label><select id="f-quem">${opts([['', 'Eu'], ...manuais().map(p => [p.id, p.nome + ' (sem o app)'])], S.quem)}</select></div>` : ''}
      ${fam ? `<div class="field"><label>Quem ${S.tipo === 'in' ? 'recebeu' : 'gastou'}</label><select id="f-quem">${opts([['', 'Automático (titular da conta)'], ...db.pessoas.map(p => [p.id, p.nome]), ['comum', 'Compartilhado']], S.quem)}</select></div>` : ''}
      ${
        S.tipo === 'out' && casaOn()
          ? `<div class="field"><label>Casa compartilhada</label><select id="f-share">${opts(
              [
                ['', 'Seguir as minhas regras de compartilhamento'],
                ['1', 'Compartilhar este lançamento com a casa'],
                ['0', 'Não compartilhar (só eu vejo)']
              ],
              S.share
            )}</select></div>`
          : ''
      }
      ${
        isCard
          ? `<div class="field"><label>Data da compra</label><input type="date" id="f-data" value="${S.data}"></div><div class="prevbox" id="prev"></div>`
          : `<div class="two"><div class="field"><label>Data do lançamento</label><input type="date" id="f-lanc" value="${S.lanc || ''}"></div><div class="field"><label>Vencimento <small class="muted">(opcional)</small></label><input type="date" id="f-venc" value="${S.venc || ''}"></div></div><label class="chk" style="margin:0 0 10px"><input type="checkbox" id="f-pago" ${S.pago ? 'checked' : ''}> ${S.tipo === 'in' ? 'Já recebi este valor' : 'Já paguei esta despesa'}</label>${S.pago ? `<div class="field"><label>${S.tipo === 'in' ? 'Data do recebimento' : 'Data do pagamento'}</label><input type="date" id="f-data" value="${S.data || S.lanc || ''}"></div>` : ''}<div class="small muted" id="f-dh" style="margin:-4px 0 10px">${dicaDatas()}</div>`
      }
      ${rcOn ? rcHtml('rc', S.rc, S.tipo === 'out', S.data, num(S.val)) : ligadoA() && S.tipo !== 'transf' && S.tipo !== 'ini' && !S.forma.startsWith('c:') ? `<div class="rcbox"><div class="small muted">Este lançamento é a baixa de ${ligadoA().tipo === 'parcelamento' ? 'um' : 'uma'} ${ligadoA().tipo} (<b>${esc(ligadoA().nome)}</b>), por isso não dá para repeti-lo ou parcelá-lo aqui.</div><button type="button" class="btn ghost sm" id="f-desv" style="margin-top:8px">Desvincular para repetir todo mês</button><div class="small muted" style="margin-top:4px">Ao desvincular, esse mês de ${esc(ligadoA().nome)} volta a aparecer como previsto.</div></div>` : ''}<div class="field"><label>Tags (separadas por vírgula)</label><input id="f-tags" placeholder="Ex.: trabalho, viagem, família" value="${esc(S.tags)}"></div>${dividir}
      <div class="field"><label>Comprovante</label>${S.anexo ? `<div class="anx"><span>${ICON.clip} ${esc(S.anexo.nome)}</span><button type="button" class="btn sm ghost" id="an-ver">Ver</button><button type="button" class="btn sm danger" id="an-del">Remover</button></div>` : '<input type="file" id="an-file" accept="image/*,application/pdf">'}</div>`;
      }
      const extras = !editing
        ? ''
        : [
            t && !t.transf && !t.fatura && !t.parts
              ? `<button class="btn ghost sm" data-act="quebrar" data-id="${t.id}">${t.conc ? 'Editar quebra' : 'Quebrar em vários'}</button>`
              : '',
            cp && cp.n > 1 && !cp.ant
              ? `<button class="btn ghost sm" data-act="antecip" data-id="${cp.id}">Antecipar parcelas</button>`
              : '',
            cp && !cp.estorno
              ? `<button class="btn ghost sm" data-act="estorno" data-id="${cp.id}">Registrar estorno</button>`
              : '',
            src && src.rachar > 1 && rachaResta(src) >= 0.01
              ? `<button class="btn ghost sm" data-act="reemb" data-id="${src.id}">Receber rateio</button>`
              : '',
            t && t.valor > 0 && !t.rec && !t.divida
              ? `<button class="btn ghost sm" data-act="reembvinc" data-id="${t.id}">É reembolso de rateio</button>`
              : ''
          ].join('');
      sheet(`<h3>${editing ? (cp ? 'Editar compra no cartão' : 'Editar lançamento') : 'Novo lançamento'}<button data-act="close">×</button></h3>
      ${editing && t && !t.conc && !cp ? `<div class="seg" id="seg"><button class="out ${S.tipo === 'out' ? 'on' : ''}" data-t="out">Despesa</button><button class="in ${S.tipo === 'in' ? 'on' : ''}" data-t="in">Receita</button></div>` : ''}${editing ? '' : `<div class="seg" id="seg"><button class="out ${S.tipo === 'out' ? 'on' : ''}" data-t="out">Despesa</button><button class="in ${S.tipo === 'in' ? 'on' : ''}" data-t="in">Receita</button><button class="${S.tipo === 'transf' ? 'on' : ''}" data-t="transf">Transferir</button><button class="${S.tipo === 'ini' ? 'on' : ''}" data-t="ini">Saldo inicial</button></div>`}
      ${cp && cp.n > 1 ? `<p class="small muted" style="margin:-4px 0 10px">Compra parcelada em ${cp.n}x${cp.ant ? ' (parcelas antecipadas)' : ''}. Alterar valor, parcelas ou data refaz todas as parcelas.</p>` : ''}${src && src.reembolsado ? '<p class="small pos" style="margin:-4px 0 10px">Reembolso já recebido.</p>' : ''}${body}
      ${extras ? `<div class="xrow">${extras}</div>` : ''}<div class="actions">${editing ? '<button class="btn danger" id="f-del">Excluir</button>' : ''}<button class="btn" id="f-ok">${S.tipo === 'transf' ? 'Transferir' : 'Salvar'}</button></div>`);
      const fc = $('#f-cat'),
        fb = $('#f-catb');
      if (fc && fb) {
        /* seletor de categoria: um campo que abre a lista com busca, sem empilhar caixa de busca e menu */
        const rot = () => {
          const o = fc.selectedOptions[0];
          fb.querySelector('span').textContent = o ? o.textContent : 'Escolher categoria';
        };
        rot();
        fb.onclick = () => {
          const aberto = $('#f-catp');
          if (aberto) return aberto.remove();
          const p = document.createElement('div');
          p.id = 'f-catp';
          p.className = 'catp';
          p.innerHTML =
            '<input type="search" id="f-catq" autocomplete="off" placeholder="Digite para buscar…"><div class="catp-l"></div>';
          fb.after(p);
          const q = $('#f-catq'),
            lista = p.querySelector('.catp-l'),
            todas = [...fc.children].map(n => n.cloneNode(true)),
            pinta = () => {
              const t = impNorm(q.value);
              let h = '';
              todas.forEach(n => {
                const g = n.tagName === 'OPTGROUP';
                const ops = (g ? [...n.children] : [n]).filter(
                  o =>
                    o.value &&
                    o.value !== '__nova' &&
                    (!t || impNorm(o.textContent).includes(t) || (g && impNorm(n.label).includes(t)))
                );
                if (!ops.length) return;
                if (g) h += `<div class="catp-g">${esc(n.label)}</div>`;
                h += ops
                  .map(
                    o =>
                      `<button type="button" class="catp-o ${o.value === fc.value ? 'on' : ''} ${o.value.startsWith('__') ? 'novo' : ''}" data-v="${esc(o.value)}">${esc(o.textContent)}</button>`
                  )
                  .join('');
              });
              lista.innerHTML =
                h || '<div class="small muted" style="padding:10px">Nenhuma categoria encontrada</div>';
            };
          pinta();
          q.oninput = pinta;
          lista.onclick = e => {
            const o = e.target.closest('.catp-o');
            if (!o) return;
            fc.value = o.dataset.v;
            p.remove();
            rot();
            fc.dispatchEvent(new Event('change'));
          };
          q.onkeydown = e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const um = lista.querySelectorAll('.catp-o:not(.novo)');
              if (um.length === 1) um[0].click();
            }
          };
          q.focus();
        };
      }
      if (fc)
        fc.onchange = () => {
          if (fc.value === '__sub' || fc.value === '__cat') {
            const k = fc.value === '__sub' ? 'sub' : 'cat';
            capture0();
            S.nova = { k, nome: '', g: '', gn: '', sub: '' };
            draw();
            const n = $('#nc-nome');
            if (n) n.focus();
          }
        };
      const ncok = $('#nc-ok');
      if (ncok) {
        ncok.onclick = () => {
          const id = criarCatDoForm(S, want);
          if (id) {
            S.cat = id;
            S.nova = null;
            draw();
            toast('Categoria criada');
          }
        };
        $('#nc-x').onclick = () => {
          S.nova = null;
          draw();
        };
        ['nc-nome', 'nc-gn', 'nc-sub'].forEach(i => {
          const e = $('#' + i);
          if (e) e.oninput = () => lerNova(S);
        });
        const g = $('#nc-g');
        if (g)
          g.onchange = () => {
            lerNova(S);
            draw();
          };
      }
      if ($('#rc-h'))
        rcBind(
          'rc',
          S.rc,
          () => {
            capture();
            draw();
          },
          () => num(S.val)
        );
      const seg = $('#seg');
      if (seg)
        seg.onclick = e => {
          const b = e.target.closest('button');
          if (!b) return;
          capture();
          S.tipo = b.dataset.t;
          if (!editing && !S.ftocou && (S.tipo === 'in' || S.tipo === 'out')) S.forma = formaPadrao(S.tipo) || (S.forma.startsWith('c:') && S.tipo === 'in' ? 'a:' + a0 : S.forma);
          draw();
        };
      ['f-forma', 'f-de', 'f-modo'].forEach(i => {
        const e = $('#' + i);
        if (e)
          e.onchange = () => {
            capture();
            if (i === 'f-forma') S.ftocou = true;
            if (i === 'f-modo' && S.modo === 'parts' && S.parts.length < 2)
              S.parts = [
                { cat: S.cat, valor: S.val },
                { cat: 'outros', valor: '' }
              ];
            draw();
          };
      });
      const fdesv = $('#f-desv');
      if (fdesv)
        fdesv.onclick = () => {
          capture();
          S.desvinc = true;
          draw();
        };
      const fpad = $('#f-pad');
      if (fpad)
        fpad.onclick = () => {
          capture();
          db.prefs.contaPad = { ...(db.prefs.contaPad || {}), [S.tipo === 'in' ? 'in' : 'out']: S.forma };
          save();
          toast(`Padrão para ${S.tipo === 'in' ? 'receitas' : 'despesas'} definido`);
          draw();
        };
      const fct = $('#f-ct');
      if (fct)
        fct.onchange = () => {
          capture();
          S.contrato = fct.value;
          const ct = (db.mei.contratos || []).find(x => x.id === fct.value);
          if (ct) {
            if (!String(S.val).trim() || !(num(S.val) > 0)) S.val = br(ct.valor);
            if (!S.desc.trim()) S.desc = ct.desc;
            S.cat = ctTipo(ct) === 'in' ? (ct.item && (db.mei.itens || []).some(i => i.id === ct.item) ? meiItemCat(ct.item) : 'mei_rec') : ct.cat || 'mei_desp';
          }
          draw();
        };
      const dsc = $('#f-desc');
      if (dsc)
        dsc.oninput = e => {
          const c = sugere(e.target.value),
            cat = CATS.find(x => x.id === c);
          if (cat && cat.tipo === want && !(card && card.corp && meiOn())) $('#f-cat').value = c;
        };
      ['f-val', 'f-data', 'f-nr', 'f-minha'].forEach(i => {
        const e = $('#' + i);
        if (e) e.oninput = prev;
      });
      ['f-venc', 'f-data', 'f-lanc'].forEach(i => {
        const e = $('#' + i),
          h = $('#f-dh');
        if (e && h)
          e.addEventListener('input', () => {
            capture();
            /* o pagamento acompanha o lançamento até você mudar a data de pagamento à mão */
            if (i === 'f-data') S.dauto = !S.data || S.data === S.lanc;
            if (i === 'f-lanc' && S.dauto && $('#f-data')) $('#f-data').value = S.data = S.lanc;
            h.textContent = dicaDatas();
          });
      });
      const pg = $('#f-pago');
      if (pg)
        pg.onchange = () => {
          capture();
          if (S.pago && (!S.data || S.dauto)) S.data = S.lanc || TODAY;
          draw();
        };
      const nn = $('#f-n');
      if (nn) nn.onchange = prev;
      const pc = $('#f-portador');
      document.querySelectorAll('[id^=pt-v]').forEach(e => (e.oninput = prev));
      const add = $('#pt-add');
      if (add)
        add.onclick = () => {
          capture();
          S.parts.push({ cat: 'outros', valor: '' });
          draw();
        };
      document.querySelectorAll('[data-pdel]').forEach(
        b =>
          (b.onclick = () => {
            capture();
            if (S.parts.length > 2) S.parts.splice(+b.dataset.pdel, 1);
            draw();
          })
      );
      const af = $('#an-file');
      if (af)
        af.onchange = e =>
          lerAnexo(e.target.files[0], a => {
            capture();
            S.anexo = a;
            draw();
          });
      const av = $('#an-ver');
      if (av) av.onclick = () => anexoSheet(S.anexo);
      const ad = $('#an-del');
      if (ad)
        ad.onclick = () => {
          capture();
          S.anexo = null;
          draw();
        };
      prev();
      const del = $('#f-del');
      if (del)
        del.onclick = () => {
          if (cp && pagoAlguma(cp)) return toast('Compra com parcelas já pagas não pode ser excluída');
          const snap = snapDb();
          db.tx = db.tx.filter(x => !t || x.id !== t.id);
          db.compras = db.compras.filter(x => !cp || x.id !== cp.id);
          save();
          closeSheet();
          render();
          toastUndo('Lançamento excluído', snap);
        };
      $('#f-ok').onclick = save1;
      const ct = $('#calc-t');
      if (ct)
        ct.onclick = () => {
          capture();
          S.calc = !S.calc;
          draw();
        };
      const cpad = $('#calc-pad');
      if (cpad)
        cpad.onclick = e => {
          const b = e.target.closest('button[data-k]');
          if (!b) return;
          const inp = $('#f-val'),
            k = b.dataset.k;
          if (k === 'C') inp.value = '';
          else if (k === '⌫') inp.value = inp.value.slice(0, -1);
          else if (k === '=') {
            const v = num(inp.value);
            if (isNaN(v)) return toast('Conta inválida');
            inp.value = String(v).replace('.', ',');
          } else inp.value += k;
          prev();
        };
      if (o.quick && !editing && !draw.done) {
        const v = $('#f-val');
        if (v) v.focus();
      }
      draw.done = true;
    };
    function prev() {
      capture();
      const v = num(S.val);
      const el = $('#prev');
      if (el) {
        const c = cardOf(S.forma.slice(2)),
          n = +S.n || 1;
        if (!c || !(v > 0))
          el.innerHTML = '<span class="muted">Informe o valor para ver em qual fatura a compra cai.</span>';
        else {
          const key = faturaFor(S.data || TODAY, c),
            st = cardStats(c),
            base = cp && cp.cartao === c.id ? cp.total : 0,
            disp = st.disp + base - v;
          el.innerHTML = `<b>${n}x de ${brl(v / n)}</b><br>1ª parcela na fatura de <b>${mesAno(key)}</b> · vence ${fmtD(vencDe(key, c))}${n > 1 ? `<br>Última parcela em ${mesAno(keyAdd(key, n - 1))}` : ''}<br><span class="${disp < 0 ? 'neg' : ''}">Limite disponível após a compra: <b>${brl(disp)}</b>${disp < 0 ? ' (acima do limite)' : ''}</span>`;
          el.innerHTML += cartImpacto(c, v, n, S.data || TODAY, cp && cp.cartao === c.id ? cp.id : null);
        }
      }
      const rp = $('#rprev');
      if (rp)
        rp.innerHTML =
          v > 0 && S.nr >= 2
            ? (() => {
                const m = String(S.minha || '').trim() ? num(S.minha) : v / S.nr,
                  ok = !isNaN(m) && m >= 0 && m <= v;
                return ok
                  ? `Sua parte: <b>${brl(m)}</b> · a receber dos outros: <b>${brl(v - m)}</b>`
                  : '<span class="neg">Sua parte precisa estar entre 0 e o valor total.</span>';
              })()
            : '';
      const pd = $('#pt-diff');
      if (pd) {
        const tot = S.parts.reduce((s, p) => s + (num(p.valor) || 0), 0),
          dif = Math.round((v - tot) * 100) / 100;
        pd.innerHTML =
          Math.abs(dif) < 0.01
            ? '<span class="pos">Soma confere com o valor total.</span>'
            : `<span class="neg">${dif > 0 ? 'Faltam' : 'Sobram'} ${brl(Math.abs(dif))} para fechar o valor total.</span>`;
      }
    }
    function save1() {
      capture();
      const v = num(S.val);
      if (S.tipo === 'ini') {
        const ac = accOf(S.forma.slice(2));
        if (!ac || !String(S.val).trim() || isNaN(v)) return toast('Informe o valor do saldo inicial');
        ac.inicial = v;
        save();
        closeSheet();
        render();
        return toast(`Saldo inicial de ${ac.nome} definido`);
      }
      if (!(v > 0)) return toast('Informe um valor');
      /* sem data de pagamento: vira conta a pagar (ou a receber) no vencimento; só mexe no saldo ao confirmar */
      if ((S.tipo === 'out' || S.tipo === 'in') && !S.forma.startsWith('c:') && !S.pago) {
        if (editing) return toast('Marque como pago para salvar as alterações');
        if (!S.desc.trim()) return toast('Informe a descrição');
        if (!S.venc) return toast('Informe o vencimento ou marque como pago');
        if ((S.modo && S.modo !== 'nao' && S.tipo === 'out') || S.rc.parc || S.rc.rep)
          return toast('Para dividir, parcelar ou repetir, marque como pago');
        const vk = S.venc.slice(0, 7),
          tg0 = parseTags(S.tags);
        db.recorr.push({
          id: 'r' + Date.now(),
          nome: S.desc.trim(),
          tipo: S.tipo,
          valor: v,
          dia: +S.venc.slice(8, 10),
          cat: S.cat,
          conta: S.forma.slice(2),
          inicio: vk,
          fim: vk,
          variavel: false,
          ...(S.lanc ? { lanc: S.lanc } : {}),
          ...(tg0.length ? { tags: tg0 } : {}),
          ...(S.quem ? { quem: S.quem } : {})
        });
        const dv = parseISO(S.venc);
        ym = { y: dv.y, m: dv.m };
        save();
        closeSheet();
        render();
        return toast(`${S.tipo === 'in' ? 'Conta a receber' : 'Conta a pagar'} salva para ${fmtD(S.venc)}`);
      }
      const data = S.data || (S.forma.startsWith('c:') ? '' : S.lanc) || TODAY;
      if (S.tipo === 'transf') {
        if (!S.de || !S.para || S.de === S.para) return toast('Escolha duas contas diferentes');
        const g = 'x' + Date.now(),
          A = accOf(S.de),
          B = accOf(S.para),
          d = `${A.nome} → ${B.nome}`;
        db.tx.push(
          { id: 't' + Date.now() + 'a', data, desc: d, valor: -v, cat: 'transf', conta: A.id, transf: g },
          { id: 't' + Date.now() + 'b', data, desc: d, valor: v, cat: 'transf', conta: B.id, transf: g }
        );
      } else {
        if (!S.desc.trim()) return toast('Informe a descrição');
        if (cp && pagoAlguma(cp)) return toast('Compra com parcelas já pagas não pode ser alterada');
        const ex = {};
        const tg = parseTags(S.tags);
        if (tg.length) ex.tags = tg;
        if (S.anexo) ex.anexo = S.anexo;
        if (S.quem) ex.quem = S.quem;
        if (!S.forma.startsWith('c:')) {
          if (S.venc) ex.venc = S.venc;
          if (S.lanc && S.lanc !== data) ex.lanc = S.lanc;
        }
        if (S.share === '1') ex.share = true;
        else if (S.share === '0') ex.share = false;
        if (src && src.reembolsado) ex.reembolsado = true;
        if (src)
          ['emp', 'cliente', 'nf', 'dasMes', 'retg', 'contrato'].forEach(k => {
            if (src[k] !== undefined) ex[k] = src[k];
          });
        if (S.tipo === 'out' && S.modo === 'rachar' && +S.nr >= 2) {
          ex.rachar = +S.nr;
          const mi = String(S.minha || '').trim() ? num(S.minha) : null;
          if (mi != null) {
            if (isNaN(mi) || mi < 0 || mi > v)
              return toast('Sua parte precisa estar entre 0 e o valor total');
            ex.minha = mi;
          }
        }
        if (S.tipo === 'out' && S.modo === 'parts') {
          const ps = S.parts.map(p => ({ cat: p.cat, valor: num(p.valor) || 0 })).filter(p => p.valor > 0),
            tot = ps.reduce((s, p) => s + p.valor, 0);
          if (ps.length < 2 || Math.abs(tot - v) >= 0.01)
            return toast('A soma das categorias precisa ser igual ao valor total');
          ex.parts = ps;
        }
        if (rcAtivo()) {
          const er = rcErro(S.rc);
          if (er) return toast(er);
        }
        const ctV = S.contrato ? (db.mei.contratos || []).find(x => x.id === S.contrato) : null;
        if (ctV && !S.forma.startsWith('c:')) {
          ex.contrato = ctV.id;
          if (ctV.cliente) ex.cliente = ctV.cliente;
          if (ctTipo(ctV) === 'out' && !(t && t.rec)) {
            const rr = (db.recorr || []).find(x => x.origem === 'contrato:' + ctV.id);
            if (rr) {
              ex.rec = rr.id;
              ex.recMes = data.slice(0, 7);
            }
          }
        } else delete ex.contrato;
        const tidNovo = t ? t.id : 't' + Date.now();
        db.mei.cobr.forEach(c => {
          if (t && c.txId === t.id && (!ctV || c.contrato !== ctV.id)) {
            c.status = 'aberta';
            delete c.txId;
          }
        });
        if (ctV && ctTipo(ctV) === 'in' && !S.forma.startsWith('c:')) {
          const cb =
            db.mei.cobr.find(c => c.txId === tidNovo) ||
            db.mei.cobr
              .filter(c => c.contrato === ctV.id && c.status === 'aberta')
              .sort((a, b) => (a.mes === data.slice(0, 7) ? -1 : 0) - (b.mes === data.slice(0, 7) ? -1 : 0) || a.venc.localeCompare(b.venc))[0];
          if (cb) {
            cb.status = 'recebida';
            cb.txId = tidNovo;
          }
        }
        db.tx = db.tx.filter(x => !t || x.id !== t.id);
        db.compras = db.compras.filter(x => !cp || x.id !== cp.id);
        if (S.forma.startsWith('c:')) {
          const c = {
            id: cp ? cp.id : 'p' + Date.now(),
            cartao: S.forma.slice(2),
            data,
            desc: S.desc.trim(),
            total: v,
            n: +S.n || 1,
            cat: S.cat,
            ...ex
          };
          if (S.portador) c.portador = S.portador;
          if (cp && cp.ant && c.n === cp.n) c.ant = cp.ant;
          if (cp && cp.estorno) c.estorno = true;
          db.compras.push(c);
        } else
          pushTx({
            id: t ? t.id : tidNovo,
            data,
            desc: S.desc.trim(),
            valor: S.tipo === 'in' ? v : -v,
            cat: S.cat,
            conta: S.forma.slice(2),
            ...(t
              ? ['conc', 'concDesc', 'concCat', 'comp', 'parc', 'recq'].reduce(
                  (m, k) => (t[k] ? { ...m, [k]: t[k] } : m),
                  {}
                )
              : {}),
            ...(t && t.rec ? { rec: t.rec, recMes: t.recMes } : {}),
            ...(t && t.divida ? { divida: t.divida, recMes: t.recMes } : {}),
            ...ex
          });
      }
      const dd = parseISO(data);
      ym = { y: dd.y, m: dd.m };
      save();
      closeSheet();
      render();
      toast(
        (editing
          ? 'Lançamento atualizado'
          : S.tipo === 'transf'
            ? 'Transferência realizada'
            : 'Lançamento salvo') +
          (rcFut
            ? ` · ${rcFut} parcela${rcFut > 1 ? 's futuras previstas' : ' futura prevista'}`
            : rcAtivo() && S.rc.rep
              ? ' · repete todo mês'
              : '')
      );
    }
    draw();
  }
  function anexoSheet(a) {
    if (!a) return;
    sheet(
      `<h3>Comprovante<button data-act="close">×</button></h3><p class="small muted">${esc(a.nome)}</p>${a.tipo.startsWith('image') ? `<img src="${a.dados}" alt="Comprovante" style="width:100%;border-radius:12px">` : '<div class="empty">Arquivo PDF anexado. Ele fica guardado com o lançamento e pode ser baixado no app instalado.</div>'}<div class="actions"><button class="btn" data-act="close">Fechar</button></div>`
    );
  }
  function antecipSheet(cid) {
    const c = db.compras.find(x => x.id === cid),
      card = c && cardOf(c.cartao);
    if (!card) return;
    const st = cardStats(card),
      ps = parcelasDe(c, card),
      fut = ps.filter(p => !paga(card, p.fat) && p.fat > st.atual);
    if (!fut.length) return toast('Não há parcelas futuras para antecipar');
    const estDesc = k => {
      const sel = fut.slice(-k),
        nom = -sum(sel),
        dsc = sel.reduce((s, p) => s + Cartao.descontoAntecipar(-p.valor, Math.max(1, (parseInt(p.fat) - parseInt(st.atual)) * 12 + (+p.fat.slice(5) - +st.atual.slice(5))), card.juros || 12), 0);
      return nom > 0 ? Math.round((dsc / nom) * 1000) / 10 : 0;
    };
    let tocou = false;
    sheet(`<h3>Antecipar parcelas<button data-act="close">×</button></h3><p class="muted small">${esc(c.desc)} · ${fut.length} parcela(s) futura(s). As parcelas escolhidas passam para a fatura atual (${mesAno(st.atual)}), normalmente com desconto de juros.</p>
    <div class="field"><label>Quantas parcelas antecipar (as últimas)</label><select id="an-k">${Array.from({ length: fut.length }, (_, i) => `<option value="${i + 1}" ${i + 1 === fut.length ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></div>
    <div class="field"><label>Desconto informado pelo banco (%)</label><input id="an-d" inputmode="decimal" value="${String(estDesc(fut.length)).replace('.', ',')}"><div class="small muted">Já preenchido com uma estimativa pelos juros do cartão (${String(card.juros || 12).replace('.', ',')}% a.m.). Use o desconto que o banco informar.</div></div><div class="prevbox" id="an-p"></div><div class="actions"><button class="btn gold" id="an-ok">Antecipar</button></div>`);
    const calc = () => {
      const k = +$('#an-k').value,
        dsc = num($('#an-d').value) || 0,
        sel = fut.slice(-k),
        nom = -sum(sel),
        novo = nom * (1 - dsc / 100);
      $('#an-p').innerHTML =
        `Valor das parcelas: <b>${brl(nom)}</b><br>Com desconto: <b>${brl(novo)}</b> na fatura de ${mesAno(st.atual)}<br><span class="pos">Economia: <b>${brl(nom - novo)}</b></span><br>Libera <b>${brl(nom)}</b> de limite quando a fatura for paga.`;
    };
    $('#an-k').onchange = () => {
      if (!tocou) $('#an-d').value = String(estDesc(+$('#an-k').value)).replace('.', ',');
      calc();
    };
    $('#an-d').oninput = () => {
      tocou = true;
      calc();
    };
    calc();
    $('#an-ok').onclick = () => {
      const k = +$('#an-k').value,
        dsc = Math.max(0, Math.min(90, num($('#an-d').value) || 0));
      c.ant = { de: c.n - k + 1, key: st.atual, desc: dsc, data: TODAY };
      save();
      closeSheet();
      render();
      toast('Parcelas antecipadas para a fatura atual');
    };
  }
  function estornoSheet(cid) {
    const c = db.compras.find(x => x.id === cid);
    if (!c) return;
    sheet(`<h3>Registrar estorno<button data-act="close">×</button></h3><p class="muted small">O valor estornado entra como crédito na fatura atual e libera limite. Ele reduz a despesa da categoria.</p>
    <div class="field"><label>Valor estornado</label><input class="amount" id="es-v" inputmode="decimal" value="${String(c.total).replace('.', ',')}"></div><div class="actions"><button class="btn" id="es-ok">Registrar estorno</button></div>`);
    $('#es-ok').onclick = () => {
      const v = num($('#es-v').value);
      if (!(v > 0)) return toast('Valor inválido');
      db.compras.push({
        id: 'p' + Date.now(),
        cartao: c.cartao,
        data: TODAY,
        desc: 'Estorno — ' + c.desc,
        total: -v,
        n: 1,
        cat: c.cat,
        estorno: true
      });
      save();
      closeSheet();
      render();
      toast('Estorno registrado');
    };
  }
