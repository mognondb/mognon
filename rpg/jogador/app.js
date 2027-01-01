"use strict";
const D = window.DADOS;
const CHAVE = "oqueresta.personagem.v1";
const VAZIO = () => ({ passo: 0, nome: "", idade: "", jogador: "", forte: "", oficio: "", esp: "", marca: "", apego: "",
  objetivo: "", peso: "", peso_nota: {}, hab: "", eq: [], pessoal: "", pessoalPorque: "", mochila: [], achados: ["", "", "", ""], comida: 0, agua: 0 });

let P = VAZIO();
try { P = Object.assign(VAZIO(), JSON.parse(localStorage.getItem(CHAVE)) || {}); } catch (e) {}
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(P)); } catch (e) {} };

function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  n.append(...filhos.flat().filter(f => f != null && f !== false));
  return n;
}
const tela = document.getElementById("tela");
const oficio = () => D.oficios.find(o => o.n === P.oficio);
const pesoDe = () => D.pesos.find(p => p.n === P.peso);
const ATR = [["Corpo", "Correr, lutar, carregar, resistir"], ["Cabeça", "Perceber, consertar, tratar, lembrar"], ["Coração", "Convencer, mentir, liderar, aguentar o horror"]];
const todasHab = () => [...D.oficios.flatMap(o => o.hab), ...D.gerais.flatMap(g => g.hab)];
/* personagem salvo numa versão anterior das regras: o que deixou de existir volta a ficar em branco */
delete P.pesos;
if (P.oficio && !oficio()) { P.oficio = ""; P.esp = ""; P.eq = []; }
if (P.peso && !pesoDe()) P.peso = "";
if (P.hab && !todasHab().some(h => h[0] === P.hab)) P.hab = "";
if (P.esp && !(oficio() && oficio().esp.some(e => e[0] === P.esp))) P.esp = "";

/* redesenha sem perder a posição da rolagem */
function mudar(fn) { fn(); salvar(); const y = tela.scrollTop; desenhar(); tela.scrollTop = y; }
/* campos de texto: salva sem redesenhar, para não fechar o teclado */
function campo(rotulo, chave, extra = {}, multi = false, obj = P) {
  const i = el(multi ? "textarea" : "input", Object.assign({ autocomplete: "off" }, extra));
  i.value = obj[chave] || "";
  i.addEventListener("input", () => { obj[chave] = i.value; salvar(); rodape(); });
  return el("label", { class: "campo" }, rotulo, i);
}
const titulo = (t, s) => [el("h1", {}, t), el("p", { class: "sub" }, s)];
const regra = itens => el("details", { class: "regra", open: "" }, el("summary", {}, "A regra"),
  el("ul", {}, itens.map(t => el("li", {}, t))));
const opcao = (sel, acao, nome, ...linhas) => el("button", { type: "button", class: "op", "aria-pressed": String(sel), onclick: acao },
  el("b", {}, nome), linhas.map(l => el("span", {}, l)));
function ideias(chave, lista) {
  return el("div", { class: "chips" }, lista.map(t => el("button", { type: "button", "aria-pressed": String(P[chave] === t),
    onclick: () => mudar(() => { P[chave] = t; }) }, t)));
}
/* ideias do ofício escolhido primeiro, depois as de qualquer um */
function ideiasCom(chave, propria, gerais) {
  const o = oficio();
  return [o && [el("h2", {}, "Ideias de " + o.n), ideias(chave, o[propria])],
    el("h2", {}, "Ideias gerais"), ideias(chave, gerais)];
}

