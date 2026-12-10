// Junta os arquivos de src/app/ (em ordem alfabética) no app/app.js, que é o que o navegador carrega.
// O app é uma função única (IIFE): as partes compartilham o mesmo escopo, então a ordem dos arquivos importa.
// Uso:  node tools/build-app.mjs          escreve app/app.js
//       node tools/build-app.mjs --check  só confere se app/app.js está em dia (usado no CI)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = path.join(raiz, 'src', 'app');
const saida = path.join(raiz, 'app', 'app.js');
const partes = fs.readdirSync(pasta).filter(f => f.endsWith('.js')).sort();
const pronto = partes.map(f => fs.readFileSync(path.join(pasta, f), 'utf8')).join('');

if (process.argv.includes('--check')) {
  const atual = fs.existsSync(saida) ? fs.readFileSync(saida, 'utf8') : '';
  if (atual !== pronto) {
    console.error('app/app.js está fora de sincronia com src/app/. Rode: node tools/build-app.mjs');
    process.exit(1);
  }
  console.log(`ok: app/app.js em dia (${partes.length} arquivos)`);
} else {
  fs.writeFileSync(saida, pronto);
  console.log(`app/app.js gerado a partir de ${partes.length} arquivos (${pronto.split('\n').length} linhas)`);
}
