/* A logo escrita à mão. O pingo do i é a moeda. Área: de (2, 2), 136 por 56. */
export const TRACOS = ['M7 40C16 35 23 21 25 7C20 21 16 37 19.5 46C23 54 34 45 41 29C38 38 36.5 47 41 50C46 53 54 42 58 29C58 37 56 45 54 52C58 40 66 28 73 29C80 30.5 72 44 76 50C80 54 88 47 93 38C97 29 108 25.5 113.5 32C119 40 113 52 103 52C93 52 91 41 98 34.5C105 29 118 38 133 28', 'M8 23.5C20 23 32 20.5 41.5 15.5'];
/* desenha num canvas, com a largura w e o centro em (cx, cy) */
export function logoNoCanvas(x, cx, cy, w, cor = '#fff') {
  const e = w / 136; x.save(); x.translate(cx - w / 2, cy - 28 * e); x.scale(e, e); x.translate(-2, -2);
  x.strokeStyle = cor; x.lineWidth = 6.8; x.lineCap = x.lineJoin = 'round'; TRACOS.forEach(d => x.stroke(new Path2D(d)));
  const disco = (y, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(52, y, r, 0, 7); x.fill(); }; disco(13, 6.2, '#C27C0E'); disco(12.2, 5.6, '#FFC64F');
  x.strokeStyle = '#C27C0E'; x.lineWidth = 1.3; x.beginPath(); x.arc(52, 12.2, 3.47, 0, 7); x.stroke(); x.restore();
}
