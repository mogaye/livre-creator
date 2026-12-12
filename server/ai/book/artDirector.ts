import type {
  BookDesign,
  BookOutline,
  BookRequestConfig,
} from '../../../src/features/ai-book-creator/types/index.ts';
import type { AIProvider, AIUsageMetrics } from '../providers/AIProvider.ts';
import {
  BookDesignSchema,
  sanitizeFontName,
  sanitizeHexColor,
} from '../schemas.ts';
import {
  VALID_BACK_COVER_LAYOUTS,
  VALID_CALLOUT_STYLES,
  VALID_COVER_LAYOUTS,
  VALID_PAGE_DESIGN_CATALOG,
  VALID_TABLE_STYLES,
  VALID_THEME_CATALOG,
} from './catalog.ts';

function computeMarginsMm(preset: BookRequestConfig['marginsPreset'], format: BookRequestConfig['format']) {
  if (format === 'POCHE' || format === 'ROMAN') {
    if (preset === 'serre') return { top: 13, right: 12, bottom: 15, left: 14 };
    if (preset === 'large') return { top: 20, right: 18, bottom: 22, left: 20 };
    return { top: 16, right: 14, bottom: 18, left: 16 };
  }
  if (preset === 'serre') return { top: 14, right: 14, bottom: 16, left: 16 };
  if (preset === 'large') return { top: 26, right: 24, bottom: 28, left: 26 };
  return { top: 20, right: 18, bottom: 22, left: 20 };
}

function defaultFontsForCategory(bookType: BookRequestConfig['bookType']): {
  bodyFont: string;
  headingFont: string;
  coverFont: string;
  themeId: string;
  coverLayoutKind: BookDesign['coverLayoutKind'];
  pageDesignPresetId: string;
  chapterOpening: BookDesign['components']['chapterOpening'];
  separatorStyle: BookDesign['components']['separatorStyle'];
  quoteStyle: string;
  calloutStyle: BookDesign['components']['calloutStyle'];
  tableStyle: BookDesign['components']['tableStyle'];
} {
  switch (bookType) {
    case 'litterature':
      return {
        bodyFont: 'Lora',
        headingFont: 'Cormorant Garamond',
        coverFont: 'Cormorant Garamond',
        themeId: 'elegant',
        coverLayoutKind: 'ivory-classical',
        pageDesignPresetId: 'arabesques-angles',
        chapterOpening: 'editorial',
        separatorStyle: 'ornament',
        quoteStyle: 'minimal-italic',
        calloutStyle: 'double-frame',
        tableStyle: 'minimal',
      };
    case 'livres-scolaires':
    case 'manuels-pedagogiques':
    case 'cahiers-exercices':
      return {
        bodyFont: 'Nunito',
        headingFont: 'Poppins',
        coverFont: 'Montserrat',
        themeId: 'pedagogique',
        coverLayoutKind: 'school-rounded',
        pageDesignPresetId: 'chapitre-capsule-emeraude',
        chapterOpening: 'illustrated',
        separatorStyle: 'dots',
        quoteStyle: 'framed-tint',
        calloutStyle: 'header-bar',
        tableStyle: 'pedagogical',
      };
    case 'livres-professionnels':
    case 'rapports-memoires':
      return {
        bodyFont: 'Inter',
        headingFont: 'Plus Jakarta Sans',
        coverFont: 'Plus Jakarta Sans',
        themeId: 'corporate',
        coverLayoutKind: 'swiss-minimal',
        pageDesignPresetId: 'epure-bicolore',
        chapterOpening: 'modern',
        separatorStyle: 'line',
        quoteStyle: 'left-border',
        calloutStyle: 'accent-left',
        tableStyle: 'modern',
      };
    case 'magazines':
      return {
        bodyFont: 'Plus Jakarta Sans',
        headingFont: 'Montserrat',
        coverFont: 'Montserrat',
        themeId: 'magazine-contemporain',
        coverLayoutKind: 'magazine-pop',
        pageDesignPresetId: 'trio-points-emeraude',
        chapterOpening: 'colorful',
        separatorStyle: 'double',
        quoteStyle: 'pull-quote',
        calloutStyle: 'split-pill',
        tableStyle: 'colorful',
      };
    default:
      return {
        bodyFont: 'Source Serif 4',
        headingFont: 'Fraunces',
        coverFont: 'Playfair Display',
        themeId: 'editorial',
        coverLayoutKind: 'sage-notched',
        pageDesignPresetId: 'feuillage-lisere',
        chapterOpening: 'editorial',
        separatorStyle: 'double',
        quoteStyle: 'pull-quote',
        calloutStyle: 'minimal-shadow',
        tableStyle: 'pedagogical',
      };
  }
}

