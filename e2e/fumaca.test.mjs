// Teste de fumaça: abre cada aba, cada item de "Mais" e os detalhes (drill-down) e falha se houver erro de JavaScript
// ou violação da política de segurança de conteúdo (CSP). Usa dados de exemplo, sem API.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const URL = 'http://localhost:8080/app/index.html';
let b;
test.before(async () => { b = await chromium.launch(); });
test.after(async () => { await b.close(); });

test('todas as telas e detalhes abrem sem erro', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push('js: ' + e.message));
  p.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) erros.push('csp: ' + m.text().slice(0, 160)); });
  await p.goto(URL);
  await p.waitForTimeout(1200);
  const tabs = await p.locator('#tabs button').count();
  assert.ok(tabs >= 5);
  // cada aba principal
  for (let i = 0; i < tabs; i++) { await p.locator('#tabs button').nth(i).click(); await p.waitForTimeout(250); }
  // exemplo do MEI para exercitar as telas da empresa
  await p.locator('#tabs button').last().click();
  const destinos = await p.locator('[data-to]').evaluateAll(l => [...new Set(l.map(x => x.dataset.to))]);
  assert.ok(destinos.length >= 15, 'Mais deve listar os itens: ' + destinos.length);
  const fechar = async () => { await p.evaluate(() => { const x = document.querySelector('#sheet [data-act=close]'); if (x) x.click(); }); await p.waitForTimeout(120); };
  let detalhes = 0;
  for (const to of destinos) {
    await p.locator('#tabs button').last().click(); await p.waitForTimeout(150);
    await p.evaluate(t => document.querySelector(`[data-to=${t}]`) && document.querySelector(`[data-to=${t}]`).click(), to);
    await p.waitForTimeout(350);
    if (to === 'mei') { await p.evaluate(() => { const x = document.querySelector('[data-act=meiexemplo]'); if (x) x.click(); }); await p.waitForTimeout(400); }
    // abre o primeiro detalhe de cada tipo de linha clicável que não altera dados
    const acts = await p.evaluate(() => [...new Set([...document.querySelectorAll('#view [data-act]')].map(x => x.dataset.act))].filter(a => /det$|^sddia$|^irc$|^meiclitx$|^casacat$/.test(a)));
    for (const a of acts) {
      const ok = await p.evaluate(a => { const e = document.querySelector(`#view [data-act=${a}]`); if (!e) return false; e.click(); return true; }, a);
      if (ok) { detalhes++; await p.waitForTimeout(250); await fechar(); }
    }
  }
  assert.ok(detalhes >= 2, 'deveria abrir ao menos 2 detalhes: ' + detalhes);
  assert.deepEqual(erros, []);
});

