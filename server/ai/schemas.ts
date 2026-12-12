import { z } from 'zod';
import {
  VALID_BACK_COVER_LAYOUTS,
  VALID_CALLOUT_STYLES,
  VALID_CALLOUT_TYPES,
  VALID_COVER_LAYOUTS,
  VALID_FONT_LIST,
  VALID_PAGE_DESIGN_CATALOG,
  VALID_TABLE_STYLES,
  VALID_THEME_CATALOG,
} from './book/catalog.ts';
import type { BookDesign, EditorialBlock } from '../../src/features/ai-book-creator/types/index.ts';

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
export const VALID_FONT_SET = new Set<string>(VALID_FONT_LIST);
export const VALID_THEME_SET = new Set<string>(VALID_THEME_CATALOG.map((t) => t.id));
export const VALID_PAGE_DESIGN_SET = new Set<string>(VALID_PAGE_DESIGN_CATALOG.map((p) => p.id));

export const PROJECT_CATEGORIES_ENUM = [
  'livres-scolaires',
  'manuels-pedagogiques',
  'cahiers-exercices',
  'litterature',
  'formation',
  'guides-pratiques',
  'livres-professionnels',
  'magazines',
  'catalogues',
  'rapports-memoires',
  'presentations-visuelles',
  'documents-personnalises',
] as const;

export const HexColorSchema = z
  .string()
  .regex(HEX_COLOR_REGEX, 'Couleur hexadécimale invalide (#RRGGBB attendu)');

export const BookRequestConfigSchema = z.object({
  title: z.string().trim().min(2, 'Le titre doit contenir au moins 2 caractères').max(180),
  subtitle: z.string().trim().max(240).optional().default(''),
  author: z.string().trim().max(120).optional().default('Auteur'),
  publisher: z.string().trim().max(120).optional().default('Éditions BookStudio'),
  subject: z.string().trim().min(2, 'Le sujet principal est requis').max(300),
  description: z.string().trim().min(10, 'Veuillez décrire le livre ou coller vos consignes').max(12000),
  objective: z.string().trim().min(3, 'L’objectif du livre est requis').max(600),
  bookType: z.enum(PROJECT_CATEGORIES_ENUM),
  bookTypeLabel: z.string().trim().max(80).optional(),
  language: z.string().trim().min(2).max(40).default('français'),
  culturalContext: z.string().trim().max(180).optional().default(''),
  targetAudience: z.string().trim().min(2).max(200),
  readerLevel: z.string().trim().min(2).max(120),
  targetPages: z.number().int().min(4).max(600),
  targetWords: z.number().int().min(400).max(180000),
  format: z.enum(['A4', 'A5', 'POCHE', 'ROMAN', 'CUSTOM']),
  customWidthMm: z.number().min(80).max(420).optional(),
  customHeightMm: z.number().min(110).max(594).optional(),
  orientation: z.enum(['portrait', 'landscape']),
  marginsPreset: z.enum(['serre', 'normal', 'large']),
  density: z.enum(['aeree', 'normale', 'dense']),
  preferredFontSizePt: z.number().min(8).max(18).optional(),
  outlineMode: z.enum(['auto', 'manual', 'imported']),
  manualOutlineText: z.string().max(24000).optional(),
  writingStyle: z.enum([
    'pedagogique',
    'academique',
    'narratif',
    'professionnel',
    'litteraire',
    'vulgarise',
    'pratique',
    'scientifique',
    'personnalise',
  ]),
  tone: z.string().trim().min(2).max(120),
  detailLevel: z.enum(['synthetique', 'equilibre', 'approfondi']),
  vocabularyLevel: z.enum(['accessible', 'courant', 'soutenu', 'expert']),
  includeExamples: z.boolean(),
  includeExercises: z.boolean(),
  includeBibliography: z.boolean(),
  specificInstructions: z.string().max(6000).optional(),
  referenceText: z.string().max(30000).optional(),
  visualMode: z.enum(['text-only', 'smart-representations', 'rich-visual']),
  modelTier: z.enum(['economical', 'standard']),
  maxBudgetUsd: z.number().min(0.01).max(200),
});

