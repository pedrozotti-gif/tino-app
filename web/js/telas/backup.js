/* Backup e outros aparelhos: o cartão em Ajustes, a entrada "já uso em outro aparelho" e os diálogos do código.
   As contas e a nuvem ficam em cofre.js. */
import { ic, esc, campo, toast, baixarArquivo, plural } from '../util.js';
import { S } from '../estado.js';
import { abrirDialogo, fecharDialogo, app } from '../nucleo.js';
import * as K from '../cofre.js';
import { nuvem } from '../bot.js';

let TEM_NUVEM = null;   /* null = ainda não sabe; nuvem.json responde no começo */
nuvem().then(n => { TEM_NUVEM = !!n; });
export const temNuvem = () => TEM_NUVEM === true;
let LIDO = null;        /* backup conferido, esperando a pessoa escolher juntar ou trocar */

const haQuanto = ms => {
  const m = Math.round((Date.now() - ms) / 60e3);
  return m < 1 ? 'agora há pouco' : m < 60 ? `há ${plural(m, 'minuto', 'minutos')}` : m < 48 * 60 ? `há ${plural(Math.round(m / 60), 'hora', 'horas')}` : `há ${plural(Math.round(m / 1440), 'dia', 'dias')}`;
};
export function statusCofre() {
  const e = K.estadoCofre();
  if (!e.codigo) return null;
  if (e.erro) return { alerta: true, t: 'Backup pendente', x: e.erro };
  return { alerta: false, t: 'Backup em dia', x: e.em ? `Salvo na nuvem ${haQuanto(e.em)}.` : 'Salvando…' };
}

/* ---------- o cartão em Ajustes ---------- */
export function cartaoBackup() {
  const st = statusCofre(), cab = `<div class="card-cab"><h2 id="hBk">Backup e outros aparelhos</h2>${st ? `<span class="selo ${st.alerta ? 'vermelho' : 'verde'}">${st.alerta ? 'Pendente' : 'Ligado'}</span>` : ''}</div>`;
  if (st) return `<section class="card s12 c-backup" aria-labelledby="hBk">${cab}
    <p class="bk-status${st.alerta ? ' alerta' : ''}" role="status">${ic(st.alerta ? 'aviso' : 'ok', 18)}<span><strong>${st.t}.</strong> ${esc(st.x)}</span></p>
    <p class="muted">Seus dados vão trancados para a nuvem: só quem tem o código abre. Para usar em outro aparelho, abra o Tino lá e entre com o mesmo código.</p>
    <div class="dados-acoes"><button type="button" class="btn" data-acao="cofre-sync">${ic('atualizar', 18)}Sincronizar agora</button><button type="button" class="btn" data-acao="cofre-ver">${ic('cadeado', 18)}Ver meu código</button>
      <button type="button" class="btn btn-ghost" data-acao="cofre-desligar">Desligar neste aparelho</button><button type="button" class="btn btn-perigo" data-acao="cofre-apagar">${ic('lixo', 18)}Apagar o backup</button></div></section>`;
  if (TEM_NUVEM === false) return `<section class="card s12 c-backup" aria-labelledby="hBk">${cab}<p class="muted">Em breve: guardar seus dados na nuvem e usar o Tino no celular e no computador. Por enquanto, baixe uma cópia de vez em quando.</p></section>`;
  return `<section class="card s12 c-backup" aria-labelledby="hBk">${cab}
    <p class="muted">Hoje seus dados ficam só neste navegador: se limpar o navegador ou trocar de celular, perde tudo. Com o backup, eles ficam guardados trancados na nuvem e você usa o Tino no celular e no computador. <a class="link" href="privacidade.html">Como funciona</a></p>
    <div class="dados-acoes"><button type="button" class="btn btn-primario" data-acao="cofre-ligar">${ic('cadeado', 18)}Ligar o backup</button><button type="button" class="btn" data-acao="cofre-entrar">Já uso o Tino em outro aparelho</button></div></section>`;
}

