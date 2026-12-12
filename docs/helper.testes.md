# Helper de Testes (`helper-testes`)

## 1. O que é o helper de testes?

O `helper-testes` é um conjunto de funções auxiliares criado para facilitar a execução dos testes automatizados do projeto Ecocaixas.

Ele fica responsável por **criar, preparar e limpar dados de teste diretamente no banco de dados**, permitindo que os testes verifiquem o comportamento da API sem depender dos dados reais do projeto ou do seed inicial.

Em vez de escrever repetidamente comandos SQL para cadastrar usuários, produtos e outras informações em cada teste, podemos utilizar funções prontas que fazem esse trabalho.

**Em resumo:** o helper funciona como uma ferramenta de apoio aos testes, automatizando a preparação e a limpeza dos dados utilizados durante sua execução.

## 2. Qual é o seu papel no projeto?

No Ecocaixas, o helper tem três responsabilidades principais:

1. **Preparar dados:** criar usuários, produtos, etapas e perguntas frequentes necessários para os testes.
2. **Padronizar os testes:** disponibilizar funções reutilizáveis, evitando duplicação de código.
3. **Limpar o banco de testes:** remover os dados criados durante os testes para evitar interferências entre diferentes execuções.

Isso permite que cada teste tenha um ambiente mais previsível e independente.

## 3. Como funciona na prática?

Imagine que precisamos testar se a API consegue cadastrar e consultar um produto.

Sem o helper, precisaríamos escrever manualmente os comandos SQL para inserir o produto, recuperar seu ID e depois excluir os registros utilizados.

Com o helper, podemos fazer isso de maneira mais simples:

```ts
const produto = await criarProdutoDeTeste();

const [resultado] = await pool.query(
  'SELECT id FROM produtos WHERE id = ?',
  [produto.id],
);

expect(resultado).toHaveLength(1);

await limparDados();
```

Nesse exemplo:

- `criarProdutoDeTeste()` cadastra um produto no banco de testes.
- `produto.id` permite identificar o registro criado.
- `expect()` verifica se o produto realmente foi cadastrado.
- `limparDados()` remove os dados utilizados.

Assim, o teste consegue verificar o comportamento esperado sem precisar implementar manualmente toda a preparação do banco.

## 4. Quais funções fazem parte do helper?

O arquivo será criado em:

`tests/api/helpers/dados.ts`

Ele disponibilizará as seguintes funções:

| Função | Responsabilidade |
|---|---|
| `criarUsuarioDeTeste(email, senha)` | Cria um usuário de teste, armazenando a senha em hash. |
| `criarProdutoDeTeste(opcoes)` | Cria um produto com valores padrão ou personalizados. |
| `criarEtapasDeTeste(produtoId, etapas)` | Cria etapas vinculadas a um produto. |
| `criarFaqDeTeste(...)` | Cria perguntas frequentes para os testes. |
| `limparDados()` | Remove os dados do banco de testes. |

As funções serão desenvolvidas em duas etapas:

**Primeira etapa — versão mínima:**
- `criarUsuarioDeTeste()`
- `criarProdutoDeTeste()`
- `limparDados()`

**Segunda etapa — complementação:**
- `criarEtapasDeTeste()`
- `criarFaqDeTeste()`

Essa divisão permite entregar primeiro uma estrutura funcional e começar a utilizá-la nos testes antes de implementar todas as funcionalidades.

## 5. Por que existe uma proteção contra o banco errado?

Essa é uma das partes mais importantes do helper.

O projeto possui um banco de dados utilizado no desenvolvimento e outro destinado exclusivamente aos testes.

O helper precisa garantir que nenhuma operação de limpeza seja executada acidentalmente no banco de desenvolvimento.

Para isso, existe a função:

```ts
function garantirBancoDeTeste(): void {
  if (env.DB_NAME !== env.DB_NAME_TESTE) {
    throw new Error(
      'Helper de testes recusado: banco incorreto.',
    );
  }
}
```

Ela compara:

