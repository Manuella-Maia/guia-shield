# Dados de desenvolvimento (seed)

Este documento explica como o banco de desenvolvimento recebe os dados de exemplo
e como cada frente deve usá-los. **Todos os valores técnicos são fictícios** e
precisam ser validados com a Ecocaixas antes de qualquer demonstração.

# O que é o seed.ts

"Seed" significa "semente". O db/seed.ts é o script que planta os dados iniciais no banco de desenvolvimento. O schema.sql cria as tabelas, mas elas nascem vazias, e sem dados ninguém consegue testar nada. Por exemplo, não dá para fazer login sem um administrador cadastrado. É o seed que resolve isso, para cada pessoa da equipe ter o mesmo ponto de partida.

# O que ele faz hoje

Cria o administrador, usando o ADMIN_EMAIL e o ADMIN_SENHA do .env. A senha é guardada como hash (nunca como texto puro). Se o e-mail já existir, ele não faz nada e mantém a senha atual.
Copia as imagens de db/seed-imagens/ para uploads/imagens/, sem sobrescrever o que já estiver lá. Por enquanto a pasta está vazia, então ele copia 0.
Recusa rodar em produção e mostra um resumo do que fez no final.

Ele também sabe inserir produtos com o guia completo (mapa, etapas, checklist e FAQ), mas essa lista está vazia de propósito. Os produtos de exemplo vêm do arquivo db/seed-exemplo.sql, que você executa no Workbench antes.

# Resumindo

O schema.sql constrói a casa, o seed-exemplo.sql coloca os móveis de exemplo (produtos e guias), e o seed.ts entrega a chave (o administrador) e as imagens. Os dados são fictícios e servem só para desenvolver e testar. Os produtos reais virão da Ecocaixas.

## Como carregar os dados

Pré-requisito: bancos criados (`db/criar-banco.sql`) e `db/schema.sql` aplicado.

1. No Workbench, dê duplo clique em `ecocaixas` (fica em negrito) e execute
   `db/seed-exemplo.sql` ou copie o codigo. Ele cria os produtos, o mapa, as etapas, o checklist e o FAQ.
2. No terminal, na pasta do projeto: `npm run seed`. Ele cria o administrador
   e copia as imagens de `db/seed-imagens/` para `uploads/imagens/`.

Conferência (no Workbench, com `ecocaixas` selecionado):

```sql
SELECT
  (SELECT COUNT(*) FROM produtos) AS produtos,
  (SELECT COUNT(*) FROM mapa_pontos) AS mapa_pontos,
  (SELECT COUNT(*) FROM etapas) AS etapas,
  (SELECT COUNT(*) FROM checklist_itens) AS checklist,
  (SELECT COUNT(*) FROM faq) AS faq,
  (SELECT COUNT(*) FROM usuarios) AS usuarios;
```

Esperado: `3, 9, 6, 15, 4, 1`.

## Regras importantes

- **O `seed-exemplo.sql` só roda em banco vazio.** Rodar duas vezes dá erro de chave
  duplicada. Para refazer: recrie o banco, reaplique o `schema.sql` e rode o SQL de novo.
- **O `npm run seed` pode ser repetido.** Ele cria o administrador só se o e-mail não
  existir e nunca troca a senha de um administrador existente. Se mudar `ADMIN_SENHA`
  no `.env` depois da primeira vez, apague o usuário
  (`DELETE FROM usuarios WHERE email = '...';`) e rode o seed de novo.
- **O `npm run seed` se recusa a rodar com `NODE_ENV=production`.**
- **O `seed.ts` não cria produtos hoje.** A lista `PRODUTOS` dentro dele está vazia
  de propósito; os produtos vêm do `seed-exemplo.sql`.
- **Produtos entram só pelo seed.** A Central Administrativa não cria nem exclui
  produtos; ela cria e gerencia o **guia** de um produto que já existe.
- **O banco de teste (`ecocaixas_test`) fica sem dados.** Cada teste de API cria os
  próprios dados e limpa depois. Nenhum teste pode depender do seed.

## Login do administrador

E-mail e senha vêm do `.env` (`ADMIN_EMAIL` e `ADMIN_SENHA`). O `.env` nunca vai para o Git.

## Produtos de exemplo

