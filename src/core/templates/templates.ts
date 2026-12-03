import type {
  BookDocument,
  CanvasElement,
  Chapter,
  FlowBlock,
  PageFormatKey,
  PageOrientation,
  ProjectCategory,
  ShapeKind,
  TableCell,
  TablePreset,
  TextAlign,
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
// Constructeurs d'éléments vierges (0 image, 0 texte pré-écrit — A4 : 210 × 297 mm)
// ---------------------------------------------------------------------------

function blankTextBox(opts: {
  pageIndex: number;
  pageId: string;
  layerName: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  fontFamily: string;
  fontSizePt?: number;
  bold?: boolean;
  textColor?: string;
  fillColor?: string;
  fillOpacity?: number;
  strokeColor?: string;
  strokeWidthPt?: number;
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  borderRadiusMm?: number;
  align?: TextAlign;
  verticalAlign?: 'top' | 'middle' | 'bottom';
  paddingMm?: number;
  lineHeight?: number;
  zIndex?: number;
  wrapMode?: 'behind' | 'in-front';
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
    wrapMode: opts.wrapMode ?? 'in-front',
    anchorType: 'page',
    fillColor: opts.fillColor ?? 'transparent',
    fillOpacity: opts.fillOpacity,
    strokeColor: opts.strokeColor ?? 'transparent',
    strokeWidthPt: opts.strokeWidthPt ?? 0,
    strokeStyle: opts.strokeStyle,
    borderRadiusMm: opts.borderRadiusMm ?? 2,
    textData: {
      runs: [
        {
          text: '',
          fontFamily: opts.fontFamily,
          fontSizePt: opts.fontSizePt ?? 10.5,
          bold: opts.bold,
          color: opts.textColor ?? '#1E293B',
        },
      ],
      align: opts.align ?? 'left',
      verticalAlign: opts.verticalAlign ?? 'top',
      paddingMm: opts.paddingMm ?? 2.5,
      lineHeight: opts.lineHeight ?? 1.4,
    },
  };
}

function geoShape(opts: {
  pageIndex: number;
  pageId: string;
  layerName: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  shapeKind?: ShapeKind;
  fillColor: string;
  fillOpacity?: number;
  strokeColor?: string;
  strokeWidthPt?: number;
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  borderRadiusMm?: number;
  wrapMode?: 'behind' | 'in-front';
  zIndex?: number;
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
    fillOpacity: opts.fillOpacity,
    strokeColor: opts.strokeColor ?? 'transparent',
    strokeWidthPt: opts.strokeWidthPt ?? 0,
    strokeStyle: opts.strokeStyle,
    borderRadiusMm: opts.borderRadiusMm ?? 0,
    shapeData: {
      shapeKind: opts.shapeKind ?? ((opts.borderRadiusMm ?? 0) > 0 ? 'rounded-rect' : 'rectangle'),
    },
  };
}

function blankTable(opts: {
  pageIndex: number;
  pageId: string;
  layerName: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  cols: number;
  rowCount: number;
  headerBgColor: string;
  altRowBgColor: string;
  borderColor: string;
  preset?: TablePreset;
  zIndex?: number;
}): CanvasElement {
  const rows: TableCell[][] = [];
  for (let r = 0; r < opts.rowCount; r++) {
    const isHeader = r === 0;
    const rowCells: TableCell[] = [];
    for (let c = 0; c < opts.cols; c++) {
      rowCells.push({
        id: createId('c'),
        runs: [{ text: '' }],
        bold: isHeader,
        bgColor: isHeader ? opts.headerBgColor : r % 2 === 1 ? '#FFFFFF' : opts.altRowBgColor,
      });
    }
    rows.push(rowCells);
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
    zIndex: opts.zIndex ?? 3,
    opacity: 1,
    locked: false,
    visible: true,
    wrapMode: 'in-front',
    anchorType: 'page',
    fillColor: '#FFFFFF',
    strokeColor: opts.borderColor,
    strokeWidthPt: 0.75,
    borderRadiusMm: 2,
    tableData: {
      rows,
      preset: opts.preset ?? 'pedagogical',
      headerRows: 1,
      repeatHeader: false,
      keepTogether: true,
      borderColor: opts.borderColor,
      cellPaddingMm: 1.6,
    },
  };
}

export interface TextbookModelSpec {
  number: number;
  id: string;
  name: string;
  themeId: string;
  pageCount: 1 | 2;
  pageBgColor?: string;
  palette: {
    accent: string;
    soft: string;
    highlight: string;
    border: string;
  };
  description: string;
}

export const TEXTBOOK_MODEL_SPECS: TextbookModelSpec[] = [
  {
    number: 1,
    id: 'textbook-model-1',
    name: 'Modèle 1',
    themeId: 'naturel',
    pageCount: 2,
    palette: { accent: '#96B58F', soft: '#E9F0E3', highlight: '#D8E5CF', border: '#A7C19F' },
    description: 'Double page sauge : colonne repères à gauche, grand cadre schéma pointillé et synthèse.',
  },
  {
    number: 2,
    id: 'textbook-model-2',
    name: 'Modèle 2',
    themeId: 'pedagogique',
    pageCount: 1,
    palette: { accent: '#145EA8', soft: '#FCEEEE', highlight: '#FEF3C7', border: '#B91C1C' },
    description: 'Fiche méthode & exercices gradués : cadre rouge, bandeau bleu, encadré astuce et 3 paliers.',
  },
  {
    number: 3,
    id: 'textbook-model-3',
    name: 'Modèle 3',
    themeId: 'scientifique',
    pageCount: 2,
    palette: { accent: '#1FA8CC', soft: '#CBEBF4', highlight: '#E67E22', border: '#1FA8CC' },
    description: 'Double page cyan & orange : deux cadres visuels, grand cadre schéma et encadré mémo.',
  },
  {
    number: 4,
    id: 'textbook-model-4',
    name: 'Modèle 4',
    themeId: 'academique',
    pageCount: 1,
    pageBgColor: '#F7F0E2',
    palette: { accent: '#7A5C43', soft: '#EFE5D4', highlight: '#E8D8BE', border: '#A58B6F' },
    description: 'Page parchemin structurée : bandeau brun, colonne texte + grand cadre et 3 blocs superposés.',
  },
  {
    number: 5,
    id: 'textbook-model-5',
    name: 'Modèle 5',
    themeId: 'naturel',
    pageCount: 2,
    palette: { accent: '#6FA05B', soft: '#CEDFC4', highlight: '#DDE8D6', border: '#8EB880' },
    description: 'Double page verte en bandeaux empilés : 3 barres horizontales à gauche et schéma à droite.',
  },
  {
    number: 6,
    id: 'textbook-model-6',
    name: 'Modèle 6',
    themeId: 'naturel',
    pageCount: 2,
    palette: { accent: '#8EB082', soft: '#E8EFE4', highlight: '#D5E3CC', border: '#A7C19F' },
    description: 'Double page éditoriale sauge : colonne latérale à 3 cartes et page droite ouverte.',
  },
  {
    number: 7,
    id: 'textbook-model-7',
    name: 'Modèle 7',
    themeId: 'naturel',
    pageCount: 2,
    palette: { accent: '#A4BF94', soft: '#E6EFE0', highlight: '#D5E3CC', border: '#4E6B48' },
    description: 'Double page à grille circulaire (3 + 2 cercles), blocs compacts et 3 mini-cadres alignés.',
  },
  {
    number: 8,
    id: 'textbook-model-8',
    name: 'Modèle 8',
    themeId: 'naturel',
    pageCount: 2,
    palette: { accent: '#97B489', soft: '#CFE0C5', highlight: '#D5E3CC', border: '#88AF76' },
    description: 'Double page comparative : 3 bandeaux empilés à gauche et 3 colonnes parallèles à droite.',
  },
  {
    number: 9,
    id: 'textbook-model-9',
    name: 'Modèle 9',
    themeId: 'naturel',
    pageCount: 2,
    palette: { accent: '#96B58F', soft: '#E9F0E3', highlight: '#D5E3CC', border: '#96B58F' },
    description: 'Double page avec grand tableau vierge (4 colonnes × 7 lignes), synthèse et exercices.',
  },
  {
    number: 10,
    id: 'textbook-model-10',
    name: 'Modèle 10',
    themeId: 'corporate',
    pageCount: 2,
    palette: { accent: '#1E3A5F', soft: '#E2ECF7', highlight: '#D97706', border: '#1E3A5F' },
    description: 'Double page modulaire marine & ambre : grille 2×2, tableau 3×5 et triptyque comparatif.',
  },
];

export function buildTextbookPageElements(
  modelNumber: number,
  startPageIndex: number,
  firstPageId: string,
  overrideThemeId?: string
): CanvasElement[] {
  const spec = TEXTBOOK_MODEL_SPECS.find((m) => m.number === modelNumber) ?? TEXTBOOK_MODEL_SPECS[0];
  const theme = getThemeById(overrideThemeId || spec.themeId);
  const hf = theme.headingFont;
  const bf = theme.bodyFont;

  const p0 = startPageIndex;
  const id0 = firstPageId;
  const p1 = startPageIndex + 1;
  const id1 = `page-${startPageIndex + 2}`;

  switch (modelNumber) {
    // -----------------------------------------------------------------------
    // Modèle 1 (image_6d402275.png) — Double page sauge : colonne latérale + schéma
    // -----------------------------------------------------------------------
    case 1: {
      const dark = '#1F3A26';
      const pill = '#96B58F';
      const card = '#DDE8D6';
      const panel = '#EDF2E9';
      const sageBar = '#D8E5CF';
      return [
        // Page 1
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille en-tête',
          xMm: 16, yMm: 13, widthMm: 54, heightMm: 10, borderRadiusMm: 5,
          fillColor: pill, fontFamily: hf, fontSizePt: 9, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Grand titre',
          xMm: 16, yMm: 27, widthMm: 178, heightMm: 18,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 22, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Puce objectifs',
          xMm: 16, yMm: 49, widthMm: 6.5, heightMm: 6.5, shapeKind: 'circle', fillColor: pill,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre objectifs',
          xMm: 25, yMm: 48.5, widthMm: 169, heightMm: 7.5,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 11, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone objectifs',
          xMm: 18, yMm: 58, widthMm: 176, heightMm: 35,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10.5, textColor: '#1E293B', paddingMm: 1,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Séparateur horizontal',
          xMm: 16, yMm: 98, widthMm: 178, heightMm: 0.6, fillColor: '#DFE6DA',
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Fond colonne gauche',
          xMm: 14, yMm: 106, widthMm: 54, heightMm: 175, borderRadiusMm: 4,
          fillColor: panel, strokeColor: '#D6E2CF', strokeWidthPt: 0.6, wrapMode: 'behind', zIndex: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'En-tête colonne gauche',
          xMm: 18, yMm: 110, widthMm: 46, heightMm: 10,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 10.5, bold: true, textColor: dark, paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Carte gauche 1',
          xMm: 18, yMm: 123, widthMm: 46, heightMm: 45, borderRadiusMm: 3,
          fillColor: card, fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 2.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Carte gauche 2',
          xMm: 18, yMm: 172, widthMm: 46, heightMm: 46, borderRadiusMm: 3,
          fillColor: card, fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 2.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Carte gauche 3',
          xMm: 18, yMm: 222, widthMm: 46, heightMm: 53, borderRadiusMm: 3,
          fillColor: card, fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 2.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre colonne droite',
          xMm: 74, yMm: 106, widthMm: 122, heightMm: 11,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 12, bold: true, textColor: dark, paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone de cours principale',
          xMm: 74, yMm: 119, widthMm: 122, heightMm: 162,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),

        // Page 2
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Icône en-tête p.2',
          xMm: 16, yMm: 13, widthMm: 8, heightMm: 10, borderRadiusMm: 1.5,
          fillColor: card, strokeColor: '#5A7D56', strokeWidthPt: 0.75,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Titre section p.2',
          xMm: 27, yMm: 13, widthMm: 167, heightMm: 10,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 13, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Sous-titre schéma p.2',
          xMm: 27, yMm: 24, widthMm: 167, heightMm: 8,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Cadre schéma',
          xMm: 16, yMm: 36, widthMm: 178, heightMm: 112, borderRadiusMm: 3,
          fillColor: '#F9FBF8', strokeColor: '#A7C19F', strokeWidthPt: 1, strokeStyle: 'dashed',
          fontFamily: bf, fontSizePt: 10, textColor: dark, paddingMm: 4,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Bandeau synthèse',
          xMm: 16, yMm: 154, widthMm: 178, heightMm: 24, borderRadiusMm: 3,
          fillColor: sageBar, fontFamily: bf, fontSizePt: 10.5, bold: true, textColor: dark,
          verticalAlign: 'middle', paddingMm: 3.5,
        }),
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Puce exercices',
          xMm: 16, yMm: 185, widthMm: 6.5, heightMm: 6.5, borderRadiusMm: 1, fillColor: card,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Titre exercices',
          xMm: 25, yMm: 184, widthMm: 169, heightMm: 8.5,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 12, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone exercices',
          xMm: 16, yMm: 194, widthMm: 178, heightMm: 58,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Encadré bas droite',
          xMm: 106, yMm: 256, widthMm: 88, heightMm: 28, borderRadiusMm: 2.5,
          fillColor: sageBar, strokeColor: pill, strokeWidthPt: 0.75,
          fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 3,
        }),
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Pastille encadré bas droite',
          xMm: 185, yMm: 259, widthMm: 6, heightMm: 6, shapeKind: 'circle', fillColor: '#C2D6B6', zIndex: 4,
        }),
      ];
    }

    // -----------------------------------------------------------------------
    // Modèle 2 (image_3f91db18.png) — 1 page : bleu cobalt / rouge / jaune
    // -----------------------------------------------------------------------
    case 2: {
      const blue = '#145EA8';
      const red = '#B91C1C';
      const deepRed = '#991B1B';
      return [
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bandeau supérieur centré',
          xMm: 40, yMm: 10, widthMm: 130, heightMm: 9, borderRadiusMm: 4.5,
          fillColor: blue, fontFamily: hf, fontSizePt: 9.5, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Repère haut droite',
          xMm: 174, yMm: 19, widthMm: 22, heightMm: 6,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 8.5, textColor: '#64748B', align: 'right', paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Surtitre rouge',
          xMm: 16, yMm: 25, widthMm: 178, heightMm: 9,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 13, bold: true, textColor: red, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Grand titre bleu',
          xMm: 16, yMm: 35, widthMm: 178, heightMm: 15,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 21, bold: true, textColor: blue, paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Ligne rouge',
          xMm: 16, yMm: 52, widthMm: 178, heightMm: 0.8, fillColor: red,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Cadre définition rouge',
          xMm: 16, yMm: 57, widthMm: 178, heightMm: 34, borderRadiusMm: 1.5,
          fillColor: '#FCEEEE', strokeColor: red, strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre méthode',
          xMm: 16, yMm: 95, widthMm: 178, heightMm: 9,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 12, bold: true, textColor: blue, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bandeau bleu encadré',
          xMm: 16, yMm: 105, widthMm: 178, heightMm: 11, borderRadiusMm: 1,
          fillColor: '#DCE7F5', strokeColor: blue, strokeWidthPt: 0.75,
          fontFamily: hf, fontSizePt: 12, bold: true, textColor: blue, verticalAlign: 'middle', paddingMm: 2.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone étapes résolues',
          xMm: 16, yMm: 119, widthMm: 178, heightMm: 43,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10.5, textColor: '#1E293B', paddingMm: 1.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Encadré astuce jaune',
          xMm: 16, yMm: 165, widthMm: 178, heightMm: 16, borderRadiusMm: 1,
          fillColor: '#FEF3C7', strokeColor: '#B49A5A', strokeWidthPt: 0.75,
          fontFamily: bf, fontSizePt: 9.5, textColor: '#1E293B', verticalAlign: 'middle', paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre exercices gradués',
          xMm: 16, yMm: 185, widthMm: 178, heightMm: 12,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 12.5, bold: true, textColor: red, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille niveau 1',
          xMm: 24, yMm: 199, widthMm: 34, heightMm: 7, borderRadiusMm: 3.5,
          fillColor: blue, fontFamily: hf, fontSizePt: 9, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone niveau 1',
          xMm: 24, yMm: 208, widthMm: 170, heightMm: 15,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille niveau 2',
          xMm: 24, yMm: 225, widthMm: 38, heightMm: 7, borderRadiusMm: 3.5,
          fillColor: red, fontFamily: hf, fontSizePt: 9, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone niveau 2',
          xMm: 24, yMm: 234, widthMm: 170, heightMm: 15,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille niveau 3',
          xMm: 24, yMm: 251, widthMm: 42, heightMm: 7, borderRadiusMm: 3.5,
          fillColor: deepRed, fontFamily: hf, fontSizePt: 9, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone niveau 3',
          xMm: 24, yMm: 260, widthMm: 170, heightMm: 20,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bandeau bas plein',
          xMm: 0, yMm: 284, widthMm: 210, heightMm: 13, borderRadiusMm: 0,
          fillColor: blue, fontFamily: bf, fontSizePt: 8.5, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 2,
        }),
      ];
    }

    // -----------------------------------------------------------------------
    // Modèle 3 (image_d665c923.png) — Double page cyan & orange
    // -----------------------------------------------------------------------
    case 3: {
      const cyan = '#1FA8CC';
      const orange = '#E67E22';
      const softCyan = '#CBEBF4';
      const peach = '#FCDFB8';
      const ink = '#0F4C5C';
      return [
        // Page 1
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Coin cyan haut gauche',
          xMm: 0, yMm: 0, widthMm: 22, heightMm: 24, borderRadiusMm: 5, fillColor: softCyan, wrapMode: 'behind', zIndex: 1,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Coin cyan haut droite',
          xMm: 186, yMm: 0, widthMm: 24, heightMm: 22, borderRadiusMm: 5, fillColor: cyan, wrapMode: 'behind', zIndex: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Grand bandeau cyan',
          xMm: 16, yMm: 11, widthMm: 178, heightMm: 40, borderRadiusMm: 6,
          fillColor: cyan, fontFamily: hf, fontSizePt: 17, bold: true, textColor: '#0A2540',
          verticalAlign: 'middle', paddingMm: 5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille orange haute',
          xMm: 22, yMm: 14, widthMm: 54, heightMm: 7.5, borderRadiusMm: 3.75,
          fillColor: orange, fontFamily: hf, fontSizePt: 8.5, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1, zIndex: 3,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille orange basse',
          xMm: 20, yMm: 48, widthMm: 108, heightMm: 8, borderRadiusMm: 4,
          fillColor: orange, fontFamily: hf, fontSizePt: 8.5, bold: true, textColor: '#FFFFFF',
          verticalAlign: 'middle', paddingMm: 2.5, zIndex: 3,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Rond icône cyan',
          xMm: 16, yMm: 63, widthMm: 10, heightMm: 10, shapeKind: 'circle', fillColor: cyan,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone objectif',
          xMm: 29, yMm: 62, widthMm: 165, heightMm: 19,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Rond icône orange',
          xMm: 16, yMm: 85, widthMm: 10, heightMm: 10, shapeKind: 'circle', fillColor: orange,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone matériel',
          xMm: 29, yMm: 84, widthMm: 165, heightMm: 31,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone protocole',
          xMm: 29, yMm: 118, widthMm: 165, heightMm: 48,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Cadre document A',
          xMm: 18, yMm: 171, widthMm: 84, heightMm: 52, borderRadiusMm: 3,
          fillColor: '#F3FAFC', strokeColor: cyan, strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 9.5, textColor: ink, paddingMm: 2.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Légende A',
          xMm: 18, yMm: 225, widthMm: 84, heightMm: 12,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 8.5, textColor: '#334155', align: 'center', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Cadre document B',
          xMm: 108, yMm: 171, widthMm: 84, heightMm: 52, borderRadiusMm: 3,
          fillColor: '#F3FAFC', strokeColor: cyan, strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 9.5, textColor: ink, paddingMm: 2.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Légende B',
          xMm: 108, yMm: 225, widthMm: 84, heightMm: 12,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 8.5, textColor: '#334155', align: 'center', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bloc questions bas p.1',
          xMm: 18, yMm: 241, widthMm: 174, heightMm: 40, borderRadiusMm: 4,
          fillColor: softCyan, strokeColor: cyan, strokeWidthPt: 0.85,
          fontFamily: bf, fontSizePt: 10, textColor: ink, paddingMm: 3,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Coin bas gauche orange',
          xMm: 0, yMm: 286, widthMm: 22, heightMm: 11, borderRadiusMm: 2, fillColor: orange,
        }),

        // Page 2
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Coin haut droite cyan p.2',
          xMm: 152, yMm: 0, widthMm: 58, heightMm: 18, borderRadiusMm: 4, fillColor: softCyan, wrapMode: 'behind', zIndex: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Bandeau orange p.2',
          xMm: 16, yMm: 11, widthMm: 158, heightMm: 15, borderRadiusMm: 4,
          fillColor: orange, fontFamily: hf, fontSizePt: 12.5, bold: true, textColor: '#FFFFFF',
          verticalAlign: 'middle', paddingMm: 4, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Grand cadre schéma cyan',
          xMm: 16, yMm: 36, widthMm: 178, heightMm: 116, borderRadiusMm: 5,
          fillColor: '#FFFFFF', strokeColor: cyan, strokeWidthPt: 1.4,
          fontFamily: bf, fontSizePt: 10.5, textColor: ink, paddingMm: 4,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Pastille orange p.2',
          xMm: 16, yMm: 160, widthMm: 48, heightMm: 9, borderRadiusMm: 4.5,
          fillColor: orange, fontFamily: hf, fontSizePt: 10, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1, zIndex: 3,
        }),
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Barre verticale cyan',
          xMm: 16, yMm: 171, widthMm: 4, heightMm: 62, borderRadiusMm: 1.5, fillColor: cyan, zIndex: 3,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Carte synthèse pêche',
          xMm: 20, yMm: 171, widthMm: 174, heightMm: 62, borderRadiusMm: 3,
          fillColor: peach, fontFamily: bf, fontSizePt: 10.5, textColor: '#1E293B', paddingMm: 4, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Carte bas cyan',
          xMm: 16, yMm: 242, widthMm: 178, heightMm: 40, borderRadiusMm: 4,
          fillColor: softCyan, strokeColor: cyan, strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 10, textColor: ink, paddingMm: 3.5,
        }),
      ];
    }

    // -----------------------------------------------------------------------
    // Modèle 4 (image_af3097af.png) — 1 page parchemin & brun classique
    // -----------------------------------------------------------------------
    case 4: {
      const brown = '#5C4028';
      const topBand = '#7A5C43';
      const card = '#EFE5D4';
      const frame = '#A58B6F';
      return [
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Bandeau supérieur brun',
          xMm: 0, yMm: 0, widthMm: 210, heightMm: 27, fillColor: topBand, wrapMode: 'behind', zIndex: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Cartouche titre parchemin',
          xMm: 12, yMm: 6, widthMm: 186, heightMm: 15, borderRadiusMm: 1.5,
          fillColor: card, strokeColor: brown, strokeWidthPt: 0.9,
          fontFamily: hf, fontSizePt: 16, bold: true, textColor: brown,
          align: 'center', verticalAlign: 'middle', paddingMm: 2, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Étiquette droite',
          xMm: 126, yMm: 30, widthMm: 72, heightMm: 7.5, borderRadiusMm: 3.75,
          fillColor: '#E8D8BE', strokeColor: '#8C6D4F', strokeWidthPt: 0.75,
          fontFamily: bf, fontSizePt: 8.5, bold: true, textColor: brown,
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Cadre extérieur page',
          xMm: 10, yMm: 40, widthMm: 190, heightMm: 243, borderRadiusMm: 2,
          fillColor: 'transparent', strokeColor: frame, strokeWidthPt: 0.9, wrapMode: 'behind', zIndex: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre principal',
          xMm: 16, yMm: 44, widthMm: 144, heightMm: 12,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 16, bold: true, textColor: brown, paddingMm: 0.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Folio droite',
          xMm: 164, yMm: 45, widthMm: 30, heightMm: 10,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9.5, textColor: brown, align: 'right', paddingMm: 0.5, zIndex: 2,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Filet séparateur',
          xMm: 16, yMm: 58, widthMm: 178, heightMm: 0.5, fillColor: '#C2AD93',
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Colonne texte gauche',
          xMm: 16, yMm: 62, widthMm: 82, heightMm: 98,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#2E2116', paddingMm: 1.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Grand cadre droite',
          xMm: 104, yMm: 63, widthMm: 90, heightMm: 96, borderRadiusMm: 4,
          fillColor: '#EDE2CE', strokeColor: '#6E533A', strokeWidthPt: 1.1,
          fontFamily: bf, fontSizePt: 9.5, textColor: brown, paddingMm: 3, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bloc parchemin 1',
          xMm: 16, yMm: 165, widthMm: 178, heightMm: 43, borderRadiusMm: 2,
          fillColor: card, strokeColor: frame, strokeWidthPt: 0.75,
          fontFamily: bf, fontSizePt: 10, textColor: '#2E2116', paddingMm: 3, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bloc parchemin 2',
          xMm: 16, yMm: 212, widthMm: 178, heightMm: 40, borderRadiusMm: 2,
          fillColor: card, strokeColor: frame, strokeWidthPt: 0.75,
          fontFamily: bf, fontSizePt: 10, textColor: '#2E2116', paddingMm: 3, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bloc parchemin 3',
          xMm: 16, yMm: 256, widthMm: 178, heightMm: 23, borderRadiusMm: 2,
          fillColor: card, strokeColor: frame, strokeWidthPt: 0.75,
          fontFamily: bf, fontSizePt: 10, textColor: '#2E2116', paddingMm: 3, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pied de page parchemin',
          xMm: 16, yMm: 285, widthMm: 178, heightMm: 7,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 8.5, textColor: brown, align: 'center', paddingMm: 0.5,
        }),
      ];
    }

    // -----------------------------------------------------------------------
    // Modèle 5 (image_a5d565e3.png) — Double page verte : 3 barres empilées + schéma
    // -----------------------------------------------------------------------
    case 5: {
      const dark = '#1A4D2E';
      const pill = '#88AF76';
      const bar = '#CEDFC4';
      const box = '#DDE8D6';
      return [
        // Page 1
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille en-tête',
          xMm: 16, yMm: 13, widthMm: 54, heightMm: 10, borderRadiusMm: 5,
          fillColor: pill, fontFamily: hf, fontSizePt: 9, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Grand titre',
          xMm: 16, yMm: 27, widthMm: 178, heightMm: 17,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 21, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Puce objectifs',
          xMm: 16, yMm: 48, widthMm: 6.5, heightMm: 6.5, shapeKind: 'circle', fillColor: '#6FA05B',
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone objectifs',
          xMm: 25, yMm: 47, widthMm: 169, heightMm: 42,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10.5, textColor: '#1E293B', paddingMm: 1,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Icône rubrique 1',
          xMm: 16, yMm: 93, widthMm: 9, heightMm: 10, borderRadiusMm: 1.5,
          fillColor: '#B5D1A4', strokeColor: dark, strokeWidthPt: 0.75,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre rubrique 1',
          xMm: 28, yMm: 94, widthMm: 166, heightMm: 9,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 12, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Barre horizontale 1',
          xMm: 16, yMm: 107, widthMm: 178, heightMm: 26, borderRadiusMm: 3,
          fillColor: bar, fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Barre horizontale 2',
          xMm: 16, yMm: 136, widthMm: 178, heightMm: 24, borderRadiusMm: 3,
          fillColor: bar, fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Barre horizontale 3',
          xMm: 16, yMm: 163, widthMm: 178, heightMm: 24, borderRadiusMm: 3,
          fillColor: bar, fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 3,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Icône rubrique 2',
          xMm: 16, yMm: 193, widthMm: 9, heightMm: 10, borderRadiusMm: 1.5,
          fillColor: '#B5D1A4', strokeColor: dark, strokeWidthPt: 0.75,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre rubrique 2',
          xMm: 28, yMm: 194, widthMm: 166, heightMm: 9,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 12, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone texte de cours',
          xMm: 16, yMm: 206, widthMm: 178, heightMm: 76,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),

        // Page 2
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Badge carré p.2',
          xMm: 16, yMm: 12, widthMm: 12, heightMm: 14, borderRadiusMm: 2,
          fillColor: '#6FA05B', strokeColor: dark, strokeWidthPt: 0.75,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Titre section p.2',
          xMm: 32, yMm: 12, widthMm: 162, heightMm: 15,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 14, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Cadre schéma p.2',
          xMm: 16, yMm: 32, widthMm: 178, heightMm: 112, borderRadiusMm: 3,
          fillColor: '#F9FBF8', strokeColor: '#8EB880', strokeWidthPt: 1, strokeStyle: 'dashed',
          fontFamily: bf, fontSizePt: 10, textColor: dark, paddingMm: 4,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Bandeau synthèse p.2',
          xMm: 16, yMm: 150, widthMm: 178, heightMm: 28, borderRadiusMm: 3,
          fillColor: bar, fontFamily: bf, fontSizePt: 10, bold: true, textColor: dark, paddingMm: 3.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Titre exercices p.2',
          xMm: 16, yMm: 184, widthMm: 178, heightMm: 10,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 12, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone exercices p.2',
          xMm: 16, yMm: 196, widthMm: 178, heightMm: 54,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Encadré pleine largeur bas',
          xMm: 16, yMm: 254, widthMm: 178, heightMm: 28, borderRadiusMm: 3,
          fillColor: box, strokeColor: '#6FA05B', strokeWidthPt: 0.8,
          fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 3.5,
        }),
      ];
    }

    // -----------------------------------------------------------------------
    // Modèle 6 (image_53a8de0f.png) — Double page sauge : colonne latérale + encadré compact
    // -----------------------------------------------------------------------
    case 6: {
      const dark = '#1F3A26';
      const pill = '#8EB082';
      const panel = '#E8EFE4';
      const card = '#D5E3CC';
      return [
        // Page 1
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille en-tête',
          xMm: 16, yMm: 13, widthMm: 54, heightMm: 10, borderRadiusMm: 5,
          fillColor: pill, fontFamily: hf, fontSizePt: 9, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Grand titre',
          xMm: 16, yMm: 27, widthMm: 178, heightMm: 17,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 21, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Puce objectifs',
          xMm: 16, yMm: 49, widthMm: 6.5, heightMm: 6.5, shapeKind: 'circle', fillColor: pill,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone objectifs',
          xMm: 25, yMm: 48, widthMm: 169, heightMm: 44,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10.5, textColor: '#1E293B', paddingMm: 1,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Séparateur',
          xMm: 16, yMm: 97, widthMm: 178, heightMm: 0.5, fillColor: '#DDE5D8',
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Fond colonne gauche',
          xMm: 14, yMm: 105, widthMm: 54, heightMm: 177, borderRadiusMm: 4,
          fillColor: panel, wrapMode: 'behind', zIndex: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'En-tête colonne gauche',
          xMm: 18, yMm: 109, widthMm: 46, heightMm: 10,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 10.5, bold: true, textColor: dark, paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bloc gauche 1',
          xMm: 18, yMm: 122, widthMm: 46, heightMm: 48, borderRadiusMm: 2.5,
          fillColor: card, fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 2.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bloc gauche 2',
          xMm: 18, yMm: 174, widthMm: 46, heightMm: 48, borderRadiusMm: 2.5,
          fillColor: card, fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 2.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bloc gauche 3',
          xMm: 18, yMm: 226, widthMm: 46, heightMm: 50, borderRadiusMm: 2.5,
          fillColor: card, fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 2.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre colonne droite',
          xMm: 74, yMm: 105, widthMm: 122, heightMm: 11,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 12, bold: true, textColor: dark, paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone de cours droite',
          xMm: 74, yMm: 118, widthMm: 122, heightMm: 164,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),

        // Page 2
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Icône en-tête p.2',
          xMm: 16, yMm: 13, widthMm: 8, heightMm: 9, borderRadiusMm: 1.5, fillColor: card,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Titre section p.2',
          xMm: 27, yMm: 12, widthMm: 167, heightMm: 12,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 13, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Cadre schéma p.2',
          xMm: 16, yMm: 28, widthMm: 178, heightMm: 118, borderRadiusMm: 3,
          fillColor: '#F9FBF8', strokeColor: '#A7C19F', strokeWidthPt: 1, strokeStyle: 'dashed',
          fontFamily: bf, fontSizePt: 10, textColor: dark, paddingMm: 4,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Bandeau synthèse p.2',
          xMm: 16, yMm: 152, widthMm: 178, heightMm: 24, borderRadiusMm: 3,
          fillColor: card, fontFamily: bf, fontSizePt: 10.5, bold: true, textColor: dark, paddingMm: 3.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone exercices p.2',
          xMm: 16, yMm: 182, widthMm: 178, heightMm: 68,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Encadré compact bas droite',
          xMm: 114, yMm: 255, widthMm: 80, heightMm: 28, borderRadiusMm: 2.5,
          fillColor: card, strokeColor: pill, strokeWidthPt: 0.75,
          fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 3,
        }),
      ];
    }

    // -----------------------------------------------------------------------
    // Modèle 7 (image_52b142da.png) — Double page grille circulaire (3+2 cercles)
    // -----------------------------------------------------------------------
    case 7: {
      const dark = '#1F3A26';
      const pill = '#A4BF94';
      const circleFill = '#C8DCC0';
      const circleStroke = '#4E6B48';
      const card = '#E6EFE0';
      const sageBar = '#D5E3CC';
      return [
        // Page 1
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille en-tête',
          xMm: 16, yMm: 13, widthMm: 54, heightMm: 10, borderRadiusMm: 5,
          fillColor: pill, fontFamily: hf, fontSizePt: 9, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Grand titre',
          xMm: 16, yMm: 27, widthMm: 178, heightMm: 17,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 21, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Puce objectifs',
          xMm: 16, yMm: 48, widthMm: 6.5, heightMm: 6.5, shapeKind: 'circle', fillColor: pill,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone objectifs',
          xMm: 25, yMm: 47, widthMm: 169, heightMm: 35,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10.5, textColor: '#1E293B', paddingMm: 1,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Séparateur',
          xMm: 16, yMm: 86, widthMm: 178, heightMm: 0.5, fillColor: '#DDE5D8',
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone texte de cours',
          xMm: 16, yMm: 92, widthMm: 178, heightMm: 110,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Fond carte basse',
          xMm: 14, yMm: 208, widthMm: 182, heightMm: 75, borderRadiusMm: 4,
          fillColor: card, wrapMode: 'behind', zIndex: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Badge carte basse',
          xMm: 20, yMm: 214, widthMm: 52, heightMm: 8, borderRadiusMm: 2,
          fillColor: circleFill, fontFamily: hf, fontSizePt: 10, bold: true, textColor: dark,
          verticalAlign: 'middle', paddingMm: 2, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Contenu carte basse',
          xMm: 20, yMm: 225, widthMm: 170, heightMm: 52,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 1.5, zIndex: 2,
        }),

        // Page 2
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Icône en-tête p.2',
          xMm: 16, yMm: 13, widthMm: 8, heightMm: 9, borderRadiusMm: 1.5, fillColor: sageBar,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Titre section p.2',
          xMm: 27, yMm: 12, widthMm: 167, heightMm: 18,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 13, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        // Grille 3 cercles ligne 1
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Cercle 1',
          xMm: 24, yMm: 35, widthMm: 34, heightMm: 34, shapeKind: 'circle',
          fillColor: circleFill, strokeColor: circleStroke, strokeWidthPt: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone sous cercle 1',
          xMm: 18, yMm: 71, widthMm: 46, heightMm: 16,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9, textColor: dark, align: 'center', paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Cercle 2',
          xMm: 86, yMm: 35, widthMm: 34, heightMm: 34, shapeKind: 'circle',
          fillColor: circleFill, strokeColor: circleStroke, strokeWidthPt: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone sous cercle 2',
          xMm: 80, yMm: 71, widthMm: 46, heightMm: 16,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9, textColor: dark, align: 'center', paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Cercle 3',
          xMm: 148, yMm: 35, widthMm: 34, heightMm: 34, shapeKind: 'circle',
          fillColor: circleFill, strokeColor: circleStroke, strokeWidthPt: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone sous cercle 3',
          xMm: 142, yMm: 71, widthMm: 46, heightMm: 16,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9, textColor: dark, align: 'center', paddingMm: 0.5,
        }),
        // Grille 2 cercles + cadre carré ligne 2
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Cercle 4',
          xMm: 36, yMm: 93, widthMm: 34, heightMm: 34, shapeKind: 'circle',
          fillColor: circleFill, strokeColor: circleStroke, strokeWidthPt: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone sous cercle 4',
          xMm: 30, yMm: 129, widthMm: 46, heightMm: 15,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9, textColor: dark, align: 'center', paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Cercle 5',
          xMm: 100, yMm: 93, widthMm: 34, heightMm: 34, shapeKind: 'circle',
          fillColor: circleFill, strokeColor: circleStroke, strokeWidthPt: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone sous cercle 5',
          xMm: 94, yMm: 129, widthMm: 46, heightMm: 15,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9, textColor: dark, align: 'center', paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Petit cadre repère',
          xMm: 156, yMm: 99, widthMm: 26, heightMm: 22, borderRadiusMm: 2,
          fillColor: card, strokeColor: circleStroke, strokeWidthPt: 1,
          fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 1.5,
        }),
        // Bandeau bilan
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Bandeau bilan p.2',
          xMm: 16, yMm: 149, widthMm: 178, heightMm: 33, borderRadiusMm: 3,
          fillColor: sageBar, fontFamily: bf, fontSizePt: 10, textColor: dark, paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Titre exercices p.2',
          xMm: 16, yMm: 187, widthMm: 178, heightMm: 10,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 12, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Mini-cadre A',
          xMm: 34, yMm: 201, widthMm: 24, heightMm: 14, borderRadiusMm: 1.5,
          fillColor: card, strokeColor: circleStroke, strokeWidthPt: 0.85,
          fontFamily: bf, fontSizePt: 8.5, textColor: dark, paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Mini-cadre B',
          xMm: 88, yMm: 201, widthMm: 24, heightMm: 14, borderRadiusMm: 1.5,
          fillColor: card, strokeColor: circleStroke, strokeWidthPt: 0.85,
          fontFamily: bf, fontSizePt: 8.5, textColor: dark, paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Mini-cadre C',
          xMm: 144, yMm: 201, widthMm: 24, heightMm: 14, borderRadiusMm: 1.5,
          fillColor: card, strokeColor: circleStroke, strokeWidthPt: 0.85,
          fontFamily: bf, fontSizePt: 8.5, textColor: dark, paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone questions p.2',
          xMm: 16, yMm: 218, widthMm: 178, heightMm: 34,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9.5, textColor: '#1E293B', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Encadré compact bas droite',
          xMm: 116, yMm: 256, widthMm: 78, heightMm: 27, borderRadiusMm: 2.5,
          fillColor: sageBar, strokeColor: pill, strokeWidthPt: 0.75,
          fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 3,
        }),
      ];
    }

    // -----------------------------------------------------------------------
    // Modèle 8 (image_8aaafbdb.png) — Double page 3 colonnes comparatives
    // -----------------------------------------------------------------------
    case 8: {
      const dark = '#1F3A26';
      const pill = '#97B489';
      const bar = '#CFE0C5';
      const sageBar = '#D5E3CC';
      return [
        // Page 1
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille en-tête',
          xMm: 16, yMm: 13, widthMm: 54, heightMm: 10, borderRadiusMm: 5,
          fillColor: pill, fontFamily: hf, fontSizePt: 9, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Grand titre',
          xMm: 16, yMm: 27, widthMm: 178, heightMm: 17,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 21, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Puce objectifs',
          xMm: 16, yMm: 48, widthMm: 6.5, heightMm: 6.5, shapeKind: 'circle', fillColor: pill,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone objectifs',
          xMm: 25, yMm: 47, widthMm: 169, heightMm: 35,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10.5, textColor: '#1E293B', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille cours',
          xMm: 16, yMm: 88, widthMm: 52, heightMm: 8, borderRadiusMm: 2,
          fillColor: bar, fontFamily: hf, fontSizePt: 10, bold: true, textColor: dark,
          verticalAlign: 'middle', paddingMm: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone cours centrale',
          xMm: 16, yMm: 99, widthMm: 178, heightMm: 84,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre rubrique basse',
          xMm: 16, yMm: 188, widthMm: 74, heightMm: 9,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 11.5, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Barre basse 1',
          xMm: 16, yMm: 200, widthMm: 178, heightMm: 26, borderRadiusMm: 3,
          fillColor: bar, fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Barre basse 2',
          xMm: 16, yMm: 229, widthMm: 178, heightMm: 25, borderRadiusMm: 3,
          fillColor: bar, fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Barre basse 3',
          xMm: 16, yMm: 257, widthMm: 178, heightMm: 25, borderRadiusMm: 3,
          fillColor: bar, fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 3,
        }),

        // Page 2
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'En-tête p.2',
          xMm: 16, yMm: 12, widthMm: 178, heightMm: 18,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 14, bold: true, textColor: dark, align: 'center', paddingMm: 0.5,
        }),
        // 3 colonnes parallèles
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne 1 — En-tête',
          xMm: 16, yMm: 34, widthMm: 56, heightMm: 14,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 10, bold: true, textColor: dark, align: 'center', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne 1 — Cadre visuel',
          xMm: 18, yMm: 50, widthMm: 52, heightMm: 48, borderRadiusMm: 3,
          fillColor: '#F3F7F0', strokeColor: '#88AF76', strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 2,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne 1 — Description',
          xMm: 16, yMm: 101, widthMm: 56, heightMm: 38,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9.5, textColor: dark, align: 'center', paddingMm: 1.5,
        }),

        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne 2 — En-tête',
          xMm: 77, yMm: 34, widthMm: 56, heightMm: 14,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 10, bold: true, textColor: dark, align: 'center', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne 2 — Cadre visuel',
          xMm: 79, yMm: 50, widthMm: 52, heightMm: 48, borderRadiusMm: 3,
          fillColor: '#F3F7F0', strokeColor: '#88AF76', strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 2,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne 2 — Description',
          xMm: 77, yMm: 101, widthMm: 56, heightMm: 38,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9.5, textColor: dark, align: 'center', paddingMm: 1.5,
        }),

        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne 3 — En-tête',
          xMm: 138, yMm: 34, widthMm: 56, heightMm: 14,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 10, bold: true, textColor: dark, align: 'center', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne 3 — Cadre visuel',
          xMm: 140, yMm: 50, widthMm: 52, heightMm: 48, borderRadiusMm: 3,
          fillColor: '#F3F7F0', strokeColor: '#88AF76', strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 2,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne 3 — Description',
          xMm: 138, yMm: 101, widthMm: 56, heightMm: 38,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 9.5, textColor: dark, align: 'center', paddingMm: 1.5,
        }),

        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Bandeau synthèse p.2',
          xMm: 16, yMm: 145, widthMm: 178, heightMm: 35, borderRadiusMm: 3,
          fillColor: sageBar, fontFamily: bf, fontSizePt: 10, textColor: dark, paddingMm: 3.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone exercices p.2',
          xMm: 16, yMm: 185, widthMm: 178, heightMm: 62,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Encadré pleine largeur bas',
          xMm: 16, yMm: 252, widthMm: 178, heightMm: 30, borderRadiusMm: 2.5,
          fillColor: '#DDE8D6', strokeColor: '#88AF76', strokeWidthPt: 0.8,
          fontFamily: bf, fontSizePt: 9.5, textColor: dark, paddingMm: 3.5,
        }),
      ];
    }

    // -----------------------------------------------------------------------
    // Modèle 9 (image_cee739bb.png) — Double page sauge avec grand tableau 4×7 vierge
    // -----------------------------------------------------------------------
    case 9: {
      const dark = '#1F3A26';
      const pill = '#A4BF94';
      const panel = '#E8EFE4';
      const card = '#D5E3CC';
      const headerCell = '#96B58F';
      const altRow = '#EEF4EA';
      return [
        // Page 1
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille en-tête',
          xMm: 16, yMm: 13, widthMm: 54, heightMm: 10, borderRadiusMm: 5,
          fillColor: pill, fontFamily: hf, fontSizePt: 9, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Grand titre',
          xMm: 16, yMm: 27, widthMm: 178, heightMm: 17,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 21, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Puce objectifs',
          xMm: 16, yMm: 49, widthMm: 6.5, heightMm: 6.5, shapeKind: 'circle', fillColor: pill,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone objectifs',
          xMm: 25, yMm: 48, widthMm: 169, heightMm: 44,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10.5, textColor: '#1E293B', paddingMm: 1,
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Séparateur',
          xMm: 16, yMm: 97, widthMm: 178, heightMm: 0.5, fillColor: '#DDE5D8',
        }),
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Fond colonne gauche',
          xMm: 14, yMm: 105, widthMm: 54, heightMm: 177, borderRadiusMm: 4,
          fillColor: panel, wrapMode: 'behind', zIndex: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'En-tête colonne gauche',
          xMm: 18, yMm: 109, widthMm: 46, heightMm: 10,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 10.5, bold: true, textColor: dark, paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Carte gauche 1',
          xMm: 18, yMm: 122, widthMm: 46, heightMm: 48, borderRadiusMm: 2.5,
          fillColor: card, fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 2.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Carte gauche 2',
          xMm: 18, yMm: 174, widthMm: 46, heightMm: 48, borderRadiusMm: 2.5,
          fillColor: card, fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 2.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Carte gauche 3',
          xMm: 18, yMm: 226, widthMm: 46, heightMm: 50, borderRadiusMm: 2.5,
          fillColor: card, fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 2.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre colonne droite',
          xMm: 74, yMm: 105, widthMm: 122, heightMm: 11,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 12, bold: true, textColor: dark, paddingMm: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Zone de cours droite',
          xMm: 74, yMm: 118, widthMm: 122, heightMm: 164,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),

        // Page 2
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Icône en-tête p.2',
          xMm: 16, yMm: 13, widthMm: 8, heightMm: 9, borderRadiusMm: 1.5, fillColor: card,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Titre et sous-titre p.2',
          xMm: 27, yMm: 12, widthMm: 167, heightMm: 22,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 13, bold: true, textColor: dark, paddingMm: 0.5,
        }),
        geoShape({
          pageIndex: p1, pageId: id1, layerName: 'Cadre du tableau',
          xMm: 16, yMm: 39, widthMm: 178, heightMm: 106, borderRadiusMm: 4,
          fillColor: '#FFFFFF', strokeColor: headerCell, strokeWidthPt: 1, wrapMode: 'behind', zIndex: 1,
        }),
        blankTable({
          pageIndex: p1, pageId: id1, layerName: 'Tableau structuré 4×7',
          xMm: 20, yMm: 43, widthMm: 170, heightMm: 98,
          cols: 4, rowCount: 7,
          headerBgColor: headerCell, altRowBgColor: altRow, borderColor: '#8FB085',
          preset: 'pedagogical', zIndex: 3,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Bandeau synthèse p.2',
          xMm: 16, yMm: 151, widthMm: 178, heightMm: 30, borderRadiusMm: 3,
          fillColor: card, fontFamily: bf, fontSizePt: 10, textColor: dark, paddingMm: 3.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Zone exercices p.2',
          xMm: 16, yMm: 187, widthMm: 178, heightMm: 62,
          fillColor: 'transparent', fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 1.5,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Encadré compact bas droite',
          xMm: 114, yMm: 255, widthMm: 80, heightMm: 28, borderRadiusMm: 2.5,
          fillColor: card, strokeColor: headerCell, strokeWidthPt: 0.75,
          fontFamily: bf, fontSizePt: 9, textColor: dark, paddingMm: 3,
        }),
      ];
    }

    // -----------------------------------------------------------------------
    // Modèle 10 — Double page modulaire marine & ambre
    // -----------------------------------------------------------------------
    case 10:
    default: {
      const navy = '#1E3A5F';
      const amber = '#D97706';
      const ice = '#E2ECF7';
      const cream = '#FFFBEB';
      return [
        // Page 1
        geoShape({
          pageIndex: p0, pageId: id0, layerName: 'Bandeau marine',
          xMm: 0, yMm: 0, widthMm: 210, heightMm: 34, fillColor: navy, wrapMode: 'behind', zIndex: 1,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Pastille ambre',
          xMm: 14, yMm: 7, widthMm: 46, heightMm: 7.5, borderRadiusMm: 3.75,
          fillColor: amber, fontFamily: hf, fontSizePt: 8.5, bold: true, textColor: '#FFFFFF',
          align: 'center', verticalAlign: 'middle', paddingMm: 1, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Titre principal',
          xMm: 14, yMm: 17, widthMm: 182, heightMm: 14,
          fillColor: 'transparent', fontFamily: hf, fontSizePt: 17, bold: true, textColor: '#FFFFFF', paddingMm: 0.5, zIndex: 2,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Bandeau introduction',
          xMm: 14, yMm: 40, widthMm: 182, heightMm: 22, borderRadiusMm: 2.5,
          fillColor: ice, strokeColor: '#CBD5E1', strokeWidthPt: 0.75,
          fontFamily: bf, fontSizePt: 10, textColor: navy, paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Carte modulaire 1',
          xMm: 14, yMm: 68, widthMm: 88, heightMm: 78, borderRadiusMm: 3,
          fillColor: '#FFFFFF', strokeColor: navy, strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 3.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Carte modulaire 2',
          xMm: 108, yMm: 68, widthMm: 88, heightMm: 78, borderRadiusMm: 3,
          fillColor: '#FFFFFF', strokeColor: amber, strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 3.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Carte modulaire 3',
          xMm: 14, yMm: 152, widthMm: 88, heightMm: 78, borderRadiusMm: 3,
          fillColor: '#FFFFFF', strokeColor: amber, strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 3.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Carte modulaire 4',
          xMm: 108, yMm: 152, widthMm: 88, heightMm: 78, borderRadiusMm: 3,
          fillColor: '#FFFFFF', strokeColor: navy, strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 10, textColor: '#1E293B', paddingMm: 3.5,
        }),
        blankTextBox({
          pageIndex: p0, pageId: id0, layerName: 'Synthèse bas p.1',
          xMm: 14, yMm: 236, widthMm: 182, heightMm: 46, borderRadiusMm: 3,
          fillColor: ice, strokeColor: navy, strokeWidthPt: 0.9,
          fontFamily: bf, fontSizePt: 10, textColor: navy, paddingMm: 3.5,
        }),

        // Page 2
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'En-tête ambre p.2',
          xMm: 14, yMm: 12, widthMm: 182, heightMm: 22, borderRadiusMm: 2.5,
          fillColor: '#FEF3C7', strokeColor: amber, strokeWidthPt: 0.9,
          fontFamily: hf, fontSizePt: 13.5, bold: true, textColor: '#78350F',
          verticalAlign: 'middle', paddingMm: 3.5,
        }),
        blankTable({
          pageIndex: p1, pageId: id1, layerName: 'Tableau structuré 3×5',
          xMm: 14, yMm: 40, widthMm: 182, heightMm: 82,
          cols: 3, rowCount: 5,
          headerBgColor: navy, altRowBgColor: '#F1F5F9', borderColor: '#94A3B8',
          preset: 'academic', zIndex: 3,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne comparative 1',
          xMm: 14, yMm: 128, widthMm: 58, heightMm: 100, borderRadiusMm: 2.5,
          fillColor: '#FFFFFF', strokeColor: '#CBD5E1', strokeWidthPt: 0.85,
          fontFamily: bf, fontSizePt: 9.5, textColor: '#1E293B', paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne comparative 2',
          xMm: 76, yMm: 128, widthMm: 58, heightMm: 100, borderRadiusMm: 2.5,
          fillColor: '#FFFFFF', strokeColor: '#CBD5E1', strokeWidthPt: 0.85,
          fontFamily: bf, fontSizePt: 9.5, textColor: '#1E293B', paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Colonne comparative 3',
          xMm: 138, yMm: 128, widthMm: 58, heightMm: 100, borderRadiusMm: 2.5,
          fillColor: '#FFFFFF', strokeColor: '#CBD5E1', strokeWidthPt: 0.85,
          fontFamily: bf, fontSizePt: 9.5, textColor: '#1E293B', paddingMm: 3,
        }),
        blankTextBox({
          pageIndex: p1, pageId: id1, layerName: 'Encadré bilan bas p.2',
          xMm: 14, yMm: 234, widthMm: 182, heightMm: 48, borderRadiusMm: 3,
          fillColor: cream, strokeColor: amber, strokeWidthPt: 1,
          fontFamily: bf, fontSizePt: 10, textColor: '#78350F', paddingMm: 3.5,
        }),
      ];
    }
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
    ...(spec.pageBgColor
      ? {
          bgPattern: 'parchment' as const,
          backgroundColor: spec.pageBgColor,
        }
      : {}),
  };

  const pageMetas =
    spec.pageCount === 2
      ? [
          base.pageMetas[0],
          {
            id: 'page-2',
            sectionId: sec0.id,
            masterType: 'content' as const,
          },
        ]
      : base.pageMetas;

  return {
    ...base,
    sections: [configuredSection],
    pageMetas,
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
