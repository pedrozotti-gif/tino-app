"""Instala (ou atualiza) o bot do Tino na Cloudflare e liga o Telegram nele.

Antes, crie o arquivo nuvem/segredos.json (ele NUNCA vai para o GitHub) assim:
    {"telegram": "<token que o BotFather deu>", "cloudflare": "<API token da Cloudflare>"}
Para o WhatsApp, acrescente o bloco "whatsapp" (passo a passo em nuvem/WHATSAPP.md). Sem ele, só o Telegram funciona.
O token da Cloudflare: My Profile > API Tokens > Create Token > modelo "Edit Cloudflare Workers",
e acrescente as permissões  Account > D1 > Edit  (é onde o bot guarda os dados)  e  Account > Workers AI > Read  (áudio e frases soltas).
Se a conta Cloudflare tiver mais de uma conta, ponha também "conta": "<Account ID>".

Depois rode:  python nuvem/instalar.py
O que ele faz: cria o banco de dados (D1) com a tabela do bot, envia o código do bot, liga o relógio das 9h, abre o endereço
workers.dev, avisa o Telegram para mandar as mensagens para lá e grava web/nuvem.json (endereço + nome do bot,
nada secreto) para o app saber onde falar. Pode rodar de novo quando o código do bot mudar.
Os tokens nunca são mostrados na tela.
"""
import json, re, secrets, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
NOME = "tino-app-bot"   # o Worker; "tino-bot" é do Tino pessoal, na mesma conta: nunca usar
BANCO = "tino-bot"      # o banco D1 (o Tino pessoal não usa D1)
API_CF = "https://api.cloudflare.com/client/v4"
TABELA = "CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, expira INTEGER)"   # igual a TABELA em bot.js
MODULOS = ["nuvem/bot.js", "nuvem/amigos.js", "nuvem/amostras.js", "nuvem/extrato-foto.js", "nuvem/casa.js", "web/js/mascara.js", "web/js/bancos.js", "nuvem/ia.js", "nuvem/conversa.js", "nuvem/zap.js", "nuvem/acoes.js", "nuvem/acertos.js", "nuvem/papo.js", "web/js/acoes.js", "web/js/boleto.js", "web/js/config.js", "web/js/planejar.js", "web/js/gastos.js", "web/js/calculos.js", "web/js/dia.js", "web/js/vida.js", "web/js/contas.js", "web/js/cartoes.js", "web/js/automatico.js", "web/js/amigos.js", "web/js/dividas.js", "web/js/bandeiras.js"]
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
        erro = (j.get("errors") or [{}])[0].get("message") or j.get("description") or (j["error"].get("message") if isinstance(j.get("error"), dict) else None) or f"HTTP {e.code}"
        raise RuntimeError(erro) from None


def cf(metodo, caminho, token, **k):
    return pedir(API_CF + caminho, metodo, token, **k).get("result")


def tg(token, metodo, corpo=None):
    return pedir(f"https://api.telegram.org/bot{token}/{metodo}", "POST", corpo=corpo or {})["result"]


GRAPH = "https://graph.facebook.com/v27.0"
MODELO = "tino_recado"
CAMPOS_ZAP = {"token": r"\S{40,}", "app": r"\d{6,20}", "app_chave": r"[a-f0-9]{32}", "conta": r"\d{6,20}", "numero": r"\d{6,20}", "pin": r"\d{6}"}


def meta(metodo, caminho, token, corpo=None):
    """fala com a Meta. O erro dela vem em inglês; o token nunca aparece"""
    try: return pedir(f"{GRAPH}/{caminho}", metodo, token, corpo=corpo)
    except RuntimeError as e: raise RuntimeError(str(e).replace(token, "***")) from None


def ler_zap(seg):
    z = seg.get("whatsapp")
    if not z: return None
    z = {k: str(z.get(k, "")).strip() for k in CAMPOS_ZAP}
    ruins = [k for k, r in CAMPOS_ZAP.items() if not re.fullmatch(r, z[k])]
    if ruins: sys.exit("No bloco whatsapp do segredos.json, confira: " + ", ".join(ruins) + ". Veja nuvem/WHATSAPP.md.")
    return z


