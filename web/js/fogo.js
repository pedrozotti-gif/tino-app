/* As cores de cada nível do fogo (ofensiva de dias): o desenho do fogo e a paleta das imagens para postar.
   fundo: 3 tons escuros o bastante para texto branco (5:1 ou mais no primeiro tom); chama: [fora, dentro]. */
export const PALETA = {
  apagado: { fundo: ['#4B4A5C', '#34333F', '#1C1B24'], chama: ['#A8A5B8', '#E4E2EC'], brilho: 'rgba(200, 196, 220, .28)' },
  faisca: { fundo: ['#B45309', '#8A3A07', '#4A1D04'], chama: ['#F59E0B', '#FDE68A'], brilho: 'rgba(253, 186, 64, .45)' },
  chama: { fundo: ['#C42D3D', '#94192E', '#4E0B1E'], chama: ['#F97316', '#FDE68A'], brilho: 'rgba(255, 140, 90, .45)' },
  rosa: { fundo: ['#BE185D', '#8C1048', '#4A0626'], chama: ['#F472B6', '#FCE7F3'], brilho: 'rgba(244, 114, 182, .45)' },
  roxo: { fundo: ['#6D28D9', '#4C1D95', '#24094F'], chama: ['#A78BFA', '#EDE9FE'], brilho: 'rgba(167, 139, 250, .5)' },
  azul: { fundo: ['#1D4ED8', '#1E3A8A', '#0B1A47'], chama: ['#60A5FA', '#DBEAFE'], brilho: 'rgba(96, 165, 250, .5)' },
  verde: { fundo: ['#047857', '#065F46', '#022C22'], chama: ['#34D399', '#D1FAE5'], brilho: 'rgba(52, 211, 153, .45)' },
  ouro: { fundo: ['#8A5A00', '#5E3D00', '#2E1D00'], chama: ['#FACC15', '#FEF9C3'], brilho: 'rgba(250, 204, 21, .5)' },
  lenda: { fundo: ['#6D28D9', '#9D1A8E', '#4A0A3A'], chama: ['#C084FC', '#FDE68A'], brilho: 'rgba(236, 72, 153, .5)', arco: ['#8B5CF6', '#EC4899'] },
};
let nSvg = 0;
/* a cor que ainda não chegou: o contorno do fogo com um ponto de interrogação, sem contar qual é */
export const svgMisterio = (t = 96) => `<svg class="ch-misterio" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="${Math.round(t * 100 / 120)}" height="${t}" aria-hidden="true"><path fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="5" stroke-dasharray="9 8" stroke-linecap="round" d="M50 6C58 27 82 41 82 72C82 98 67 114 50 114C33 114 18 98 18 72C18 54 28 43 34 32C36 45 41 51 46 54C43 37 45 20 50 6Z"/><path fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" d="M40 71C40 58 60 58 60 71C60 79 50 79 50 88"/><circle cx="50" cy="101" r="5" fill="currentColor"/></svg>`;
/* o fogo desenhado (cheio, com o miolo claro). id = nível; t = altura em px */
export function svgChama(id, t = 96) {
  const p = PALETA[id] || PALETA.apagado, k = 'ch' + ++nSvg, [c1, c2] = p.arco || [p.chama[0], p.chama[0]];
  return `<svg class="ch-fogo" style="--luz:${p.brilho}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="${Math.round(t * 100 / 120)}" height="${t}" aria-hidden="true">
    <defs><linearGradient id="${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
    <path fill="url(#${k})" d="M50 4C58 26 84 40 84 72C84 99 68 117 50 117C32 117 16 99 16 72C16 53 27 42 34 29C36 43 41 50 46 53C43 36 45 18 50 4Z"/>
    <path class="ch-miolo" fill="${p.chama[1]}" d="M50 48C57 63 69 72 69 89C69 105 60 113 50 113C40 113 31 105 31 89C31 78 37 71 42 65C44 73 47 77 50 79C48 68 47 58 50 48Z"/>
    <ellipse cx="50" cy="97" rx="9" ry="11" fill="#fff" opacity=".75"/></svg>`;
}
