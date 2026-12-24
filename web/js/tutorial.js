/* Tutorial de cada tela: balões que apontam para as partes, uma por vez.
   Abre sozinho na primeira visita e volta pelo botão "?" do topo.
   O que já foi visto fica neste navegador, fora dos dados da carteira. */
import { $, ic, toast } from './util.js';
import { CONFIG } from './config.js';

/* s: o que destacar (pode ter mais de uma opção; sem s, o balão fica no meio). Passo cujo alvo não está na tela é pulado */
const PASSOS = {
  painel: [
    { ic: 'sol', t: 'Boas-vindas ao Tino', x: 'Esta é a tela de Hoje. Em 20 segundos eu mostro como ela funciona. Se preferir, pule: dá para rever em Mais.' },
    { s: '.hj-acao', ic: 'moeda', t: 'Guarde em um toque', x: 'Toque no botão ou no próprio Tino e a moeda cai. Depois é só passar o valor para a sua reserva no banco: o Tino anota, quem move o dinheiro é você.' },
    { s: '.hj-meta', ic: 'bandeira', t: 'A sua meta', x: 'Quanto falta e em quanto tempo você chega guardando esse valor por dia.' },
    { s: '.hj-dia', ic: 'ok', t: 'Como está o seu dia', x: 'Quanto ainda cabe gastar hoje. Toque para ver a conta, os últimos 7 dias e o "Posso comprar isso?".' },
    { s: '.hj-semana', ic: 'tendencia', t: 'A sua semana guardando', x: 'Cada moeda é um dia em que você guardou.' },
    { s: '.c-anotar', ic: 'mais', t: 'Anote em segundos', x: 'Escreva "30 mercado" e pronto. O Tino reconhece a categoria e aprende quando você corrige.' },
    { s: '#fab', ic: 'mais', t: 'O botão +', x: 'Gastou, dividiu uma conta, emprestou ou quer saber se pode comprar algo? Comece por aqui, de qualquer tela.' },
    { s: '.c-proximo', ic: 'bandeira', t: 'Um passo de cada vez', x: 'O que fazer agora para o plano andar. Só um.' },
    { s: '.lembretes', ic: 'sino', t: 'Lembretes', x: 'Conta vencendo, alguém para cobrar, o resumo da semana. No máximo três à vista.' },
    { s: '#nav', ic: 'lista', t: 'Cinco abas', x: 'Hoje, Gastos, Amigos, Guardar e Mais. Cada uma explica como funciona na primeira vez que você abre.' },
  ],
  guardar: [
    { s: '.guardar-heroi', ic: 'escudo', t: 'O que você já guardou', x: 'A soma de tudo e a sua reserva para imprevistos. Quando a barra encher, ela está completa.' },
    { s: '.c-passo', ic: 'ok', t: 'O que fazer neste mês', x: 'Guardou? Toque em "Guardei" e pronto, o Tino anota.' },
    { s: '[aria-labelledby="hDes"]', ic: 'coracao', t: 'Desejos', x: 'Juntando para um tênis ou um fone? Coloque aqui e veja quanto falta.' },
  ],
  racha: [
    { s: '.amigos-heroi', ic: 'pessoas', t: 'O dinheiro com a galera', x: 'Quanto te devem e quanto você deve, somando tudo.' },
    { s: '.acoes-grade', ic: 'dividir', t: 'O que aconteceu?', x: 'Dividiu uma conta, emprestou, ficou devendo, foi num rolê, fez vaquinha ou divide uma assinatura: escolha e o Tino faz a conta.' },
    { s: '.rc-ac a', ic: 'conversa', t: 'Cobrança pronta', x: 'O botão abre o WhatsApp com a mensagem escrita. Você só escolhe a pessoa e envia.' },
  ],
  mais: [
    { s: '.atalhos', ic: 'pontos', t: 'Tudo o mais mora aqui', x: 'Retrospectiva, metas do ano, fechar o mês, aprender e os ajustes do app.' },
  ],
  metasano: [
    { s: '#conteudo .card, .metas-ano', ic: 'bandeira', t: 'Metas do ano', x: 'O Tino sugere a partir do seu plano e confere sozinho, com o que você anota. Você escolhe quais quer.' },
  ],
  retro: [
    { s: '#stories, .vazio', ic: 'fogo', t: 'Sua retrospectiva', x: 'Passe para o lado para ver cada tela. Dá para copiar o resumo no final.' },
  ],
  gastos: [
    { s: '.vivo-heroi', ic: 'recibo', t: 'O mês ao vivo', x: 'Quanto dá para gastar por dia até o fim do mês, já separando as contas fixas.' },
    { s: '.c-anotar', ic: 'mais', t: 'Anote em segundos', x: 'Escreva "30 mercado" e pronto. O Tino reconhece a categoria e aprende quando você corrige.' },
    { s: '#fab', ic: 'mais', t: 'O botão +', x: 'Gastou, dividiu uma conta, emprestou ou quer saber se pode comprar algo? Comece por aqui, de qualquer tela.' },
    { s: '.topo .arq', ic: 'subir', t: 'Ou traga tudo de uma vez', x: 'No app do banco, baixe o extrato em OFX ou CSV e abra aqui. O arquivo não sai do seu aparelho.' },
    { s: '#conteudo .abas', ic: 'tendencia', t: 'Depois, veja por categoria', x: 'Para onde vai o dinheiro, quanto custa por ano e o que muda se você gastar menos.' },
  ],
  raiox: [
    { s: '[aria-labelledby="h-rx"], .vazio', ic: 'recibo', t: 'O seu mês em três partes', x: 'O essencial, o que dá para ajustar e o que fica com você.' },
    { s: '.c-folego', ic: 'escudo', t: 'Quanto tempo você aguenta', x: 'Por quantos meses a sua reserva paga as contas se a renda parar.' },
    { s: '.c-se', ic: 'tendencia', t: 'Teste antes de decidir', x: 'Escolha um gasto, arraste a barra e veja quanto isso vira com o tempo.' },
  ],
  contas: [
    { s: '.contas-tela .vivo-heroi, .vazio', ic: 'fechar', t: 'O que vence, num lugar só', x: 'Cadastre as contas fixas uma vez. O Tino avisa antes de cada uma.' },
    { s: '[data-acao="saldo-conta"]', ic: 'moeda', t: 'Quanto sobra até o salário', x: 'Diga quanto tem na conta. O Tino tira as contas e mostra quanto dá por dia.' },
    { s: '[data-acao="conta-paguei"]', ic: 'ok', t: 'Pagou? Um toque', x: 'A conta sai da lista e já entra nos seus gastos do mês.' },
  ],
  dividas: [
    { s: '.dividas-tela .vivo-heroi, .vazio', ic: 'fogo', t: 'Quando a dívida acaba', x: 'Com o valor e os juros de cada uma, o Tino calcula o mês em que você fica livre.' },
    { s: '#dv-extra', ic: 'tendencia', t: 'Teste pagar um pouco mais', x: 'A data e os juros mudam na hora. Nada é salvo só por testar.' },
    { s: '#dvFila', ic: 'lista', t: 'Uma de cada vez', x: 'A de juros mais altos vem primeiro. Assim você paga menos no total.' },
  ],
  fechar: [
    { s: '.passos', ic: 'fechar', t: 'Uma vez por mês, quatro passos', x: 'O que entrou, o que você guardou, o que gastou e uma revisão. Leva poucos minutos.' },
    { s: '.campo:has(#f-renda)', ic: 'moeda', t: 'Comece pelo que ganhou', x: 'Um valor aproximado já serve. O Tino traz o do seu plano preenchido.' },
    { s: '#ladoFechar', ic: 'plano', t: 'Sua meta ao vivo', x: 'Este lado vai se atualizando enquanto você preenche.' },
    { ic: 'editar', t: 'Errou? Sem problema', x: 'Nada é salvo antes da revisão, e depois dá para editar qualquer mês no Histórico.' },
  ],
  plano: [
    { s: '#plHeroi .plano-num', ic: 'bandeira', t: 'Quanto guardar por mês', x: 'O valor sai do que sobra e do que dá para ajustar nos seus gastos.' },
    { s: '.opc-ritmo', ic: 'tendencia', t: 'Escolha o seu ritmo', x: 'Leve pesa menos no mês. Forte chega mais rápido. Troque quando quiser.' },
    { s: '#plOrigem', ic: 'recibo', t: 'De onde sai o dinheiro', x: 'O Tino sugere quanto reduzir em cada gasto. Mude o valor e o plano se refaz na hora.' },
    { s: '#plEtapas', ic: 'lista', t: 'O caminho, em ordem', x: 'Primeiro a segurança, depois os seus objetivos e o longo prazo. A etapa roxa é a de agora.' },
    { s: '.onde', ic: 'escudo', t: 'Onde deixar o dinheiro', x: 'Dois exemplos simples e seguros para a reserva, iguais para todo mundo.' },
    { s: '#plResp', ic: 'editar', t: 'Sua vida mudou?', x: 'Toque em "Mudar" e o plano se refaz na hora.' },
  ],
  /* a aba Investir de quem ainda está no passo a passo */
  comecar: [
    { s: '.c-primeiros .card-cab', ic: 'bandeira', t: 'Primeira vez investindo?', x: 'São cinco passos curtos, na ordem. Faça no seu tempo: o Tino lembra onde você parou.' },
    { s: '.primeiros .agora', ic: 'ok', t: 'Um passo aberto por vez', x: 'Leia, faça e toque em "Feito". O próximo abre sozinho.' },
    { ic: 'banco', t: 'O dinheiro fica no seu banco', x: 'O Tino não mexe no seu dinheiro. Ele ensina e anota, e você investe pelo app do banco ou da corretora.' },
  ],
  aporte: [
    { s: '.aporte-valor', ic: 'moeda', t: 'Diga quanto tem para guardar', x: 'Pode ser qualquer valor. Começar com pouco já vale.' },
    { s: '#resAporte', ic: 'dividir', t: 'O Tino divide para você', x: 'Ele mostra quanto vai para cada lugar e por quê.' },
    { ic: 'banco', t: 'O dinheiro fica no seu banco', x: 'O Tino não mexe no seu dinheiro. Você investe no app do banco ou da corretora e toca em "Registrar" para anotar aqui.' },
  ],
  carteira: [
    { s: '.topo [data-acao="novo-ativo"], .vazio', ic: 'mais', t: 'Coloque aqui o que você tem', x: 'Caixinha, CDB, Tesouro, ações. Um de cada vez, só com o nome e o valor.' },
    { s: '.heroi-tela', ic: 'carteira', t: 'Tudo somado', x: 'Quanto vale hoje, quanto já rendeu e como está dividido.' },
    { s: '.inv', ic: 'atualizar', t: 'Mantenha o valor em dia', x: 'Uma vez por mês, veja o saldo no app do banco e toque em "Atualizar saldo". Ações e Tesouro podem atualizar sozinhos.' },
    { s: '.c-compara', ic: 'comparar', t: 'Está rendendo bem?', x: 'Compare com o CDI, a referência da renda fixa, e com a inflação.' },
  ],
  metas: [
    { s: '[aria-labelledby="hMt"]', ic: 'plano', t: 'Dê um nome ao seu dinheiro', x: 'Viagem, faculdade, casa. Com valor e prazo, o Tino diz quanto guardar por mês.' },
    { s: '[aria-labelledby="hSim"]', ic: 'tendencia', t: 'Brinque com o futuro', x: 'Arraste as barras e veja quanto o dinheiro pode virar com o tempo.' },
    { s: '.viver', ic: 'sol', t: 'E se você vivesse de renda?', x: 'Escreva quanto queria receber por mês e veja de quanto precisaria.' },
  ],
  historico: [
    { s: '.abas', ic: 'historico', t: 'Duas formas de olhar', x: '"Mês a mês" mostra o resumo. "Movimentações" mostra cada depósito e saque.' },
    { s: '.tab-meses, .vazio', ic: 'editar', t: 'Dá para corrigir', x: 'Cada mês que você fecha aparece aqui, com um botão para editar.' },
  ],
  movimentos: [
    { s: '.topo [data-acao="mov"], .vazio', ic: 'mais', t: 'Registre o que aconteceu', x: 'Depósito, saque, dividendo ou o saldo novo. É assim que a carteira fica certa.' },
    { s: '.mov', ic: 'editar', t: 'Toque para corrigir', x: 'Qualquer linha abre para mudar ou apagar.' },
  ],
  radar: [
    { s: '#conteudo .abas', ic: 'radar', t: 'Os números do Brasil', x: 'Juros, inflação, dólar e bolsa, de fontes públicas. Você não precisa olhar todo dia.' },
    { s: '[aria-labelledby="hLei"]', ic: 'conversa', t: 'Explicado em português claro', x: 'O que cada número quer dizer, sem economês.' },
    { s: '.c-voce', ic: 'escudo', t: 'E na sua vida?', x: 'Os mesmos números aplicados na sua reserva: quanto ela renderia em cada lugar.' },
    { s: '[aria-labelledby="hNum"]', ic: 'porcento', t: 'Valores de hoje', x: 'A Selic é a mais importante para quem está começando: quanto maior, mais a renda fixa rende.' },
  ],
  onde: [
    { s: '.niveis', ic: 'escudo', t: 'Escolha um nível', x: 'Mais seguro, médio ou mais arriscado. O Tino mostra o que existe em cada um e explica; quem escolhe é você.' },
    { s: '#hOf', ic: 'comparar', t: 'Viu uma oferta no banco?', x: 'Escreva aqui e veja quanto ela rende em reais e o que ela tem: garantia, prazo e imposto.' },
  ],
  comparar: [
    { s: '.abas', ic: 'comparar', t: 'Qual renderia mais?', x: 'Escolha um valor e um prazo. O Tino compara os tipos de renda fixa, já sem o imposto.' },
  ],
  aprenda: [
    { s: '.trilha-heroi', ic: 'aprenda', t: 'Uma trilha de textos curtos', x: 'Cada um leva uns dois minutos e tem um desenho. Siga na ordem, sem pressa.' },
    { s: '.busca-glo', ic: 'conversa', t: 'Palavra estranha?', x: 'Procure aqui e veja o que significa.' },
  ],
  ajustes: [
    { s: '[aria-labelledby="hPl"]', ic: 'ajustes', t: 'Do seu jeito', x: 'Seu nome, quanto quer guardar e o dia em que recebe.' },
    { s: '[aria-labelledby="hDa"]', ic: 'baixar', t: 'Guarde uma cópia', x: 'Os seus dados ficam só neste navegador. Baixe uma cópia de vez em quando.' },
  ],
};

