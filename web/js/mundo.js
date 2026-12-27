/* O mundo do Tino: a cena desenhada das imagens de postar. O painel tem o formato do rosto do Tino e é ele que segura;
   o morro de moedas, as plantas-moeda, o balão e a lua com o visor se repetem em todas, para reconhecer sem ler a marca.
   Aqui só o desenho (SVG). O texto é escrito por cima em story.js, com a fonte da página. */
export const MUNDOS = {
  noite: { nome: 'Noite', ceu: ['#150838', '#4A1D9E', '#B565F2'], corpo: ['#D3BEFF', '#8B4BF5', '#4C1799'], luz: '#C9A6FF', agua: ['#B07CFF', '#6D28D9'], morro: ['#6A2BC4', '#3A1180', '#22084F'], fita: ['#5EF2C2', '#0B3B2E'], cena: 'noite' },
  jardim: { nome: 'Jardim', ceu: ['#042F36', '#0A7468', '#7BE8B4'], corpo: ['#C9FBE6', '#1FB98A', '#07624D'], luz: '#8BF7CF', agua: ['#3FE0A8', '#0A7A5E'], morro: ['#128A67', '#075545', '#04332E'], fita: ['#FFE08A', '#4A2C00'], cena: 'jardim' },
  sol: { nome: 'Pôr do sol', ceu: ['#3A0F4F', '#C0356F', '#FFB36B'], corpo: ['#FFD0DF', '#F0568A', '#96194F'], luz: '#FFC3A0', agua: ['#FF7FA6', '#C2275F'], morro: ['#A32A62', '#651547', '#3B0B33'], fita: ['#FFE08A', '#4A1A00'], cena: 'sol' },
  mar: { nome: 'Fundo do mar', ceu: ['#071746', '#1B4FC4', '#6FD6F2'], corpo: ['#CDE9FF', '#3A8DF0', '#123F98'], luz: '#A8E6FF', agua: ['#5CC4FF', '#1C5FD0'], morro: ['#1F55B8', '#10317A', '#081C4F'], fita: ['#FF9EC2', '#4A0A2A'], cena: 'mar' },
  ouro: { nome: 'Dourado', ceu: ['#2B1202', '#A3560A', '#FFD98A'], corpo: ['#FFF0BF', '#F0A41E', '#8A4B05'], luz: '#FFE6A3', agua: ['#FFC94D', '#C97A08'], morro: ['#B4690F', '#6B3806', '#3B1D03'], fita: ['#D9C2FF', '#2B0B5E'], cena: 'noite' },
};
const dado = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const n1 = v => +v.toFixed(1);
let U = 0;
/* o contorno do painel, o mesmo do rosto do Tino, usado também na lua, no balão, nas moedas e nos ecos do céu */
const caixa = (x, y, w, h, r, at) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(r)}" ${at}/>`;
const G = (id, cores, d = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${d}>${cores.map((c, i) => `<stop offset="${i / (cores.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;

/* moeda com o rostinho; e = escala (raio 40) */
const moeda = (x, y, e = 1, gira = 0, op = 1) => `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(gira)}) scale(${n1(e * 10) / 10})" opacity="${op}"><circle r="40" cy="5" fill="#9A5A06"/><circle r="40" fill="url(#ouro)"/><circle r="31" fill="none" stroke="#B97410" stroke-width="3.5"/><rect x="-17" y="-16" width="34" height="32" rx="11" fill="#A9650B"/><ellipse cx="-6.5" cy="-2" rx="3.4" ry="4.6" fill="#FFE9AE"/><ellipse cx="6.5" cy="-2" rx="3.4" ry="4.6" fill="#FFE9AE"/><path d="M-6 6Q0 11 6 6" fill="none" stroke="#FFE9AE" stroke-width="2.6" stroke-linecap="round"/><path d="M-28 -16A32 32 0 0 1 -8 -31" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="5" stroke-linecap="round"/></g>`;
const pilha = (x, y, n, e = 1) => `<g transform="translate(${x} ${y}) scale(${e})">${Array.from({ length: n }, (_, i) => { const yy = -i * 19, dx = [0, 5, -4, 3, -2, 6][i % 6]; return `<g transform="translate(${dx} ${yy})"><path d="M-46 -10V4C-46 14 -25 21 0 21S46 14 46 4V-10Z" fill="#B06B0A"/><path d="M-38 0v11M-22 6v11M-6 8v11M10 8v11M26 5v11M40 -1v9" stroke="#7E4703" stroke-width="3" opacity=".6"/><ellipse cy="-10" rx="46" ry="17" fill="url(#ouro)"/><ellipse cy="-10" rx="33" ry="11" fill="none" stroke="#B97410" stroke-width="3"/></g>`; }).join('')}</g>`;
const estrela = (x, y, r, c = '#fff', op = 1) => `<path transform="translate(${n1(x)} ${n1(y)}) scale(${n1(r)})" opacity="${op}" fill="${c}" d="M0 -1C.12 -.25 .25 -.12 1 0C.25 .12 .12 .25 0 1C-.12 .25 -.25 .12 -1 0C-.25 -.12 -.12 -.25 0 -1Z"/>`;
const nuvem = (x, y, e, c = '#fff', op = .2) => `<g transform="translate(${x} ${y}) scale(${e})" fill="${c}" opacity="${op}"><rect x="-120" y="-10" width="240" height="60" rx="30"/><rect x="-70" y="-56" width="104" height="100" rx="42"/><rect x="0" y="-34" width="84" height="80" rx="36"/></g>`;
/* a planta que dá moeda */
const planta = (x, y, e = 1, vira = 1) => `<g transform="translate(${x} ${y}) scale(${e * vira} ${e})"><path d="M0 0C-6 -50 10 -86 2 -138" fill="none" stroke="#0B6B4F" stroke-width="13" stroke-linecap="round"/><path d="M0 -36C-46 -34 -72 -62 -76 -96C-36 -98 -4 -78 0 -36Z" fill="url(#folha)"/><path d="M4 -66C44 -62 74 -84 82 -118C42 -124 8 -106 4 -66Z" fill="url(#folha)"/><path d="M-62 -84Q-26 -66 -2 -40M70 -108Q34 -92 6 -70" stroke="#CFFFEA" stroke-opacity=".5" stroke-width="4" fill="none"/>${moeda(2, -166, .85, -8)}</g>`;
/* balão de ar com a cara do Tino */
const balao = (x, y, e, c) => `<g transform="translate(${x} ${y}) scale(${e})"><path d="M-44 74L-24 128M44 74L24 128M0 80V128" stroke="#fff" stroke-opacity=".7" stroke-width="4"/>${caixa(-30, 124, 60, 44, 14, 'fill="#8A4B05"')}${caixa(-30, 124, 60, 14, 7, 'fill="#D08A1E"')}${caixa(-82, -86, 164, 168, 56, `fill="${c[1]}"`)}${caixa(-52, -86, 104, 168, 48, `fill="${c[0]}" opacity=".55"`)}${caixa(-22, -86, 44, 168, 20, `fill="${c[1]}" opacity=".7"`)}${caixa(-52, -50, 104, 88, 32, 'fill="#1E0B36"')}<ellipse cx="-17" cy="-10" rx="7" ry="10" fill="#fff"/><ellipse cx="17" cy="-10" rx="7" ry="10" fill="#fff"/><path d="M-12 10Q0 21 12 10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M-40 -20V-26Q-40 -38 -28 -38" stroke="#fff" stroke-opacity=".5" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
const cristal = (x, y, e, c) => `<g transform="translate(${x} ${y}) scale(${e})"><path d="M-30 0L-44 -70L-18 -128L10 -74L4 0Z" fill="${c[1]}"/><path d="M-18 -128L10 -74L4 0L-14 0Z" fill="${c[2]}"/><path d="M8 0L14 -52L38 -86L54 -46L44 0Z" fill="${c[0]}" opacity=".9"/><path d="M38 -86L54 -46L44 0H30Z" fill="${c[1]}"/></g>`;
const alga = (x, y, e, c) => `<g transform="translate(${x} ${y}) scale(${e})" fill="none" stroke-linecap="round" stroke-width="20"><path d="M0 0C-40 -50 34 -92 0 -148C-20 -186 10 -206 6 -226" stroke="${c[0]}"/><path d="M46 0C20 -40 70 -70 48 -116C36 -142 60 -156 56 -170" stroke="${c[1]}"/></g>`;
const predio = (x, y, w, h, c, r) => `${caixa(x, y - h, w, h + 40, 20, `fill="${c}"`)}${caixa(x + w / 2 - 13, y - h - 13, 26, 18, 7, `fill="${c}"`)}${Array.from({ length: Math.floor(h / 46) * 2 }, (_, i) => r() > .42 ? caixa(x + 16 + (i % 2) * (w - 54), y - h + 24 + Math.floor(i / 2) * 44, 22, 26, 7, `fill="#FFE39A" opacity="${n1(.45 + r() * .5)}"`) : '').join('')}`;
const chamaD = 'M0 -92C14 -58 50 -40 50 6C50 36 28 56 0 56S-50 36 -50 6C-50 -18 -34 -30 -28 -52C-16 -44 -10 -34 -10 -24C4 -42 6 -68 0 -92Z';
const chama = (x, y, e, c) => `<g transform="translate(${x} ${y}) scale(${e})"><path d="${chamaD}" fill="${c[1]}"/><path d="${chamaD}" transform="translate(0 16) scale(.66)" fill="${c[0]}"/><path d="${chamaD}" transform="translate(0 28) scale(.34)" fill="#fff"/></g>`;

/* o Tino que segura o painel: 300 x 330, pés em y = 330 */
const OLHOS = {
  feliz: '<ellipse cx="116" cy="146" rx="17" ry="22" fill="#fff"/><ellipse cx="184" cy="146" rx="17" ry="22" fill="#fff"/><circle cx="118" cy="141" r="10" fill="#160A28"/><circle cx="186" cy="141" r="10" fill="#160A28"/><circle cx="122" cy="136" r="4" fill="#fff"/><circle cx="190" cy="136" r="4" fill="#fff"/><path d="M122 182Q150 212 178 182Z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/><path d="M136 196Q150 187 164 196Q150 208 136 196Z" fill="#F0568A"/>',
  uau: '<path d="M98 150Q116 122 134 150M166 150Q184 122 202 150" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path d="M118 178H182Q180 216 150 216T118 178Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M132 206Q150 190 168 206Q150 218 132 206Z" fill="#F0568A"/>',
  forca: '<ellipse cx="116" cy="150" rx="17" ry="20" fill="#fff"/><ellipse cx="184" cy="150" rx="17" ry="20" fill="#fff"/><circle cx="120" cy="150" r="10" fill="#160A28"/><circle cx="180" cy="150" r="10" fill="#160A28"/><path d="M96 124L130 134M204 124L170 134" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="M122 192Q150 208 178 186" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/>',
};
const ADERECO = {
  coroa: '<path d="M92 44L82 -28L120 6L150 -46L180 6L218 -28L208 44Z" fill="url(#ouro)" stroke="#9A5A06" stroke-width="5" stroke-linejoin="round"/><circle cx="150" cy="22" r="11" fill="#F0568A"/><circle cx="112" cy="26" r="7" fill="#5EF2C2"/><circle cx="188" cy="26" r="7" fill="#5EF2C2"/>',
  festa: '<path d="M108 44L156 -72L196 40Z" fill="#F0568A"/><path d="M121 12L186 8M134 -20L175 -22" stroke="#FFE08A" stroke-width="13"/><circle cx="156" cy="-74" r="18" fill="#5EF2C2"/>',
  oculos: '<path d="M40 88H260" stroke="#3B1D03" stroke-width="20"/><rect x="74" y="40" width="70" height="58" rx="26" fill="#9BE7FF" stroke="#8A4B05" stroke-width="10"/><rect x="156" y="40" width="70" height="58" rx="26" fill="#9BE7FF" stroke="#8A4B05" stroke-width="10"/><path d="M90 66L108 52M172 66L190 52" stroke="#fff" stroke-width="7" stroke-linecap="round"/>',
  faixa: '<path d="M36 78Q150 52 264 78V108Q150 82 36 108Z" fill="#E5344F"/><path d="M262 82L312 60L300 92L320 112L262 108Z" fill="#B71F3A"/>',
  broto: '<path d="M150 40C148 10 152 -6 150 -30" stroke="#0B6B4F" stroke-width="11" fill="none" stroke-linecap="round"/><path d="M150 -20C108 -18 88 -44 86 -72C122 -76 150 -56 150 -20Z" fill="url(#folha)"/><path d="M150 -8C190 -8 212 -32 216 -62C178 -66 152 -44 150 -8Z" fill="url(#folha)"/>',
  medalha: '',
  estrela: '<path d="M150 -58L168 -18L212 -14L179 14L189 56L150 34L111 56L121 14L88 -14L132 -18Z" fill="url(#ouro)" stroke="#9A5A06" stroke-width="5" stroke-linejoin="round"/>',
  nenhum: '',
};
function tinao(id, c, cara, aderece) {
  return `<g><ellipse cx="150" cy="332" rx="150" ry="20" fill="#000" opacity=".3"/>${aderece === 'faixa' || aderece === 'coroa' ? '<path d="M66 150C10 210 6 280 -14 318C70 300 230 300 314 318C294 280 290 210 234 150Z" fill="#C21E4B"/><path d="M66 150C40 210 36 270 30 312M234 150C260 210 264 270 270 312" stroke="#8B0F33" stroke-width="7" fill="none"/>' : ''}
    <path d="M48 176C-6 140 -16 40 0 -90" fill="none" stroke="${c[2]}" stroke-width="42" stroke-linecap="round"/><path d="M46 172C-2 138 -12 40 2 -90" fill="none" stroke="${c[1]}" stroke-width="30" stroke-linecap="round"/><path d="M252 176C306 140 330 40 320 -90" fill="none" stroke="${c[2]}" stroke-width="42" stroke-linecap="round"/><path d="M254 172C302 138 326 40 318 -90" fill="none" stroke="${c[1]}" stroke-width="30" stroke-linecap="round"/>
    ${caixa(76, 266, 54, 62, 22, `fill="${c[2]}"`)}${caixa(170, 266, 54, 62, 22, `fill="${c[2]}"`)}${caixa(64, 302, 72, 30, 15, `fill="${c[1]}"`)}${caixa(164, 302, 72, 30, 15, `fill="${c[1]}"`)}${caixa(108, 22, 84, 34, 16, `fill="${c[1]}"`)}
    ${caixa(30, 40, 240, 240, 80, `fill="${c[2]}"`)}${caixa(30, 34, 240, 238, 80, `fill="url(#${id})"`)}<path d="M46 124V112Q46 50 108 50H150" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="11" stroke-linecap="round"/>
    ${caixa(56, 64, 188, 180, 56, 'fill="#1B0A33"')}${caixa(56, 64, 188, 180, 56, `fill="none" stroke="${c[2]}" stroke-opacity=".6" stroke-width="5"`)}<path d="M74 122V116Q74 84 106 84" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="9" stroke-linecap="round"/>
    <ellipse cx="88" cy="182" rx="13" ry="8" fill="${c[1]}"/><ellipse cx="212" cy="182" rx="13" ry="8" fill="${c[1]}"/>${OLHOS[cara] || OLHOS.feliz}${ADERECO[aderece] || ''}</g>`;
}

/* no formato de feed a cena inteira encolhe e sobe */
export const ajuste = H => H === 1920 ? { s: 1, x: 0, y: 0 } : { s: .84, x: 86, y: -118 };
/* o painel: onde o texto entra. Em coordenadas da imagem de 1080 x 1920 */
export const PAINEL = { x: 128, y: 322, w: 824, h: 724, r: 150 };
/* o: { mundo, ceu?, nivel (0 a 1 ou null), cara, aderece, chama: [c1, c2]?, semente } */
export function cenaMundo(o, H = 1920) {
  const M = { ...MUNDOS[o.mundo] || MUNDOS.noite, ...(o.cores || {}) }, c = M.corpo, r = dado(o.semente || 77), k = `m${++U}`, P = PAINEL, f = o.nivel == null ? null : Math.max(0, Math.min(1, o.nivel));
  const T = ajuste(H);
  const S = [];
  S.push(`<defs>${G(k + 'c', M.ceu)}${G(k + 'b', c, 'x1="0" y1="0" x2="1" y2="1"')}${G(k + 'm', M.morro)}${G(k + 'a', M.agua)}${G('ouro', ['#FFF1B0', '#FFC53D', '#E08A0A'], 'x1="0" y1="0" x2="1" y2="1"')}${G('folha', ['#7BF5BE', '#149A6E'], 'x1="0" y1="0" x2="1" y2="1"')}<radialGradient id="${k}l"><stop offset="0" stop-color="${M.luz}" stop-opacity=".95"/><stop offset=".45" stop-color="${M.luz}" stop-opacity=".32"/><stop offset="1" stop-color="${M.luz}" stop-opacity="0"/></radialGradient><radialGradient id="${k}t" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#35155F"/><stop offset="1" stop-color="#0E0420"/></radialGradient><clipPath id="${k}v">${caixa(P.x, P.y, P.w, P.h, P.r, '')}</clipPath></defs>`);
  S.push(`<rect width="1080" height="${H}" fill="url(#${k}c)"/>`);
  S.push(`<g transform="translate(${T.x} ${T.y}) scale(${T.s})">`);
  /* ecos do rosto do Tino se abrindo atrás do painel */
  for (let i = 7; i > 0; i--) { const e = i * 92; S.push(caixa(P.x - 60 - e, P.y - 60 - e, P.w + 120 + e * 2, P.h + 120 + e * 2, P.r + 50 + e * .62, `fill="${M.luz}" fill-opacity="${i % 2 ? .07 : .025}" stroke="#fff" stroke-opacity="${(.3 - i * .034).toFixed(2)}" stroke-width="3"`)); }
  S.push(`<ellipse cx="540" cy="${P.y + 390}" rx="700" ry="660" fill="url(#${k}l)" opacity=".5"/>`);
  /* o céu de cada mundo */
  if (M.cena === 'sol') S.push(`<circle cx="540" cy="1330" r="430" fill="#FFE3A3" opacity=".5"/><circle cx="540" cy="1330" r="350" fill="#FFF3CF" opacity=".5"/>`);
  if (M.cena === 'mar') for (let i = 0; i < 30; i++) { const R = 8 + r() * 26; S.push(`<circle cx="${n1(r() * 1080)}" cy="${n1(120 + r() * 1300)}" r="${n1(R)}" fill="#fff" fill-opacity=".09" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>`); }
  else { S.push(nuvem(120, 1180, 1.25, '#fff', .16) + nuvem(980, 1110, 1.05, '#fff', .2) + nuvem(905, 236, .62, '#fff', .16)); }
  for (let i = 0; i < 46; i++) S.push(estrela(r() * 1080, 30 + r() * 1230, 4 + r() * 15, i % 5 ? '#fff' : '#FFE39A', n1(.35 + r() * .6)));
  if (M.cena === 'noite') { let x = -120; while (x < 1200) { const w = 84 + r() * 64, h = 150 + r() * 230; if (x < 250 || x > 700) S.push(predio(x, 1590, w, h, x % 2 > 1 ? M.morro[0] : M.morro[1], r)); x += w + 10; } }
  /* balões e moedas no ar */
  S.push(balao(104, 1214, .74, [c[0], '#F0568A']) + balao(990, 1236, .6, ['#D9FFF0', '#17A67C']));
  const ar = [[58, 420, .9, -18], [1024, 520, 1.1, 20], [44, 790, .7, 24], [1040, 850, .8, -12], [168, 1070, .62, 14], [926, 1086, .7, -24], [70, 250, .62, 30], [842, 1160, .5, 12]];
  ar.forEach(([x, y, e, g]) => S.push(moeda(x, y, e, g)));
  /* confete com o formato do Tino */
  const cf = ['#5EF2C2', '#FFD15C', '#FF7FB0', '#7CC8FF', '#fff']; for (let i = 0; i < 40; i++) { const x = r() * 1080, y = 90 + r() * 1200, t = 9 + r() * 15; if (x > 150 && x < 930 && y > 330 && y < 1040) continue; S.push(`<rect x="${n1(x)}" y="${n1(y)}" width="${n1(t)}" height="${n1(t * .92)}" rx="${n1(t * .32)}" fill="${cf[i % 5]}" opacity=".9" transform="rotate(${n1(r() * 90)} ${n1(x)} ${n1(y)})"/>`); }
  /* os morros */
  const y0 = 1560;
  S.push(`<path d="M-200 ${y0 - 20}Q220 ${y0 - 170} 520 ${y0 - 60}T1300 ${y0 - 90}V2300H-200Z" fill="${M.morro[0]}" opacity=".75"/><path d="M-200 ${y0 + 110}Q300 ${y0 - 110} 560 ${y0 - 20}T1300 ${y0 + 10}V2300H-200Z" fill="url(#${k}m)"/><path d="M-200 ${y0 + 110}Q300 ${y0 - 110} 560 ${y0 - 20}T1300 ${y0 + 10}" fill="none" stroke="${M.luz}" stroke-opacity=".55" stroke-width="6"/>`);
  const v = M.cena === 'mar' ? [alga(70, y0 + 50, 1.1, ['#1FC79A', '#0E7F78']), alga(960, y0 + 30, 1, ['#FF7FB0', '#C2306F']), cristal(228, y0 + 6, .8, c)] : M.cena === 'noite' ? [planta(92, y0 + 34, .98), planta(990, y0 + 20, .9, -1), cristal(224, y0 + 8, .86, c)] : [planta(82, y0 + 34, 1.1), planta(1000, y0 + 18, 1.05, -1), planta(226, y0 - 8, .66)];
  S.push(...v, pilha(850, y0 + 10, 6, .95), pilha(764, y0 + 44, 3, .95), pilha(318, y0 + 30, 4, .9), moeda(392, y0 + 40, .75, 16), moeda(922, y0 + 56, .8, -14));
  for (let i = 0; i < 15; i++) S.push(moeda(-60 + i * 88 + r() * 40, 1690 + r() * 190, .5 + r() * .5, r() * 60 - 30, 1), i % 3 ? '' : estrela(r() * 1080, 1620 + r() * 240, 12, M.luz, .8));
  /* quem segura, por trás do painel só as mãos aparecem na frente */
  S.push(`<g transform="translate(${o.aderece === 'estrela' || o.aderece === 'coroa' || o.aderece === 'festa' || o.aderece === 'broto' ? '390 1190' : '378 1158'}) scale(${o.aderece && !['nenhum', 'faixa', 'oculos', 'medalha'].includes(o.aderece) ? 1 : 1.08})">${tinao(k + 'b', c, o.cara, o.aderece)}</g>`);
  /* o painel */
  S.push(caixa(P.x - 44, P.y - 22, P.w + 88, P.h + 88, P.r + 40, 'fill="#000" opacity=".26"'), caixa(400, P.y - 84, 280, 84, 36, `fill="${c[1]}"`), caixa(424, P.y - 74, 150, 14, 7, 'fill="#fff" opacity=".5"'), caixa(P.x - 48, P.y - 40, P.w + 96, P.h + 92, P.r + 42, `fill="${c[2]}"`), caixa(P.x - 48, P.y - 50, P.w + 96, P.h + 92, P.r + 42, `fill="url(#${k}b)"`));
  S.push(`<path d="M${P.x - 18} ${P.y + 210}V${P.y + 130}Q${P.x - 18} ${P.y - 20} ${P.x + 140} ${P.y - 20}H${P.x + 300}" fill="none" stroke="#fff" stroke-opacity=".72" stroke-width="15" stroke-linecap="round"/><circle cx="${P.x + 344}" cy="${P.y - 20}" r="8" fill="#fff" opacity=".72"/>`);
  S.push(caixa(P.x - 8, P.y - 8, P.w + 16, P.h + 16, P.r + 8, `fill="${c[2]}"`), caixa(P.x, P.y, P.w, P.h, P.r, `fill="url(#${k}t)"`));
  S.push(`<g clip-path="url(#${k}v)">`);
  for (let yy = P.y + 22; yy < P.y + P.h; yy += 34) for (let xx = P.x + 18; xx < P.x + P.w; xx += 34) S.push(`<circle cx="${xx}" cy="${yy}" r="2.2" fill="#fff" opacity=".07"/>`);
  if (f != null) { const ny = P.y + P.h * (1 - Math.max(.05, f)) + (f >= 1 ? -60 : 0), onda = (y, a) => { let p = `M${P.x - 20} ${n1(y)}`; for (let i = 0; i < 6; i++) p += `q36 ${i % 2 ? a : -a} 72 0t72 0`; return `${p}V${P.y + P.h + 20}H${P.x - 20}Z`; };
    S.push(`<path d="${onda(ny - 16, 26)}" fill="${M.agua[0]}" opacity=".35"/><path d="${onda(ny, 20)}" fill="url(#${k}a)" opacity=".78"/>`);
    for (let i = 0; i < 12; i++) { const yy = ny + 40 + r() * (P.y + P.h - ny); S.push(`<circle cx="${n1(P.x + 40 + r() * (P.w - 80))}" cy="${n1(yy)}" r="${n1(5 + r() * 11)}" fill="#fff" opacity=".2"/>`); } }
  if (o.chama) S.push(`<g opacity=".34">${chama(540, P.y + 420, 5.4, o.chama)}</g>`);
  S.push(`</g><path d="M${P.x + 44} ${P.y + 210}V${P.y + 160}Q${P.x + 44} ${P.y + 44} ${P.x + 160} ${P.y + 44}" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="16" stroke-linecap="round"/>`);
  /* as bochechas acesas do painel e as mãos do Tino por cima da borda */
  S.push(`<ellipse cx="${P.x - 24}" cy="${P.y + 470}" rx="12" ry="26" fill="${M.fita[0]}"/><ellipse cx="${P.x + P.w + 24}" cy="${P.y + 470}" rx="12" ry="26" fill="${M.fita[0]}"/>`);
  for (const x of [370, 710]) S.push(caixa(x - 42, P.y + P.h + 2, 84, 74, 34, `fill="${c[2]}"`), caixa(x - 42, P.y + P.h - 6, 84, 72, 34, `fill="${c[1]}"`), `<path d="M${x - 14} ${P.y + P.h + 8}v26M${x + 14} ${P.y + P.h + 8}v26" stroke="${c[2]}" stroke-width="6" stroke-linecap="round"/>`);
  S.push('</g>');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${H}" viewBox="0 0 1080 ${H}">${S.join('')}</svg>`;
}