test('linhas clicáveis são acessíveis por teclado', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  const p = await c.newPage();
  await p.goto(URL); await p.waitForTimeout(1000);
  const sem = await p.evaluate(() => [...document.querySelectorAll('[data-act]')].filter(e => !['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'LABEL'].includes(e.tagName) && e.getAttribute('role') !== 'button').length);
  assert.equal(sem, 0);
});

test('busca global encontra lançamentos e telas; excluir pode ser desfeito', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('[data-act=gsearch]');
  await p.fill('#gs-q', 'mercado'); await p.waitForTimeout(200);
  assert.ok(await p.locator('#gs-r .item').count() > 0, 'deve listar lançamentos');
  await p.fill('#gs-q', 'imposto'); await p.waitForTimeout(200);
  assert.ok(await p.locator('#gs-r [data-act=gsgo]').count() > 0, 'deve listar telas');
  await p.evaluate(() => document.querySelector('#sheet [data-act=close]').click());
  await p.locator('#tabs button').nth(1).click(); await p.waitForTimeout(300);
  const cnt = () => p.locator('#view .item[data-act=edit]').count();
  const n0 = await cnt(); let ok = false;
  for (let i = 0; i < n0 && !ok; i++) {
    await p.locator('#view .item[data-act=edit]').nth(i).click(); await p.waitForTimeout(200);
    const del = p.locator('#f-del, #i-del');
    if (await del.count()) { await del.first().click(); await p.waitForTimeout(250); ok = await p.locator('[data-act=undo]').count() > 0; }
    if (!ok) await p.evaluate(() => { const x = document.querySelector('#sheet [data-act=close]'); if (x) x.click(); });
  }
  assert.ok(ok, 'excluir deve oferecer Desfazer');
  assert.equal(await cnt(), n0 - 1);
  await p.locator('[data-act=undo]').click(); await p.waitForTimeout(250);
  assert.equal(await cnt(), n0);
  assert.deepEqual(erros, []);
});

test('primeiros passos: guia aparece, leva ao destino e pode ser dispensado; orçamento por pessoa aceita limite', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  assert.ok(await p.locator('.guia').count() > 0, 'guia visível');
  await p.locator('[data-act=guiaseg]').click(); await p.waitForTimeout(300);
  assert.match(await p.locator('#view').innerText(), /Segurança/);
  await p.locator('#tabs button').first().click(); await p.waitForTimeout(300);
  await p.locator('[data-act=guiaoff]').click(); await p.waitForTimeout(300);
  assert.equal(await p.locator('.guia').count(), 0);
  await p.locator('#tabs button').nth(3).click(); await p.waitForTimeout(400);
  await p.locator('[data-act=orcpes]').first().click(); await p.waitForTimeout(250);
  await p.fill('#op-v', '1500'); await p.click('#op-ok'); await p.waitForTimeout(300);
  assert.match(await p.locator('#view').innerText(), /de R\$\s*1\.500,00/);
  assert.deepEqual(erros, []);
});

test('despesa com vencimento e sem pagamento vira conta a pagar e só baixa o saldo ao pagar', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.evaluate(() => { const d = document.querySelector('[data-act=demo]'); if (d) d.click(); });
  await p.waitForTimeout(800);
  await p.click('#fab'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=quick][data-tipo=out]').click());
  await p.waitForTimeout(400);
  const rot = await p.evaluate(() => [...document.querySelectorAll('#sheet label')].map(l => l.innerText).join('|'));
  assert.match(rot, /DATA DO LANÇAMENTO/i); assert.match(rot, /VENCIMENTO/i); assert.match(rot, /PAGAMENTO/i);
  const prox = await p.evaluate(() => { const d = new Date(); d.setMonth(d.getMonth() + 1, 10); return d.toISOString().slice(0, 10); });
  await p.fill('#f-val', '350'); await p.fill('#f-desc', 'IPVA do carro');
  // o pagamento acompanha a data do lançamento enquanto não for editado à mão
  await p.fill('#f-lanc', '2026-03-04');
  assert.equal(await p.inputValue('#f-data'), '2026-03-04');
  await p.fill('#f-lanc', new Date().toISOString().slice(0, 10));
  await p.fill('#f-venc', prox);
  await p.uncheck('#f-pago');
  assert.equal(await p.locator('#f-data').count(), 0);
  await p.click('#sheet .btn:not(.ghost):not(.sm)'); await p.waitForTimeout(500);
  const t1 = await p.evaluate(() => document.querySelector('#toast').innerText);
  assert.match(t1, /Conta a pagar salva/);
  // aparece como previsto no mês do vencimento e não vira lançamento real
  await p.evaluate(() => document.querySelectorAll('#tabs button')[1].click()); await p.waitForTimeout(400);
  await p.evaluate(() => { const x = [...document.querySelectorAll('#view button')].find(e => /Previstos/.test(e.innerText)); if (x) x.click(); });
  await p.waitForTimeout(300);
  assert.ok(await p.evaluate(() => [...document.querySelectorAll('#view .item')].some(e => /IPVA do carro/.test(e.innerText) && /Previsto/.test(e.innerText))));
  // ao pagar, grava o pagamento com o vencimento original
  await p.evaluate(() => { const x = [...document.querySelectorAll('#view .item')].find(e => /IPVA/.test(e.innerText)); x.querySelector('button').click(); });
  await p.waitForTimeout(300);
  assert.match(await p.evaluate(() => document.querySelector('#sheet').innerText), /Data do pagamento/i);
  await p.click('#cf-ok'); await p.waitForTimeout(400);
  assert.match(await p.evaluate(() => document.querySelector('#toast').innerText), /Pagamento registrado/);
  assert.deepEqual(erros, []);
  await c.close();
});

