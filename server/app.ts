import crypto from 'node:crypto';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { estimateBookGenerationCost } from './ai/book/costEstimator.ts';
import {
  cancelGeneration,
  confirmJobBudget,
  createJob,
  DAILY_REQUEST_QUOTA_PER_CLIENT,
  deleteClientJob,
  getClientJob,
  listClientJobs,
  pauseGeneration,
  recoverInterruptedJobsOnBoot,
  regenerateSingleChapter,
  restoreJobSnapshot,
  resumeGeneration,
  runDesignStep,
  runNextChapterStep,
  runPlanStep,
  startGeneration,
  updateChapterManual,
  updateDesignManual,
  updateJobConfig,
  updateOutlineManual,
} from './ai/jobs/jobManager.ts';
import { getClientDailyUsage } from './ai/jobs/persistence.ts';
import { GEMINI_PRICING_DOCS_URL, SERVER_MODELS } from './ai/models.ts';
import { AIProviderError } from './ai/providers/AIProvider.ts';
import { getAIProvider } from './ai/providers/gemini.ts';
import { BookRequestConfigSchema, EditorialBlockSchema } from './ai/schemas.ts';

const CLIENT_COOKIE_NAME = 'bs_ai_client';

// Rate limiter en mémoire par clientId (fenêtre glissante 60 s)
const rateBucket = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQ = 45;

