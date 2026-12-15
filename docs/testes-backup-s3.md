# Testes de Backup e Restauração — MySQL/MariaDB e AWS S3

## 1. Objetivo

Este documento apresenta os procedimentos para executar e validar os scripts de backup e restauração da aplicação.

Os testes contemplam:

1. Geração do backup local.
2. Verificação do arquivo compactado.
3. Restauração em um banco de testes.
4. Envio do backup ao Amazon S3.
5. Sincronização opcional das imagens.
6. Recuperação de um backup armazenado no S3.

## 2. Pré-requisitos

Antes de iniciar, verifique se o ambiente possui:

- Node.js instalado.
- Dependências do projeto instaladas.
- MySQL ou MariaDB em execução.
- Banco de dados configurado na aplicação.
- `mysqldump` instalado.
- `mysql` instalado.
- AWS CLI instalada, para os testes de integração com S3.
- Bucket S3 criado, para os testes de envio.

### Verificar ferramentas

No PowerShell:

```powershell
node --version
npm --version
aws --version
mysqldump --version
mysql --version
```

Se a AWS CLI não estiver instalada:

```powershell
winget install Amazon.AWSCLI
```

Caso os comandos MySQL não sejam reconhecidos, configure seus caminhos completos no `.env`.

## 3. Configuração inicial

### 3.1. Variáveis de ambiente

Configure o `.env`:

```env
AWS_PROFILE=learner-lab
AWS_REGION=us-east-1
BACKUP_BUCKET=nome-do-bucket

MYSQLDUMP_PATH=
MYSQL_PATH=
```

O nome do bucket deve corresponder ao recurso criado no laboratório AWS.

As configurações de conexão com o banco devem estar corretamente preenchidas na configuração centralizada da aplicação.

**Observação:** o script exige `BACKUP_BUCKET` antes de iniciar a geração do dump, inclusive quando o objetivo é testar somente o backup local.

### 3.2. Scripts do package.json

Verifique a existência dos comandos:

```json
{
  "scripts": {
    "backup": "tsx scripts/backup.ts",
    "restaurar": "tsx scripts/restaurar.ts"
  }
}
```

### 3.3. Gitignore

Verifique se os arquivos locais estão protegidos:

```gitignore
.env
backups/
```

## 4. Teste 1 — Gerar backup local

Com o banco de dados em execução, execute:

```powershell
npm run backup
```

O script deverá:

1. Verificar a configuração do bucket.
2. Executar o `mysqldump`.
3. Compactar a saída com GZIP.
4. Criar o diretório `backups/`, caso não exista.
5. Armazenar o arquivo localmente.
6. Tentar enviar o arquivo ao S3.

O resultado local poderá ser conferido com:

```powershell
Get-ChildItem .\backups\
```

O nome do arquivo deverá seguir o padrão:

```text
NOME_DO_BANCO-DATA_UTC.sql.gz
```

## 5. Teste 2 — Verificar o arquivo gerado

Verifique se o arquivo existe e possui tamanho maior que zero:

```powershell
Get-ChildItem .\backups\*.sql.gz
```

Para verificar a integridade da compactação, utilize uma ferramenta compatível com GZIP, como o 7-Zip.

O objetivo é confirmar que o arquivo pode ser descompactado sem apresentar erros.

## 6. Teste 3 — Restaurar em um banco de testes

A restauração deve ser realizada em um banco diferente daquele utilizado pela aplicação.

Primeiro, crie o banco de testes:

```sql
CREATE DATABASE ecocaixas_test
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```

Depois, execute:

```powershell
npm run restaurar -- backups/ARQUIVO.sql.gz ecocaixas_test
```

Substitua `ARQUIVO.sql.gz` pelo nome real do backup.

O script:

1. Verifica se os argumentos foram informados.
2. Impede a restauração no banco principal configurado.
3. Verifica se o arquivo existe.
4. Executa o comando `mysql`.
5. Descompacta o arquivo durante a leitura.
6. Encaminha o conteúdo SQL ao banco de destino.

**Importante:** o script não cria o banco de destino automaticamente. Ele deve existir antes da restauração.

## 7. Teste 4 — Validar os dados recuperados

Após a restauração, conecte-se ao banco de testes:

```sql
USE ecocaixas_test;

SELECT COUNT(*) FROM produtos;

SELECT * FROM produtos;
```

Compare os resultados com o banco original.

No teste anterior, foram recuperados os 25 produtos existentes no banco de origem.

A quantidade pode variar conforme os registros existentes no momento da geração do backup.

## 8. Teste 5 — Validar autenticação AWS

Antes de testar o envio, confira se o perfil AWS está autenticado:

```powershell
aws sts get-caller-identity --profile learner-lab
```

O resultado esperado é a identificação da conta e da identidade utilizada na sessão.

