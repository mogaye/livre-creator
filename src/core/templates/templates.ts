import type {
  BookDocument,
  CanvasElement,
  Chapter,
  FlowBlock,
  PageFormatKey,
  PageOrientation,
  ProjectCategory,
} from '../model/types';
import { buildSectionFormatPatch } from '../layout/units';
import { createBlankDocument, createDefaultSection, createId, createPureBlankDocument } from '../model/defaults';
import { buildStylesForTheme, getThemeById } from '../themes/themes';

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

function buildMathTextbookTemplate(title = 'Mathématiques — Cycle 4 & Lycée', author = 'Équipe Éditoriale'): BookDocument {
  const theme = getThemeById('pedagogique');
  const secPrelim = createDefaultSection({
    id: createId('sec'),
    title: 'Pages préliminaires',
    format: 'A4',
    numberingFormat: 'roman-lower',
    restartNumbering: true,
    startPageNumber: 1,
    differentFirstPage: true,
  });
  const secBody = createDefaultSection({
    id: createId('sec'),
    title: 'Cours & Exercices',
    format: 'A4',
    numberingFormat: 'arabic',
    restartNumbering: true,
    startPageNumber: 1,
    mirrorMargins: true,
    differentFirstPage: true,
  });

  const chap1Id = createId('chap');
  const chap2Id = createId('chap');
  const chap1Heading = createId('blk');
  const chap2Heading = createId('blk');

  const flow: FlowBlock[] = [
    {
      id: createId('blk'),
      sectionId: secPrelim.id,
      type: 'toc',
      styleId: 'body',
      runs: [],
      tocConfig: {
        title: 'Sommaire du manuel',
        maxLevel: 3,
        showPageNumbers: true,
        leaderDots: true,
        detailed: true,
      },
    },
    {
      id: createId('brk'),
      sectionId: secPrelim.id,
      type: 'section-break',
      styleId: 'body',
      runs: [],
      breakKind: 'section-next',
      targetSectionId: secBody.id,
    },
    {
      id: chap1Heading,
      sectionId: secBody.id,
      chapterId: chap1Id,
      type: 'heading',
      level: 1,
      styleId: 'heading-1',
      runs: [{ text: 'Chapitre 1 — Fonctions affines et modélisation' }],
    },
    {
      id: createId('blk'),
      sectionId: secBody.id,
      chapterId: chap1Id,
      type: 'callout',
      styleId: 'callout',
      runs: [
        {
          text: 'Identifier une situation de proportionnalité ou de variation linéaire, tracer sa représentation graphique et résoudre des problèmes concrets à l’aide du coefficient directeur.',
        },
      ],
      callout: {
        variant: 'objectif',
        title: 'Objectifs du chapitre',
        stylePreset: 'accent-left',
      },
    },
    {
      id: createId('blk'),
      sectionId: secBody.id,
      chapterId: chap1Id,
      type: 'heading',
      level: 2,
      styleId: 'heading-2',
      runs: [{ text: '1.1. Définition d’une fonction affine' }],
    },
    {
      id: createId('blk'),
      sectionId: secBody.id,
      chapterId: chap1Id,
      type: 'paragraph',
      styleId: 'body',
      runs: [
        { text: 'Soient ' },
        { text: 'a', italic: true, bold: true },
        { text: ' et ' },
        { text: 'b', italic: true, bold: true },
        {
          text: ' deux nombres réels fixés. La fonction qui à tout réel x associe le nombre ax + b est appelée fonction affine.',
        },
      ],
    },
    {
      id: createId('blk'),
      sectionId: secBody.id,
      chapterId: chap1Id,
      type: 'equation',
      styleId: 'body',
      runs: [],
      equation: {
        latex: 'f(x) = a x + b \\quad \\text{avec } a = \\frac{y_B - y_A}{x_B - x_A}',
        displayMode: true,
        numberLabel: 'Éq. 1.1',
      },
    },
    {
      id: createId('blk'),
      sectionId: secBody.id,
      chapterId: chap1Id,
      type: 'callout',
      styleId: 'callout',
      runs: [
        {
          text: 'Le nombre a s’appelle le coefficient directeur (la pente de la droite). Le nombre b est l’ordonnée à l’origine : c’est la valeur de f(0).',
        },
      ],
      callout: {
        variant: 'retenir',
        title: 'À retenir',
        stylePreset: 'badge',
      },
    },
    {
      id: createId('blk'),
      sectionId: secBody.id,
      chapterId: chap1Id,
      type: 'table',
      styleId: 'body',
      runs: [],
      table: {
        preset: 'pedagogical',
        headerRows: 1,
        repeatHeader: true,
        keepTogether: true,
        borderColor: theme.palette.border,
        cellPaddingMm: 2.2,
        rows: [
          [
            { id: createId('c'), runs: [{ text: 'Signe de a', bold: true }], bold: true },
            { id: createId('c'), runs: [{ text: 'Sens de variation', bold: true }], bold: true },
            { id: createId('c'), runs: [{ text: 'Allure de la droite', bold: true }], bold: true },
          ],
          [
            { id: createId('c'), runs: [{ text: 'a > 0' }] },
            { id: createId('c'), runs: [{ text: 'Strictement croissante' }] },
            { id: createId('c'), runs: [{ text: 'Monte de gauche à droite' }] },
          ],
          [
            { id: createId('c'), runs: [{ text: 'a = 0' }] },
            { id: createId('c'), runs: [{ text: 'Constante' }] },
            { id: createId('c'), runs: [{ text: 'Horizontale parallèle à (Ox)' }] },
          ],
          [
            { id: createId('c'), runs: [{ text: 'a < 0' }] },
            { id: createId('c'), runs: [{ text: 'Strictement décroissante' }] },
            { id: createId('c'), runs: [{ text: 'Descend de gauche à droite' }] },
          ],
        ],
      },
    },
    {
      id: createId('blk'),
      sectionId: secBody.id,
      chapterId: chap1Id,
      type: 'callout',
      styleId: 'callout',
      runs: [
        {
          text: 'Un abonnement sportif coûte 25 € d’inscription puis 12 € par mois. Exprimer le coût total C(n) après n mois, puis calculer le coût annuel.',
        },
      ],
      callout: {
        variant: 'exercice',
        title: 'Exercice 1 — Application directe',
        stylePreset: 'classic',
      },
    },
    {
      id: createId('brk'),
      sectionId: secBody.id,
      chapterId: chap2Id,
      type: 'page-break',
      styleId: 'body',
      runs: [],
      breakKind: 'page',
    },
    {
      id: chap2Heading,
      sectionId: secBody.id,
      chapterId: chap2Id,
      type: 'heading',
      level: 1,
      styleId: 'heading-1',
      runs: [{ text: 'Chapitre 2 — Théorème de Pythagore et géométrie' }],
    },
    {
      id: createId('blk'),
      sectionId: secBody.id,
      chapterId: chap2Id,
      type: 'paragraph',
      styleId: 'body',
      runs: [
        {
          text: 'Dans tout triangle rectangle, le carré de la longueur de l’hypoténuse est égal à la somme des carrés des longueurs des deux autres côtés.',
        },
      ],
    },
    {
      id: createId('blk'),
      sectionId: secBody.id,
      chapterId: chap2Id,
      type: 'equation',
      styleId: 'body',
      runs: [],
      equation: {
        latex: 'BC^2 = AB^2 + AC^2',
        displayMode: true,
        numberLabel: 'Éq. 2.1',
      },
    },
  ];

  const base = createBlankDocument(title, 'livres-scolaires', 'pedagogique', author);
  return {
    ...base,
    subtitle: 'Cours structuré, méthodes & exercices corrigés',
    sections: [secPrelim, secBody],
    chapters: [
      {
        id: chap1Id,
        number: '1',
        title: 'Fonctions affines et modélisation',
        subtitle: 'Algèbre et représentation graphique',
        objective: 'Maîtriser les fonctions affines',
        color: theme.palette.primary,
        sectionId: secBody.id,
        startBlockId: chap1Heading,
      },
      {
        id: chap2Id,
        number: '2',
        title: 'Théorème de Pythagore et géométrie',
        subtitle: 'Relations métriques dans le triangle',
        objective: 'Calculer des longueurs et vérifier l’orthogonalité',
        color: theme.palette.secondary,
        sectionId: secBody.id,
        startBlockId: chap2Heading,
      },
    ],
    flow,
    elements: [
      {
        id: createId('el'),
        pageIndex: 1,
        pageId: 'page-2',
        type: 'chart',
        layerName: 'Graphique fonction affine',
        xMm: 118,
        yMm: 190,
        widthMm: 72,
        heightMm: 52,
        rotationDeg: 0,
        zIndex: 2,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        fillColor: '#FFFFFF',
        strokeColor: theme.palette.border,
        strokeWidthPt: 1,
        borderRadiusMm: 2,
        chartData: {
          chartType: 'line',
          title: 'Évolution C(n) = 12n + 25',
          labels: ['M0', 'M2', 'M4', 'M6', 'M8', 'M10', 'M12'],
          series: [
            { id: 's1', name: 'Coût (€)', color: theme.palette.primary, values: [25, 49, 73, 97, 121, 145, 169] },
          ],
          showLegend: false,
          showValues: true,
          showGrid: true,
        },
      },
    ],
    glossary: [
      { id: createId('gl'), term: 'Coefficient directeur', definition: 'Taux d’accroissement constant d’une fonction affine.' },
      { id: createId('gl'), term: 'Hypoténuse', definition: 'Côté opposé à l’angle droit dans un triangle rectangle.' },
    ],
    bibliography: [
      { id: createId('bib'), key: 'MEN2025', author: 'Ministère de l’Éducation', title: 'Programme officiel de mathématiques', year: '2025' },
    ],
  };
}

