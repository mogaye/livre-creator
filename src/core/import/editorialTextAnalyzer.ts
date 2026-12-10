import type {
  CalloutVariant,
  Chapter,
  FlowBlock,
  TableData,
  TablePreset,
  TextRun,
  ThemeDefinition,
} from '../model/types';
import { createId } from '../model/defaults';
import {
  containsMathExpression,
  parseStandaloneEquationLine,
  splitTextIntoMathSegments,
} from '../editorial/mathEngine';
import { getPlainTextFromRuns } from '../layout/paginator';
import { compactRuns, parseRichContentToNovelBlocks } from './richTextParser';

export type EditorialColorProfile = 'pedagogical' | 'editorial' | 'vivid' | 'literary';

export interface EditorialAnalysisOptions {
  sectionId: string;
  theme: ThemeDefinition;
  colorProfile?: EditorialColorProfile;
  detectParts?: boolean;
  detectChapters?: boolean;
  detectOutlines?: boolean;
  autoBulletsAndNumbering?: boolean;
  autoBold?: boolean;
  autoUnderline?: boolean;
  autoColor?: boolean;
  autoCallouts?: boolean;
  autoTables?: boolean;
  splitDenseParagraphs?: boolean;
  extractEquations?: boolean;
}

export interface EditorialOutlineItem {
  id: string;
  kind: 'part' | 'chapter' | 'section' | 'subsection' | 'callout' | 'table';
  title: string;
  blockId: string;
  level: 1 | 2 | 3 | 4;
  color?: string;
  badgeLabel: string;
}

export interface EditorialAnalysisStats {
  wordCount: number;
  blockCount: number;
  partsCount: number;
  chaptersCount: number;
  outlinesCount: number;
  listItemsCount: number;
  calloutsCount: number;
  tablesCount: number;
  equationsCount: number;
  underlinedCount: number;
  boldedCount: number;
  coloredCount: number;
}

export interface EditorialAnalysisResult {
  chapters: Chapter[];
  blocks: FlowBlock[];
  outline: EditorialOutlineItem[];
  stats: EditorialAnalysisStats;
  highlights: string[];
}

interface SemanticPalette {
  partColor: string;
  chapterColor: string;
  sectionColor: string;
  subsectionColor: string;
  labelColor: string;
  conceptColor: string;
  alertColor: string;
  positiveColor: string;
  quoteColor: string;
  numberColor: string;
}

function resolveSemanticPalette(
  theme: ThemeDefinition,
  profile: EditorialColorProfile
): SemanticPalette {
  switch (profile) {
    case 'vivid':
      return {
        partColor: '#1D4ED8',
        chapterColor: '#4338CA',
        sectionColor: '#0F766E',
        subsectionColor: '#1E293B',
        labelColor: '#1D4ED8',
        conceptColor: '#7C3AED',
        alertColor: '#DC2626',
        positiveColor: '#059669',
        quoteColor: '#475569',
        numberColor: '#B45309',
      };
    case 'editorial':
      return {
        partColor: theme.palette.primary,
        chapterColor: theme.palette.primary,
        sectionColor: theme.palette.secondary,
        subsectionColor: theme.palette.text,
        labelColor: theme.palette.primary,
        conceptColor: theme.palette.accent,
        alertColor: '#B91C1C',
        positiveColor: '#047857',
        quoteColor: theme.palette.mutedText,
        numberColor: theme.palette.accent,
      };
    case 'literary':
      return {
        partColor: theme.palette.primary,
        chapterColor: theme.palette.primary,
        sectionColor: theme.palette.secondary,
        subsectionColor: theme.palette.text,
        labelColor: theme.palette.primary,
        conceptColor: theme.palette.secondary,
        alertColor: '#9A3412',
        positiveColor: theme.palette.secondary,
        quoteColor: theme.palette.mutedText,
        numberColor: theme.palette.primary,
      };
    case 'pedagogical':
    default:
      return {
        partColor: theme.palette.primary,
        chapterColor: theme.palette.primary,
        sectionColor: theme.palette.secondary,
        subsectionColor: theme.palette.text,
        labelColor: theme.palette.primary,
        conceptColor: '#0F766E',
        alertColor: '#B91C1C',
        positiveColor: '#047857',
        quoteColor: theme.palette.secondary,
        numberColor: theme.palette.accent,
      };
  }
}

const PART_HEADING_RE =
  /^(?:(?:partie|tome|livre|acte|module|unit[ée]|grand)\s+(?:[IVXLCDM]+|\d+|premi[eè]re|deuxi[eè]me|troisi[eè]me|quatri[eè]me|cinqui[eè]me)\b|(?:premi[eè]re|deuxi[eè]me|troisi[eè]me|quatri[eè]me)\s+partie\b)/i;

const CHAPTER_HEADING_RE =
  /^(?:(?:chapitre|chapter|chap\.?|le[çc]on|s[ée]ance|th[èe]me|fiche)\s*(?:[IVXLCDM]+|\d+)?\b|(?:prologue|[ée]pilogue|avant-propos|pr[ée]face|introduction\s+g[ée]n[ée]rale|conclusion\s+g[ée]n[ée]rale)\b|[IVXLCDM]{1,6}\s*[.\-:–—]\s+\S)/i;

const OUTLINE_KEYWORD_RE =
  /^(?:introduction|conclusion|objectifs?(?:\s+p[ée]dagogiques?)?|pr[ée]requis|probl[ée]matique|contexte|analyse|discussion|enjeux|perspectives|bilan|plan|sommaire|m[ée]thodologie|bibliographie|annexe|points?\s+cl[ée]s?|grandes?\s+lignes?)\s*:?$/i;