export const OutlineSectionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200),
  summary: z.string().max(600),
  keyPoints: z.array(z.string().max(240)).max(12),
});

export const OutlineChapterElementsPlanSchema = z.object({
  callouts: z.array(z.string().max(60)).max(10),
  tables: z.number().int().min(0).max(8),
  charts: z.number().int().min(0).max(4),
  figures: z.number().int().min(0).max(6),
  exercises: z.number().int().min(0).max(10),
  equations: z.number().int().min(0).max(10),
});

export const OutlineChapterSchema = z.object({
  id: z.string().min(1),
  number: z.string().min(1).max(20),
  partTitle: z.string().max(160).optional(),
  title: z.string().min(2).max(200),
  summary: z.string().min(5).max(1200),
  objective: z.string().min(3).max(500),
  targetWords: z.number().int().min(150).max(15000),
  estimatedPages: z.number().int().min(1).max(80),
  sections: z.array(OutlineSectionSchema).min(1).max(15),
  suggestedElements: OutlineChapterElementsPlanSchema,
  sourcesToVerify: z.array(z.string().max(240)).max(10),
});

export const BookOutlineSchema = z.object({
  title: z.string().min(2).max(200),
  subtitle: z.string().max(260),
  globalSummary: z.string().min(10).max(2500),
  objective: z.string().min(3).max(600),
  targetAudience: z.string().min(2).max(240),
  parts: z.array(z.string().max(160)).max(20),
  chapters: z.array(OutlineChapterSchema).min(1).max(40),
  totalTargetWords: z.number().int().min(200).max(200000),
  estimatedPages: z.number().int().min(2).max(800),
  forewordDraft: z.string().max(2500).optional(),
  conclusionDraft: z.string().max(2500).optional(),
});

export const BookDesignSchema: z.ZodType<BookDesign> = z.object({
  themeId: z.string().refine((id) => VALID_THEME_SET.has(id), 'Thème inconnu'),
  pageDesignPresetId: z.string().refine((id) => VALID_PAGE_DESIGN_SET.has(id), 'Design de page inconnu'),
  coverLayoutKind: z.enum(VALID_COVER_LAYOUTS),
  backCoverLayoutKind: z.enum(VALID_BACK_COVER_LAYOUTS),
  coverPalette: z.object({
    bgColor: HexColorSchema,
    primaryColor: HexColorSchema,
    accentColor: HexColorSchema,
    textColor: HexColorSchema,
    fontFamily: z.string().refine((f) => VALID_FONT_SET.has(f), 'Police couverture inconnue'),
    editionLabel: z.string().max(80),
    backQuote: z.string().max(320),
    backBlurb: z.string().max(900),
  }),
  palette: z.object({
    primary: HexColorSchema,
    secondary: HexColorSchema,
    accent: HexColorSchema,
    pageBackground: HexColorSchema,
    surfaceTint: HexColorSchema,
    text: HexColorSchema,
    mutedText: HexColorSchema,
    border: HexColorSchema,
    heading: HexColorSchema,
  }),
  typography: z.object({
    bodyFont: z.string().refine((f) => VALID_FONT_SET.has(f), 'Police corps inconnue'),
    headingFont: z.string().refine((f) => VALID_FONT_SET.has(f), 'Police titres inconnue'),
    bodySizePt: z.number().min(8.5).max(16),
    heading1SizePt: z.number().min(15).max(32),
    lineHeight: z.number().min(1.15).max(2),
  }),
  pageRules: z.object({
    format: z.enum(['A4', 'A5', 'POCHE', 'ROMAN', 'CUSTOM']),
    orientation: z.enum(['portrait', 'landscape']),
    margins: z.object({
      top: z.number().min(8).max(45),
      right: z.number().min(8).max(45),
      bottom: z.number().min(8).max(45),
      left: z.number().min(8).max(45),
    }),
    columns: z.union([z.literal(1), z.literal(2)]),
  }),
  components: z.object({
    chapterOpening: z.enum(['academic', 'modern', 'minimal', 'editorial', 'illustrated', 'colorful']),
    quoteStyle: z.string().max(60),
    calloutStyle: z.enum(VALID_CALLOUT_STYLES),
    tableStyle: z.enum(VALID_TABLE_STYLES),
    pageNumberStyle: z.string().max(60),
    separatorStyle: z.enum(['line', 'double', 'ornament', 'dots']),
  }),
  artDirectionNotes: z.string().min(5).max(1200),
});

