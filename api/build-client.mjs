// Gera ../app/model.js: o mesmo model.js do servidor, como script comum (window.CMModel), para o app no navegador.
import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync(new URL('./src/model.js', import.meta.url), 'utf8').replace(/^export /gm, '');
const out = `/* GERADO por api/build-client.mjs a partir de api/src/model.js — não edite aqui. */\nwindow.CMModel = (function () {\n${src}\nreturn { SPEC, TABLES, MEI_TABLES, columnsOf, toRows, fromRows };\n})();\n`;
writeFileSync(new URL('../app/model.js', import.meta.url), out); console.log('app/model.js', out.length, 'bytes');
