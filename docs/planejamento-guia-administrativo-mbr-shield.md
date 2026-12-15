# Planejamento da Central Administrativa MBR Shield

## 1. Objetivo

Planejar a implementação da Central Administrativa a partir das tasks T8 a T11 do guia de planejamento, adaptando-as ao contrato e ao estado atual do backend. As instruções do PDF descrevem as tasks propostas; as decisões deste plano aplicam essas tasks ao sistema existente e ao pedido de identidade visual MBR Shield, segurança e acesso autenticado.

A Central é uma ferramenta interna para administrar conteúdo dos guias. A página deve ter identidade MBR Shield e não deve exibir o header da Ecocaixas. A Central não cria produtos e não altera slug nem especificações técnicas: esses dados vêm da carga inicial e são administrados fora deste módulo.

## 2. Direção visual

Os mockups desktop e mobile fornecidos mostram catálogo, edição, revisão/publicação e QR Code. A identidade visual anexa define a paleta:

| Uso | Cor |
|---|---|
| Estrutura e contraste | Azul petróleo `#0E3342` |
| Ações e destaques | Azul turquesa `#008293` |
| Acentos | Azul ciano `#00A3C4` |
| Apoio | Cinza concreto `#9EA8B3` |
| Fundo e respiro | Branco `#FFFFFF` |

Usar navegação própria da MBR Shield, sem elementos de marca Ecocaixas no header. Reaproveitar o logo oficial MBR Shield quando o asset estiver disponível; a imagem da paleta serve como referência visual, não como arquivo de logo pronto para produção. O desenho deve adaptar-se a 360 px sem rolagem horizontal. A aba de dados técnicos deve refletir o conceito “MBR Shield Lock”: somente leitura.

## 3. O que o backend já permite

| Área | Contrato/estado atual | Consequência para o front-end |
|---|---|---|
| Login e logout | `POST /api/admin/login` e `POST /api/admin/logout`; sessão em cookie `ecocaixas.sid`, `HttpOnly`, `SameSite=Strict`, `Secure` em produção; limitação de tentativas no login | Fazer login e logout pelo `public/js/api.js`. Mostrar mensagem genérica para credenciais inválidas e limpar o campo de senha após falha. |
| Verificação de sessão | Sem endpoint próprio de sessão. `GET /api/admin/produtos` permite verificar: sem sessão responde 401 | Após o login ou ao abrir uma rota protegida, consultar a listagem. Centralizar tratamento de 401 nas chamadas administrativas, com exceção da resposta inválida do próprio login. |
| Catálogo e detalhe | `GET /api/admin/produtos` e `GET /api/admin/produtos/:id` implementados | Renderizar nome, slug, categoria e status; carregar dados técnicos, etapas e FAQ do detalhe. A listagem não fornece data de atualização nem total de etapas, então não mostrar esses valores sem outro contrato. |
| Edição de ficha geral | `PUT /api/admin/produtos/:id` responde 501 | Não apresentar salvamento para dados gerais. A tela técnica é somente leitura, em linha com `docs/branches.md`. Não enviar nome, slug, dados técnicos, peças ou ferramentas para edição. |
| Etapas e checklist | `PUT /api/admin/produtos/:id/etapas` implementado; substitui o bloco completo. Limites no schema incluem até 30 etapas, 15 itens por checklist, título até 120 e texto até 4000 caracteres. Em guia publicado, retorna 409 | Editar localmente, ordenar e salvar uma única coleção completa. Exibir a ordem atual. Respeitar 409 e orientar despublicação antes de editar. |
| Imagem de etapa | `imagem` é apenas nome de arquivo no contrato; `POST /api/admin/uploads/imagem` responde 501 | Não oferecer upload funcional nesta entrega. Preservar nome já existente ou `null`; renderizar placeholder quando ausente. Não simular upload concluído. |
| FAQ | `PUT /api/admin/produtos/:id/faq` implementado; substitui coleção completa. IDs mudam após salvar | Enviar a lista inteira. Atualizar o estado com a resposta do servidor após cada gravação, sem depender dos IDs anteriores. |
| Manual | `POST /api/admin/produtos/:id/manual` responde 501; `uploads/manuais` não é servido publicamente | Não prometer envio, download ou visualização de PDF até a API autenticada estar implementada. |
| Prévia | `GET /api/admin/produtos/:id/previa` exige sessão, funciona em qualquer status e responde `Cache-Control: no-store` | Reaproveitar a visualização do guia público, sem criar instalação e sem persistir UUID no `localStorage`. |
| Publicação | Endpoints de publicar e despublicar implementados. Publicar valida etapas no servidor e retorna 422 `GUIA_INCOMPLETO` com pendências. Edição de FAQ/etapas em guia publicado retorna 409 | Validação visual no cliente serve apenas para orientar. A resposta do servidor é a decisão final. Solicitar confirmação antes de despublicar. |
| QR Code | `GET /api/admin/produtos/:id/qrcode`; gera PNG no servidor para guia publicado; `?baixar=1` baixa o arquivo | Usar o recurso same-origin com sessão. O servidor constrói a URL usando `BASE_URL` e slug do banco. Um rascunho recebe 409. |
| Indicadores | `GET /api/admin/indicadores` exige sessão, fornece agregados e `Cache-Control: no-store` | Pode sustentar uma futura tela de análises. Não fornece uma lista de perguntas livres ou caixa de entrada de encaminhamentos. |

