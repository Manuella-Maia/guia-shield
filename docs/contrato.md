## Contrato

Fonte única dos formatos.

### Erros

```json
{
  "erro": {
    "codigo": "...",
    "mensagem": "...",
    "campos": [
      {
        "campo": "etapas.0.titulo",
        "mensagem": "..."
      }
    ]
  }
}
```

| Código                  | Status |
| ----------------------- | ------ |
| `DADOS_INVALIDOS`       | 400    |
| `NAO_AUTENTICADO`       | 401    |
| `CREDENCIAIS_INVALIDAS` | 401    |
| `NAO_ENCONTRADO`        | 404    |
| `ETAPA_FORA_DE_ORDEM`   | 409    |
| `ETAPAS_PENDENTES`      | 409    |
| `GUIA_PUBLICADO`        | 409    |
| `CHECKLIST_INCOMPLETO`  | 422    |
| `GUIA_INCOMPLETO`       | 422    |
| `MUITAS_REQUISICOES`    | 429    |

- No erro `400`, `campos` é uma lista de `{ campo, mensagem }`. O `campo` indica o caminho do erro, como `etapas.0.titulo` ou `faq.2.palavrasChave`.
- Corpo acima de ~100 KB é recusado com `413` (limite definido no `app.ts`).

---

## Formatos de dados

- `pecas` e `ferramentas`: lista de textos (`["Sifão", "Tampa"]`).
- `etapas_confirmadas`: lista das **ordens** das etapas confirmadas (`[1, 2]`). Inicia em `[]`.
- Imagem: só o nome do arquivo.
- Peso alto: `pesoKg > PESO_LIMITE_KG` (calculado no servidor).

---

## Recomendação, produtos e guias

### `POST /api/recomendacoes`

Modo leigo:

```json
{
  "modo": "leigo",
  "instalar": "GORDURA",
  "local": "PEDESTRE",
  "canos": 1,
  "dn": 100
}
```

Modo técnico:

```json
{
  "modo": "tecnico",
  "categoria": "sifonada",
  "sistema": "GORDURA",
  "norma": "NBR 8160",
  "dn": 100,
  "observacoes": "texto"
}
```

- **Leigo:** `instalar` é o `sistema`; `local` é `carga` (calçada, jardim ou área sem carro = `PEDESTRE`; garagem ou rua = `VEICULAR`); `canos` vai de 1 a 4; `dn` é 50, 75, 100 ou 150, ou `null` para "não sei" (não filtra por DN).
- **Técnico:** todos os campos opcionais, menos `sistema`. `observacoes` é só informativa e não filtra.
- **Filtro:** `sistema` igual; `carga` igual (se informada); `entradasMax >= canos` (se informado); `dnMin <= dn <= dnMax` (se informado); `categoria` igual (se informada); `norma` contém o texto, sem diferenciar maiúsculas (a norma do seed tem o sufixo "(exemplo)").
- **Desempate:** o primeiro por ordem alfabética do nome.
- **Sem `sistema` ou sem nenhum produto que atenda:** recomendação geral (`geral: true`, `produto: null`, com `aviso`).
- Corpo inválido → 400 `DADOS_INVALIDOS`.

Resposta:

```json
{
  "geral": false,
  "aviso": null,
  "justificativa": "texto",
  "dn": 100,
  "produto": {
    "slug": "",
    "nome": "",
    "categoria": "",
    "medidaInterna": "",
    "pesoKg": 60,
    "norma": null,
    "imagem": null,
    "pesoAlto": false,
    "guiaPublicado": true
  },
  "whatsappUrl": "https://wa.me/5527999999999?text=..."
}
```

A justificativa lista os critérios que bateram.

### `GET /api/produtos`

Lista com `slug, nome, categoria, sistema, carga, dnMin, dnMax, entradasMax, medidaInterna, pesoKg, norma, imagem, guiaPublicado`.

### `GET /api/produtos/:slug/mapa?dn=100`

```json
{
  "pontos": [
    {
      "numero": 1,
      "x": 0,
      "y": 0,
      "nome": "",
      "medida": "",
      "encaixe": "",
      "dica": ""
    }
  ]
}
```

O **servidor** troca `{tubo}` por `Ø 100 mm` (ou `conforme o tubo`, sem `dn`). Lista vazia se não há mapa; 404 se o `slug` não existe.

### `GET /api/guias/:slug`

