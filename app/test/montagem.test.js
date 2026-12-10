const test = require('node:test'),
  assert = require('assert'),
  { spawnSync } = require('node:child_process'),
  path = require('node:path');

test('app/app.js é gerado de src/app/: rode "node tools/build-app.mjs" depois de editar os arquivos de src/app', () => {
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', '..', 'tools', 'build-app.mjs'), '--check'], {
    encoding: 'utf8'
  });
  assert.equal(r.status, 0, r.stderr || r.stdout);
});
