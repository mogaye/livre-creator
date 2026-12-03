import type {
  BookDocument,
  CalloutVariant,
  CoverDesign,
  FlowBlock,
  PageFormatKey,
  PageOrientation,
  ProjectCategory,
  Section,
  UIPreferences,
} from '../model/types';
import { buildSectionFormatPatch } from '../layout/units';
import { buildStylesForTheme, getThemeById } from '../themes/themes';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export const CALLOUT_PRESETS: Record<
  CalloutVariant,
  { label: string; defaultColor: string; bgTint: string; badge: string }
> = {
  retenir: { label: 'À retenir', defaultColor: '#2563EB', bgTint: '#EFF6FF', badge: 'RETENIR' },
  definition: { label: 'Définition', defaultColor: '#4F46E5', bgTint: '#EEF2FF', badge: 'DÉFINITION' },
  important: { label: 'Important', defaultColor: '#DC2626', bgTint: '#FEF2F2', badge: 'IMPORTANT' },
  attention: { label: 'Attention', defaultColor: '#D97706', bgTint: '#FFFBEB', badge: 'ATTENTION' },
  astuce: { label: 'Astuce', defaultColor: '#059669', bgTint: '#ECFDF5', badge: 'ASTUCE' },
  exemple: { label: 'Exemple', defaultColor: '#0284C7', bgTint: '#F0F9FF', badge: 'EXEMPLE' },
  remarque: { label: 'Remarque', defaultColor: '#475569', bgTint: '#F8FAFC', badge: 'REMARQUE' },
  methode: { label: 'Méthode', defaultColor: '#7C3AED', bgTint: '#F5F3FF', badge: 'MÉTHODE' },
  'saviez-vous': { label: 'Le saviez-vous ?', defaultColor: '#0D9488', bgTint: '#F0FDFA', badge: 'INFO' },
  resume: { label: 'Résumé', defaultColor: '#1E3A8A', bgTint: '#EFF6FF', badge: 'RÉSUMÉ' },
  exercice: { label: 'Exercice', defaultColor: '#EA580C', bgTint: '#FFF7ED', badge: 'EXERCICE' },
  correction: { label: 'Correction', defaultColor: '#16A34A', bgTint: '#F0FDF4', badge: 'CORRECTION' },
  objectif: { label: 'Objectif', defaultColor: '#0891B2', bgTint: '#ECFEFF', badge: 'OBJECTIF' },
  competence: { label: 'Compétence', defaultColor: '#9333EA', bgTint: '#FAF5FF', badge: 'COMPÉTENCE' },
  regle: { label: 'Règle fondamentale', defaultColor: '#B91C1C', bgTint: '#FEF2F2', badge: 'RÈGLE' },
  erreur: { label: 'Erreur fréquente', defaultColor: '#E11D48', bgTint: '#FFF1F2', badge: 'PIÈGE' },
  memo: { label: 'Mémo', defaultColor: '#CA8A04', bgTint: '#FEFCE8', badge: 'MÉMO' },
  synthese: { label: 'Synthèse', defaultColor: '#334155', bgTint: '#F1F5F9', badge: 'SYNTHÈSE' },
};

export function createDefaultSection(overrides: Partial<Section> = {}): Section {
  return {
    id: createId('sec'),
    title: 'Corps principal',
    format: 'A4',
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: 'portrait',
    margins: {
      top: 20,
      bottom: 20,
      inner: 20,
      outer: 18,
      gutter: 4,
    },
    bleedMm: 3,
    safetyMarginMm: 5,
    columns: 1,
    columnGapMm: 7,
    mirrorMargins: false,
    differentFirstPage: true,
    differentEvenOdd: false,
    startOn: 'next',
    numberingFormat: 'arabic',
    restartNumbering: false,
    startPageNumber: 1,
    header: {
      enabled: true,
      leftText: '{bookTitle}',
      centerText: '',
      rightText: '{chapterTitle}',
      showRule: true,
      fontSizePt: 8.5,
      color: '#64748B',
    },
    footer: {
      enabled: true,
      leftText: '{author}',
      centerText: '',
      rightText: 'Page {page} / {totalPages}',
      showRule: true,
      fontSizePt: 8.5,
      color: '#64748B',
    },
    backgroundColor: '#FFFFFF',
    backgroundPattern: 'none',
    ...overrides,
  };
}

export function createDefaultCover(title: string, author: string, themeId = 'academique'): CoverDesign {
  const theme = getThemeById(themeId);
  return {
    enabled: true,
    templateId: 'editorial-classic',
    layoutKind: 'classic-band',
    title,
    subtitle: 'Édition professionnelle & mise en page structurée',
    author,
    publisher: 'Éditions BookStudio',
    isbn: '978-2-490123-01-4',
    editionLabel: 'Nouvelle édition',
    backTitle: 'À propos de l’ouvrage',
    backBlurb:
      'Un ouvrage conçu, structuré et mis en page avec BookStudio : l’alliance entre la précision typographique d’un éditeur de livres et la liberté créative d’un atelier graphique.',
    backCoverEnabled: true,
    showBarcode: true,
    coverImageLayout: 'contained',
    coverImageOverlayOpacity: 0.36,
    backCoverImageLayout: 'contained',
    primaryColor: theme.palette.primary,
    accentColor: theme.palette.accent,
    textColor: '#FFFFFF',
    bgColor: theme.palette.primary,
    paperWeightGsm: 90,
    coverType: 'paperback',
    extraElements: [],
  };
}

