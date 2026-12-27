"""Tino (versão para venda): servidor local do protótipo.

Entrega as telas (pasta web/) e os dados públicos do mercado em /api/mercado.
NÃO recebe nem guarda dados do usuário: no protótipo eles ficam só no navegador.

Uso: python servidor.py            (abre o navegador)
     python servidor.py --sem-janela
Porta: variável TINO_PORTA (padrão 47900).
"""
import csv
import io
import json
import os
import re
import sys
import threading
import time
import urllib.parse
import urllib.request
import webbrowser
from concurrent.futures import ThreadPoolExecutor, wait
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

RAIZ = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(RAIZ, "web")
CACHE = os.path.join(RAIZ, "cache", "mercado.json")
PORTA = int(os.environ.get("TINO_PORTA", "47900"))
HOST = "127.0.0.1"
VALIDADE = 3 * 60 * 60            # os dados valem 3 horas
ESPERA_ERRO = 10 * 60             # código sem cotação: só tenta de novo depois de 10 minutos
ESPERA_RESPOSTA = 2.5             # quanto cada pedido espera antes de responder com o que já tem
ESPERA_FORCAR = 60                # "Atualizar" no máximo uma vez por minuto
CODIGO = re.compile(r"^[A-Z]{4}\d{1,2}[A-Z]?$")
MAX_CODIGOS = 80
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Tino/0.1"
TIPOS = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
         ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".woff2": "font/woff2", ".json": "application/json", ".webmanifest": "application/manifest+json"}
CSP = ("default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://*.workers.dev; object-src 'none'; "
       "base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
trava = threading.Lock()


# ---------------------------------------------------------------- mercado
def baixar(url, timeout=20, faixa=None, tentativas=3):
    for n in range(tentativas):
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
        if faixa:
            req.add_header("Range", faixa)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception:
            if n == tentativas - 1:
                raise
            time.sleep(1.5 * (n + 1))


def sgs(serie, n=1, dias=None):
    """Série do SGS do Banco Central: os n últimos valores (máx. 20) ou os últimos `dias` dias."""
    base = f"https://api.bcb.gov.br/dados/serie/bcdata.sgs.{serie}/dados"
    if dias:
        ini = datetime.fromtimestamp(time.time() - dias * 86400).strftime("%d/%m/%Y")
        url = f"{base}?formato=json&dataInicial={ini}&dataFinal={datetime.now().strftime('%d/%m/%Y')}"
    else:
        url = f"{base}/ultimos/{min(n, 20)}?formato=json"
    pontos = json.loads(baixar(url))
    return [{"data": p["data"], "valor": float(p["valor"])} for p in pontos]


def br_para_iso(d):
    dia, mes, ano = d.split("/")
    return f"{ano}-{mes}-{dia}"


def selic():
    serie = sgs(432, dias=900)
    atual = serie[-1]
    anterior = next((p for p in reversed(serie) if p["valor"] != atual["valor"]), None)
    desde = atual
    for p in reversed(serie):
        if p["valor"] != atual["valor"]:
            break
        desde = p
    return {"valor": atual["valor"], "data": br_para_iso(atual["data"]),
            "anterior": anterior["valor"] if anterior else None, "desde": br_para_iso(desde["data"])}


def cdi():
    p = sgs(12, 1)[-1]
    return {"valor": round(((1 + p["valor"] / 100) ** 252 - 1) * 100, 2), "data": br_para_iso(p["data"])}


def ultimo(serie):
    p = sgs(serie, 1)[-1]
    return {"valor": p["valor"], "data": br_para_iso(p["data"])}


def mensal(serie):
    try:
        pts = sgs(serie, dias=760)
    except Exception:
        pts = sgs(serie, 20)
    return sorted(({"data": br_para_iso(p["data"]), "valor": p["valor"]} for p in pts), key=lambda x: x["data"])


def dolar():
    pts = sgs(1, dias=100)
    return {"valor": pts[-1]["valor"], "data": br_para_iso(pts[-1]["data"]), "historico": [p["valor"] for p in pts]}


def buscar_focus():
    base = "https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais"
    out = {}
    for ind, extra in (("Selic", ""), ("IPCA", "%20and%20baseCalculo%20eq%200")):
        url = (f"{base}?$top=20&$filter=Indicador%20eq%20'{ind}'{extra}&$orderby=Data%20desc"
               "&$format=json&$select=Indicador,Data,DataReferencia,Mediana")
        vals = json.loads(baixar(url))["value"]
        if not vals:
            continue
        ultima = vals[0]["Data"]
        out[ind.lower()] = {"data": ultima, "anos": {v["DataReferencia"]: round(v["Mediana"], 2)
                                                     for v in vals if v["Data"] == ultima}}
    return out


def buscar_tesouro():
    url = ("https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a59-8184-7676580c81e3/"
           "resource/796d2059-14e9-44e3-80c9-2d9e30b405c1/download/precotaxatesourodireto.csv")
    bruto = baixar(url, timeout=40, faixa="bytes=0-150000").decode("latin-1", errors="replace")
    linhas = bruto.splitlines()[:-1]  # a última pode estar cortada
    leitor = csv.reader(io.StringIO("\n".join(linhas)), delimiter=";")
    next(leitor, None)
    titulos = []
    for c in leitor:
        if len(c) < 8:
            continue
        try:
            titulos.append({"tipo": c[0], "vencimento": br_para_iso(c[1]), "dataBase": br_para_iso(c[2]),
                            "taxa": float(c[3].replace(",", ".")), "pu": float(c[5].replace(",", ".")),
                            "puBase": float(c[7].replace(",", "."))})
        except (ValueError, IndexError):
            continue
    if not titulos:
        raise ValueError("arquivo do Tesouro sem dados")
    ultima = max(t["dataBase"] for t in titulos)
    return {"data": ultima, "titulos": [t for t in titulos if t["dataBase"] == ultima]}


def buscar_cotacao(ticker):
    simbolo = ticker if ticker.startswith("^") else ticker.upper() + ".SA"
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(simbolo)}?range=6mo&interval=1d"
    res = json.loads(baixar(url))["chart"]["result"][0]
    meta = res["meta"]
    fech = [round(x, 2) for x in res["indicators"]["quote"][0]["close"] if x is not None]
    preco = meta.get("regularMarketPrice") or (fech[-1] if fech else None)
    anterior = fech[-2] if len(fech) >= 2 and abs(fech[-1] - preco) < 0.005 else (fech[-1] if fech else None)
    return {"preco": preco, "anterior": anterior,
            "hora": datetime.fromtimestamp(meta.get("regularMarketTime", time.time())).isoformat(timespec="minutes"),
            "historico": fech[-90:]}


