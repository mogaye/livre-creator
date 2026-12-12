import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createApiApp } from './server/app.ts';

const PORT = Number(process.env.PORT || 3000);

export async function createBookStudioApp() {
  const app = await createApiApp();

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, async (_req: Request, res: Response) => {
      const indexHtml = await fs.readFile(path.join(distDir, 'index.html'), 'utf8');
      res.type('html').send(indexHtml);
    });
  }

  return app;
}

const isDirectEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve('server.ts');

if (isDirectEntry) {
  createBookStudioApp()
    .then((app) => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`BookStudio server listening on http://0.0.0.0:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start BookStudio server:', err);
      process.exit(1);
    });
}
