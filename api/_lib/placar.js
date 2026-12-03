const {
  ABRE,
  FECHA,
  FUSO,
  PONTOS_MISSAO,
  PONTOS_MISTERIO,
  BONUS_PRIMEIRA,
  PENALIDADE_ERRO,
} = require('./config');

/* ---------- horário ---------- */

function agoraMs() {
  return Date.now();
}

function ms(iso) {
  return new Date(iso).getTime();
}

function hora(iso) {
  return new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: FUSO,
  });
}

function faseAtual() {
  const t = agoraMs();
  if (t < ms(ABRE)) return 'antes';
  if (t >= ms(FECHA)) return 'encerrado';
  return 'aberto';
}

function conferirFase() {
  const f = faseAtual();
  if (f === 'antes') return { erro: `O placar abre às ${hora(ABRE)}.`, fase: f };
  if (f === 'encerrado') return { erro: 'O placar foi encerrado. As missões não valem mais pontos.', fase: f };
  return null;
}

/** Dados que as páginas recebem ao abrir (vão para a constante SERVIDOR no JavaScript). */
function dadosPagina() {
  return JSON.stringify({
    url: './',
    abre: ms(ABRE),
    fecha: ms(FECHA),
    agora: agoraMs(),
    fase: faseAtual(),
  })
    .replace(/</g, '\\u003C')
    .replace(/>/g, '\\u003E')
    .replace(/&/g, '\\u0026');
}

/* ---------- texto ---------- */

function normalizar(s) {
  return String(s ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function cortar(s, max) {
  return Array.from(String(s ?? '').trim()).slice(0, max).join('');
}

/* ---------- modelos ---------- */

function publica(eq) {
  return { id: eq.id, nome: eq.nome, pin: eq.pin };
}

function criarEvento(eq, tipo, detalhe, pontos) {
  return {
    t: agoraMs(),
    id: eq.id,
    equipe: eq.nome,
    tipo,
    detalhe: String(detalhe),
    pontos: Math.trunc(Number(pontos)),
  };
}

/* ---------- cálculo dos pontos ---------- */

function estadoVazio() {
  return {
    missoes: [],
    vistas: [],
    resolveu: false,
    resolveuEm: null,
    primeira: false,
    erros: 0,
    pontos: 0,
  };
}

function calcularTodos(eventos) {
  const por = {};
  for (const ev of eventos) {
    const id = ev.id;
    if (!por[id]) por[id] = estadoVazio();
    const s = por[id];
    const d = ev.detalhe;
    if (ev.tipo === 'missao' && !s.missoes.includes(d)) s.missoes.push(d);
    if (ev.tipo === 'resposta_vista' && !s.missoes.includes(d) && !s.vistas.includes(d)) s.vistas.push(d);
    if (ev.tipo === 'acerto_misterio' && !s.resolveu) {
      s.resolveu = true;
      s.resolveuEm = ev.t;
    }
    if (ev.tipo === 'acusacao_errada' && !s.resolveu) s.erros++;
  }

  let primeiro = null;
  for (const [id, s] of Object.entries(por)) {
    if (s.resolveu && (primeiro === null || s.resolveuEm < por[primeiro].resolveuEm)) {
      primeiro = id;
    }
  }

  for (const [id, s] of Object.entries(por)) {
    s.primeira = id === primeiro;
    let pts = 0;
    for (const m of s.missoes) {
      if (!s.vistas.includes(m) && Object.prototype.hasOwnProperty.call(PONTOS_MISSAO, m)) {
        pts += PONTOS_MISSAO[m];
      }
    }
    if (s.resolveu) pts += PONTOS_MISTERIO;
    if (s.primeira) pts += BONUS_PRIMEIRA;
    s.pontos = Math.max(0, pts - PENALIDADE_ERRO * s.erros);
  }
  return por;
}

function estadoDaEquipe(eventos, id) {
  const todos = calcularTodos(eventos);
  const s = todos[id] ? { ...todos[id] } : estadoVazio();
  delete s.resolveuEm;
  return s;
}

module.exports = {
  agoraMs,
  ms,
  hora,
  faseAtual,
  conferirFase,
  dadosPagina,
  normalizar,
  cortar,
  publica,
  criarEvento,
  estadoVazio,
  calcularTodos,
  estadoDaEquipe,
};
