# Backup e Recuperação de Dados — Local e AWS S3

## 1. Objetivo

A implementação de backup tem como objetivo criar cópias de segurança do banco de dados da aplicação, permitindo recuperar informações em situações de perda, corrupção ou exclusão acidental de dados.

A rotina foi desenvolvida em TypeScript e utiliza ferramentas externas para exportar, compactar, armazenar e recuperar os dados.

A solução contempla:

- Geração de backup do MySQL/MariaDB.
- Compactação do arquivo SQL no formato `.gz`.
- Armazenamento de uma cópia local.
- Envio do backup para o Amazon S3.
- Sincronização opcional dos arquivos de imagens.
- Restauração do banco de dados a partir de um backup.

## 2. Como funciona o backup local?

O processo começa na própria máquina onde a aplicação e o banco de dados estão executando.

O arquivo `scripts/backup.ts` utiliza o comando `mysqldump` para exportar os dados do banco configurado na aplicação.

Durante a exportação, são utilizadas opções que permitem:

- `--single-transaction`: realizar o dump utilizando uma transação consistente, especialmente útil para tabelas InnoDB.
- `--triggers`: incluir os triggers do banco.
- `--no-tablespaces`: evitar a inclusão de informações de tablespaces.
- `--default-character-set=utf8mb4`: definir o conjunto de caracteres utilizado na exportação.

O resultado é compactado com `gzip` e armazenado no diretório `backups/`.

### Fluxo local

```text
Aplicação
    |
    v
MySQL / MariaDB
    |
    v
mysqldump
    |
    v
Compactação GZIP
    |
    v
backups/
    |
    v
Arquivo .sql.gz
```

O nome do arquivo contém o nome do banco e uma identificação temporal em UTC.

Exemplo:

```text
backups/
└── ecocaixas-2026-12-14T20-00-00-000Z.sql.gz
```

A cópia local é gerada antes da tentativa de envio ao S3. Caso o dump falhe, o arquivo incompleto é removido.

## 3. Como funciona a integração com Amazon S3?

O Amazon S3 é um serviço de armazenamento de objetos da AWS. Ele permite manter arquivos em buckets, possibilitando armazenar cópias externas aos equipamentos que executam a aplicação.

Após gerar e armazenar o backup localmente, o script utiliza a AWS CLI para enviar o arquivo ao bucket configurado.

O comando utilizado internamente é equivalente a:

```bash
aws s3 cp arquivo.sql.gz s3://bucket/ecocaixas/banco/arquivo.sql.gz
```

O envio é realizado utilizando o comando `aws s3 cp`.

### Fluxo com AWS S3

```text
Aplicação
    |
    v
MySQL / MariaDB
    |
    v
mysqldump
    |
    v
Compactação GZIP
    |
    +----------------------+
    |                      |
    v                      v
Cópia local             AWS CLI
backups/                   |
                           v
                       Amazon S3
                           |
                           v
                    Bucket configurado
```

Dessa forma, a aplicação mantém uma cópia local e outra armazenada externamente.

**Importante:** o backup local é preservado caso o envio ao S3 falhe. Entretanto, a execução retorna erro quando a operação de envio não é concluída.

## 4. Organização dos arquivos no S3

O script utiliza os seguintes prefixos:

```text
bucket/
│
├── ecocaixas/
│   └── banco/
│       └── banco-2026-12-14T20-00-00-000Z.sql.gz
│
└── ecocaixas-imagens/
    ├── imagem-01.png
    ├── imagem-02.jpg
    └── ...
```

### Backup do banco

O arquivo compactado é enviado para:

```text
ecocaixas/banco/
```

### Arquivos de imagens

Quando solicitado, o script sincroniza o conteúdo do diretório configurado em `UPLOAD_DIR` com:

```text
ecocaixas-imagens/
```

Para isso, utiliza:

```bash
aws s3 sync
```

O comando sincroniza os arquivos novos ou modificados, evitando reenviar desnecessariamente os arquivos que já estão atualizados.

As imagens não são incluídas dentro do arquivo `.sql.gz`. Elas são armazenadas separadamente.

## 5. Como o backup pode ser executado?

A rotina permite duas formas de execução.

### Somente banco de dados

```bash
npm run backup
```

Gera o dump, compacta o arquivo, salva localmente e realiza o envio ao S3.

### Banco de dados e imagens

```bash
npm run backup -- --com-imagens
```

Executa o mesmo processo de backup do banco e, posteriormente, sincroniza os arquivos de imagens com o S3.

