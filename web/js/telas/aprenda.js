/* Aprenda: textos curtos com um desenho cada. O conteúdo está em ../aprenda.js */
import { ic, fmt, fmt0, fmtC, fmtP } from '../util.js';
import { S, salvar } from '../estado.js';
import { projetar, taxaMensal } from '../calculos.js';
import { ctx, nomeTitulo } from '../mercado.js';
import { topo, abas, VIEWS } from '../nucleo.js';
import { APRENDA } from '../aprenda.js';

const lidos = () => new Set(S.D.lidos);
function marcarLido(id) { if (!S.D.lidos.includes(id)) { S.D.lidos.push(id); salvar(); } }
const ICONE_ARTIGO = { investir: 'tendencia', contas: 'moeda', dividas: 'fogo', reserva: 'escudo', juros: 'tendencia', inflacao: 'porcento', selic: 'escudo', cdb: 'carteira', poupanca: 'queda', ipca: 'plano', etf: 'painel', focus: 'radar', ir: 'porcento', comecotas: 'fechar', corretora: 'lista' };

/* barras horizontais simples: rótulo, trilho e valor */
function barrasH(itens, max, fv = fmt) {
  return `<ul class="vbar">${itens.map(i => `<li><span class="r">${i.rot}${i.sub ? `<small>${i.sub}</small>` : ''}</span><span class="tr"><span style="width:${Math.max(2, Math.min(100, i.v / max * 100))}%;background:${i.cor}"></span></span><strong class="m">${fv(i.v)}</strong></li>`).join('')}</ul>`;
}
const simNao = (sim, nao, tSim = 'Pode', tNao = 'Não pode') => `<div class="sim-nao"><div class="sim"><strong>${ic('ok', 16)}${tSim}</strong>${sim.map(x => `<span>${x}</span>`).join('')}</div><div class="nao"><strong>${ic('xis', 16)}${tNao}</strong>${nao.map(x => `<span>${x}</span>`).join('')}</div></div>`;

