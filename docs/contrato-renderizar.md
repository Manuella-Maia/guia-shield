# Contrato da função `renderizar(contexto)`

Documento de referência da **Task 01 (Casca SPA e roteador)** para os módulos de tela das **Tasks 02 a 11**.  
Define como [carregador.js](../public/js/carregador.js) aciona cada módulo de rota definido em [router.js](../public/js/router.js).

---

## 1. Visão geral

Na SPA do Ecocaixas, [index.html](../public/index.html) é a única página HTML completa. Os arquivos HTML das demais rotas fornecem apenas o conteúdo de `<main>`, e scripts embutidos não são executados ao injetar HTML dinamicamente.

Por isso, toda a lógica de inicialização de cada tela deve ser exportada por um módulo ES através da função `renderizar(contexto)`.

---

## 2. Assinatura esperada

Cada módulo listado em `rota.modulo` no [router.js](../public/js/router.js) deve exportar uma função nomeada `renderizar` (síncrona ou `async`):

```js
/**
 * Inicializa a tela dentro do container principal da SPA.
 * Pode retornar uma função de limpeza executada ao sair da rota.
 */
export async function renderizar(contexto) {
  const { container, params, caminho, rota } = contexto;

  // Monta eventos e estado da tela...

  return () => {
    // Limpeza opcional ao sair da rota
  };
}
```

---

## 3. Quando `renderizar()` é chamada

A chamada ocorre dentro de `carregarPagina()` em [carregador.js](../public/js/carregador.js), na seguinte ordem:

1. Uma nova navegação é iniciada e recebe um token sequencial; qualquer `fetch` de navegação anterior em andamento é cancelado via `AbortController`.
2. A função de limpeza retornada pela rota anterior (se houver) é executada antes da troca do DOM.
3. Se `rota.html` estiver preenchido, o HTML da rota é buscado, o `<main>` é extraído via `DOMParser` (sem `<script>` internos) e seu conteúdo é injetado em `<main id="root">` (sincronizando `className`).
4. `document.title` é atualizado com `rota.titulo` (ou `'Ecocaixas'` como padrão).
5. O módulo definido em `rota.modulo` é carregado dinamicamente via `import()`.
6. Se a navegação ainda for a mais recente (token válido) e o módulo exportar `typeof modulo.renderizar === 'function'`, o carregador executa `await modulo.renderizar(contexto)`.

> **Importante:** Como módulos ES são cacheados pelo navegador após o primeiro `import()`, **não coloque lógica de inicialização no escopo de topo do arquivo**. Se o usuário sair da rota e voltar depois, apenas `renderizar(contexto)` será executada novamente.

---

## 4. O que `renderizar()` recebe (`contexto`)

| Propriedade | Tipo | Descrição |
|---|---|---|
| `container` | `HTMLElement` | Elemento `<main id="root">` já preenchido com o HTML parcial da rota. |
| `params` | `Record<string, string>` | Parâmetros extraídos da URL pela rota. Ex.: em `/guia/caixa-sifonada-40`, recebe `{ slug: 'caixa-sifonada-40' }`. Nas rotas sem parâmetro, recebe `{}`. |
| `caminho` | `string` | Caminho (`pathname`) da navegação atual (padrão: `window.location.pathname`). |
| `rota` | `object` | Objeto da rota ativa definido em `rotas` no [router.js](../public/js/router.js) (`{ caminho, titulo, html, modulo }`). |

---

## 5. Valor de retorno (função de limpeza)

`renderizar(contexto)` pode retornar:

- **`undefined` (sem retorno):** quando a tela registra listeners apenas nos elementos dentro de `container` (que serão descartados na próxima troca de rota) e não cria timers nem listeners globais.
- **Uma função `() => void`:** armazenada pelo [carregador.js](../public/js/carregador.js) e executada automaticamente na saída da rota (dentro de `try/finally`), antes de montar a tela seguinte.

Use a função de limpeza sempre que a tela:

- Registrar listeners em `window` ou `document` (ex.: `hashchange` na Central Administrativa, `keydown`, `resize`).
- Criar `setInterval` ou `setTimeout`.
- Mantiver `AbortController` próprio para requisições internas iniciadas após a abertura da tela.

---

## 6. O que `renderizar()` DEVE fazer