## 4. Acesso, sessão e segurança

### 4.1 Proteção das telas e APIs

Hoje `public/` é servido estaticamente e a casca `/admin` pode ser carregada sem sessão. A tela de login precisa continuar acessível, então o objetivo não é esconder o formulário: é impedir que uma pessoa sem sessão alcance dados e ações administrativas.

Planejamento recomendado:

1. A rota `/admin` sem sessão deve levar à tela `#/login`. Como o hash não é enviado na requisição HTTP, o servidor pode proteger o documento `/admin` antes dos estáticos e redirecionar para `/admin#/login`; a aplicação também verifica a sessão antes de montar qualquer tela protegida.
2. O servidor deve continuar aplicando `exigirAdmin` a todas as rotas `/api/admin/*`. Essa é a barreira efetiva para leitura e alteração de dados. A guarda de rota no navegador é apenas navegação e experiência de uso.
3. Abrir diretamente `/admin#/produtos` sem sessão deve terminar em `#/login`, sem renderizar a lista. Após logout ou expiração, qualquer resposta 401 em uma tela protegida também volta ao login.
4. Scripts, CSS e a casca pública podem ser acessíveis por URL; não devem conter dados privados. Não embutir dados, segredos ou permissões nos arquivos estáticos.

### 4.2 CSP e conteúdo não confiável

- Preservar a CSP do Helmet em `src/app.ts`; não afrouxar diretivas para acomodar atalhos de UI.
- Não usar handlers inline (`onclick`), atributos `style`, `<script>` ou `<style>` embutidos. Registrar eventos com `addEventListener` e manter estilos em CSS externo.
- Toda chamada de API passa por `public/js/api.js`, com credenciais same-origin.
- Texto vindo da API ou digitado em formulário é renderizado com `textContent` ou `escapeHtml()` de `public/js/seguranca.js`. Evitar HTML dinâmico sem escape, URLs formadas por entrada livre e conteúdo ativo.
- Não persistir senha nem dados privados no `localStorage`. A senha deve ser limpa após tentativa malsucedida. A sessão usa cookie `HttpOnly`; o backend regenera o identificador ao autenticar.
- Evitar chamadas duplicadas: desabilitar o botão enquanto grava. Tratar mensagens de erro sem detalhes internos. Respeitar `no-store` para prévia e indicadores.
- Upload futuro precisa de validação no servidor por conteúdo e tamanho, nomes seguros e armazenamento não público. SVG deve ser recusado. Validação de extensão ou tamanho no navegador é apenas conveniência.

### 4.3 CSP para imagens e QR

A CSP atual permite imagens da própria origem e `data:`, mas não `blob:`. O QR vem como PNG pela API same-origin, então não é necessário abrir a política para `blob:`. Para imagens de etapa, usar os arquivos já existentes em `/uploads/imagens/` e um placeholder para ausência/falha; o fluxo de upload aguarda endpoint de backend.

## 5. Plano por tasks

### T8 — Login, casca e catálogo

- Criar casca administrativa com identidade MBR Shield e navegação interna por hash, sem header Ecocaixas.
- Construir login, logout, estados carregando/erro/vazio e catálogo a partir do endpoint real.
- Proteger rotas internas no cliente e tratar sessão ausente/expirada com redirecionamento para `#/login`.
- Implementar guarda/redirect do documento `/admin` antes do middleware de estáticos, mantendo o formulário de login acessível.
- Não inventar no catálogo totais de etapas ou datas que `GET /api/admin/produtos` não fornece.

### T9 — Dados técnicos e FAQ

