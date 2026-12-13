# Schemas e validação de dados com Zod

## 1. O que é a pasta `schemas/`?

A pasta `schemas/` é responsável por centralizar os schemas de validação da aplicação.

Um schema é uma definição das regras que os dados precisam cumprir para serem considerados válidos. Essas regras podem verificar:

- Quais campos são obrigatórios.
- Quais tipos de dados são aceitos (`string`, `number`, `boolean`, etc.).
- Se um número precisa ser positivo ou inteiro.
- Se um texto precisa respeitar determinado formato.
- Se um campo aceita apenas valores previamente definidos.
- Se um objeto contém todos os campos esperados.

No Ecocaixas, utilizamos a biblioteca **Zod** para definir essas regras e validar os dados em tempo de execução.

A ideia é manter as regras de validação separadas dos arquivos de rotas (`routes/`), evitando que os routers fiquem grandes e concentrando as definições em arquivos que podem ser reutilizados.

## 2. Diferença entre `models/` e `schemas/`

Embora trabalhem com a estrutura dos dados, essas pastas possuem responsabilidades diferentes.

| Pasta | Responsabilidade |
|---|---|
| `models/` | Define interfaces e tipos TypeScript utilizados pela aplicação. |
| `schemas/` | Define regras para validar dados recebidos em tempo de execução. |

Por exemplo, no model `Instalacao`, temos:

```ts
export interface Instalacao {
  id: string;
  produtoId: number;
  etapaAtual: number;
  etapasConfirmadas: string;
  iniciadaEm: Date;
  atualizadaEm: Date;
  concluidaEm: Date | null;
}
```

Essa interface informa ao TypeScript qual é a estrutura esperada de uma instalação.

Entretanto, ela não verifica automaticamente se os dados recebidos de uma requisição HTTP realmente respeitam essa estrutura.

Para isso, utilizamos o Zod.

**Importante:** um model representa os dados utilizados pela aplicação, enquanto um schema pode representar especificamente os dados necessários para uma operação, como criação ou atualização de um registro.

Por isso, nem todos os campos de um model precisam estar presentes em um schema de entrada.

## 3. Organização dos arquivos

A estrutura proposta para o Ecocaixas é:

```text
src/
├── config/
│   └── env.ts
├── models/
│   ├── instalacao.model.ts
│   ├── produto.model.ts
│   └── usuario.model.ts
├── schemas/
│   ├── instalacao.schema.ts
│   ├── produto.schema.ts
│   ├── recomendacao.schema.ts
│   └── usuario.schema.ts
├── middlewares/
│   ├── validacao.middleware.ts
│   ├── autenticacao.middleware.ts
│   └── erros.middleware.ts
├── routes/
│   ├── escolha.routes.ts
│   ├── montagem.routes.ts
│   ├── assistente.routes.ts
│   ├── auth.routes.ts
│   └── admin.routes.ts
├── services/
└── repositories/
```

### Responsabilidade de cada arquivo

- `schemas/`: concentra os schemas Zod, separados conforme a funcionalidade ou entidade.
- `middlewares/validacao.middleware.ts`: executa a validação dos dados utilizando o schema recebido.
- `routes/`: define as rotas e informa qual validação deve ser executada antes de chamar o serviço.
- `services/`: executa as regras de negócio.
- `repositories/`: realiza o acesso e a persistência dos dados no banco.

O arquivo `config/env.ts` também pode utilizar Zod, mas possui outra finalidade: validar as variáveis de ambiente da aplicação, como configurações do banco de dados e outras informações do `.env`.

## 4. Como criar um schema?

Considere a rota de recomendações do Guia de Escolha:

```http
POST /api/recomendacoes
```

O frontend envia os dados preenchidos pelo usuário para solicitar uma recomendação.

Podemos criar um arquivo específico para validar esse corpo da requisição.

Arquivo: `src/schemas/recomendacao.schema.ts`

Exemplo ilustrativo:

```ts
import { z } from 'zod';

export const recomendacaoSchema = z.object({
  modo: z.enum(['leigo', 'tecnico']),
  grossura: z.union([
    z.number().positive(),
    z.literal('nao_sei'),
  ]),
});

export type RecomendacaoInput = z.infer<
  typeof recomendacaoSchema
>;
```

Nesse exemplo:

- `z.object()` define um objeto com os campos esperados.
- `z.enum()` aceita apenas os valores definidos.
- `z.number().positive()` exige um número positivo.
- `z.union()` permite aceitar mais de um formato.
- `z.literal('nao_sei')` aceita exatamente esse texto.
- `z.infer` permite obter automaticamente o tipo TypeScript a partir do schema.

Os campos e valores definitivos devem seguir o contrato da API do projeto.

## 5. Como funciona o middleware de validação?

O middleware é responsável por executar a validação antes de permitir que a requisição continue.

