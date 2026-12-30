/* Peças usadas por todas as telas: navegação, topo, diálogo e o "salvar com desfazer". */
import { $, ic, esc, toast } from './util.js';
import { S, salvar, copia, restaurar } from './estado.js';
import { carteira, hojeISO, mesDe } from './calculos.js';
import { precoDe } from './mercado.js';
import { CONFIG } from './config.js';

/* app.js preenche estas funções; assim as telas não dependem dele */
export const app = { irPara: () => {}, redesenhar: () => {}, atualizarMercado: async () => {} };

export const VIEWS = [
  /* as 5 abas do menu (embaixo no celular, ao lado no computador). O botão + fica por cima, em todas */
  { id: 'painel', nome: 'Hoje', icone: 'sol', principal: true },
  { id: 'gastos', nome: 'Meus gastos', curto: 'Gastos', icone: 'recibo', principal: true },
  { id: 'racha', nome: 'Dividir com amigos', curto: 'Dividir', icone: 'pessoas', principal: true },
  { id: 'guardar', nome: 'Guardar', icone: 'moeda', principal: true },
  { id: 'perfil', nome: 'Meu perfil', curto: 'Perfil', icone: 'pessoas', principal: true },
  { id: 'mais', nome: 'Mais', icone: 'pontos', principal: true },
  /* telas que moram dentro de uma aba: não aparecem no menu, abrem pela própria aba */
  { id: 'mes', nome: 'Meu mês', dentro: 'painel' },
  { id: 'contas', nome: 'Contas a pagar', dentro: 'gastos' },
  { id: 'cartoes', nome: 'Cartão', dentro: 'gastos' },
  { id: 'raiox', nome: 'Gastos por categoria', dentro: 'gastos' },
  { id: 'planogastos', nome: 'Plano de gastos', dentro: 'gastos' },
  { id: 'role', nome: 'Rolê', dentro: 'racha' },
  { id: 'dois', nome: 'Tino a dois', dentro: 'racha' },
  { id: 'auto', nome: 'Atalho e mensagens', dentro: 'mais' },
  { id: 'vazamentos', nome: 'Assinaturas e cobranças', dentro: 'mais' },
  { id: 'salario', nome: 'Renda que varia', dentro: 'mais' },
  { id: 'futuro', nome: 'Daqui a 10 anos', dentro: 'mais' },
  { id: 'desafios', nome: 'Desafios de guardar', dentro: 'guardar' },
  { id: 'plano', nome: 'Meu plano', dentro: 'guardar' },
  { id: 'dividas', nome: 'Dívidas', dentro: 'guardar' },
  { id: 'onde', nome: 'Onde guardar', dentro: 'guardar' },
  { id: 'aporte', nome: 'Guardar dinheiro', dentro: 'guardar' },
  { id: 'carteira', nome: 'Onde está o dinheiro', dentro: 'guardar' },
  { id: 'metas', nome: 'Objetivos', dentro: 'guardar' },
  { id: 'metasano', nome: 'Metas do ano', dentro: 'guardar' },
  { id: 'fechar', nome: 'Fechar o mês', dentro: 'mais' },
  { id: 'concluido', nome: 'Mês fechado', dentro: 'mais' },
  { id: 'historico', nome: 'Histórico', dentro: 'mais' },
  { id: 'movimentos', nome: 'Movimentações', dentro: 'mais' },
  { id: 'retro', nome: 'Retrospectiva', dentro: 'mais' },
  { id: 'radar', nome: 'Juros, inflação e dólar', dentro: 'mais' },
  { id: 'comparar', nome: 'Comparador', dentro: 'mais' },
  { id: 'aprenda', nome: 'Aprenda', dentro: 'mais' },
  { id: 'ajustes', nome: 'Ajustes', dentro: 'mais' },
];
export const MENU = VIEWS.filter(v => !v.dentro);
/* no computador, o menu do lado também leva direto às telas mais usadas, com o nome do que fazem */
/* abas no alto de uma tela. lista: [[id, nome], ...] */
export const abas = (lista, atual, rotulo) => `<nav class="abas" aria-label="${rotulo}">${lista.map(([id, n]) => `<button type="button" data-ir="${id.split('/')[0]}"${id.includes('/') ? ` data-arg="${id.split('/')[1]}"` : ''} ${id === atual ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</nav>`;

export const minhaCarteira = () => carteira(S.D, precoDe);

export function topo(titulo, sub = '', acoes = '') {
  const priv = document.body.classList.contains('privado'), escuro = document.documentElement.dataset.tema === 'escuro';
  const rT = escuro ? 'Usar o tema claro' : 'Usar o tema escuro', rP = priv ? 'Mostrar valores' : 'Esconder valores';
  return `<div class="topo"><div><h1 id="tituloView" tabindex="-1">${titulo}</h1>${sub ? `<p>${sub}</p>` : ''}</div>
    <div class="topo-acoes">${acoes}<button type="button" class="btn btn-icone" data-acao="tutorial" aria-label="Como usar esta tela" title="Como usar esta tela">${ic('ajuda')}</button><button type="button" class="btn btn-icone so-grande" data-acao="tema" aria-label="${rT}" title="${rT}">${ic(escuro ? 'sol' : 'lua')}</button><button type="button" class="btn btn-icone" data-acao="privacidade" aria-label="${rP}" title="${rP}">${ic(priv ? 'olhoFechado' : 'olho')}</button></div></div>
    ${S.D.exemplo ? `<div class="aviso-topo aviso-exemplo">${ic('info', 18)}<span><strong>Exemplo:</strong> números inventados.</span><button type="button" class="btn btn-p btn-primario" data-acao="sair-exemplo">Montar a minha</button></div>` : ''}`;
}
/* o Tino: o símbolo da marca com rosto. Expressões: feliz, calmo, atento, preocupado, uau */
let nMasc = 0;
const BOCAS = { feliz: 'M22 38Q32 48 42 38', calmo: 'M24 39Q32 44.5 40 39', atento: 'M25 41H39', preocupado: 'M24 44Q32 36.5 40 44' };
export function mascote(expr = 'feliz', s = 56) {
  const id = 'tg' + ++nMasc, boca = expr === 'uau' ? '<ellipse cx="32" cy="41.5" rx="4" ry="5" fill="#1E1433"/>' : `<path d="${BOCAS[expr] || BOCAS.feliz}" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>`;
  const sobr = expr === 'atento' || expr === 'preocupado' ? `<path d="${expr === 'preocupado' ? 'M18 21.5L27 19M46 21.5L37 19' : 'M18 19.5L27 21M46 19.5L37 21'}" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="mascote m-${expr}" width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="8" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#A57CFF"/><stop offset=".55" stop-color="#7C3AED"/><stop offset="1" stop-color="#5B1FC9"/></linearGradient></defs>
    <rect x="3" y="4" width="58" height="57" rx="19" fill="url(#${id})"/><ellipse cx="24" cy="29" rx="4.4" ry="5.6" fill="#fff"/><ellipse cx="40" cy="29" rx="4.4" ry="5.6" fill="#fff"/><circle cx="25" cy="30.5" r="2.3" fill="#1E1433"/><circle cx="41" cy="30.5" r="2.3" fill="#1E1433"/>${sobr}${boca}<circle cx="51" cy="38" r="4.2" fill="#5EF2C2"/></svg>`;
}
export const vazio = (icone, titulo, texto, acao = '') => `<div class="vazio vazio-guia"><span class="vazio-ic">${mascote('calmo', 64)}<span class="vazio-selo">${ic(icone, 16)}</span></span><strong>${titulo}</strong><p>${texto}</p>${acao}</div>`;
/* palavra que se explica ao tocar. t = nome no glossário do Aprenda */
export const termo = (t, texto = t) => `<button type="button" class="termo" data-acao="termo" data-t="${t}" aria-label="${texto}: o que é">${texto}</button>`;
export const avisoLegal = () => `<p class="aviso-legal">${CONFIG.avisoLegal}</p>`;
export const semMercado = () => S.carregandoMercado ? '<p class="muted" role="status">Buscando os dados do mercado…</p>'
  : vazio('radar', 'Sem dados do mercado agora', 'Confira a internet e tente de novo. Seus investimentos continuam salvos.', `<button type="button" class="btn" data-acao="atualizar-mercado">${ic('atualizar', 18)}Tentar de novo</button>`);

/* ---------- diálogo ---------- */
let origem = null;
export function abrirDialogo(titulo, sub, html, largo = false) {
  const d = $('#dialogo');
  if (!d.open) origem = document.activeElement;
  soltarToast();
  d.classList.toggle('largo', largo);
  d.innerHTML = `<div class="exp-corpo"><div class="exp-cab"><div><h2 id="dlgTitulo">${titulo}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}</div><button type="button" class="icone-redondo" data-acao="fechar-dialogo" aria-label="Fechar">${ic('xis', 18)}</button></div>${html}</div>`;
  if (!d.open) d.showModal();
  ($('[data-foco]', d) || $('input:not([type=hidden]), select', d))?.focus();
}
export const soltarToast = () => document.body.append($('#toast'));
export function fecharDialogo() { const d = $('#dialogo'); if (d.open) d.close(); }
export function devolverFoco() { if (origem?.isConnected) origem.focus(); origem = null; }

/* ---------- toda mudança passa por aqui: salva, redesenha e oferece "Desfazer" ---------- */
export function mudou(msg, fn, { desdeMes = null, fechar = true, ir = null } = {}) {
  const antes = copia();
  fn();
  /* mexer no passado invalida as fotos guardadas daquele mês em diante */
  if (desdeMes) Object.keys(S.D.fotos).forEach(m => { if (m >= desdeMes) delete S.D.fotos[m]; });
  const ok = salvar();
  if (ok) app.confirmou?.();
  if (fechar) fecharDialogo();
  if (ir) app.irPara(...ir); else app.redesenhar();
  if (!ok && S.travado) return toast('O Tino foi atualizado em outra aba. Feche e abra de novo: esta mudança não foi salva.', 'erro');
  if (!ok) return toast('Não consegui salvar neste navegador. Baixe uma cópia em Ajustes antes de fechar.', 'erro');
  if (msg) toast(msg, 'ok', { rotulo: 'Desfazer', fn: () => { restaurar(antes); app.redesenhar(); toast('Pronto, voltou como estava.'); } });
}
/* guarda o total do mês, para o gráfico não depender de preços antigos */
export function guardarFoto() {
  if (!S.MERC || !S.D.movimentos.length || S.D.exemplo) return;
  const C = minhaCarteira(), mes = mesDe(hojeISO()), total = Math.round(C.total * 100) / 100;
  if (S.D.fotos[mes]?.total !== total) { S.D.fotos[mes] = { total }; salvar(); }
}
export const tagClasse = c => c ? `<span class="tag"><i style="background:var(--${c.cor})"></i>${esc(c.nome)}</span>` : '';