# Fonte das cotações. O Yahoo é um acesso NÃO oficial: serve só para o protótipo.
# Antes de vender, trocar esta função por uma fonte contratada (mesmo formato de retorno).
FONTE_COTACAO = buscar_cotacao


# Cada fonte é buscada em paralelo e tem a própria validade: uma lenta ou fora do ar não segura as outras.
FONTES = {"selic": selic, "cdi": cdi, "ipca12m": lambda: ultimo(13522), "ipcaMensal": lambda: mensal(433), "cdiMensal": lambda: mensal(4391),
          "poupanca": lambda: ultimo(195), "dolar": dolar, "focus": buscar_focus, "tesouro": buscar_tesouro}
piscina = ThreadPoolExecutor(max_workers=12)
em_voo = {}          # chave -> Future: dois pedidos iguais esperam a mesma busca


def ler_cache():
    try:
        with open(CACHE, encoding="utf-8") as f:
            c = json.load(f)
        return c if isinstance(c.get("dados"), dict) and isinstance(c.get("ts"), dict) else {"dados": {}, "ts": {}, "erros": {}}
    except Exception:
        return {"dados": {}, "ts": {}, "erros": {}}


cache = ler_cache()


def gravar_cache():
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    tmp = CACHE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False)
    os.replace(tmp, CACHE)


def buscar(chave):
    """Roda numa thread. O que falhar mantém o último valor bom e tenta de novo em 10 minutos."""
    try:
        v, erro = (FONTE_COTACAO(chave[4:]) if chave.startswith("cot:") else FONTES[chave]()), None
    except Exception as e:
        v, erro = None, str(e)[:160]
        print(f"[mercado] {chave}: {erro}", flush=True)
    with trava:
        agora = time.time()
        if erro is None:
            cache["dados"][chave], cache["ts"][chave] = v, agora
            cache["erros"].pop(chave, None)
            cache["atualizadoEm"] = datetime.now().isoformat(timespec="minutes")
        else:
            cache["ts"][chave] = agora - VALIDADE + ESPERA_ERRO
            cache["erros"][chave] = erro
        em_voo.pop(chave, None)
        try:
            gravar_cache()
        except OSError as e:
            print(f"[mercado] cache: {e}", flush=True)