No AWS Learner Lab, as credenciais são temporárias. Caso a autenticação falhe, atualize as credenciais e o token de sessão.

O script `backup.ts` não passa o perfil como argumento explícito ao comando AWS. Por isso, certifique-se de que o ambiente utilizado pelo processo esteja configurado para utilizar o perfil correto.

No PowerShell, é possível definir o perfil para a sessão atual:

```powershell
$env:AWS_PROFILE = "learner-lab"
$env:AWS_REGION = "us-east-1"
```

## 9. Teste 6 — Enviar backup ao S3

Com a autenticação válida, execute:

```powershell
npm run backup
```

O arquivo deverá ser enviado para:

```text
s3://NOME-DO-BUCKET/ecocaixas/banco/
```

Para conferir os objetos:

```powershell
aws s3 ls s3://NOME-DO-BUCKET/ecocaixas/banco/ --recursive
```

Substitua `NOME-DO-BUCKET` pelo nome real do bucket.

O resultado esperado é a listagem do arquivo compactado.

## 10. Teste 7 — Sincronizar imagens

Para executar o backup do banco e sincronizar as imagens, utilize:

```powershell
npm run backup -- --com-imagens
```

Além do envio do arquivo SQL compactado, o script executará o comando:

```bash
aws s3 sync DIRETORIO_UPLOAD s3://BUCKET/ecocaixas-imagens/
```

O diretório de origem é obtido pela variável `UPLOAD_DIR` da configuração da aplicação.

Para conferir os arquivos:

```powershell
aws s3 ls s3://NOME-DO-BUCKET/ecocaixas-imagens/ --recursive
```

O resultado esperado é a listagem dos arquivos sincronizados.

## 11. Teste 8 — Baixar um backup do S3

Para validar a recuperação de um backup armazenado externamente, primeiro faça o download do arquivo:

```powershell
aws s3 cp `
  s3://NOME-DO-BUCKET/ecocaixas/banco/ARQUIVO.sql.gz `
  .\backups\backup-recuperacao.sql.gz
```

Ajuste o caminho do objeto conforme o arquivo existente no bucket.

Depois, restaure o arquivo baixado:

```powershell
npm run restaurar -- backups/backup-recuperacao.sql.gz ecocaixas_test
```

Confira os registros recuperados no banco de testes.

Esse procedimento valida a recuperação a partir de um arquivo armazenado no S3.

## 12. Teste 9 — Simular falha no envio

O script gera e armazena a cópia local antes de executar o envio ao S3.

Caso a comunicação com a AWS falhe:

- A cópia local permanece armazenada.
- O comando de envio retorna erro.
- A execução informa a falha no backup.
- O arquivo local continua disponível para uma tentativa posterior de envio.

Esse comportamento permite preservar a cópia gerada mesmo quando o serviço externo está temporariamente indisponível.

## 13. Checklist de validação

| Etapa | Resultado esperado |
|---|---|
| Configuração do ambiente | Variáveis disponíveis |
| Ferramentas MySQL | Comandos reconhecidos |
| Geração do dump | Arquivo SQL compactado |
| Armazenamento local | Arquivo em `backups/` |
| Integridade GZIP | Arquivo válido |
| Restauração local | Dados recuperados |
| Autenticação AWS | Identidade reconhecida |
| Envio do banco | Arquivo disponível no S3 |
| Sincronização de imagens | Arquivos disponíveis no prefixo |
| Download do S3 | Arquivo recuperado |
| Restauração do S3 | Dados recuperados no banco de testes |
| Falha no S3 | Cópia local preservada |

## 14. Encerramento do laboratório

No AWS Learner Lab, as credenciais expiram quando a sessão é encerrada.

Para realizar uma nova demonstração:

1. Inicie uma nova sessão do laboratório.
2. Atualize as credenciais AWS.
3. Configure o perfil utilizado pela AWS CLI.
4. Execute o backup.
5. Acesse o bucket pelo console AWS.
6. Demonstre a existência do arquivo armazenado.

O backup local continua independente da disponibilidade da sessão AWS, desde que as configurações locais e o banco estejam funcionando.

## 15. Resultado esperado

Ao finalizar o laboratório, a equipe deverá conseguir demonstrar:

- A geração de um backup do banco de dados.
- A compactação do arquivo.
- O armazenamento local.
- O envio do arquivo ao Amazon S3.
- A sincronização opcional de imagens.
- A recuperação dos dados em um banco de testes.
- A recuperação de um arquivo previamente armazenado no S3.

**Histórico de validação:** a geração do dump, a compactação e a restauração no MariaDB local foram testadas, com recuperação dos 25 produtos. O envio ao S3 foi inicialmente simulado. Os testes reais de envio, sincronização e recuperação pelo bucket devem ser executados e registrados separadamente.