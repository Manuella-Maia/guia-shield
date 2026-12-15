// Backup do banco (e, se pedido, das imagens) para o Amazon S3.
//   npm run backup                   -> só o banco
//   npm run backup -- --com-imagens  -> banco + imagens
// A cópia local em backups/ é feita primeiro: se o S3 falhar, ela continua lá.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { env } from '../src/config/env';
import { destinoDasImagens, destinoDoBanco, nomeDoBackup } from './backup-regras';

// Espera o programa terminar e falha se o código de saída não for 0
function terminou(processo: ReturnType<typeof spawn>, nome: string): Promise<void> {
  return new Promise((resolve, reject) => {
    processo.on('error', (erro) => reject(new Error(`Não consegui executar ${nome}: ${erro.message}`)));
    processo.on('close', (codigo) => (codigo === 0 ? resolve() : reject(new Error(`${nome} terminou com código ${codigo}`))));
  });
}

async function gerarDump(destino: string): Promise<void> {
  const dump = spawn(
    process.env.MYSQLDUMP_PATH || 'mysqldump',
    [
      `--host=${env.DB_HOST}`, `--port=${env.DB_PORT}`, `--user=${env.DB_USER}`,
      '--single-transaction', '--triggers', '--no-tablespaces',
      '--default-character-set=utf8mb4', env.DB_NAME,
    ],
    // a senha vai por variável de ambiente, para não aparecer na linha de comando
    { env: { ...process.env, MYSQL_PWD: env.DB_PASSWORD }, stdio: ['ignore', 'pipe', 'inherit'] },
  );
  const fim = terminou(dump, 'mysqldump');
  await Promise.all([fim, pipeline(dump.stdout!, createGzip(), fs.createWriteStream(destino))]);
}

function aws(...args: string[]): Promise<void> {
  return terminou(spawn('aws', args, { stdio: 'inherit' }), 'aws');
}

async function principal(): Promise<void> {
  const bucket = process.env.BACKUP_BUCKET;
  const nome = nomeDoBackup(env.DB_NAME, new Date());
  const destino = destinoDoBanco(bucket, nome); // falha cedo se faltar o bucket
  const pasta = path.resolve(process.cwd(), 'backups');
  const arquivo = path.join(pasta, nome);
  fs.mkdirSync(pasta, { recursive: true });

  try {
    await gerarDump(arquivo);
  } catch (erro) {
    fs.rmSync(arquivo, { force: true }); // não deixa backup pela metade
    throw erro;
  }
  console.log(`Cópia local: ${arquivo}`);

  await aws('s3', 'cp', arquivo, destino, '--only-show-errors');
  console.log('Banco enviado ao S3.');

  if (process.argv.includes('--com-imagens')) {
    // O sync envia só o que é novo ou mudou.
    const origem = path.resolve(process.cwd(), env.UPLOAD_DIR);
    await aws('s3', 'sync', origem, destinoDasImagens(bucket!), '--only-show-errors');
    console.log('Imagens sincronizadas.');
  }
}

principal().catch((erro) => {
  console.error('Falha no backup:', erro.message);
  process.exitCode = 1;
});