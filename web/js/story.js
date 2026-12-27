/* Imagens para postar: escreve o texto por cima da cena do Tino (mundo.js), mostra antes de baixar e deixa trocar o cenário e o formato.
   Regra: nunca mostram valores em reais, só porcentagens, dias e contagens, para a pessoa poder postar sem expor o próprio dinheiro. */
import { toast, ic, $ } from './util.js';
import { abrirDialogo } from './nucleo.js';
import { cenaMundo, MUNDOS, PAINEL as P, ajuste } from './mundo.js';

const FORMATOS = { story: ['Story', 1920], feed: ['Feed', 1350] };
const fontes = async () => { try { await Promise.all(['800 260px Outfit', '700 64px Outfit', '600 40px Outfit', '500 36px "DM Sans"'].map(f => document.fonts.load(f))); } catch { /* fonte do sistema */ } };
async function desenho(x, svg, W, H) { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); try { await i.decode(); x.drawImage(i, 0, 0, W, H); } catch { x.fillStyle = '#4A1D9E'; x.fillRect(0, 0, W, H); } }
const quebra = (x, t, max) => { const L = []; let l = ''; for (const w of String(t).split(' ')) { const n = l ? `${l} ${w}` : w; if (x.measureText(n).width > max && l) { L.push(l); l = w; } else l = n; } return [...L, l]; };
/* o maior tamanho em que o texto cabe na largura e no número de linhas */
function cabe(x, t, max, linhas, de, ate, fonte) {
  for (let s = de; s >= ate; s -= 4) { x.font = fonte.replace('#', s); const L = quebra(x, t, max); if (L.length <= linhas && L.every(l => x.measureText(l).width <= max)) return { s, L }; }
  x.font = fonte.replace('#', ate); const L = quebra(x, t, max).slice(0, linhas); return { s: ate, L: L.map(l => { while (x.measureText(l).width > max && l.length > 2) l = l.replace(/…?$/, '').slice(0, -1) + '…'; return l; }) };
}
/* os blocos que podem entrar no painel; cada um diz a altura e se desenha a partir de y */
function blocos(x, s, luz) {
  const B = [], C = 540, txt = (t, max, n, de, ate, fonte, cor = '#fff', folga = 1.08) => { const { s: z, L } = cabe(x, t, max, n, de, ate, fonte); return { h: L.length * z * folga, d: y => { x.font = fonte.replace('#', z); x.fillStyle = cor; x.textAlign = 'center'; L.forEach((l, i) => x.fillText(l, C, y + z * .82 + i * z * folga)); } }; };
  if (s.sobre) B.push(txt(s.sobre, 640, 1, 40, 28, '500 #px "DM Sans"', 'rgba(255,255,255,.9)'));
  if (s.titulo) B.push(txt(s.titulo, 690, s.grande ? 2 : 3, s.grande ? 74 : 122, 44, '700 #px Outfit'));
  if (s.grande) { const b = txt(s.grande, 700, 1, s.partes || s.grade ? 210 : 270, 90, '800 #px Outfit', '#fff', .92); B.push({ h: b.h, d: y => { x.save(); x.shadowColor = luz; x.shadowBlur = 46; b.d(y); x.restore(); b.d(y); } }); }
  if (s.unidade) B.push(txt(s.unidade, 680, 2, 58, 36, '600 #px Outfit'));
  if (s.frase) B.push(txt(s.frase, 640, 3, 40, 30, '500 #px "DM Sans"', 'rgba(255,255,255,.94)', 1.3));
  if (s.grade) { const { total, feitos, falhas = 0, colunas } = s.grade, n = Math.ceil(total / colunas), l = Math.min(54, 700 / colunas - 8, 200 / n - 8), v = 9, X0 = C - (colunas * (l + v) - v) / 2;
    B.push({ h: n * (l + v), d: y => { for (let i = 0; i < total; i++) { const xx = X0 + i % colunas * (l + v), yy = y + Math.floor(i / colunas) * (l + v); x.beginPath(); x.roundRect(xx, yy, l, l * .94, l * .33); x.fillStyle = i < feitos ? luz : i < feitos + falhas ? '#FF9EC2' : 'rgba(255,255,255,.16)'; x.fill(); if (i < feitos && l > 26) { x.fillStyle = '#1B0A33'; x.beginPath(); x.ellipse(xx + l * .36, yy + l * .42, l * .06, l * .09, 0, 0, 7); x.ellipse(xx + l * .64, yy + l * .42, l * .06, l * .09, 0, 0, 7); x.fill(); x.strokeStyle = '#1B0A33'; x.lineWidth = l * .06; x.lineCap = 'round'; x.beginPath(); x.arc(xx + l * .5, yy + l * .54, l * .15, .3, Math.PI - .3); x.stroke(); } } } }); }
  if (s.semana) B.push({ h: 124, d: y => s.semana.forEach((d, i) => { const l = 78, xx = C + (i - 3) * 94 - l / 2, on = d.estado === 'presente', es = d.estado === 'escudo'; x.beginPath(); x.roundRect(xx, y, l, l * .94, 26); x.fillStyle = on ? luz : es ? 'rgba(255,255,255,.4)' : 'rgba(255,255,255,.14)'; x.fill(); x.strokeStyle = on ? '#1B0A33' : 'rgba(255,255,255,.5)'; x.lineCap = 'round';
    if (on) { x.lineWidth = 9; x.beginPath(); x.moveTo(xx + 23, y + 37); x.lineTo(xx + 35, y + 49); x.lineTo(xx + 56, y + 25); x.stroke(); } else if (es) { x.save(); x.translate(xx + 15, y + 12); x.scale(2, 2); x.fillStyle = '#fff'; x.fill(new Path2D('M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z')); x.restore(); } else { x.lineWidth = 3; x.stroke(); }
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '600 28px Outfit'; x.fillText(d.letra, xx + l / 2, y + 110); }) });
  if (s.partes) B.push({ h: s.partes.length * 66, d: y => s.partes.forEach(([nome, pts, max], i) => { const yy = y + i * 66 + 28; x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '600 30px Outfit'; x.fillText(nome, 212, yy); x.textAlign = 'right'; x.fillText(pts == null ? 'sem dados' : `${pts}/${max}`, 868, yy); x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.roundRect(212, yy + 11, 656, 14, 7); x.fill(); if (pts) { x.fillStyle = luz; x.beginPath(); x.roundRect(212, yy + 11, Math.max(14, 656 * pts / max), 14, 7); x.fill(); } }) });
  if (s.selo) { x.font = '700 38px Outfit'; const w = Math.min(700, x.measureText(s.selo).width + 72); B.push({ h: 76, d: y => { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(C - w / 2, y, w, 72, 36); x.fill(); x.textAlign = 'center'; x.fillStyle = '#25103F'; x.font = '700 38px Outfit'; x.fillText(s.selo, C, y + 50, w - 40); } }); }
  return B;
}
async function pintar(s, mundo, H) {
  await fontes(); const W = 1080, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), M = MUNDOS[mundo] || MUNDOS.noite, T = ajuste(H);
  await desenho(x, cenaMundo({ ...s, mundo }, H), W, H); x.textBaseline = 'alphabetic'; x.setTransform(T.s, 0, 0, T.s, T.x, T.y);
  /* a fita com o assunto, no alto do painel */
  const f = cabe(x, s.fita, 720, 1, 50, 32, '700 #px Outfit'), fw = x.measureText(f.L[0]).width + 104, fy = P.y - 128; x.save(); x.translate(540, fy + 50); x.rotate(-.032);
  x.fillStyle = 'rgba(0,0,0,.24)'; x.beginPath(); x.roundRect(-fw / 2 + 4, -40, fw, 100, 34); x.fill(); x.fillStyle = M.fita[1]; for (const l of [-1, 1]) { x.beginPath(); x.moveTo(l * (fw / 2 - 26), 40); x.lineTo(l * (fw / 2 + 40), 62); x.lineTo(l * (fw / 2 + 18), 14); x.lineTo(l * (fw / 2 + 44), -26); x.lineTo(l * (fw / 2 - 26), -34); x.fill(); }
  x.fillStyle = M.fita[0]; x.beginPath(); x.roundRect(-fw / 2, -50, fw, 100, 34); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.roundRect(-fw / 2 + 26, -41, fw * .34, 7, 4); x.fill(); x.font = `700 ${f.s}px Outfit`; x.fillStyle = M.fita[1]; x.textAlign = 'center'; x.fillText(f.L[0], 0, f.s * .35); x.restore();
  /* o painel, com os blocos centralizados na altura */
  const B = blocos(x, s, M.luz), soma = B.reduce((a, b) => a + b.h, 0), vao = Math.min(38, (P.h - 104 - soma) / Math.max(1, B.length - 1)); let y = P.y + (P.h - soma - vao * (B.length - 1)) / 2 + 8;
  for (const b of B) { b.d(y); y += b.h + vao; }
  /* o nome gravado na moldura, como em uma TV antiga */
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '700 34px Outfit'; x.fillText('tino', 540, P.y + P.h + 31);
  /* as placas fincadas no morro */
  const D = (s.destaques || []).slice(0, H === 1920 ? 4 : 2);
  D.forEach(([k, v], i) => { const so = D.length === 1 || (D.length === 3 && i === 2), w = 442, cx = so ? 540 : i % 2 ? 777 : 303, cy = 1604 + Math.floor(i / 2) * 140; x.save(); x.translate(cx, cy + 58); x.rotate([-.018, .016, .014, -.016][i]);
    x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.roundRect(-w / 2, -50, w, 118, 36); x.fill(); x.fillStyle = '#FFF9EC'; x.beginPath(); x.roundRect(-w / 2, -58, w, 118, 36); x.fill(); x.strokeStyle = M.corpo[1]; x.lineWidth = 6; x.beginPath(); x.roundRect(-w / 2 + 3, -55, w - 6, 112, 33); x.stroke();
    x.textAlign = 'center'; x.fillStyle = '#5A4A72'; x.font = '600 28px "DM Sans"'; x.fillText(k, 0, -14, w - 50); const g = cabe(x, v, w - 56, 1, 44, 26, '700 #px Outfit'); x.font = `700 ${g.s}px Outfit`; x.fillStyle = '#25103F'; x.fillText(g.L[0], 0, 34); x.restore(); });
  return cv;
}

