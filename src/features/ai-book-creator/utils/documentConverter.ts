import type {
  BibliographyEntry,
  BookDocument,
  CanvasElement,
  Chapter,
  CoverDesign,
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
  styles['heading-1'] = {
    ...styles['heading-1'],
    fontSizePt: design.typography.heading1SizePt,
    color: design.palette.heading,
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
  styles.quote = {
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

  chapters.forEach((chap, idx) => {
    const chapId = chap.chapterId || createId('chap');
    const headingBlockId = createId('blk');

    if (idx > 0) {
      flow.push({
        id: createId('blk'),
        sectionId: section.id,
        chapterId: chapId,
        type: 'page-break',
        styleId: 'body',
        runs: [{ text: '' }],
        breakKind: 'page',
      });
    }

    const chapterHeadingText = chap.number
      ? `Chapitre ${chap.number} — ${chap.title}`
      : chap.title;

    flow.push({
      id: headingBlockId,
      sectionId: section.id,
      chapterId: chapId,
      type: 'heading',
      level: 1,
      styleId: 'heading-1',
      runs: [{ text: chapterHeadingText }],
      keepWithNext: true,
    });

    const outlineChap = outline.chapters.find((c) => c.id === chap.chapterId);

    bookChapters.push({
      id: chapId,
      number: chap.number || String(idx + 1),
      title: chap.title,
      subtitle: chap.partTitle,
      objective: outlineChap?.objective,
      color: design.palette.primary,
      sectionId: section.id,
      startBlockId: headingBlockId,
    });

    for (const eb of chap.blocks) {
      if (eb.type === 'heading') {
        // Évite un double titre 1 identique en ouverture
        if (eb.level === 1 && eb.content.trim().toLowerCase() === chap.title.trim().toLowerCase()) {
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
          runs: [{ text: eb.content }],
          keepWithNext: true,
        });
        continue;
      }

      if (eb.type === 'paragraph') {
        flow.push({
          id: createId('blk'),
          sectionId: section.id,
          chapterId: chapId,
          type: 'paragraph',
          styleId: eb.styleId && styles[eb.styleId] ? eb.styleId : 'body',
          runs: [{ text: eb.content }],
        });
        continue;
      }

      if (eb.type === 'list') {
        for (const item of eb.items) {
          flow.push({
            id: createId('blk'),
            sectionId: section.id,
            chapterId: chapId,
            type: 'list-item',
            styleId: 'body',
            listType: eb.ordered ? 'decimal' : 'bullet',
            runs: [{ text: item }],
          });
        }
        continue;
      }

      if (eb.type === 'quote') {
        const quoteText = eb.attribution ? `« ${eb.content} »\n— ${eb.attribution}` : `« ${eb.content} »`;
        flow.push({
          id: createId('blk'),
          sectionId: section.id,
          chapterId: chapId,
          type: 'paragraph',
          styleId: 'quote',
          runs: [{ text: quoteText, italic: true }],
          paragraphBg: design.palette.surfaceTint,
          paragraphBorder: {
            color: design.palette.accent,
            widthPt: 2,
            style: 'solid',
          },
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
            widthPct: 92,
            frame: 'rounded',
          },
        });
        continue;
      }

      if (eb.type === 'chart') {
        // Place un bloc légende d'ancrage dans le flux ; le graphique natif CanvasElement
        // sera ancré précisément après le premier calcul de pagination.
        const anchorId = createId('blk');
        flow.push({
          id: anchorId,
          sectionId: section.id,
          chapterId: chapId,
          type: 'paragraph',
          styleId: 'caption',
          runs: [{ text: eb.caption ? `Graphique — ${eb.title} : ${eb.caption}` : `Graphique — ${eb.title}`, italic: true }],
        });
        pendingCharts.push({
          anchorBlockId: anchorId,
          chapterId: chapId,
          block: eb,
        });
        continue;
      }

      if (eb.type === 'pageBreak') {
        flow.push({
          id: createId('blk'),
          sectionId: section.id,
          chapterId: chapId,
          type: 'page-break',
          styleId: 'body',
          runs: [{ text: '' }],
          breakKind: 'page',
        });
      }
    }
  });

  // Page de conclusion si fournie dans le plan
  if (outline.conclusionDraft?.trim()) {
    const conclChapId = createId('chap');
    const conclHeadId = createId('blk');
    flow.push(
      {
        id: createId('blk'),
        sectionId: section.id,
        chapterId: conclChapId,
        type: 'page-break',
        styleId: 'body',
        runs: [{ text: '' }],
        breakKind: 'page',
      },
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

  const bibEntries: BibliographyEntry[] = bibliography.map((b, idx) => ({
    id: createId('bib'),
    key: b.key || `REF${idx + 1}`,
    author: b.author,
    title: b.title,
    year: b.year,
    publisher: b.publisher,
  }));

  if (bibEntries.length > 0) {
    flow.push(
      {
        id: createId('blk'),
        sectionId: section.id,
        type: 'page-break',
        styleId: 'body',
        runs: [{ text: '' }],
        breakKind: 'page',
      },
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

  // Structure éditoriale : Sommaire + Avant-propos + Mode d'utilisation + Index
  const baseStruct = createDefaultBookStructure(baseDoc);
  const fwPreset =
    config.bookType === 'livres-scolaires' || config.bookType === 'manuels-pedagogiques'
      ? FOREWORD_PRESETS[1]
      : FOREWORD_PRESETS[0];
  const htuPreset = HOWTOUSE_PRESETS[0];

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
      enabled: Boolean(outline.forewordDraft?.trim() || outline.globalSummary),
      presetId: fwPreset.id,
      title: fwPreset.title,
      subtitle: outline.subtitle || fwPreset.subtitle,
      body: outline.forewordDraft?.trim() || outline.globalSummary,
      signature: config.author?.trim() || '',
    },
    howToUse: {
      ...baseStruct.howToUse,
      enabled:
        config.bookType === 'livres-scolaires' ||
        config.bookType === 'manuels-pedagogiques' ||
        config.bookType === 'cahiers-exercices' ||
        config.bookType === 'formation',
      presetId: htuPreset.id,
    },
    index: {
      ...baseStruct.index,
      enabled: chapters.length >= 3,
    },
  };

  // Placement intelligent des graphiques natifs CanvasElement sans chevauchement
  if (pendingCharts.length > 0) {
    const paletteColors = [design.palette.primary, design.palette.secondary, design.palette.accent, '#0D9488'];
    const { widthMm, heightMm } = getSectionDimensionsMm(section);
    const chartWidthMm = Math.max(80, widthMm - section.margins.inner - section.margins.outer - section.margins.gutter);
    const chartHeightMm = 66;

    for (const pending of pendingCharts) {
      const currentLayout = paginateDocument(baseDoc);
      const anchorPageIndex = currentLayout.blockPageMap[pending.anchorBlockId] ?? 0;
      const anchorPage = currentLayout.pages[anchorPageIndex];
      const anchorSlice = anchorPage?.flowSlices.find((s) => s.block.id === pending.anchorBlockId);

      let targetPageIndex = anchorPageIndex;
      let targetYMm = anchorSlice ? anchorSlice.yMm + anchorSlice.heightMm + 3 : section.margins.top + 18;
      if (targetYMm + chartHeightMm > heightMm - section.margins.bottom - 14) {
        targetPageIndex = anchorPageIndex + 1;
        targetYMm = section.margins.top + 16;
      }

      const targetPage = currentLayout.pages[targetPageIndex];
      const chartEl: CanvasElement = {
        id: createId('chart'),
        pageIndex: targetPageIndex,
        pageId: targetPage?.id ?? `page-${targetPageIndex + 1}`,
        type: 'chart',
        layerName: pending.block.title,
        xMm: section.margins.inner + section.margins.gutter,
        yMm: targetYMm,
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
