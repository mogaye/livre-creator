import crypto from 'node:crypto';
import type {
  BookDesign,
  BookOutline,
  BookRequestConfig,
  EditorialBlock,
  GeneratedChapterState,
  GenerationJobState,
  UsageRecord,
} from '../../../src/features/ai-book-creator/types/index.ts';
import { generateBookArtDirection } from '../book/artDirector.ts';
import { buildUsageRecord, estimateBookGenerationCost } from '../book/costEstimator.ts';
import { generateBookOutline } from '../book/planner.ts';
import { countWordsInEditorialBlocks, sanitizeAndValidateBlocks } from '../book/reviewer.ts';
import { writeChapterStep } from '../book/writer.ts';
import { getAIProvider } from '../providers/gemini.ts';
import { BookDesignSchema, BookOutlineSchema, BookRequestConfigSchema } from '../schemas.ts';
import {
  deleteJobFromDisk,
  listAllJobsFromDisk,
  loadJobFromDisk,
  recordClientUsageInLedger,
  saveJobToDisk,
} from './persistence.ts';

const DAILY_REQUEST_QUOTA_PER_CLIENT = 160;
const activeWorkers = new Set<string>();
const controlFlags = new Map<string, { pauseRequested: boolean; cancelRequested: boolean }>();

function recomputeAggregates(job: GenerationJobState): GenerationJobState {
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCostUsd = 0;
  for (const u of job.usageHistory) {
    totalInputTokens += u.inputTokens;
    totalOutputTokens += u.outputTokens;
    totalCostUsd += u.actualCostUsd;
  }

  let totalWordsGenerated = 0;
  let tables = 0;
  let callouts = 0;
  let charts = 0;
  let figures = 0;
  let equations = 0;

  for (const ch of job.chapters) {
    totalWordsGenerated += ch.wordCount;
    for (const block of ch.blocks) {
      if (block.type === 'table') tables++;
      else if (block.type === 'callout') callouts++;
      else if (block.type === 'chart') charts++;
      else if (block.type === 'figure') figures++;
      else if (block.type === 'equation') equations++;
    }
  }

  return {
    ...job,
    updatedAt: new Date().toISOString(),
    totalInputTokens,
    totalOutputTokens,
    totalCostUsd: Number(totalCostUsd.toFixed(6)),
    totalWordsGenerated,
    representationsCount: {
      tables,
      callouts,
      charts,
      figures,
      equations,
    },
  };
}

function syncChaptersFromOutline(
  outline: BookOutline,
  existingChapters: GeneratedChapterState[]
): GeneratedChapterState[] {
  const byId = new Map(existingChapters.map((c) => [c.chapterId, c]));
  const now = new Date().toISOString();
  return outline.chapters.map((spec) => {
    const prev = byId.get(spec.id);
    if (prev) {
      return {
        ...prev,
        number: spec.number,
        title: spec.title,
        partTitle: spec.partTitle,
      };
    }
    return {
      chapterId: spec.id,
      number: spec.number,
      title: spec.title,
      partTitle: spec.partTitle,
      status: 'pending',
      blocks: [],
      wordCount: 0,
      summaryForContinuity: '',
      factCheckNotes: [],
      attempts: 0,
      updatedAt: now,
    };
  });
}

async function appendUsage(
  job: GenerationJobState,
  record: UsageRecord
): Promise<GenerationJobState> {
  await recordClientUsageInLedger({
    clientId: job.clientId,
    tokens: record.totalTokens,
    costUsd: record.actualCostUsd,
  });
  return recomputeAggregates({
    ...job,
    usageHistory: [...job.usageHistory, record],
  });
}

export async function recoverInterruptedJobsOnBoot(): Promise<void> {
  if (process.env.VERCEL) return;
  try {
    const all = await listAllJobsFromDisk();
    for (const job of all) {
      if (job.status === 'running' || job.status === 'planning' || job.status === 'designing') {
        const paused: GenerationJobState = {
          ...job,
          status: job.outline && job.design ? 'paused' : 'draft',
          currentChapterId: null,
          chapters: job.chapters.map((ch) =>
            ch.status === 'generating'
              ? { ...ch, status: 'pending', updatedAt: new Date().toISOString() }
              : ch
          ),
          updatedAt: new Date().toISOString(),
        };
        await saveJobToDisk(paused);
      }
    }
  } catch (err) {
    console.warn('recoverInterruptedJobsOnBoot warning:', err);
  }
}

