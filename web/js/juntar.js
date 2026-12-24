/* As contas da tela Hoje sobre guardar: a meta de agora, a semana e em quanto tempo chega. Só contas, sem tela (testes/juntar.test.mjs). */
import { diaMais } from './dia.js';

const cent = v => Math.round(v * 100) / 100;
const LETRAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/* quanto foi guardado num dia: o que a pessoa registrou ou o que o extrato mostrou, o maior, para não contar duas vezes */
export function guardadoNoDia(D, dia) {
  const mao = (D.movimentos || []).filter(m => m.data === dia && !m.inicial).reduce((t, m) => t + (m.tipo === 'compra' ? m.valor : m.tipo === 'venda' ? -m.valor : 0), 0);
  const ext = (D.guardados || []).filter(g => g.data === dia && !g.nada).reduce((t, g) => t + g.valor, 0);
  return cent(Math.max(0, mao, ext));
}
/* os últimos 7 dias, de hoje para trás */
export function semanaGuardando(D, hoje) {
  const dias = Array.from({ length: 7 }, (_, i) => { const d = diaMais(hoje, i - 6); return { d, v: guardadoNoDia(D, d), hoje: d === hoje, letra: d === hoje ? 'hoje' : LETRAS[new Date(d + 'T12:00').getDay()] }; });
  return { dias, total: cent(dias.reduce((t, x) => t + x.v, 0)), n: dias.filter(x => x.v > 0).length };
}
/* a meta de agora: primeiro a reserva, depois o objetivo. null = não tem meta em aberto. p = planoVivo */
export function metaDeAgora(p, objetivo) {
  if (!p) return null;
  const r = { tipo: 'reserva', nome: 'Reserva pra emergência', tem: p.tem.reserva, alvo: p.alvo }, o = objetivo && { tipo: 'objetivo', nome: objetivo.nome, tem: p.tem.objetivo, alvo: objetivo.valor };
  const m = [r, o].find(x => x && x.alvo > 0 && x.tem < x.alvo - .005); if (!m) return null;
  return { ...m, falta: cent(m.alvo - m.tem), f: Math.max(0, Math.min(1, m.tem / m.alvo)) };
}
/* em quanto tempo chega guardando v por dia: dias até 60, depois meses, depois anos */
export function chegaEm(falta, v) {
  if (!(falta > 0) || !(v > 0)) return null;
  const dias = Math.ceil(falta / v - 1e-9); if (dias <= 60) return `${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  const meses = Math.round(dias / 30.4); if (meses < 24) return `uns ${meses} meses`;
  return `uns ${Math.round(meses / 12)} anos`;
}
/* a próxima conta em aberto: uma atrasada deste mês, a mais perto, ou a primeira do mês que vem */
export const proximaConta = (esteMes, mesQueVem) => esteMes.find(c => !c.paga) || mesQueVem.find(c => !c.paga) || null;