function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function setClientCookie(req: Request, res: Response, clientId: string): void {
  const isHttps = req.secure || req.header('x-forwarded-proto') === 'https';
  const attrs = [
    `${CLIENT_COOKIE_NAME}=${encodeURIComponent(clientId)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=2592000',
    isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function getOrAssignClientId(req: Request, res: Response): string {
  const headerId = req.header('x-bs-client-id')?.trim();
  const cookies = parseCookies(req.headers.cookie);
  const cookieId = cookies[CLIENT_COOKIE_NAME];

  const candidate = headerId || cookieId;
  if (candidate && /^[a-zA-Z0-9_-]{8,64}$/.test(candidate)) {
    if (!cookieId) {
      setClientCookie(req, res, candidate);
    }
    return candidate;
  }

  const generated = `cli_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  setClientCookie(req, res, generated);
  return generated;
}

function enforceRateLimit(clientId: string): void {
  const now = Date.now();
  const stamps = (rateBucket.get(clientId) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (stamps.length >= RATE_LIMIT_MAX_REQ) {
    throw new AIProviderError('Trop de requêtes sur une courte durée. Patientez quelques secondes.', {
      statusCode: 429,
      code: 'RATE_LIMITED',
      retryable: true,
    });
  }
  stamps.push(now);
  rateBucket.set(clientId, stamps);
}

async function enforceDailyQuota(clientId: string): Promise<void> {
  const daily = await getClientDailyUsage(clientId);
  if (daily.requestsToday >= DAILY_REQUEST_QUOTA_PER_CLIENT) {
    throw new AIProviderError(
      `Quota journalier atteint (${DAILY_REQUEST_QUOTA_PER_CLIENT} opérations IA aujourd’hui).`,
      {
        statusCode: 429,
        code: 'DAILY_QUOTA_EXCEEDED',
        retryable: false,
      }
    );
  }
}

export async function createApiApp(): Promise<Express> {
  await recoverInterruptedJobsOnBoot();

  const app = express();
  app.set('trust proxy', 1);
  const jsonParser = express.json({ limit: '4mb' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.body !== undefined) {
      next();
      return;
    }
    jsonParser(req, res, next);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      serverless: Boolean(process.env.VERCEL),
      geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    });
  });

  const api = express.Router();

  api.use((req: Request, res: Response, next: NextFunction) => {
    const clientId = getOrAssignClientId(req, res);
    (req as Request & { bsClientId: string }).bsClientId = clientId;
    next();
  });

  const getClientId = (req: Request) => (req as Request & { bsClientId: string }).bsClientId;

  api.get('/status', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = getClientId(req);
      const status = getAIProvider().getStatus();
      const usage = await getClientDailyUsage(clientId);
      res.json({
        clientId,
        serverless: Boolean(process.env.VERCEL),
        provider: status,
        models: SERVER_MODELS,
        pricingDocsUrl: GEMINI_PRICING_DOCS_URL,
        quota: {
          dailyRequestLimit: DAILY_REQUEST_QUOTA_PER_CLIENT,
          requestsToday: usage.requestsToday,
          tokensToday: usage.tokensToday,
          costUsdToday: usage.costUsdToday,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  api.post('/estimate', (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = BookRequestConfigSchema.parse(req.body?.config ?? req.body);
      const estimate = estimateBookGenerationCost(config, req.body?.outline ?? null);
      res.json({ estimate });
    } catch (err) {
      next(err);
    }
  });

  api.get('/jobs', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const jobs = await listClientJobs(getClientId(req));
      res.json({ jobs });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = getClientId(req);
      enforceRateLimit(clientId);
      const config = BookRequestConfigSchema.parse(req.body?.config ?? req.body);
      const job = await createJob(clientId, config);
      res.status(201).json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.get('/jobs/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const job = await getClientJob(getClientId(req), String(req.params.id));
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs/:id/sync', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = getClientId(req);
      enforceRateLimit(clientId);
      const raw = req.body?.job ?? req.body;
      const payload =
        raw && typeof raw === 'object'
          ? { ...(raw as Record<string, unknown>), id: String(req.params.id) }
          : raw;
      const job = await restoreJobSnapshot(clientId, payload);
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.patch('/jobs/:id/config', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = BookRequestConfigSchema.parse(req.body?.config ?? req.body);
      const job = await updateJobConfig(getClientId(req), String(req.params.id), config);
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.delete('/jobs/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const deleted = await deleteClientJob(getClientId(req), String(req.params.id));
      res.json({ deleted });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs/:id/plan', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = getClientId(req);
      enforceRateLimit(clientId);
      await enforceDailyQuota(clientId);
      const job = await runPlanStep(clientId, String(req.params.id));
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.put('/jobs/:id/outline', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const job = await updateOutlineManual(
        getClientId(req),
        String(req.params.id),
        req.body?.outline ?? req.body
      );
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs/:id/design', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = getClientId(req);
      enforceRateLimit(clientId);
      await enforceDailyQuota(clientId);
      const job = await runDesignStep(clientId, String(req.params.id));
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.put('/jobs/:id/design', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const job = await updateDesignManual(
        getClientId(req),
        String(req.params.id),
        req.body?.design ?? req.body
      );
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs/:id/start', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = getClientId(req);
      enforceRateLimit(clientId);
      await enforceDailyQuota(clientId);
      const job = await startGeneration(clientId, String(req.params.id), {
        budgetConfirmed: Boolean(req.body?.budgetConfirmed),
      });
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs/:id/next-chapter', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = getClientId(req);
      enforceRateLimit(clientId);
      await enforceDailyQuota(clientId);
      const job = await runNextChapterStep(clientId, String(req.params.id));
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs/:id/confirm-budget', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = getClientId(req);
      enforceRateLimit(clientId);
      const job = await confirmJobBudget(clientId, String(req.params.id));
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs/:id/pause', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const job = await pauseGeneration(getClientId(req), String(req.params.id));
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs/:id/resume', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = getClientId(req);
      enforceRateLimit(clientId);
      await enforceDailyQuota(clientId);
      const job = await resumeGeneration(clientId, String(req.params.id));
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs/:id/cancel', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const job = await cancelGeneration(getClientId(req), String(req.params.id));
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.post('/jobs/:id/chapters/:chapterId/regenerate', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = getClientId(req);
      enforceRateLimit(clientId);
      await enforceDailyQuota(clientId);
      const guidance = typeof req.body?.guidance === 'string' ? req.body.guidance.slice(0, 1200) : undefined;
      const job = await regenerateSingleChapter(
        clientId,
        String(req.params.id),
        String(req.params.chapterId),
        guidance
      );
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  api.patch('/jobs/:id/chapters/:chapterId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bodySchema = z.object({
        title: z.string().min(2).max(200).optional(),
        blocks: z.array(EditorialBlockSchema).min(1).max(200),
      });
      const parsed = bodySchema.parse(req.body);
      const job = await updateChapterManual(
        getClientId(req),
        String(req.params.id),
        String(req.params.chapterId),
        parsed
      );
      res.json({ job });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/ai-book', api);

  // Gestionnaire d'erreurs JSON unifié (sans jamais exposer de pile ou secret)
  app.use('/api/ai-book', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof z.ZodError) {
      res.status(400).json({
        error: err.issues[0]?.message || 'Données de requête invalides.',
        code: 'VALIDATION_ERROR',
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }
    if (err instanceof AIProviderError) {
      res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
        retryable: err.retryable,
      });
      return;
    }
    const status =
      typeof (err as { statusCode?: number })?.statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 500;
    const message = err instanceof Error ? err.message : 'Erreur interne du serveur.';
    res.status(status).json({
      error: message,
      code: 'SERVER_ERROR',
    });
  });

  return app;
}
