import type {
  BibliographyEntry,
  BookDocument,
  CanvasElement,
  Chapter,
  CoverDesign,
  EditorialStyleOverrides,
  FlowBlock,
  GlossaryEntry,
  Section,
  StyleDefinition,
  TableCell,
  ThemeDefinition,
} from '../../../core/model/types.ts';
import { CALLOUT_PRESETS, createDefaultSection, createId } from '../../../core/model/defaults.ts';
import { buildSectionFormatPatch, getSectionDimensionsMm } from '../../../core/layout/units.ts';
import { paginateDocument } from '../../../core/layout/paginator.ts';
import { buildStylesForTheme, findFontOptionByFamily, getThemeById } from '../../../core/themes/themes.ts';
import {
  createDefaultBookStructure,
  FOREWORD_PRESETS,
  HOWTOUSE_PRESETS,
} from '../../../core/editorial/coverPresets.ts';
import {
  buildPageDesignConfigFromPreset,
  PAGE_DESIGN_PRESETS,
} from '../../../core/editorial/pageDesigns.ts';
import type {
  BibliographySuggestion,
  BookDesign,
  BookOutline,
  BookRequestConfig,
  EditorialBlock,
  GeneratedChapterState,
  GlossarySuggestion,
} from '../types/index.ts';
import { buildVectorFigureSvgDataUrl } from './vectorFigureSvg.ts';

interface ConvertInput {
  config: BookRequestConfig;
  outline: BookOutline;
  design: BookDesign;
  chapters: GeneratedChapterState[];
  bibliography?: BibliographySuggestion[];
  glossary?: GlossarySuggestion[];
}

function buildCustomThemeFromDesign(design: BookDesign): ThemeDefinition {
  const base = getThemeById(design.themeId);
  const headingOpt = findFontOptionByFamily(design.typography.headingFont);
  const bodyOpt = findFontOptionByFamily(design.typography.bodyFont);

  return {
    ...base,
    palette: {
      primary: design.palette.primary,
      secondary: design.palette.secondary,
      accent: design.palette.accent,
      surface: design.palette.pageBackground,
      mutedSurface: design.palette.surfaceTint,
      text: design.palette.text,
      mutedText: design.palette.mutedText,
      border: design.palette.border,
    },
    headingFont: headingOpt?.cssFamily ?? base.headingFont,
    bodyFont: bodyOpt?.cssFamily ?? base.bodyFont,
    calloutStylePreset: design.components.calloutStyle,
    tablePreset: design.components.tableStyle,
    chapterBannerStyle: design.components.chapterOpening,
    separatorStyle: design.components.separatorStyle,
  };
}

function buildStyledDefinitions(theme: ThemeDefinition, design: BookDesign): Record<string, StyleDefinition> {
  const styles = buildStylesForTheme(theme);
  const isCenteredHeading =
    design.components.chapterOpening === 'academic' ||
    design.components.chapterOpening === 'editorial' ||
    design.components.chapterOpening === 'illustrated';

  styles['heading-1'] = {
    ...styles['heading-1'],
    fontSizePt: design.typography.heading1SizePt,
    color: design.components.chapterOpening === 'colorful' ? design.palette.primary : design.palette.heading,
    align: isCenteredHeading ? 'center' : 'left',
  };
  styles['heading-2'] = {
    ...styles['heading-2'],
    color: design.palette.secondary,
  };
  styles.body = {
    ...styles.body,
    fontSizePt: design.typography.bodySizePt,
    lineHeight: design.typography.lineHeight,
    color: design.palette.text,
  };
  styles.quote =
    design.components.quoteStyle === 'minimal-italic'
      ? {
          ...styles.quote,
          borderLeftColor: undefined,
          bgColor: 'transparent',
          color: design.palette.mutedText,
          align: 'center',
        }
      : {
          ...styles.quote,
          borderLeftColor: design.palette.accent,
          bgColor: design.palette.surfaceTint,
          color: design.palette.mutedText,
        };
  styles.callout = {
    ...styles.callout,
    fontFamily: theme.bodyFont,
    color: design.palette.text,
  };
  return styles;
}

