# Slug

## 1. O que é?

**Slug** é uma parte de um endereço (URL) utilizada para identificar um recurso por meio de um texto legível e descritivo, em vez de utilizar apenas um identificador numérico.

Geralmente, é formado por letras minúsculas, números e hífens, sem espaços, acentos ou caracteres especiais.

Exemplo:

```text
caixa-sifonada-40
```

O termo *slug* é bastante utilizado em aplicações web para criar URLs mais simples, organizadas e compreensíveis.

## 2. Como funciona no projeto Ecocaixas?

No Ecocaixas MVP, cada produto possui um **slug único**, utilizado para identificar o produto na URL do seu respectivo guia de montagem.

Por exemplo, considerando o produto:

- Nome: `Caixa Sifonada 40`
- Slug: `caixa-sifonada-40`

O endereço do guia será:

```text
https://seu-site/guia/caixa-sifonada-40
```

Nesse endereço:

- `/guia/` representa a rota responsável por exibir os guias de montagem.
- `caixa-sifonada-40` é o slug que identifica o produto.

O slug é gerado a partir do nome do produto, removendo acentos, substituindo espaços por hífens e convertendo os caracteres para letras minúsculas.

## 3. Para que serve?

No projeto, o slug possui três finalidades principais:

### 3.1. Criar URLs legíveis

Permite utilizar endereços mais claros e fáceis de identificar.

Comparação:

```text
/guia/7
/guia/caixa-sifonada-40
```

A segunda opção permite compreender qual produto está associado ao endereço sem precisar conhecer seu ID no banco de dados.

### 3.2. Identificar o produto

Quando alguém acessa um guia, o servidor recebe o slug pela URL e utiliza esse valor para localizar o produto correspondente no banco de dados.

Exemplo simplificado:

```text
Usuário acessa:
    /guia/caixa-sifonada-40
              |
              v
Servidor recebe o slug
              |
              v
Consulta o produto no banco
              |
              v
Localiza o produto correspondente
              |
              v
Exibe o guia de montagem
```

### 3.3. Servir como base para o QR Code

O QR Code de cada produto armazena o endereço completo do seu guia de montagem.

Esse endereço é construído pelo servidor utilizando:

```text
BASE_URL + /guia/ + slug
```

Exemplo:

```text
BASE_URL = https://ecocaixas.com

slug = caixa-sifonada-40

URL final:
https://ecocaixas.com/guia/caixa-sifonada-40
```

Assim, quando o cliente escanear o QR Code, será direcionado diretamente ao guia correspondente.

## 4. Regras definidas para o projeto

Para garantir a consistência dos endereços e o funcionamento dos QR Codes, foram estabelecidas as seguintes regras:

| Regra | Descrição |
|---|---|
| Formato | Aceita somente letras minúsculas, números e hífens. |
| Unicidade | Cada produto deve possuir um slug exclusivo. |
| Imutabilidade | Depois de criado, o slug não deve ser alterado. |
| Validação | O formato deve ser validado antes da consulta ao banco. |

### 4.1. Validação do formato

O padrão definido para validar o slug é:

```regex
^[a-z0-9-]+$
```

Esse padrão permite:
- Letras de `a` até `z`.
- Números de `0` até `9`.
- Hífens (`-`).

Não permite:
- Letras maiúsculas.
- Espaços.
- Acentos.
- Caracteres especiais.

### 4.2. Unicidade no banco de dados

A coluna `slug` deve possuir uma restrição `UNIQUE`, garantindo que dois produtos não tenham o mesmo endereço de identificação.

Exemplo:

```sql
slug VARCHAR(150) NOT NULL UNIQUE
```

### 4.3. Imutabilidade

Depois que o slug for criado e utilizado na geração dos QR Codes, ele não deve ser modificado.

Isso evita que QR Codes já impressos deixem de funcionar por causa de uma alteração no endereço.

### 4.4. Validação antes da consulta

O servidor deve validar o formato do slug antes de realizar qualquer consulta ao banco de dados.

Isso permite rejeitar valores fora do padrão esperado e evita consultas desnecessárias.

## 5. Resumo do funcionamento

```text
Cadastro do produto
        |
        v
Geração do slug a partir do nome
        |
        v
Validação do formato e unicidade
        |
        v
Armazenamento no banco de dados
        |
        v
Geração da URL do guia
        |
        v
Criação do QR Code
        |
        v
Cliente escaneia o QR Code
        |
        v
Servidor identifica o produto pelo slug
        |
        v
Exibição do guia de montagem
```

## 6. Diferença entre ID e Slug

Embora ambos possam identificar um produto, possuem finalidades diferentes:

| Característica | ID | Slug |
|---|---|---|
| Formato | Numérico (ex.: `7`) | Texto (ex.: `caixa-sifonada-40`) |
| Finalidade | Identificação interna no banco | Identificação legível na URL |
| Alteração | Normalmente permanece fixo | Não deve ser alterado após a criação |
| Utilização | Relacionamentos e consultas internas | Rotas públicas e QR Codes |

**Importante:** o slug não substitui o ID do produto. Os dois podem coexistir: o ID continua sendo utilizado internamente no banco de dados, enquanto o slug facilita o acesso externo ao guia de montagem.

---

**Conclusão:** no Ecocaixas MVP, o slug funciona como um identificador textual permanente do produto na URL do guia de montagem, permitindo criar endereços legíveis e QR Codes que direcionam o cliente ao conteúdo correto.