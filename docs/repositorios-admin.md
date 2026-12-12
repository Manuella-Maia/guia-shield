# Repositórios Administrativos: Usuários, Produtos, Etapas e FAQ

## 1. Entendendo a implementação anterior

Na implementação `feature/db-repositorios-montagem`, foram criados repositórios responsáveis pelo acesso ao banco de dados das funcionalidades de montagem.

Um **repositório (repository)** é uma camada responsável por executar consultas SQL e organizar a comunicação com o banco de dados.

Imagine um escritório: os funcionários solicitam documentos, mas somente o arquivista pode acessar as gavetas e manipular os registros. No projeto, os serviços fazem as solicitações e os repositórios executam as operações no banco.

A implementação anterior criou:

- `instalacao.repository.ts`: controla os registros de instalação, incluindo progresso e conclusão.
- `pergunta.repository.ts`: registra perguntas enviadas ao assistente virtual.
- `repositorio-montagem.test.ts`: verifica se as operações funcionam corretamente.

O back-end utiliza essas funções sem escrever SQL diretamente.

Entre as decisões importantes estão a normalização das etapas confirmadas, o tratamento de JSON malformado e a separação entre as responsabilidades dos serviços e dos repositórios.

Essa estrutura será utilizada como referência para a próxima implementação.

---

## 2. O que é a branch `feature/db-repositorios-admin`?

Essa branch tem como objetivo implementar os repositórios necessários para as funcionalidades administrativas da Central.

Enquanto os repositórios de montagem atendem ao acompanhamento das instalações e às perguntas dos usuários, os novos repositórios permitirão consultar usuários e administrar o conteúdo dos guias.

A implementação contempla quatro arquivos de repositório e um arquivo de testes:

- `usuario.repository.ts`
- `produto.repository.ts`
- `etapa.repository.ts`
- `faq.repository.ts`
- `repositorio-admin.test.ts`

**Importante:** essa branch não deve modificar o `schema.sql`, as rotas ou os serviços. O trabalho está concentrado na camada de repositórios e nos respectivos testes.

## 3. Entendendo cada repositório

### 3.1. `usuario.repository.ts`

Responsável por localizar usuários no banco de dados.

Serão implementadas duas funções:

**`buscarPorEmail(email)`**

Localiza um usuário pelo endereço de e-mail e também retorna seu `senhaHash`.

O `senhaHash` é o resultado de um processo de proteção da senha, armazenado no banco em vez da senha original.

Essa função será utilizada exclusivamente pelo serviço de login, que precisa comparar a senha informada com o hash armazenado.

**`buscarPorId(id)`**

Localiza um usuário pelo identificador, mas não retorna o `senhaHash`.

Essa decisão aumenta a segurança: somente quem realmente precisa consultar o hash recebe esse dado.

### 3.2. `produto.repository.ts`

Será acrescentada somente uma função:

**`atualizarStatusGuia(id, status)`**

Sua responsabilidade é atualizar o status do guia de montagem de um produto.

É importante entender que essa função não altera os dados técnicos do produto nem seu slug.

O slug é o identificador textual utilizado na URL do guia. Alterá-lo poderia invalidar QR Codes já impressos.

Portanto, essa implementação permite atualizar o status do guia, sem disponibilizar operações para modificar o slug ou os dados técnicos.

**Atenção à equipe:** esse arquivo já existe e será compartilhado com outras funcionalidades. A alteração deve ser feita somente no final do arquivo, preservando as funções existentes. É necessário avisar a equipe sobre essa modificação.

### 3.3. `etapa.repository.ts`

Será acrescentada a função:

**`substituirEtapas(produtoId, etapas)`**

Sua finalidade é substituir todas as etapas de montagem de um produto pelas etapas recebidas.

Imagine uma lista de tarefas: em vez de editar cada item individualmente, o sistema apaga a lista anterior e cadastra uma nova.

O processo acontece dentro de uma **transação**.

Uma transação é um conjunto de operações que deve ser concluído integralmente. Se alguma operação falhar, o banco desfaz as alterações realizadas naquele conjunto. Esse processo é chamado de *rollback*.

O funcionamento será:

1. Iniciar a transação.
2. Apagar as etapas anteriores do produto.
3. Reinscrever as novas etapas.
4. Definir `ordem` conforme a posição de cada etapa, começando em 1.
5. Confirmar a transação.

