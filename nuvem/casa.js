/* A FILA DE AVISOS: Tino a dois, amigos e desafio (os dois últimos no fim do arquivo).
   A casa vai trancada para a nuvem, então o bot não sabe o que mudou: quem mexeu conta só o TIPO da novidade ("recado", "item na lista"),
   o nome de quem fez e um código sem significado (ref), para poder voltar atrás. Nunca o texto do recado, o item nem o valor.
     cs:<casa>:<pessoa>  { bot, quer }     quem quer receber, e em qual conta do bot
     np:<conta do bot>   { L, tent }       o que está esperando para ser contado
     nq:<conta do bot>   ['passou']        o que a pessoa não quer saber de amigos e do desafio
     pd:<conta do bot>   o dia             já contou hoje que alguém passou (só um por dia)
   WhatsApp: dentro das 24 horas da última mensagem da pessoa vai na hora; fora disso cada mensagem é cobrada, então espera a das 9h. */
export const TIPOS_CASA = ['recado', 'lista', 'compra', 'sonho', 'conta', 'acerto'];
/* o que a pessoa liga e desliga nos ajustes. "contas" cobre a conta paga e o acerto */
export const GRUPOS_CASA = { recado: ['recado'], lista: ['lista', 'compra'], sonho: ['sonho'], contas: ['conta', 'acerto'] };
const TODOS = Object.keys(GRUPOS_CASA), MIN = 60e3, PESSOA = /^p[a-f0-9]{16}$/, REF = /^[\w.-]{1,120}$/;
const SITE = 'https://meutino.pages.dev/#dois', RAIZ = 'https://meutino.pages.dev/';
/* de amigos e do desafio */
export const TIPOS_AMIGOS = ['reacao', 'passou', 'campeao'];
/* quanto cada aviso espera antes de perder a graça */
const DURA = { reacao: 7 * 864e5, passou: 864e5, campeao: 5 * 864e5 }, vale = (x, agora) => agora - x.em < (DURA[x.tipo] || 2 * 864e5);
/* estes não valem uma mensagem cobrada só para eles: fora das 24 horas do WhatsApp, vão de carona na próxima */
const LEVES = new Set(['reacao', 'passou']), diaBR = t => new Date(t - 3 * 3600e3).toISOString().slice(0, 10);
const contouPassou = (env, bot, L, agora) => L.some(x => x.tipo === 'passou') ? env.KV.put('pd:' + bot, diaBR(agora), { expirationTtl: 2 * 86400 }) : null;
const ler = async (env, k) => { const v = await env.KV.get(k); return v ? JSON.parse(v) : null; };
const gravar = (env, k, v) => env.KV.put(k, JSON.stringify(v), { expirationTtl: 400 * 86400 });
const membros = async (env, casa) => { const L = []; for (const { name } of (await env.KV.list({ prefix: `cs:${casa}:` })).keys) { const m = await ler(env, name); if (m) L.push({ p: name.split(':')[2], ...m }); } return L; };
const guardarFila = (env, bot, f) => f.L.length ? gravar(env, 'np:' + bot, f) : env.KV.delete('np:' + bot);

/* casa = a conta do cofre da casa, já conferida pela chave dela. ajuda = { idDaChave, limpar, dizer, ehZap, temPlano, hora } */
export async function doCasa(env, casa, rota, corpo, ajuda) {
  const p = String(corpo.p || ''); if (!PESSOA.test(p)) return [{ erro: 'Pedido inválido.' }, 400];
  if (!await env.KV.get('v:' + casa)) return [{ erro: 'Essa casa não existe mais.' }, 404];
  const k = `cs:${casa}:${p}`;
  if (rota === 'casa-sair') { await env.KV.delete(k); return [{ ok: true }]; }
  if (rota === 'casa-ligar') {
    const bot = await ajuda.idDaChave(String(corpo.bot || '')); if (!bot) return [{ erro: 'Chave do bot inválida.' }, 400];
    const antes = await ler(env, k); if (!antes && (await membros(env, casa)).length >= 12) return [{ erro: 'Essa casa está cheia.' }, 409];
    /* sem "quer", é outro aparelho da mesma pessoa: vale o que ela já escolheu */
    const quer = Array.isArray(corpo.quer) ? TODOS.filter(q => corpo.quer.includes(q)) : antes?.quer || TODOS;
    await gravar(env, k, { bot, quer }); return [{ ok: true, quer }];
  }
  /* tem alguém para avisar? O app pergunta antes de mandar o nome de quem mexeu */
  if (rota === 'casa-tem') return [{ tem: (await membros(env, casa)).some(m => m.p !== p) }];
  if (rota === 'casa-novidade') {
    const nome = ajuda.limpar(corpo.nome) || 'Alguém', agora = Date.now(), N = (Array.isArray(corpo.L) ? corpo.L : []).slice(0, 60).filter(n => n && REF.test(n.ref) && (n.tira || TIPOS_CASA.includes(n.tipo)));
    if (!N.length) return [{ ok: true }];
    const eu = (await membros(env, casa)).find(m => m.p === p)?.bot;
    for (const m of await membros(env, casa)) {
      if (m.p === p || m.bot === eu) continue;   /* quem fez não recebe o próprio aviso */
      const f = (await ler(env, 'np:' + m.bot)) || { L: [] }, cabe = new Set(m.quer.flatMap(q => GRUPOS_CASA[q]));
      for (const n of N) { const ref = `${p}.${n.ref}`; f.L = f.L.filter(x => x.ref !== ref); if (!n.tira && cabe.has(n.tipo)) f.L.push({ ref, tipo: n.tipo, nome, em: agora }); }
      f.L = f.L.slice(-80); f.tent = 0; await guardarFila(env, m.bot, f);
      await entregar(env, m.bot, ajuda, agora).catch(e => console.log('casa', e?.message));
    }
    return [{ ok: true }];
  }
  return [{ erro: 'Não conheço esse pedido.' }, 404];
}
/* a casa acabou: ninguém mais recebe aviso dela */
export async function apagarCasa(env, casa) { for (const { name } of (await env.KV.list({ prefix: `cs:${casa}:` })).keys) await env.KV.delete(name); }

