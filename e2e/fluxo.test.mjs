// Fluxos principais no navegador, contra a API local (api/dev-server.mjs) e o app servido em :8080.
// Antes: `node api/dev-server.mjs &` e `python3 -m http.server 8080` na raiz do repositório.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const URL = 'http://localhost:8080/app/index.html', API = 'http://localhost:8788';
let b;
const uniq = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
test.before(async () => { b = await chromium.launch(); });
test.after(async () => { await b.close(); });

const nova = async ({ api = true, init } = {}) => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.CM_CONFIG=${api ? `{api:'${API}'}` : '{}'}` }));
  if (init) await c.addInitScript(init);
  const p = await c.newPage(); const erros = [];
  p.on('pageerror', e => { if (!/gis is not defined/.test(e.message)) erros.push(e.message); });
  await p.goto(URL);
  return { p, erros };
};
const mais = async (p, to) => { await p.locator('#tabs button').last().click(); await p.locator(`[data-to=${to}]`).click(); await p.waitForTimeout(300); };
const texto = p => p.locator('#view').innerText();

test('cadastro: exige senha forte e confirmação, depois entra', async () => {
  const { p, erros } = await nova(); await p.waitForSelector('#auth');
  await p.click('#au-sw');
  await p.fill('#au-e', `e2e.cad.${uniq()}@local.com`); await p.fill('#au-p', '12345678'); await p.fill('#au-p2', '12345678'); await p.click('#au-ok');
  assert.match(await p.locator('#au-err').innerText(), /Senha fraca/);
  await p.fill('#au-p', 'Senhaboa123'); await p.fill('#au-p2', 'Senhaboa124'); await p.click('#au-ok');
  assert.match(await p.locator('#au-err').innerText(), /não são iguais/);
  await p.fill('#au-p2', 'Senhaboa123'); await p.click('#au-ok');
  await p.waitForSelector('#auth', { state: 'detached' });
  assert.deepEqual(erros, []);
});

test('cadastro com código promocional: marcar a opção pede o código; errado barra, certo libera o Pro', async () => {
  const { p, erros } = await nova(); await p.waitForSelector('#auth');
  await p.click('#au-sw');
  assert.equal(await p.locator('#au-code').isVisible(), false);
  await p.locator('#au-promo').check(); await p.waitForSelector('#au-code', { state: 'visible' });
  await p.fill('#au-e', `e2e.promo.${uniq()}@local.com`); await p.fill('#au-p', 'Senhaboa123'); await p.fill('#au-p2', 'Senhaboa123');
  await p.click('#au-ok'); // marcado e sem código
  assert.match(await p.locator('#au-err').innerText(), /Digite o código/);
  await p.fill('#au-code', 'codigo-errado'); await p.click('#au-ok'); await p.waitForTimeout(600);
  assert.match(await p.locator('#au-err').innerText(), /Código inválido/);
  assert.equal(await p.evaluate(() => localStorage.getItem('cm-financas-plano')), null);
  await p.fill('#au-code', 'NovaPromotora'); await p.click('#au-ok');
  await p.waitForSelector('#auth', { state: 'detached' });
  assert.equal(await p.evaluate(() => localStorage.getItem('cm-financas-plano')), 'pro');
  assert.deepEqual(erros, []);
});

test('conta que já existe ativa o Pro com código, por "Meu plano" e ao entrar', async () => {
  const email = `e2e.velho.${uniq()}@local.com`;
  const { p, erros } = await nova(); await p.waitForSelector('#auth');
  await p.click('#au-sw'); await p.fill('#au-e', email); await p.fill('#au-p', 'Senhaboa123'); await p.fill('#au-p2', 'Senhaboa123'); await p.click('#au-ok');
  await p.waitForSelector('#auth', { state: 'detached' });
  assert.equal(await p.evaluate(() => localStorage.getItem('cm-financas-plano')), null);
  // por Meu plano: código errado avisa, certo libera
  await p.locator('#tabs button').last().click(); await p.locator('.mrow[data-to=plano]').click(); await p.waitForTimeout(300);
  await p.fill('#pm-code', 'errado'); await p.click('[data-act=promoaplicar]'); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => localStorage.getItem('cm-financas-plano')), null);
  await p.fill('#pm-code', 'novapromotora'); await p.click('[data-act=promoaplicar]'); await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => localStorage.getItem('cm-financas-plano')), 'pro');
  assert.equal(await p.locator('#pm-code').count(), 0);
  // outro aparelho: entra com a opção do código marcada (a conta já é Pro; o código segue valendo sem erro)
  const email2 = `e2e.velho2.${uniq()}@local.com`;
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await p.reload(); await p.waitForSelector('#au-sw');
  await p.click('#au-sw'); await p.fill('#au-e', email2); await p.fill('#au-p', 'Senhaboa123'); await p.fill('#au-p2', 'Senhaboa123'); await p.click('#au-ok');
  await p.waitForSelector('#auth', { state: 'detached' });
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await p.reload(); await p.waitForSelector('#au-e');
  await p.locator('#au-promo').check(); await p.fill('#au-code', 'novapromotora');
  await p.fill('#au-e', email2); await p.fill('#au-p', 'Senhaboa123'); await p.click('#au-ok');
  await p.waitForSelector('#auth', { state: 'detached' });
  assert.equal(await p.evaluate(() => localStorage.getItem('cm-financas-plano')), 'pro');
  assert.deepEqual(erros, []);
});

test('esqueci minha senha: código por e-mail define senha nova e entra', async () => {
  const email = `e2e.rec.${uniq()}@local.com`;
  const { p } = await nova(); await p.waitForSelector('#auth');
  await p.click('#au-sw'); await p.fill('#au-e', email); await p.fill('#au-p', 'Senhaboa123'); await p.fill('#au-p2', 'Senhaboa123'); await p.click('#au-ok');
  await p.waitForSelector('#auth', { state: 'detached' });
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await p.reload(); await p.waitForSelector('#au-forgot');
  await p.fill('#au-e', email); await p.click('#au-forgot'); await p.waitForSelector('#rs-e');
  const [resp] = await Promise.all([p.waitForResponse(r => r.url().includes('/auth/request')), p.click('#rs-ok')]);
  const code = (await resp.json()).dev_code; await p.waitForSelector('#rs-c');
  await p.fill('#rs-c', code); await p.fill('#rs-p', 'Novasenha456'); await p.fill('#rs-p2', 'Novasenha456'); await p.click('#rs-ok');
  await p.waitForSelector('#auth', { state: 'detached' });
});

test('lista "O que falta?": adiciona vários, marca e desmarca', async () => {
  const { p, erros } = await nova({ api: false }); await p.waitForTimeout(800);
  await mais(p, 'lista');
  await p.fill('#ls-add', 'leite, ovo, café'); await p.press('#ls-add', 'Enter'); await p.waitForTimeout(300);
  assert.match(await texto(p), /faltando · 3/i);
  await p.locator('.ls-box .ls-check').first().click(); await p.waitForTimeout(200);
  assert.match(await texto(p), /faltando · 2/i);
  assert.match(await texto(p), /em casa/i);
  assert.deepEqual(erros, []);
});

test('dívidas: mostra total contratado, já pago, falta pagar e saldo devedor', async () => {
  const { p, erros } = await nova({ api: false }); await p.waitForTimeout(800);
  await p.locator('#tabs button').nth(3).click(); await p.locator('[data-v=div]').first().click(); await p.waitForTimeout(300);
  const t = await texto(p);
  for (const r of ['Total contratado', 'Já pago', 'Falta pagar', 'Saldo devedor hoje']) assert.ok(t.includes(r), r);
  assert.deepEqual(erros, []);
});

test('assinaturas: tela abre e explica quando ainda não há padrão', async () => {
  const { p, erros } = await nova({ api: false }); await p.waitForTimeout(800);
  await mais(p, 'assin');
  assert.match(await texto(p), /Assinaturas e cobranças mensais/);
  assert.deepEqual(erros, []);
});

test('atalho do ícone abre a despesa; link do widget abre a tela certa', async () => {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CM_CONFIG={}' }));
  const p = await c.newPage(); await p.goto(URL + '?acao=receita'); await p.waitForTimeout(1000);
  assert.match(await p.locator('#sheet').innerText(), /Novo lançamento/);
  await p.goto(URL + '?acao=falta'); await p.waitForTimeout(1000);
  assert.match(await texto(p), /O que falta\?/);
});

test('app nativo: grava o resumo dos widgets e trata o link juno://acao', async () => {
  const { p } = await nova({ api: false, init: () => {
    window.__w = []; window.__l = null;
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { JunoWidget: { salvar: o => { window.__w.push(o.json); return Promise.resolve(); } }, App: { addListener: (n, cb) => { window.__l = cb; }, getLaunchUrl: () => Promise.resolve(null) } } };
  } });
  await p.waitForTimeout(800); await mais(p, 'lista');
  await p.fill('#ls-add', 'leite, ovo'); await p.press('#ls-add', 'Enter'); await p.waitForTimeout(2500);
  const j = JSON.parse(await p.evaluate(() => window.__w.slice(-1)[0]));
  assert.equal(j.falta.n, 2); assert.ok(j.vencer.total);
  await p.evaluate(() => window.__l({ url: 'juno://acao/despesa' })); await p.waitForTimeout(900);
  assert.equal(await p.evaluate(() => !document.querySelector('#sheet').hidden), true);
});

test('sócios do MEI: dois CNPJs convidam, aceitam e veem receitas e despesas somadas', async () => {
  const handle = n => `${n}${uniq().replace(/[^a-z0-9]/g, '')}`.slice(0, 20);
  const cria = async (nome) => {
    const email = `${nome}@local.com`;
    const x = await nova({ init: () => localStorage.setItem('cm-financas-plano', 'pro') });
    await x.p.waitForSelector('#auth'); await x.p.click('#au-sw');
    await x.p.fill('#au-e', email); await x.p.fill('#au-p', 'Senhaboa123'); await x.p.fill('#au-p2', 'Senhaboa123'); await x.p.click('#au-ok');
    await x.p.waitForSelector('#auth', { state: 'detached' });
    await x.p.waitForTimeout(600);
    if (await x.p.locator('#ob-demo').count()) { await x.p.locator('#ob-demo').click(); await x.p.waitForTimeout(600); }
    await x.p.reload(); await x.p.waitForTimeout(1500);
    return { ...x, email };
  };
  const A = await cria('socio1'), B = await cria('socio2');
  // cada sócio liga o MEI de exemplo (receitas e despesas próprias) e espera o envio ao servidor
  for (const { p } of [A, B]) {
    await mais(p, 'mei'); await p.locator('[data-act=meiexemplo]').click(); await p.waitForTimeout(1500);
  }
  await mais(A.p, 'biz'); await A.p.fill('#bz-to', B.email); await A.p.locator('[data-act=bizinvite]').click(); await A.p.waitForTimeout(800);
  // a Bia recebe o convite ao recarregar a tela
  await B.p.reload(); await B.p.waitForTimeout(2500);
  await mais(B.p, 'biz');
  await B.p.locator('[data-act=bizok]').click(); await B.p.waitForTimeout(2500);
  const t = await texto(B.p);
  assert.match(t, /Resultado do negócio/);
  assert.match(t, /Lançamentos do negócio/);
  assert.match(t, /2 sócios/);
  // os dois CNPJs aparecem (o do exemplo é o mesmo nos dois, mas há 2 cartões de sócio)
  assert.equal(await B.p.locator('[data-act=bizsoc]').count(), 2);
  await B.p.locator('[data-act=bizsoc]').first().click(); await B.p.waitForTimeout(300);
  assert.match(await B.p.locator('#sheet').innerText(), /Receitas .* despesas/);
  assert.deepEqual([...A.erros, ...B.erros], []);
});