const PASSOS = [
  { nome: "Começo",
    falta: () => P.nome.trim() ? "" : "Dê um nome ao personagem.",
    tela: () => [
      titulo("Quem é você?", "Um morador da Comuna, 38 anos depois do colapso."),
      regra(["O mundo acabou há 38 anos. A vila sobrevive na ilha, atrás de um muro.",
        "Vocês saem em expedições atrás do que falta. É perigoso, e morrer é fácil.",
        "Criar o personagem leva uns cinco minutos. Tudo fica salvo neste aparelho."]),
      campo("Nome do personagem", "nome", { maxlength: 40 }),
      campo("Idade", "idade", { inputmode: "numeric", maxlength: 3 }),
      campo("Seu nome (quem joga)", "jogador", { maxlength: 40 })] },

  { nome: "Atributos",
    falta: () => P.forte ? "" : "Toque no seu atributo forte.",
    tela: () => [
      titulo("Atributos", "Toque no que você faz melhor. Ele fica com 2, os outros com 1."),
      regra(["O atributo é quantos dados você pega ao rolar (d6). Vale o maior.",
        "6: consegue. 4 ou 5: consegue, mas paga um preço. 1 a 3: dá errado.",
        "Ofício, vantagem, ajuda e esforço somam dados. Máximo de 4."]),
      el("h2", {}, "Escolha um"),
      el("div", { class: "atributos" }, ATR.map(([a, d]) => el("button", { type: "button", class: "op", "aria-pressed": String(P.forte === a),
        onclick: () => mudar(() => { P.forte = a; }) }, el("b", {}, a), el("span", { class: "num" }, P.forte === a ? "2" : "1"), el("small", {}, d))))] },

  { nome: "Ofício",
    falta: () => !P.oficio ? "Escolha seu ofício." : !P.esp ? "Escolha a especialização." : "",
    tela: () => [
      titulo("Ofício", "O trabalho que você faz todo dia na vila."),
      regra(["+1 dado no que tiver a ver com o trabalho. O que é do dia a dia sai sem rolar.",
        "A especialização permite fazer o que os outros não sabem."]),
      el("h2", {}, "Área"),
      el("div", { class: "grade" }, D.oficios.map(o => opcao(P.oficio === o.n, () => mudar(() => {
        if (P.oficio === o.n) return;
        const antigo = oficio();
        if (antigo && antigo.hab.some(h => h[0] === P.hab)) P.hab = "";
        P.oficio = o.n; P.esp = ""; P.eq = [];
      }), o.n, o.d))),
      oficio() && [el("h2", { id: "esp" }, "Especialização"),
        el("div", { class: "lista" }, oficio().esp.map(([n, d]) => opcao(P.esp === n, () => mudar(() => { P.esp = n; }), n, d)))]] },

  { nome: "Marca",
    falta: () => P.marca.trim() ? "" : "Escreva ou escolha uma Marca.",
    tela: () => [
      titulo("Marca", "Algo que a vida te ensinou."),
      regra(["Quando a Marca ajuda na ação, você ganha +1 dado (no lugar do ofício, não somam).",
        "Pergunte-se: o que você aprendeu do jeito difícil?"]),
      campo("Sua Marca", "marca", { maxlength: 120, placeholder: "Escreva com suas palavras" }, true),
      ideiasCom("marca", "marcas", D.marcas)] },

  { nome: "Apego",
    falta: () => P.apego.trim() ? "" : "Escreva ou escolha um Apego.",
    tela: () => [
      titulo("Apego", "Alguém ou algo que te faz voltar."),
      regra(["Uma vez por sessão, diga por que o Apego importa naquele momento e role os dados de novo.",
        "Vale o segundo resultado, mesmo que seja pior."]),
      campo("Seu Apego", "apego", { maxlength: 120, placeholder: "Por quem você continua?" }, true),
      el("h2", {}, "Ou toque numa ideia"), ideias("apego", D.apegos)] },

  { nome: "Objetivo",
    falta: () => P.objetivo.trim() ? "" : "Escreva ou escolha um objetivo.",
    tela: () => [
      titulo("Objetivo", "Algo seu, concreto e difícil de conseguir."),
      regra(["Pode ser achar quem sumiu, levantar uma obra, acertar uma conta. Pede várias expedições.",
        "Não tem passos marcados: o caminho é construído nas mesas.",
        "Em cada assembleia o Narrador diz em segredo onde há algo sobre o seu objetivo. Dispute o destino.",
        "Quando ele anda de verdade, você marca 1 de Vivência."]),
      campo("Seu objetivo", "objetivo", { maxlength: 140, placeholder: "Escreva ou toque numa ideia" }, true),
      ideiasCom("objetivo", "objetivos", D.objetivos)] },

  { nome: "Peso",
    falta: () => pesoDe() ? "" : "Escolha um Peso.",
    tela: () => [
      titulo("Peso", "Algo sem o qual você não passa."),
      regra(["Um Peso só. O objeto de que você precisa tem 3 usos.",
        "No primeiro 1 da sessão, em qualquer dado seu, risque 1 uso.",
        "Com usos, o Peso não atrapalha. Sem nenhum, ele cobra até você repor.",
        "Para repor: fique com um achado em bom estado (ele não vira estoque) ou consiga numa troca.",
        "Cada Peso dá uma habilidade."]),
      el("div", { class: "lista" }, D.pesos.map(p => opcao(P.peso === p.n, () => mudar(() => { P.peso = p.n; }), p.n, p.d,
        [el("em", {}, "Precisa de: "), p.obj], [el("em", {}, "Sem: "), p.sem], [el("em", {}, p.hab + " (1x por sessão): "), p.tx]))),
      pesoDe() && campo("Detalhe (opcional)", P.peso, { maxlength: 100 }, false, P.peso_nota)] },

  { nome: "Habilidade",
    falta: () => P.hab ? "" : "Escolha uma habilidade.",
    tela: () => {
      const grupos = [{ n: "Do seu ofício: " + P.oficio, hab: oficio() ? oficio().hab : [] }, ...D.gerais];
      return [
        titulo("Habilidade", "Um truque só seu."),
        regra(["Você começa com uma, e pode chegar a quatro ao longo da campanha.",
          "“Sempre” vale o tempo todo. A outra parte se usa uma vez por sessão.",
          "A habilidade do Peso já é sua e não conta aqui."]),
        grupos.map((g, i) => el("details", { class: "grupo", open: i === 0 || g.hab.some(h => h[0] === P.hab) ? "" : false },
          el("summary", {}, g.n),
          el("div", { class: "lista" }, g.hab.map(([n, s, u]) => opcao(P.hab === n, () => mudar(() => { P.hab = n; }), n,
            [el("em", {}, "Sempre: "), s], [el("em", {}, "1x por sessão: "), u])))))];
    } },

  { nome: "Equipamento",
    falta: () => P.eq.length < 2 ? "Escolha " + (2 - P.eq.length) + (P.eq.length ? " equipamento." : " equipamentos.") : !P.pessoal.trim() ? "Diga qual é o seu item pessoal." : "",
    tela: () => [
      titulo("Equipamento", "O que vai com você para fora do muro."),
      regra(["Todo equipamento dá +1 dado quando é o certo para a ação.",
        "Num 4-5 ou numa falha, você pode quebrá-lo ou largá-lo no lugar do preço.",
        "A bolsa da expedição leva até 3 coisas, cada uma com sua vantagem. A mesma bolsa tem mais 4 espaços livres para os achados. O que se gasta se repõe na vila.",
        "Item pessoal: 1x por sessão, conte algo sobre ele e apague 1 de Abalo, ou ganhe +1 dado num teste de nervo. Perdê-lo marca 1 de Abalo."]),
      el("h2", {}, (P.oficio === "Defesa" ? "Duas armas " : "Dois do seu ofício "), el("span", { class: "contagem" }, P.eq.length + " de 2")),
      el("div", { class: "lista" }, (oficio() ? oficio().eq : []).map(([n, v]) => opcao(P.eq.includes(n), () => mudar(() => {
        if (P.eq.includes(n)) P.eq = P.eq.filter(x => x !== n);
        else P.eq = [...P.eq, n].slice(-2);
      }), n, v))),
      el("h2", {}, "Item pessoal"),
      campo("O que é", "pessoal", { maxlength: 60, placeholder: "Uma foto, um anel, uma lata" }),
      campo("Por que você guarda (opcional)", "pessoalPorque", { maxlength: 140 }, true),
      el("h2", {}, "Bolsa da expedição ", el("span", { class: "contagem" }, P.mochila.length + " de 3")),
      el("div", { class: "lista" }, D.mochila.map(([n, v]) => {
        const sel = P.mochila.includes(n);
        const b = opcao(sel, () => mudar(() => { P.mochila = sel ? P.mochila.filter(x => x !== n) : [...P.mochila, n]; }), n, v);
        b.disabled = !sel && P.mochila.length >= 3;
        return b;
      }))] },

  { nome: "Ficha",
    falta: () => "",
    tela: telaFicha }
];

