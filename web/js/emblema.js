/* O emblema de cada faixa da Nota do mês: um selo com um símbolo (broto, estrela, raio, medalha, coroa).
   O nome da faixa sempre aparece escrito ao lado: o desenho nunca é a única pista. */
export const CORES_FAIXA = {
  comecando: ['#F59E0B', '#B45309'], caminho: ['#60A5FA', '#1D4ED8'], bem: ['#A78BFA', '#6D28D9'],
  craque: ['#34D399', '#047857'], lenda: ['#C084FC', '#DB2777'],
};
const estrela = (cx, cy, R, r) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r : R; return `${(cx + k * Math.cos(a)).toFixed(1)},${(cy + k * Math.sin(a)).toFixed(1)}`; }).join(' ');
const SIMBOLO = {
  comecando: '<path d="M50 76V50" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path fill="#fff" d="M49 54C49 41 39 34 27 36C27 50 37 56 49 54Z"/><path fill="#fff" d="M51 47C51 32 63 25 75 27C75 42 64 49 51 47Z"/>',
  caminho: `<polygon fill="#fff" points="${estrela(50, 52, 25, 11)}"/>`,
  bem: '<path fill="#fff" d="M56 22L32 56H48L43 80L69 44H53Z"/>',
  craque: `<path fill="#fff" opacity=".85" d="M36 22H46L52 38H42ZM64 22H54L48 38H58Z"/><circle cx="50" cy="58" r="20" fill="#fff"/><polygon fill="currentColor" points="${estrela(50, 58, 11, 5)}"/>`,
  lenda: '<path fill="#fff" d="M27 68L23 34L38 47L50 27L62 47L77 34L73 68Z"/><rect x="27" y="72" width="46" height="7" rx="3.5" fill="#fff"/>',
};
let n = 0;
export function svgEmblema(id, t = 56) {
  const [c1, c2] = CORES_FAIXA[id] || CORES_FAIXA.comecando, k = 'em' + ++n;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${t}" height="${t}" aria-hidden="true" style="color:${c2}">
    <defs><linearGradient id="${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
    <path fill="url(#${k})" stroke="#fff" stroke-opacity=".9" stroke-width="3" stroke-linejoin="round" d="M50 4L89 26V74L50 96L11 74V26Z"/>
    <path fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linejoin="round" d="M50 13L81 31V69L50 87L19 69V31Z"/>
    ${SIMBOLO[id] || SIMBOLO.comecando}</svg>`;
}
