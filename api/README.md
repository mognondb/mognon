# CM Finanças · API e banco de dados

Backend do app: **Cloudflare Workers + D1 (SQLite)**. O app hoje guarda tudo no navegador (`localStorage`);
esta pasta define o banco no servidor e a API de sincronização que vai substituí-lo.

```
api/
  migrations/0001_init.sql   esquema completo (tabelas, índices, views de saldo e de integridade)
  src/model.js               mapeia o JSON do app <-> linhas do banco (usado no Worker, nos testes e no app)
  src/index.js               Worker: login, sync, exportação/exclusão (LGPD), webhook de cobrança
  src/d1shim.js              D1 falso sobre node:sqlite, só para testes locais
  test/                      18 testes (esquema, ida e volta dos dados reais do app, API)
  fixtures/app-db.json       backup do app com dados de demonstração (inclui MEI e cartão)
```

## Rodar os testes
```
cd api && npm test        # Node 22.5+; não precisa instalar nada
```

## Decisões de modelagem
- **Dinheiro em centavos inteiros** (`*_cents`). O app trabalha em reais; `model.js` converte.
- **IDs gerados no cliente** (o app funciona offline); chave primária `(user_id, id)` em toda tabela de dados.
- **Sincronização por linha**: o servidor atribui um `seq` por usuário a cada escrita; o aparelho pede `GET /v1/sync?since=<último seq>`.
  Conflito = última escrita vence (`updated_at` do cliente). Exclusão é lógica (`deleted_at`) para chegar aos outros aparelhos.
- **Sem FOREIGN KEY entre tabelas de dados**, porque o sync pode entregar linhas fora de ordem. A integridade é conferida
  pelas views `v_integridade_*` (devem estar vazias) e pelos testes.
- **Campos raros ficam em `extra` (JSON)**: tags, divisão de compra, anexos, antecipação de parcelas etc. Novos atributos do app
  não exigem migração. O que é consultado em SQL (datas, valores, conta, categoria, tipo) tem coluna própria.
- **`transactions.kind`** resume as marcações (transferência, pagamento de fatura, aplicação, reembolso, retirada do MEI) para
  somar receitas e despesas sem ler o JSON. `v_monthly_flow` aplica a mesma regra do app.
  As parcelas de cartão não são linhas de `transactions`: continuam sendo calculadas a partir de `purchases`, como no app.
- **Plano Pro no servidor**: `users.plan` é definido só pelo webhook de cobrança. Escrever nas tabelas do MEI sem Pro retorna `402`.
- **Importação de extratos**: `transactions.external_id` (FITID do OFX) tem índice único por conta, então o banco impede
  duplicidade mesmo que o app falhe. `import_batches` registra cada importação (permite desfazer) e `import_rules`
  guarda as categorias aprendidas.
- **Login sem senha** (código de 6 dígitos por e-mail, 10 min, 5 tentativas). Só o hash do código e o hash do token de sessão são guardados.

## Colocar no ar (Cloudflare)
```
cd api
npx wrangler d1 create cm-financas            # copie o database_id para o wrangler.toml
npx wrangler d1 migrations apply cm-financas --remote
npx wrangler secret put AUTH_PEPPER           # texto aleatório longo
npx wrangler secret put RESEND_API_KEY        # ou outro provedor de e-mail (ajustar authRequest)
npx wrangler secret put BILLING_WEBHOOK_SECRET
npx wrangler deploy
```
Ainda não feito: ligar o app à API (o app continua em `localStorage`), anexos no R2 (hoje o comprovante vai em base64 dentro do
JSON), integração real com o provedor de cobrança, limite de requisições (regras de rate limit da Cloudflare) e rotina de backup
(D1 Time Travel). Os testes rodam sobre `node:sqlite`; o primeiro deploy deve ser verificado no D1 real.


## Login por senha e colocar no ar (uso pessoal)

O app entra com **e-mail + senha**. Só e-mails listados em `SIGNUP_EMAILS` conseguem criar conta (tela “Criar conta”);
`PRO_EMAILS` libera o plano Pro (MEI) sem cobrança. `PROMO_CODES` (segredo do Worker, lista separada por vírgula) são códigos que, informados no cadastro, ativam o Pro para parceiros, clientes e amigos. Senhas ficam como PBKDF2-SHA256 com sal; 5 erros bloqueiam o
e-mail por 15 minutos; trocar a senha encerra as outras sessões. Dados: tudo é gravado no D1; o app guarda só uma cópia
local para funcionar offline e envia as alterações quando há internet. Importações (OFX/CSV) são enviadas assim que
concluídas.

1. `cd api && ./deploy.sh seu@email.com https://SEU-USUARIO.github.io` (cria o D1, aplica o schema, define o segredo e publica o Worker).
2. Em `app/config.js`, coloque o endereço do Worker em `api` e publique o app (GitHub Pages).
3. Abra o app, toque em **Criar conta** com o mesmo e-mail e escolha a senha.

Teste local sem Cloudflare: `node dev-server.mjs` (API em :8788, e-mail `dev@local.com`) + qualquer servidor estático na raiz do repositório.

Persona fictícia para desenvolvimento (Marina Souza, salário líquido de R$ 3.000, 6 meses de histórico, cartão, empréstimo, metas e investimentos pequenos): o `dev-server.mjs` já cria a conta `desenvedor@local.com` (plano Pro), senha `Juno@dev2026`. Para o app falar com a API local, sirva um `app/config.js` com `window.CM_CONFIG = { api: 'http://localhost:8788' }`. Os dados vêm de `fixtures/persona-marina.mjs` (datas relativas a hoje) e são recriados a cada vez que o servidor sobe.
Depois de mudar `src/model.js`, rode `node build-client.mjs` para regenerar `app/model.js`.

## Administração das contas (equipe da CM)

`/admin/contas.html` (entra com o usuário do app; só e-mails de `CM_EMAILS`). Endpoints `GET /v1/admin/users`, `GET /v1/admin/users/:id`, `POST /v1/admin/users/:id/{plan,block,sessions,delete}` e `GET /v1/admin/audit`.
O painel mostra só dados da conta (nunca lançamentos, saldos ou contas bancárias). Pro liberado pela equipe aceita validade (`pro_until`) e exige motivo; bloqueio derruba as sessões; exclusão exige digitar o e-mail e motivo. Toda ação grava `admin_*` em `audit_log` (quem, o quê, motivo) e não guarda o e-mail do titular excluído. Aplicar a migração `0005_admin.sql` antes do deploy: `npx wrangler@3 d1 migrations apply cm-financas --remote`. No servidor local: `cm@local.com` / `Juno@dev2026`.
