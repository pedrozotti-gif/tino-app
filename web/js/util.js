import { ICONES } from './icones.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const reduzMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ic = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n] || ''}</svg>`;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- números e datas ---------- */
const _brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const _brl0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const _cmp = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
export const fmt = v => _brl.format(v || 0);
export const fmt0 = v => _brl0.format(Math.round(v || 0) || 0);
export const fmtC = v => 'R$ ' + _cmp.format(v || 0);
export const fmtN = (v, c = 2) => (v || 0).toLocaleString('pt-BR', { maximumFractionDigits: c });
export const fmtP = (v, c = 2) => v == null || isNaN(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }) + '%';
export const fmtPp = v => fmtN(v, 1) + '%';
export const sinal = v => (v > 0.005 ? '+' : '') + fmt(Math.abs(v) < 0.005 ? 0 : v);
export const M = v => `<span class="m">${fmt(v)}</span>`;
export const M0 = v => `<span class="m">${fmt0(v)}</span>`;
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
export const nomeMes = m => MESES[+m.slice(5, 7) - 1];
export const mesLabel = (m, curto) => curto ? nomeMes(m).slice(0, 3) + '/' + m.slice(2, 4) : cap(nomeMes(m)) + ' de ' + m.slice(0, 4);
export const fmtData = iso => iso.slice(0, 10).split('-').reverse().join('/');
export const fmtHora = iso => {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};
export const semAcento = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
export const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* "1.234,56", "1234,5", "1.500" e "R$ 10" viram número. Vazio = 0; texto inválido = NaN */
export function parseValor(s) {
  if (typeof s === 'number') return s;
  s = String(s || '').replace(/[R$\s%]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^-?\d*\.?\d+$/.test(s) ? parseFloat(s) : NaN;
}
export const valorInput = v => v == null || v === '' || isNaN(v) ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(+v) ? 0 : 2, maximumFractionDigits: 2 });
export const qtdInput = v => v == null || v === '' || isNaN(v) ? '' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 8, useGrouping: false });

/* ---------- avisos rápidos e download ---------- */
let timer;
export function toast(msg, tipo = 'ok', acao = null) {
  const t = $('#toast');
  ($('dialog[open]') || document.body).append(t); // com um diálogo aberto, o aviso precisa estar dentro dele para aparecer
  t.className = `toast ${tipo}${acao ? ' com-acao' : ''}`;
  t.innerHTML = ic(tipo === 'ok' ? 'ok' : 'alerta', 18) + `<span>${esc(msg)}</span>` + (acao ? `<button type="button" class="btn btn-p toast-acao">${esc(acao.rotulo)}</button>` : '');
  if (acao) $('.toast-acao', t).onclick = () => { t.classList.remove('on'); acao.fn(); };
  requestAnimationFrame(() => t.classList.add('on'));
  clearTimeout(timer);
  timer = setTimeout(() => t.classList.remove('on'), acao || tipo === 'erro' ? 9000 : 4000);
}
export function baixarArquivo(nome, texto, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nome;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- formulários: um padrão só (rótulo, caixa, ajuda) ---------- */
export function campo({ id, rotulo, valor = '', tipo = 'text', dica = '', pre = '', suf = '', ph = '', attrs = '', classe = '' }) {
  const num = tipo === 'dinheiro' || tipo === 'numero';
  const inp = `<input type="${num ? 'text' : tipo}" ${num ? 'inputmode="decimal"' : ''} id="${id}" name="${id}" value="${esc(valor)}" placeholder="${esc(ph)}" autocomplete="off" ${dica ? `aria-describedby="${id}-d"` : ''} ${attrs}>`;
  const caixa = tipo === 'dinheiro' ? `<div class="moeda"><span aria-hidden="true">R$</span>${inp}</div>`
    : pre || suf ? `<div class="caixa">${pre ? `<span class="pre">${pre}</span>` : ''}${inp}${suf ? `<span class="suf">${suf}</span>` : ''}</div>` : inp;
  return `<div class="campo ${classe}"><label for="${id}">${rotulo}</label>${caixa}<small id="${id}-d">${dica}</small></div>`;
}
export function seletor({ id, rotulo, opcoes, valor = '', dica = '', attrs = '', classe = '' }) {
  return `<div class="campo ${classe}"><label for="${id}">${rotulo}</label><select id="${id}" name="${id}" ${attrs}>${opcoes.map(([v, n]) => `<option value="${esc(v)}" ${String(v) === String(valor) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><small id="${id}-d">${dica}</small></div>`;
}
/* mostra cada erro embaixo do campo e leva o foco ao primeiro. Devolve true se havia erro */
export function mostrarErros(form, erros) {
  $$('[aria-invalid]', form).forEach(e => e.removeAttribute('aria-invalid'));
  $$('.erro-campo', form).forEach(e => e.remove());
  const ids = Object.keys(erros).filter(k => erros[k]);
  ids.forEach(id => {
    const el = $('#' + CSS.escape(id), form);
    if (!el) return;
    el.setAttribute('aria-invalid', 'true');
    const s = document.createElement('small');
    s.className = 'erro-campo'; s.id = id + '-e'; s.textContent = erros[id];
    const d = $('#' + CSS.escape(id) + '-d', form);
    if (d) d.append(s); else (el.closest('.campo') || el.parentElement).append(s);
    el.setAttribute('aria-describedby', s.id);
  });
  if (ids.length) $('#' + CSS.escape(ids[0]), form)?.focus();
  return ids.length > 0;
}