Só para guia `PUBLICADO`; senão, 404.

```json
{
  "produto": {
    "slug": "",
    "nome": "",
    "norma": "",
    "pesoKg": 0,
    "tempoEstimadoMin": 0,
    "imagem": null
  },
  "pecas": [],
  "ferramentas": [],
  "etapas": [
    {
      "ordem": 1,
      "titulo": "",
      "texto": "",
      "alerta": null,
      "critica": false,
      "imagem": null,
      "checklist": [
        {
          "ordem": 1,
          "texto": ""
        }
      ]
    }
  ]
}
```

---

## Instalação

### `POST /api/instalacoes`

Com `{ "slug" }` → 201:

```json
{
  "id": "",
  "etapaAtual": 1,
  "etapasConfirmadas": []
}
```

`slug` inexistente ou guia não publicado → 404 `NAO_ENCONTRADO`.

### `GET /api/instalacoes/:id`

```json
{
  "id": "",
  "slug": "",
  "etapaAtual": 1,
  "etapasConfirmadas": [],
  "concluida": false
}
```

`etapaAtual` é a próxima a confirmar; `total + 1` significa "tudo confirmado, falta concluir". `id` que não é UUID → 400 `DADOS_INVALIDOS`; inexistente → 404 `NAO_ENCONTRADO`.

### `POST /api/instalacoes/:id/etapas/:ordem/confirmar`

Com `{ "itens": [1, 2] }` (ordens dos itens marcados) → 200:

```json
{
  "id": "",
  "etapaAtual": 1,
  "etapasConfirmadas": []
}
```

- Pular etapa (a anterior não está confirmada) → 409 `ETAPA_FORA_DE_ORDEM`.
- Etapa crítica com item faltando → 422 `CHECKLIST_INCOMPLETO`.
- Confirmar de novo uma etapa já confirmada → 200, só devolve o estado.
- `ordem` que não é número positivo, ou `itens` inválido → 400 `DADOS_INVALIDOS`.
- Instalação ou etapa inexistente, ou guia despublicado → 404 `NAO_ENCONTRADO`.

### `POST /api/instalacoes/:id/concluir`

→ 200:

```json
{
  "concluida": true,
  "resumo": [
    {
      "ordem": 1,
      "titulo": ""
    }
  ]
}
```

Etapa pendente → 409 `ETAPAS_PENDENTES`. Instalação inexistente ou guia despublicado → 404.

### Casos especiais

- **Guia despublicado no meio de uma instalação:** `GET /api/instalacoes/:id` continua respondendo, mas `confirmar` e `concluir` devolvem 404 `NAO_ENCONTRADO`, igual ao guia público.
- **Instalação já concluída:** `GET` devolve `concluida: true` e a tela mostra a conclusão, com o resumo montado a partir das etapas de `GET /api/guias/:slug`.

---

## Admin

### `POST /api/admin/login`

Com `{ email, senha }` → 200:

```json
{
  "usuario": {
    "id": 1,
    "nome": "",
    "email": ""
  }
}
```

- Corpo inválido → 400 `DADOS_INVALIDOS`.
- E-mail ou senha incorretos → 401 `CREDENCIAIS_INVALIDAS`, com a mesma resposta nos dois casos.
- No máximo 5 tentativas em 15 minutos por IP → 429 `MUITAS_REQUISICOES`.
- A sessão é mantida pelo cookie `ecocaixas.sid` (`httpOnly`).

Para saber se há sessão, o front chama `GET /api/admin/produtos` (401 = ir para o login). Não há endpoint novo.

### `POST /api/admin/logout`

Não exige corpo → 200:

```json
{
  "ok": true
}
```

A resposta é a mesma quando não existe sessão ativa.

### Regras gerais das rotas de produto

Nas rotas com `:id`: id de produto inválido → 400 `DADOS_INVALIDOS`; inexistente → 404 `NAO_ENCONTRADO`.

### `GET /api/admin/produtos`

Devolve um **array JSON puro**, com `id, slug, nome, categoria, sistema, carga, statusGuia`.

### `GET /api/admin/produtos/:id`

Devolve `{ produto, etapas, faq }`.

- `produto`: `id, slug, nome, categoria, sistema, carga, dnMin, dnMax, entradasMax, medidaInterna, pesoKg, norma, tempoEstimadoMin, motivoRecomendacao, imagem, imagemMapa, pecas, ferramentas, statusGuia` (`pecas` e `ferramentas` já como lista).
- `etapas`:

