# Juno — aplicativo Android e iOS

O app é o mesmo da pasta `../app`, empacotado com o [Capacitor](https://capacitorjs.com).
Nada do código web é duplicado: `npm run web` copia `../app` para `www/`, e o Capacitor leva isso para os projetos `android/` e `ios/`.

## Identificação
- Nome: **Juno** · Identificador: `br.com.cmsolucoes.juno` (em `capacitor.config.json`; **não dá para mudar depois de publicar**).

## Fluxo de trabalho
```bash
cd mobile
npm ci
npm run sync        # copia o app web e atualiza os projetos nativos
npm run android     # abre o Android Studio
npm run ios         # abre o Xcode (só em Mac)
```
Depois de mudar qualquer coisa em `../app`, rode `npm run sync` de novo.

## Compilação automática (GitHub Actions)
Em *Actions → Aplicativo → Run workflow*:
- **Android:** gera um APK de teste (instala direto no celular). Com os segredos `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD` e `ANDROID_KEY_ALIAS`, gera também o AAB assinado da Play Store.
- **iOS:** confere que o projeto compila no simulador. O envio para a App Store (archive assinado e TestFlight) exige o certificado e o perfil da conta Apple Developer.

## O que ainda depende de contas e decisões
- Conta Google Play Console (US$ 25) e Apple Developer Program (US$ 99/ano).
- Chave de assinatura do Android (guardar com segurança; perdê-la impede de atualizar o app).
- Ícone e tela de abertura: o ícone é o planeta em fatias da identidade Juno (`resources/icon.svg`). Para trocar, substitua `resources/icon.png` e `resources/splash.png` e rode `npm run icons`.
- Política de privacidade: `app/privacidade.html` (publicar a URL na ficha das lojas e informar um e-mail de contato).
- Conta de teste para o revisor das lojas.

## Como o app nativo conversa com o servidor
`CapacitorHttp` está ativo, então as chamadas ao servidor saem pelo próprio sistema e não dependem das regras de origem (CORS) do site.

## Widgets da tela inicial

O app grava um resumo já formatado (itens em falta e contas dos próximos 7 dias) e os widgets só o desenham. Tocar abre o Juno em `juno://acao/despesa|receita|falta|vencer`.

- **Android** (`android/app/src/main/java/.../Juno*Widget.java`): três widgets — Atalhos (despesa, receita, o que falta), O que falta? e A vencer. O plugin próprio `JunoWidget` guarda o resumo e atualiza os widgets na hora; além disso o Android atualiza a cada 30 min.
- **iOS** (`ios/JunoWidgets/`): os mesmos três em WidgetKit. O alvo é criado por `scripts/add-ios-widget.rb` (o workflow já roda). O app e o widget dividem o App Group `group.br.com.cmsolucoes.juno`, que precisa ser criado na conta Apple Developer. O iOS atualiza o widget por conta própria (cerca de a cada 15 min).
- No navegador (PWA) não existem widgets; no lugar, o ícone do app tem atalhos de pressionar e segurar: nova despesa, nova receita, O que falta? e contas a vencer.

## TestFlight (iPhone, como numa loja)

1. Conta no Apple Developer Program (US$ 99/ano). Anote o **Team ID** (developer.apple.com > Account > Membership).
2. Em developer.apple.com > Identifiers, crie o **App ID** `br.com.cmsolucoes.juno` e o `br.com.cmsolucoes.juno.widgets`, e um **App Group** `group.br.com.cmsolucoes.juno` ligado aos dois.
3. Em appstoreconnect.apple.com > Apps > "+" > Novo app: iOS, nome Juno, idioma Português (Brasil), bundle `br.com.cmsolucoes.juno`.
4. Em App Store Connect > Usuários e acesso > Integrações > Chaves da App Store Connect: gere uma chave com acesso **Admin** (ou App Manager). Baixe o `.p8` (só dá para baixar uma vez) e anote o **Key ID** e o **Issuer ID**.
5. No GitHub, em Settings > Secrets and variables > Actions, crie: `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID` e `ASC_KEY_P8` (o conteúdo inteiro do arquivo .p8).
6. Actions > Aplicativo > Run workflow. O job `ios-testflight` assina, envia e, em alguns minutos, o build aparece em App Store Connect > TestFlight.
7. Em TestFlight, adicione você como testador interno, instale o app **TestFlight** no iPhone e abra o convite.

## Login nativo com Apple e Google

O app usa o plugin `@capgo/capacitor-social-login`. O servidor confere o ID token (`/v1/auth/social`).

**Variáveis do Worker** (Cloudflare, separadas por vírgula quando houver mais de uma):
- `GOOGLE_CLIENT_IDS`: ID de cliente **Web** do Google (é o usado como destinatário do token nos apps também).
- `GOOGLE_IOS_CLIENT_ID`: ID de cliente **iOS** do Google (só inicia o login no iPhone).
- `APPLE_CLIENT_IDS`: o bundle id do app (`br.com.cmsolucoes.juno`, login nativo no iPhone) e o Services ID (login pelo navegador).

**Google no Android:** no Google Cloud Console crie um cliente OAuth tipo *Android* com o pacote `br.com.cmsolucoes.juno` e o SHA-1 da chave de assinatura (a de depuração para testes; a da Play Store para publicar).
**Google no iPhone:** crie um cliente OAuth tipo *iOS* com o bundle id e guarde o ID em GitHub > Settings > Secrets and variables > Actions > **Variables** > `GOOGLE_IOS_CLIENT_ID` (o workflow acrescenta o esquema de URL ao Info.plist).
**Apple:** só no iPhone (no Android exigiria um site de retorno). O App ID precisa ter "Sign in with Apple" ligado (já está no `App.entitlements`).
