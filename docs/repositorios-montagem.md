# Repositórios de Montagem: Instalação e Perguntas

## 1. Por que esses três arquivos existem?

Antes de entender os arquivos, imagine um escritório que possui várias gavetas com documentos. Cada funcionário pode solicitar informações, mas somente o arquivista tem autorização para abrir as gavetas, consultar e guardar documentos.

No Ecocaixas, o **repositório (repository)** funciona como esse arquivista: é a camada responsável por conversar diretamente com o banco de dados e executar os comandos SQL. Os serviços solicitam operações ao repositório, sem precisar escrever SQL.

### `instalacao.repository.ts`

Uma instalação representa o acompanhamento de um guia de montagem por um instalador.

Imagine uma pessoa que começou a montar uma caixa e confirmou algumas etapas, mas ainda não terminou. O sistema precisa guardar esse progresso para saber quais etapas já foram confirmadas.

Por isso, o repositório oferece operações para:

- `criar`: iniciar um registro de instalação associado a um produto.
- `buscarPorId`: localizar uma instalação.
- `salvarProgresso`: guardar a etapa atual e as etapas confirmadas.
- `concluir`: registrar a conclusão da instalação.

As etapas confirmadas são armazenadas porque o sistema precisa saber quais partes da montagem já foram realizadas, sem depender de o usuário lembrar ou informar tudo novamente.

### `pergunta.repository.ts`

Esse arquivo registra as perguntas enviadas ao assistente virtual.

Imagine uma caixa de sugestões: cada pergunta enviada é registrada para manter um histórico das interações.

O repositório disponibiliza a função `registrar`, responsável por inserir a pergunta no banco. A validação do limite de caracteres fica a cargo do serviço, não do repositório.

### `repositorio-montagem.test.ts`

Esse arquivo contém os testes automatizados do repositório.

Testes automatizados são verificações executadas pelo computador para conferir se as funções estão funcionando como esperado.

Por exemplo:

- Criar uma instalação e verificar se ela foi registrada.
- Salvar o progresso e conferir os dados.
- Concluir uma instalação e verificar a data.
- Simular um JSON malformado e conferir se a leitura retorna uma lista vazia.

Assim, conseguimos identificar problemas na comunicação com o banco antes de depender dessas operações nas rotas da API.

## 2. Como o back-end utiliza os repositórios?

O back-end não precisa conhecer os comandos SQL. Ele importa as funções e utiliza os resultados.

### 2.1. Importação

```typescript
import * as instalacoes from '../repositories/instalacao.repository';
```

O `* as instalacoes` importa as funções do arquivo agrupadas em um objeto chamado `instalacoes`.

Exemplo:

```typescript
const registro = await instalacoes.criar(produtoId);

const instalacao = await instalacoes.buscarPorId(id);

await instalacoes.salvarProgresso(
  id,
  etapaAtual,
  etapasConfirmadas
);

await instalacoes.concluir(id);
```

O tipo de retorno utilizado pelo repositório é `InstalacaoRegistro`. Ele representa os dados da instalação e já entrega `etapasConfirmadas` como `number[]`, ou seja, uma lista de números, pronta para ser utilizada pelo back-end.

### 2.2. Produto inexistente ao criar

A criação depende de um produto existente no banco. Isso acontece porque existe uma **chave estrangeira**, uma regra do banco que impede um registro de apontar para um produto inexistente.

O serviço deve verificar se o produto existe antes de chamar `criar`.

### 2.3. Verificação do ID antes de atualizar

As funções `salvarProgresso` e `concluir` não avisam se o ID informado não existe.

Por isso, o serviço deve consultar primeiro:

```typescript
const instalacao = await instalacoes.buscarPorId(id);

if (!instalacao) {
  // Retornar erro HTTP 404
}
```

O código HTTP `404` significa que o recurso solicitado não foi encontrado.

Somente depois dessa verificação o serviço deve executar a atualização.

### 2.4. Conclusão repetida

A função `concluir` pode ser chamada mais de uma vez. Entretanto, a data da primeira conclusão deve ser mantida.

Isso evita que uma nova chamada altere a data original em que a instalação foi finalizada.

### 2.5. Registro de perguntas

A função `registrar` não corta o texto automaticamente.

O serviço precisa validar o limite de 300 caracteres antes de chamar o repositório. Se um texto maior chegar ao banco, a própria restrição da coluna poderá rejeitar a operação.

## 3. Decisões técnicas e seus motivos

### 3.1. Normalização das etapas confirmadas

A lista `etapasConfirmadas` é normalizada tanto na leitura quanto na gravação.

Normalizar significa organizar os dados para garantir um formato consistente:

- Sem números repetidos.
- Em ordem crescente.
- Somente inteiros positivos.

Exemplo:

```typescript
// Entrada
[3, 1, 2, 2, 0, -1]

// Resultado esperado
[1, 2, 3]
```

Isso impede que o back-end receba informações duplicadas, inválidas ou desorganizadas.

Na leitura, se o JSON armazenado estiver malformado, o repositório retorna `[]` (lista vazia). Essa decisão evita que um dado corrompido interrompa a conversão da instalação.

### 3.2. Diferença entre `Instalacao` e `InstalacaoRegistro`

O projeto já possui o tipo `Instalacao` em `instalacao.model.ts`, mas ele define `etapasConfirmadas` como `string`.

Nesta branch, esse model não foi alterado porque estava fora do escopo da tarefa.

O repositório utiliza `InstalacaoRegistro`, que representa os dados já preparados para o back-end, com `etapasConfirmadas: number[]`.

Portanto, por enquanto:

- O back-end deve utilizar `InstalacaoRegistro`.
- O tipo `Instalacao` do model permanece sem uso nessa parte.

### 3.3. `insertId` nos testes

No teste do FAQ, o `insertId` é obtido com um *cast* (conversão de tipo informada ao TypeScript).

Caso o `build` apresente um erro de tipagem, uma alternativa é utilizar `ResultSetHeader`:

```typescript
const [faq] = await pool.query<ResultSetHeader>(
  'INSERT INTO faq (...) VALUES (...)',
  [...]
);

const id = faq.insertId;
```

`ResultSetHeader` é o tipo que representa informações retornadas por operações de escrita no MySQL, como o identificador gerado em um `INSERT`.

Essa alternativa permite que o TypeScript reconheça corretamente o tipo de `insertId`.

## 4. O que o back-end precisa lembrar?

1. O repositório é a única camada responsável por escrever SQL.
2. Utilize `InstalacaoRegistro`, que já entrega `etapasConfirmadas` como `number[]`.
3. Verifique se o produto existe antes de criar uma instalação.
4. Utilize `buscarPorId` antes de salvar progresso ou concluir, retornando 404 quando necessário.
5. Valide as perguntas com até 300 caracteres no serviço antes de chamar `registrar`.

## 5. Perguntas para conferir o entendimento

1. Por que o serviço não deve escrever SQL diretamente?
2. Por que precisamos chamar `buscarPorId` antes de salvar o progresso?
3. O que acontece quando o JSON das etapas confirmadas está malformado?

---

**Conclusão:** os repositórios de montagem centralizam o acesso ao banco de dados para as funcionalidades de instalação e registro de perguntas. Dessa forma, os serviços conseguem trabalhar com funções prontas e dados organizados, sem precisar conhecer os detalhes das consultas SQL.