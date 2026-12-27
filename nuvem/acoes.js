/* Entender pedidos que mudam o Tino: "paguei a luz", "guardei 50 pro tênis", "120 da pizza dividido com a Bia", "limite do mercado 500",
   "cria a conta de internet, 99 no dia 10". Só regras, sem IA. Quem muda os dados é web/js/acoes.js.
   lerAcao devolve null (não é um pedido desses), { erro } (é, mas falta algo) ou { acao }. */
import { limpo, lerValor, lerAnotacao, reconhecer, catDe } from '../web/js/gastos.js';
import { mesDe, addMes } from '../web/js/calculos.js';
import { contasDoMes } from '../web/js/contas.js';
import { partes, MAX_CONTAS } from '../web/js/acoes.js';
import { alvo, reais } from './conversa.js';
import { lerAcerto, lerPagarDivida, contarAcerto } from './acertos.js';

const maius = s => s.charAt(0).toUpperCase() + s.slice(1), dm = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
const LIGA = new Set('a o as os de da do das dos em na no nas nos para pra pro pras pros um uma meu minha meus minhas conta contas boleto mensalidade fatura cartao e ja hoje ontem anteontem mes reais'.split(' '));
const palavras = t => limpo(t).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(p => p && !LIGA.has(p));
/* "nubank" acha "Fatura Nubank"; "conta de luz" acha "Luz" */
const bate = (dito, nome) => { const a = palavras(dito), b = palavras(nome); return a.length && b.length && (a.every(p => b.includes(p)) || b.every(p => a.includes(p))); };
const NUM = /(?:r\$ ?)?\d[\d.]*(?:,\d{1,2})?/, soValor = s => { const v = lerValor(String(s).replace(/r\$ ?/, '').replace(/\.$/, '')); return v > 0 && v <= 1e8 ? Math.round(v * 100) / 100 : null; };
const juntaNomes = L => L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} e ${L.at(-1)}`;

function lerDividir(texto, D, hoje) {
  const m = /^(.*?)\b(dividi(?:r|ndo|d[oa]s?)?|divid[ea]|rach(?:a|ei|ar|ad[oa]s?|ando))\b(.*?)\b(?:com|entre)\s+(.+)$/i.exec(texto.normalize('NFC')); if (!m || /\b\d+ ?x\b/i.test(texto)) return null;
  const antes = `${m[1]} ${m[3]}`.replace(/[,;]/g, x => x === ';' ? ' ' : x).replace(/\b(a conta|o valor|tudo|igualmente|foi|isso)\b/gi, ' ').replace(/,\s*$/, '').replace(/,(?=\s)/g, ' ').trim();
  const L = m[4].replace(/[.!]+$/, '').split(/\s*[,;/]\s*|\s+e\s+/i).map(n => n.trim().replace(/^(?:(?:a|o|as|os|meu|minha|com)\s+)+/i, '').trim()).filter(n => n && !/^(eu|mim|n[oó]s|a gente)$/i.test(n));
  const a = lerAnotacao(antes, hoje, D.orcamento, D.regrasGasto);
  if (!a.valor) return { erro: 'Quanto foi a conta? Escreva assim: 120 da pizza dividido com Bia e Leo' };
  const nomes = [...new Map(L.map(n => [limpo(n), maius(n)])).values()];
  if (!nomes.length || nomes.length > 9 || nomes.some(n => /\d/.test(n) || n.split(/\s+/).length > 3) || /^(amig|galera|pessoa|colega|todo|turma)/.test(limpo(nomes[0]))) return { erro: 'Com quem você dividiu? Me diga os nomes: 120 da pizza dividido com Bia e Leo' };
  if (a.data > hoje) return { erro: 'Essa data ainda não chegou. Me conte quando a conta acontecer.' };
  if (partes(a.valor, nomes.length).parte < .01) return { erro: 'Esse valor é pequeno demais para dividir.' };
  const desc = maius((a.desc || '').replace(/^((d[aoe]s?|n[ao]s?|a|o)\s+)+/i, '').trim() || 'Conta dividida').slice(0, 60);
  return { acao: { t: 'dividir', valor: a.valor, desc, cat: reconhecer(desc, D.orcamento, D.regrasGasto).cat, data: a.data, pessoas: nomes } };
}

function lerPagar(t, texto, D, hoje) {
  /* "paguei o boleto": se só um está esperando, é ele */
  if (/^(?:ja )?(?:paguei|quitei) (?:o |esse |meu )?boleto$/.test(t)) { const L = [addMes(mesDe(hoje), -1), mesDe(hoje), addMes(mesDe(hoje), 1)].flatMap(m => contasDoMes(D, m, hoje)).filter((x, i, a) => !x.paga && (x.c.uma || x.codigo) && a.findIndex(y => y.c.id === x.c.id && y.data === x.data) === i); if (L.length === 1) return { acao: { t: 'pagar', conta: L[0].c.id, mes: mesDe(L[0].data), data: hoje }, nome: L[0].c.nome, valor: L[0].valor }; if (L.length) return { erro: `Qual deles? ${L.slice(0, 5).map(x => `"paguei ${x.c.nome.toLowerCase()}"`).join(' ou ')}` }; }
  const m = /^(?:ja )?(?:paguei|quitei|(?:da|dar|dei|de) baixa (?:n[ao]|d[ao]|em)|marca(?:r)? como pag[ao]) (.+)$/.exec(t) || /^(?:marca(?:r)? )?(.+?) (?:ja )?(?:(?:ta|esta|foi) pag[ao]|como pag[ao])$/.exec(t); if (!m) return null;
  const a = lerAnotacao(texto, hoje, D.orcamento, D.regrasGasto), dito = m[1].replace(NUM, ' ');
  const mes = mesDe(hoje), antes = contasDoMes(D, addMes(mes, -1), hoje).filter(x => !x.paga && x.n >= -10), todas = contasDoMes(D, mes, hoje).filter(x => !x.c.compra);
  const fatura = /\b(fatura|cartao)\b/.test(dito), acha = L => L.filter(x => !!x.c.cartao === fatura || (x.c.cartao && !L.some(y => !y.c.cartao && bate(dito, y.c.nome)))).filter(x => fatura && !palavras(dito).length ? true : bate(dito, x.c.nome));
  const agora = acha(todas), velha = acha(antes.filter(x => !x.c.compra)); let L = agora.filter(x => !x.paga);
  if (velha.length && !L.some(x => x.n <= 5)) L = velha;   /* começo do mês: é a do mês passado que ela pagou atrasada */
  if (!L.length) return agora.length ? { erro: `${agora[0].c.nome} já está paga neste mês. Se foi outro gasto, escreva só o que foi e o valor: ${agora[0].c.nome.toLowerCase()} 50` } : null;
  if (L.length > 1) { const exata = L.filter(x => palavras(x.c.nome).join(' ') === palavras(dito).join(' ')); if (exata.length === 1) L = exata; else return { erro: `Qual delas? ${L.slice(0, 5).map(x => `"paguei ${x.c.nome.toLowerCase()}"`).join(' ou ')}` }; }
  const x = L[0];
  if (a.data > hoje) return { erro: 'Essa data ainda não chegou. Me avise quando pagar.' };
  if (x.c.cartao && a.valor && a.valor < x.valor - .5) return { erro: `A ${x.c.nome.toLowerCase().replace(x.c.nome.slice(7).toLowerCase(), x.c.nome.slice(7))} está em ${reais(x.valor)}. Pagamento de uma parte eu ainda não sei anotar. Se pagou tudo, mande só "paguei a fatura".` };
  if (!a.valor && !(x.valor > 0)) return { erro: `Quanto foi? Escreva assim: paguei ${x.c.nome.toLowerCase()} 120` };
  return { acao: { t: 'pagar', conta: x.c.id, mes: mesDe(x.data), data: a.data, ...(a.valor && !x.c.cartao ? { valor: a.valor } : {}) }, nome: x.c.nome, valor: x.c.cartao ? x.valor : a.valor || x.valor };
}

function lerGuardar(t, D) {
  const m = /^(?:ja )?(guardei|guarda|guardar|separei|separa|juntei|poupei|economizei|coloquei|coloca|botei|bota|pus|poe) (.+)$/.exec(t); if (!m || /\b(por|todo|cada) (mes|semana|dia)\b|\blimite\b|\bconta\b|\bate\b|\b\d+ ?x\b/.test(t)) return null;
  const n = NUM.exec(m[2]), v = n && soValor(n[0]); if (!v) return null;
  const solto = /^(coloquei|coloca|botei|bota|pus|poe|separei|separa)$/.test(m[1]), resto = m[2].replace(n[0], ' ').replace(/\b(reais|hoje|agora|dinheiro)\b/g, ' ').replace(/\s+/g, ' ').trim(), p = palavras(resto);
  if (/\b(reserva|emergencia|poupanca|cofre|cofrinho|caixinha)\b/.test(resto) || (!p.length && !solto)) return { acao: { t: 'guardar', v } };
  const ds = (D.desejos || []).filter(d => !d.comprado), L = ds.filter(d => bate(resto, d.nome));
  if (L.length === 1) return { acao: { t: 'guardar', v, desejo: L[0].nome } };
  if (L.length > 1) return { erro: `Em qual deles? ${juntaNomes(L.map(d => d.nome))}` };
  if (solto) return null;
  return { erro: `Não achei "${p.join(' ')}" nos seus desejos. ${ds.length ? `Você tem: ${juntaNomes(ds.slice(0, 6).map(d => d.nome))}. ` : ''}Para guardar na reserva, mande: guardei ${n[0].replace(/^r\$ ?/, '')}` };
}

function lerLimite(t, D) {
  if (!/\blimite\b/.test(t) || /^(quanto|qual|quais|meus|os limites)\b/.test(t) || /\b(cartao|credito)\b/.test(t) || (D.cartoes || []).some(c => bate(t.replace(/.*limite/, ''), c.nome))) return null;
  const tira = /^(tira|tirar|remove|remover|apaga|apagar)\b/.test(t), n = NUM.exec(t), v = n && soValor(n[0]); if (!v && !tira) return null;
  const nome = t.replace(n ? n[0] : '', ' ').replace(/\b(limite|aumenta|aumentar|sobe|subir|diminui|diminuir|abaixa|abaixar|baixa|baixar|muda|mudar|troca|trocar|coloca|colocar|poe|por|bota|botar|define|definir|deixa|tira|tirar|remove|remover|apaga|apagar|quero|novo|um|reais|para|pra|em|mais|menos)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const c = nome && D.orcamento.find(k => k.id === alvo(nome, D)?.cat) || nome && D.orcamento.find(k => bate(nome, k.nome));
  if (!c) return { erro: `Limite de qual categoria? As suas são: ${juntaNomes(D.orcamento.slice(0, 15).map(k => k.nome))}` };
  if (tira) return { acao: { t: 'limite', cat: c.id, v: null } };
  /* "aumenta em 100" soma; "aumenta para 500" troca */
  const some = /\b(aumenta|aumentar|sobe|subir)\b/.test(t), tirou = /\b(diminui|diminuir|abaixa|abaixar|baixa|baixar)\b/.test(t), rel = (some || tirou) && new RegExp(`\\b(em|mais|menos) (r\\$ ?)?${n[0].replace(/[$.]/g, '\\$&')}`).test(t);
  const novo = rel ? Math.round(((c.limite || 0) + (some ? v : -v)) * 100) / 100 : v;
  if (!(novo > 0)) return { erro: `O limite de ${c.nome} é ${c.limite ? reais(c.limite) : 'livre'}. Para quanto eu mudo?` };
  return { acao: { t: 'limite', cat: c.id, v: novo } };
}

function lerConta(t, texto, D) {
  const m = /^(cria|criar|crie|adiciona|adicionar|cadastra|cadastrar|nova|anota|anotar|coloca|poe) (?:a |uma |minha |nova )*conta\b(?: nova)?/.exec(t), dia = /\b(?:no |todo )?dia (\d{1,2})\b(?!\/)/.exec(t); if (!m || (!dia && /^(anota|coloca|poe)/.test(m[1]))) return null;
  const ex = 'Escreva assim: cria a conta de internet, 99 no dia 10', sem = texto.replace(/\s+/g, ' ').replace(/^\S+ (?:a |uma |minha |nova )*conta(?: nova)?(?: d[aeo])?\b/i, ' ').replace(/,?\s*\b(?:no |todo )?dia \d{1,2}\b/i, ' '), n = /(?:r\$ ?)?\d[\d.]*(?:,\d{1,2})?/i.exec(sem), v = n && soValor(n[0].toLowerCase());
  const nome = maius(sem.replace(n ? n[0] : '', ' ').replace(/\b(reais|por m[eê]s|todo m[eê]s|de|no valor)\b|[,:;.]/gi, ' ').replace(/\s+/g, ' ').trim()).slice(0, 40);
  if (!nome || !v || !dia) return { erro: `Para criar a conta eu preciso do nome, do valor e do dia. ${ex}` };
  if (+dia[1] < 1 || +dia[1] > 31) return { erro: `Esse dia não existe. ${ex}` };
  if (D.contas.some(c => limpo(c.nome) === limpo(nome))) return { erro: `Você já tem a conta ${nome}. Para mudar o valor, abra o app em Gastos.` };
  if (D.contas.length >= MAX_CONTAS) return { erro: `O máximo é de ${MAX_CONTAS} contas. Apague uma no app antes.` };
  const r = reconhecer(nome, D.orcamento, D.regrasGasto).cat, cat = r && r !== 'outros' && r !== 'pessoas' ? r : D.orcamento.some(c => c.id === 'contas') ? 'contas' : 'outros';
  return { acao: { t: 'conta', nome, valor: v, dia: +dia[1], cat } };
}

export function lerAcao(texto, D, hoje) {
  if (texto.includes('?')) return null;
  const t = limpo(texto).replace(/[!.]+$/, '').replace(/\s+/g, ' ').replace(/^tino,? /, ''); if (/^(quanto|qual|quais|quem|como|onde|quando|quero|queria|posso|consigo|sera|nao)\b/.test(t)) return null;
  const limpoT = texto.trim().replace(/^tino,? /i, '');
  return lerConta(t, limpoT, D) || lerLimite(t, D) || lerDividir(limpoT, D, hoje) || lerGuardar(t, D) || lerAcerto(limpoT, D, hoje) || lerPagar(t, limpoT, D, hoje) || lerPagarDivida(limpoT, D, hoje);
}

/* o que dizer depois de feito. D = já com a mudança; L0 = o limite de antes */
export function contarAcao(D, a, r, hoje, limiteAntes) {
  if (['acerto', 'acertar', 'divida', 'pagarDivida'].includes(a.t)) return contarAcerto(D, a, r, hoje);
  if (a.t === 'pagar') return `Paga: ${r.nome}, ${reais(r.valor)}${a.data !== hoje ? ` (${dm(a.data)})` : ''}.${a.conta.startsWith('cartao:') ? '' : ' Já entrou nos seus gastos.'}`;
  if (a.t === 'guardar' && a.desejo) { const d = D.desejos.find(k => limpo(k.nome) === limpo(a.desejo) && !k.comprado); return `Guardado: ${reais(a.v)} para ${d.nome}. ${d.guardado >= d.alvo ? `Já dá para comprar: você juntou ${reais(d.guardado)}!` : `Você tem ${reais(d.guardado)} de ${reais(d.alvo)}, faltam ${reais(d.alvo - d.guardado)}.`}`; }
  if (a.t === 'guardar') { const g = D.geral?.reserva, m = D.guardadoMes?.[mesDe(hoje)], meta = D.plano?.aporteMensal || 0; return `Guardado: ${reais(a.v)} na reserva.${g?.alvo > 0 ? ` Ela está em ${reais(g.tem)} de ${reais(g.alvo)}.` : ''}${meta > 0 && m != null ? m >= meta - .5 ? ' O combinado do mês está feito. Muito bem!' : ` Neste mês foram ${reais(m)} de ${reais(meta)}.` : ''}`; }
  if (a.t === 'dividir') { const p = partes(a.valor, a.pessoas.length), n = a.pessoas.length; return `Dividido: ${a.desc}, ${reais(a.valor)}${a.data !== hoje ? ` (${dm(a.data)})` : ''}. A sua parte, ${reais(p.minha)}, entrou em ${catDe(a.cat, D.orcamento).nome}.\n${juntaNomes(a.pessoas)} ${n > 1 ? `te devem ${reais(p.parte)} cada` : `te deve ${reais(p.parte)}`}.`; }
  if (a.t === 'limite') { const c = catDe(a.cat, D.orcamento), g = D.lancamentos.filter(l => l.data >= mesDe(hoje) + '-01' && l.data <= hoje && catDe(l.cat, D.orcamento).id === c.id).reduce((s, l) => s + l.valor, 0); return a.v == null ? `${c.nome} ficou sem limite.` : `Limite de ${c.nome}: ${limiteAntes ? `de ${reais(limiteAntes)} para ${reais(a.v)}` : reais(a.v)}. ${g <= a.v ? `Neste mês ainda cabem ${reais(a.v - g)}.` : `Neste mês já foram ${reais(g)}.`}`; }
  return `Conta criada: ${a.nome}, ${reais(a.valor)}, todo dia ${a.dia}. ${D.contas.find(c => limpo(c.nome) === limpo(a.nome))?.pagas?.[mesDe(hoje)] ? 'O dia deste mês já passou, então ela começa no mês que vem.' : 'Eu lembro você antes de vencer.'}`;
}
/* a mensagem pronta para cobrar cada um, sem a chave Pix (ela não sai do app) */
export const cobrancas = a => { const { parte } = partes(a.valor, a.pessoas.length); return a.pessoas.slice(0, 3).map(p => ({ pessoa: p, url: `https://wa.me/?text=${encodeURIComponent(`Oi, ${p}! Sua parte de ${a.desc.toLowerCase()} ficou ${reais(parte)}. Me manda quando puder?`)}` })); };
