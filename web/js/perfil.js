/* O perfil: foto (ou um Tino colorido), capa, moldura, @, frase, selos e conquistas. Só contas e desenho, sem tela
   (testado em testes/perfil.test.mjs). Nada daqui tem valor em reais: só dias, pontos e o que a pessoa conquistou. */
import { mesDe, addMes } from './calculos.js';
import { diaMais, guardadoMes } from './dia.js';
import { metaGuardar } from './gastos.js';
import { ofensiva, notaDoMes, MARCOS, NIVEIS, nivelFogo, faixaNota } from './ofensiva.js';
import { PALETA } from './fogo.js';
import { tinoSozinho, CORES } from './casinha.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const AVATARES = [['roxo', 'Roxo'], ['rosa', 'Rosa'], ['ambar', 'Amarelo'], ['menta', 'Verde'], ['azul', 'Azul'], ['coral', 'Coral']];
export const CAPAS = [['roxo', 'Tino'], ['noite', 'Noite'], ['mar', 'Mar'], ['sol', 'Pôr do sol'], ['mata', 'Mata'], ['doce', 'Algodão-doce'], ['grafite', 'Grafite'], ['festa', 'Festa']];
/* as molduras abrem com o recorde da ofensiva: quem chegou lá uma vez não perde */
export const MOLDURAS = [{ id: 'nenhuma', nome: 'Sem moldura', de: 0 }, ...NIVEIS.filter(n => n.de >= 3).map(n => ({ id: n.id, nome: n.nome, de: n.de }))];
export const ARROBA_OK = /^[a-z0-9][a-z0-9_.]{2,18}[a-z0-9]$/;
export const COD_OK = /^[a-z2-9]{10}$/;
export const MAX_FOTO = 40_000;
export const fotoOk = f => typeof f === 'string' && f.length <= MAX_FOTO && /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(f);
export const limparArroba = s => String(s ?? '').trim().toLowerCase().replace(/^@/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '.').slice(0, 20);
const tem = (L, id) => L.some(x => (x.id || x[0]) === id);
export const PADRAO = { arroba: '', frase: '', foto: '', capa: 'roxo', moldura: 'nenhuma', avatar: 'roxo', mostra: { fogo: true, nota: true, selos: true, conquistas: true }, cod: '' };
/* o que veio de fora (backup, arquivo): só o que é conhecido passa */
export function lerPerfil(x) {
  x = x && typeof x === 'object' ? x : {}; const a = limparArroba(x.arroba), m = x.mostra && typeof x.mostra === 'object' ? x.mostra : {};
  return { arroba: ARROBA_OK.test(a) ? a : '', frase: String(x.frase ?? '').slice(0, 80).trim(), foto: fotoOk(x.foto) ? x.foto : '', capa: tem(CAPAS, x.capa) ? x.capa : 'roxo', moldura: tem(MOLDURAS, x.moldura) ? x.moldura : 'nenhuma',
    avatar: tem(AVATARES, x.avatar) ? x.avatar : 'roxo', mostra: Object.fromEntries(Object.keys(PADRAO.mostra).map(k => [k, m[k] !== false])), cod: COD_OK.test(x.cod || '') ? x.cod : '' };
}

/* ---------- selos ---------- */
const mesesFechados = D => (D.meses || []).filter(m => !m.pendente).length, maiorNota = D => Math.max(0, ...Object.values(D.notas || {}));
export const SELOS = [
  ...MARCOS.map(n => ({ id: `fogo-${n}`, nome: `${n} dias seguidos`, como: `Anote por ${n} dias seguidos`, fogo: nivelFogo(n).id, vale: (D, o) => o.recorde >= n })),
  { id: 'nota-craque', nome: 'Mês de craque', como: 'Feche um mês com Nota 800 ou mais', emblema: 'craque', vale: D => maiorNota(D) >= 800 },
  { id: 'nota-lenda', nome: 'Mês de lenda', como: 'Feche um mês com Nota 900 ou mais', emblema: 'lenda', vale: D => maiorNota(D) >= 900 },
  { id: 'mes-1', nome: 'Primeiro mês fechado', como: 'Feche o seu primeiro mês', ic: 'fechar', cor: 'azul', vale: D => mesesFechados(D) >= 1 },
  { id: 'mes-6', nome: '6 meses fechados', como: 'Feche 6 meses', ic: 'fechar', cor: 'roxo', vale: D => mesesFechados(D) >= 6 },
  { id: 'mes-12', nome: 'Um ano de Tino', como: 'Feche 12 meses', ic: 'coroa', cor: 'ambar', vale: D => mesesFechados(D) >= 12 },
  { id: 'sonho', nome: 'Juntei e comprei', como: 'Junte tudo para um desejo e compre', ic: 'presente', cor: 'rosa', vale: D => (D.desejos || []).some(d => d.comprado) },
  { id: 'dois', nome: 'Guardando junto', como: 'Comece um Tino a dois', ic: 'coracao', cor: 'coral', vale: D => !!D.dois },
];
export const selosDe = (D, hoje) => { const o = ofensiva(D, hoje); return SELOS.filter(s => s.vale(D, o)).map(s => s.id); };
export const molduraAberta = (id, recorde) => (MOLDURAS.find(m => m.id === id)?.de ?? Infinity) <= recorde;

