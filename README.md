# Ecocaixas MVP

Sistema web da Ecocaixas (pré-moldados de concreto) com três módulos numa única API e num único banco:
Guia de Escolha (público), Guia de Montagem (público, via QR Code) e Central Administrativa (login).

## Pré-requisitos
- Node.js 24 (veja `.nvmrc`)
- MySQL 8

## Passo a passo
1. Copie o `.env`:
   - Linux/macOS: `cp .env.example .env`
   - Windows (CMD): `copy .env.example .env`
   - Windows (PowerShell): `Copy-Item .env.example .env`
2. Edite `db/criar-banco.sql` trocando `TROQUE_ESTA_SENHA` e use **a mesma senha** em `DB_PASSWORD` no `.env`. Preencha também `SESSION_SECRET` (32+ caracteres) e `ADMIN_SENHA`.
3. Crie os bancos: `mysql -u root -p < db/criar-banco.sql`
4. `npm install`
5. `npm run seed`
6. `npm run dev`

## Como conferir
Abra http://localhost:3000/api/saude. Deve aparecer `{"status":"ok","banco":"ok"}`.

## Scripts
| Script | Função |
|---|---|
| `npm run dev` | Servidor com recarga automática |
| `npm run build` | Compila para `dist/` |
| `npm start` | Executa o compilado |
| `npm run seed` | Carga inicial (pendente) |
| `npm test` | Todos os testes (precisa do MySQL e do `.env`) |
| `npm run test:unidade` | Só testes de unidade |
| `npm run backup` | Backup (esqueleto) |

## Mapa de pastas
- `src/` back-end (routes, services, repositories, middlewares, ia, utils)
- `public/` front-end estático
- `db/` SQL e carga inicial
- `uploads/imagens` (pública) e `uploads/manuais` (**nunca** servida)
- `tests/`, `scripts/`, `docs/`

## Frentes de trabalho
- **A**: Guia de Escolha
- **B**: Guia de Montagem
- **C**: Central Administrativa e assistente virtual
- **D**: Segurança, testes e documentação

## Arquivos compartilhados
Só mudam com aviso à equipe: `db/schema.sql`, `src/app.ts`, `src/config/env.ts`, `src/repositories/produto.repository.ts` e `package.json`.

## Fluxo de Git
Branches: `feature/escolha`, `feature/montagem`, `feature/admin`, `feature/seguranca-testes`.
Alterações na `main` somente por pull request.

## Limitações conhecidas
Sessões ficam em memória (reiniciar o servidor desloga todos).

## ⚠️ Segredos
O `.env` e qualquer segredo **nunca** vão para o Git.