/* ---------- o que já foi visto ---------- */
const CH = 'tino-app:tutorial';
const ler = () => { try { return localStorage.getItem(CH) || ''; } catch (e) { return 'nao'; } };
const gravar = v => { try { if (v == null) localStorage.removeItem(CH); else localStorage.setItem(CH, v); } catch (e) { /* segue sem guardar */ } };
const visto = v => { const s = ler(); return s === 'nao' || s.split(',').includes(v); };
const marcar = v => { if (!visto(v)) gravar([...ler().split(',').filter(Boolean), v].join(',')); };
export const recomecarTutorial = () => gravar(null);
export const temTutorial = v => v in PASSOS;

/* ---------- balão ---------- */
let L = [], i = 0, tela = null, espera = 0;
const cx = () => $('#tutorial');
const acha = s => [...document.querySelectorAll(s)].find(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; });
export const tutorialAberto = () => cx().open;

/* chamado a cada troca de tela. Só abre se a tela ainda não foi vista e nada está por cima */
export function talvezTutorial(v) {
  clearTimeout(espera);
  if (!temTutorial(v) || visto(v)) return;
  espera = setTimeout(() => { if (!$('#dialogo').open && !cx().open) abrirTutorial(v); }, 650);
}
export const cancelarTutorial = () => { clearTimeout(espera); if (cx().open) { tela = null; cx().close(); } };
export function abrirTutorial(v) {
  L = (PASSOS[v] || []).filter(p => !p.s || acha(p.s)); if (!L.length) return;
  i = 0; tela = v;
  cx().innerHTML = `<div class="tut-foco" id="tutFoco"></div><section class="tut-balao" id="tutBalao"><div aria-live="polite"><div class="tut-cab"><span class="vazio-ic" id="tutIc"></span><h2 id="tutTit"></h2></div><p id="tutTxt"></p></div>
    <div class="tut-pe"><span class="tut-pontos" id="tutPontos"></span><button type="button" class="btn btn-ghost btn-p" data-tut-ir="-1" id="tutVoltar">Voltar</button><button type="button" class="btn btn-primario btn-p" data-tut-ir="1" id="tutIr"></button></div>
    <button type="button" class="icone-redondo tut-x" data-tut-ir="0" aria-label="Pular o tutorial">${ic('xis', 18)}</button></section>`;
  cx().showModal(); mostrar();
}
function mostrar() {
  const p = L[i], fim = i === L.length - 1;
  $('#tutIc').innerHTML = ic(p.ic, 22); $('#tutTit').textContent = p.t; $('#tutTxt').textContent = p.x;
  $('#tutPontos').innerHTML = `<span class="tut-num">${i + 1} de ${L.length}</span>` + (L.length > 1 ? L.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('') : '');
  $('#tutVoltar').hidden = !i; $('#tutIr').textContent = fim ? 'Entendi' : 'Próximo';
  const a = p.s && acha(p.s);
  if (a && getComputedStyle(a.closest('.sidebar') || a).position !== 'fixed' && !a.closest('.sidebar')) {
    const r = a.getBoundingClientRect(), sobra = innerHeight - r.height, topoAlvo = innerWidth <= 760 ? 70 : Math.max(24, Math.min(sobra / 2, 160));
    scrollTo({ top: scrollY + r.top - topoAlvo, behavior: 'instant' });
  }
  ajustarTutorial(); $('#tutIr').focus({ preventScroll: true });
}
/* põe o foco e o balão no lugar. Também roda quando a tela é redesenhada, rola ou muda de tamanho */
export function ajustarTutorial() {
  if (!cx().open || !L[i]) return;
  const f = $('#tutFoco'), b = $('#tutBalao'), a = L[i].s && acha(L[i].s), W = innerWidth, H = innerHeight, m = 16;
  b.style.left = b.style.top = '0px'; const bw = b.offsetWidth, bh = b.offsetHeight, por = (x, y) => { b.style.left = `${Math.max(m, Math.min(W - bw - m, x))}px`; b.style.top = `${Math.max(m, Math.min(H - bh - m, y))}px`; };
  if (!a) { f.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0;opacity:1`; f.classList.add('nada'); return por((W - bw) / 2, (H - bh) / 2); }
  f.classList.remove('nada');
  const r = a.getBoundingClientRect(), g = 8, x1 = Math.max(4, r.left - g), y1 = Math.max(4, r.top - g), x2 = Math.min(W - 4, r.right + g), y2 = Math.min(H - 4, r.bottom + g);
  f.style.cssText = `left:${x1}px;top:${y1}px;width:${x2 - x1}px;height:${Math.max(0, y2 - y1)}px`;
  const meio = x1 + (x2 - x1) / 2 - bw / 2;
  if (H - y2 >= bh + m + 12) por(meio, y2 + 12);
  else if (y1 >= bh + m + 12) por(meio, y1 - bh - 12);
  else if (W - x2 >= bw + m + 12) por(x2 + 12, y1 + 24);
  else if (x1 >= bw + m + 12) por(x1 - bw - 12, y1 + 24);
  else por(meio, H - bh - m);   // alvo maior que a tela: o balão fica por cima, embaixo
}
function sair(pulou) {
  const v = tela; tela = null; if (v) marcar(v);
  cx().close(); scrollTo({ top: 0, behavior: 'instant' });
  if (v && pulou) toast('Para rever, toque no botão "?" no alto.', 'ok', { rotulo: 'Não mostrar mais', fn: () => { gravar('nao'); toast('Pronto. O botão "?" continua lá.'); } });
}
export function ligarTutorial() {
  const d = cx();
  d.addEventListener('click', ev => { const b = ev.target.closest('[data-tut-ir]'); if (!b) return; ev.stopPropagation(); ir(+b.dataset.tutIr); });
  d.addEventListener('cancel', ev => { ev.preventDefault(); sair(true); });
  d.addEventListener('keydown', ev => { if (ev.key === 'ArrowRight') ir(1); if (ev.key === 'ArrowLeft' && i) ir(-1); });
  addEventListener('resize', ajustarTutorial); addEventListener('scroll', ajustarTutorial, { passive: true });
}
function ir(n) { if (!n) return sair(true); i += n; if (i >= L.length) return sair(false); i = Math.max(0, i); mostrar(); }

/* ---------- palavras explicadas ---------- */
export function abrirTermo(b, glossario) {
  const p = $('#termoPop'), g = glossario.find(x => x[0] === b.dataset.t); if (!g) return;
  p.innerHTML = `<strong>${g[0]}</strong><p>${g[1]}</p>`;
  (b.closest('dialog') || document.body).append(p);
  if (!p.matches(':popover-open')) p.showPopover();
  const r = b.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  p.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2))}px`;
  p.style.top = `${r.bottom + h + 12 > innerHeight ? Math.max(12, r.top - h - 8) : r.bottom + 8}px`;
}
