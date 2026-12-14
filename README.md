# 🧱 Ecocaixas MVP

![Status](https://img.shields.io/badge/status-MVP-orange)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![License](https://img.shields.io/badge/license-Privado-lightgrey)
![Conventional Commits](https://img.shields.io/badge/commits-Conventional%20Commits-blue)

Sistema web da **Ecocaixas**, empresa de pré-moldados de concreto, desenvolvido para centralizar três módulos em uma única API e em um único banco de dados.

O projeto contempla:

- **Guia de Escolha:** módulo público para auxiliar clientes na escolha dos produtos.
- **Guia de Montagem:** módulo público acessado por meio de QR Code, com orientações de montagem.
- **Central Administrativa:** módulo restrito a usuários autenticados, destinado a cadastrar e gerenciar os **guias** dos produtos (etapas, checklist, FAQ, manual, publicação) e ao assistente virtual. Os produtos e seus dados técnicos já existem no banco (carga inicial); a Central não cria nem exclui produtos.

---

## 📑 Sumário

- [🧱 Ecocaixas MVP](#-ecocaixas-mvp)
  - [📑 Sumário](#-sumário)
  - [🛠️ Tecnologias e pré-requisitos](#️-tecnologias-e-pré-requisitos)
  - [🚀 Instalação e execução](#-instalação-e-execução)
    - [1. Variáveis de ambiente](#1-variáveis-de-ambiente)
    - [2. Criar os bancos e o usuário](#2-criar-os-bancos-e-o-usuário)
    - [3. Criar as tabelas](#3-criar-as-tabelas)
    - [4. Carregar os dados de exemplo](#4-carregar-os-dados-de-exemplo)
    - [5. Instalar as dependências](#5-instalar-as-dependências)
    - [6. Criar o administrador](#6-criar-o-administrador)
    - [7. Iniciar o servidor](#7-iniciar-o-servidor)
  - [🔎 Como conferir a aplicação](#-como-conferir-a-aplicação)
    - [📖 Documentação da API (Swagger)](#-documentação-da-api-swagger)
  - [📜 Scripts disponíveis](#-scripts-disponíveis)
  - [📁 Estrutura de pastas](#-estrutura-de-pastas)
    - [Organização do código-fonte](#organização-do-código-fonte)
    - [Organização dos uploads](#organização-dos-uploads)
  - [👥 Frentes de trabalho](#-frentes-de-trabalho)
  - [📐 Regras do projeto](#-regras-do-projeto)
  - [🤝 Arquivos compartilhados](#-arquivos-compartilhados)
    - [Boas práticas](#boas-práticas)
  - [🌿 Fluxo de Git](#-fluxo-de-git)
    - [Branches de trabalho](#branches-de-trabalho)
    - [Regras de desenvolvimento](#regras-de-desenvolvimento)
    - [Revisão de PR](#revisão-de-pr)
    - [Fluxo de contribuição](#fluxo-de-contribuição)
    - [Exemplo de ordem de integração](#exemplo-de-ordem-de-integração)
  - [💬 Padrão de commits](#-padrão-de-commits)
    - [1. Estrutura de um commit](#1-estrutura-de-um-commit)
    - [2. Tipos de commits](#2-tipos-de-commits)
    - [3. Exemplos de commits para organização do projeto](#3-exemplos-de-commits-para-organização-do-projeto)
    - [4. Commits com descrição detalhada](#4-commits-com-descrição-detalhada)
    - [5. Exemplos de commits que devem ser evitados](#5-exemplos-de-commits-que-devem-ser-evitados)
    - [6. Padrão de nomenclatura das branches](#6-padrão-de-nomenclatura-das-branches)
    - [7. Exemplos de comandos Git](#7-exemplos-de-comandos-git)
    - [8. Boas práticas de commits](#8-boas-práticas-de-commits)
  - [⚠️ Limitações conhecidas](#️-limitações-conhecidas)
    - [Sessões em memória](#sessões-em-memória)
    - [Banco de desenvolvimento](#banco-de-desenvolvimento)
    - [Dados de exemplo](#dados-de-exemplo)
    - [Vulnerabilidades pendentes no `vitest` (somente desenvolvimento)](#vulnerabilidades-pendentes-no-vitest-somente-desenvolvimento)
  - [🛡️ Como tratar avisos do `npm audit`](#️-como-tratar-avisos-do-npm-audit)
    - [Atualizar o `vitest` para a versão 5](#atualizar-o-vitest-para-a-versão-5)
  - [🧯 Problemas comuns](#-problemas-comuns)
  - [🔐 Segurança e segredos](#-segurança-e-segredos)

---

## 🛠️ Tecnologias e pré-requisitos

Para executar o projeto localmente, é necessário ter instalado:

| Tecnologia | Versão | Finalidade |
|---|---|---|
| Node.js | 22 ou superior | Execução do back-end |
| MySQL | 8 (Laragon) | Banco de dados |
| MySQL Workbench ou HeidiSQL | qualquer | Executar os scripts SQL sem usar terminal |
| npm | Compatível com o Node.js instalado | Gerenciamento de dependências |

**Observações:**
- A versão mínima do Node.js está em `.nvmrc` e em `engines` do `package.json`.
- O MySQL do Laragon precisa estar ligado (**Iniciar Tudo**).

---

## 🚀 Instalação e execução

### 1. Variáveis de ambiente

Copie o `.env.example` para `.env`.

**Windows (PowerShell):** `Copy-Item .env.example .env`
**Windows (CMD):** `copy .env.example .env`
**Linux/macOS:** `cp .env.example .env`

O `.env.example` já vem com os valores de desenvolvimento do banco (`DB_HOST=127.0.0.1`,
`DB_USER=ecocaixas_app` e a senha de desenvolvimento). Revise só:

- `SESSION_SECRET`: texto com pelo menos 32 caracteres.
- `ADMIN_SENHA`: senha do administrador (mínimo 8 caracteres).

**Atenção:** no `.env`, o valor termina no fim da linha. Não escreva comentários na mesma
linha (`DB_HOST=127.0.0.1 // texto` quebra a conexão). Comentário vai em linha própria, com `#`.

### 2. Criar os bancos e o usuário

1. Abra o Laragon e clique em **Iniciar Tudo**.
2. No Workbench, conecte em `127.0.0.1`, porta `3306`, usuário `root` (no Laragon, sem senha).
3. Abra `db/criar-banco.sql` e execute tudo. Ele cria `ecocaixas`, `ecocaixas_test` e o usuário
   `ecocaixas_app` com a senha de desenvolvimento (a mesma do `.env.example`).
4. Atualize a lista de Schemas e confira que os dois bancos aparecem.

### 3. Criar as tabelas

1. Dê duplo clique em `ecocaixas` (fica em negrito). Abra `db/schema.sql` e execute tudo.
2. Repita com `ecocaixas_test`.
3. Confira que cada banco tem 8 tabelas.

Se aparecer "No database selected", faltou selecionar o banco antes de executar.

### 4. Carregar os dados de exemplo

Com `ecocaixas` selecionado (**somente ele, não o de teste**), abra `db/seed-exemplo.sql` e execute.
Esse arquivo só roda em banco **vazio**. Para refazer, veja [`docs/seed.md`](docs/seed.md).

### 5. Instalar as dependências

```bash
npm install
```

### 6. Criar o administrador

```bash
npm run seed
```

Cria o administrador a partir de `ADMIN_EMAIL` e `ADMIN_SENHA` e copia as imagens de
`db/seed-imagens/` para `uploads/imagens/`. Pode ser repetido sem problema.

### 7. Iniciar o servidor

```bash
npm run dev
```

> **Quem tem o `mysql` no PATH** pode usar o terminal no lugar do Workbench:
> `mysql -u root < db/criar-banco.sql` e, para cada banco,
> `mysql -u ecocaixas_app -p ecocaixas < db/schema.sql`. No PowerShell 5.1 o `<` não
> funciona: use `cmd /c "mysql -u root < db\criar-banco.sql"`.

---

## 🔎 Como conferir a aplicação

Após iniciar o servidor, acesse o endpoint de saúde:

```text
http://localhost:3000/api/saude
```

O retorno esperado é:

```json
{
  "status": "ok",
  "banco": "ok"
}
```

Esse retorno indica que a API está funcionando e que a conexão com o banco de dados foi estabelecida.

Depois, confira:

- `http://localhost:3000/guia/caixa-sifonada-40` abre a página do guia de exemplo.
- `npm test` passa (precisa do banco `ecocaixas_test` com as tabelas).
- `npm run build` compila sem erros.

---

### 📖 Documentação da API (Swagger)

Com o servidor em desenvolvimento, acesse:

- Interface: http://localhost:3000/api-docs
- JSON da especificação: http://localhost:3000/api-docs.json

A especificação fica em `docs/openapi.yaml` (escrita à mão, só rotas principais).
Para validar: `npm run docs:validar`.
A rota **não** é exposta quando `NODE_ENV=production`.

---

## 📜 Scripts disponíveis

Os scripts podem ser executados pelo terminal, a partir da raiz do projeto.

| Comando | Função |
|---|---|
| `npm run dev` | Inicia o servidor com recarga automática. |
| `npm run build` | Compila o projeto para `dist/`. |
| `npm start` | Executa a versão compilada. |
| `npm run seed` | Cria o administrador e copia as imagens iniciais. Os produtos vêm de `db/seed-exemplo.sql`. |
| `npm test` | Executa todos os testes (precisa do MySQL e do `.env`). |
| `npm run test:unidade` | Executa somente os testes de unidade. |
| `npm run backup` | Executa o processo de backup (esqueleto). |

---

## 📁 Estrutura de pastas

A organização do projeto busca separar responsabilidades, facilitar a manutenção e permitir o desenvolvimento paralelo das diferentes frentes de trabalho.

```text
Ecocaixas/
│
├── .github/              # Configurações do GitHub
├── backups/              # Backups do projeto
├── db/                   # SQL e carga inicial
│
├── docs/                 # Documentação do projeto
│   ├── diagramas/        # Diagramas
│   └── evidencias/       # Evidências
│
├── public/               # Front-end estático
├── scripts/              # Scripts auxiliares
├── src/                  # Código-fonte do back-end
├── tests/                # Testes automatizados
├── uploads/              # Arquivos enviados
│
├── .env.example          # Exemplo de variáveis de ambiente
├── .gitignore            # Arquivos ignorados pelo Git
├── .nvmrc                # Versão do Node.js
├── package.json          # Dependências e scripts
├── tsconfig.json         # Configuração do TypeScript
└── vitest.config.ts      # Configuração do Vitest
```

### Organização do código-fonte

A pasta `src/` concentra o back-end e suas responsabilidades:

- `routes`: definição das rotas da API.
- `services`: regras de negócio.
- `repositories`: acesso e comunicação com o banco de dados.
- `middlewares`: intermediários de processamento das requisições.
- `ia`: funcionalidades relacionadas à inteligência artificial.
- `utils`: funções e utilitários compartilhados.

### Organização dos uploads

A pasta `uploads/` possui duas categorias principais:

| Diretório | Finalidade | Acesso |
|---|---|---|
| `uploads/imagens` | Armazenamento de imagens | Público |
| `uploads/manuais` | Armazenamento de manuais | **Nunca servida publicamente** |

---

## 👥 Frentes de trabalho

O desenvolvimento está dividido em quatro frentes para facilitar a distribuição de tarefas e a organização da equipe.

| Frente | Responsabilidade |
|---|---|
| **A** | Guia de Escolha |
| **B** | Guia de Montagem |
| **C** | Central Administrativa e assistente virtual |
| **D** | Segurança, testes e documentação |

Cada frente deve priorizar suas respectivas funcionalidades e respeitar os arquivos compartilhados do projeto.

---

## 📐 Regras do projeto

**Produtos e guias**
- Produtos entram no banco só pela carga inicial. A Central Administrativa não cria nem exclui produtos.
- O `slug` de um produto **nunca muda** depois de criado (pode estar em QR Code impresso).
- `PUT /api/admin/produtos/:id` altera só campos do guia, nunca os dados técnicos
  (`dn_min`, `dn_max`, `peso_kg`, `sistema`, `carga`, `entradas_max`).
- A parte pública só mostra guias com `status_guia = 'PUBLICADO'`.
- O id de instalação é gerado com `crypto.randomUUID()` (o pacote `uuid` não é usado).

**Front-end (o servidor aplica uma política de segurança, CSP)**
- Não use `onclick="..."`, `style="..."`, `<script>` ou `<style>` embutidos no HTML: o navegador bloqueia.
- Use `textContent` para mostrar texto vindo da API. Se precisar de `innerHTML`,
  passe cada valor por `escapeHtml()` (`public/js/seguranca.js`).
- Chamadas à API passam por `public/js/api.js`.
- As telas devem tolerar imagem ausente (ainda não temos as imagens).

**Back-end e testes**
- Consultas SQL sempre parametrizadas (`?`). Nada de concatenar texto do usuário.
- No TypeScript os campos são camelCase; no banco, snake_case. A conversão fica no repositório.
- Cada frente cria o próprio arquivo de teste em `tests/api/` e não edita `saude.test.ts`.
- Cada teste cria os próprios dados no `ecocaixas_test` e limpa depois. Nenhum teste depende do seed.
- Dependência nova ou mudança no `schema.sql` exige aviso à equipe.

**Contratos entre as frentes:** formatos de JSON, resposta de `GET /api/guias/:slug` e do assistente.
<!-- Adicione aqui o link do documento quando ele existir -->

## 🤝 Arquivos compartilhados

Alguns arquivos possuem impacto direto em diferentes módulos e, por isso, exigem atenção especial durante o desenvolvimento.

**Os arquivos abaixo só devem ser modificados mediante aviso prévio à equipe:**

| Arquivo | Responsabilidade |
|---|---|
| `db/schema.sql` | Estrutura do banco de dados |
| `src/app.ts` | Configuração principal da aplicação |
| `src/config/env.ts` | Configuração das variáveis de ambiente |
| `src/repositories/produto.repository.ts` | Acesso aos dados dos produtos |
| `package.json` | Dependências e scripts do projeto |

### Boas práticas

- Avise a equipe antes de modificar qualquer arquivo compartilhado.
- Evite alterações simultâneas nesses arquivos.
- Comunique mudanças que possam afetar outras frentes.
- Antes de integrar alterações, verifique possíveis conflitos.

---

## 🌿 Fluxo de Git

O projeto usa **branches pequenas, cada uma focada em uma funcionalidade**. A equipe tem 4 pessoas, divididas por camada:

| Sigla | Pessoa | Onde trabalha |
|---|---|---|
| **BD** | Banco de dados | `db/`, `src/repositories/`, `src/models/` |
| **BE** | Back-end | `src/routes/`, `src/services/`, `src/middlewares/`, `src/ia/`, `src/utils/` |
| **FE** | Front-end | `public/` |
| **AP** | Apoio (auxilia todos) | `tests/`, `docs/`, `scripts/`, README, `package.json` e revisão de PRs |

A descrição detalhada de cada branch (objetivo, arquivos permitidos, teste e critério de pronto) está em [`docs/branches.md`](docs/branches.md).

### Branches de trabalho

| # | Branch | Pessoa | Requisitos | Depende de |
|---|---|---|---|---|
| 1 | `docs/contratos-e-helper-testes` | AP | Base de todos os RF | Nenhuma |
| 2 | `feature/db-repositorios-montagem` | BD | RF11, RF13 | `docs/contratos-e-helper-testes` |
| 3 | `feature/db-repositorios-admin` | BD | RF14, RF15, RF16, RF17, RF20 | `docs/contratos-e-helper-testes` |
| 4 | `feature/escolha-recomendacao-api` | BE | RF03, RF04, RF05, RF06 | `docs/contratos-e-helper-testes` |
| 5 | `feature/montagem-api` | BE | RF07, RF08, RF10, RF11 | `feature/db-repositorios-montagem` |
| 6 | `feature/assistente-api` | BE | RF13 | `feature/db-repositorios-montagem` e `feature/montagem-api` |
| 7 | `feature/admin-login-api` | BE | RF14 | `feature/db-repositorios-admin` |
| 8 | `feature/admin-guia-api` | BE | RF15, RF16, RF17 | `feature/admin-login-api` |
| 9 | `feature/admin-publicacao-api` | BE | RF20, RF21 | `feature/admin-guia-api` e `feature/montagem-api` |
| 10 | `feature/escolha-ui` | FE | RF01, RF02, RF04, RF05, RF06 | `feature/escolha-recomendacao-api` |
| 11 | `feature/montagem-ui` | FE | RF08, RF09, RF10, RF11, RF12 | `feature/montagem-api` |
| 12 | `feature/assistente-ui` | FE | RF13 | `feature/assistente-api` e `feature/montagem-ui` |
| 13 | `feature/admin-login-ui` | FE | RF14 | `feature/admin-login-api` |
| 14 | `feature/admin-editor-ui` | FE | RF15, RF16, RF17 | `feature/admin-guia-api` e `feature/admin-login-ui` |
| 15 | `feature/admin-publicacao-ui` | FE | RF20, RF21 | `feature/admin-publicacao-api`, `feature/admin-editor-ui` e `feature/montagem-ui` |

**Como ler a coluna "Depende de":** a branch só é integrada na `main` depois que todas as listadas já foram integradas. O FE pode começar antes, usando os exemplos de JSON do documento de contratos, mas só faz o merge depois da API correspondente.

**Fora do escopo agora** (só se sobrar tempo, sem contar com elas): RF18 (manual em PDF), RF19 (rascunho com IA), RF22 (painel de indicadores) e RF23 (perguntas encaminhadas). RF02 fica sem vazão e capacidade, RF08 sem alerta de segurança e RF12 sem cuidados de manutenção.

**Tarefas pequenas, sem requisito** (feitas pelo AP em branches curtas próprias): `chore/atualiza-vitest`, `chore/backup-script` e `docs/evidencias`.

### Regras de desenvolvimento

1. Cada pessoa trabalha **uma branch por vez**, nas branches da sua sigla na tabela.
2. Toda branch nasce da `main` **atualizada** (`git pull origin main`), nunca de outra branch.
3. Não crie a branch antes de as branches das quais ela depende estarem integradas na `main`.
4. Alterações na `main` somente por **Pull Request (PR)**, com pelo menos **1 aprovação**.
5. Cada branch trabalha só nos arquivos da sua camada. Se precisar de algo de outra camada, peça à pessoa responsável em vez de editar.
6. `app.ts`, `env.ts`, `schema.sql` e `package.json` só mudam com aviso à equipe.
7. Cada branch cria o próprio arquivo de teste em `tests/api/` e não edita o `saude.test.ts`.
8. Commits no padrão da seção [Padrão de commits](#-padrão-de-commits).

### Revisão de PR

- **Revisão cruzada:** o PR do FE é revisado pelo BE (confere o contrato), o do BE pelo BD (confere as consultas), o do BD pelo BE (confere o uso) e o do AP por quem estiver livre.
- **O AP confere em todo PR:** `npm run build` sem erro, testes passando, nenhum `.env` nem arquivo de `uploads/` no commit e `package.json` intacto (ou alterado com aviso).
- A descrição do PR cita o RF, os arquivos alterados e como testar.

### Fluxo de contribuição

```text
main (atualizada)
  │
  ▼
git pull origin main
  │
  ▼
git checkout -b feature/nome-da-branch
  │
  ▼
Commits padronizados → push → Pull Request
  │
  ▼
Revisão cruzada + conferência do AP
  │
  ▼
Integração na main
  │
  ▼
Quem depende desta branch pode criar a sua
```

### Exemplo de ordem de integração

```text
1. docs/contratos-e-helper-testes
2. feature/db-repositorios-montagem · feature/db-repositorios-admin · feature/escolha-recomendacao-api
3. feature/montagem-api · feature/admin-login-api · feature/escolha-ui
4. feature/assistente-api · feature/admin-guia-api · feature/montagem-ui · feature/admin-login-ui
5. feature/admin-publicacao-api · feature/assistente-ui · feature/admin-editor-ui
6. feature/admin-publicacao-ui
```

Branches da mesma linha não dependem entre si e podem ser feitas em paralelo.

---

## 💬 Padrão de commits

Para manter o histórico do Git organizado, facilitar a identificação das alterações e melhorar a colaboração entre os integrantes, o projeto adota o padrão **Conventional Commits**.

### 1. Estrutura de um commit

O formato recomendado é:

```text
tipo(escopo): descrição objetiva da alteração
```

| Elemento | Descrição |
|---|---|
| `tipo` | Identifica a natureza da alteração. |
| `escopo` | Indica o módulo ou área afetada (opcional). |
| `descrição` | Resume o que foi realizado. |

Exemplo:

```bash
git commit -m "feat(escolha): adicionar filtro por categoria de produto"
```

### 2. Tipos de commits

Utilize os seguintes tipos para classificar as alterações:

| Tipo | Quando utilizar | Exemplo |
|---|---|---|
| `feat` | Adição de novas funcionalidades | `feat: adicionar guia de escolha` |
| `fix` | Correção de erros ou bugs | `fix: corrigir validação de formulário` |
| `refactor` | Reestruturação de código sem alterar funcionalidades | `refactor: reorganizar estrutura de pastas` |
| `style` | Alterações visuais ou de formatação sem mudança de lógica | `style: ajustar espaçamento dos componentes` |
| `docs` | Alterações na documentação | `docs: atualizar README` |
| `test` | Criação ou alteração de testes | `test: adicionar testes de autenticação` |
| `chore` | Tarefas administrativas e manutenção | `chore: atualizar dependências` |
| `perf` | Melhorias de desempenho | `perf: otimizar consulta de produtos` |
| `build` | Alterações no processo de compilação ou build | `build: ajustar configuração do TypeScript` |
| `ci` | Alterações em integração e entrega contínua | `ci: configurar pipeline de testes` |
| `revert` | Reversão de um commit anterior | `revert: reverter implementação do filtro` |


### 3. Exemplos de commits para organização do projeto

Para alterações estruturais, utilize preferencialmente `chore` ou `refactor`, dependendo da natureza da mudança.

```bash
chore: criar estrutura inicial de diretórios

chore: adicionar pastas de documentação e evidências

refactor: reorganizar estrutura de pastas e arquivos

refactor: separar responsabilidades dos módulos

chore: adicionar arquivo .env.example

chore: configurar .gitignore

docs: atualizar mapa de pastas do projeto
```

### 4. Commits com descrição detalhada

Quando uma alteração envolver várias modificações relacionadas, é possível utilizar uma descrição complementar.

Exemplo:

```bash
git commit -m "feat(admin): implementar cadastro de produtos" -m "Adicionar formulário de cadastro, validação dos campos e integração com a API."
```

Resultado esperado:

```text
feat(admin): implementar cadastro de produtos

Adicionar formulário de cadastro, validação dos campos e integração com a API.
```

### 5. Exemplos de commits que devem ser evitados

Evite mensagens genéricas que não expliquem o que foi alterado.

| Evite | Prefira |
|---|---|
| `alterações` | `feat(escolha): adicionar filtro de produtos` |
| `ajustes` | `fix(admin): corrigir validação de login` |
| `atualização` | `docs: atualizar instruções de instalação` |
| `mudanças no código` | `refactor: separar lógica dos serviços` |
| `teste` | `test: adicionar testes de autenticação` |
| `commit inicial` | `chore: configurar estrutura inicial do projeto` |
| `arrumando coisas` | `fix(montagem): corrigir carregamento de imagens` |

### 6. Padrão de nomenclatura das branches

Além dos commits, as branches devem seguir uma nomenclatura consistente.

| Prefixo | Finalidade | Exemplo |
|---|---|---|
| `feature/` | Nova funcionalidade | `feature/filtro-produtos` |
| `fix/` | Correção de problemas | `fix/login-admin` |
| `refactor/` | Reestruturação de código | `refactor/estrutura-pastas` |
| `docs/` | Documentação | `docs/atualizar-readme` |
| `test/` | Testes | `test/autenticacao` |
| `chore/` | Manutenção | `chore/configuracao-projeto` |

**Importante:** as branches de trabalho são as 15 listadas em [Fluxo de Git](#-fluxo-de-git). As antigas `feature/escolha`, `feature/montagem`, `feature/admin` e `feature/seguranca-testes` **não são usadas**. Os prefixos da tabela acima valem também para branches auxiliares.

### 7. Exemplos de comandos Git

**Verificar o estado atual:**

```bash
git status
```

**Visualizar o histórico:**

```bash
git log --oneline
```

**Adicionar alterações:**

```bash
git add .
```

**Criar um commit:**

```bash
git commit -m "feat(escolha): adicionar seleção de produtos"
```

**Enviar alterações para o repositório remoto:**

```bash
git push origin feature/escolha
```

**Criar uma branch auxiliar:**

```bash
git checkout -b feature/nova-funcionalidade
```

**Atualizar a branch local:**

```bash
git pull origin feature/escolha
```

### 8. Boas práticas de commits

- Faça commits pequenos e relacionados a uma única finalidade.
- Utilize mensagens objetivas e descritivas.
- Escreva as mensagens em português, mantendo os tipos padronizados em inglês.
- Utilize letras minúsculas nas descrições.
- Prefira verbos no infinitivo, como `adicionar`, `corrigir`, `implementar` e `organizar`.
- Não misture funcionalidades diferentes no mesmo commit.
- Não envie arquivos `.env`, senhas ou outros segredos.
- Antes de realizar o push, confira as alterações com `git status`.
- Avise a equipe antes de modificar arquivos compartilhados.

---

## ⚠️ Limitações conhecidas

### Sessões em memória
As sessões do administrador ficam na memória do servidor. Reiniciar o servidor desloga todos
e não dá para rodar mais de uma instância. Solução futura: guardar sessões no MySQL.

### Banco de desenvolvimento
- O usuário `ecocaixas_app` usa uma senha de desenvolvimento **pública** (está no Git).
  Vale só para uso local, onde o MySQL do Laragon aceita conexões apenas da própria máquina.
- Na publicação, crie outro usuário, com senha forte e fora do Git.
- Fora de produção, a conexão usa `allowPublicKeyRetrieval` (exigência do MySQL 8 sem TLS).
  Na publicação, configure TLS na conexão com o banco.

### Dados de exemplo
- `db/seed-exemplo.sql` só roda em banco vazio e todos os valores são **fictícios**:
  precisam ser validados com a Ecocaixas.
- **Imagens:** ainda não existem. `db/seed-imagens/` está vazia e as telas precisam tolerar imagem ausente.
- **Manual em PDF:** o arquivo de exemplo é simulado e a lógica completa entra no final do projeto.
  Por enquanto, usa-se o `manual_texto`.

### Vulnerabilidades pendentes no `vitest` (somente desenvolvimento)
Em 10/12/2026, `npm audit` aponta 3 avisos em `vitest`, `@vitest/mocker` e `tinypool`.

- **Produção:** `npm audit --omit=dev` retorna **0 vulnerabilidades**.
- **Motivo de seguir assim:** esses pacotes só rodam nos testes, na máquina da equipe.
- **Correção:** atualizar para `vitest@5.1.2` (mudança de versão principal). Resolver antes da entrega final.

## 🛡️ Como tratar avisos do `npm audit`

Regra principal: **nunca rode `npm audit fix --force`**.

1. Veja se afeta a produção: `npm audit --omit=dev`. Se afeta, corrija na hora.
2. Atualize **um pacote por vez**, com versão exata: `npm install pacote@versao`.
3. Depois de cada atualização, rode `npm run build`, `npm run test:unidade` e `npm test`.
4. Se algo quebrar, volte: `git checkout -- package.json package-lock.json` e `npm install`.

### Atualizar o `vitest` para a versão 5
1. `git checkout -b chore/atualiza-vitest`
2. Confira o Node exigido: `npm view vitest@5.1.2 engines`
3. `npm install -D vitest@5.1.2`
4. `npm run test:unidade`. Se rejeitar a configuração, confira o `vitest.config.ts`
   (opção `fileParallelism` e `test.env.BASE_URL`) na documentação da versão 5.
5. Com o MySQL ligado: `npm test` (todos os testes devem passar).
6. `npm audit`: os avisos do `vitest` devem sumir.
7. Commit de `package.json` e `package-lock.json` e Pull Request avisando a equipe.
8. Depois de aprovado, apague a subseção "Vulnerabilidades pendentes no `vitest`".


---

## 🧯 Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| "Configuração inválida no .env" listando tudo como `undefined` | O `.env` não existe, está vazio ou foi salvo em UTF-16 | `Copy-Item .env.example .env` e salvar em UTF-8 |
| Conexão falha com `host=127.0.0.1 // ...` | Comentário na mesma linha do valor no `.env` | Deixar só o valor na linha |
| `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` | MySQL 8 sem TLS | Já tratado em `src/db/conexao.ts` fora de produção; confira se o arquivo está atualizado |
| `ER_ACCESS_DENIED_ERROR` | Usuário ou senha diferentes entre o `.env` e o banco | Reexecutar `db/criar-banco.sql` e conferir o `DB_PASSWORD` |
| `ER_BAD_DB_ERROR` | O banco não existe | Executar `db/criar-banco.sql` |
| `ECONNREFUSED` | MySQL desligado ou porta diferente | **Iniciar Tudo** no Laragon; conferir `DB_PORT` |
| "No database selected" no Workbench | Banco não selecionado | Duplo clique no banco antes de executar |
| `npm test` falha com `BASE_URL: Invalid URL` | O Vitest define `BASE_URL` por conta própria | Conferir `test.env.BASE_URL` no `vitest.config.ts` |
| `npm test` falha ao conectar | `ecocaixas_test` sem permissão ou inexistente | Reexecutar `db/criar-banco.sql` |
| Login do admin com a senha nova não funciona | O seed não troca senha de admin existente | `DELETE FROM usuarios WHERE email = '...';` e `npm run seed` |
| `npm.ps1 não pode ser carregado porque a execução de scripts foi desabilitada` | Política de execução do PowerShell | Usar `npm.cmd install`, rodar no CMD, ou `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` |
| `ERR_REQUIRE_ESM` ao rodar `npm test` | Node anterior à 22.12 | Atualizar o Node para 22.12 ou superior, ou renomear `vitest.config.ts` para `vitest.config.mts` |

---

## 🔐 Segurança e segredos

**ATENÇÃO:** o arquivo `.env` e qualquer informação confidencial nunca devem ser enviados para o Git.

Regras importantes:

- Nunca versionar o arquivo `.env`.
- Nunca compartilhar senhas ou credenciais no repositório.
- Não inserir tokens ou chaves de API diretamente no código.
- Utilizar `.env.example` para documentar as variáveis necessárias, sem incluir valores secretos reais.
- Garantir que os arquivos sensíveis estejam protegidos pelo `.gitignore`.
- A senha de desenvolvimento do banco (`ecocaixas_dev_2026`) é pública e só vale localmente.
  Segredos reais (`SESSION_SECRET` e `ADMIN_SENHA` definitivos, senhas de publicação) nunca vão para o Git.

A segurança das credenciais e dos dados do projeto é responsabilidade de todos os integrantes da equipe.

---

**Ecocaixas MVP** — Desenvolvimento colaborativo, organização e tecnologia aplicados a soluções em pré-moldados de concreto.