```json
[
  {
    "ordem": 1,
    "titulo": "",
    "texto": "",
    "alerta": null,
    "critica": false,
    "imagem": null,
    "checklist": ["texto"]
  }
]
```

Aqui o `checklist` vem como **lista de textos**, igual ao `PUT`, para o editor devolver sem converter. No guia público ele continua `[ { ordem, texto } ]`.

- `faq`:

```json
[
  {
    "id": 1,
    "etapaOrdem": 1,
    "pergunta": "",
    "palavrasChave": "",
    "resposta": "",
    "fonte": ""
  }
]
```

### `PUT /api/admin/produtos/:id/etapas`

```json
{
  "etapas": [
    {
      "titulo": "",
      "texto": "",
      "alerta": null,
      "critica": false,
      "imagem": null,
      "checklist": ["texto"]
    }
  ]
}
```

→ 200 no mesmo formato do `GET :id` (o editor recarrega com isso).

- A `ordem` é a posição na lista.
- `titulo`, `texto` e `critica` devem ser enviados. Em rascunho, título e texto podem estar vazios.
- `alerta`, `imagem` e `checklist` podem ser omitidos (viram `null` ou `[]`). Texto vazio em `alerta` vira `null`.
- **`imagem`:** o editor devolve o nome que recebeu (sem upload, senão a imagem seria perdida). Somente `[a-z0-9._-]`, até 255 caracteres, sem `/` nem `..`, e sem começar com ponto. `""` é inválido; sem imagem, enviar `null`.
- **Limites:** até 30 etapas, 15 itens por etapa, título 120, texto 4000, alerta 300, item 200.
- Lista vazia é aceita e apaga todas as etapas.

### `PUT /api/admin/produtos/:id/faq`

```json
{
  "faq": [
    {
      "etapaOrdem": null,
      "pergunta": "",
      "palavrasChave": "",
      "resposta": "",
      "fonte": null
    }
  ]
}
```

→ 200 no mesmo formato do `GET :id`.

- `pergunta`, `palavrasChave` e `resposta` são obrigatórios.
- `etapaOrdem` e `fonte` podem ser omitidos. Texto vazio em `fonte` vira `null`.
- `etapaOrdem` não é conferido contra as etapas existentes.
- O servidor normaliza `palavrasChave` (sem acento, minúsculas, só letras, números e espaço).
- **Limites:** até 30 itens, pergunta 200, resposta 4000, fonte 100.
- Lista vazia é aceita e apaga todo o FAQ.
- Os `id` do FAQ mudam a cada salvamento.

### Regras de gravação

- Título, texto, alerta, perguntas e respostas têm os espaços das pontas removidos (`trim`).
- Campos extras são ignorados.
- **Editar guia publicado:** `PUT .../etapas` e `PUT .../faq` só funcionam com o guia em `RASCUNHO`. Em guia `PUBLICADO`, devolvem 409 `GUIA_PUBLICADO` ("despublique antes de editar").
- **Ordem das verificações:** corpo ou id inválido (400), produto inexistente (404), guia publicado (409).

### `GET /api/admin/produtos/:id/previa`

Exige sessão (401). Funciona com guia em qualquer status.

→ 200 no mesmo formato de `GET /api/guias/:slug`, acrescido de:

```json
{
  "previa": true,
  "statusGuia": "RASCUNHO"
}
```

- O `checklist` vem como `[ { ordem, texto } ]`.
- Produto sem etapas → 200 com `etapas: []`.
- Produto inexistente → 404 `NAO_ENCONTRADO`.
- A resposta usa `Cache-Control: no-store`.
- A prévia é somente leitura: não cria instalação nem registra pergunta no assistente.

### `POST /api/admin/produtos/:id/publicar`

→ 200:

```json
{
  "statusGuia": "PUBLICADO",
  "avisos": []
}
```

Exige pelo menos 1 etapa, título e texto de todas preenchidos e etapa crítica com pelo menos 1 item. Se falhar, devolve 422:

```json
{
  "erro": {
    "codigo": "GUIA_INCOMPLETO",
    "mensagem": "",
    "pendencias": []
  }
}
```

Etapa sem imagem não bloqueia e vai em `avisos`. Responde direto no handler, sem mexer no `erros.middleware.ts`. Publicar um guia já publicado devolve 200.

