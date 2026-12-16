# Central Administrativa MBR Shield — documentação da implementação

**Última atualização:** 15/12/2026  
**Estado:** implementado

## Objetivo e escopo

A Central Administrativa permite que pessoas autenticadas mantenham o conteúdo dos guias de montagem dos produtos. A interface usa a identidade MBR Shield e mantém os dados técnicos do produto somente para consulta.

O módulo administra etapas, checklists, FAQ, revisão, publicação e QR Code. Ele não cria produtos nem permite alterar slug, especificações, peças ou ferramentas.

## Acesso e segurança

- O login usa `POST /api/admin/login`; sair usa `POST /api/admin/logout`.
- A sessão é mantida no cookie `ecocaixas.sid`, com `HttpOnly` e `SameSite=Strict`; em produção o cookie também usa `Secure`. O identificador da sessão é renovado ao autenticar.
- Antes de servir a casca administrativa, o servidor verifica a sessão nas rotas `GET /admin`, `/admin/` e `/admin/index.html`. Sem sessão, redireciona para `/admin#/login` e marca a resposta como `no-store`.
- Todas as rotas `/api/admin/*`, exceto login e logout, passam por `exigirAdmin`. A guarda do documento melhora o fluxo de navegação; a proteção efetiva dos dados e operações está nas APIs.
- A CSP do Helmet permite scripts e estilos da própria origem e do CDN `cdn.jsdelivr.net`, imagens same-origin e `data:`, e fontes same-origin e do CDN. A interface não depende de estilos ou scripts inline.
- A interface cria nós DOM e renderiza texto da API com `textContent`. As chamadas usam `public/js/api.js` com credenciais same-origin. Senhas e dados privados não são gravados no `localStorage`.
- Prévia, QR Code e indicadores usam `Cache-Control: no-store` nos endpoints correspondentes.

## Telas e comportamentos

### Login e catálogo

O login apresenta mensagens genéricas para e-mail ou senha inválidos, limpa o campo de senha após uma tentativa e bloqueia envios repetidos durante a chamada. Depois de autenticar, encaminha ao catálogo.

O catálogo é carregado de `GET /api/admin/produtos` e mostra os dados disponíveis no contrato: identificação, categoria, sistema, carga e status do guia. Erros 401 ou expiração da sessão retornam ao login. O catálogo não inventa totais de etapas ou datas de atualização ausentes da API.

### Edição do guia

O detalhe é carregado por `GET /api/admin/produtos/:id`. As abas disponíveis são Dados técnicos, Montagem, FAQ, Revisão e publicação e QR Code.

**Dados técnicos** apresenta os dados como somente leitura, incluindo peças, ferramentas e especificações do produto.

**Montagem** permite criar, editar, ordenar e remover etapas. Cada gravação envia a coleção completa em um `PUT /api/admin/produtos/:id/etapas`. O formulário valida até 30 etapas, 15 itens de checklist por etapa, 200 caracteres por item, título até 120, texto até 4.000 e alerta até 300 caracteres. Etapas críticas sem checklist são sinalizadas. A API continua sendo a validação final.

As etapas preservam o nome de uma imagem existente ou `null`. A interface não oferece upload enquanto o endpoint não estiver implementado. Em guias publicados, a edição fica bloqueada; a API também rejeita gravações com 409.

**FAQ** permite incluir, editar e remover perguntas, salvando a coleção inteira por `PUT /api/admin/produtos/:id/faq`. O limite de 30 perguntas é validado antes do envio. A validação também aplica os limites de pergunta (200), palavras-chave (300), resposta (4.000) e fonte (100) caracteres. As palavras-chave precisam conter letras ou números depois da normalização equivalente à do servidor. A resposta do servidor atualiza o estado local, pois os IDs podem mudar após a gravação.

Em guias publicados, FAQ também fica bloqueado e a API rejeita gravações com 409.

### Prévia, publicação e QR Code

A prévia usa `GET /api/admin/produtos/:id/previa` e a mesma composição visual do guia público. Ela é somente leitura e não cria instalação, progresso ou pergunta.

A aba de revisão mostra pendências conhecidas e envia a publicação ao servidor, que é a fonte final da decisão. Uma resposta 422 `GUIA_INCOMPLETO` exibe as pendências devolvidas pela API. Despublicar exige confirmação e o status exibido é atualizado após a resposta do servidor.

O QR Code é exibido e baixado como PNG por `GET /api/admin/produtos/:id/qrcode`; o download usa `?baixar=1`. O recurso só está disponível para guias publicados e a URL codificada é montada no servidor com `BASE_URL` e o slug cadastrado.

### Análises

A área de análises consome `GET /api/admin/indicadores` e apresenta contagens agregadas por produto, instalações por etapa e dúvidas frequentes do assistente. O contrato atual não fornece uma caixa de entrada de perguntas encaminhadas; portanto, essa tela não exibe nem promete esse fluxo.

## Endpoints administrativos utilizados

| Operação | Endpoint |
|---|---|
| Entrar / sair | `POST /api/admin/login` · `POST /api/admin/logout` |
| Listar guias / obter detalhe | `GET /api/admin/produtos` · `GET /api/admin/produtos/:id` |
| Gravar etapas / FAQ | `PUT /api/admin/produtos/:id/etapas` · `PUT /api/admin/produtos/:id/faq` |
| Prévia | `GET /api/admin/produtos/:id/previa` |
| Publicar / despublicar | `POST /api/admin/produtos/:id/publicar` · `POST /api/admin/produtos/:id/despublicar` |
| QR Code | `GET /api/admin/produtos/:id/qrcode` · `?baixar=1` para baixar |
| Indicadores | `GET /api/admin/indicadores` |

## Limitações intencionais

As rotas abaixo continuam respondendo 501 e não são apresentadas como operações funcionais na interface:

- edição geral do produto (`PUT /api/admin/produtos/:id`);
- upload de imagem (`POST /api/admin/uploads/imagem`);
- envio de manual PDF (`POST /api/admin/produtos/:id/manual`);
- geração de rascunho com IA (`POST /api/admin/produtos/:id/rascunho-ia`).

Os arquivos em `uploads/manuais` não são servidos publicamente. O catálogo e o guia público não devem depender de arquivos que ainda não existam.

## Validação da implementação

- `npm run build` compila sem erros.
- `npx vitest run tests/api/admin-casca.test.ts tests/unidade` passou: 36 testes.
- A conferência manual do layout em viewport de 360 px e a disponibilidade do MySQL foram verificadas no ambiente do projeto.
- Para rodar a suíte completa de API, inicie e configure o MySQL de teste conforme `.env.example` e as instruções do repositório; os testes de integração dependem desse banco.

## Arquivos principais

- Aplicação e guarda do documento: `src/app.ts`.
- Autenticação e rotas administrativas: `src/routes/auth.routes.ts`, `src/routes/admin.routes.ts`.
- Regras e persistência do guia: `src/services/produtoAdmin.service.ts`, `src/schemas/admin.schema.ts`.
- Interface administrativa: `public/admin/index.html`, `public/admin/rotas.js`, `public/admin/views/` e `public/admin/admin.css`.
- Visualização compartilhada do guia: `public/montagem/visualizacao.js`.
- Testes do módulo: `tests/api/admin-*.test.ts`, `tests/unidade/faq-validacao.test.ts` e `tests/unidade/etapas-validacao.test.ts`.
