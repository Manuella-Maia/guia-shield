# Como funciona o QR Code do guia

## O que é o QR Code

É um **texto desenhado em quadradinhos**, que a câmera do celular consegue ler. No nosso caso, o texto é apenas o endereço do guia:

```text
http://<servidor>/guia/caixa-sifonada-40
```

O QR Code não guarda o guia, só o **caminho até ele**. Por isso, se o conteúdo do guia mudar, o QR impresso continua o mesmo.

## O caminho completo

```mermaid
flowchart TD
    A[Administrador pede o QR Code] --> B{Está logado?}
    B -- Não --> C[Erro 401]
    B -- Sim --> D{Produto existe?}
    D -- Não --> E[Erro 404]
    D -- Sim --> F{Guia publicado?}
    F -- Não --> G[Erro 409]
    F -- Sim --> H[Servidor monta o endereço]
    H --> I[Biblioteca qrcode gera o PNG]
    I --> J[Imagem é devolvida]
```

Antes disso, um `id` inválido já é recusado com erro 400.

## Como o endereço é montado

São duas peças:

| Peça | De onde vem | Exemplo |
| ---- | ----------- | ------- |
| `BASE_URL` | Arquivo `.env` | `http://192.168.0.10:3000` |
| `slug` | Banco de dados | `caixa-sifonada-40` |

O **slug** é o "apelido" do produto usado no endereço: só letras minúsculas, números e hífens.

Em código, a ideia é esta (versão simplificada):

```ts
const endereco = `${BASE_URL}/guia/${slug}`;
const imagem = await QRCode.toBuffer(endereco);
```

## Por que o servidor monta o endereço?

Se a rota aceitasse um endereço vindo de fora, alguém poderia gerar um QR "oficial" apontando para um site falso. Por isso, a rota recebe só o `id` do produto e **ignora** o parâmetro `url`.

## Por que só para guia publicado?

O QR Code costuma ser impresso. Se apontasse para um rascunho, quem escaneasse veria "página não encontrada" (404).

## Como usar na tela

Exibir a imagem:

```html
<img src="/api/admin/produtos/12/qrcode" alt="QR Code do guia">
```

Baixar o arquivo:

```html
<a href="/api/admin/produtos/12/qrcode?baixar=1" download>Baixar QR Code</a>
```

## Configurações da imagem

- **512 px:** tamanho da imagem, bom para cartão ou adesivo.
- **Margem de 4 módulos:** borda branca que ajuda a câmera a localizar o código. "Módulo" é cada quadradinho.
- **Correção de erro média:** o código ainda pode ser lido com cerca de 15% de dano, como um risco ou uma mancha.

## Cuidado ao testar no celular

`localhost` significa "este próprio aparelho". No celular, ele aponta para o celular, e não para o computador.

Para testar, use o IP do computador na `BASE_URL` e conecte os dois ao mesmo Wi-Fi.

## Resumindo

O administrador pede, o servidor confere as permissões, monta o endereço, transforma em imagem e devolve. A pessoa escaneia e abre o guia de montagem.