function resumo() {
  const hab = todasHab().find(h => h[0] === P.hab);
  const eq = oficio() ? oficio().eq.filter(e => P.eq.includes(e[0])) : [];
  const peso = pesoDe(), nota = peso ? (P.peso_nota[peso.n] || "").trim() : "";
  return [
    [1, "Atributos", ATR.map(([a]) => a + " " + (P.forte === a ? 2 : 1)).join(" · ")],
    [2, "Ofício", P.oficio + (P.esp ? " · " + P.esp : "")],
    [3, "Marca", P.marca],
    [4, "Apego", P.apego],
    [5, "Objetivo", P.objetivo],
    [6, "Peso", peso ? peso.n + (nota ? " (" + nota + ")" : "") + ". Precisa de " + peso.obj + " (usos: ☐ ☐ ☐). Sem: " + peso.sem +
      ".\n" + peso.hab + " (1x por sessão): " + peso.tx : ""],
    [7, "Habilidade", hab ? hab[0] + ". Sempre: " + hab[1] + " 1x por sessão: " + hab[2] : ""],
    [8, "Equipamento", eq.map(e => e[0] + " (" + e[1] + ")").join("\n")],
    [8, "Item pessoal", P.pessoal + (P.pessoalPorque.trim() ? " — " + P.pessoalPorque : "")],
    [8, "Bolsa da expedição", D.mochila.filter(m => P.mochila.includes(m[0])).map(m => m[0] + " (" + m[1].replace(/\.$/, "") + ")").join("\n") || "Nada ainda"]
  ];
}
function textoFicha() {
  const topo = "A PRIMAVERA — " + P.nome.toUpperCase() + (P.idade ? ", " + P.idade + " anos" : "") + (P.jogador ? "\nJogador: " + P.jogador : "");
  return topo + "\n\n" + resumo().map(([, r, v]) => r.toUpperCase() + "\n" + (v || "—")).join("\n\n");
}
const incompletos = () => PASSOS.slice(0, -1).map((p, i) => p.falta() ? i : -1).filter(i => i >= 0);