function buildNovelTemplate(title = 'Les Heures Silencieuses', author = 'Claire Valmont'): BookDocument {
  const theme = getThemeById('elegant');
  const sec = createDefaultSection({
    id: createId('sec'),
    title: 'Récit littéraire',
    format: 'A5',
    margins: { top: 18, bottom: 20, inner: 18, outer: 15, gutter: 4 },
    mirrorMargins: true,
    differentFirstPage: true,
    header: {
      enabled: true,
      leftText: '{author}',
      centerText: '',
      rightText: '{bookTitle}',
      showRule: false,
      fontSizePt: 8,
      color: '#78716C',
    },
    footer: {
      enabled: true,
      leftText: '',
      centerText: '— {page} —',
      rightText: '',
      showRule: false,
      fontSizePt: 8.5,
      color: '#78716C',
    },
  });

  const c1 = createId('chap');
  const c2 = createId('chap');
  const h1 = createId('blk');
  const h2 = createId('blk');

  const base = createBlankDocument(title, 'litterature', 'elegant', author);
  return {
    ...base,
    subtitle: 'Roman',
    styles: buildStylesForTheme(theme),
    sections: [sec],
    chapters: [
      { id: c1, number: 'I', title: 'Le quai des brumes claires', color: theme.palette.primary, sectionId: sec.id, startBlockId: h1 },
      { id: c2, number: 'II', title: 'La lettre oubliée', color: theme.palette.secondary, sectionId: sec.id, startBlockId: h2 },
    ],
    flow: [
      {
        id: h1,
        sectionId: sec.id,
        chapterId: c1,
        type: 'heading',
        level: 1,
        styleId: 'heading-1',
        align: 'center',
        runs: [{ text: 'Chapitre I — Le quai des brumes claires' }],
      },
      {
        id: createId('blk'),
        sectionId: sec.id,
        chapterId: c1,
        type: 'paragraph',
        styleId: 'quote',
        runs: [{ text: '« Il est des matins où la mer semble retenir son souffle avant de prononcer le nom des absents. »' }],
      },
      {
        id: createId('blk'),
        sectionId: sec.id,
        chapterId: c1,
        type: 'paragraph',
        styleId: 'body',
        firstLineIndentMm: 6,
        runs: [
          {
            text: 'Lorsque le train de sept heures entra en gare, la pluie avait cessé de battre les verrières. Hélène serra son carnet contre son manteau de laine et chercha du regard l’horloge de fonte noire qui dominait la place depuis près d’un siècle.',
          },
        ],
      },
      {
        id: createId('blk'),
        sectionId: sec.id,
        chapterId: c1,
        type: 'paragraph',
        styleId: 'body',
        firstLineIndentMm: 6,
        runs: [
          {
            text: 'Personne ne l’attendait, et pourtant chaque pavé de la rue portuaire lui semblait familier. Elle savait que les réponses aux questions laissées en suspens dix ans plus tôt se trouvaient derrière la porte bleue du vieux libraire.',
          },
        ],
      },
      {
        id: createId('brk'),
        sectionId: sec.id,
        chapterId: c2,
        type: 'page-break',
        styleId: 'body',
        runs: [],
        breakKind: 'page',
      },
      {
        id: h2,
        sectionId: sec.id,
        chapterId: c2,
        type: 'heading',
        level: 1,
        styleId: 'heading-1',
        align: 'center',
        runs: [{ text: 'Chapitre II — La lettre oubliée' }],
      },
      {
        id: createId('blk'),
        sectionId: sec.id,
        chapterId: c2,
        type: 'paragraph',
        styleId: 'body',
        firstLineIndentMm: 6,
        runs: [
          {
            text: 'Sur le comptoir encombré de manuscrits anciens reposait une enveloppe cachetée de cire ocre. L’encre avait pâli, mais l’écriture droite demeurait parfaitement lisible.',
          },
        ],
      },
    ],
  };
}