/* o fundo do quadro do Tino a dois: o mesmo mundo, deitado. tipo: casal, familia ou ape */
export function fundoCasa(tipo) {
  const k = `f${++U}`, r = dado(tipo === 'casal' ? 31 : 58), M = { casal: ['#2A0A5E', '#8F1D74', '#F0609A', '#7A1558', '#4A0B45', '#FFB3D1'], familia: ['#2A0A5E', '#8A2A5C', '#F08A4B', '#7A3418', '#4A1C14', '#FFD08A'], ape: ['#170A4A', '#25408F', '#25A98F', '#0D5A5C', '#073A42', '#9BF5DC'] }[tipo], S = [];
  S.push(`<defs>${G(k, M.slice(0, 3))}${G('ouro', ['#FFF1B0', '#FFC53D', '#E08A0A'], 'x1="0" y1="0" x2="1" y2="1"')}${G('folha', ['#7BF5BE', '#149A6E'], 'x1="0" y1="0" x2="1" y2="1"')}</defs><rect width="1200" height="560" fill="url(#${k})"/>`);
  for (let i = 6; i > 0; i--) S.push(caixa(300 - i * 74, 200 - i * 74, i * 148, i * 148, 40 + i * 24, `fill="#fff" fill-opacity="${i % 2 ? .045 : .015}" stroke="#fff" stroke-opacity="${(.22 - i * .025).toFixed(2)}" stroke-width="2"`));
  S.push(`<circle cx="470" cy="96" r="34" fill="#FFF3CF" opacity=".92"/><circle cx="458" cy="90" r="6" fill="#E9CF96" opacity=".6"/><circle cx="480" cy="106" r="9" fill="#E9CF96" opacity=".6"/>`, nuvem(150, 96, .5, '#fff', .16), nuvem(620, 60, .44, '#fff', .14), nuvem(960, 210, .5, '#fff', .1));
  for (let i = 0; i < 44; i++) S.push(estrela(r() * 1200, r() * 380, 3 + r() * 8, i % 4 ? '#fff' : '#FFE39A', n1(.3 + r() * .6)));
  let x = 660; while (x < 1220) { const w = 62 + r() * 44, h = 90 + r() * 130; S.push(`<g opacity=".5">${predio(x, 500, w, h, M[4], r)}</g>`); x += w + 8; }
  S.push(`<path d="M-20 440Q220 350 520 430T1220 400V600H-20Z" fill="${M[3]}" opacity=".8"/><path d="M-20 500Q300 400 640 480T1220 470V600H-20Z" fill="${M[4]}"/><path d="M-20 500Q300 400 640 480T1220 470" fill="none" stroke="${M[5]}" stroke-opacity=".5" stroke-width="3"/>`);
  S.push(planta(44, 520, .62), planta(566, 500, .56, -1), pilha(118, 540, 4, .5), pilha(512, 532, 5, .52), pilha(466, 546, 2, .52), moeda(168, 546, .42, 14), balao(82, 170, .42, [M[5], '#8B4BF5']), balao(560, 130, .34, ['#D9FFF0', '#17A67C']), moeda(610, 270, .36, 20), moeda(28, 320, .34, 24));
  return `<svg xmlns="http://www.w3.org/2000/svg" class="dz-fundo" viewBox="0 0 1200 560" preserveAspectRatio="xMinYMax slice" aria-hidden="true">${S.join('')}</svg>`;
}
