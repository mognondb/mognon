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
