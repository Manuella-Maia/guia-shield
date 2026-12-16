# Planejamento do Assistente do Guia de Montagem — Front-end

## Objetivo

Planejar a implementação da Task 07 / RF13: um assistente virtual acessível dentro do Guia de Montagem, contextualizado pela etapa atual, com perguntas sugeridas, envio de perguntas livres, resposta com origem, encaminhamento para suporte e tratamento de indisponibilidade e limite de requisições.

Este documento planeja somente o front-end. A restrição expressa pelo usuário prevalece sobre qualquer divisão de trabalho descrita nos documentos de referência: **não alterar o back-end em hipótese alguma**.

## Fontes e precedência

1. **Pedido atual:** proibição absoluta de mudanças no back-end, aplicação rigorosa das diretrizes de código limpo e aderência aos designs desktop e mobile de `public/design`.
2. **Contrato existente do projeto:** determina os campos, respostas e erros que o front-end pode consumir. O plano não cria campos ou comportamentos de API.
3. **Task 07 do PDF:** define os comportamentos do assistente, critérios de aceite e testes manuais.
4. **`docs/branches.md`, Task 12:** orienta a separação da interface em `assistente.js`, um ponto de integração no `guia.js` e estilos acrescentados ao fim de `guia.css`.
5. **Diretrizes de qualidade anexadas:** exigem nomenclatura descritiva em português, JSDoc para funções criadas ou alteradas, comentários úteis, responsabilidades coesas e revisão de erros, segurança e comportamento.

As tasks e documentos anexados são referências para o planejamento; não ampliam a autorização para alterar outros arquivos ou camadas.

## Restrição absoluta de escopo: back-end

**É proibido modificar qualquer parte do back-end do projeto.** Não alterar `src/`, `db/`, migrações, schema, serviços, rotas, middleware, provedores de IA, repositórios, configuração, contratos da API ou testes de API/back-end. Não alterar dependências ou `package.json` para viabilizar o chatbot.

Quando os campos necessários estiverem disponíveis, o front-end usa somente o contrato existente por meio de `public/js/api.js` (`api.post`). Não criar endpoint, alterar formato de resposta ou consultar APIs administrativas. Enquanto faltarem campos obrigatórios, responder localmente com informações efetivamente presentes no guia e informar os limites desse modo. **Não modificar nem contornar o back-end.**

## Arquivos previstos

| Arquivo | Uso planejado |
|---|---|
| `public/montagem/assistente.js` | Criar o painel de ajuda, o chat, os estados de conversa, o envio pela API e o tratamento isolado de falhas. O arquivo hoje é apenas um ponto vazio. |
| `public/montagem/guia.js` | Adicionar um único ponto de integração isolado, fornecendo ao assistente o guia e o estado atual da instalação. A lógica de etapas, checklists e conclusão não deve ser alterada. O carregamento do módulo deve ser protegido para uma falha do assistente não derrubar o guia. |
| `public/montagem/guia.css` | Acrescentar ao final os estilos do botão de ajuda, painel de escolha de atendimento e chat, seguindo as referências desktop e mobile. |
| `tests/` | Permitido somente para testes de funções do front-end do assistente, se couber no ambiente de testes já existente. Não alterar testes de API, helpers de banco ou infraestrutura de teste. |
| `docs/evidencias/` | Prints manuais de aceite, conforme a task do projeto, se necessários para a revisão. |

Não alterar `telas.js`, `visualizacao.js`, `guia.html`, `public/js/api.js`, arquivos administrativos, roteador, carregador, CSS global ou qualquer arquivo do back-end. O plano em `docs/` é o artefato documental solicitado; não amplia o escopo do código funcional.

## Requisitos funcionais da Task 07

