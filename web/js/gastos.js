/* Para onde vai o dinheiro. Funções puras, sem tela nem rede (testadas em testes/gastos.test.mjs).
   Um lançamento é um gasto: { id, data, valor, cat, desc, origem: 'mao' | 'extrato' }. O que foi para uma conta ou investimento da própria pessoa não é gasto: fica em D.guardados.
   De onde ele veio não importa para as análises: quando houver conexão com o banco, ela só precisa criar lançamentos. */
import { soma, mesDe, addMes, diasEntre, projetar, registroDe } from './calculos.js';
import { parcelasPendentes, parcelasDoMes } from './cartoes.js';

const cent = v => Math.round(v * 100) / 100;
export const limpo = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const GRUPOS = { essencial: 'Essencial', ajustavel: 'Dá para ajustar' };
/* contas que têm valor e dia certos: não entram no "quanto posso gastar por dia" */
export const FIXAS = new Set(['moradia', 'contas', 'parcelas', 'assinaturas']);
const OUTROS = { id: 'outros', nome: 'Outros', cor: 'k8', grupo: 'ajustavel', limite: null };
/* a categoria de um lançamento. Se a pessoa tirou a categoria, o gasto aparece em "Outros" */
export const catDe = (id, cats) => cats.find(c => c.id === id) || cats.find(c => c.id === 'outros') || OUTROS;

/* ---------- o que a pessoa respondeu, pronto para o plano ----------
   gastos: { categoria: R$ }. falta: o que acontece com o que não foi achado ('sobra' ou 'sumiu'). novos: valores que ela combinou */
export function itensDe({ renda, gastos, falta, novos }, cats) {
  if (!gastos) return null;
  const L = cats.map(c => ({ id: c.id, nome: c.nome, cor: c.cor, grupo: c.grupo, valor: cent(gastos[c.id] || 0), novo: novos?.[c.id] ?? null })).filter(x => x.valor > 0);
  const resto = cent((renda || 0) - soma(L.map(x => x.valor)));
  if (falta === 'sumiu' && resto > 0) {
    let o = L.find(x => x.id === 'outros');
    if (!o) { const c = catDe('outros', cats); o = { id: 'outros', nome: c.nome, cor: c.cor, grupo: c.grupo, valor: 0, novo: novos?.outros ?? null }; L.push(o); }
    o.valor = cent(o.valor + resto); o.semNome = resto;
  }
  return L.length ? L : null;
}

/* ---------- categoria reconhecida pelo texto ----------
   A ordem importa: "Mercado Livre" é compra, "Amazon Prime" é assinatura. */
const REGRAS_TEXTO = [
  /* tarifa, IOF e juros do banco: antes de tudo, porque vêm com o nome da compra junto ("IOF de 'Steam'") */
  ['contas', /^iof\b|\biof (de|sobre|compra)|^tarifa|\btarifa (bancaria|de|do|pacote|mensal)|anuidade|\bencargos?\b|juros (de |do |por )?(atraso|rotativo|cheque|mora|limite)|cesta de servicos|pacote de servicos/],
  ['assinaturas', /spotify|netflix|prime video|amazon prime|youtube|google (one|play|storage)|apple\.?com|icloud|disney|\bhbo\b|globoplay|deezer|crunchyroll|paramount|chatgpt|openai|canva|microsoft|\badobe\b|dropbox|assinatura|streaming|academia|smart ?fit|bluefit|selfit|gympass|wellhub|total ?pass/],
  ['delivery', /ifood|rappi|ze delivery|aiqfome|uber ?eats|delivery|\bifd\b|restaur|lanch|pizz|burg|hambur|cachorr(ito|ao|o ?quente)|hot ?dog|\bgrill\b|bistro|cantina|gourmet|\bfoods?\b|temaker|esfih|crepe|tapioc|choperia|mc ?donald|\bbk\b|subway|habib|sushi|churrasc|espet|padaria|panific|cafeteria|\bcafe\b|sorvet|picol[eé]|milk ?shake|sobremesa|\bcasquinha\b|\bsunda[ey]s?\b|\bbrownie|\bcoxinha|\bpudim\b|\bwaffle|\bdonuts?\b|\brefri(gerante)?s?\b|\blamen\b|\bramen\b|\bacai\b|doceria|confeit|pastel|almoco|jantar|marmit|salgad|cacau show|kopenhagen|brasil cacau|chocolat|lanchonete|\blanches\b|\brest\b|padoca|pao de queijo|coffee|starbucks|outback|coco bambu|madero|giraffas|\bbobs\b|spoleto|china in box|\bkfc\b|popeyes|domino|jeronimo|ragazzo|\bpoke\b|yakisoba|temaker|oriental|japones|\bbuff?et\b|\bbufe\b|self ?service|\bprato\b|cozinha|\bsabor(es)?\b|tempero|gelat|brigadeir|\bdoces?\b|\bbolos?\b|cookies|churros|pamonha|\bsucos?\b|sucaria|acaiteria|petiscaria|boteco do|kebab|\btacos?\b|mexican|\bdog\b|dogao|arcos dourados|\bxis\b|\bpaes\b/],
  ['transporte', /\buber|\b99( ?app| ?pop| ?tec\w*)?\b|\btaxis?\b|onibus|\bmetro\b|\btrem\b|passagem|\bposto\b|combust|gasolin|etanol|\balcool\b|diesel|ipiranga|shell|petrobras|estaciona|pedagio|sem parar|veloe|conectcar|bilhete|blablacar|buser|oficina|mecanic|\bpneu|\bipva\b|detran|seguro auto|moto ?taxi|indrive|cabify|zona azul|area azul|estapar|clickbus|\bzul\b|lava ?(car|jato|rapido)/],
  ['compras', /mercado ?livre|mercadolivre|\bmeli\b|amazon|shopee|shein|aliexpress|temu|magalu|magazine|americanas|casas bahia|renner|riachuelo|\bcea\b|\bc&a\b|zara|marisa|centauro|netshoes|kabum|roupa|calcad|sapat|\btenis\b|presente|perfum|boticario|natura|cosmet|salao|cabel|barbear|barbearia|eletro|havan|pernambucanas|hering|decathlon|leroy|tok ?stok|camicado|miniso|daiso|fast ?shop|ponto ?frio|nike|adidas|\bvans\b|papelaria|acessorios|celulares|informatica|games? store|loja de|kalunga|sephora|lavanderia|\b5 ?a ?sec\b|floricultura/],
  ['comida', /mercad(?!o ?pago)|super ?center|supermerc|hipermerc|atacad|assai|carrefour|hortifru|sacolao|\bfeira\b|acougue|\bcomida\b|mercearia|quitanda|\bgas de cozinha\b|pao de acucar|\bextra (super|hiper)|angeloni|zaffari|bistek|giassi|condor|muffato|savegnago|\bsonda\b|hirota|\boba\b|st ?marche|\bmakro\b|sams club|\btenda\b|guanabara|prezunic|gbarbosa|bretas|\bcomper\b|\bkoch\b|\bcarnes?\b|frigori|casa de carne|peixaria|pescados?|emporio|armazem|frutaria|fruteira|verdura|laticin|queijaria|distribuidora de alimentos|\bminimerc|\bmini ?box\b|\bmercadinho\b|\boxxo\b|\bam ?pm\b|br mania|\bkomprao\b|\bepa\b/],
  ['saude', /farmac|droga|raia|pague menos|clinic|medic|hospital|odonto|dentist|laborat|\botica\b|psicolog|terapia|plano de saude|unimed|hapvida|consulta|exame|escola|colegio|faculdade|universidad|\bcurso|udemy|\balura\b|hotmart|livraria|\blivro|material escolar|mensalidade|panvel|nissei|ultrafarma|onofre|drogasil|\bfarma\b/],
  ['moradia', /alugue|condomin|imobiliar|quinto ?andar|\biptu\b|financiamento (imob|habit|da casa)|prestacao da casa|\bdiarista|faxin/],
  ['contas', /\bluz\b|energia|\benel\b|cemig|copel|\bcpfl\b|equatorial|neoenergia|celesc|energisa|sabesp|sanepar|copasa|saneamento|\bagua\b|\bgas\b|comgas|internet|\bfibra\b|\bclaro\b|\bvivo\b|\btim\b|telefon|celular|recarga|^light\b|\bcasan\b|ultragaz|liquigas|supergasbras|prefeitura|\bseguros?\b/],
  ['familia', /pensao|mesada|creche|\bbaba\b|fralda|brinquedo|\bpet\b|petz|cobasi|petshop|petlove|veterin|\bfilh[oa]s?\b|\bmae\b|\bpai\b/],
  ['lazer', /cinema|ingresso|sympla|eventim|\bshow\b|\bbar\b|boteco|balada|\bfesta|cervej|chopp|bebida|\bjogo|steam|playstation|xbox|nintendo|viagem|hotel|pousada|airbnb|booking|decolar|latam|\bgol\b|\bazul\b|parque|teatro|passeio|futebol|loteria|\bclube\b|\bpesca\b|\bpub\b|tabacaria|conveniencia|distribuidora de beb|cinemark|cinepolis|loteric|kinoplex|\buci\b|ingresso|roblox|\briot\b|garena|epic games|\bpsn\b|nuuvem|adega|\bboliche|karaoke|paintball|\bkart\b|trampolim/],
  ['parcelas', /\bparcela|\bparc\b|emprestimo|financiamento|consorcio|crediario|credito pessoal|consignado/],
];
const PRONTAS = new Set([...REGRAS_TEXTO.map(x => x[0]), 'outros', 'pessoas']);
/* quem não tem mais a categoria certa cai na mais parecida */
const PARECIDA = { delivery: 'comida', compras: 'lazer', assinaturas: 'contas', parcelas: 'contas' };
const existe = (id, cats) => cats.some(c => c.id === id) ? id : cats.some(c => c.id === PARECIDA[id]) ? PARECIDA[id] : null;

