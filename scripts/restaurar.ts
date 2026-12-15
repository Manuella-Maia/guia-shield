// Restaura um backup .sql.gz em um banco de TESTE.
//   npm run restaurar -- backups/arquivo.sql.gz ecocaixas_test
// Atenção: as tabelas do banco de destino são substituídas.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { env } from '../src/config/env';
import { validarRestauracao } from './backup-regras';

async function principal(): Promise<void> {
  const [arquivo, banco] = process.argv.slice(2);
  validarRestauracao(arquivo, banco, env.DB_NAME);
  if (!fs.existsSync(arquivo!)) throw new Error(`Arquivo não encontrado: ${arquivo}`);

  const mysql = spawn(
    process.env.MYSQL_PATH || 'mysql',
    [`--host=${env.DB_HOST}`, `--port=${env.DB_PORT}`, `--user=${env.DB_USER}`, '--default-character-set=utf8mb4', banco!],
    { env: { ...process.env, MYSQL_PWD: env.DB_PASSWORD }, stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const fim = new Promise<void>((resolve, reject) => {
    mysql.on('error', reject);
    mysql.on('close', (codigo) => (codigo === 0 ? resolve() : reject(new Error(`mysql terminou com código ${codigo}`))));
  });
  await Promise.all([fim, pipeline(fs.createReadStream(arquivo!), createGunzip(), mysql.stdin!)]);
  console.log(`Backup restaurado em ${banco}.`);
}

principal().catch((erro) => {
  console.error('Falha na restauração:', erro.message);
  process.exitCode = 1;
});