# Detetives de Dados (Versão Vercel + Upstash Redis)

Versão adaptada do projeto PHP para rodar **100% na Vercel** sem necessidade de instalar nada nas máquinas dos alunos.

## Estrutura
- `templates/` — páginas HTML (`bloqueado.html`, `aula.html`, `placar.html`)
- `api/pagina.js` — rota principal (`/`, `/?pagina=placar`, `/placar`) que escolhe a página conforme o horário da aula
- `api/placar.js` — API do placar (`/api/placar`, com rewrite também de `/api.php`)
- `api/_lib/config.js` — horários (`ABRE`, `FECHA`), pontuações e resposta do mistério
- `api/_lib/store.js` — persistência em Upstash Redis (via REST API, sem dependências extras)
- `vercel.json` — configuração de rotas e inclusão dos templates

## Como publicar na Vercel (passo a passo)

1. **Suba esta pasta para um repositório no GitHub** (pode ser privado).
2. **Crie o projeto na Vercel:**
   - Acesse [vercel.com/new](https://vercel.com/new), importe o repositório do GitHub e clique em **Deploy** (Framework Preset: **Other**).
3. **Conecte o banco gratuito Upstash Redis (para salvar equipes e pontos):**
   - No painel do seu projeto na Vercel, vá em **Storage** (ou **Marketplace**) -> **Create Database** -> **Upstash** -> **Upstash for Redis** (plano gratuito).
   - Conecte o banco ao projeto (isso cria automaticamente as variáveis `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` ou `KV_REST_API_URL` / `KV_REST_API_TOKEN`).
   - Vá em **Deployments** -> clique nos `...` do último deploy -> **Redeploy** para que a função passe a enxergar as variáveis do Redis.
4. **Teste antes da aula:**
   - Abra `https://SEU-PROJETO.vercel.app`: antes das `18:50` deve mostrar a tela de espera (`bloqueado.html`).
   - Abra `https://SEU-PROJETO.vercel.app/?pagina=placar` (ou `/placar`): deve abrir o placar ao vivo sem mensagem de erro de conexão no rodapé.
   - *(Opcional)* Para testar cadastro/missões antes do horário, você pode definir temporariamente a variável de ambiente `ABRE` na Vercel (ex.: `2026-12-03T08:00:00-03:00`), fazer um Redeploy, testar, e depois remover a variável `ABRE` (e limpar as chaves `detetives:*` no Data Browser do Upstash) antes da aula.