function buildCoverFromDesign(
  config: BookRequestConfig,
  outline: BookOutline,
  design: BookDesign
): CoverDesign {
  const fontOpt = findFontOptionByFamily(design.coverPalette.fontFamily);
  return {
    enabled: true,
    templateId: design.coverLayoutKind,
    layoutKind: design.coverLayoutKind,
    backLayoutKind: design.backCoverLayoutKind,
    title: outline.title || config.title,
    subtitle: outline.subtitle || config.subtitle || config.objective,
    author: config.author?.trim() || 'Auteur',
    publisher: config.publisher?.trim() || 'Éditions BookStudio',
    isbn: '978-2-490123-12-0',
    editionLabel: design.coverPalette.editionLabel || config.bookTypeLabel || 'Édition éditoriale',
    backTitle: 'Présentation de l’ouvrage',
    backBlurb: design.coverPalette.backBlurb || outline.globalSummary,
    backQuote: design.coverPalette.backQuote || `« ${config.objective} »`,
    backAuthorBio: `${config.author?.trim() || 'L’auteur'} propose avec cet ouvrage une approche structurée et accessible de ${config.subject}.`,
    backPressQuotes: [
      `Public visé : ${config.targetAudience} (${config.readerLevel}).`,
      `Direction artistique : ${design.artDirectionNotes.slice(0, 140)}`,
    ],
    backPriceLabel: '',
    backCoverEnabled: true,
    showBarcode: true,
    coverImageLayout: 'contained',
    coverImageOverlayOpacity: 0.25,
    backCoverImageLayout: 'contained',
    primaryColor: design.coverPalette.primaryColor,
    accentColor: design.coverPalette.accentColor,
    textColor: design.coverPalette.textColor,
    bgColor: design.coverPalette.bgColor,
    fontFamily: fontOpt?.name ?? design.coverPalette.fontFamily,
    paperWeightGsm: 90,
    coverType: 'paperback',
    extraElements: [],
  };
}

function resolveCalloutIconName(variant: string): string | undefined {
  switch (variant) {
    case 'objectif':
    case 'competence':
      return 'Target';
    case 'definition':
    case 'vocabulaire':
      return 'BookOpen';
    case 'retenir':
    case 'memo':
    case 'synthese':
    case 'resume':
      return 'Bookmark';
    case 'attention':
    case 'important':
    case 'erreur':
      return 'AlertTriangle';
    case 'astuce':
    case 'conseil-examen':
      return 'Lightbulb';
    case 'exemple':
    case 'etude-de-cas':
      return 'Sparkles';
    case 'exercice':
    case 'qcm':
    case 'checklist':
      return 'CheckSquare';
    case 'methode':
    case 'plan-seance':
      return 'ListChecks';
    case 'citation':
      return 'Quote';
    default:
      return undefined;
  }
}

function resolveSeparatorText(style: BookDesign['components']['separatorStyle']): string {
  switch (style) {
    case 'ornament':
      return '✦   ◆   ✦';
    case 'dots':
      return '•   •   •';
    case 'double':
      return '══════════════';
    case 'line':
    default:
      return '──────────';
  }
}

function pushPageBreakIfNeeded(flow: FlowBlock[], sectionId: string, chapterId?: string): void {
  if (flow.length === 0) return;
  const last = flow[flow.length - 1];
  if (last.type === 'page-break' || last.type === 'column-break' || last.type === 'section-break') {
    return;
  }
  flow.push({
    id: createId('blk'),
    sectionId,
    chapterId,
    type: 'page-break',
    styleId: 'body',
    runs: [{ text: '' }],
    breakKind: 'page',
  });
}

