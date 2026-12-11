-- Cria os bancos e o usuário da aplicação.
-- SOMENTE PARA DESENVOLVIMENTO LOCAL: a senha abaixo é pública (está no Git)
-- e é a mesma do DB_PASSWORD do .env.example.
-- Na publicação, use outro usuário e uma senha forte que NÃO esteja no Git.

CREATE DATABASE IF NOT EXISTS ecocaixas
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS ecocaixas_test
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Usuário para conexão por "localhost" e por "127.0.0.1" (no Windows, o
-- MySQL às vezes trata os dois como origens diferentes).
CREATE USER IF NOT EXISTS 'ecocaixas_app'@'localhost' IDENTIFIED BY 'ecocaixas_dev_2026';
CREATE USER IF NOT EXISTS 'ecocaixas_app'@'127.0.0.1' IDENTIFIED BY 'ecocaixas_dev_2026';

-- Garante a senha mesmo se o usuário já existia com outra
ALTER USER 'ecocaixas_app'@'localhost' IDENTIFIED BY 'ecocaixas_dev_2026';
ALTER USER 'ecocaixas_app'@'127.0.0.1' IDENTIFIED BY 'ecocaixas_dev_2026';

-- Permissão somente nos dois bancos do projeto
GRANT ALL PRIVILEGES ON ecocaixas.* TO 'ecocaixas_app'@'localhost';
GRANT ALL PRIVILEGES ON ecocaixas_test.* TO 'ecocaixas_app'@'localhost';
GRANT ALL PRIVILEGES ON ecocaixas.* TO 'ecocaixas_app'@'127.0.0.1';
GRANT ALL PRIVILEGES ON ecocaixas_test.* TO 'ecocaixas_app'@'127.0.0.1';
FLUSH PRIVILEGES;