Arquivo: `src/middlewares/validacao.middleware.ts`

Exemplo simplificado:

```ts
import { Request, Response, NextFunction } from 'express';
import { ZodType } from 'zod';

export function validar(schema: ZodType) {
  return (req: Request, res: Response, next: NextFunction) => {
    const resultado = schema.safeParse(req.body);

    if (!resultado.success) {
      return res.status(400).json({
        codigo: 'DADOS_INVALIDOS',
        mensagem: 'Dados enviados inválidos.',
      });
    }

    req.body = resultado.data;

    next();
  };
}
```

O método `safeParse()` tenta validar os dados sem lançar uma exceção quando encontra informações inválidas.

Ele retorna um resultado que indica se a validação foi bem-sucedida.

Existem dois caminhos:

**Dados inválidos:**

- O middleware identifica os erros.
- Retorna HTTP 400.
- A execução da requisição é interrompida.
- O service não é chamado.

**Dados válidos:**

- O middleware disponibiliza os dados validados.
- Chama `next()`.
- O Express continua a execução para a próxima etapa da rota.

O exemplo apresenta apenas a estrutura básica. A implementação definitiva deve respeitar o formato de resposta de erros estabelecido no contrato da API.

## 6. Como utilizar o schema dentro de uma rota?

Depois de criar o schema e o middleware, basta importá-los no arquivo de rotas.

Arquivo: `src/routes/escolha.routes.ts`

```ts
import { Router } from 'express';
import { validar } from '../middlewares/validacao.middleware';
import { recomendacaoSchema } from '../schemas/recomendacao.schema';
import { recomendacaoService } from '../services/recomendacao.service';

const router = Router();

router.post(
  '/api/recomendacoes',
  validar(recomendacaoSchema),
  async (req, res) => {
    const resultado = await recomendacaoService.recomendar(req.body);

    res.json(resultado);
  }
);

export default router;
```

Observe que não precisamos escrever as regras de validação diretamente na rota.

Ela apenas informa qual schema deve ser utilizado e qual serviço será executado depois da validação.

## 7. Fluxo completo de uma requisição

O funcionamento pode ser entendido seguindo esta sequência:

```text
Frontend
   |
   | Envia uma requisição HTTP
   v
Routes
   |
   | Define o middleware de validação
   v
Middleware de validação
   |
   | Executa safeParse()
   v
Schema Zod
   |
   | Verifica os dados recebidos
   |
   +----------------------+
   |                      |
   v                      v
Dados inválidos       Dados válidos
   |                      |
   v                      v
HTTP 400              next()
DADOS_INVALIDOS          |
                         v
                       Route
                         |
                         | Chama o serviço
                         v
                       Service
                         |
                         | Executa regras de negócio
                         v
                     Repository
                         |
                         v
                       MySQL
```

Portanto, o schema não recebe diretamente a requisição HTTP. Quem recebe a requisição é o Express, que executa o middleware. O middleware utiliza o schema para verificar os dados.

## 8. Quais partes da requisição podem ser validadas?

O Zod não precisa ser utilizado somente para validar o `body`.

Também podemos validar outras informações recebidas pela API:

| Origem | Exemplo | Finalidade |
|---|---|---|
| `body` | `POST /api/recomendacoes` | Validar os dados enviados no corpo da requisição. |
| `params` | `/api/produtos/:slug/mapa` | Validar parâmetros presentes na URL. |
| `query` | `/api/produtos?categoria=...` | Validar filtros e parâmetros de consulta. |

O middleware pode ser adaptado para validar cada uma dessas origens, conforme a necessidade das rotas.

## 9. Padrão de utilização no Ecocaixas

Para manter a organização e a consistência entre as branches, devem ser seguidas as seguintes orientações:

1. Criar schemas em `src/schemas/`, evitando concentrar regras de validação nos arquivos de rotas.
2. Utilizar o middleware de validação existente sempre que possível.
3. Não duplicar regras de validação em diferentes routers.
4. Definir schemas conforme os dados necessários para cada operação, como criação, atualização ou consulta.
5. Seguir os formatos de resposta definidos no contrato da API.
6. Não confundir validação de entrada com regras de negócio, que pertencem aos services.
7. Manter os models existentes, utilizando os schemas como uma camada complementar de validação.

### Resumo

- **Models:** definem os tipos e estruturas dos dados na aplicação.
- **Schemas:** definem as regras que os dados precisam cumprir.
- **Middleware:** executa a validação utilizando o Zod.
- **Routes:** organizam o fluxo da requisição e chamam os services.
- **Services:** executam as regras de negócio.
- **Repositories:** realizam as operações no banco de dados.

Essa separação permite que diferentes pessoas trabalhem em funcionalidades distintas mantendo o mesmo padrão de organização, validação e tratamento de requisições.