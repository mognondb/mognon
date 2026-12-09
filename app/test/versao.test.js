const test = require('node:test'),
  assert = require('assert'),
  fs = require('node:fs'),
  path = require('node:path');
const ler = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('a versão do app (APP_V) é igual à do service worker: o aviso de atualização depende disso', () => {
  const sw = +/cmf-v(\d+)/.exec(ler('sw.js'))[1],
    app = +/const APP_V = (\d+);/.exec(ler('app.js'))[1];
  assert.equal(app, sw);
});

test('o service worker nunca guarda o próprio sw.js e sempre revalida os arquivos', () => {
  const sw = ler('sw.js');
  assert.ok(/endsWith\('\/sw\.js'\)/.test(sw));
  assert.ok(/cache:'no-cache'/.test(sw));
});