function buildWorkbookTemplate(title = 'Cahier d’Exercices & Révisions', author = 'Auteur'): BookDocument {
  const base = createBlankDocument(title, 'cahiers-exercices', 'creatif', author);
  const secId = base.sections[0].id;
  const c1 = base.chapters[0].id;
  return {
    ...base,
    subtitle: 'Activités progressives, fiches méthodes & corrigés',
    chapters: [
      { ...base.chapters[0], title: 'Module 1 — Entraînement guidé' },
    ],
    flow: [
      {
        id: createId('blk'),
        sectionId: secId,
        chapterId: c1,
        type: 'heading',
        level: 1,
        styleId: 'heading-1',
        runs: [{ text: 'Module 1 — Entraînement guidé' }],
      },
      {
        id: createId('blk'),
        sectionId: secId,
        chapterId: c1,
        type: 'callout',
        styleId: 'callout',
        runs: [{ text: 'Lire attentivement la consigne, souligner les données utiles, puis rédiger votre réponse dans l’espace prévu.' }],
        callout: { variant: 'methode', title: 'Fiche méthode', stylePreset: 'accent-left' },
      },
      {
        id: createId('blk'),
        sectionId: secId,
        chapterId: c1,
        type: 'callout',
        styleId: 'callout',
        runs: [{ text: '1) Identifier les trois étapes clés du raisonnement.\n2) Compléter le tableau ci-dessous avec vos valeurs.' }],
        callout: { variant: 'exercice', title: 'Exercice 1 (Points : /10)', stylePreset: 'classic' },
      },
      {
        id: createId('blk'),
        sectionId: secId,
        chapterId: c1,
        type: 'callout',
        styleId: 'callout',
        runs: [{ text: 'Vérifiez la cohérence de vos unités et comparez avec le barème indiqué en fin de module.' }],
        callout: { variant: 'correction', title: 'Éléments de correction', stylePreset: 'filled' },
      },
    ],
  };
}

