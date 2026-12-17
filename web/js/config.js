/* Tudo que muda sem mexer na lógica: nome, opções iniciais e textos legais. */
export const CONFIG = {
  nome: 'Tino',
  versao: '0.4 (protótipo)',
  chaveDados: 'tino-app:dados',
  cores: ['k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8'],
  nomesCores: { k1: 'Roxo', k2: 'Azul', k3: 'Verde', k4: 'Laranja', k5: 'Rosa', k6: 'Turquesa', k7: 'Coral', k8: 'Cinza' },
  /* Atalhos do questionário. Nenhum vem marcado: quem escolhe é o usuário, e dá para criar qualquer outro. */
  tiposComuns: [
    ['Reserva', 'dinheiro para imprevistos'], ['Renda fixa', 'CDB, LCI, LCA, caixinhas'], ['Tesouro Direto', 'títulos públicos'],
    ['Ações', 'empresas na bolsa'], ['Fundos imobiliários', 'FIIs'], ['ETFs', 'fundos que seguem índices'],
    ['Exterior', 'BDRs e ativos de fora'], ['Fundos', 'multimercado, previdência'], ['Cripto', 'Bitcoin e outras'],
  ],
  modos: {
    valor:   { nome: 'Eu informo o valor', dica: 'para caixinha, CDB, fundo, cripto: você atualiza o saldo quando quiser' },
    cotas:   { nome: 'Pelo código na bolsa', dica: 'ações, FIIs, ETFs e BDRs: o preço atualiza sozinho' },
    tesouro: { nome: 'Título do Tesouro Direto', dica: 'o preço do título atualiza sozinho' },
  },
  movimentos: {
    compra:   { nome: 'Depósito ou compra', icone: 'mais' },
    venda:    { nome: 'Saque ou venda', icone: 'queda' },
    saldo:    { nome: 'Atualizar o saldo', icone: 'atualizar' },
    provento: { nome: 'Dividendo ou juros', icone: 'moeda' },
  },
  /* Ponto de partida dos gastos. A pessoa renomeia, tira, cria as dela e troca de grupo. dica = exemplos mostrados na pergunta.
     Os ids são usados para reconhecer a categoria pelo texto (gastos.js) */
  gastos: [
    { id: 'moradia', nome: 'Moradia', cor: 'k1', grupo: 'essencial', dica: 'aluguel, financiamento, condomínio' },
    { id: 'contas', nome: 'Contas da casa', cor: 'k2', grupo: 'essencial', dica: 'luz, água, gás, internet, celular' },
    { id: 'comida', nome: 'Mercado e comida', cor: 'k3', grupo: 'essencial', dica: 'supermercado, feira, açougue' },
    { id: 'transporte', nome: 'Transporte', cor: 'k4', grupo: 'essencial', dica: 'combustível, ônibus, aplicativo' },
    { id: 'saude', nome: 'Saúde e estudo', cor: 'k6', grupo: 'essencial', dica: 'farmácia, plano, escola, curso' },
    { id: 'familia', nome: 'Família', cor: 'k7', grupo: 'essencial', dica: 'filhos, pais, pensão, pets' },
    { id: 'parcelas', nome: 'Parcelas e empréstimos', cor: 'k8', grupo: 'essencial', dica: 'compras parceladas, financiamento do carro' },
    { id: 'lazer', nome: 'Festas e lazer', cor: 'k5', grupo: 'ajustavel', dica: 'bar, show, jogo, passeio' },
    { id: 'delivery', nome: 'Delivery e restaurante', cor: 'k4', grupo: 'ajustavel', dica: 'lanche, pizza, almoço fora' },
    { id: 'compras', nome: 'Compras', cor: 'k2', grupo: 'ajustavel', dica: 'roupa, presente, eletrônico' },
    { id: 'assinaturas', nome: 'Assinaturas', cor: 'k7', grupo: 'ajustavel', dica: 'filmes, música, academia' },
    { id: 'outros', nome: 'Outros', cor: 'k8', grupo: 'ajustavel', dica: 'o que não cabe nos de cima' },
  ],
  /* Entra sozinha quando o extrato traz Pix para gente. Não aparece nas perguntas de quem responde à mão */
  gastoPessoas: { id: 'pessoas', nome: 'Pix para pessoas', cor: 'k7', grupo: 'ajustavel', dica: 'dividir a conta, ajudar alguém' },
  /* nomes usados até a versão 0.2, para quem já tinha dados guardados */
  nomesAntigos: { comida: 'Comida', lazer: 'Lazer e compras' },
  /* O que costuma funcionar em cada conta essencial. Igual para todo mundo */
  renegociar: {
    moradia: 'No fim do contrato, dá para negociar o reajuste do aluguel. Dividir a casa também reduz a conta.',
    contas: 'Ligue para a internet e o celular e peça o preço dado a clientes novos. Na luz, veja se você tem direito à Tarifa Social.',
    comida: 'Uma lista fechada, marcas próprias e uma compra grande no atacado costumam baixar a conta.',
    transporte: 'Compare o passe mensal com as passagens avulsas e combine carona nos dias fixos.',
    saude: 'Pergunte pelo genérico e veja se o remédio está no Farmácia Popular. Em escola e curso, peça desconto por pontualidade.',
    familia: 'Vale combinar a divisão com quem também pode ajudar.',
    parcelas: 'Você pode levar a dívida para outro banco com juros menores. Chama-se portabilidade de crédito. Evite parcelar algo novo agora.',
    padrao: 'Veja se existe um plano mais barato ou se dá para dividir essa conta com alguém.',
  },
  tamanhos: { 4: 'Pequeno', 6: 'Médio', 8: 'Grande', 12: 'Largura toda' },
  /* Para a reserva e o objetivo. Igual para todo mundo, sem depender das respostas: não é recomendação individual */
  ondeGuardar: [
    ['Tesouro Selic', 'Título do governo, rende perto da Selic e dá para resgatar em qualquer dia útil', 'selic'],
    ['CDB com liquidez diária', 'De um banco, com proteção do FGC. Procure os que pagam 100% do CDI ou mais', 'cdb'],
  ],
  avisoLegal: 'O plano é uma conta educativa, feita com o que você informou. O Tino não recomenda ações, fundos nem outros valores mobiliários e não substitui um profissional autorizado pela CVM.',
  comparador: { cdb: 100, lci: 90 },
};