function appendChapterOpenerFlow(params: {
  flow: FlowBlock[];
  sectionId: string;
  chapId: string;
  chap: GeneratedChapterState;
  objective?: string;
  design: BookDesign;
  theme: ThemeDefinition;
  allowObjectiveCard: boolean;
}): { startBlockId: string } {
  const { flow, sectionId, chapId, chap, objective, design, theme, allowObjectiveCard } = params;
  const opening = design.components.chapterOpening;
  const isCentered = opening === 'academic' || opening === 'editorial' || opening === 'illustrated';
  const align = isCentered ? 'center' : 'left';

  const kickerId = createId('blk');
  const headingBlockId = createId('blk');

  const kickerLabel = chap.partTitle?.trim()
    ? chap.number
      ? `${chap.partTitle.trim()} · Chapitre ${chap.number}`
      : chap.partTitle.trim()
    : chap.number
    ? `Chapitre ${chap.number}`
    : '';

  let startBlockId = headingBlockId;

  if (kickerLabel) {
    startBlockId = kickerId;
    const isPilledKicker = opening === 'illustrated' || opening === 'colorful';
    flow.push({
      id: kickerId,
      sectionId,
      chapterId: chapId,
      type: 'paragraph',
      styleId: 'caption',
      align,
      paragraphBg: isPilledKicker ? design.palette.surfaceTint : undefined,
      spaceBeforeMm: 1,
      spaceAfterMm: 1.2,
      keepWithNext: true,
      runs: [
        {
          text: kickerLabel,
          bold: true,
          fontFamily: theme.headingFont,
          fontSizePt: opening === 'minimal' ? 8.5 : 9,
          color:
            opening === 'modern' || opening === 'colorful'
              ? design.palette.accent
              : opening === 'minimal'
              ? design.palette.mutedText
              : design.palette.secondary,
          textCase: opening === 'modern' || opening === 'colorful' || opening === 'minimal' ? 'upper' : undefined,
          smallCaps: opening === 'academic' || opening === 'editorial',
          letterSpacingPt: 1.4,
        },
      ],
    });
  }

  const headingTitle = chap.number && !chap.partTitle ? `${chap.number}. ${chap.title}` : chap.title;

  flow.push({
    id: headingBlockId,
    sectionId,
    chapterId: chapId,
    type: 'heading',
    level: 1,
    styleId: 'heading-1',
    align,
    spaceBeforeMm: 0.5,
    spaceAfterMm: 1.5,
    keepWithNext: true,
    runs: [
      {
        text: headingTitle,
        color: opening === 'colorful' ? design.palette.primary : design.palette.heading,
      },
    ],
  });

  if (opening !== 'minimal' || design.components.separatorStyle !== 'line') {
    flow.push({
      id: createId('blk'),
      sectionId,
      chapterId: chapId,
      type: 'paragraph',
      styleId: 'caption',
      align,
      spaceBeforeMm: 0.5,
      spaceAfterMm: 3,
      keepWithNext: true,
      runs: [
        {
          text: resolveSeparatorText(design.components.separatorStyle),
          color: design.components.separatorStyle === 'line' ? design.palette.border : design.palette.accent,
          fontSizePt: design.components.separatorStyle === 'double' ? 8.5 : 10,
          letterSpacingPt: 0.5,
        },
      ],
    });
  }

  const firstBlockIsObjective =
    chap.blocks[0]?.type === 'callout' && chap.blocks[0].variant === 'objectif';

  if (
    allowObjectiveCard &&
    opening !== 'minimal' &&
    !firstBlockIsObjective &&
    objective?.trim() &&
    objective.trim().toLowerCase() !== chap.title.trim().toLowerCase()
  ) {
    flow.push({
      id: createId('blk'),
      sectionId,
      chapterId: chapId,
      type: 'callout',
      styleId: 'callout',
      keepWithNext: true,
      runs: [{ text: objective.trim() }],
      callout: {
        variant: 'objectif',
        title: 'Fil conducteur du chapitre',
        stylePreset: design.components.calloutStyle,
        color: design.palette.primary,
        fontFamily: theme.bodyFont,
        fontSizePt: Math.max(9.5, design.typography.bodySizePt - 0.6),
        layoutVariant: 'standard',
        styleOverrides: {
          primaryColor: design.palette.primary,
          secondaryColor: design.palette.secondary,
          accentColor: design.palette.accent,
          bgColor: design.palette.surfaceTint,
          textColor: design.palette.text,
          titleFont: theme.headingFont,
          bodyFont: theme.bodyFont,
          shapeVariant: opening === 'modern' || opening === 'colorful' ? 'banner' : 'asymmetric',
          borderVariant: 'left',
          shadowVariant: 'light',
          iconName: 'Compass',
        },
      },
    });
  }

  return { startBlockId };
}

interface PendingChartPlacement {
  anchorBlockId: string;
  chapterId: string;
  block: Extract<EditorialBlock, { type: 'chart' }>;
}

/**
 * Convertit l'ensemble (configuration + plan + direction artistique + chapitres générés)
 * en un véritable `BookDocument` natif BookStudio, 100 % éditable et paginable.
 */
