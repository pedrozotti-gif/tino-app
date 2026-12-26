/* Os bancos do cartão: nome, como reconhecer e as cores do plástico. Não usa logotipo nem arte oficial: só as cores e o nome escrito na nossa letra.
   cor: [claro, escuro] do degradê. tinta: cor do que vai escrito. preto: a versão black daquele banco. Puro (testado em testes/carteira.test.mjs). */
import { limpo } from './gastos.js';

export const BANDEIRAS = [
  { id: 'nubank', nome: 'Nubank', marca: 'nubank', re: /\bnu(bank)?\b|roxinho|ultravioleta/, cor: ['#9B2FD6', '#6A0DA3'], tinta: '#fff', arte: 'liso', preto: ['#4B2A63', '#1D0F2B'] },
  { id: 'itau', nome: 'Itaú', marca: 'Itaú', re: /\bitau(card)?\b/, cor: ['#FF8A1F', '#EC7000'], tinta: '#0A1A4F', arte: 'faixa', preto: ['#2C3350', '#10142A'] },
  { id: 'bradesco', nome: 'Bradesco', marca: 'bradesco', re: /\bbradesco\b/, cor: ['#D3123F', '#8E0A5C'], tinta: '#fff', arte: 'onda' },
  { id: 'bb', nome: 'Banco do Brasil', marca: 'Banco do Brasil', re: /\bbanco do brasil\b|\bbb\b|ourocard/, cor: ['#FCE94A', '#F2C500'], tinta: '#0B2F8A', arte: 'losango' },
  { id: 'caixa', nome: 'Caixa', marca: 'CAIXA', re: /\bcaixa\b/, cor: ['#0F6FBE', '#07447F'], tinta: '#fff', arte: 'faixa' },
  { id: 'santander', nome: 'Santander', marca: 'Santander', re: /\bsantander\b/, cor: ['#E01010', '#A00000'], tinta: '#fff', arte: 'onda' },
  { id: 'inter', nome: 'Inter', marca: 'inter', re: /\binter\b/, cor: ['#FF9A3D', '#FF7A00'], tinta: '#2A1000', arte: 'liso' },
  { id: 'c6', nome: 'C6 Bank', marca: 'C6 BANK', re: /\bc6\b/, cor: ['#3C3C40', '#131315'], tinta: '#fff', arte: 'linhas' },
  { id: 'picpay', nome: 'PicPay', marca: 'PicPay', re: /\bpicpay\b/, cor: ['#0B8043', '#045A2D'], tinta: '#fff', arte: 'losango' },
  { id: 'mercadopago', nome: 'Mercado Pago', marca: 'mercado pago', re: /\bmercado ?pago\b/, cor: ['#66D0FF', '#0AA5EC'], tinta: '#0A1F5C', arte: 'onda' },
  { id: 'xp', nome: 'XP', marca: 'XP', re: /\bxp\b/, cor: ['#33363B', '#0B0C0E'], tinta: '#fff', arte: 'faixa' },
  { id: 'btg', nome: 'BTG', marca: 'BTG', re: /\bbtg\b/, cor: ['#1C3F86', '#0A1C44'], tinta: '#fff', arte: 'linhas' },
  { id: 'neon', nome: 'Neon', marca: 'neon', re: /\bneon\b/, cor: ['#35E3EE', '#04B5DB'], tinta: '#052B47', arte: 'liso' },
  { id: 'will', nome: 'Will Bank', marca: 'will', re: /\bwill\b/, cor: ['#FFE24D', '#FFC800'], tinta: '#1D1D1D', arte: 'liso' },
  { id: 'next', nome: 'Next', marca: 'next', re: /\bnext\b/, cor: ['#4BF08A', '#0FCB5B'], tinta: '#06301A', arte: 'losango' },
  { id: 'sicredi', nome: 'Sicredi', marca: 'Sicredi', re: /\bsicredi\b/, cor: ['#27801A', '#14530E'], tinta: '#fff', arte: 'onda' },
  { id: 'sicoob', nome: 'Sicoob', marca: 'SICOOB', re: /\bsicoob\b/, cor: ['#0B5F66', '#033A40'], tinta: '#fff', arte: 'faixa' },
  { id: 'outro', nome: 'Outro', marca: '', re: null, cor: ['#7C3AED', '#4C1D95'], tinta: '#fff', arte: 'liso' },
];
const PRETO = ['#3A3A42', '#0F0F13'];
/* "outro" usa a cor que a pessoa escolheu */
const LIVRES = { roxo: ['#7C3AED', '#4C1D95'], coral: ['#C6432B', '#8E2716'], menta: ['#0C7F62', '#065040'], azul: ['#2563C9', '#153C86'], ambar: ['#FFD766', '#F0AE1B'], rosa: ['#C92C78', '#8A1450'] };
export const bancoDe = nome => { const n = limpo(nome); return n ? BANDEIRAS.find(b => b.re?.test(n))?.id || null : null; };
export const bandeira = id => BANDEIRAS.find(b => b.id === id) || BANDEIRAS.at(-1);
export function visual(c) {
  const b = bandeira(c.banco || bancoDe(c.nome) || 'outro'), cor = c.preto ? b.preto || PRETO : b.id === 'outro' ? LIVRES[c.cor] || b.cor : b.cor;
  return { b, cor, tinta: c.preto ? '#fff' : b.id === 'outro' && c.cor === 'ambar' ? '#3B2500' : b.tinta, arte: b.arte };
}
/* dois cartões do mesmo banco não podem ter o mesmo nome: "Nubank" e "Nubank 2" */
export function nomeLivre(base, cartoes) { const tem = new Set(cartoes.map(c => limpo(c.nome))); let n = base, i = 2; while (tem.has(limpo(n))) n = `${base} ${i++}`; return n; }
