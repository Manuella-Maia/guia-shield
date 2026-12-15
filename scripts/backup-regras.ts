// Regras do backup e da restauração, sem acessar banco, disco ou AWS.

export function nomeDoBackup(banco: string, data: Date): string {
  return `${banco}-${data.toISOString().replace(/[:.]/g, '-')}.sql.gz`; // horário UTC
}

export function destinoDoBanco(bucket: string | undefined, nome: string): string {
  if (!bucket) throw new Error('Defina BACKUP_BUCKET no .env');
  return `s3://${bucket}/ecocaixas/banco/${nome}`;
}

// Fora de "ecocaixas/" para a regra de 30 dias não apagar as imagens
export function destinoDasImagens(bucket: string): string {
  return `s3://${bucket}/ecocaixas-imagens/`;
}

export function validarRestauracao(arquivo: string | undefined, banco: string | undefined, bancoEmUso: string): void {
  if (!arquivo || !banco) throw new Error('Informe o arquivo e o banco de destino.');
  // no Windows, o MySQL não diferencia maiúsculas no nome do banco
  if (banco.toLowerCase() === bancoEmUso.toLowerCase()) {
    throw new Error('Restaure em um banco de teste, não no banco em uso.');
  }
}