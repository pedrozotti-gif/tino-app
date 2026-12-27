/* "Postar": transforma um momento do app numa imagem de story. Só porcentagens e contagens, nunca valores em reais. */
import { plural, nomeMes, cap } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, diasEntre } from '../calculos.js';
import { story } from '../story.js';
import { desafio } from '../vida.js';
import { mesEmNumeros, diasDeBoa } from '../dia.js';

const semanas = n => n < 14 ? plural(Math.max(1, n), 'dia', 'dias') : plural(Math.round(n / 7), 'semana', 'semanas');

export function postarDesejo(id) {
  const d = S.D.desejos.find(x => x.id === id); if (!d) return;
  const h = hojeISO(), f = Math.min(1, d.guardado / d.alvo), pc = Math.floor(f * 100);
  if (d.comprado) return story({ arquivo: 'tino-conquista.png', mundo: 'ouro', cara: 'uau', aderece: 'coroa', fita: 'Juntei e comprei!', titulo: d.nome, grande: '100%', selo: 'Sem parcelar', nivel: 1, destaques: [['Levou', semanas(diasEntre(d.criado, d.comprado))], ['Um pouco', 'de cada vez']] });
  return story({ arquivo: 'tino-desejo.png', mundo: 'sol', cara: 'feliz', aderece: 'oculos', fita: 'Juntando pra', titulo: d.nome, grande: `${pc}%`, unidade: pc >= 90 ? 'Falta muito pouco!' : 'já está guardado', nivel: f, destaques: [['Juntando há', semanas(diasEntre(d.criado, h))], ['Falta só', `${100 - pc}%`]] });
}
export function postarDesafio(id) {
  const D = S.D, d = D.desafios.find(x => x.id === id); if (!d) return;
  const r = desafio(d, D, hojeISO()), w = d.desejo && D.desejos.find(x => x.id === d.desejo), pra = w ? [['Juntando pra', w.nome]] : [];
  if (d.tipo === '52') return story({ arquivo: 'tino-desafio-52.png', mundo: 'noite', cara: 'forca', aderece: 'faixa', fita: 'Desafio 52 semanas', grande: String(r.feitos), unidade: r.feitos === 1 ? 'semana feita' : 'semanas feitas', grade: { total: 52, feitos: r.feitos, colunas: 13 }, destaques: [['Agora na', `semana ${r.semana} de 52`], ...(pra.length ? pra : [['Sem desistir há', semanas(diasEntre(d.inicio, hojeISO()) + 1)]])] });
  if (d.tipo === 'troco') return story({ arquivo: 'tino-desafio-troco.png', mundo: 'jardim', cara: 'feliz', aderece: 'broto', fita: 'Desafio do troco', sobre: 'Todo gasto vira troco guardado', grande: String(r.gastos), unidade: r.gastos === 1 ? 'gasto arredondado' : 'gastos arredondados', destaques: [['Dias de desafio', String(r.dias)], ...pra] });
  return story({ arquivo: 'tino-desafio-mes-sem.png', mundo: 'mar', cara: 'forca', aderece: 'faixa', fita: `Mês sem ${r.nome.toLowerCase()}`, grande: String(r.limpos), unidade: r.limpos === 1 ? 'dia seguido sem' : 'dias seguidos sem', grade: { total: 30, feitos: Math.min(30, Math.max(0, r.dias - r.escorregoes)), falhas: Math.min(30, r.escorregoes), colunas: 10 }, destaques: [['Hoje é o', `dia ${r.dias} de 30`], ['Escorregões', r.escorregoes ? String(r.escorregoes) : 'nenhum']] });
}
export function postarMes() {
  const D = S.D, h = hojeISO(), M = mesEmNumeros(D, h), B = diasDeBoa(D, h), ativos = D.desafios.filter(d => !d.fim).length, des = D.desejos.filter(d => !d.comprado).length, pc = M.meta ? Math.min(100, Math.round(M.guardou / M.meta * 100)) : null;
  return story({ arquivo: 'tino-meu-mes.png', mundo: 'noite', cara: 'feliz', aderece: 'estrela', fita: `Meu ${nomeMes(M.mes)}`, ...(B ? { grande: String(B.boa), unidade: B.boa === 1 ? 'dia de boa' : 'dias de boa', grade: { total: B.total, feitos: B.boa, colunas: 11 } } : { titulo: 'Organizando o mês', frase: 'Cada gasto anotado conta.' }),
    destaques: [pc != null ? ['Meta de guardar', `${pc}%`] : null, ativos ? ['Desafios rolando', String(ativos)] : null, des ? ['Desejos na fila', String(des)] : null].filter(Boolean) });
}