O checklist associado às etapas é removido em cascata, conforme a configuração do banco de dados.

Isso significa que, ao excluir uma etapa, seus registros dependentes de checklist também são excluídos automaticamente.

**Exemplo de ordenação:**

```typescript
const etapas = [
  { titulo: 'Preparar os materiais' },
  { titulo: 'Montar a estrutura' },
  { titulo: 'Finalizar a instalação' }
];
```

As ordens armazenadas serão:

```text
Preparar os materiais     → ordem 1
Montar a estrutura        → ordem 2
Finalizar a instalação    → ordem 3
```

A lista vazia também é permitida: `substituirEtapas(produtoId, [])` remove todas as etapas. Cabe ao serviço decidir se essa operação é permitida naquele contexto.

### 3.4. `faq.repository.ts`

Será acrescentada a função:

**`substituirFaq(produtoId, faq)`**

Ela funciona de maneira semelhante à substituição das etapas, mas trabalha com as perguntas frequentes de um produto.

O processo também utiliza uma transação:

1. Iniciar a transação.
2. Apagar os registros anteriores de FAQ do produto.
3. Inserir os novos registros.
4. Confirmar a transação.

Se ocorrer um erro durante a inserção, o rollback desfaz as alterações, preservando os registros anteriores.

---

## 4. Por que utilizar transações?

Imagine que um produto possui cinco etapas cadastradas e o administrador deseja substituí-las por outras cinco.

O sistema apaga as antigas, mas ocorre um erro durante a inserção da terceira nova etapa.

Sem uma transação, o banco poderia ficar com apenas duas etapas novas, enquanto as antigas já teriam sido apagadas.

Isso deixaria o guia incompleto.

Com uma transação, o banco desfaz todas as operações realizadas desde o início do processo.

Assim, o sistema mantém o conteúdo anterior ou salva integralmente o novo conteúdo.

Essa proteção é especialmente importante para `substituirEtapas` e `substituirFaq`.

## 5. Como o back-end deverá utilizar os repositórios?

O back-end importa as funções e utiliza seus resultados, sem precisar escrever SQL.

### 5.1. Importação de usuários

```typescript
import * as usuarios from '../repositories/usuario.repository';
```

Exemplo de utilização:

```typescript
const usuario = await usuarios.buscarPorEmail(email);
```

Essa consulta deve ser utilizada exclusivamente pelo serviço de login, pois retorna o `senhaHash`.

Para localizar um usuário sem precisar do hash:

```typescript
const usuario = await usuarios.buscarPorId(id);
```

### 5.2. Atualização do status do guia

```typescript
import * as produtos from '../repositories/produto.repository';

await produtos.atualizarStatusGuia(id, status);
```

Essa é a única função de escrita em produtos disponibilizada por essa implementação.

### 5.3. Substituição das etapas

```typescript
import * as etapas from '../repositories/etapa.repository';

await etapas.substituirEtapas(produtoId, novaLista);
```

Atenção: essa operação substitui a lista inteira. As etapas que não estiverem na nova lista serão removidas.

### 5.4. Substituição do FAQ

```typescript
import * as faq from '../repositories/faq.repository';

await faq.substituirFaq(produtoId, novasPerguntas);
```

Assim como nas etapas, os registros anteriores serão substituídos integralmente.

## 6. Responsabilidades do serviço e do repositório

Nem todas as regras de negócio devem ficar dentro do repositório.

O repositório executa as operações no banco, enquanto o serviço verifica se a operação pode acontecer.

### 6.1. Verificar se o produto existe

As funções `substituirEtapas`, `substituirFaq` e `atualizarStatusGuia` não verificam se o produto existe.

Além disso, `atualizarStatusGuia` não informa se o ID utilizado não corresponde a nenhum produto.

Por isso, o serviço deve chamar:

```typescript
const produto = await produtos.buscarPorId(id);

if (!produto) {
  // Retornar HTTP 404
}
```

Somente depois dessa verificação deve executar a operação solicitada.

### 6.2. Impedir edição de guias publicados

A regra que impede alterações em guias publicados pertence ao serviço, não ao repositório.

Antes de substituir etapas ou FAQ, o serviço deve verificar o `statusGuia`.

Se o guia já estiver publicado, deve retornar:

```text
HTTP 409
GUIA_PUBLICADO
```

O código HTTP `409` representa um conflito com o estado atual do recurso.

### 6.3. Validar limites com Zod

O Zod é uma biblioteca utilizada para validar dados recebidos pela aplicação.

Os limites definidos devem ser verificados no serviço:

- Até 30 etapas.
- Até 15 itens de checklist.
- Limites de caracteres dos textos.

O banco possui uma limitação de `ordem` de até 255, mas isso não substitui as validações do serviço.

---

## 7. Decisões técnicas importantes

### 7.1. Segurança do hash do usuário

`buscarPorId` não retorna o hash da senha.

Isso evita disponibilizar uma informação sensível em consultas que não precisam dela.

Somente `buscarPorEmail`, utilizada pelo login, retorna esse campo.

### 7.2. Os IDs das etapas e do FAQ serão alterados

Como a estratégia é apagar e inserir novamente, os registros recriados recebem novos identificadores.

Isso exige atenção a relacionamentos existentes.

**Instalações em andamento:** não são afetadas por essa substituição, pois armazenam a ordem das etapas, e não o ID de cada etapa.

**Perguntas do assistente relacionadas ao FAQ:** continuam no histórico, mas o vínculo com o FAQ passa a ficar vazio (`faq_id`), conforme o comportamento de exclusão configurado no banco.

Essa questão poderá exigir uma avaliação futura no RF22, relacionado ao painel de dúvidas frequentes, que está fora do escopo desta branch.

### 7.3. Lista vazia

A substituição com uma lista vazia é permitida pelo repositório.

Isso significa que todas as etapas ou todos os registros de FAQ poderão ser removidos.

O serviço deve decidir se permite essa operação.

### 7.4. Preservar os arquivos existentes

Nos arquivos `etapa.repository.ts` e `faq.repository.ts`, as novas funções devem ser acrescentadas ao final.

As alterações no início desses arquivos devem ficar restritas às importações necessárias, como `emTransacao` e, no repositório de etapas, `ResultSetHeader`.

Isso reduz o risco de interferir nas funções que já existem e são utilizadas por outras partes do projeto.

---

## 8. Testes automatizados

Será criado o arquivo `repositorio-admin.test.ts`.

Os testes devem verificar:

- Substituição das etapas e do checklist.
- Rollback quando ocorre uma falha durante a substituição.
- Substituição do FAQ.
- Atualização do status do guia.

O teste de rollback deve provocar uma falha real no banco, por exemplo, tentando inserir `NULL` em uma coluna `NOT NULL`.

Essa restrição faz o MySQL rejeitar a operação, permitindo verificar se a transação realmente desfaz as alterações anteriores.

O resultado esperado é que, mesmo após a falha, os registros antigos continuem preservados.

Ao final, são esperados cinco arquivos de teste passando: os quatro conjuntos anteriores e o novo arquivo administrativo, totalizando seis novos testes.

---

## 9. O que o back-end precisa lembrar?

1. Somente o serviço de login deve utilizar `buscarPorEmail`, pois essa função retorna `senhaHash`.
2. `atualizarStatusGuia` é a única função de escrita em produtos; não existe alteração de slug ou dados técnicos.
3. `substituirEtapas` e `substituirFaq` substituem as listas inteiras, e a ordem das etapas começa em 1.
4. O serviço deve verificar a existência do produto e impedir a edição de guias publicados, retornando 404 ou 409 quando necessário.
5. As validações de quantidade e texto devem ser feitas com Zod no serviço.

## 10. Perguntas para conferir o entendimento

1. Por que `buscarPorId` não retorna o hash da senha?
2. O que acontece com as etapas antigas quando `substituirEtapas` é executada?
3. Por que precisamos de uma transação ao substituir etapas e FAQ?
4. Qual camada deve impedir a edição de um guia publicado?
5. Por que não devemos permitir a alteração do slug nessa implementação?

---

**Conclusão:** a branch `feature/db-repositorios-admin` amplia a camada de repositórios do Ecocaixas MVP, permitindo que o back-end consulte usuários, atualize o status dos guias e substitua etapas e perguntas frequentes com segurança. O uso de transações protege os dados contra falhas durante as substituições, enquanto os serviços continuam responsáveis pelas validações e regras de negócio.