/* o nome de quem recebeu, sem o palavrório do banco: serve para lembrar a correção da pessoa */
const RUIDO = new Set('recebida enviados qrs rem des dest bra nupay estabelecimento ted doc efetuada pelo pix enviado enviada enviar recebido transf transferencia transferido compra compras no na em do da de dos das para pelo pela por via qr code qrcode debito deb credito cred cartao cart pagamento pagto pgto pag efetuado realizado realizada aprovada nacional elo visa master mastercard maestro boleto conta ltda sa me eireli epp com br reais r hoje ontem'.split(' '));
export const chaveDe = desc => limpo(desc).replace(/\([^)]*\)$/, '').replace(/[^a-z& ]+/g, ' ').split(/\s+/).filter(p => p.length > 1 && !RUIDO.has(p)).slice(0, 3).join(' ');

/* ---------- quem recebeu ----------
   O banco escreve "Transferência enviada pelo Pix - NOME - CPF - BANCO Agência Conta". Daqui sai só o nome: CPF, agência e conta de outra pessoa não são guardados.
   pessoa = é gente, não loja. corretora = o dinheiro foi para uma corretora, então pode ser a própria pessoa investindo */
const MEI = /^(\d{2}\.\d{3}\.\d{3})\s+(?=[A-Za-zÀ-ú])/;   // MEI: começo do CNPJ + nome do dono. É loja pequena, não Pix para alguém
const CPF = /(?:[^\w\s]|x){3}\.\d{3}\.\d{3}.{0,3}|(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)|(?<= [-–] )[•*]{1,3}[\d.•*-]*$/i, CNPJ = /\d{2}\.\d{3}\.\d{3}\/\d{4}-?\d{0,2}/;
const CORRETORAS = [['XP', /\bxp\b/], ['Rico', /\brico\b/], ['Clear', /\bclear\b/], ['NuInvest', /nu ?invest|easynvest/], ['Genial', /\bgenial\b/], ['Toro', /\btoro\b/], ['Ágora', /\bagora\b/], ['Órama', /\borama\b/], ['Warren', /\bwarren\b/], ['Avenue', /\bavenue\b/], ['BTG', /\bbtg\b/], ['Modal', /\bmodal\b/], ['Inter Invest', /inter (dtvm|invest)/], ['corretora', /corretora|\b[cd]?c?tvm\b/]];
/* quem recebeu é uma corretora: o dinheiro foi a pessoa investindo, não gasto */
const CORRETORA_NOME = /corretora|\b[cd]?c?tvm\b|nu ?invest|easynvest|\binvestimentos?\b|\binvest\b/, MARCA_CORRETORA = /^(xp|clear|rico|btg( pactual)?|genial|toro|warren|avenue|orama|modal ?mais)\b/;
export const ehCorretora = n => CORRETORA_NOME.test(n) || (MARCA_CORRETORA.test(n) && n.split(' ').length <= 3);
/* dinheiro que entrou além da renda de sempre. PLR conta como bonificação */
const EXTRAS = [['decimo', /\b13 ?o?\b.{0,12}sal|decimo|gratificacao natalina|\b13o\b/], ['ferias', /\bferias\b/], ['bonus', /\bplr\b|\bppr\b|participacao (nos |de |em )?lucros|\bbonus\b|bonifica|premiacao|gratifica/], ['comissao', /comiss/]];
/* "recebi pix 50 ana": dinheiro de alguém (racha, devolução), que soma no saldo mas não é renda */
export const tipoEntrada = d => tipoExtra(d) || (/\bpix\b/i.test(d) ? 'pessoa' : null);
export const tipoExtra = d => EXTRAS.find(([, re]) => re.test(limpo(d).replace(/º|°/g, 'o')))?.[0] || null;
const NAO_GENTE = /\b(salario|folha|pagamento|pagto|vendas?|beneficio|bolsa|auxilio|restituicao|rendimentos?|dividendos?|proventos?)\b|mercado ?pago|pagseguro|picpay|paypal/;
const ABRE = new Set(['pix', 'compra', 'pagamento', 'pagto', 'pgto', 'pag', 'transferencia', 'transf', 'debito', 'ted', 'doc', 'boleto']), MIUDAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na']);
const NEGOCIO = /\b(ltda|eireli|epp|me|sa|s\.a|comerc\w*|loja|servic\w*|instituto|associacao|igreja|clube|grupo|casa|centro|cia|tecnologia|pagamentos?|banco|distribuidora|auto|digital|brasil)\b/;
const comMaiusculas = s => /[a-zà-ú]/.test(s) || !/[A-ZÀ-Ú]{4}/.test(s) ? s : s.split(' ').map((p, i) => { const l = p.toLowerCase(); return i && MIUDAS.has(limpo(l)) ? l : /[aeiouáéíóúâêôãõ]/.test(l) ? l.replace(/^[^a-zà-ú]*[a-zà-ú]/, x => x.toUpperCase()) : p; }).join(' ');
export function quemRecebeu(bruto, saiu = true) {
  if (/^Pix (para|de) [^-]+$/.test(bruto)) { const c = bruto.match(/ \(([^)]+)\)$/)?.[1]; return { desc: bruto.slice(0, 80), pessoa: true, corretora: CORRETORAS.some(([x]) => x === c) ? c : null, cabeca: 'pix' }; }   // já veio limpo
  const mei = MEI.test(String(bruto ?? '').trim());
  const t = String(bruto ?? '').trim().replace(MEI, '').replace(/\bcp ?: ?\d+ ?- ?/i, '').replace(/([a-zà-ú])(\d{2}\/\d{2})$/i, '$1 $2').replace(/\s+/g, ' ').trim(), cnpj = t.match(CNPJ), cpf = cnpj ? null : t.match(CPF), doc = cnpj || cpf;
  const base = doc ? t.slice(0, doc.index).replace(/[\s–:(-]+$/, '') : t, depois = doc ? t.slice(doc.index + doc[0].length) : '', b = limpo(base), pix = /\bpix\b|\btransf|\bted\b/.test(b);
  let nome = base, m;
  while ((m = nome.match(/^(.{2,60}?)(?:\s+[-–]|:)\s+"?(.+?)"?$/)) && !chaveDe(m[1])) nome = m[2];
  let p = nome.split(' '); const abria = nome !== base || ABRE.has(limpo(p[0]));
  if (abria) { while (p.length && (RUIDO.has(limpo(p[0]).replace(/:$/, '')) || /^(\d{4,}|\d+[/:]\d+\S*|[-–])$/.test(p[0]))) p.shift(); while (p.length > 1 && /^(\d{4,}|\d+\/\d+\S*)$/.test(p.at(-1))) p.pop(); if (p.length) nome = p.join(' '); }
  nome = nome.replace(/^(pg|mp|pag|ec|zp|dl|ebn|sumup|stone|ton|mercado ?pago|pagseguro|paypal|picpay)\s*\*+\s*(?=\S)/i, '').replace(/^mercado ?pago\s+(?!(ip|inst\w*|pagamentos?|ltda|s\.?\/?a|com|br|ltda)\b)(?=\S{2})/i, '').replace(/\s+(ltda|eireli|epp|s\.?\/?a\.?)\.?$/i, '').replace(/\s+ME$/, '');
  nome = nome.split(' ').map(x => (x.match(/[a-zà-ú][A-ZÀ-Ú]/g) || []).length > 1 ? x.replace(/([a-zà-ú])([A-ZÀ-Ú])/g, '$1 $2').replace(/([A-ZÀ-Ú])([A-ZÀ-Ú][a-zà-ú])/g, '$1 $2') : x).join(' ');
  const n = limpo(nome), investe = !cpf && ehCorretora(n), gente = !investe && !tipoExtra(n) && !NAO_GENTE.test(n) && /^[a-z'. ]+$/.test(n) && n.split(' ').filter(x => x.length > 2).length >= 2 && n.split(' ').length <= 7 && !NEGOCIO.test(n) && !REGRAS_TEXTO.some(([, re]) => re.test(n));
  const pessoa = !mei && !!nome && chaveDe(nome) !== '' && (!!cpf || (pix && !cnpj && gente)), corretora = pessoa ? CORRETORAS.find(([, re]) => re.test(limpo(depois)))?.[0] || null : null;
  nome = comMaiusculas(nome).trim();
  return { desc: (pessoa ? `Pix ${saiu ? 'para' : 'de'} ${nome}${corretora ? ` (${corretora})` : ''}` : nome).slice(0, 80) || 'Sem descrição', pessoa, corretora, ...(mei ? { mei: true } : {}), ...(investe && !pessoa ? { investe: true } : {}), cabeca: pessoa && nome ? b.slice(0, Math.max(0, b.length - n.length)) : b };
}
/* guardado por uma versão antiga, com CPF e conta no meio do texto? */
export const descAntiga = d => MEI.test(d) || CPF.test(d) || CNPJ.test(d) || /^(transfer|compra|pix|pagamento)[^-]{0,50} - /i.test(d);

/* a regra que a pessoa ensinou para este nome. Vale também para o mesmo lugar escrito um pouco diferente:
   "refugio chapeco" ensina "refugio chapeco comerc" (uma chave começa com as palavras inteiras da outra, com 2 palavras ou 1 de 6 letras) */
export function parecidas(a, b) {
  if (!a || !b) return false; if (a === b) return true;
  const v = a.split(' '), w = b.split(' '), [cur, lon] = v.length <= w.length ? [v, w] : [w, v];
  return (cur.length >= 2 || cur[0].length >= 6) && cur.every((p, i) => p === lon[i]);
}
export function regraDe(k, regras = {}) {
  if (!k) return null;
  if (Object.hasOwn(regras, k)) return regras[k];
  for (const [r, cat] of Object.entries(regras)) if (parecidas(k, r)) return cat;
  return null;
}
/* devolve { cat, certo }. certo = false: não reconheceu. Pessoa vai para "Pix para pessoas" e corretora para 'meu' (a conta da própria pessoa), e as duas são perguntadas */
export function reconhecer(desc, cats, regras = {}, { pessoa = false, corretora = null } = {}) {
  const k = chaveDe(desc), t = limpo(desc), ensinada = regraDe(k, regras);
  if (ensinada && ['meu', 'pessoas'].includes(ensinada)) return { cat: ensinada, certo: true };
  if (ensinada && existe(ensinada, cats)) return { cat: existe(ensinada, cats), certo: true };
  if (pessoa) return { cat: corretora ? 'meu' : 'pessoas', certo: false };
  const exato = cats.find(c => c.id !== 'outros' && (limpo(c.nome) === t || (k && limpo(c.nome) === k)));
  if (exato) return { cat: exato.id, certo: true };
  for (const [id, re] of REGRAS_TEXTO) if (re.test(t)) { const e = existe(id, cats); if (e) return { cat: e, certo: true }; }
  const criada = cats.find(c => !PRONTAS.has(c.id) && limpo(c.nome).split(/[^a-z0-9]+/).some(p => p.length > 3 && new RegExp(`\\b${p}\\b`).test(t)));
  return criada ? { cat: criada.id, certo: true } : { cat: catDe('outros', cats).id, certo: false };
}

/* o atalho pergunta a categoria antes de "o que foi?": sem categoria, ou com Outros, o que a pessoa escreveu decide. Escolha certa ninguém muda */
export function catDoTexto(cat, desc, cats, regras = {}) {
  if (cat && cat !== 'outros' && cats.some(c => c.id === cat)) return cat;
  const r = String(desc || '').trim() ? reconhecer(desc, cats, regras) : null;
  return r?.certo && cats.some(c => c.id === r.cat) ? r.cat : cats.find(c => c.id === 'outros')?.id || 'outros';
}

/* ---------- valores escritos por gente e por banco ---------- */
export function lerValor(s) {
  let t = String(s ?? '').replace(/[R$\s ]/g, '').replace(/[−–]/g, '-'); if (!t) return NaN;
  const neg = /^\(.*\)$/.test(t) || /^-/.test(t) || /-$/.test(t) || /D$/i.test(t);
  t = t.replace(/[()+-]/g, '').replace(/[CD]$/i, '');
  const v = t.lastIndexOf(','), p = t.lastIndexOf('.');
  if (v > p) t = t.replace(/\./g, '').replace(',', '.');            // 1.234,56
  else if (p > v && v >= 0) t = t.replace(/,/g, '');                 // 1,234.56
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');  // 1.500
  return /^\d*\.?\d+$/.test(t) ? (neg ? -1 : 1) * parseFloat(t) : NaN;
}
const p2 = n => String(n).padStart(2, '0');
const dataReal = (a, m, d) => { const x = new Date(a, m - 1, d); return x.getFullYear() === a && x.getMonth() === m - 1 && x.getDate() === d ? `${a}-${p2(m)}-${p2(d)}` : null; };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function lerData(s, hoje) {
  const t = String(s ?? '').trim().replace(/^(seg|ter|qua|qui|sex|s[aá]b|dom)[a-zç-]*\.?,?\s+(?=\d)/i, ''); let m;
  if ((m = t.match(/^(\d{4})-?(\d{2})-?(\d{2})/))) return dataReal(+m[1], +m[2], +m[3]);
  if ((m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/))) return dataReal(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  if ((m = limpo(t).match(/^(\d{1,2})(?: de | ?[\/ -] ?)(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?(?: de | ?[\/ -] ?)(\d{4}|\d{2})(?!\d)/))) return dataReal(+m[3] < 100 ? 2000 + +m[3] : +m[3], MESES.indexOf(m[2]) + 1, +m[1]);
  if ((m = t.match(/^(\d{1,2})\/(\d{1,2})$/))) { const a = +hoje.slice(0, 4), d = dataReal(a, +m[2], +m[1]); return d && d > hoje ? dataReal(a - 1, +m[2], +m[1]) : d; }
  if ((m = limpo(t).match(/^(\d{1,2})(?: de | ?[\/ -] ?)(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?$/))) return lerData(`${m[1]}/${MESES.indexOf(m[2]) + 1}`, hoje);   // "5 dez", sem ano
  return null;
}
const antes = (iso, n) => { const [a, m, d] = iso.split('-').map(Number), x = new Date(a, m - 1, d - n); return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`; };

/* anotação rápida: "R$ 30, comida", "uber 18,90", "ontem mercado 52", "12/11 farmácia 40" */
export function lerAnotacao(texto, hoje, cats, regras) {
  let t = ` ${String(texto ?? '').trim().replace(/\b13(?:\s*[oº°])?\s+(?=sal|terc)/i, '13º ')} `, data = hoje, m;   // "13 salário 1500": o 13 é o nome, não o valor
  if (/\bontem\b/i.test(t)) { data = antes(hoje, 1); t = t.replace(/\b(anteontem|ontem)\b/i, ' '); }
  else if (/\banteontem\b/i.test(t)) { data = antes(hoje, 2); t = t.replace(/\banteontem\b/i, ' '); }
  else if ((m = t.match(/(?:^|\s)(?:dia )?(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)(?=[\s,])/i))) { const d = lerData(m[1], hoje); if (d) { data = d; t = t.replace(m[0], ' '); } }
  const ns = [...t.matchAll(/r\$\s*\d[\d.,]*|(?:^|\s)\d[\d.,]*(?=\s|$|,|reais)/gi)], n = ns.find(x => /r\$/i.test(x[0])) || ns.find(x => /,\d{2}\s*$/.test(x[0])) || ns.find(x => x[0].trim() !== '99') || ns[0];
  const valor = n ? Math.abs(lerValor(n[0].replace(/[.,]+\s*$/, ''))) : NaN;
  const desc = (n ? t.replace(n[0], ' ') : t).replace(/\breais\b|\br\$/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:-]+|[\s,;:-]+$/g, '').replace(/^((de|no|na|em|com|gastei|paguei)\s+)+/i, '').trim();
  return { valor: valor > 0 ? cent(valor) : null, desc, data, ...reconhecer(desc, cats, regras) };
}

/* ---------- extrato do banco ou do cartão ---------- */
/* o que sai da conta mas não é gasto */
const NAO_GASTO = [
  /* o banco aplica e resgata sozinho o que está parado na conta (Itaú, BB, Bradesco, Santander): é o mesmo dinheiro da conta */
  ['automatica', /\bapl\w*\W*aut|\baut\w* mais\b|rende ?facil|invest\w* ?facil|contamax/],
  ['fatura', /(pagamento|pagto|pgto|pag|deb(ito)?)\b.*\b(fatura|cartao de credito)|fatura (do |de )?cartao|pagamento recebido|pagamento em \d|^pagamento de fatura|^pagamentos? validos?/],
  /* caixinha (no Nubank, aplicação e resgate de RDB): continua sendo dinheiro da conta. Não é gasto nem guardado */
  ['caixinha', /caixinha|cofrinho|porquinho|\breservas?\b.{0,20}mercado ?pago|mercado ?pago.{0,20}\breservas?\b|\brdb\b|\bguardado\b|dinheiro (guardado|retirado|resgatado)/],
  ['guardado', /\baplica(cao|r)|\bresgate|\bcdb\b|\blci\b|\blca\b|poupanca|tesouro (direto|selic|ipca|prefix)|investiment|corretora/],
  ['devolvido', /estorn|reembols|devolu|cashback|rendiment|desconto antecip/],
  ['proprias', /mesma titularidade|entre contas|conta propria|contas proprias/],
];
/* "pagamento fatura Vivo" é conta de telefone, não a fatura do cartão */
const naoGasto = desc => { const t = limpo(desc), q = NAO_GASTO.find(([, re]) => re.test(t))?.[0] || null; return q === 'fatura' && !/cartao|recebido/.test(t) && REGRAS_TEXTO.some(([id, re]) => id === 'contas' && re.test(t)) ? null : q; };

const desEsc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
function lerOfx(texto, hoje) {
  const campo = (b, n) => desEsc((b.match(new RegExp(`<${n}>([^<\\r\\n]*)`, 'i')) || [])[1] || '').trim();
  const L = texto.split(/<STMTTRN>/i).slice(1).map(b => b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0]).map(b => ({ data: lerData(campo(b, 'DTPOSTED'), hoje), v: lerValor(campo(b, 'TRNAMT')), desc: [...new Set([campo(b, 'NAME'), campo(b, 'MEMO')].filter(Boolean))].join(' ') }));
  return { L, naoLi: L.filter(x => !x.data || isNaN(x.v)).map(x => x.desc || 'Lançamento sem nome'), cartao: /<CCSTMTRS>|<CREDITCARDMSGSRSV1>/i.test(texto) };
}
function linhasCsv(texto) {
  const l1 = texto.split(/\r?\n/).filter(l => l.trim()).slice(0, 12);
  /* sem separador: colunas alinhadas com espaços. A vírgula só aparece nos centavos */
  if (l1.length > 1 && !l1.some(l => /[;\t|"]/.test(l) || /,(?!\d{2}(?!\d))/.test(l)) && l1.filter(l => /\S\s{2,}\S.*\s{2,}\S/.test(l)).length > l1.length * .6) return texto.split(/\r?\n/).filter(l => l.trim()).map(l => l.trim().split(/\s{2,}/));
  const sep = [';', '\t', ',', '|'].map(s => [s, Math.max(0, ...l1.map(l => l.split(s).length))]).sort((a, b) => b[1] - a[1] || (a[0] === ',') - (b[0] === ','))[0][0];
  const R = []; let c = '', l = [], asp = false;
  for (let i = 0; i < texto.length; i++) {
    const x = texto[i];
    if (asp) { if (x === '"') { if (texto[i + 1] === '"') { c += '"'; i++; } else asp = false; } else c += x; }
    else if (x === '"' && !c.trim()) { asp = true; c = ''; } else if (x === sep) { l.push(c.trim()); c = ''; } else if (x === '\n') { l.push(c.trim()); R.push(l); l = []; c = ''; } else if (x !== '\r') c += x;
  }
  if (c || l.length) { l.push(c.trim()); R.push(l); }
  return R.filter(x => x.some(Boolean));
}
/* a coluna que diz se saiu ou entrou: "D", "Débito", "Saída", "Pix enviado", "-"... */
const sinalDe = s => { const t = limpo(s); return /^(-|d|db|deb\w*|said\w*|saiu|saque|pag\w*|compra\w*|tarifa\w*)(?=\W|$)|\b(enviad[oa]|efetuad[oa]|realizad[oa])\b/.test(t) ? -1 : /^(\+|c|cr|cred\w*|entrad\w*|entrou|deposito|salario|rendiment\w*|estorno|reembolso)(?=\W|$)|\brecebid[oa]\b/.test(t) ? 1 : 0; };
/* o saldo que o banco escreve em cada linha é a prova: a diferença entre dois saldos tem que ser o que o Tino leu entre eles.
   Devolve null quando o arquivo não dá para provar. buracos = onde a conta não fecha */
export function conferirSaldo(L) {
  const P = L.map((x, i) => i).filter(i => L[i].saldo != null && !isNaN(L[i].saldo)); if (P.length < 4) return null;
  const conta = dir => P.slice(1).map((j, k) => { const i = P[k], m = dir > 0 ? L.slice(i + 1, j + 1) : L.slice(i, j); return { i, j, falta: cent((L[j].saldo - L[i].saldo) * dir - soma(m.map(x => x.v || 0))) }; });
  const [a, b] = [conta(1), conta(-1)], ok = R => R.filter(x => Math.abs(x.falta) < .01).length, R = ok(b) > ok(a) ? b : a, certos = ok(R);
  if (certos < R.length * .7) return null;
  return { certos, total: R.length, buracos: R.filter(x => Math.abs(x.falta) >= .01).map(x => { const ds = [L[x.i].data, L[x.j].data].sort(); return { de: ds[0], ate: ds[1], falta: x.falta }; }) };
}
/* o saldo de cada linha prova se o dinheiro entrou ou saiu (PDF e foto: { v, saldo, certo }, certo = o arquivo disse o sinal) */
export function acertarPeloSaldo(L) {
  for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; if (a.saldo == null || b.saldo == null) continue; const x = cent(b.saldo - a.saldo), y = cent(a.saldo - b.saldo); if (!b.certo && Math.abs(Math.abs(x) - Math.abs(b.v)) < .006) b.v = x; else if (!a.certo && a.data >= b.data && Math.abs(Math.abs(y) - Math.abs(a.v)) < .006) a.v = y; }
}
/* o saldo do começo e o do fim do período, onde quer que o banco escreva: "Saldo anterior 1.000,00", ou os títulos em uma linha e os números na de baixo.
   linhas: o texto do arquivo, uma linha por vez (as colunas separadas por ; | tab ou 3 espaços). Devolve { ini: [], fim: [], rende } */
const RE_INI = /saldo (?:do (?:periodo|mes|dia) )?(?:anterior|inicial)/, RE_FIM = /saldo final/, RE_NUM = /([-−–+] ?)?(?:r\$ ?)?([-−–+] ?)?(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2}|\d+\.\d{2})(?![\d.,%\/])(?: ?([-−–dc])(?=\s|$|[;|"]))?/;
export function pontasDoSaldo(linhas) {
  const r = { ini: [], fim: [], rende: 0 }, num = s => { const m = RE_NUM.exec(s); return m ? (/[-−–]/.test((m[1] || '') + (m[2] || '') + (m[4] || '')) || m[4] === 'd' ? -1 : 1) * lerValor(m[3]) : null; };
  const poe = (nome, v) => { if (v == null) return; if (RE_INI.test(nome)) r.ini.push(v); else if (RE_FIM.test(nome)) r.fim.push(v); else if (/^rendimento/.test(nome)) r.rende ||= v; };
  const T = linhas.map(l => limpo(l)), cels = s => String(s).split(/[;|\t]|\s{3,}/).map(limpo).filter(Boolean);
  T.forEach((t, i) => {
    if (!RE_INI.test(t) && !RE_FIM.test(t) && !/^rendimento liquido/.test(t)) return;
    /* cada nome com o número que vem logo depois dele */
    const M = [...t.matchAll(new RegExp(`${RE_INI.source}|${RE_FIM.source}|^rendimento liquido`, 'g'))], achou = M.map((m, k) => [m[0], num(t.slice(m.index + m[0].length, M[k + 1]?.index).replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?/g, ' '))]);
    if (achou.some(a => a[1] != null)) return achou.forEach(a => poe(...a));
    const h = cels(linhas[i]), n = cels(linhas[i + 1] || ''); if (n.length === h.length && n.every(x => num(x) != null)) h.forEach((x, k) => poe(x, num(n[k])));
  });
  return r;
}
/* começo + o que entrou - o que saiu = fim. Vale quando as linhas não trazem saldo.
   Se um lançamento só, sem sinal no arquivo, explica a diferença, o sinal dele estava trocado. null = não dá para provar */
export function provarPontas(linhas, L, ate = '') {
  const P = pontasDoSaldo(linhas.slice(0, 5000)); if (!P.ini.length || !P.fim.length || !L.length) return null;
  const t = cent(soma(L.map(x => x.v))), faltas = P.ini.flatMap(a => P.fim.map(b => cent(b - a - t))), bate = f => Math.abs(f) < .01 || (P.rende && Math.abs(f - P.rende) < .01), ds = L.map(x => x.data).sort(), ok = { certos: 1, total: 1, buracos: [], pontas: true };
  if (faltas.some(bate)) return ok;
  const unico = a => new Set(a).size === 1; if (!unico(P.ini) || !unico(P.fim)) return null;
  const f = faltas[0], troca = L.filter(x => x.certo === false && Math.abs(-2 * x.v - f) < .01); if (troca.length === 1) { troca[0].v = -troca[0].v; return ok; }
  return { certos: 0, total: 1, buracos: [{ de: ds[0], ate: ds.at(-1), falta: f }], pontas: true };
}
/* nenhum valor tem sinal: a subida ou descida do saldo diz se entrou ou saiu */
function sinalPeloSaldo(L) {
  const T = [1, -1].map(dir => { const S = L.map((x, i) => { const y = L[i - dir]; if (!y || x.saldo == null || y.saldo == null) return 0; const d = cent(x.saldo - y.saldo); return Math.abs(Math.abs(d) - x.v) < .01 ? Math.sign(d) : 0; }); return { S, n: S.filter(Boolean).length }; }), t = T[1].n > T[0].n ? T[1] : T[0];
  if (t.n < Math.max(2, (L.length - 1) * .7)) return;
  L.forEach((x, i) => { if (t.S[i] < 0 || (!t.S[i] && !/receb|salario|deposito|credito|rendiment|estorno/.test(limpo(x.desc)))) x.v = -x.v; });
}
const lerCsv = (texto, hoje) => lerTabela(linhasCsv(texto.replace(/^﻿/, '')), hoje);
function lerTabela(R, hoje) {
  const acha = (h, re) => h.findIndex(x => re.test(x)); let col = null, ini = 0;
  for (let i = 0; i < Math.min(40, R.length) && !col; i++) {
    const h = R[i].map(x => limpo(x).replace(/_/g, ' ')), data = acha(h, /^(data|date|dt|release date|dia|quando|movimentacao em)\b/), tipo = acha(h, /^(tipo|d ?\/ ?c\b|natureza|sinal|operacao|deb\w* ?[\/ ] ?cred)/), vs = h.map((x, k) => /^(valor|amount|quantia|value|montante|total)\b| amount$/.test(x) && !/us\$|dolar/.test(x) ? k : -1).filter(k => k >= 0), valor = vs.find(k => /r\$/.test(h[k])) ?? vs[0] ?? -1, deb = h.findIndex((x, k) => k !== tipo && /debito|saida|^saiu/.test(x)), cred = h.findIndex((x, k) => k !== tipo && /credito \(|^credito|entrada|^entrou/.test(x));
    if (data >= 0 && (valor >= 0 || deb >= 0 || cred >= 0)) {
      let desc = h.map((x, k) => /descri|historico|title|titulo|estabelecimento|lancamento|memo|detalhe|favorecido|^transaction type$/.test(x) && k !== data && k !== tipo ? k : -1).filter(k => k >= 0);
      if (!desc.length) desc = h.map((x, k) => k).filter(k => ![data, valor, deb, cred, tipo].includes(k) && !/saldo|identificador|categor|\bid\b/.test(h[k])).slice(0, 1);
      col = { data, valor: deb >= 0 && deb !== valor && valor < 0 ? -1 : valor, deb: valor >= 0 ? -1 : deb, cred: valor >= 0 ? -1 : cred, desc, tipo, saldo: acha(h, /^saldo\b/), ingles: /^(date|release date)\b/.test(h[data]), parc: acha(h, /^parcela/), cartao: (h.includes('title') && h.includes('amount')) || h.some(x => /estabelecimento|portador|final do cartao/.test(x)) }; ini = i + 1;
    }
  }
  if (!col) {   // sem cabeçalho: descobre pela cara de cada coluna
    const am = R.filter(l => l.length >= 3).slice(0, 30), n = Math.max(0, ...am.map(l => l.length)), conta = (k, f) => am.filter(l => f(l[k] || '')).length, ks = [...Array(n).keys()];
    const data = ks.find(k => conta(k, x => lerData(x, hoje)) > am.length * .7), valor = ks.find(k => k !== data && conta(k, x => !isNaN(lerValor(x)) && /[.,]\d{2}\D*$/.test(x)) > am.length * .7), desc = ks.filter(k => k !== data && k !== valor).sort((a, b) => conta(b, x => /[a-z]{3}/i.test(x)) - conta(a, x => /[a-z]{3}/i.test(x)))[0];
    if (data == null || valor == null || desc == null) return { L: [], cartao: false };
    col = { data, valor, deb: -1, cred: -1, desc: [desc], tipo: -1, saldo: -1, parc: -1, cartao: false };
  }
  /* arquivo em inglês com o mês na frente (12/25/2026) */
  const linhas = R.slice(ini), dm = linhas.map(l => /^(\d{1,2})\/(\d{1,2})\/\d{2,4}/.exec(l[col.data] || '')).filter(Boolean), mesAntes = dm.some(m => +m[2] > 12) && !dm.some(m => +m[1] > 12);
  /* a coluna de sinal pode ter qualquer nome: é a que tem saída e entrada escritas em quase toda linha */
  const cheias = linhas.filter(l => col.valor >= 0 && lerValor(l[col.valor])); let kSinal = -1;
  if (cheias.length > 1 && !col.cartao && cheias.every(l => lerValor(l[col.valor]) > 0)) { const larg = Math.max(...cheias.map(l => l.length)); kSinal = [...Array(larg).keys()].filter(k => k !== col.data && k !== col.valor && k !== col.saldo).sort((a, b) => col.desc.includes(a) - col.desc.includes(b)).find(k => { const s = cheias.map(l => sinalDe(l[k])); return s.filter(Boolean).length === s.length && s.includes(1) && s.includes(-1); }) ?? -1; }
  const naoLi = []; let dia = null;
  const L = linhas.map(l => {
    let v; const num = k => k >= 0 ? Math.abs(lerValor(l[k])) || 0 : 0;
    /* débito e crédito em colunas separadas (Bradesco, Santander, C6): vale a que tem número */
    if (col.valor >= 0) v = lerValor(l[col.valor]); else v = num(col.cred) - num(col.deb);
    if (col.tipo >= 0 && v > 0 && /^(d|deb|debito|saida)\b/.test(limpo(l[col.tipo]))) v = -v; else if (kSinal >= 0 && v > 0) v *= sinalDe(l[kSinal]);
    const p = col.parc >= 0 && /(\d{1,2}) ?(?:de|\/) ?(\d{1,2})/.exec(limpo(l[col.parc]));
    const cd = String(l[col.data] || '').trim(), desc = [...new Set(col.desc.map(k => l[k]).filter(Boolean))].join(' ') + (p && +p[2] > 1 ? ` ${p[1]}/${p[2]}` : ''), soma0 = l.some(x => /^\W*(sub ?total|total|saldo|sdo|s a l d o)(?=\W|$)/.test(limpo(x)));
    let data = lerData(mesAntes ? cd.replace(/^(\d{1,2})\/(\d{1,2})/, '$2/$1') : cd, hoje);
    if (data) dia = data; else if (!cd && dia && v && desc && !soma0) data = dia;   // o banco só escreve o dia na primeira compra dele
    /* tem cara de lançamento e não deu para ler: a pessoa fica sabendo */
    if ((!data || isNaN(v)) && !soma0 && l.some(x => /[a-zà-ú]{3}/i.test(x)) && l.some(x => /\d[.,]\d{2}(?!\d)/.test(x)) && (cd || v)) naoLi.push(l.filter(Boolean).join(' · ').slice(0, 160));
    return { data, v, desc, saldo: col.saldo >= 0 && /\d/.test(l[col.saldo] || '') && !soma0 ? lerValor(l[col.saldo]) : null };
  });
  const M = L.filter(x => x.data && x.v);
  if (M.length > 2 && kSinal < 0 && !col.cartao && col.valor >= 0 && M.every(x => x.v > 0 && x.saldo != null)) sinalPeloSaldo(M);
  return { L, naoLi, conf: col.cartao ? null : conferirSaldo(M), cartao: col.cartao };
}
/* tira os pares que se anulam: estorno de uma compra e Pix que entrou e voltou para a mesma pessoa */
function anular(gastos, voltas, dias) {
  let n = 0;
  for (const v of voltas) {
    const kv = chaveDe(v.desc.replace(/^\s*(estorno|estornado|devolu\w*|reembolso|cancelamento)( de| da| do| compra)*\s*/i, '').replace(/["“”]/g, '')), i = gastos.findIndex(g => Math.abs(g.valor - v.valor) < .005 && Math.abs(diasEntre(g.data, v.data)) <= dias && (k => k && kv && (k.startsWith(kv) || kv.startsWith(k) || kv.endsWith(k)))(chaveDe(g.desc)));
    if (i >= 0) { gastos.splice(i, 1); v.anulado = true; n++; }
  }
  return n;
}
/* texto do arquivo -> { gastos: [{ data, valor, desc, pessoa?, corretora? }], recebidos: [igual], guardado: [{ data, valor, desc }] (aplicou +, resgatou −), entradas, fora: { motivo: n }, cartao, de, ate } */
/* texto: OFX ou CSV. Também aceita { R } (linhas de uma planilha) e { L, pronto } (PDF, já com o sinal certo), de arquivos.js */
export function lerExtrato(texto, hoje) {
  const ofx = typeof texto === 'string' && /<OFX>|<STMTTRN>/i.test(texto), { L: bruto, cartao: c, pronto, total, naoLi = [], conf: conf0 = null } = texto.L ? texto : texto.R ? lerTabela(texto.R.filter(l => l.some(Boolean)), hoje) : ofx ? lerOfx(texto, hoje) : lerCsv(texto, hoje);
  const L = bruto.filter(x => x.data && x.v && !isNaN(x.v) && Math.abs(x.v) < 1e8 && !/^\W*(saldo|sdo|s a l d o)(?=\W|$)/.test(limpo(x.desc)));
  if (!L.length) throw new Error('Não achei gastos nesse arquivo. No app do banco, exporte o extrato em OFX, CSV, Excel ou PDF.');
  const pos = L.filter(x => x.v > 0), neg = L.filter(x => x.v < 0);
  /* no extrato da conta, gasto é negativo. Na fatura do cartão, muitos bancos mandam a compra como positivo */
  /* sem o arquivo dizer que é fatura: só é se tudo que é negativo for crédito de cartão e nada do que é positivo parecer dinheiro entrando. OFX de conta sempre diz que é conta */
  const credito = x => ['fatura', 'devolvido'].includes(naoGasto(x.desc)), entrando = /salario|receb|deposito|provento|transf|\bpix\b|\bted\b|\bdoc\b|credito|rendiment|aposentad|beneficio|\binss\b|folha|bolsa|auxilio|venda|\bferias\b|decimo/;
  const cartao = pronto ? c : c || (!ofx && pos.length > 0 && neg.every(credito) && !pos.some(x => !credito(x) && entrando.test(limpo(x.desc))) && (pos.length > 2 || !neg.some(x => /fatura|cartao/.test(limpo(x.desc)))));
  /* o pagamento da fatura e o estorno mostram qual sinal é crédito; sem eles, a maioria é compra */
  const cn = neg.filter(credito).length, cp = pos.filter(credito).length, invertido = !pronto && cartao && (cn !== cp ? cn > cp : pos.length > neg.length);
  /* sem saldo em cada linha: vale o saldo do começo e o do fim */
  const escrito = ofx || cartao ? null : texto.linhas || (texto.R ? texto.R.map(l => l.join(' | ')) : typeof texto === 'string' ? texto.split(/\r?\n/) : null), conf = conf0 || (escrito && provarPontas(escrito, L));
  const saidas = {}, fora = {}, pagos = [], gastos = [], recebidos = [], guardado = [], estornos = [], caixinha = [];
  for (const x of L) {
    if (x.data > hoje) { fora.futuro = (fora.futuro || 0) + 1; continue; }
    const saiu = invertido ? x.v > 0 : x.v < 0, q = quemRecebeu(x.desc, saiu), m0 = naoGasto(q.cabeca), m1 = m0 === 'automatica' ? m0 : q.investe ? 'guardado' : m0, motivo = cartao && !['fatura', 'devolvido'].includes(m1) ? null : m1, valor = cent(Math.abs(x.v)), L1 = { data: x.data, valor, desc: q.desc, ...(q.pessoa ? { pessoa: true } : {}), ...(q.corretora ? { corretora: q.corretora } : {}), ...(q.mei ? { mei: true } : {}) };
    if (saiu || (cartao && motivo !== 'fatura')) { const s = saidas[cartao ? 'fatura' : mesDe(x.data)] ||= { t: 0, k: {} }, v = saiu ? valor : -valor; s.t = cent(s.t + v); if (motivo && !cartao) s.k[motivo] = cent((s.k[motivo] || 0) + v); }
    if (motivo === 'guardado' && !cartao) guardado.push({ data: x.data, valor: saiu ? valor : -valor, desc: q.desc });
    if (motivo === 'caixinha' && !cartao) caixinha.push({ data: x.data, valor: saiu ? valor : -valor, desc: q.desc });
    if (!saiu) { if (!motivo) { const t = tipoExtra(x.desc); recebidos.push(t ? { ...L1, extra: t } : L1); } else if (motivo === 'devolvido' && /estorn|devolu|reembols/.test(q.cabeca)) estornos.push({ ...L1, desc: x.desc }); continue; }
    if (motivo === 'fatura' && !cartao) pagos.push({ data: x.data, valor });
    if (motivo) { fora[motivo] = (fora[motivo] || 0) + 1; continue; }
    gastos.push(L1);
  }
  const v = anular(gastos, estornos, 60) + anular(gastos, recebidos.filter(r => r.pessoa), 3); if (v) fora.voltou = v;
  const ds = L.map(x => x.data).filter(d => d <= hoje).sort(), R = recebidos.filter(r => !r.anulado);
  /* a fatura em PDF diz o total: se a soma não bate, a pessoa precisa saber */
  const lido = cent(-soma(L.filter(x => !(x.v > 0 && naoGasto(x.desc) === 'fatura')).map(x => x.v))), diz = cartao && total > 0 && Math.abs(lido - total) > 1 ? { lido, total } : null;
  return { ...(pagos.length ? { pagos } : {}), ...(cartao && texto.doCartao ? { doCartao: texto.doCartao } : {}), ...(diz ? { diz } : {}), ...(pronto ? { pronto } : {}), ...(texto.foto ? { foto: L.map(({ data, v, desc }) => ({ data, v, desc })), cortou: !!texto.cortou } : {}), saidas, bate: cartao && total > 0 && !diz, gastos, naoLi, conf, lidos: L.length, recebidos: R, guardado, caixinha, entradas: R.length, fora, cartao, de: ds[0] || hoje, ate: ds.at(-1) || hoje };
}
/* o total de saídas que a pessoa viu no app do banco, contra o que o Tino leu. s: { t, k: { motivo: valor } } de lerExtrato.
   Os bancos não contam igual: uns deixam de fora a caixinha, o que foi aplicado ou o pagamento da fatura. Se a diferença é exatamente isso, está certo.
   Devolve { certo, sem: [motivos fora da conta do banco] } ou { falta } (positivo: o Tino leu a menos) */
export function conferirTotal(s, dito) {
  const K = Object.keys(s.k).filter(k => s.k[k] > 0), jeitos = [...Array(2 ** K.length).keys()].map(b => K.filter((_, i) => b >> i & 1)).sort((a, b) => a.length - b.length);
  const sem = jeitos.find(j => Math.abs(s.t - soma(j.map(k => s.k[k])) - dito) < .005); return sem ? { certo: true, sem } : { falta: cent(dito - s.t) };
}
/* quanto cai por mês de empresa, salário ou benefício (Pix de pessoas não conta). null = não dá para saber */
export function rendaDoExtrato(recebidos) {
  /* fica de fora o que foi extra (13º, férias, bônus...). Pix de pessoa só entra se a pessoa disse que foi pagamento pelo trabalho */
  const ex = recebidos.filter(r => r.extra), P = recebidos.filter(r => !r.extra && (!r.pessoa || r.trabalho) && r.valor >= 50), M = {}, D = {};
  const extras = ex.length ? { total: cent(soma(ex.map(r => r.valor))), tipos: [...new Set(ex.map(r => r.extra))] } : null; if (!P.length) return null;
  P.forEach(r => { M[mesDe(r.data)] = (M[mesDe(r.data)] || 0) + r.valor; D[r.desc] = (D[r.desc] || 0) + r.valor; });
  return { valor: Math.round(mediana(Object.values(M))), de: Object.entries(D).sort((a, b) => b[1] - a[1])[0][0], varios: Object.keys(D).length > 1, extras };
}
export const NOME_EXTRA = { decimo: 'Décimo terceiro', ferias: 'Férias', comissao: 'Comissão', bonus: 'Bonificação', outro: 'Outro extra' };
/* o que entrou e vale perguntar: o que parece extra pelo nome, uma entrada bem maior que as outras e (no começo) os Pix de pessoas.
   Devolve [{ i (posição em recebidos), sugestao: tipo | 'renda' }] */
export function entradasParaPerguntar(recebidos) {
  const emp = recebidos.map((r, i) => ({ r, i })).filter(({ r }) => !r.pessoa && r.valor >= 50), mes = {};
  emp.filter(({ r }) => !r.extra).forEach(({ r }) => { mes[mesDe(r.data)] = (mes[mesDe(r.data)] || 0) + r.valor; });
  const ms = Object.values(mes).sort((a, b) => a - b), tipico = ms.length >= 2 ? mediana(ms.slice(0, -1)) : null,   // o mês típico, sem o maior
    comissaoMeses = new Set(emp.filter(({ r }) => r.extra === 'comissao').map(({ r }) => mesDe(r.data))).size;
  return emp.filter(({ r }) => r.extra || (tipico && r.valor >= Math.max(300, tipico * .3) && mes[mesDe(r.data)] > tipico * 1.4))
    .map(({ r, i }) => ({ i, sugestao: r.extra === 'comissao' && comissaoMeses >= 2 ? 'renda' : r.extra || 'renda' }));
}
/* o que mudou de bolso e ainda não está no Tino */
export const soNovos = (itens, guardados) => tirarRepetidos(itens, guardados).resto;
/* o mesmo lançamento pode vir escrito de outro jeito (OFX hoje, PDF amanhã) ou ter tido o nome trocado pela pessoa: mesmo dia, mesmo valor e um nome em comum.
   Primeiro os iguais, um por um; só o que sobrou é comparado pelo nome. Dois cafés iguais no mesmo dia continuam dois */
const palavras = x => new Set(limpo(x).replace(/[^a-z&]+/g, ' ').split(' ').filter(p => p.length > 2 && !RUIDO.has(p)));
/* "Padaria Sol" e "Padaria Lua" no mesmo dia e com o mesmo valor são dois gastos: só o tipo da loja em comum não basta */
const TIPO_LOJA = new Set('padaria panificadora mercado supermercado minimercado mercearia posto auto restaurante lanchonete lanches farmacia drogaria loja lojas bar cafe casa clinica pizzaria sorveteria comercio comercial comerc servicos estacionamento salao barbearia hotel acougue distribuidora centro alimentos'.split(' '));
const mesmoLugar = (a, b) => { const j = [...a].filter(p => b.has(p)); return j.some(p => !TIPO_LOJA.has(p)) || (j.length > 0 && (j.length === a.size || j.length === b.size)); };
function tirarRepetidos(itens, guardados) {
  const V = x => `${x.data}|${pagouCheio(x)}`, tem = new Map(); guardados.forEach(g => { const k = V(g); tem.has(k) ? tem.get(k).push(g) : tem.set(k, [g]); });
  const tira = (x, f) => { const L = tem.get(V(x)), i = L ? L.findIndex(f) : -1; if (i < 0) return false; L.splice(i, 1); return true; }, nomes = g => [g.doBanco, g.desc].filter(Boolean);
  const r1 = itens.filter(x => !tira(x, g => nomes(g).some(n => limpo(n) === limpo(x.desc))));
  const resto = r1.filter(x => { const a = palavras(x.desc); return !tira(x, g => nomes(g).some(n => { const b = palavras(n); return a.size && b.size ? mesmoLugar(a, b) : limpo(n) === limpo(x.desc) || (!a.size && !b.size); })); });
  return { resto, repetidos: itens.length - resto.length };
}
/* tira o que já está no Tino e dá uma categoria para cada gasto. Importar o mesmo arquivo duas vezes não repete nada */
export function prepararImportacao(gastos, lancamentos, cats, regras = {}) {
  const { resto, repetidos: iguais } = tirarRepetidos(gastos, lancamentos.filter(l => l.origem === 'extrato')), mao = lancamentos.filter(l => l.origem !== 'extrato').map(l => ({ ...l }));
  const novos = []; let repetidos = iguais;
  for (const g of resto) {
    const i = mao.findIndex(l => Math.abs(pagouCheio(l) - g.valor) < .005 && Math.abs(diasEntre(l.data, g.data)) <= 2);   // a pessoa já tinha anotado
    if (i >= 0) { mao.splice(i, 1); repetidos++; continue; }
    novos.push({ ...g, ...reconhecer(g.desc, cats, regras, g) });
  }
  return { novos, repetidos };
}
/* os que o Tino não reconheceu, juntos por quem recebeu (o mesmo lugar escrito de dois jeitos vira uma pergunta), do maior para o menor */
export function duvidas(novos) {
  const G = {};
  novos.filter(x => !x.certo).forEach(x => { const c = chaveDe(x.desc) || limpo(x.desc), k = Object.keys(G).find(g => parecidas(g, c)) || c; (G[k] ||= { chave: k, desc: x.desc, valor: 0, n: 0, cat: x.cat, ...(x.mei ? { mei: true } : {}) }); G[k].valor = cent(G[k].valor + x.valor); G[k].n++; });
  return Object.values(G).sort((a, b) => b.valor - a.valor);
}
/* depois de a pessoa ensinar: os gastos do extrato que estavam em "Outros" ou "Pix para pessoas" sem resposta mudam juntos. Devolve quantos */
export function aplicarRegras(D, novas) {
  let n = 0;
  D.lancamentos.forEach(l => {
    if (l.origem !== 'extrato' || !['outros', 'pessoas'].includes(l.cat)) return;
    const cat = regraDe(chaveDe(l.desc), novas);
    if (cat && !['meu', 'nada', l.cat].includes(cat) && existe(cat, D.orcamento) === cat) { l.cat = cat; n++; }
  });
  return n;
}
/* gastos do extrato que ficaram sem resposta: em "Outros" ou para uma pessoa, sem a pessoa ter dito o que era */
export const porOrganizar = D => D.lancamentos.filter(l => ['extrato', 'aviso'].includes(l.origem) && regraDe(chaveDe(l.desc) || limpo(l.desc), D.regrasGasto) == null && ['outros', 'pessoas'].includes(catDe(l.cat, D.orcamento).id));
/* fixa: conta de todo mês ou o que a pessoa marcou como valor fechado no plano de gastos. Não entra no "por dia" */
export const ehFixa = (D, cat) => FIXAS.has(cat) || D.planoGastos?.fixos?.[cat] > 0;
/* o que entrou no mês além da renda: extras, a sobra dos Pix com pessoas e o que foi anotado acima da renda. Com o salário de si mesmo, tudo vai para o caixa dele */
export function extrasDoMes(D, mes) {
  if (D.salario?.valor > 0) return 0;
  const E = (D.entradas || []).filter(e => mesDe(e.data) === mes), reg = soma(E.filter(e => !e.tipo).map(e => e.valor)), renda = D.guia?.renda || 0;
  return cent(soma(E.filter(e => e.tipo && e.tipo !== 'pessoa').map(e => e.valor)) + pixPessoas(D, mes).sobra + (renda > 0 ? Math.max(0, reg - renda) : 0));
}
const planoVale = (D, mes) => D.planoGastos?.alvos && mes >= mesDe(D.planoGastos.em);
/* as categorias com o limite daquele mês: o que cabe só com a renda, mais a parte dos extras que pode ser gasta, até o valor que a pessoa escolheu.
   Quem mudou um limite à mão depois do plano fica com o que pôs */
export function comLimites(D, mes) {
  if (!planoVale(D, mes)) return D.orcamento;
  const { alvos, base, pct } = D.planoGastos, vao = c => c.limite > 0 && base[c.id] === c.limite ? Math.max(0, (alvos[c.id] || 0) - c.limite) : 0;
  const total = soma(D.orcamento.map(vao)), f = total > 0 ? Math.min(1, extrasDoMes(D, mes) * (1 - pct / 100) / total) : 0;
  return f > 0 ? D.orcamento.map(c => vao(c) ? { ...c, limite: c.limite + Math.floor(vao(c) * f + 1e-9) } : c) : D.orcamento;
}
/* quanto guardar no mês: o valor do plano mais a mesma parte dos extras */
export const metaGuardar = (D, mes) => cent((D.plano?.aporteMensal || 0) + (planoVale(D, mes) && D.plano?.aporteMensal > 0 ? extrasDoMes(D, mes) * D.planoGastos.pct / 100 : 0));

/* ---------- alguém pagou parte de uma compra ----------
   O gasto passa a valer só a parte da pessoa (valor) e lembra o preço da compra (bruto). O Pix que pagou (entrada.de) sai do saldo de Pix. */
export const pagouCheio = l => l.bruto ?? l.valor;
export const devolvidoPix = (D, id) => cent(soma((D.entradas || []).filter(e => e.de === id).map(e => e.valor)));
export function porDevolvido(l, bruto, devolvido) { l.valor = Math.max(0, cent(bruto - devolvido)); if (devolvido > .004) l.bruto = cent(bruto); else delete l.bruto; }
/* compras que este Pix pode ter ajudado a pagar: até 15 dias antes (ou 2 depois), da mais próxima para a mais longe */
export const comprasDoPix = (D, e) => D.lancamentos.filter(l => catDe(l.cat, D.orcamento).id !== 'pessoas' && l.valor >= e.valor - .005 && diasEntre(l.data, e.data) <= 15 && diasEntre(l.data, e.data) >= -2)
  .sort((a, b) => Math.abs(diasEntre(a.data, e.data)) - Math.abs(diasEntre(b.data, e.data)) || a.valor - b.valor).slice(0, 12);
export function ligarPix(D, idPix, idGasto) {
  const e = (D.entradas || []).find(x => x.id === idPix), l = D.lancamentos.find(x => x.id === idGasto); if (!e || !l || e.de || l.valor < e.valor - .005) return false;
  porDevolvido(l, pagouCheio(l), pagouCheio(l) - l.valor + e.valor); e.de = l.id; return true;
}
export function separarPix(D, idPix) {
  const e = (D.entradas || []).find(x => x.id === idPix), l = e?.de && D.lancamentos.find(x => x.id === e.de); if (!e?.de) return;
  delete e.de; if (l) porDevolvido(l, pagouCheio(l), Math.max(0, pagouCheio(l) - l.valor - e.valor));
}

/* o que foi para investimento ou outra conta da pessoa no mês, já descontado o que voltou */
/* a caixinha conta como guardado, a não ser que a pessoa tenha dito que é dinheiro do dia a dia */
export const guardadoNoMes = (D, mes) => { const L = D.guardados.filter(g => !g.nada && !(g.caixinha && D.caixinha === 'dia') && mesDe(g.data) === mes); return { L, total: cent(soma(L.map(g => g.valor - (g.fora || 0)))) }; };   // fora = a parte que a pessoa disse que não é dela
/* quanto dá por mês, em cada categoria, para preencher as respostas com o extrato */
export function mediaMensal(lanc, entradas = []) {
  if (!lanc.length) return {};
  const ds = lanc.map(l => l.data).sort(), n = Math.max(1, (diasEntre(ds[0], ds.at(-1)) + 1) / 30.44), r = {}, G = {};
  /* o que se paga uma vez por mês (aluguel, assinatura) divide pelos meses em que apareceu; o resto, pelo tempo do extrato */
  lanc.forEach(l => { const g = G[l.cat + '|' + (chaveDe(l.desc) || '')] ||= { cat: l.cat, desc: !!chaveDe(l.desc), v: 0, n: 0, ms: new Set() }; g.v += l.valor; g.n++; g.ms.add(mesDe(l.data)); });
  Object.values(G).forEach(g => { const m = g.ms.size, mensal = g.desc && g.n <= m && m >= (FIXAS.has(g.cat) ? n - 1 : n); r[g.cat] = (r[g.cat] || 0) + g.v / (mensal ? m : n); });
  /* Pix com pessoas: só o que saiu além do que voltou */
  if (r.pessoas) { const P = lanc.filter(l => l.cat === 'pessoas'), tot = soma(P.map(l => l.valor)); r.pessoas *= 1 - descontoPix(P, entradas.filter(e => e.tipo === 'pessoa')) / tot; if (r.pessoas < .5) delete r.pessoas; }
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.max(1, Math.round(v))]));
}

/* ---------- Pix com pessoas: o que enviou contra o que recebeu ----------
   Só a diferença conta como gasto. Se recebeu mais do que enviou, não há gasto, e a sobra é dinheiro que entrou.
   Renda, extra e a conta da própria pessoa não entram aqui: só entradas com tipo 'pessoa'.
   O bot não tem as entradas do mês: recebe o total pronto em D.pixRecebido. */
function saldoPix(enviou, recebeu) {
  const saldo = cent(recebeu - enviou), desconto = Math.min(enviou, recebeu);
  return { enviou: cent(enviou), recebeu: cent(recebeu), saldo, desconto: cent(desconto), gasto: Math.max(0, cent(-saldo)), sobra: Math.max(0, saldo) };
}
export function pixEntre(D, de, ate) {
  const env = D.lancamentos.filter(l => l.data >= de && l.data <= ate && catDe(l.cat, D.orcamento).id === 'pessoas'), rec = (D.entradas || []).filter(e => e.tipo === 'pessoa' && !e.de && e.data >= de && e.data <= ate);
  const cobre = D.extrato?.pix || [];
  return { ...saldoPix(soma(env.map(l => l.valor)), soma(rec.map(e => e.valor))), env, rec,
    /* extrato trazido quando o Tino ainda não guardava os Pix recebidos: o saldo estaria errado, então a tela avisa */
    falta: env.some(l => l.origem === 'extrato' && !cobre.some(([a, b]) => l.data >= a && l.data <= b)) };
}
export function pixPessoas(D, mes) {
  const p = pixEntre(D, `${mes}-01`, `${mes}-31`), pronto = D.pixRecebido?.[mes];
  return pronto == null ? p : { ...p, ...saldoPix(p.enviou, pronto), falta: false };
}
/* quanto do que foi enviado o recebido cobriu, mês a mês (para um extrato de vários meses) */
export function descontoPix(enviados, recebidos) {
  const por = L => L.reduce((t, x) => { const m = mesDe(x.data); t[m] = (t[m] || 0) + x.valor; return t; }, {}), E = por(enviados), R = por(recebidos);
  return cent(soma(Object.keys(E).map(m => Math.min(E[m], R[m] || 0))));
}
/* junta os períodos de extrato que se encostam */
export function juntarPeriodos(L) {
  const r = []; [...L].sort((a, b) => a[0].localeCompare(b[0])).forEach(([a, b]) => { const u = r.at(-1); if (u && diasEntre(u[1], a) <= 1) { if (b > u[1]) u[1] = b; } else r.push([a, b]); });
  return r.slice(-60);
}
/* entradas do extrato que ainda não estão no Tino. O que a pessoa já anotou à mão, com o mesmo valor e até 2 dias de diferença, não entra de novo */
export function entradasNovas(itens, guardadas) {
  const mao = guardadas.filter(e => e.origem !== 'extrato');
  return soNovos(itens, guardadas.filter(e => e.origem === 'extrato')).filter(x => { const i = mao.findIndex(e => Math.abs(e.valor - x.valor) < .005 && Math.abs(diasEntre(e.data, x.data)) <= 2); if (i < 0) return true; mao.splice(i, 1); return false; });
}

/* guarda o que entrou pelo extrato: extras e Pix de pessoas. Se a pessoa mudou a resposta ("era trabalho"), o que estava guardado daquele nome sai do saldo */
export function guardarPix(D, { extras = [], quemManda = {}, cobrePix = [] }) {
  D.quemManda = { ...D.quemManda, ...quemManda }; Object.keys(quemManda).forEach(k => { if (quemManda[k] === 'pessoa') delete D.quemManda[k]; });
  const fora = e => e.origem === 'extrato' && e.tipo === 'pessoa' && ['trabalho', 'meu'].includes(quemManda[chaveDe(e.desc)]), ja = (D.entradas || []).filter(e => !fora(e));
  D.entradas = [...ja, ...entradasNovas(extras, ja)].sort((a, b) => a.data.localeCompare(b.data)).slice(-3000);
  if (cobrePix.length) D.extrato.pix = juntarPeriodos([...(D.extrato.pix || []), ...cobrePix]);
}

/* ---------- gastos por mês ---------- */
export function somaPorCategoria(D, mes) {
  const r = {};
  D.lancamentos.filter(l => mesDe(l.data) === mes).forEach(l => { const c = catDe(l.cat, D.orcamento).id; r[c] = cent((r[c] || 0) + l.valor); });
  if (r.pessoas) { r.pessoas = pixPessoas(D, mes).gasto; if (!r.pessoas) delete r.pessoas; }
  return r;
}
const temGastos = r => !!r && !r.pendente && Object.keys(r.gastos).length > 0;
/* meses completos, do mais novo para o mais antigo. Vale o que a pessoa fechou; senão, o extrato daquele mês */
export function mesesCheios(D, hoje) {
  const atual = mesDe(hoje), ex = D.lancamentos.filter(l => l.origem === 'extrato').map(l => mesDe(l.data)), nDe = m => D.lancamentos.filter(l => mesDe(l.data) === m).length;
  /* um mês com extrato antes e depois dele foi coberto inteiro, mesmo com poucos gastos */
  const inteiro = m => nDe(m) >= 15 || (ex.includes(m) && ex.some(x => x < m) && ex.some(x => x > m));
  const ms = new Set([...D.meses.filter(temGastos).map(m => m.mes), ...D.lancamentos.map(l => mesDe(l.data)).filter(m => m < atual)]);
  return [...ms].sort().reverse().map(mes => { const r = registroDe(D, mes); return temGastos(r) ? { mes, gastos: r.gastos } : inteiro(mes) ? { mes, gastos: somaPorCategoria(D, mes) } : null; }).filter(Boolean);
}
/* o gasto típico: média dos últimos 3 meses completos ou, sem isso, o que a pessoa respondeu. null = ainda não sabemos */
export function gastoTipico(D, hoje) {
  const ms = mesesCheios(D, hoje).slice(0, 3);
  if (ms.length) {
    const g = {}; ms.forEach(m => Object.entries(m.gastos).forEach(([k, v]) => { const c = catDe(k, D.orcamento).id; g[c] = (g[c] || 0) + v / ms.length; }));
    return { de: 'meses', n: ms.length, itens: itensDe({ renda: 0, gastos: g }, D.orcamento) || [] };
  }
  const L = D.guia && itensDe(D.guia, D.orcamento);
  return L ? { de: 'respostas', n: 0, itens: L } : null;
}

/* ---------- análises ---------- */
/* 1. raio-x: quanto é essencial, quanto dá para ajustar e quanto fica */
export function raioX(itens, renda) {
  const por = g => cent(soma(itens.filter(i => i.grupo === g).map(i => i.valor))), total = cent(soma(itens.map(i => i.valor))), base = Math.max(renda || 0, total) || 1;
  const E = por('essencial'), A = por('ajustavel'), livre = cent(Math.max(0, (renda || 0) - total)), p = v => v / base * 100;
  return { total, essencial: E, ajustavel: A, livre, passa: cent(Math.max(0, total - (renda || 0))), pE: p(E), pA: p(A), pL: p(livre), maiores: [...itens].sort((a, b) => b.valor - a.valor).map(i => ({ ...i, parte: p(i.valor), ano: cent(i.valor * 12) })) };
}
/* 2. e se guardasse v por mês? Em dinheiro de hoje, com a taxa acima da inflação */
export const efeito = (v, anos, taxa = 4) => projetar(0, v, taxa, anos * 12).v;
/* 3. fôlego: por quantos meses o guardado paga a vida, do jeito de hoje e só com o essencial */
export function folego(tem, itens) { const r = raioX(itens, 0), d = v => v > 0 ? tem / v : null; return { hoje: d(r.total), essencial: d(r.essencial) }; }

/* 4. o mês ao vivo */
export function mesAoVivo(D, hoje) {
  const mes = mesDe(hoje), dia = +hoje.slice(8), [a, m] = mes.split('-').map(Number), dias = new Date(a, m, 0).getDate(), restam = dias - dia + 1, g = somaPorCategoria(D, mes), orc = comLimites(D, mes);
  const base = g.outros > 0 && !orc.some(c => c.id === 'outros') ? [...orc, OUTROS] : orc;
  const cats = base.map(c => {
    const v = g[c.id] || 0, lim = c.limite > 0 ? c.limite : null, fixa = ehFixa(D, c.id);
    return { c, gasto: v, limite: lim, fixa, estado: !lim ? '' : v > lim + .5 ? 'passou' : !fixa && v >= lim * .8 && restam > 3 ? 'perto' : '' };
  });
  const var_ = cats.filter(x => !x.fixa), fix = cats.filter(x => x.fixa), gasto = cent(soma(cats.map(x => x.gasto))), limite = cent(soma(cats.map(x => x.limite))) || null, gVar = soma(var_.map(x => x.gasto)), lVar = soma(var_.map(x => x.limite));
  /* o que as contas fixas passaram do combinado também sai do dinheiro do dia a dia */
  /* parcelas: as que ainda vão cair no mês já contam. Categoria fixa com limite só pesa no que passar dele; sem limite, as parcelas pesam inteiras */
  const pend = {}; parcelasPendentes(D, mes).forEach(x => { const id = catDe(x.p.cat, D.orcamento).id; pend[id] = (pend[id] || 0) + x.valor; });
  const semLim = new Set(fix.filter(x => !x.limite).map(x => x.c.id)), lancadas = soma(parcelasDoMes(D, mes).filter(x => x.lancada && semLim.has(catDe(x.p.cat, D.orcamento).id)).map(x => x.valor));
  const parcelas = cent(soma(var_.map(x => pend[x.c.id] || 0)) + soma(fix.map(x => x.limite ? Math.max(0, x.gasto + (pend[x.c.id] || 0) - x.limite) - Math.max(0, x.gasto - x.limite) : pend[x.c.id] || 0)) + lancadas);
  const livre = lVar > 0 ? cent(lVar - gVar - parcelas - soma(fix.map(x => Math.max(0, x.gasto - (x.limite || x.gasto))))) : null;
  /* quem começa a anotar no meio do mês já gastou antes, e o Tino não viu: o dia a dia vale só pelos dias que restavam */
  const prim = D.lancamentos.filter(l => mesDe(l.data) === mes && !(l.parc && l.parc[0] > 1)).map(l => +l.data.slice(8)).sort((a, b) => a - b)[0] ?? dia, desde = prim > 7 ? prim : 1, visto = dia - desde + 1;
  const pode = livre == null ? null : livre - (desde > 1 ? lVar * (desde - 1) / dias : 0);
  return { mes, dia, dias, restam, desde, cats, gasto, limite, livre, parcelas, porDia: pode == null ? null : Math.max(0, pode / restam), previsao: visto >= 5 && gasto > 0 ? cent(soma(fix.map(x => Math.max(x.gasto, x.limite || 0))) + gVar / visto * dias) : null, n: D.lancamentos.filter(l => mesDe(l.data) === mes).length };
}

/* hora de trazer o extrato? null = não. 'primeiro' = nunca trouxe nada; 'atrasado' = faz 30 dias ou mais. Quem anota tudo à mão não é incomodado */
export function lembreteExtrato(D, hoje) {
  if (D.exemplo || (D.extrato.depois && D.extrato.depois > hoje)) return null;
  const desde = D.lancamentos.filter(l => l.origem === 'extrato').at(-1)?.data || null, em = D.extrato.em || desde;
  if (!em) return D.lancamentos.length ? null : { tipo: 'primeiro' };
  const dias = diasEntre(em, hoje); if (dias < 30 || D.lancamentos.filter(l => l.origem === 'mao' && diasEntre(l.data, hoje) <= 30).length >= 10) return null;
  return { tipo: 'atrasado', dias, desde };
}

/* 5. cobranças que se repetem todo mês */
const NAO_ASSINATURA = new Set(['comida', 'delivery', 'transporte', 'moradia', 'contas', 'parcelas']);
const mediana = l => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function recorrentes(D, hoje) {
  const G = {};
  D.lancamentos.forEach(l => { const k = chaveDe(l.desc); if (k && !l.compra && !l.parc /* parcela acaba: não é cobrança que se repete */ && !NAO_ASSINATURA.has(catDe(l.cat, D.orcamento).id) && diasEntre(l.data, hoje) <= 370) (G[k] ||= []).push(l); });
  return Object.entries(G).map(([chave, ls]) => {
    ls.sort((a, b) => a.data.localeCompare(b.data)); const ms = new Set(ls.map(l => mesDe(l.data))).size, med = mediana(ls.map(l => l.valor)), ult = ls.at(-1);
    if (ms < 2 || ls.length / ms > 1.5 || !ls.every(l => l.valor >= med * .75 && l.valor <= med * 1.3) || diasEntre(ult.data, hoje) > 45) return null;
    const ant = ls.at(-2).valor; return { chave, desc: ult.desc, cat: ult.cat, valor: ult.valor, ano: cent(ult.valor * 12), meses: ms, subiu: ult.valor > ant * 1.03 ? ant : null };
  }).filter(Boolean).sort((a, b) => b.valor - a.valor);
}

/* 6. um mês contra o anterior, e se ficou dentro do combinado */
export function compararMeses(D, hoje) {
  const [b, a] = mesesCheios(D, hoje); if (!b) return null;
  const ids = D.orcamento.map(c => c.id), junta = g => { const r = {}; Object.entries(g).forEach(([k, v]) => { const c = catDe(k, D.orcamento).id; r[c] = (r[c] || 0) + v; }); return r; }, gb = junta(b.gastos), ga = a ? junta(a.gastos) : null;
  const difs = ga ? [...new Set([...ids, ...Object.keys(ga), ...Object.keys(gb)])].map(id => ({ c: catDe(id, D.orcamento), antes: ga[id] || 0, depois: gb[id] || 0, dif: cent((gb[id] || 0) - (ga[id] || 0)) })).filter(x => Math.abs(x.dif) >= 1).sort((x, y) => Math.abs(y.dif) - Math.abs(x.dif)) : [];
  const com = comLimites(D, b.mes).filter(c => c.limite > 0), passou = com.filter(c => (gb[c.id] || 0) > c.limite + .5).map(c => ({ c, valor: gb[c.id], mais: cent(gb[c.id] - c.limite) })).sort((x, y) => y.mais - x.mais);
  return { mes: b.mes, anterior: a?.mes || null, seguido: !!a && addMes(b.mes, -1) === a.mes, total: cent(soma(Object.values(gb))), totalAntes: ga ? cent(soma(Object.values(ga))) : null, subiu: difs.filter(x => x.dif > 0), caiu: difs.filter(x => x.dif < 0), limites: com.length, passou };
}
/* 7. quando quase tudo é essencial: as contas que mais pesam e quanto 10% a menos faria de diferença */
export const pesadas = itens => itens.filter(i => i.grupo === 'essencial').sort((a, b) => b.valor - a.valor).slice(0, 3).map(i => ({ ...i, dez: Math.max(1, Math.round(i.valor * .1)) }));
