/* O desenho do cofrinho: um porquinho de vidro com moedas. Cada moeda é uma parte igual do mês e tem a cor do seu grupo.
   PILHA = [x, y, raio, giro], de baixo para cima, já empilhada dentro da barriga. Só desenho, sem contas do plano. */
export const PILHA = [[142,224,15,5],[119,222,14.5,-2],[164,219,15.5,40],[97,213,15.5,-18],[186,211,15,-30],[116,201,14.5,-12],[78,201,14.5,-31],[141,201,15.5,-1],[206,198,15,-17],[168,195,15.5,32],[97,189,15.5,14],[63,186,14.5,-36],[189,185,14.5,-22],[127,182,15,4],[219,180,15,-10],[152,178,15.5,-13],[83,171,15.5,-2],[108,168,15,-5],[201,166,15.5,31],[175,166,15,18],[60,162,15.5,-6],[136,161,14.5,28],[227,158,15,27],[156,154,14.5,1],[94,150,15,-18],[118,146,15.5,-33],[190,144,15.5,-14],[70,142,15,-16],[140,139,14.5,-23],[218,137,15.5,-40],[169,133,15.5,-18],[102,129,15,24],[198,122,14.5,36],[81,122,15,7],[125,118,15.5,-28],[150,116,15,26],[178,112,15,-21],[102,105,15.5,30],[137,98,15,29],[160,96,15,-39]];
const CORPO = 'M34 158C34 98 84 64 148 64C172 64 193 68 211 76C252 84 283 112 285 150C287 186 262 210 233 222C209 236 180 242 148 242C82 242 34 212 34 158Z';

/* quantas moedas para cada grupo, na ordem em que enchem. A soma nunca passa do total e quem tem valor ganha ao menos uma */
export function repartirMoedas(partes, base, n = PILHA.length) {
  if (!(base > 0)) return [];
  const L = partes.filter(p => p.v > 0).map(p => { const q = p.v / base * n; return { k: p.k, q, m: Math.max(1, Math.floor(q)) }; }); let falta = Math.round(Math.min(n, L.reduce((t, p) => t + p.q, 0))) - L.reduce((t, p) => t + p.m, 0);
  const ordem = [...L].sort((a, b) => (b.q - Math.floor(b.q)) - (a.q - Math.floor(a.q))); for (let i = 0; falta > 0 && L.length; i++, falta--) ordem[i % L.length].m++;
  while (falta < 0) { const m = L.reduce((a, b) => b.m > a.m ? b : a); m.m--; falta++; }
  return L.flatMap(p => Array(p.m).fill(p.k));
}
const cara = r => `<circle class="mo-b" cy="1.6" r="${r}"/><circle class="mo-f" r="${r}"/><circle class="mo-a" r="${r - 3.2}"/><path class="mo-c" d="M3.4 -3.6C2.5 -5 -3.2 -5.3 -3.4 -2.5C-3.5 .4 3.7 -.5 3.6 2.6C3.4 5.5 -2.6 5.2 -3.7 3.5M0 -7V7"/><circle r="${r}" fill="url(#cfLuz)"/>`;
const moeda = (x, y, r, g, c, i) => `<g class="moe mo-${c || 'fora'}" style="--i:${i % 12}"><g transform="translate(${x} ${y}) rotate(${g})">${cara(r)}</g></g>`;
/* as patas e a orelha de trás ficam atrás do vidro; o rosto fica na frente das moedas */
export const porquinho = cores => `<svg class="cofre" viewBox="0 0 320 276" aria-hidden="true"><defs>
    <clipPath id="cfDentro"><path d="${CORPO}"/></clipPath>
    <linearGradient id="cfVidro" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".46"/><stop offset=".45" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#E7D8FF" stop-opacity=".3"/></linearGradient>
    <radialGradient id="cfBorda" cx=".46" cy=".42" r=".62"><stop offset=".72" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></radialGradient>
    <linearGradient id="cfPele" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6EDFF"/><stop offset="1" stop-color="#C6A8FF"/></linearGradient>
    <linearGradient id="cfRosa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC6DA"/><stop offset="1" stop-color="#F58BB1"/></linearGradient>
    <radialGradient id="cfLuz" cx=".34" cy=".26" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".45" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#2A0B66" stop-opacity=".2"/></radialGradient></defs>
  <ellipse class="cf-sombra" cx="158" cy="264" rx="112" ry="9"/>
  <path d="M36 150C14 150 10 128 24 124C36 121 38 138 26 138" fill="none" stroke="url(#cfPele)" stroke-width="7" stroke-linecap="round"/>
  <g fill="url(#cfPele)"><path d="M78 231H112L108 256Q107 262 101 262H87Q81 262 80 256Z"/><path d="M194 234H230L226 256Q225 262 219 262H204Q198 262 197 256Z"/></g>
  <path d="M228 84C230 62 246 48 266 46C268 66 262 86 246 98Z" fill="#B894FA"/>
  <g clip-path="url(#cfDentro)"><path d="${CORPO}" fill="#3B0F8F" opacity=".34"/>${PILHA.map((m, i) => moeda(...m, cores[i], i)).join('')}<path d="${CORPO}" fill="url(#cfVidro)"/><path d="${CORPO}" fill="url(#cfBorda)"/></g>
  <path d="${CORPO}" fill="none" stroke="#fff" stroke-opacity=".82" stroke-width="3"/>
  <path d="M56 138C62 108 86 88 116 82" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="8" stroke-linecap="round"/><circle cx="132" cy="79" r="4" fill="#fff" opacity=".8"/>
  <path d="M190 90C186 66 196 46 214 36C226 52 230 74 220 94Z" fill="url(#cfPele)"/><path d="M200 84C198 68 204 56 213 50C219 60 220 74 214 86Z" fill="url(#cfRosa)"/>
  <rect x="274" y="128" width="32" height="50" rx="15" fill="url(#cfRosa)" transform="rotate(4 290 153)"/><ellipse cx="287" cy="153" rx="3.2" ry="6" fill="#A23A67"/><ellipse cx="297" cy="154" rx="3.2" ry="6" fill="#A23A67"/>
  <circle cx="252" cy="130" r="7.5" fill="#24104F"/><circle cx="254.6" cy="127.4" r="2.5" fill="#fff"/><ellipse cx="246" cy="158" rx="10" ry="7" fill="#FF9DBB" opacity=".75"/><path d="M250 178C255 185 264 186 270 181" fill="none" stroke="#24104F" stroke-width="3.4" stroke-linecap="round"/>
  <rect x="122" y="58" width="56" height="11" rx="5.5" fill="#24104F"/><rect x="122" y="58" width="56" height="11" rx="5.5" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>
  <g class="cf-cai"><clipPath id="cfFenda"><rect x="100" y="0" width="100" height="62"/></clipPath><g clip-path="url(#cfFenda)"><g class="moe mo-r"><g transform="translate(150 44) rotate(8) scale(1.35)">${cara(15)}</g></g></g></g></svg>`;
