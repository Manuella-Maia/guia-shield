import { describe, expect, it } from 'vitest';
import { destinoDasImagens, destinoDoBanco, nomeDoBackup, validarRestauracao } from '../../scripts/backup-regras';

describe('backup', () => {
  it('gera um nome com data e sem caracteres proibidos no Windows', () => {
    const nome = nomeDoBackup('ecocaixas', new Date('2026-12-14T20:30:00.000Z'));
    expect(nome).toBe('ecocaixas-2026-12-14T20-30-00-000Z.sql.gz');
  });

  it('exige o nome do bucket', () => {
    expect(() => destinoDoBanco(undefined, 'a.sql.gz')).toThrow('BACKUP_BUCKET');
  });

  it('separa o banco das imagens para a regra de 30 dias', () => {
    expect(destinoDoBanco('meu-bucket', 'a.sql.gz')).toBe('s3://meu-bucket/ecocaixas/banco/a.sql.gz');
    expect(destinoDasImagens('meu-bucket').startsWith('s3://meu-bucket/ecocaixas/')).toBe(false);
  });
});

describe('restauração', () => {
  it('recusa o banco em uso, mesmo com outra caixa de letra', () => {
    expect(() => validarRestauracao('a.sql.gz', 'ECOCAIXAS', 'ecocaixas')).toThrow('banco de teste');
  });

  it('exige arquivo e banco', () => {
    expect(() => validarRestauracao('a.sql.gz', undefined, 'ecocaixas')).toThrow('Informe');
  });

  it('aceita um banco de teste', () => {
    expect(() => validarRestauracao('a.sql.gz', 'ecocaixas_test', 'ecocaixas')).not.toThrow();
  });
});