| Slug | Sistema | Carga | Guia | Para que serve no desenvolvimento |
|---|---|---|---|---|
| `caixa-sifonada-40` | GORDURA | PEDESTRE | PUBLICADO, completo (6 etapas, 3 críticas, checklist, FAQ, mapa) | Frente B abre `/guia/caixa-sifonada-40`. A etapa 6 não tem imagem de propósito (testa o aviso). O peso é 60 kg, igual ao `PESO_LIMITE_KG` |
| `caixa-passagem-40` | ESGOTO | PEDESTRE | RASCUNHO, sem etapas, com mapa | Frente C monta o guia de um produto novo |
| `caixa-passagem-60-reforcada` | ESGOTO | VEICULAR | RASCUNHO, sem mapa, peça pesada (120 kg) | Testa "mapa indisponível" e o alerta de peça pesada |

Só os guias com `status_guia = 'PUBLICADO'` aparecem na parte pública.

## Formato dos dados guardados como texto JSON (a confirmar)

O exemplo já usa estes formatos. Se a equipe decidir outro, atualize o SQL e este documento.

- `produtos.pecas` e `produtos.ferramentas`: lista de textos.
  `["Caixa sifonada 40x40x40 cm", "Sifão"]`
- `instalacoes.etapas_confirmadas`: usa a **ordem** da etapa, não o id. A frente B
  grava `'[]'` ao criar a instalação.

Leia sempre com `try/catch`, para um JSON malformado não derrubar a requisição:

```ts
function lerLista(texto: string | null): string[] {
  if (!texto) return [];
  try {
    const dados = JSON.parse(texto);
    return Array.isArray(dados) ? dados.map(String) : [];
  } catch {
    return [];
  }
}
```

## Mapa de conexões

- `x` e `y` são porcentagens (0 a 100) da largura e da altura da imagem do mapa.
  O MySQL devolve `DECIMAL` como texto: converta com `Number()`.
- O campo `medida` pode conter o marcador `{tubo}`, que o front da frente A troca
  pelo diâmetro (DN) que o comprador informou no filtro. **(a confirmar)** o que mostrar
  quando não houver DN informado.

## Imagens (pendente)

- Os campos `imagem`, `imagem_mapa` e `etapas.imagem` guardam **só o nome do arquivo**
  (por exemplo, `caixa-sifonada-40.webp`). O front monta o endereço
  `/uploads/imagens/<nome>`. **(a confirmar)**
- **Ainda não temos as imagens.** A pasta `db/seed-imagens/` está vazia e o
  `npm run seed` informa "imagens copiadas: 0". Enquanto isso, as telas precisam
  tolerar imagem ausente (texto alternativo ou espaço reservado), sem quebrar.
- Quando as imagens existirem, coloque-as em `db/seed-imagens/` com **os nomes exatos**
  usados no SQL e rode `npm run seed`. O seed copia só o que ainda não existe em
  `uploads/imagens/` e nunca sobrescreve.
- Nomes usados no SQL: `caixa-sifonada-40.webp`, `caixa-sifonada-40-mapa.webp`,
  `caixa-passagem-40.webp`, `caixa-passagem-40-mapa.webp`,
  `caixa-passagem-60-reforcada.webp` e `sifonada-etapa-1.webp` a `sifonada-etapa-5.webp`.

## Manual em PDF (pendente)

- O produto `caixa-sifonada-40` aponta para `manual-caixa-sifonada-40.pdf`, mas o arquivo
  **não existe** e o seed não o copia. A lógica completa do manual entra só no final do projeto.
- Enquanto isso, o `manual_texto` do produto já vem preenchido, e a frente C pode
  desenvolver e testar a leitura do manual a partir dele.
- `uploads/manuais/` nunca é servida pelo servidor. Ninguém deve criar rota que a exponha.

## Como ler os dados no código

- Produto: use `src/repositories/produto.repository.ts` (`buscarPorId`, `buscarPorSlug`,
  `listar`). Ele devolve campos em camelCase e já converte `peso_kg` para número.
  O `manual_texto` não vem nele (é pesado); a frente C lê com função própria.
- Mapa, etapas, checklist, FAQ, instalações e perguntas: cada frente cria as
  consultas no repositório da própria frente, com SQL parametrizado (`?`).
- `produto.repository.ts` é arquivo compartilhado: acrescentar funções nele só com
  aviso à equipe.

## Recomeçar do zero

1. No Workbench: `DROP DATABASE ecocaixas;` e depois `CREATE DATABASE ecocaixas
   CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
2. Dê a permissão de novo ao usuário `ecocaixas_app` (ou rode o `db/criar-banco.sql`
   inteiro, que cria os bancos se faltarem e reaplica as permissões).
3. Com `ecocaixas` selecionado, execute `db/schema.sql` e depois `db/seed-exemplo.sql`.
4. `npm run seed`.