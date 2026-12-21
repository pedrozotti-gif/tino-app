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
  if (d.comprado) return story({ arquivo: 'tino-conquista.png', cor: 'menta', cara: 'uau', kicker: 'Juntei e comprei', titulo: d.nome, frase: 'Guardando um pouco de cada vez, sem parcelar.', progresso: 1, rotuloProgresso: '100% juntado', destaques: [['Levou', semanas(diasEntre(d.criado, d.comprado))]] });
  return story({ arquivo: 'tino-desejo.png', cor: 'coral', kicker: 'Juntando pra', titulo: d.nome, frase: pc >= 90 ? 'Falta muito pouco.' : 'Um pouco de cada vez.', progresso: f, rotuloProgresso: `${pc}% juntado`, destaques: [['Juntando há', semanas(diasEntre(d.criado, h))], ['Falta', `${100 - pc}%`]] });
}
export function postarDesafio(id) {
  const D = S.D, d = D.desafios.find(x => x.id === id); if (!d) return;
  const r = desafio(d, D, hojeISO()), w = d.desejo && D.desejos.find(x => x.id === d.desejo), pra = w ? [['Juntando pra', w.nome]] : [];
  if (d.tipo === '52') return story({ arquivo: 'tino-desafio-52.png', cor: 'roxo', kicker: 'Desafio 52 semanas', titulo: `Semana ${r.semana} de 52`, frase: 'Cada semana guarda um pouco mais.', progresso: r.feitos / 52, rotuloProgresso: `${r.feitos} de 52 semanas feitas`, destaques: [['Sem desistir há', semanas(diasEntre(d.inicio, hojeISO()) + 1)], ...pra] });
  if (d.tipo === 'troco') return story({ arquivo: 'tino-desafio-troco.png', cor: 'menta', kicker: 'Desafio do troco', titulo: 'Todo gasto vira troco guardado', destaques: [['Gastos arredondados', String(r.gastos)], ['Dias de desafio', String(r.dias)], ...pra] });
  return story({ arquivo: 'tino-desafio-mes-sem.png', cor: 'coral', kicker: `Mês sem ${r.nome.toLowerCase()}`, titulo: `${plural(r.limpos, 'dia', 'dias')} seguidos sem`, progresso: r.dias / 30, rotuloProgresso: `Dia ${r.dias} de 30`, destaques: [['Escorregões', r.escorregoes ? String(r.escorregoes) : 'nenhum']] });
}
export function postarMes() {
  const D = S.D, h = hojeISO(), M = mesEmNumeros(D, h), B = diasDeBoa(D, h), ativos = D.desafios.filter(d => !d.fim).length, des = D.desejos.filter(d => !d.comprado).length;
  return story({ arquivo: 'tino-meu-mes.png', cor: 'roxo', kicker: `Meu ${nomeMes(M.mes)} no Tino`, titulo: B ? `${plural(B.boa, 'dia', 'dias')} de boa` : 'Organizando o mês',
    frase: B ? `de ${B.total} no mês, dentro do limite do dia` : 'Cada gasto anotado conta.', ...(M.meta ? { progresso: M.guardou / M.meta, rotuloProgresso: `${Math.min(100, Math.round(M.guardou / M.meta * 100))}% da meta de guardar` } : {}),
    destaques: [ativos ? ['Desafios rolando', String(ativos)] : null, des ? ['Desejos na fila', String(des)] : null].filter(Boolean) });
}
