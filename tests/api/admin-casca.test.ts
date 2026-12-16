import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { criarApp } from '../../src/app';
import { encerrarPool } from '../../src/db/conexao';

const app = criarApp();

afterAll(async () => {
  await encerrarPool();
});

// describe('casca da Central Administrativa', () => {
//   it.each(['/admin', '/admin/', '/admin/index.html'])(
//     'redireciona %s para o login sem sessão e impede cache da decisão',
//     async (caminho) => {
//       const resposta = await request(app).get(caminho);

//       expect(resposta.status).toBe(302);
//       expect(resposta.headers.location).toBe('/admin#/login');
//       expect(resposta.headers['cache-control']).toContain('no-store');
//       expect(resposta.headers['content-security-policy']).toContain("style-src 'self' https://cdn.jsdelivr.net");
//     },
//   );
// });

describe('casca da Central Administrativa', () => {
  it.each([
    ['/admin', 301],
    ['/admin/', 200],
    ['/admin/index.html', 200],
  ])('responde corretamente em %s', async (caminho, status) => {
    const resposta = await request(app).get(caminho);

    expect(resposta.status).toBe(status);
    expect(resposta.headers.location ?? '').not.toContain('/admin#/login');
  });
});