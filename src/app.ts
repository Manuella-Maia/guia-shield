import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import session from 'express-session';
import { env } from './config/env';
import { pool } from './db/conexao';
import escolhaRoutes from './routes/escolha.routes';
import montagemRoutes from './routes/montagem.routes';
import assistenteRoutes from './routes/assistente.routes';
import authRoutes from './routes/auth.routes';
import adminRoutes from './routes/admin.routes';
import { ErroHttp, tratadorDeErros } from './middlewares/erros.middleware';
import { registrarDocs } from './config/swagger';

// Monta o Express SEM abrir porta (os testes importam esta função)
export function criarApp() {
  const app = express();
  const producao = env.NODE_ENV === 'production';
  const cdn = 'https://cdn.jsdelivr.net';

  if (producao) app.set('trust proxy', 1);

  if (process.env.NODE_ENV !== 'production') {
    registrarDocs(app);
  }

  // 1. Helmet
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", cdn],
          styleSrc: ["'self'", cdn],
          fontSrc: ["'self'", cdn],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'self'"],
          // Publicado em HTTP no início: este valor quebraria o carregamento dos arquivos
          upgradeInsecureRequests: null,
        },
      },
      strictTransportSecurity: producao && env.BASE_URL.startsWith('https') ? undefined : false,
    }),
  );

  // 2. JSON
  app.use(express.json({ limit: '100kb' }));

  // 3. Sessão (armazenamento em memória: limitação conhecida, a documentar)
  app.use(
    session({
      name: 'ecocaixas.sid',
      secret: env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'strict',
        secure: producao,
      },
    }),
  );

  // A casca administrativa pode ser pública, mas iniciar uma rota protegida sem sessão
  // deve cair diretamente no login. O hash não chega ao servidor na requisição HTTP.
  // app.get(['/admin', '/admin/', '/admin/index.html'], (req, res, next) => {
  //   if (req.session?.usuarioId) {
  //     next();
  //     return;
  //   }

  //   res.setHeader('Cache-Control', 'no-store');
  //   res.redirect(302, '/admin#/login');
  // });

  // 4. Estáticos: public/ e SOMENTE uploads/imagens (nunca uploads/ inteira nem manuais)
  app.use(express.static(path.resolve(process.cwd(), 'public')));
  app.use('/uploads/imagens', express.static(path.resolve(process.cwd(), env.UPLOAD_DIR, 'imagens')));

  // 5. Saúde
  app.get('/api/saude', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.status(200).json({ status: 'ok', banco: 'ok' });
    } catch {
      res.status(503).json({ status: 'erro', banco: 'falha' });
    }
  });

  // 6. Rotas (auth antes de admin)
  app.use(escolhaRoutes);
  app.use(montagemRoutes);
  app.use(assistenteRoutes);
  app.use(authRoutes);
  app.use(adminRoutes);

  // 7. 404 em JSON para /api/*
  app.use('/api', (_req, _res, next) => {
    next(new ErroHttp(404, 'NAO_ENCONTRADO', 'Recurso não encontrado.'));
  });

  // 8. Tratador de erros (último)
  app.use(tratadorDeErros);

  return app;
}