/* comida e água da viagem: tocar no quadrinho marca até ali; tocar no último marcado risca */
function provisao(nome, chave, total, grupo, nota) {
  const ha = Math.max(0, Math.min(total, P[chave] | 0));
  return el("div", { class: "provisao" },
    el("h3", {}, nome, el("small", {}, ha + " · " + nota)),
    el("div", { class: "quadros" }, Array.from({ length: total }, (_, k) => el("button", { type: "button",
      class: grupo && k % grupo === grupo - 1 && k < total - 1 ? "fim" : "", "aria-pressed": String(k < ha),
      "aria-label": nome + " " + (k + 1) + " de " + total,
      onclick: () => mudar(() => { P[chave] = ha === k + 1 ? k : k + 1; }) }))));
}
const achados = () => [
  el("h2", {}, "Na bolsa: achados"),
  [0, 1, 2, 3].map(i => campo("Achado " + (i + 1), i, { maxlength: 60 }, false, P.achados))];
const estrada = () => [
  el("h2", {}, "Na estrada"),
  provisao("Comida", "comida", 10, 0, "porções"),
  provisao("Água", "agua", 9, 3, "3 = 1 cantil"),
  el("p", { class: "sub" }, "Uma Fogueira por trecho: risque 1 de cada. Sem, marque 1 de Fome ou de Sede. Com 3 de Sede não se segue adiante.")];

