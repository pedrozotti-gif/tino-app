/* ---------- perfil e amigos ----------
   A pessoa só vê o perfil de quem aceitou. Não há lista pública nem busca aberta: só pelo link ou pelo @ exato.
   Antes de aceitar aparecem só o nome e o @ (nunca foto, frase, pontos ou conquistas).
   Aqui não passa nenhum valor em reais: as conquistas vêm de uma lista fechada, com um número (dias ou %) e mais nada.
   Guarda (tudo some sozinho depois de meses sem uso):
     pf:<id>          o perfil, com o código do link (cod)
     pa:<arroba>      de quem é o @        pc:<cod>  de quem é o link
     am:<id>:<amigo>  amizade (uma de cada lado)
     pe:<para>:<de>   pedido esperando     pb:<id>:<outro>  bloqueado
     rc:<para>:<de>:<conquista>  a reação, uma por pessoa em cada conquista
     ab:<id> <bot>    a conta do bot da mesma pessoa, para o pedido chegar no chat; bp:<bot> <id> é o caminho de volta (os botões)
     rn:<para>:<de>:<conquista>  já avisou dessa reação (some em 7 dias: tirar e pôr de novo não avisa outra vez)
     pn:<para>:<de>   já avisou desse pedido (some em 7 dias: pedir de novo não vira spam) */
export const MAX_AMIGOS = 100, MAX_PEDIDOS = 50, MAX_FOTO = 40_000;
const TTL = 400 * 86400, TTL_PEDIDO = 60 * 86400, TTL_REACAO = 45 * 86400;
export const ARROBA_OK = /^[a-z0-9][a-z0-9_.]{2,18}[a-z0-9]$/;
const RESERVADOS = new Set(['tino', 'meutino', 'suporte', 'admin', 'ajuda', 'oficial', 'tino.oficial', 'tino_oficial', 'equipe']);
const COD_OK = /^[a-z2-9]{10}$/, SLUG = /^[a-z0-9-]{1,20}$/, DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, MES = /^\d{4}-(0[1-9]|1[0-2])$/;
/* tipo da conquista -> o maior número que ela pode ter */
export const CONQUISTAS = { fogo: 3650, nota: 1000, meta: 100, sonho: 100 };
export const REACOES = new Set(['boa', 'bora', 'orgulho']);
const texto = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>"`\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const inteiro = (v, max) => Number.isInteger(+v) && +v >= 0 && +v <= max ? +v : 0;
const slug = (v, padrao) => typeof v === 'string' && SLUG.test(v) ? v : padrao;
export const limparArroba = s => String(s ?? '').trim().toLowerCase().replace(/^@/, '');
export const fotoOk = f => typeof f === 'string' && f.length <= MAX_FOTO && /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(f);
export function limparPerfil(p) {
  p = p && typeof p === 'object' ? p : {};
  const pt = p.pontos && typeof p.pontos === 'object' ? p.pontos : {};
  return {
    nome: texto(p.nome, 30), frase: texto(p.frase, 80), foto: fotoOk(p.foto) ? p.foto : '',
    capa: slug(p.capa, 'roxo'), moldura: slug(p.moldura, 'nenhuma'), avatar: slug(p.avatar, 'roxo'),
    pontos: { ...(pt.fogo != null ? { fogo: inteiro(pt.fogo, 3650), nivel: slug(pt.nivel, 'apagado') } : {}), ...(pt.nota != null && MES.test(pt.mes) ? { nota: inteiro(pt.nota, 1000), faixa: slug(pt.faixa, 'comecando'), mes: pt.mes } : {}) },
    selos: (Array.isArray(p.selos) ? p.selos : []).filter(s => typeof s === 'string' && SLUG.test(s)).slice(0, 30),
    conquistas: (Array.isArray(p.conquistas) ? p.conquistas : []).filter(c => c && Object.hasOwn(CONQUISTAS, c.t) && DIA.test(c.dia) && Number.isInteger(c.n) && c.n > 0 && c.n <= CONQUISTAS[c.t])
      .slice(0, 12).map(c => ({ id: `${c.t}-${c.n}-${c.dia}`, t: c.t, n: c.n, dia: c.dia })),
  };
}
const codigo = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b & 31]).join('');

