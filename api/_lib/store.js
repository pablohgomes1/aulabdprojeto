const fs = require('fs');
const path = require('path');

const KEY_EQUIPES_CHAVE = 'detetives:equipes_chave';
const KEY_EQUIPES_ID = 'detetives:equipes_id';
const KEY_EVENTOS = 'detetives:eventos';

function findRedisCredentials() {
  const directUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const directToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (directUrl && directToken) {
    return { url: directUrl.replace(/\/+$/, ''), token: directToken };
  }

  for (const key of Object.keys(process.env)) {
    if (key.endsWith('_REST_API_URL') && process.env[key]) {
      const tokenKey = key.replace(/_REST_API_URL$/, '_REST_API_TOKEN');
      if (process.env[tokenKey]) {
        return { url: process.env[key].replace(/\/+$/, ''), token: process.env[tokenKey] };
      }
    }
    if (key.endsWith('_REST_URL') && process.env[key]) {
      const tokenKey = key.replace(/_REST_URL$/, '_REST_TOKEN');
      if (process.env[tokenKey]) {
        return { url: process.env[key].replace(/\/+$/, ''), token: process.env[tokenKey] };
      }
    }
  }
  return null;
}

async function redisPipeline(creds, commands) {
  const res = await fetch(`${creds.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) {
    throw new Error(`Erro HTTP ${res.status} ao acessar o Redis.`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) {
    throw new Error('Resposta inesperada do Redis.');
  }
  for (const item of data) {
    if (item && item.error) {
      throw new Error(item.error);
    }
  }
  return data.map((item) => item.result);
}

async function redisCmd(creds, ...args) {
  const [result] = await redisPipeline(creds, [args]);
  return result;
}

/* ---------- Fallback local apenas para testes fora da Vercel ---------- */

const LOCAL_FILE = path.join(process.cwd(), 'dados', 'placar.json');

function readLocal() {
  try {
    if (!fs.existsSync(LOCAL_FILE)) return { equipes: [], eventos: [] };
    const parsed = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
    if (parsed && Array.isArray(parsed.equipes) && Array.isArray(parsed.eventos)) return parsed;
  } catch (_) {}
  return { equipes: [], eventos: [] };
}

function writeLocal(data) {
  fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
  fs.writeFileSync(LOCAL_FILE, JSON.stringify(data, null, 2), 'utf8');
}

/* ---------- Interface unificada de armazenamento ---------- */

function getCredsOrFailInProd() {
  const creds = findRedisCredentials();
  if (!creds && process.env.VERCEL) {
    throw new Error('Banco Redis não configurado na Vercel (conecte o Upstash Redis no painel Storage).');
  }
  return creds;
}

async function criarEquipe(equipe) {
  const creds = getCredsOrFailInProd();
  const payload = JSON.stringify(equipe);
  if (!creds) {
    const data = readLocal();
    if (data.equipes.some((e) => e.chave === equipe.chave)) return false;
    data.equipes.push(equipe);
    writeLocal(data);
    return true;
  }
  // HSETNX garante atomicidade para não duplicar nome de equipe em cadastros simultâneos.
  const inseriu = await redisCmd(creds, 'HSETNX', KEY_EQUIPES_CHAVE, equipe.chave, payload);
  if (inseriu !== 1) return false;
  await redisCmd(creds, 'HSET', KEY_EQUIPES_ID, equipe.id, payload);
  return true;
}

async function buscarEquipePorChave(chave) {
  if (!chave) return null;
  const creds = getCredsOrFailInProd();
  if (!creds) {
    return readLocal().equipes.find((e) => e.chave === chave) || null;
  }
  const raw = await redisCmd(creds, 'HGET', KEY_EQUIPES_CHAVE, chave);
  return raw ? JSON.parse(raw) : null;
}

async function buscarEquipeEEventos(id) {
  const creds = getCredsOrFailInProd();
  if (!creds) {
    const data = readLocal();
    return {
      equipe: data.equipes.find((e) => e.id === id) || null,
      eventos: data.eventos,
    };
  }
  const [rawEq, rawEventos] = await redisPipeline(creds, [
    ['HGET', KEY_EQUIPES_ID, id],
    ['LRANGE', KEY_EVENTOS, '0', '-1'],
  ]);
  return {
    equipe: rawEq ? JSON.parse(rawEq) : null,
    eventos: Array.isArray(rawEventos) ? rawEventos.map((e) => JSON.parse(e)) : [],
  };
}

async function listarEventos() {
  const creds = getCredsOrFailInProd();
  if (!creds) {
    return readLocal().eventos;
  }
  const rawEventos = await redisCmd(creds, 'LRANGE', KEY_EVENTOS, '0', '-1');
  return Array.isArray(rawEventos) ? rawEventos.map((e) => JSON.parse(e)) : [];
}

async function listarEquipesEEventos() {
  const creds = getCredsOrFailInProd();
  if (!creds) {
    return readLocal();
  }
  const [rawHash, rawEventos] = await redisPipeline(creds, [
    ['HGETALL', KEY_EQUIPES_ID],
    ['LRANGE', KEY_EVENTOS, '0', '-1'],
  ]);
  const equipes = [];
  if (Array.isArray(rawHash)) {
    for (let i = 1; i < rawHash.length; i += 2) {
      equipes.push(JSON.parse(rawHash[i]));
    }
  } else if (rawHash && typeof rawHash === 'object') {
    for (const val of Object.values(rawHash)) {
      equipes.push(JSON.parse(val));
    }
  }
  return {
    equipes,
    eventos: Array.isArray(rawEventos) ? rawEventos.map((e) => JSON.parse(e)) : [],
  };
}

async function adicionarEvento(evento) {
  const creds = getCredsOrFailInProd();
  if (!creds) {
    const data = readLocal();
    data.eventos.push(evento);
    writeLocal(data);
    return;
  }
  await redisCmd(creds, 'RPUSH', KEY_EVENTOS, JSON.stringify(evento));
}

module.exports = {
  criarEquipe,
  buscarEquipePorChave,
  buscarEquipeEEventos,
  listarEventos,
  listarEquipesEEventos,
  adicionarEvento,
};