test('lançamento ligado a uma recorrência apagada volta a poder repetir todo mês', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#fab'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=quick][data-tipo=out]').click()); await p.waitForTimeout(400);
  await p.fill('#f-val', '90'); await p.fill('#f-desc', 'Seguro do carro');
  await p.click('#sheet .btn:not(.ghost):not(.sm)'); await p.waitForTimeout(500);
  const id = await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4')), t = db.tx.find(x => x.desc === 'Seguro do carro');
    t.rec = 'r-apagada'; t.recMes = t.data.slice(0, 7); localStorage.setItem('cm-financas-proto-v4', JSON.stringify(db)); return t.id;
  });
  await p.reload(); await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelectorAll('#tabs button')[1].click()); await p.waitForTimeout(300);
  await p.evaluate(i => { const x = document.querySelector(`[data-act=edit][data-id="${i}"]`); if (x) x.click(); }, id);
  await p.waitForTimeout(400);
  assert.ok(await p.locator('#rc-rep').count(), 'a opção Repete todo mês deve aparecer');
  assert.deepEqual(erros, []);
  await c.close();
});

test('conta padrão para despesa e receita é escolhida no formulário e vale nos próximos lançamentos', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  const abre = async tipo => {
    await p.click('#fab'); await p.waitForTimeout(300);
    await p.evaluate(t => document.querySelector(`[data-act=quick][data-tipo=${t}]`).click(), tipo);
    await p.waitForTimeout(400);
  };
  await abre('out');
  const contas = await p.locator('#f-forma option').evaluateAll(l => l.map(o => o.value).filter(v => v.startsWith('a:')));
  assert.ok(contas.length >= 2);
  const outra = contas[1];
  await p.selectOption('#f-forma', outra);
  await p.click('#f-pad'); await p.waitForTimeout(200);
  assert.match(await p.evaluate(() => document.querySelector('#sheet').innerText), /Conta padrão para despesas/);
  await p.evaluate(() => document.querySelector('#sheet [data-act=close]').click()); await p.waitForTimeout(200);
  await abre('out');
  assert.equal(await p.inputValue('#f-forma'), outra);
  // receita tem o seu próprio padrão; sem escolha, volta à primeira conta
  await p.evaluate(() => document.querySelector('#seg [data-t=in]').click()); await p.waitForTimeout(200);
  assert.notEqual(await p.inputValue('#f-forma'), '');
  assert.deepEqual(erros, []);
  await c.close();
});

test('previstos mostram o saldo previsto e as contas fixas detectadas, que podem virar recorrentes', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#fab'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=quick][data-tipo=out]').click()); await p.waitForTimeout(400);
  await p.fill('#f-val', '10'); await p.fill('#f-desc', 'Café');
  await p.click('#sheet .btn:not(.ghost):not(.sm)'); await p.waitForTimeout(500);
  // mensalidade lançada à mão nos 4 meses anteriores, sem recorrência cadastrada
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4')), hoje = new Date();
    for (let i = 1; i <= 4; i++) {
      const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 5, 12);
      db.tx.push({ id: 'al' + i, data: d.toISOString().slice(0, 10), desc: 'Clube de remo', valor: -300, cat: 'lazer', conta: db.accounts[0].id });
    }
    localStorage.setItem('cm-financas-proto-v4', JSON.stringify(db));
  });
  await p.reload(); await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelectorAll('#tabs button')[1].click()); await p.waitForTimeout(300);
  await p.evaluate(() => { const x = [...document.querySelectorAll('#view button')].find(e => /Previstos/.test(e.innerText)); if (x) x.click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const x = document.querySelector('[data-act=mnext]'); if (x) x.click(); }); await p.waitForTimeout(300);
  const txt = await p.evaluate(() => document.querySelector('#view').innerText);
  assert.match(txt, /Saldo previsto no fim de/);
  assert.match(txt, /Clube de remo/); assert.match(txt, /Fixa estimada/);
  await p.evaluate(() => document.querySelector('[data-act=fixascad]').click()); await p.waitForTimeout(400);
  const rec = await p.evaluate(() => JSON.parse(localStorage.getItem('cm-financas-proto-v4')).recorr.filter(r => /Clube de remo/.test(r.nome)).length);
  assert.equal(rec, 1);
  const txt2 = await p.evaluate(() => document.querySelector('#view').innerText);
  assert.match(txt2, /Clube de remo/); assert.doesNotMatch(txt2, /Fixa estimada/);
  assert.deepEqual(erros, []);
  await c.close();
});

