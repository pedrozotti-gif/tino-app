/* Imagens para postar: fundo liso com o Tino, um número grande e uma frase. Mostra antes de baixar e deixa trocar a cor e o formato.
   Regra: nunca mostram valores em reais, só porcentagens, dias e contagens, para a pessoa poder postar sem expor o próprio dinheiro. */
import { toast, ic, $ } from './util.js';
import { abrirDialogo } from './nucleo.js';
import { tinoParado, moedaSvg } from './tino.js';
import { logoNoCanvas } from './marca.js';

const FORMATOS = { story: ['Story', 1920], feed: ['Feed', 1350] }, W = 1080, C = W / 2, MENTA = '#5EF2C2';
const CORES = {
  noite: { nome: 'Noite', fundo: '#170E30', luz: '#6B2FE0', chao: ['#2F1A62', '#1A0F36'], suave: '#D5C8F2' },
  roxo: { nome: 'Roxo', fundo: '#4A17A8', luz: '#8343F5', chao: ['#3B1088', '#2B0A66'], suave: '#EBE1FF' },
  verde: { nome: 'Verde', fundo: '#06302A', luz: '#0F8467', chao: ['#0A4A3D', '#05261F'], suave: '#C4F3E3' },
};
const fontes = async () => { try { await Promise.all(['800 260px Outfit', '700 64px Outfit', '600 40px Outfit', '500 36px "DM Sans"'].map(f => document.fonts.load(f))); } catch { /* fonte do sistema */ } };
async function desenho(x, svg, X, Y, W, H) { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); try { await i.decode(); x.drawImage(i, X, Y, W, H); } catch { /* fica só o texto */ } }
const quebra = (x, t, max) => { const L = []; let l = ''; for (const w of String(t).split(' ')) { const n = l ? `${l} ${w}` : w; if (x.measureText(n).width > max && l) { L.push(l); l = w; } else l = n; } return [...L, l]; };
/* o maior tamanho em que o texto cabe na largura e no número de linhas */
function cabe(x, t, max, linhas, de, ate, fonte) {
  for (let s = de; s >= ate; s -= 4) { x.font = fonte.replace('#', s); let L = quebra(x, t, max); if (L.length > linhas || !L.every(l => x.measureText(l).width <= max)) continue;
    /* aperta a largura enquanto couber no mesmo número de linhas: nenhuma palavra fica sozinha embaixo */
    for (let m = max - 20; L.length > 1 && m > max * .4; m -= 20) { const N = quebra(x, t, m); if (N.length > L.length || N.some(l => x.measureText(l).width > m)) break; L = N; }
    return { s, L }; }
  x.font = fonte.replace('#', ate); const L = quebra(x, t, max).slice(0, linhas); return { s: ate, L: L.map(l => { while (x.measureText(l).width > max && l.length > 2) l = l.replace(/…?$/, '').slice(0, -1) + '…'; return l; }) };
}
/* de cima para baixo: assunto, nome, número, unidade, o quadro de dias, frase e selo. Cada bloco diz a altura e se desenha a partir de y */
function blocos(x, s, cor) {
  const B = [], txt = (t, max, linhas, de, ate, fonte, tinta, alt, vao) => { const f = cabe(x, t, max, linhas, de, ate, fonte), lh = f.s * alt; B.push({ h: lh * f.L.length, vao, d: y => { x.font = fonte.replace('#', f.s); x.fillStyle = tinta; x.textAlign = 'center'; f.L.forEach((l, i) => x.fillText(l, C, y + lh * i + lh / 2 + f.s * .35)); } }); };
  if (s.fita) txt(s.fita, 900, 2, 58, 40, '600 #px Outfit', cor.suave, 1.15, 10);
  if (s.titulo) txt(s.titulo, 900, s.grande ? 2 : 3, s.grande ? 84 : 140, 48, '700 #px Outfit', '#fff', 1.06, s.grande ? 14 : 36);
  if (s.grande) txt(s.grande, 960, 1, 430, 150, '800 #px Outfit', '#fff', .86, 14);
  if (s.unidade) txt(s.unidade, 900, 2, 76, 44, '700 #px Outfit', '#fff', 1.1, 40);
  if (s.grade) {
    const { total, feitos, falhas = 0, colunas } = s.grade, v = 12, l = Math.min(62, 860 / colunas - v), X0 = C - (colunas * (l + v) - v) / 2;
    B.push({ h: Math.ceil(total / colunas) * (l + v) - v, vao: 40, d: y => { for (let i = 0; i < total; i++) { x.beginPath(); x.roundRect(X0 + i % colunas * (l + v), y + Math.floor(i / colunas) * (l + v), l, l, l * .31); x.fillStyle = i < feitos ? MENTA : i < feitos + falhas ? '#FFB0D2' : 'rgba(255,255,255,.17)'; x.fill(); } } });
  }
  if (s.semana) B.push({ h: 146, vao: 40, d: y => s.semana.forEach((d, i) => {
    const cx = C + (i - 3) * 122, on = d.estado === 'presente', esc = d.estado === 'escudo'; x.beginPath(); x.arc(cx, y + 46, 45, 0, 7); x.fillStyle = on ? MENTA : esc ? 'rgba(255,255,255,.42)' : 'rgba(255,255,255,.17)'; x.fill();
    if (on) { x.strokeStyle = '#0B2B22'; x.lineWidth = 10; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(cx - 18, y + 47); x.lineTo(cx - 5, y + 60); x.lineTo(cx + 19, y + 33); x.stroke(); }
    if (esc) { x.save(); x.translate(cx - 27, y + 18); x.scale(2.25, 2.25); x.fillStyle = '#fff'; x.fill(new Path2D('M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z')); x.restore(); }
    x.textAlign = 'center'; x.fillStyle = cor.suave; x.font = '600 34px Outfit'; x.fillText(d.letra, cx, y + 138);
  }) });
  if (s.frase) txt(s.frase, 820, 3, 48, 36, '500 #px "DM Sans"', cor.suave, 1.32, 36);
  if (s.selo) { x.font = '600 44px Outfit'; const w = Math.min(880, x.measureText(s.selo).width + 84); B.push({ h: 88, vao: 0, d: y => { x.fillStyle = 'rgba(94,242,194,.17)'; x.beginPath(); x.roundRect(C - w / 2, y, w, 88, 44); x.fill(); x.textAlign = 'center'; x.fillStyle = MENTA; x.font = '600 44px Outfit'; x.fillText(s.selo, C, y + 60, w - 60); } }); }
  return B;
}
/* os detalhes do fundo, poucos e claros: o contorno do Tino ecoando atrás dele e algumas estrelas nas beiradas */
const ESTRELAS = [[44, .2, 15], [1034, .14, 20], [40, .44, 10], [1040, .43, 12], [60, .62, 18], [986, .6, 9]];
function fundo(x, c, H, topo, S) {
  const meio = topo + S / 2, chao = topo + S * .86; x.fillStyle = c.fundo; x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(C, meio, 0, C, meio, 860); g.addColorStop(0, c.luz); g.addColorStop(1, c.luz + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 1; i < 5; i++) { const l = S + i * S * .3; x.beginPath(); x.roundRect(C - l / 2, meio - l / 2, l, l, l * .31); x.fillStyle = 'rgba(255,255,255,.022)'; x.fill(); x.strokeStyle = `rgba(255,255,255,${.13 - i * .025})`; x.lineWidth = 2.5; x.stroke(); }
  x.fillStyle = '#fff'; for (const [ex, ey, r] of ESTRELAS) { x.save(); x.globalAlpha = .55; x.translate(ex, ey * H); x.scale(r, r); x.fill(new Path2D('M0 -1C.12 -.25 .25 -.12 1 0C.25 .12 .12 .25 0 1C-.12 .25 -.25 .12 -1 0C-.25 -.12 -.12 -.25 0 -1Z')); x.restore(); }
  const p = x.createLinearGradient(0, chao, 0, H); p.addColorStop(0, c.chao[0]); p.addColorStop(1, c.chao[1]); x.fillStyle = p; x.fillRect(0, chao, W, H - chao);
  x.save(); x.filter = 'blur(16px)'; x.fillStyle = 'rgba(6,3,16,.5)'; x.beginPath(); x.ellipse(C, topo + S * 1.05, S * .45, S * .05, 0, 0, 7); x.fill(); x.restore();
}
async function pintar(s, cor, H) {
  await fontes(); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), c = CORES[cor] || CORES.noite, alto = H > 1500, cheio = s.grade || s.semana || (s.frase && s.selo);
  /* o Tino fica de pé perto do rodapé; o texto ocupa o que sobra em cima */
  const S = alto ? (cheio ? 500 : 590) : cheio ? 330 : 420, pe = H - (alto ? 340 : 190), topo = pe - S, de = alto ? 190 : 70, ate = topo - S * .1;
  fundo(x, c, H, topo, S); x.textBaseline = 'alphabetic';
  const B = blocos(x, s, c), soma = B.reduce((a, b, i) => a + b.h + (i < B.length - 1 ? b.vao : 0), 0), e = Math.min(1, (ate - de) / soma);
  x.save(); x.translate(C, de + (ate - de - soma * e) / 2); x.scale(e, e); x.translate(-C, 0); let y = 0; for (const b of B) { b.d(y); y += b.h + b.vao; } x.restore();
  await desenho(x, tinoParado(s.nivel ?? .5, s.feliz), C - S * 42 / 64, topo - S * 3 / 64, S * 84 / 64, S * 72 / 64);
  await desenho(x, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="400" height="200">${moedaSvg(50, 40, 60, 20, -14)}${moedaSvg(20, 82, 68, 17, 20)}</svg>`, 64, pe - 86, 260, 130);
  logoNoCanvas(x, C, H - (alto ? 190 : 88), alto ? 280 : 210); return cv;
}

/* s: { arquivo, fita, titulo, grande, unidade, grade, semana, frase, selo, nivel (0 a 1, quanto o Tino está cheio), feliz } */
let AG = null;
export async function story(s) {
  AG = { s, cor: 'noite', formato: 'story', arq: null, vez: 0 };
  abrirDialogo('Sua imagem', 'Só dias, contagens e porcentagens. Nenhum valor em reais.', `<div class="vt"><div class="vt-palco"><div class="vt-foto" id="vtFoto" role="status"><span>Desenhando…</span></div></div>
    <div class="vt-lado"><fieldset class="vt-cor"><legend>Cor</legend><div>${Object.entries(CORES).map(([id, c]) => `<label><input type="radio" name="vt-cor" value="${id}"${id === AG.cor ? ' checked' : ''}><span><i style="background:radial-gradient(circle at 50% 70%,${c.luz},${c.fundo})"></i>${c.nome}</span></label>`).join('')}</div></fieldset>
    <fieldset class="vt-formato"><legend>Formato</legend><div>${Object.entries(FORMATOS).map(([id, [n]]) => `<label><input type="radio" name="vt-formato" value="${id}"${id === 'story' ? ' checked' : ''}><span><i class="vt-${id}"></i>${n}</span></label>`).join('')}</div></fieldset>
    <div class="vt-ac"><button type="button" class="btn btn-primario" data-acao="vt-postar" disabled data-foco>${ic('compartilhar', 18)}Postar</button><button type="button" class="btn" data-acao="vt-baixar" disabled>${ic('baixar', 18)}Baixar</button></div></div></div>`, true);
  if (!podePostar()) $('[data-acao=vt-postar]')?.remove(); return refazer();
}
const podePostar = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }); } catch { return false; } };
async function refazer() {
  const a = AG, vez = ++a.vez, cv = await pintar(a.s, a.cor, FORMATOS[a.formato][1]), blob = await new Promise(k => cv.toBlob(k, 'image/png'));
  if (AG !== a || vez !== a.vez) return; const box = $('#vtFoto'); if (!box) return;
  if (!blob) return void toast('Não consegui montar a imagem.', 'erro');
  a.arq = new File([blob], a.s.arquivo, { type: 'image/png' }); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', [a.s.fita, a.s.titulo, a.s.grande, a.s.unidade, a.s.frase, a.s.selo].filter(Boolean).join('. ')); box.className = `vt-foto vt-f-${a.formato}`; box.replaceChildren(cv);
  document.querySelectorAll('.vt-ac button').forEach(b => { b.disabled = false; });
}
document.addEventListener('change', ev => { if (!AG || !/^vt-/.test(ev.target.name || '')) return; AG[ev.target.name.slice(3)] = ev.target.value; document.querySelectorAll('.vt-ac button').forEach(b => { b.disabled = true; }); refazer(); });
export const ACOES = {
  'vt-postar': () => { if (AG?.arq) navigator.share({ files: [AG.arq] }).catch(e => { if (e.name !== 'AbortError') baixar(); }); },
  'vt-baixar': () => baixar(),
};
function baixar() { if (!AG?.arq) return; const a = document.createElement('a'); a.href = URL.createObjectURL(AG.arq); a.download = AG.arq.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Imagem salva.', 'ok'); }