/* o desenho de cada texto. Usa os números do seu plano e do mercado de hoje quando existem */
function visualArtigo(id) {
  const c = ctx(), P = S.D.plano;
  const semDados = '<p class="muted">Os números de hoje aparecem aqui quando os dados do mercado carregarem.</p>';
  switch (id) {
    case 'investir': { const n = ['', 'quase nada', 'médio', 'bastante', 'muito'];
      return `<p class="vis-cab">Quanto o valor costuma balançar no caminho:</p>${barrasH([{ rot: 'Tesouro Selic', sub: 'e CDB de liquidez diária', v: 1, cor: 'var(--c-reserva)' }, { rot: 'Tesouro IPCA+', sub: 'antes do vencimento', v: 2, cor: 'var(--c-ipca)' }, { rot: 'Fundos imobiliários', v: 3, cor: 'var(--c-eua)' }, { rot: 'Ações', v: 4, cor: 'var(--c-brasil)' }], 4, v => n[v])}
        <p class="muted pequeno">Uma ideia geral, não uma medida. Balançar mais não quer dizer render mais.</p>`; }
    case 'contas': return `<p class="vis-cab">Exemplo: ganha <strong class="m">R$ 2.500</strong> e gasta <strong class="m">R$ 2.300</strong>. Sobram <strong class="m">R$ 200</strong>.</p>
        ${barrasH([{ rot: 'Entra', v: 2500, cor: 'var(--c-brasil)' }, { rot: 'Sai', v: 2300, cor: 'var(--c-outro)' }, { rot: 'Sobra', sub: 'guarde no dia em que recebe', v: 200, cor: 'var(--c-reserva)' }], 2500, fmt0)}
        <p class="muted pequeno">Guardando metade da sobra, R$ 100 por mês, em um ano são R$ 1.200.</p>`;
    case 'dividas': {
      /* taxas médias de outubro de 2026, do Banco Central, ao ano: rotativo 446% e cheque especial 136,1% */
      const mes = a => 1000 * taxaMensal(a), it = [{ rot: 'Cartão no rotativo', sub: 'custa, por mês', v: mes(446), cor: 'var(--negative)' }, { rot: 'Cheque especial', sub: 'custa, por mês', v: mes(136.1), cor: 'var(--c-outro)' }, ...(c ? [{ rot: 'Tesouro Selic', sub: 'rende, por mês, antes do imposto', v: mes(c.selic), cor: 'var(--c-brasil)' }] : [])];
      return `<p class="vis-cab">O que <strong class="m">R$ 1.000</strong> fazem em um mês:</p>${barrasH(it, it[0].v, fmt0)}<p class="muted pequeno">Taxas médias do Banco Central em outubro de 2026. A sua pode ser diferente: confira na fatura ou no contrato.</p>`;
    }
    case 'reserva': return `<p class="vis-cab">Exemplo: quem gasta <strong class="m">R$ 2.000</strong> por mês e quer 6 meses guarda <strong class="m">R$ 12.000</strong>.</p>
        <div class="meses6" aria-hidden="true">${[1, 2, 3, 4, 5, 6].map(n => `<div class="m6"><div class="cx"><span style="height:100%"></span></div><b>${n}º mês</b></div>`).join('')}</div>
        ${simNao(['Tesouro Selic', 'CDB de liquidez diária', 'Caixinha de banco'], ['Ações e ETFs de ações', 'Tesouro IPCA+', 'Tesouro Prefixado'], 'Oscila pouco', 'Oscila mais')}`;
    case 'juros': {
      const ap = P.aporteMensal || 500, tx = P.rendimento, anos = [5, 10, 15, 20, 25, 30];
      const pts = anos.map(a => ({ a, ...projetar(0, ap, tx, a * 12) })), max = pts.at(-1).v, u = pts.at(-1);
      return `<p class="vis-cab">Investindo <strong class="m">${fmt0(ap)}</strong> por mês, a ${fmtP(tx, 1)} ao ano acima da inflação (a taxa suposta nos seus Ajustes):</p>
        <div class="colunas" role="img" aria-label="Em ${u.a} anos, ${fmt0(u.colocado)} depositados viram ${fmt0(u.v)}">${pts.map(p => `<div class="col"><strong class="m">${fmtC(p.v)}</strong><div class="pilha" style="height:${p.v / max * 100}%"><span class="j" style="flex:${p.v - p.colocado}"></span><span class="d" style="flex:${p.colocado}"></span></div><small>${p.a} anos</small></div>`).join('')}</div>
        <div class="legenda"><span><i style="border-color:var(--c-reserva)"></i>O que você depositou</span><span><i style="border-color:var(--c-brasil)"></i>O que os juros fizeram</span></div>
        <p class="muted pequeno">Em ${u.a} anos você teria depositado ${fmt0(u.colocado)}, e os juros fariam outros ${fmt0(u.v - u.colocado)}. Valores em dinheiro de hoje.</p>`;
    }
    case 'inflacao': {
      if (!c) return semDados;
      return `<div class="equacao"><div><small>Selic</small><strong class="m">${fmtP(c.selic)}</strong></div><span class="op">descontando</span><div><small>Inflação esperada</small><strong class="m">${fmtP(c.ipcaEsp)}</strong></div><span class="op">sobra</span><div class="res"><small>Juro real</small><strong class="m">${fmtP(c.juroReal, 1)}</strong></div></div>
        <p class="muted pequeno">A conta exata divide em vez de subtrair, por isso o juro real dá um pouco menos que a subtração simples.</p>
        ${c.ipca12 != null ? `<div class="etiquetas"><div><small>Há 12 meses</small><strong class="m">R$ 100,00</strong></div><span class="seta-vis">${ic('seta', 20)}</span><div><small>Hoje, a mesma compra</small><strong class="m">${fmt(100 * (1 + c.ipca12 / 100))}</strong></div></div>
        <p class="muted pequeno">Com a inflação de ${fmtP(c.ipca12)} em 12 meses, o que custava R$ 100 passou a custar ${fmt(100 * (1 + c.ipca12 / 100))}. Quem deixou o dinheiro parado perdeu essa diferença.</p>` : ''}`;
    }
    case 'selic': return `<svg class="ilus" viewBox="0 0 600 190" role="img" aria-label="Ilustração: o Tesouro Selic sobe devagar e sem quedas; investimentos de longo prazo sobem e descem no caminho">
        <path d="M20 160 C 120 150, 200 140, 300 128 S 480 104, 580 92" fill="none" stroke="var(--c-brasil)" stroke-width="4" stroke-linecap="round"/>
        <path d="M20 160 C 60 120, 90 175, 130 130 S 190 70, 230 120 S 300 150, 340 90 S 420 40, 460 100 S 540 30, 580 40" fill="none" stroke="var(--c-ipca)" stroke-width="3" stroke-dasharray="6 6" stroke-linecap="round"/>
</svg>
        <div class="legenda"><span><i style="border-color:var(--c-brasil)"></i>Tesouro Selic: sobe devagar e sempre</span><span><i class="trac" style="border-color:var(--c-ipca)"></i>Longo prazo: sobe e desce no caminho</span></div>
        <p class="muted pequeno">Ilustração do formato das linhas, não de valores reais. ${c ? `Hoje a Selic está em ${fmtP(c.selic)} ao ano.` : ''}</p>`;
    case 'ipca': {
      const t = c?.ipcaT;
      return `<svg class="ilus" viewBox="0 0 600 200" role="img" aria-label="Ilustração: o preço do IPCA+ sobe e desce antes do vencimento, mas no vencimento chega exatamente na taxa combinada">
        <path d="M30 170 L 570 40" fill="none" stroke="var(--text-muted)" stroke-opacity=".55" stroke-width="2" stroke-dasharray="4 6"/>
        <path d="M30 170 C 80 140, 110 175, 160 150 S 230 160, 260 150 S 300 175, 330 128 S 420 90, 450 110 S 520 60, 570 40" fill="none" stroke="var(--c-ipca)" stroke-width="4" stroke-linecap="round"/>
        <circle cx="300" cy="160" r="7" fill="var(--negative)"/><text x="300" y="192" text-anchor="middle" class="t2">Vender aqui pode dar menos</text>
        <circle cx="570" cy="40" r="9" fill="var(--positive)"/><text x="556" y="22" text-anchor="end" class="t">No vencimento: a taxa combinada</text>
        <text x="30" y="196" class="t2">Compra</text></svg>
        <p class="muted pequeno">Ilustração. A linha tracejada é o caminho da taxa combinada; a linha cheia é o preço de cada dia. ${t ? `Hoje o ${nomeTitulo(t)} paga IPCA + ${fmtP(t.taxa)} para quem segura até o fim.` : ''}</p>`;
    }
    case 'cdb': {
      if (!c) return semDados;
      const it = [{ rot: 'LCI ou LCA 90% do CDI', sub: 'isenta', v: c.cdi * 0.9, cor: 'var(--c-brasil)' }, { rot: 'CDB 100% do CDI', sub: 'com 17,5% de imposto (1 a 2 anos)', v: c.cdi * 0.825, cor: 'var(--c-ipca)' }];
      if (c.pouAnual != null) it.push({ rot: 'Poupança', sub: 'isenta', v: c.pouAnual, cor: 'var(--c-outro)' });
      return `<p class="vis-cab">Quanto sobra por ano, já sem o imposto, com o CDI de hoje (${fmtP(c.cdi)}):</p>${barrasH(it, Math.max(...it.map(i => i.v)), v => fmtP(v) + ' ao ano')}
        <div class="fgc">${ic('escudo', 22)}<p><strong>FGC:</strong> se o banco quebrar, até R$ 250 mil por CPF em cada banco voltam para você.</p></div>`;
    }
    case 'poupanca': {
      if (!c || c.pouAnual == null) return semDados;
      const pou = 1000 * c.pouAnual / 100, cdb = 1000 * c.cdi * 0.825 / 100;
      return `<p class="vis-cab">Quanto <strong class="m">R$ 1.000</strong> rendem em um ano, já sem o imposto:</p>
        ${barrasH([{ rot: 'CDB a 100% do CDI', sub: 'com 17,5% de imposto', v: cdb, cor: 'var(--c-brasil)' }, { rot: 'Poupança', sub: 'isenta', v: pou, cor: 'var(--c-outro)' }], cdb)}
        <p class="muted pequeno">Diferença: cerca de <strong class="m">${fmt(cdb - pou)}</strong> a mais por ano em cada R$ 1.000. Conta aproximada, sem taxas.</p>`;
    }
    case 'etf': return `<div class="cestas"><div class="cesta"><div class="pontinhos" aria-hidden="true">${'<i></i>'.repeat(30)}</div><div><strong>1 cota</strong><small>um pedaço de todas as empresas do índice</small></div></div></div>
        <p class="muted pequeno">Cada pontinho representa uma empresa dentro da mesma cota.</p>`;
    case 'focus': {
      if (!c) return semDados;
      const f = S.MERC.focus || {}, an = [c.a, c.a + 1, c.a + 2, c.a + 3], vs = an.map(a => f.selic?.anos?.[a]).filter(v => v != null), mx = Math.max(...vs, c.selic);
      return `<div class="fluxo"><div><small>O Copom decide</small><strong>Selic ${fmtP(c.selic)}</strong></div>${ic('seta', 20)}<div><small>Os bancos seguem</small><strong>CDI ${fmtP(c.cdi)}</strong></div>${ic('seta', 20)}<div><small>E isso rende</small><strong>Tesouro Selic, CDB, caixinha</strong></div></div>
        ${vs.length ? `<p class="vis-cab" style="margin-top:20px">O que o Focus espera para a Selic:</p><div class="colunas baixas">${an.map(a => { const v = f.selic?.anos?.[a]; return v == null ? '' : `<div class="col"><strong class="m">${fmtP(v)}</strong><div class="pilha" style="height:${v / mx * 100}%"><span class="d" style="flex:1"></span></div><small>${a}</small></div>`; }).join('')}</div>` : ''}`;
    }
    case 'ir': {
      const deg = [['até 6 meses', 22.5], ['6 meses a 1 ano', 20], ['1 a 2 anos', 17.5], ['mais de 2 anos', 15]];
      return `<p class="vis-cab">Renda fixa: de cada <strong class="m">R$ 100</strong> de rendimento, o imposto leva</p>
        <div class="colunas baixas escada">${deg.map(([r, v]) => `<div class="col"><strong class="m">${fmt(v)}</strong><div class="pilha" style="height:${v / 22.5 * 100}%"><span class="j" style="flex:1"></span></div><small>${r}</small></div>`).join('')}</div>
        <div class="chips-info"><span><strong>Isentos:</strong> poupança, LCI e LCA</span><span><strong>ETFs:</strong> 15% do lucro, só ao vender com lucro</span></div>`;
    }
    case 'comecotas': {
      const M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
      return `<div class="calendario" role="img" aria-label="O come-cotas é cobrado em maio e novembro">${M.map((m, i) => `<span class="${i === 4 || i === 10 ? 'on' : ''}">${m}</span>`).join('')}</div>
        <p class="muted pequeno">Maio e novembro: os meses da cobrança.</p>
        ${simNao(['Fundos de renda fixa', 'Fundos multimercado'], ['Tesouro Direto', 'CDB, LCI e LCA', 'ETFs de ações'], 'Tem come-cotas', 'Não tem')}`;
    }
    case 'corretora': {
      const pas = (t, l) => `<div class="passos-vis"><strong>${t}</strong><ol>${l.map(x => `<li>${x}</li>`).join('')}</ol></div>`;
      return `<div class="dois-passos">${pas('Tesouro', ['Abra "Tesouro Direto" no app da corretora', 'Escolha o título', 'Digite o valor (pode ser fração)', 'Registre no Tino'])}${pas('ETF', ['Abra o home broker', 'Digite o código', 'Escolha quantas cotas', 'Registre no Tino'])}</div>`;
    }
  }
  return '';
}

