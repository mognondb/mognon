'use strict';
/* Controle do vilarejo: setores, estoques, passagem do tempo e faltas que viram aventura. */
const Village = ({ el, btn, campo, apagar, data, salvar, remover, uid, render, ir, topo, rota, criarHistoria, ordenados }) => {
  const TAMANHOS = ['Pequena', 'Média', 'Grande'];
  const PERIODOS = { semana: 'uma semana', quinzena: 'uma quinzena', mes: 'um mês', sessao: 'uma sessão' };
  const PLURAL = { semana: ['semana', 'semanas'], quinzena: ['quinzena', 'quinzenas'], mes: ['mês', 'meses'], sessao: ['sessão', 'sessões'] };

  /* [nome, gasta-se (g) ou é ferramenta (f), [pequena, média, grande], onde conseguir] */
  const SETORES = [
    ['Cozinha', 'Ninguém come direito. Começam as brigas por comida.', [
      ['Comida (sacos)', 'g', [4, 10, 25], 'Caça, pesca, troca com vizinhos, um depósito esquecido.'],
      ['Sal', 'g', [1, 2, 4], 'Ferver água do mar, um mercado antigo, comerciantes.'],
      ['Lenha ou gás (cargas)', 'g', [3, 6, 12], 'Cortar na mata, casas abandonadas.'],
      ['Panelas e facas', 'f', [3, 6, 12], 'Cozinhas de casas e restaurantes.']]],
    ['Água', 'Bebem água suja. A doença aparece em poucos dias.', [
      ['Filtros ou cloro', 'g', [1, 2, 4], 'Loja de piscina, estação de tratamento.'],
      ['Galões e baldes', 'f', [6, 15, 30], 'Depósitos, postos, obras.']]],
    ['Enfermaria', 'Ferimento pequeno vira morte.', [
      ['Remédios', 'g', [1, 3, 6], 'Farmácias, hospital da cidade, quem guarda escondido.'],
      ['Ataduras e panos limpos', 'g', [2, 4, 10], 'Postos de saúde, lençóis fervidos.'],
      ['Álcool ou desinfetante', 'g', [1, 2, 4], 'Destilar, mercados, oficinas.'],
      ['Instrumentos', 'f', [1, 2, 4], 'Consultório de dentista, veterinária.']]],
    ['Lavoura', 'A próxima colheita não vem.', [
      ['Sementes', 'g', [1, 2, 5], 'Guardar da colheita, agropecuária, outra comunidade.'],
      ['Adubo', 'g', [2, 4, 10], 'Esterco dos animais, restos, algas.'],
      ['Enxadas e pás', 'f', [4, 10, 25], 'Sítios, lojas de construção.']]],
    ['Armazém de ferramentas', 'Nada se conserta: o que quebra fica quebrado.', [
      ['Pregos e arame', 'g', [2, 4, 8], 'Desmontar construções, ferragens.'],
      ['Óleo e graxa', 'g', [1, 2, 3], 'Carros abandonados, oficinas.'],
      ['Martelos e serrotes', 'f', [3, 6, 12], 'Garagens, obras paradas.']]],
    ['Energia', 'O frio para. O que estava guardado estraga.', [
      ['Diesel (galões)', 'g', [2, 4, 8], 'Postos, barcos encalhados, tratores.'],
      ['Peças do gerador', 'f', [1, 2, 3], 'Outro gerador, oficina náutica.']]],
    ['Defesa', 'O muro fica sem quem o segure.', [
      ['Munição e flechas', 'g', [1, 3, 6], 'Delegacia, caçadores, fazer à mão.'],
      ['Lanças e lâminas', 'f', [6, 16, 40], 'Forjar, casas, lojas de pesca.']]]
  ];
  const IMPREVISTOS = [
    ['Ratos no depósito', 'Comida'], ['Um galão furado vazou a noite toda', 'Diesel'], ['A chuva entrou no armazém e estragou parte', 'Sementes'],
    ['Alguém adoeceu e gastou mais que o previsto', 'Remédios'], ['Sumiu coisa sem explicação', ''], ['Uma ferramenta quebrou no meio do serviço', 'Martelos'],
    ['Uma família de fora pediu ajuda e recebeu', 'Comida'], ['Fogo pequeno, apagado a tempo', 'Lenha']
  ];

  const item = ([nome, tipo, qtd, onde], t) => ({ id: uid(), nome, tipo, qtd: [...qtd], onde, estoque: tipo === 'g' ? qtd[t] * (2 + Math.floor(Math.random() * 6)) : qtd[t] + 1 });   // cada coisa acaba num tempo diferente
  const novaVila = t => ({ nome: '', tamanho: t, pessoas: '', periodo: 'semana', historia: '', passados: 0, diario: [],
    setores: SETORES.map(([nome, parar, itens]) => ({ id: uid(), nome, parar, quem: '', itens: itens.map(i => item(i, t)) })) });

  const preciso = (i, v) => i.tipo === 'l' ? 0 : Math.max(0, +i.qtd[v.tamanho] || 0);
  /* 2 = faltou, 1 = atenção, 0 = bem */
  function nivel(i, v) {
    const n = preciso(i, v);
    if (!n) return 0;
    if (i.tipo === 'g') return i.estoque <= 0 ? 2 : i.estoque < n * 2 ? 1 : 0;
    return i.estoque < Math.ceil(n / 2) ? 2 : i.estoque < n ? 1 : 0;
  }
  const nivelSetor = (s, v) => Math.max(0, ...s.itens.map(i => nivel(i, v)));
  const faltas = v => v.setores.flatMap(s => s.itens.map(i => ({ s, i, n: nivel(i, v) }))).filter(x => x.n).sort((a, b) => b.n - a.n);
  function dura(i, v) {
    const n = preciso(i, v);
    if (i.tipo === 'l') return 'há de sobra';
    if (!n) return 'não se usa';
    if (i.tipo === 'f') return i.estoque < n ? `faltam ${n - i.estoque}` : `precisa de ${n}`;
    const k = Math.floor(i.estoque / n), [um, varios] = PLURAL[v.periodo];
    return i.estoque <= 0 ? 'acabou' : !k ? `não chega a 1 ${um}` : `dá para ${k} ${k === 1 ? um : varios}`;
  }

  function nova(t) {
    const id = uid(); data.vilas[id] = novaVila(t); salvar('vilas', id);
    ir({ tela: 'vila', id });
  }

  /* ---------- passagem do tempo ---------- */
  function previa(v) {
    const perdas = [];
    for (const s of v.setores) for (const i of s.itens) {
      if (!preciso(i, v) || i.estoque <= 0) continue;
      /* o que se gasta sai sempre; ferramenta tem 1 chance em 3 de perder uma */
      const q = i.tipo === 'g' ? Math.min(i.estoque, preciso(i, v)) : (Math.random() < 1 / 3 ? 1 : 0);
      if (q) perdas.push({ id: i.id, nome: i.nome, setor: s.nome, q });
    }
    const [texto, alvo] = IMPREVISTOS[Math.floor(Math.random() * IMPREVISTOS.length)];
    const todos = v.setores.flatMap(s => s.itens).filter(i => i.estoque > 0);
    const vitima = todos.find(i => alvo && i.nome.startsWith(alvo)) || todos[Math.floor(Math.random() * todos.length)];
    return { perdas, imprevisto: vitima && { texto, id: vitima.id, nome: vitima.nome }, usar: false };
  }
  function passar(v, p) {
    const itens = v.setores.flatMap(s => s.itens);
    const antes = Object.fromEntries(itens.map(i => [i.id, i.estoque]));
    for (const x of p.perdas) { const i = itens.find(k => k.id === x.id); if (i) i.estoque = Math.max(0, i.estoque - x.q); }
    const imp = p.usar && p.imprevisto;
    if (imp) { const i = itens.find(k => k.id === imp.id); if (i) i.estoque = Math.max(0, i.estoque - 1); }
    v.passados++;
    const acabou = itens.filter(i => antes[i.id] > 0 && i.estoque <= 0).map(i => i.nome);
    v.diario.unshift({ n: v.passados, texto: [acabou.length && `Acabou: ${acabou.join(', ')}.`, imp && `${imp.texto} (−1 ${imp.nome}).`].filter(Boolean).join(' ') || 'Sem novidades.' });
    v.diario.length = Math.min(v.diario.length, 40);
    v.anterior = antes;
  }
  function desfazer(v) {
    for (const i of v.setores.flatMap(s => s.itens)) if (i.id in v.anterior) i.estoque = v.anterior[i.id];
    delete v.anterior; v.diario.shift(); v.passados--;
  }

  /* ---------- falta que vira aventura ---------- */
  function virarAventura(v, s, i) {
    const titulo = `Buscar: ${i.nome}`;
    const oque = `${s.nome}: ${i.estoque <= 0 ? 'não há mais' : 'resta pouco de'} ${i.nome.toLowerCase()}. ${s.parar || ''}${s.quem ? ` Quem cuida: ${s.quem}.` : ''}`.trim();
    const h = data.historias[v.historia];
    if (!h) return criarHistoria('oneshot', { titulo, frase: oque, jogo: s.parar || '', notas: i.onde ? `Onde conseguir: ${i.onde}` : '' });
    h.cenas.push({ id: uid(), titulo, tipo: 'Comunidade', capitulo: '', oque, podem: i.onde || '', sentidos: '', depois: s.parar || '', jogada: false });
    salvar('historias', v.historia);
    ir({ tela: 'historia', id: v.historia, aba: 'cenas' });
  }
  const linhaFalta = (v, { s, i, n }) => el('li', { className: n === 2 ? 'falta' : 'pouco' },
    el('span', {}, el('b', { textContent: i.nome }), ` · ${s.nome} · ${dura(i, v)}`, i.onde ? el('small', { textContent: i.onde }) : null),
    btn(v.historia ? 'Virar cena' : 'Virar one-shot', () => virarAventura(v, s, i)));

  /* ---------- telas ---------- */
  const card = ([id, v]) => {
    const f = faltas(v), graves = f.filter(x => x.n === 2).length;
    return el('button', { type: 'button', className: 'st-card', onclick: () => ir({ tela: 'vila', id }) },
      el('b', { textContent: v.nome || 'Vilarejo sem nome' }),
      el('span', { textContent: graves ? `${graves} em falta` : f.length ? `${f.length} no limite` : 'Tudo abastecido' }),
      el('small', { textContent: `${TAMANHOS[v.tamanho]} · ${v.passados} ${PLURAL[v.periodo][v.passados === 1 ? 0 : 1]} de jogo` }));
  };

  function select(rotulo, opcoes, atual, mudar) {
    const i = el('select', {}, opcoes.map(([k, n]) => el('option', { value: k, textContent: n, selected: String(k) === String(atual) })));
    i.onchange = () => mudar(i.value);
    return el('label', { className: 'st-field' }, el('span', { textContent: rotulo }), i);
  }
  const numero = (valor, rotulo, mudar) => {
    const i = el('input', { type: 'number', min: 0, step: 1, value: valor, className: 'vl-num', ariaLabel: rotulo, inputMode: 'numeric' });
    i.onchange = () => mudar(Math.max(0, Math.round(+i.value || 0)));
    return i;
  };

  function linhaItem(v, s, i, mudou) {
    const r = rota();
    const set = n => { i.estoque = Math.max(0, n); mudou(); };
    const ajuste = el('details', { className: 'vl-adjust', open: r.ajuste === i.id });
    ajuste.ontoggle = () => { if (ajuste.open) r.ajuste = i.id; else if (r.ajuste === i.id) r.ajuste = null; };
    ajuste.append(el('summary', { textContent: 'ajustar' }),
      campo('Nome', i, 'nome', () => salvar('vilas', r.id), { curto: true }),
      select('Como se gasta', [['g', 'Consumido a cada período'], ['f', 'Ferramenta: quebra às vezes'], ['l', 'O lugar dá de sobra: não se gasta']], i.tipo, x => { i.tipo = x; mudou(); }),
      el('div', { className: 'vl-sizes' }, TAMANHOS.map((n, k) => el('label', { className: 'st-field' }, el('span', { textContent: n }), numero(i.qtd[k], `${n}: quantidade`, x => { i.qtd[k] = x; mudou(); })))),
      campo('Onde conseguir', i, 'onde', () => salvar('vilas', r.id)),
      el('div', {}, apagar('item', () => { s.itens.splice(s.itens.indexOf(i), 1); mudou(); })));
    return el('div', { className: 'vl-item n' + nivel(i, v) },
      el('div', { className: 'vl-line' },
        el('b', { textContent: i.nome || 'Item novo' }),
        el('span', { className: 'vl-dura', textContent: dura(i, v) }),
        el('span', { className: 'vl-stock' },
          btn('−', () => set(i.estoque - 1)), numero(i.estoque, `Estoque de ${i.nome}`, set), btn('+', () => set(i.estoque + 1)))),
      ajuste);
  }

  function pagina() {
    const r = rota(), v = data.vilas[r.id];
    if (!v) return null;
    const s = () => salvar('vilas', r.id);
    const mudou = () => { r.previa = null; s(); render(); };
    r.abertos ||= {};
    const nome = el('input', { className: 'st-title', value: v.nome, placeholder: 'Nome do vilarejo', maxLength: 80, ariaLabel: 'Nome do vilarejo' });
    nome.oninput = () => { v.nome = nome.value; s(); };

    const config = el('div', { className: 'st-block' }, el('div', { className: 'st-two' },
      select('Tamanho', TAMANHOS.map((n, k) => [k, n]), v.tamanho, x => { v.tamanho = +x; mudou(); }),
      campo('Quantas pessoas', v, 'pessoas', s, { curto: true }),
      select('O tempo passa em', Object.keys(PERIODOS).map(k => [k, PLURAL[k][1]]), v.periodo, x => { v.periodo = x; mudou(); }),
      select('Campanha ligada', [['', 'Nenhuma'], ...ordenados('historias').map(([k, h]) => [k, h.titulo || 'Sem título'])], v.historia, x => { v.historia = x; mudou(); })));

    const p = r.previa;
    let tempo;
    if (p) {
      const usar = el('input', { type: 'checkbox', checked: p.usar });
      usar.onchange = () => { p.usar = usar.checked; };
      tempo = el('div', { className: 'st-block vl-preview' }, el('h3', { textContent: `Se passar ${PERIODOS[v.periodo]}` }),
        el('ul', {}, p.perdas.map(x => el('li', { textContent: `${x.nome}: −${x.q}` }))),
        p.imprevisto ? el('label', { className: 'st-check' }, usar, `Incluir imprevisto: ${p.imprevisto.texto} (−1 ${p.imprevisto.nome})`) : null,
        el('div', { className: 'st-row' }, btn('Confirmar', () => { passar(v, p); mudou(); }, 'on'), btn('Cancelar', () => { r.previa = null; render(); })));
    } else {
      tempo = el('div', { className: 'st-row' }, btn(`⏳ Passar ${PERIODOS[v.periodo]}`, () => { r.previa = previa(v); render(); }, 'on vl-go'),
        v.anterior ? btn('Desfazer o último', () => { desfazer(v); mudou(); }, 'ghost') : null,
        el('span', { className: 'hint', textContent: `${v.passados} já ${v.passados === 1 ? 'passou' : 'passaram'}` }));
    }

    const f = faltas(v);
    const alerta = el('div', { className: 'st-block' }, el('h3', { textContent: 'Ganchos de aventura' }),
      f.length ? el('ul', { className: 'vl-alerts' }, f.map(x => linhaFalta(v, x))) : el('p', { className: 'hint', textContent: 'Nada falta por enquanto. Quando algo acabar, aparece aqui.' }));

    const setores = el('div', { className: 'st-list' }, v.setores.map(setor => {
      const n = nivelSetor(setor, v);
      const d = el('details', { open: !!r.abertos[setor.id] },
        el('summary', {}, el('span', { className: 'vl-dot n' + n }), el('b', { textContent: setor.nome || 'Setor novo' }),
          el('small', { textContent: ['funcionando', 'no limite', 'em falta'][n] })));
      d.ontoggle = () => { r.abertos[setor.id] = d.open; };
      d.append(el('div', { className: 'st-inner' },
        setor.itens.map(i => linhaItem(v, setor, i, mudou)),
        el('div', {}, btn('+ Item', () => { const novo = item(['Item novo', 'g', [1, 2, 4], ''], v.tamanho); setor.itens.push(novo); r.ajuste = novo.id; mudou(); })),
        el('div', { className: 'st-two' }, campo('Nome do setor', setor, 'nome', s, { curto: true }), campo('Quem cuida', setor, 'quem', s, { curto: true })),
        campo('Se parar de funcionar', setor, 'parar', s),
        el('div', {}, apagar('setor', () => { v.setores.splice(v.setores.indexOf(setor), 1); mudou(); }))));
      return d;
    }));

    return [topo(el('span', { className: 'st-kind', textContent: 'Vilarejo' })),
      el('div', { className: 'st-page' }, nome, config, tempo, alerta, el('h2', { textContent: 'Setores' }), setores,
        el('div', {}, btn('+ Setor', () => { const novo = { id: uid(), nome: 'Setor novo', parar: '', quem: '', itens: [] }; v.setores.push(novo); r.abertos[novo.id] = true; mudou(); })),
        v.diario.length ? el('div', { className: 'st-block' }, el('h3', { textContent: 'O que já passou' }),
          el('ul', { className: 'vl-log' }, v.diario.slice(0, 10).map(x => el('li', { textContent: `${PLURAL[v.periodo][0]} ${x.n}: ${x.texto}` })))) : null,
        el('div', { className: 'st-row spread' }, el('span'), apagar('este vilarejo', () => { remover('vilas', r.id); ir({ tela: 'inicio' }); })))];
  }

  /* faltas do vilarejo ligado à história, para a página da mesa */
  function naMesa(historia) {
    const achado = Object.entries(data.vilas).find(([, v]) => historia && v.historia === historia);
    if (!achado) return null;
    const [id, v] = achado, f = faltas(v).slice(0, 5);
    return el('div', {}, el('h4', { textContent: `No vilarejo ${v.nome}` }),
      f.length ? f.map(({ i, s }) => el('p', { textContent: `${i.nome} (${s.nome}): ${dura(i, v)}` })) : el('p', { textContent: 'Tudo abastecido.' }),
      btn('Abrir o vilarejo', () => ir({ tela: 'vila', id })));
  }

  return { pagina, nova, card, naMesa, TAMANHOS };
};