/* ---------- conquistas com data: o que os amigos acompanham ---------- */
export function conquistasDe(D, hoje) {
  const L = [], o = ofensiva(D, hoje), por = (t, n, dia) => { if (dia && dia <= hoje) L.push({ id: `${t}-${n}-${dia}`, t, n, dia }); };
  if (o.desde) for (const m of MARCOS) if (o.dias >= m) { const d = diaMais(o.desde, m - 1); por('fogo', m, d > hoje ? hoje : d); }
  for (const [mes, n] of Object.entries(D.notas || {})) if (n >= 600) por('nota', n, diaMais(addMes(mes, 1) + '-01', -1));
  for (const m of D.meses || []) { const meta = !m.pendente && metaGuardar(D, m.mes); if (meta > 0 && guardadoMes(D, m.mes) >= meta - .005) por('meta', 100, diaMais(addMes(m.mes, 1) + '-01', -1)); }
  for (const d of D.desejos || []) if (d.comprado) por('sonho', 100, d.comprado);
  return L.sort((a, b) => b.dia.localeCompare(a.dia) || b.n - a.n).slice(0, 12);
}
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function fraseConquista(c) {
  const mes = MES[+c.dia.slice(5, 7) - 1];
  return c.t === 'fogo' ? `Chegou a ${c.n} dias seguidos` : c.t === 'nota' ? `Fechou ${mes} com Nota ${c.n}` : c.t === 'meta' ? `Bateu a meta de guardar em ${mes}` : 'Juntou tudo e realizou um desejo';
}

/* ---------- o que sai do aparelho ---------- */
export function paraEnviar(D, hoje) {
  const p = D.perfil, m = p.mostra || PADRAO.mostra, o = ofensiva(D, hoje), mes = mesDe(hoje), n = m.nota ? notaDoMes(D, mes, hoje) : null;
  return { nome: String(p.nome || '').trim().slice(0, 30), arroba: p.arroba, frase: p.frase, foto: p.foto, capa: p.capa, avatar: p.avatar, moldura: molduraAberta(p.moldura, o.recorde) ? p.moldura : 'nenhuma',
    pontos: { ...(m.fogo ? { fogo: o.dias, nivel: o.nivel.id } : {}), ...(n ? { nota: n.nota, faixa: n.faixa.id, mes } : {}) },
    selos: m.selos ? selosDe(D, hoje).filter(s => m.fogo || !s.startsWith('fogo')).filter(s => m.nota || !s.startsWith('nota')) : [],
    conquistas: m.conquistas ? conquistasDe(D, hoje).filter(c => (m.fogo || c.t !== 'fogo') && (m.nota || c.t !== 'nota')).map(({ t, n: v, dia }) => ({ t, n: v, dia })) : [] };
}
export { faixaNota };

/* ---------- o desenho ---------- */
/* p: { nome, foto, avatar, moldura } */
export function avatar(p, t = 48, alt = '') {
  const m = p.moldura && p.moldura !== 'nenhuma' && PALETA[p.moldura], i = Math.max(0, AVATARES.findIndex(a => a[0] === p.avatar)), [c1, c2] = m ? (m.arco || [m.chama[0], m.fundo[0]]) : [];
  return `<span class="pf-av${m ? ' com-aro' : ''}" style="--t:${t}px${m ? `;--a1:${c1};--a2:${c2}` : ''}" ${alt ? `role="img" aria-label="${esc(alt)}"` : 'aria-hidden="true"'}>${fotoOk(p.foto) ? `<img src="${p.foto}" alt="" width="${t}" height="${t}">` : `<span class="pf-tino" style="--c1:${CORES[i][0]};--c2:${CORES[i][1]}">${tinoSozinho(i)}</span>`}</span>`;
}
export const linkPerfil = (base, cod) => `${base.replace(/[?#].*$/, '').replace(/index\.html$/, '')}#perfil/${cod}`;
/* aceita o link, o código ou o @ */
export function lerConvite(t) {
  const s = String(t || '').trim(), m = s.match(/#perfil\/([a-z2-9]{10})\b/i); if (m) return { cod: m[1].toLowerCase() };
  if (/^@?[^\s/:#]+$/.test(s)) { const a = limparArroba(s); if (ARROBA_OK.test(a)) return { arroba: a }; }
  return null;
}
