## Contrato

Fonte única dos formatos.

**Erros:** 
```json
{
  "erro": {
    "codigo": "...",
    "mensagem": "...",
    "campos": "..."
  }
}
```

Códigos: `DADOS_INVALIDOS` 400, `NAO_AUTENTICADO` 401, `CREDENCIAIS_INVALIDAS` 401, `NAO_ENCONTRADO` 404, `ETAPA_FORA_DE_ORDEM` 409, `ETAPAS_PENDENTES` 409, `GUIA_PUBLICADO` 409, `CHECKLIST_INCOMPLETO` 422, `GUIA_INCOMPLETO` 422.

**Formatos de dados**
- `pecas` e `ferramentas`: lista de textos (`["Sifão", "Tampa"]`).
- `etapas_confirmadas`: lista das **ordens** das etapas confirmadas (`[1, 2]`). Inicia em `[]`.
- Imagem: só o nome do arquivo.
- Peso alto: `pesoKg > PESO_LIMITE_KG` (calculado no servidor).

**`POST /api/recomendacoes`**

```json
{
  "modo": "leigo",
  "instalar": "GORDURA",
  "local": "PEDESTRE",
  "canos": 1,
  "dn": 100
}
```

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

- Leigo: `instalar` é o `sistema`; `local` é `carga` (calçada, jardim ou área sem carro = `PEDESTRE`; garagem ou rua = `VEICULAR`); `canos` vai de 1 a 4; `dn` é 50, 75, 100 ou 150, ou `null` para "não sei" (não filtra por DN).
- Técnico: todos os campos opcionais, menos `sistema`. `observacoes` é só informativa e não filtra.
- **Filtro:** `sistema` igual; `carga` igual (se informada); `entradasMax >= canos` (se informado); `dnMin <= dn <= dnMax` (se informado); `categoria` igual (se informada); `norma` contém o texto, sem diferenciar maiúsculas (a norma do seed tem o sufixo "(exemplo)").
- **Desempate:** o primeiro por ordem alfabética do nome.
- **Sem `sistema` ou sem nenhum produto que atenda:** recomendação geral (`geral: true`, `produto: null`, com `aviso`).
- Corpo inválido → 400 `DADOS_INVALIDOS`.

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

**`GET /api/produtos`:** lista com `slug, nome, categoria, sistema, carga, dnMin, dnMax, entradasMax, medidaInterna, pesoKg, norma, imagem, guiaPublicado`.

**`GET /api/produtos/:slug/mapa?dn=100`**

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

O **servidor** troca `{tubo}` por `Ø 100 mm` (ou `conforme o tubo`, sem `dn`). Lista vazia se não há mapa; 404 se o slug não existe.

**`GET /api/guias/:slug`** (só `PUBLICADO`; senão 404)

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

**Instalação**

- `POST /api/instalacoes` com `{ "slug" }` → 201:

```json
{
  "id": "",
  "etapaAtual": 1,
  "etapasConfirmadas": []
}
```

Slug inexistente ou guia não publicado → 404 `NAO_ENCONTRADO`.

- `GET /api/instalacoes/:id`:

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

- `POST /api/instalacoes/:id/etapas/:ordem/confirmar` com `{ "itens": [1, 2] }` (ordens dos itens marcados) → 200:

```json
{
  "id": "",
  "etapaAtual": 1,
  "etapasConfirmadas": []
}
```

Casos:
  - pular etapa (a anterior não está confirmada) → 409 `ETAPA_FORA_DE_ORDEM`;
  - etapa crítica com item faltando → 422 `CHECKLIST_INCOMPLETO`;
  - confirmar de novo uma etapa já confirmada → 200, só devolve o estado;
  - `ordem` que não é número positivo, ou `itens` inválido → 400 `DADOS_INVALIDOS`;
  - instalação ou etapa inexistente, ou guia despublicado → 404 `NAO_ENCONTRADO`.

- `POST /api/instalacoes/:id/concluir` → 200:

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

- **Guia despublicado no meio de uma instalação:** `GET /api/instalacoes/:id` continua respondendo, mas `confirmar` e `concluir` devolvem 404 `NAO_ENCONTRADO`, igual ao guia público.
- **Instalação já concluída:** `GET` devolve `concluida: true` e a tela mostra a conclusão, com o resumo montado a partir das etapas de `GET /api/guias/:slug`.

**Admin**

- `POST /api/admin/login` com `{ email, senha }` → 200:

```json
{
  "usuario": {
    "id": "",
    "nome": "",
    "email": ""
  }
}
```

Corpo inválido → 400; 401 `CREDENCIAIS_INVALIDAS`, igual para e-mail ou senha errados. Para saber se há sessão, o front chama `GET /api/admin/produtos` (401 = ir para o login). Não há endpoint novo.

- Em toda rota abaixo: id de produto inválido → 400 `DADOS_INVALIDOS`; inexistente → 404 `NAO_ENCONTRADO`.
- `GET /api/admin/produtos` → lista com `id, slug, nome, categoria, sistema, carga, statusGuia`.
- `GET /api/admin/produtos/:id` →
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
    "checklist": [
      "texto"
    ]
  }
]
```

Aqui o checklist vem como **lista de textos**, igual ao `PUT`, para o editor devolver sem converter. No guia público ele continua `[ { ordem, texto } ]`.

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

- `PUT /api/admin/produtos/:id/etapas` com:

```json
{
  "etapas": [
    {
      "titulo": "",
      "texto": "",
      "alerta": null,
      "critica": false,
      "imagem": null,
      "checklist": [
        "texto"
      ]
    }
  ]
}
```

→ 200 no mesmo formato do `GET :id` (o editor recarrega com isso). A `ordem` é a posição na lista. **`imagem`: o editor devolve o nome que recebeu** (sem upload, senão a imagem seria perdida). Limites: até 30 etapas, 15 itens por etapa, título 120, texto 4000, alerta 300, item 200. Em rascunho aceita título e texto vazios.

- `PUT /api/admin/produtos/:id/faq` com:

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

→ 200 no mesmo formato do `GET :id`. O servidor normaliza `palavrasChave` (sem acento, minúsculas, só letras, números e espaço). Até 30 itens.

- **Editar guia publicado:** `PUT .../etapas` e `PUT .../faq` só funcionam com o guia em `RASCUNHO`. Em guia `PUBLICADO` devolvem 409 `GUIA_PUBLICADO` ("despublique antes de editar"). Ordem das verificações: corpo ou id inválido (400), produto inexistente (404), guia publicado (409).

- `POST .../publicar` → 200:

```json
{
  "statusGuia": "PUBLICADO",
  "avisos": []
}
```

Exige pelo menos 1 etapa, título e texto de todas preenchidos e etapa crítica com pelo menos 1 item. Falhou: 422:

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

- `POST .../despublicar` → 200:

```json
{
  "statusGuia": "RASCUNHO"
}
```

Repetir devolve 200.

---