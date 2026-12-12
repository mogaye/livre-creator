import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { getModelSpec, SERVER_MODELS } from '../models.ts';
import {
  AIProviderError,
  type AIProvider,
  type AIProviderStatus,
  type AIStructuredRequest,
  type AIStructuredResponse,
  type AIThinkingLevel,
} from './AIProvider.ts';

function toGeminiThinkingLevel(level?: AIThinkingLevel): ThinkingLevel {
  switch (level) {
    case 'LOW':
      return ThinkingLevel.LOW;
    case 'HIGH':
      return ThinkingLevel.HIGH;
    case 'XHIGH':
      return ThinkingLevel.HIGH;
    case 'MEDIUM':
    default:
      return ThinkingLevel.MEDIUM;
  }
}

const TRANSIENT_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractStatusCode(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as Record<string, unknown>;
  if (typeof e.status === 'number') return e.status;
  if (typeof e.statusCode === 'number') return e.statusCode;
  if (e.cause && typeof e.cause === 'object') {
    const c = e.cause as Record<string, unknown>;
    if (typeof c.status === 'number') return c.status;
  }
  const msg = typeof e.message === 'string' ? e.message : '';
  if (msg.includes('429') || msg.toLowerCase().includes('resource_exhausted')) return 429;
  if (msg.includes('503') || msg.toLowerCase().includes('unavailable')) return 503;
  if (msg.includes('401') || msg.includes('403') || msg.toLowerCase().includes('api key')) return 401;
  return undefined;
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new AIProviderError('Le modèle IA a retourné une réponse vide.', {
      statusCode: 502,
      code: 'EMPTY_MODEL_RESPONSE',
      retryable: true,
    });
  }

  try {
    return JSON.parse(trimmed);
  } catch {
    // Nettoyer d'éventuelles balises markdown ```json ... ```
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        // Poursuivre vers l'extraction par accolades
      }
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      } catch {
        // Echec final
      }
    }
    throw new AIProviderError('Réponse JSON invalide reçue du modèle IA.', {
      statusCode: 502,
      code: 'INVALID_JSON_RESPONSE',
      retryable: true,
    });
  }
}

function parseJsonObjectSafe(raw: string): unknown {
  const parsed = extractJsonObject(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new AIProviderError('Réponse JSON inattendue reçue du modèle IA.', {
      statusCode: 502,
      code: 'INVALID_JSON_RESPONSE',
      retryable: true,
    });
  }
  return parsed;
}

export class GeminiAIProvider implements AIProvider {
  readonly name = 'gemini';

  private getApiKey(): string {
    const key = (process.env.GEMINI_API_KEY || '').trim();
    if (!key) {
      throw new AIProviderError(
        'Clé serveur GEMINI_API_KEY non configurée. Ajoutez GEMINI_API_KEY dans les variables d’environnement du serveur (Vercel : Settings > Environment Variables, puis Redeploy).',
        {
          statusCode: 503,
          code: 'GEMINI_KEY_MISSING',
          retryable: false,
        }
      );
    }
    return key;
  }

  getStatus(): AIProviderStatus {
    const configured = Boolean((process.env.GEMINI_API_KEY || '').trim());
    return {
      provider: this.name,
      configured,
      defaultEconomicalModel: SERVER_MODELS.economical.id,
      defaultStandardModel: SERVER_MODELS.standard.id,
      message: configured
        ? 'Fournisseur Google Gemini connecté côté serveur.'
        : 'Clé serveur GEMINI_API_KEY absente. Ajoutez GEMINI_API_KEY dans les variables d’environnement du serveur (Vercel : Settings > Environment Variables) pour lancer les générations.',
    };
  }

