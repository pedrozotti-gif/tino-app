"""Liga o site do Tino na Cloudflare Pages (meutino.pages.dev). Rode uma vez:  python nuvem/ligar_site.py

Usa o mesmo nuvem/segredos.json do bot. O que ele faz:
  1. cria o projeto "meutino" na Cloudflare Pages (se ainda não existir);
  2. guarda o token e o número da conta como segredos do repositório no GitHub (pelo gh), para o GitHub
     publicar o site sozinho a cada mudança e a cada 3 horas (dados do Radar).
O token precisa da permissão  Account > Cloudflare Pages > Edit  (além das do bot).
Os tokens nunca são mostrados na tela.
"""
import json, re, subprocess, sys, urllib.error, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PROJETO = "meutino"
REPO = "pedrozotti-gif/tino-app"
API_CF = "https://api.cloudflare.com/client/v4"
SEM_PERMISSAO = ("O token da Cloudflare não tem permissão para a Cloudflare Pages.\n"
                 "Na Cloudflare: My Profile > API Tokens > o token do Tino > Edit > Add more >\n"
                 "Account > Cloudflare Pages > Edit > Continue > Update token. O token continua o mesmo; rode este arquivo de novo.")


def cf(metodo, caminho, token, corpo=None):
    cab = {"Authorization": f"Bearer {token}"}
    dados = None
    if corpo is not None: dados, cab["Content-Type"] = json.dumps(corpo).encode(), "application/json"
    try:
        with urllib.request.urlopen(urllib.request.Request(API_CF + caminho, data=dados, headers=cab, method=metodo), timeout=60) as r:
            return json.loads(r.read() or b"{}").get("result"), 200
    except urllib.error.HTTPError as e:
        try: j = json.loads(e.read())
        except ValueError: j = {}
        return (j.get("errors") or [{}])[0].get("message") or f"HTTP {e.code}", e.code


def segredo_github(nome, valor):
    r = subprocess.run(["gh", "secret", "set", nome, "--repo", REPO], input=valor, text=True, capture_output=True)
    if r.returncode != 0:
        sys.exit(f"Não consegui guardar {nome} no GitHub. Confira se o gh está logado (gh auth status).")


def main():
    arq = RAIZ / "nuvem" / "segredos.json"
    if not arq.exists(): sys.exit("Falta o arquivo nuvem/segredos.json (o mesmo do bot).")
    seg = json.loads(arq.read_text(encoding="utf-8"))
    tok = str(seg.get("cloudflare", "")).strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]{30,80}", tok): sys.exit("O token da Cloudflare no segredos.json não parece certo.")

    conta = str(seg.get("conta", "")).strip()
    if not conta:
        contas, st = cf("GET", "/accounts?per_page=5", tok)
        if st != 200 or not isinstance(contas, list) or len(contas) != 1:
            sys.exit("Não achei uma conta só. Ponha \"conta\": \"<Account ID>\" no segredos.json.")
        conta = contas[0]["id"]

    proj, st = cf("GET", f"/accounts/{conta}/pages/projects/{PROJETO}", tok)
    if st in (401, 403): sys.exit(SEM_PERMISSAO)
    if st != 200:
        proj, st = cf("POST", f"/accounts/{conta}/pages/projects", tok, {"name": PROJETO, "production_branch": "main"})
        if st in (401, 403): sys.exit(SEM_PERMISSAO)
        if st != 200: sys.exit(f"A Cloudflare não criou o projeto: {proj}")
    endereco = proj.get("subdomain") or f"{PROJETO}.pages.dev"

    segredo_github("CLOUDFLARE_API_TOKEN", tok)
    segredo_github("CLOUDFLARE_ACCOUNT_ID", conta)
    print(f"Pronto. O projeto está criado: https://{endereco}\n"
          "O GitHub já pode publicar lá. Avise o Claude para enviar as mudanças.")


if __name__ == "__main__":
    main()
