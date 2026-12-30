/* Extrato em foto, print ou PDF escaneado. A imagem sai do aparelho para a IA da nuvem, então a pessoa precisa deixar antes.
   A IA só copia as linhas (nuvem/extrato-foto.js); data, valor e a conta do saldo são conferidos aqui. */
import { ic } from '../util.js';
import { nuvem } from '../bot.js';
import { hojeISO } from '../calculos.js';
import { lerData, lerValor, limpo } from '../gastos.js';

/* JPEG, PNG, WebP, GIF, BMP e as fotos do iPhone (HEIC) */
export const ehImagem = b => { const t = String.fromCharCode(...b.subarray(0, 12)); return (b[0] === 0xFF && b[1] === 0xD8) || t.startsWith('\x89PNG') || (t.startsWith('RIFF') && t.slice(8) === 'WEBP') || t.startsWith('GIF8') || (t.startsWith('BM') && b[5] === 0 && b[6] === 0) || (t.slice(4, 8) === 'ftyp' && /hei|hev|mif|avif/.test(t.slice(8))); };
/* um canvas vira JPEG leve, em base64 */
export function paraJpeg(c) { for (const q of [.88, .7, .5]) { const s = c.toDataURL('image/jpeg', q).split(',')[1]; if (s.length < 1_700_000) return s; } throw new Error('Essa imagem é grande demais. Tire um print menor.'); }
async function fotoParaJpeg(f) {
  let i; try { i = await createImageBitmap(f); } catch { throw new Error('Esse tipo de foto não abre aqui. Tire um print da tela do banco e mande o print.'); }
  const k = Math.min(1, 1400 / i.width, 2400 / i.height), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); i.close?.(); return paraJpeg(c);
}
const diaDe = (s, hoje) => { const t = limpo(s); if (/^hoje\b/.test(t)) return hoje; if (/^ontem\b/.test(t)) { const [a, m, d] = hoje.split('-').map(Number), x = new Date(a, m - 1, d - 1, 12); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; } return lerData(s, hoje); };
/* a prova é o saldo do começo e o do fim (ou o total da fatura), que lerExtrato confere: a IA só copia, nunca faz a conta.
   As páginas lidas viram o mesmo formato do PDF: { L, cartao, pronto, total, linhas, naoLi, foto } */
export function juntarPaginas(P, hoje) {
  const cartao = P.filter(p => p.tipo === 'fatura').length > P.length / 2, L = [], naoLi = P.flatMap(p => p.ruins || []), linhas = [];
  for (const p of P) {
    if (p.inicial) linhas.push(`Saldo inicial ${p.inicial}`);
    for (const l of p.linhas) {
      const data = diaDe(l.data, hoje), v = lerValor(l.valor); if (!data || !v) { naoLi.push(`${l.data} · ${l.desc} · ${l.valor}`); continue; }
      L.push({ data, v: l.sinal === '+' ? v : -v, desc: l.desc, certo: false });
    }
    if (p.final) linhas.push(`Saldo final ${p.final}`);
  }
  if (!L.length) throw new Error('Não consegui ler os lançamentos dessa foto. Tente mais de perto, reta e com luz.');
  const total = cartao ? P.map(p => lerValor(p.total)).find(v => v > 0) || null : null;
  return { L, cartao, pronto: true, conf: null, total, linhas, naoLi, foto: true, cortou: P.some(p => p.cortou) };
}

const pode = {};   /* já deixou nesta visita: as próximas vão direto (uma permissão para o extrato, outra para a notinha) */
export async function lerFotos(origem, semNuvem) {
  const n = await nuvem(); if (!n?.extratoFoto) throw new Error(semNuvem || 'O Tino lê o arquivo do banco (OFX, CSV, Excel ou PDF), não foto.');
  return pedirLeitura(n, 'extrato', Array.isArray(origem) ? origem : [await fotoParaJpeg(origem)], P => juntarPaginas(P, hojeISO()));
}
export const leNotinha = async () => !!(await nuvem().catch(() => null))?.notinhaFoto;
export async function lerFotoNotinha(f) {
  const n = await nuvem(); if (!n?.notinhaFoto) throw new Error('A leitura de foto está desligada agora. Dá para escrever os itens.');
  return pedirLeitura(n, 'notinha', [await fotoParaJpeg(f)], P => P[0]);
}
const TEXTOS = {
  extrato: ['Ler essa imagem com IA?', 'Para ler foto, print ou papel escaneado, a imagem vai para a IA da Cloudflare, a empresa que hospeda o Tino. A gente não guarda a imagem.', 'Ela pode mostrar nome e conta. Se preferir, corte antes. O arquivo OFX ou PDF do banco é lido só no seu aparelho.'],
  notinha: ['Ler a notinha com IA?', 'A foto vai para a IA da Cloudflare, a empresa que hospeda o Tino. A gente não guarda a imagem.', 'Se aparecer nome, CPF ou cartão, cubra ou corte antes.'],
};
async function pedirLeitura(n, oque, paginas, juntar) {
  const [tit, onde, cuidado] = TEXTOS[oque], para = new AbortController(); let pronto = null, falha = null;
  const d = document.createElement('dialog'); d.className = 'expandido'; d.setAttribute('aria-labelledby', 'hFoto');
  d.innerHTML = `<div class="exp-corpo"><div class="exp-cab"><div><h2 id="hFoto">${tit}</h2><p class="muted">${onde}</p><p class="muted">${cuidado}</p></div></div>
    <p class="foto-fim status-meta" role="status" hidden></p>
    <div class="dlg-rodape"><button type="button" class="btn btn-ghost">Cancelar</button><button type="button" class="btn btn-primario">${ic('ok', 18)}Pode ler</button></div></div>`;
  const [nao, sim] = d.querySelectorAll('.dlg-rodape .btn'), st = d.querySelector('.foto-fim');
  const ler = async () => {
    pode[oque] = true; sim.hidden = true; st.hidden = false; const P = [];
    try {
      for (const [i, imagem] of paginas.entries()) {
        st.textContent = paginas.length > 1 ? `Lendo a página ${i + 1} de ${paginas.length}...` : 'Lendo a imagem. Leva até 1 minuto...';
        const r = await fetch(n.url + '/extrato-foto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(oque === 'extrato' ? { imagem } : { imagem, oque }), signal: para.signal }), j = await r.json().catch(() => ({}));
        /* uma capa ou página sem lançamento no meio do PDF não estraga o resto */
        if (r.status === 422 && paginas.length > 1) continue;
        if (!r.ok) throw new Error(j.erro || 'Não consegui ler agora. Tente de novo daqui a pouco.'); P.push(j);
      }
      pronto = juntar(P);
    } catch (e) { falha = /fetch|network|load failed/i.test(e.message) ? new Error('Não consegui enviar a imagem. Confira a internet e tente de novo.') : e; }
    d.close();
  };
  await new Promise(ok => { d.addEventListener('close', () => { para.abort(); d.remove(); ok(); }); nao.onclick = () => d.close(); sim.onclick = ler; document.body.append(d); d.showModal(); if (pode[oque]) ler(); else sim.focus(); });
  if (pronto) return pronto; throw falha?.name === 'AbortError' || !falha ? Object.assign(new Error('Tudo bem, a imagem não foi lida.'), { calmo: true }) : falha;
}
