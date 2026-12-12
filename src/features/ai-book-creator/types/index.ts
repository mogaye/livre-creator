import type {
  BackCoverLayoutKind,
  CalloutStylePreset,
  CalloutVariant,
  ChartType,
  CoverLayoutKind,
  EditorialLayoutVariant,
  PageFormatKey,
  PageOrientation,
  ProjectCategory,
  TablePreset,
} from '../../../core/model/types.ts';

export type AIModelTier = 'economical' | 'standard';

export type VisualRepresentationMode = 'text-only' | 'smart-representations' | 'rich-visual';

export type OutlineInputMode = 'auto' | 'manual' | 'imported';

export type WritingStyleKind =
  | 'pedagogique'
  | 'academique'
  | 'narratif'
  | 'professionnel'
  | 'litteraire'
  | 'vulgarise'
  | 'pratique'
  | 'scientifique'
  | 'personnalise';

export type MarginPresetKind = 'serre' | 'normal' | 'large';
export type DensityKind = 'aeree' | 'normale' | 'dense';

export interface BookRequestConfig {
  title: string;
  subtitle?: string;
  author?: string;
  publisher?: string;
  subject: string;
  description: string;
  objective: string;
  bookType: ProjectCategory;
  bookTypeLabel?: string;
  language: string;
  culturalContext?: string;
  targetAudience: string;
  readerLevel: string;
  targetPages: number;
  targetWords: number;
  format: Extract<PageFormatKey, 'A4' | 'A5' | 'POCHE' | 'ROMAN' | 'CUSTOM'>;
  customWidthMm?: number;
  customHeightMm?: number;
  orientation: PageOrientation;
  marginsPreset: MarginPresetKind;
  density: DensityKind;
  preferredFontSizePt?: number;
  outlineMode: OutlineInputMode;
  manualOutlineText?: string;
  writingStyle: WritingStyleKind;
  tone: string;
  detailLevel: 'synthetique' | 'equilibre' | 'approfondi';
  vocabularyLevel: 'accessible' | 'courant' | 'soutenu' | 'expert';
  includeExamples: boolean;
  includeExercises: boolean;
  includeBibliography: boolean;
  specificInstructions?: string;
  referenceText?: string;
  visualMode: VisualRepresentationMode;
  modelTier: AIModelTier;
  maxBudgetUsd: number;
}

export interface OutlineSectionSpec {
  id: string;
  title: string;
  summary: string;
  keyPoints: string[];
}

export interface OutlineChapterElementsPlan {
  callouts: string[];
  tables: number;
  charts: number;
  figures: number;
  exercises: number;
  equations: number;
}

export interface OutlineChapterSpec {
  id: string;
  number: string;
  partTitle?: string;
  title: string;
  summary: string;
  objective: string;
  targetWords: number;
  estimatedPages: number;
  sections: OutlineSectionSpec[];
  suggestedElements: OutlineChapterElementsPlan;
  sourcesToVerify: string[];
}

export interface BookOutline {
  title: string;
  subtitle: string;
  globalSummary: string;
  objective: string;
  targetAudience: string;
  parts: string[];
  chapters: OutlineChapterSpec[];
  totalTargetWords: number;
  estimatedPages: number;
  forewordDraft?: string;
  conclusionDraft?: string;
}

export interface BookDesign {
  themeId: string;
  pageDesignPresetId: string;
  coverLayoutKind: CoverLayoutKind;
  backCoverLayoutKind: BackCoverLayoutKind;
  coverPalette: {
    bgColor: string;
    primaryColor: string;
    accentColor: string;
    textColor: string;
    fontFamily: string;
    editionLabel: string;
    backQuote: string;
    backBlurb: string;
  };
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    pageBackground: string;
    surfaceTint: string;
    text: string;
    mutedText: string;
    border: string;
    heading: string;
  };
  typography: {
    bodyFont: string;
    headingFont: string;
    bodySizePt: number;
    heading1SizePt: number;
    lineHeight: number;
  };
  pageRules: {
    format: Extract<PageFormatKey, 'A4' | 'A5' | 'POCHE' | 'ROMAN' | 'CUSTOM'>;
    orientation: PageOrientation;
    margins: {
      top: number;
      right: number;
      bottom: number;
      left: number;
    };
    columns: 1 | 2;
  };
  components: {
    chapterOpening: 'academic' | 'modern' | 'minimal' | 'editorial' | 'illustrated' | 'colorful';
    quoteStyle: string;
    calloutStyle: CalloutStylePreset;
    tableStyle: TablePreset;
    pageNumberStyle: string;
    separatorStyle: 'line' | 'double' | 'ornament' | 'dots';
  };
  artDirectionNotes: string;
}