function vArtigo(a) {
  marcarLido(a.id);
  const s = APRENDA.secoes.find(x => x.id === a.secao), lista = APRENDA.artigos, i = lista.indexOf(a), ant = lista[i - 1], prox = lista[i + 1];
  const comDados = ['inflacao', 'cdb', 'poupanca', 'focus'].includes(a.id);
  return `${topo(a.titulo, `${s.nome} · texto ${i + 1} de ${lista.length}`, `<button class="btn" data-acao="ler" data-id="">${ic('voltar', 18)}Todos os textos</button>`)}
  <div class="entrar leitor" style="--cor:${s.cor}">
    <div class="leitor-princ">
      <section class="card cartao-lilas frase-art" aria-labelledby="hFr"><h2 id="hFr" class="rotulo">Em uma frase</h2><p>${a.frase}</p></section>
      <section class="card vis-art" aria-labelledby="hVis"><h2 id="hVis" class="h2">${comDados ? 'Com os números de hoje' : 'Como funciona'}</h2>${visualArtigo(a.id)}</section>
      <section class="card" aria-labelledby="hPon"><h2 id="hPon" class="h2">O que saber</h2><ol class="pontos-art">${a.pontos.map(([t, x]) => `<li><strong>${t}</strong><p>${x}</p></li>`).join('')}</ol></section>
    </div>
    <aside class="leitor-lado">
      ${a.cuidado ? `<section class="card cuidado-art" aria-labelledby="hCui"><h2 id="hCui" class="h2">${ic('aviso', 18)}Cuidado</h2><p>${a.cuidado}</p></section>` : ''}
      ${a.tino ? `<section class="card" aria-labelledby="hTi"><h2 id="hTi" class="h2">No Tino</h2><p class="muted">${a.tino.texto}</p><button class="btn" data-ir="${a.tino.tela}" style="margin-top:14px">${ic(VIEWS.find(v => v.id === a.tino.tela).icone, 18)}${a.tino.rotulo}</button></section>` : ''}
      <nav class="art-nav" aria-label="Outros textos">
        ${prox ? `<button class="card art-prox" data-acao="ler" data-id="${prox.id}"><small>Próximo texto</small><strong>${prox.titulo}</strong><span class="abrir">Ler ${ic('seta', 14)}</span></button>` : `<button class="card art-prox" data-acao="ler" data-id=""><small>Fim da trilha</small><strong>Voltar para todos os textos</strong></button>`}
        ${ant ? `<button class="link" data-acao="ler" data-id="${ant.id}">${ic('voltar', 16)}Anterior: ${ant.titulo}</button>` : ''}
      </nav>
    </aside>
  </div>`;
}

