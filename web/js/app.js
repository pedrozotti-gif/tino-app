/* Liga tudo: navegação (com endereço e botão voltar), eventos e carga inicial */
import { $, $$, ic, esc, toast, parseValor, semAcento } from './util.js';
import { S, carregar, salvar, modelo, exemplo, restaurar, copia, codigoOk } from './estado.js';
import { carregarMercado } from './mercado.js';
import { focoRosca } from './graficos.js';
import * as VV from './vivos.js';
import { app, VIEWS, MENU, mudou, fecharDialogo, devolverFoco, soltarToast, guardarFoto, avisoLegal } from './nucleo.js';
import * as F from './formularios.js';
import * as K from './comeco.js';
import { vHoje } from './telas/hoje.js';
import * as H from './telas/hoje.js';
import * as B from './telas/bolsos.js';
import * as R from './telas/retro.js';
import './movimento.js';
import './roda.js';
import * as MP from './telas/montar.js';
import * as A from './telas/amigos.js';
import * as AU from './telas/automatico.js';
import { estadoBot } from './bot.js';
import { atalhoLigado } from './atalho.js';
const BOT_LIGADO = () => { const b = estadoBot(); return !!(b.chave && (b.ligado || b.pedido)); };
import * as VZ from './telas/vazamentos.js';
import * as VI from './telas/vida.js';
import * as PO from './telas/postar.js';
import * as OF from './telas/ofensiva.js';
import * as DS from './telas/desafio.js';
import * as ST from './story.js';
import * as PF from './telas/perfil.js';
import * as OG from './telas/onde.js';
import { vCarteira, vAporte, vMovimentos, vMetas, mudarAporte, refazerAporte, filtrarMov, simular, mudarViver } from './telas/dinheiro.js';
import { vRadar, vComparar, refazerComparador, compararValor } from './telas/mercado.js';
import { vAprenda } from './telas/aprenda.js';
import { vAjustes, exportar, exportarCsv, abrirCopias, voltarCopia } from './telas/ajustes.js';
import { guardarCopia, listarCopias, pedirPermanencia } from './copias.js';
import * as P from './telas/plano.js';
import * as M from './telas/fechar.js';
import * as E from './telas/gastos.js';
import * as PG from './telas/planogastos.js';
import * as X from './telas/extrato.js';
import * as Q from './telas/contas.js';
import * as V from './telas/dividas.js';
import { esconderSugestao } from './telas/sugestoes.js';
import { guardei } from './guia.js';
import * as T from './tutorial.js';
import { proximoPasso, mostraPrimeiros } from './telas/primeiros.js';
import { APRENDA } from './aprenda.js';
import { hojeISO } from './calculos.js';
import { CONFIG } from './config.js';
import * as BK from './telas/backup.js';
import * as CF from './cofre.js';
import * as CC from './telas/cartoes.js';
import * as TN from './tino.js';
import * as DO from './telas/dois.js';
import * as DC from './telas/descobrir.js';
import { sincronizarDois, ouvintes as ouvintesDois } from './dois.js';

const TELAS = { perfil: PF.vPerfil, onde: OG.vOnde, painel: vHoje, mes: H.vMes, guardar: B.vGuardar, mais: DC.vMais, racha: A.vAmigos, role: A.vRole, dois: DO.vDois, auto: AU.vAuto, vazamentos: VZ.vVazamentos, salario: VI.vSalario, futuro: VI.vFuturo, desafios: VI.vDesafios, retro: R.vRetro, metasano: R.vMetasAno, contas: Q.vContas, cartoes: CC.vCartoes, dividas: V.vDividas, gastos: E.vGastos, raiox: E.vRaioX, planogastos: PG.vPlanoGastos, fechar: M.vFechar, concluido: M.vConcluido, historico: M.vHistorico, plano: P.vPlano, carteira: vCarteira, aporte: vAporte, movimentos: vMovimentos, metas: vMetas, radar: vRadar, comparar: vComparar, aprenda: vAprenda, ajustes: vAjustes };
let atual = 'painel', arg = null;

/* ---------- marca ---------- */
const simbolo = () => '<img class="simbolo" src="marca/app/simbolo-128.png?v=3" alt="" width="36" height="36">';
const palavra = '<svg class="palavra" viewBox="2 2 136 56" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="6.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 40C16 35 23 21 25 7C20 21 16 37 19.5 46C23 54 34 45 41 29C38 38 36.5 47 41 50C46 53 54 42 58 29C58 37 56 45 54 52C58 40 66 28 73 29C80 30.5 72 44 76 50C80 54 88 47 93 38C97 29 108 25.5 113.5 32C119 40 113 52 103 52C93 52 91 41 98 34.5C105 29 118 38 133 28"/><path d="M8 23.5C20 23 32 20.5 41.5 15.5"/></g><g transform="translate(52 12.2) scale(1)"><circle cy=".8" r="6.2" fill="#C27C0E"/><circle r="5.6" fill="#FFC64F"/><circle r="3.47" fill="none" stroke="#C27C0E" stroke-width="1.3"/></g></svg>';
const logo = id => `<span class="marca" role="img" aria-label="${CONFIG.nome}">${simbolo(id)}${palavra}</span>`;

