import type { AIModelTier } from '../../../src/features/ai-book-creator/types/index.ts';

export interface AIUsageMetrics {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  imageCalls: number;
  searchCalls: number;
}

export type AIThinkingLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'XHIGH';

export interface AIStructuredRequest {
  tier: AIModelTier;
  systemInstruction: string;
  prompt: string;
  maxOutputTokens?: number;
  thinkingLevel?: AIThinkingLevel;
  responseJsonSchema?: Record<string, unknown>;
}

export interface AIStructuredResponse<T = unknown> {
  data: T;
  rawText: string;
  provider: string;
  modelId: string;
  usage: AIUsageMetrics;
}

export interface AIProviderStatus {
  provider: string;
  configured: boolean;
  defaultEconomicalModel: string;
  defaultStandardModel: string;
  message: string;
}

export class AIProviderError extends Error {
  statusCode: number;
  code: string;
  retryable: boolean;

  constructor(message: string, opts?: { statusCode?: number; code?: string; retryable?: boolean }) {
    super(message);
    this.name = 'AIProviderError';
    this.statusCode = opts?.statusCode ?? 500;
    this.code = opts?.code ?? 'AI_PROVIDER_ERROR';
    this.retryable = opts?.retryable ?? false;
  }
}

export interface AIProvider {
  readonly name: string;
  getStatus(): AIProviderStatus;
  generateStructuredJson<T>(request: AIStructuredRequest): Promise<AIStructuredResponse<T>>;
}