### `POST /api/admin/produtos/:id/despublicar`

→ 200:

```json
{
  "statusGuia": "RASCUNHO"
}
```

Repetir devolve 200.

### `GET /api/admin/indicadores`

Exige sessão (401). Devolve somente valores agregados, com `Cache-Control: no-store`.

- `cartoes`: `{ produtos, guiasPublicados, instalacoesIniciadas, instalacoesConcluidas, taxaConclusao, perguntas, taxaSemEncaminhamento }`.
- `porProduto`: `[ { produtoId, slug, nome, iniciadas, concluidas, taxaConclusao } ]`.
- `paradasPorEtapa`: `[ { produtoId, slug, nome, etapa, titulo, quantidade } ]`, com as instalações não concluídas agrupadas pela etapa atual. `titulo` pode ser `null`.
- `perguntasPorOrigem`: `{ PADRAO, FAQ, IA, ENCAMINHADA }`, sempre com as 4 chaves.
- `duvidasFrequentes`: até 5, `[ { faqId, pergunta, produtoSlug, produtoNome, quantidade } ]`, com o texto do FAQ (nunca o digitado).
- `tempoMedio`: `[ { produtoId, slug, nome, concluidas, mediaMin, estimadoMin } ]`. `estimadoMin` pode ser `null`.
- As taxas são frações de 0 a 1, com até 4 casas, ou `null` quando o divisor é zero.
- Sem dados: zeros, `null` nas taxas e listas vazias (nunca erro).

---

## Assistente

### `POST /api/assistente/perguntas`

Responde dúvidas sobre a montagem em três camadas:

1. **PADRAO:** quando a pergunta corresponde a uma pergunta sugerida e contém `faqId`, retorna a resposta fixa daquele FAQ.
2. **FAQ:** em texto livre, o servidor compara a pergunta com as palavras-chave do FAQ. Se encontrar correspondência, retorna a resposta fixa.
3. **IA:** sem correspondência no FAQ, usa `criarProvedorIA()` para consultar o manual do produto e gerar uma resposta.

Se nenhuma camada responder, ou se o provedor de IA apresentar erro, a pergunta é registrada como `ENCAMINHADA`. A falha do provedor não gera erro 500.

**Requisição:**

```json
{
  "produtoId": 1,
  "instalacaoId": "uuid-opcional",
  "faqId": 1,
  "pergunta": "Como faço para encaixar o tubo?"
}
```

- `produtoId`: obrigatório; identifica o produto da dúvida.
- `instalacaoId`: opcional; identifica a instalação relacionada.
- `faqId`: opcional; identifica uma pergunta sugerida do FAQ.
- `pergunta`: texto da dúvida, com limite de 300 caracteres.

**Resposta de sucesso:**

```json
{
  "resposta": "Texto da resposta.",
  "origem": "PADRAO"
}
```

| Origem        | Significado                                          |
| ------------- | ---------------------------------------------------- |
| `PADRAO`      | Resposta fixa de pergunta sugerida, por `faqId`      |
| `FAQ`         | Resposta encontrada pelas palavras-chave             |
| `IA`          | Resposta gerada pelo provedor de IA                  |
| `ENCAMINHADA` | Não foi possível responder ou o provedor falhou      |

**Registro das perguntas:** toda pergunta válida é registrada em `perguntas_assistente`, com:

- `produto_id`: produto relacionado.
- `instalacao_id`: instalação relacionada, ou `null`.
- `faq_id`: FAQ utilizado, ou `null` sem correspondência.
- `pergunta`: texto enviado, com até 300 caracteres.
- `resposta`: resposta apresentada ao usuário.
- `origem`: `PADRAO`, `FAQ`, `IA` ou `ENCAMINHADA`.

**Validações:**

- Corpo inválido ou pergunta com mais de 300 caracteres → 400 `DADOS_INVALIDOS`.
- O limitador de requisições já existente na rota deve ser mantido.

**Testes obrigatórios:**

- Pergunta respondida pelas camadas `PADRAO`, `FAQ` e `IA`.
- Falha do provedor de IA resulta em `ENCAMINHADA`.
- Pergunta com 400 caracteres retorna 400 `DADOS_INVALIDOS`.
- Cada pergunta registrada com a origem correspondente.

Respeitar o limite de 10 chamadas por arquivo de teste, considerando o limitador de 10 requisições por minuto.