/* ---------- navegação ---------- */
function renderNav() {
  const curto = innerWidth <= 760, fechado = document.body.classList.contains('menu-fechado') && !curto;
  let aqui = VIEWS.find(v => v.id === atual)?.dentro || atual;
  document.body.dataset.area = aqui; document.body.dataset.tela = atual;
  if (atual === 'dois' && !curto) aqui = 'dois';
  const novoDois = atual !== 'dois' && S.D.pronto && DO.temNovidade() ? curto ? 'racha' : 'dois' : '';
  const b = v => `<button type="button"${v.classe ? ` class="${v.classe}"` : ''} data-ir="${v.id}" ${v.id === aqui ? 'aria-current="page"' : ''} ${fechado ? `title="${v.nome}"` : ''}>${v.id === 'perfil' ? PF.fotoMenu() : ic(v.icone, 22)}<span>${curto && v.principal ? v.curto || v.nome : v.nome}${novoDois === v.id ? DO.PONTO : ''}</span></button>`;
  $('#nav').innerHTML = MENU.map(v => b(v) + (v.id === 'racha' && !curto ? b({ id: 'dois', nome: 'Tino a dois', icone: 'coracao', classe: 'nav-atalho' }) : '') + (curto && v === MENU[(MENU.length >> 1) - 1] ? '<span class="nav-vao" aria-hidden="true"></span>' : '')).join('');   /* só as 6 áreas: o resto mora dentro delas e em Mais */
  const m = $('#btnMenu'), t = fechado ? 'Abrir o menu' : 'Recolher o menu';
  m.innerHTML = ic('recolher', 22) + `<span>${t}</span>`; m.setAttribute('aria-label', t); m.setAttribute('aria-expanded', String(!fechado));
  /* o rodapé só fala quando há algo a avisar sobre o mercado */
  const bk = BK.statusCofre();
  $('#ladoRodape').innerHTML = `${S.carregandoMercado ? '<span class="status"><i></i>Atualizando o mercado…</span>' : S.MERC ? '' : '<span class="status alerta"><i></i>Mercado sem dados</span>'}${bk ? `<button type="button" class="status status-bk${bk.alerta ? ' alerta' : ''}" data-ir="ajustes" title="${esc(bk.x)}"><i></i>${bk.t}</button>` : '<span class="status"><i></i>Salvo neste navegador</span>'}`;
}
/* Investir tem outra cara, e outro tutorial, para quem ainda está no passo a passo */
const chaveTut = () => atual === 'aporte' && mostraPrimeiros() ? 'comecar' : atual;
const endereco = () => '#' + atual + (arg ? '/' + arg : '');
/* o aviso da CVM fica só onde se fala de plano e de onde guardar, sempre no rodapé */
const COM_AVISO = new Set(['mes', 'guardar', 'plano', 'onde', 'futuro', 'aporte', 'carteira', 'comparar', 'metas', 'metasano', 'radar', 'aprenda', 'fechar', 'dividas', 'salario']);
function desenhar(animar) {
  if (animar && S.D.pronto) DC.usou('ir', atual);
  const comeco = !S.D.pronto, y = scrollY;
  document.body.classList.toggle('no-comeco', comeco);
  $('#conteudo').innerHTML = comeco ? K.vComeco(logo('c')) : TELAS[atual](arg) + (COM_AVISO.has(atual) ? avisoLegal() : '');
  if (!animar) $$('.entrar, .anima-rosca, .etapa').forEach(e => e.classList.remove('entrar', 'anima-rosca', 'etapa-anima'));
  if (comeco) document.title = CONFIG.nome;
  else { renderNav(); if (atual === 'retro') R.depoisRetro(arg); if (atual === 'painel') { H.depoisHoje(animar); OF.depoisHoje(); DC.depoisDica(); } if (atual === 'mes') { OF.depoisHoje(); DC.depoisDica(); } setTimeout(DS.talvezConvite, 0); setTimeout(PF.talvezSeguir, 0); setTimeout(DO.talvezConviteDois, 0); if (atual === 'guardar') B.depoisGuardar(animar); TN.montarVivo(atual, animar); if (atual !== 'metasano') R.sairMetas(); if (atual === 'metas') simular(); document.title = `${VIEWS.find(v => v.id === atual).nome} · ${CONFIG.nome}`; }
  const tut = !comeco && T.temTutorial(atual) && !(atual === 'plano' && !S.D.guia) && !(atual === 'aprenda' && arg && arg !== 'palavras');
  if (!tut) $('[data-acao="tutorial"]')?.remove();
  if (animar) { T.cancelarTutorial(); if (tut) T.talvezTutorial(chaveTut()); scrollTo(0, 0); ($('.q-form input:not([type=file]):not([type=radio])') || $('.q-dentro #cTit') || $('#tituloView, #cTit'))?.focus({ preventScroll: true }); } else { scrollTo(0, y); T.ajustarTutorial(); }
  if (!comeco) VV.ligar($('#conteudo'));
  if (!comeco && atual !== 'retro') window.Movimento.tela($('#conteudo'), { abriu: !!animar });
}
app.irPara = (v, a = null) => { if (!(v in TELAS)) return; fecharDialogo(); P.largarPlano(); V.largarDividas(); atual = v; arg = a; if (location.hash !== endereco()) history.pushState(null, '', endereco()); desenhar(true); };
/* redesenha sem perder o foco do teclado (volta para o mesmo botão, se ele ainda existir) */
/* segurou o botão até encher */
app.segurou = b => { if (b.dataset.acao === 'divida-quitei') V.quiteiDivida(b.dataset.id); };
app.anotar = txt => E.abrirAnotar(txt);
app.editarLanc = id => E.abrirLanc(id);
app.novoDesejo = preco => B.abrirDesejo(null, preco);
app.redesenhar = () => {
  const el = document.activeElement, k = el && $('#conteudo').contains(el) ? el.id ? '#' + CSS.escape(el.id) : el.dataset.acao ? `[data-acao="${el.dataset.acao}"]${el.dataset.id ? `[data-id="${CSS.escape(el.dataset.id)}"]` : ''}` : null : null;
  desenhar(false); if (k) $(k)?.focus({ preventScroll: true });
};
app.atualizarMercado = async (forcar = false) => {
  let ok = false;
  for (let i = 0; i < 25; i++) {
    const p = carregarMercado(forcar && !i); if (S.D.pronto) renderNav();
    ok = await p; mostrarMercado();
    if (!ok || !S.MERC?.pendente) break;
    await new Promise(r => setTimeout(r, 800));
  }
  if (S.carregandoMercado) { S.carregandoMercado = false; mostrarMercado(); }
  return ok;
};
function mostrarMercado() {
  guardarFoto();
  /* não mexe na tela enquanto a pessoa digita nela */
  const digitando = atual === 'fechar' || atual === 'raiox' || (atual === 'plano' && !S.D.guia) || $('#dialogo').open || document.activeElement?.matches?.('#conteudo input, #conteudo select, #conteudo textarea');
  if (S.D.pronto && !digitando) app.redesenhar(); else if (S.D.pronto) renderNav();
}
/* atalhos de fora (ícone do app, app Atalhos do iPhone): #anotar, #colar?t=texto, #posso, #novo. Abrem o diálogo sobre a tela Hoje */
const ATALHOS = { anotar: t => E.abrirAnotar(t), colar: t => AU.abrirColar(t), posso: () => A.abrirPosso(), novo: () => A.abrirNovo(), importar: abrirCompartilhado };
/* o arquivo que veio do "Compartilhar" do app do banco (sw.js guardou). Lido uma vez e apagado */
async function abrirCompartilhado() {
  try {
    const r = await (await caches.open('tino-entrada')).match('./entrada'); await caches.delete('tino-entrada'); if (!r) return;
    app.irPara('gastos'); await E.abrirImportacao(new File([await r.blob()], decodeURIComponent(r.headers.get('X-Nome') || 'arquivo')));
  } catch (e) { toast(e.message || 'Não consegui abrir esse arquivo.', 'erro'); }
}
function atalhoDoEndereco() {
  const m = location.hash.match(/^#(anotar|colar|posso|novo|importar)(?:\?t=(.*))?$/); if (!m || !S.D.pronto) return null;
  let t = ''; try { t = decodeURIComponent((m[2] || '').replace(/\+/g, ' ')).slice(0, 2000); } catch { t = ''; }
  history.replaceState(null, '', '#painel'); return () => ATALHOS[m[1]](t);
}
function lerEndereco() { const [v, a] = location.hash.slice(1).split('/'); atual = v in TELAS ? v : 'painel'; arg = a || null; }

/* ---------- preferências da tela ---------- */
const pref = (k, v) => { try { localStorage.setItem('tino-app:' + k, v); } catch (e) { /* segue sem guardar */ } };
const lerPref = k => { try { return localStorage.getItem('tino-app:' + k); } catch (e) { return null; } };

const confirmar = new Map();
function pedirDeNovo(b, chave, texto) {
  if (confirmar.has(chave)) { clearTimeout(confirmar.get(chave)); confirmar.delete(chave); return true; }
  const antes = b.innerHTML; b.classList.add('confirmar'); b.innerHTML = ic('aviso', 18) + texto;
  confirmar.set(chave, setTimeout(() => { confirmar.delete(chave); if (b.isConnected) { b.classList.remove('confirmar'); b.innerHTML = antes; } }, 5000));
  return false;
}
function trocarTudo(novo, msg) {
  const antes = copia(), era = S.D; S.D = novo; const ok = salvar(); K.reiniciarComeco();
  fecharDialogo(); if (novo.pronto) app.irPara('painel'); else desenhar(true);
  if (!ok) toast('Não consegui salvar neste navegador.', 'erro');
  else if (era.pronto && !era.exemplo) toast(msg, 'ok', { rotulo: 'Desfazer', fn: () => { restaurar(antes); app.irPara('painel'); } }); else if (msg) toast(msg);
  if (novo.pronto) app.atualizarMercado();
}

/* ---------- perguntas do plano ----------
   No primeiro acesso cada pergunta entra no histórico do navegador, para o botão voltar dele funcionar. */
function passoNoHistorico(p) { if (!S.D.pronto) history.pushState({ q: p }, '', location.hash || '#'); }
const limparPasso = () => history.replaceState(null, '', location.hash || '#');
function respondeu(id, v) {
  if (S.D.guia) return P.salvarPergunta(id, v);
  if (!P.avancar(id, v)) return;
  if (P.fluxoNoFim()) return entrarNoTino();
  passoNoHistorico(P.passoFluxo()); desenhar(true);
}
/* respondeu tudo: salva o plano. No primeiro acesso a pessoa cai no painel; em "Meu plano", vê o plano ali mesmo */
function entrarNoTino() {
  const novo = !S.D.pronto; P.usarPlano(novo); if (novo) { limparPasso(); DC.comecouHoje(); }
  app.irPara(novo ? 'painel' : 'plano'); if (novo) app.atualizarMercado(); else toast('Plano salvo.');
}

/* ---------- cliques ---------- */
const ACOES = {
  ...PF.ACOES, ...ST.ACOES, ...DC.ACOES,
  'fechar-dialogo': fecharDialogo,
  'tema': () => { const n = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'; document.documentElement.dataset.tema = n; pref('tema', n); app.redesenhar(); },
  'tutorial': () => T.abrirTutorial(chaveTut()), 'tutorial-de-novo': () => { T.recomecarTutorial(); toast('Pronto. Cada tela vai se explicar de novo.'); T.talvezTutorial(chaveTut()); },
  'termo': b => T.abrirTermo(b, APRENDA.glossario),
  'pri-ok': b => { if (!S.D.passos.includes(b.dataset.id)) S.D.passos.push(b.dataset.id); salvar(); desenhar(false); const p = $('#pri-' + proximoPasso(b.dataset.id)); p?.scrollIntoView({ block: 'center' }); $('summary', p)?.focus({ preventScroll: true }); },
  'pri-ocultar': () => mudou('Passo a passo escondido.', () => S.D.passos.push('oculto')),
  'privacidade': () => { pref('privado', document.body.classList.toggle('privado') ? '1' : ''); app.redesenhar(); },
  'menu': () => { pref('menu', document.body.classList.toggle('menu-fechado') ? 'fechado' : ''); renderNav(); },
  'nav-mais': b => { const f = $('#folhaMais'); f.hidden = !f.hidden; b.setAttribute('aria-expanded', String(!f.hidden)); if (!f.hidden) $('button', f).focus(); },
  'atualizar-mercado': async () => { const ok = await app.atualizarMercado(true); toast(ok ? 'Dados do mercado atualizados.' : 'Não consegui buscar os dados agora.', ok ? 'ok' : 'erro'); },
  'novo-ativo': () => F.abrirAtivo(), 'editar-ativo': b => F.abrirAtivo(b.dataset.id), 'apagar-ativo': b => pedirDeNovo(b, 'ativo', 'Apagar mesmo?') && F.apagarAtivo(b.dataset.id),
  'mov': b => F.abrirMovimento({ ativo: b.dataset.ativo, classe: b.dataset.classe, tipo: b.dataset.tipo || 'compra', valor: b.dataset.valor ? +b.dataset.valor : null }),
  'editar-mov': b => F.abrirMovimento({ id: b.dataset.id }), 'apagar-mov': b => F.apagarMovimento(b.dataset.id),
  'nova-meta': () => F.abrirMeta(), 'editar-meta': b => F.abrirMeta(b.dataset.id), 'apagar-meta': b => F.apagarMeta(b.dataset.id),
  'abrir-divisao': () => F.abrirDivisao(), 'abrir-painel': () => F.abrirPainel(),
  'tipo-novo': () => F.mexerTipo('novo'), 'tipo-sobe': b => F.mexerTipo('sobe', +b.dataset.i), 'tipo-desce': b => F.mexerTipo('desce', +b.dataset.i), 'tipo-tira': b => F.mexerTipo('tira', +b.dataset.i),
  'cartao-sobe': b => F.mexerCartao(-1, +b.dataset.i), 'cartao-desce': b => F.mexerCartao(1, +b.dataset.i),
  'ler': b => app.irPara('aprenda', b.dataset.id || null),
  'tirar-codigo': b => mudou(`${b.dataset.id} saiu da lista.`, () => { S.D.acompanhar = S.D.acompanhar.filter(c => c !== b.dataset.id); }),
  'exportar': exportar, 'exportar-csv': exportarCsv,
  /* com o backup ligado, apagar deste aparelho também esquece o código: senão o backup traria tudo de volta */
  'apagar-tudo': b => pedirDeNovo(b, 'tudo', CF.cofreLigado() ? 'Apagar deste aparelho? O backup fica' : 'Apagar tudo mesmo?') && (CF.desligarCofre(), T.recomecarTutorial(), DC.esquecerDescobertas(), trocarTudo(modelo(), 'Tudo apagado deste aparelho.')),
  'sair-exemplo': () => trocarTudo(modelo(), ''), 'ver-exemplo': () => trocarTudo(exemplo(), ''),
  'comeco-pular': () => { S.D.pronto = true; salvar(); P.largarPlano(); limparPasso(); DC.comecouHoje(); app.irPara('painel'); app.atualizarMercado(); },
  'g-grupo': b => P.gastosPergunta.grupo(b.dataset.id), 'g-novo': b => P.gastosPergunta.novo(b.dataset.grupo), 'g-tira': b => P.gastosPergunta.tira(b.dataset.id), 'g-media': () => P.gastosPergunta.media(), 'g-sugestao': () => P.voltarSugestao(),
  'usar-sugestao': b => { const c = document.getElementById('p-aporte'); if (c) { c.value = String(b.dataset.v).replace('.', ','); c.focus(); toast('Valor colocado. Toque em Salvar para confirmar.'); } },
  'organizar': () => E.abrirOrganizar(), 'extrato-guia': () => X.abrirGuia(), 'extrato-depois': () => X.lembrarDepois(),
  'copias': () => abrirCopias(), 'copia-voltar': b => voltarCopia(b.dataset.id, trocarTudo),
  'amostra-mandar': b => X.mandarAmostra(b), 'cat-abrir': b => E.abrirCategoria(b.dataset.id, b.dataset.mes), 'anotar': () => E.abrirAnotar(), 'sempre': b => E.usarSempre(b.dataset.i), 'pix-pessoas': () => E.abrirPixPessoas(), 'pix-parte': b => E.escolherCompra(b.dataset.id), 'pix-ligar': b => E.ligarPix(b.dataset.id, b.dataset.gasto), 'pix-separar': b => E.separarPix(b.dataset.id), 'pg-visao': b => PG.verMes(b.dataset.v), 'pg-sugestao': b => PG.voltarSugestao(b.dataset.id), 'pg-tirar': b => PG.tirarFixo(b.dataset.id), 'pg-abrir': () => PG.abrirPlanoGastos(), 'pg-chip': b => PG.tocarChip(b), 'pg-seguir': b => PG.seguir(b.dataset.q), 'pg-voltar': b => PG.voltar(b.dataset.q), 'pg-mudar': b => PG.mudarResposta(b.dataset.q), 'pg-passo': b => PG.mexerPasso(b), 'pg-usar': () => PG.usarPlano(), 'pix-apagar': b => E.apagarPix(b.dataset.id), 'lanc-editar': b => E.abrirLanc(b.dataset.id), 'lanc-apagar': b => E.apagarLanc(b.dataset.id), 'se-combinar': b => E.combinarSe(b.dataset.id, +b.dataset.valor),
  'q-resp': b => respondeu(b.dataset.q, b.dataset.v),
  'q-voltar': () => { if (!S.D.pronto && history.state?.q) return history.back(); const f = P.passoFluxo(); if (f.i > 0) P.irFluxo(P.passoAtras()); else return app.irPara('painel'); desenhar(true); },
  'q-mudar': b => P.abrirPergunta(b.dataset.q),
  'plano-longo': () => app.irPara('aporte'),
  'f-passo': b => { M.irPasso(+b.dataset.i); desenhar(true); }, 'f-depois': () => M.deixarGastos(), 'f-apagar': b => pedirDeNovo(b, 'mes', 'Apagar mesmo?') && M.apagarMes(),
  'f-sugestao': () => { M.usarSugestao(); desenhar(false); $('#formFechar [data-fv]')?.focus({ preventScroll: true }); }, 'f-gastos': b => { M.preencherGastos(b.dataset.como); desenhar(false); $(`[data-acao="f-gastos"][data-como="${b.dataset.como}"]`)?.focus({ preventScroll: true }); },
  'abrir-mes': b => { M.largarFechar(); app.irPara('fechar', b.dataset.mes); },
  'abrir-orcamento': () => F.abrirOrcamento(), 'orc-novo': () => F.mexerOrcamento('novo'), 'orc-tira': b => F.mexerOrcamento('tira', +b.dataset.i),
  'guardei': b => guardei(b.dataset.para, +b.dataset.valor) || toast('Não achei onde registrar. Abra Meu plano e salve de novo.', 'erro'),
  'ext-somar': () => H.extSomar(), 'ext-parte': () => H.extParte(), 'ext-nao': () => H.extNao(), 'ext-tem': () => H.extTem(),
  'guardar-tino': () => H.guardarTino(), 'tino-toque': () => H.guardarTino(), 'tino-brinca': b => TN.brincar(b), 'guardar-mudar': b => H.guardarMudar(b), 'guardar-valor': b => H.guardarValor(b), 'guardar-passei': () => H.guardarPassei(), 'guardar-desfazer': () => H.guardarDesfazer(),
  'quitei': b => pedirDeNovo(b, 'quitei', 'Quitou mesmo?') && mudou('Parabéns! Agora o plano segue para a reserva.', () => { S.D.guia.divida = 'nao'; S.D.guia.ritmo ||= 'forte'; S.D.dividas.forEach(d => { d.quitada ||= hojeISO(); }); }),
  'boleto-novo': () => Q.abrirBoleto(), 'boleto-copiar': b => Q.copiarCodigo(b.dataset.id), 'conta-nova': () => Q.abrirConta(), 'conta-editar': b => Q.abrirConta(b.dataset.id), 'conta-apagar': b => Q.apagarConta(b.dataset.id), 'contas-achadas': () => Q.abrirAchadas(), 'saldo-conta': () => Q.abrirSaldo(),
  'conta-paguei': b => Q.paguei(b.dataset.id, b.dataset.mes), 'conta-desfaz': b => Q.desfazerPago(b.dataset.id, b.dataset.mes),
  'divida-nova': () => V.abrirDivida(), 'divida-editar': b => V.abrirDivida(b.dataset.id), 'divida-apagar': b => V.apagarDivida(b.dataset.id), 'divida-quitei': b => pedirDeNovo(b, 'dv' + b.dataset.id, 'Quitou mesmo?') && V.quiteiDivida(b.dataset.id),
  'sug-depois': b => esconderSugestao(b.dataset.id),
  'desejo-ver': b => B.verDesejo(b.dataset.id), 'desejo-novo': () => B.abrirDesejo(), 'desejo-editar': b => B.abrirDesejo(b.dataset.id), 'desejo-por': b => B.abrirPorNoDesejo(b.dataset.id), 'desejo-comprei': b => B.comprei(b.dataset.id), 'desejo-apagar': b => B.apagarDesejo(b.dataset.id),
  'racha-novo': () => A.abrirRacha(), 'rc-item-mais': () => A.maisItem(), 'rc-preco': b => A.precoCerto(+b.dataset.i, +b.dataset.v), 'rc-separa': b => A.separar(+b.dataset.i), 'rc-item-tira': b => A.tirarItem(+b.dataset.i), 'rc-quem': b => A.quemConsumiu(+b.dataset.i, b.dataset.p), 'cobra-qr': b => A.qrDaCobranca(+b.dataset.i), 'cobra-lista': () => A.abrirCobrancas(), 'pessoa-ver': b => A.abrirPessoa(b.dataset.pessoa, b.dataset.lado), 'racha-pagou': b => A.pagou(b.dataset.pessoa, b.dataset.lado), 'racha-desfaz': b => A.desfazerPago(b.dataset.id), 'racha-pix': () => A.abrirPix(), 'pix-meu': () => A.abrirMeuQr(), 'pix-qr': b => A.abrirQr(+b.dataset.valor, b.dataset.de), 'pix-copiar': b => A.copiarPix(b), 'racha-apagar': b => A.apagarRacha(b.dataset.id),
  'emprestei-novo': () => A.abrirEmprestei(), 'devo-novo': () => A.abrirDevo(), 'role-novo': () => A.abrirRole('role'), 'vaquinha-novo': () => A.abrirRole('vaquinha'),
  'role-conta': b => A.abrirConta(b.dataset.id), 'role-conta-apagar': b => A.apagarConta(b.dataset.id, b.dataset.conta), 'role-fechar': b => A.abrirFecharRole(b.dataset.id),
  'role-apagar': b => A.apagarRole(b.dataset.id), 'role-concluir': b => A.concluirRole(b.dataset.id), 'vaquinha-pagou': b => A.vaquinhaPagou(b.dataset.id, b.dataset.pessoa),
  'partilha-nova': () => A.abrirPartilha(), 'partilha-editar': b => A.abrirPartilha(b.dataset.id), 'partilha-apagar': b => A.apagarPartilha(b.dataset.id), 'partilha-pagou': b => A.partilhaPagou(b.dataset.id, b.dataset.pessoa),
  'colar': () => AU.abrirColar(), 'colar-area': () => AU.colarArea(), 'auto-ok': b => AU.autoOk(b.dataset.id), 'auto-tudo': () => AU.autoTudo(), 'auto-mudou': b => AU.autoMudou(b.dataset.id), 'auto-nao': b => AU.autoNao(b.dataset.id),
  'onde-nivel': b => OG.escolherNivel(b), 'onde-comparar': () => { compararValor(OG.valorOferta()); app.irPara('comparar'); }, 'oferta-ex': b => OG.exemploOferta(b), 'postar-comeco': () => OG.postarComeco(), 'postar-desejo': b => PO.postarDesejo(b.dataset.id), 'postar-desafio': b => PO.postarDesafio(b.dataset.id), 'postar-mes': () => PO.postarMes(), 'entrada-nova': b => VI.abrirEntrada('', b?.dataset?.tipo || ''), 'salario-mudar': () => VI.abrirMudarSalario(), 'salario-desligar': () => VI.desligarSalario(), 'futuro-compartilhar': () => VI.compartilharFuturo(), 'desafio-novo': b => VI.abrirNovoDesafio(b.dataset.tipo), 'desafio-sem': b => VI.abrirNovoDesafio('sem', b.dataset.cat), 'dsf-semana': b => VI.semanaFeita(b.dataset.id), 'dsf-troco': b => VI.trocoSeparado(b.dataset.id), 'dsf-fim': b => VI.encerrarDesafio(b.dataset.id), 'sal-nao': () => H.salarioDepois(), 'conectar': b => AU.conectar(b.dataset.v), 'conectar-nao': () => AU.conectarDepois(), 'vz-cancelei': b => VZ.vzCancelei(b.dataset.k), 'vz-uso': b => VZ.vzUso(b.dataset.k), 'vz-apagar': b => VZ.vzApagar(b.dataset.k), 'lac-estimar': () => H.lacEstimar(), 'lac-nada': () => H.lacNada(), 'tg-ligar': () => AU.tgLigar(), 'tg-sync': () => AU.tgSync(), 'at-ligar': () => AU.atLigar(), 'at-trocar': () => AU.atLigar(true), 'at-instalar': () => AU.atInstalar(), 'at-copiar': () => AU.atCopiar(), 'at-sync': () => AU.atSync(), 'at-desligar': () => AU.atDesligar(), 'tg-desligar': () => AU.tgDesligar(), 'conta-auto': b => AU.trocarAuto(b.dataset.id), 'agenda-baixar': () => AU.baixarAgenda(), 'copiar-atalho': () => AU.copiarAtalho(), 'instalar': () => instalar(),
  'au-video': b => AU.auVideo(b.dataset.v), 'au-flutuar': () => AU.auFlutuar(), 'av-link': () => AU.avLink(), 'av-fechou': () => AU.avLink(true), 'av-ligar': () => AU.atLigar(), 'ver-ofensiva': () => OF.abrirOfensiva(), 'ver-nota': () => OF.abrirNota(), 'nao-gastei': b => OF.naoGastei(b.dataset.dia), 'of-visto': () => OF.marcoVisto(), 'ver-missao': () => OF.abrirMissao(), 'missao-escolher': b => OF.missaoEscolher(b.dataset.sab, b.dataset.t), 'dsf-criar': () => DS.abrirCriar(), 'dsf-convidar': b => DS.abrirConvite(b.dataset.id), 'dsf-copiar': b => DS.copiar(b.dataset.id), 'dsf-compartilhar': b => DS.compartilhar(b.dataset.id), 'dsf-atualizar': () => DS.sincronizar(true), 'dsf-gerenciar': b => DS.abrirGerenciar(b.dataset.id), 'dsf-sair': b => DS.sair(b.dataset.id, b), 'dsf-tirar': b => DS.tirar(b.dataset.id, b.dataset.membro, b),
  'postar-ofensiva': () => OF.postarOfensiva(), 'postar-nota': () => OF.postarNota(),
  'posso': () => A.abrirPosso(), 'posso-desejo': () => A.possoDesejo(), 'novo': () => A.abrirNovo(), 'leque': () => VV.abrirLeque(), 'guardei-ir': () => app.irPara('aporte'), 'como-dia': () => H.abrirComoDia(),
  'ver-semana': () => R.abrirSemana(), 'st-ant': () => R.passarStory(-1), 'st-prox': () => R.passarStory(1), 'st-pausa': () => R.pausarStory(), 'wr-quiz': b => R.responderQuiz(b), 'retro-imagem': b => R.imagemRetro(b.dataset.p), 'metas-mudar': () => R.mudarMetas(true), 'metas-cancelar': () => R.mudarMetas(false), 'metas-novo': () => R.metasNovoAno(), 'minha-meta': b => R.abrirMinha(b.dataset.id), 'minha-tem': b => R.abrirTem(b.dataset.id), 'minha-fiz': b => R.fizMinha(b.dataset.id), 'minha-apagar': b => R.apagarMinha(b.dataset.id),
  'retro-copiar': async b => { try { await navigator.clipboard.writeText(R.textoRetro(b.dataset.p)); toast('Resumo copiado. É só colar onde quiser.'); } catch { toast('Não deu para copiar neste navegador.', 'erro'); } },
};
let apertou = null; // só fecha se o clique começou E terminou fora da caixa (selecionar texto não fecha)
document.addEventListener('pointerdown', ev => { apertou = ev.target; });
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-acao], [data-ir]');
  if (!ev.target.closest('.mais-wrap')) fecharMais();
  if (ev.target.id === 'dialogo') return apertou === ev.target && fecharDialogo();
  if (!b) return;
  if (b.dataset.ir) { ev.preventDefault(); return app.irPara(b.dataset.ir, b.dataset.arg || null); }
  DC.usou('acao', b.dataset.acao);
  (ACOES[b.dataset.acao] || MP.ACOES[b.dataset.acao] || CC.ACOES[b.dataset.acao] || DO.ACOES[b.dataset.acao] || BK.ACOES[b.dataset.acao])?.(b);
});
function fecharMais() { const f = $('#folhaMais'); if (f && !f.hidden) { f.hidden = true; $('[data-acao="nav-mais"]').setAttribute('aria-expanded', 'false'); return true; } return false; }
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && fecharMais()) $('[data-acao="nav-mais"]').focus();
});
$('#dialogo').addEventListener('close', () => { soltarToast(); $('#dialogo').innerHTML = ''; devolverFoco(); });

