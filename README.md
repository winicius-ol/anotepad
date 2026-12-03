# anotepad — Bloco de Notas Compartilhável

Bloco de notas compartilhável com suporte a **WYSIWYG** e **Markdown**, proteção por **senha mestra na URL** (quem acessar primeiro o caminho define a senha) e **painel administrativo** para gerenciamento.

## Funcionalidades

- **Chave na URL (`/:slug`)**: Acesse qualquer caminho (ex: `/reuniao-sexta`). Se ninguém tiver reivindicado ainda, você define a senha mestra e começa a editar.
- **Leitura pública, edição protegida**: Qualquer pessoa com o link pode visualizar o bloco formatado (ou o Markdown bruto), mas apenas quem possui a senha mestra pode editar.
- **WYSIWYG + Markdown + Modo Dividido**: Alterne livremente entre editor visual rico (TipTap), editor Markdown puro e visualização dividida em tempo real, com salvamento automático.
- **Painel Admin (`/admin`)**: Visualize estatísticas, busque blocos, crie novos blocos, redefina senhas mestras, renomeie URLs ou exclua blocos existentes.
- **Deploy simples via Docker**: Persistência em SQLite nativo do Node.js (`node:sqlite`), sem dependências nativas para compilar.

## Deploy com Docker (Recomendado)

1. Copie `.env.example` para `.env` e ajuste `ADMIN_PASSWORD` e `SESSION_SECRET`:
   ```bash
   cp .env.example .env
   ```

2. Suba o container:
   ```bash
   docker compose up -d --build
   ```

3. Acesse:
   - App: `http://localhost:3000`
   - Painel Admin: `http://localhost:3000/admin`

Os dados ficam persistidos no volume Docker `notes_data` (`/app/data/notes.db`).

### Cloudflare Tunnel (HTTPS / Domínio Próprio)

O `docker-compose.yml` já inclui o serviço `cloudflared`. Para expor o `anotepad` com domínio próprio via Cloudflare Zero Trust:

1. No painel **Cloudflare Zero Trust** → **Networks** → **Tunnels**, crie um túnel e copie o **Token**.
2. Em **Public Hostname**, aponte seu domínio/subdomínio para:
   - **Type**: `HTTP`
   - **URL**: `anotepad:3000`
3. Defina as variáveis de ambiente (no `.env` ou nas **Environment variables** do Portainer):
   - `CLOUDFLARE_TUNNEL_TOKEN=<seu-token>`
   - `COOKIE_SECURE=true` (recomendado quando acessado via HTTPS)

## Desenvolvimento Local

Requer Node.js 22.5+ (ou Node 24/25):

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend (Express): `http://localhost:3000`

### Build de Produção e Testes

```bash
npm run typecheck
npm test
npm run build
npm start
```
