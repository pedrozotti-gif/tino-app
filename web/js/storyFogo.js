/* Imagens para postar da ofensiva e da Nota do mês (1080x1920), a ofensiva na cor do fogo e a nota na cor da faixa.
   Só dias, pontos e porcentagens: nunca valores em reais. */
import { PALETA, svgChama } from './fogo.js';
import { entregar } from './story.js';
import { svgEmblema, PALETA_FAIXA } from './emblema.js';

const W = 1080, H = 1920;
async function fontes() { try { await Promise.all(['800 260px Outfit', '700 64px Outfit', '600 40px Outfit', '500 36px "DM Sans"'].map(f => document.fonts.load(f))); } catch { /* fonte do sistema */ } }
const imagem = async src => { const i = new Image(); i.src = src; try { await i.decode(); return i; } catch { return null; } };
const svgImg = svg => imagem('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));

function base(x, p) {
  const [c1, c2, c3] = p.fundo;
  const g = x.createLinearGradient(0, 0, W * .4, H); g.addColorStop(0, c1); g.addColorStop(.55, c2); g.addColorStop(1, c3);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const bola = (cx, cy, r, cor) => { const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, cor); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
  bola(W / 2, 470, 560, p.brilho); bola(980, 1500, 520, 'rgba(255,255,255,.07)'); bola(80, 1180, 420, 'rgba(0,0,0,.18)');
  /* pontinhos discretos no fundo */
  x.fillStyle = 'rgba(255,255,255,.06)';
  for (let yy = 60; yy < H; yy += 56) for (let xx = 40 + (yy / 56 % 2) * 28; xx < W; xx += 56) { x.beginPath(); x.arc(xx, yy, 2.4, 0, 7); x.fill(); }
  x.textBaseline = 'alphabetic'; x.textAlign = 'center';
  return p;
}
function kicker(x, t) {
  x.font = '600 34px Outfit'; x.fillStyle = 'rgba(255,255,255,.88)';
  if ('letterSpacing' in x) x.letterSpacing = '6px';
  x.fillText(t.toUpperCase(), W / 2, 130);
  if ('letterSpacing' in x) x.letterSpacing = '0px';
}
function pilula(x, t, cx, y, fundo = 'rgba(255,255,255,.18)') {
  x.font = '700 42px Outfit'; const w = x.measureText(t).width + 80;
  x.fillStyle = fundo; x.beginPath(); x.roundRect(cx - w / 2, y, w, 78, 39); x.fill();
  x.fillStyle = '#fff'; x.fillText(t, cx, y + 54);
}
function cartao(x, X, Y, w, h) { x.fillStyle = 'rgba(255,255,255,.13)'; x.beginPath(); x.roundRect(X, Y, w, h, 36); x.fill(); x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 2; x.stroke(); }
async function rodape(x) {
  const logo = await imagem('marca/app/simbolo-128.png?v=2');
  x.font = '700 64px Outfit'; const tw = x.measureText('tino').width, total = 96 + 22 + tw, ix = (W - total) / 2, y = 1712;
  if (logo) x.drawImage(logo, ix, y, 96, 96);
  x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText('tino', ix + 118, y + 72); x.textAlign = 'center';
  x.font = '500 32px "DM Sans"'; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText('organizando o meu dinheiro', W / 2, y + 150);
}
function novaTela() { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; return [cv, cv.getContext('2d')]; }

/* s: { dias, nivel, nomeNivel, recorde, escudos, semana: [{letra, estado}], prox: {nome, nivel, faltam, de} | null, nota: {nota, faixa} | null } */
export async function storyOfensiva(s) {
  await fontes(); const [cv, x] = novaTela(), p = base(x, PALETA[s.nivel] || PALETA.apagado);
  kicker(x, 'Minha ofensiva no Tino');
  const ch = await svgImg(svgChama(s.nivel, 420)); if (ch) x.drawImage(ch, W / 2 - 175, 190, 350, 420);
  x.fillStyle = '#fff'; x.font = '800 250px Outfit'; x.fillText(String(s.dias), W / 2, 850);
  x.font = '600 60px Outfit'; x.fillText(s.dias === 1 ? 'dia seguido' : 'dias seguidos', W / 2, 935);
  pilula(x, s.nomeNivel, W / 2, 975);
  /* últimos 7 dias */
  cartao(x, 90, 1100, 900, 220);
  x.font = '600 32px Outfit'; x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText('Últimos 7 dias', W / 2, 1155);
  const mini = await svgImg(svgChama(s.nivel, 60));
  s.semana.forEach((d, i) => {
    const cx = 90 + 900 / 7 * (i + .5), cy = 1228;
    x.beginPath(); x.arc(cx, cy, 40, 0, 7);
    if (d.estado === 'presente') { x.fillStyle = '#fff'; x.fill(); if (mini) x.drawImage(mini, cx - 21, cy - 26, 42, 50); }
    else if (d.estado === 'escudo') { x.fillStyle = 'rgba(255,255,255,.28)'; x.fill(); x.save(); x.translate(cx - 22, cy - 24); x.scale(1.85, 1.85); x.fillStyle = '#fff'; x.fill(new Path2D('M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z')); x.restore(); }
    else { x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 4; x.setLineDash(d.estado === 'hoje' ? [] : [8, 8]); x.stroke(); x.setLineDash([]); }
    x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '600 28px Outfit'; x.fillText(d.letra, cx, cy + 78);
  });
  /* próxima cor */
  cartao(x, 90, 1350, 900, 170);
  x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '600 38px Outfit';
  x.fillText(s.prox ? `Próxima cor: ${s.prox.nome}` : 'Chegou na cor mais alta', 140, 1410);
  x.textAlign = 'right'; x.font = '500 32px "DM Sans"'; x.fillStyle = 'rgba(255,255,255,.85)';
  if (s.prox) x.fillText(`faltam ${s.prox.faltam} ${s.prox.faltam === 1 ? 'dia' : 'dias'}`, 940, 1410);
  x.textAlign = 'center';
  const f = s.prox ? Math.max(.04, 1 - s.prox.faltam / s.prox.de) : 1;
  x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.roundRect(140, 1445, 800, 30, 15); x.fill();
  const gb = x.createLinearGradient(140, 0, 940, 0); gb.addColorStop(0, p.chama[1]); gb.addColorStop(1, '#fff');
  x.fillStyle = gb; x.beginPath(); x.roundRect(140, 1445, Math.max(30, 800 * f), 30, 15); x.fill();
  if (s.prox) { const nx = await svgImg(svgChama(s.prox.nivel, 70)); if (nx) x.drawImage(nx, 905, 1420, 58, 70); }
  /* recorde e nota */
  const caixas = [['Recorde', `${s.recorde} ${s.recorde === 1 ? 'dia' : 'dias'}`], s.nota ? ['Nota do mês', `${s.nota.nota} · ${s.nota.faixa}`] : ['Escudos', String(s.escudos)]];
  caixas.forEach(([k, v], i) => {
    const X = 90 + i * 460; cartao(x, X, 1550, 440, 130);
    x.fillStyle = 'rgba(255,255,255,.82)'; x.font = '500 30px "DM Sans"'; x.fillText(k, X + 220, 1597);
    x.fillStyle = '#fff'; x.font = '700 44px Outfit'; x.fillText(v, X + 220, 1652);
  });
  await rodape(x);
  return entregar(cv, 'tino-ofensiva.png');
}

/* s: { mes, nota, faixa, idFaixa, parcial, ate, partes: [[nome, pts, max] | [nome, null, max]], fogo: {dias, nivel, nomeNivel}, missoes: {feitas, total} } */
export async function storyNota(s) {
  await fontes(); const [cv, x] = novaTela(), p = base(x, PALETA_FAIXA[s.idFaixa] || PALETA_FAIXA.comecando);
  kicker(x, `Minha nota de ${s.mes}`);
  /* anel com a nota */
  const cx = W / 2, cy = 560, r = 300, f = s.nota / 1000;
  x.lineCap = 'round'; x.lineWidth = 46; x.strokeStyle = 'rgba(255,255,255,.18)';
  x.beginPath(); x.arc(cx, cy, r, Math.PI * .75, Math.PI * 2.25); x.stroke();
  const ga = x.createLinearGradient(cx - r, 0, cx + r, 0); ga.addColorStop(0, p.chama[0]); ga.addColorStop(1, p.chama[1]);
  x.strokeStyle = ga; x.beginPath(); x.arc(cx, cy, r, Math.PI * .75, Math.PI * (.75 + 1.5 * Math.max(.02, f))); x.stroke();
  const em = await svgImg(svgEmblema(s.idFaixa, 150)); if (em) x.drawImage(em, cx - 75, cy - 255, 150, 150);
  x.fillStyle = '#fff'; x.font = '800 220px Outfit'; x.fillText(String(s.nota), cx, cy + 105);
  x.font = '500 44px "DM Sans"'; x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText('de 1000', cx, cy + 170);
  pilula(x, s.faixa, cx, 900, 'rgba(255,255,255,.22)');
  if (s.parcial) { x.font = '500 30px "DM Sans"'; x.fillStyle = 'rgba(255,255,255,.78)'; x.fillText(`parcial, até ${s.ate}`, cx, 1030); }
  /* as 4 partes */
  cartao(x, 90, 1070, 900, 400);
  s.partes.forEach(([nome, pts, max], i) => {
    const y = 1135 + i * 88;
    x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '600 34px Outfit'; x.fillText(nome, 140, y);
    x.textAlign = 'right'; x.font = '700 34px Outfit'; x.fillText(pts == null ? '—' : `${pts}/${max}`, 940, y);
    x.fillStyle = 'rgba(255,255,255,.2)'; x.beginPath(); x.roundRect(140, y + 18, 800, 18, 9); x.fill();
    if (pts) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(140, y + 18, Math.max(18, 800 * pts / max), 18, 9); x.fill(); }
  });
  x.textAlign = 'center';
  /* ofensiva e missões */
  const ch = await svgImg(svgChama(s.fogo.nivel, 80));
  [[`${s.fogo.dias} ${s.fogo.dias === 1 ? 'dia' : 'dias'} de ofensiva`, s.fogo.nomeNivel, ch], ['Missões', `${s.missoes.feitas} de ${s.missoes.total}`, null]].forEach(([k, v, img], i) => {
    const X = 90 + i * 460; cartao(x, X, 1500, 440, 150);
    if (img) x.drawImage(img, X + 30, 1535, 66, 80);
    const tx = img ? X + 250 : X + 220;
    x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '500 30px "DM Sans"'; x.fillText(k, tx, 1560);
    x.fillStyle = '#fff'; x.font = '700 42px Outfit'; x.fillText(v, tx, 1616);
  });
  await rodape(x);
  return entregar(cv, 'tino-nota-do-mes.png');
}
