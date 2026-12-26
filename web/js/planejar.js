/* =====================================================================
   MONTA UM PLANO PRA MIM: entende "quero ir para a Itália em maio", estima o custo e diz quanto guardar.
   Só contas, sem tela e sem dado de ninguém. O MESMO arquivo vai nos dois Tinos e no bot: mudou aqui, copie para lá.
   As estimativas de viagem são um ponto de partida, por pessoa, de um jeito econômico (fontes em pesquisa/viagens.md, no meutino).
   Destino sem fonte boa não tem estimativa: o Tino pergunta o preço.
   ===================================================================== */
globalThis.Planejar = (() => {
  const ESTIMATIVAS_DE = '2026-12';
  /* voo = ida e volta; dia = hotel, comida, transporte e passeios */
  const DESTINOS = [
    { id: 'italia', nome: 'Itália', para: 'a Itália', re: /\b(italia|roma|veneza|florenca|milao)\b/, voo: 4300, dia: 800, dias: 10, moeda: 'EUR' },
    { id: 'portugal', nome: 'Portugal', re: /\b(portugal|lisboa|porto portugal)\b/, voo: 5000, dia: 500, dias: 10, moeda: 'EUR' },
    { id: 'espanha', nome: 'Espanha', para: 'a Espanha', re: /\b(espanha|madri|madrid|barcelona)\b/, voo: 4300, dia: 500, dias: 10, moeda: 'EUR' },
    { id: 'franca', nome: 'França', para: 'a França', re: /\b(franca|paris)\b/, voo: 5300, dia: 650, dias: 10, moeda: 'EUR' },
    { id: 'orlando', nome: 'Orlando', re: /\b(orlando|disney)\b/, voo: 3400, dia: 600, dias: 10, moeda: 'USD' },
    { id: 'miami', nome: 'Miami', re: /\bmiami\b/, voo: 3400, dia: 650, dias: 7, moeda: 'USD' },
    { id: 'novayork', nome: 'Nova York', re: /\b(nova york|nova iorque|new york)\b/, voo: 3600, dia: 750, dias: 7, moeda: 'USD' },
    { id: 'argentina', nome: 'Argentina', para: 'a Argentina', re: /\b(argentina|buenos aires)\b/, voo: 1800, dia: 300, dias: 7 },
    { id: 'chile', nome: 'Chile', para: 'o Chile', re: /\b(chile|santiago)\b/, voo: 1400, dia: 450, dias: 7 },
    { id: 'nordeste', nome: 'Nordeste', para: 'o Nordeste', re: /\b(nordeste|fortaleza|salvador|maceio|recife|natal rn|porto de galinhas|joao pessoa|porto seguro|jericoacoara)\b/, voo: 1600, dia: 300, dias: 7 },
  ];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const limpo = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), SEM = MESES.map(limpo);
  const cent = v => Math.round(v * 100) / 100, p2 = n => String(n).padStart(2, '0');
  const addMes = (m, n) => { const t = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + n; return `${Math.floor(t / 12)}-${p2(t % 12 + 1)}`; };
  const difMes = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
  const dias = (a, b) => Math.round((Date.parse(b + 'T00:00Z') - Date.parse(a + 'T00:00Z')) / 864e5);
  const diaMais = (d, n) => new Date(Date.parse(d + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6 };
  const mesTxt = (m, hoje) => MESES[+m.slice(5) - 1] + (m.slice(0, 4) !== hoje.slice(0, 4) ? ` de ${m.slice(0, 4)}` : '');

  /* até que mês: "em julho", "em 20 semanas", "daqui a 6 meses", "no fim do ano". Sempre para a frente */
  function prazo(frase, hoje) {
    const t = limpo(frase), mes = hoje.slice(0, 7); let m;
    if ((m = t.match(/\b(?:em|daqui a?|tenho|dentro de) (\d{1,3}) semanas?\b/))) { const d = diaMais(hoje, +m[1] * 7).slice(0, 7); return d > mes ? d : addMes(mes, 1); }
    if ((m = t.match(/\b(?:em|daqui a?|dentro de) (\d{1,2}|um|dois|tres|quatro|cinco|seis) (mes|meses|anos?)\b/))) { const n = +m[1] || NUM[m[1]]; if (n > 0) return addMes(mes, m[2].startsWith('ano') ? n * 12 : n); }
    const i = SEM.findIndex(n => new RegExp(`\\b${n}\\b`).test(t));
    if (i >= 0) {
      const ano = t.match(/\b(20[2-9]\d)\b/); let a = `${ano ? ano[1] : hoje.slice(0, 4)}-${p2(i + 1)}`;
      if (a <= mes) a = `${hoje.slice(0, 4)}-${p2(i + 1)}`; if (a <= mes) a = addMes(a, 12); return a;
    }
    if (/\bmes que vem|proximo mes\b/.test(t)) return addMes(mes, 1);
    if (/\b(fim|final) do ano\b|\bnatal\b/.test(t)) return mes.endsWith('-12') ? addMes(mes, 12) : `${hoje.slice(0, 4)}-12`;
    if (/\bano que vem\b/.test(t)) return `${+hoje.slice(0, 4) + 1}-12`;
    return null;
  }
  /* o maior número que é dinheiro: pula prazo, quantidade de gente e ano */
  function valorDe(frase) {
    const t = limpo(frase).replace(/\b(\d{1,3}|um|uma) (semanas?|mes|meses|anos?|dias?|pessoas?|vezes|x)\b/g, ' ').replace(/\b(de|em) 20[2-9]\d\b/g, ' ');
    const L = [...t.matchAll(/(\d[\d.]*(?:,\d{1,2})?)( ?mil\b| ?k\b)?/g)].map(x => { let n = x[1].replace(/\.$/, ''); n = n.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(n) ? n.replace(/\./g, '').replace(',', '.') : n; return cent(+n * (x[2] ? 1000 : 1)); }).filter(v => v > 0 && v <= 1e8);
    return L.length ? Math.max(...L) : null;
  }
  const destinoDe = frase => { const t = limpo(frase); return DESTINOS.find(d => d.re.test(t)) || null; };
  const VIAGEM = /\b(viaj\w+|viagem|intercambio|mochilao|passagens?|conhecer)\b|\bir (para|pra|pro|ate)\b/;
  const maius = s => s.charAt(0).toUpperCase() + s.slice(1);
  /* o nome do que a pessoa quer, com as palavras dela */
  function nomeDe(frase) {
    let t = String(frase).replace(/[?!."“”]/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/\b(em|at[ée]|daqui a?|dentro de|para|pra|no|at[ée] o) (\d{1,3}|um|uma|dois|tr[êe]s|quatro|cinco|seis) (semanas?|m[êe]s|meses|anos?)\b/gi, ' ').replace(/\b(em|at[ée]|para|pra) (janeiro|fevereiro|mar[çc]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)( de 20\d\d)?/gi, ' ')
      .replace(/\b(at[ée] |no )?(o )?(fim|final) do ano\b|\b(no )?(ano|m[êe]s) que vem\b/gi, ' ').replace(/\b(de|por|custa|que custa|uns|umas)? ?(r\$ ?)?\d[\d.,]*( ?mil| ?k)?( reais)?\b/gi, ' ').replace(/\s+/g, ' ').trim();
    const m = t.match(/\b(?:comprar|trocar(?: de| o| a)?|quero|juntar(?: dinheiro)?(?: para| pra| pro)|plano (?:para|pra|pro|de)|guardar (?:para|pra|pro))\s+(?:eu |me |mim )?(?:comprar |trocar (?:de |o |a )?|fazer |ter )?(?:(?:um|uma|o|a|os|as|meu|minha) )?(.+)$/i);
    const n = (m ? m[1] : '').replace(/^(um|uma|o|a|meu|minha) /i, '').replace(/\b(de|para|pra|por|em|com|e|custa)$/i, '').trim().slice(0, 40);
    return n.length > 1 && !/^(juntar|guardar|plano|dinheiro)$/i.test(n) ? maius(n) : null;
  }
  /* é um pedido de plano? Gasto anotado ("viagem 300") e pergunta ("quanto gastei") não são */
  function ehPedido(frase) {
    const t = limpo(frase).replace(/^(oi |ola |ei )?tino,? /, '');
    return /\b(cri[ae]r?|mont[ae]r?|faz|faca|fazer|quero|preciso de) (um |uma |o )?(meu )?(plano|planejamento)\b/.test(t)
      || /^(quero|queria|pretendo|sonho em|meu sonho e|me ajud[ae] a|como (eu )?(faco|posso|consigo)( para| pra)?) .*\b(juntar|guardar|viajar|viagem|ir (para|pra|pro)|conhecer|comprar|trocar|reserva|intercambio)\b/.test(t)
      || /^(quero|queria) (um|uma) .*\d/.test(t);
  }
  const ehReserva = t => /\breserva\b|\bcolchao\b|\bemergencia\b/.test(t) && !VIAGEM.test(t);
  function lerPedido(frase, hoje) {
    const t = limpo(frase), dest = destinoDe(t), viagem = !!dest || VIAGEM.test(t); let m;
    const n = (m = t.match(/\b(\d{1,2}|duas|tres|quatro|cinco|seis) pessoas?\b/)) ? +m[1] || NUM[m[1]] : /\b(casal|a dois|nos dois|namorad[ao]|marido|esposa|mulher)\b/.test(t) && viagem ? 2 : 1;
    /* "por 10 dias" é a duração; "em 20 dias" é o prazo e não muda a viagem */
    const d = viagem && (m = t.match(/\b(?:por|ficar|passar|de|uns) (\d{1,2}) dias\b/)) ? Math.min(60, Math.max(1, +m[1])) : null;
    return { reserva: ehReserva(t), viagem, dest: dest?.id || null, valor: valorDe(t), ate: prazo(t, hoje), pessoas: Math.min(10, Math.max(1, n)), ...(d ? { dias: d } : {}),
      nome: ehReserva(t) ? 'Reserva' : dest ? `Viagem para ${dest.para || dest.nome}` : viagem ? 'Viagem' : nomeDe(frase) };
  }
  /* quanto custa a viagem, arredondado: { voo, porDia, dias, pessoas, total } */
  function estimar(id, n, pessoas = 1) {
    const d = DESTINOS.find(x => x.id === id); if (!d) return null;
    const q = n || d.dias; return { nome: d.nome, moeda: d.moeda || null, voo: d.voo, porDia: d.dia, dias: q, pessoas, total: Math.ceil((d.voo + d.dia * q) * pessoas / 100) * 100 };
  }
  /* o que falta por semana até o começo do mês combinado */
  const semanasAte = (hoje, ate) => Math.max(1, Math.floor(dias(hoje, `${ate}-01`) / 7));
  function opcao(falta, hoje, n) { const ate = addMes(hoje.slice(0, 7), n); return { ate, n, porMes: Math.ceil(falta / n - 1e-9), porSemana: Math.ceil(falta / semanasAte(hoje, ate) - 1e-9) }; }
  /* até 3 prazos. Com data, ela vem primeiro, e as outras são mais folgadas */
  function prazos(falta, hoje, ate) {
    const n = ate ? Math.max(1, difMes(hoje.slice(0, 7), ate)) : 0;
    const L = n ? [n, Math.max(n + 1, Math.ceil(n * 1.5)), Math.max(n + 2, n * 2)] : falta <= 600 ? [2, 4, 6] : falta <= 4000 ? [4, 8, 12] : [6, 12, 24];
    return L.filter(x => x <= 240).map(x => opcao(falta, hoje, x));
  }
  /* de onde pode sair o que falta: até 30% dos gastos que dá para ajustar, do maior para o menor, só até cobrir */
  function cortes(gastos, precisa) {
    const L = []; let resta = precisa;
    for (const g of [...(gastos || [])].filter(x => x.v >= 40).sort((a, b) => b.v - a.v)) {
      if (resta <= .5 || L.length >= 3) break;
      const v = Math.min(Math.floor(g.v * .3 / 10) * 10, Math.ceil(resta / 10) * 10); if (v < 10) continue;
      L.push({ nome: g.nome, de: Math.round(g.v), v }); resta = cent(resta - v);
    }
    return { L, resta: Math.max(0, cent(resta)) };
  }
  /* o plano inteiro. guarda = o que a pessoa já guarda por mês e ainda não tem dono; gastos = [{ nome, v }] que dá para ajustar */
  function plano({ alvo, tem = 0, hoje, ate = null, guarda = 0, gastos = [] }) {
    const falta = cent(Math.max(0, alvo - tem));
    return { alvo, tem, falta, opcoes: falta ? prazos(falta, hoje, ate).map(o => { const extra = cent(Math.max(0, o.porMes - guarda)), c = cortes(gastos, extra); return { ...o, extra, cortes: c.L, resta: c.resta, jeito: !extra ? 'cabe' : !c.resta ? 'cortando' : 'apertado' }; }) : [] };
  }
  /* como vai um plano salvo { alvo, guardado, ate, ini: { em, tem } }: quanto pôr por semana daqui para a frente */
  function andamento(d, hoje) {
    if (!d?.ate || !(d.alvo > 0)) return null;
    const falta = cent(Math.max(0, d.alvo - (d.guardado || 0))), venceu = `${d.ate}-01` <= hoje, sem = semanasAte(hoje, d.ate);
    const total = d.ini ? Math.max(1, dias(d.ini.em, `${d.ate}-01`)) : 0, passou = d.ini ? Math.min(1, Math.max(0, dias(d.ini.em, hoje) / total)) : 0;
    const esperado = d.ini ? cent(d.ini.tem + (d.alvo - d.ini.tem) * passou) : 0, folga = Math.max(1, (d.alvo - (d.ini?.tem || 0)) / Math.max(1, total / 7));
    return { falta, semanas: sem, porSemana: venceu ? falta : Math.ceil(falta / sem - 1e-9), venceu, pronto: falta < .01, pc: Math.floor(Math.min(1, (d.guardado || 0) / d.alvo) * 100), emDia: !d.ini || (d.guardado || 0) >= esperado - folga };
  }
  /* o euro ou o dólar de hoje perto dos últimos 30 dias. L = [números], do mais antigo para o mais novo */
  function cambio(L) {
    const v = (L || []).filter(x => x > 0); if (v.length < 5) return null;
    const hoje = v.at(-1), antes = v[0], media = v.reduce((a, b) => a + b, 0) / v.length;
    return { hoje, mudou: Math.round((hoje / antes - 1) * 1000) / 10, bom: hoje <= Math.min(...v) + 1e-9 && hoje <= media * .98 };
  }
  return { DESTINOS, ESTIMATIVAS_DE, prazo, valorDe, destinoDe, ehPedido, lerPedido, estimar, plano, andamento, cambio, mesTxt, addMes, difMes };
})();