def ligar_zap(z, url, confere):
    """registra o número, diz à Meta onde o bot está e pede a aprovação do recado. Devolve o número com DDI"""
    n = meta("GET", f"{z['numero']}?fields=display_phone_number,platform_type", z["token"])
    if n.get("platform_type") != "CLOUD_API": meta("POST", f"{z['numero']}/register", z["token"], {"messaging_product": "whatsapp", "pin": z["pin"]})
    dono = f"{z['app']}|{z['app_chave']}"
    for vez in range(4):   # o segredo novo leva alguns segundos para valer
        try: meta("POST", f"{z['app']}/subscriptions", dono, {"object": "whatsapp_business_account", "callback_url": url + "/zap", "verify_token": confere, "fields": "messages"}); break
        except RuntimeError:
            if vez == 3: raise
            time.sleep(5)
    meta("POST", f"{z['conta']}/subscribed_apps", z["token"], {})
    tem = meta("GET", f"{z['conta']}/message_templates?name={MODELO}&fields=name,status,category", z["token"]).get("data") or []
    m = next((x for x in tem if x.get("name") == MODELO), None)
    if not m:
        m = meta("POST", f"{z['conta']}/message_templates", z["token"], {"name": MODELO, "category": "UTILITY", "language": "pt_BR", "parameter_format": "POSITIONAL", "components": [
            {"type": "BODY", "text": "Oi, {{1}}! Este é o aviso que você pediu sobre as suas contas no Tino: {{2}} Para parar de receber, responda avisos.", "example": {"body_text": [["Ana", "Luz (R$ 120,00) vence hoje."]]}}]})
    print(f"WhatsApp ligado. Recado fora das 24 horas: {m.get('status', 'enviado')} ({m.get('category', 'UTILITY')}).")
    return re.sub(r"\D", "", n["display_phone_number"])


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

    dono = re.sub(r"\D", "", str(seg.get("dono", "")))
    if dono and not re.fullmatch(r"55\d{10,11}", dono): sys.exit("No segredos.json, o \"dono\" é o seu número com 55 e DDD. Ex.: 5511988887777.")
    z = ler_zap(seg); confere = secrets.token_urlsafe(32); zap = None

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
        meta_cf = {"main_module": MODULOS[0], "compatibility_date": "2026-12-01",
                "bindings": [{"type": "d1", "name": "DB", "id": banco},
                             {"type": "ai", "name": "AI"},   # áudio e frases soltas (nuvem/ia.js)
                             {"type": "secret_text", "name": "TG", "text": tok_tg},
                             {"type": "secret_text", "name": "SEGREDO", "text": segredo},
                             {"type": "plain_text", "name": "BOT", "text": bot}]}
        if z: meta_cf["bindings"] += [{"type": "secret_text", "name": k, "text": v} for k, v in (("ZAP_TOKEN", z["token"]), ("ZAP_APP", z["app_chave"]), ("ZAP_CONFERE", confere))] + [{"type": "plain_text", "name": "ZAP_ID", "text": z["numero"]}, {"type": "plain_text", "name": "ZAP_MODELO", "text": MODELO}]
        for k, v in (("CONTATO", seg.get("contato")), ("DONO", dono), ("SO_PRO", "1" if seg.get("so_pro") is True else None)):
            if v: meta_cf["bindings"].append({"type": "plain_text", "name": k, "text": str(v)})
        partes = [("metadata", None, "application/json", json.dumps(meta_cf).encode())]
        partes += [(m, m, "application/javascript+module", (RAIZ / m).read_bytes()) for m in MODULOS]
        corpo, tipo = multipart(partes)
        cf("PUT", f"/accounts/{conta}/workers/scripts/{NOME}", tok_cf, bruto=corpo, tipo=tipo)
        passo = "ligar o relógio das 9h"
        cf("PUT", f"/accounts/{conta}/workers/scripts/{NOME}/schedules", tok_cf, corpo=[{"cron": "0 12 * * *"}, {"cron": "3-58/5 * * * *"}])   # 12h UTC = 9h em Brasília; o outro entrega os avisos do Tino a dois
        passo = "abrir o endereço workers.dev"
        sub = (cf("GET", f"/accounts/{conta}/workers/subdomain", tok_cf) or {}).get("subdomain")
        if not sub: sub = cf("PUT", f"/accounts/{conta}/workers/subdomain", tok_cf, corpo={"subdomain": "tino-" + secrets.token_hex(3)})["subdomain"]
        cf("POST", f"/accounts/{conta}/workers/scripts/{NOME}/subdomain", tok_cf, corpo={"enabled": True, "previews_enabled": False})
        url = f"https://{NOME}.{sub}.workers.dev"
        passo = "ligar o Telegram no endereço novo"
        # o que chegou durante a troca fica na fila do Telegram e é entregue depois: ninguém perde gasto
        tg(tok_tg, "setWebhook", {"url": url + "/tg", "secret_token": segredo, "allowed_updates": ["message", "callback_query"], "drop_pending_updates": False})
        tg(tok_tg, "setMyCommands", {"commands": [{"command": c, "description": d} for c, d in COMANDOS]})
        if z: passo = "ligar o WhatsApp"; zap = ligar_zap(z, url, confere)
    except RuntimeError as e:
        sys.exit(f"Não consegui {passo}: {e}")
    (RAIZ / "web" / "nuvem.json").write_text(json.dumps({"url": url, "bot": bot, **({"zap": zap} if zap else {}), "desafio": 1, "amigos": 1, "amostra": 1, "extratoFoto": 1, "notinhaFoto": 1}, indent=1) + "\n", encoding="utf-8")
    print(f"Pronto. O bot está em {url}\nO app já sabe onde ele está (web/nuvem.json). Abra o Tino, Mais > Atalho e mensagens > Ligar no {'WhatsApp' if zap else 'Telegram'}.")
    if z and not dono: print("Falta o \"dono\" no segredos.json: sem ele, as amostras de extrato ficam guardadas e não chegam no seu WhatsApp.")


if __name__ == "__main__":
    main()