function buildMagazineTemplate(title = 'HORIZONS — Revue Éditoriale', author = 'Rédaction'): BookDocument {
  const theme = getThemeById('editorial');
  const sec = createDefaultSection({
    id: createId('sec'),
    title: 'Dossier 2 colonnes',
    format: 'A4',
    columns: 2,
    columnGapMm: 8,
    margins: { top: 18, bottom: 18, inner: 16, outer: 16, gutter: 0 },
  });
  const base = createBlankDocument(title, 'magazines', 'editorial', author);
  const c1 = createId('chap');
  const h1 = createId('blk');
  return {
    ...base,
    subtitle: 'Numéro Spécial Architecture & Design Éditorial',
    styles: buildStylesForTheme(theme),
    sections: [sec],
    chapters: [{ id: c1, number: '01', title: 'Dossier : L’art du livre moderne', color: theme.palette.primary, sectionId: sec.id, startBlockId: h1 }],
    flow: [
      {
        id: h1,
        sectionId: sec.id,
        chapterId: c1,
        type: 'heading',
        level: 1,
        styleId: 'heading-1',
        runs: [{ text: 'L’art de la mise en page contemporaine' }],
      },
      {
        id: createId('blk'),
        sectionId: sec.id,
        chapterId: c1,
        type: 'paragraph',
        styleId: 'subtitle',
        runs: [{ text: 'Comment la grille suisse et les outils numériques réinventent la lecture papier et écran.' }],
      },
      {
        id: createId('blk'),
        sectionId: sec.id,
        chapterId: c1,
        type: 'paragraph',
        styleId: 'body',
        runs: [
          {
            text: 'Depuis l’invention des caractères mobiles, la page imprimée obéit à des proportions mathématiques précises. Aujourd’hui, les créateurs de revues et de manuels combinent rigueur typographique, rythme des blancs et visuels vectoriels pour guider l’œil du lecteur sans fatigue.',
          },
        ],
      },
      {
        id: createId('blk'),
        sectionId: sec.id,
        chapterId: c1,
        type: 'callout',
        styleId: 'callout',
        runs: [{ text: '« Une bonne grille n’enferme pas la créativité : elle lui offre un squelette invisible sur lequel chaque image respire. »' }],
        callout: { variant: 'saviez-vous', title: 'Citation du dossier', stylePreset: 'accent-left' },
      },
      {
        id: createId('blk'),
        sectionId: sec.id,
        chapterId: c1,
        type: 'paragraph',
        styleId: 'body',
        runs: [
          {
            text: 'Dans un article en deux colonnes, le ferrage à gauche ou la justification maîtrisée permettent de réduire la longueur de ligne (entre 45 et 65 caractères), augmentant nettement le confort et la vitesse de lecture.',
          },
        ],
      },
    ],
  };
}