- `env.DB_NAME`: nome do banco atualmente conectado.
- `env.DB_NAME_TESTE`: nome esperado do banco de testes.

Se os nomes forem diferentes, a execução é interrompida.

Essa proteção é especialmente importante porque `limparDados()` executa comandos de exclusão no banco.

**Importante:** essa validação não cria um banco de testes automaticamente. Ela apenas impede que o helper execute suas operações quando a configuração não corresponde ao banco de testes esperado.

## 6. Por que a limpeza segue uma ordem específica?

O banco de dados do Ecocaixas utiliza chaves estrangeiras para relacionar diferentes tabelas.

Por exemplo:

- Um produto pode possuir etapas.
- Uma etapa pode possuir itens de checklist.
- Uma instalação pode estar relacionada a um produto.

Esses relacionamentos impedem que determinados registros sejam excluídos enquanto ainda existem outros registros dependentes deles.

Por isso, `limparDados()` exclui os registros na seguinte ordem:

1. `perguntas_assistente`
2. `instalacoes`
3. `faq`
4. `checklist_itens`
5. `etapas`
6. `mapa_pontos`
7. `produtos`
8. `usuarios`

A lógica é simples: **primeiro são removidos os registros dependentes (filhos), depois os registros dos quais eles dependem (pais).**

Isso evita conflitos com as restrições de integridade referencial do MySQL.

## 7. Como o helper se relaciona com os testes da API?

O helper será utilizado pelos arquivos de teste localizados em `tests/api/`.

Um exemplo é o `saude.test.ts`, que também será ajustado nessa atividade.

A ideia é que os testes possam preparar seus próprios dados, executar as requisições e verificar as respostas recebidas.

O helper não substitui os testes. Ele apenas facilita a preparação do ambiente necessário para executá-los.

A relação pode ser entendida assim:

```text
              TESTES AUTOMATIZADOS
                       |
                       v
                 helper-testes
                       |
          +------------+------------+
          |            |            |
          v            v            v
       Criar        Consultar     Limpar
       dados        dados         dados
          |            |            |
          +------------+------------+
                       |
                       v
                BANCO DE TESTES
                       |
                       v
               Verificação dos
               resultados da API
```

## 8. Quais arquivos serão modificados?

A responsabilidade dessa atividade está delimitada aos seguintes arquivos:

| Arquivo | Alteração |
|---|---|
| `tests/api/helpers/dados.ts` | Criar o helper de testes. |
| `tests/api/saude.test.ts` | Ajustar as verificações de respostas da API. |
| `docs/contratos.md` | Criar a documentação centralizada do contrato. |
| `README.md` ou arquivo de referência definido pela equipe | Substituir a seção "Contrato" por um link para a documentação. |

Não faz parte dessa atividade modificar `src/` ou `public/`.

## 9. Como saber se está funcionando?

A validação principal será feita executando:

```bash
npm test
```

Também será necessário verificar se:

- O helper consegue criar um produto.
- O produto criado pode ser consultado no banco.
- A limpeza remove os dados utilizados.
- A proteção impede operações quando o banco ativo não é o banco de testes.
- Os testes existentes continuam funcionando.

## 10. Qual é a importância dessa atividade para o Ecocaixas?

O helper estabelece uma base compartilhada para os testes automatizados do projeto.

Sem ele, cada pessoa poderia criar seus próprios comandos SQL, utilizar dados diferentes e implementar formas distintas de preparar o banco.

Com o helper, a equipe passa a utilizar um padrão único.

Isso facilita:

- A manutenção dos testes.
- A colaboração entre os integrantes.
- A identificação de erros.
- A repetição dos testes sem depender de dados anteriores.
- A segurança durante a execução de operações no banco.

**Em resumo:** o `helper-testes` não é uma funcionalidade que o usuário final verá no Ecocaixas. É uma ferramenta interna de desenvolvimento que ajuda a equipe a verificar se o sistema funciona corretamente, com dados controlados e sem comprometer o banco utilizado no desenvolvimento.