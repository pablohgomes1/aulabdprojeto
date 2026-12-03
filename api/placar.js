const crypto = require('crypto');
const {
  ABRE,
  FECHA,
  PONTOS_MISSAO,
  PONTOS_MISTERIO,
  PENALIDADE_ERRO,
  CULPADO,
  TITULO_CULPADO,
  HISTORIA,
  DICAS_ERRADAS,
} = require('./_lib/config');
const {
  agoraMs,
  ms,
  faseAtual,
  conferirFase,
  normalizar,
  cortar,
  publica,
  criarEvento,
  estadoVazio,
  calcularTodos,
  estadoDaEquipe,
} = require('./_lib/placar');
const store = require('./_lib/store');

async function lerEntrada(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.trim() !== '') {
    try {
      return JSON.parse(req.body);
    } catch (_) {
      return null;
    }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : null);
      } catch (_) {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  const entrada = await lerEntrada(req);
  const acao = entrada && typeof entrada.acao === 'string' ? entrada.acao : '';
  const args = entrada && Array.isArray(entrada.args) ? entrada.args : [];
  const arg = (i) => {
    const v = args[i];
    return v !== undefined && v !== null && typeof v !== 'object' ? String(v) : '';
  };

  let status = 200;
  let r;
  try {
    switch (acao) {
      case 'status':
        r = apiStatus();
        break;
      case 'cadastrar':
        r = await apiCadastrar(arg(0));
        break;
      case 'entrar':
        r = await apiEntrar(arg(0), arg(1));
        break;
      case 'estado':
        r = await apiEstado(arg(0));
        break;
      case 'missao':
        r = await apiMissao(arg(0), arg(1));
        break;
      case 'ver_resposta':
        r = await apiVerResposta(arg(0), arg(1));
        break;
      case 'acusar':
        r = await apiAcusar(arg(0), arg(1));
        break;
      case 'ranking':
        r = await apiRanking();
        break;
      default:
        status = 400;
        r = { erro: 'Ação desconhecida.' };
    }
  } catch (err) {
    console.error('Erro na API do placar:', err);
    status = 500;
    const msgSegura = String(err && err.message ? err.message : err).replace(/https?:\/\/\S+/g, '[url]');
    r = { erro: 'Erro no servidor do placar.', detalhe: msgSegura };
  }

  res.statusCode = status;
  res.end(JSON.stringify(r));
};

/* ---------- ações ---------- */

function apiStatus() {
  return { fase: faseAtual(), agora: agoraMs(), abre: ms(ABRE), fecha: ms(FECHA) };
}

async function apiCadastrar(nomeOriginal) {
  const nome = cortar(nomeOriginal, 30);
  const chave = normalizar(nome);
  if (chave === '') return { erro: 'Escrevam o nome da equipe.' };

  const f = conferirFase();
  if (f) return f;

  const eq = {
    id: crypto.randomBytes(16).toString('hex'),
    nome,
    chave,
    pin: String(crypto.randomInt(1000, 10000)),
    criada: agoraMs(),
  };

  const inseriu = await store.criarEquipe(eq);
  if (!inseriu) {
    return { erro: `Já existe uma equipe chamada "${nome}". Se for a de vocês, usem "Já cadastramos" com o PIN.` };
  }

  const eventos = await store.listarEventos();
  return { equipe: publica(eq), estado: estadoDaEquipe(eventos, eq.id) };
}

async function apiEntrar(nome, pin) {
  const chave = normalizar(nome);
  const pinLimpo = String(pin).trim();
  const eq = await store.buscarEquipePorChave(chave);
  if (eq && chave !== '' && eq.pin === pinLimpo) {
    const eventos = await store.listarEventos();
    return { equipe: publica(eq), estado: estadoDaEquipe(eventos, eq.id) };
  }
  return { erro: 'Nome ou PIN não conferem.' };
}

async function apiEstado(id) {
  const { equipe: eq, eventos } = await store.buscarEquipeEEventos(id);
  if (!eq) return { erro: 'Equipe não encontrada.', semEquipe: true };
  return { equipe: publica(eq), estado: estadoDaEquipe(eventos, id), fase: faseAtual() };
}

