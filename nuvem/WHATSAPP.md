# Como ligar o Tino no WhatsApp

O bot do WhatsApp é o mesmo do Telegram: muda só o lugar da conversa. Enquanto o bloco `whatsapp` não existir no `segredos.json`, nada muda e só o Telegram funciona. As chaves ficam só no seu computador: nunca cole nenhuma delas no chat.

## Antes de começar
- Um **número de telefone só para o Tino**, que receba SMS ou ligação e que não esteja em uso no WhatsApp comum. Para o primeiro teste não precisa: a Meta dá um número de teste.
- Uma conta no Facebook e um cartão para a cobrança da Meta.

## 1. Criar o app na Meta
1. Entre em developers.facebook.com, toque em **Começar** e confirme a conta.
2. **Meus apps > Criar app** e escolha o caso de uso do **WhatsApp**. Crie ou escolha o portfólio da empresa quando ele pedir.
3. Em **Configurações do app > Básico**, anote o **ID do app** e a **Chave secreta do app**.

## 2. Número
1. No menu do WhatsApp, abra **Configuração da API**. Anote o **ID do número de telefone** e o **ID da conta do WhatsApp Business**.
2. Para o número de verdade, toque em **Adicionar número de telefone** e confirme o código que chega.
3. Cadastre a forma de pagamento da conta do WhatsApp Business.

## 3. Chave que não vence
A chave da tela de testes dura pouco. A definitiva vem de business.facebook.com, em **Configurações > Usuários do sistema**:
1. Crie um usuário do sistema administrador e dê a ele o app e a conta do WhatsApp, com controle total.
2. Toque em **Gerar token**, escolha o app, validade **Nunca** e as permissões `whatsapp_business_messaging` e `whatsapp_business_management`.

## 4. Guardar
No `nuvem/segredos.json`, acrescente:

```json
"whatsapp": {
  "token": "a chave do passo 3",
  "app": "ID do app",
  "app_chave": "chave secreta do app",
  "conta": "ID da conta do WhatsApp Business",
  "numero": "ID do número de telefone",
  "pin": "6 números que você inventa (ou a senha de duas etapas que o número já tem)"
},
"contato": "e-mail que atende as pessoas",
"dono": "o seu WhatsApp com 55 e DDD, só números"
```

O `contato` é obrigatório na prática: a Meta exige um jeito de falar com gente. É o que o bot responde a "falar com uma pessoa".

O `dono` é quem recebe as amostras de extrato que o Tino não leu. Sem ele, elas ficam guardadas por 90 dias e não chegam em ninguém.

## 5. Instalar
Rode `python nuvem/instalar.py`. Ele registra o número, diz à Meta onde o bot está, pede a aprovação do recado e põe o número no app. O site só mostra o WhatsApp depois de publicado com o `web/nuvem.json` novo.

Depois mande **amostras** do seu WhatsApp para o número do Tino: ele entrega as que estavam guardadas. Com a conversa aberta (24 horas), as novas chegam na hora. Fora disso vem no máximo um aviso por dia, que é pago.

## Regras e custo (vistos em 26/12/2026)
- Até 24 horas depois da última mensagem da pessoa, o bot responde livremente. Depois disso só vai o recado aprovado (`tino_recado`): segunda-feira e quando uma conta vence no dia. A Meta decide se aprova e em que categoria; se virar "marketing", fica bem mais caro.
- Cada mensagem que o bot manda é cobrada. As respostas têm 1.000 grátis por mês. Os preços em reais que achamos vieram de blogs: confira na tabela oficial antes de fechar o preço do Pro.
- O número novo começa podendo chamar 250 pessoas por dia fora das 24 horas.

## Só para quem paga
O bot é do plano Pro. A trava já existe e está desligada: `"so_pro": true` no `segredos.json` liga. **Só ligue quando a cobrança existir**, porque é ela que vai gravar até que dia cada pessoa pagou (`p:<id>`, `{ "ate": "AAAA-MM-DD" }`). Sem isso, o bot para para todo mundo.
