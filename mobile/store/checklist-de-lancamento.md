# Checklist de lançamento

**Contas e assinatura**
- [ ] Apple Developer Program (US$ 99/ano)
- [ ] Google Play Console (US$ 25, uma vez)
- [ ] Verificar o nome "Juno" nas lojas e no INPI antes de publicar

**Apple**
- [ ] App IDs `br.com.cmsolucoes.juno` e `.widgets`, App Group `group.br.com.cmsolucoes.juno`, Sign in with Apple
- [ ] App no App Store Connect, chave de API, segredos do GitHub (ver `mobile/README.md`)
- [ ] Workflow "Aplicativo" > job `ios-testflight`, testar no TestFlight
- [ ] Textos, capturas, classificação e respostas de privacidade (pasta `store/`)

**Google**
- [ ] Chave de assinatura (keystore) e segredos `ANDROID_KEYSTORE_*`
- [ ] Teste fechado com no mínimo 12 testadores por 14 dias (exigência para contas novas pessoais)
- [ ] Segurança dos dados, classificação de conteúdo, textos e capturas

**Servidor**
- [ ] Serviço de e-mail (Resend) para os códigos de "esqueci a senha": `RESEND_API_KEY` e `MAIL_FROM`
- [ ] IDs do login social (`GOOGLE_CLIENT_IDS`, `GOOGLE_IOS_CLIENT_ID`, `APPLE_CLIENT_IDS`)
- [ ] E-mail de suporte na política de privacidade

**Qualidade**
- [ ] Testar widgets, Face ID/digital e login social em aparelhos reais
- [ ] Revisar o modo escuro nas telas Contas e Planejar