1. Abrir e fechar o painel de ajuda por ação explícita da pessoa, sem perder a etapa ou o estado do guia.
2. Oferecer perguntas sugeridas compatíveis com a etapa atual e atualizar o contexto quando o estado recebido do servidor mudar.
3. Permitir pergunta livre com limite visível de 300 caracteres, contador atualizado e aviso para não informar dados pessoais.
4. Exibir a resposta e a origem que a API informar, como `PADRAO`, `FAQ`, `IA` ou `ENCAMINHADA`.
5. Quando a API retornar `ENCAMINHADA`, mostrar o aviso de encaminhamento e uma ação de contato pelo WhatsApp.
6. Tratar HTTP 429 com mensagem amigável, liberar o formulário depois da resposta e permitir nova tentativa posteriormente. O limite de 10 chamadas por minuto é do servidor; o front-end não deve duplicar essa regra com um limitador próprio.
7. Se o assistente ou a IA ficar indisponível, explicar a situação sem interromper a montagem, a navegação ou o uso dos checklists.
8. Evitar envios duplicados enquanto uma pergunta estiver sendo processada.

## Desenho e comportamento visual

Usar como referência principal:

- `public/design/desktop/5 Assistente técnico · Desktop@1x.png`
- `public/design/desktop/6 Preciso de ajuda · Desktop@1x.png`
- `public/design/mobile/5 Assistente técnico@1x.png`
- `public/design/mobile/6 Preciso de ajuda@1x.png`

### Painel “Preciso de ajuda”

- Reproduzir a barra superior petróleo com ícone, título e botão de fechar.
- Apresentar os cartões na ordem do design: Assistente Virtual, suporte técnico no WhatsApp e Fábrica Ecocaixas.
- Destacar o cartão do assistente em turquesa; manter os demais com fundo branco, borda e hierarquia visual do protótipo.
- Os contatos devem usar somente valores já aprovados e existentes no projeto. Os números das imagens são referências visuais e não devem ser presumidos como contatos reais sem validação.
- As informações de contato mostradas no protótipo são exemplos (o PDF também as identifica como fictícias); validar os números antes de expor os links. Quando o contato estiver aprovado, a mensagem pré-preenchida do WhatsApp pode incluir somente produto e etapa atual, nunca o histórico ou texto livre do chat.

### Painel do chat

- No desktop, usar painel lateral à direita, cabeçalho escuro, faixa clara com o contexto da etapa, histórico rolável, cartões/mensagens, sugestões e compositor fixado na base do painel.
- No mobile, usar o painel em largura total, cabeçalho e contexto visíveis, histórico rolável, sugestões com rolagem horizontal sem transbordar a viewport e campo de envio fixado acima da área segura do aparelho.
- Diferenciar visualmente as mensagens da pessoa e do assistente, conforme os balões do design.
- Exibir a origem em uma linha secundária da resposta. Para `ENCAMINHADA`, usar o cartão de aviso em âmbar com CTA de suporte.
- Usar as cores, ícones, bordas, espaçamentos, tipografia e estados de foco dos protótipos. Não redesenhar os painéis como uma tela administrativa ou como uma janela genérica.
- Manter o painel dispensável, sem alterar o DOM ou bloquear o fluxo de etapas. O modo aberto deve preservar o contexto e oferecer fechamento evidente; a tela do guia continua intacta ao fechar.
- A adaptação deve funcionar em 360 px sem rolagem horizontal. O botão de fechar deve permanecer acessível e restaurar o foco ao controle que abriu o painel.

## Integração com o estado do guia

O assistente deve receber contexto do estado que `guia.js` já conhece; ele não deve consultar nem decidir o progresso da montagem por conta própria.

- Contexto mínimo de apresentação: nome do produto, ordem e título da etapa atual.
- Contexto de envio: `instalacaoId` quando houver instalação iniciada; omitir o campo quando não houver.
- Quando a etapa mudar, usar o estado atualizado que o servidor devolveu.
- Manter o histórico de conversa somente em memória enquanto o guia estiver montado. Não salvar perguntas, respostas, contexto pessoal ou conteúdo de chat em `localStorage`, `sessionStorage` ou IndexedDB.
- O estado do assistente é auxiliar. Fechar, recarregar, importar ou enviar uma mensagem nunca deve modificar etapa, checklist ou conclusão.

