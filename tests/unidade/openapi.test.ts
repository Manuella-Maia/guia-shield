import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

describe('docs/openapi.yaml', () => {
  const spec = parse(
    fs.readFileSync(path.resolve(process.cwd(), 'docs/openapi.yaml'), 'utf8'),
  );

  it('é OpenAPI 3.x', () => {
    expect(spec.openapi).toMatch(/^3\./);
  });

  it('documenta as rotas principais', () => {
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining(['/api/produtos', '/api/recomendacoes', '/api/admin/login']),
    );
  });
});