function formatGroupedPageDesigns(): string {
  const byCat = new Map<string, string[]>();
  for (const p of VALID_PAGE_DESIGN_CATALOG) {
    const list = byCat.get(p.category) ?? [];
    list.push(`${p.id} (${p.name})`);
    byCat.set(p.category, list);
  }
  return Array.from(byCat.entries())
    .map(([cat, items]) => `  - [${cat}] ${items.join(', ')}`)
    .join('\n');
}

export function normalizeBookDesign(raw: Record<string, unknown>, config: BookRequestConfig): BookDesign {
  const defaults = defaultFontsForCategory(config.bookType);
  const themeIds = new Set(VALID_THEME_CATALOG.map((t) => t.id));
  const themeId = typeof raw.themeId === 'string' && themeIds.has(raw.themeId) ? raw.themeId : defaults.themeId;

  const pageDesignIds = new Set(VALID_PAGE_DESIGN_CATALOG.map((p) => p.id));
  const pageDesignPresetId =
    typeof raw.pageDesignPresetId === 'string' && pageDesignIds.has(raw.pageDesignPresetId)
      ? raw.pageDesignPresetId
      : defaults.pageDesignPresetId;

  const coverLayouts = new Set<string>(VALID_COVER_LAYOUTS);
  const coverLayoutKind =
    typeof raw.coverLayoutKind === 'string' && coverLayouts.has(raw.coverLayoutKind)
      ? (raw.coverLayoutKind as BookDesign['coverLayoutKind'])
      : defaults.coverLayoutKind;

  const backLayouts = new Set<string>(VALID_BACK_COVER_LAYOUTS);
  const backCoverLayoutKind =
    typeof raw.backCoverLayoutKind === 'string' && backLayouts.has(raw.backCoverLayoutKind)
      ? (raw.backCoverLayoutKind as BookDesign['backCoverLayoutKind'])
      : 'parchment-split';

  const rawCover = (raw.coverPalette ?? {}) as Record<string, unknown>;
  const rawPalette = (raw.palette ?? {}) as Record<string, unknown>;
  const rawTypo = (raw.typography ?? {}) as Record<string, unknown>;
  const rawPageRules = (raw.pageRules ?? {}) as Record<string, unknown>;
  const rawComp = (raw.components ?? {}) as Record<string, unknown>;

  const bodySizeBase = config.preferredFontSizePt ?? (config.density === 'aeree' ? 11.5 : config.density === 'dense' ? 9.8 : 10.8);
  const margins = computeMarginsMm(config.marginsPreset, config.format);

  const calloutStyle =
    typeof rawComp.calloutStyle === 'string' && (VALID_CALLOUT_STYLES as readonly string[]).includes(rawComp.calloutStyle)
      ? (rawComp.calloutStyle as BookDesign['components']['calloutStyle'])
      : defaults.calloutStyle;

  const tableStyle =
    typeof rawComp.tableStyle === 'string' && (VALID_TABLE_STYLES as readonly string[]).includes(rawComp.tableStyle)
      ? (rawComp.tableStyle as BookDesign['components']['tableStyle'])
      : defaults.tableStyle;

  const chapterOpenings = ['academic', 'modern', 'minimal', 'editorial', 'illustrated', 'colorful'] as const;
  const chapterOpening =
    typeof rawComp.chapterOpening === 'string' && (chapterOpenings as readonly string[]).includes(rawComp.chapterOpening)
      ? (rawComp.chapterOpening as BookDesign['components']['chapterOpening'])
      : defaults.chapterOpening;

  const sepStyles = ['line', 'double', 'ornament', 'dots'] as const;
  const separatorStyle =
    typeof rawComp.separatorStyle === 'string' && (sepStyles as readonly string[]).includes(rawComp.separatorStyle)
      ? (rawComp.separatorStyle as BookDesign['components']['separatorStyle'])
      : defaults.separatorStyle;

  const allowedQuoteStyles = new Set(['left-border', 'pull-quote', 'framed-tint', 'minimal-italic']);
  const quoteStyle =
    typeof rawComp.quoteStyle === 'string' && allowedQuoteStyles.has(rawComp.quoteStyle)
      ? rawComp.quoteStyle
      : defaults.quoteStyle;

  const candidate: BookDesign = {
    themeId,
    pageDesignPresetId,
    coverLayoutKind,
    backCoverLayoutKind,
    coverPalette: {
      bgColor: sanitizeHexColor(rawCover.bgColor, '#14452F'),
      primaryColor: sanitizeHexColor(rawCover.primaryColor, '#166534'),
      accentColor: sanitizeHexColor(rawCover.accentColor, '#D4A853'),
      textColor: sanitizeHexColor(rawCover.textColor, '#F8FAF8'),
      fontFamily: sanitizeFontName(rawCover.fontFamily, defaults.coverFont),
      editionLabel:
        typeof rawCover.editionLabel === 'string' && rawCover.editionLabel.trim()
          ? rawCover.editionLabel.trim().slice(0, 80)
          : config.bookTypeLabel || 'Édition BookStudio',
      backQuote:
        typeof rawCover.backQuote === 'string' && rawCover.backQuote.trim()
          ? rawCover.backQuote.trim().slice(0, 320)
          : `« ${config.objective.slice(0, 200)} »`,
      backBlurb:
        typeof rawCover.backBlurb === 'string' && rawCover.backBlurb.trim()
          ? rawCover.backBlurb.trim().slice(0, 900)
          : config.description.slice(0, 500),
    },
    palette: {
      primary: sanitizeHexColor(rawPalette.primary, '#15803D'),
      secondary: sanitizeHexColor(rawPalette.secondary, '#0F766E'),
      accent: sanitizeHexColor(rawPalette.accent, '#B45309'),
      pageBackground: sanitizeHexColor(rawPalette.pageBackground, '#FFFFFF'),
      surfaceTint: sanitizeHexColor(rawPalette.surfaceTint, '#F2F9F5'),
      text: sanitizeHexColor(rawPalette.text, '#1E293B'),
      mutedText: sanitizeHexColor(rawPalette.mutedText, '#64748B'),
      border: sanitizeHexColor(rawPalette.border, '#CBD5E1'),
      heading: sanitizeHexColor(rawPalette.heading, '#14532D'),
    },
    typography: {
      bodyFont: sanitizeFontName(rawTypo.bodyFont, defaults.bodyFont),
      headingFont: sanitizeFontName(rawTypo.headingFont, defaults.headingFont),
      bodySizePt: Math.min(16, Math.max(8.5, Number(rawTypo.bodySizePt) || bodySizeBase)),
      heading1SizePt: Math.min(32, Math.max(15, Number(rawTypo.heading1SizePt) || 21)),
      lineHeight: Math.min(2, Math.max(1.15, Number(rawTypo.lineHeight) || (config.density === 'aeree' ? 1.58 : config.density === 'dense' ? 1.36 : 1.48))),
    },
    pageRules: {
      format: config.format,
      orientation: config.orientation,
      margins,
      columns: rawPageRules.columns === 2 && (config.bookType === 'magazines' || config.bookType === 'catalogues') ? 2 : 1,
    },
    components: {
      chapterOpening,
      quoteStyle,
      calloutStyle,
      tableStyle,
      pageNumberStyle: typeof rawComp.pageNumberStyle === 'string' ? rawComp.pageNumberStyle.slice(0, 60) : 'centered-serif',
      separatorStyle,
    },
    artDirectionNotes:
      typeof raw.artDirectionNotes === 'string' && raw.artDirectionNotes.trim().length >= 5
        ? raw.artDirectionNotes.trim().slice(0, 1200)
        : `Direction artistique adaptée à un ouvrage ${config.bookType} en ${config.language}, lisible, contrastée et entièrement éditable.`,
  };

  return BookDesignSchema.parse(candidate);
}