O módulo deve ser carregado de forma isolada e inicializado sem efeitos no escopo global. A integração em `guia.js` deve capturar a rejeição do carregamento e os erros de inicialização; a tela do guia continua funcionando mesmo que o módulo do chatbot falhe.

Ao sair da rota, o assistente deve invalidar o contexto e ignorar respostas assíncronas que chegarem depois da desmontagem. Como `api.js` não expõe cancelamento por `AbortSignal`, não alterar esse módulo compartilhado para adicionar cancelamento; usar o ciclo de vida do componente para impedir que uma resposta tardia tente redesenhar o guia.

## Contrato de API existente

O envio usa `POST /api/assistente/perguntas` por `api.post`, com o formato definido em `docs/contrato.md` e `docs/openapi.yaml`:

```json
{
  "produtoId": 1,
  "instalacaoId": "uuid-opcional",
  "faqId": 1,
  "pergunta": "Como confiro o nivelamento?"
}
```

- `produtoId` é obrigatório; `instalacaoId` e `faqId` são opcionais.
- `pergunta` deve conter entre 1 e 300 caracteres.
- A resposta de sucesso contém `resposta` e `origem` (`PADRAO`, `FAQ`, `IA` ou `ENCAMINHADA`).
- Erros conhecidos são lançados por `api.js` como `ErroApi`, com `status`, `codigo` e `message`.
- 429 deve ser tratado como limite temporário, sem expor stack trace ou detalhes internos.
- Falha do provedor de IA normalmente chega como resposta de sucesso com origem `ENCAMINHADA`; falha de rede/serviço é um erro separado e precisa de mensagem de indisponibilidade.

### Limitações do contrato e modo de funcionamento

O contrato publicado e a implementação atualmente documentada de `GET /api/guias/:slug` **não entregam `produtoId`**: o objeto `produto` tem slug, nome, norma, peso, tempo e imagem. A rota do assistente, entretanto, exige `produtoId` numérico. `GET /api/instalacoes/:id` também não entrega esse identificador. Portanto, o front-end não tem uma fonte pública e segura para preencher o campo obrigatório.

Além disso, a resposta pública do guia **não entrega FAQ nem `faqId`**. A task exige perguntas padrão por etapa e o contrato informa que uma pergunta sugerida enviada com `faqId` é classificada como `PADRAO`. As APIs administrativas de FAQ são autenticadas e não podem ser usadas pelo guia público.

Por fim, o protótipo exibe uma citação de fonte (por exemplo, manual/norma), mas o contrato de resposta fornece somente `resposta` e `origem`, sem um campo de fonte bibliográfica.

O contrato atual continua sem esses dados. Por orientação posterior do usuário, a interface deve funcionar desde já em um **modo local baseado exclusivamente no guia público**: localizar e apresentar peças, ferramentas, peso, norma, tempo, instruções, alertas e checklists que realmente existam na resposta de `GET /api/guias/:slug`. Esse modo precisa se identificar como informativo, usar somente texto presente no guia e sinalizar quando não encontrar uma resposta. Não deve se apresentar como IA, inventar resposta, ID, FAQ ou fonte bibliográfica, consultar endpoints administrativos, nem modificar o back-end.

Quando `produtoId` estiver disponível em um campo público do guia, o módulo deve passar automaticamente a enviar perguntas a `POST /api/assistente/perguntas` usando `api.post`. Quando o guia também fornecer uma lista pública de FAQs com identificadores reais, as sugestões podem enviar `faqId`; sem essa lista, sugestões contextuais são perguntas livres. Enquanto a API não fornecer um campo de citação, mostrar somente a origem real retornada pelo contrato. O 429 continua sob controle do servidor e não deve ser contornado com uma segunda chamada local.

## Segurança, privacidade e código limpo

