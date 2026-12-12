import type {
  BookOutline,
  BookRequestConfig,
  CostEstimate,
  UsageRecord,
} from '../../../src/features/ai-book-creator/types/index.ts';
import { GEMINI_PRICING_DOCS_URL, getModelSpec, getModelSpecById } from '../models.ts';

export function calculateActualCostUsd(
  modelId: string,
  inputTokens: number,
  outputTokens: number
): number {
  const spec = getModelSpecById(modelId);
  const inputCost = (Math.max(0, inputTokens) / 1_000_000) * spec.inputUsdPerMillion;
  const outputCost = (Math.max(0, outputTokens) / 1_000_000) * spec.outputUsdPerMillion;
  return Number((inputCost + outputCost).toFixed(6));
}

export function estimateBookGenerationCost(
  config: BookRequestConfig,
  outline?: BookOutline | null
): CostEstimate {
  const spec = getModelSpec(config.modelTier);
  const chapterCount =
    outline?.chapters.length ?? Math.max(3, Math.min(24, Math.round(config.targetPages / 12)));
  const totalWords = outline?.totalTargetWords ?? config.targetWords;

  // ~1.38 tokens par mot en français + structure JSON éditoriale
  const baseOutputTokens = Math.round(totalWords * 1.45);
  const planAndDesignOutputTokens = 2600;
  const visualMultiplier =
    config.visualMode === 'text-only' ? 1.0 : config.visualMode === 'smart-representations' ? 1.16 : 1.28;

  const estimatedOutputTokens = Math.round(baseOutputTokens * visualMultiplier + planAndDesignOutputTokens);

  // Chaque chapitre reçoit le contexte du plan + consignes + résumé de continuité (~2400 tokens/appel)
  const promptOverheadPerChapter = 2400 + Math.min(2500, Math.round((config.referenceText?.length ?? 0) / 4));
  const estimatedInputTokens = 3200 + chapterCount * promptOverheadPerChapter;

  const totalEditorialCost =
    (estimatedInputTokens / 1_000_000) * spec.inputUsdPerMillion +
    (baseOutputTokens / 1_000_000) * spec.outputUsdPerMillion +
    (planAndDesignOutputTokens / 1_000_000) * spec.outputUsdPerMillion;

  const representationsTokens = Math.max(0, estimatedOutputTokens - baseOutputTokens - planAndDesignOutputTokens);
  const representationsCostUsd = Number(
    ((representationsTokens / 1_000_000) * spec.outputUsdPerMillion).toFixed(6)
  );
  const editorialCostUsd = Number(totalEditorialCost.toFixed(6));
  const totalEstimatedCostUsd = Number((editorialCostUsd + representationsCostUsd).toFixed(6));

  return {
    provider: spec.provider,
    modelId: spec.id,
    modelLabel: spec.label,
    estimatedInputTokens,
    estimatedOutputTokens,
    editorialCostUsd,
    representationsCostUsd,
    imageCostUsd: 0,
    totalEstimatedCostUsd,
    chapterCount,
    maxBudgetUsd: config.maxBudgetUsd,
    exceedsBudget: totalEstimatedCostUsd > config.maxBudgetUsd,
    pricingNote: `Estimation indicative (couvertures typographiques, graphiques natifs et figures SVG sans génération d’images raster). Tarifs officiels susceptibles d’évoluer : ${GEMINI_PRICING_DOCS_URL}`,
  };
}

export function buildUsageRecord(params: {
  id: string;
  step: UsageRecord['step'];
  chapterId?: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
}): UsageRecord {
  const totalTokens = params.inputTokens + params.outputTokens;
  const actualCostUsd = calculateActualCostUsd(params.model, params.inputTokens, params.outputTokens);
  return {
    id: params.id,
    step: params.step,
    chapterId: params.chapterId,
    provider: params.provider,
    model: params.model,
    inputTokens: params.inputTokens,
    outputTokens: params.outputTokens,
    totalTokens,
    imageCalls: 0,
    searchCalls: 0,
    estimatedCostUsd: params.estimatedCostUsd,
    actualCostUsd,
    timestamp: new Date().toISOString(),
  };
}
