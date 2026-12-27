# Como ligar o bot do Tino no Telegram

Leva uns 10 minutos e é grátis. Os tokens ficam só no seu computador: nunca cole eles no chat.

## 1. Criar o bot no Telegram
1. No Telegram, abra uma conversa com **@BotFather** (tem o selo azul de verificado).
2. Mande `/newbot`.
3. Escolha o nome que aparece para as pessoas, por exemplo `Tino`.
4. Escolha o usuário. Ele precisa terminar em `bot`, por exemplo `meutino_bot`.
5. O BotFather manda um **token**, parecido com `1234567890:AAH...`. Copie.

## 2. Criar o token da Cloudflare
1. Entre em dash.cloudflare.com. Se ainda não tiver conta, crie uma; o plano grátis basta.
2. Clique no bonequinho no canto de cima e vá em **My Profile > API Tokens > Create Token**.
3. Escolha o modelo **Edit Cloudflare Workers**.
4. Em *Permissions*, clique em **+ Add more** e acrescente **Account > D1 > Edit** e **Account > Workers AI > Read** (áudio e frases soltas).
5. Em *Account Resources*, escolha a sua conta e clique em **Continue to summary > Create Token**.
6. Copie o token. Ele só aparece uma vez.

## 3. Guardar os dois tokens
Crie o arquivo `nuvem/segredos.json`, nesta mesma pasta, com:

```json
{"telegram": "COLE AQUI O TOKEN DO BOTFATHER", "cloudflare": "COLE AQUI O TOKEN DA CLOUDFLARE"}
```

Esse arquivo nunca vai para o GitHub, porque o `.gitignore` bloqueia.

## 4. Instalar
No chat do Claude Code, digite:

```
! python "C:\Users\Mariangela Zotti\Documents\GitHub\tino-app\nuvem\instalar.py"
```

Ele cria o banco de dados (D1), envia o bot, liga a mensagem das 9h e conecta o Telegram. No fim, grava `web/nuvem.json`, só com o endereço e o nome do bot, sem nada secreto. Pode rodar de novo sempre que o bot mudar.

## 5. Testar
Abra o Tino e vá em **Mais > Atalho e mensagens > Ligar no Telegram**. No Telegram, toque em **Começar**. Depois mande `uber 18,90` e veja o gasto aparecer no app em até 15 segundos.

## Quanto aguenta no plano grátis
- **Pedidos:** 100 mil por dia na Cloudflare. Cada mensagem é um pedido. Com o app aberto, ele confere o Telegram a cada 15 segundos (a cada 1 minuto se ficar parado).
- **Banco de dados (D1):** 100 mil gravações e 5 milhões de leituras por dia.
- **Limite por pessoa:** 20 mensagens por minuto no Telegram e 40 pedidos por minuto do app.

Com mais de algumas centenas de pessoas usando todo dia, vale o plano pago da Cloudflare, que custa US$ 5 por mês.

## Para outras pessoas usarem
O bot atende qualquer pessoa que tenha o app. Mas, para outras pessoas abrirem o app, ele precisa estar publicado na internet (o GitHub Pages do projeto), junto com o `web/nuvem.json`.
