/* Tutorial de cada tela: balões que apontam para as partes, uma por vez.
   Abre sozinho na primeira visita e volta pelo botão "?" do topo.
   O que já foi visto fica neste navegador, fora dos dados da carteira. */
import { $, ic, toast } from './util.js';
import { CONFIG } from './config.js';
import { professor, darAula, escolherLugar, assentarProf, alturaProf, calar } from './professor.js';

/* s: o que destacar (pode ter mais de uma opção; sem s, o balão fica no meio). Passo cujo alvo não está na tela é pulado.
   x: o que é aquela parte. f: o que a pessoa faz ali (sem f, não há o que fazer), com o nome do botão como aparece na tela */
const PASSOS = {
  painel: [
    { t: 'Oi, eu sou o Tino', x: 'Eu te ajudo a guardar dinheiro e a saber quanto dá para gastar. O dinheiro continua no seu banco: aqui a gente só anota e faz as contas.', f: 'Vá tocando em "Próximo". Em cada parte eu digo o que é e o que fazer.' },
    { s: '.hj-acao', t: 'Guardar dinheiro', x: 'Este botão anota que você guardou, e a sua meta logo acima anda. Ele não tira dinheiro da sua conta.', f: 'Toque em "Guardar" e passe o mesmo valor para a reserva, no app do seu banco.' },
    { s: '.hj-dia', t: 'O seu gasto de hoje', x: 'Quanto cabe gastar hoje sem atrapalhar as contas nem a sua meta.', f: 'Olhe antes de comprar. Toque no bloco para ver de onde sai a conta.' },
    { s: '#fab', t: 'O botão de registrar', x: 'Serve para anotar qualquer coisa: um gasto, uma conta dividida, um dinheiro emprestado.', f: 'Aconteceu algo com o seu dinheiro? Toque aqui e escolha o que foi. Ele aparece em todas as telas principais.' },
    { s: '.hj-av', t: 'O aviso do momento', x: 'A coisa mais importante para fazer agora.', f: 'Não sabe por onde começar? Toque aqui.' },
    { s: '.hj-ver', t: 'Ver meu mês', x: 'Aqui ficam quanto entrou e saiu, os lembretes e as missões.', f: 'Toque quando quiser ver tudo com calma.' },
    { s: '#nav', t: 'As partes do app', x: 'Hoje é o resumo. Gastos mostra o que saiu. Dividir é o dinheiro com os amigos. Guardar tem reserva e desejos. Mais tem todo o resto.', f: 'Abra uma por vez: eu explico cada uma. Ficou com dúvida depois? Toque no "?" no alto da tela.' },
  ],
  mes: [
    { s: '.mes-abas', t: 'Uma coisa por vez', x: 'Resumo mostra o mês. Lembretes tem o que pede atenção. Fogo e missões é um jogo para manter o costume.', f: 'Toque numa aba para trocar.' },
    { s: '.mes4', t: 'O mês numa barra', x: 'Quanto você gastou, quanto guardou e quanto ainda tem.', f: 'Abra "De onde vem esse número" para ver a conta.' },
  ],
  guardar: [
    { s: '.guardar-heroi', t: 'O que você já guardou', x: 'O total e a sua reserva, que é o dinheiro para imprevistos. Barra cheia quer dizer reserva completa.', f: 'Guardou no banco? Toque em "Guardei dinheiro" para somar aqui.' },
    { s: '.c-passo', t: 'O que fazer neste mês', x: 'Quanto guardar em cada objetivo este mês, pelo seu plano.', f: 'Passe o valor no app do banco e toque em "Guardei". Precisou usar a reserva? Toque em "Usei a reserva".' },
    { s: '.abas', t: 'Desejos e metas', x: 'Do outro lado fica o que você quer alcançar: desejos, metas do ano, desafios e onde guardar.', f: 'Quer juntar para um tênis? Abra "Desejos e metas" e toque em "Novo desejo".' },
  ],
  racha: [
    { s: '.amigos-heroi', t: 'O dinheiro com os amigos', x: 'De um lado, quanto te devem. Do outro, quanto você deve.' },
    { s: '.acoes-grade', t: 'O que aconteceu?', x: 'Cada botão é uma situação: dividir uma conta, emprestar, ficar devendo, uma viagem, uma vaquinha.', f: 'Toque na que combina, diga o valor e as pessoas. O Tino faz a divisão.' },
    { s: '.am-lista [data-lado="me"].btn', t: 'Cobrar sem climão', x: 'Uma mensagem de cobrança já escrita e o QR do Pix com o valor.', f: 'Toque em "Cobrar" e escolha. O Tino não manda nada sozinho.' },
    { s: '#conteudo .abas', t: 'O que mais tem aqui', x: 'Viagens, vaquinhas e assinaturas ficam na segunda aba.' },
  ],
  dois: [
    { s: '.dois-inicio, .dois-heroi', t: 'A casa de vocês', x: 'Casal ou família vê junto só o que é da casa. Renda, saldo e os outros gastos continuam só seus.', f: 'Escolha casal, família ou apê, toque em "Começar" e mande o link para a outra pessoa.' },
    { s: '.dois-tela .hj-guardar', t: 'Encher junto', x: 'Cada um anota o que guardou, e a barra mostra a parte de cada pessoa.' },
    { s: '#conteudo .abas', t: 'O dia a dia da casa', x: '"Contas da casa" mostra quem passa quanto, as contas de todo mês e o combinado. "Lista" é a lista de compras de vocês.', f: 'Abra "Lista" e anote algo que está faltando em casa.' },
  ],
  mais: [
    { s: '.dc-grupos', t: 'Tudo o que o Tino faz', x: 'As funções ficam juntas pelo que você quer fazer: guardar, controlar os gastos, dividir, anotar ou aprender.', f: 'Toque num grupo para abrir. Sabe o que procura? Escreva no campo do alto.' },
  ],
  metasano: [
    { s: '#conteudo .card, .metas-ano', t: 'Metas do ano', x: 'O Tino sugere algumas pelo seu plano e confere sozinho. Você também pode criar as suas.', f: 'Escolha as que você quer. Para fazer uma sua, toque em "Criar minha meta".' },
  ],
  retro: [
    { s: '#stories, .vazio', t: 'Sua retrospectiva', x: 'O resumo do seu ano com dinheiro, em telas curtas.', f: 'Passe para o lado para ver a próxima. No final dá para copiar o resumo.' },
  ],
  gastos: [
    { s: '.vivo-heroi', t: 'O seu mês até agora', x: 'Quanto já gastou, quanto sobra para o mês e quanto dá por dia.', f: 'Olhe o "Por dia". Se gastar até isso, o mês fecha dentro do limite.' },
    { s: '.c-anotar', t: 'Anotar um gasto', x: 'É assim que o Tino descobre para onde vai o seu dinheiro. Ele escolhe a categoria e aprende quando você corrige.', f: 'Escreva "30 mercado" e toque em "Anotar". Se repetir muito, use os botões em "Os de sempre".' },
    { s: '#fab', t: 'O botão de registrar', x: 'Serve para anotar qualquer coisa: um gasto, uma conta dividida, um dinheiro emprestado.', f: 'Toque aqui e escolha o que aconteceu.' },
    { s: '.topo .arq', t: 'Trazer do banco', x: 'O extrato é a lista de tudo que entrou e saiu da sua conta. Com ele, você não precisa anotar um por um.', f: 'No app do banco, baixe o extrato em OFX, CSV, Excel ou PDF. Depois toque aqui e escolha o arquivo. Ele não sai do seu aparelho.' },
    { s: '[aria-labelledby="h-limites"]', t: 'Para onde foi', x: 'Cada categoria, com quanto já saiu e o limite dela.', f: 'Toque numa categoria para ver os gastos que estão nela.' },
    { s: '#conteudo .abas', t: 'O que mais tem aqui', x: '"Contas" mostra o que vence. "Cartão" mostra a fatura. "Economizar" mostra onde dá para cortar.', f: 'Depois de anotar por uns dias, abra "Economizar".' },
  ],
  raiox: [
    { s: '[aria-labelledby="h-rx"], .vazio', t: 'O seu mês em três partes', x: 'O essencial, que não dá para parar. O que dá para ajustar. E o que fica com você para guardar.', f: 'Quer guardar mais? Comece pelo que "dá para ajustar".' },
    { s: '.c-folego', t: 'Quanto tempo você aguenta', x: 'Por quantos meses a sua reserva pagaria as contas se a renda parasse.' },
    { s: '.c-se', t: 'E se gastasse menos?', x: 'Um teste: mostra quanto um corte pequeno vira com o tempo.', f: 'Escolha um gasto e arraste a barra. É só simulação, nada muda no seu plano.' },
  ],
  cartoes: [
    { s: '.carteira-c, .cartoes-tela .vazio', t: 'Os seus cartões', x: 'Cada cartão fica aqui, com o que você já gastou nele.', f: 'Arraste para o lado para trocar de cartão. Toque no do meio para ver o verso. Para cadastrar outro, é só tocar no banco.' },
    { s: '.cc', t: 'A fatura aberta', x: 'É o que você já gastou e ainda vai pagar. O dia em que fecha separa uma fatura da outra.', f: 'Troque de cartão e veja a fatura mudar.' },
    { s: '[data-acao="compra-nova"]', t: 'Comprou parcelado?', x: 'O Tino divide a compra e coloca cada parcela no mês certo.', f: 'Toque aqui ou anote do seu jeito: "tênis 300 em 6x".' },
    { s: '.pm', t: 'Os próximos meses', x: 'Quanto do dinheiro que ainda nem caiu já está comprometido com parcelas.', f: 'Olhe antes de parcelar mais uma. Toque num mês para ver o que cai nele.' },
  ],
  contas: [
    { s: '.contas-tela .vivo-heroi, .vazio', t: 'O que vence', x: 'As contas que se repetem, como internet e academia, e quanto sobra depois delas.', f: 'Cadastre cada conta uma vez, com o valor e o dia. O Tino lembra antes de vencer.' },
    { s: '[data-acao="saldo-conta"]', t: 'O dinheiro na conta', x: 'O Tino precisa saber quanto você tem no banco para dizer quanto sobra.', f: 'Veja o saldo no app do banco, toque aqui e escreva o valor.' },
    { s: '[data-acao="conta-paguei"]', t: 'Pagou a conta?', x: 'Marca a conta como paga e já coloca nos gastos do mês. O pagamento em si é no seu banco.', f: 'Pague no banco e depois toque em "Paguei".' },
  ],
  dividas: [
    { s: '.dividas-tela .vivo-heroi, .vazio', t: 'Sair das dívidas', x: 'O Tino calcula em que mês a dívida acaba e qual pagar primeiro.', f: 'Toque em "Adicionar dívida" e diga quanto deve e os juros. Eles aparecem na fatura ou no contrato.' },
    { s: '#dv-extra', t: 'E se pagar um pouco mais?', x: 'Mostra quanto tempo e quanto de juros você economiza.', f: 'Escreva um valor a mais por mês e veja a data mudar. Nada é salvo só por testar.' },
    { s: '#dvFila', t: 'Uma de cada vez', x: 'A ordem para pagar. A de juros mais altos vem primeiro, porque é a que mais cresce.', f: 'Coloque o dinheiro extra na primeira da lista. Nas outras, pague o mínimo.' },
  ],
  fechar: [
    { s: '.passos', t: 'Fechar o mês', x: 'Uma revisão rápida: o que entrou, o que você guardou e o que gastou. É feita uma vez por mês.', f: 'Responda os quatro passos, um por vez. Leva poucos minutos.' },
    { s: '.campo:has(#f-renda)', t: 'Quanto você ganhou', x: 'Tudo que entrou no mês: salário, bico, mesada.', f: 'Confira o valor que já vem preenchido e corrija se foi diferente. Aproximado já serve.' },
    { s: '.resumo-final', t: 'O mês já vem somado', x: 'A gente juntou o que você registrou: o que entrou, o que gastou e o que guardou.', f: 'Confira os valores. Se algum estiver diferente, toque em "Mudar" embaixo dele.' },
    { s: '#ladoFechar', t: 'Sua meta ao vivo', x: 'Mostra como o mês está ficando enquanto você preenche.' },
    { t: 'Errou? Sem problema', x: 'Nada é salvo até você tocar em "Salvar o mês".', f: 'Se perceber um erro depois, abra o "Histórico" e toque em "Editar" no mês.' },
  ],
  plano: [
    { s: '#plHeroi .plano-num', t: 'Quanto guardar por mês', x: 'O valor que cabe na sua vida, pelo que você ganha e gasta.', f: 'Veja se parece possível para você. Se não, mude o ritmo logo abaixo.' },
    { s: '.opc-ritmo', t: 'O seu ritmo', x: 'Leve pesa menos no mês. Forte chega mais rápido.', f: 'Toque em um. Na dúvida, comece pelo Leve: dá para trocar quando quiser.' },
    { s: '#plEtapas', t: 'O caminho, em ordem', x: 'Primeiro a reserva para imprevistos, depois os seus objetivos.', f: 'Olhe só a etapa com "Você está aqui". As outras vêm depois.' },
    { s: '.onde', t: 'Onde deixar o dinheiro', x: 'Dois lugares simples e seguros para a reserva, em que dá para tirar quando precisar.', f: 'Toque em "Como funciona" para entender. Depois procure no app do seu banco.' },
    { s: '#plOrigem', t: 'De onde sai o dinheiro', x: 'Quanto o Tino sugere diminuir em cada gasto para sobrar o valor do plano.', f: 'Não concorda com algum? Mude o valor e o plano se refaz na hora.' },
    { s: '#plResp', t: 'Mudou algo na sua vida?', x: 'As respostas que o plano usa: renda, gastos, dívidas e objetivo.', f: 'Toque em "Mudar" na resposta que ficou velha. O plano se refaz.' },
  ],
  /* a aba Investir de quem ainda está no passo a passo */
  comecar: [
    { s: '.c-primeiros .card-cab', t: 'Primeira vez investindo?', x: 'Cinco passos curtos, do zero até o primeiro dinheiro rendendo.', f: 'Siga na ordem e sem pressa. O Tino lembra onde você parou.' },
    { s: '.primeiros .agora', t: 'O passo de agora', x: 'Só um fica aberto por vez, para não confundir.', f: 'Leia, faça o que ele pede e toque em "Feito". O próximo abre sozinho.' },
    { t: 'O dinheiro fica no seu banco', x: 'O Tino não mexe no seu dinheiro. Ele ensina e anota.', f: 'Na hora de investir, use o app do banco ou da corretora. Depois volte e registre aqui.' },
  ],
  aporte: [
    { s: '.aporte-valor', t: 'Quanto você vai guardar', x: 'O valor que você tem para guardar agora.', f: 'Escreva qualquer valor. Começar com pouco já vale.' },
    { s: '#resAporte', t: 'Como dividir', x: 'Quanto desse valor vai para a reserva e quanto vai para cada objetivo.', f: 'Passe cada parte no app do banco e toque em "Registrar" ao lado dela.' },
    { t: 'O dinheiro fica no seu banco', x: 'O Tino não mexe no seu dinheiro. "Registrar" só anota o que você já fez.', f: 'Primeiro guarde no banco, depois registre aqui.' },
  ],
  carteira: [
    { s: '.topo [data-acao="novo-ativo"], .vazio', t: 'Colocar o que você tem', x: 'Aqui entra todo lugar em que você tem dinheiro guardado: caixinha, CDB, Tesouro, ações.', f: 'Toque em "Adicionar" e coloque um de cada vez, com o nome e o valor.' },
    { s: '.heroi-tela', t: 'Tudo somado', x: 'Quanto vale hoje, quanto já rendeu (o ganho) e como está dividido.' },
    { s: '.inv', t: 'Manter o valor certo', x: 'Um dos seus investimentos. O rendimento muda o valor com o tempo.', f: 'Uma vez por mês, veja o saldo no app do banco e toque em "Atualizar saldo".' },
    { s: '.c-compara', t: 'Está rendendo bem?', x: 'Compara você com o CDI, que é a referência da renda fixa, e com a inflação, que é a alta dos preços.', f: 'Veja se você está acima da inflação. Se estiver abaixo, o seu dinheiro está perdendo valor.' },
  ],
  metas: [
    { s: '[aria-labelledby="hMt"]', t: 'As suas metas', x: 'Para que serve o dinheiro que você guarda: viagem, faculdade, casa.', f: 'Crie uma com valor e data. O Tino diz quanto guardar por mês para chegar lá.' },
    { s: '[aria-labelledby="hSim"]', t: 'Ver o futuro', x: 'Uma simulação de quanto o dinheiro pode virar. Não é promessa.', f: 'Mude o valor por mês e arraste a barra dos anos.' },
    { s: '.viver', t: 'Viver de renda', x: 'Quanto você precisaria ter para o rendimento pagar a sua vida.', f: 'Escreva quanto queria receber por mês e veja a conta.' },
  ],
  historico: [
    { s: '.abas', t: 'Duas formas de olhar', x: '"Mês a mês" é o resumo de cada mês. "Movimentações" é cada vez que você guardou ou tirou dinheiro.', f: 'Toque em uma das duas para trocar.' },
    { s: '.tab-meses, .vazio', t: 'Os seus meses', x: 'Quanto ganhou, gastou e guardou em cada mês que você fechou.', f: 'Algum número errado? Toque em "Editar" no mês.' },
  ],
  movimentos: [
    { s: '.topo [data-acao="mov"], .vazio', t: 'Registrar o que aconteceu', x: 'Depósito é dinheiro que você colocou. Saque é o que tirou. Dividendo é o que uma ação te pagou.', f: 'Toque em "Registrar" sempre que mexer nos investimentos lá no banco.' },
    { s: '.mov', t: 'Corrigir um registro', x: 'Cada linha é um movimento que você já registrou.', f: 'Toque na linha para mudar ou apagar.' },
  ],
  radar: [
    { s: '#conteudo .abas', t: 'Os números do Brasil', x: 'Juros, inflação, dólar e bolsa, de fontes públicas.', f: 'Não precisa olhar todo dia. Uma vez por mês está ótimo.' },
    { s: '[aria-labelledby="hLei"]', t: 'O que eles querem dizer', x: 'A mesma informação, em português claro.', f: 'Comece por aqui. Se entender esta parte, já basta.' },
    { s: '.c-voce', t: 'E na sua vida?', x: 'Quanto a sua reserva renderia em cada lugar durante um ano.', f: 'Compare os valores e veja se o seu dinheiro está em um lugar que rende menos.' },
    { s: '[aria-labelledby="hNum"]', t: 'Valores de hoje', x: 'A Selic é a mais importante para quem começa. Quanto maior, mais a renda fixa rende.', f: 'Só consulte quando precisar de um número.' },
  ],
  onde: [
    { s: '.niveis', t: 'Escolher um nível', x: 'Os lugares para deixar dinheiro, do mais seguro ao mais arriscado. Arriscado quer dizer que pode perder valor.', f: 'Toque em um nível para ver o que existe nele. Para a reserva, olhe o "Mais seguro".' },
    { s: '#hOf', t: 'Viu uma oferta no banco?', x: 'O Tino traduz a oferta: quanto rende em reais, a garantia, o prazo e o imposto.', f: 'Copie a oferta como está no app do banco e escreva aqui embaixo.' },
  ],
  comparar: [
    { s: '.abas', t: 'Qual renderia mais?', x: 'Compara os tipos de renda fixa lado a lado, já sem o imposto.', f: 'Escolha um valor e por quanto tempo vai deixar. O resultado aparece na hora.' },
  ],
  aprenda: [
    { s: '.trilha-heroi', t: 'Aprender aos poucos', x: 'Textos curtos, com desenho. Cada um leva uns dois minutos.', f: 'Abra o primeiro da trilha. Um por dia já é muito bom.' },
    { s: '.busca-glo', t: 'Palavra estranha?', x: 'Um dicionário das palavras de dinheiro.', f: 'Escreva a palavra aqui, por exemplo "CDB", e veja o que significa.' },
  ],
  ajustes: [
    { s: '[aria-labelledby="hPl"]', t: 'Você e o seu plano', x: 'O seu nome, quanto quer guardar e o dia em que recebe.', f: 'Mudou de salário ou de dia? Corrija aqui e toque em "Salvar".' },
    { s: '[aria-labelledby="hDa"]', t: 'Não perder os seus dados', x: 'O que você anota fica neste navegador. A cópia é a sua segurança se trocar de aparelho.', f: 'Toque em "Baixar cópia" de vez em quando e guarde o arquivo.' },
  ],
};

