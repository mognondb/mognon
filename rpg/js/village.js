'use strict';
/* Controle do vilarejo: recursos com quantidade, dias que passam e faltas que viram aventura. */
const Village = ({ el, btn, campo, apagar, data, salvar, remover, uid, render, ir, topo, rota, criarHistoria, ordenados }) => {
  const TAMANHOS = ['Pequena', 'Média', 'Grande'];
  /* todo dia: [nome, unidade, entra por dia, quem traz, há, sai por dia (P, M, G), sem ele] */
  const DIARIOS = [
    ['Comida', 'refeições', 12, 'Nei (pesca) e Zilá (horta)', 90, [12, 20, 70], 'Fome; brigas pela panela.'],
    ['Água potável', 'litros', 60, 'Tainá (carrega e ferve)', 240, [36, 60, 210], 'Bebe-se do riacho sem ferver; doença.'],
    ['Lenha', 'feixes', 2, 'Valdir', 12, [2, 3, 8], 'Nada se cozinha nem se ferve.'],
    ['Óleo de peixe', 'noites de luz', 0.3, 'Seu Arno', 9, [1, 1, 3], 'Noite cega; a vigia não vê.']];
  /* quando se usa: [grupo, nome, P, M, G, de onde vem, sem ele] */
  const USOS = [
    ['Comer', 'Sal (kg)', 8, 14, 30, 'Ferver água da lagoa: 1 kg gasta 3 feixes.', 'O peixe que sobra estraga.'],
    ['Comer', 'Anzóis', 5, 10, 20, 'Casas antigas, osso, arame.', 'A pesca cai pela metade.'],
    ['Comer', 'Sementes (canteiros)', 2, 4, 10, 'Guardar da colheita, trocar.', 'Não há próxima colheita.'],
    ['Curar', 'Erva de ferida (doses)', 4, 8, 20, 'Colher no morro; 3 doses tratam uma infecção.', 'A ferida apodrece.'],
    ['Curar', 'Chá de dor (doses)', 10, 20, 40, 'Colher e secar.', 'O ferido não descansa.'],
    ['Curar', 'Panos limpos', 8, 14, 30, 'Casas antigas; fervidos, voltam.', 'O ferimento piora.'],
    ['Curar', 'Aguardente (doses)', 3, 5, 12, 'Destilar, trocar.', 'Limpar corte vira risco.'],
    ['Consertar', 'Pregos', 20, 40, 80, 'Desmontar construções.', 'O que quebra fica aberto.'],
    ['Consertar', 'Arame e corda (m)', 10, 20, 40, 'Cercas velhas, fibra trançada.', 'O buraco no muro continua.'],
    ['Defender e sair', 'Cartuchos', 6, 11, 20, 'Gavetas e armários; alguns falham.', 'Só resta a lança.'],
    ['Defender e sair', 'Flechas', 6, 9, 20, 'Fazer à mão, recuperar.', 'Caçar e defender fica perigoso.'],
    ['Defender e sair', 'Tochas', 6, 12, 25, 'Pano, resina e óleo.', 'Não se anda à noite.']];
  const GRUPOS = ['Comer', 'Curar', 'Consertar', 'Defender e sair'];

  const recursos = t => [
    ...DIARIOS.map(([nome, unid, entra, quem, ha, sai, sem]) => {
      /* os números de entrada são os da Comuna (média); nos outros tamanhos, acompanham o gasto */
      const k = sai[t] / sai[1];
      return { id: uid(), grupo: 'Todo dia', diario: true, nome, unid, quem, sem, sai: sai[t], entra: Math.round(entra * k * 10) / 10, ha: Math.round(ha * k), fora: false, de: '' };
    }),
    ...USOS.map(([grupo, nome, p, m, gr, de, sem]) => ({ id: uid(), grupo, diario: false, nome, ha: [p, m, gr][t], cheio: [p, m, gr][t], de, sem, quem: '' }))];
  const novaVila = t => ({ nome: '', tamanho: t, pessoas: '', historia: '', dias: 0, diario: [], recursos: recursos(t) });

  const entraDe = r => r.fora ? 0 : +r.entra || 0;
  const diasQueDura = r => { const perde = (+r.sai || 0) - entraDe(r); return perde > 0 ? Math.floor(r.ha / perde) : Infinity; };
  /* 2 = acabou, 1 = no limite, 0 = bem */
  const nivel = r => r.ha < 1 ? 2 : (r.diario ? diasQueDura(r) <= 5 : r.ha <= (r.cheio || 0) / 3) ? 1 : 0;
  const nivelGrupo = lista => Math.max(0, ...lista.map(nivel));
  const faltas = v => (v.recursos || []).map(r => ({ r, n: nivel(r) })).filter(x => x.n).sort((a, b) => b.n - a.n);
  function dura(r) {
    if (r.ha < 1) return 'acabou';
    if (!r.diario) return nivel(r) ? 'no fim' : `há ${Math.floor(r.ha)}`;
    const d = diasQueDura(r);
    return d === Infinity ? 'se mantém' : `dura ${d} ${d === 1 ? 'dia' : 'dias'}`;
  }

  function nova(t) {
    const id = uid(); data.vilas[id] = novaVila(t); salvar('vilas', id);
    ir({ tela: 'vila', id });
  }

  /* ---------- passagem dos dias ---------- */
  function passar(v, n) {
    const antes = Object.fromEntries(v.recursos.map(r => [r.id, r.ha]));
    for (const r of v.recursos) if (r.diario) r.ha = Math.max(0, Math.round((r.ha + n * (entraDe(r) - (+r.sai || 0))) * 10) / 10);
    v.dias += n;
    const acabou = v.recursos.filter(r => antes[r.id] >= 1 && r.ha < 1).map(r => r.nome);
    v.diario.unshift({ n, dia: v.dias, texto: acabou.length ? `Acabou: ${acabou.join(', ')}.` : 'Sem novidades.' });
    v.diario.length = Math.min(v.diario.length, 40);
    v.anterior = antes;
  }
  function desfazer(v) {
    for (const r of v.recursos) if (r.id in v.anterior) r.ha = v.anterior[r.id];
    delete v.anterior; const x = v.diario.shift(); if (x) v.dias -= x.n;
  }

  /* ---------- falta que vira aventura ---------- */
  function virarAventura(v, r) {
    const titulo = `Buscar: ${r.nome}`;
    const oque = `${r.ha < 1 ? 'Não há mais' : 'Resta pouco de'} ${r.nome.toLowerCase()}. ${r.sem || ''}${r.quem ? ` Quem cuida: ${r.quem}.` : ''}`.trim();
    const h = data.historias[v.historia];
    if (!h) return criarHistoria('oneshot', { titulo, frase: oque, jogo: r.sem || '', notas: r.de ? `De onde vem: ${r.de}` : '' });
    h.cenas.push({ id: uid(), titulo, tipo: 'Comunidade', capitulo: '', oque, podem: r.de || '', sentidos: '', depois: r.sem || '', jogada: false });
    salvar('historias', v.historia);
    ir({ tela: 'historia', id: v.historia, aba: 'cenas' });
  }
  const linhaFalta = (v, { r, n }) => el('li', { className: n === 2 ? 'falta' : 'pouco' },
    el('span', {}, el('b', { textContent: r.nome }), ` · ${dura(r)}`, el('small', { textContent: r.sem })),
    btn(v.historia ? 'Virar cena' : 'Virar one-shot', () => virarAventura(v, r)));

  /* ---------- telas ---------- */
  const card = ([id, v]) => {
    const f = faltas(v), graves = f.filter(x => x.n === 2).length;
    return el('button', { type: 'button', className: 'st-card', onclick: () => ir({ tela: 'vila', id }) },
      el('b', { textContent: v.nome || 'Vilarejo sem nome' }),
      el('span', { textContent: graves ? `${graves} em falta` : f.length ? `${f.length} no limite` : 'Tudo abastecido' }),
      el('small', { textContent: `${TAMANHOS[v.tamanho]} · dia ${v.dias || 0}` }));
  };

  function select(rotulo, opcoes, atual, mudar) {
    const i = el('select', {}, opcoes.map(([k, n]) => el('option', { value: k, textContent: n, selected: String(k) === String(atual) })));
    i.onchange = () => mudar(i.value);
    return el('label', { className: 'st-field' }, el('span', { textContent: rotulo }), i);
  }
  const numero = (valor, rotulo, mudar) => {
    const i = el('input', { type: 'number', min: 0, step: 'any', value: valor, className: 'vl-num', ariaLabel: rotulo, inputMode: 'decimal' });
    i.onchange = () => mudar(Math.max(0, +i.value || 0));
    return i;
  };
  const campoNum = (nome, obj, chave, mudou) => el('label', { className: 'st-field' }, el('span', { textContent: nome }), numero(obj[chave], nome, x => { obj[chave] = x; mudou(); }));

  function linhaRecurso(v, x, mudou) {
    const r = rota(), s = () => salvar('vilas', r.id);
    const set = n => { x.ha = Math.max(0, n); mudou(); };
    const ajuste = el('details', { className: 'vl-adjust', open: r.ajuste === x.id });
    ajuste.ontoggle = () => { if (ajuste.open) r.ajuste = x.id; else if (r.ajuste === x.id) r.ajuste = null; };
    const fora = el('input', { type: 'checkbox', checked: !!x.fora });
    fora.onchange = () => { x.fora = fora.checked; mudou(); };
    ajuste.append(el('summary', { textContent: x.diario ? 'quem traz e quanto' : 'ajustar' }),
      campo('Nome', x, 'nome', s, { curto: true }),
      x.diario ? el('div', { className: 'vl-sizes' }, campoNum('Entra por dia', x, 'entra', mudou), campoNum('Sai por dia', x, 'sai', mudou)) : campoNum('Estoque comum', x, 'cheio', mudou),
      campo(x.diario ? 'Quem traz' : 'Quem cuida', x, 'quem', s, { curto: true }),
      x.diario ? el('label', { className: 'st-check' }, fora, 'Quem traz está fora, ferido ou morto: nada entra') : campo('De onde vem', x, 'de', s),
      campo('Sem ele', x, 'sem', s),
      el('div', {}, apagar('recurso', () => { v.recursos.splice(v.recursos.indexOf(x), 1); mudou(); })));
    return el('div', { className: 'vl-item n' + nivel(x) },
      el('div', { className: 'vl-line' },
        el('b', { textContent: x.nome || 'Recurso novo' }),
        el('span', { className: 'vl-dura', textContent: x.diario ? `${dura(x)} · +${entraDe(x)} −${x.sai} por dia` : dura(x) }),
        el('span', { className: 'vl-stock' },
          btn('−', () => set(x.ha - 1)), numero(x.ha, `Há de ${x.nome}`, set), btn('+', () => set(x.ha + 1)))),
      ajuste);
  }

  function pagina() {
    const r = rota(), v = data.vilas[r.id];
    if (!v) return null;
    const s = () => salvar('vilas', r.id);
    const mudou = () => { s(); render(); };
    /* vilarejo feito no modelo antigo (setores): guarda o antigo e começa a lista nova */
    if (!v.recursos) { v.antigo = v.setores || []; delete v.setores; delete v.anterior; v.recursos = recursos(v.tamanho); v.dias = 0; v.diario = []; s(); }
    r.abertos ||= { 'Todo dia': true };
    r.passar ||= 1;
    const nome = el('input', { className: 'st-title', value: v.nome, placeholder: 'Nome do vilarejo', maxLength: 80, ariaLabel: 'Nome do vilarejo' });
    nome.oninput = () => { v.nome = nome.value; s(); };

    const config = el('div', { className: 'st-block' }, el('div', { className: 'st-two' },
      select('Tamanho', TAMANHOS.map((n, k) => [k, n]), v.tamanho, x => { v.tamanho = +x; mudou(); }),
      campo('Quantas pessoas', v, 'pessoas', s, { curto: true }),
      select('Campanha ligada', [['', 'Nenhuma'], ...ordenados('historias').map(([k, h]) => [k, h.titulo || 'Sem título'])], v.historia, x => { v.historia = x; mudou(); })));

    const tempo = el('div', { className: 'st-row' },
      el('span', { textContent: 'Passaram' }), numero(r.passar, 'Quantos dias passaram', x => { r.passar = Math.max(1, Math.round(x)); render(); }), el('span', { textContent: r.passar === 1 ? 'dia' : 'dias' }),
      btn('⏳ Passar', () => { passar(v, r.passar); mudou(); }, 'on vl-go'),
      v.anterior ? btn('Desfazer', () => { desfazer(v); mudou(); }, 'ghost') : null,
      el('span', { className: 'hint', textContent: `Dia ${v.dias} da campanha` }));

    const f = faltas(v);
    const alerta = el('div', { className: 'st-block' }, el('h3', { textContent: 'Ganchos de aventura' }),
      f.length ? el('ul', { className: 'vl-alerts' }, f.map(x => linhaFalta(v, x))) : el('p', { className: 'hint', textContent: 'Nada falta por enquanto. Quando algo estiver acabando, aparece aqui.' }));

    const grupos = el('div', { className: 'st-list' }, ['Todo dia', ...GRUPOS].map(g => {
      const lista = v.recursos.filter(x => x.grupo === g), n = nivelGrupo(lista);
      const d = el('details', { open: !!r.abertos[g] },
        el('summary', {}, el('span', { className: 'vl-dot n' + n }), el('b', { textContent: g }), el('small', { textContent: ['abastecido', 'no limite', 'em falta'][n] })));
      d.ontoggle = () => { r.abertos[g] = d.open; };
      d.append(el('div', { className: 'st-inner' }, lista.map(x => linhaRecurso(v, x, mudou)),
        el('div', {}, btn('+ Recurso', () => {
          const x = { id: uid(), grupo: g, diario: g === 'Todo dia', nome: 'Recurso novo', ha: 0, cheio: 6, sai: 0, entra: 0, fora: false, quem: '', de: '', sem: '', unid: '' };
          v.recursos.push(x); r.ajuste = x.id; mudou();
        }))));
      return d;
    }));

    return [topo(el('span', { className: 'st-kind', textContent: 'Vilarejo' })),
      el('div', { className: 'st-page' }, nome, config, tempo, alerta, el('h2', { textContent: 'Recursos' }), grupos,
        v.diario.length ? el('div', { className: 'st-block' }, el('h3', { textContent: 'O que já passou' }),
          el('ul', { className: 'vl-log' }, v.diario.slice(0, 10).map(x => el('li', { textContent: `Dia ${x.dia}: ${x.texto}` })))) : null,
        el('div', { className: 'st-row spread' }, el('span'), apagar('este vilarejo', () => { remover('vilas', r.id); ir({ tela: 'inicio' }); })))];
  }

  /* faltas do vilarejo ligado à história, para a página da mesa */
  function naMesa(historia) {
    const achado = Object.entries(data.vilas).find(([, v]) => historia && v.historia === historia);
    if (!achado) return null;
    const [id, v] = achado, f = faltas(v).slice(0, 5);
    return el('div', {}, el('h4', { textContent: `No vilarejo ${v.nome}` }),
      f.length ? f.map(({ r }) => el('p', { textContent: `${r.nome}: ${dura(r)}` })) : el('p', { textContent: 'Tudo abastecido.' }),
      btn('Abrir o vilarejo', () => ir({ tela: 'vila', id })));
  }

  return { pagina, nova, card, naMesa, TAMANHOS };
};