/* ---------- formulários ---------- */
document.addEventListener('submit', ev => {
  const f = ev.target; if (!f.dataset.form) return; ev.preventDefault();
  if (f.dataset.form === 'pergunta') return respondeu(f.dataset.q);
  if (f.dataset.form === 'fechar') { if (M.seguirFechar()) desenhar(true); return; }
  if (f.dataset.form === 'acompanhar') {
    const c = $('#k-codigo').value.trim().toUpperCase();
    if (!codigoOk(c)) return toast('O código tem 4 letras e um número, como ABCD3 ou ABCD11.', 'erro');
    if (S.D.acompanhar.includes(c)) return toast('Você já acompanha esse código.', 'erro');
    if (S.D.acompanhar.length >= 30) return toast('O limite é de 30 códigos.', 'erro');
    mudou(`Acompanhando ${c}.`, () => S.D.acompanhar.push(c)); app.atualizarMercado(); return;
  }
  (PF.ENVIOS[f.dataset.form] || H.ENVIOS[f.dataset.form] || MP.ENVIOS[f.dataset.form] || CC.ENVIOS[f.dataset.form] || DO.ENVIOS[f.dataset.form] || DS.ENVIOS[f.dataset.form] || BK.ENVIOS[f.dataset.form] || VI.ENVIOS[f.dataset.form] || E.ENVIOS[f.dataset.form] || Q.ENVIOS[f.dataset.form] || V.ENVIOS[f.dataset.form] || B.ENVIOS[f.dataset.form] || A.ENVIOS[f.dataset.form] || AU.ENVIOS[f.dataset.form] || R.ENVIOS[f.dataset.form] || F.ENVIOS[f.dataset.form])?.(f);
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'ap-valor') { const x = t.value.trim(); mudarAporte(x === '' ? null : parseValor(x)); refazerAporte(); }
  if (t.form?.dataset.form === 'fechar' && t.tagName === 'INPUT') M.mexeuFechar(t);
  if (t.id === 'v-renda' && mudarViver(t)) salvar();
  if (t.dataset?.gv || t.dataset?.gn) P.gastosPergunta.mexeu();
  if (t.dataset?.gv || t.id === 'q-renda' || t.id === 'q-fixas') P.mexeuFluxo(t);
  if (['rc-total', 'rc-pessoas', 'rc-taxa', 'rc-motivo'].includes(t.id)) A.mexeuRacha();
  if (t.dataset?.c && t.closest('#rcItens')) A.mexeuItem(t);
  if (t.id === 'pc-preco') A.mexeuPosso();
  if (t.id === 'pc-horas') A.mudouHoras(t);
  if (t.id === 'cl-txt') AU.mexeuColar();
  if (t.id === 'mais-busca') DC.buscarMais(t.value);
  if (t.id === 'of-txt' || t.id === 'of-valor') OG.mexeuOferta();
  if (t.dataset?.novo) P.mexeuNovo(t);
  if (t.id === 'an-txt') E.mexeuAnotar(t);
  if (t.dataset?.se !== undefined) E.mexeuSe();
  if (t.dataset?.sim !== undefined) simular();
  if (t.dataset?.comp !== undefined) refazerComparador();
  if (t.dataset?.div !== undefined) V.refazerDividas();
  if (t.dataset?.t) { F.lerRascunho(); F.erroTipos(''); }
  if (t.id === 'm-valor') F.ajustarMovimento();
  if (t.id === 'c-glossario') { const q = semAcento(t.value); let n = 0; $$('.glossario > div').forEach(d => { d.hidden = !semAcento(d.textContent).includes(q); n += !d.hidden; }); $('#gloVazio').hidden = n > 0; }
});
document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.name === 'r-ritmo') P.trocarRitmo(t.value);
  if (t.name === 'rc-modo') A.modoRacha();
  if (t.id === 'rc-foto' || t.id === 'rc-galeria') A.fotoDaConta(t);
  if (t.name === 'q-falta') { P.gastosPergunta.mexeu(); P.mexeuFluxo(t); }
  if (PG.mudouCampo(t)) return;
  if (['imp', 'ent', 'trab', 'caixa'].some(k => t.dataset?.[k] !== undefined)) { E.mexeuImportacao(); P.mexeuNaRevisao(); }
  if (t.dataset?.novo) setTimeout(() => { if (t.isConnected) P.salvarNovo(t); });   // espera o foco ir para o próximo campo
  if (t.id === 'an-cat' || t.id === 'an-cartao') E.mexeuAnotar(t);
  if (t.id === 'aj-caixinha') mudou(t.value === 'dia' ? 'Caixinha como dinheiro do dia a dia: não conta mais como guardado.' : 'Caixinha como reserva: conta como guardado.', () => { S.D.caixinha = t.value; });
  if (t.name === 'banco') X.escolherBanco(t.value);
  if (['extrato', 'x-extrato', 'g-extrato'].includes(t.id) && t.files[0]) {
    const f = t.files.length > 1 ? [...t.files].slice(0, 10) : t.files[0];
    try { if (t.id !== 'g-extrato') await E.abrirImportacao(f); else { const r = await P.gastosPergunta.extrato(f); if (r.msg) toast(r.msg); else desenhar(true); } } catch (e) { X.abrirProblema(e); }
    t.value = '';
  }
  if (t.id === 'f-mes') { M.trocarMes(t.value); desenhar(false); $('#f-mes')?.focus(); }
  if (t.dataset?.trocaModo) F.trocarModo(t);
  if (t.id === 'm-ativo' || t.name === 'm-tipo') F.ajustarMovimento();
  if (t.id === 'f-ativo') { filtrarMov(t.value); app.redesenhar(); }
  if (t.id === 'arquivo' && t.files[0]) {
    try {
      if (t.files[0].size > 10e6) throw new Error('Esse arquivo é grande demais para ser uma cópia do Tino.');
      const { normalizar } = await import('./estado.js'); let x; try { x = JSON.parse(await t.files[0].text()); } catch (e) { throw new Error('Este arquivo não é uma cópia do Tino.'); }
      const D = normalizar(x); D.pronto = true; trocarTudo(D, 'Cópia aberta.');
    } catch (e) { toast(e.message, 'erro'); }
    t.value = '';
  }
});
const rosca = liga => ev => { const s = ev.target.closest?.('[data-seg]'); if (s) focoRosca(s.closest('.rosca'), liga ? s.dataset.seg : null); };
document.addEventListener('pointerover', rosca(true)); document.addEventListener('pointerout', rosca(false));
document.addEventListener('focusin', rosca(true)); document.addEventListener('focusout', rosca(false));

