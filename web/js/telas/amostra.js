/* Mandar para a equipe a amostra de um extrato que o Tino não leu, ou não leu inteiro. Só o formato, nada da pessoa (mascara.js), e só depois do toque. */
import { $, ic, esc, toast } from '../util.js';
import { S } from '../estado.js';
import { nuvem } from '../bot.js';

let A = null, foi = '';   /* a que está na tela e a última que já foi */
export function amostraHtml({ texto, motivo, banco = S.D.extrato?.banco || '' }) {
  A = { texto, motivo, banco }; nuvem();   /* deixa o endereço pronto antes do toque */
  return `<div class="amostra" id="amostra"><p>Mande só o formato do arquivo e a gente ensina o Tino a ler. As letras viram x e os números viram 9: não vai nome, valor nem conta.</p>
    <details class="mais"><summary>Ver o que vai</summary><pre class="prob-amostra" tabindex="0">${esc(texto)}</pre></details>
    <div id="amostraFim" role="status">${foi === texto ? FOI() : ''}</div>${foi === texto ? '' : `<button type="button" class="btn btn-primario" data-acao="amostra-mandar">${ic('enviar', 18)}Enviar</button>`}</div>`;
}
const FOI = () => `<p class="status-meta ok">${ic('ok', 18)}<span><strong>Enviado, obrigado!</strong> A gente vai olhar.</span></p>`;
export async function mandarAmostra(b) {
  if (!A || b.disabled) return; const n = await nuvem(), a = A;
  if (!n?.amostra) return copiar(a);
  b.disabled = true;
  try {
    const r = await fetch(n.url + '/amostra', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a), signal: AbortSignal.timeout(15000) }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || 'Não consegui enviar agora. Tente de novo daqui a pouco.');
    foi = a.texto; if (A === a && $('#amostraFim')) { $('#amostraFim').innerHTML = FOI(); b.remove(); } else toast('Amostra enviada, obrigado!', 'ok');
  } catch (e) { b.disabled = false; toast(/fetch|network|load failed|abort|time/i.test(`${e.name} ${e.message}`) ? 'Não consegui enviar. Confira a internet e toque de novo.' : e.message, 'erro'); }
}
/* sem a nuvem nova: a pessoa manda por onde quiser */
async function copiar(a) {
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: 'Amostra de extrato para o Tino', text: a.texto }); await navigator.clipboard.writeText(a.texto); toast('Amostra copiada. Agora é só colar na mensagem.'); }
  catch (e) { if (e.name !== 'AbortError') toast('Não consegui copiar. Abra "Ver o que vai" e copie de lá.', 'erro'); }
}
