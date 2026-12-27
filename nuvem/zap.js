/* =====================================================================
   O TINO NO WHATSAPP (API oficial da Meta, a "Cloud API").
   O bot pensa sempre do mesmo jeito (bot.js). Aqui só se traduz: a mensagem do WhatsApp vira uma igual à do Telegram,
   e a resposta do bot vira uma do WhatsApp. Por isso os dois sabem as mesmas coisas.
   O chat do WhatsApp é 'w' + o número ('w5511999999999'); o do Telegram é um número.

   Regra da Meta: até 24 horas depois da última mensagem da pessoa, a resposta é livre. Depois disso só vai um modelo
   aprovado (ZAP_MODELO, com o nome e o recado). Cada mensagem entregue é cobrada (nuvem/WHATSAPP.md).
   Variáveis: ZAP_TOKEN, ZAP_ID (id do número), ZAP_APP (chave secreta do app, confere a assinatura), ZAP_CONFERE (senha do endereço), ZAP_MODELO.
   Guarda: zw:<chat> (janela aberta, some em 24 h), zm:<mensagem> (já tratada, some em 7 dias), zp:<chat> (a mensagem que espera o "Pode usar", some em 1 h).
   ===================================================================== */
const API = 'https://graph.facebook.com/v27.0';
export const ehZap = chat => typeof chat === 'string' && chat[0] === 'w';
export const zapLigado = env => !!(env.ZAP_TOKEN && env.ZAP_ID && env.ZAP_APP);
const cabe = (t, n) => t.length <= n ? t : t.slice(0, n - 1).trimEnd() + '…';