/* ---------- janela ---------- */
addEventListener('popstate', ev => {
  if (!S.D.pronto) { fecharDialogo(); K.irComeco(ev.state?.q); return desenhar(true); }
  DO.guardarConviteDoisDoEndereco(); const at = atalhoDoEndereco();
  fecharDialogo(); P.largarPlano(); lerEndereco(); desenhar(true); if (at) at();
});
let tr, larg = innerWidth;
addEventListener('resize', () => { clearTimeout(tr); tr = setTimeout(() => { if (innerWidth === larg || !S.D.pronto) return; larg = innerWidth; renderNav(); }, 150); });
/* outra aba mudou os dados: esta acompanha, para uma não apagar o que a outra salvou */
addEventListener('storage', ev => { if (ev.key === CONFIG.chaveDados) { carregar(); if (S.travado) return atualizarTino(); fecharDialogo(); app.redesenhar(); } });
/* esta aba ficou velha: abre a versão nova, que está no ar. Só uma vez, para não ficar rodando */
function atualizarTino() { try { if (!sessionStorage.getItem('tino-atualizou')) { sessionStorage.setItem('tino-atualizou', '1'); return location.reload(); } } catch { /* segue */ } toast('Feche e abra o Tino de novo para atualizar. Seus dados estão guardados.', 'erro'); }