export async function createJob(clientId: string, config: BookRequestConfig): Promise<GenerationJobState> {
  const now = new Date().toISOString();
  const estimate = estimateBookGenerationCost(config, null);
  const job: GenerationJobState = {
    id: `job_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
    clientId,
    createdAt: now,
    updatedAt: now,
    status: 'draft',
    config,
    outline: null,
    design: null,
    chapters: [],
    bibliography: [],
    glossary: [],
    currentChapterId: null,
    lastError: null,
    budgetConfirmed: false,
    costEstimate: estimate,
    usageHistory: [],
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCostUsd: 0,
    totalWordsGenerated: 0,
    representationsCount: {
      tables: 0,
      callouts: 0,
      charts: 0,
      figures: 0,
      equations: 0,
    },
  };
  await saveJobToDisk(job);
  return job;
}

export async function listClientJobs(clientId: string): Promise<GenerationJobState[]> {
  const all = await listAllJobsFromDisk();
  return all.filter((j) => j.clientId === clientId);
}

export async function getClientJob(clientId: string, jobId: string): Promise<GenerationJobState> {
  const job = await loadJobFromDisk(jobId);
  if (!job || job.clientId !== clientId) {
    const err = new Error('Tâche de génération introuvable.');
    (err as Error & { statusCode?: number }).statusCode = 404;
    throw err;
  }
  return job;
}

export async function deleteClientJob(clientId: string, jobId: string): Promise<boolean> {
  const job = await getClientJob(clientId, jobId);
  controlFlags.set(job.id, { pauseRequested: false, cancelRequested: true });
  return deleteJobFromDisk(job.id);
}

export async function updateJobConfig(
  clientId: string,
  jobId: string,
  config: BookRequestConfig
): Promise<GenerationJobState> {
  const job = await getClientJob(clientId, jobId);
  const updated: GenerationJobState = {
    ...job,
    config,
    costEstimate: estimateBookGenerationCost(config, job.outline),
    updatedAt: new Date().toISOString(),
  };
  await saveJobToDisk(updated);
  return updated;
}

export async function runPlanStep(clientId: string, jobId: string): Promise<GenerationJobState> {
  let job = await getClientJob(clientId, jobId);
  job = {
    ...job,
    status: 'planning',
    lastError: null,
    updatedAt: new Date().toISOString(),
  };
  await saveJobToDisk(job);

  try {
    const provider = getAIProvider();
    const res = await generateBookOutline({
      provider,
      config: job.config,
    });

    const chapters = syncChaptersFromOutline(res.outline, job.chapters);
    const estimate = estimateBookGenerationCost(job.config, res.outline);
    const usageRec = buildUsageRecord({
      id: `use_${crypto.randomUUID().slice(0, 10)}`,
      step: 'plan',
      provider: provider.name,
      model: res.modelId,
      inputTokens: res.usage.inputTokens,
      outputTokens: res.usage.outputTokens,
      estimatedCostUsd: 0.002,
    });

    job = await appendUsage(
      {
        ...job,
        status: job.design ? 'ready' : 'planned',
        outline: res.outline,
        chapters,
        costEstimate: estimate,
      },
      usageRec
    );
    await saveJobToDisk(job);
    return job;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur lors de la génération du plan.';
    const failedJob: GenerationJobState = {
      ...job,
      status: 'draft',
      lastError: msg,
      updatedAt: new Date().toISOString(),
    };
    await saveJobToDisk(failedJob);
    throw err;
  }
}

export async function updateOutlineManual(
  clientId: string,
  jobId: string,
  rawOutline: unknown
): Promise<GenerationJobState> {
  const job = await getClientJob(clientId, jobId);
  const outline = BookOutlineSchema.parse(rawOutline);
  const chapters = syncChaptersFromOutline(outline, job.chapters);
  const updated: GenerationJobState = recomputeAggregates({
    ...job,
    outline,
    chapters,
    costEstimate: estimateBookGenerationCost(job.config, outline),
    status: job.design ? 'ready' : 'planned',
    lastError: null,
  });
  await saveJobToDisk(updated);
  return updated;
}

export async function runDesignStep(clientId: string, jobId: string): Promise<GenerationJobState> {
  let job = await getClientJob(clientId, jobId);
  if (!job.outline) {
    const err = new Error('Générez ou validez d’abord le sommaire avant la direction artistique.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const outlineSnapshot = job.outline;
  job = {
    ...job,
    status: 'designing',
    lastError: null,
    updatedAt: new Date().toISOString(),
  };
  await saveJobToDisk(job);

  try {
    const provider = getAIProvider();
    const res = await generateBookArtDirection({
      provider,
      config: job.config,
      outline: outlineSnapshot,
    });

    const usageRec = buildUsageRecord({
      id: `use_${crypto.randomUUID().slice(0, 10)}`,
      step: 'design',
      provider: provider.name,
      model: res.modelId,
      inputTokens: res.usage.inputTokens,
      outputTokens: res.usage.outputTokens,
      estimatedCostUsd: 0.001,
    });

    job = await appendUsage(
      {
        ...job,
        status: 'ready',
        design: res.design,
      },
      usageRec
    );
    await saveJobToDisk(job);
    return job;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur lors de la direction artistique.';
    const failedJob: GenerationJobState = {
      ...job,
      status: job.outline ? 'planned' : 'draft',
      lastError: msg,
      updatedAt: new Date().toISOString(),
    };
    await saveJobToDisk(failedJob);
    throw err;
  }
}

export async function updateDesignManual(
  clientId: string,
  jobId: string,
  rawDesign: unknown
): Promise<GenerationJobState> {
  const job = await getClientJob(clientId, jobId);
  const design: BookDesign = BookDesignSchema.parse(rawDesign);
  const updated: GenerationJobState = {
    ...job,
    design,
    status: job.outline ? (job.status === 'completed' ? 'completed' : 'ready') : job.status,
    updatedAt: new Date().toISOString(),
  };
  await saveJobToDisk(updated);
  return updated;
}

function mergeUniqueBibliography(
  existing: GenerationJobState['bibliography'],
  incoming: GenerationJobState['bibliography']
) {
  const seen = new Set(existing.map((b) => b.title.toLowerCase()));
  const out = [...existing];
  for (const item of incoming) {
    const k = item.title.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(item);
    }
  }
  return out.slice(0, 60);
}

function mergeUniqueGlossary(
  existing: GenerationJobState['glossary'],
  incoming: GenerationJobState['glossary']
) {
  const seen = new Set(existing.map((g) => g.term.toLowerCase()));
  const out = [...existing];
  for (const item of incoming) {
    const k = item.term.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      out.push(item);
    }
  }
  return out.slice(0, 80);
}

async function executeSingleNextChapter(
  jobId: string
): Promise<{ job: GenerationJobState | null; shouldContinue: boolean }> {
  const flags = controlFlags.get(jobId);
  let job = await loadJobFromDisk(jobId);
  if (!job || !job.outline || !job.design) {
    return { job, shouldContinue: false };
  }

  if (flags?.cancelRequested || job.status === 'cancelled') {
    job = {
      ...job,
      status: 'cancelled',
      currentChapterId: null,
      updatedAt: new Date().toISOString(),
    };
    await saveJobToDisk(job);
    return { job, shouldContinue: false };
  }

  if (flags?.pauseRequested || job.status === 'paused') {
    job = {
      ...job,
      status: 'paused',
      currentChapterId: null,
      updatedAt: new Date().toISOString(),
    };
    await saveJobToDisk(job);
    return { job, shouldContinue: false };
  }

  if (!job.budgetConfirmed && job.totalCostUsd >= job.config.maxBudgetUsd) {
    job = {
      ...job,
      status: 'awaiting-budget-confirmation',
      currentChapterId: null,
      updatedAt: new Date().toISOString(),
    };
    await saveJobToDisk(job);
    return { job, shouldContinue: false };
  }

  const nextChapter = job.chapters.find((c) => c.status === 'pending');
  if (!nextChapter) {
    const hasFailures = job.chapters.some((c) => c.status === 'failed');
    job = recomputeAggregates({
      ...job,
      status: hasFailures ? 'paused' : 'completed',
      currentChapterId: null,
    });
    await saveJobToDisk(job);
    return { job, shouldContinue: false };
  }

  const spec = job.outline.chapters.find((c) => c.id === nextChapter.chapterId);
  if (!spec) {
    return { job, shouldContinue: false };
  }

  const outlineSnapshot = job.outline;
  const designSnapshot = job.design;
  job = {
    ...job,
    status: 'running',
    currentChapterId: spec.id,
    lastError: null,
    chapters: job.chapters.map((c) =>
      c.chapterId === spec.id
        ? { ...c, status: 'generating', error: undefined, updatedAt: new Date().toISOString() }
        : c
    ),
    updatedAt: new Date().toISOString(),
  };
  await saveJobToDisk(job);

  try {
    const previousSummaries = job.chapters
      .filter((c) => c.status === 'completed' && c.chapterId !== spec.id && c.summaryForContinuity)
      .map((c) => ({
        number: c.number,
        title: c.title,
        summary: c.summaryForContinuity,
      }));

    const provider = getAIProvider();
    const result = await writeChapterStep({
      provider,
      config: job.config,
      outline: outlineSnapshot,
      design: designSnapshot,
      chapter: spec,
      previousSummaries,
    });

    const usageRec = buildUsageRecord({
      id: `use_${crypto.randomUUID().slice(0, 10)}`,
      step: 'chapter',
      chapterId: spec.id,
      provider: provider.name,
      model: result.modelId,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      estimatedCostUsd:
        (job.costEstimate?.totalEstimatedCostUsd ?? 0.02) / Math.max(1, job.chapters.length),
    });

    // Recharger les flags au cas où l'utilisateur a mis en pause pendant l'appel API
    const latestOnDisk = (await loadJobFromDisk(jobId)) ?? job;
    const latestFlags = controlFlags.get(jobId);

    const updatedChapters = latestOnDisk.chapters.map((c) =>
      c.chapterId === spec.id
        ? {
            ...c,
            status: 'completed' as const,
            blocks: result.blocks,
            wordCount: result.wordCount,
            summaryForContinuity: result.summaryForContinuity,
            factCheckNotes: result.factCheckNotes,
            error: undefined,
            attempts: c.attempts + 1,
            usage: usageRec,
            updatedAt: new Date().toISOString(),
          }
        : c
    );

    const withChapter = await appendUsage(
      {
        ...latestOnDisk,
        chapters: updatedChapters,
        bibliography: mergeUniqueBibliography(latestOnDisk.bibliography, result.bibliography),
        glossary: mergeUniqueGlossary(latestOnDisk.glossary, result.glossary),
      },
      usageRec
    );

    const hasRemainingPending = withChapter.chapters.some((c) => c.status === 'pending');
    const hasFailures = withChapter.chapters.some((c) => c.status === 'failed');

    let nextStatus = withChapter.status;
    if (latestFlags?.cancelRequested || latestOnDisk.status === 'cancelled') {
      nextStatus = 'cancelled';
    } else if (latestFlags?.pauseRequested || latestOnDisk.status === 'paused') {
      nextStatus = 'paused';
    } else if (!hasRemainingPending) {
      nextStatus = hasFailures ? 'paused' : 'completed';
    } else if (!withChapter.budgetConfirmed && withChapter.totalCostUsd >= withChapter.config.maxBudgetUsd) {
      nextStatus = 'awaiting-budget-confirmation';
    } else {
      nextStatus = 'running';
    }

    const finalized: GenerationJobState = {
      ...withChapter,
      status: nextStatus,
      currentChapterId: null,
      updatedAt: new Date().toISOString(),
    };

    await saveJobToDisk(finalized);
    return { job: finalized, shouldContinue: nextStatus === 'running' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur lors de la rédaction du chapitre.';
    const latestOnDisk = (await loadJobFromDisk(jobId)) ?? job;
    const updatedChapters = latestOnDisk.chapters.map((c) =>
      c.chapterId === spec.id
        ? {
            ...c,
            status: 'failed' as const,
            error: msg,
            attempts: c.attempts + 1,
            updatedAt: new Date().toISOString(),
          }
        : c
    );
    const failedState = recomputeAggregates({
      ...latestOnDisk,
      chapters: updatedChapters,
      lastError: msg,
      status: 'paused',
      currentChapterId: null,
    });
    await saveJobToDisk(failedState);
    return { job: failedState, shouldContinue: false };
  }
}

async function runGenerationLoop(jobId: string): Promise<void> {
  if (activeWorkers.has(jobId)) return;
  activeWorkers.add(jobId);
  controlFlags.set(jobId, { pauseRequested: false, cancelRequested: false });

  try {
    while (true) {
      const { shouldContinue } = await executeSingleNextChapter(jobId);
      if (!shouldContinue) break;
    }
  } finally {
    activeWorkers.delete(jobId);
  }
}

export async function runNextChapterStep(clientId: string, jobId: string): Promise<GenerationJobState> {
  const existing = await getClientJob(clientId, jobId);
  if (!existing.outline || !existing.design) {
    const err = new Error('Le sommaire et la direction artistique doivent être prêts avant la rédaction.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  const { job } = await executeSingleNextChapter(existing.id);
  return job ?? existing;
}

export async function restoreJobSnapshot(
  clientId: string,
  rawJob: unknown
): Promise<GenerationJobState> {
  if (!rawJob || typeof rawJob !== 'object') {
    const err = new Error('Instantané de tâche invalide.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  const obj = rawJob as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
    const err = new Error('Identifiant de tâche invalide pour la restauration.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  // Si la tâche existe déjà sur disque pour un autre client, ne pas écraser
  const onDisk = await loadJobFromDisk(id);
  if (onDisk && onDisk.clientId !== clientId) {
    const err = new Error('Accès non autorisé à cette tâche.');
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }

  const config = BookRequestConfigSchema.parse(obj.config);
  const outline = obj.outline ? BookOutlineSchema.parse(obj.outline) : null;
  const design = obj.design ? BookDesignSchema.parse(obj.design) : null;
  const now = new Date().toISOString();

  const rawChapters = Array.isArray(obj.chapters) ? obj.chapters : [];
  const chapters: GeneratedChapterState[] = rawChapters
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((ch, idx) => {
      const blocks = Array.isArray(ch.blocks) ? sanitizeAndValidateBlocks(ch.blocks) : [];
      const rawStatus = typeof ch.status === 'string' ? ch.status : 'pending';
      const status: GeneratedChapterState['status'] =
        rawStatus === 'completed' && blocks.length > 0
          ? 'completed'
          : rawStatus === 'failed'
            ? 'failed'
            : 'pending';
      return {
        chapterId: typeof ch.chapterId === 'string' && ch.chapterId ? ch.chapterId : `ch-${idx + 1}`,
        number: typeof ch.number === 'string' && ch.number ? ch.number : String(idx + 1),
        title: typeof ch.title === 'string' && ch.title ? ch.title.slice(0, 200) : `Chapitre ${idx + 1}`,
        partTitle: typeof ch.partTitle === 'string' ? ch.partTitle.slice(0, 160) : undefined,
        status,
        blocks,
        wordCount: blocks.length > 0 ? countWordsInEditorialBlocks(blocks) : 0,
        summaryForContinuity:
          typeof ch.summaryForContinuity === 'string' ? ch.summaryForContinuity.slice(0, 1200) : '',
        factCheckNotes: Array.isArray(ch.factCheckNotes)
          ? ch.factCheckNotes.filter((n): n is string => typeof n === 'string').slice(0, 12)
          : [],
        error: typeof ch.error === 'string' ? ch.error.slice(0, 400) : undefined,
        attempts: typeof ch.attempts === 'number' && Number.isFinite(ch.attempts) ? ch.attempts : 0,
        updatedAt: typeof ch.updatedAt === 'string' ? ch.updatedAt : now,
      };
    });

  const allowedStatuses = new Set<GenerationJobState['status']>([
    'draft',
    'planned',
    'ready',
    'running',
    'paused',
    'awaiting-budget-confirmation',
    'completed',
    'cancelled',
    'failed',
  ]);
  const rawStatus = typeof obj.status === 'string' ? (obj.status as GenerationJobState['status']) : 'draft';
  let status: GenerationJobState['status'] = allowedStatuses.has(rawStatus) ? rawStatus : 'draft';
  if (status === 'planning') status = 'draft';
  if (status === 'designing') status = outline ? 'planned' : 'draft';
  if (status === 'running' && (!outline || !design)) {
    status = outline ? 'planned' : 'draft';
  }

  const usageHistory: UsageRecord[] = Array.isArray(obj.usageHistory)
    ? obj.usageHistory
        .filter((u): u is Record<string, unknown> => Boolean(u && typeof u === 'object'))
        .slice(0, 120)
        .map((u, idx) => ({
          id: typeof u.id === 'string' ? u.id.slice(0, 40) : `use_${idx}`,
          timestamp: typeof u.timestamp === 'string' ? u.timestamp : now,
          step:
            u.step === 'plan' || u.step === 'design' || u.step === 'chapter' || u.step === 'review'
              ? u.step
              : 'chapter',
          chapterId: typeof u.chapterId === 'string' ? u.chapterId.slice(0, 60) : undefined,
          provider: typeof u.provider === 'string' ? u.provider.slice(0, 40) : 'gemini',
          model: typeof u.model === 'string' ? u.model.slice(0, 80) : 'economical',
          inputTokens: typeof u.inputTokens === 'number' && Number.isFinite(u.inputTokens) ? Math.max(0, u.inputTokens) : 0,
          outputTokens: typeof u.outputTokens === 'number' && Number.isFinite(u.outputTokens) ? Math.max(0, u.outputTokens) : 0,
          totalTokens: typeof u.totalTokens === 'number' && Number.isFinite(u.totalTokens) ? Math.max(0, u.totalTokens) : 0,
          imageCalls: typeof u.imageCalls === 'number' && Number.isFinite(u.imageCalls) ? Math.max(0, u.imageCalls) : 0,
          searchCalls: typeof u.searchCalls === 'number' && Number.isFinite(u.searchCalls) ? Math.max(0, u.searchCalls) : 0,
          estimatedCostUsd:
            typeof u.estimatedCostUsd === 'number' && Number.isFinite(u.estimatedCostUsd)
              ? Math.max(0, u.estimatedCostUsd)
              : 0,
          actualCostUsd:
            typeof u.actualCostUsd === 'number' && Number.isFinite(u.actualCostUsd)
              ? Math.max(0, u.actualCostUsd)
              : 0,
        }))
    : [];

  const bibliography: GenerationJobState['bibliography'] = Array.isArray(obj.bibliography)
    ? obj.bibliography
        .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object' && typeof b.title === 'string'))
        .slice(0, 60)
        .map((b, idx) => ({
          key: typeof b.key === 'string' ? b.key.slice(0, 40) : `REF${idx + 1}`,
          author: typeof b.author === 'string' ? b.author.slice(0, 160) : 'Auteur',
          title: String(b.title).slice(0, 240),
          year: typeof b.year === 'string' ? b.year.slice(0, 20) : '',
          publisher: typeof b.publisher === 'string' ? b.publisher.slice(0, 160) : undefined,
          url: typeof b.url === 'string' ? b.url.slice(0, 300) : undefined,
        }))
    : [];

  const glossary: GenerationJobState['glossary'] = Array.isArray(obj.glossary)
    ? obj.glossary
        .filter(
          (g): g is Record<string, unknown> =>
            Boolean(g && typeof g === 'object' && typeof g.term === 'string' && typeof g.definition === 'string')
        )
        .slice(0, 80)
        .map((g) => ({
          term: String(g.term).slice(0, 120),
          definition: String(g.definition).slice(0, 600),
        }))
    : [];

  const restored = recomputeAggregates({
    id,
    clientId,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    updatedAt: now,
    status,
    config,
    outline,
    design,
    chapters: outline ? syncChaptersFromOutline(outline, chapters) : chapters,
    bibliography,
    glossary,
    currentChapterId: null,
    lastError: typeof obj.lastError === 'string' ? obj.lastError.slice(0, 500) : null,
    budgetConfirmed: Boolean(obj.budgetConfirmed),
    costEstimate: estimateBookGenerationCost(config, outline),
    usageHistory,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCostUsd: 0,
    totalWordsGenerated: 0,
    representationsCount: {
      tables: 0,
      callouts: 0,
      charts: 0,
      figures: 0,
      equations: 0,
    },
  });

  await saveJobToDisk(restored);
  return restored;
}

export async function startGeneration(
  clientId: string,
  jobId: string,
  opts?: { budgetConfirmed?: boolean; serverlessMode?: boolean }
): Promise<GenerationJobState> {
  let job = await getClientJob(clientId, jobId);
  if (!job.outline || !job.design) {
    const err = new Error('Le sommaire et la direction artistique doivent être prêts avant la rédaction.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const estimate = estimateBookGenerationCost(job.config, job.outline);
  const confirmed = Boolean(opts?.budgetConfirmed ?? job.budgetConfirmed);

  if (estimate.exceedsBudget && !confirmed) {
    job = {
      ...job,
      costEstimate: estimate,
      status: 'awaiting-budget-confirmation',
      updatedAt: new Date().toISOString(),
    };
    await saveJobToDisk(job);
    return job;
  }

  controlFlags.set(job.id, { pauseRequested: false, cancelRequested: false });
  job = {
    ...job,
    costEstimate: estimate,
    budgetConfirmed: confirmed,
    status: 'running',
    lastError: null,
    updatedAt: new Date().toISOString(),
  };
  await saveJobToDisk(job);

  const useServerless = opts?.serverlessMode ?? Boolean(process.env.VERCEL);
  if (!useServerless) {
    void runGenerationLoop(job.id);
  }
  return job;
}

export async function confirmJobBudget(
  clientId: string,
  jobId: string,
  opts?: { serverlessMode?: boolean }
): Promise<GenerationJobState> {
  return startGeneration(clientId, jobId, {
    budgetConfirmed: true,
    serverlessMode: opts?.serverlessMode,
  });
}

export async function pauseGeneration(clientId: string, jobId: string): Promise<GenerationJobState> {
  const job = await getClientJob(clientId, jobId);
  controlFlags.set(job.id, { pauseRequested: true, cancelRequested: false });
  const updated: GenerationJobState = {
    ...job,
    status: 'paused',
    currentChapterId: null,
    updatedAt: new Date().toISOString(),
  };
  await saveJobToDisk(updated);
  return updated;
}

export async function resumeGeneration(
  clientId: string,
  jobId: string,
  opts?: { serverlessMode?: boolean }
): Promise<GenerationJobState> {
  const job = await getClientJob(clientId, jobId);
  controlFlags.set(job.id, { pauseRequested: false, cancelRequested: false });
  const resetFailed = job.chapters.map((c) =>
    c.status === 'failed' || c.status === 'generating'
      ? { ...c, status: 'pending' as const, error: undefined }
      : c
  );
  const updated: GenerationJobState = {
    ...job,
    chapters: resetFailed,
    status: 'running',
    lastError: null,
    updatedAt: new Date().toISOString(),
  };
  await saveJobToDisk(updated);

  const useServerless = opts?.serverlessMode ?? Boolean(process.env.VERCEL);
  if (!useServerless) {
    void runGenerationLoop(job.id);
  }
  return updated;
}

export async function cancelGeneration(clientId: string, jobId: string): Promise<GenerationJobState> {
  const job = await getClientJob(clientId, jobId);
  controlFlags.set(job.id, { pauseRequested: false, cancelRequested: true });
  const updated: GenerationJobState = {
    ...job,
    status: 'cancelled',
    currentChapterId: null,
    updatedAt: new Date().toISOString(),
  };
  await saveJobToDisk(updated);
  return updated;
}

export async function regenerateSingleChapter(
  clientId: string,
  jobId: string,
  chapterId: string,
  customGuidance?: string
): Promise<GenerationJobState> {
  let job = await getClientJob(clientId, jobId);
  if (!job.outline || !job.design) {
    const err = new Error('Plan ou direction artistique manquants.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  const spec = job.outline.chapters.find((c) => c.id === chapterId);
  if (!spec) {
    const err = new Error('Chapitre introuvable.');
    (err as Error & { statusCode?: number }).statusCode = 404;
    throw err;
  }

  const outlineSnapshot = job.outline;
  const designSnapshot = job.design;
  job = {
    ...job,
    currentChapterId: spec.id,
    lastError: null,
    chapters: job.chapters.map((c) =>
      c.chapterId === spec.id ? { ...c, status: 'generating', error: undefined } : c
    ),
    updatedAt: new Date().toISOString(),
  };
  await saveJobToDisk(job);

  try {
    const previousSummaries = job.chapters
      .filter((c) => c.status === 'completed' && c.chapterId !== spec.id && c.summaryForContinuity)
      .map((c) => ({ number: c.number, title: c.title, summary: c.summaryForContinuity }));

    const provider = getAIProvider();
    const result = await writeChapterStep({
      provider,
      config: job.config,
      outline: outlineSnapshot,
      design: designSnapshot,
      chapter: spec,
      previousSummaries,
      customGuidance,
    });

    const usageRec = buildUsageRecord({
      id: `use_${crypto.randomUUID().slice(0, 10)}`,
      step: 'chapter',
      chapterId: spec.id,
      provider: provider.name,
      model: result.modelId,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      estimatedCostUsd: 0.01,
    });

    const chapters = job.chapters.map((c) =>
      c.chapterId === spec.id
        ? {
            ...c,
            status: 'completed' as const,
            blocks: result.blocks,
            wordCount: result.wordCount,
            summaryForContinuity: result.summaryForContinuity,
            factCheckNotes: result.factCheckNotes,
            error: undefined,
            attempts: c.attempts + 1,
            usage: usageRec,
            updatedAt: new Date().toISOString(),
          }
        : c
    );

    const allCompleted = chapters.every((c) => c.status === 'completed');
    job = await appendUsage(
      {
        ...job,
        chapters,
        currentChapterId: null,
        status: allCompleted ? 'completed' : job.status === 'running' ? 'running' : 'paused',
        bibliography: mergeUniqueBibliography(job.bibliography, result.bibliography),
        glossary: mergeUniqueGlossary(job.glossary, result.glossary),
      },
      usageRec
    );
    await saveJobToDisk(job);
    return job;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur lors de la régénération du chapitre.';
    const failed = recomputeAggregates({
      ...job,
      currentChapterId: null,
      lastError: msg,
      chapters: job.chapters.map((c) =>
        c.chapterId === spec.id
          ? { ...c, status: 'failed', error: msg, attempts: c.attempts + 1, updatedAt: new Date().toISOString() }
          : c
      ),
    });
    await saveJobToDisk(failed);
    throw err;
  }
}

export async function updateChapterManual(
  clientId: string,
  jobId: string,
  chapterId: string,
  payload: { title?: string; blocks: EditorialBlock[] }
): Promise<GenerationJobState> {
  const job = await getClientJob(clientId, jobId);
  const validatedBlocks = sanitizeAndValidateBlocks(payload.blocks);
  if (validatedBlocks.length === 0) {
    const err = new Error('Le chapitre doit contenir au moins un bloc valide.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  const wordCount = countWordsInEditorialBlocks(validatedBlocks);
  const now = new Date().toISOString();

  const updatedOutline = job.outline
    ? {
        ...job.outline,
        chapters: job.outline.chapters.map((c) =>
          c.id === chapterId && payload.title ? { ...c, title: payload.title.trim().slice(0, 200) } : c
        ),
      }
    : null;

  const updated: GenerationJobState = recomputeAggregates({
    ...job,
    outline: updatedOutline,
    chapters: job.chapters.map((c) =>
      c.chapterId === chapterId
        ? {
            ...c,
            title: payload.title ? payload.title.trim().slice(0, 200) : c.title,
            blocks: validatedBlocks,
            wordCount,
            status: 'completed',
            updatedAt: now,
          }
        : c
    ),
  });
  await saveJobToDisk(updated);
  return updated;
}

export { DAILY_REQUEST_QUOTA_PER_CLIENT };