export async function generateBookArtDirection(params: {
  provider: AIProvider;
  config: BookRequestConfig;
  outline: BookOutline;
}): Promise<{ design: BookDesign; modelId: string; usage: AIUsageMetrics }> {
  const { provider, config, outline } = params;

  const systemInstruction = `Tu es un directeur artistique et architecte du livre primé travaillant dans BookStudio.
Avant de produire le JSON, réfléchis avec exigence à l'identité visuelle complète de l'ouvrage :
- Quel univers chromatique et typographique donnera immédiatement envie au lecteur d'ouvrir ce livre, de le feuilleter et d'y revenir ?
- Comment créer un contraste élégant entre la couverture (profonde, mémorable, équilibrée) et les pages intérieures (fond très clair reposant, titres expressifs, couleur d'accent vive mais maîtrisée pour les encadrés, filets et schémas vectoriels) ?
- Quel ornement périphérique ("pageDesignPresetId" parmi les 100 modèles) et quelle mise en scène d'ouverture de chapitre ("chapterOpening", "separatorStyle", "quoteStyle", "calloutStyle", "tableStyle") servent le mieux ce sujet et ce public sans jamais gêner la lecture ?

Contraintes techniques : aucune image raster (couverture et pages utilisent uniquement typographie, filets, pastilles, encadrés et ornements vectoriels natifs BookStudio). Choisis impérativement des identifiants exacts parmi les listes fournies.`;

  const prompt = `Conçois le BookDesign JSON pour l'ouvrage suivant :
- Titre : ${outline.title}
- Sous-titre : ${outline.subtitle || config.subtitle || ''}
- Type d'ouvrage : ${config.bookType} (${config.bookTypeLabel || ''})
- Sujet : ${config.subject}
- Public : ${config.targetAudience} (niveau : ${config.readerLevel})
- Langue / Contexte : ${config.language} ${config.culturalContext ? `(${config.culturalContext})` : ''}
- Style & Ton : ${config.writingStyle}, ton ${config.tone}
- Format & Densité : ${config.format} (${config.orientation}), marges ${config.marginsPreset}, densité ${config.density}
- Résumé global : ${outline.globalSummary}

Contraintes strictes de choix :
1. "themeId" DOIT être un des identifiants suivants :
${VALID_THEME_CATALOG.map((t) => `- ${t.id} (${t.name}: ${t.vibe})`).join('\n')}
2. "pageDesignPresetId" DOIT être un des 100 identifiants exacts ci-dessous (choisis celui dont l'esthétique correspond le mieux au thème du livre ; évite 'none' sauf roman littéraire très épuré) :
${formatGroupedPageDesigns()}
3. "coverLayoutKind" DOIT être un des suivants : ${VALID_COVER_LAYOUTS.join(', ')}
4. "backCoverLayoutKind" DOIT être un des suivants : ${VALID_BACK_COVER_LAYOUTS.join(', ')}
5. "coverPalette.fontFamily", "typography.bodyFont", "typography.headingFont" DOIVENT être choisis exactement dans cette liste (associe une police de titre expressive et une police de corps très lisible) :
${['EB Garamond', 'Libre Baskerville', 'Lora', 'Source Serif 4', 'Newsreader', 'Fraunces', 'Cormorant Garamond', 'Playfair Display', 'Bodoni Moda', 'Inter', 'Plus Jakarta Sans', 'DM Sans', 'Montserrat', 'Poppins', 'Nunito', 'Open Sans', 'Work Sans', 'Manrope', 'Quicksand', 'IBM Plex Mono', 'Space Mono'].join(', ')}
6. "components.chapterOpening" : academic | modern | minimal | editorial | illustrated | colorful
7. "components.separatorStyle" : line | double | ornament | dots
8. "components.quoteStyle" : left-border | pull-quote | framed-tint | minimal-italic
9. "components.calloutStyle" : ${VALID_CALLOUT_STYLES.join(', ')}
10. "components.tableStyle" : ${VALID_TABLE_STYLES.join(', ')}
11. Couleurs #RRGGBB :
   - Couverture : bgColor et primaryColor riches et identitaires, accentColor lumineux, textColor parfaitement lisible (contraste >= 7:1).
   - Intérieur : pageBackground très clair (#FFFFFF ou #FCFBF7 ou #FAF8F3), surfaceTint douce et teintée en harmonie avec primary (ex: #F2F7F4, #F5F3FF, #FEF8EE), primary/secondary/accent distincts et vibrants, heading profond.

Retourne un objet JSON unique conforme à cette structure exacte :
{
  "themeId": "...",
  "pageDesignPresetId": "...",
  "coverLayoutKind": "...",
  "backCoverLayoutKind": "...",
  "coverPalette": {
    "bgColor": "#...",
    "primaryColor": "#...",
    "accentColor": "#...",
    "textColor": "#...",
    "fontFamily": "...",
    "editionLabel": "...",
    "backQuote": "Citation forte de 4e de couverture...",
    "backBlurb": "Texte accrocheur de 4e de couverture..."
  },
  "palette": {
    "primary": "#...",
    "secondary": "#...",
    "accent": "#...",
    "pageBackground": "#FFFFFF",
    "surfaceTint": "#...",
    "text": "#...",
    "mutedText": "#...",
    "border": "#...",
    "heading": "#..."
  },
  "typography": {
    "bodyFont": "...",
    "headingFont": "...",
    "bodySizePt": 11,
    "heading1SizePt": 22,
    "lineHeight": 1.48
  },
  "pageRules": {
    "format": "${config.format}",
    "orientation": "${config.orientation}",
    "margins": { "top": 20, "right": 18, "bottom": 22, "left": 20 },
    "columns": 1
  },
  "components": {
    "chapterOpening": "editorial",
    "quoteStyle": "pull-quote",
    "calloutStyle": "minimal-shadow",
    "tableStyle": "pedagogical",
    "pageNumberStyle": "centered-serif",
    "separatorStyle": "double"
  },
  "artDirectionNotes": "Explication claire des choix typographiques, chromatiques, d'ouverture de chapitre et de couverture..."
}`;

  const tier = config.maxBudgetUsd >= 0.05 ? 'standard' : config.modelTier;

  const res = await provider.generateStructuredJson<Record<string, unknown>>({
    tier,
    thinkingLevel: tier === 'standard' ? 'HIGH' : undefined,
    systemInstruction,
    prompt,
    maxOutputTokens: 12288,
  });

  const design = normalizeBookDesign(res.data, config);
  return {
    design,
    modelId: res.modelId,
    usage: res.usage,
  };
}