export const EditorialBlockSchema: z.ZodType<EditorialBlock> = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('paragraph'),
    content: z.string().min(1).max(6000),
    styleId: z.string().optional(),
  }),
  z.object({
    type: z.literal('heading'),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    content: z.string().min(1).max(280),
    styleId: z.string().optional(),
  }),
  z.object({
    type: z.literal('list'),
    ordered: z.boolean(),
    items: z.array(z.string().min(1).max(600)).min(1).max(25),
  }),
  z.object({
    type: z.literal('quote'),
    content: z.string().min(2).max(1200),
    attribution: z.string().max(180).optional(),
  }),
  z.object({
    type: z.literal('table'),
    caption: z.string().max(240).optional(),
    headers: z.array(z.string().max(160)).min(1).max(8),
    rows: z.array(z.array(z.string().max(400)).min(1).max(8)).min(1).max(20),
  }),
  z.object({
    type: z.literal('callout'),
    variant: z.enum(VALID_CALLOUT_TYPES),
    title: z.string().min(1).max(160),
    content: z.string().min(1).max(2800),
    layoutVariant: z
      .enum([
        'standard',
        'two-columns',
        'asymmetric',
        'timeline',
        'qcm',
        'recipe',
        'dialogue',
        'family-tree',
        'equation-box',
        'gallery',
        'comparison',
        'checklist',
        'numbered-steps',
        'pull-quote',
        'magazine',
      ])
      .optional(),
    zones: z
      .array(
        z.object({
          label: z.string().max(100).optional(),
          content: z.string().min(1).max(800),
        })
      )
      .max(8)
      .optional(),
  }),
  z.object({
    type: z.literal('equation'),
    latex: z.string().min(1).max(600),
    caption: z.string().max(200).optional(),
  }),
  z.object({
    type: z.literal('chart'),
    chartType: z.enum(['column', 'bar', 'line', 'pie', 'donut', 'area', 'radar']),
    title: z.string().min(1).max(160),
    labels: z.array(z.string().min(1).max(60)).min(2).max(12),
    series: z
      .array(
        z.object({
          name: z.string().min(1).max(80),
          values: z.array(z.number().finite()).min(2).max(12),
          color: HexColorSchema.optional(),
        })
      )
      .min(1)
      .max(4),
    caption: z.string().max(220).optional(),
  }),
  z.object({
    type: z.literal('figure'),
    figureKind: z.enum([
      'process',
      'cycle',
      'hierarchy',
      'comparison',
      'timeline',
      'concept-map',
      'geometric',
    ]),
    title: z.string().min(1).max(160),
    alt: z.string().min(2).max(240),
    caption: z.string().max(240).optional(),
    nodes: z
      .array(
        z.object({
          label: z.string().min(1).max(80),
          detail: z.string().max(160).optional(),
        })
      )
      .min(2)
      .max(8),
  }),
  z.object({
    type: z.literal('pageBreak'),
  }),
]);

export function sanitizeHexColor(candidate: unknown, fallback: string): string {
  if (typeof candidate !== 'string') return fallback;
  const trimmed = candidate.trim();
  if (HEX_COLOR_REGEX.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9A-Fa-f]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`.toUpperCase();
  }
  return fallback;
}

export function sanitizeFontName(candidate: unknown, fallback: string): string {
  if (typeof candidate !== 'string') return fallback;
  const clean = candidate.trim().replace(/^["']|["']$/g, '');
  if (VALID_FONT_SET.has(clean)) return clean;
  const found = VALID_FONT_LIST.find(
    (f) => f.toLowerCase() === clean.toLowerCase() || clean.toLowerCase().includes(f.toLowerCase())
  );
  return found ?? fallback;
}
