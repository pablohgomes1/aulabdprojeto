const fs = require('fs');
const path = require('path');
const { dadosPagina, faseAtual } = require('./_lib/placar');

const TEMPLATE_PATHS = {
  aula: path.join(process.cwd(), 'templates', 'aula.html'),
  bloqueado: path.join(process.cwd(), 'templates', 'bloqueado.html'),
  placar: path.join(process.cwd(), 'templates', 'placar.html'),
};

function lerTemplate(nome) {
  return fs.readFileSync(TEMPLATE_PATHS[nome], 'utf8');
}

function obterPaginaQuery(req) {
  if (req.query && typeof req.query.pagina === 'string') return req.query.pagina;
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    return url.searchParams.get('pagina') || '';
  } catch (_) {
    return '';
  }
}

module.exports = function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  const pagina = obterPaginaQuery(req);
  let alvo = 'aula';
  if (pagina === 'placar') {
    alvo = 'placar';
  } else if (faseAtual() === 'antes') {
    alvo = 'bloqueado';
  }

  const html = lerTemplate(alvo).replace('__SERVIDOR_DADOS__', () => dadosPagina());
  res.statusCode = 200;
  res.end(html);
};
