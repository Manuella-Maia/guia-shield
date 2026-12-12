# Branches do projeto

São 15 branches pequenas. O objetivo é **complexidade baixa e fluxo principal funcionando na terça (15/12)**.
Tabela resumida e regras de PR: [README](../README.md#-fluxo-de-git).

**Pessoas:** BD = banco de dados · BE = back-end · FE = front-end · AP = apoio.
Em cada branch, o campo **Pode tocar** manda: vale mais que a camada de cada pessoa.

## Escopo de terça

| Parte | O que precisa funcionar |
|---|---|
| Comprador | Filtro (leigo e técnico), produto recomendado com justificativa, peso e alerta de peça pesada, mapa e botão de WhatsApp |
| Instalador | Abrir guia publicado, etapas, checklist validado no servidor, retomar e concluir |
| Administrador | Login, ver dados técnicos (só leitura), criar etapas com checklist, FAQ, publicar e despublicar |

**Fica para depois de terça** (as rotas continuam respondendo 501): assistente virtual (branches 6 e 12), edição da ficha do guia, upload de imagem, manual em PDF, rascunho com IA, prévia, QR Code, painel e perguntas encaminhadas. RF15 passa a ser "exibir os dados técnicos, somente leitura".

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

**Nunca alterar:** `src/app.ts`, `src/config/env.ts`, `src/db/conexao.ts`, `db/schema.sql`, `package.json`, `package-lock.json`, `public/css/tema.css` e os middlewares prontos (`erros`, `validacao`, `autenticacao`, `limites`). Precisando de algo disso, avise a equipe.

**Reutilizar o que já existe:** `validar({ body, params, query })` com `zod`, `ErroHttp(status, codigo, mensagem)`, `emTransacao`, `env`, `public/js/api.js` e `escapeHtml()`.

**Back-end**
- Troque o `naoImplementado(...)` **só na linha da rota que a sua branch implementa**. As demais continuam em 501.
- O Express 5 já encaminha erros de handler `async` ao tratador final: não precisa de `try/catch` em volta.
- SQL sempre com `?`. Todo corpo, parâmetro e query passa por `zod`. Erro como `{ erro: { codigo, mensagem } }`, sem `stack trace`.
- Os repositórios devolvem camelCase. Quem acrescenta funções neles avisa no PR.

**Testes**
- Cada branch cria o próprio arquivo em `tests/api/`, com **3 a 6 testes dos casos de segurança e de recusa**. Interface: teste manual com roteiro no PR.
- Use o helper da branch 1. Os dados nascem e morrem dentro do teste. Nunca dependa do seed.
- O limitador de login conta por arquivo de teste: **no máximo 5 chamadas a `POST /api/admin/login` por arquivo**. Para ficar logado, faça login uma vez e reutilize com `request.agent(app)`.
- Só a branch 1 mexe em `tests/api/saude.test.ts`.

**Front-end**
- O CSP bloqueia `onclick`, `style="..."`, `<script>` e `<style>` embutidos. Use `addEventListener`. `elemento.style.x = ...` em JS é permitido.
- Texto da API com `textContent` (ou `escapeHtml()` se precisar de `innerHTML`). Chamadas via `api.get/post/put`.
- Imagem: se o nome for `null`, não crie o `<img>`. Se existir, o endereço é `/uploads/imagens/<nome>` e um `addEventListener('error', ...)` esconde a imagem quebrada (ainda não temos imagens).
- **Cada tela tem o próprio CSS** dentro da sua pasta (`public/escolha/escolha.css`, `public/montagem/guia.css`, `public/admin/admin.css`), ligado por `<link>` no HTML dela. O `tema.css` só tem as cores da marca e ninguém o altera.

**Revisão:** PR com `build` e testes passando é revisado em até 2 horas. Sem revisão nesse prazo, avise no grupo.

**Segurança que não se corta, mesmo com pressa:** `exigirAdmin` em toda rota administrativa · regra do RF10 no servidor · guia em rascunho dá 404 no público · hash de senha e `session.regenerate` · `senhaHash` nunca sai em resposta · `slug` e dados técnicos nunca são alterados pela Central.

## Usando uma IA para gerar o código

A IA não enxerga o repositório. Sem contexto, ela inventa funções que já existem (`validar`, `ErroHttp`, `pool`) e colunas que não existem. Por isso, cada pessoa monta o pedido assim:

1. Cole o **prompt base** abaixo.
2. Cole o **contrato** (seção "Contrato" deste arquivo, ou `docs/contratos.md` depois da branch 1).
3. Cole a **descrição da branch** (a seção numerada dela).
4. Cole os **arquivos existentes** da tabela, completos, não trechos.

**Prompt base**

```text
Você é um desenvolvedor sênior ajudando numa equipe de estudantes. Projeto: Ecocaixas MVP.
Stack: Node 22 + TypeScript (CommonJS) + Express 5, MySQL 8 com `mysql2/promise` (SQL direto com `?`, sem ORM), `zod` para validação, `vitest` + `supertest` para testes. Front-end: HTML, CSS e JavaScript com módulos ES, Bootstrap por CDN, sem framework e sem bundler. Comentários em português, nomes de arquivos e identificadores sem acento.

Regras:
- Altere SOMENTE os arquivos do campo "Pode tocar" da branch. Não toque em nenhum outro.
- Reutilize o que já existe nos arquivos que vou colar. Não crie versões novas de `validar`, `ErroHttp`, `emTransacao` nem de `api.js`.
- Troque o `naoImplementado(...)` só nas rotas da branch.
- SQL sempre parametrizado. Todo corpo, parâmetro e query passa por `zod`. Erros no formato `{ erro: { codigo, mensagem } }`. Nunca devolva `stack trace` nem `senhaHash`.
- Front: o CSP bloqueia `onclick`, `style=""`, `<script>` e `<style>` embutidos. Use `addEventListener`, `textContent` (ou `escapeHtml`) e `api.get/post/put`.
- Não adicione dependências e não mexa em `package.json`.
- Siga o contrato exatamente. Se faltar informação, liste as suposições no fim em vez de inventar em silêncio.

Entregue o código COMPLETO de cada arquivo alterado (não trechos), o arquivo de teste, e no fim a lista de arquivos alterados e como rodar `npm run build` e `npm test`.
```

**Arquivos existentes para colar, por tipo de branch**

| Branch | Cole junto |
|---|---|
| Repositórios (2, 3) | trecho do `db/schema.sql` das tabelas usadas, `src/db/conexao.ts`, o repositório e o model atuais, `tests/api/helpers/dados.ts` |
| API (4, 5, 7, 8, 9) | `erros.middleware.ts`, `validacao.middleware.ts`, `autenticacao.middleware.ts`, o arquivo de rotas e o serviço atuais, os repositórios que vai usar, `src/config/env.ts` e o helper de testes |
| Telas (10, 11, 13, 14, 15) | `public/js/api.js`, `public/js/seguranca.js`, o HTML atual da tela, os `.js` da pasta e um JSON de exemplo de cada resposta usada |

**Depois de gerar, quem pediu o código confere:**
- `npm run build` e `npm test` passam na sua máquina.
- Leia ao menos o teste dos casos de recusa: IA costuma escrever testes que passam sem testar nada.
- Repasse a lista "Segurança que não se corta" acima, item por item. Código gerado costuma acertar o caminho feliz e esquecer as recusas.
- O helper de testes só existe depois da branch 1. Quem começar antes cola a assinatura combinada no pedido.

## Contrato

Fonte única dos formatos. A branch 1 copia esta seção para `docs/contratos.md` e, no mesmo PR, troca esta seção por um link. Depois disso, qualquer mudança é feita lá e a equipe é avisada.

**Erros:** `{ "erro": { "codigo", "mensagem", "campos"? } }`. Códigos: `DADOS_INVALIDOS` 400, `NAO_AUTENTICADO` 401, `CREDENCIAIS_INVALIDAS` 401, `NAO_ENCONTRADO` 404, `ETAPA_FORA_DE_ORDEM` 409, `ETAPAS_PENDENTES` 409, `GUIA_PUBLICADO` 409, `CHECKLIST_INCOMPLETO` 422, `GUIA_INCOMPLETO` 422.

**Formatos de dados**
- `pecas` e `ferramentas`: lista de textos (`["Sifão", "Tampa"]`).
- `etapas_confirmadas`: lista das **ordens** das etapas confirmadas (`[1, 2]`). Inicia em `[]`.
- Imagem: só o nome do arquivo.
- Peso alto: `pesoKg > PESO_LIMITE_KG` (calculado no servidor).

**`POST /api/recomendacoes`**
```json
{ "modo": "leigo", "instalar": "GORDURA", "local": "PEDESTRE", "canos": 1, "dn": 100 }
{ "modo": "tecnico", "categoria": "sifonada", "sistema": "GORDURA", "norma": "NBR 8160", "dn": 100, "observacoes": "texto" }
```
- Leigo: `instalar` é o `sistema`; `local` é `carga` (calçada, jardim ou área sem carro = `PEDESTRE`; garagem ou rua = `VEICULAR`); `canos` vai de 1 a 4; `dn` é 50, 75, 100 ou 150, ou `null` para "não sei" (não filtra por DN).
- Técnico: todos os campos opcionais, menos `sistema`. `observacoes` é só informativa e não filtra.
- **Filtro:** `sistema` igual; `carga` igual (se informada); `entradasMax >= canos` (se informado); `dnMin <= dn <= dnMax` (se informado); `categoria` igual (se informada); `norma` contém o texto, sem diferenciar maiúsculas (a norma do seed tem o sufixo "(exemplo)").
- **Desempate:** o primeiro por ordem alfabética do nome.
- **Sem `sistema` ou sem nenhum produto que atenda:** recomendação geral (`geral: true`, `produto: null`, com `aviso`).
- Corpo inválido → 400 `DADOS_INVALIDOS`.

```json
{ "geral": false, "aviso": null, "justificativa": "texto",  "dn": 100,
  "produto": { "slug": "", "nome": "", "categoria": "", "medidaInterna": "", "pesoKg": 60,
               "norma": null, "imagem": null, "pesoAlto": false, "guiaPublicado": true },
  "whatsappUrl": "https://wa.me/5527999999999?text=..." }
```
A justificativa lista os critérios que bateram e acrescenta o `motivo_recomendacao` do produto.

**`GET /api/produtos`:** lista com `slug, nome, categoria, sistema, carga, dnMin, dnMax, entradasMax, medidaInterna, pesoKg, norma, imagem, guiaPublicado`.

**`GET /api/produtos/:slug/mapa?dn=100`** → `{ "pontos": [ { numero, x, y, nome, medida, encaixe, dica } ] }`. O **servidor** troca `{tubo}` por `Ø 100 mm` (ou `conforme o tubo`, sem `dn`). Lista vazia se não há mapa; 404 se o slug não existe.

**`GET /api/guias/:slug`** (só `PUBLICADO`; senão 404)
```json
{ "produto": { "slug", "nome", "norma", "pesoKg", "tempoEstimadoMin", "imagem" },
  "pecas": [], "ferramentas": [],
  "etapas": [ { "ordem": 1, "titulo", "texto", "alerta", "critica": false, "imagem",
                "checklist": [ { "ordem": 1, "texto": "" } ] } ] }
```

**Instalação**
- `POST /api/instalacoes` com `{ "slug" }` → 201 `{ id, etapaAtual: 1, etapasConfirmadas: [] }`. Slug inexistente ou guia não publicado → 404 `NAO_ENCONTRADO`.
- `GET /api/instalacoes/:id` → `{ id, slug, etapaAtual, etapasConfirmadas, concluida }`. `etapaAtual` é a próxima a confirmar; `total + 1` significa "tudo confirmado, falta concluir". `id` que não é UUID → 400 `DADOS_INVALIDOS`; inexistente → 404 `NAO_ENCONTRADO`.
- `POST /api/instalacoes/:id/etapas/:ordem/confirmar` com `{ "itens": [1, 2] }` (ordens dos itens marcados) → 200 `{ id, etapaAtual, etapasConfirmadas }`. Casos:
  - pular etapa (a anterior não está confirmada) → 409 `ETAPA_FORA_DE_ORDEM`;
  - etapa crítica com item faltando → 422 `CHECKLIST_INCOMPLETO`;
  - confirmar de novo uma etapa já confirmada → 200, só devolve o estado;
  - `ordem` que não é número positivo, ou `itens` inválido → 400 `DADOS_INVALIDOS`;
  - instalação ou etapa inexistente, ou guia despublicado → 404 `NAO_ENCONTRADO`.
- `POST /api/instalacoes/:id/concluir` → 200 `{ concluida: true, resumo: [ { ordem, titulo } ] }`. Etapa pendente → 409 `ETAPAS_PENDENTES`. Instalação inexistente ou guia despublicado → 404.
- **Guia despublicado no meio de uma instalação:** `GET /api/instalacoes/:id` continua respondendo, mas `confirmar` e `concluir` devolvem 404 `NAO_ENCONTRADO`, igual ao guia público.
- **Instalação já concluída:** `GET` devolve `concluida: true` e a tela mostra a conclusão, com o resumo montado a partir das etapas de `GET /api/guias/:slug`.

**Admin**
- `POST /api/admin/login` com `{ email, senha }` → 200 `{ usuario: { id, nome, email } }`; corpo inválido → 400; 401 `CREDENCIAIS_INVALIDAS`, igual para e-mail ou senha errados. Para saber se há sessão, o front chama `GET /api/admin/produtos` (401 = ir para o login). Não há endpoint novo.
- Em toda rota abaixo: id de produto inválido → 400 `DADOS_INVALIDOS`; inexistente → 404 `NAO_ENCONTRADO`.
- `GET /api/admin/produtos` → lista com `id, slug, nome, categoria, sistema, carga, statusGuia`.
- `GET /api/admin/produtos/:id` →
  - `produto`: `id, slug, nome, categoria, sistema, carga, dnMin, dnMax, entradasMax, medidaInterna, pesoKg, norma, tempoEstimadoMin, motivoRecomendacao, imagem, imagemMapa, pecas, ferramentas, statusGuia` (`pecas` e `ferramentas` já como lista).
  - `etapas`: `[ { ordem, titulo, texto, alerta, critica, imagem, checklist: ["texto"] } ]`. Aqui o checklist vem como **lista de textos**, igual ao `PUT`, para o editor devolver sem converter. No guia público ele continua `[ { ordem, texto } ]`.
  - `faq`: `[ { id, etapaOrdem, pergunta, palavrasChave, resposta, fonte } ]`.
- `PUT /api/admin/produtos/:id/etapas` com `{ "etapas": [ { titulo, texto, alerta|null, critica, imagem|null, checklist: ["texto"] } ] }` → 200 no mesmo formato do `GET :id` (o editor recarrega com isso). A `ordem` é a posição na lista. **`imagem`: o editor devolve o nome que recebeu** (sem upload, senão a imagem seria perdida). Limites: até 30 etapas, 15 itens por etapa, título 120, texto 4000, alerta 300, item 200. Em rascunho aceita título e texto vazios.
- `PUT /api/admin/produtos/:id/faq` com `{ "faq": [ { etapaOrdem|null, pergunta, palavrasChave, resposta, fonte|null } ] }` → 200 no mesmo formato do `GET :id`. O servidor normaliza `palavrasChave` (sem acento, minúsculas, só letras, números e espaço). Até 30 itens.
- **Editar guia publicado:** `PUT .../etapas` e `PUT .../faq` só funcionam com o guia em `RASCUNHO`. Em guia `PUBLICADO` devolvem 409 `GUIA_PUBLICADO` ("despublique antes de editar"). Ordem das verificações: corpo ou id inválido (400), produto inexistente (404), guia publicado (409).
- `POST .../publicar` → 200 `{ statusGuia: "PUBLICADO", avisos: [] }`. Exige pelo menos 1 etapa, título e texto de todas preenchidos e etapa crítica com pelo menos 1 item. Falhou: 422 `{ erro: { codigo: "GUIA_INCOMPLETO", mensagem, pendencias: [] } }`. Etapa sem imagem não bloqueia e vai em `avisos`. Responde direto no handler, sem mexer no `erros.middleware.ts`. Publicar um guia já publicado devolve 200.
- `POST .../despublicar` → 200 `{ statusGuia: "RASCUNHO" }`. Repetir devolve 200.

---

## 1. `docs/contratos-e-helper-testes`
- **Pessoa:** AP · **Dificuldade:** média · **Requisitos:** base de todos · **Depende de:** nenhuma
- **Objetivo:** entregar o helper de testes, ajustar o `saude.test.ts` e mover o contrato para `docs/contratos.md`.
- **Pode tocar:** `tests/api/helpers/dados.ts` (novo), `tests/api/saude.test.ts` (só 2 linhas), `docs/contratos.md` (novo) e a seção "Contrato" deste arquivo (só para trocá-la por um link)
- **Não pode tocar:** `src/` e `public/`
- **Entregar (primeiro a versão mínima do helper, e já integrar):**
  1. `criarUsuarioDeTeste(email, senha)`, `criarProdutoDeTeste(opcoes)` e `limparDados()`.
  2. Depois, `criarEtapasDeTeste(produtoId, etapas)` e `criarFaqDeTeste(...)`.
  - O helper **recusa rodar se `env.DB_NAME !== env.DB_NAME_TESTE`**, para ninguém apagar o banco de desenvolvimento. `limparDados` apaga na ordem das chaves estrangeiras: `perguntas_assistente`, `instalacoes`, `faq`, `checklist_itens`, `etapas`, `mapa_pontos`, `produtos`, `usuarios`.
  - No `saude.test.ts`, trocar `toBe(501)` por `not.toBe(404)` no teste de `/api/produtos`, e por `not.toBe(429)` nas 5 primeiras chamadas de login (a 6ª continua 429).
  - Copiar a seção "Contrato" para `docs/contratos.md`.
- **Teste:** um teste que cria um produto, confere e limpa.
- **Pronto quando:** `npm test` passa e BD, BE e FE revisaram o contrato no PR.

## 2. `feature/db-repositorios-montagem`
- **Pessoa:** BD · **Dificuldade:** baixa · **Requisitos:** RF11, RF13 · **Depende de:** `docs/contratos-e-helper-testes`
- **Objetivo:** consultas da instalação e de perguntas.
- **Pode tocar:** `src/repositories/instalacao.repository.ts`, `src/repositories/pergunta.repository.ts`, `tests/api/repositorio-montagem.test.ts` (novo)
- **Não pode tocar:** `produto.repository.ts`, rotas e serviços
- **Entregar:**
  - Instalação: `criar(produtoId)` (id por `crypto.randomUUID()`, `etapas_confirmadas = '[]'`), `buscarPorId(id)`, `salvarProgresso(id, etapaAtual, etapasConfirmadas: number[])`, `concluir(id)`.
  - Leitura segura do JSON de `etapas_confirmadas`: malformado vira `[]`.
  - Pergunta: uma função `registrar(...)`, usada só depois de terça.
- **Teste:** criar, salvar progresso, concluir, JSON malformado vira lista vazia.
- **Pronto quando:** o BE usa as funções sem escrever SQL.

## 3. `feature/db-repositorios-admin`
- **Pessoa:** BD · **Dificuldade:** média · **Requisitos:** RF14, RF16, RF17, RF20 · **Depende de:** `docs/contratos-e-helper-testes`
- **Objetivo:** usuário e escritas que a Central precisa.
- **Pode tocar:** `src/repositories/usuario.repository.ts`, `etapa.repository.ts` (acrescentar no final), `faq.repository.ts` (acrescentar no final), `produto.repository.ts` (acrescentar no final, com aviso à equipe), `tests/api/repositorio-admin.test.ts` (novo)
- **Não pode tocar:** `schema.sql`, rotas e serviços
- **Entregar:**
  - Usuário: `buscarPorEmail` (inclui `senhaHash`, só para o serviço de login) e `buscarPorId`.
  - `produto.repository.ts`: só `atualizarStatusGuia(id, status)`. **Não existe função que altere `slug` nem dados técnicos.**
  - `etapa.repository.ts`: `substituirEtapas(produtoId, etapas)`. Numa transação (`emTransacao`), apaga as etapas do produto (o checklist cai junto, em cascata) e reinsere com `ordem` = posição.
  - `faq.repository.ts`: `substituirFaq(produtoId, faq)`, também apaga e reinsere numa transação.
- **Teste:** substituir etapas e checklist, se falhar no meio nada muda (rollback), substituir FAQ, trocar status.
- **Pronto quando:** o PR avisa a equipe que `produto.repository.ts` foi alterado.

## 4. `feature/escolha-recomendacao-api`
- **Pessoa:** BD · **Dificuldade:** alta · **Requisitos:** RF03, RF04, RF05, RF06 · **Depende de:** `docs/contratos-e-helper-testes`
- **Objetivo:** API do Guia de Escolha, seguindo o contrato.
- **Pode tocar:** `src/routes/escolha.routes.ts`, `src/services/recomendacao.service.ts`, `tests/api/escolha.test.ts` (novo)
- **Não pode tocar:** repositórios (só usar `listar` e `buscarPorSlug` do produto, e `listarPontos` do mapa)
- **Entregar, nesta ordem (o mapa por último):**
  1. `GET /api/produtos`.
  2. `POST /api/recomendacoes`: os dois modos viram o mesmo filtro, `zod` no corpo (corpo inválido: 400 `DADOS_INVALIDOS`), escolha do primeiro por nome, `geral: true` sem resultado, `pesoAlto` e `whatsappUrl` (`https://wa.me/<WHATSAPP_NUMERO>?text=<texto com o nome do produto, com encodeURIComponent>`).
  3. `GET /api/produtos/:slug/mapa` com a troca de `{tubo}` (slug inexistente: 404 `NAO_ENCONTRADO`).
- **Teste:** leigo, técnico, "não sei" na grossura, sem resultado, `pesoAlto`, corpo inválido (400), produto sem mapa.
- **Pronto quando:** as respostas seguem o contrato e o teste passa sem o seed.

## 5. `feature/montagem-api`
- **Pessoa:** BE · **Dificuldade:** alta (é o coração do projeto) · **Requisitos:** RF07, RF08, RF10, RF11 · **Depende de:** `feature/db-repositorios-montagem`
- **Objetivo:** guia público e progresso da instalação.
- **Pode tocar:** `src/routes/montagem.routes.ts` (só as rotas de `/api`), `src/services/instalacao.service.ts`, `tests/api/montagem.test.ts` (novo)
- **Não pode tocar:** a rota `GET /guia/:slug` já pronta, repositórios (só usar)
- **Entregar:**
  - `GET /api/guias/:slug`: função `montarGuia(slug)` no serviço. Só `PUBLICADO`; senão 404 `NAO_ENCONTRADO`. Converte `pecas` e `ferramentas` com leitura segura de JSON (malformado vira lista vazia).
  - `POST /api/instalacoes` (404 se o slug não existe ou o guia não está publicado), `GET /api/instalacoes/:id` (400 se o id não é UUID, 404 se não existe), `POST .../confirmar` e `POST .../concluir`, com os códigos do contrato:
    - pular etapa: 409 `ETAPA_FORA_DE_ORDEM`;
    - etapa crítica com item faltando: 422 `CHECKLIST_INCOMPLETO`;
    - concluir com etapa pendente: 409 `ETAPAS_PENDENTES`;
    - guia despublicado: 404 em `confirmar` e `concluir`;
    - `ordem` ou `itens` inválidos: 400 `DADOS_INVALIDOS`.
  - A regra de confirmar vive no serviço, não no handler: leia o guia, confira a etapa anterior, confira o checklist da etapa crítica e grave o progresso.
- **Teste:** guia publicado (200) e rascunho (404), pular etapa (409), etapa crítica com item faltando (422), confirmar duas vezes não duplica, retomar, concluir com etapa pendente (409).
- **Pronto quando:** a regra do RF10 funciona sem nenhuma tela.

## 6. `feature/assistente-api` — depois de terça
- **Pessoa:** AP · **Dificuldade:** média · **Requisitos:** RF13 · **Depende de:** `feature/db-repositorios-montagem` e `feature/montagem-api`
- **Objetivo:** assistente em camadas.
- **Pode tocar:** `src/routes/assistente.routes.ts`, `src/services/assistente.service.ts`, `tests/api/assistente.test.ts` (novo)
- **Não pode tocar:** `src/ia/*` (usar `criarProvedorIA()`), repositórios (só usar)
- **Entregar:** `POST /api/assistente/perguntas` com o limitador que já está na rota. Pergunta sugerida (com `faqId`) devolve a resposta fixa (`PADRAO`). Texto livre é comparado às palavras-chave do FAQ (`FAQ`). Depois, o provedor de IA com o manual (`IA`). Sem resposta, ou provedor com erro: `ENCAMINHADA`, nunca 500. Registra toda pergunta (máximo 300 caracteres).
- **Teste:** uma pergunta por origem, falha do provedor vira `ENCAMINHADA`, pergunta longa (400). Máximo de 10 chamadas por arquivo de teste (limitador de 10 por minuto).
- **Pronto quando:** toda pergunta fica registrada com a origem certa.

## 7. `feature/admin-login-api`
- **Pessoa:** BD · **Dificuldade:** baixa · **Requisitos:** RF14 · **Depende de:** `feature/db-repositorios-admin`
- **Objetivo:** login e logout.
- **Pode tocar:** `src/routes/auth.routes.ts`, `src/services/auth.service.ts`, `tests/api/auth.test.ts` (novo)
- **Não pode tocar:** `autenticacao.middleware.ts` e `limites.middleware.ts`
- **Entregar:**
  - `POST /api/admin/login`: `zod` (corpo inválido: 400), `bcryptjs.compare`, `req.session.regenerate` e gravação de `usuarioId`. A mesma mensagem e o mesmo 401 `CREDENCIAIS_INVALIDAS` para e-mail inexistente e senha errada. A resposta traz só `id, nome, email`.
  - `POST /api/admin/logout`: destrói a sessão e limpa o cookie `ecocaixas.sid`.
  - O limitador de login que já está na rota continua antes do handler.
  - **Dica:** `req.session.regenerate` e `req.session.destroy` usam função de retorno, não promessa. Embrulhe assim:
    `const regenerar = (req: Request) => new Promise<void>((ok, erro) => req.session.regenerate((e) => (e ? erro(e) : ok())));`
- **Teste (no máximo 5 logins no arquivo):** login correto, senha errada (401), rota admin sem sessão (401) e com sessão (não 401), logout.
- **Pronto quando:** o `senhaHash` não aparece em nenhuma resposta.

## 8. `feature/admin-guia-api`
- **Pessoa:** BE · **Dificuldade:** alta · **Requisitos:** RF15 (só leitura), RF16, RF17 · **Depende de:** `feature/admin-login-api`
- **Objetivo:** ler produto e gravar etapas e FAQ.
- **Pode tocar:** `src/routes/admin.routes.ts` (só as 4 linhas abaixo), `src/services/produtoAdmin.service.ts`, `tests/api/admin-guia.test.ts` (novo)
- **Não pode tocar:** `upload.middleware.ts`, `arquivos.ts`, as rotas de publicar e despublicar, e as que ficam em 501
- **Entregar:**
  - `GET /api/admin/produtos` e `GET /api/admin/produtos/:id` no formato do contrato (checklist das etapas como lista de textos, `pecas` e `ferramentas` já como lista).
  - `PUT .../etapas` e `PUT .../faq`, com `validar` (id positivo e corpo com os limites do contrato), devolvendo 200 no mesmo formato do `GET :id`.
  - Ordem das verificações: corpo ou id inválido (400 `DADOS_INVALIDOS`), produto inexistente (404 `NAO_ENCONTRADO`), guia publicado (409 `GUIA_PUBLICADO`).
  - O servidor normaliza `palavrasChave` e valida o nome da imagem: só `[a-z0-9._-]`, até 255 caracteres, sem `/` nem `..`.
  - **Continuam em 501:** `PUT /api/admin/produtos/:id`, `uploads/imagem`, `manual`, `rascunho-ia`, `previa`, `qrcode` e `indicadores`.
- **Teste:** tudo sem sessão dá 401, etapas inválidas (400), imagem com `../` (400), produto inexistente (404), guia publicado recusa edição (409), gravar e ler devolve o mesmo, FAQ normalizado.
- **Pronto quando:** o `GET` devolve todos os dados técnicos e nenhum caminho altera `slug` ou dados técnicos.

## 9. `feature/admin-publicacao-api`
- **Pessoa:** BD · **Dificuldade:** baixa · **Requisitos:** RF20 · **Depende de:** `feature/admin-guia-api`
- **Objetivo:** publicar e despublicar.
- **Pode tocar:** `src/routes/admin.routes.ts` (só as 2 linhas), `src/services/produtoAdmin.service.ts` (acrescentar no final), `tests/api/admin-publicacao.test.ts` (novo)
- **Não pode tocar:** as rotas de prévia e QR Code (continuam em 501)
- **Entregar:** `POST .../publicar` com a regra do contrato (422 `GUIA_INCOMPLETO` com `pendencias`; 200 `{ statusGuia: "PUBLICADO", avisos }`, com `avisos` para etapa sem imagem) e `POST .../despublicar` (200 `{ statusGuia: "RASCUNHO" }`). Produto inexistente: 404.
- **Teste:** publicar guia sem etapa (422), com etapa crítica sem checklist (422), guia completo (200), despublicar. Confira o status pelo repositório.
- **Pronto quando:** só o status muda e nenhum outro dado do produto é alterado.

## 10. `feature/escolha-ui`
- **Pessoa:** AP · **Dificuldade:** média · **Requisitos:** RF01, RF02, RF04, RF05, RF06 · **Depende de:** `feature/escolha-recomendacao-api`
- **Objetivo:** telas do Guia de Escolha.
- **Pode tocar:** `public/escolha/*` (inclui `escolha.css`)
- **Não pode tocar:** `public/js/*`, `public/css/tema.css`, `public/montagem/*`, `public/admin/*`
- **Entregar:**
  - Uma página com duas abas do Bootstrap: **leigo** (o que instalar, onde, quantos canos, grossura 50/75/100/150 ou "não sei") e **técnico** (categoria, sistema, norma, DN e observações). Sem vazão nem capacidade.
  - Resultado: nome, imagem (se houver), medida interna, peso, a nota "o nome do produto não é a medida interna", alerta de peça pesada, justificativa, link do guia só se `guiaPublicado` e botão de WhatsApp. Recomendação geral mostra o aviso e o botão.
  - **Mapa como lista de botões numerados** e um painel com nome, medida, encaixe e dica, sem sobrepor imagem. Sem pontos: "mapa indisponível". O servidor já troca `{tubo}`.
- **Teste:** manual (os dois modos, "não sei", sem resultado, produto sem mapa, imagem ausente, celular).
- **Pronto quando:** sem erro no console e sem bloqueio do CSP.

## 11. `feature/montagem-ui`
- **Pessoa:** FE · **Dificuldade:** alta · **Requisitos:** RF08, RF09, RF10, RF11, RF12 · **Depende de:** `feature/montagem-api`
- **Objetivo:** telas do guia de montagem, com o servidor como fonte da verdade.
- **Pode tocar:** `public/montagem/guia.js`, `telas.js`, `guia.css` (novo) e `guia.html` (só para o `<link>` do CSS ou um elemento necessário)
- **Não pode tocar:** `assistente.js`
- **Entregar (uma tela por vez, desenhada por uma função):**
  1. Lê o slug da URL e chama `GET /api/guias/:slug`. 404 mostra "guia não encontrado ou indisponível".
  2. Tela inicial: nome, norma, tempo, peso, peças e ferramentas com marcação item a item (só na tela, não grava).
  3. Botão iniciar: `POST /api/instalacoes` e guarda só o `id` no `localStorage` (chave `instalacao:<slug>`).
  4. Etapa: título, texto, imagem, alerta e aviso de etapa crítica. Itens do checklist com caixas de marcação. "Confirmar etapa" envia as ordens dos itens marcados. Se o servidor recusar (409 ou 422), mostra a mensagem.
  5. Ao abrir de novo: se há `id`, `GET /api/instalacoes/:id` e continua da `etapaAtual`. Se der 404, apaga o `id` e recomeça.
  6. Conclusão: `etapaAtual` maior que o total (ou `concluida: true`) mostra a tela final (checklist da última etapa como verificações finais, resumo das etapas montado a partir do guia e botão concluir). Sem cuidados de manutenção.
- **Teste:** manual (fluxo completo, fechar e reabrir no meio, etapa crítica incompleta, guia inexistente, celular).
- **Pronto quando:** o fluxo roda do início ao fim no celular e `guia.js` tem um ponto simples onde o assistente poderá entrar depois.

## 12. `feature/assistente-ui` — depois de terça
- **Pessoa:** AP · **Dificuldade:** baixa · **Requisitos:** RF13 · **Depende de:** `feature/assistente-api` e `feature/montagem-ui`
- **Objetivo:** chat dentro do guia.
- **Pode tocar:** `public/montagem/assistente.js` e uma linha de integração em `guia.js`
- **Não pode tocar:** a lógica de etapas e checklist da branch 11
- **Entregar:** perguntas sugeridas da etapa, campo de pergunta, aviso para não informar dados pessoais, resposta com fonte, mensagem de encaminhamento (`ENCAMINHADA`) e mensagem amigável no 429. Estilos no `guia.css`, só acrescentando no final.
- **Teste:** manual (pergunta sugerida, pergunta livre, sem resposta, 429).
- **Pronto quando:** uma falha do assistente nunca derruba a tela do guia.

## 13. `feature/admin-login-ui`
- **Pessoa:** AP · **Dificuldade:** baixa · **Requisitos:** RF14 · **Depende de:** `feature/admin-login-api`
- **Objetivo:** casca da Central e login.
- **Pode tocar:** `public/admin/index.html` (só o `<link>` do CSS), `admin.js`, `admin.css` (novo), `componentes.js`, `views/login.js`
- **Não pode tocar:** `views/produtos.js`, `views/editor/*`, `views/painel.js` (continua casca vazia)
- **Entregar:**
  - Roteador por hash com uma **tabela de rotas** (`{ login, produtos }`, escolhida pelo primeiro trecho do hash), para a branch 14 só acrescentar a linha `produto`.
  - Ao abrir: chama `GET /api/admin/produtos`. Se der 401, vai para `#login`.
  - Login e logout. Em qualquer chamada, um 401 volta ao login.
  - `componentes.js` com poucas funções: `mostrarAlerta(elemento, tipo, texto)` e `tratarErro(erro)`.
- **Teste:** manual (login certo, errado, 429 depois de 5 tentativas, logout, abrir `#produtos` sem sessão).
- **Pronto quando:** sem sessão nenhuma tela administrativa aparece.

## 14. `feature/admin-editor-ui`
- **Pessoa:** FE · **Dificuldade:** alta · **Requisitos:** RF15 (leitura), RF16, RF17 · **Depende de:** `feature/admin-guia-api` e `feature/admin-login-ui`
- **Objetivo:** lista de produtos e editor.
- **Pode tocar:** `public/admin/views/produtos.js`, `views/editor/editor.js`, `dados.js`, `etapas.js`, `faq.js`, `views/editor/publicar.js` (só um stub), `admin.css` (só acrescentar no final) e **uma linha** na tabela de rotas de `admin.js`
- **Não pode tocar:** o resto de `admin.js`, `componentes.js` (só usar), `manual.js`
- **Entregar (começar pelas etapas):**
  - Lista: nome, sistema, carga e status do guia, com botão abrir (`#produto/<id>`).
  - Editor com abas: **Dados** (tabela só leitura), **Etapas**, **FAQ** e **Publicar**.
  - Etapas: adicionar, editar e excluir. **Subir e descer só se sobrar tempo.** Cada etapa tem título, texto, alerta, marca de etapa crítica e uma **caixa de texto para o checklist, um item por linha**. O `GET` devolve o checklist como lista de textos: junte com quebra de linha para mostrar. Ao enviar, separe as linhas, remova as vazias e respeite o máximo de 15 itens de 200 caracteres. **Devolver no `PUT` o nome da imagem recebido.** Salvar com um botão, recarregando com a resposta do `PUT`. Se o servidor responder 409 `GUIA_PUBLICADO`, mostrar "despublique antes de editar".
  - FAQ: pergunta, palavras-chave, resposta e fonte. Erros de validação (`campos`) aparecem no formulário.
  - `publicar.js`: só `export function renderPublicar(container, produto) { container.textContent = 'Em breve'; }`, que a branch 15 substitui.
- **Teste:** manual (editar e recarregar, excluir, texto inválido, guia publicado recusando edição, sessão expirada).
- **Pronto quando:** salvar e recarregar mostra os mesmos dados.

## 15. `feature/admin-publicacao-ui`
- **Pessoa:** FE · **Dificuldade:** baixa · **Requisitos:** RF20 · **Depende de:** `feature/admin-publicacao-api` e `feature/admin-editor-ui`
- **Objetivo:** publicar e despublicar pela tela.
- **Pode tocar:** `public/admin/views/editor/publicar.js`
- **Não pode tocar:** o resto do editor, `public/montagem/*`
- **Entregar:** status atual, botões publicar e despublicar, lista de `pendencias` quando a publicação for recusada (422), lista de `avisos` quando passar, e o link do guia (`/guia/<slug>`) quando estiver publicado.
- **Teste:** manual (publicar incompleto, completar, publicar, abrir o link como instalador, despublicar e conferir que o link deixa de abrir).
- **Pronto quando:** o ciclo editar, publicar e abrir como instalador funciona.

---

## Ordem de integração

```text
1. docs/contratos-e-helper-testes
2. feature/db-repositorios-montagem · feature/db-repositorios-admin · feature/escolha-recomendacao-api
3. feature/montagem-api · feature/admin-login-api · feature/escolha-ui
4. feature/admin-guia-api · feature/montagem-ui · feature/admin-login-ui
5. feature/admin-publicacao-api · feature/admin-editor-ui
6. feature/admin-publicacao-ui
Depois de terça: feature/assistente-api → feature/assistente-ui
```

Branches da mesma linha podem ser feitas em paralelo. O FE pode começar antes da API correspondente, usando os JSON do contrato, mas só faz o merge depois que a API entrar.

## Marcos

| Quando | Precisa estar integrado |
|---|---|
| Sexta à noite | Helper mínimo (branch 1) |
| Sábado à noite | 2, 3 e 4 |
| Domingo à noite | 5 e 7 (a 8 em andamento) |
| Segunda à noite | 8, 9, 10, 11 e 14 |
| Terça | 13 e 15, integração e correções, **sem funcionalidade nova** |

A cadeia que decide o prazo é a do Admin: **3 → 7 → 8 → 9**. Se no domingo à noite a 3 e a 7 não estiverem integradas, o fluxo do administrador não fecha na terça.

## Se o tempo apertar, cortar nesta ordem

1. Mapa e botão de WhatsApp (branches 4 e 10).
2. Subir e descer etapas (branch 14).
3. Aba de FAQ do editor (branch 14).
4. A branch 10 inteira.

## Teste de aceite para terça

1. **Comprador:** em `/escolha/`, preenche o filtro e recebe produto, justificativa, peso e alerta de peça pesada.
2. **Instalador:** abre `/guia/caixa-sifonada-40`, é barrado numa etapa crítica incompleta, fecha e reabre retomando, e conclui.
3. **Administrador:** faz login, vê os dados técnicos do `caixa-passagem-40`, cria etapas e FAQ, é recusado ao publicar incompleto, completa, publica, abre `/guia/caixa-passagem-40` como instalador e despublica.

## Pontos com risco de conflito

- `admin.routes.ts` e `produtoAdmin.service.ts`: tocados pelas branches 8 e 9, que são sequenciais. Cada uma troca só as linhas das suas rotas.
- `admin.js`: criado na 13. A 14 só acrescenta uma linha na tabela de rotas.
- `publicar.js`: a 14 cria o stub e a 15 o substitui (a 15 depende da 14).
- `guia.css` e `guia.js`: criados na 11. A 12 só acrescenta no final.
- `produto.repository.ts`: só a branch 3 acrescenta funções (com aviso à equipe).

## Fora do escopo (só se sobrar tempo, sem contar com isso)

RF18 (manual em PDF simulado), RF19 (rascunho com IA simulada), RF21 (QR Code), prévia, edição da ficha do guia, upload de imagem, RF22 (painel de indicadores) e RF23 (perguntas encaminhadas). Cada um ganha uma branch própria depois que a `feature/admin-publicacao-ui` for integrada.