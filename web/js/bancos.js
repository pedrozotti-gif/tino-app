/* Como baixar o extrato em cada banco. Só texto: para corrigir um caminho, mude aqui.
   Conferido em dezembro de 2026. Páginas oficiais: Inter, C6, PicPay e Mercado Pago (blog ou ajuda). Nubank: blog oficial e respostas do próprio banco.
   Itaú, Bradesco, Banco do Brasil, Caixa e Santander: guias de terceiros (Conta Azul, Meu Contador Online, Focos Mais), então vale testar com uma conta de verdade antes de vender.
   onde: 'celular' | 'computador'. conta e cartao: passos. obs: o que costuma atrapalhar. */
export const CONFERIDO = 'dezembro de 2026';
const FATURA = 'Abra a fatura já fechada e procure por Exportar, Salvar ou Compartilhar. Se houver OFX ou CSV, escolha um deles. Se só houver PDF, ele também serve.';

export const BANCOS = [
  { id: 'nubank', nome: 'Nubank', onde: 'celular',
    conta: ['Toque no saldo da conta e em <b>Pedir extrato</b>.', 'Escolha o mês e toque em <b>Exportar extrato</b>.', 'Abra o e-mail que chega e salve o arquivo <b>OFX</b>.'],
    cartao: ['Abra o cartão e entre em uma fatura <b>já fechada</b>.', 'Toque no botão de compartilhar, no alto da tela.', 'Escolha <b>OFX</b> ou <b>CSV</b>. O arquivo chega por e-mail.'],
    obs: 'O dia de hoje não entra no arquivo. Se a opção não aparecer, atualize o app.' },
  { id: 'itau', nome: 'Itaú', onde: 'computador',
    conta: ['Entre na conta pelo site do banco.', 'Abra <b>Conta corrente</b> e <b>Extrato por período</b>.', 'Escolha as datas e clique em <b>Salvar em outros formatos</b>, ou no ícone de salvar.', 'Escolha <b>OFX</b>. Pode aparecer como "Money 2000".'] },
  { id: 'bradesco', nome: 'Bradesco', onde: 'computador',
    conta: ['Entre na conta pelo site do banco.', 'Abra <b>Saldos e Extratos</b> e <b>Extrato Mensal / Por Período</b>.', 'Escolha as datas e clique em <b>Buscar</b>.', 'Clique em <b>Salvar como arquivo</b> e escolha <b>OFX</b>.'] },
  { id: 'bb', nome: 'Banco do Brasil', onde: 'computador',
    conta: ['Entre na conta pelo site do banco.', 'Abra <b>Conta corrente</b> e <b>Extrato</b>.', 'Escolha um período que termine <b>ontem</b>.', 'Clique no ícone de salvar e escolha <b>OFX</b>. Pode aparecer como "Money 2000+".'] },
  { id: 'caixa', nome: 'Caixa', onde: 'computador',
    conta: ['Entre na conta pelo site do banco.', 'No menu, abra <b>Extratos</b> e o extrato <b>por período</b>.', 'Escolha um período que termine <b>ontem</b>.', 'Marque <b>Gerar Arquivo para Gerenciadores Financeiros</b>, escolha <b>OFX</b> e continue.'],
    obs: 'A Caixa pode liberar só os últimos 60 dias. Baixe todo mês para não perder nada. No Caixa Tem, não achamos a opção de OFX.' },
  { id: 'santander', nome: 'Santander', onde: 'computador',
    conta: ['Entre na conta pelo site do banco.', 'Abra <b>Conta corrente</b> e <b>Extrato (Money)</b>, ou o extrato por período.', 'Escolha as datas.', 'Escolha <b>OFX</b>. Pode aparecer como "Money 2000 ou superior".'] },
  { id: 'inter', nome: 'Inter', onde: 'celular',
    conta: ['Na tela inicial do app, toque em <b>Ver extrato</b>.', 'Escolha o período e toque em <b>Exportar</b>.', 'Escolha <b>OFX</b> ou <b>CSV</b>.'],
    obs: 'Se o app só mostrar PDF, pode trazer o PDF mesmo. Pelo site do banco, em Conta Digital, Extrato, há outros formatos.' },
  { id: 'c6', nome: 'C6 Bank', onde: 'computador',
    conta: ['Entre no <b>Web Banking</b>, pelo site do banco.', 'Abra o <b>Extrato</b> da conta e escolha o período.', 'Exporte em <b>OFX</b>.'],
    cartao: ['No app, abra <b>Cartões</b> e toque em <b>Baixar fatura</b>.', 'Escolha o mês e o formato <b>CSV</b>.', 'Salve no celular ou receba por e-mail.'],
    obs: 'O extrato pedido pelo app chega bloqueado no e-mail, e o Tino não consegue abrir. Para a conta, use o site.' },
  { id: 'picpay', nome: 'PicPay', onde: 'celular',
    conta: ['Toque em <b>Ver extrato</b> e depois em <b>Baixar extrato</b>.', 'Toque em <b>Gerar novo extrato</b> e escolha o período.', 'Escolha <b>CSV</b>. O arquivo também chega por e-mail em até 30 minutos.'] },
  { id: 'mercadopago', nome: 'Mercado Pago', onde: 'celular',
    conta: ['Toque no saldo e abra o extrato.', 'Toque em <b>Gerar novo extrato</b> e escolha o período.', 'Escolha o formato <b>CSV</b>.'] },
  { id: 'outro', nome: 'Outro banco', onde: '',
    conta: ['Abra o extrato da conta. Se o app não tiver a opção, tente pelo site do banco.', 'Escolha o período.', 'Procure por <b>Exportar</b>, <b>Salvar</b> ou <b>Compartilhar</b>.', 'Escolha <b>OFX</b>, que pode aparecer como "Money", ou <b>CSV</b>.'] },
];
export const faturaDe = b => b.cartao || [FATURA];
