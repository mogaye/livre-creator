import type {
  BookDesign,
  BookOutline,
  BookRequestConfig,
  CostEstimate,
  EditorialBlock,
  GenerationJobState,
} from '../types/index.ts';

const CLIENT_ID_STORAGE_KEY = 'bs_ai_book_client_id';
const ACTIVE_JOB_STORAGE_KEY = 'bs_ai_book_active_job_id';
const JOBS_CACHE_STORAGE_KEY = 'bs_ai_book_jobs_cache_v1';

export interface ServerAiStatusResponse {
  clientId: string;
  serverless?: boolean;
  provider: {
    provider: string;
    configured: boolean;
    defaultEconomicalModel: string;
    defaultStandardModel: string;
    message: string;
  };
  models: {
    economical: {
      id: string;
      label: string;
      description: string;
      inputUsdPerMillion: number;
      outputUsdPerMillion: number;
    };
    standard: {
      id: string;
      label: string;
      description: string;
      inputUsdPerMillion: number;
      outputUsdPerMillion: number;
    };
  };
  pricingDocsUrl: string;
  quota: {
    dailyRequestLimit: number;
    requestsToday: number;
    tokensToday: number;
    costUsdToday: number;
  };
}

function getOrCreateLocalClientId(): string {
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated = `cli_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
    window.localStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'cli_bookstudio_session';
  }
}

export function getSavedActiveJobId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_JOB_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setSavedActiveJobId(jobId: string | null): void {
  try {
    if (!jobId) {
      window.localStorage.removeItem(ACTIVE_JOB_STORAGE_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_JOB_STORAGE_KEY, jobId);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function isValidJobSnapshot(value: unknown): value is GenerationJobState {
  return Boolean(
    value &&
      typeof value === 'object' &&
      typeof (value as GenerationJobState).id === 'string' &&
      (value as GenerationJobState).id.trim().length > 0
  );
}

function readCachedJobsMap(): Record<string, GenerationJobState> {
  try {
    const raw = window.localStorage.getItem(JOBS_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, GenerationJobState> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (isValidJobSnapshot(v)) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeCachedJobsMap(map: Record<string, GenerationJobState>): void {
  try {
    const entries = Object.entries(map)
      .filter((entry): entry is [string, GenerationJobState] => isValidJobSnapshot(entry[1]))
      .sort((a, b) => (b[1].updatedAt || '').localeCompare(a[1].updatedAt || ''))
      .slice(0, 12);
    window.localStorage.setItem(JOBS_CACHE_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveJobSnapshotToLocalCache(job: GenerationJobState | null | undefined): void {
  if (!isValidJobSnapshot(job)) return;
  const map = readCachedJobsMap();
  map[job.id] = job;
  writeCachedJobsMap(map);
}

function removeJobFromLocalCache(jobId: string): void {
  const map = readCachedJobsMap();
  if (jobId in map) {
    delete map[jobId];
    writeCachedJobsMap(map);
  }
}

export function getCachedJobSnapshots(): GenerationJobState[] {
  return Object.values(readCachedJobsMap()).sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
}

async function rawFetchJson<T>(
  url: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; isJson: boolean; data: T & Record<string, unknown> }> {
  const clientId = getOrCreateLocalClientId();
  const headers = new Headers(init?.headers || {});
  headers.set('x-bs-client-id', clientId);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await response.text().catch(() => '');
  let parsed: unknown = null;
  let isJson = false;
  if (text.trim().length > 0) {
    try {
      parsed = JSON.parse(text);
      isJson = Boolean(parsed && typeof parsed === 'object');
    } catch {
      isJson = false;
    }
  }
  const data = (isJson ? parsed : {}) as T & Record<string, unknown>;
  return { ok: response.ok, status: response.status, isJson, data };
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const { ok, status, isJson, data } = await rawFetchJson<T>(url, init);
  if (!ok) {
    const msg =
      typeof data.error === 'string' && data.error.trim()
        ? data.error
        : status === 504 || status === 502 || status === 408
          ? `Le délai de réponse serveur a été dépassé (${status}). Réessayez.`
          : `Erreur serveur (${status})`;
    throw new Error(msg);
  }
  if (!isJson) {
    throw new Error(`Réponse inattendue du serveur (${status}). Vérifiez votre connexion et réessayez.`);
  }
  return data;
}

async function requestJobWithSyncRetry(
  jobId: string,
  url: string,
  init?: RequestInit
): Promise<GenerationJobState> {
  let attempt = await rawFetchJson<{ job?: GenerationJobState }>(url, init);

  if (!attempt.ok && attempt.status === 404) {
    const cached = readCachedJobsMap()[jobId];
    if (cached) {
      const syncRes = await rawFetchJson<{ job?: GenerationJobState }>(
        `/api/ai-book/jobs/${encodeURIComponent(jobId)}/sync`,
        {
          method: 'POST',
          body: JSON.stringify({ job: cached }),
        }
      );
      if (syncRes.ok && isValidJobSnapshot(syncRes.data.job)) {
        saveJobSnapshotToLocalCache(syncRes.data.job);
        attempt = await rawFetchJson<{ job?: GenerationJobState }>(url, init);
      }
    }
  }

  if (!attempt.ok) {
    const msg =
      typeof attempt.data.error === 'string' && attempt.data.error.trim()
        ? attempt.data.error
        : attempt.status === 504 || attempt.status === 502 || attempt.status === 408
          ? `Le délai de génération serveur a été dépassé (${attempt.status}). Réessayez ou réduisez le nombre de chapitres.`
          : `Erreur serveur (${attempt.status})`;
    throw new Error(msg);
  }

  if (!attempt.isJson || !isValidJobSnapshot(attempt.data.job)) {
    throw new Error(
      'Réponse serveur incomplète : la tâche de génération est absente. Rechargez ou relancez la requête.'
    );
  }

  saveJobSnapshotToLocalCache(attempt.data.job);
  return attempt.data.job;
}

export async function fetchAiBookStatus(): Promise<ServerAiStatusResponse> {
  return requestJson<ServerAiStatusResponse>('/api/ai-book/status');
}

export async function estimateAiBookCost(
  config: BookRequestConfig,
  outline?: BookOutline | null
): Promise<CostEstimate> {
  const res = await requestJson<{ estimate: CostEstimate }>('/api/ai-book/estimate', {
    method: 'POST',
    body: JSON.stringify({ config, outline }),
  });
  return res.estimate;
}

export async function listAiBookJobs(): Promise<GenerationJobState[]> {
  const cached = getCachedJobSnapshots();
  try {
    const res = await requestJson<{ jobs?: GenerationJobState[] }>('/api/ai-book/jobs');
    const byId = new Map<string, GenerationJobState>();
    for (const item of cached) {
      if (isValidJobSnapshot(item)) {
        byId.set(item.id, item);
      }
    }
    const serverJobs = Array.isArray(res.jobs) ? res.jobs : [];
    for (const item of serverJobs) {
      if (isValidJobSnapshot(item)) {
        byId.set(item.id, item);
        saveJobSnapshotToLocalCache(item);
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || '')
    );
  } catch (err) {
    if (cached.length > 0) return cached;
    throw err;
  }
}

export async function createAiBookJob(config: BookRequestConfig): Promise<GenerationJobState> {
  const res = await requestJson<{ job?: GenerationJobState }>('/api/ai-book/jobs', {
    method: 'POST',
    body: JSON.stringify({ config }),
  });
  if (!isValidJobSnapshot(res.job)) {
    throw new Error('Réponse serveur invalide lors de la création du projet IA.');
  }
  saveJobSnapshotToLocalCache(res.job);
  setSavedActiveJobId(res.job.id);
  return res.job;
}

export async function getAiBookJob(jobId: string): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(jobId, `/api/ai-book/jobs/${encodeURIComponent(jobId)}`);
}

export async function updateAiBookJobConfig(
  jobId: string,
  config: BookRequestConfig
): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(jobId, `/api/ai-book/jobs/${encodeURIComponent(jobId)}/config`, {
    method: 'PATCH',
    body: JSON.stringify({ config }),
  });
}

export async function deleteAiBookJob(jobId: string): Promise<void> {
  const res = await rawFetchJson<{ deleted: boolean }>(
    `/api/ai-book/jobs/${encodeURIComponent(jobId)}`,
    { method: 'DELETE' }
  );
  if (!res.ok && res.status !== 404) {
    const msg =
      typeof res.data.error === 'string' && res.data.error.trim()
        ? res.data.error
        : `Erreur serveur (${res.status})`;
    throw new Error(msg);
  }
  removeJobFromLocalCache(jobId);
  if (getSavedActiveJobId() === jobId) {
    setSavedActiveJobId(null);
  }
}

export async function generateJobOutline(jobId: string): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(jobId, `/api/ai-book/jobs/${encodeURIComponent(jobId)}/plan`, {
    method: 'POST',
  });
}

export async function saveJobOutline(jobId: string, outline: BookOutline): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(jobId, `/api/ai-book/jobs/${encodeURIComponent(jobId)}/outline`, {
    method: 'PUT',
    body: JSON.stringify({ outline }),
  });
}

export async function generateJobDesign(jobId: string): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(jobId, `/api/ai-book/jobs/${encodeURIComponent(jobId)}/design`, {
    method: 'POST',
  });
}

export async function saveJobDesign(jobId: string, design: BookDesign): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(jobId, `/api/ai-book/jobs/${encodeURIComponent(jobId)}/design`, {
    method: 'PUT',
    body: JSON.stringify({ design }),
  });
}

export async function startJobGeneration(
  jobId: string,
  budgetConfirmed = false
): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(jobId, `/api/ai-book/jobs/${encodeURIComponent(jobId)}/start`, {
    method: 'POST',
    body: JSON.stringify({ budgetConfirmed }),
  });
}

export async function runNextJobChapter(jobId: string): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(
    jobId,
    `/api/ai-book/jobs/${encodeURIComponent(jobId)}/next-chapter`,
    { method: 'POST' }
  );
}

export async function confirmJobBudgetAndStart(jobId: string): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(
    jobId,
    `/api/ai-book/jobs/${encodeURIComponent(jobId)}/confirm-budget`,
    { method: 'POST' }
  );
}

export async function pauseJobGeneration(jobId: string): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(jobId, `/api/ai-book/jobs/${encodeURIComponent(jobId)}/pause`, {
    method: 'POST',
  });
}

export async function resumeJobGeneration(jobId: string): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(jobId, `/api/ai-book/jobs/${encodeURIComponent(jobId)}/resume`, {
    method: 'POST',
  });
}

export async function cancelJobGeneration(jobId: string): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(jobId, `/api/ai-book/jobs/${encodeURIComponent(jobId)}/cancel`, {
    method: 'POST',
  });
}

export async function regenerateJobChapter(
  jobId: string,
  chapterId: string,
  guidance?: string
): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(
    jobId,
    `/api/ai-book/jobs/${encodeURIComponent(jobId)}/chapters/${encodeURIComponent(chapterId)}/regenerate`,
    {
      method: 'POST',
      body: JSON.stringify({ guidance }),
    }
  );
}

export async function updateJobChapterManual(
  jobId: string,
  chapterId: string,
  payload: { title?: string; blocks: EditorialBlock[] }
): Promise<GenerationJobState> {
  return requestJobWithSyncRetry(
    jobId,
    `/api/ai-book/jobs/${encodeURIComponent(jobId)}/chapters/${encodeURIComponent(chapterId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}