/* ---------- diálogos ---------- */
const caixaCodigo = c => `<p class="bk-codigo m" id="bkCodigo" aria-label="Código: ${c.split('-').join(', ')}">${c.split('-').map(g => `<span>${g}</span>`).join('')}</p>`;
function mostrarCodigo(c, novo) {
  abrirDialogo(novo ? 'Backup ligado' : 'Seu código do backup', novo ? 'Seus dados já estão guardados. Agora guarde este código.' : '',
    `${caixaCodigo(c)}
    <p class="apoio bk-apoio">${ic('cadeado', 18)}<span>Este código é a única chave do seu backup. Sem ele, ninguém abre seus dados, nem o Tino. Se perder, não tem como recuperar.</span></p>
    <p class="muted">No outro aparelho, abra o Tino e toque em <strong>Já uso o Tino em outro aparelho</strong>.</p>
    <div class="dlg-rodape"><button type="button" class="btn" data-acao="cofre-baixar">${ic('baixar', 18)}Salvar num arquivo</button><button type="button" class="btn btn-primario" data-acao="cofre-copiar" data-foco>${ic('copiar', 18)}Copiar o código</button></div>`);
}
function abrirEntrar() {
  if (TEM_NUVEM === false) return toast('O backup ainda não está disponível.', 'erro');
  abrirDialogo('Entrar com o código', 'Use o código que aparece em Ajustes, no aparelho onde você já usa o Tino.', `<form data-form="cofre-entrar" novalidate>
    ${campo({ id: 'bk-cod', rotulo: 'Código do backup', ph: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX', attrs: 'autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="60"', dica: '32 letras e números. Pode colar do jeito que copiou.' })}
    <div class="dlg-rodape"><button type="submit" class="btn btn-primario">Entrar</button></div></form>`);
}
function escolherModo(b) {
  const D = S.D, n = D.lancamentos.length;
  abrirDialogo('Este aparelho já tem dados', `Aqui tem ${plural(n, 'gasto anotado', 'gastos anotados')}. O que fazer com eles?`, `<div class="bk-modos">
    <button type="button" class="opcao-grande" data-acao="cofre-modo" data-modo="juntar" data-foco><strong>Juntar os dois</strong><small>Fica tudo: o que está aqui e o que está no backup.</small></button>
    <button type="button" class="opcao-grande" data-acao="cofre-modo" data-modo="trocar"><strong>Ficar só com o backup</strong><small>O que está neste aparelho é trocado pelo backup.</small></button></div>`);
  LIDO = b;
}
async function entrar(b, modo) {
  try { await K.entrarCofre(b, modo); } catch (e) { return toast(e.message, 'erro'); }
  LIDO = null; fecharDialogo(); app.irPara('painel');
  toast(modo === 'juntar' ? 'Pronto: os dados dos dois aparelhos foram juntados.' : 'Pronto: seus dados chegaram.', 'ok');
}

/* ---------- ações e formulários (ligados em app.js) ---------- */
export const ACOES = {
  'cofre-ligar': async b => {
    if (!S.D.pronto) return toast('Monte o seu Tino primeiro.', 'erro');
    b.disabled = true;
    try { const c = await K.ligarCofre(); app.redesenhar(); mostrarCodigo(c, true); }
    catch (e) { toast(e.message, 'erro'); b.disabled = false; }
  },
  'cofre-entrar': () => abrirEntrar(),
  'cofre-ver': () => { const c = K.estadoCofre().codigo; if (c) mostrarCodigo(c, false); },
  'cofre-copiar': async () => {
    const c = K.estadoCofre().codigo; if (!c) return;
    try { await navigator.clipboard.writeText(c); toast('Código copiado. Guarde num lugar seguro.', 'ok'); }
    catch { toast('Não deu para copiar. Selecione o código e copie à mão.', 'erro'); }
  },
  'cofre-baixar': () => {
    const c = K.estadoCofre().codigo; if (!c) return;
    baixarArquivo('tino-codigo-do-backup.txt', `Código do backup do Tino\r\n\r\n${c}\r\n\r\nGuarde num lugar seguro. Quem tiver este código abre seus dados.\r\n`, 'text/plain;charset=utf-8');
    toast('Arquivo salvo. Guarde num lugar seguro.', 'ok');
  },
  'cofre-sync': async b => {
    b.disabled = true; const r = await K.sincronizarCofre(); b.disabled = false;
    if (r.ok) { toast(r.mudou ? 'Chegaram mudanças do outro aparelho.' : 'Tudo em dia.', 'ok'); app.redesenhar(); } else toast(r.erro, 'erro');
  },
  'cofre-modo': b => LIDO && entrar(LIDO, b.dataset.modo),
  'cofre-desligar': b => {
    if (!b.classList.contains('confirmar')) { b.classList.add('confirmar'); b.innerHTML = `${ic('aviso', 18)}Desligar mesmo? Guarde o código antes`; setTimeout(() => { if (b.isConnected) app.redesenhar(); }, 5000); return; }
    K.desligarCofre(); app.redesenhar(); toast('Backup desligado neste aparelho. O que está na nuvem continua lá.');
  },
  'cofre-apagar': async b => {
    if (!b.classList.contains('confirmar')) { b.classList.add('confirmar'); b.innerHTML = `${ic('aviso', 18)}Apagar da nuvem para sempre?`; setTimeout(() => { if (b.isConnected) app.redesenhar(); }, 5000); return; }
    b.disabled = true;
    try { await K.apagarCofre(); app.redesenhar(); toast('Backup apagado da nuvem. Seus dados continuam neste aparelho.'); }
    catch (e) { toast(e.message, 'erro'); b.disabled = false; }
  },
};
export const ENVIOS = {
  'cofre-entrar': async f => {
    const bt = f.querySelector('[type=submit]'); bt.disabled = true;
    try {
      const b = await K.lerBackup(f.querySelector('#bk-cod').value);
      if (K.vazio(S.D) || S.D.exemplo) await entrar(b, 'trocar'); else escolherModo(b);
    } catch (e) { toast(e.message, 'erro'); bt.disabled = false; f.querySelector('#bk-cod').focus(); }
  },
};