async function graph(env, caminho, corpo) {
  const r = await fetch(caminho.startsWith('https://') ? caminho : `${API}/${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + env.ZAP_TOKEN, ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`WhatsApp ${j.error?.code || r.status}: ${j.error?.message || 'sem resposta'}`);
  return j;
}

/* ---------- o endereço que a Meta chama ---------- */
/* a Meta confere que o endereço é nosso */
export function conferirEndereco(u, env) {
  const q = u.searchParams;
  return q.get('hub.mode') === 'subscribe' && env.ZAP_CONFERE && q.get('hub.verify_token') === env.ZAP_CONFERE ? new Response(q.get('hub.challenge') || '', { headers: { 'Content-Type': 'text/plain' } }) : new Response('não', { status: 403 });
}
/* só a Meta sabe assinar com a chave do app. crypto.subtle.verify compara sem dar pista pelo tempo */
export async function assinaturaOk(cru, cab, chave) {
  const h = /^sha256=([a-f0-9]{64})$/.exec(cab || ''); if (!h || !chave) return false;
  const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(chave), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', k, Uint8Array.from(h[1].match(/../g), x => parseInt(x, 16)), e.encode(cru));
}
/* uma mensagem do WhatsApp com a cara de uma do Telegram. null = tipo que o bot não usa (figurinha, vídeo, localização) */
export function traduzir(m) {
  const n = String(m?.from || '').replace(/\D/g, ''); if (!n) return null;
  const chat = { id: 'w' + n, type: 'private' }, base = { chat, message_id: m.id };
  if (m.type === 'text') return { message: { ...base, text: String(m.text?.body || '').replace(/^\s*ligar (?:o )?meu tino:?\s+([\w-]{16,40})\s*$/i, '/start $1') } };
  if (m.type === 'button') return { message: { ...base, text: String(m.button?.text || '') } };
  if (m.type === 'audio' && m.audio?.id) return { message: { ...base, voice: { file_id: 'w:' + m.audio.id } } };
  if (m.type === 'image' && m.image?.id) return { message: { ...base, photo: [{ file_id: 'w:' + m.image.id, width: 1, height: 1 }], caption: m.image.caption || '' } };
  if (m.type === 'document' && m.document?.id && /^(application\/pdf|image\/(jpeg|png|webp))$/.test(m.document.mime_type || '')) return { message: { ...base, document: { file_id: 'w:' + m.document.id, mime_type: m.document.mime_type }, caption: m.document.caption || '' } };
  const r = m.type === 'interactive' && (m.interactive?.button_reply || m.interactive?.list_reply); if (!r?.id) return null;
  if (r.id.startsWith('diz:')) return { message: { ...base, text: r.id.slice(4) } };
  return { callback_query: { id: 'w', data: r.id, message: { ...base, text: '' } } };
}
/* o pedido inteiro da Meta. tratar(env, update) é o do bot */
export async function receberZap(env, corpo, tratar) {
  for (const e of corpo?.entry || []) for (const c of e.changes || []) {
    const v = c.value; if (c.field !== 'messages' || String(v?.metadata?.phone_number_id) !== String(env.ZAP_ID)) continue;
    for (const s of v.statuses || []) if (s.status === 'failed') console.log('WhatsApp não entregou', s.errors?.[0]?.code, s.errors?.[0]?.title);
    for (const m of v.messages || []) {
      /* a Meta repete a entrega quando acha que falhou: cada mensagem vale uma vez */
      if (!m.id || await env.KV.get('zm:' + m.id)) continue; await env.KV.put('zm:' + m.id, '1', { expirationTtl: 7 * 86400 });
      const upd = traduzir(m), n = String(m.from || '').replace(/\D/g, ''); if (!n) { console.log('WhatsApp: mensagem sem número'); continue; }
      const chat = 'w' + n; await env.KV.put('zw:' + chat, '1', { expirationTtl: 86400 - 300 });
      try {
        if (!upd) { await zap(env, 'sendMessage', { chat_id: chat, text: 'Esse tipo de mensagem eu não entendo. Mande escrito, em áudio ou a foto da notinha.' }); continue; }
        graph(env, `${env.ZAP_ID}/messages`, { messaging_product: 'whatsapp', status: 'read', message_id: m.id, typing_indicator: { type: 'text' } }).catch(() => {});   /* visto azul e "digitando" */
        if (upd.callback_query && /^(ia|foto|papo):/.test(upd.callback_query.data)) { const p = await env.KV.get('zp:' + chat); if (p) { upd.callback_query.message.reply_to_message = JSON.parse(p); await env.KV.delete('zp:' + chat); } }
        await tratar({ ...env, zapMsg: upd.message || null }, upd);
      } catch (x) { console.log('erro no WhatsApp', x?.message); }
    }
  }
}

/* ---------- mandar ---------- */
/* o recado do modelo vai numa linha só */
export const numaLinha = t => t.split('\n').map(l => l.replace(/^[•\s]+/, '').trim()).filter(Boolean).map(l => /[.!?:…]$/.test(l) ? l : l + '.').join(' ').replace(/\s{2,}/g, ' ');
export function montar(p) {
  const texto = cabe(String(p.text || ''), 4096), b = (p.reply_markup?.inline_keyboard?.flat() || []).filter(x => x.callback_data), base = { messaging_product: 'whatsapp', recipient_type: 'individual', to: p.chat_id.slice(1) };
  const curto = t => { const [a, ...d] = t.replace(/^Salvar: /, '').split(', '); return { title: cabe(a.charAt(0).toUpperCase() + a.slice(1), 24), ...(d.length ? { description: cabe(d.join(', '), 72) } : {}) }; };
  const lista = (rot, linhas) => ({ ...base, type: 'interactive', interactive: { type: 'list', body: { text: texto }, action: { button: rot, sections: [{ title: 'Escolha', rows: linhas }] } } });
  if (b.length && b.length <= 3 && texto.length <= 1024 && b.every(x => x.text.length <= 20)) return { ...base, type: 'interactive', interactive: { type: 'button', body: { text: texto }, action: { buttons: b.map(x => ({ type: 'reply', reply: { id: x.callback_data, title: x.text } })) } } };
  if (b.length) return lista(b.length > 1 ? 'Escolher' : cabe(b[0].text, 20), b.slice(0, 10).map(x => ({ id: x.callback_data, ...curto(x.text) })));
  /* no WhatsApp não há botões fixos embaixo: viram um menu, só quando o bot mostra o que sabe fazer */
  if (p.menu) return lista('Ver perguntas', p.menu.map(([title, pedido, description]) => ({ id: 'diz:' + pedido, title, ...(description ? { description } : {}) })));
  return { ...base, type: 'text', text: { body: texto, preview_url: false } };
}
/* os mesmos pedidos que o bot faz ao Telegram */
export async function zap(env, metodo, p) {
  if (!zapLigado(env)) throw new Error('WhatsApp desligado');
  if (metodo === 'editMessageText') p = { ...p, text: String(p.text).split('\n\n').pop() };   /* não dá para mudar a mensagem que já foi: manda só a novidade */
  else if (metodo !== 'sendMessage') return null;
  if (p.reply_parameters && env.zapMsg) await env.KV.put('zp:' + p.chat_id, JSON.stringify(env.zapMsg), { expirationTtl: 3600 });
  if (await env.KV.get('zw:' + p.chat_id)) return graph(env, `${env.ZAP_ID}/messages`, montar(p));
  /* fora das 24 horas: só o modelo aprovado, e só o que vale a pena (avisinho silencioso fica para o app) */
  if (p.disable_notification || p.gratis || !env.ZAP_MODELO) return null;
  return graph(env, `${env.ZAP_ID}/messages`, { messaging_product: 'whatsapp', recipient_type: 'individual', to: p.chat_id.slice(1), type: 'template', template: { name: env.ZAP_MODELO, language: { code: 'pt_BR' }, components: [{ type: 'body', parameters: [{ type: 'text', text: cabe(p.nome || 'tudo bem', 40) }, { type: 'text', text: cabe(numaLinha(p.text), 800) }] }] } });
}
/* o áudio ou a foto que a pessoa mandou: o link dura 5 minutos e só abre com a chave */
export async function baixarZap(env, id, max) {
  const a = await graph(env, id.replace(/^w:/, '')); if (a.file_size > max) return { grande: true };
  const r = await fetch(a.url, { headers: { Authorization: 'Bearer ' + env.ZAP_TOKEN } }); if (!r.ok) throw new Error('arquivo ' + r.status);
  return { dados: await r.arrayBuffer(), tipo: String(a.mime_type || '').split(';')[0] };
}
