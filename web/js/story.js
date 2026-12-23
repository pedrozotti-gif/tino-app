/* Imagens de story (1080x1920) para postar: desejo conquistado, desafio e "meu mês".
   Regra: nunca mostram valores em reais, só porcentagens e contagens, para a pessoa poder postar sem expor o próprio dinheiro. */
import { toast } from './util.js';
import { mascote } from './nucleo.js';

const FUNDOS = {
  roxo: ['#8B4BF5', '#6D28D9', '#3B1580'], menta: ['#0E9F7A', '#0B7A60', '#064D3D'], coral: ['#F0625A', '#C9384F', '#7A1F3D'], azul: ['#3B82F6', '#1D4ED8', '#172B6B'],
};
/* s: { arquivo, cor, cara, kicker, titulo, frase, progresso (0 a 1, opcional), rotuloProgresso, destaques: [[rótulo, valor]] } */
export async function story(s) {
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), [c1, c2, c3] = FUNDOS[s.cor] || FUNDOS.roxo;
  try { await Promise.all(['700 120px Outfit', '600 56px Outfit', '500 44px "DM Sans"'].map(f => document.fonts.load(f))); } catch { /* fonte do sistema */ }
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, c1); g.addColorStop(.5, c2); g.addColorStop(1, c3); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const bola = (cx, cy, rr, cor) => { const rg = x.createRadialGradient(cx, cy, 0, cx, cy, rr); rg.addColorStop(0, cor); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); };
  bola(920, 180, 520, 'rgba(255,255,255,.22)'); bola(140, 1740, 560, 'rgba(94,242,194,.26)');
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mascote(s.cara || 'feliz', 240));
  try { await img.decode(); x.drawImage(img, 90, 170, 240, 240); } catch { /* sem o Tino desenhado */ }
  const quebra = (t, max) => { const L = []; let l = ''; for (const w of String(t).split(' ')) { const tt = l ? l + ' ' + w : w; if (x.measureText(tt).width > max && l) { L.push(l); l = w; } else l = tt; } return [...L, l]; };
  x.fillStyle = '#fff'; x.textBaseline = 'top';
  x.globalAlpha = .9; x.font = '600 50px Outfit'; x.fillText(s.kicker, 90, 480); x.globalAlpha = 1;
  x.font = '700 124px Outfit'; let y = 560; quebra(s.titulo, 900).slice(0, 3).forEach(l => { x.fillText(l, 90, y); y += 136; });
  if (s.frase) { x.font = '500 44px "DM Sans"'; y += 14; quebra(s.frase, 900).slice(0, 3).forEach(l => { x.fillText(l, 90, y); y += 60; }); }
  if (s.progresso != null) {
    y += 50; const f = Math.max(0, Math.min(1, s.progresso));
    x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.roundRect(90, y, 900, 44, 22); x.fill();
    if (f > 0) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(90, y, Math.max(44, 900 * f), 44, 22); x.fill(); }
    x.font = '600 40px Outfit'; x.fillStyle = '#fff'; x.fillText(s.rotuloProgresso || `${Math.round(f * 100)}%`, 90, y + 66); y += 130;
  }
  y = Math.max(y + 60, 980);
  (s.destaques || []).slice(0, 3).forEach(([k, v]) => {
    x.fillStyle = 'rgba(255,255,255,.15)'; x.beginPath(); x.roundRect(90, y, 900, 124, 34); x.fill();
    x.fillStyle = 'rgba(255,255,255,.88)'; x.font = '500 34px "DM Sans"'; x.fillText(k, 130, y + 22);
    x.fillStyle = '#fff'; x.font = '600 48px Outfit'; x.fillText(quebra(v, 820)[0], 130, y + 60); y += 144;
  });
  const logo = new Image(); logo.src = 'marca/app/simbolo-128.png?v=2';
  try { await logo.decode(); x.drawImage(logo, 90, 1770, 76, 76); } catch { /* sem o símbolo */ }
  x.fillStyle = '#fff'; x.font = '700 52px Outfit'; x.fillText('tino', 184, 1778);
  x.globalAlpha = .8; x.font = '500 32px "DM Sans"'; x.fillText('organizando meu dinheiro', 600, 1792); x.globalAlpha = 1;
  return entregar(cv, s.arquivo);
}

/* entrega a imagem: no celular abre o compartilhar (stories, WhatsApp); no computador, baixa o arquivo */
export async function entregar(cv, arquivo) {
  const blob = await new Promise(k => cv.toBlob(k, 'image/png')); if (!blob) return toast('Não consegui montar a imagem.', 'erro');
  const arq = new File([blob], arquivo, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arq] })) { navigator.share({ files: [arq] }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = arquivo; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Imagem pronta: está nos seus downloads. Sem valores em reais, só porcentagens.');
}
