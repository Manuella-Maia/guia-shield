# Laboratório AWS — Backup, Restauração e Integração com Amazon S3

## Objetivo

Testar a rotina de backup do banco de dados da aplicação Ecocaixas, utilizando Node.js, TypeScript, AWS CLI e Amazon S3.

O laboratório permite demonstrar:

- Geração de backup local do banco MySQL.
- Compactação do arquivo no formato `.sql.gz`.
- Envio automático do backup ao Amazon S3.
- Verificação do arquivo armazenado no bucket.
- Download do backup armazenado na AWS.
- Restauração em um banco de dados de testes.
- Validação da integridade dos dados recuperados.
- Backup opcional das imagens da aplicação.

---

## 1. Iniciar o AWS Learner Lab

1. Acesse a plataforma AWS Academy.
2. Clique em **Start Lab**.
3. Aguarde o indicador ficar verde.
4. Abra **AWS Details**.
5. Localize **AWS CLI** e clique em **Show**.
6. Copie as credenciais temporárias disponibilizadas pelo laboratório.

**Atenção:** as credenciais são temporárias e precisam ser atualizadas quando a sessão expirar.

---

## 2. Configurar as credenciais no computador

Abra o PowerShell e execute:

```powershell
notepad $HOME\.aws\credentials
notepad $HOME\.aws\config
```

Os arquivos devem ficar no diretório:

```text
C:\Users\SEU_USUARIO\.aws\
```

### Arquivo `credentials`

Cole as credenciais fornecidas pelo Learner Lab, substituindo `[default]` por `[learner-lab]`.

```ini
[learner-lab]
aws_access_key_id=...
aws_secret_access_key=...
aws_session_token=...
```

### Arquivo `config`

Configure a região utilizada pelo laboratório:

```ini
[profile learner-lab]
region=us-east-1
```

**Importante:** salve os arquivos sem a extensão `.txt`.

---

## 3. Testar a autenticação na AWS

No PowerShell, execute:

```powershell
aws sts get-caller-identity --profile learner-lab
```

Se a autenticação estiver funcionando, o terminal retornará informações da identidade AWS, incluindo o número da conta e o ARN.

Isso confirma que a AWS CLI está utilizando as credenciais temporárias corretamente.

---

## 4. Conferir as variáveis de ambiente do projeto

Na raiz do projeto, confira o arquivo `.env`:

```env
AWS_PROFILE=learner-lab
AWS_REGION=us-east-1
BACKUP_BUCKET=nome-do-seu-bucket
```

Substitua `nome-do-seu-bucket` pelo nome real do bucket criado no Amazon S3.

Não coloque as credenciais diretamente no `.env`. Elas permanecem no perfil configurado em `.aws/credentials`.

---

## 5. Verificar os pré-requisitos

Antes de executar os testes:

- [ ] AWS Learner Lab iniciado.
- [ ] Credenciais temporárias configuradas.
- [ ] AWS CLI instalada.
- [ ] Autenticação AWS funcionando.
- [ ] Bucket S3 criado.
- [ ] Arquivo `.env` configurado.
- [ ] MySQL do Laragon em execução.
- [ ] Banco de dados da aplicação disponível.

---

## 6. Executar a rotina de backup

Na raiz do projeto, execute:

```powershell
npm run backup
```

O script deverá:

1. Acessar o banco de dados MySQL.
2. Gerar o arquivo de backup.
3. Compactar o arquivo no formato `.sql.gz`.
4. Salvar uma cópia local na pasta `backups/`.
5. Enviar o arquivo ao bucket configurado no Amazon S3.

Exemplo de retorno esperado:

```text
Cópia local: ...\backups\ecocaixas-2026-12-15T00-31-34-197Z.sql.gz
Banco enviado ao S3.
```

Anote o nome do arquivo gerado para utilizá-lo nas próximas etapas.

---

## 7. Verificar o backup no Amazon S3

Execute:

```powershell
aws s3 ls s3://nome-do-seu-bucket/ecocaixas/banco/ --profile learner-lab
```

Substitua `nome-do-seu-bucket` pelo nome do bucket utilizado no projeto.

Se o arquivo aparecer na listagem, significa que o backup foi armazenado no S3.

Também é possível conferir pelo Console AWS:

1. Acesse o Amazon S3.
2. Abra o bucket configurado.
3. Navegue até `ecocaixas/banco/`.
4. Localize o arquivo `.sql.gz`.

---

## 8. Baixar o backup armazenado no S3

Para testar a restauração utilizando o arquivo que realmente está armazenado na AWS, faça o download:

```powershell
aws s3 cp s3://nome-do-seu-bucket/ecocaixas/banco/NOME-DO-ARQUIVO.sql.gz backups/do-s3.sql.gz --profile learner-lab
```

Substitua `NOME-DO-ARQUIVO.sql.gz` pelo nome real do arquivo enviado anteriormente.

O arquivo será salvo localmente como:

```text
backups/do-s3.sql.gz
```

---

## 9. Testar a restauração do banco de dados

Antes de executar, confirme que o banco de testes `ecocaixas_test` existe e que o script está preparado para restaurar nele, sem sobrescrever o banco principal.

Execute:

```powershell
npm run restaurar -- backups/do-s3.sql.gz ecocaixas_test
```

O comando utiliza o arquivo baixado do S3 e direciona a restauração ao banco de testes.

Depois, confira se as tabelas e os registros foram recuperados corretamente.

---

## 10. Fluxo completo do laboratório