/* idBot: a conta do bot de quem está pedindo (null = não falou do bot, '' = está sem bot). avisar(bot, tipo, quem) manda a mensagem no chat */
export async function doAmigos(rota, id, corpo, env, json, { idBot = null, avisar = async () => {} } = {}) {
  const ler = async k => { const v = await env.KV.get(k); return v ? JSON.parse(v) : null; };
  const gravar = (k, v, t = TTL) => env.KV.put(k, JSON.stringify(v), { expirationTtl: t });
  const apagar = k => env.KV.delete(k);
  const lista = async (pre, max) => { const L = []; let cursor; do { const r = await env.KV.list({ prefix: pre, cursor }); L.push(...r.keys.map(k => k.name.slice(pre.length))); cursor = r.list_complete ? null : r.cursor; } while (cursor && L.length < max); return L.slice(0, max); };
  const cartao = p => ({ cod: p.cod, nome: p.nome, arroba: p.arroba });   /* o que aparece antes de aceitar */
  const eu = await ler('pf:' + id);
  const inteiroDe = async (outro, p) => {
    const re = (await lista(`rc:${outro}:${id}:`, 30));
    const { em, arroba, cod, nome, frase, foto, capa, moldura, avatar, pontos, selos, conquistas } = p; return { cod, nome, arroba, frase, foto, capa, moldura, avatar, pontos, selos, conquistas, em, reagi: re };
  };
  const tudo = async () => {
    const ams = await lista(`am:${id}:`, MAX_AMIGOS), peds = await lista(`pe:${id}:`, MAX_PEDIDOS);
    const amigos = (await Promise.all(ams.map(async a => { const p = await ler('pf:' + a); return p ? inteiroDe(a, p) : null; }))).filter(Boolean);
    const pedidos = (await Promise.all(peds.map(async a => { const p = await ler('pf:' + a); return p ? cartao(p) : null; }))).filter(Boolean);
    const recebi = (await Promise.all((await lista(`rc:${id}:`, 60)).map(async k => { const v = await ler(`rc:${id}:${k}`), i = k.indexOf(':'), p = v && await ler('pf:' + k.slice(0, i)); return p ? { de: p.nome, cod: p.cod, conquista: k.slice(i + 1), tipo: v.tipo, em: v.em } : null; }))).filter(Boolean).sort((a, b) => b.em - a.em);
    return { eu: { cod: eu.cod, arroba: eu.arroba }, amigos, pedidos, recebi };
  };
  if (rota === 'salvar') {
    const p = limparPerfil(corpo.perfil), arroba = limparArroba(corpo.perfil?.arroba);
    if (!p.nome) return json({ erro: 'Escreva o seu nome ou apelido.', campo: 'nome' }, 400);
    if (!ARROBA_OK.test(arroba) || RESERVADOS.has(arroba)) return json({ erro: 'Escolha um @ de 4 a 20 letras ou números, sem espaço nem acento.', campo: 'arroba' }, 400);
    const dono = await env.KV.get('pa:' + arroba); if (dono && dono !== id) return json({ erro: 'Esse @ já é de outra pessoa. Tente outro.', campo: 'arroba' }, 409);
    let cod = eu?.cod; if (!cod) { cod = codigo(); for (let i = 0; i < 3 && await env.KV.get('pc:' + cod); i++) cod = codigo(); }
    if (eu?.arroba && eu.arroba !== arroba) await apagar('pa:' + eu.arroba);
    await env.KV.put('pa:' + arroba, id, { expirationTtl: TTL }); await env.KV.put('pc:' + cod, id, { expirationTtl: TTL });
    await gravar('pf:' + id, { ...p, arroba, cod, em: Date.now() });
    if (idBot !== null) { const antes = await env.KV.get('ab:' + id); if (antes && antes !== idBot) { await apagar('ab:' + id); await apagar('bp:' + antes); }
      if (idBot) { await env.KV.put('ab:' + id, idBot, { expirationTtl: TTL }); await env.KV.put('bp:' + idBot, id, { expirationTtl: TTL }); } }
    return json({ cod, arroba });
  }
  if (!eu) return json({ erro: 'Crie o seu perfil primeiro.', semPerfil: true }, 404);
  if (rota === 'lista') return json(await tudo());
  if (rota === 'apagar') {
    for (const a of await lista(`am:${id}:`, 1000)) { await apagar(`am:${id}:${a}`); await apagar(`am:${a}:${id}`); for (const r of await lista(`rc:${a}:${id}:`, 100)) await apagar(`rc:${a}:${id}:${r}`); }
    for (const pre of [`pe:${id}:`, `pb:${id}:`, `rc:${id}:`]) for (const k of await lista(pre, 1000)) await apagar(pre + k);
    const bt = await env.KV.get('ab:' + id); if (bt) { await apagar('ab:' + id); await apagar('bp:' + bt); }
    await apagar('pa:' + eu.arroba); await apagar('pc:' + eu.cod); await apagar('pf:' + id);
    return json({ ok: true });
  }
  if (rota === 'trocarlink') {
    await apagar('pc:' + eu.cod); const cod = codigo(); await env.KV.put('pc:' + cod, id, { expirationTtl: TTL }); await gravar('pf:' + id, { ...eu, cod }); return json({ cod });
  }
  /* daqui para baixo, tudo é sobre outra pessoa: pelo código do link ou pelo @ exato */
  const c = String(corpo.cod || '').toLowerCase(), a = limparArroba(corpo.arroba);
  const outro = COD_OK.test(c) ? await env.KV.get('pc:' + c) : ARROBA_OK.test(a) ? await env.KV.get('pa:' + a) : null, dele = outro && await ler('pf:' + outro);
  /* quem bloqueou parece não existir */
  if (!dele || await env.KV.get(`pb:${outro}:${id}`)) return json({ erro: 'Não achei ninguém com esse link ou @. Confira com a pessoa.' }, 404);
  if (outro === id) return json({ erro: 'Esse é o seu próprio perfil. Mande o link para um amigo.' }, 400);
  const amigo = await env.KV.get(`am:${id}:${outro}`);
  const juntar = async () => { const v = { desde: Date.now() }; await gravar(`am:${id}:${outro}`, v); await gravar(`am:${outro}:${id}`, v); await apagar(`pe:${id}:${outro}`); await apagar(`pe:${outro}:${id}`); };
  /* o aviso no chat nunca derruba o pedido: se falhar, a pessoa vê no app */
  const contar = async (tipo, q) => { const bt = await env.KV.get('ab:' + outro); if (bt) await avisar(bt, tipo, cartao(eu), q).catch(e => console.log('aviso de amigo', e?.message)); };
  const cheio = async x => (await lista(`am:${x}:`, MAX_AMIGOS + 1)).length >= MAX_AMIGOS;
  if (rota === 'ver') return json({ ...cartao(dele), amigo: !!amigo, pedi: !!await env.KV.get(`pe:${outro}:${id}`), pediu: !!await env.KV.get(`pe:${id}:${outro}`) });
  if (rota === 'pedir') {
    if (amigo) return json({ amigo: true });
    if (await cheio(id) || await cheio(outro)) return json({ erro: `Já chegou no limite de ${MAX_AMIGOS} amigos.` }, 409);
    await apagar(`pb:${id}:${outro}`);
    if (await env.KV.get(`pe:${id}:${outro}`)) { await juntar(); await contar('aceitou'); return json({ amigo: true }); }   /* os dois pediram */
    if ((await lista(`pe:${outro}:`, MAX_PEDIDOS + 1)).length >= MAX_PEDIDOS) return json({ erro: 'Essa pessoa está com muitos pedidos esperando. Tente outro dia.' }, 409);
    await gravar(`pe:${outro}:${id}`, { em: Date.now() }, TTL_PEDIDO);
    if (!await env.KV.get(`pn:${outro}:${id}`)) { await gravar(`pn:${outro}:${id}`, 1, 7 * 86400); await contar('pedido'); }
    return json({ pedi: true });
  }
  if (rota === 'aceitar') {
    if (amigo) return json({ amigo: true });
    if (!await env.KV.get(`pe:${id}:${outro}`)) return json({ erro: 'Esse pedido não existe mais.' }, 404);
    if (await cheio(id) || await cheio(outro)) return json({ erro: `Já chegou no limite de ${MAX_AMIGOS} amigos.` }, 409);
    await juntar(); await contar('aceitou'); return json({ amigo: true, nome: dele.nome });
  }
  if (rota === 'recusar' || rota === 'tirar' || rota === 'bloquear') {
    for (const k of [`pe:${id}:${outro}`, `pe:${outro}:${id}`, `am:${id}:${outro}`, `am:${outro}:${id}`]) await apagar(k);
    for (const [x, y] of [[id, outro], [outro, id]]) for (const r of await lista(`rc:${x}:${y}:`, 100)) await apagar(`rc:${x}:${y}:${r}`);
    if (rota === 'bloquear') await gravar(`pb:${id}:${outro}`, { em: Date.now() });
    return json({ ok: true });
  }
  if (rota === 'reagir') {
    if (!amigo) return json({ erro: 'Vocês ainda não são amigos no Tino.' }, 403);
    const q = String(corpo.conquista || ''); if (!dele.conquistas.some(x => x.id === q)) return json({ erro: 'Essa conquista não aparece mais.' }, 404);
    const k = `rc:${outro}:${id}:${q}`; if (!corpo.tipo) { await apagar(k); await contar('desreagiu', q); return json({ ok: true }); }
    if (!REACOES.has(corpo.tipo)) return json({ erro: 'Não conheço essa reação.' }, 400);
    await gravar(k, { tipo: corpo.tipo, em: Date.now() }, TTL_REACAO);
    const rn = `rn:${outro}:${id}:${q}`; if (!await env.KV.get(rn)) { await gravar(rn, 1, 7 * 86400); await contar('reagiu', q); }
    return json({ ok: true });
  }
  return json({ erro: 'Não conheço esse pedido.' }, 404);
}