function telaFicha() {
  const faltam = incompletos();
  const aviso = el("p", { class: "aviso", role: "status" });
  const caixa = el("textarea", { id: "texto", readonly: "", hidden: "" });
  const mostrar = () => { caixa.hidden = false; caixa.value = textoFicha(); caixa.focus(); caixa.select(); aviso.textContent = "Selecione o texto abaixo e copie."; };
  async function copiar() {
    try { await navigator.clipboard.writeText(textoFicha()); aviso.textContent = "Ficha copiada. Cole na conversa com o mestre."; }
    catch (e) { mostrar(); }
  }
  async function enviar() {
    if (navigator.share) {
      try { await navigator.share({ title: "Ficha de " + P.nome, text: textoFicha() }); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    copiar();
  }
  let certeza = false;
  const zerar = el("button", { type: "button", onclick: () => {
    if (!certeza) { certeza = true; zerar.textContent = "Toque de novo para apagar tudo"; return; }
    P = VAZIO(); salvar(); desenhar();
  } }, "Criar outro personagem");

  return [
    titulo(faltam.length ? "Quase lá" : "Ficha pronta", faltam.length ? "Toque no que falta para completar." : "Envie ao mestre. Toque num bloco para mudar."),
    regra(["Vivência: +1 por voltar vivo, +1 por fazer diferença, +1 se o objetivo andou. Com 3, habilidade nova.",
      "Ferimento leve: −1 quando atrapalha. O segundo vira grave. O segundo grave mata.",
      "Antes de rolar, diga o que quer e como. Risco mortal é avisado antes."]),
    el("div", { class: "ficha" },
      el("div", { class: "nome" }, el("b", {}, P.nome || "Sem nome"), [P.idade && P.idade + " anos", P.jogador && "jogado por " + P.jogador].filter(Boolean).join(" · ")),
      resumo().map(([i, r, v]) => el("button", { type: "button", class: "bloco", onclick: () => ir(i) },
        el("h3", {}, r, el("small", {}, faltam.includes(i) ? "falta preencher" : "mudar")),
        el("p", { style: "white-space:pre-line" }, v || "—")))),
    estrada(),
    achados(),
    el("div", { class: "acoes" },
      el("button", { type: "button", class: "forte", disabled: faltam.length ? "" : false, onclick: enviar }, "Enviar ao mestre"),
      el("button", { type: "button", disabled: faltam.length ? "" : false, onclick: copiar }, "Copiar ficha"),
      zerar),
    aviso, caixa];
}

const voltar = document.getElementById("voltar");
const seguir = document.getElementById("seguir");
function rodape() {
  const falta = PASSOS[P.passo].falta();
  const fim = P.passo === PASSOS.length - 1;
  document.getElementById("falta").textContent = falta;
  seguir.disabled = !!falta;
  seguir.hidden = fim;
  seguir.textContent = P.passo === 0 ? "Começar" : P.passo === PASSOS.length - 2 ? "Ver ficha" : "Continuar";
  voltar.disabled = P.passo === 0;
}
function desenhar() {
  P.passo = Math.max(0, Math.min(PASSOS.length - 1, P.passo | 0));
  const fechada = tela.querySelector(".regra:not([open])") && tela.dataset.passo === String(P.passo);
  tela.dataset.passo = P.passo;
  tela.replaceChildren(...[PASSOS[P.passo].tela()].flat(3).filter(Boolean));
  if (fechada) tela.querySelector(".regra").open = false;
  document.getElementById("contador").textContent = PASSOS[P.passo].nome + " · " + (P.passo + 1) + "/" + PASSOS.length;
  const primeiro = incompletos()[0];
  const liberado = i => i <= P.passo || primeiro === undefined || i <= primeiro;
  document.getElementById("progresso").replaceChildren(...PASSOS.map((p, i) => el("button", { type: "button",
    class: i === P.passo ? "aqui" : i < P.passo ? "feito" : "", "aria-label": p.nome, disabled: liberado(i) ? false : "", onclick: () => ir(i) })));
  rodape();
}
function ir(i) { P.passo = i; salvar(); desenhar(); tela.scrollTop = 0; }
voltar.addEventListener("click", () => ir(P.passo - 1));
seguir.addEventListener("click", () => { if (!PASSOS[P.passo].falta()) ir(P.passo + 1); });
desenhar();
