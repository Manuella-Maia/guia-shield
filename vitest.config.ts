import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unidade/**/*.test.ts', 'tests/api/**/*.test.ts'],
    environment: 'node',
    // Arquivos de teste de API rodam em sequência (compartilham o mesmo banco)
    fileParallelism: false,
    env: { NODE_ENV: 'test' },
  },
});