export function textoCasa(L, link = true) {
  const quem = new Map(); for (const x of L) { const q = quem.get(x.nome) || {}; q[x.tipo] = (q[x.tipo] || 0) + 1; quem.set(x.nome, q); }
  const linhas = [];
  for (const [nome, q] of quem) {
    if (q.recado) linhas.push(`${nome} deixou um recado.`);
    if (q.lista) linhas.push(`${nome} pôs ${q.lista === 1 ? '1 item' : `${q.lista} itens`} na lista de compras.`);
    if (q.compra) linhas.push(`${nome} fez as compras.`);
    if (q.sonho) linhas.push(`${nome} guardou mais um pouco para o sonho de vocês.`);
    if (q.conta) linhas.push(`${nome} pagou ${q.conta === 1 ? 'uma conta' : `${q.conta} contas`} da casa.`);
    if (q.acerto) linhas.push(`${nome} marcou que o acerto do mês foi feito.`);
  }
  const so = t => L.every(x => t.includes(x.tipo)), aba = so(['lista', 'compra']) ? '/lista' : so(['conta', 'acerto']) ? '/contas' : '';
  return `Tino a dois: ${linhas.join('\n')}${link ? `\n${SITE}${aba}` : ''}`;
}
/* a lista espera a pessoa terminar: 10 minutos sem item novo, ou meia hora no total */
const pronta = (L, agora) => { const T = L.filter(x => x.tipo === 'lista').map(x => x.em); return !T.length || agora - Math.max(...T) >= 10 * MIN || agora - Math.min(...T) >= 30 * MIN; };
export async function entregar(env, bot, a, agora = Date.now()) {
  const f = await ler(env, 'np:' + bot); if (!f) return false;
  f.L = f.L.filter(x => vale(x, agora));
  const c = await ler(env, 'c:' + bot);
  if (!f.L.length || !c?.chat || c.avisos === false || !await a.temPlano(env, bot)) { await env.KV.delete('np:' + bot); return false; }
  const h = a.hora(agora); if (h < 9 || h >= 22) return false;                              /* de noite, espera a manhã */
  if (a.ehZap(c.chat) && !await env.KV.get('zw:' + c.chat)) return false;                   /* espera a mensagem das 9h */
  const ja = pronta(f.L, agora) ? f.L : f.L.filter(x => x.tipo !== 'lista'); if (!ja.length) return false;
  /* sai da fila antes de mandar: se der errado, volta. Assim nunca chega duas vezes */
  await guardarFila(env, bot, { L: f.L.filter(x => !ja.includes(x)), tent: 0 });
  try { await a.dizer(env, c.chat, textoFila(ja), { gratis: true }); await contouPassou(env, bot, ja, agora); return true; }
  catch (e) {
    const t = (f.tent || 0) + 1, n = (await ler(env, 'np:' + bot)) || { L: [] };
    if (t < 3) await guardarFila(env, bot, { L: [...ja, ...n.L], tent: t });
    throw e;
  }
}
/* de 5 em 5 minutos: o que estava esperando */
export async function entregarTodas(env, a, agora = Date.now()) {
  let cursor; do { const r = await env.KV.list({ prefix: 'np:', cursor }); for (const { name } of r.keys) await entregar(env, name.slice(3), a, agora).catch(e => console.log('casa', e?.message)); cursor = r.list_complete ? null : r.cursor; } while (cursor);
}
/* a das 9h leva o que ficou da noite e, no WhatsApp, o que não podia sair antes. Só sai da fila depois de mandar (feito) */
export async function casaDaManha(env, bot, agora = Date.now()) {
  const f = await ler(env, 'np:' + bot), L = (f?.L || []).filter(x => vale(x, agora)); if (!L.length) return null;
  const refs = new Set(L.map(x => x.ref + x.em));
  return { texto: textoFila(L), leve: L.every(x => LEVES.has(x.tipo)), feito: async () => { await contouPassou(env, bot, L, agora); const n = await ler(env, 'np:' + bot); if (n) await guardarFila(env, bot, { ...n, L: n.L.filter(x => !refs.has(x.ref + x.em)) }); } };
}
/* as contas da casa que esta pessoa cuida: só os dias, sem nome nem valor */
export function contasDaCasa(dias, hoje, amanha) {
  const n = d => (dias || []).filter(x => x === d).length, f = (q, quando) => q && `${q === 1 ? 'Uma conta da casa que você cuida vence' : `${q} contas da casa que você cuida vencem`} ${quando}.`;
  return [f(n(hoje), 'hoje'), amanha && f(n(amanha), 'amanhã')].filter(Boolean).join('\n') || null;
}