def mercado(codigos, forcar=False):
    """Espera no máximo ESPERA_RESPOSTA e devolve o que já chegou. `pendente` avisa a tela para perguntar de novo."""
    pedidos = ["^BVSP"] + codigos
    chaves = list(FONTES) + ["cot:" + c for c in pedidos]
    with trava:
        agora = time.time()
        for k in chaves:
            idade = agora - cache["ts"].get(k, 0)
            if k not in em_voo and (idade > VALIDADE or (forcar and idade > ESPERA_FORCAR)):
                em_voo[k] = piscina.submit(buscar, k)
        esperar = [em_voo[k] for k in chaves if k in em_voo]
    if esperar:
        wait(esperar, timeout=ESPERA_RESPOSTA)
    with trava:
        d = cache["dados"]
        saida = {k: d[k] for k in FONTES if k in d}
        saida["cotacoes"] = {c: d["cot:" + c] for c in pedidos if "cot:" + c in d}
        saida["erros"] = [k for k in chaves if k in cache["erros"]]
        saida["pendente"] = any(k in em_voo for k in chaves)
        saida["atualizadoEm"] = cache.get("atualizadoEm")
        return saida


# ---------------------------------------------------------------- servidor
class Handler(BaseHTTPRequestHandler):
    server_version = "Tino"
    sys_version = ""

    def log_message(self, *a):
        pass

    def responder(self, codigo, corpo, tipo="application/json; charset=utf-8", extra=None):
        if not isinstance(corpo, bytes):
            corpo = json.dumps(corpo, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        for k, v in (("Content-Type", tipo), ("Content-Length", str(len(corpo))), ("Cache-Control", "no-cache"),
                     ("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "no-referrer"), ("Content-Security-Policy", CSP), ("Accept-Ranges", "bytes"), *(extra or {}).items()):
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(corpo)

    def do_GET(self):
        if self.headers.get("Host", "") not in (f"127.0.0.1:{PORTA}", f"localhost:{PORTA}"):
            return self.responder(403, {"erro": "host"})
        caminho, _, query = self.path.partition("?")
        if caminho == "/api/mercado":
            q = urllib.parse.parse_qs(query)
            cods = [x for x in q.get("codigos", [""])[0].upper().split(",") if CODIGO.match(x)]
            try:
                return self.responder(200, mercado(sorted(set(cods))[:MAX_CODIGOS], "forcar" in q))
            except Exception as e:
                print("[mercado]", e, flush=True)
                return self.responder(502, {"erro": "sem dados do mercado"})
        rel = urllib.parse.unquote(caminho).lstrip("/") or "index.html"
        alvo = os.path.realpath(os.path.join(WEB, rel))
        tipo = TIPOS.get(os.path.splitext(alvo)[1].lower())
        if not alvo.startswith(os.path.realpath(WEB) + os.sep) or not tipo or not os.path.isfile(alvo):
            return self.responder(404, {"erro": "não encontrado"})
        with open(alvo, "rb") as f:
            corpo = f.read()
        faixa = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range", ""))   # vídeo: o navegador pede em pedaços para poder pular
        if faixa and int(faixa[1]) < len(corpo):
            a = int(faixa[1]); b = min(int(faixa[2] or len(corpo) - 1), len(corpo) - 1)
            if b >= a:
                return self.responder(206, corpo[a:b + 1], tipo, {"Content-Range": f"bytes {a}-{b}/{len(corpo)}"})
        self.responder(200, corpo, tipo)

    do_HEAD = do_GET


class Servidor(ThreadingHTTPServer):
    allow_reuse_address = os.name != "nt"   # no Windows, True deixaria dois servidores na mesma porta
    daemon_threads = True
    request_queue_size = 128   # o app pede dezenas de arquivos de uma vez; com a fila padrão (5) o Windows recusava alguns e a tela não abria


def main():
    url = f"http://{HOST}:{PORTA}/"
    try:
        srv = Servidor((HOST, PORTA), Handler)
    except OSError:
        print(f"O Tino já está aberto em {url}")
        if "--sem-janela" not in sys.argv:
            webbrowser.open(url)
        return
    print(f"Tino aberto em {url}  (Ctrl+C para fechar)", flush=True)
    if "--sem-janela" not in sys.argv:
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
