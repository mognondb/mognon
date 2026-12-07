// Copia o app web (../app) para ./www, que é o que o Capacitor empacota.
// Fica de fora o que não faz sentido dentro do app: testes e o service worker (o app nativo já guarda os arquivos).
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, '..', '..');
const dest = join(aqui, '..', 'www');

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(join(raiz, 'app'), dest, {
  recursive: true,
  filter: src => !/[\\/](test|node_modules)([\\/]|$)/.test(src) && !/sw\.js$/.test(src)
});
// o logo fica em ../assets no site; dentro do app nativo ele vai junto, na pasta do app
if (existsSync(join(raiz, 'assets/img/logo-cm.png'))) {
  mkdirSync(join(dest, 'assets/img'), { recursive: true });
  cpSync(join(raiz, 'assets/img/logo-cm.png'), join(dest, 'assets/img/logo-cm.png'));
}
let html = readFileSync(join(dest, 'index.html'), 'utf8');
html = html.replaceAll('../assets/', 'assets/');
writeFileSync(join(dest, 'index.html'), html);
for (const f of ['app.js']) {
  const p = join(dest, f);
  writeFileSync(p, readFileSync(p, 'utf8').replaceAll('../assets/', 'assets/'));
}
console.log('www pronto:', dest);