test('a recorrência mostra a situação dos próximos meses (prevista ou já lançada)', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.evaluate(() => document.querySelectorAll('#tabs button')[3].click()); await p.waitForTimeout(400);
  await p.evaluate(() => { const x = [...document.querySelectorAll('#view button')].find(e => /Agenda/.test(e.innerText)); if (x) x.click(); });
  await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('[data-act=editrec]').click()); await p.waitForTimeout(400);
  const txt = await p.evaluate(() => document.querySelector('#sheet').innerText);
  assert.match(txt, /Próximos meses/); assert.match(txt, /previsto para|Lançado em/);
  assert.deepEqual(erros, []);
  await c.close();
});

test('lançamento antigo marcado por engano como pagamento do mês não esconde a conta dos previstos', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#fab'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=quick][data-tipo=out]').click()); await p.waitForTimeout(400);
  await p.fill('#f-val', '1214'); await p.fill('#f-desc', 'Aluguel casa');
  await p.click('#sheet .btn:not(.ghost):not(.sm)'); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelectorAll('#tabs button')[1].click()); await p.waitForTimeout(300);
  await p.evaluate(() => { const x = [...document.querySelectorAll('#view .item')].find(e => /Aluguel casa/.test(e.innerText)); x.click(); });
  await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#rc-rep').click()); await p.waitForTimeout(200);
  await p.locator('#sheet button', { hasText: /^Salvar$/ }).click(); await p.waitForTimeout(500);
  // lançamento de 3 meses antes, ligado por engano ao mês seguinte da recorrência
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4')), r = db.recorr.find(x => /Aluguel casa/.test(x.nome));
    const h = new Date(), k = new Date(h.getFullYear(), h.getMonth() + 1, 1, 12), antigo = new Date(h.getFullYear(), h.getMonth() - 3, 5, 12);
    db.tx.push({ id: 'estranho', data: antigo.toISOString().slice(0, 10), desc: 'Compra xbox', valor: -45, cat: 'lazer', conta: r.conta, rec: r.id, recMes: k.toISOString().slice(0, 7) });
    localStorage.setItem('cm-financas-proto-v4', JSON.stringify(db));
  });
  await p.reload(); await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelectorAll('#tabs button')[1].click()); await p.waitForTimeout(300);
  await p.evaluate(() => { const x = [...document.querySelectorAll('#view button')].find(e => /Previstos/.test(e.innerText)); if (x) x.click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=mnext]').click()); await p.waitForTimeout(300);
  assert.match(await p.evaluate(() => document.querySelector('#view').innerText), /Aluguel casa/);
  assert.deepEqual(erros, []);
  await c.close();
});

