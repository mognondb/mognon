// Liga o login do Google no iPhone: adiciona ao Info.plist o esquema de URL "reverso" do ID de cliente iOS.
// Uso: GOOGLE_IOS_CLIENT_ID=123-abc.apps.googleusercontent.com node scripts/google-ios-scheme.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const id = process.env.GOOGLE_IOS_CLIENT_ID;
if (!id) {
  console.log('GOOGLE_IOS_CLIENT_ID não definido: login do Google no iPhone fica desligado.');
  process.exit(0);
}
const rev = id.split('.').reverse().join('.');
const p = new URL('../ios/App/App/Info.plist', import.meta.url);
let s = readFileSync(p, 'utf8');
if (s.includes(rev)) process.exit(0);
s = s.replace(
  /(<key>CFBundleURLSchemes<\/key>\s*<array>)/,
  `$1\n\t\t\t\t<string>${rev}</string>`
);
writeFileSync(p, s);
console.log('Esquema adicionado:', rev);