```text
Banco de dados MySQL
        |
        v
Geração do backup
        |
        v
Compactação (.sql.gz)
        |
        +----------------------+
        |                      |
        v                      v
Cópia local              Amazon S3
backups/                 ecocaixas/banco/
                               |
                               v
                         Download do S3
                               |
                               v
                         do-s3.sql.gz
                               |
                               v
                       Restauração do banco
                         ecocaixas_test
                               |
                               v
                       Verificação dos dados
```

---

## 11. Encerramento e atualização das credenciais

As credenciais do AWS Learner Lab são temporárias.

Quando a sessão expirar:

1. Inicie novamente o Learner Lab.
2. Acesse **AWS Details → AWS CLI → Show**.
3. Copie as novas credenciais.
4. Atualize o arquivo `credentials`.
5. Teste novamente a autenticação com:

```powershell
aws sts get-caller-identity --profile learner-lab
```

Não é necessário alterar o código da aplicação se o perfil e a região permanecerem os mesmos.

---

## 12. Validar a integridade dos dados restaurados

Após concluir a restauração, é necessário verificar se os dados foram recuperados corretamente.

Abra o MySQL Workbench e execute:

```sql
SELECT
  (SELECT COUNT(*) FROM ecocaixas.produtos) AS original,
  (SELECT COUNT(*) FROM ecocaixas_test.produtos) AS restaurado;
```

Compare os resultados:

- `original`: quantidade de produtos no banco principal.
- `restaurado`: quantidade de produtos no banco de testes.

Os dois valores devem ser iguais.

**Importante:** essa consulta verifica a quantidade de produtos. Para uma validação mais completa, também confira outras tabelas importantes e alguns registros recuperados.

---

## 13. Executar os testes automatizados

Com a restauração validada, execute os testes de unidade:

```powershell
npm run test:unidade
```

O objetivo é verificar se as funcionalidades cobertas pelos testes continuam funcionando após as alterações realizadas no projeto.

Confira se todos os testes passam sem erros.

---

## 14. Testar o backup de imagens no S3 (opcional)

Além do backup do banco de dados, o projeto pode realizar o envio das imagens armazenadas localmente para o Amazon S3.

Para executar o backup incluindo imagens:

```powershell
npm run backup -- --com-imagens
```

Depois, verifique os arquivos enviados:

```powershell
aws s3 ls s3://ecocaixas-backup-guia-shield-2026/ecocaixas-imagens/ --recursive --profile learner-lab
```

### Atenção ao diretório das imagens

O envio utiliza a pasta definida pela variável `UPLOAD_DIR`, normalmente:

```text
uploads/
```

Isso significa que o script não envia diretamente os arquivos de:

```text
db/seed-imagens/
```

Se a listagem do S3 estiver vazia, verifique se as imagens já foram copiadas para o diretório de uploads.

Se necessário, execute:

```powershell
npm run seed
```

Depois, confira se existem imagens em:

```text
uploads/imagens/
```

Em seguida, repita o backup com a opção `--com-imagens`.

**Observação:** confirme que o bucket e o prefixo utilizados no comando correspondem à configuração efetiva do script de backup.

---

## 15. Conferir os arquivos antes do commit

Antes de enviar as alterações ao GitHub, execute:

```powershell
git status
```

Confira se os seguintes arquivos e diretórios estão protegidos pelo `.gitignore`:

- `.env`
- `backups/`
- Credenciais AWS.
- Arquivos temporários e dumps do banco de dados.

### Atenção à segurança dos backups

Como o projeto está dentro do OneDrive, a pasta `backups/` também pode ser sincronizada com a nuvem.

Os dumps do banco podem conter dados pessoais, como e-mails e hashes de senhas dos usuários.

Portanto:

- Não envie backups reais ao GitHub.
- Não compartilhe os arquivos de backup publicamente.
- Mantenha as credenciais AWS fora do repositório.
- Verifique o conteúdo do dump antes de compartilhá-lo.
- Prefira dados fictícios nos ambientes de demonstração.

---

## 16. Resultado final do laboratório

Ao concluir todas as etapas, teremos validado:

| Etapa | Resultado esperado |
|---|---|
| Autenticação AWS CLI | Acesso confirmado |
| Backup MySQL | Arquivo `.sql.gz` gerado |
| Cópia local | Backup salvo em `backups/` |
| Envio ao S3 | Arquivo armazenado no bucket |
| Download do S3 | Arquivo recuperado |
| Restauração | Banco de testes recuperado |
| Integridade | Quantidades de registros conferidas |
| Testes automatizados | Testes de unidade aprovados |
| Backup de imagens | Envio opcional validado |
| Segurança Git | Arquivos sensíveis protegidos |

---

## Conclusão

O laboratório demonstrou o ciclo de backup e recuperação da aplicação Ecocaixas, integrando MySQL, Node.js, TypeScript, AWS CLI e Amazon S3.

A aplicação conseguiu:

1. Gerar uma cópia local do banco de dados.
2. Compactar o arquivo de backup.
3. Enviar o arquivo ao Amazon S3.
4. Recuperar o backup armazenado na nuvem.
5. Restaurar os dados em um banco de testes.
6. Verificar a integridade dos dados recuperados.

Também foi possível explorar o envio opcional de imagens para o S3 e os cuidados necessários para proteger arquivos sensíveis no repositório.

**Observação final:** o laboratório utiliza o AWS Learner Lab e credenciais temporárias para fins educacionais. A implementação demonstra o fluxo de integração com a AWS, mas não representa, por si só, uma infraestrutura de produção.