interface CalloutRule {
  re: RegExp;
  variant: CalloutVariant;
  title: string;
  colorKey: keyof SemanticPalette;
}

const CALLOUT_RULES: CalloutRule[] = [
  { re: /^(?:d[ée]finition(?:\s+cl[ée])?|vocabulaire)\s*[:\-–—]\s*(.+)$/i, variant: 'definition', title: 'Définition', colorKey: 'conceptColor' },
  { re: /^(?:[àa]\s+retenir|l['’]essentiel|retenir|point\s+cl[ée])\s*[:\-–—]\s*(.+)$/i, variant: 'retenir', title: 'À retenir', colorKey: 'partColor' },
  { re: /^(?:r[èe]gle(?:\s+d['’]or)?|principe(?:\s+fondamental)?|loi)\s*[:\-–—]\s*(.+)$/i, variant: 'regle', title: 'Règle essentielle', colorKey: 'partColor' },
  { re: /^(?:th[ée]or[èe]me|propri[ée]t[ée])\s*[:\-–—]\s*(.+)$/i, variant: 'theoreme', title: 'Théorème & Propriété', colorKey: 'partColor' },
  { re: /^(?:attention|pi[èe]ge|vigilance|erreur\s+[àa]\s+[ée]viter|mise\s+en\s+garde)\s*[:\-–—]\s*(.+)$/i, variant: 'attention', title: 'Point de vigilance', colorKey: 'alertColor' },
  { re: /^(?:important|crucial|indispensable)\s*[:\-–—]\s*(.+)$/i, variant: 'important', title: 'Important', colorKey: 'alertColor' },
  { re: /^(?:exemple(?:\s+concret)?|illustration|cas\s+pratique)\s*[:\-–—]\s*(.+)$/i, variant: 'exemple', title: 'Exemple', colorKey: 'positiveColor' },
  { re: /^(?:m[ée]thode|d[ée]marche|proc[ée]dure)\s*[:\-–—]\s*(.+)$/i, variant: 'methode', title: 'Méthode', colorKey: 'sectionColor' },
  { re: /^(?:astuce|conseil)\s*[:\-–—]\s*(.+)$/i, variant: 'astuce', title: 'Astuce', colorKey: 'positiveColor' },
  { re: /^(?:exercice|application)\s*[:\-–—]\s*(.+)$/i, variant: 'exercice', title: 'Exercice d’application', colorKey: 'sectionColor' },
  { re: /^(?:corrig[ée]|solution)\s*[:\-–—]\s*(.+)$/i, variant: 'correction', title: 'Corrigé', colorKey: 'positiveColor' },
  { re: /^(?:r[ée]sum[ée]|synth[èe]se|en\s+r[ée]sum[ée])\s*[:\-–—]\s*(.+)$/i, variant: 'resume', title: 'Synthèse', colorKey: 'conceptColor' },
  { re: /^(?:objectifs?)\s*[:\-–—]\s*(.+)$/i, variant: 'objectif', title: 'Objectifs', colorKey: 'partColor' },
  { re: /^(?:remarque|note|nb)\s*[:\-–—]\s*(.+)$/i, variant: 'remarque', title: 'Remarque', colorKey: 'sectionColor' },
];

function isPartHeading(plain: string): boolean {
  const t = plain.trim();
  if (!t || t.length > 105 || t.includes('\n')) return false;
  return PART_HEADING_RE.test(t);
}

function isChapterHeading(plain: string): boolean {
  const t = plain.trim();
  if (!t || t.length > 105 || t.includes('\n')) return false;
  if (isPartHeading(t)) return false;
  return CHAPTER_HEADING_RE.test(t);
}

function detectOutlineLevel(plain: string, nextPlain?: string): 2 | 3 | null {
  const t = plain.trim();
  if (!t || t.length > 88 || t.includes('\n')) return null;
  if (parseStandaloneEquationLine(t)) return null;
  if (isPartHeading(t) || isChapterHeading(t)) return null;
  if (/^ligne\s+\d+\s*:/i.test(t)) return null;
  if (OUTLINE_KEYWORD_RE.test(t)) return 2;
  if (/^\d+\.\d+(?:\.\d+)*\.?\s+\S/.test(t) && !/[.!?]$/.test(t) && !t.includes('=')) {
    return 3;
  }
  if (/^(?:\d+|[A-Z])\s*[.)]\s+[A-ZÀ-Ÿ]/.test(t) && !/[.!?]$/.test(t) && t.length <= 76 && !t.includes('=')) {
    return 2;
  }
  if (/^(?:section|sous-partie|volet|axe)\s+\S/i.test(t) && !/[.!?]$/.test(t)) {
    return 2;
  }
  // Ligne courte terminée par ":" servant d'amorce de grande ligne avant une liste ou un paragraphe
  if (
    t.endsWith(':') &&
    t.length >= 6 &&
    t.length <= 68 &&
    !CALLOUT_RULES.some((r) => r.re.test(t + ' x')) &&
    Boolean(nextPlain?.trim())
  ) {
    return 3;
  }
  return null;
}

function sliceRunsExact(runs: TextRun[], start: number, end: number): TextRun[] {
  if (end <= start) return [];
  const out: TextRun[] = [];
  let cursor = 0;
  for (const run of runs) {
    const len = run.text.length;
    const rs = cursor;
    const re = cursor + len;
    cursor = re;
    if (re <= start || rs >= end) continue;
    const s = Math.max(0, start - rs);
    const e = Math.min(len, end - rs);
    const text = run.text.slice(s, e);
    if (text) out.push({ ...run, text });
  }
  return out;
}

interface HighlightSpan {
  start: number;
  end: number;
  bold?: boolean;
  underline?: boolean;
  italic?: boolean;
  color?: string;
}

function applySpanPatchesToRuns(runs: TextRun[], spans: HighlightSpan[]): TextRun[] {
  if (spans.length === 0) return runs;
  const totalLen = runs.reduce((sum, r) => sum + r.text.length, 0);
  if (totalLen === 0) return runs;

  const cutSet = new Set<number>([0, totalLen]);
  for (const sp of spans) {
    const s = Math.max(0, Math.min(totalLen, sp.start));
    const e = Math.max(0, Math.min(totalLen, sp.end));
    if (e > s) {
      cutSet.add(s);
      cutSet.add(e);
    }
  }
  const cuts = Array.from(cutSet).sort((a, b) => a - b);
  const rebuilt: TextRun[] = [];

  for (let i = 0; i < cuts.length - 1; i++) {
    const segStart = cuts[i];
    const segEnd = cuts[i + 1];
    if (segEnd <= segStart) continue;
    const baseSlice = sliceRunsExact(runs, segStart, segEnd);
    const matching = spans.filter((sp) => sp.start <= segStart && sp.end >= segEnd);
    for (const r of baseSlice) {
      const nextRun: TextRun = { ...r };
      for (const m of matching) {
        if (m.bold) nextRun.bold = true;
        if (m.underline) nextRun.underline = true;
        if (m.italic) nextRun.italic = true;
        if (m.color && !nextRun.color) nextRun.color = m.color;
      }
      rebuilt.push(nextRun);
    }
  }
  return compactRuns(rebuilt);
}

function collectMathExclusionRanges(text: string): { start: number; end: number }[] {
  if (!containsMathExpression(text)) return [];
  const segs = splitTextIntoMathSegments(text);
  const ranges: { start: number; end: number }[] = [];
  let cursor = 0;
  for (const seg of segs) {
    const rawLen = (seg.raw ?? seg.text).length;
    if (seg.type === 'math') {
      ranges.push({ start: cursor, end: cursor + rawLen });
    }
    cursor += rawLen;
  }
  return ranges;
}

function overlapsRange(start: number, end: number, excluded: { start: number; end: number }[]): boolean {
  return excluded.some((ex) => start < ex.end && end > ex.start);
}

function enrichProseRuns(
  runs: TextRun[],
  palette: SemanticPalette,
  opts: {
    autoBold: boolean;
    autoUnderline: boolean;
    autoColor: boolean;
    isListItem?: boolean;
  }
): TextRun[] {
  if (!opts.autoBold && !opts.autoUnderline && !opts.autoColor) {
    return runs;
  }
  const plain = getPlainTextFromRuns(runs);
  if (!plain.trim()) return runs;

  const mathRanges = collectMathExclusionRanges(plain);
  const spans: HighlightSpan[] = [];

  const addSpan = (start: number, end: number, patch: Omit<HighlightSpan, 'start' | 'end'>) => {
    if (end <= start) return;
    if (overlapsRange(start, end, mathRanges)) return;
    spans.push({
      start,
      end,
      ...(opts.autoBold && patch.bold ? { bold: true } : {}),
      ...(opts.autoUnderline && patch.underline ? { underline: true } : {}),
      ...(patch.italic ? { italic: true } : {}),
      ...(opts.autoColor && patch.color ? { color: patch.color } : {}),
    });
  };

  // 1. Étiquette d'amorce avant ":" en début de paragraphe ou d'élément de liste (ex: "Principe clé : ...")
  const colonLeadMatch = plain.match(/^([A-ZÀ-Ÿ0-9][^:\n]{1,46}:)(?=\s+\S)/);
  if (colonLeadMatch) {
    const label = colonLeadMatch[1];
    const isAlert = /^(?:attention|pi[èe]ge|erreur|danger|important|vigilance|crucial)/i.test(label);
    const isPositive = /^(?:exemple|astuce|solution|avantage|r[ée]sultat|corrig[ée]|conseil)/i.test(label);
    addSpan(0, label.length, {
      bold: true,
      underline: true,
      color: isAlert ? palette.alertColor : isPositive ? palette.positiveColor : palette.labelColor,
    });
  }

  // 2. Termes définis ("on appelle X", "désigne X", "est défini comme X")
  const defTermRe = /\b(?:on\s+appelle|d[ée]signe|signifie|est\s+d[ée]fini(?:e)?\s+comme|correspond\s+[àa])\s+([A-ZÀ-Ÿa-zà-ÿ0-9'’\- ]{3,42}?)(?=[.,;:!?)]|\s+(?:qui|que|dont|où|car|parce|lorsque|pour)\b)/gi;
  let m: RegExpExecArray | null;
  while ((m = defTermRe.exec(plain)) !== null) {
    const term = m[1];
    const start = m.index + m[0].indexOf(term);
    addSpan(start, start + term.length, {
      bold: true,
      underline: true,
      color: palette.conceptColor,
    });
  }

  // 3. Mots-clés d'alerte ou de vigilance
  const alertRe = /\b(attention|important|crucial|indispensable|obligatoire|interdit|danger|erreur\s+[àa]\s+[ée]viter|fondamental|essentiel)\b/gi;
  while ((m = alertRe.exec(plain)) !== null) {
    addSpan(m.index, m.index + m[0].length, {
      bold: true,
      color: palette.alertColor,
    });
  }

  // 4. Mots-clés positifs / validation
  const positiveRe = /\b(solution|avantage\s+majeur|r[ée]sultat\s+final|en\s+conclusion|en\s+r[ée]sum[ée]|[àa]\s+retenir)\b/gi;
  while ((m = positiveRe.exec(plain)) !== null) {
    addSpan(m.index, m.index + m[0].length, {
      bold: true,
      underline: true,
      color: palette.positiveColor,
    });
  }

  // 5. Phrases injonctives ou règles importantes ("Il faut ...", "Il est essentiel de ...", "La règle générale ...")
  const ruleClauseRe = /\b((?:il\s+faut(?:\s+imp[ée]rativement|\s+toujours|\s+absolument)?|il\s+est\s+(?:essentiel|primordial|indispensable)\s+de|la\s+r[èe]gle\s+(?:g[ée]n[ée]rale|d['’]or)\s+est)\s+[^.!?\n]{4,72})/gi;
  while ((m = ruleClauseRe.exec(plain)) !== null) {
    addSpan(m.index, m.index + m[1].length, {
      underline: true,
      color: palette.labelColor,
    });
  }

  // 6. Citations ou notions entre guillemets français « ... »
  const guillemetRe = /«\s*([^»\n]{2,56})\s*»/g;
  while ((m = guillemetRe.exec(plain)) !== null) {
    addSpan(m.index, m.index + m[0].length, {
      italic: true,
      bold: true,
      color: palette.conceptColor,
    });
  }

  // 7. Chiffres clés avec unités / pourcentages / dates (hors listes numérotées et hors math)
  const metricRe = /\b(\d{1,4}(?:[.,]\d+)?\s?(?:%|€|\$|km\/h|m\/s|kg|mg|km|cm|mm|ans|si[èe]cles?|[ée]tapes?))\b/gi;
  while ((m = metricRe.exec(plain)) !== null) {
    addSpan(m.index, m.index + m[0].length, {
      bold: true,
      color: palette.numberColor,
    });
  }

  // 8. Pour les listes sans étiquette ":", souligner discrètement les 2-3 premiers mots s'ils forment un nom-clé
  if (opts.isListItem && !colonLeadMatch) {
    const dashLead = plain.match(/^([A-ZÀ-Ÿ][^—–\-:\n]{2,36})\s+[—–]\s+/);
    if (dashLead) {
      addSpan(0, dashLead[1].length, {
        bold: true,
        underline: true,
        color: palette.labelColor,
      });
    }
  }

  return applySpanPatchesToRuns(runs, spans);
}

function trySplitInlineEnumeration(
  block: FlowBlock,
  palette: SemanticPalette,
  opts: { autoBold: boolean; autoUnderline: boolean; autoColor: boolean }
): FlowBlock[] | null {
  if (block.type !== 'paragraph' || block.styleId === 'quote') return null;
  const plain = getPlainTextFromRuns(block.runs).trim();
  if (!plain || plain.includes('\n')) return null;

  // Exemple : "Les trois piliers sont : 1) la clarté ; 2) la structure ; 3) la couleur."
  // ou "On distingue : - un premier point ; - un deuxième point ; - un troisième point."
  const colonIdx = plain.indexOf(':');
  if (colonIdx > 4 && colonIdx < 110) {
    const intro = plain.slice(0, colonIdx + 1).trim();
    const rest = plain.slice(colonIdx + 1).trim();
    if (rest.length > 10 && !containsMathExpression(rest)) {
      const numberedParts = rest
        .split(/(?:^|\s*[;.]\s*|\s+)(?=(?:\d+|[a-zA-Z])[.)]\s+)/)
        .map((s) => s.trim())
        .filter(Boolean);
      const allNumbered =
        numberedParts.length >= 2 && numberedParts.every((p) => /^(?:\d+|[a-zA-Z])[.)]\s+\S/.test(p));

      if (allNumbered) {
        const isAlpha = /^[a-zA-Z][.)]\s+/.test(numberedParts[0]);
        const out: FlowBlock[] = [
          {
            id: createId('blk'),
            sectionId: block.sectionId,
            chapterId: block.chapterId,
            type: 'paragraph',
            styleId: 'body',
            runs: enrichProseRuns([{ text: intro }], palette, opts),
          },
        ];
        for (const item of numberedParts) {
          const body = item.replace(/^(?:\d+|[a-zA-Z])[.)]\s+/, '').replace(/[;.]$/, '').trim();
          out.push({
            id: createId('blk'),
            sectionId: block.sectionId,
            chapterId: block.chapterId,
            type: 'list-item',
            listType: isAlpha ? 'alpha-lower' : 'decimal',
            styleId: 'body',
            runs: enrichProseRuns([{ text: body }], palette, { ...opts, isListItem: true }),
          });
        }
        return out;
      }

      const bulletParts = rest
        .split(/(?:^|\s*[;]\s*|\s+)(?=[-•▪]\s+)/)
        .map((s) => s.trim())
        .filter(Boolean);
      const allBulleted = bulletParts.length >= 2 && bulletParts.every((p) => /^[-•▪]\s+\S/.test(p));
      if (allBulleted) {
        const out: FlowBlock[] = [
          {
            id: createId('blk'),
            sectionId: block.sectionId,
            chapterId: block.chapterId,
            type: 'paragraph',
            styleId: 'body',
            runs: enrichProseRuns([{ text: intro }], palette, opts),
          },
        ];
        for (const item of bulletParts) {
          const body = item.replace(/^[-•▪]\s+/, '').replace(/[;.]$/, '').trim();
          out.push({
            id: createId('blk'),
            sectionId: block.sectionId,
            chapterId: block.chapterId,
            type: 'list-item',
            listType: 'bullet',
            styleId: 'body',
            runs: enrichProseRuns([{ text: body }], palette, { ...opts, isListItem: true }),
          });
        }
        return out;
      }
    }
  }

  return null;
}

function splitLongProseParagraph(
  block: FlowBlock,
  maxChars = 500
): FlowBlock[] {
  if (block.type !== 'paragraph' || block.styleId !== 'body') return [block];
  const plain = getPlainTextFromRuns(block.runs);
  if (plain.length <= maxChars || plain.includes('\n')) return [block];

  // Ne pas scinder si une formule mathématique contient des points
  const sentences = plain.match(/[^.!?]+[.!?]+(?:\s+|$)/g);
  if (!sentences || sentences.length < 3) return [block];

  const groups: { start: number; end: number }[] = [];
  let accStart = 0;
  let accLen = 0;
  let cursor = 0;
  for (let i = 0; i < sentences.length; i++) {
    const s = sentences[i];
    accLen += s.length;
    cursor += s.length;
    const isLast = i === sentences.length - 1;
    if ((accLen >= 260 && !isLast) || isLast) {
      groups.push({ start: accStart, end: cursor });
      accStart = cursor;
      accLen = 0;
    }
  }
  if (cursor < plain.length && groups.length > 0) {
    groups[groups.length - 1].end = plain.length;
  }
  if (groups.length <= 1) return [block];

  return groups
    .map((g, idx) => {
      const sliced = sliceRunsExact(block.runs, g.start, g.end);
      if (sliced.length > 0 && idx > 0) {
        sliced[0] = { ...sliced[0], text: sliced[0].text.replace(/^\s+/, '') };
      }
      if (sliced.length > 0) {
        sliced[sliced.length - 1] = {
          ...sliced[sliced.length - 1],
          text: sliced[sliced.length - 1].text.replace(/\s+$/, ''),
        };
      }
      return {
        ...block,
        id: idx === 0 ? block.id : createId('blk'),
        runs: compactRuns(sliced),
      };
    })
    .filter((b) => getPlainTextFromRuns(b.runs).trim().length > 0);
}

function resolveTablePreset(theme: ThemeDefinition, profile: EditorialColorProfile): TablePreset {
  switch (profile) {
    case 'vivid':
      return 'colorful';
    case 'literary':
      return 'minimal';
    case 'pedagogical':
      return 'pedagogical';
    case 'editorial':
    default:
      return theme.tablePreset;
  }
}

function looksNumericCell(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  return /^[+-]?\d{1,4}(?:[\s.,]\d{1,4})*(?:\s?(?:%|€|\$|kg|mg|km|cm|mm|m|s|h|ans?))?$/i.test(t);
}

export function analyzeAndBeautifyPastedContent(
  htmlInput: string,
  plainInput: string,
  options: EditorialAnalysisOptions
): EditorialAnalysisResult {
  const {
    sectionId,
    theme,
    colorProfile = 'pedagogical',
    detectParts = true,
    detectChapters = true,
    detectOutlines = true,
    autoBulletsAndNumbering = true,
    autoBold = true,
    autoUnderline = true,
    autoColor = true,
    autoCallouts = true,
    autoTables = true,
    splitDenseParagraphs = true,
    extractEquations = true,
  } = options;

  const palette = resolveSemanticPalette(theme, colorProfile);
  const tablePreset = resolveTablePreset(theme, colorProfile);

  const baseParsed = parseRichContentToNovelBlocks(htmlInput, plainInput, {
    sectionId,
    detectChapters,
    chapterColor: palette.chapterColor,
    extractEquations,
    extractTables: autoTables,
    reorganize: true,
  });

  const finalBlocks: FlowBlock[] = [];
  const chapters: Chapter[] = [];
  const outline: EditorialOutlineItem[] = [];
  let currentChapterId: string | undefined;

  let partsCount = 0;
  let outlinesCount = 0;
  let calloutsCount = 0;
  let tablesCount = 0;

  const rawBlocks = baseParsed.blocks;
  let afterColonHeading = false;

  for (let i = 0; i < rawBlocks.length; i++) {
    const blk = rawBlocks[i];
    const nextBlk = rawBlocks[i + 1];
    const plain = getPlainTextFromRuns(blk.runs);
    const trimmed = plain.trim();
    const nextPlain = nextBlk ? getPlainTextFromRuns(nextBlk.runs).trim() : '';

    if (blk.type === 'equation') {
      finalBlocks.push({ ...blk, chapterId: currentChapterId });
      afterColonHeading = false;
      continue;
    }

    if (blk.type === 'table' && blk.table) {
      tablesCount += 1;
      const headerRowsCount = Math.max(0, blk.table.headerRows);
      const styledRows = blk.table.rows.map((row, rIdx) =>
        row.map((cell) => {
          const isHeader = rIdx < headerRowsCount;
          if (isHeader) {
            // Préserver la lisibilité du texte blanc sur les en-têtes sombres (pas de couleur sombre sur runs)
            return {
              ...cell,
              bold: true,
              runs: cell.runs.map((r) => {
                const cleaned = { ...r, bold: true };
                delete cleaned.color;
                return cleaned;
              }),
            };
          }
          const cellPlain = getPlainTextFromRuns(cell.runs);
          const enrichedCellRuns = enrichProseRuns(cell.runs, palette, {
            autoBold,
            autoUnderline,
            autoColor,
          });
          return {
            ...cell,
            align: cell.align ?? (looksNumericCell(cellPlain) ? 'right' : 'left'),
            runs: enrichedCellRuns,
          };
        })
      );

      const styledTable: TableData = {
        ...blk.table,
        preset: tablePreset,
        borderColor: theme.palette.border || blk.table.borderColor || '#CBD5E1',
        rows: styledRows,
      };

      finalBlocks.push({
        ...blk,
        chapterId: currentChapterId,
        table: styledTable,
      });

      const headerPreview = (styledRows[0] ?? [])
        .map((c) => getPlainTextFromRuns(c.runs).trim())
        .filter(Boolean)
        .slice(0, 3)
        .join(' · ');
      const rowLabel = `${styledRows.length} ligne${styledRows.length > 1 ? 's' : ''}`;
      outline.push({
        id: createId('out'),
        kind: 'table',
        title: headerPreview ? `${headerPreview} (${rowLabel})` : `Tableau structuré (${rowLabel})`,
        blockId: blk.id,
        level: 3,
        color: palette.sectionColor,
        badgeLabel: 'Tableau',
      });
      afterColonHeading = false;
      continue;
    }

    if (!trimmed) {
      finalBlocks.push({ ...blk, chapterId: currentChapterId });
      afterColonHeading = false;
      continue;
    }

    // 1) Détection des PARTIES (niveau suprême)
    if (detectParts && (blk.type === 'heading' || blk.type === 'paragraph') && isPartHeading(trimmed)) {
      partsCount += 1;
      const chapId = createId('chap');
      currentChapterId = chapId;
      chapters.push({
        id: chapId,
        number: `P${partsCount}`,
        title: trimmed,
        color: palette.partColor,
        sectionId,
        startBlockId: blk.id,
      });

      const styledRuns: TextRun[] = blk.runs.map((r) => ({
        ...r,
        bold: true,
        underline: autoUnderline ? true : r.underline,
        color: autoColor ? palette.partColor : r.color,
      }));

      if (finalBlocks.length > 0) {
        finalBlocks.push({
          id: createId('blk'),
          sectionId,
          chapterId: currentChapterId,
          type: 'page-break',
          styleId: 'body',
          runs: [],
        });
      }

      finalBlocks.push({
        ...blk,
        type: 'heading',
        level: 1,
        styleId: 'heading-1',
        chapterId: currentChapterId,
        align: 'center',
        runs: styledRuns,
      });
      outline.push({
        id: createId('out'),
        kind: 'part',
        title: trimmed,
        blockId: blk.id,
        level: 1,
        color: palette.partColor,
        badgeLabel: `Partie ${partsCount}`,
      });
      afterColonHeading = false;
      continue;
    }

    // 2) Détection des CHAPITRES
    if (
      detectChapters &&
      ((blk.type === 'heading' && (blk.level ?? 1) === 1) ||
        (blk.type === 'paragraph' && isChapterHeading(trimmed)))
    ) {
      const chapNum = String(chapters.length + 1);
      const chapId = createId('chap');
      currentChapterId = chapId;
      chapters.push({
        id: chapId,
        number: chapNum,
        title: trimmed,
        color: palette.chapterColor,
        sectionId,
        startBlockId: blk.id,
      });

      const styledRuns: TextRun[] = blk.runs.map((r) => ({
        ...r,
        bold: true,
        color: autoColor ? palette.chapterColor : r.color,
      }));

      finalBlocks.push({
        ...blk,
        type: 'heading',
        level: 1,
        styleId: 'heading-1',
        chapterId: currentChapterId,
        runs: styledRuns,
      });
      outline.push({
        id: createId('out'),
        kind: 'chapter',
        title: trimmed,
        blockId: blk.id,
        level: 1,
        color: palette.chapterColor,
        badgeLabel: `Chapitre ${chapNum}`,
      });
      afterColonHeading = false;
      continue;
    }

    // 3) Détection des GRANDES LIGNES (Sections & Sous-sections)
    const detectedOutlineLvl =
      blk.type === 'heading'
        ? (Math.min(4, Math.max(2, blk.level ?? 2)) as 2 | 3)
        : detectOutlines
        ? detectOutlineLevel(trimmed, nextPlain)
        : null;

    if (detectedOutlineLvl) {
      outlinesCount += 1;
      const col = detectedOutlineLvl === 2 ? palette.sectionColor : palette.subsectionColor;
      const styledRuns: TextRun[] = blk.runs.map((r) => ({
        ...r,
        bold: true,
        underline: autoUnderline && detectedOutlineLvl === 2 ? true : r.underline,
        color: autoColor ? col : r.color,
      }));
      finalBlocks.push({
        ...blk,
        type: 'heading',
        level: detectedOutlineLvl,
        styleId: `heading-${detectedOutlineLvl}`,
        chapterId: currentChapterId,
        runs: styledRuns,
      });
      outline.push({
        id: createId('out'),
        kind: detectedOutlineLvl === 2 ? 'section' : 'subsection',
        title: trimmed.replace(/:$/, ''),
        blockId: blk.id,
        level: detectedOutlineLvl,
        color: col,
        badgeLabel: detectedOutlineLvl === 2 ? 'Grande ligne' : 'Sous-partie',
      });
      afterColonHeading = trimmed.endsWith(':');
      continue;
    }

    // 4) Détection d'ENCADRÉS AUTOMATIQUES (Définition, À retenir, Attention, Exemple, etc.)
    if (autoCallouts && blk.type === 'paragraph' && blk.styleId !== 'quote') {
      const matchedCallout = CALLOUT_RULES.find((rule) => rule.re.test(trimmed));
      if (matchedCallout) {
        const match = trimmed.match(matchedCallout.re);
        const bodyText = match?.[1]?.trim() || trimmed;
        const calloutColor = autoColor ? palette[matchedCallout.colorKey] : theme.palette.primary;
        const colonIdx = plain.indexOf(':');
        const innerRuns =
          colonIdx >= 0
            ? sliceRunsExact(blk.runs, colonIdx + 1, plain.length)
            : [{ text: bodyText }];
        if (innerRuns.length > 0) {
          innerRuns[0] = { ...innerRuns[0], text: innerRuns[0].text.replace(/^\s+/, '') };
        }
        const enrichedInner = enrichProseRuns(
          innerRuns.length > 0 ? innerRuns : [{ text: bodyText }],
          palette,
          { autoBold, autoUnderline, autoColor }
        );
        calloutsCount += 1;
        finalBlocks.push({
          id: blk.id,
          sectionId,
          chapterId: currentChapterId,
          type: 'callout',
          styleId: 'callout',
          runs: enrichedInner,
          callout: {
            variant: matchedCallout.variant,
            title: matchedCallout.title,
            stylePreset: theme.calloutStylePreset,
            color: calloutColor,
            fontFamily: theme.bodyFont,
            fontSizePt: 10.5,
          },
        });
        outline.push({
          id: createId('out'),
          kind: 'callout',
          title: `${matchedCallout.title} — ${bodyText.slice(0, 42)}${bodyText.length > 42 ? '…' : ''}`,
          blockId: blk.id,
          level: 3,
          color: calloutColor,
          badgeLabel: matchedCallout.title,
        });
        afterColonHeading = false;
        continue;
      }
    }

    // 5) Conversion intelligente en PUCES & NUMÉROTATIONS
    if (autoBulletsAndNumbering) {
      // 5a) Liste déjà détectée ou checklist "[ ] ..." / "✓ ..."
      if (blk.type === 'list-item') {
        const enriched = enrichProseRuns(blk.runs, palette, {
          autoBold,
          autoUnderline,
          autoColor,
          isListItem: true,
        });
        finalBlocks.push({
          ...blk,
          chapterId: currentChapterId,
          runs: enriched,
        });
        continue;
      }

      // 5b) Checklist ou puce spéciale ("✓ ", "✔ ", "→ ", "[ ] ", "[x] ", "a) ")
      const checkMatch = trimmed.match(/^(?:\[[ xX]?\]|[✓✔☑])\s+(.+)$/);
      if (checkMatch) {
        const prefixLen = plain.length - checkMatch[1].length;
        const sliced = sliceRunsExact(blk.runs, Math.max(0, prefixLen), plain.length);
        finalBlocks.push({
          ...blk,
          type: 'list-item',
          listType: 'custom',
          customBullet: '✓',
          chapterId: currentChapterId,
          runs: enrichProseRuns(sliced.length > 0 ? sliced : [{ text: checkMatch[1] }], palette, {
            autoBold,
            autoUnderline,
            autoColor,
            isListItem: true,
          }),
        });
        continue;
      }

      const alphaListMatch = trimmed.match(/^([a-z])\)\s+(.+)$/);
      if (alphaListMatch && !trimmed.includes('\n')) {
        const body = alphaListMatch[2].trim();
        finalBlocks.push({
          ...blk,
          type: 'list-item',
          listType: 'alpha-lower',
          chapterId: currentChapterId,
          runs: enrichProseRuns([{ text: body }], palette, {
            autoBold,
            autoUnderline,
            autoColor,
            isListItem: true,
          }),
        });
        continue;
      }

      // 5c) Énumération inline après ":" (ex: "Les étapes : 1) A ; 2) B ; 3) C.")
      const splitEnum = trySplitInlineEnumeration(
        { ...blk, chapterId: currentChapterId },
        palette,
        { autoBold, autoUnderline, autoColor }
      );
      if (splitEnum) {
        finalBlocks.push(...splitEnum);
        afterColonHeading = false;
        continue;
      }

      // 5d) Ligne courte juste après une grande ligne terminée par ":" -> puce élégante
      if (
        afterColonHeading &&
        trimmed.length <= 130 &&
        !trimmed.includes('\n') &&
        !trimmed.endsWith(':') &&
        !parseStandaloneEquationLine(trimmed)
      ) {
        finalBlocks.push({
          ...blk,
          type: 'list-item',
          listType: 'bullet',
          chapterId: currentChapterId,
          runs: enrichProseRuns(blk.runs, palette, {
            autoBold,
            autoUnderline,
            autoColor,
            isListItem: true,
          }),
        });
        continue;
      }
    }

    afterColonHeading = trimmed.endsWith(':');

    // 6) Paragraphes standards & citations : aération + enrichissement gras/souligné/couleur
    if (blk.styleId === 'quote') {
      const styledQuote = blk.runs.map((r) => ({
        ...r,
        italic: true,
        color: autoColor ? palette.quoteColor : r.color,
      }));
      finalBlocks.push({
        ...blk,
        chapterId: currentChapterId,
        runs: styledQuote,
      });
      continue;
    }

    const enrichedRuns = enrichProseRuns(blk.runs, palette, {
      autoBold,
      autoUnderline,
      autoColor,
    });
    const preparedBlock: FlowBlock = {
      ...blk,
      chapterId: currentChapterId,
      runs: enrichedRuns,
    };

    if (splitDenseParagraphs) {
      finalBlocks.push(...splitLongProseParagraph(preparedBlock));
    } else {
      finalBlocks.push(preparedBlock);
    }
  }

  // Compter précisément les enrichissements réellement présents sur les blocs finaux
  let wordCount = 0;
  let listItemsCount = 0;
  let equationsCount = 0;
  let underlinedCount = 0;
  let boldedCount = 0;
  let coloredCount = 0;

  for (const b of finalBlocks) {
    if (b.type === 'equation') {
      equationsCount += 1;
      continue;
    }
    if (b.type === 'table' && b.table) {
      for (const row of b.table.rows) {
        for (const cell of row) {
          const cellText = getPlainTextFromRuns(cell.runs).trim();
          if (cellText) {
            wordCount += cellText.split(/\s+/).filter(Boolean).length;
          }
          for (const r of cell.runs) {
            if (!r.text.trim()) continue;
            if (r.underline) underlinedCount += 1;
            if (r.bold) boldedCount += 1;
            if (r.color) coloredCount += 1;
          }
        }
      }
      continue;
    }
    if (b.type === 'list-item') listItemsCount += 1;
    const text = getPlainTextFromRuns(b.runs).trim();
    if (text) {
      wordCount += text.split(/\s+/).filter(Boolean).length;
    }
    for (const r of b.runs) {
      if (!r.text.trim()) continue;
      if (r.underline) underlinedCount += 1;
      if (r.bold) boldedCount += 1;
      if (r.color) coloredCount += 1;
    }
  }

  const highlights: string[] = [];
  if (partsCount > 0) highlights.push(`${partsCount} partie(s) structurée(s)`);
  if (chapters.length > 0) highlights.push(`${chapters.length} chapitre(s) identifié(s)`);
  if (outlinesCount > 0) highlights.push(`${outlinesCount} grande(s) ligne(s) mise(s) en relief`);
  if (listItemsCount > 0) highlights.push(`${listItemsCount} élément(s) à puces ou numérotés`);
  if (calloutsCount > 0) highlights.push(`${calloutsCount} encadré(s) créé(s)`);
  if (tablesCount > 0) highlights.push(`${tablesCount} tableau(x) structuré(s)`);
  if (underlinedCount > 0) highlights.push(`${underlinedCount} passage(s) souligné(s)`);
  if (coloredCount > 0) highlights.push(`${coloredCount} mise(s) en couleur`);
  if (boldedCount > 0) highlights.push(`${boldedCount} passage(s) en gras`);
  if (equationsCount > 0) highlights.push(`${equationsCount} équation(s) rendue(s)`);

  return {
    chapters,
    blocks: finalBlocks,
    outline,
    stats: {
      wordCount,
      blockCount: finalBlocks.length,
      partsCount,
      chaptersCount: chapters.length,
      outlinesCount,
      listItemsCount,
      calloutsCount,
      tablesCount,
      equationsCount,
      underlinedCount,
      boldedCount,
      coloredCount,
    },
    highlights,
  };
}

export const SAMPLE_EDITORIAL_TEXT = `Partie I : Fondements de la rédaction structurée

Chapitre 1 : L'art d'organiser les idées

Introduction
Un ouvrage clair repose sur une hiérarchie visuelle immédiate. Lorsqu'un lecteur ouvre une page, son regard doit repérer sans effort les grandes lignes, les définitions essentielles et les points de vigilance.

Définition : On appelle architecture éditoriale l'organisation harmonieuse des parties, des chapitres, des paragraphes aérés et des repères typographiques.

Les trois piliers d'une page réussie :
1) La clarté structurelle — chaque section répond à une question précise.
2) Le rythme visuel — alternance entre paragraphes, listes à puces et encadrés.
3) La hiérarchie typographique — utilisation maîtrisée du gras, du souligné et de la couleur.

À retenir : Il faut toujours privilégier des phrases nettes et mettre en valeur les notions clés avant de passer à la démonstration.

1.1 Application concrète sur un texte brut
Dans un document de travail, les idées arrivent souvent en bloc continu. Grâce à l'analyse automatique, les étapes importantes sont converties en puces ou en numérotation :
- Repérer les parties et chapitres principaux ;
- Souligner les concepts fondamentaux et les règles d'or ;
- Coloriser les alertes et les définitions importantes ;
- Mettre en forme les équations comme $$E = mc^2$$ ou $U_{n+1} = 2U_n + 1$.

| Élément détecté | Effet typographique | Gain de lecture |
| :--- | :--- | ---: |
| Parties et chapitres | Mise en relief et hiérarchie | 100 % |
| Définitions et alertes | Encadrés colorés automatiques | 45 % |
| Données structurées | Tableau mis en page | 60 % |

Attention : Un texte sans contraste visuel fatigue le lecteur après seulement deux pages de lecture continue.

Exemple : Dans un manuel pratique, encadrer une méthode permet d'augmenter la mémorisation de 45 % dès la première lecture.`;
