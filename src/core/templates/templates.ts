import type {
  BookDocument,
  CalloutVariant,
  CanvasElement,
  Chapter,
  FlowBlock,
  PageFormatKey,
  PageOrientation,
  ProjectCategory,
  TableCell,
  TablePreset,
  TextAlign,
  TextRun,
} from '../model/types';
import { buildSectionFormatPatch } from '../layout/units';
import { createBlankDocument, createId, createPureBlankDocument } from '../model/defaults';
import { getThemeById } from '../themes/themes';

export interface ProjectCategoryInfo {
  id: ProjectCategory;
  label: string;
  description: string;
  defaultThemeId: string;
}

export const PROJECT_CATEGORIES: ProjectCategoryInfo[] = [
  {
    id: 'livres-scolaires',
    label: 'Livres scolaires',
    description: 'Manuels de cours structurés avec chapitres, encadrés, schémas et exercices.',
    defaultThemeId: 'pedagogique',
  },
  {
    id: 'manuels-pedagogiques',
    label: 'Manuels pédagogiques',
    description: 'Supports didactiques avec objectifs, méthodes et fiches de synthèse.',
    defaultThemeId: 'universitaire',
  },
  {
    id: 'cahiers-exercices',
    label: 'Cahiers d’exercices',
    description: 'Cahiers d’activités, révisions, QCM, corrigés et grilles d’évaluation.',
    defaultThemeId: 'creatif',
  },
  {
    id: 'litterature',
    label: 'Livres de littérature',
    description: 'Romans, essais, biographies et recueils au format A5 avec marges miroir.',
    defaultThemeId: 'elegant',
  },
  {
    id: 'formation',
    label: 'Livres de formation',
    description: 'Supports de stage, modules professionnels et parcours certifiants.',
    defaultThemeId: 'moderne',
  },
  {
    id: 'guides-pratiques',
    label: 'Guides pratiques',
    description: 'Pas-à-pas illustrés, astuces, check-lists et schémas visuels.',
    defaultThemeId: 'naturel',
  },
  {
    id: 'livres-professionnels',
    label: 'Livres professionnels',
    description: 'Ouvrages métiers, livres blancs et publications d’expertise.',
    defaultThemeId: 'corporate',
  },
  {
    id: 'magazines',
    label: 'Magazines',
    description: 'Mises en page multi-colonnes, citations mises en valeur et visuels forts.',
    defaultThemeId: 'editorial',
  },
  {
    id: 'catalogues',
    label: 'Catalogues',
    description: 'Fiches produits, tableaux comparatifs et mise en scène graphique.',
    defaultThemeId: 'geometrique',
  },
  {
    id: 'rapports-memoires',
    label: 'Rapports et mémoires',
    description: 'Rapports annuels, thèses et mémoires avec sommaire, graphiques et bibliographie.',
    defaultThemeId: 'academique',
  },
  {
    id: 'presentations-visuelles',
    label: 'Présentations visuelles',
    description: 'Documents paysagers combinant diaporama animé et export PDF soigné.',
    defaultThemeId: 'moderne',
  },
  {
    id: 'documents-personnalises',
    label: 'Documents personnalisés',
    description: 'Partez d’un format vierge entièrement paramétrable.',
    defaultThemeId: 'minimaliste',
  },
];

export interface ProjectTemplate {
  id: string;
  name: string;
  category: ProjectCategory;
  themeId: string;
  description: string;
  badge: string;
  build: (customTitle?: string, customAuthor?: string) => BookDocument;
}

export interface PageTemplatePreset {
  id: string;
  name: string;
  category: 'structure' | 'pedagogie' | 'composition' | 'fin';
  description: string;
  insertBlocks: (sectionId: string, chapterId?: string) => FlowBlock[];
  insertElements?: (pageIndex: number, pageId: string, themeId: string) => CanvasElement[];
}

// ---------------------------------------------------------------------------
// Constructeurs d'éléments pour les 10 modèles pleine page (A4 : 210 × 297 mm)
// ---------------------------------------------------------------------------

function makeTextEl(opts: {
  pageIndex: number;
  pageId: string;
  layerName: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  runs: TextRun[];
  fillColor?: string;
  strokeColor?: string;
  strokeWidthPt?: number;
  borderRadiusMm?: number;
  align?: TextAlign;
  verticalAlign?: 'top' | 'middle' | 'bottom';
  paddingMm?: number;
  lineHeight?: number;
  zIndex?: number;
}): CanvasElement {
  return {
    id: createId('el'),
    pageIndex: opts.pageIndex,
    pageId: opts.pageId,
    type: 'text',
    layerName: opts.layerName,
    xMm: opts.xMm,
    yMm: opts.yMm,
    widthMm: opts.widthMm,
    heightMm: opts.heightMm,
    rotationDeg: 0,
    zIndex: opts.zIndex ?? 2,
    opacity: 1,
    locked: false,
    visible: true,
    wrapMode: 'in-front',
    anchorType: 'page',
    fillColor: opts.fillColor ?? '#FFFFFF',
    strokeColor: opts.strokeColor ?? 'transparent',
    strokeWidthPt: opts.strokeWidthPt ?? 0,
    borderRadiusMm: opts.borderRadiusMm ?? 2,
    textData: {
      runs: opts.runs,
      align: opts.align ?? 'left',
      verticalAlign: opts.verticalAlign ?? 'top',
      paddingMm: opts.paddingMm ?? 2.5,
      lineHeight: opts.lineHeight ?? 1.4,
    },
  };
}

function makeShapeEl(opts: {
  pageIndex: number;
  pageId: string;
  layerName: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  fillColor: string;
  strokeColor?: string;
  strokeWidthPt?: number;
  borderRadiusMm?: number;
  wrapMode?: 'behind' | 'in-front';
  zIndex?: number;
  labelRuns?: TextRun[];
}): CanvasElement {
  return {
    id: createId('el'),
    pageIndex: opts.pageIndex,
    pageId: opts.pageId,
    type: 'shape',
    layerName: opts.layerName,
    xMm: opts.xMm,
    yMm: opts.yMm,
    widthMm: opts.widthMm,
    heightMm: opts.heightMm,
    rotationDeg: 0,
    zIndex: opts.zIndex ?? 1,
    opacity: 1,
    locked: false,
    visible: true,
    wrapMode: opts.wrapMode ?? 'in-front',
    anchorType: 'page',
    fillColor: opts.fillColor,
    strokeColor: opts.strokeColor ?? 'transparent',
    strokeWidthPt: opts.strokeWidthPt ?? 0,
    borderRadiusMm: opts.borderRadiusMm ?? 0,
    shapeData: {
      shapeKind: (opts.borderRadiusMm ?? 0) > 0 ? 'rounded-rect' : 'rectangle',
      labelRuns: opts.labelRuns,
    },
  };
}

function makeCalloutEl(opts: {
  pageIndex: number;
  pageId: string;
  layerName: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  variant: CalloutVariant;
  title: string;
  text: string;
  stylePreset: 'classic' | 'accent-left' | 'filled' | 'badge';
  color: string;
  fillColor: string;
  fontFamily?: string;
  fontSizePt?: number;
  zIndex?: number;
}): CanvasElement {
  return {
    id: createId('el'),
    pageIndex: opts.pageIndex,
    pageId: opts.pageId,
    type: 'callout',
    layerName: opts.layerName,
    xMm: opts.xMm,
    yMm: opts.yMm,
    widthMm: opts.widthMm,
    heightMm: opts.heightMm,
    rotationDeg: 0,
    zIndex: opts.zIndex ?? 3,
    opacity: 1,
    locked: false,
    visible: true,
    wrapMode: 'in-front',
    anchorType: 'page',
    fillColor: opts.fillColor,
    borderRadiusMm: 2,
    calloutData: {
      variant: opts.variant,
      title: opts.title,
      runs: [{ text: opts.text, fontFamily: opts.fontFamily, fontSizePt: opts.fontSizePt ?? 9.5 }],
      stylePreset: opts.stylePreset,
      color: opts.color,
      fontSizePt: opts.fontSizePt ?? 9.5,
      fontFamily: opts.fontFamily,
      align: 'left',
      lineHeight: 1.4,
    },
  };
}

