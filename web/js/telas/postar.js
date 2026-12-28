/* "Postar": transforma um momento do app numa imagem de story. Só porcentagens e contagens, nunca valores em reais. */
import { plural, nomeMes } from '../util.js';
import { S } from '../estado.js';
import { hojeISO } from '../calculos.js';
import { story } from '../story.js';
import { desafio } from '../vida.js';
import { mesEmNumeros, diasDeBoa } from '../dia.js';


export function postarDesejo(id) {
  const d = S.D.desejos.find(x => x.id === id); if (!d) return;
  const f = Math.min(1, d.guardado / d.alvo), pc = Math.floor(f * 100);
  if (d.comprado) return story({ arquivo: 'tino-conquista.png', fita: 'Juntei e comprei!', titulo: d.nome, grande: '100%', selo: 'Sem parcelar', nivel: 1, feliz: true });
  return story({ arquivo: 'tino-desejo.png', fita: 'Juntando pra', titulo: d.nome, grande: `${pc}%`, unidade: pc >= 90 ? 'Falta muito pouco!' : 'já está guardado', nivel: f });
}
export function postarDesafio(id) {
  const D = S.D, d = D.desafios.find(x => x.id === id); if (!d) return;
  const r = desafio(d, D, hojeISO());
  if (d.tipo === '52') return story({ arquivo: 'tino-desafio-52.png', fita: 'Desafio 52 semanas', grande: String(r.feitos), unidade: r.feitos === 1 ? 'semana feita' : 'semanas feitas', grade: { total: 52, feitos: r.feitos, colunas: 13 }, nivel: r.feitos / 52 });
  if (d.tipo === 'troco') return story({ arquivo: 'tino-desafio-troco.png', fita: 'Desafio do troco', grande: String(r.gastos), unidade: r.gastos === 1 ? 'gasto arredondado' : 'gastos arredondados', selo: `Em ${plural(r.dias, 'dia', 'dias')}`, nivel: Math.min(1, r.gastos / 40) });
  return story({ arquivo: 'tino-desafio-mes-sem.png', fita: `Mês sem ${r.nome.toLowerCase()}`, grande: String(r.limpos), unidade: r.limpos === 1 ? 'dia seguido sem' : 'dias seguidos sem', grade: { total: 30, feitos: Math.min(30, Math.max(0, r.dias - r.escorregoes)), falhas: Math.min(30, r.escorregoes), colunas: 10 }, nivel: Math.min(1, r.dias / 30) });
}
export function postarMes() {
  const D = S.D, h = hojeISO(), M = mesEmNumeros(D, h), B = diasDeBoa(D, h), f = M.meta ? Math.min(1, M.guardou / M.meta) : .5;
  return story({ arquivo: 'tino-meu-mes.png', fita: `Meu ${nomeMes(M.mes)}`, nivel: f, ...(B ? { grande: String(B.boa), unidade: B.boa === 1 ? 'dia de boa' : 'dias de boa', grade: { total: B.total, feitos: B.boa, colunas: 11 } } : { titulo: 'Organizando o mês', frase: 'Cada gasto anotado conta.' }) });
}