test('lançamento ligado a uma recorrência existente explica o bloqueio e pode ser desvinculado para repetir', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#fab'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=quick][data-tipo=out]').click()); await p.waitForTimeout(400);
  await p.fill('#f-val', '10'); await p.fill('#f-desc', 'Café');
  await p.click('#sheet .btn:not(.ghost):not(.sm)'); await p.waitForTimeout(500);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4')), hoje = new Date().toISOString().slice(0, 10);
    db.recorr.push({ id: 'rseg', nome: 'Seguro velho', tipo: 'out', valor: 140, dia: 5, cat: 'seguros', conta: db.accounts[0].id, inicio: hoje.slice(0, 7), fim: null, variavel: false });
    db.tx.push({ id: 'seg1', data: hoje, desc: 'Seguro do carro', valor: -140, cat: 'seguros', conta: db.accounts[0].id, rec: 'rseg', recMes: hoje.slice(0, 7) });
    localStorage.setItem('cm-financas-proto-v4', JSON.stringify(db));
  });
  await p.reload(); await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelectorAll('#tabs button')[1].click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=edit][data-id=seg1]').click()); await p.waitForTimeout(400);
  assert.equal(await p.locator('#rc-rep').count(), 0);
  assert.match(await p.evaluate(() => document.querySelector('#sheet').innerText), /baixa de uma recorrência/);
  await p.click('#f-desv'); await p.waitForTimeout(300);
  assert.equal(await p.locator('#rc-rep').count(), 1);
  await p.evaluate(() => document.querySelector('#rc-rep').click()); await p.waitForTimeout(200);
  await p.locator('#sheet button', { hasText: /^Salvar$/ }).click(); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4')); const t = db.tx.find(x => x.id === 'seg1'); return { rec: t.rec, recq: t.recq, n: db.recorr.filter(x => /Seguro do carro/.test(x.nome)).length }; });
  assert.equal(r.n, 1); assert.equal(r.recq, 'fixo'); assert.notEqual(r.rec, 'rseg');
  assert.deepEqual(erros, []);
  await c.close();
});

test('busca filtra a lista sem recriar o campo (o foco e o cursor ficam) e os campos não dão zoom no celular', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.evaluate(() => document.querySelectorAll('#tabs button')[1].click()); await p.waitForTimeout(400);
  await p.evaluate(() => { const s = document.querySelector('[data-act=search]'); if (s) s.click(); }); await p.waitForTimeout(200);
  await p.evaluate(() => { window.__q = document.querySelector('#q'); });
  await p.focus('#q');
  await p.keyboard.type('mer', { delay: 40 }); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => document.querySelector('#q') === window.__q), true, 'o campo não deve ser recriado');
  assert.equal(await p.evaluate(() => document.activeElement && document.activeElement.id), 'q');
  assert.equal(await p.inputValue('#q'), 'mer');
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#q')).fontSize), '16px');
  assert.deepEqual(erros, []);
  await c.close();
});

test('checagem de dados acha vínculos quebrados e solta os que podem ser corrigidos', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#fab'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=quick][data-tipo=out]').click()); await p.waitForTimeout(400);
  await p.fill('#f-val', '10'); await p.fill('#f-desc', 'Café');
  await p.click('#sheet .btn:not(.ghost):not(.sm)'); await p.waitForTimeout(500);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4')), hoje = new Date().toISOString().slice(0, 10);
    const rr = { nome: 'Aluguel repetido', tipo: 'out', valor: 1214, dia: 5, cat: 'moradia', conta: db.accounts[0].id, inicio: hoje.slice(0, 7), fim: null, variavel: false };
    db.recorr.push({ id: 'dup1', ...rr }, { id: 'dup2', ...rr });
    db.tx.push({ id: 'orf1', data: hoje, desc: 'Lançamento órfão', valor: -50, cat: 'lazer', conta: db.accounts[0].id, rec: 'nao-existe', recMes: hoje.slice(0, 7) });
    localStorage.setItem('cm-financas-proto-v4', JSON.stringify(db));
  });
  await p.reload(); await p.waitForTimeout(900);
  await p.locator('#tabs button').last().click(); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('[data-to=checagem]').click()); await p.waitForTimeout(400);
  assert.match(await p.evaluate(() => document.body.innerText), /Lançamento órfão/);
  assert.match(await p.evaluate(() => document.body.innerText), /Conta fixa repetida/);
  await p.evaluate(() => document.querySelector('[data-act=checafix]').click()); await p.waitForTimeout(400);
  const t = await p.evaluate(() => JSON.parse(localStorage.getItem('cm-financas-proto-v4')).tx.find(x => x.id === 'orf1'));
  assert.equal(t.rec, undefined); assert.equal(t.recMes, undefined);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('cm-financas-proto-v4')).recorr.filter(r => r.nome === 'Aluguel repetido').length), 1);
  assert.deepEqual(erros, []);
  await c.close();
});

