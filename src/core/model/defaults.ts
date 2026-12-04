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

export type DidacticCategoryId = 'objectifs' | 'savoirs' | 'pratique' | 'evaluation' | 'reperes';

export const CALLOUT_PRESETS: Record<
  CalloutVariant,
  {
    label: string;
    defaultColor: string;
    bgTint: string;
    badge: string;
    category: DidacticCategoryId;
  }
> = {
  // 1. Objectifs & Structuration
  objectif: { label: 'Objectif', defaultColor: '#0891B2', bgTint: '#ECFEFF', badge: 'OBJECTIF', category: 'objectifs' },
  competence: { label: 'Compétence', defaultColor: '#9333EA', bgTint: '#FAF5FF', badge: 'COMPÉTENCE', category: 'objectifs' },
  prerequis: { label: 'Prérequis', defaultColor: '#0284C7', bgTint: '#F0F9FF', badge: 'PRÉREQUIS', category: 'objectifs' },
  'plan-seance': { label: 'Plan du cours', defaultColor: '#1D4ED8', bgTint: '#EFF6FF', badge: 'PLAN', category: 'objectifs' },
  prolongement: { label: 'Pour aller plus loin', defaultColor: '#6366F1', bgTint: '#EEF2FF', badge: 'APPROFONDIR', category: 'objectifs' },

  // 2. Savoirs & Cours
  definition: { label: 'Définition', defaultColor: '#4F46E5', bgTint: '#EEF2FF', badge: 'DÉFINITION', category: 'savoirs' },
  retenir: { label: 'À retenir', defaultColor: '#2563EB', bgTint: '#EFF6FF', badge: 'RETENIR', category: 'savoirs' },
  regle: { label: 'Règle fondamentale', defaultColor: '#B91C1C', bgTint: '#FEF2F2', badge: 'RÈGLE', category: 'savoirs' },
  theoreme: { label: 'Théorème / Propriété', defaultColor: '#4338CA', bgTint: '#EEF2FF', badge: 'THÉORÈME', category: 'savoirs' },
  formule: { label: 'Formule clé', defaultColor: '#0369A1', bgTint: '#F0F9FF', badge: 'FORMULE', category: 'savoirs' },
  demonstration: { label: 'Démonstration', defaultColor: '#334155', bgTint: '#F8FAFC', badge: 'PREUVE', category: 'savoirs' },
  vocabulaire: { label: 'Vocabulaire / Lexique', defaultColor: '#0F766E', bgTint: '#F0FDFA', badge: 'LEXIQUE', category: 'savoirs' },

  // 3. Méthodes & Pratique
  methode: { label: 'Méthode', defaultColor: '#7C3AED', bgTint: '#F5F3FF', badge: 'MÉTHODE', category: 'pratique' },
  exemple: { label: 'Exemple', defaultColor: '#0284C7', bgTint: '#F0F9FF', badge: 'EXEMPLE', category: 'pratique' },
  experience: { label: 'Expérience / TP', defaultColor: '#0D9488', bgTint: '#F0FDFA', badge: 'EXPÉRIENCE', category: 'pratique' },
  'etude-de-cas': { label: 'Étude de cas', defaultColor: '#1E40AF', bgTint: '#EFF6FF', badge: 'CAS PRATIQUE', category: 'pratique' },
  astuce: { label: 'Astuce', defaultColor: '#059669', bgTint: '#ECFDF5', badge: 'ASTUCE', category: 'pratique' },
  'conseil-examen': { label: 'Conseil d’examen', defaultColor: '#B45309', bgTint: '#FFFBEB', badge: 'EXAMEN', category: 'pratique' },
  checklist: { label: 'Check-list / Étapes', defaultColor: '#15803D', bgTint: '#F0FDF4', badge: 'ÉTAPES', category: 'pratique' },

  // 4. Exercices & Évaluation
  exercice: { label: 'Exercice', defaultColor: '#EA580C', bgTint: '#FFF7ED', badge: 'EXERCICE', category: 'evaluation' },
  activite: { label: 'Activité / Atelier', defaultColor: '#D97706', bgTint: '#FFFBEB', badge: 'ACTIVITÉ', category: 'evaluation' },
  qcm: { label: 'QCM / Quiz rapide', defaultColor: '#7C3AED', bgTint: '#F5F3FF', badge: 'QCM', category: 'evaluation' },
  correction: { label: 'Correction', defaultColor: '#16A34A', bgTint: '#F0FDF4', badge: 'CORRECTION', category: 'evaluation' },
  'auto-evaluation': { label: 'Auto-évaluation', defaultColor: '#059669', bgTint: '#ECFDF5', badge: 'BILAN', category: 'evaluation' },

  // 5. Vigilance, Repères & Synthèse
  important: { label: 'Important', defaultColor: '#DC2626', bgTint: '#FEF2F2', badge: 'IMPORTANT', category: 'reperes' },
  attention: { label: 'Attention', defaultColor: '#D97706', bgTint: '#FFFBEB', badge: 'ATTENTION', category: 'reperes' },
  erreur: { label: 'Erreur fréquente', defaultColor: '#E11D48', bgTint: '#FFF1F2', badge: 'PIÈGE', category: 'reperes' },
  remarque: { label: 'Remarque', defaultColor: '#475569', bgTint: '#F8FAFC', badge: 'REMARQUE', category: 'reperes' },
  'saviez-vous': { label: 'Le saviez-vous ?', defaultColor: '#0D9488', bgTint: '#F0FDFA', badge: 'INFO', category: 'reperes' },
  chronologie: { label: 'Repère historique', defaultColor: '#92400E', bgTint: '#FEF3C7', badge: 'REPÈRE', category: 'reperes' },
  citation: { label: 'Texte / Citation', defaultColor: '#374151', bgTint: '#F9FAFB', badge: 'CITATION', category: 'reperes' },
  memo: { label: 'Mémo', defaultColor: '#CA8A04', bgTint: '#FEFCE8', badge: 'MÉMO', category: 'reperes' },
  resume: { label: 'Résumé', defaultColor: '#1E3A8A', bgTint: '#EFF6FF', badge: 'RÉSUMÉ', category: 'reperes' },
  synthese: { label: 'Synthèse', defaultColor: '#334155', bgTint: '#F1F5F9', badge: 'SYNTHÈSE', category: 'reperes' },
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

export function createDefaultCover(title: string, author: string, _themeId = 'academique'): CoverDesign {
  return {
    enabled: true,
    templateId: 'midnight-poetic',
    layoutKind: 'midnight-poetic',
    backLayoutKind: 'midnight-press',
    title,
    subtitle: 'Édition littéraire & mise en page structurée',
    author,
    publisher: 'Éditions du Crépuscule',
    isbn: '978-2-490123-01-4',
    editionLabel: 'Nouvelle édition',
    backTitle: 'Résumé',
    backBlurb:
      'Entre silence et lumière, cet ouvrage explore avec justesse la précision typographique d’un éditeur de livres et la clarté d’un atelier graphique. Un récit soigné de bout en bout, prêt pour l’impression et la lecture.',
    backQuote: '« Il y a des silences qui disent tout ce que les mots effleurent. »',
    backAuthorBio: `${author || 'L’auteur'} signe ici un ouvrage pensé et composé avec exigence éditoriale.`,
    backPressQuotes: [
      '« Une écriture juste, d’une élégance rare. » — Le Monde',
      '« On n’en ressort pas indemne. » — Télérama',
      '« Une composition sobre et lumineuse. » — Livres Hebdo',
    ],
    backPriceLabel: '19,90 € TTC FRANCE',
    backCoverEnabled: true,
    showBarcode: true,
    coverImageLayout: 'contained',
    coverImageOverlayOpacity: 0.36,
    backCoverImageLayout: 'contained',
    primaryColor: '#0F1F3D',
    accentColor: '#C9B487',
    textColor: '#EFEAE0',
    bgColor: '#0F1F3D',
    fontFamily: 'Cormorant Garamond',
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
    showPreflightOverlay: false,
    guides: { xMm: [], yMm: [] },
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