const palavras = () => `<section class="card s12" aria-labelledby="hGlo"><div class="card-cab"><div><h2 id="hGlo">Glossário</h2><p class="muted pequeno">${APRENDA.glossario.length} palavras que aparecem no app</p></div>
    <div class="campo busca-glo"><label for="c-glossario" class="sr-only">Procurar no glossário</label><input type="text" id="c-glossario" placeholder="Procurar uma palavra" autocomplete="off"></div></div>
    <dl class="glossario">${APRENDA.glossario.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>
    <p class="muted" id="gloVazio" hidden>Nenhuma palavra encontrada.</p></section>
  <section class="card s12" aria-labelledby="hFon"><div class="card-cab"><div><h2 id="hFon">Fontes oficiais</h2></div></div>
    <ul class="noticias fontes">${APRENDA.fontes.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener noreferrer"><strong>${t} ${ic('externo', 14)}</strong><small>${u.replace('https://', '')}</small></a></li>`).join('')}</ul>
    <p class="muted pequeno" style="margin-top:12px">Conteúdo educativo revisado em dezembro de 2026. Regras de imposto e taxas podem mudar.</p></section>`;
export function vAprenda(arg) {
  const art = arg && APRENDA.artigos.find(a => a.id === arg);
  if (art) return vArtigo(art);
  const ABAS = [['aprenda', 'Textos'], ['aprenda/palavras', 'Palavras']];
  if (arg === 'palavras') return `${topo('Aprenda', 'O que significa cada palavra')}${abas(ABAS, 'aprenda/palavras', 'Aprenda')}<div class="grid entrar">${palavras()}</div>`;
  const L = lidos(), tot = APRENDA.artigos.length, n = APRENDA.artigos.filter(a => L.has(a.id)).length, prox = APRENDA.artigos.find(a => !L.has(a.id));
  return `${topo('Aprenda', 'O essencial para investir com segurança, em linguagem simples')}${abas(ABAS, 'aprenda', 'Aprenda')}
  <div class="entrar trilha">
  <section class="card cartao-roxo trilha-heroi" aria-labelledby="hTri">
    <div class="trilha-prog"><h2 id="hTri" class="rotulo">Sua trilha</h2><p class="trilha-num"><strong class="m">${n}</strong> de ${tot} textos lidos</p><div class="barrinha"><span style="width:${n / tot * 100}%"></span></div></div>
    <div class="trilha-acao">${prox ? `<p>${n ? 'Continue de onde parou' : 'Comece por aqui'}</p><button class="btn btn-branco" data-acao="ler" data-id="${prox.id}">${ic('aprenda', 18)}${prox.titulo}</button>` : '<p>Você leu todos os textos. Volte quando quiser rever algum.</p>'}</div>
  </section>
  <div class="tr-secoes">${APRENDA.secoes.map((s, i) => `<section class="card tr-sec tr-${s.id}" aria-labelledby="hS-${s.id}" style="--cor:${s.cor}">
    <h2 id="hS-${s.id}"><span class="passo-n" aria-hidden="true">${i + 1}</span>${s.nome}</h2><ul class="tr-lista">${APRENDA.artigos.filter(a => a.secao === s.id).map(a => `<li><button type="button" class="tr-texto" data-acao="ler" data-id="${a.id}"><span class="art-ic" aria-hidden="true">${ic(ICONE_ARTIGO[a.id] || 'aprenda', 20)}</span><span class="tr-t"><strong>${a.titulo}</strong><small>${a.resumo}</small></span>${L.has(a.id) ? `<span class="tr-lido">${ic('ok', 18)}<span class="sr-only">Lido</span></span>` : ic('seta', 16)}</button></li>`).join('')}</ul></section>`).join('')}</div>
  </div>`;
}