- Abrir detalhe com `GET /api/admin/produtos/:id`.
- Exibir dados de produto em modo somente leitura; não enviar `PUT /api/admin/produtos/:id`, que está em 501 e não faz parte da edição permitida.
- Implementar criação/edição/remoção de FAQ no estado local e persistir pela substituição completa com `PUT /api/admin/produtos/:id/faq`.
- Omitir o upload de manual enquanto a rota estiver em 501. Não expor `uploads/manuais` como arquivo público.

### T10 — Etapas e checklist

- Criar, editar, ordenar e remover etapas no estado da tela; confirmar remoção conforme o comportamento de salvamento em bloco.
- Sinalizar etapa crítica sem checklist e validar limites de campos antes do envio para orientar a pessoa usuária.
- Cada gravação envia um único `PUT /api/admin/produtos/:id/etapas` com todas as etapas na ordem visível.
- Imagens continuam com nome ou `null`; upload aguarda endpoint implementado. Não aceitar SVG nem criar uma prévia `blob:`.
- Se guia estiver publicado, bloquear edição na interface e tratar a resposta 409 do servidor.

### T11 — Prévia, publicação e QR Code

- Exibir pendências conhecidas e, ao publicar, tratar `422 GUIA_INCOMPLETO` como resultado autoritativo, mostrando a lista recebida.
- Usar `GET /api/admin/produtos/:id/previa` para visualizar rascunhos sem criar instalação, enviar pergunta ou gravar estado de instalação.
- Publicar/despublicar por endpoints existentes; confirmar a despublicação e atualizar o status após resposta.
- Mostrar e baixar QR em PNG pelo endpoint autenticado. Disponível apenas quando publicado.
- Verificar em ambiente integrado que `/guia/:slug` aceita acesso direto e F5 e que rascunho continua indisponível no endpoint público.

### Análises e dúvidas

O mock de análises é uma extensão visual, não uma das tasks T8–T11 descritas para o MVP. A API de indicadores já existe para estatísticas agregadas, mas perguntas encaminhadas e uma caixa de entrada não estão disponíveis no contrato atual. Manter essa área fora do primeiro escopo ou tratá-la como task futura com requisitos próprios.

## 6. Ordem de execução e dependências

1. Confirmar contrato, logo oficial e comportamento desejado para `/admin` sem sessão.
2. T8: casca MBR, login, logout, catálogo, guarda de sessão e 401.
3. T9: detalhe somente leitura, FAQ e limites explícitos para manual/edição geral.
4. T10: edição em bloco de etapas/checklists e tratamento de 409.
5. T11: prévia, validação/publicação, despublicação e QR.
6. Avaliar a tela de análises após confirmação de escopo e formato das informações a exibir.

As tasks T9 e T10 dependem da casca e dos componentes compartilhados da T8. T11 depende do editor e das telas do guia público. A implementação de upload manual/imagem depende de endpoints seguros no backend e não deve bloquear o fluxo atual de etapas sem imagem.

## 7. Critérios de aceite

- A Central apresenta marca MBR Shield e não mostra o header Ecocaixas.
- `/admin` sem sessão abre o login; abrir diretamente hash protegido não revela conteúdo privado; APIs administrativas retornam 401 sem sessão.
- Login inválido não diferencia e-mail inexistente de senha errada; logout encerra a sessão.
- Dados técnicos ficam somente leitura e nenhum request altera produto, slug ou especificações.
- FAQ e etapas persistem após recarregar; salvar etapas envia a lista completa em um único PUT.
- Guia publicado não permite gravação de FAQ/etapas; publicação respeita pendências devolvidas pelo servidor.
- Prévia não cria instalação; QR é PNG do endpoint do servidor e só existe para guia publicado.
- CSP sem violações; conteúdo malicioso aparece como texto; não há rolagem horizontal em 360 px.
- Manual e upload não simulam sucesso enquanto as rotas permanecerem em 501.

## 8. Referências

- Tasks T8–T11 e definição global de pronto: PDF de planejamento técnico fornecido pelo usuário.
- Catálogo, dados técnicos, montagem, revisão, QR Code, análises e versões mobile: imagens dos ZIPs anexados.
- Identidade e paleta MBR Shield: imagem de referência anexada.
- Backend e regras do projeto: `docs/branches.md`, `docs/contrato.md`, `src/app.ts`, `src/routes/admin.routes.ts`, `src/routes/auth.routes.ts`, `src/services/produtoAdmin.service.ts`, `public/js/api.js` e `README.md`.