/* s: { arquivo, mundo, cara, aderece, fita, sobre, titulo, grande, unidade, frase, nivel (0 a 1), chama, grade, semana, partes, selo, destaques: [[rótulo, valor]] } */
let AG = null;
export async function story(s) {
  AG = { s, mundo: s.mundo || 'noite', formato: 'story', arq: null, vez: 0 };
  abrirDialogo('Sua imagem', 'Só dias, contagens e porcentagens. Nenhum valor em reais.', `<div class="vt"><div class="vt-palco"><div class="vt-foto" id="vtFoto" role="status"><span>Desenhando…</span></div></div>
    <div class="vt-lado"><fieldset class="vt-mundos"><legend>Cenário</legend><div>${Object.entries(MUNDOS).map(([id, m]) => `<label><input type="radio" name="vt-mundo" value="${id}"${id === AG.mundo ? ' checked' : ''}><span><i style="background:linear-gradient(160deg,${m.ceu.join(',')})"></i>${m.nome}</span></label>`).join('')}</div></fieldset>
    <fieldset class="vt-formato"><legend>Formato</legend><div>${Object.entries(FORMATOS).map(([id, [n]]) => `<label><input type="radio" name="vt-formato" value="${id}"${id === 'story' ? ' checked' : ''}><span><i class="vt-${id}"></i>${n}</span></label>`).join('')}</div></fieldset>
    <div class="vt-ac"><button type="button" class="btn btn-primario" data-acao="vt-postar" disabled data-foco>${ic('compartilhar', 18)}Postar</button><button type="button" class="btn" data-acao="vt-baixar" disabled>${ic('baixar', 18)}Baixar</button></div></div></div>`, true);
  if (!podePostar()) $('[data-acao=vt-postar]')?.remove(); return refazer();
}
const podePostar = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }); } catch { return false; } };
async function refazer() {
  const a = AG, vez = ++a.vez, cv = await pintar(a.s, a.mundo, FORMATOS[a.formato][1]), blob = await new Promise(k => cv.toBlob(k, 'image/png'));
  if (AG !== a || vez !== a.vez) return; const box = $('#vtFoto'); if (!box) return;
  if (!blob) return void toast('Não consegui montar a imagem.', 'erro');
  a.arq = new File([blob], a.s.arquivo, { type: 'image/png' }); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', [a.s.fita, a.s.titulo, a.s.grande, a.s.unidade, a.s.frase, a.s.selo, ...(a.s.destaques || []).map(d => d.join(': '))].filter(Boolean).join('. ')); box.className = `vt-foto vt-f-${a.formato}`; box.replaceChildren(cv);
  document.querySelectorAll('.vt-ac button').forEach(b => { b.disabled = false; });
}
document.addEventListener('change', ev => { if (!AG || !/^vt-/.test(ev.target.name || '')) return; AG[ev.target.name.slice(3)] = ev.target.value; document.querySelectorAll('.vt-ac button').forEach(b => { b.disabled = true; }); refazer(); });
export const ACOES = {
  'vt-postar': () => { if (AG?.arq) navigator.share({ files: [AG.arq] }).catch(e => { if (e.name !== 'AbortError') baixar(); }); },
  'vt-baixar': () => baixar(),
};
function baixar() { if (!AG?.arq) return; const a = document.createElement('a'); a.href = URL.createObjectURL(AG.arq); a.download = AG.arq.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Imagem salva.', 'ok'); }