- **Ser idempotente:** se chamada novamente para o mesmo `container` (por exemplo, ao reabrir a rota ou recarregar o conteúdo), deve reconstruir a tela sem duplicar listeners, timers ou elementos.
- **Usar `contexto.container`:** buscar e manipular os elementos da tela a partir de `container` (ex.: `container.querySelector(...)`), evitando depender do estado anterior do documento.
- **Respeitar o CSP do projeto ([app.ts](../src/app.ts)):**
  - Registrar eventos apenas com `addEventListener`.
  - Aplicar estilos dinâmicos via classes CSS ou `elemento.style.propriedade = ...` em JavaScript.
  - Exibir textos vindos da API com `textContent` ou `escapeHtml()` de [seguranca.js](../public/js/seguranca.js).
- **Centralizar chamadas à API em [api.js](../public/js/api.js):** usar `api.get`, `api.post`, `api.put` e `api.enviarArquivo`.
- **Tratar parâmetros e erros graciosamente:** validar `params.slug` (ou tratar retorno 404 da API em `/guia/:slug`) exibindo mensagens amigáveis sem expor stack traces ou detalhes internos.

---

## 7. O que `renderizar()` NÃO DEVE fazer

- **Não executar efeitos ao importar o arquivo:** nada de `fetch(...)`, `document.querySelector(...)` ou `addEventListener(...)` soltos fora de `renderizar()` (ou fora de funções chamadas por ela).
- **Não gerenciar o roteamento global da SPA:** não alterar o `<main id="root">` pertencente a outras rotas nem interceptar globalmente links que pertencem ao roteador principal.
- **Não usar HTML/JS inseguro bloqueado pelo CSP:** proibido `onclick="..."`, `onerror="..."`, `style="..."`, `<script>` ou `<style>` embutidos no HTML injetado ou montado por string.
- **Não deixar listeners globais ou timers pendurados:** qualquer recurso fora de `container` precisa ser liberado na função de limpeza retornada.
- **Não vazar erros de módulos auxiliares:** por exemplo, em `/guia/:slug`, uma falha do assistente virtual nunca deve impedir a navegação das etapas.

---

## 8. Rotas e módulos vinculados

| Rota | Módulo | Parâmetros em `params` | Observação |
|---|---|---|---|
| `/` | `""` (sem módulo próprio) | `{}` | Usa apenas o `<main>` inicial de [index.html](../public/index.html). |
| `/escolha` | [escolha.js](../public/escolha/escolha.js) | `{}` | Coordena filtro, resultado e mapa (Tasks 02 a 04). |
| `/guia/:slug` | [guia.js](../public/montagem/guia.js) | `{ slug }` | Usa `params.slug` para carregar o guia e atualizar `document.title` se necessário (Tasks 05 a 07). |
| `/admin` | [admin.js](../public/admin/admin.js) | `{}` | Gerencia a navegação interna por hash (`#/login`, `#/produtos` etc.) e remove o listener de `hashchange` na limpeza (Tasks 08 a 11). |
| `*` | `page404.js` | `{}` | Tela 404 da SPA (se ainda não exportar `renderizar()`, o carregador exibe uma mensagem padrão). |

---

## 9. Exemplo completo (com `params` e limpeza)

```js
// Exemplo para /guia/:slug
import { api } from '/js/api.js';

export async function renderizar({ container, params }) {
  const { slug } = params;
  const controlador = new AbortController();

  const titulo = container.querySelector('h1');
  if (titulo) {
    titulo.textContent = `Carregando guia: ${slug}`;
  }

  const onKeyDown = (evento) => {
    if (evento.key === 'Escape') {
      // Ação local da tela
    }
  };
  document.addEventListener('keydown', onKeyDown);

  try {
    const guia = await api.get(`/api/guias/${encodeURIComponent(slug)}`);
    if (controlador.signal.aborted) return;

    document.title = `${guia.produto.nome} - Ecocaixas`;
    // Renderizar tela usando textContent / escapeHtml()...
  } catch {
    if (controlador.signal.aborted) return;
    // Renderizar estado amigável de erro/404 do guia...
  }

  // Função de limpeza executada pelo carregador ao sair da rota
  return () => {
    controlador.abort();
    document.removeEventListener('keydown', onKeyDown);
  };
}
```