function makeImageEl(opts: {
  pageIndex: number;
  pageId: string;
  layerName: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  alt: string;
  caption?: string;
}): CanvasElement {
  return {
    id: createId('el'),
    pageIndex: opts.pageIndex,
    pageId: opts.pageId,
    type: 'image',
    layerName: opts.layerName,
    xMm: opts.xMm,
    yMm: opts.yMm,
    widthMm: opts.widthMm,
    heightMm: opts.heightMm,
    rotationDeg: 0,
    zIndex: 2,
    opacity: 1,
    locked: false,
    visible: true,
    wrapMode: 'in-front',
    anchorType: 'page',
    fillColor: '#F1F5F9',
    strokeColor: '#94A3B8',
    strokeWidthPt: 1,
    borderRadiusMm: 2,
    imageData: {
      src: '',
      alt: opts.alt,
      caption: opts.caption,
      frame: 'rounded',
      filters: { brightness: 100, contrast: 100, saturate: 100 },
    },
  };
}

function makeTableEl(opts: {
  pageIndex: number;
  pageId: string;
  layerName: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  preset: TablePreset;
  borderColor: string;
  headers: string[];
  rowCount: number;
}): CanvasElement {
  const mkCell = (text: string, bold = false): TableCell => ({
    id: createId('c'),
    runs: [{ text }],
    bold,
  });
  const rows: TableCell[][] = [opts.headers.map((h) => mkCell(h, true))];
  for (let r = 0; r < opts.rowCount; r++) {
    rows.push(opts.headers.map((_, cIdx) => mkCell(`[Ligne ${r + 1} · Col. ${cIdx + 1}]`)));
  }
  return {
    id: createId('el'),
    pageIndex: opts.pageIndex,
    pageId: opts.pageId,
    type: 'table',
    layerName: opts.layerName,
    xMm: opts.xMm,
    yMm: opts.yMm,
    widthMm: opts.widthMm,
    heightMm: opts.heightMm,
    rotationDeg: 0,
    zIndex: 2,
    opacity: 1,
    locked: false,
    visible: true,
    wrapMode: 'in-front',
    anchorType: 'page',
    fillColor: '#FFFFFF',
    strokeColor: opts.borderColor,
    strokeWidthPt: 0.75,
    borderRadiusMm: 1.5,
    tableData: {
      rows,
      preset: opts.preset,
      headerRows: 1,
      repeatHeader: false,
      keepTogether: true,
      borderColor: opts.borderColor,
      cellPaddingMm: 1.8,
    },
  };
}

function makeFooterBar(pageIndex: number, pageId: string, bodyFont: string, accent: string, xMm = 14, widthMm = 182): CanvasElement {
  return makeTextEl({
    pageIndex,
    pageId,
    layerName: 'Pied de page',
    xMm,
    yMm: 278,
    widthMm,
    heightMm: 8,
    fillColor: 'transparent',
    strokeColor: accent,
    strokeWidthPt: 0,
    paddingMm: 1,
    align: 'right',
    verticalAlign: 'middle',
    runs: [
      {
        text: '[Titre du manuel]   ·   Page 1',
        fontFamily: bodyFont,
        fontSizePt: 8.5,
        color: '#64748B',
      },
    ],
  });
}

interface TextbookModelSpec {
  number: number;
  id: string;
  name: string;
  themeId: string;
  description: string;
}

const TEXTBOOK_MODEL_SPECS: TextbookModelSpec[] = [
  {
    number: 1,
    id: 'textbook-model-1',
    name: 'Modèle 1',
    themeId: 'pedagogique',
    description: 'Ouverture de chapitre pleine page : bandeau supérieur, objectifs, cours, colonne repères et synthèse.',
  },
  {
    number: 2,
    id: 'textbook-model-2',
    name: 'Modèle 2',
    themeId: 'universitaire',
    description: 'Mise en page structurée à deux colonnes équilibrées avec méthode, illustration et application.',
  },
  {
    number: 3,
    id: 'textbook-model-3',
    name: 'Modèle 3',
    themeId: 'scientifique',
    description: 'Dossier documentaire pleine page : deux documents visuels, tableau d’analyse et bilan.',
  },
  {
    number: 4,
    id: 'textbook-model-4',
    name: 'Modèle 4',
    themeId: 'creatif',
    description: 'Fiche d’exercices progressifs sur trois niveaux avec encadré astuce et grille d’auto-évaluation.',
  },
  {
    number: 5,
    id: 'textbook-model-5',
    name: 'Modèle 5',
    themeId: 'moderne',
    description: 'Colonne latérale colorée à gauche (objectifs, lexique, repères) et grande zone de cours à droite.',
  },
  {
    number: 6,
    id: 'textbook-model-6',
    name: 'Modèle 6',
    themeId: 'naturel',
    description: 'Activité pratique en 4 étapes numérotées, tableau d’observations, croquis et conclusion.',
  },
  {
    number: 7,
    id: 'textbook-model-7',
    name: 'Modèle 7',
    themeId: 'academique',
    description: 'Fiche méthode guidée : étapes séquentielles, exemple commenté, erreur à éviter et entraînement.',
  },
  {
    number: 8,
    id: 'textbook-model-8',
    name: 'Modèle 8',
    themeId: 'editorial',
    description: 'Composition en trois colonnes avec grand visuel d’accroche, idées clés et encadré final.',
  },
  {
    number: 9,
    id: 'textbook-model-9',
    name: 'Modèle 9',
    themeId: 'geometrique',
    description: 'Fiche de révision modulaire en cartes structurées, tableau récapitulatif et check-list.',
  },
  {
    number: 10,
    id: 'textbook-model-10',
    name: 'Modèle 10',
    themeId: 'enfantin',
    description: 'Page d’évaluation complète prête à imprimer avec cartouche élève et trois parties guidées.',
  },
];

