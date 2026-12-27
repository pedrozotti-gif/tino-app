/* O desenho do Tino a dois: um Tino de cada cor por pessoa. No casal, um coração enche com o sonho de vocês; na família e no apê, a casa. */
export const TIPOS = {
  casal: { nome: 'Casal', icone: 'coracao', casa: 'Nosso cantinho', titulo: 'O sonho de vocês, guardado a dois', texto: 'Cada um no seu Tino, os dois enchendo o mesmo coração.', convite: 'Bora guardar juntos no Tino? Abre este link e escolhe o que quer mostrar:', quem: 'com quem você ama', ideias: [['aviao', 'Viagem a dois'], ['coracao', 'Casamento'], ['casa', 'Nosso apê'], ['garfo', 'Jantar especial']] },
  familia: { nome: 'Família', icone: 'casa', casa: 'Nossa família', titulo: 'A família inteira no mesmo sonho', texto: 'Cada um no seu Tino, todo mundo enchendo a mesma casa.', convite: 'Bora cuidar do dinheiro da casa juntos no Tino? Abre este link e escolhe o que quer mostrar:', quem: 'com a sua família', ideias: [['aviao', 'Férias em família'], ['festa', 'Festa de aniversário'], ['carro', 'Carro'], ['livro', 'Material da escola']] },
  ape: { nome: 'Apê', icone: 'pessoas', casa: 'Nosso apê', titulo: 'O apê em dia, sem climão', texto: 'Cada um no seu Tino, e a conta da casa certa para todos.', convite: 'Bora dividir as contas do apê no Tino? Abre este link e escolhe o que quer mostrar:', quem: 'com quem mora com você', ideias: [['casa', 'Sofá novo'], ['tv', 'TV da sala'], ['festa', 'Festa do apê'], ['raio', 'Air fryer']] },
};
/* a cor de cada pessoa: clara, forte. A clara tem contraste com o fundo escuro do quadro */
export const CORES = [['#C9B4FF', '#7C3AED'], ['#FFB0D2', '#E0428A'], ['#FFDD94', '#E08A0A'], ['#93F5D7', '#12A07A'], ['#A5DBFF', '#2284D8'], ['#FFBFA3', '#E2683C']];
let N = 0;
const CORACAO = 'M0 38C-30 16 -46 0 -46 -18C-46 -34 -34 -44 -21 -44C-11 -44 -4 -39 0 -31C4 -39 11 -44 21 -44C34 -44 46 -34 46 -18C46 0 30 16 0 38Z';
const coracaozinho = (x, y, e, c) => `<g transform="translate(${x} ${y}) scale(${e})"><path class="cs-sobe" d="${CORACAO}" fill="${c}"/></g>`;
/* um Tino de 100 por 104, com os pés em y = 104 */
function tino(i, x, y, e, gira = 0, olha = 0) {
  const [a, b] = CORES[i % CORES.length], id = `cs${++N}`;
  return `<g transform="translate(${x} ${y}) rotate(${gira} ${50 * e} ${100 * e}) scale(${e})"><g class="cs-tino" style="animation-delay:${-i * .7}s"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect x="22" y="90" width="18" height="14" rx="6" fill="${b}"/><rect x="60" y="90" width="18" height="14" rx="6" fill="${b}"/><rect x="34" y="2" width="32" height="12" rx="6" fill="${a}"/><rect x="6" y="8" width="88" height="88" rx="28" fill="url(#${id})"/><rect x="16" y="18" width="68" height="68" rx="20" fill="#25103F"/>
    <path d="M25 40V36Q25 27 34 27" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/><g class="cs-olhos"><ellipse cx="38" cy="47" rx="7" ry="8.5" fill="#fff"/><ellipse cx="62" cy="47" rx="7" ry="8.5" fill="#fff"/><circle cx="${38 + olha}" cy="48" r="4" fill="#160A28"/><circle cx="${62 + olha}" cy="48" r="4" fill="#160A28"/></g>
    <ellipse cx="29" cy="61" rx="5" ry="3.2" fill="${a}" opacity=".85"/><ellipse cx="71" cy="61" rx="5" ry="3.2" fill="${a}" opacity=".85"/><path d="M40 61Q50 71 60 61" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g></g>`;
}
/* um Tino só, para o perfil */
export const tinoSozinho = i => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -4 112 112" aria-hidden="true">${tino(i, 0, 0, 1)}</svg>`;
/* f: de 0 a 1, quanto do sonho já está guardado. null = ainda sem sonho */
export function cena(tipo, n, f, rotulo) {
  const id = `ce${++N}`, pct = f == null ? null : Math.floor(f * 100 + 1e-6), nivel = f == null ? .45 : f <= 0 ? 0 : Math.max(.06, f), q = Math.max(1, Math.min(6, n));
  const num = (x, y, t) => pct == null ? '' : `<text x="${x}" y="${y}" text-anchor="middle" class="cs-num" font-size="${t}">${pct}%</text>`;
  const fila = (e, y) => { const passo = Math.min(100 * e + 8, 286 / q), x0 = 200 - passo * q / 2 + (passo - 100 * e) / 2; return Array.from({ length: q }, (_, i) => tino(i, x0 + passo * i, y, e, 0, i < q / 2 ? 2 : -2)).join(''); };
  let s;
  if (tipo === 'casal' && q <= 2) {
    const topo = 22, alt = 100;
    s = `<ellipse cx="200" cy="250" rx="140" ry="9" fill="#000" opacity=".22"/>${coracaozinho(66, 74, .22, '#FFB0D2')}${coracaozinho(338, 58, .28, '#FFB0D2')}${coracaozinho(300, 24, .15, '#C9B4FF')}${coracaozinho(104, 28, .16, '#C9B4FF')}
      <g class="cs-bate"><g transform="translate(200 74) scale(1.22)"><clipPath id="${id}"><rect x="-50" y="${(-46 + (1 - nivel) * 86).toFixed(1)}" width="100" height="90"/></clipPath><path d="${CORACAO}" fill="#fff" fill-opacity=".16" stroke="#fff" stroke-opacity=".9" stroke-width="3.5"/><path d="${CORACAO}" fill="#FF6FA9" clip-path="url(#${id})"/></g>${num(200, 80, 27)}</g>
      ${q === 2 ? `<path d="M168 208Q200 228 232 208" fill="none" stroke="#FFD9EA" stroke-width="9" stroke-linecap="round"/>${tino(0, 52, 122, 1.22, 5, 4)}${tino(1, 226, 122, 1.22, -5, -4)}` : `${tino(0, 52, 122, 1.22, 5, 4)}<rect x="232" y="134" width="110" height="110" rx="34" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-dasharray="8 9"/><path d="M287 174v30M272 189h30" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`}`;
  } else {
    const casa = 'M190 22Q200 14 210 22L350 122Q360 130 352 140H336V232Q336 246 322 246H78Q64 246 64 232V140H48Q40 130 50 122Z';
    s = `<ellipse cx="200" cy="251" rx="165" ry="8" fill="#000" opacity=".22"/><clipPath id="${id}"><rect x="30" y="${(16 + (1 - nivel) * 230).toFixed(1)}" width="340" height="232"/></clipPath><path d="${casa}" fill="#fff" fill-opacity=".13" stroke="#fff" stroke-opacity=".85" stroke-width="3.5" stroke-linejoin="round"/><path d="${casa}" fill="${tipo === 'ape' ? '#2CC9A0' : '#FFB84D'}" fill-opacity=".5" clip-path="url(#${id})"/>
      ${pct == null ? `<g transform="translate(200 84) scale(.5)"><g class="cs-bate"><path d="${CORACAO}" fill="#fff"/></g></g>` : num(200, 100, 34)}${fila(q <= 2 ? 1.12 : q === 3 ? .92 : q === 4 ? .74 : .58, q <= 2 ? 128 : q === 3 ? 148 : q === 4 ? 167 : 184)}`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" class="cs-cena" viewBox="0 0 400 262" role="img" aria-label="${rotulo}">${s}</svg>`;
}
/* os corações (ou moedas) que sobem quando alguém guarda. Só enfeite: some sozinho */
export function chuva(tipo, muito) {
  const el = document.querySelector('.dz-palco'); if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const d = document.createElement('div'); d.className = 'dz-chuva'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = Array.from({ length: muito ? 26 : 12 }, (_, i) => `<svg viewBox="-50 -50 100 100" style="left:${6 + (i * 37) % 88}%;width:${16 + (i * 7) % 18}px;animation-delay:${(i * 53) % 600}ms">${tipo === 'casal' ? `<path d="${CORACAO}" fill="${CORES[i % 3][0]}"/>` : `<circle r="42" fill="${CORES[i % 6][0]}"/><circle r="27" fill="none" stroke="${CORES[i % 6][1]}" stroke-width="7"/>`}</svg>`).join('');
  el.append(d); setTimeout(() => d.remove(), 2600);
}
