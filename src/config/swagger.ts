import fs from 'node:fs';
import path from 'node:path';
import type { Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';

export function registrarDocs(app: Express): void {
  const caminho = path.resolve(process.cwd(), 'docs', 'openapi.yaml');
  const especificacao = parse(fs.readFileSync(caminho, 'utf8'));

  app.get('/api-docs.json', (_req, res) => {
    res.json(especificacao);
  });

  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(especificacao, {
      customSiteTitle: 'Ecocaixas API',
      swaggerOptions: { persistAuthorization: true },
    }),
  );
}