/* antes de qualquer mudança, o que estava salvo vira uma cópia neste aparelho (copias.js) */
async function cuidarDasCopias() {
  const cru = S.cru, erro = S.erroDados; S.cru = null; if (!cru || (!erro && (S.D.exemplo || !S.D.pronto))) return;
  if (S.faltou.length) await guardarCopia(cru, 'faltou'); await guardarCopia(cru, erro ? 'erro' : 'dia'); if (!erro) pedirPermanencia();
}
/* ---------- começo ---------- */
if (lerPref('privado')) document.body.classList.add('privado');
if (lerPref('menu') === 'fechado') document.body.classList.add('menu-fechado');
$('#marca').innerHTML = simbolo('l') + palavra;
DS.guardarConviteDoEndereco(); DO.guardarConviteDoisDoEndereco(); T.ligarTutorial(); carregar(); if (S.travado) atualizarTino(); cuidarDasCopias(); PF.guardarConvite(); K.reiniciarComeco(); if (!S.D.pronto) limparPasso(); AU.rodarAuto(); const at0 = atalhoDoEndereco(); lerEndereco(); desenhar(true); if (at0) at0();
/* tino/#exemplo abre com dados inventados (demonstração e testes), como o antigo botão da tela inicial */
if (location.hash === '#exemplo' && !S.D.pronto) trocarTudo(exemplo(), '');
if (S.movidas) toast(`${S.movidas === 1 ? 'Um envio para corretora que estava como gasto agora conta' : `${S.movidas} envios para corretora que estavam como gasto agora contam`} como investido.`);
/* voltou para o app num outro dia: lança as contas que venceram */
/* o que foi anotado pelo Telegram chega ao abrir, ao voltar para o app e a cada 2 minutos com ele aberto */
/* Telegram quase na hora: a cada 15 s enquanto a pessoa mexe no app, a cada 1 min com ele parado. Só fala com o bot quem ligou */
let tocouEm = Date.now();
['pointerdown', 'keydown'].forEach(e => document.addEventListener(e, () => { tocouEm = Date.now(); }, { passive: true }));
(function ciclo() { const ativo = Date.now() - tocouEm < 5 * 60e3; if (document.visibilityState === 'visible' && BOT_LIGADO()) AU.tgSync(false); if (document.visibilityState === 'visible' && atalhoLigado()) AU.atSync(false); setTimeout(ciclo, ativo ? 15e3 : 60e3); })();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { AU.tgSync(false); if (atalhoLigado()) AU.atSync(false); } });
/* backup: confere a nuvem ao abrir, ao voltar para o app e a cada minuto com ele aberto (só lê; grava quando algo muda aqui) */
const syncCofre = () => { if (CF.cofreLigado() && document.visibilityState === 'visible') CF.sincronizarCofre().then(r => r.mudou && CF.aoMudarDeFora()); };
CF.quandoMudarDeFora(() => { if (document.querySelector('dialog[open]') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return; app.redesenhar(); toast('Chegaram mudanças do outro aparelho.', 'ok'); });
CF.ouvintes.add(() => { if (S.D.pronto) renderNav(); });
syncCofre(); setInterval(syncCofre, 60e3);
/* Tino a dois: o mesmo ritmo do backup */
ouvintesDois.add(m => { if (m === 'mudou' && S.D.pronto) renderNav(); });
const syncDois = () => { if (S.D.dois && document.visibilityState === 'visible') sincronizarDois(); };
PF.sincronizarAmigos(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') PF.sincronizarAmigos(); });
syncDois(); setInterval(syncDois, 60e3); document.addEventListener('visibilitychange', syncDois);
document.addEventListener('visibilitychange', syncCofre);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && AU.rodarAuto() && atual === 'painel' && !document.querySelector('dialog[open]')) app.redesenhar(); });
/* instalar como app: Chrome e Edge avisam que dá; o botão fica na tela Atalho e mensagens */
function instalar() { const p = app.instalar; if (!p) return; app.instalar = null; p.prompt(); p.userChoice.finally(() => app.redesenhar()); }
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); app.instalar = ev; if (atual === 'auto') app.redesenhar(); });
if ('serviceWorker' in navigator && location.port !== '47995' /* a demonstração nunca abre de uma cópia velha */ && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
if (S.erroDados) listarCopias().then(L => L.some(c => c.motivo !== 'erro') ? abrirCopias('Não consegui ler o que estava salvo. Escolha a cópia mais recente para voltar.') : toast('Não consegui ler o que estava salvo. Se tiver uma cópia, abra em Ajustes.', 'erro'));
app.atualizarMercado();
/* desafio entre amigos: manda os pontos e busca o placar a cada 10 minutos com o app aberto (só quem está em algum grupo) */
setInterval(() => { if (document.visibilityState === 'visible') DS.sincronizar(); }, 10 * 60e3);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') DS.sincronizar(); });