export function createDefaultPreferences(): UIPreferences {
  return {
    uiTheme: 'light',
    accentColor: '#2563EB',
    unit: 'mm',
    showRulers: true,
    showGrid: false,
    gridStepMm: 5,
    snapToGrid: true,
    snapToGuides: true,
    showMargins: false,
    showSafetyZone: false,
    showBleed: false,
    viewMode: 'single',
    zoom: 0.85,
    leftPanelOpen: true,
    rightPanelOpen: true,
    leftPanelWidthPx: 268,
    rightPanelWidthPx: 292,
    autoSaveIntervalMs: 1200,
    favoriteFonts: ['Georgia', 'EB Garamond', 'Inter', 'Montserrat', 'Poppins'],
  };
}

export function createBlankDocument(
  title = 'Nouveau livre',
  category: ProjectCategory = 'livres-scolaires',
  themeId = 'academique',
  author = 'Auteur'
): BookDocument {
  const now = new Date().toISOString();
  const theme = getThemeById(themeId);
  const section = createDefaultSection();
  const chapterId = createId('chap');
  const firstHeadingId = createId('blk');

  const flow: FlowBlock[] = [
    {
      id: firstHeadingId,
      sectionId: section.id,
      chapterId,
      type: 'heading',
      level: 1,
      styleId: 'heading-1',
      runs: [{ text: 'Chapitre 1 — Introduction' }],
    },
    {
      id: createId('blk'),
      sectionId: section.id,
      chapterId,
      type: 'paragraph',
      styleId: 'body',
      runs: [
        {
          text: 'Commencez à rédiger votre ouvrage ici. Le texte s’écoule automatiquement d’une page à l’autre tout en vous permettant d’ajouter librement des encadrés pédagogiques, images, formes, graphiques et tableaux sur chaque page.',
        },
      ],
    },
  ];

  return {
    id: createId('doc'),
    version: 1,
    title,
    subtitle: 'Document éditorial',
    author,
    publisher: 'Éditions BookStudio',
    isbn: '978-2-490123-00-7',
    language: 'fr',
    category,
    status: 'draft',
    isFavorite: false,
    isShared: false,
    createdAt: now,
    updatedAt: now,
    themeId: theme.id,
    styles: buildStylesForTheme(theme),
    sections: [section],
    chapters: [
      {
        id: chapterId,
        number: '1',
        title: 'Introduction',
        subtitle: 'Présentation générale',
        color: theme.palette.primary,
        sectionId: section.id,
        startBlockId: firstHeadingId,
      },
    ],
    flow,
    pageMetas: [],
    elements: [],
    cover: createDefaultCover(title, author, theme.id),
    footnotes: [],
    bibliography: [],
    glossary: [],
    comments: [],
    numbering: {
      chapters: 'arabic',
      figuresPrefix: 'Figure',
      tablesPrefix: 'Tableau',
      exercisesPrefix: 'Exercice',
      equationsPrefix: 'Éq.',
    },
    snapshots: [],
  };
}

/**
 * Crée une véritable feuille vierge sans aucun texte, titre, chapitre,
 * en-tête, pied de page ni couverture pré-remplis.
 */
export function createPureBlankDocument(
  title = 'Document vierge',
  category: ProjectCategory = 'documents-personnalises',
  themeId = 'minimaliste',
  author = '',
  pageOptions?: {
    format?: PageFormatKey;
    orientation?: PageOrientation;
    customWidthMm?: number;
    customHeightMm?: number;
  }
): BookDocument {
  const now = new Date().toISOString();
  const theme = getThemeById(themeId);
  const formatPatch = pageOptions?.format
    ? buildSectionFormatPatch(pageOptions.format, {
        format: 'CUSTOM',
        customWidthMm: pageOptions.customWidthMm ?? 210,
        customHeightMm: pageOptions.customHeightMm ?? 297,
      })
    : {};
  const section = createDefaultSection({
    ...formatPatch,
    ...(pageOptions?.orientation ? { orientation: pageOptions.orientation } : {}),
    header: {
      enabled: false,
      leftText: '{bookTitle}',
      centerText: '',
      rightText: '{chapterTitle}',
      showRule: true,
      fontSizePt: 8.5,
      color: '#64748B',
    },
    footer: {
      enabled: false,
      leftText: '{author}',
      centerText: '',
      rightText: 'Page {page} / {totalPages}',
      showRule: true,
      fontSizePt: 8.5,
      color: '#64748B',
    },
  });

  return {
    id: createId('doc'),
    version: 1,
    title,
    subtitle: '',
    author,
    publisher: '',
    isbn: '',
    language: 'fr',
    category,
    status: 'draft',
    isFavorite: false,
    isShared: false,
    createdAt: now,
    updatedAt: now,
    themeId: theme.id,
    styles: buildStylesForTheme(theme),
    sections: [section],
    chapters: [],
    flow: [],
    pageMetas: [],
    elements: [],
    cover: {
      ...createDefaultCover(title, author || 'Auteur', theme.id),
      enabled: false,
      subtitle: '',
      publisher: '',
      isbn: '',
      backBlurb: '',
    },
    footnotes: [],
    bibliography: [],
    glossary: [],
    comments: [],
    numbering: {
      chapters: 'arabic',
      figuresPrefix: 'Figure',
      tablesPrefix: 'Tableau',
      exercisesPrefix: 'Exercice',
      equationsPrefix: 'Éq.',
    },
    snapshots: [],
  };
}
