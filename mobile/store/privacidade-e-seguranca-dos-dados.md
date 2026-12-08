# Respostas de privacidade das lojas

## Apple (App Privacy)
Dados **coletados e vinculados ao usuário**, **sem rastreamento** e só para **funcionalidade do app**:
- E-mail
- Informações financeiras (lançamentos, contas, cartões, dívidas que o usuário cadastra)
- ID do usuário (identificador interno da conta)
- Nome, quando vem do Login com Apple/Google

Não usa: publicidade, rastreamento entre apps, análise de uso de terceiros, localização, contatos, saúde.
O manifesto `ios/App/App/PrivacyInfo.xcprivacy` já declara isso. **Revise antes do envio** se um SDK novo for adicionado.

## Google Play (Segurança dos dados)
- Coleta: e-mail, informações financeiras, ID do usuário (e nome, quando há login social).
- Compartilhamento com terceiros: **não** (a CM só acessa se a conta for "assessorada", a pedido do cliente: declarar como compartilhamento opcional a pedido do usuário).
- Dados criptografados em trânsito: **sim** (HTTPS).
- O usuário pode pedir a exclusão: **sim**, em Mais > Segurança e privacidade > Excluir minha conta (e pelo link da política de privacidade).
- Sem anúncios. Sem rastreamento.

## Exclusão de conta
A Apple e a Google exigem exclusão dentro do app e um endereço público para o pedido. No app: Mais > Segurança e privacidade > Excluir minha conta. Informar a página da política de privacidade como endereço público.

## Login social
A Apple exige oferecer "Entrar com a Apple" quando há login com Google. O app oferece os dois.

## Conta para o revisor
Crie uma conta de teste com dados de exemplo e informe e-mail e senha no campo "Informações para análise" das lojas.