  async generateStructuredJson<T>(request: AIStructuredRequest): Promise<AIStructuredResponse<T>> {
    const apiKey = this.getApiKey();
    const spec = getModelSpec(request.tier);

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const maxRetries = 3;
    let lastError: unknown = null;
    const requestedThinkingLevel = request.thinkingLevel;
    const minThinkingCap =
      spec.supportsThinkingLevel && requestedThinkingLevel
        ? requestedThinkingLevel === 'HIGH' || requestedThinkingLevel === 'XHIGH'
          ? 12288
          : 8192
        : 0;
    let currentMaxOutputTokens = request.maxOutputTokens
      ? Math.max(request.maxOutputTokens, minThinkingCap)
      : minThinkingCap > 0
      ? minThinkingCap
      : undefined;
    let jsonRetryUsed = false;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const config: Record<string, unknown> = {
          systemInstruction: request.systemInstruction,
          responseMimeType: 'application/json',
        };
        if (currentMaxOutputTokens) {
          config.maxOutputTokens = currentMaxOutputTokens;
        }
        if (request.responseJsonSchema) {
          config.responseJsonSchema = request.responseJsonSchema;
        }
        if (spec.supportsThinkingLevel && requestedThinkingLevel) {
          config.thinkingConfig = {
            thinkingLevel: toGeminiThinkingLevel(requestedThinkingLevel),
          };
        }
        if (spec.supportsSamplingTuning) {
          config.temperature = 0.55;
        }

        const response = await ai.models.generateContent({
          model: spec.id,
          contents: request.prompt,
          config,
        });

        const finishReason = response?.candidates?.[0]?.finishReason;
        const rawText = response?.text ?? '';
        let parsed: T;
        try {
          parsed = parseJsonObjectSafe(rawText) as T;
        } catch (parseErr) {
          if (finishReason === 'MAX_TOKENS') {
            if (!jsonRetryUsed && currentMaxOutputTokens && currentMaxOutputTokens < 32768) {
              jsonRetryUsed = true;
              currentMaxOutputTokens = Math.min(
                32768,
                Math.max(8192, Math.round(currentMaxOutputTokens * 2))
              );
              continue;
            }
            throw new AIProviderError(
              'La réponse structurée de l’IA a été tronquée (limite de tokens atteinte). Réduisez légèrement le nombre de chapitres ou réessayez.',
              {
                statusCode: 502,
                code: 'MAX_TOKENS_TRUNCATED',
                retryable: false,
              }
            );
          }
          if (!jsonRetryUsed) {
            jsonRetryUsed = true;
            throw parseErr;
          }
          if (parseErr instanceof AIProviderError) {
            throw new AIProviderError(parseErr.message, {
              statusCode: parseErr.statusCode,
              code: parseErr.code,
              retryable: false,
            });
          }
          throw parseErr;
        }

        const usageMeta = response.usageMetadata;
        const inputTokens = Number(usageMeta?.promptTokenCount ?? 0);
        const outputTokens = Number(usageMeta?.candidatesTokenCount ?? 0);
        const totalTokens = Number(usageMeta?.totalTokenCount ?? inputTokens + outputTokens);

        return {
          data: parsed,
          rawText,
          provider: this.name,
          modelId: spec.id,
          usage: {
            inputTokens,
            outputTokens,
            totalTokens,
            imageCalls: 0,
            searchCalls: 0,
          },
        };
      } catch (err) {
        lastError = err;
        const status = extractStatusCode(err);
        const isTransient =
          (err instanceof AIProviderError && err.retryable) ||
          (typeof status === 'number' && TRANSIENT_STATUS_CODES.has(status));

        if (isTransient && attempt < maxRetries) {
          const delayMs = 900 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
          await sleep(delayMs);
          continue;
        }

        if (err instanceof AIProviderError) {
          throw err;
        }

        const msg = err instanceof Error ? err.message : 'Erreur inconnue du fournisseur Gemini';
        if (status === 401 || status === 403) {
          throw new AIProviderError(
            'Clé GEMINI_API_KEY refusée par Google Gemini. Vérifiez la validité et la facturation du compte AI Studio.',
            { statusCode: 502, code: 'GEMINI_AUTH_FAILED', retryable: false }
          );
        }
        if (status === 429) {
          throw new AIProviderError(
            'Quota ou limite de débit Google Gemini atteinte. Patientez quelques instants ou utilisez le palier économique.',
            { statusCode: 429, code: 'GEMINI_RATE_LIMIT', retryable: true }
          );
        }
        throw new AIProviderError(`Erreur Gemini (${spec.id}) : ${msg}`, {
          statusCode: status && status >= 400 && status < 600 ? status : 502,
          code: 'GEMINI_UPSTREAM_ERROR',
          retryable: isTransient,
        });
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new AIProviderError('Échec de génération après plusieurs tentatives.');
  }
}

let activeProvider: AIProvider = new GeminiAIProvider();

export function getAIProvider(): AIProvider {
  return activeProvider;
}

export function setAIProvider(provider: AIProvider): void {
  activeProvider = provider;
}