export function convertGeneratedBookToBookDocument(input: ConvertInput): BookDocument {
  const { config, outline, design, chapters, bibliography = [], glossary = [] } = input;
  const now = new Date().toISOString();
  const theme = buildCustomThemeFromDesign(design);
  const styles = buildStyledDefinitions(theme, design);

  const formatPatch = buildSectionFormatPatch(design.pageRules.format, {
    format: 'CUSTOM',
    customWidthMm: config.customWidthMm ?? 210,
    customHeightMm: config.customHeightMm ?? 297,
  });

  const presetDesign =
    design.pageDesignPresetId && design.pageDesignPresetId !== 'none'
      ? PAGE_DESIGN_PRESETS.find((p) => p.id === design.pageDesignPresetId)
      : undefined;

  const usesFilledHeaderBadge =
    presetDesign?.headerBadgeStyle === 'pill-solid' ||
    presetDesign?.headerBadgeStyle === 'banner-ribbon' ||
    presetDesign?.headerBadgeStyle === 'tag-tab' ||
    presetDesign?.headerBadgeStyle === 'hexagon-crest';

  const pageDesign = presetDesign
    ? buildPageDesignConfigFromPreset(presetDesign, {
        primaryColor: design.palette.primary,
        secondaryColor: design.palette.secondary,
        accentColor: design.palette.accent,
        textColor: usesFilledHeaderBadge ? '#FFFFFF' : design.palette.heading,
        headerFontFamily: design.typography.headingFont,
      })
    : undefined;

  const section: Section = createDefaultSection({
    ...formatPatch,
    title: 'Corps de l’ouvrage',
    orientation: design.pageRules.orientation,
    margins: {
      top: design.pageRules.margins.top,
      bottom: design.pageRules.margins.bottom,
      inner: design.pageRules.margins.left,
      outer: design.pageRules.margins.right,
      gutter: 4,
    },
    columns: design.pageRules.columns,
    backgroundColor: design.palette.pageBackground,
    pageDesign,
    header: {
      enabled: true,
      leftText: '{bookTitle}',
      centerText: '',
      rightText: '{chapterTitle}',
      showRule: true,
      fontSizePt: 8.5,
      color: design.palette.mutedText,
    },
    footer: {
      enabled: true,
      leftText: '{author}',
      centerText: '',
      rightText: 'Page {page} / {totalPages}',
      showRule: true,
      fontSizePt: 8.5,
      color: design.palette.mutedText,
    },
  });

  const bookChapters: Chapter[] = [];
  const flow: FlowBlock[] = [];
  const pendingCharts: PendingChartPlacement[] = [];

  const figureWidthPct =
    design.pageRules.columns === 2
      ? 100
      : design.pageRules.format === 'POCHE' || design.pageRules.format === 'ROMAN'
      ? 100
      : design.pageRules.format === 'A5'
      ? 98
      : 92;

  chapters.forEach((chap, idx) => {
    const chapId = chap.chapterId || createId('chap');

    if (idx > 0) {
      pushPageBreakIfNeeded(flow, section.id, chapId);
    }

    const outlineChap = outline.chapters.find((c) => c.id === chap.chapterId);
    const { startBlockId } = appendChapterOpenerFlow({
      flow,
      sectionId: section.id,
      chapId,
      chap,
      objective: outlineChap?.objective,
      design,
      theme,
      allowObjectiveCard: config.visualMode !== 'text-only',
    });

    bookChapters.push({
      id: chapId,
      number: chap.number || String(idx + 1),
      title: chap.title,
      subtitle: chap.partTitle,
      objective: outlineChap?.objective,
      color: design.palette.primary,
      sectionId: section.id,
      startBlockId,
    });

    for (const eb of chap.blocks) {
      // Ignorer tout saut de page arbitraire dans le flux du chapitre
      if (eb.type === 'pageBreak') {
        continue;
      }

      if (eb.type === 'heading') {
        const cleanHeading = eb.content.trim();
        if (!cleanHeading) continue;
        // Évite un double titre 1 identique en ouverture
        if (eb.level === 1 && cleanHeading.toLowerCase() === chap.title.trim().toLowerCase()) {
          continue;
        }
        const styleId = eb.level === 1 ? 'heading-1' : eb.level === 2 ? 'heading-2' : 'heading-3';
        flow.push({
          id: createId('blk'),
          sectionId: section.id,
          chapterId: chapId,
          type: 'heading',
          level: eb.level,
          styleId,
          runs: [{ text: cleanHeading }],
          keepWithNext: true,
        });
        continue;
      }

      if (eb.type === 'paragraph') {
        const cleanText = eb.content.trim();
        if (!cleanText) continue;
        flow.push({
          id: createId('blk'),
          sectionId: section.id,
          chapterId: chapId,
          type: 'paragraph',
          styleId: eb.styleId && styles[eb.styleId] ? eb.styleId : 'body',
          runs: [{ text: cleanText }],
        });
        continue;
      }

      if (eb.type === 'list') {
        for (const item of eb.items) {
          const cleanItem = item.trim();
          if (!cleanItem) continue;
          flow.push({
            id: createId('blk'),
            sectionId: section.id,
            chapterId: chapId,
            type: 'list-item',
            styleId: 'body',
            listType: eb.ordered ? 'decimal' : 'bullet',
            runs: [{ text: cleanItem }],
          });
        }
        continue;
      }

      if (eb.type === 'quote') {
        const cleanQuote = eb.content.trim();
        if (!cleanQuote) continue;
        const quoteStyle = design.components.quoteStyle;

        if (quoteStyle === 'pull-quote' || quoteStyle === 'framed-tint') {
          const isPull = quoteStyle === 'pull-quote';
          flow.push({
            id: createId('blk'),
            sectionId: section.id,
            chapterId: chapId,
            type: 'callout',
            styleId: 'callout',
            runs: [{ text: `« ${cleanQuote} »`, italic: true }],
            callout: {
              variant: 'citation',
              title: eb.attribution?.trim() || (isPull ? 'Extrait clé' : 'Citation'),
              stylePreset: isPull ? 'minimal-shadow' : 'accent-left',
              color: isPull ? design.palette.accent : design.palette.primary,
              fontFamily: theme.bodyFont,
              fontSizePt: design.typography.bodySizePt,
              layoutVariant: isPull ? 'pull-quote' : 'standard',
              styleOverrides: {
                primaryColor: isPull ? design.palette.accent : design.palette.primary,
                secondaryColor: design.palette.secondary,
                accentColor: design.palette.accent,
                bgColor: design.palette.surfaceTint,
                textColor: isPull ? design.palette.heading : design.palette.text,
                titleColor: isPull ? design.palette.accent : design.palette.primary,
                titleFont: theme.headingFont,
                bodyFont: theme.bodyFont,
                borderVariant: isPull ? 'top' : 'left',
                shapeVariant: isPull ? 'rounded-rect' : 'card',
                shadowVariant: isPull ? 'light' : 'none',
                iconName: 'Quote',
              },
            },
          });
          continue;
        }

        const quoteText = eb.attribution?.trim()
          ? `« ${cleanQuote} »\n— ${eb.attribution.trim()}`
          : `« ${cleanQuote} »`;
        flow.push({
          id: createId('blk'),
          sectionId: section.id,
          chapterId: chapId,
          type: 'paragraph',
          styleId: 'quote',
          align: quoteStyle === 'minimal-italic' ? 'center' : 'left',
          runs: [{ text: quoteText, italic: true }],
          paragraphBg: quoteStyle === 'minimal-italic' ? 'transparent' : design.palette.surfaceTint,
        });
        continue;
      }

      if (eb.type === 'table') {
        const headerCells: TableCell[] = eb.headers.map((h) => ({
          id: createId('cell'),
          runs: [{ text: h, bold: true }],
          bold: true,
          bgColor: design.palette.surfaceTint,
          align: 'left',
        }));
        const bodyRows: TableCell[][] = eb.rows.map((row) =>
          eb.headers.map((_, colIdx) => ({
            id: createId('cell'),
            runs: [{ text: row[colIdx] ?? '' }],
            align: 'left',
          }))
        );
        if (eb.caption) {
          flow.push({
            id: createId('blk'),
            sectionId: section.id,
            chapterId: chapId,
            type: 'paragraph',
            styleId: 'caption',
            runs: [{ text: eb.caption, italic: true }],
            keepWithNext: true,
          });
        }
        flow.push({
          id: createId('blk'),
          sectionId: section.id,
          chapterId: chapId,
          type: 'table',
          styleId: 'body',
          runs: [{ text: '' }],
          table: {
            rows: [headerCells, ...bodyRows],
            preset: design.components.tableStyle,
            headerRows: 1,
            repeatHeader: true,
            keepTogether: true,
            borderColor: design.palette.border,
            cellPaddingMm: 2.2,
          },
        });
        continue;
      }

      if (eb.type === 'callout') {
        const presetMeta = CALLOUT_PRESETS[eb.variant] ?? CALLOUT_PRESETS.retenir;
        const calloutColor = design.palette.primary || presetMeta.defaultColor;
        const iconName = resolveCalloutIconName(eb.variant);
        const shapeVariant: EditorialStyleOverrides['shapeVariant'] =
          design.components.chapterOpening === 'modern' ||
          design.components.chapterOpening === 'colorful' ||
          design.components.chapterOpening === 'illustrated'
            ? 'rounded-rect'
            : 'card';

        flow.push({
          id: createId('blk'),
          sectionId: section.id,
          chapterId: chapId,
          type: 'callout',
          styleId: 'callout',
          runs: [{ text: eb.content }],
          callout: {
            variant: eb.variant,
            title: eb.title,
            stylePreset: design.components.calloutStyle,
            color: calloutColor,
            fontFamily: theme.bodyFont,
            fontSizePt: Math.max(9.5, design.typography.bodySizePt - 0.5),
            layoutVariant: eb.layoutVariant,
            zones: eb.zones?.map((z) => ({
              id: createId('zone'),
              label: z.label,
              content: z.content,
              role: 'text',
            })),
            styleOverrides: {
              primaryColor: design.palette.primary,
              secondaryColor: design.palette.secondary,
              accentColor: design.palette.accent,
              bgColor: design.palette.surfaceTint,
              textColor: design.palette.text,
              titleFont: theme.headingFont,
              bodyFont: theme.bodyFont,
              shapeVariant,
              shadowVariant: 'light',
              iconName,
            },
          },
        });
        continue;
      }

      if (eb.type === 'equation') {
        flow.push({
          id: createId('blk'),
          sectionId: section.id,
          chapterId: chapId,
          type: 'equation',
          styleId: 'body',
          runs: [{ text: eb.latex }],
          equation: {
            latex: eb.latex,
            displayMode: true,
            frameStyle: 'tinted',
            color: design.palette.heading,
            bgColor: design.palette.surfaceTint,
            borderColor: design.palette.border,
            align: 'center',
          },
        });
        if (eb.caption) {
          flow.push({
            id: createId('blk'),
            sectionId: section.id,
            chapterId: chapId,
            type: 'paragraph',
            styleId: 'caption',
            runs: [{ text: eb.caption, italic: true }],
          });
        }
        continue;
      }

      if (eb.type === 'figure') {
        const svgDataUrl = buildVectorFigureSvgDataUrl(
          {
            figureKind: eb.figureKind,
            title: eb.title,
            nodes: eb.nodes,
          },
          design
        );
        flow.push({
          id: createId('blk'),
          sectionId: section.id,
          chapterId: chapId,
          type: 'image-inline',
          styleId: 'caption',
          runs: [{ text: eb.caption || eb.title }],
          image: {
            src: svgDataUrl,
            alt: eb.alt,
            caption: eb.caption || eb.title,
            widthPct: figureWidthPct,
            frame: 'rounded',
          },
        });
        continue;
      }

      if (eb.type === 'chart') {
        const anchorId = createId('blk');
        flow.push({
          id: anchorId,
          sectionId: section.id,
          chapterId: chapId,
          type: 'paragraph',
          styleId: 'caption',
          keepWithNext: true,
          runs: [
            {
              text: eb.caption ? `Graphique — ${eb.title} : ${eb.caption}` : `Graphique — ${eb.title}`,
              italic: true,
            },
          ],
        });
        pendingCharts.push({
          anchorBlockId: anchorId,
          chapterId: chapId,
          block: eb,
        });
      }
    }
  });

  // Page de conclusion uniquement si rédigée dans le plan
  if (outline.conclusionDraft?.trim()) {
    const conclChapId = createId('chap');
    const conclHeadId = createId('blk');
    pushPageBreakIfNeeded(flow, section.id, conclChapId);
    flow.push(
      {
        id: conclHeadId,
        sectionId: section.id,
        chapterId: conclChapId,
        type: 'heading',
        level: 1,
        styleId: 'heading-1',
        runs: [{ text: 'Conclusion générale' }],
        keepWithNext: true,
      },
      {
        id: createId('blk'),
        sectionId: section.id,
        chapterId: conclChapId,
        type: 'paragraph',
        styleId: 'body',
        runs: [{ text: outline.conclusionDraft.trim() }],
      }
    );
    bookChapters.push({
      id: conclChapId,
      number: String(bookChapters.length + 1),
      title: 'Conclusion générale',
      color: design.palette.primary,
      sectionId: section.id,
      startBlockId: conclHeadId,
    });
  }

  const rawBibEntries: BibliographyEntry[] = bibliography.map((b, idx) => ({
    id: createId('bib'),
    key: b.key || `REF${idx + 1}`,
    author: b.author,
    title: b.title,
    year: b.year,
    publisher: b.publisher,
  }));
  const bibEntries = config.includeBibliography ? rawBibEntries : [];

  if (bibEntries.length > 0) {
    pushPageBreakIfNeeded(flow, section.id);
    flow.push(
      {
        id: createId('blk'),
        sectionId: section.id,
        type: 'heading',
        level: 1,
        styleId: 'heading-1',
        runs: [{ text: 'Bibliographie & Sources' }],
        keepWithNext: true,
      },
      {
        id: createId('blk'),
        sectionId: section.id,
        type: 'bibliography',
        styleId: 'bibliography',
        runs: [{ text: '' }],
      }
    );
  }

  const glossEntries: GlossaryEntry[] = glossary.map((g) => ({
    id: createId('glo'),
    term: g.term,
    definition: g.definition,
  }));

  if (glossEntries.length > 0) {
    if (bibEntries.length === 0) {
      pushPageBreakIfNeeded(flow, section.id);
    }
    flow.push(
      {
        id: createId('blk'),
        sectionId: section.id,
        type: 'heading',
        level: 1,
        styleId: 'heading-1',
        runs: [{ text: 'Glossaire' }],
        keepWithNext: true,
      },
      {
        id: createId('blk'),
        sectionId: section.id,
        type: 'glossary',
        styleId: 'body',
        runs: [{ text: '' }],
      }
    );
  }

  const baseDoc: BookDocument = {
    id: createId('doc'),
    version: 1,
    title: outline.title || config.title,
    subtitle: outline.subtitle || config.subtitle || '',
    author: config.author?.trim() || 'Auteur',
    publisher: config.publisher?.trim() || 'Éditions BookStudio',
    isbn: '978-2-490123-12-0',
    language: config.language || 'fr',
    category: config.bookType,
    status: 'draft',
    isFavorite: false,
    isShared: false,
    createdAt: now,
    updatedAt: now,
    themeId: theme.id,
    bookPalette: {
      primary: design.palette.primary,
      secondary: design.palette.secondary,
      accent: design.palette.accent,
      softSurface: design.palette.surfaceTint,
    },
    styles,
    sections: [section],
    chapters: bookChapters,
    flow,
    pageMetas: [],
    elements: [],
    cover: buildCoverFromDesign(config, outline, design),
    footnotes: [],
    bibliography: bibEntries,
    glossary: glossEntries,
    comments: [],
    numbering: {
      chapters: 'arabic',
      figuresPrefix: 'Figure',
      tablesPrefix: 'Tableau',
      exercisesPrefix: 'Exercice',
      equationsPrefix: 'Éq.',
    },
    snapshots: [],
    wordGoal: config.targetWords,
  };

  // Structure éditoriale : activer uniquement les pages véritablement justifiées
  const baseStruct = createDefaultBookStructure(baseDoc);
  const fwPreset =
    config.bookType === 'livres-scolaires' || config.bookType === 'manuels-pedagogiques'
      ? FOREWORD_PRESETS[1]
      : FOREWORD_PRESETS[0];
  const htuPreset = HOWTOUSE_PRESETS[0];
  const forewordBody = outline.forewordDraft?.trim() || outline.globalSummary?.trim() || '';

  baseDoc.bookStructure = {
    ...baseStruct,
    toc: {
      ...baseStruct.toc,
      enabled: true,
      presetId: config.bookType === 'litterature' ? 'minimal-rules' : 'classic-dots',
      accentColor: design.palette.primary,
    },
    foreword: {
      ...baseStruct.foreword,
      enabled: Boolean(forewordBody),
      presetId: fwPreset.id,
      title: fwPreset.title,
      subtitle: outline.subtitle || fwPreset.subtitle,
      body: forewordBody,
      signature: config.author?.trim() || '',
    },
    howToUse: {
      ...baseStruct.howToUse,
      enabled:
        config.bookType === 'livres-scolaires' ||
        config.bookType === 'manuels-pedagogiques' ||
        config.bookType === 'cahiers-exercices' ||
        (config.bookType === 'formation' && config.targetPages >= 24),
      presetId: htuPreset.id,
    },
    index: {
      ...baseStruct.index,
      // N'activer l'index alphabétique que s'il existe de vrais termes (évite un doublon du Sommaire)
      enabled: glossEntries.length >= 3,
    },
  };

  // Placement co-localisé des graphiques natifs CanvasElement + légende sans orphelin ni débordement
  if (pendingCharts.length > 0) {
    const paletteColors = [design.palette.primary, design.palette.secondary, design.palette.accent, '#0D9488'];
    const { heightMm } = getSectionDimensionsMm(section);
    const bodyTopReserve = Math.max(section.margins.top + 11, 16);
    const bottomReserve = Math.max(section.margins.bottom + 11, 16);
    const usableBodyH = Math.max(60, heightMm - bodyTopReserve - bottomReserve);
    const chartHeightMm = Math.min(72, Math.max(44, Math.round(usableBodyH * 0.34)));
    const bottomLimit = heightMm - bottomReserve;

    for (const pending of pendingCharts) {
      let currentLayout = paginateDocument(baseDoc);
      let anchorPageIndex = currentLayout.blockPageMap[pending.anchorBlockId] ?? 0;
      let anchorPage = currentLayout.pages[anchorPageIndex];
      let anchorSlice = anchorPage?.flowSlices.find((s) => s.block.id === pending.anchorBlockId);
      let targetYMm = anchorSlice ? anchorSlice.yMm + anchorSlice.heightMm + 2.5 : bodyTopReserve;

      // Si le graphique ne tient pas sous sa légende sur la page courante, déplacer légende + graphique ensemble
      if (targetYMm + chartHeightMm > bottomLimit && (!anchorSlice || anchorSlice.yMm > bodyTopReserve + 4)) {
        const anchorIdx = baseDoc.flow.findIndex((b) => b.id === pending.anchorBlockId);
        if (anchorIdx > 0 && baseDoc.flow[anchorIdx - 1].type !== 'page-break') {
          baseDoc.flow.splice(anchorIdx, 0, {
            id: createId('blk'),
            sectionId: section.id,
            chapterId: pending.chapterId,
            type: 'page-break',
            styleId: 'body',
            runs: [{ text: '' }],
            breakKind: 'page',
          });
          currentLayout = paginateDocument(baseDoc);
          anchorPageIndex = currentLayout.blockPageMap[pending.anchorBlockId] ?? 0;
          anchorPage = currentLayout.pages[anchorPageIndex];
          anchorSlice = anchorPage?.flowSlices.find((s) => s.block.id === pending.anchorBlockId);
          targetYMm = anchorSlice ? anchorSlice.yMm + anchorSlice.heightMm + 2.5 : bodyTopReserve;
        }
      }

      const xMm = anchorPage ? anchorPage.leftMarginMm : section.margins.inner + section.margins.gutter;
      const chartWidthMm = anchorPage
        ? Math.max(60, anchorPage.widthMm - anchorPage.leftMarginMm - anchorPage.rightMarginMm)
        : 120;

      const chartEl: CanvasElement = {
        id: createId('chart'),
        pageIndex: anchorPageIndex,
        pageId: anchorPage?.id ?? `page-${anchorPageIndex + 1}`,
        type: 'chart',
        layerName: pending.block.title,
        xMm,
        yMm: Math.min(targetYMm, Math.max(bodyTopReserve, bottomLimit - chartHeightMm)),
        widthMm: chartWidthMm,
        heightMm: chartHeightMm,
        rotationDeg: 0,
        zIndex: baseDoc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        fillColor: '#FFFFFF',
        strokeColor: design.palette.border,
        strokeWidthPt: 0.75,
        borderRadiusMm: 3,
        chartData: {
          chartType: pending.block.chartType,
          title: pending.block.title,
          labels: pending.block.labels,
          series: pending.block.series.map((s, sIdx) => ({
            id: createId('ser'),
            name: s.name,
            color: s.color ?? paletteColors[sIdx % paletteColors.length],
            values: s.values,
          })),
          showLegend: true,
          showValues: true,
          showGrid: true,
        },
      };

      baseDoc.elements.push(chartEl);
    }
  }

  return baseDoc;
}
