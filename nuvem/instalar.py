"""Instala (ou atualiza) o bot do Tino na Cloudflare e liga o Telegram nele.

Antes, crie o arquivo nuvem/segredos.json (ele NUNCA vai para o GitHub) assim:
    {"telegram": "<token que o BotFather deu>", "cloudflare": "<API token da Cloudflare>"}
O token da Cloudflare: My Profile > API Tokens > Create Token > modelo "Edit Cloudflare Workers",
e acrescente as permissões  Account > D1 > Edit  (é onde o bot guarda os dados)  e  Account > Workers AI > Read  (áudio e frases soltas).
Se a conta Cloudflare tiver mais de uma conta, ponha também "conta": "<Account ID>".

Depois rode:  python nuvem/instalar.py
O que ele faz: cria o banco de dados (D1) com a tabela do bot, envia o código do bot, liga o relógio das 9h, abre o endereço
workers.dev, avisa o Telegram para mandar as mensagens para lá e grava web/nuvem.json (endereço + nome do bot,
nada secreto) para o app saber onde falar. Pode rodar de novo quando o código do bot mudar.
Os tokens nunca são mostrados na tela.
"""
import json, re, secrets, sys, urllib.error, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
NOME = "tino-app-bot"   # o Worker; "tino-bot" é do Tino pessoal, na mesma conta: nunca usar
BANCO = "tino-bot"      # o banco D1 (o Tino pessoal não usa D1)
API_CF = "https://api.cloudflare.com/client/v4"
TABELA = "CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, expira INTEGER)"   # igual a TABELA em bot.js
MODULOS = ["nuvem/bot.js", "nuvem/ia.js", "nuvem/conversa.js", "web/js/planejar.js", "web/js/gastos.js", "web/js/calculos.js", "web/js/dia.js", "web/js/vida.js", "web/js/contas.js", "web/js/cartoes.js", "web/js/automatico.js", "web/js/amigos.js", "web/js/bandeiras.js"]
COMANDOS = [("hoje", "Quanto ainda dá para gastar hoje"), ("saldo", "Quanto tenho na conta"), ("gastei", "Quanto gastei hoje e no mês"),
            ("posso", "Posso comprar? Ex.: /posso 120"),
            ("contas", "As próximas contas a vencer"), ("desfazer", "Apaga o último gasto anotado"),
            ("avisos", "Liga ou desliga a mensagem das 9h"), ("ajuda", "Tudo o que o Tino sabe fazer")]


def pedir(url, metodo="GET", token=None, corpo=None, bruto=None, tipo=None):
    cab, dados = {}, None
    if token: cab["Authorization"] = f"Bearer {token}"
    if corpo is not None: dados, cab["Content-Type"] = json.dumps(corpo).encode(), "application/json"
    elif bruto is not None: dados, cab["Content-Type"] = bruto, tipo
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=dados, headers=cab, method=metodo), timeout=60) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try: j = json.loads(e.read())
        except ValueError: j = {}
        erro = (j.get("errors") or [{}])[0].get("message") or j.get("description") or f"HTTP {e.code}"
        raise RuntimeError(erro) from None


def cf(metodo, caminho, token, **k):
    return pedir(API_CF + caminho, metodo, token, **k).get("result")


def tg(token, metodo, corpo=None):
    return pedir(f"https://api.telegram.org/bot{token}/{metodo}", "POST", corpo=corpo or {})["result"]


def multipart(partes):
    fronteira = "tino" + secrets.token_hex(12)
    b = bytearray()
    for nome, arquivo, tipo, dados in partes:
        b += f"--{fronteira}\r\nContent-Disposition: form-data; name=\"{nome}\"".encode()
        if arquivo: b += f"; filename=\"{arquivo}\"".encode()
        b += f"\r\nContent-Type: {tipo}\r\n\r\n".encode() + dados + b"\r\n"
    b += f"--{fronteira}--\r\n".encode()
    return bytes(b), f"multipart/form-data; boundary={fronteira}"