export function buildTextbookPageElements(
  modelNumber: number,
  pageIndex: number,
  pageId: string,
  overrideThemeId?: string
): CanvasElement[] {
  const spec = TEXTBOOK_MODEL_SPECS.find((m) => m.number === modelNumber) ?? TEXTBOOK_MODEL_SPECS[0];
  const theme = getThemeById(overrideThemeId || spec.themeId);
  const p = theme.palette;
  const hf = theme.headingFont;
  const bf = theme.bodyFont;

  switch (modelNumber) {
    case 1:
      return [
        makeShapeEl({
          pageIndex,
          pageId,
          layerName: 'Bandeau chapitre',
          xMm: 0,
          yMm: 0,
          widthMm: 210,
          heightMm: 46,
          fillColor: p.primary,
          wrapMode: 'behind',
          zIndex: 1,
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Badge chapitre',
          xMm: 14,
          yMm: 9,
          widthMm: 44,
          heightMm: 8,
          fillColor: p.accent,
          borderRadiusMm: 4,
          align: 'center',
          verticalAlign: 'middle',
          paddingMm: 1,
          runs: [{ text: 'CHAPITRE [N°]', bold: true, fontFamily: hf, fontSizePt: 8.5, color: '#FFFFFF' }],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Titre du chapitre',
          xMm: 14,
          yMm: 19,
          widthMm: 182,
          heightMm: 13,
          fillColor: 'transparent',
          paddingMm: 0.5,
          runs: [{ text: '[Titre principal du chapitre]', bold: true, fontFamily: hf, fontSizePt: 20, color: '#FFFFFF' }],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Sous-titre chapitre',
          xMm: 14,
          yMm: 33,
          widthMm: 182,
          heightMm: 9,
          fillColor: 'transparent',
          paddingMm: 0.5,
          runs: [{ text: '[Sous-titre ou problématique générale du chapitre]', italic: true, fontFamily: bf, fontSizePt: 10.5, color: '#E2E8F0' }],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Objectifs',
          xMm: 14,
          yMm: 52,
          widthMm: 182,
          heightMm: 24,
          variant: 'objectif',
          title: 'Objectifs d’apprentissage',
          text: '• [Compétence ou objectif 1]\n• [Compétence ou objectif 2]',
          stylePreset: 'accent-left',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Bloc cours 1',
          xMm: 14,
          yMm: 81,
          widthMm: 118,
          heightMm: 66,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 3,
          runs: [
            { text: '1. [Titre de la première partie]\n', bold: true, fontFamily: hf, fontSizePt: 13, color: p.primary },
            { text: '[Paragraphe d’introduction et explication structurée de la première notion. Double-cliquez ici pour rédiger votre contenu.]', fontFamily: bf, fontSizePt: 10, color: p.text },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Bloc cours 2',
          xMm: 14,
          yMm: 152,
          widthMm: 118,
          heightMm: 68,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 3,
          runs: [
            { text: '2. [Titre de la deuxième partie]\n', bold: true, fontFamily: hf, fontSizePt: 13, color: p.primary },
            { text: '[Développement de la seconde partie, explications détaillées et points de méthode.]', fontFamily: bf, fontSizePt: 10, color: p.text },
          ],
        }),
        makeImageEl({
          pageIndex,
          pageId,
          layerName: 'Espace illustration',
          xMm: 138,
          yMm: 81,
          widthMm: 58,
          heightMm: 60,
          alt: '[Espace illustration / Schéma]',
          caption: 'Figure 1 — [Légende]',
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Définitions clés',
          xMm: 138,
          yMm: 146,
          widthMm: 58,
          heightMm: 36,
          variant: 'definition',
          title: 'Vocabulaire clé',
          text: '[Terme 1] : [Définition]\n[Terme 2] : [Définition]',
          stylePreset: 'classic',
          color: p.secondary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
          fontSizePt: 9,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Attention',
          xMm: 138,
          yMm: 187,
          widthMm: 58,
          heightMm: 33,
          variant: 'attention',
          title: 'Point d’attention',
          text: '[Remarque importante ou vigilance]',
          stylePreset: 'classic',
          color: p.accent,
          fillColor: '#FFFBEB',
          fontFamily: bf,
          fontSizePt: 9,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'À retenir',
          xMm: 14,
          yMm: 226,
          widthMm: 182,
          heightMm: 47,
          variant: 'retenir',
          title: 'À retenir — Synthèse du chapitre',
          text: '[Formulez ici les points essentiels que l’élève doit mémoriser à l’issue de cette page.]',
          stylePreset: 'filled',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeFooterBar(pageIndex, pageId, bf, p.border),
      ];

    case 2:
      return [
        makeShapeEl({
          pageIndex,
          pageId,
          layerName: 'Barre accent',
          xMm: 14,
          yMm: 12,
          widthMm: 5,
          heightMm: 22,
          fillColor: p.primary,
          borderRadiusMm: 1.5,
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'En-tête séance',
          xMm: 22,
          yMm: 12,
          widthMm: 174,
          heightMm: 22,
          fillColor: p.mutedSurface,
          borderRadiusMm: 2,
          paddingMm: 2.5,
          runs: [
            { text: '[CHAPITRE / SÉQUENCE]\n', bold: true, fontFamily: hf, fontSizePt: 8.5, color: p.accent },
            { text: '[Titre de la leçon]', bold: true, fontFamily: hf, fontSizePt: 17, color: p.primary },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Introduction',
          xMm: 14,
          yMm: 39,
          widthMm: 182,
          heightMm: 22,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: 'Mise en situation : ', bold: true, fontFamily: bf, fontSizePt: 10, color: p.primary },
            { text: '[Texte d’accroche introductif présentant le sujet de la page sur toute la largeur.]', fontFamily: bf, fontSizePt: 10, color: p.text },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Colonne gauche — Cours',
          xMm: 14,
          yMm: 66,
          widthMm: 88,
          heightMm: 68,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: 'A. [Première notion]\n', bold: true, fontFamily: hf, fontSizePt: 12, color: p.primary },
            { text: '[Zone de cours colonne gauche. Rédigez vos explications, arguments et paragraphes structurés.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Colonne gauche — Définition',
          xMm: 14,
          yMm: 139,
          widthMm: 88,
          heightMm: 44,
          variant: 'definition',
          title: 'Définition',
          text: '[Énoncé clair de la définition principale à connaître.]',
          stylePreset: 'accent-left',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Colonne gauche — Exemple',
          xMm: 14,
          yMm: 188,
          widthMm: 88,
          heightMm: 44,
          variant: 'exemple',
          title: 'Exemple d’application',
          text: '[Illustration concrète ou cas pratique commenté.]',
          stylePreset: 'classic',
          color: p.secondary,
          fillColor: '#F0F9FF',
          fontFamily: bf,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Colonne droite — Méthode',
          xMm: 108,
          yMm: 66,
          widthMm: 88,
          heightMm: 48,
          variant: 'methode',
          title: 'Méthode',
          text: '1. [Première étape]\n2. [Deuxième étape]\n3. [Troisième étape]',
          stylePreset: 'badge',
          color: p.primary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
        }),
        makeImageEl({
          pageIndex,
          pageId,
          layerName: 'Colonne droite — Document',
          xMm: 108,
          yMm: 119,
          widthMm: 88,
          heightMm: 58,
          alt: '[Espace schéma / image]',
          caption: 'Document 1 — [Légende]',
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Colonne droite — Cours',
          xMm: 108,
          yMm: 182,
          widthMm: 88,
          heightMm: 50,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: 'B. [Deuxième notion]\n', bold: true, fontFamily: hf, fontSizePt: 12, color: p.primary },
            { text: '[Zone de cours colonne droite pour compléter la leçon.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Application directe',
          xMm: 14,
          yMm: 237,
          widthMm: 182,
          heightMm: 36,
          variant: 'exercice',
          title: 'Vérifier ses acquis',
          text: '[Question rapide ou exercice d’application immédiate sur la page.]',
          stylePreset: 'filled',
          color: p.accent,
          fillColor: '#FFFBEB',
          fontFamily: bf,
        }),
        makeFooterBar(pageIndex, pageId, bf, p.border),
      ];

    case 3:
      return [
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Bandeau dossier',
          xMm: 14,
          yMm: 12,
          widthMm: 182,
          heightMm: 20,
          fillColor: p.primary,
          borderRadiusMm: 2,
          verticalAlign: 'middle',
          paddingMm: 3,
          runs: [
            { text: 'DOSSIER DOCUMENTAIRE  ·  ', bold: true, fontFamily: hf, fontSizePt: 9, color: '#38BDF8' },
            { text: '[Titre de l’étude de documents]', bold: true, fontFamily: hf, fontSizePt: 14, color: '#FFFFFF' },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Problématique',
          xMm: 14,
          yMm: 36,
          widthMm: 182,
          heightMm: 20,
          fillColor: p.mutedSurface,
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: 'Problématique : ', bold: true, fontFamily: hf, fontSizePt: 10, color: p.primary },
            { text: '[Question directrice et consignes d’observation des documents ci-dessous.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeImageEl({
          pageIndex,
          pageId,
          layerName: 'Document 1 — Visuel',
          xMm: 14,
          yMm: 61,
          widthMm: 88,
          heightMm: 48,
          alt: '[Document 1 — Image / Graphique]',
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Document 1 — Questions',
          xMm: 14,
          yMm: 111,
          widthMm: 88,
          heightMm: 23,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2,
          runs: [
            { text: 'Doc. 1 — [Titre du document]\n', bold: true, fontFamily: hf, fontSizePt: 9.5, color: p.secondary },
            { text: '[Source / Question d’analyse associée]', fontFamily: bf, fontSizePt: 8.5, color: p.mutedText },
          ],
        }),
        makeImageEl({
          pageIndex,
          pageId,
          layerName: 'Document 2 — Visuel',
          xMm: 108,
          yMm: 61,
          widthMm: 88,
          heightMm: 48,
          alt: '[Document 2 — Image / Carte]',
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Document 2 — Questions',
          xMm: 108,
          yMm: 111,
          widthMm: 88,
          heightMm: 23,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2,
          runs: [
            { text: 'Doc. 2 — [Titre du document]\n', bold: true, fontFamily: hf, fontSizePt: 9.5, color: p.secondary },
            { text: '[Source / Question d’analyse associée]', fontFamily: bf, fontSizePt: 8.5, color: p.mutedText },
          ],
        }),
        makeTableEl({
          pageIndex,
          pageId,
          layerName: 'Tableau comparatif',
          xMm: 14,
          yMm: 139,
          widthMm: 182,
          heightMm: 64,
          preset: theme.tablePreset,
          borderColor: p.border,
          headers: ['Critère / Document', 'Observations relevées', 'Interprétation'],
          rowCount: 4,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Synthèse documentaire',
          xMm: 14,
          yMm: 209,
          widthMm: 118,
          heightMm: 64,
          variant: 'synthese',
          title: 'Bilan de l’étude',
          text: '[Répondez ici à la problématique en croisant les informations des documents 1 et 2.]',
          stylePreset: 'accent-left',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Mémo repères',
          xMm: 137,
          yMm: 209,
          widthMm: 59,
          heightMm: 64,
          variant: 'memo',
          title: 'Repères clés',
          text: '• [Repère 1]\n• [Repère 2]\n• [Repère 3]',
          stylePreset: 'classic',
          color: p.secondary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
          fontSizePt: 9,
        }),
        makeFooterBar(pageIndex, pageId, bf, p.border),
      ];

    case 4:
      return [
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'En-tête exercices',
          xMm: 14,
          yMm: 12,
          widthMm: 182,
          heightMm: 22,
          fillColor: p.primary,
          borderRadiusMm: 2,
          verticalAlign: 'middle',
          paddingMm: 3,
          runs: [
            { text: 'SÉRIE D’EXERCICES  ·  ', bold: true, fontFamily: hf, fontSizePt: 9, color: p.accent },
            { text: '[Titre de la fiche d’entraînement]', bold: true, fontFamily: hf, fontSizePt: 15, color: '#FFFFFF' },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Rappel méthode',
          xMm: 14,
          yMm: 39,
          widthMm: 182,
          heightMm: 24,
          variant: 'methode',
          title: 'Conseils avant de commencer',
          text: '[Consigne générale de travail, durée conseillée et méthode de rédaction attendue.]',
          stylePreset: 'accent-left',
          color: p.secondary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Exercice 1',
          xMm: 14,
          yMm: 68,
          widthMm: 182,
          heightMm: 48,
          variant: 'exercice',
          title: 'Exercice 1 — Niveau 1 : Mobiliser ses connaissances',
          text: '1) [Première question]\n2) [Deuxième question]',
          stylePreset: 'classic',
          color: p.secondary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Exercice 2',
          xMm: 14,
          yMm: 121,
          widthMm: 182,
          heightMm: 52,
          variant: 'exercice',
          title: 'Exercice 2 — Niveau 2 : Appliquer et raisonner',
          text: '[Énoncé de l’exercice intermédiaire]\na) [Sous-question a]\nb) [Sous-question b]',
          stylePreset: 'classic',
          color: p.secondary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Exercice 3',
          xMm: 14,
          yMm: 178,
          widthMm: 116,
          heightMm: 56,
          variant: 'exercice',
          title: 'Exercice 3 — Niveau 3 : Approfondissement',
          text: '[Énoncé d’un problème complexe ou tâche ouverte à rédiger.]',
          stylePreset: 'filled',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Coup de pouce',
          xMm: 135,
          yMm: 178,
          widthMm: 61,
          heightMm: 56,
          variant: 'astuce',
          title: 'Coup de pouce',
          text: '[Indice méthodologique pour guider l’élève sans donner la réponse.]',
          stylePreset: 'badge',
          color: p.accent,
          fillColor: '#FFFFFF',
          fontFamily: bf,
          fontSizePt: 9,
        }),
        makeTableEl({
          pageIndex,
          pageId,
          layerName: 'Grille auto-évaluation',
          xMm: 14,
          yMm: 239,
          widthMm: 182,
          heightMm: 34,
          preset: theme.tablePreset,
          borderColor: p.border,
          headers: ['Compétence évaluée', 'Maîtrisé', 'En cours', 'À retravailler'],
          rowCount: 2,
        }),
        makeFooterBar(pageIndex, pageId, bf, p.border),
      ];

    case 5:
      return [
        makeShapeEl({
          pageIndex,
          pageId,
          layerName: 'Colonne latérale fond',
          xMm: 0,
          yMm: 0,
          widthMm: 66,
          heightMm: 297,
          fillColor: p.mutedSurface,
          wrapMode: 'behind',
          zIndex: 1,
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Numéro unité',
          xMm: 10,
          yMm: 14,
          widthMm: 46,
          heightMm: 22,
          fillColor: p.primary,
          borderRadiusMm: 2,
          align: 'center',
          verticalAlign: 'middle',
          runs: [{ text: 'UNITÉ [X]\n[Leçon]', bold: true, fontFamily: hf, fontSizePt: 11, color: '#FFFFFF' }],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Marge — Objectifs',
          xMm: 10,
          yMm: 42,
          widthMm: 46,
          heightMm: 42,
          variant: 'objectif',
          title: 'Objectifs',
          text: '• [Objectif 1]\n• [Objectif 2]',
          stylePreset: 'classic',
          color: p.primary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
          fontSizePt: 8.5,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Marge — Lexique',
          xMm: 10,
          yMm: 90,
          widthMm: 46,
          heightMm: 56,
          variant: 'definition',
          title: 'Lexique',
          text: '[Mot 1] : [Sens]\n\n[Mot 2] : [Sens]',
          stylePreset: 'classic',
          color: p.secondary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
          fontSizePt: 8.5,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Marge — Info',
          xMm: 10,
          yMm: 152,
          widthMm: 46,
          heightMm: 56,
          variant: 'saviez-vous',
          title: 'Le saviez-vous ?',
          text: '[Information complémentaire ou anecdote culturelle liée au thème.]',
          stylePreset: 'classic',
          color: p.accent,
          fillColor: '#FFFFFF',
          fontFamily: bf,
          fontSizePt: 8.5,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Marge — Mots-clés',
          xMm: 10,
          yMm: 214,
          widthMm: 46,
          heightMm: 58,
          variant: 'memo',
          title: 'Mots-clés',
          text: '• [Mot-clé 1]\n• [Mot-clé 2]\n• [Mot-clé 3]',
          stylePreset: 'classic',
          color: p.primary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
          fontSizePt: 8.5,
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Titre principal droite',
          xMm: 74,
          yMm: 14,
          widthMm: 122,
          heightMm: 24,
          fillColor: 'transparent',
          strokeColor: p.primary,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: '[Titre principal de la leçon]\n', bold: true, fontFamily: hf, fontSizePt: 16, color: p.primary },
            { text: '[Sous-titre explicatif]', italic: true, fontFamily: bf, fontSizePt: 9.5, color: p.mutedText },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Cours section 1',
          xMm: 74,
          yMm: 44,
          widthMm: 122,
          heightMm: 66,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 3,
          runs: [
            { text: '1. [Première grande notion]\n', bold: true, fontFamily: hf, fontSizePt: 12.5, color: p.primary },
            { text: '[Zone de rédaction principale : exposez le cours de manière claire et progressive.]', fontFamily: bf, fontSizePt: 10, color: p.text },
          ],
        }),
        makeImageEl({
          pageIndex,
          pageId,
          layerName: 'Schéma central',
          xMm: 74,
          yMm: 115,
          widthMm: 122,
          heightMm: 54,
          alt: '[Espace schéma / illustration centrale]',
          caption: 'Schéma 1 — [Légende explicative]',
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Cours section 2',
          xMm: 74,
          yMm: 174,
          widthMm: 122,
          heightMm: 58,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 3,
          runs: [
            { text: '2. [Deuxième grande notion]\n', bold: true, fontFamily: hf, fontSizePt: 12.5, color: p.primary },
            { text: '[Poursuite du cours, commentaires du schéma ci-dessus et synthèse.]', fontFamily: bf, fontSizePt: 10, color: p.text },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'À retenir droite',
          xMm: 74,
          yMm: 237,
          widthMm: 122,
          heightMm: 35,
          variant: 'retenir',
          title: 'L’essentiel',
          text: '[Message clé de la page en quelques lignes.]',
          stylePreset: 'filled',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeFooterBar(pageIndex, pageId, bf, p.border, 74, 122),
      ];

    case 6:
      return [
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'En-tête activité',
          xMm: 14,
          yMm: 12,
          widthMm: 182,
          heightMm: 22,
          fillColor: p.primary,
          borderRadiusMm: 2,
          verticalAlign: 'middle',
          paddingMm: 3,
          runs: [
            { text: 'ACTIVITÉ PRATIQUE  ·  ', bold: true, fontFamily: hf, fontSizePt: 9, color: '#FDE047' },
            { text: '[Titre de l’activité de découverte]', bold: true, fontFamily: hf, fontSizePt: 14.5, color: '#FFFFFF' },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Matériel et consignes',
          xMm: 14,
          yMm: 39,
          widthMm: 182,
          heightMm: 20,
          fillColor: p.mutedSurface,
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: 'Supports & matériel : ', bold: true, fontFamily: hf, fontSizePt: 9.5, color: p.primary },
            { text: '[Liste des documents, outils ou ressources nécessaires pour réaliser l’activité.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Étape 1',
          xMm: 14,
          yMm: 64,
          widthMm: 88,
          heightMm: 54,
          fillColor: '#FFFFFF',
          strokeColor: p.primary,
          strokeWidthPt: 1,
          paddingMm: 3,
          runs: [
            { text: 'Étape 1 — [Observer]\n', bold: true, fontFamily: hf, fontSizePt: 11, color: p.primary },
            { text: '[Consigne de la première étape de l’activité.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Étape 2',
          xMm: 108,
          yMm: 64,
          widthMm: 88,
          heightMm: 54,
          fillColor: '#FFFFFF',
          strokeColor: p.primary,
          strokeWidthPt: 1,
          paddingMm: 3,
          runs: [
            { text: 'Étape 2 — [Manipuler / Analyser]\n', bold: true, fontFamily: hf, fontSizePt: 11, color: p.primary },
            { text: '[Consigne de la deuxième étape de l’activité.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Étape 3',
          xMm: 14,
          yMm: 123,
          widthMm: 88,
          heightMm: 54,
          fillColor: '#FFFFFF',
          strokeColor: p.secondary,
          strokeWidthPt: 1,
          paddingMm: 3,
          runs: [
            { text: 'Étape 3 — [Mettre en relation]\n', bold: true, fontFamily: hf, fontSizePt: 11, color: p.secondary },
            { text: '[Consigne de la troisième étape de l’activité.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Étape 4',
          xMm: 108,
          yMm: 123,
          widthMm: 88,
          heightMm: 54,
          fillColor: '#FFFFFF',
          strokeColor: p.secondary,
          strokeWidthPt: 1,
          paddingMm: 3,
          runs: [
            { text: 'Étape 4 — [Conclure]\n', bold: true, fontFamily: hf, fontSizePt: 11, color: p.secondary },
            { text: '[Consigne de la quatrième étape de l’activité.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeTableEl({
          pageIndex,
          pageId,
          layerName: 'Tableau observations',
          xMm: 14,
          yMm: 182,
          widthMm: 94,
          heightMm: 52,
          preset: theme.tablePreset,
          borderColor: p.border,
          headers: ['Étape', 'Observations notées'],
          rowCount: 3,
        }),
        makeImageEl({
          pageIndex,
          pageId,
          layerName: 'Zone croquis',
          xMm: 113,
          yMm: 182,
          widthMm: 83,
          heightMm: 52,
          alt: '[Espace croquis / photographie]',
          caption: 'Croquis d’observation',
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Bilan activité',
          xMm: 14,
          yMm: 239,
          widthMm: 182,
          heightMm: 34,
          variant: 'synthese',
          title: 'Bilan de l’activité',
          text: '[Espace de synthèse collective à compléter après la mise en commun.]',
          stylePreset: 'accent-left',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeFooterBar(pageIndex, pageId, bf, p.border),
      ];

    case 7:
      return [
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'En-tête fiche méthode',
          xMm: 14,
          yMm: 12,
          widthMm: 182,
          heightMm: 24,
          fillColor: p.primary,
          borderRadiusMm: 2,
          verticalAlign: 'middle',
          paddingMm: 3,
          runs: [
            { text: 'FICHE MÉTHODE\n', bold: true, fontFamily: hf, fontSizePt: 9, color: '#FBBF24' },
            { text: '[Titre de la méthode pas à pas]', bold: true, fontFamily: hf, fontSizePt: 15, color: '#FFFFFF' },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Contexte méthode',
          xMm: 14,
          yMm: 41,
          widthMm: 182,
          heightMm: 22,
          variant: 'important',
          title: 'Quand utiliser cette méthode ?',
          text: '[Précisez dans quelle situation ou type d’exercice cette démarche s’applique.]',
          stylePreset: 'accent-left',
          color: p.accent,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Démarche — Étape 1',
          xMm: 14,
          yMm: 68,
          widthMm: 108,
          heightMm: 38,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: 'Étape 1 · [Identifier]\n', bold: true, fontFamily: hf, fontSizePt: 11, color: p.primary },
            { text: '[Description claire de la première étape de la méthode.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Démarche — Étape 2',
          xMm: 14,
          yMm: 111,
          widthMm: 108,
          heightMm: 38,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: 'Étape 2 · [Organiser]\n', bold: true, fontFamily: hf, fontSizePt: 11, color: p.primary },
            { text: '[Description claire de la deuxième étape de la méthode.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Démarche — Étape 3',
          xMm: 14,
          yMm: 154,
          widthMm: 108,
          heightMm: 38,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: 'Étape 3 · [Rédiger et vérifier]\n', bold: true, fontFamily: hf, fontSizePt: 11, color: p.primary },
            { text: '[Description claire de la troisième étape et du contrôle final.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Application commentée',
          xMm: 127,
          yMm: 68,
          widthMm: 69,
          heightMm: 80,
          variant: 'exemple',
          title: 'Exemple commenté',
          text: '[Énoncé court]\n\n• Étape 1 : [Application]\n• Étape 2 : [Application]\n• Étape 3 : [Résultat]',
          stylePreset: 'classic',
          color: p.secondary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
          fontSizePt: 9,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Piège à éviter',
          xMm: 127,
          yMm: 153,
          widthMm: 69,
          heightMm: 39,
          variant: 'erreur',
          title: 'Erreur à éviter',
          text: '[Signalez ici l’erreur fréquente à surveiller.]',
          stylePreset: 'classic',
          color: '#E11D48',
          fillColor: '#FFF1F2',
          fontFamily: bf,
          fontSizePt: 9,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'À votre tour',
          xMm: 14,
          yMm: 198,
          widthMm: 88,
          heightMm: 74,
          variant: 'exercice',
          title: 'À votre tour !',
          text: '[Énoncé d’exercice d’entraînement utilisant exactement la méthode présentée ci-dessus.]',
          stylePreset: 'classic',
          color: p.accent,
          fillColor: '#FFFFFF',
          fontFamily: bf,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Corrigé guidé',
          xMm: 108,
          yMm: 198,
          widthMm: 88,
          heightMm: 74,
          variant: 'correction',
          title: 'Éléments de réponse',
          text: '[Rédigez ici les indications ou la solution commentée étape par étape.]',
          stylePreset: 'filled',
          color: '#16A34A',
          fillColor: '#F0FDF4',
          fontFamily: bf,
        }),
        makeFooterBar(pageIndex, pageId, bf, p.border),
      ];

    case 8:
      return [
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'En-tête 3 colonnes',
          xMm: 14,
          yMm: 12,
          widthMm: 182,
          heightMm: 20,
          fillColor: p.primary,
          borderRadiusMm: 2,
          verticalAlign: 'middle',
          paddingMm: 3,
          runs: [
            { text: 'THÈME  ·  ', bold: true, fontFamily: hf, fontSizePt: 9, color: '#FCA5A5' },
            { text: '[Grand titre de la double-page ou fiche]', bold: true, fontFamily: hf, fontSizePt: 15, color: '#FFFFFF' },
          ],
        }),
        makeImageEl({
          pageIndex,
          pageId,
          layerName: 'Visuel accroche',
          xMm: 14,
          yMm: 36,
          widthMm: 104,
          heightMm: 58,
          alt: '[Grand visuel / Document principal]',
          caption: 'Document central — [Légende]',
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Idée directrice',
          xMm: 123,
          yMm: 36,
          widthMm: 73,
          heightMm: 58,
          fillColor: p.mutedSurface,
          strokeColor: p.primary,
          strokeWidthPt: 0.75,
          paddingMm: 3,
          runs: [
            { text: 'Idée directrice\n', bold: true, fontFamily: hf, fontSizePt: 12, color: p.primary },
            { text: '[Résumé d’ouverture situant le thème et les notions abordées dans les trois colonnes ci-dessous.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Colonne 1 — Texte',
          xMm: 14,
          yMm: 100,
          widthMm: 58,
          heightMm: 82,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: '1. [Axe A]\n', bold: true, fontFamily: hf, fontSizePt: 11, color: p.primary },
            { text: '[Contenu structuré de la première colonne.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Colonne 1 — Encadré',
          xMm: 14,
          yMm: 186,
          widthMm: 58,
          heightMm: 38,
          variant: 'definition',
          title: 'Notion A',
          text: '[Définition associée à la colonne 1.]',
          stylePreset: 'accent-left',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
          fontSizePt: 8.5,
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Colonne 2 — Texte',
          xMm: 76,
          yMm: 100,
          widthMm: 58,
          heightMm: 82,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: '2. [Axe B]\n', bold: true, fontFamily: hf, fontSizePt: 11, color: p.primary },
            { text: '[Contenu structuré de la deuxième colonne.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Colonne 2 — Encadré',
          xMm: 76,
          yMm: 186,
          widthMm: 58,
          heightMm: 38,
          variant: 'exemple',
          title: 'Exemple B',
          text: '[Exemple associé à la colonne 2.]',
          stylePreset: 'accent-left',
          color: p.secondary,
          fillColor: '#F0F9FF',
          fontFamily: bf,
          fontSizePt: 8.5,
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Colonne 3 — Texte',
          xMm: 138,
          yMm: 100,
          widthMm: 58,
          heightMm: 82,
          fillColor: '#FFFFFF',
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2.5,
          runs: [
            { text: '3. [Axe C]\n', bold: true, fontFamily: hf, fontSizePt: 11, color: p.primary },
            { text: '[Contenu structuré de la troisième colonne.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Colonne 3 — Encadré',
          xMm: 138,
          yMm: 186,
          widthMm: 58,
          heightMm: 38,
          variant: 'remarque',
          title: 'À noter',
          text: '[Remarque associée à la colonne 3.]',
          stylePreset: 'accent-left',
          color: p.accent,
          fillColor: '#F8FAFC',
          fontFamily: bf,
          fontSizePt: 8.5,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Bandeau synthèse bas',
          xMm: 14,
          yMm: 230,
          widthMm: 182,
          heightMm: 42,
          variant: 'retenir',
          title: 'L’essentiel de la page',
          text: '[Synthèse transversale reliant les trois colonnes de cours.]',
          stylePreset: 'filled',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeFooterBar(pageIndex, pageId, bf, p.border),
      ];

    case 9:
      return [
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Bandeau révision',
          xMm: 14,
          yMm: 12,
          widthMm: 182,
          heightMm: 24,
          fillColor: p.primary,
          borderRadiusMm: 3,
          verticalAlign: 'middle',
          paddingMm: 3,
          runs: [
            { text: 'FICHE DE RÉVISION\n', bold: true, fontFamily: hf, fontSizePt: 9, color: '#A5F3FC' },
            { text: '[Titre de la fiche de synthèse]', bold: true, fontFamily: hf, fontSizePt: 15, color: '#FFFFFF' },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Carte 1 — Notions',
          xMm: 14,
          yMm: 41,
          widthMm: 88,
          heightMm: 56,
          variant: 'definition',
          title: 'Notions fondamentales',
          text: '• [Notion 1]\n• [Notion 2]\n• [Notion 3]',
          stylePreset: 'badge',
          color: p.primary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Carte 2 — Règles',
          xMm: 108,
          yMm: 41,
          widthMm: 88,
          heightMm: 56,
          variant: 'regle',
          title: 'Règles & principes clés',
          text: '• [Règle 1]\n• [Règle 2]\n• [Règle 3]',
          stylePreset: 'badge',
          color: p.secondary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
        }),
        makeTableEl({
          pageIndex,
          pageId,
          layerName: 'Tableau récapitulatif',
          xMm: 14,
          yMm: 102,
          widthMm: 112,
          heightMm: 60,
          preset: theme.tablePreset,
          borderColor: p.border,
          headers: ['Élément', 'Propriété', 'Application'],
          rowCount: 3,
        }),
        makeImageEl({
          pageIndex,
          pageId,
          layerName: 'Carte mentale',
          xMm: 131,
          yMm: 102,
          widthMm: 65,
          heightMm: 60,
          alt: '[Espace carte mentale / schéma]',
          caption: 'Schéma bilan',
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Carte Astuce',
          xMm: 14,
          yMm: 167,
          widthMm: 58,
          heightMm: 52,
          variant: 'astuce',
          title: 'Astuce mémo',
          text: '[Moyen mnémotechnique ou conseil pratique.]',
          stylePreset: 'classic',
          color: '#059669',
          fillColor: '#ECFDF5',
          fontFamily: bf,
          fontSizePt: 9,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Carte Piège',
          xMm: 76,
          yMm: 167,
          widthMm: 58,
          heightMm: 52,
          variant: 'erreur',
          title: 'Piège courant',
          text: '[Confusion fréquente à éviter le jour du devoir.]',
          stylePreset: 'classic',
          color: '#E11D48',
          fillColor: '#FFF1F2',
          fontFamily: bf,
          fontSizePt: 9,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Carte Compétences',
          xMm: 138,
          yMm: 167,
          widthMm: 58,
          heightMm: 52,
          variant: 'competence',
          title: 'Savoir-faire',
          text: '[Savoir-faire principal attendu à l’évaluation.]',
          stylePreset: 'classic',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
          fontSizePt: 9,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Check-list finale',
          xMm: 14,
          yMm: 224,
          widthMm: 182,
          heightMm: 48,
          variant: 'resume',
          title: 'Check-list avant le contrôle',
          text: '[ ] Je sais définir les notions clés.\n[ ] Je connais les étapes de la méthode.\n[ ] J’ai refait les exercices types sans erreur.',
          stylePreset: 'filled',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeFooterBar(pageIndex, pageId, bf, p.border),
      ];

    case 10:
    default:
      return [
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Titre évaluation',
          xMm: 14,
          yMm: 12,
          widthMm: 126,
          heightMm: 28,
          fillColor: p.primary,
          borderRadiusMm: 2,
          verticalAlign: 'middle',
          paddingMm: 3,
          runs: [
            { text: 'ÉVALUATION / DEVOIR\n', bold: true, fontFamily: hf, fontSizePt: 9, color: '#FDE047' },
            { text: '[Titre du sujet et niveau]', bold: true, fontFamily: hf, fontSizePt: 14, color: '#FFFFFF' },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Cartouche élève',
          xMm: 144,
          yMm: 12,
          widthMm: 52,
          heightMm: 28,
          fillColor: '#FFFFFF',
          strokeColor: p.primary,
          strokeWidthPt: 1,
          borderRadiusMm: 2,
          paddingMm: 2,
          lineHeight: 1.3,
          runs: [
            { text: 'Nom : _______________\nPrénom : ____________\nClasse : _____________\nNote :       / 20', bold: true, fontFamily: bf, fontSizePt: 8.5, color: p.text },
          ],
        }),
        makeTextEl({
          pageIndex,
          pageId,
          layerName: 'Consignes évaluation',
          xMm: 14,
          yMm: 44,
          widthMm: 182,
          heightMm: 16,
          fillColor: p.mutedSurface,
          strokeColor: p.border,
          strokeWidthPt: 0.75,
          paddingMm: 2,
          runs: [
            { text: 'Consignes : ', bold: true, fontFamily: hf, fontSizePt: 9.5, color: p.primary },
            { text: '[Durée : __ min · Matériel autorisé : __ · Soignez la présentation et justifiez vos réponses.]', fontFamily: bf, fontSizePt: 9.5, color: p.text },
          ],
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Partie 1 — Questions',
          xMm: 14,
          yMm: 65,
          widthMm: 182,
          heightMm: 62,
          variant: 'exercice',
          title: 'Partie 1 — Questions de connaissances ( / 6 points)',
          text: '1. [Question 1]\n    Réponse : ____________________________________________________________\n2. [Question 2]\n    Réponse : ____________________________________________________________',
          stylePreset: 'classic',
          color: p.secondary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Partie 2 — Analyse',
          xMm: 14,
          yMm: 132,
          widthMm: 112,
          heightMm: 68,
          variant: 'exercice',
          title: 'Partie 2 — Étude de support ( / 7 points)',
          text: '[Consigne d’exploitation du tableau ou document ci-contre.]\n\na) [Question a]\nb) [Question b]\nc) [Question c]',
          stylePreset: 'classic',
          color: p.primary,
          fillColor: '#FFFFFF',
          fontFamily: bf,
        }),
        makeTableEl({
          pageIndex,
          pageId,
          layerName: 'Partie 2 — Tableau support',
          xMm: 131,
          yMm: 132,
          widthMm: 65,
          heightMm: 68,
          preset: theme.tablePreset,
          borderColor: p.border,
          headers: ['Donnée', 'Valeur'],
          rowCount: 4,
        }),
        makeCalloutEl({
          pageIndex,
          pageId,
          layerName: 'Partie 3 — Rédaction',
          xMm: 14,
          yMm: 205,
          widthMm: 182,
          heightMm: 67,
          variant: 'exercice',
          title: 'Partie 3 — Développement structuré ( / 7 points)',
          text: '[Énoncé détaillé du sujet de rédaction ou du problème final.]\n\n________________________________________________________________________\n________________________________________________________________________\n________________________________________________________________________',
          stylePreset: 'accent-left',
          color: p.primary,
          fillColor: p.mutedSurface,
          fontFamily: bf,
        }),
        makeFooterBar(pageIndex, pageId, bf, p.border),
      ];
  }
}

function buildTextbookModelDocument(
  spec: TextbookModelSpec,
  customTitle?: string,
  customAuthor?: string
): BookDocument {
  const docTitle = customTitle?.trim() || spec.name;
  const base = createPureBlankDocument(docTitle, 'livres-scolaires', spec.themeId, customAuthor?.trim() || '', {
    format: 'A4',
    orientation: 'portrait',
  });

  const sec0 = base.sections[0];
  const configuredSection = {
    ...sec0,
    margins: { top: 12, bottom: 12, inner: 14, outer: 14, gutter: 0 },
  };

  return {
    ...base,
    sections: [configuredSection],
    elements: buildTextbookPageElements(spec.number, 0, 'page-1', spec.themeId),
  };
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  ...TEXTBOOK_MODEL_SPECS.map((spec) => ({
    id: spec.id,
    name: spec.name,
    category: 'livres-scolaires' as ProjectCategory,
    themeId: spec.themeId,
    description: spec.description,
    badge: 'Manuel scolaire',
    build: (customTitle?: string, customAuthor?: string) => buildTextbookModelDocument(spec, customTitle, customAuthor),
  })),
  {
    id: 'blank',
    name: 'Document vierge',
    category: 'documents-personnalises',
    themeId: 'minimaliste',
    description: 'Feuille blanche entièrement vierge, prête pour tout type de document.',
    badge: 'Vierge',
    build: (title, author) => createPureBlankDocument(title || 'Document vierge', 'documents-personnalises', 'minimaliste', author || ''),
  },
];

export const PAGE_TEMPLATE_PRESETS: PageTemplatePreset[] = [
  ...TEXTBOOK_MODEL_SPECS.map((spec) => ({
    id: `page-model-${spec.number}`,
    name: spec.name,
    category: 'pedagogie' as const,
    description: spec.description,
    insertBlocks: () => [] as FlowBlock[],
    insertElements: (pageIndex: number, pageId: string, themeId: string) =>
      buildTextbookPageElements(spec.number, pageIndex, pageId, themeId || spec.themeId),
  })),
  {
    id: 'title-page',
    name: 'Page de titre intérieure',
    category: 'structure',
    description: 'Titre centré, sous-titre, auteur et mention d’édition.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', align: 'center', spaceBeforeMm: 42, runs: [{ text: '[TITRE DE L’OUVRAGE]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'subtitle', align: 'center', spaceAfterMm: 18, runs: [{ text: '[Sous-titre]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', align: 'center', spaceBeforeMm: 35, runs: [{ text: '[Auteur]', bold: true }] },
      { id: createId('brk'), sectionId, chapterId, type: 'page-break', styleId: 'body', runs: [], breakKind: 'page' },
    ],
  },
  {
    id: 'chapter-opener',
    name: 'Ouverture de chapitre',
    category: 'structure',
    description: 'Titre de chapitre, objectif pédagogique et introduction.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', runs: [{ text: '[Chapitre — Titre]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: '[Objectifs du chapitre]' }], callout: { variant: 'objectif', title: 'Compétences & Objectifs', stylePreset: 'accent-left' } },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', runs: [{ text: '[Introduction du chapitre]' }] },
    ],
  },
  {
    id: 'pedagogical-sheet',
    name: 'Fiche de révision & Synthèse',
    category: 'pedagogie',
    description: 'Combinaison Définition + À retenir + Erreur fréquente.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 2, styleId: 'heading-2', runs: [{ text: '[Fiche de révision]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: '[Définition]' }], callout: { variant: 'definition', title: 'Définition clé', stylePreset: 'classic' } },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: '[Points essentiels à retenir]' }], callout: { variant: 'retenir', title: 'À retenir', stylePreset: 'badge' } },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: '[Point de vigilance]' }], callout: { variant: 'erreur', title: 'Erreur fréquente', stylePreset: 'accent-left' } },
    ],
  },
  {
    id: 'exercise-page',
    name: 'Page d’exercices & corrigé',
    category: 'pedagogie',
    description: 'Série d’exercices structurés avec corrigé.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 2, styleId: 'heading-2', runs: [{ text: '[Exercices]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: '[Énoncé de l’exercice]' }], callout: { variant: 'exercice', title: 'Exercice d’application', stylePreset: 'classic' } },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: '[Éléments de correction]' }], callout: { variant: 'correction', title: 'Corrigé', stylePreset: 'filled' } },
    ],
  },
  {
    id: 'bibliography-page',
    name: 'Page Bibliographie & Glossaire',
    category: 'fin',
    description: 'Insère la bibliographie et le glossaire du livre.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', runs: [{ text: 'Bibliographie & Glossaire' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'bibliography', styleId: 'bibliography', runs: [] },
      { id: createId('blk'), sectionId, chapterId, type: 'glossary', styleId: 'body', runs: [] },
    ],
  },
  {
    id: 'literary-dedication',
    name: 'Page Dédicace & Épigraphe',
    category: 'structure',
    description: 'Page de dédicace épurée suivie d’une épigraphe.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'quote', align: 'right', spaceBeforeMm: 52, spaceAfterMm: 20, runs: [{ text: '[Dédicace]', italic: true }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'quote', align: 'right', spaceBeforeMm: 16, runs: [{ text: '[Citation en épigraphe]', italic: true }] },
      { id: createId('brk'), sectionId, chapterId, type: 'page-break', styleId: 'body', runs: [], breakKind: 'page' },
    ],
  },
  {
    id: 'literary-chapter-opener',
    name: 'Ouverture de chapitre littéraire',
    category: 'structure',
    description: 'Titre de chapitre sobre avec citation et début de texte.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', align: 'center', spaceBeforeMm: 24, runs: [{ text: '[Chapitre — Titre]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'quote', align: 'center', spaceAfterMm: 10, runs: [{ text: '[Épigraphe]', italic: true }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', firstLineIndentMm: 6, runs: [{ text: '[Début du texte]' }] },
    ],
  },
  {
    id: 'scene-break-page',
    name: 'Séparation de scène (* * *)',
    category: 'composition',
    description: 'Insère une ellipse typographique centrée suivie d’un paragraphe.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', align: 'center', spaceBeforeMm: 8, spaceAfterMm: 8, runs: [{ text: '*   *   *', bold: true }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', firstLineIndentMm: 6, runs: [{ text: '[Nouveau paragraphe]' }] },
    ],
  },
  {
    id: 'practical-checklist',
    name: 'Fiche pas-à-pas & Check-list',
    category: 'composition',
    description: 'Étapes numérotées et astuce pratique.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 2, styleId: 'heading-2', runs: [{ text: '[Pas-à-pas pratique]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'list-item', listType: 'decimal', styleId: 'body', runs: [{ text: '[Étape 1]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'list-item', listType: 'decimal', styleId: 'body', runs: [{ text: '[Étape 2]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: '[Astuce pratique]' }], callout: { variant: 'astuce', title: 'Astuce pratique', stylePreset: 'accent-left' } },
    ],
  },
  {
    id: 'executive-summary',
    name: 'Synthèse exécutive',
    category: 'composition',
    description: 'Note de synthèse et analyse structurée.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', runs: [{ text: '[Synthèse exécutive]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: '[Points essentiels]' }], callout: { variant: 'resume', title: 'L’essentiel', stylePreset: 'classic' } },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', runs: [{ text: '[Analyse détaillée]' }] },
    ],
  },
  {
    id: 'magazine-spread',
    name: 'Article Magazine & Exergue',
    category: 'composition',
    description: 'Grand titre éditorial, chapeau et citation.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', runs: [{ text: '[Titre de dossier]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'subtitle', runs: [{ text: '[Chapeau]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'quote', runs: [{ text: '[Citation]', italic: true }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', runs: [{ text: '[Corps de l’article]' }] },
    ],
  },
  {
    id: 'catalog-sheet',
    name: 'Fiche Produit Catalogue',
    category: 'composition',
    description: 'Présentation de produit et caractéristiques.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 2, styleId: 'heading-2', runs: [{ text: '[Nom du produit]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: '[Spécifications techniques]' }], callout: { variant: 'memo', title: 'Spécifications', stylePreset: 'classic' } },
    ],
  },
  {
    id: 'slide-title',
    name: 'Diapositive Titre',
    category: 'composition',
    description: 'Page de titre épurée pour présentation visuelle.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', align: 'center', spaceBeforeMm: 44, runs: [{ text: '[Titre de la diapositive]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'subtitle', align: 'center', runs: [{ text: '[Sous-titre]' }] },
    ],
  },
  {
    id: 'slide-split',
    name: 'Diapositive Points Clés',
    category: 'composition',
    description: 'Titre d’écran et liste synthétique.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 2, styleId: 'heading-2', runs: [{ text: '[Idée force]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'list-item', listType: 'bullet', styleId: 'body', runs: [{ text: '[Point 1]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'list-item', listType: 'bullet', styleId: 'body', runs: [{ text: '[Point 2]' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'list-item', listType: 'bullet', styleId: 'body', runs: [{ text: '[Point 3]' }] },
    ],
  },
];

export interface StructureGeneratorInput {
  title: string;
  subtitle: string;
  author: string;
  category: ProjectCategory;
  themeId: string;
  chapterTitles: string[];
  includeToc: boolean;
  includeExercises: boolean;
  includeGlossary: boolean;
  format?: PageFormatKey;
  orientation?: PageOrientation;
  customWidthMm?: number;
  customHeightMm?: number;
}

export function generateStructuredBook(input: StructureGeneratorInput): BookDocument {
  const theme = getThemeById(input.themeId);
  const base = createBlankDocument(input.title, input.category, theme.id, input.author);
  if (input.format || input.orientation) {
    const fmtPatch = input.format
      ? buildSectionFormatPatch(input.format, {
          format: 'CUSTOM',
          customWidthMm: input.customWidthMm ?? 210,
          customHeightMm: input.customHeightMm ?? 297,
        })
      : {};
    base.sections = base.sections.map((s, idx) =>
      idx === 0
        ? {
            ...s,
            ...fmtPatch,
            ...(input.orientation ? { orientation: input.orientation } : {}),
          }
        : s
    );
  }
  const secId = base.sections[0].id;

  const chapters: Chapter[] = [];
  const flow: FlowBlock[] = [];

  if (input.includeToc) {
    flow.push({
      id: createId('blk'),
      sectionId: secId,
      type: 'toc',
      styleId: 'body',
      runs: [],
      tocConfig: {
        title: 'Sommaire',
        maxLevel: 3,
        showPageNumbers: true,
        leaderDots: true,
        detailed: true,
      },
    });
    flow.push({
      id: createId('brk'),
      sectionId: secId,
      type: 'page-break',
      styleId: 'body',
      runs: [],
      breakKind: 'page',
    });
  }

  const titles = input.chapterTitles.filter((t) => t.trim().length > 0);
  const effectiveTitles = titles.length > 0 ? titles : ['Chapitre 1', 'Chapitre 2', 'Chapitre 3'];

  effectiveTitles.forEach((chapTitle, idx) => {
    const chapId = createId('chap');
    const headingId = createId('blk');
    const num = String(idx + 1);
    chapters.push({
      id: chapId,
      number: num,
      title: chapTitle,
      color: idx % 2 === 0 ? theme.palette.primary : theme.palette.secondary,
      sectionId: secId,
      startBlockId: headingId,
    });

    if (idx > 0) {
      flow.push({
        id: createId('brk'),
        sectionId: secId,
        chapterId: chapId,
        type: 'page-break',
        styleId: 'body',
        runs: [],
        breakKind: 'page',
      });
    }

    flow.push({
      id: headingId,
      sectionId: secId,
      chapterId: chapId,
      type: 'heading',
      level: 1,
      styleId: 'heading-1',
      runs: [{ text: `Chapitre ${num} — ${chapTitle}` }],
    });

    flow.push({
      id: createId('blk'),
      sectionId: secId,
      chapterId: chapId,
      type: 'paragraph',
      styleId: 'body',
      runs: [
        {
          text: `[Contenu du chapitre « ${chapTitle} »]`,
        },
      ],
    });

    if (input.includeExercises) {
      flow.push({
        id: createId('blk'),
        sectionId: secId,
        chapterId: chapId,
        type: 'callout',
        styleId: 'callout',
        runs: [{ text: `[Exercice — ${chapTitle}]` }],
        callout: { variant: 'exercice', title: `Exercice ${num}.1`, stylePreset: theme.calloutStylePreset },
      });
    }
  });

  if (input.includeGlossary) {
    flow.push({
      id: createId('brk'),
      sectionId: secId,
      type: 'page-break',
      styleId: 'body',
      runs: [],
      breakKind: 'page',
    });
    flow.push({
      id: createId('blk'),
      sectionId: secId,
      type: 'glossary',
      styleId: 'body',
      runs: [],
    });
  }

  return {
    ...base,
    subtitle: input.subtitle || '',
    chapters,
    flow,
  };
}