- Seguir integralmente `diretrizes_qualidade_codigo_agente.md`: nomes novos em português, claros e consistentes; funções coesas; evitar abstrações ou dependências sem necessidade.
- Documentar cada função criada ou significativamente alterada com JSDoc, explicando responsabilidade, parâmetros, retorno, efeitos colaterais e erros relevantes.
- Comentar blocos lógicos não óbvios e decisões de negócio; não repetir o código em comentários.
- Usar `addEventListener`; não usar atributos `onclick`, `<script>` ou `<style>` inline, nem `style=""`.
- Criar elementos com APIs DOM e inserir respostas/perguntas da API por `textContent`. Nunca interpretar texto como HTML; uma pergunta contendo `<script>` deve aparecer literal e não executar.
- Todas as chamadas HTTP devem passar por `public/js/api.js`; não duplicar `fetch` ou parsing de erro dentro do assistente.
- Mostrar o aviso de privacidade junto ao campo e não solicitar informações pessoais. A API registra perguntas; o front-end não deve criar uma segunda persistência.
- Não registrar perguntas, respostas, payloads ou informações pessoais no console.
- Liberar listeners globais, timers e recursos ao sair da rota; listeners ligados a elementos removidos devem ser descartáveis.
- Prevenir envios duplicados e não deixar uma exceção do módulo auxiliar propagar para o fluxo do guia.

## Sequência planejada de implementação

1. Verificar os dados presentes no guia público. Se `produtoId` não existir, iniciar no modo local baseado no guia; não buscar um substituto em outras camadas.
2. Definir em `assistente.js` a inicialização e o ciclo de vida do módulo, com contexto fornecido por `guia.js`, sem efeitos ao importar.
3. Construir a tela “Preciso de ajuda” e o botão de entrada no ponto de montagem disponível, preservando a estrutura das etapas.
4. Construir o painel de chat e o histórico acessível, seguindo os quatro protótipos.
5. Implementar contador e limite de 300 caracteres, aviso de privacidade e sugestões contextuais baseadas no conteúdo real do guia.
6. Ativar o envio por `api.post` somente quando houver `produtoId`; enviar `faqId` somente quando a própria lista pública de FAQs trouxer um identificador válido.
7. Renderizar respostas por texto seguro; tratar `ENCAMINHADA`, 429, erros de validação, falhas de rede e indisponibilidade sem interromper o guia.
8. Integrar no `guia.js` por um ponto isolado que atualize o contexto e capture erros; não mexer no fluxo de etapa/checklist.
9. Acrescentar os estilos ao final de `guia.css`, verificando desktop e mobile contra as imagens fornecidas.
10. Revisar o diff: nenhum arquivo de back-end, API compartilhada, admin ou lógica de etapa alterado; nenhuma dependência adicionada.

## Dependências

- A implementação é a `feature/assistente-ui` (Task 12), dependente das Tasks 05 e 06 do guia (`feature/montagem-ui`) e da `feature/assistente-api`, conforme `docs/branches.md`.
- O modo local funciona sem `produtoId`, FAQ ou citação e não depende de fixtures nem de mudança na API.
- O modo conectado será ativado apenas quando o guia público trouxer `produtoId`; FAQs e citações continuam opcionais e só serão usadas se seus campos reais estiverem disponíveis.

## Testes de aceite

### Funcionais e de integração

1. Abrir e fechar “Preciso de ajuda” e o chat; confirmar que o guia continua na mesma etapa e que o foco volta ao botão de abertura.
2. Abrir o chat em etapas diferentes e conferir o contexto e as sugestões correspondentes.
3. Sem `produtoId`, perguntar sobre peças, ferramentas e conteúdo da etapa; confirmar que as respostas usam apenas o guia e não afirmam ser respostas de IA.
4. Com `produtoId` e FAQs reais em uma fixture de front-end, validar corpo e resposta do endpoint conforme o contrato. Não usar fixture como alegação de integração real.
5. Digitar exatamente 300 caracteres e depois tentar 301; o contador deve refletir o limite e impedir conteúdo acima do máximo.
6. Enviar texto contendo `<script>alert(1)</script>`; ele deve aparecer como texto sem execução.
7. No modo conectado, exibir a mensagem e a origem real (`IA`, `FAQ`, `PADRAO` ou `ENCAMINHADA`) sem fabricar citação bibliográfica.
8. Resposta `ENCAMINHADA`: mostrar o aviso e o contato WhatsApp.
9. Simular 429 no modo conectado: exibir mensagem amigável, sem chamar a resposta local para contornar o limite.
10. Simular API indisponível e falha de importação do módulo: manter o guia e a navegação funcionais; quando possível, responder com informação local encontrada.
11. Confirmar que uma solicitação em andamento desabilita o envio duplicado e que a mensagem de resposta é anexada uma única vez.
12. Simular 400 de validação: exibir mensagem amigável e manter o guia utilizável.

