/* Ajustes: tudo que o usuário controla, inclusive os próprios dados */
import { ic, esc, campo, valorInput, plural, fmtPp, fmt0, baixarArquivo, toast } from '../util.js';
import { S, corDe, ativoDe, classeDe } from '../estado.js';
import { divisaoValida, hojeISO, emOrdem } from '../calculos.js';
import { CONFIG } from '../config.js';
import { topo } from '../nucleo.js';

export function vAjustes() {
  const D = S.D, P = D.plano;
  return `${topo('Ajustes', 'O Tino do seu jeito')}<div class="grid entrar ajustes-cols">
    <section class="card s7" aria-labelledby="hPl"><div class="card-cab"><h2 id="hPl">Você e seu plano</h2></div><form data-form="plano" novalidate><div class="campos c2">
      ${campo({ id: 'p-nome', rotulo: 'Como quer ser chamado', valor: D.perfil.nome, ph: 'Opcional', attrs: 'maxlength="40"', classe: 'inteiro' })}
      ${campo({ id: 'p-aporte', rotulo: 'Quanto quer guardar por mês', tipo: 'dinheiro', valor: valorInput(P.aporteMensal), ph: 'Opcional' })}
      ${campo({ id: 'p-dia', rotulo: 'Dia em que recebe', tipo: 'numero', valor: P.diaAporte ?? '', ph: 'Opcional', pre: 'dia', dica: 'o painel lembra de guardar nesse dia' })}
      ${campo({ id: 'p-rend', rotulo: 'Rendimento suposto', tipo: 'numero', valor: valorInput(P.rendimento), suf: '% ao ano', dica: 'acima da inflação, usado nas metas e no simulador' })}
      ${campo({ id: 'p-tol', rotulo: 'Avisar quando a divisão sair', tipo: 'numero', valor: valorInput(P.tolerancia), suf: 'pontos', dica: 'com 5, avisa se a meta é 30% e está abaixo de 25% ou acima de 35%' })}
    </div><div class="form-rodape"><button type="submit" class="btn btn-primario">${ic('ok', 18)}Salvar</button></div></form></section>
    <div class="s5 coluna">
      <section class="card" aria-labelledby="hMo"><div class="card-cab"><h2 id="hMo">Meu plano</h2><button type="button" class="link" data-ir="plano">${D.guia ? `${ic('editar', 16)}Mudar` : 'Montar'}</button></div><p class="muted">${D.guia ? `Feito para quem ganha ${fmt0(D.guia.renda)} por mês. Mude qualquer resposta quando quiser.` : 'Responda algumas perguntas e o Tino monta quanto guardar e em que ordem.'}</p></section>
      <section class="card" aria-labelledby="hOr"><div class="card-cab"><h2 id="hOr">Gastos</h2><button type="button" class="link" data-acao="abrir-orcamento">${ic('editar', 16)}Mudar</button></div><p class="muted">${D.orcamento.map(c => esc(c.nome)).join(', ') || 'Nenhuma categoria.'}</p></section>
      <section class="card" aria-labelledby="hTp"><div class="card-cab"><h2 id="hTp">Tipos e divisão</h2><button type="button" class="link" data-acao="abrir-divisao">${ic('editar', 16)}Mudar</button></div>
        ${D.classes.map(c => `<div class="linha"><span><i class="bola" style="background:${corDe(c)}"></i>${esc(c.nome)}</span><strong>${[c.alvo != null && divisaoValida(D.classes) ? fmtPp(c.alvo) : '', c.primeiroAte > 0 ? `até ${fmt0(c.primeiroAte)}` : ''].filter(Boolean).join(' · ') || '<span class="muted">sem meta</span>'}</strong></div>`).join('') || '<p class="muted">Nenhum tipo criado.</p>'}</section>
      <section class="card" aria-labelledby="hPa"><div class="card-cab"><h2 id="hPa">Painel</h2><button type="button" class="link" data-acao="abrir-painel">${ic('editar', 16)}Personalizar</button></div><p class="muted">${plural(D.painel.filter(c => c.on).length, 'cartão ligado', 'cartões ligados')} de ${D.painel.length}. Você escolhe quais, o tamanho e a ordem.</p></section>
    </div>
    <section class="card s12 ajuste-linha" aria-labelledby="hAj"><div><h2 id="hAj" class="h2">Tutorial e aparência</h2><p class="muted">Veja de novo a explicação de cada tela ou troque entre o tema claro e o escuro.</p></div><div class="dados-acoes"><button type="button" class="btn" data-acao="tutorial-de-novo">${ic('ajuda', 18)}Ver os tutoriais de novo</button><button type="button" class="btn" data-acao="tema">${ic('lua', 18)}Trocar o tema</button></div></section>
    <section class="card s12" aria-labelledby="hDa"><div class="card-cab"><h2 id="hDa">Seus dados</h2></div><p class="muted">Neste protótipo, tudo fica guardado só neste navegador. Se você limpar os dados do navegador, perde o que registrou. Baixe uma cópia de vez em quando.</p>
      <div class="dados-acoes"><button type="button" class="btn" data-acao="exportar">${ic('baixar', 18)}Baixar cópia</button><label class="btn arq">${ic('subir', 18)}Abrir uma cópia<input type="file" id="arquivo" accept="application/json,.json"></label><button type="button" class="btn btn-ghost" data-acao="exportar-csv">${ic('lista', 18)}Movimentações em planilha</button><button type="button" class="btn btn-perigo" data-acao="apagar-tudo">${ic('lixo', 18)}Apagar tudo</button></div></section>
    <p class="aviso-legal s12">${CONFIG.avisoLegal}<br>${CONFIG.nome} ${CONFIG.versao}</p></div>`;
}
export function exportar() { baixarArquivo(`tino-copia-${hojeISO()}.json`, JSON.stringify(S.D, null, 2), 'application/json'); toast('Cópia baixada. Guarde num lugar seguro: ela mostra seus valores.'); }
export function exportarCsv() {
  if (!S.D.movimentos.length) return toast('Ainda não há movimentações.', 'erro');
  /* o apóstrofo impede que o Excel execute um texto que comece como fórmula */
  const t = s => { s = String(s ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }, n = v => v == null ? '' : String(v).replace('.', ',');
  const l = emOrdem(S.D.movimentos).map(m => { const a = ativoDe(m.ativo); return [m.data, t(CONFIG.movimentos[m.tipo].nome), t(a.nome), t(classeDe(a.classe)?.nome), t(a.instituicao), n(m.valor), n(m.qtd), t(m.nota)].join(';'); });
  baixarArquivo(`tino-movimentacoes-${hojeISO()}.csv`, '﻿' + ['Data;O que foi;Investimento;Tipo;Onde;Valor;Quantidade;Anotação', ...l].join('\r\n'), 'text/csv;charset=utf-8');
  toast('Planilha baixada.');
}
