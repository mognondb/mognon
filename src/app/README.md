# Código-fonte do app (Juno)

O navegador carrega um único arquivo, `app/app.js`. Ele **não se edita à mão**: é gerado a partir dos arquivos desta pasta.

## Como mexer

1. Edite o arquivo da seção que você quer (por exemplo, `027-gastos-diarios.js`).
2. Rode `node tools/build-app.mjs` na raiz do repositório para regenerar `app/app.js`.
3. Faça o commit dos dois: o arquivo de `src/app/` e o `app/app.js`.

O CI recusa a mudança se `app/app.js` estiver fora de sincronia (`node tools/build-app.mjs --check` confere isso).

## Como as partes se encaixam

- Os arquivos são juntados **em ordem alfabética** (por isso o prefixo numérico). O resultado é uma função única `(() => { ... })()`, então todas as partes compartilham o mesmo escopo: uma função definida num arquivo pode ser usada em outro.
- Cada arquivo corresponde a uma seção do app, que começa com um comentário `/* ---------- Título ---------- */`. O primeiro (`000-nucleo.js`) abre a função e o último (`062-acessibilidade.js`) a fecha. Seções novas entram antes dele (por exemplo `061b-...`).
- Para criar uma seção nova, crie um arquivo com o número que dá a ordem desejada. Uma seção que usa `const` de outra precisa vir depois dela quando o uso acontece na hora do carregamento (e não só dentro de funções chamadas depois).
- A versão (`APP_V`) fica em `000-nucleo.js` e precisa ser igual ao `cmf-vN` do `app/sw.js`.