test('apagar orçamento remove todos os limites para refazer do zero', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#fab'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=quick][data-tipo=out]').click()); await p.waitForTimeout(400);
  await p.fill('#f-val', '10'); await p.fill('#f-desc', 'Café');
  await p.click('#sheet .btn:not(.ghost):not(.sm)'); await p.waitForTimeout(500);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4'));
    db.budgets = { mercado: 800, lazer: 200 }; db.prefs.orcPes = { comum: 100 }; db.prefs.orcOff = false;
    localStorage.setItem('cm-financas-proto-v4', JSON.stringify(db));
  });
  await p.reload(); await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelector('[data-act=tab][data-tab=plan]').click()); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('[data-act=orcapagar]').click()); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4')); return { n: Object.keys(db.budgets).length, pes: Object.keys(db.prefs.orcPes || {}).length }; });
  assert.equal(r.n, 0); assert.equal(r.pes, 0);
  assert.match(await p.evaluate(() => document.querySelector('#view').innerText), /Monte seu orçamento/);
  assert.deepEqual(erros, []);
  await c.close();
});

test('no detalhe da categoria, uma conta prevista pode ser aberta e excluída', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#fab'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=quick][data-tipo=out]').click()); await p.waitForTimeout(400);
  await p.fill('#f-val', '10'); await p.fill('#f-desc', 'Café');
  await p.click('#sheet .btn:not(.ghost):not(.sm)'); await p.waitForTimeout(500);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4')), hoje = new Date().toISOString().slice(0, 10);
    db.recorr = db.recorr.filter(r => r.cat !== 'moradia');
    const rr = { nome: 'Aluguel teste', tipo: 'out', valor: 1214, dia: 28, cat: 'moradia', conta: db.accounts[0].id, inicio: hoje.slice(0, 7), fim: null, variavel: false };
    db.recorr.push({ id: 'al1', ...rr }, { id: 'al2', ...rr });
    db.budgets.moradia = 2430;
    localStorage.setItem('cm-financas-proto-v4', JSON.stringify(db));
  });
  await p.reload(); await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelector('[data-act=tab][data-tab=plan]').click()); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('.orc-r[data-id=moradia]').click()); await p.waitForTimeout(500);
  assert.equal(await p.locator('#sheet [data-act=editrec]').count(), 2);
  await p.evaluate(() => document.querySelector('#sheet [data-act=editrec]').click()); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('#r-del').click()); await p.waitForTimeout(500);
  const n = await p.evaluate(() => JSON.parse(localStorage.getItem('cm-financas-proto-v4')).recorr.filter(r => r.nome === 'Aluguel teste').length);
  assert.equal(n, 1);
  assert.deepEqual(erros, []);
  await c.close();
});