async function apiMissao(id, missao) {
  if (!Object.prototype.hasOwnProperty.call(PONTOS_MISSAO, missao)) {
    return { erro: 'Missão desconhecida.' };
  }
  const f = conferirFase();
  if (f) return f;

  const { equipe: eq, eventos } = await store.buscarEquipeEEventos(id);
  if (!eq) return { erro: 'Equipe não encontrada.', semEquipe: true };

  const antes = estadoDaEquipe(eventos, id);
  if (antes.missoes.includes(missao)) {
    return { estado: antes, ganhou: 0, repetida: true };
  }

  const pts = antes.vistas.includes(missao) ? 0 : PONTOS_MISSAO[missao];
  const ev = criarEvento(eq, 'missao', missao, pts);
  await store.adicionarEvento(ev);
  eventos.push(ev);

  return { estado: estadoDaEquipe(eventos, id), ganhou: pts };
}

async function apiVerResposta(id, missao) {
  if (!Object.prototype.hasOwnProperty.call(PONTOS_MISSAO, missao)) {
    return { erro: 'Missão desconhecida.' };
  }
  const { equipe: eq, eventos } = await store.buscarEquipeEEventos(id);
  if (!eq) return { erro: 'Equipe não encontrada.', semEquipe: true };

  const antes = estadoDaEquipe(eventos, id);
  if (!antes.missoes.includes(missao) && !antes.vistas.includes(missao) && faseAtual() === 'aberto') {
    const ev = criarEvento(eq, 'resposta_vista', missao, 0);
    await store.adicionarEvento(ev);
    eventos.push(ev);
  }
  return { estado: estadoDaEquipe(eventos, id) };
}

async function apiAcusar(id, suspeito) {
  const nome = normalizar(suspeito);
  if (nome === '') return { erro: 'Escrevam um nome.' };

  const f = conferirFase();
  if (f) return f;

  const { equipe: eq, eventos } = await store.buscarEquipeEEventos(id);
  if (!eq) return { erro: 'Equipe não encontrada.', semEquipe: true };

  const antes = estadoDaEquipe(eventos, id);
  if (nome.includes(CULPADO)) {
    if (!antes.resolveu) {
      const ev = criarEvento(eq, 'acerto_misterio', cortar(suspeito, 60), PONTOS_MISTERIO);
      await store.adicionarEvento(ev);
      eventos.push(ev);
    }
    const depois = estadoDaEquipe(eventos, id);
    return {
      acertou: true,
      titulo: TITULO_CULPADO,
      historia: HISTORIA,
      primeira: depois.primeira,
      novo: !antes.resolveu,
      estado: depois,
    };
  }

  if (!antes.resolveu) {
    const ev = criarEvento(eq, 'acusacao_errada', cortar(suspeito, 60), -PENALIDADE_ERRO);
    await store.adicionarEvento(ev);
    eventos.push(ev);
  }

  let msg = 'Não foi essa pessoa. Voltem às pistas: mochila, sala e horário precisam bater.';
  for (const [k, dica] of Object.entries(DICAS_ERRADAS)) {
    if (nome.includes(k)) {
      msg = dica;
      break;
    }
  }

  return {
    acertou: false,
    mensagem: msg,
    penalidade: antes.resolveu ? 0 : PENALIDADE_ERRO,
    estado: estadoDaEquipe(eventos, id),
  };
}

async function apiRanking() {
  const { equipes, eventos } = await store.listarEquipesEEventos();
  const todos = calcularTodos(eventos);
  const lista = equipes.map((eq) => {
    const s = todos[eq.id] || estadoVazio();
    return {
      nome: eq.nome,
      pontos: s.pontos,
      missoes: s.missoes.length,
      resolveu: s.resolveu,
      primeira: s.primeira,
      erros: s.erros,
    };
  });

  lista.sort((a, b) => {
    if (b.pontos !== a.pontos) return b.pontos - a.pontos;
    return a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0;
  });

  return {
    fase: faseAtual(),
    agora: agoraMs(),
    abre: ms(ABRE),
    fecha: ms(FECHA),
    equipes: lista,
  };
}
