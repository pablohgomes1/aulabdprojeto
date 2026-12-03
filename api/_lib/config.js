/**
 * Detetives de Dados — configuração do placar.
 * Para mudar o dia ou o horário da aula, altere ABRE e FECHA abaixo
 * ou defina as variáveis de ambiente ABRE / FECHA na Vercel.
 */
const ABRE = process.env.ABRE || '2026-12-03T08:00:00-03:00';   // liberado temporariamente para testes (original: 18:50)
const FECHA = process.env.FECHA || '2026-12-03T21:00:00-03:00'; // placar congela
const FUSO = 'America/Sao_Paulo';

const PONTOS_MISSAO = {
  m1: 5,
  m2: 10,
  m3: 10,
  m4: 10,
  m5: 15,
  m6: 15,
  m7: 15,
  m8: 20,
  m9: 20,
};

const PONTOS_MISTERIO = 50;
const BONUS_PRIMEIRA = 20;
const PENALIDADE_ERRO = 10;

// A resposta do mistério fica só aqui no servidor.
const CULPADO = 'felipe';
const TITULO_CULPADO = 'Foi o Felipe Souza, do 9B!';
const HISTORIA =
  'Mochila vermelha, sala do 9B e catraca às 10:11 na sexta. Quando a coordenação chamou o Felipe, ' +
  'ele contou tudo: a turma estava preparando uma festa surpresa de aniversário para a Dona Neide, a cantineira. ' +
  'Ele pegou as coxinhas para a festa e a turma já tinha feito uma vaquinha para pagar.';

const DICAS_ERRADAS = {
  isabela: 'Isabela é do 9B e tem mochila vermelha... mas olhem a hora em que ela passou na catraca na sexta.',
  mateus: 'Mateus tem mochila vermelha e estava na cantina na hora. Mas o farelo levava para qual sala?',
  thiago: 'Thiago tem mochila vermelha e passou na catraca na hora. Mas ele é de qual turma?',
  gabriela: 'Gabriela estava na cantina, mas a mochila dela não é vermelha.',
  joao: 'João Pedro é do 9B e estava na cantina, mas a mochila dele é azul.',
};

module.exports = {
  ABRE,
  FECHA,
  FUSO,
  PONTOS_MISSAO,
  PONTOS_MISTERIO,
  BONUS_PRIMEIRA,
  PENALIDADE_ERRO,
  CULPADO,
  TITULO_CULPADO,
  HISTORIA,
  DICAS_ERRADAS,
};