export type VectorFigureKind =
  | 'process'
  | 'cycle'
  | 'hierarchy'
  | 'comparison'
  | 'timeline'
  | 'concept-map'
  | 'geometric';

export interface VectorFigureNode {
  label: string;
  detail?: string;
}

export type EditorialBlock =
  | { type: 'paragraph'; content: string; styleId?: string }
  | { type: 'heading'; level: 1 | 2 | 3; content: string; styleId?: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'quote'; content: string; attribution?: string }
  | { type: 'table'; caption?: string; headers: string[]; rows: string[][] }
  | {
      type: 'callout';
      variant: CalloutVariant;
      title: string;
      content: string;
      layoutVariant?: EditorialLayoutVariant;
      zones?: { label?: string; content: string }[];
    }
  | { type: 'equation'; latex: string; caption?: string }
  | {
      type: 'chart';
      chartType: ChartType;
      title: string;
      labels: string[];
      series: { name: string; values: number[]; color?: string }[];
      caption?: string;
    }
  | {
      type: 'figure';
      figureKind: VectorFigureKind;
      title: string;
      alt: string;
      caption?: string;
      nodes: VectorFigureNode[];
    }
  | { type: 'pageBreak' };

export interface UsageRecord {
  id: string;
  step: 'plan' | 'design' | 'chapter' | 'review';
  chapterId?: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  imageCalls: number;
  searchCalls: number;
  estimatedCostUsd: number;
  actualCostUsd: number;
  timestamp: string;
}

export interface CostEstimate {
  provider: string;
  modelId: string;
  modelLabel: string;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  editorialCostUsd: number;
  representationsCostUsd: number;
  imageCostUsd: number;
  totalEstimatedCostUsd: number;
  chapterCount: number;
  maxBudgetUsd: number;
  exceedsBudget: boolean;
  pricingNote: string;
}

export interface GeneratedChapterState {
  chapterId: string;
  number: string;
  title: string;
  partTitle?: string;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  blocks: EditorialBlock[];
  wordCount: number;
  summaryForContinuity: string;
  factCheckNotes: string[];
  error?: string;
  attempts: number;
  usage?: UsageRecord;
  updatedAt: string;
}

export interface BibliographySuggestion {
  key: string;
  author: string;
  title: string;
  year: string;
  publisher?: string;
  note?: string;
}

export interface GlossarySuggestion {
  term: string;
  definition: string;
}

export type GenerationJobStatus =
  | 'draft'
  | 'planning'
  | 'planned'
  | 'designing'
  | 'ready'
  | 'running'
  | 'paused'
  | 'awaiting-budget-confirmation'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface GenerationJobState {
  id: string;
  clientId: string;
  createdAt: string;
  updatedAt: string;
  status: GenerationJobStatus;
  config: BookRequestConfig;
  outline: BookOutline | null;
  design: BookDesign | null;
  chapters: GeneratedChapterState[];
  bibliography: BibliographySuggestion[];
  glossary: GlossarySuggestion[];
  currentChapterId: string | null;
  lastError: string | null;
  budgetConfirmed: boolean;
  costEstimate: CostEstimate | null;
  usageHistory: UsageRecord[];
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUsd: number;
  totalWordsGenerated: number;
  representationsCount: {
    tables: number;
    callouts: number;
    charts: number;
    figures: number;
    equations: number;
  };
}
