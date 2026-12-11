# Branches do projeto

Este documento descreve as 15 branches de trabalho. A tabela resumida, a regra de revisão e o fluxo estão no [README](../README.md#-fluxo-de-git).

**Pessoas:** BD = banco de dados · BE = back-end · FE = front-end · AP = apoio.

## Antes de começar qualquer branch

Já devem estar na `main`: `engines` em `>=22.12`, `vitest.config.mts`, `POST /api/admin/produtos` removido de `admin.routes.ts`, `WHATSAPP_NUMERO` no `env.ts` e no `.env.example`, e o README atualizado.

Criar uma branch (sempre da `main` atualizada):

```bash
git checkout main
git pull origin main
git checkout -b feature/nome-da-branch
```

Antes de abrir o Pull Request:

```bash
npm run build
npm run test:unidade
npm test
git status
```

`git status` não pode mostrar `.env`, `node_modules/`, `dist/` nem arquivos dentro de `uploads/`.

## Regras comuns a todas as branches

- **Nunca alterar:** `src/app.ts`, `src/config/env.ts`, `db/schema.sql`, `src/db/conexao.ts`, `package.json` e `package-lock.json`. Se for preciso, avise a equipe e deixe o AP ou o dono do arquivo fazer.
- Cada branch cria **o próprio arquivo de teste** e não edita `tests/api/saude.test.ts`. Cada teste cria os próprios dados no `ecocaixas_test` (helper da branch 1) e limpa depois. Nenhum teste depende do seed.
- SQL sempre parametrizado (`?`). Erros no formato `{ erro: { codigo, mensagem } }`. Sem `stack trace` para o cliente.
- Front-end: sem `onclick`, `style` inline, `<script>` ou `<style>` embutidos (o CSP bloqueia). Texto da API com `textContent` ou `escapeHtml()`. Chamadas via `public/js/api.js`. Telas devem tolerar imagem ausente.
- Se a branch precisar de algo de outra camada, peça à pessoa responsável em vez de editar o arquivo.
- A descrição do PR cita o RF, os arquivos alterados e como testar.

---

## 1. `docs/contratos-e-helper-testes`
- **Pessoa:** AP · **Requisitos:** base de todos os RF · **Depende de:** nenhuma
- **Objetivo:** fechar os formatos que BD, BE e FE usam, e entregar o helper de testes.
- **Pode tocar:** `docs/contratos.md` (novo), `tests/api/helpers/dados.ts` (novo)
- **Não pode tocar:** código em `src/` e `public/`
- **O que entregar:**
  - `docs/contratos.md` com:
    - formato dos JSON de `pecas` e `ferramentas` (lista de textos, como no seed) e de `etapas_confirmadas` (ordens das etapas);
    - resposta de `GET /api/guias/:slug` (só `PUBLICADO`; rascunho ou inexistente dá 404);
    - corpo e resposta de `POST /api/recomendacoes`, de `POST /api/instalacoes` e de confirmar e concluir etapa;
    - corpo e resposta de `POST /api/assistente/perguntas` (origem `PADRAO`, `FAQ`, `IA` ou `ENCAMINHADA`);
    - regra de publicação (proposta: no mínimo 1 etapa, título e texto preenchidos, tempo estimado informado, etapa crítica com pelo menos 1 item de checklist; etapa sem imagem é aviso, não bloqueio);
    - mapeamento do modo leigo para os campos do produto; critério de desempate; uso do marcador `{tubo}`; peso acima do limite (`>`);
    - formato do caminho de imagem (só o nome do arquivo);
    - tipos e tamanho máximo de upload.
  - Helper que cria produto, etapas, checklist e FAQ de teste no `ecocaixas_test` e limpa tudo depois.
- **Teste:** um teste que usa o helper para criar e limpar dados.
- **Pronto quando:** a equipe revisou o documento no PR e o helper funciona com `npm test`.

## 2. `feature/db-repositorios-montagem`
- **Pessoa:** BD · **Requisitos:** RF11, RF13 · **Depende de:** `docs/contratos-e-helper-testes`
- **Objetivo:** consultas de instalação e de perguntas do assistente.
- **Pode tocar:** `src/repositories/instalacao.repository.ts`, `src/repositories/pergunta.repository.ts`, `src/models/instalacao.model.ts` (só para ajustes), `tests/api/repositorio-montagem.test.ts` (novo)
- **Não pode tocar:** `produto.repository.ts`, rotas e serviços
- **O que entregar:**
  - Instalação: criar (id com `crypto.randomUUID()` e `etapas_confirmadas` = `'[]'`), buscar por id, gravar progresso (etapa atual e etapas confirmadas) e concluir (`concluida_em`).
  - Pergunta: registrar com `origem`, `produto_id`, `instalacao_id` e `faq_id` opcionais.
  - Leitura segura do JSON de `etapas_confirmadas` (JSON malformado vira lista vazia).
- **Teste:** cria instalação, grava progresso, conclui e registra pergunta (com e sem `faq_id`).
- **Pronto quando:** as funções têm tipos de entrada e saída claros, o teste passa e o BE consegue usá-las sem escrever SQL.

## 3. `feature/db-repositorios-admin`
- **Pessoa:** BD · **Requisitos:** RF14, RF15, RF16, RF17, RF20 · **Depende de:** `docs/contratos-e-helper-testes`
- **Objetivo:** consultas de usuário e escritas do guia.
- **Pode tocar:** `src/repositories/usuario.repository.ts`, `etapa.repository.ts` (acrescentar escrita), `faq.repository.ts` (acrescentar escrita), `produto.repository.ts` (acrescentar no final, com aviso à equipe), `tests/api/repositorio-admin.test.ts` (novo)
- **Não pode tocar:** `schema.sql`, rotas e serviços
- **O que entregar:**
  - Usuário: buscar por e-mail e por id. O hash nunca sai da camada de serviço.
  - Ficha do guia (`produto.repository.ts`): atualizar só campos do guia (`tempo_estimado_min`, `pecas`, `ferramentas`, `imagem`, `imagem_mapa`, `motivo_recomendacao`) e trocar `status_guia`. **Nunca** o `slug` nem os dados técnicos (`dn_min`, `dn_max`, `peso_kg`, `sistema`, `carga`, `entradas_max`).
  - Etapas: substituir a lista de etapas e checklist de um produto numa transação (`emTransacao`).
  - FAQ: salvar por id (atualizar o existente, inserir o novo, apagar só o removido), para não perder o `faq_id` das perguntas já registradas.
- **Teste:** cada função, incluindo que os dados técnicos não mudam e que o `faq_id` se mantém ao salvar o FAQ.
- **Pronto quando:** o teste passa e o PR avisa a equipe que `produto.repository.ts` foi alterado.

## 4. `feature/escolha-recomendacao-api`
- **Pessoa:** BE · **Requisitos:** RF03, RF04, RF05, RF06 · **Depende de:** `docs/contratos-e-helper-testes`
- **Objetivo:** API do Guia de Escolha.
- **Pode tocar:** `src/routes/escolha.routes.ts`, `src/services/recomendacao.service.ts`, `tests/api/escolha.test.ts` (novo)
- **Não pode tocar:** `produto.repository.ts` (só leitura: `listar`, `buscarPorSlug`), `mapa.repository.ts` (só leitura)
- **O que entregar:**
  - `GET /api/produtos`: lista de produtos com dados técnicos (inclui rascunhos) e link do guia só se estiver `PUBLICADO`.
  - `POST /api/recomendacoes` (validado com `zod`): modo leigo e modo técnico. Compara no servidor com os dados do banco e devolve o produto recomendado com a justificativa. Se as respostas forem insuficientes, devolve recomendação geral com aviso **(a confirmar)**.
  - Dados do RF04: imagem, medida interna, peso, nota "o nome não é a medida interna" e `pesoAlto` quando `pesoKg > PESO_LIMITE_KG` (cálculo no servidor, com `env`).
  - `GET /api/produtos/:slug/mapa`: pontos numerados, ou lista vazia se o produto não tiver mapa.
  - RF06: link `https://wa.me/<WHATSAPP_NUMERO>?text=<mensagem com o produto>` montado no servidor.
- **Teste:** recomendação nos dois modos, caso "não sei" na grossura, entrada insuficiente, `pesoAlto`, produto sem mapa e corpo inválido (400).
- **Pronto quando:** as respostas seguem o contrato e o teste passa sem depender do seed.

## 5. `feature/montagem-api`
- **Pessoa:** BE · **Requisitos:** RF07, RF08, RF10, RF11 · **Depende de:** `feature/db-repositorios-montagem`
- **Objetivo:** API do Guia de Montagem e do progresso da instalação.
- **Pode tocar:** `src/routes/montagem.routes.ts`, `src/services/instalacao.service.ts`, `tests/api/montagem.test.ts` (novo)
- **Não pode tocar:** a rota `GET /guia/:slug` já implementada (só se for estritamente necessário), `etapa.repository.ts` (só leitura)
- **O que entregar:**
  - `GET /api/guias/:slug`: só guia `PUBLICADO` (senão 404). Devolve produto, peças, ferramentas, tempo estimado, etapas e checklist.
  - Isole a montagem do guia numa função do serviço (`montarGuia`) para a branch 9 reutilizar na prévia.
  - `POST /api/instalacoes`, `GET /api/instalacoes/:id` (para retomar) e `POST /api/instalacoes/:id/concluir`.
  - `POST /api/instalacoes/:id/etapas/:ordem/confirmar`: **valida no servidor** **(a confirmar)**:
    - a etapa anterior já está confirmada;
    - em etapa crítica, todos os itens do checklist vêm marcados (itens identificados pela ordem);
    - `concluir` exige todas as etapas confirmadas.
- **Teste:** guia publicado (200) e rascunho (404); pular etapa é recusado; etapa crítica com item faltando é recusada; retomar progresso; concluir.
- **Pronto quando:** a regra do RF10 não depende da tela e o teste passa.

## 6. `feature/assistente-api`
- **Pessoa:** BE · **Requisitos:** RF13 · **Depende de:** `feature/db-repositorios-montagem` e `feature/montagem-api`
- **Objetivo:** assistente virtual em camadas.
- **Pode tocar:** `src/routes/assistente.routes.ts`, `src/services/assistente.service.ts`, `tests/api/assistente.test.ts` (novo)
- **Não pode tocar:** `src/ia/*` (usar `criarProvedorIA()` como está), repositórios (só usar)
- **O que entregar:**
  - `POST /api/assistente/perguntas` com o limitador de requisições que já está na rota.
  - Camadas **(a confirmar)**:
    - pergunta sugerida da etapa (resposta fixa e fonte, origem `PADRAO`);
    - pergunta digitada casada com as palavras-chave do FAQ (`FAQ`);
    - consulta ao provedor de IA com o manual (`IA`);
    - sem resposta, ou provedor com erro: origem `ENCAMINHADA`, nunca erro 500 para o instalador.
  - Registra toda pergunta em `perguntas_assistente`, com tamanho máximo de 300 caracteres.
- **Teste:** uma pergunta para cada origem, falha do provedor vira `ENCAMINHADA`, pergunta longa é recusada (400).
- **Pronto quando:** cada pergunta fica registrada com a origem correta.

## 7. `feature/admin-login-api`
- **Pessoa:** BE · **Requisitos:** RF14 · **Depende de:** `feature/db-repositorios-admin`
- **Objetivo:** login e logout do administrador.
- **Pode tocar:** `src/routes/auth.routes.ts`, `src/services/auth.service.ts`, `tests/api/auth.test.ts` (novo)
- **Não pode tocar:** `autenticacao.middleware.ts` e `limites.middleware.ts` (já prontos)
- **O que entregar:**
  - `POST /api/admin/login` (validado com `zod`): confere o hash com `bcryptjs`, renova a sessão (`session.regenerate`) e grava `usuarioId`.
  - Mesma mensagem para e-mail inexistente e senha errada (não revelar qual dos dois errou).
  - `POST /api/admin/logout`: destrói a sessão e limpa o cookie `ecocaixas.sid`.
- **Teste:** login correto (cria o usuário de teste com hash), senha errada (401), rota admin sem sessão (401) e com sessão (não 401), logout.
- **Pronto quando:** o limite de 5 tentativas por 15 minutos continua funcionando.

## 8. `feature/admin-guia-api`
- **Pessoa:** BE · **Requisitos:** RF15, RF16, RF17 · **Depende de:** `feature/admin-login-api`
- **Objetivo:** gerenciar a ficha, as etapas, o FAQ e as imagens do guia.
- **Pode tocar:** `src/routes/admin.routes.ts` (só as linhas destas rotas), `src/services/produtoAdmin.service.ts`, `src/middlewares/upload.middleware.ts`, `src/utils/arquivos.ts`, `tests/api/admin-guia.test.ts` (novo)
- **Não pode tocar:** as rotas de publicação, prévia e QR Code (branch 9)
- **O que entregar:**
  - `GET /api/admin/produtos` e `GET /api/admin/produtos/:id`.
  - `PUT /api/admin/produtos/:id`: altera só a ficha do guia, recusando qualquer dado técnico ou `slug` no corpo **(opção A, a confirmar)**.
  - `PUT /api/admin/produtos/:id/etapas`: substitui etapas e checklist. Em rascunho aceita título e texto vazios.
  - `PUT /api/admin/produtos/:id/faq`: normaliza as palavras-chave (sem acento, minúsculas).
  - `POST /api/admin/uploads/imagem`: `multer` com tipos aceitos e tamanho máximo do contrato, nome de arquivo gerado pelo servidor e gravação só em `uploads/imagens`. **Nunca em `uploads/manuais`.**
- **Teste:** tudo exige sessão (401), `PUT` não altera dados técnicos, upload recusa tipo ou tamanho inválido, FAQ mantém o `id` ao salvar.
- **Pronto quando:** o AP revisa o upload (tipo, tamanho, nome do arquivo, caminho) e aprova.

## 9. `feature/admin-publicacao-api`
- **Pessoa:** BE · **Requisitos:** RF20, RF21 · **Depende de:** `feature/admin-guia-api` e `feature/montagem-api`
- **Objetivo:** publicar, despublicar, pré-visualizar e gerar QR Code.
- **Pode tocar:** `src/routes/admin.routes.ts` (só as linhas destas rotas), `src/services/produtoAdmin.service.ts`, `src/utils/qrcode.ts`, `tests/api/admin-publicacao.test.ts` (novo)
- **Não pode tocar:** `instalacao.service.ts` (só reutilizar o `montarGuia`)
- **O que entregar:**
  - `POST .../publicar`: valida a regra do contrato e devolve a lista do que falta. Etapa sem imagem é só aviso.
  - `POST .../despublicar`.
  - `GET .../previa`: mesmo formato do guia público, mas para rascunho, e **sem criar instalação nem registrar pergunta**.
  - `GET .../qrcode`: só para guia `PUBLICADO`. A imagem aponta para `BASE_URL` + `/guia/<slug>`, com opção de baixar.
- **Teste:** publicar com e sem as condições, despublicar faz o guia deixar de abrir no público, prévia de rascunho, QR de rascunho é recusado.
- **Pronto quando:** publicar e despublicar refletem em `GET /api/guias/:slug`.

## 10. `feature/escolha-ui`
- **Pessoa:** FE · **Requisitos:** RF01, RF02, RF04, RF05, RF06 · **Depende de:** `feature/escolha-recomendacao-api`
- **Objetivo:** telas do Guia de Escolha.
- **Pode tocar:** `public/escolha/*`, `public/css/tema.css` (só acrescentar)
- **Não pode tocar:** `public/js/api.js` e `public/js/seguranca.js` (só usar), `public/montagem/*` e `public/admin/*`
- **O que entregar:**
  - Modo leigo (o que será instalado, onde ficará, quantos canos, grossura com opção "não sei") e modo técnico (categoria, sistema, norma, DN e observações). **Sem** vazão nem capacidade.
  - Resultado: imagem, medida interna, peso, a nota de que o nome não é a medida interna, o alerta de peça pesada, a justificativa e o aviso quando a recomendação for geral.
  - Mapa com pontos numerados e painel com nome, medida, encaixe e dica. A medida do tubo reflete o DN informado (`{tubo}`) **(a confirmar quem troca)**. Produto sem mapa mostra "mapa indisponível".
  - Botão de WhatsApp (link vindo do servidor).
- **Teste:** manual, com o roteiro no PR (os dois modos, "não sei", produto sem mapa, imagem ausente).
- **Pronto quando:** funciona no celular, sem erro no console e sem bloqueio do CSP.

## 11. `feature/montagem-ui`
- **Pessoa:** FE · **Requisitos:** RF08, RF09, RF10, RF11, RF12 · **Depende de:** `feature/montagem-api`
- **Objetivo:** telas do Guia de Montagem.
- **Pode tocar:** `public/montagem/guia.html`, `guia.js` e `telas.js`, `public/css/tema.css` (só acrescentar)
- **Não pode tocar:** `public/montagem/assistente.js` (branch 12)
- **O que entregar:**
  - Lê o slug da URL. Se o guia não existe ou não está publicado, mostra uma mensagem clara.
  - Tela inicial: nome, norma, tempo estimado, peso e lista de peças e ferramentas com conferência item a item.
  - Etapas em sequência: título, texto, imagem, alerta e marcação de etapa crítica. A etapa crítica só libera a seguinte com o checklist completo (o servidor valida; a tela mostra a recusa).
  - Cria a instalação ao iniciar, guarda o id no navegador por slug e retoma do ponto em que parou.
  - Conclusão: verificações finais (checklist da última etapa) e resumo das etapas confirmadas. **Sem** cuidados de manutenção.
- **Teste:** manual (fluxo completo, fechar e reabrir retomando, etapa crítica incompleta, guia inexistente).
- **Pronto quando:** funciona no celular e deixa um ponto simples para a branch 12 encaixar o assistente.

## 12. `feature/assistente-ui`
- **Pessoa:** FE · **Requisitos:** RF13 · **Depende de:** `feature/assistente-api` e `feature/montagem-ui`
- **Objetivo:** chat do assistente dentro do guia.
- **Pode tocar:** `public/montagem/assistente.js`, uma linha de integração em `guia.js` ou `telas.js`, `tema.css` (só acrescentar)
- **Não pode tocar:** a lógica de etapas e checklist da branch 11
- **O que entregar:** perguntas sugeridas da etapa atual, campo de pergunta, aviso para não informar dados pessoais, resposta com a fonte quando houver, e mensagem de encaminhamento à equipe técnica quando for `ENCAMINHADA`. O limite de requisições (429) mostra uma mensagem amigável.
- **Teste:** manual (pergunta sugerida, pergunta livre, sem resposta, 429).
- **Pronto quando:** a pergunta nunca derruba a tela do guia.

## 13. `feature/admin-login-ui`
- **Pessoa:** FE · **Requisitos:** RF14 · **Depende de:** `feature/admin-login-api`
- **Objetivo:** estrutura da Central Administrativa e tela de login.
- **Pode tocar:** `public/admin/index.html`, `admin.js`, `componentes.js`, `views/login.js`, `views/painel.js` (só uma tela inicial simples), `tema.css` (só acrescentar)
- **Não pode tocar:** `views/produtos.js` e `views/editor/*`
- **O que entregar:**
  - Roteamento por hash em `#app`, com apenas `#login`, `#painel` e `#produtos`. As demais telas entram nas branches 14 e 15.
  - Componentes comuns (alertas, botões, tratamento de erro da API) em `componentes.js`, que as branches 14 e 15 reutilizam.
  - Login e logout. Resposta 401 em qualquer chamada leva de volta ao login.
- **Teste:** manual (login correto e errado, 429 depois de 5 tentativas, logout).
- **Pronto quando:** sem sessão não aparece nenhuma tela administrativa.

## 14. `feature/admin-editor-ui`
- **Pessoa:** FE · **Requisitos:** RF15, RF16, RF17 · **Depende de:** `feature/admin-guia-api` e `feature/admin-login-ui`
- **Objetivo:** lista de produtos e editor do guia.
- **Pode tocar:** `public/admin/views/produtos.js`, `views/editor/editor.js`, `dados.js`, `etapas.js` e `faq.js`
- **Não pode tocar:** `views/editor/publicar.js` e `manual.js`, e a estrutura de `admin.js` (só acrescentar as rotas do editor)
- **O que entregar:**
  - Lista de produtos com o status do guia (rascunho ou publicado).
  - Aba de dados: ficha do guia editável (tempo estimado, peças, ferramentas, imagens, motivo). Dados técnicos **só para leitura**.
  - Aba de etapas: criar, editar, ordenar e excluir, com alerta, marca de etapa crítica, upload de imagem e itens de checklist.
  - Aba de FAQ: pergunta, palavras-chave, resposta e fonte.
  - Mensagens de erro de validação do servidor ligadas ao campo.
- **Teste:** manual (editar e recarregar, reordenar etapas, upload inválido, editar com a sessão expirada).
- **Pronto quando:** salvar e recarregar mostra os mesmos dados.

## 15. `feature/admin-publicacao-ui`
- **Pessoa:** FE · **Requisitos:** RF20, RF21 · **Depende de:** `feature/admin-publicacao-api`, `feature/admin-editor-ui` e `feature/montagem-ui`
- **Objetivo:** publicação, prévia e QR Code na Central.
- **Pode tocar:** `public/admin/views/editor/publicar.js`, e em `public/montagem/guia.js` só a leitura do modo prévia (alteração mínima, avisada no PR)
- **Não pode tocar:** o resto da lógica de `guia.js` e `telas.js`
- **O que entregar:**
  - Botões de publicar e despublicar, mostrando o que falta quando a publicação for recusada.
  - Prévia: abre a mesma página do cliente com os dados do rascunho, avisando que é uma prévia e sem criar instalação.
  - QR Code do guia publicado, com botão para baixar a imagem para impressão.
- **Teste:** manual (publicar incompleto, publicar, abrir pelo QR, despublicar e conferir que o link público deixa de abrir).
- **Pronto quando:** o fluxo completo funciona: editar, pré-visualizar, publicar e gerar o QR Code.

---

## Ordem de integração

```text
1. docs/contratos-e-helper-testes
2. feature/db-repositorios-montagem · feature/db-repositorios-admin · feature/escolha-recomendacao-api
3. feature/montagem-api · feature/admin-login-api · feature/escolha-ui
4. feature/assistente-api · feature/admin-guia-api · feature/montagem-ui · feature/admin-login-ui
5. feature/admin-publicacao-api · feature/assistente-ui · feature/admin-editor-ui
6. feature/admin-publicacao-ui
```

Branches da mesma linha não dependem entre si e podem ser feitas em paralelo.

## Pontos com risco de conflito

- `public/montagem/guia.js` e `telas.js`: entram na ordem 11, 12 e 15, e a 15 só lê o modo prévia.
- `src/routes/admin.routes.ts` e `produtoAdmin.service.ts`: tocados pelas branches 8 e 9. Cada uma troca só as linhas das suas rotas, e a 9 sai depois da 8.
- `produto.repository.ts`: só a branch 3 acrescenta funções (com aviso à equipe).
- `public/admin/admin.js` e `componentes.js`: criados na 13. As branches 14 e 15 só acrescentam.
- `public/css/tema.css`: só acrescentar no final do arquivo, para o Git juntar sem conflito.

## Fora do escopo (só se sobrar tempo, sem contar com isso)

RF18 (manual em PDF simulado), RF19 (rascunho com IA simulada), RF22 (painel de indicadores) e RF23 (perguntas encaminhadas). Nesses casos o requisito ganha uma branch própria depois que a `feature/admin-publicacao-ui` for integrada.

## Tarefas do apoio sem requisito

Branches curtas e independentes: `chore/atualiza-vitest` (passo a passo no README), `chore/backup-script` (`scripts/backup.ts`) e `docs/evidencias` (evidências e diagramas, com o diagrama do banco feito pelo BD).