# Planejamento do Guia de Montagem — Front-end

## Objetivo

Implementar o fluxo público do guia de montagem na branch `feature/montagem-ui`, usando o servidor como fonte da verdade para o progresso. A pessoa deve conseguir consultar um guia publicado, iniciar uma instalação, percorrer as etapas, retomar depois de fechar a página e concluir a instalação em telas de celular.

Este documento registra o planejamento da implementação solicitada para esta branch. O código funcional descrito abaixo ficará restrito aos arquivos permitidos em `public/`.

## Restrição de escopo: backend

**É proibido alterar o backend em qualquer hipótese durante esta tarefa.** Não editar arquivos de `src/`, `db/`, `uploads/` ou qualquer outra área fora de `public/` para implementar o fluxo, adaptar contratos ou corrigir incompatibilidades.

- O único local de alteração do código da funcionalidade é `public/`.
- A pasta `tests/` pode ser alterada somente para criar ou ajustar testes das funções do front-end do Guia de Montagem. Não usar essa exceção para modificar testes de API/backend, código de produção fora de `public/`, configuração ou infraestrutura de testes.
- A implementação deve consumir os endpoints e contratos existentes por `public/js/api.js`.
- Se o comportamento atual do servidor divergir do contrato documentado, registrar a incompatibilidade para encaminhamento; não modificar nem contornar o backend com regras locais que substituam a decisão do servidor.
- Este arquivo em `docs/` é o artefato de planejamento solicitado. Ele não amplia o escopo de alteração do código da funcionalidade.

## Arquivos

| Arquivo | Uso planejado |
|---|---|
| `public/montagem/guia.js` | Orquestrar carregamento do guia, retomada e transições entre telas. Manter aqui um ponto único e simples de integração futura do assistente, sem importar ou alterar `assistente.js`. |
| `public/montagem/telas.js` | Exportar uma função de renderização por tela: início, etapa e conclusão. Cada função monta seu conteúdo e seus eventos no container recebido. |
| `public/montagem/guia.css` | Estilos próprios das telas e dos estados do fluxo, com prioridade para celular e largura de 360 px. |
| `public/montagem/guia.html` | Manter o `<main>` da rota e incluir somente a referência/elemento necessário para carregar `guia.css`. |
| `public/js/api.js` | Reutilizar `api.get` e `api.post`; não duplicar chamadas `fetch` no módulo do guia. Este arquivo não será alterado nesta tarefa. |
| `tests/` | Permitido somente para testes das funções do front-end do Guia de Montagem, sem alterações em testes ou lógica de API/backend. |

Não alterar `public/montagem/assistente.js`, `public/montagem/visualizacao.js`, `public/css/montagem.css`, `public/index.html`, roteador, carregador, módulos administrativos nem qualquer arquivo do backend.

## Referência visual

Durante a criação das telas, consultar `public/design/desktop` e `public/design/mobile` e usá-las como referência visual principal. As imagens cobrem boas-vindas, preparação/conferência, execução da etapa e etapa bloqueada, além de telas do assistente. Reproduzir nas telas desta tarefa a identidade visual, hierarquia, cores, tipografia, cartões, checklists, avisos e navegação inferior mostrados nas referências, adaptando o layout para celular e para a largura de 360 px.

As referências do assistente servem somente para manter coerência visual futura: a interface e o comportamento do assistente continuam fora desta tarefa, pois `assistente.js` não pode ser alterado. Não alterar arquivos de `public/design`.

### Carregamento do CSS e acesso direto

O servidor entrega `guia.html` diretamente em `/guia/:slug`. Por isso, esse arquivo precisa ter o viewport para celular, os estilos da tela e o script externo `/js/app.js`, para que o acesso direto ou uma atualização da página inicialize a SPA. O carregador da SPA extrai somente o `<main>` quando busca o HTML parcial; nesse caso, o `<head>` e o script externo não são copiados nem executados novamente. Como o `<head>` da página parcial não é usado, `guia.js` também registra `guia.css` no documento da SPA ao entrar nessa rota. Não usar scripts inline.

## Contratos que orientam a tela

Os formatos e caminhos vêm de `docs/contrato.md`:

- `GET /api/guias/:slug`: devolve dados de produto, peças, ferramentas e etapas publicadas. Guia inexistente, em rascunho ou indisponível responde 404.
- `POST /api/instalacoes` com `{ "slug" }`: cria a instalação e devolve `id`, `etapaAtual` e `etapasConfirmadas`.
- `GET /api/instalacoes/:id`: devolve `slug`, `etapaAtual`, `etapasConfirmadas` e `concluida`.
- `POST /api/instalacoes/:id/etapas/:ordem/confirmar` com `{ "itens": [ordensMarcadas] }`: registra os itens confirmados e devolve o estado atualizado. A etapa é crítica no servidor quando um checklist obrigatório está incompleto (422); avanço fora de ordem pode responder 409.
- `POST /api/instalacoes/:id/concluir`: conclui a instalação; etapa pendente pode responder 409.