function buildReportTemplate(title = 'Rapport Annuel & Mémoire d’Étude', author = 'Direction Études'): BookDocument {
  const theme = getThemeById('academique');
  const base = createBlankDocument(title, 'rapports-memoires', 'academique', author);
  const secId = base.sections[0].id;
  const c1 = base.chapters[0].id;

  return {
    ...base,
    subtitle: 'Analyse stratégique, données chiffrées & recommandations',
    styles: buildStylesForTheme(theme),
    flow: [
      {
        id: createId('blk'),
        sectionId: secId,
        type: 'toc',
        styleId: 'body',
        runs: [],
        tocConfig: { title: 'Table des matières', maxLevel: 3, showPageNumbers: true, leaderDots: true, detailed: true },
      },
      {
        id: createId('brk'),
        sectionId: secId,
        type: 'page-break',
        styleId: 'body',
        runs: [],
        breakKind: 'page',
      },
      {
        id: createId('blk'),
        sectionId: secId,
        chapterId: c1,
        type: 'heading',
        level: 1,
        styleId: 'heading-1',
        runs: [{ text: '1. Synthèse exécutive et indicateurs clés' }],
      },
      {
        id: createId('blk'),
        sectionId: secId,
        chapterId: c1,
        type: 'paragraph',
        styleId: 'body',
        runs: [
          {
            text: 'Ce rapport présente les résultats consolidés de l’exercice, la progression des indicateurs de performance et la feuille de route opérationnelle pour les prochains trimestres.',
          },
        ],
      },
      {
        id: createId('blk'),
        sectionId: secId,
        chapterId: c1,
        type: 'callout',
        styleId: 'callout',
        runs: [{ text: 'Croissance globale de +24 % sur l’année et taux de satisfaction supérieur à 94 %.' }],
        callout: { variant: 'synthese', title: 'Chiffres clés', stylePreset: 'filled' },
      },
    ],
    elements: [
      {
        id: createId('el'),
        pageIndex: 1,
        pageId: 'page-2',
        type: 'chart',
        layerName: 'Performance trimestrielle',
        xMm: 24,
        yMm: 120,
        widthMm: 162,
        heightMm: 78,
        rotationDeg: 0,
        zIndex: 2,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        fillColor: '#FFFFFF',
        strokeColor: theme.palette.border,
        strokeWidthPt: 1,
        borderRadiusMm: 2,
        chartData: {
          chartType: 'column',
          title: 'Progression trimestrielle (k€)',
          labels: ['T1', 'T2', 'T3', 'T4'],
          series: [
            { id: 's1', name: 'Objectif', color: theme.palette.secondary, values: [120, 140, 165, 190] },
            { id: 's2', name: 'Réalisé', color: theme.palette.primary, values: [128, 152, 179, 214] },
          ],
          showLegend: true,
          showValues: true,
          showGrid: true,
        },
      },
    ],
  };
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'blank',
    name: 'Document vierge',
    category: 'documents-personnalises',
    themeId: 'minimaliste',
    description: 'Feuille blanche entièrement vierge, prête pour tout type de document.',
    badge: 'Vierge',
    build: (title, author) => createPureBlankDocument(title || 'Document vierge', 'documents-personnalises', 'minimaliste', author || ''),
  },
  {
    id: 'math-textbook',
    name: 'Manuel de Mathématiques complet',
    category: 'livres-scolaires',
    themeId: 'pedagogique',
    description: 'Sommaire auto, chapitres, équations LaTeX, encadrés À retenir, tableau, graphique et exercices.',
    badge: 'Scolaire',
    build: buildMathTextbookTemplate,
  },
  {
    id: 'pedagogical-manual',
    name: 'Manuel Pédagogique & Formation',
    category: 'manuels-pedagogiques',
    themeId: 'universitaire',
    description: 'Structure modulaire avec objectifs, méthodes et fiches de synthèse.',
    badge: 'Pédagogie',
    build: (t, a) => {
      const d = buildMathTextbookTemplate(t || 'Manuel Pédagogique Structuré', a);
      return { ...d, category: 'manuels-pedagogiques', themeId: 'universitaire' };
    },
  },
  {
    id: 'workbook',
    name: 'Cahier d’Exercices & Corrigés',
    category: 'cahiers-exercices',
    themeId: 'creatif',
    description: 'Blocs d’exercices, fiches méthodes, barèmes et corrigés intégrés.',
    badge: 'Exercices',
    build: buildWorkbookTemplate,
  },
  {
    id: 'classic-novel',
    name: 'Roman Littéraire (A5 relié)',
    category: 'litterature',
    themeId: 'elegant',
    description: 'Format A5, marges miroir intérieures/extérieures, typographie Garamond & Playfair.',
    badge: 'A5 Littéraire',
    build: buildNovelTemplate,
  },
  {
    id: 'editorial-magazine',
    name: 'Magazine Éditorial 2 Colonnes',
    category: 'magazines',
    themeId: 'editorial',
    description: 'Grille 2 colonnes dynamique, citations mises en exergue et chapeaux journalistiques.',
    badge: '2 Colonnes',
    build: buildMagazineTemplate,
  },
  {
    id: 'annual-report',
    name: 'Rapport & Mémoire Universitaire',
    category: 'rapports-memoires',
    themeId: 'academique',
    description: 'Table des matières cliquable, graphiques vectoriels, synthèse et bibliographie.',
    badge: 'Académique',
    build: buildReportTemplate,
  },
  {
    id: 'practical-guide',
    name: 'Guide Pratique Illustré',
    category: 'guides-pratiques',
    themeId: 'naturel',
    description: 'Conseils pratiques, pas-à-pas, astuces et fiches visuelles.',
    badge: 'Guide',
    build: (t, a) => {
      const d = buildWorkbookTemplate(t || 'Guide Pratique Pas-à-Pas', a);
      return { ...d, category: 'guides-pratiques', themeId: 'naturel' };
    },
  },
];