def main():
    arq = RAIZ / "nuvem" / "segredos.json"
    if not arq.exists():
        sys.exit("Falta o arquivo nuvem/segredos.json. Veja as instruções no começo deste arquivo.")
    seg = json.loads(arq.read_text(encoding="utf-8"))
    tok_tg, tok_cf = str(seg.get("telegram", "")).strip(), str(seg.get("cloudflare", "")).strip()
    if not re.fullmatch(r"\d{6,12}:[A-Za-z0-9_-]{30,50}", tok_tg): sys.exit("O token do Telegram não parece certo. Copie de novo do BotFather.")
    if not re.fullmatch(r"[A-Za-z0-9_-]{30,80}", tok_cf): sys.exit("O token da Cloudflare não parece certo. Crie em My Profile > API Tokens, modelo Edit Cloudflare Workers.")

    passo = "falar com o Telegram"
    try:
        bot = tg(tok_tg, "getMe")["username"]; print(f"Bot do Telegram: @{bot}")
        passo = "achar a sua conta Cloudflare"
        conta = str(seg.get("conta", "")).strip()
        if not conta:
            contas = cf("GET", "/accounts?per_page=5", tok_cf) or []
            if len(contas) != 1: sys.exit("Achei " + str(len(contas)) + " contas. Ponha \"conta\": \"<Account ID>\" no segredos.json.")
            conta = contas[0]["id"]
        passo = "criar o banco de dados (D1). Confira se o token tem a permissão D1 > Edit"
        bancos = cf("GET", f"/accounts/{conta}/d1/database?name={BANCO}", tok_cf) or []
        banco = next((x["uuid"] for x in bancos if x.get("name") == BANCO), None) or cf("POST", f"/accounts/{conta}/d1/database", tok_cf, corpo={"name": BANCO})["uuid"]
        cf("POST", f"/accounts/{conta}/d1/database/{banco}/query", tok_cf, corpo={"sql": TABELA})
        passo = "enviar o código do bot"
        segredo = secrets.token_urlsafe(32)   # o Telegram manda junto; quem não tem, não entra
        meta = {"main_module": MODULOS[0], "compatibility_date": "2026-12-01",
                "bindings": [{"type": "d1", "name": "DB", "id": banco},
                             {"type": "ai", "name": "AI"},   # áudio e frases soltas (nuvem/ia.js)
                             {"type": "secret_text", "name": "TG", "text": tok_tg},
                             {"type": "secret_text", "name": "SEGREDO", "text": segredo},
                             {"type": "plain_text", "name": "BOT", "text": bot}]}
        partes = [("metadata", None, "application/json", json.dumps(meta).encode())]
        partes += [(m, m, "application/javascript+module", (RAIZ / m).read_bytes()) for m in MODULOS]
        corpo, tipo = multipart(partes)
        cf("PUT", f"/accounts/{conta}/workers/scripts/{NOME}", tok_cf, bruto=corpo, tipo=tipo)
        passo = "ligar o relógio das 9h"
        cf("PUT", f"/accounts/{conta}/workers/scripts/{NOME}/schedules", tok_cf, corpo=[{"cron": "0 12 * * *"}])   # 12h UTC = 9h em Brasília
        passo = "abrir o endereço workers.dev"
        sub = (cf("GET", f"/accounts/{conta}/workers/subdomain", tok_cf) or {}).get("subdomain")
        if not sub: sub = cf("PUT", f"/accounts/{conta}/workers/subdomain", tok_cf, corpo={"subdomain": "tino-" + secrets.token_hex(3)})["subdomain"]
        cf("POST", f"/accounts/{conta}/workers/scripts/{NOME}/subdomain", tok_cf, corpo={"enabled": True, "previews_enabled": False})
        url = f"https://{NOME}.{sub}.workers.dev"
        passo = "ligar o Telegram no endereço novo"
        tg(tok_tg, "setWebhook", {"url": url + "/tg", "secret_token": segredo, "allowed_updates": ["message", "callback_query"], "drop_pending_updates": True})
        tg(tok_tg, "setMyCommands", {"commands": [{"command": c, "description": d} for c, d in COMANDOS]})
    except RuntimeError as e:
        sys.exit(f"Não consegui {passo}: {e}")
    (RAIZ / "web" / "nuvem.json").write_text(json.dumps({"url": url, "bot": bot, "desafio": 1}, indent=1) + "\n", encoding="utf-8")
    print(f"Pronto. O bot está em {url}\nO app já sabe onde ele está (web/nuvem.json). Abra o Tino, Mais > Atalho e Telegram > Ligar no Telegram.")


if __name__ == "__main__":
    main()