/* ---------- o que já foi visto ---------- */
const CH = 'tino-app:tutorial', V = 'v2';   /* mudou muito? troque o V: quem não desligou o tutorial vê de novo, uma vez */
const ler = () => { try { const s = localStorage.getItem(CH) || ''; return s === 'nao' || s.split(',').includes(V) ? s : V; } catch (e) { return 'nao'; } };
const gravar = v => { try { if (v == null) localStorage.removeItem(CH); else localStorage.setItem(CH, v); } catch (e) { /* segue sem guardar */ } };
const visto = v => { const s = ler(); return s === 'nao' || s.split(',').includes(v); };
const marcar = v => { if (!visto(v)) gravar([...ler().split(',').filter(Boolean), v].join(',')); };
export const recomecarTutorial = () => gravar(null);
export const temTutorial = v => v in PASSOS;

/* ---------- balão ---------- */
let L = [], i = 0, tela = null, espera = 0, primeira = true;
const cx = () => $('#tutorial');
const acha = s => [...document.querySelectorAll(s)].find(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; });
export const tutorialAberto = () => cx().open;

/* chamado a cada troca de tela. Só abre se a tela ainda não foi vista e nada está por cima */
export function talvezTutorial(v) {
  clearTimeout(espera);
  if (!temTutorial(v) || visto(v)) return;
  espera = setTimeout(() => { if (!$('#dialogo').open && !cx().open) abrirTutorial(v); }, 650);
}
export const cancelarTutorial = () => { clearTimeout(espera); if (cx().open) { tela = null; calar(); cx().close(); } };
export function abrirTutorial(v) {
  L = (PASSOS[v] || []).filter(p => !p.s || acha(p.s)); if (!L.length) return;
  i = 0; tela = v; primeira = true;
  cx().innerHTML = `<div class="tut-foco" id="tutFoco"></div><section class="tut-balao" id="tutBalao"><div aria-live="polite"><div class="tut-cab"><span class="tut-tino"></span><h2 id="tutTit"></h2></div><p id="tutTxt"></p><p class="tut-faca"><strong>O que fazer</strong><span id="tutFaz"></span></p></div>
    <div class="tut-pe"><span class="tut-pontos" id="tutPontos"></span><button type="button" class="btn btn-ghost btn-p" data-tut-ir="-1" id="tutVoltar">Voltar</button><button type="button" class="btn btn-primario btn-p" data-tut-ir="1" id="tutIr"></button></div>
    <button type="button" class="icone-redondo tut-x" data-tut-ir="0" aria-label="Pular o tutorial">${ic('xis', 18)}</button></section>${professor()}`;
  cx().showModal(); mostrar();
}
const moldura = () => {
  const a = L[i]?.s && acha(L[i].s); if (!a) return null; const r = a.getBoundingClientRect(), g = 8;
  return { x1: Math.max(4, r.left - g), y1: Math.max(4, r.top - g), x2: Math.min(innerWidth - 4, r.right + g), y2: Math.min(innerHeight - 4, r.bottom + g) };
};
function mostrar() {
  const p = L[i], fim = i === L.length - 1;
  $('#tutTit').textContent = p.t; $('#tutTxt').textContent = p.x; $('#tutFaz').textContent = p.f || ''; $('.tut-faca').hidden = !p.f;
  $('#tutPontos').innerHTML = `<span class="tut-num">${i + 1} de ${L.length}</span>` + (L.length > 1 ? L.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('') : '');
  $('#tutVoltar').hidden = !i; $('#tutIr').textContent = fim ? 'Entendi' : 'Próximo';
  const a = p.s && acha(p.s);
  if (a && getComputedStyle(a.closest('.sidebar') || a).position !== 'fixed' && !a.closest('.sidebar')) {
    const r = a.getBoundingClientRect(), sobra = innerHeight - r.height, topoAlvo = innerWidth <= 760 ? alturaProf() + 16 : Math.max(24, Math.min(sobra / 2, 160));
    scrollTo({ top: scrollY + r.top - topoAlvo, behavior: 'instant' });
  }
  const b = $('#tutBalao'); b.classList.remove('com-tino'); arrumar(); const vai = escolherLugar(moldura); if (!vai) { b.classList.add('com-tino'); arrumar(); }
  darAula(i, vai, !!p.f, primeira, fim); primeira = false; $('#tutIr').focus({ preventScroll: true });
}
/* põe o foco e o balão no lugar. Também roda quando a tela é redesenhada, rola ou muda de tamanho */
export function ajustarTutorial() {
  if (!cx().open || !L[i]) return;
  arrumar(); assentarProf();
}
function arrumar() {
  const f = $('#tutFoco'), b = $('#tutBalao'), a = moldura(), W = innerWidth, H = innerHeight, m = 16;
  b.style.left = b.style.top = '0px'; const bw = b.offsetWidth, bh = b.offsetHeight, por = (x, y) => { b.style.left = `${Math.max(m, Math.min(W - bw - m, x))}px`; b.style.top = `${Math.max(m, Math.min(H - bh - m, y))}px`; };
  if (!a) { f.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0;opacity:1`; f.classList.add('nada'); return por((W - bw) / 2, (H - bh) / 2); }
  f.classList.remove('nada');
  const { x1, y1, x2, y2 } = a, prof = alturaProf();
  f.style.cssText = `left:${x1}px;top:${y1}px;width:${x2 - x1}px;height:${Math.max(0, y2 - y1)}px`;
  const meio = x1 + (x2 - x1) / 2 - bw / 2;
  if (H - y2 >= bh + m + 12) por(meio, y2 + 12);
  else if (y1 >= bh + m + prof + 6) por(meio, y1 - bh - prof - 6);   // com lugar para o professor entre os dois
  else if (y1 >= bh + m + 12) por(meio, y1 - bh - 12);
  else if (W - x2 >= bw + m + 12) por(x2 + 12, y1 + 24);
  else if (x1 >= bw + m + 12) por(x1 - bw - 12, y1 + 24);
  else por(meio, y1 > H - y2 ? m : H - bh - m);   // alvo maior que a tela: o balão fica do lado que tem mais espaço
}
function sair(pulou) {
  const v = tela; tela = null; if (v) marcar(v);
  calar(); cx().close(); scrollTo({ top: 0, behavior: 'instant' });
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
