/* Os tipos do Tino a dois (casal, família, apê) e o Tino pequeno de cada cor, usado na foto do perfil. */
export const TIPOS = {
  casal: { nome: 'Casal', icone: 'coracao', casa: 'Nosso cantinho', titulo: 'O sonho de vocês, guardado a dois', texto: 'Cada um no seu celular, os dois enchendo o mesmo Tino.', convite: 'Bora guardar juntos no Tino? Abre este link e escolhe o que quer mostrar:', quem: 'com quem você ama', ideias: [['aviao', 'Viagem a dois'], ['coracao', 'Casamento'], ['casa', 'Nosso apê'], ['garfo', 'Jantar especial']] },
  familia: { nome: 'Família', icone: 'casa', casa: 'Nossa família', titulo: 'A família inteira no mesmo sonho', texto: 'Cada um no seu celular, todo mundo enchendo o mesmo Tino.', convite: 'Bora cuidar do dinheiro da casa juntos no Tino? Abre este link e escolhe o que quer mostrar:', quem: 'com a sua família', ideias: [['aviao', 'Férias em família'], ['festa', 'Festa de aniversário'], ['carro', 'Carro'], ['livro', 'Material da escola']] },
  ape: { nome: 'Apê', icone: 'pessoas', casa: 'Nosso apê', titulo: 'O apê em dia, sem climão', texto: 'Cada um no seu celular, e a conta da casa certa para todos.', convite: 'Bora dividir as contas do apê no Tino? Abre este link e escolhe o que quer mostrar:', quem: 'com quem mora com você', ideias: [['casa', 'Sofá novo'], ['tv', 'TV da sala'], ['festa', 'Festa do apê'], ['raio', 'Air fryer']] },
};
/* a cor de cada pessoa: clara, forte. A clara tem contraste com o fundo escuro do quadro */
export const CORES = [['#C9B4FF', '#7C3AED'], ['#FFB0D2', '#E0428A'], ['#FFDD94', '#E08A0A'], ['#93F5D7', '#12A07A'], ['#A5DBFF', '#2284D8'], ['#FFBFA3', '#E2683C']];
let N = 0;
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