As requisições devem usar `api` de `public/js/api.js`, cuja `ErroApi` expõe `status` e `message`. O texto apresentado para recusas deve vir da mensagem retornada pelo servidor.

## Organização do fluxo

### 1. Entrada e carregamento

1. `renderizar({ container, params })` valida e lê `params.slug`, fornecido pelo roteador.
2. Exibe um estado de carregamento e solicita `GET /api/guias/:slug` com o slug codificado na URL.
3. Em 404, mostra a mensagem **“Guia não encontrado ou indisponível”**, sem revelar se o guia existe como rascunho.
4. Em falhas de conexão ou outros erros, exibe uma mensagem amigável e não detalhes técnicos.
5. Textos recebidos da API são montados com `textContent`; imagens ausentes ou que falham têm um placeholder e não quebram o layout.

### 2. Estado da instalação e retomada

- Usar a chave `instalacao:<slug>` no `localStorage`.
- Guardar somente o `id` retornado pelo servidor. Não persistir guia, etapa, checklist marcado, dados pessoais ou outro estado local.
- Proteger leitura, gravação e remoção do `localStorage` com `try/catch`; indisponibilidade do armazenamento não deve derrubar a tela.
- Se houver `id`, consultar `GET /api/instalacoes/:id` e usar o `etapaAtual` devolvido pelo servidor.
- Se a instalação retornada ainda não estiver concluída, manter a tela de boas-vindas com a ação **Continuar de onde parei**; ao acioná-la, abrir a etapa indicada por `etapaAtual`. Instalação concluída mostra a tela final diretamente.
- Se a consulta do `id` retornar 404, apagar a chave e apresentar a tela inicial como instalação nova.
- Usar o `slug` do resultado da instalação como verificação defensiva antes de retomar. Se não corresponder ao slug da rota, limpar o identificador local e recomeçar.
- Se não houver instalação válida, apresentar a tela inicial.

### 3. Tela inicial — `renderizarTelaInicial`

Mostrar nome do produto, norma, tempo estimado, peso, peças e ferramentas. Cada peça e ferramenta terá uma caixa de marcação individual, mantida somente no estado da tela. A marcação é uma conferência visual: não será enviada ao servidor nem persistida. Não bloquear o início por itens desmarcados, salvo se houver regra explícita no contrato vigente.

O botão **Iniciar montagem** chama `POST /api/instalacoes` com o slug. Após sucesso, grava somente `id` na chave correspondente e renderiza a tela determinada pelo `etapaAtual` da resposta. Durante a requisição, desabilitar o botão para evitar instalações duplicadas. Exibir mensagem amigável se a chamada falhar.

### 4. Tela de etapa — `renderizarTelaEtapa`

Para a etapa cujo número corresponde a `etapaAtual`, mostrar título, texto, imagem, alerta quando existir, sinalização visual de etapa crítica e checklist com caixas de marcação. Sem imagem válida, manter um placeholder.

Ao confirmar, enviar as ordens dos itens marcados no formato `{ itens: [...] }` para a rota de confirmação da ordem atual. A tela pode impedir o avanço local em uma etapa crítica incompleta como orientação, mas o servidor permanece decisivo. Em caso de 409 ou 422:

- manter a etapa atual e as marcações do usuário;
- exibir a mensagem recebida do servidor;
- destacar os itens pendentes quando a resposta permitir identificá-los, sem inventar uma estrutura de erro não prevista no contrato.

Após sucesso, usar `etapaAtual` devolvida pelo servidor para renderizar a próxima etapa ou a conclusão. Evitar envios repetidos desabilitando o botão durante a requisição.

### 5. Tela de conclusão — `renderizarTelaConclusao`

Renderizar esta tela quando `concluida === true` ou quando `etapaAtual` for maior que a quantidade de etapas do guia. Apresentar:

- checklist da última etapa como **verificações finais**;
- resumo das etapas, com ordens e títulos derivados do guia carregado;
- botão **Concluir instalação**, que chama `POST /api/instalacoes/:id/concluir`.

As caixas de verificações finais são de apresentação e não substituem a confirmação registrada pelo servidor. Mostrar a mensagem do servidor se concluir responder com erro, inclusive 409. Não adicionar seção de cuidados ou manutenção.