## 6. Configurações e credenciais

As configurações utilizadas pelo script são obtidas do ambiente da aplicação.

Exemplo de `.env`:

```env
AWS_PROFILE=learner-lab
AWS_REGION=us-east-1
BACKUP_BUCKET=nome-do-bucket

MYSQLDUMP_PATH=
MYSQL_PATH=
```

As variáveis relacionadas ao banco de dados são obtidas da configuração centralizada em `src/config/env`.

### AWS

A autenticação é realizada pela AWS CLI.

O script herda as variáveis de ambiente do processo e executa o comando `aws`. Portanto, o perfil e a região podem ser disponibilizados pelo ambiente ou pela configuração padrão da CLI.

No AWS Learner Lab, recomenda-se utilizar o perfil configurado localmente em:

```text
~/.aws/credentials
```

As credenciais temporárias devem ser atualizadas a cada nova sessão, incluindo o token de sessão quando exigido.

Não armazene chaves de acesso no código-fonte ou no repositório.

### MySQL/MariaDB

Os caminhos dos executáveis podem ser personalizados:

- `MYSQLDUMP_PATH`: caminho do `mysqldump`.
- `MYSQL_PATH`: caminho do `mysql`.

Quando não são informados, os scripts utilizam os comandos disponíveis no PATH do sistema.

## 7. Agendamento e execução futura

Atualmente, a rotina pode ser executada manualmente pelo terminal.

Uma evolução possível é utilizar mecanismos externos de agendamento.

**Windows:** Agendador de Tarefas.

**Linux:** Cron.

**Infraestrutura AWS:** uma instância EC2 pode executar a rotina utilizando uma IAM Role associada à instância, evitando o armazenamento manual de credenciais permanentes.

Outra possibilidade futura é disponibilizar a execução do backup pela Central Administrativa da aplicação, reutilizando a rotina existente.

Essas possibilidades representam evoluções da implementação, não funcionalidades já presentes nos scripts.

## 8. Como funciona a restauração?

O arquivo `scripts/restaurar.ts` é responsável por recuperar os dados de um backup compactado.

A rotina recebe dois argumentos:

1. Caminho do arquivo `.sql.gz`.
2. Nome do banco de dados de destino.

O arquivo é lido como um fluxo, descompactado com `createGunzip()` e encaminhado diretamente para o comando `mysql`.

### Fluxo de restauração

```text
Arquivo .sql.gz
      |
      v
Leitura do arquivo
      |
      v
Descompactação GZIP
      |
      v
Comando mysql
      |
      v
Banco de destino
      |
      v
Dados recuperados
```

A rotina utiliza as configurações de conexão do banco da aplicação, mas recebe um banco de destino específico.

Existe uma proteção para impedir que o destino seja o próprio banco configurado como principal da aplicação.

**Atenção:** o banco de destino precisa existir previamente. A restauração substitui as estruturas e os dados afetados pelo SQL executado. Portanto, deve ser realizada em um banco de testes.

## 9. Estratégia de retenção

Os arquivos armazenados no S3 podem receber regras de ciclo de vida.

No laboratório, existe uma regra de retenção de 30 dias para objetos dentro do prefixo `ecocaixas/`.

Como as imagens são armazenadas em `ecocaixas-imagens/`, elas ficam fora dessa regra específica.

Essa separação permite estabelecer políticas de armazenamento e retenção diferentes para cada tipo de arquivo.

## 10. Considerações técnicas

A implementação separa as responsabilidades:

| Arquivo ou ferramenta | Responsabilidade |
|---|---|
| `backup.ts` | Gerar, compactar, armazenar e enviar o backup |
| `restaurar.ts` | Descompactar e restaurar os dados |
| `mysqldump` | Exportar o banco de dados |
| `gzip` | Compactar o arquivo SQL |
| `mysql` | Executar o SQL durante a restauração |
| AWS CLI | Enviar e sincronizar arquivos com o S3 |

A separação permite realizar o backup independentemente da interface da aplicação.

## 11. Status da implementação

- Geração do dump local: testada.
- Compactação GZIP: testada.
- Armazenamento local: testado.
- Restauração no MariaDB local: testada.
- Recuperação dos 25 produtos: validada.
- Envio ao S3: inicialmente simulado; requer validação real.
- Sincronização de imagens: prevista no script, requer validação no ambiente AWS.

A implementação constitui uma primeira etapa da estratégia de backup e recuperação da aplicação, com possibilidade de evolução para monitoramento, agendamento e integração com a infraestrutura de produção.