/* ---------- amigos e desafio ----------
   Só quem fez e o tipo: nem a conquista, nem a nota. x = { ref, tipo, nome, grupo?, mes?, eu? } */
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function textoFila(L) {
  const casa = L.filter(x => TIPOS_CASA.includes(x.tipo)), am = L.filter(x => x.tipo === 'reacao'), ds = L.filter(x => x.tipo === 'passou' || x.tipo === 'campeao');
  if (casa.length === L.length) return textoCasa(L);
  const reacoes = new Map(); for (const x of am) reacoes.set(x.nome, (reacoes.get(x.nome) || 0) + 1);
  const linhas = [casa.length ? textoCasa(casa, false) : null,
    ...ds.filter(x => x.tipo === 'campeao').map(x => { const q = `o desafio ${x.grupo} em ${MESES[+x.mes.slice(5) - 1]}`; return x.eu ? `Você ganhou ${q}!` : `${x.nome} ganhou ${q}.`; }),
    ...ds.filter(x => x.tipo === 'passou').map(x => `${x.nome} passou você no desafio ${x.grupo}.`),
    ...[...reacoes].map(([nome, n]) => `${nome} reagiu a ${n === 1 ? 'uma conquista sua' : `${n} conquistas suas`}.`)].filter(Boolean);
  return `${linhas.join('\n')}\n${RAIZ}${casa.length || (am.length && ds.length) ? '' : ds.length ? '#racha/desafio' : '#perfil/amigos'}`;
}
/* põe na fila e, se der, já entrega. sozinho = false: só deixa na fila (a mensagem das 9h leva) */
export async function avisar(env, bot, x, a, sozinho = true, agora = Date.now()) {
  if (!bot || !TIPOS_AMIGOS.includes(x.tipo) || ((await ler(env, 'nq:' + bot)) || []).includes(x.tipo)) return;
  if (x.tipo === 'passou' && await env.KV.get('pd:' + bot) === diaBR(agora)) return;
  const f = (await ler(env, 'np:' + bot)) || { L: [] };
  f.L = [...f.L.filter(y => y.ref !== x.ref && !(x.tipo === 'passou' && y.tipo === 'passou')), { ...x, em: agora }].slice(-80); f.tent = 0;
  await guardarFila(env, bot, f); if (sozinho) await entregar(env, bot, a, agora).catch(e => console.log('aviso', e?.message));
}
/* a reação foi tirada, ou a pessoa abriu o placar e já viu: não conta mais */
export async function esquecer(env, bot, quais) {
  const f = bot && await ler(env, 'np:' + bot); if (!f) return;
  const L = f.L.filter(x => !quais(x)); if (L.length !== f.L.length) await guardarFila(env, bot, { ...f, L });
}
export async function escolhas(env, bot, nao) {
  if (Array.isArray(nao)) { const L = TIPOS_AMIGOS.filter(t => nao.includes(t)); if (L.length) await env.KV.put('nq:' + bot, JSON.stringify(L)); else await env.KV.delete('nq:' + bot); await esquecer(env, bot, x => L.includes(x.tipo)); return L; }
  return (await ler(env, 'nq:' + bot)) || [];
}
