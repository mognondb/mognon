  /* ---------- Regras de categoria (o que o app aprendeu, editável) ---------- */
  MORE.push([
    56,
    'goto',
    'data-to="regras"',
    'sliders',
    'Regras de categoria',
    'Veja e corrija o que o app aprendeu'
  ]);
  SUBS.regras = () => {
    db.regras = db.regras || {};
    const ks = Object.keys(db.regras)
      .filter(k => k[0] !== '!')
      .sort();
    const all = CATS.map(c => [c.id, c.nome]);
    return `<h3 style="margin-bottom:6px">Regras de categoria</h3><p class="small muted" style="margin:0 0 10px">Quando você muda a categoria de uma linha na importação, o app lembra do fornecedor. Aqui você corrige, trava ou apaga essas regras. Regras travadas valem sempre; as demais podem ser superadas pelo histórico (valor parecido).</p>
  <div class="card">${
    ks
      .map(
        k => `<div class="rg"><div class="rg-k"><b>${esc(k)}</b></div><select class="rg-sel" data-k="${esc(k)}">${opts(all, db.regras[k])}</select>
    <label class="chk"><input type="checkbox" class="rg-lock" data-k="${esc(k)}" ${db.regras['!' + k] ? 'checked' : ''}> Sempre usar</label><button class="btn sm danger" data-act="rgdel" data-k="${esc(k)}">Apagar</button></div>`
      )
      .join('') ||
    '<div class="empty">Ainda não há regras. Ao importar um extrato e trocar a categoria de uma linha, ela aparece aqui.</div>'
  }</div>`;
  };
  ACT.rgdel = (b, d) => {
    delete db.regras[d.k];
    delete db.regras['!' + d.k];
    save();
    toast('Regra apagada');
  };
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.classList.contains('rg-sel')) {
      db.regras[t.dataset.k] = t.value;
      save();
      toast('Regra atualizada');
    } else if (t.classList.contains('rg-lock')) {
      if (t.checked) db.regras['!' + t.dataset.k] = 1;
      else delete db.regras['!' + t.dataset.k];
      save();
    }
  });
  SUBS.cats = () => {
    const lista = LIB.filter(c => c.tipo === catSeg),
      custom = db.cats.filter(c => c.tipo === catSeg && !LIB.some(x => x.id === c.id)),
      grupos = [...new Set(lista.map(c => c.g || (catSeg === 'in' ? 'Receitas' : 'Principais')))];
    const linha = c => {
      const on = db.cats.some(x => x.id === c.id),
        cur = db.cats.find(x => x.id === c.id) || c,
        n = on ? catUsos(c.id) : 0;
      return `<div class="catrow"><label class="chk" style="flex:1;margin:0"><input type="checkbox" ${on ? 'checked' : ''} ${ESSENCIAIS.includes(c.id) ? 'disabled' : ''} data-act="cattoggle" data-id="${c.id}">${catIc(cur, 26)}<span style="margin-left:8px">${esc(cur.nome)}</span>${n ? ` <span class="small muted">· ${n}</span>` : ''}</label>${on ? `<button class="btn sm ghost" data-act="catedit" data-id="${c.id}">Editar</button>` : ''}</div>`;
    };
    return `<h3 style="margin-bottom:6px">Categorias</h3><p class="small muted">Marque as categorias que fazem sentido para você. Não achou a sua? Crie uma.</p>
    ${segv(
      catSeg,
      [
        ['out', 'Despesas'],
        ['in', 'Receitas']
      ],
      'catseg'
    )}
    <div class="card"><div class="actions" style="margin:0 0 6px"><button class="btn" data-act="catnew" data-t="${catSeg}">+ Criar minha categoria</button></div>
      ${custom.length ? `<div class="small muted" style="margin:10px 0 2px">Criadas por você</div>${custom.map(c => `<div class="catrow"><span style="flex:1;display:flex;align-items:center;gap:8px">${catIc(c, 26)}${esc(c.nome)}${catUsos(c.id) ? ` <span class="small muted">· ${catUsos(c.id)}</span>` : ''}</span><button class="btn sm ghost" data-act="catedit" data-id="${c.id}">Editar</button></div>`).join('')}` : ''}</div>
    ${grupos
      .map(
        g =>
          `<div class="card"><h3 style="font-size:1rem;margin-bottom:4px">${g}</h3>${lista
            .filter(c => (c.g || (catSeg === 'in' ? 'Receitas' : 'Principais')) === g)
            .map(linha)
            .join('')}</div>`
      )
      .join('')}`;
  };
  MORE.push([55, 'goto', 'data-to="cats"', 'sliders', 'Categorias', 'Escolha e edite suas categorias']);

  /* Orçamento (grupos expansíveis) */
  const grupoAberto = (g, total) => {
    const m = db.prefs.orcAberto || {};
    return g in m ? !!m[g] : total <= 5;
  };
  const orcMarca = (g, aberto) => {
    document.querySelectorAll('.orcg').forEach(el => {
      const h = el.querySelector('.orcg-h');
      if (h && h.dataset.g === g) {
        el.classList.toggle('open', aberto);
        h.setAttribute('aria-expanded', aberto);
      }
    });
  };
  ACT.orcgrp = (b, d) => {
    db.prefs.orcAberto = db.prefs.orcAberto || {};
    const aberto = !grupoAberto(d.g, catsAtivas('out').length);
    db.prefs.orcAberto[d.g] = aberto;
    save();
    orcMarca(d.g, aberto);
    skipRender = true;
  };
  ACT.orcall = (b, d) => {
    db.prefs.orcAberto = {};
    gruposOut().forEach(g => {
      db.prefs.orcAberto[g] = d.v === '1';
      orcMarca(g, d.v === '1');
    });
    save();
    skipRender = true;
  };