test('limite pode valer a partir de um mês (com fim opcional) e os períodos se recortam', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#fab'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=quick][data-tipo=out]').click()); await p.waitForTimeout(400);
  await p.fill('#f-val', '10'); await p.fill('#f-desc', 'Café');
  await p.click('#sheet .btn:not(.ghost):not(.sm)'); await p.waitForTimeout(500);
  await p.evaluate(() => {
    const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4'));
    db.budgets.moradia = 1000; db.prefs.orcOff = false;
    localStorage.setItem('cm-financas-proto-v4', JSON.stringify(db));
  });
  await p.reload(); await p.waitForTimeout(900);
  const abre = async () => {
    await p.evaluate(() => document.querySelector('[data-act=tab][data-tab=plan]').click()); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('.orc-r[data-id=moradia]').click()); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#sheet [data-act=limit]').click()); await p.waitForTimeout(400);
  };
  const ks = await p.evaluate(() => { const d = new Date(), f = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); const n = new Date(d.getFullYear(), d.getMonth() + 1, 1); return [f(d), f(n)]; });
  // 1) a partir do mês que vem, 1500
  await abre();
  await p.evaluate(() => document.querySelector('[data-esc=desde]').click());
  await p.selectOption('#lm-de', ks[1]);
  await p.fill('#lm-v', '1500');
  await p.evaluate(() => document.querySelector('#lm-ok').click()); await p.waitForTimeout(500);
  let vig = await p.evaluate(() => JSON.parse(localStorage.getItem('cm-financas-proto-v4')).prefs.orcx.vig.moradia);
  assert.deepEqual(vig.map(e => [e.de, e.ate, e.v]), [[ks[1], null, 1500]]);
  // o mês atual continua com o padrão (1000)
  await abre();
  assert.equal(await p.inputValue('#lm-v'), '1000');
  // 2) só neste mês, 900: convive com o período futuro
  await p.evaluate(() => document.querySelector('[data-esc=mes]').click());
  await p.fill('#lm-v', '900');
  await p.evaluate(() => document.querySelector('#lm-ok').click()); await p.waitForTimeout(500);
  vig = await p.evaluate(() => JSON.parse(localStorage.getItem('cm-financas-proto-v4')).prefs.orcx.vig.moradia);
  assert.deepEqual(vig.map(e => [e.de, e.ate, e.v]), [[ks[0], ks[0], 900], [ks[1], null, 1500]]);
  // 3) com fim: de mês que vem até o mesmo mês recorta o período aberto
  await abre();
  await p.evaluate(() => document.querySelector('[data-esc=desde]').click());
  await p.selectOption('#lm-de', ks[1]); await p.selectOption('#lm-ate', ks[1]);
  await p.fill('#lm-v', '1200');
  await p.evaluate(() => document.querySelector('#lm-ok').click()); await p.waitForTimeout(500);
  vig = await p.evaluate(() => JSON.parse(localStorage.getItem('cm-financas-proto-v4')).prefs.orcx.vig.moradia);
  assert.deepEqual(vig.map(e => [e.de, e.ate, e.v]).filter(x => x[0] >= ks[1]), [[ks[1], ks[1], 1200]].concat(vig.length > 2 ? [[vig[2].de, null, 1500]] : []));
  assert.deepEqual(erros, []);
  await c.close();
});

