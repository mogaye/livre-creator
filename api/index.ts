import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApiApp } from '../server/app.ts';

let appPromise: Promise<Express> | null = null;

function getApp(): Promise<Express> {
  if (!appPromise) {
    appPromise = createApiApp().catch((err) => {
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const app = await getApp();
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        res.removeListener('finish', done);
        res.removeListener('close', done);
        res.removeListener('error', onError);
        resolve();
      };
      const onError = (err: Error) => {
        if (settled) return;
        settled = true;
        res.removeListener('finish', done);
        res.removeListener('close', done);
        res.removeListener('error', onError);
        reject(err);
      };

      if (res.writableEnded) {
        resolve();
        return;
      }

      res.once('finish', done);
      res.once('close', done);
      res.once('error', onError);

      app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1], (err?: unknown) => {
        if (err) {
          onError(err instanceof Error ? err : new Error(String(err)));
        } else if (!res.headersSent) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Route API introuvable.', code: 'NOT_FOUND' }));
        } else {
          done();
        }
      });
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur interne du serveur.';
    if (!res.headersSent && !res.writableEnded) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: message, code: 'SERVERLESS_ERROR' }));
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}

