/* "O Tino se paga": onde o dinheiro escapa (assinaturas, preços que subiram, cobranças repetidas) e quanto a pessoa
   já economizou cortando com a ajuda do Tino. As contas ficam em dores.js (vazamentos, horasDeVida). */
import { ic, esc, fmt, fmt0, plural, novoId } from '../util.js';
import { S } from '../estado.js';
import { hojeISO } from '../calculos.js';
import { topo, mudou, avisoLegal, mascote } from '../nucleo.js';
import { vazamentos, horasDeVida } from '../dores.js';

const M = v => `<span class="m">${fmt(v)}</span>`, M0 = v => `<span class="m">${fmt0(v)}</span>`;
const somaDias = (iso, n) => { const [a, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10); };
const horasTxt = v => { const H = horasDeVida(S.D, v); if (!H) return ''; return H.horas < 1 ? `${Math.max(1, Math.round(H.horas * 60))} min de trabalho` : H.horas < 16 ? `${String(H.horas).replace('.', ',')} h de trabalho` : `${String(H.dias).replace('.', ',')} dias de trabalho`; };

export function vVazamentos() {
  const h = hojeISO(), V = vazamentos(S.D, h), E = S.D.economias;
  const heroi = V.economizado > 0
    ? `<section class="card vz-heroi" aria-labelledby="hVz"><div class="vz-topo">${mascote('uau', 34)}<h2 id="hVz">O Tino já te ajudou a economizar</h2></div><p class="vz-num">${M0(V.economizado)}<span class="por-mes"> por ano</span></p><p>${plural(E.length, 'corte', 'cortes')} feitos por você. Esse dinheiro agora fica no seu bolso.</p></section>`
    : `<section class="card vz-heroi" aria-labelledby="hVz"><div class="vz-topo">${mascote('feliz', 34)}<h2 id="hVz">Onde o seu dinheiro escapa</h2></div><p>O Tino olha os seus gastos e aponta o que se repete todo mês, o que ficou mais caro e o que parece cobrado duas vezes. Cada corte que você fizer aparece aqui.</p></section>`;
  const assin = a => `<li class="vz-item"><div class="vz-cab"><strong>${esc(a.desc)}</strong><span class="m">${fmt(a.valor)}/mês</span></div>
    <p class="muted pequeno">${a.subiu ? `<span class="neg">Era ${fmt(a.subiu)}, subiu ${fmt(a.valor - a.subiu)}.</span> ` : ''}São ${M0(a.ano)} por ano${horasTxt(a.ano) ? `, ou ${horasTxt(a.ano)}` : ''}.</p>
    <div class="vz-acoes"><button type="button" class="btn" data-acao="vz-cancelei" data-k="${esc(a.chave)}">${ic('ok', 18)}Cancelei</button><button type="button" class="btn btn-fantasma" data-acao="vz-uso" data-k="${esc(a.chave)}">Ainda uso</button></div></li>`;
  const rep = r => `<li class="vz-item"><div class="vz-cab"><strong>${esc(r.desc)}</strong><span class="m">${r.vezes}× ${fmt(r.valor)}</span></div>
    <p class="muted pequeno">No mesmo dia (${+r.data.slice(8)}/${+r.data.slice(5, 7)}). Se foi cobrado duas vezes, peça o estorno no banco ou na loja.</p>
    <div class="vz-acoes"><button type="button" class="btn" data-acao="vz-apagar" data-k="${esc(r.chave)}">${ic('lixo', 18)}Anotei duas vezes: apagar</button><button type="button" class="btn btn-fantasma" data-acao="vz-uso" data-k="${esc(r.chave)}">Comprei mesmo</button></div></li>`;
  const sec = (id, tit, sub, html) => `<section class="card" aria-labelledby="${id}"><h2 id="${id}" class="vz-tit">${tit}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}${html}</section>`;
  const nada = !V.assinaturas.length && !V.repetidas.length;
  return `${topo('Assinaturas e cobranças', 'Assinaturas, preços que subiram e cobranças repetidas', `<button type="button" class="btn" data-ir="mais">${ic('voltar', 18)}Voltar</button>`)}<div class="tela-pilha entrar">
    ${heroi}
    ${V.aumentos.length ? sec('hVz1', V.aumentos.length === 1 ? '1 assinatura ficou mais cara' : `${V.aumentos.length} assinaturas ficaram mais caras`, 'Preço que sobe devagar quase ninguém nota.', `<ul class="vz-lista">${V.aumentos.map(assin).join('')}</ul>`) : ''}
    ${V.repetidas.length ? sec('hVz2', 'Parece cobrado duas vezes', '', `<ul class="vz-lista">${V.repetidas.map(rep).join('')}</ul>`) : ''}
    ${V.assinaturas.length ? sec('hVz3', 'O que se repete todo mês', `Somando tudo: ${M0(V.porAno)} por ano. Vale a pena cada uma?`, `<ul class="vz-lista">${V.assinaturas.filter(a => !a.subiu).map(assin).join('')}</ul>`) : ''}
    ${nada ? sec('hVz4', 'Nada escapando por enquanto', 'Quanto mais gastos anotados (ou extratos trazidos), mais o Tino encontra. Ele precisa de uns 2 meses para achar o que se repete.', `<button type="button" class="btn" data-ir="gastos">${ic('recibo', 18)}Ir para os gastos</button>`) : ''}
    ${E.length ? sec('hVz5', 'Seus cortes', '', `<ul class="vz-cortes">${E.slice().reverse().map(e => `<li><span>${esc(e.desc)}</span><span class="m pos">+${fmt0(e.valor * 12)}/ano</span></li>`).join('')}</ul>`) : ''}
  </div>${avisoLegal()}`;
}

export function vzCancelei(k) {
  const a = vazamentos(S.D, hojeISO()).assinaturas.find(x => x.chave === k); if (!a) return;
  mudou(`Boa! ${fmt0(a.ano)} por ano a mais no seu bolso.`, () => {
    S.D.economias = [...S.D.economias, { id: novoId(), desc: a.desc, valor: a.valor, data: hojeISO() }];
    S.D.sugestoes['vaz:' + k] = somaDias(hojeISO(), 400);
  });
}
export function vzUso(k) {
  mudou('Combinado, o Tino não pergunta de novo por um tempo.', () => { S.D.sugestoes['vaz:' + k] = somaDias(hojeISO(), 180); });
}
export function vzApagar(k) {
  const r = vazamentos(S.D, hojeISO()).repetidas.find(x => x.chave === k); if (!r) return;
  const tirar = new Set(r.ids.slice(1));
  mudou(`${plural(tirar.size, 'gasto repetido apagado', 'gastos repetidos apagados')}.`, () => { S.D.lancamentos = S.D.lancamentos.filter(l => !tirar.has(l.id)); });
}