## Estrutura e integração futura do assistente

`guia.js` será o ponto de coordenação. Depois de montar uma tela e conhecer a etapa atual, terá um único ponto nomeado/comentado para integração futura do assistente. Nesta implementação, esse ponto não fará importação, chamada de API ou montagem de interface do assistente. A branch não altera `assistente.js` nem a lógica de etapa/checklist para antecipar a integração.

## Regras de implementação

- Uma função exportada em `telas.js` para cada tela; `guia.js` escolhe a função conforme o estado do servidor.
- Usar listeners com `addEventListener`; sem atributos de evento, scripts ou estilos inline.
- Usar `textContent` para conteúdo da API; não interpolar conteúdo externo em `innerHTML`.
- Usar classes CSS do `guia.css` para apresentação; não alterar o CSS compartilhado existente.
- Tratar imagem ausente, erro de rede, respostas 404, 409 e 422 e indisponibilidade do `localStorage`.
- Evitar listeners globais e estado de módulo que sobreviva indevidamente à troca de rota. Listeners ligados aos elementos da tela devem ser descartáveis com o container.
- Não duplicar no navegador a autoridade sobre ordem, progresso ou conclusão: usar os estados devolvidos pela API.

## Sequência de implementação

1. Definir helpers seguros de criação de elementos, mensagens, imagens e chave do `localStorage` dentro do escopo permitido.
2. Criar estilos base e responsivos no novo `guia.css` e disponibilizá-lo corretamente na rota SPA.
3. Implementar e revisar a tela inicial, incluindo marcação local de peças e ferramentas.
4. Conectar início da instalação e persistência apenas do identificador.
5. Implementar consulta e retomada do estado salvo pelo servidor, incluindo o caso 404 do identificador.
6. Implementar a tela da etapa e o envio das ordens marcadas, com tratamento de 409/422.
7. Implementar a tela final, verificações finais, resumo montado do guia e conclusão no servidor.
8. Adicionar o ponto inerte para integração futura do assistente e revisar o limite dos arquivos autorizados.
9. Percorrer manualmente os cenários abaixo em desktop e celular.

## Verificação manual e critérios de pronto

O fluxo estará pronto quando todas as telas funcionarem do início ao fim em celular, sem rolagem horizontal ou quebra visual em largura de 360 px, e o ponto futuro do assistente estiver evidente em `guia.js`.

Verificar manualmente:

1. Guia publicado: carregar, conferir peças/ferramentas, iniciar, confirmar etapas e concluir.
2. Fechar e reabrir no meio: retomar a etapa indicada por `GET /api/instalacoes/:id`.
3. Etapa crítica incompleta: verificar o bloqueio/feedback do servidor e mensagem 422, mantendo a etapa aberta.
4. Guia inexistente ou indisponível: exibir exatamente a mensagem amigável prevista.
5. Imagens ausentes ou inválidas: placeholder sem quebrar a tela.
6. Celular: percorrer o fluxo completo em viewport de 360 px.
7. Erro 409/422 e falha de rede: mensagem compreensível e estado de tela coerente.
8. `localStorage`: confirmar que o valor salvo é somente o identificador da instalação.
9. Conferir no diff que o código funcional alterado pertence somente a `public/`, exceto por testes das funções do front-end em `tests/`, e que `assistente.js`, `public/design` e todo o backend permanecem intocados.

## Referências analisadas

- `docs/branches.md`, seção `feature/montagem-ui` e seção posterior de `feature/assistente-ui`.
- `docs/contrato.md`, contrato do guia público e das rotas de instalação.
- `docs/contrato-renderizar.md`, ciclo de vida da rota e regras da SPA.
- `docs/repositorios-montagem.md`, descrição conceitual de instalação e progresso mantido no servidor.
- PDF `Guia_das_tasks_Front-end_planejamento_tecnico.docx.pdf`, Tasks 05, 06 e 07 e definição global de pronto.

### Alinhamento entre as referências

O PDF organiza o guia em Task 05 (entrada e retomada), Task 06 (etapas e conclusão) e Task 07 (assistente), recomenda evidências de tela e ressalta segurança de texto, retomada e adaptação a 360 px. `docs/branches.md` delimita esta branch aos arquivos do módulo de montagem e reserva `assistente.js` para a branch posterior. A solicitação atual especifica os endpoints, a chave `instalacao:<slug>`, o conteúdo de conclusão e os testes manuais; esses detalhes são a referência operacional deste planejamento. Em qualquer divergência de implementação, a restrição de não alterar o backend permanece absoluta.
