#!/usr/bin/env bash
# Coloca a API no ar na SUA conta Cloudflare (D1 + Worker). Rode na sua máquina, uma vez:
#   cd api && ./deploy.sh seu@email.com https://SEU-USUARIO.github.io
# Pede o login do Cloudflare no navegador na primeira vez (ou use CLOUDFLARE_API_TOKEN).
# Pode rodar de novo para atualizar: não recria o banco nem troca a senha-mestra.
set -euo pipefail
EMAIL="${1:?uso: ./deploy.sh seu@email.com https://origem-do-app}"; ORIGIN="${2:?informe a origem do app, ex.: https://usuario.github.io}"
cd "$(dirname "$0")"
npx --yes wrangler@3 whoami >/dev/null 2>&1 || npx --yes wrangler@3 login

if grep -q SUBSTITUA-PELO-ID wrangler.toml; then
  OUT="$(npx wrangler@3 d1 create cm-financas 2>&1 || true)"; echo "$OUT"
  ID="$(echo "$OUT" | grep -oE '[0-9a-f]{8}-[0-9a-f-]{27}' | head -1)"
  [ -n "$ID" ] || ID="$(npx wrangler@3 d1 list --json | node -e 'const l=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log((l.find(d=>d.name==="cm-financas")||{}).uuid||"")')"
  [ -n "$ID" ] || { echo "Não consegui obter o id do D1"; exit 1; }
  sed -i.bak "s/SUBSTITUA-PELO-ID-DO-D1/$ID/" wrangler.toml && rm -f wrangler.toml.bak
fi
npx wrangler@3 d1 migrations apply cm-financas --remote
if ! npx wrangler@3 secret list 2>/dev/null | grep -q AUTH_PEPPER; then openssl rand -base64 32 | npx wrangler@3 secret put AUTH_PEPPER; fi
npx wrangler@3 deploy --var "ALLOWED_ORIGIN:$ORIGIN" --var "SIGNUP_EMAILS:$EMAIL" --var "PRO_EMAILS:$EMAIL" --var "CM_EMAILS:${CM_EMAILS:-$EMAIL}"
echo; echo "Pronto. Copie o endereço https://cm-financas-api.<seu-subdominio>.workers.dev para app/config.js (campo api)."
