"""Versão de teste online: gera o arquivo com os dados do Radar (o mesmo formato de /api/mercado).

Roda no GitHub a cada 3 horas (.github/workflows/publicar.yml). Usa as mesmas buscas do servidor.py.
O que falhar fica com o valor da última vez (lido do site publicado), para a tela não ficar vazia.

Reserva: publicar/mercado-reserva.json (refazer de vez em quando no computador).
Uso: python publicar/gerar_mercado.py <arquivo de saída> [endereço do arquivo publicado]
"""
import json
import os
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import servidor as s  # noqa: E402

# Online não dá para buscar qualquer código na hora: vão as ações e fundos mais conhecidos.
CODIGOS = ["PETR4", "PETR3", "VALE3", "ITUB4", "BBDC4", "BBAS3", "ABEV3", "WEGE3", "B3SA3", "ITSA4", "MGLU3", "BBSE3",
           "SANB11", "BPAC11", "PRIO3", "SUZB3", "RENT3", "EGIE3", "TAEE11", "CMIG4", "SAPR11", "VIVT3",
           "RADL3", "LREN3", "GGBR4", "CSNA3", "KLBN11", "CXSE3", "BOVA11", "IVVB11", "SMAL11", "HASH11",
           "HGLG11", "KNRI11", "MXRF11", "XPML11", "VISC11", "BTLG11", "XPLG11", "HGRU11"]


def anterior(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": s.UA}), timeout=20) as r:
            return json.loads(r.read())
    except Exception:
        return {}


def tentar(nome, fn):
    try:
        return nome, fn(), None
    except Exception as e:
        print(f"[mercado] {nome}: {str(e)[:160]}", flush=True)
        return nome, None, True


def main():
    saida_arq = sys.argv[1]
    velho = anterior(sys.argv[2]) if len(sys.argv) > 2 else {}
    # sem valor da última vez (ex.: o Tesouro não respondeu ao GitHub): usa a cópia de reserva tirada no computador
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mercado-reserva.json"), encoding="utf-8") as f:
        for k, v in json.load(f).items():
            velho.setdefault(k, v)
    pedidos = ["^BVSP"] + CODIGOS
    with ThreadPoolExecutor(max_workers=6) as p:
        fontes = list(p.map(lambda k: tentar(k, s.FONTES[k]), s.FONTES))
        cots = list(p.map(lambda c: tentar(c, lambda: s.FONTE_COTACAO(c)), pedidos))
    out, erros, novos = {}, [], 0
    for k, v, erro in fontes:
        if v is not None:
            out[k], novos = v, novos + 1
        elif k in velho:
            out[k] = velho[k]
        if erro:
            erros.append(k)
    out["cotacoes"] = {}
    for c, v, erro in cots:
        if v is not None:
            out["cotacoes"][c], novos = v, novos + 1
        elif c in velho.get("cotacoes", {}):
            out["cotacoes"][c] = velho["cotacoes"][c]
        if erro:
            erros.append("cot:" + c)
    out["erros"], out["pendente"] = erros, False
    out["atualizadoEm"] = datetime.now().isoformat(timespec="minutes") if novos else velho.get("atualizadoEm")
    os.makedirs(os.path.dirname(os.path.abspath(saida_arq)), exist_ok=True)
    with open(saida_arq, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False)
    print(f"[mercado] {novos} dados novos, {len(erros)} falhas", flush=True)


if __name__ == "__main__":
    main()
