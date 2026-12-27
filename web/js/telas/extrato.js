/* O extrato do banco: o lembrete de trazer e o guia de como baixar em cada banco (textos em bancos.js). */
import { $, ic, esc, fmtData, plural, toast } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO } from '../calculos.js';
import { lembreteExtrato } from '../gastos.js';
import { BANCOS, CONFERIDO, faturaDe } from '../bancos.js';
import { abrirDialogo, mudou } from '../nucleo.js';

/* no celular, filtrar por .ofx pode deixar o arquivo apagado na lista. Sem filtro, o Tino confere o que veio */
export const ACEITA = matchMedia('(pointer: coarse)').matches ? '' : 'accept=".ofx,.csv,.txt,.pdf,.xls,.xlsx,.zip"';
const somaDias = (iso, n) => { const [a, m, d] = iso.split('-').map(Number), x = new Date(a, m - 1, d + n), p = v => String(v).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`; };

/* ---------- lembrete ---------- */
export function textoLembrete() {
  const l = lembreteExtrato(S.D, hojeISO()); if (!l) return null;
  if (l.tipo === 'primeiro') return { t: 'Traga os gastos de uma vez', x: 'Um arquivo do banco já vem com tudo o que você gastou no período. O ideal é começar com uns 3 meses.' };
  return { t: `Faz ${plural(l.dias, 'dia', 'dias')} que você não traz o extrato`, x: `${l.desde ? `Baixe de ${fmtData(l.desde)} até ontem. ` : ''}O que já está aqui não entra duas vezes.` };
}
export function faixaLembrete() {
  const l = textoLembrete(); if (!l) return '';
  return `<div class="lembrete">${ic('subir', 20)}<div><strong>${l.t}</strong><p>${l.x}</p></div><div class="lembrete-ac"><button type="button" class="btn" data-acao="extrato-guia">Trazer o extrato</button><button type="button" class="link" data-acao="extrato-depois">Agora não</button></div></div>`;
}
export function lembrarDepois() {
  const n = lembreteExtrato(S.D, hojeISO())?.tipo === 'primeiro' ? 30 : 7;
  mudou(`Certo, lembro de novo em ${n} dias.`, () => { S.D.extrato.depois = somaDias(hojeISO(), n); });
}

/* ---------- guia ---------- */
let banco = null;   // durante as perguntas ainda não há onde guardar
const lista = l => `<ol>${l.map(x => `<li><span>${x}</span></li>`).join('')}</ol>`;
function passos() {
  const b = BANCOS.find(x => x.id === (banco || S.D.extrato.banco)); if (!b) return '';
  return `<span class="selo roxo guia-onde">${b.onde === 'celular' ? 'Pelo app, no celular' : b.onde ? 'Pelo site, no computador' : 'Pelo app ou pelo site'}</span><h3>Extrato da conta</h3>${lista(b.conta)}<h3>Fatura do cartão</h3>${lista(faturaDe(b))}
    <p class="muted pequeno">A conta mostra só o pagamento da fatura. Para ver as compras do cartão, traga os dois arquivos.${b.onde === 'computador' ? ' Se você usa o Tino no celular, mande o arquivo para o seu próprio e-mail e abra por lá.' : ''}</p>${b.obs ? `<p class="status-meta falta">${ic('aviso', 18)}<span>${b.obs}</span></p>` : ''}
    <p class="muted pequeno">O Tino lê OFX, CSV, Excel e PDF. Se puder escolher, prefira OFX: ele vem mais completo. Os nomes dos botões podem mudar: conferimos em ${CONFERIDO}.</p>`;
}
export const guiaBancos = () => `<div class="guia-b"><fieldset><legend>Qual é o seu banco?</legend><div class="chips">${BANCOS.map(b => `<label class="chip-radio"><input type="radio" name="banco" value="${b.id}" ${b.id === (banco || S.D.extrato.banco) ? 'checked' : ''}><span>${b.nome}</span></label>`).join('')}</div></fieldset><div class="guia-p" id="guiaPassos" aria-live="polite">${passos()}</div></div>`;
/* o arquivo não abriu: o que fazer agora, e um jeito de mostrar o formato à equipe sem mandar nada da pessoa */
let amostra = '';
export function abrirProblema(e) {
  if (!e.amostra) return toast(e.message, 'erro');
  const b = BANCOS.find(x => x.id === (banco || S.D.extrato.banco)); amostra = `Banco: ${b?.nome || 'não informado'}\nArquivo: ${e.amostra}`;
  abrirDialogo('Não consegui ler esse arquivo', esc(e.message), `<h3 class="of-sub">Tente assim</h3><ol class="prob-passos"><li>Baixe o mesmo período em outro formato. OFX é o que vem mais completo.</li><li>Confira se é o extrato da conta ou a fatura, e não um comprovante.</li></ol>
    <button type="button" class="btn" data-acao="extrato-guia">${ic('ajuda', 18)}Ver como baixar no meu banco</button>
    <h3 class="of-sub">Ajude a gente a ler o seu banco</h3><p>Esta amostra mostra só o formato. As letras viraram x e os números viraram 9: não tem nome, valor nem conta.</p>
    <details class="mais"><summary>Ver a amostra</summary><pre class="prob-amostra" tabindex="0">${esc(amostra)}</pre></details>
    <p class="muted pequeno">Nada foi enviado. Você escolhe se quer mandar, para o contato que está em <a href="privacidade.html" target="_blank" rel="noopener">Privacidade</a>.</p>
    <div class="dlg-rodape"><button type="button" class="btn btn-ghost" data-acao="fechar-dialogo">Fechar</button><button type="button" class="btn btn-primario" data-acao="amostra-mandar">${ic('compartilhar', 18)}Mandar a amostra</button></div>`);
}
export async function mandarAmostra() {
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: 'Amostra de extrato para o Tino', text: amostra }); await navigator.clipboard.writeText(amostra); toast('Amostra copiada. Agora é só colar na mensagem.'); }
  catch (e) { if (e.name !== 'AbortError') toast('Não consegui copiar. Abra "Ver a amostra" e copie de lá.', 'erro'); }
}
export function escolherBanco(id) { banco = id; if (S.D.pronto) { S.D.extrato.banco = id; salvar(); } $('#guiaPassos').innerHTML = passos(); }
export function abrirGuia() {
  abrirDialogo('Trazer o extrato', 'Baixe o arquivo no banco e abra aqui. Ele é lido no seu aparelho e não é enviado a ninguém.', `${guiaBancos()}<div class="dlg-rodape"><button type="button" class="btn btn-ghost" data-acao="fechar-dialogo">Fechar</button><label class="btn btn-primario arq">${ic('subir', 18)}Já baixei, abrir o arquivo<input type="file" id="x-extrato" ${ACEITA}></label></div>`);
}
