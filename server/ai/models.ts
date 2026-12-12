import type { AIModelTier } from '../../src/features/ai-book-creator/types/index.ts';

export const GEMINI_PRICING_DOCS_URL = 'https://ai.google.dev/gemini-api/docs/pricing';
export const AI_STUDIO_KEY_URL = 'https://aistudio.google.com/';

export interface ModelSpec {
  id: string;
  tier: AIModelTier;
  label: string;
  provider: 'gemini';
  description: string;
  inputUsdPerMillion: number;
  outputUsdPerMillion: number;
  supportsThinkingBudget: boolean;
  supportsThinkingLevel: boolean;
  supportsSamplingTuning: boolean;
}

/**
 * Registre centralisé des modèles IA côté serveur.
 * Toute mise à jour de modèle ou de grille tarifaire se fait exclusivement ici.
 */
export const SERVER_MODELS: Record<AIModelTier, ModelSpec> = {
  economical: {
    id: 'gemini-3.5-flash-lite',
    tier: 'economical',
    label: 'Gemini Économique (gemini-3.5-flash-lite)',
    provider: 'gemini',
    description: 'Rapide et économique pour la planification, la structuration et les livres courts ou standards.',
    inputUsdPerMillion: 0.1,
    outputUsdPerMillion: 0.4,
    supportsThinkingBudget: false,
    supportsThinkingLevel: false,
    supportsSamplingTuning: true,
  },
  standard: {
    id: 'gemini-4-hydrogen',
    tier: 'standard',
    label: 'Gemini Éditorial Avancé (gemini-4-hydrogen)',
    provider: 'gemini',
    description: 'Raisonnement approfondi, rédaction longue cohérente et direction artistique éditoriale avancée.',
    inputUsdPerMillion: 0.5,
    outputUsdPerMillion: 3.0,
    supportsThinkingBudget: false,
    supportsThinkingLevel: true,
    supportsSamplingTuning: false,
  },
};

export function getModelSpec(tier: AIModelTier): ModelSpec {
  return SERVER_MODELS[tier] ?? SERVER_MODELS.economical;
}

export function getModelSpecById(modelId: string): ModelSpec {
  if (modelId === SERVER_MODELS.standard.id) return SERVER_MODELS.standard;
  return SERVER_MODELS.economical;
}