### Visuais e acessibilidade

- Conferir as telas desktop contra as referências 5 e 6 de `public/design/desktop`.
- Conferir as telas mobile contra as referências 5 e 6 de `public/design/mobile`, em especial viewport de 360 px.
- Confirmar ausência de rolagem horizontal, composer visível acima da área segura, botões operáveis por teclado, foco visível, botão de fechar alcançável e mensagens anunciadas com região acessível.
- Conferir console sem erros CSP e sem exceções não tratadas.

## Critérios de pronto

- A interface de ajuda e do chat corresponde às referências desktop/mobile.
- A pessoa consegue abrir, fechar e usar o chat sem perder nem bloquear o progresso do guia.
- Limite de 300 caracteres, origem da resposta, encaminhamento e 429 são tratados.
- Falhas do assistente nunca derrubam nem interrompem o guia.
- Textos externos são inseridos de forma segura e o conteúdo do chat não é persistido pelo frontend.
- Sem os novos campos, o modo local responde com informações do guia e sinaliza seus limites. Quando `produtoId` e, opcionalmente, IDs de FAQ forem incluídos na resposta pública, o envio usa o contrato real automaticamente.
- Nenhuma resposta local é apresentada como resultado da API ou da IA; nenhuma citação é inventada quando o contrato não fornece uma fonte.
- A revisão confirma que nenhuma alteração de back-end foi feita.

## Referências revisadas

### Requisitos diretamente relacionados

- `Guia_das_tasks_Front-end_planejamento_tecnico.docx.pdf`: definição global de pronto (página 6), Task 07 — Assistente virtual (páginas 24–25) e evidências finais (página 36).
- `diretrizes_qualidade_codigo_agente.md`: nomenclatura, documentação, responsabilidades, segurança, erros, revisão e comunicação da implementação.
- `README.md`: arquitetura, regras do frontend, contratos e organização de branches.
- `docs/branches.md`: Tasks 05, 06 e 12, arquivos autorizados, dependências e critério de falha isolada do assistente.
- `docs/contrato.md` e `docs/openapi.yaml`: payload, respostas, origens, 300 caracteres e limite de 10 requisições por minuto.
- `docs/contrato-renderizar.md`: ciclo de vida da SPA, carregamento dinâmico, limpeza e isolamento de erros auxiliares.
- `docs/planejamento-guia-montagem-frontend.md`: ponto previsto de integração e regra de não armazenar estado além do ID da instalação.
- `docs/guia-administrativo-mbr-shield.md`: FAQ mantido na área administrativa e endpoints administrativos protegidos.
- `docs/repositorios-montagem.md` e `docs/repositorios-admin.md`: registro das perguntas e dados de FAQ no servidor.
- `docs/sugestao-prompt-base.md`: segurança do frontend, uso de `api.js` e restrições por branch.
- `docs/seed.md` e `docs/slug.md`: dados de exemplo fictícios e papel do slug como identidade pública, não substituto do ID numérico.

### Demais arquivos Markdown do projeto

Também foram varridos `docs/validacao-zod-shemas.md`, `docs/testes-backup-s3.md`, `docs/qrcode.md`, `docs/laboratorio-aws-backup-restauracao-s3.md`, `docs/helper.testes.md` e `docs/backup-s3.md`. Eles não definem comportamento adicional para o chatbot do guia. A pasta `public/design` foi consultada diretamente para os quatro estados visuais desktop/mobile.