test('limite "fixas + variável": o total acompanha as contas fixas e parcelas do mês', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  await c.addInitScript(() => localStorage.setItem('cm-financas-plano', 'pro'));
  const p = await c.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL); await p.waitForTimeout(1000);
  await p.click('#fab'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-act=quick][data-tipo=out]').click()); await p.waitForTimeout(400);
  await p.fill('#f-val', '10'); await p.fill('#f-desc', 'Café');
  await p.click('#sheet .btn:not(.ghost):not(.sm)'); await p.waitForTimeout(500);
  const semear = extra => p.evaluate(extra => {
    const db = JSON.parse(localStorage.getItem('cm-financas-proto-v4')), hoje = new Date().toISOString().slice(0, 10);
    if (!db.recorr.some(r => r.id === 'fx1')) {
      db.recorr = db.recorr.filter(r => r.cat !== 'moradia');
      db.recorr.push({ id: 'fx1', nome: 'Aluguel fx', tipo: 'out', valor: 1214, dia: 28, cat: 'moradia', conta: db.accounts[0].id, inicio: hoje.slice(0, 7), fim: null, variavel: false });
      db.budgets.moradia = 1000; db.prefs.orcOff = false;
    }
    if (extra) db.recorr.push({ id: 'fx2', nome: 'Condomínio fx', tipo: 'out', valor: 300, dia: 20, cat: 'moradia', conta: db.accounts[0].id, inicio: hoje.slice(0, 7), fim: null, variavel: false });
    localStorage.setItem('cm-financas-proto-v4', JSON.stringify(db));
  }, extra);
  await semear(false);
  await p.reload(); await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelector('[data-act=tab][data-tab=plan]').click()); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('.orc-r[data-id=moradia]').click()); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#sheet [data-act=limit]').click()); await p.waitForTimeout(400);
  // limite total abaixo das fixas: avisa
  assert.match(await p.evaluate(() => document.querySelector('#lm-fx').innerText), /menor que as fixas/);
  await p.evaluate(() => document.querySelector('[data-modo=var]').click());
  await p.fill('#lm-v', '500');
  await p.evaluate(() => document.querySelector('#lm-v').dispatchEvent(new Event('input')));
  const fxTxt = await p.evaluate(() => document.querySelector('#lm-fx').innerText);
  assert.match(fxTxt, /Fixas e parcelas de .*\+ variável R\$\s*500,00 = limite de/);
  const brn = t => +t.replace(/\./g, '').replace(',', '.');
  const limTxt = async () => brn((await p.evaluate(() => document.querySelector('.orc-r[data-id=moradia]').innerText)).match(/\/\s*R\$\s*([\d.]+,\d\d)/)[1]);
  const lim0 = brn(fxTxt.match(/limite de R\$\s*([\d.]+,\d\d)/)[1]);
  await p.evaluate(() => document.querySelector('#lm-ok').click()); await p.waitForTimeout(500);
  assert.equal(await limTxt(), lim0);
  // entra outra conta fixa na categoria: o limite acompanha sozinho
  await semear(true);
  await p.reload(); await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelector('[data-act=tab][data-tab=plan]').click()); await p.waitForTimeout(400);
  assert.equal(await limTxt(), lim0 + 300);
  // painel geral: separa fixas/parcelas, variável e o livre
  const pn = await p.evaluate(() => (document.querySelector('.orc-pn') || {}).innerText || '');
  assert.match(pn, /Para onde vai o orçamento/); assert.match(pn, /Fixas e parcelas já pagas/); assert.match(pn, /Livre para gastar|Acima do limite/);
  assert.ok(await p.locator('.orc-r[data-id=moradia] .bar.stk .fixo').count() >= 1, 'a barra da categoria separa o fixo');
  assert.deepEqual(erros, []);
  await c.close();
});

test('primeiro acesso no navegador do celular mostra como instalar o app, uma única vez', async () => {
  for (const [nome, dev, re] of [['iphone', devices['iPhone 13'], /Compartilhar[\s\S]*Adicionar à Tela de Início/], ['android', devices['Pixel 5'], /Instalar app[\s\S]*tela inicial/]]) {
    const c = await b.newContext({ ...dev });
    await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
    await c.addInitScript(() => { localStorage.setItem('cm-financas-plano', 'pro'); localStorage.setItem('cm-forcar-instalar', '1'); });
    const p = await c.newPage(), erros = [];
    p.on('pageerror', e => erros.push(e.message));
    await p.goto(URL); await p.waitForTimeout(500);
    // com dados de exemplo (pula o tour); o aviso aparece logo depois
    if (await p.locator('#ob-demo').count()) { await p.click('#ob-demo'); }
    await p.waitForTimeout(1800);
    const txt = await p.evaluate(() => (document.querySelector('#sheet') && !document.querySelector('#sheet').hidden) ? document.querySelector('#sheet').innerText : '');
    assert.match(txt, /Instale o Juno no celular/, nome);
    assert.match(txt, re, nome);
    await p.evaluate(() => document.querySelector('#sheet [data-act=close]').click()); await p.waitForTimeout(300);
    // recarregar: não mostra de novo
    await p.reload(); await p.waitForTimeout(2200);
    const de = await p.evaluate(() => (document.querySelector('#sheet') && !document.querySelector('#sheet').hidden) ? document.querySelector('#sheet').innerText : '');
    assert.doesNotMatch(de, /Instale o Juno no celular/, nome + ' repetiu');
    assert.deepEqual(erros, []);
    await c.close();
  }
});