export const PAGE_TEMPLATE_PRESETS: PageTemplatePreset[] = [
  {
    id: 'title-page',
    name: 'Page de titre intérieure',
    category: 'structure',
    description: 'Titre centré, sous-titre, auteur et mention d’édition.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', align: 'center', spaceBeforeMm: 42, runs: [{ text: 'TITRE DE L’OUVRAGE' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'subtitle', align: 'center', spaceAfterMm: 18, runs: [{ text: 'Sous-titre ou collection éditoriale' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', align: 'center', spaceBeforeMm: 35, runs: [{ text: 'Par Prénom Nom', bold: true }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'secondary', align: 'center', spaceBeforeMm: 45, runs: [{ text: 'Éditions BookStudio — Tous droits réservés' }] },
      { id: createId('brk'), sectionId, chapterId, type: 'page-break', styleId: 'body', runs: [], breakKind: 'page' },
    ],
  },
  {
    id: 'chapter-opener',
    name: 'Ouverture de chapitre illustrée',
    category: 'structure',
    description: 'Bandeau de chapitre, objectif pédagogique et introduction.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', runs: [{ text: 'Nouveau Chapitre — Titre marquant' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: 'À l’issue de ce chapitre, vous maîtriserez les notions essentielles et saurez les mettre en pratique.' }], callout: { variant: 'objectif', title: 'Compétences & Objectifs', stylePreset: 'accent-left' } },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', runs: [{ text: 'Introduction du chapitre : situez le contexte et la problématique principale.' }] },
    ],
  },
  {
    id: 'pedagogical-sheet',
    name: 'Fiche de révision & Synthèse',
    category: 'pedagogie',
    description: 'Combinaison Définition + À retenir + Astuce + Exercice.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 2, styleId: 'heading-2', runs: [{ text: 'Fiche de révision — L’essentiel' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: 'Formulez ici la définition centrale à connaître par cœur.' }], callout: { variant: 'definition', title: 'Définition clé', stylePreset: 'classic' } },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: 'Résumez les 3 points incontournables à retenir pour l’examen.' }], callout: { variant: 'retenir', title: 'À retenir absolument', stylePreset: 'badge' } },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: 'Signalez le piège le plus courant à éviter lors des devoirs.' }], callout: { variant: 'erreur', title: 'Erreur fréquente', stylePreset: 'accent-left' } },
    ],
  },
  {
    id: 'exercise-page',
    name: 'Page d’exercices & corrigé',
    category: 'pedagogie',
    description: 'Série d’exercices structurés avec grille de correction.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 2, styleId: 'heading-2', runs: [{ text: 'Travaux pratiques & Exercices' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: 'Énoncé de l’exercice d’application. Question 1 : … Question 2 : …' }], callout: { variant: 'exercice', title: 'Exercice d’application', stylePreset: 'classic' } },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: 'Solution détaillée étape par étape.' }], callout: { variant: 'correction', title: 'Corrigé commenté', stylePreset: 'filled' } },
    ],
  },
  {
    id: 'bibliography-page',
    name: 'Page Bibliographie & Glossaire',
    category: 'fin',
    description: 'Insère automatiquement la bibliographie et le glossaire du livre.',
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
    description: 'Page de dédicace épurée suivie d’une citation en épigraphe.',
    insertBlocks: (sectionId, chapterId) => [
      {
        id: createId('blk'),
        sectionId,
        chapterId,
        type: 'paragraph',
        styleId: 'quote',
        align: 'right',
        spaceBeforeMm: 52,
        spaceAfterMm: 20,
        runs: [{ text: 'À ceux qui veillent dans l’ombre des mots.', italic: true }],
      },
      {
        id: createId('blk'),
        sectionId,
        chapterId,
        type: 'paragraph',
        styleId: 'quote',
        align: 'right',
        spaceBeforeMm: 16,
        runs: [{ text: '« Un livre doit être la hache pour la mer gelée en nous. » — Franz Kafka', italic: true }],
      },
      { id: createId('brk'), sectionId, chapterId, type: 'page-break', styleId: 'body', runs: [], breakKind: 'page' },
    ],
  },
  {
    id: 'literary-chapter-opener',
    name: 'Ouverture de chapitre littéraire',
    category: 'structure',
    description: 'Titre de chapitre sobre avec citation courte et début de récit sans encadré scolaire.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', align: 'center', spaceBeforeMm: 24, runs: [{ text: 'Chapitre I — Titre du chapitre' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'quote', align: 'center', spaceAfterMm: 10, runs: [{ text: '« Épigraphe ou vers d’ouverture du chapitre… »', italic: true }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', firstLineIndentMm: 6, runs: [{ text: 'Commencez ici votre récit avec une atmosphère, un lieu ou une voix narrative affirmée.' }] },
    ],
  },
  {
    id: 'scene-break-page',
    name: 'Séparation de scène (* * *)',
    category: 'composition',
    description: 'Insère une ellipse typographique centrée suivie d’un nouveau paragraphe.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', align: 'center', spaceBeforeMm: 8, spaceAfterMm: 8, runs: [{ text: '*   *   *', bold: true }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', firstLineIndentMm: 6, runs: [{ text: 'Nouvelle scène du récit…' }] },
    ],
  },
  {
    id: 'practical-checklist',
    name: 'Fiche pas-à-pas & Check-list',
    category: 'composition',
    description: 'Étapes numérotées, astuce terrain et point de vigilance.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 2, styleId: 'heading-2', runs: [{ text: 'Pas-à-pas pratique' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'list-item', listType: 'decimal', styleId: 'body', runs: [{ text: 'Première étape concrète à réaliser.' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'list-item', listType: 'decimal', styleId: 'body', runs: [{ text: 'Deuxième étape et vérification rapide.' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: 'Gagnez du temps en préparant votre matériel à l’avance.' }], callout: { variant: 'astuce', title: 'Astuce pratique', stylePreset: 'accent-left' } },
    ],
  },
  {
    id: 'executive-summary',
    name: 'Synthèse exécutive & Chiffres clés',
    category: 'composition',
    description: 'Note de synthèse, points stratégiques et analyse comparée.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', runs: [{ text: 'Synthèse exécutive' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: 'Résumé des enjeux, décisions recommandées et impacts mesurés.' }], callout: { variant: 'resume', title: 'L’essentiel pour décider', stylePreset: 'classic' } },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', runs: [{ text: 'Analyse détaillée des indicateurs et retours d’expérience.' }] },
    ],
  },
  {
    id: 'magazine-spread',
    name: 'Article Magazine & Exergue',
    category: 'composition',
    description: 'Grand titre éditorial, chapeau et citation mise en avant.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', runs: [{ text: 'Grand Titre de Dossier' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'subtitle', runs: [{ text: 'Chapeau journalistique posant l’angle et la promesse de l’article.' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'quote', runs: [{ text: '« Une citation marquante extraite de l’interview ou du reportage. »', italic: true }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'body', runs: [{ text: 'Corps de l’article rédigé sur grille éditoriale.' }] },
    ],
  },
  {
    id: 'catalog-sheet',
    name: 'Fiche Produit & Tarifs Catalogue',
    category: 'composition',
    description: 'Présentation de gamme, caractéristiques techniques et offre phare.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 2, styleId: 'heading-2', runs: [{ text: 'Nom du produit — Réf. #001' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'callout', styleId: 'callout', runs: [{ text: 'Points forts, matériaux, dimensions et disponibilité immédiate.' }], callout: { variant: 'memo', title: 'Spécifications techniques', stylePreset: 'classic' } },
    ],
  },
  {
    id: 'slide-title',
    name: 'Diapositive Titre & Sous-titre',
    category: 'composition',
    description: 'Page de titre épurée pour présentation visuelle ou conférence.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 1, styleId: 'heading-1', align: 'center', spaceBeforeMm: 44, runs: [{ text: 'Titre de la Diapositive' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'paragraph', styleId: 'subtitle', align: 'center', runs: [{ text: 'Message clé ou sous-titre synthétique' }] },
    ],
  },
  {
    id: 'slide-split',
    name: 'Diapositive 3 Points Clés',
    category: 'composition',
    description: 'Titre d’écran et liste synthétique claire pour prise de parole.',
    insertBlocks: (sectionId, chapterId) => [
      { id: createId('blk'), sectionId, chapterId, type: 'heading', level: 2, styleId: 'heading-2', runs: [{ text: 'Idée force à retenir' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'list-item', listType: 'bullet', styleId: 'body', runs: [{ text: 'Premier point synthétique.' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'list-item', listType: 'bullet', styleId: 'body', runs: [{ text: 'Deuxième argument illustré.' }] },
      { id: createId('blk'), sectionId, chapterId, type: 'list-item', listType: 'bullet', styleId: 'body', runs: [{ text: 'Prochaine étape ou décision.' }] },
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
  const effectiveTitles = titles.length > 0 ? titles : ['Introduction générale', 'Développement principal', 'Synthèse et perspectives'];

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
          text: `Contenu introductif du chapitre « ${chapTitle} ». Développez ici les concepts clés, exemples et analyses.`,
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
        runs: [{ text: `Exercice de mise en pratique sur « ${chapTitle} ».` }],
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
    subtitle: input.subtitle || 'Ouvrage structuré',
    chapters,
    flow,
  };
}
