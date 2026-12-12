import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { GenerationJobState } from '../../../src/features/ai-book-creator/types/index.ts';

export const JOBS_DIR = process.env.BOOKSTUDIO_JOBS_DIR
  ? path.resolve(process.env.BOOKSTUDIO_JOBS_DIR)
  : process.env.VERCEL
    ? path.join(os.tmpdir(), 'bookstudio-jobs')
    : path.resolve(process.cwd(), '.bookstudio-jobs');
const USAGE_LEDGER_FILE = path.join(JOBS_DIR, 'usage-ledger.json');

const memoryJobsFallback = new Map<string, GenerationJobState>();
const memoryUsageFallback: Record<string, ClientUsageLedgerEntry> = {};

export interface ClientUsageLedgerEntry {
  clientId: string;
  dailyDate: string;
  requestsToday: number;
  tokensToday: number;
  costUsdToday: number;
  totalTokensAllTime: number;
  totalCostUsdAllTime: number;
}

function sanitizeSafeId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!clean || clean.length < 3 || clean.length > 80) {
    throw new Error('Identifiant de tâche invalide.');
  }
  return clean;
}

function resolveJobPath(jobId: string): string {
  const safeId = sanitizeSafeId(jobId);
  const resolved = path.resolve(JOBS_DIR, `${safeId}.json`);
  if (!resolved.startsWith(JOBS_DIR + path.sep)) {
    throw new Error('Chemin de tâche non autorisé.');
  }
  return resolved;
}

export async function ensureJobsDir(): Promise<boolean> {
  try {
    await fs.mkdir(JOBS_DIR, { recursive: true });
    return true;
  } catch {
    return false;
  }
}

export async function saveJobToDisk(job: GenerationJobState): Promise<void> {
  const filePath = resolveJobPath(job.id);
  memoryJobsFallback.set(job.id, job);
  try {
    const dirReady = await ensureJobsDir();
    if (!dirReady) return;
    const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const serialized = JSON.stringify(job, null, 2);
    await fs.writeFile(tmpPath, serialized, 'utf8');
    await fs.rename(tmpPath, filePath);
  } catch {
    // Fallback en mémoire déjà mis à jour pour ne pas bloquer l'exécution serverless
  }
}

export async function loadJobFromDisk(jobId: string): Promise<GenerationJobState | null> {
  const filePath = resolveJobPath(jobId);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as GenerationJobState;
    memoryJobsFallback.set(jobId, parsed);
    return parsed;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      return memoryJobsFallback.get(jobId) ?? null;
    }
    return memoryJobsFallback.get(jobId) ?? null;
  }
}

export async function listAllJobsFromDisk(): Promise<GenerationJobState[]> {
  const byId = new Map<string, GenerationJobState>(memoryJobsFallback);
  try {
    const dirReady = await ensureJobsDir();
    if (dirReady) {
      const entries = await fs.readdir(JOBS_DIR, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith('.json') || entry.name === 'usage-ledger.json') {
          continue;
        }
        try {
          const fullPath = path.resolve(JOBS_DIR, entry.name);
          if (!fullPath.startsWith(JOBS_DIR + path.sep)) continue;
          const raw = await fs.readFile(fullPath, 'utf8');
          const parsed = JSON.parse(raw) as GenerationJobState;
          if (parsed && typeof parsed.id === 'string') {
            byId.set(parsed.id, parsed);
          }
        } catch {
          // Ignorer un fichier partiellement corrompu sans bloquer la liste
        }
      }
    }
  } catch {
    // Utiliser les tâches conservées en mémoire si la lecture disque échoue
  }
  const jobs = Array.from(byId.values());
  jobs.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  return jobs;
}

export async function deleteJobFromDisk(jobId: string): Promise<boolean> {
  const filePath = resolveJobPath(jobId);
  const hadMem = memoryJobsFallback.delete(jobId);
  try {
    await fs.unlink(filePath);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') return hadMem;
    return hadMem;
  }
}

export async function readUsageLedger(): Promise<Record<string, ClientUsageLedgerEntry>> {
  try {
    const dirReady = await ensureJobsDir();
    if (!dirReady) return { ...memoryUsageFallback };
    const raw = await fs.readFile(USAGE_LEDGER_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, ClientUsageLedgerEntry>;
    Object.assign(memoryUsageFallback, parsed);
    return parsed;
  } catch {
    return { ...memoryUsageFallback };
  }
}

export async function recordClientUsageInLedger(params: {
  clientId: string;
  tokens: number;
  costUsd: number;
}): Promise<ClientUsageLedgerEntry> {
  const ledger = await readUsageLedger();
  const today = new Date().toISOString().slice(0, 10);
  const existing = ledger[params.clientId];
  const sameDay = existing && existing.dailyDate === today;

  const updated: ClientUsageLedgerEntry = {
    clientId: params.clientId,
    dailyDate: today,
    requestsToday: (sameDay ? existing.requestsToday : 0) + 1,
    tokensToday: (sameDay ? existing.tokensToday : 0) + params.tokens,
    costUsdToday: Number(((sameDay ? existing.costUsdToday : 0) + params.costUsd).toFixed(6)),
    totalTokensAllTime: (existing?.totalTokensAllTime ?? 0) + params.tokens,
    totalCostUsdAllTime: Number(((existing?.totalCostUsdAllTime ?? 0) + params.costUsd).toFixed(6)),
  };

  ledger[params.clientId] = updated;
  memoryUsageFallback[params.clientId] = updated;

  try {
    const dirReady = await ensureJobsDir();
    if (dirReady) {
      const tmpPath = `${USAGE_LEDGER_FILE}.tmp-${process.pid}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
      await fs.writeFile(tmpPath, JSON.stringify(ledger, null, 2), 'utf8');
      await fs.rename(tmpPath, USAGE_LEDGER_FILE);
    }
  } catch {
    // Fallback en mémoire déjà mis à jour
  }
  return updated;
}

export async function getClientDailyUsage(clientId: string): Promise<ClientUsageLedgerEntry> {
  const ledger = await readUsageLedger();
  const today = new Date().toISOString().slice(0, 10);
  const existing = ledger[clientId];
  if (existing && existing.dailyDate === today) {
    return existing;
  }
  return {
    clientId,
    dailyDate: today,
    requestsToday: 0,
    tokensToday: 0,
    costUsdToday: existing?.costUsdToday && existing.dailyDate === today ? existing.costUsdToday : 0,
    totalTokensAllTime: existing?.totalTokensAllTime ?? 0,
    totalCostUsdAllTime: existing?.totalCostUsdAllTime ?? 0,
  };
}

