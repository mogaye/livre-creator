import type {
  BookDocument,
  CalloutStylePreset,
  CalloutVariant,
  EditorialFamilyId,
  EditorialLayoutVariant,
  EditorialStyleOverrides,
  EditorialZoneItem,
  FlowBlock,
  ProjectCategory,
  ShapeKind,
} from '../model/types';
import type { ProjectedPage } from '../layout/paginator';
import type { IconName } from './iconLibrary';

export interface EditorialFamilyMeta {
  id: EditorialFamilyId;
  number: string;
  name: string;
  shortName: string;
  description: string;
  color: string;
  icon: IconName;
}

export type BookGenreKey =
  | 'manuels'
  | 'romans'
  | 'poesie'
  | 'sciences'
  | 'religieux'
  | 'cuisine'
  | 'enfants'
  | 'guides'
  | 'histoire'
  | 'magazines'
  | 'essais'
  | 'philosophie'
  | 'psychologie'
  | 'economie'
  | 'gestion'
  | 'developpement-personnel'
  | 'voyage'
  | 'atlas'
  | 'dictionnaires'
  | 'bd'
  | 'formation'
  | 'catalogues'
  | 'technique';

export const BOOK_GENRE_OPTIONS: { id: BookGenreKey; label: string }[] = [
  { id: 'manuels', label: 'Manuels scolaires' },
  { id: 'romans', label: 'Romans & nouvelles' },
  { id: 'poesie', label: 'Livres de poésie' },
  { id: 'sciences', label: 'Livres scientifiques' },
  { id: 'religieux', label: 'Livres religieux' },
  { id: 'cuisine', label: 'Livres de cuisine' },
  { id: 'enfants', label: 'Livres pour enfants' },
  { id: 'guides', label: 'Guides pratiques' },
  { id: 'histoire', label: 'Histoire & biographies' },
  { id: 'magazines', label: 'Magazines & illustrés' },
  { id: 'essais', label: 'Essais' },
  { id: 'philosophie', label: 'Philosophie' },
  { id: 'psychologie', label: 'Psychologie' },
  { id: 'economie', label: 'Économie & finance' },
  { id: 'gestion', label: 'Gestion & management' },
  { id: 'developpement-personnel', label: 'Développement personnel' },
  { id: 'voyage', label: 'Voyage & tourisme' },
  { id: 'atlas', label: 'Atlas & géographie' },
  { id: 'dictionnaires', label: 'Dictionnaires & encyclopédies' },
  { id: 'bd', label: 'Bandes dessinées' },
  { id: 'formation', label: 'Livres de formation' },
  { id: 'catalogues', label: 'Catalogues' },
  { id: 'technique', label: 'Ouvrages techniques' },
];

export type ComponentComplexity = 'simple' | 'modere' | 'avance';

export interface EditorialComponentDef {
  id: string; // C001..C100
  index: number; // 1..100
  familyId: EditorialFamilyId;
  variant: CalloutVariant;
  name: string;
  description: string;
  editorialFunction: string;
  keywords: string[];
  genres: BookGenreKey[];
  accentColor: string;
  icon: IconName;
  complexity: ComponentComplexity;
  hasImage: boolean;
  defaultLayout: EditorialLayoutVariant;
  sampleTitle: string;
  sampleBody: string;
  sampleZones?: EditorialZoneItem[];
  sampleFooter?: string;
  sampleReference?: string;
  isNew?: boolean;
  version: number;
}

export interface EditorialModelVariant {
  id: string;
  componentId: string;
  componentIndex: number;
  familyId: EditorialFamilyId;
  variant: CalloutVariant;
  modelIndex: number; // 1..10
  name: string;
  styleLabel: string;
  description: string;
  stylePreset: CalloutStylePreset;
  layoutVariant: EditorialLayoutVariant;
  defaultTitle: string;
  starterText: string;
  zones?: EditorialZoneItem[];
  columns: 1 | 2 | 3;
  accentColor: string;
  styleOverrides?: EditorialStyleOverrides;
  hasImage: boolean;
  complexity: ComponentComplexity;
  aestheticTag: 'minimaliste' | 'illustre' | 'professionnel' | 'academique';
  genres: BookGenreKey[];
  footerNote?: string;
  referenceText?: string;
}

export const EDITORIAL_FAMILIES: EditorialFamilyMeta[] = [
  {
    id: 'F01',
    number: '01',
    name: 'Objectifs et structuration pédagogique',
    shortName: 'Objectifs & Plan',
    description: 'Objectifs, compétences, prérequis, plans de cours et parcours d’apprentissage.',
    color: '#0891B2',
    icon: 'Target',
  },
  {
    id: 'F02',
    number: '02',
    name: 'Savoirs, définitions et cours',
    shortName: 'Savoirs & Cours',
    description: 'Définitions, notions clés, règles, théorèmes, démonstrations et synthèses.',
    color: '#4F46E5',
    icon: 'BookOpen',
  },
  {
    id: 'F03',
    number: '03',
    name: 'Exemples et applications',
    shortName: 'Exemples & Cas',
    description: 'Exemples expliqués ou résolus, études de cas, comparaisons et analyses.',
    color: '#0284C7',
    icon: 'Lightbulb',
  },
  {
    id: 'F04',
    number: '04',
    name: 'Exercices et évaluations',
    shortName: 'Exercices & Éval',
    description: 'Exercices progressifs, QCM, vrai/faux, sujets d’examen, corrigés et bilans.',
    color: '#EA580C',
    icon: 'ClipboardCheck',
  },
  {
    id: 'F05',
    number: '05',
    name: 'Alertes, conseils et remarques',
    shortName: 'Alertes & Conseils',
    description: 'Vigilance, erreurs fréquentes, astuces, pièges, exceptions et notes d’auteur.',
    color: '#DC2626',
    icon: 'TriangleAlert',
  },
  {
    id: 'F06',
    number: '06',
    name: 'Citations, littérature et analyse',
    shortName: 'Littérature & Analyse',
    description: 'Citations, extraits littéraires, procédés stylistiques, portraits et commentaires.',
    color: '#991B1B',
    icon: 'Quote',
  },
  {
    id: 'F07',
    number: '07',
    name: 'Sciences, mathématiques et techniques',
    shortName: 'Sciences & Maths',
    description: 'Équations, formules, calculs détaillés, tableaux, graphiques, protocoles et chronologies.',
    color: '#0369A1',
    icon: 'FlaskConical',
  },
  {
    id: 'F08',
    number: '08',
    name: 'Livres pratiques et professionnels',
    shortName: 'Pratique & Pro',
    description: 'Check-lists, procédures, tutoriels, fiches techniques, rentabilité et planifications.',
    color: '#059669',
    icon: 'Briefcase',
  },
  {
    id: 'F09',
    number: '09',
    name: 'Histoires, romans et narration',
    shortName: 'Romans & Récits',
    description: 'Ouvertures de chapitre, dialogues, monologues, lettres, flashbacks et arbres généalogiques.',
    color: '#7C3AED',
    icon: 'Feather',
  },
  {
    id: 'F10',
    number: '10',
    name: 'Livres illustrés, religieux et éditoriaux',
    shortName: 'Illustrés & Éditorial',
    description: 'Galeries d’images, cartes géographiques, versets, prières, recettes, biographies et conclusions.',
    color: '#B45309',
    icon: 'Sparkles',
  },
];

interface RawComponentSeed {
  index: number;
  familyId: EditorialFamilyId;
  variant: CalloutVariant;
  name: string;
  description: string;
  icon: IconName;
  accentColor: string;
  genres: BookGenreKey[];
  keywords: string[];
  defaultLayout: EditorialLayoutVariant;
  complexity?: ComponentComplexity;
  hasImage?: boolean;
  sampleTitle: string;
  sampleBody: string;
  zones?: EditorialZoneItem[];
  sampleFooter?: string;
  sampleReference?: string;
  isNew?: boolean;
}

const RAW_100_COMPONENTS: RawComponentSeed[] = [
  // FAMILLE 01 — OBJECTIFS ET STRUCTURATION PÉDAGOGIQUE (1–10)
  {
    index: 1,
    familyId: 'F01',
    variant: 'objectif',
    name: 'Objectif pédagogique',
    description: 'Présenter les objectifs d’un chapitre, d’une leçon ou d’une séance.',
    icon: 'Target',
    accentColor: '#0891B2',
    genres: ['manuels', 'formation', 'guides', 'sciences'],
    keywords: ['objectif', 'but', 'attendu', 'chapitre', 'séance'],
    defaultLayout: 'numbered-steps',
    sampleTitle: 'Objectifs du chapitre',
    sampleBody: 'À l’issue de ce chapitre, vous serez capable de :\n• Identifier les notions fondamentales\n• Appliquer la méthode sur des cas concrets',
    zones: [
      { id: 'z1', label: 'Savoir', content: 'Comprendre les mécanismes fondamentaux du thème.', role: 'step' },
      { id: 'z2', label: 'Savoir-faire', content: 'Mettre en œuvre la démarche sur un cas concret.', role: 'step' },
      { id: 'z3', label: 'Maîtrise', content: 'Argumenter et vérifier la validité des résultats.', role: 'step' },
    ],
  },
  {
    index: 2,
    familyId: 'F01',
    variant: 'competence',
    name: 'Compétence',
    description: 'Présenter les compétences que le lecteur doit acquérir.',
    icon: 'Award',
    accentColor: '#9333EA',
    genres: ['manuels', 'formation', 'gestion'],
    keywords: ['compétence', 'savoir-faire', 'référentiel', 'socle'],
    defaultLayout: 'two-columns',
    sampleTitle: 'Compétences travaillées',
    sampleBody: '• Chercher et modéliser une situation\n• Raisonner et argumenter avec précision\n• Communiquer les résultats',
    zones: [
      { id: 'z1', label: 'Domaine disciplinaire', content: 'Analyser, modéliser et formuler des hypothèses.', role: 'text' },
      { id: 'z2', label: 'Critère de validation', content: 'Production autonome argumentée sans aide.', role: 'meta' },
    ],
  },
  {
    index: 3,
    familyId: 'F01',
    variant: 'prerequis',
    name: 'Prérequis',
    description: 'Indiquer les connaissances nécessaires avant d’aborder un sujet.',
    icon: 'KeyRound',
    accentColor: '#0284C7',
    genres: ['manuels', 'sciences', 'formation', 'technique'],
    keywords: ['prérequis', 'acquis', 'rappel', 'démarrer'],
    defaultLayout: 'checklist',
    sampleTitle: 'Avant de commencer — Prérequis',
    sampleBody: 'Vérifiez que vous maîtrisez déjà :\n• Notion antérieure 1\n• Notion antérieure 2',
    zones: [
      { id: 'z1', label: 'Acquis 1', content: 'Connaître le vocabulaire de base du chapitre précédent.', role: 'option' },
      { id: 'z2', label: 'Acquis 2', content: 'Savoir mobiliser la méthode de calcul élémentaire.', role: 'option' },
    ],
  },
  {
    index: 4,
    familyId: 'F01',
    variant: 'plan-seance',
    name: 'Plan du cours',
    description: 'Présenter les différentes parties d’une leçon.',
    icon: 'ListOrdered',
    accentColor: '#1D4ED8',
    genres: ['manuels', 'formation', 'essais', 'sciences'],
    keywords: ['plan', 'sommaire', 'parties', 'séquence', 'structure'],
    defaultLayout: 'numbered-steps',
    sampleTitle: 'Plan de la séquence',
    sampleBody: 'I. Découverte et problématique\nII. Notions essentielles\nIII. Applications pratiques',
    zones: [
      { id: 'z1', label: 'I. Découverte', content: 'Observation initiale et problématique directrice.', role: 'step' },
      { id: 'z2', label: 'II. Cours structuré', content: 'Définitions, propriétés et démonstrations clés.', role: 'step' },
      { id: 'z3', label: 'III. Entraînement', content: 'Applications graduées et bilan de maîtrise.', role: 'step' },
    ],
  },
  {
    index: 5,
    familyId: 'F01',
    variant: 'prolongement',
    name: 'Pour aller plus loin',
    description: 'Proposer des approfondissements et des pistes de recherche.',
    icon: 'Compass',
    accentColor: '#6366F1',
    genres: ['manuels', 'sciences', 'histoire', 'essais', 'philosophie'],
    keywords: ['prolongement', 'approfondir', 'recherche', 'ouverture'],
    defaultLayout: 'two-columns',
    sampleTitle: 'Pour aller plus loin',
    sampleBody: 'Lien interdisciplinaire : découvrez comment cette notion s’applique en recherche contemporaine.',
    zones: [
      { id: 'z1', label: 'Piste de recherche', content: 'Explorer les prolongements contemporains et enjeux ouverts.', role: 'text' },
      { id: 'z2', label: 'Lectures conseillées', content: 'Ouvrages de référence et dossiers documentaires.', role: 'reference' },
    ],
  },
  {
    index: 6,
    familyId: 'F01',
    variant: 'objectif',
    name: 'Introduction de chapitre',
    description: 'Présenter le sujet et préparer le lecteur.',
    icon: 'BookOpen',
    accentColor: '#0E7490',
    genres: ['manuels', 'essais', 'histoire', 'sciences', 'formation'],
    keywords: ['introduction', 'ouverture', 'problématique', 'amorce'],
    defaultLayout: 'magazine',
    isNew: true,
    sampleTitle: 'Introduction du chapitre',
    sampleBody: 'Ce chapitre pose les fondations conceptuelles nécessaires pour comprendre les enjeux majeurs du thème.',
    zones: [
      { id: 'z1', label: 'Enjeu central', content: 'Pourquoi cette question demeure décisive aujourd’hui.', role: 'text' },
      { id: 'z2', label: 'Mots-clés', content: 'Concepts clés · Méthodes · Repères', role: 'meta' },
    ],
  },
  {
    index: 7,
    familyId: 'F01',
    variant: 'competence',
    name: 'Résultats attendus',
    description: 'Présenter les acquis attendus après une lecture.',
    icon: 'CircleCheck',
    accentColor: '#0D9488',
    genres: ['manuels', 'formation', 'guides', 'gestion'],
    keywords: ['résultats', 'attendus', 'acquis', 'livrables'],
    defaultLayout: 'checklist',
    isNew: true,
    sampleTitle: 'Résultats attendus en fin de lecture',
    sampleBody: '• Formuler une synthèse claire\n• Appliquer la grille d’analyse sans erreur',
    zones: [
      { id: 'z1', label: 'Capacité 1', content: 'Identifier et qualifier les paramètres clés.', role: 'option' },
      { id: 'z2', label: 'Capacité 2', content: 'Produire une solution structurée et justifiée.', role: 'option' },
    ],
  },
  {
    index: 8,
    familyId: 'F01',
    variant: 'plan-seance',
    name: 'Parcours d’apprentissage',
    description: 'Représenter les étapes d’un apprentissage.',
    icon: 'Route',
    accentColor: '#2563EB',
    genres: ['manuels', 'formation', 'enfants', 'guides'],
    keywords: ['parcours', 'étapes', 'progression', 'itinéraire'],
    defaultLayout: 'timeline',
    isNew: true,
    sampleTitle: 'Parcours d’apprentissage progressif',
    sampleBody: 'Étape 1 : Explorer → Étape 2 : Comprendre → Étape 3 : Pratiquer → Étape 4 : Valider',
    zones: [
      { id: 'z1', label: 'Étape 1 · Découverte', content: 'Observer un cas concret et questionner.', role: 'step' },
      { id: 'z2', label: 'Étape 2 · Formalisation', content: 'Dégager la règle ou la loi générale.', role: 'step' },
      { id: 'z3', label: 'Étape 3 · Consolidation', content: 'Réinvestir dans des situations variées.', role: 'step' },
    ],
  },
  {
    index: 9,
    familyId: 'F01',
    variant: 'objectif',
    name: 'Question directrice',
    description: 'Mettre en évidence la problématique principale.',
    icon: 'CircleHelp',
    accentColor: '#4338CA',
    genres: ['manuels', 'philosophie', 'essais', 'histoire', 'sciences'],
    keywords: ['problématique', 'question', 'directrice', 'axe'],
    defaultLayout: 'pull-quote',
    isNew: true,
    sampleTitle: 'Question directrice',
    sampleBody: 'Comment expliquer ce phénomène tout en conciliant les observations expérimentales et le modèle théorique ?',
  },
  {
    index: 10,
    familyId: 'F01',
    variant: 'auto-evaluation',
    name: 'Bilan des objectifs',
    description: 'Présenter les objectifs atteints à la fin d’une section.',
    icon: 'Flag',
    accentColor: '#059669',
    genres: ['manuels', 'formation', 'guides'],
    keywords: ['bilan', 'objectifs', 'atteints', 'vérification'],
    defaultLayout: 'checklist',
    isNew: true,
    sampleTitle: 'Bilan des objectifs atteints',
    sampleBody: '□ Objectif 1 maîtrisé   □ Objectif 2 maîtrisé   □ Prêt pour la suite',
    zones: [
      { id: 'z1', label: 'Notions comprises', content: 'Toutes les définitions essentielles sont acquises.', role: 'option' },
      { id: 'z2', label: 'Applications validées', content: 'Les exercices d’application directe sont réussis.', role: 'option' },
    ],
  },

  // FAMILLE 02 — SAVOIRS, DÉFINITIONS ET COURS (11–20)
  {
    index: 11,
    familyId: 'F02',
    variant: 'definition',
    name: 'Définition',
    description: 'Présenter une définition importante.',
    icon: 'BookMarked',
    accentColor: '#4F46E5',
    genres: ['manuels', 'sciences', 'dictionnaires', 'philosophie', 'essais'],
    keywords: ['définition', 'terme', 'concept', 'lexique'],
    defaultLayout: 'standard',
    sampleTitle: 'Définition',
    sampleBody: 'Terme clé : énoncé précis, concis et sans ambiguïté de la notion.',
  },
  {
    index: 12,
    familyId: 'F02',
    variant: 'retenir',
    name: 'À retenir',
    description: 'Mettre en évidence une information essentielle.',
    icon: 'Star',
    accentColor: '#2563EB',
    genres: ['manuels', 'formation', 'guides', 'sciences'],
    keywords: ['retenir', 'essentiel', 'mémoriser', 'clé'],
    defaultLayout: 'standard',
    sampleTitle: 'À retenir',
    sampleBody: 'L’idée maîtresse du paragraphe en deux phrases claires et mémorisables.',
  },
  {
    index: 13,
    familyId: 'F02',
    variant: 'regle',
    name: 'Règle fondamentale',
    description: 'Présenter une règle ou un principe.',
    icon: 'Scale',
    accentColor: '#B91C1C',
    genres: ['manuels', 'sciences', 'technique', 'economie'],
    keywords: ['règle', 'principe', 'loi', 'norme'],
    defaultLayout: 'standard',
    sampleTitle: 'Règle fondamentale',
    sampleBody: 'Énoncé de la règle générale et domaine d’application strict.',
  },
  {
    index: 14,
    familyId: 'F02',
    variant: 'theoreme',
    name: 'Théorème / Propriété',
    description: 'Présenter une propriété mathématique ou scientifique.',
    icon: 'Sigma',
    accentColor: '#4338CA',
    genres: ['manuels', 'sciences', 'technique'],
    keywords: ['théorème', 'propriété', 'corollaire', 'lemme'],
    defaultLayout: 'two-columns',
    sampleTitle: 'Théorème',
    sampleBody: 'Hypothèses : Soient …\nConclusion : Alors la propriété suivante est vérifiée.',
    zones: [
      { id: 'z1', label: 'Hypothèses', content: 'Soient les conditions initiales vérifiées sur le domaine E.', role: 'text' },
      { id: 'z2', label: 'Conclusion', content: 'Alors la relation fondamentale est nécessairement satisfaite.', role: 'formula' },
    ],
  },
  {
    index: 15,
    familyId: 'F02',
    variant: 'formule',
    name: 'Formule clé',
    description: 'Mettre en valeur une formule.',
    icon: 'Calculator',
    accentColor: '#0369A1',
    genres: ['manuels', 'sciences', 'technique', 'economie'],
    keywords: ['formule', 'équation', 'relation', 'unités'],
    defaultLayout: 'equation-box',
    sampleTitle: 'Formule à retenir',
    sampleBody: 'E = m × c² — Chaque grandeur est exprimée dans les unités du Système International.',
    zones: [
      { id: 'z1', label: 'Expression', content: 'E = m · c²', role: 'formula' },
      { id: 'z2', label: 'Unités SI', content: 'E en joules (J) · m en kg · c en m·s⁻¹', role: 'meta' },
    ],
  },
  {
    index: 16,
    familyId: 'F02',
    variant: 'demonstration',
    name: 'Démonstration',
    description: 'Organiser les étapes d’une démonstration.',
    icon: 'GitCommitHorizontal',
    accentColor: '#334155',
    genres: ['manuels', 'sciences', 'philosophie'],
    keywords: ['démonstration', 'preuve', 'cqfd', 'raisonnement'],
    defaultLayout: 'numbered-steps',
    sampleTitle: 'Démonstration',
    sampleBody: '1. Hypothèses de départ\n2. Enchaînement logique des propriétés\n3. Conclusion (CQFD).',
    zones: [
      { id: 'z1', label: 'Initialisation', content: 'Posons les données et notations initiales.', role: 'step' },
      { id: 'z2', label: 'Développement', content: 'Par application directe du lemme précédent…', role: 'step' },
      { id: 'z3', label: 'Conclusion (CQFD)', content: 'La propriété est donc démontrée dans le cas général.', role: 'step' },
    ],
  },
  {
    index: 17,
    familyId: 'F02',
    variant: 'definition',
    name: 'Explication approfondie',
    description: 'Développer une notion complexe.',
    icon: 'Microscope',
    accentColor: '#1D4ED8',
    genres: ['manuels', 'sciences', 'essais', 'philosophie', 'psychologie'],
    keywords: ['explication', 'approfondie', 'mécanisme', 'analyse'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Comprendre en profondeur',
    sampleBody: 'Analyse détaillée du mécanisme, de ses causes et de ses implications concrètes.',
    zones: [
      { id: 'z1', label: 'Mécanisme central', content: 'Explication progressive du phénomène étudié.', role: 'text' },
      { id: 'z2', label: 'Point d’attention', content: 'Distinction avec les notions voisines.', role: 'meta' },
    ],
  },
  {
    index: 18,
    familyId: 'F02',
    variant: 'retenir',
    name: 'Notion essentielle',
    description: 'Présenter un concept central.',
    icon: 'Gem',
    accentColor: '#6D28D9',
    genres: ['manuels', 'philosophie', 'psychologie', 'economie', 'essais'],
    keywords: ['notion', 'concept', 'central', 'fondamental'],
    defaultLayout: 'asymmetric',
    isNew: true,
    sampleTitle: 'Notion essentielle',
    sampleBody: 'Concept pivot autour duquel s’articule toute la compréhension du chapitre.',
  },
  {
    index: 19,
    familyId: 'F02',
    variant: 'vocabulaire',
    name: 'Vocabulaire spécialisé',
    description: 'Expliquer plusieurs termes techniques.',
    icon: 'Languages',
    accentColor: '#0F766E',
    genres: ['manuels', 'dictionnaires', 'sciences', 'technique', 'enfants'],
    keywords: ['vocabulaire', 'lexique', 'glossaire', 'termes'],
    defaultLayout: 'two-columns',
    sampleTitle: 'Vocabulaire spécialisé',
    sampleBody: '• Terme 1 : explication précise\n• Terme 2 : contexte d’utilisation',
    zones: [
      { id: 'z1', label: 'Terme A', content: 'Sens précis dans le domaine étudié.', role: 'text' },
      { id: 'z2', label: 'Terme B', content: 'Nuance terminologique et synonyme.', role: 'text' },
    ],
  },
  {
    index: 20,
    familyId: 'F02',
    variant: 'resume',
    name: 'Synthèse de cours',
    description: 'Résumer les connaissances d’une leçon.',
    icon: 'Layers',
    accentColor: '#1E3A8A',
    genres: ['manuels', 'formation', 'sciences', 'histoire'],
    keywords: ['synthèse', 'résumé', 'bilan', 'leçon'],
    defaultLayout: 'two-columns',
    sampleTitle: 'Synthèse de la leçon',
    sampleBody: '1. Idée directrice\n2. Mécanisme principal\n3. Résultats à mémoriser',
    zones: [
      { id: 'z1', label: 'Essentiel théorique', content: 'Définitions et propriétés majeures du cours.', role: 'text' },
      { id: 'z2', label: 'Méthodes clés', content: 'Réflexes indispensables en situation d’exercice.', role: 'text' },
    ],
  },

  // FAMILLE 03 — EXEMPLES ET APPLICATIONS (21–30)
  {
    index: 21,
    familyId: 'F03',
    variant: 'exemple',
    name: 'Exemple expliqué',
    description: 'Présenter un exemple accompagné d’une explication.',
    icon: 'Sparkles',
    accentColor: '#0284C7',
    genres: ['manuels', 'guides', 'sciences', 'formation'],
    keywords: ['exemple', 'expliqué', 'illustration', 'commenté'],
    defaultLayout: 'two-columns',
    sampleTitle: 'Exemple expliqué',
    sampleBody: 'Cas concret illustrant pas à pas comment appliquer le principe théorique.',
    zones: [
      { id: 'z1', label: 'Situation', content: 'Données concrètes de l’exemple choisi.', role: 'text' },
      { id: 'z2', label: 'Explication', content: 'Pourquoi ce résultat s’applique ici.', role: 'meta' },
    ],
  },
  {
    index: 22,
    familyId: 'F03',
    variant: 'exemple',
    name: 'Exemple résolu',
    description: 'Présenter un exercice avec toutes ses étapes de résolution.',
    icon: 'SquareCheck',
    accentColor: '#0369A1',
    genres: ['manuels', 'sciences', 'technique', 'economie'],
    keywords: ['résolu', 'solution', 'étapes', 'modèle'],
    defaultLayout: 'numbered-steps',
    isNew: true,
    sampleTitle: 'Exercice modèle résolu',
    sampleBody: 'Énoncé : …\n1. Analyse des données\n2. Calcul / Raisonnement\n3. Conclusion encadrée',
    zones: [
      { id: 'z1', label: '1. Données', content: 'Relever les grandeurs connues de l’énoncé.', role: 'step' },
      { id: 'z2', label: '2. Résolution', content: 'Appliquer la relation et détailler chaque ligne.', role: 'step' },
      { id: 'z3', label: '3. Réponse', content: 'Formuler la phrase finale avec l’unité exacte.', role: 'step' },
    ],
  },
  {
    index: 23,
    familyId: 'F03',
    variant: 'erreur',
    name: 'Contre-exemple',
    description: 'Illustrer une situation qui contredit une règle.',
    icon: 'Ban',
    accentColor: '#E11D48',
    genres: ['manuels', 'sciences', 'philosophie', 'essais'],
    keywords: ['contre-exemple', 'faux', 'réfutation', 'limite'],
    defaultLayout: 'comparison',
    isNew: true,
    sampleTitle: 'Contre-exemple',
    sampleBody: 'Ce contre-exemple montre pourquoi l’hypothèse initiale est indispensable.',
    zones: [
      { id: 'z1', label: 'Cas limite', content: 'Situation où la condition A n’est plus remplie.', role: 'text' },
      { id: 'z2', label: 'Conséquence', content: 'La propriété générale devient fausse.', role: 'text' },
    ],
  },
  {
    index: 24,
    familyId: 'F03',
    variant: 'activite',
    name: 'Application pratique',
    description: 'Montrer comment utiliser une connaissance.',
    icon: 'Wrench',
    accentColor: '#0D9488',
    genres: ['guides', 'formation', 'technique', 'manuels', 'gestion'],
    keywords: ['application', 'pratique', 'terrain', 'usage'],
    defaultLayout: 'numbered-steps',
    sampleTitle: 'Application pratique',
    sampleBody: 'Mise en œuvre directe dans une situation professionnelle ou quotidienne.',
  },
  {
    index: 25,
    familyId: 'F03',
    variant: 'etude-de-cas',
    name: 'Étude de cas',
    description: 'Présenter un cas concret avec son analyse.',
    icon: 'FolderKanban',
    accentColor: '#1E40AF',
    genres: ['gestion', 'economie', 'formation', 'sciences', 'histoire'],
    keywords: ['étude de cas', 'dossier', 'terrain', 'entreprise'],
    defaultLayout: 'two-columns',
    sampleTitle: 'Étude de cas concrète',
    sampleBody: 'Contexte · Problématique · Décision et enseignements.',
    zones: [
      { id: 'z1', label: 'Contexte & Enjeux', content: 'Présentation factuelle de la situation étudiée.', role: 'text' },
      { id: 'z2', label: 'Analyse & Pistes', content: 'Diagnostic argumenté et recommandations.', role: 'text' },
    ],
  },
  {
    index: 26,
    familyId: 'F03',
    variant: 'activite',
    name: 'Situation-problème',
    description: 'Proposer une situation nécessitant une réflexion.',
    icon: 'Puzzle',
    accentColor: '#D97706',
    genres: ['manuels', 'formation', 'enfants', 'sciences'],
    keywords: ['situation-problème', 'défi', 'recherche', 'énigme'],
    defaultLayout: 'asymmetric',
    isNew: true,
    sampleTitle: 'Situation-problème',
    sampleBody: 'Comment résoudre ce défi avec les seuls outils dont vous disposez ?',
  },
  {
    index: 27,
    familyId: 'F03',
    variant: 'etude-de-cas',
    name: 'Comparaison',
    description: 'Présenter deux ou plusieurs éléments en parallèle.',
    icon: 'Columns2',
    accentColor: '#4F46E5',
    genres: ['manuels', 'magazines', 'guides', 'economie', 'histoire'],
    keywords: ['comparaison', 'parallèle', 'différences', 'similitudes'],
    defaultLayout: 'comparison',
    isNew: true,
    sampleTitle: 'Comparaison structurée',
    sampleBody: 'Mise en regard de deux approches pour en évaluer forces et limites.',
    zones: [
      { id: 'z1', label: 'Approche A', content: 'Avantages : rapidité, simplicité de déploiement.', role: 'text' },
      { id: 'z2', label: 'Approche B', content: 'Avantages : précision accrue sur les cas complexes.', role: 'text' },
    ],
  },
  {
    index: 28,
    familyId: 'F03',
    variant: 'chronologie',
    name: 'Avant / Après',
    description: 'Montrer une évolution ou une transformation.',
    icon: 'ArrowLeftRight',
    accentColor: '#059669',
    genres: ['guides', 'magazines', 'histoire', 'cuisine', 'developpement-personnel'],
    keywords: ['avant', 'après', 'évolution', 'transformation'],
    defaultLayout: 'comparison',
    isNew: true,
    sampleTitle: 'Avant / Après la transformation',
    sampleBody: 'Comparaison directe de l’état initial et du résultat obtenu.',
    zones: [
      { id: 'z1', label: 'Avant', content: 'Situation initiale, contraintes et points faibles.', role: 'text' },
      { id: 'z2', label: 'Après', content: 'Améliorations obtenues et bénéfices mesurés.', role: 'text' },
    ],
  },
  {
    index: 29,
    familyId: 'F03',
    variant: 'remarque',
    name: 'Cas particulier',
    description: 'Attirer l’attention sur une exception.',
    icon: 'Crosshair',
    accentColor: '#7C3AED',
    genres: ['manuels', 'sciences', 'technique', 'economie'],
    keywords: ['cas particulier', 'exception', 'limite', 'spécifique'],
    defaultLayout: 'standard',
    isNew: true,
    sampleTitle: 'Cas particulier notable',
    sampleBody: 'Lorsque la variable prend une valeur limite, le comportement diffère ainsi : …',
  },
  {
    index: 30,
    familyId: 'F03',
    variant: 'exemple',
    name: 'Analyse commentée',
    description: 'Présenter un contenu accompagné d’observations détaillées.',
    icon: 'FileSearch',
    accentColor: '#0F766E',
    genres: ['manuels', 'histoire', 'essais', 'magazines', 'litterature' as never],
    keywords: ['analyse', 'commentée', 'observations', 'lecture'],
    defaultLayout: 'asymmetric',
    isNew: true,
    sampleTitle: 'Document — Analyse commentée',
    sampleBody: 'Observation des indices clés et interprétation méthodique.',
    zones: [
      { id: 'z1', label: 'Contenu source', content: 'Extrait ou donnée brute soumise à l’étude.', role: 'text' },
      { id: 'z2', label: 'Commentaire', content: 'Décryptage des éléments significatifs.', role: 'meta' },
    ],
  },

  // FAMILLE 04 — EXERCICES ET ÉVALUATIONS (31–40)
  {
    index: 31,
    familyId: 'F04',
    variant: 'exercice',
    name: 'Exercice simple',
    description: 'Présenter un exercice classique.',
    icon: 'PenTool',
    accentColor: '#EA580C',
    genres: ['manuels', 'formation', 'enfants'],
    keywords: ['exercice', 'application', 'questions', 'consigne'],
    defaultLayout: 'numbered-steps',
    sampleTitle: 'Exercice d’application',
    sampleBody: 'Consigne : Lisez l’énoncé puis répondez aux questions :\n1. …\n2. …',
  },
  {
    index: 32,
    familyId: 'F04',
    variant: 'exercice',
    name: 'Exercice progressif',
    description: 'Proposer plusieurs niveaux de difficulté.',
    icon: 'ChartColumn',
    accentColor: '#D97706',
    genres: ['manuels', 'formation', 'sciences'],
    keywords: ['progressif', 'niveaux', 'étoiles', 'gradué'],
    defaultLayout: 'numbered-steps',
    isNew: true,
    sampleTitle: 'Parcours d’exercices gradués',
    sampleBody: '★ Niveau 1 : Application directe · ★★ Niveau 2 : Approfondissement · ★★★ Niveau 3 : Défi',
    zones: [
      { id: 'z1', label: '★ Niveau 1 — Découverte', content: 'Question directe pour vérifier le réflexe de base.', role: 'step' },
      { id: 'z2', label: '★★ Niveau 2 — Entraînement', content: 'Exercice combinant deux propriétés du chapitre.', role: 'step' },
      { id: 'z3', label: '★★★ Niveau 3 — Maîtrise', content: 'Problème ouvert nécessitant une prise d’initiative.', role: 'step' },
    ],
  },
  {
    index: 33,
    familyId: 'F04',
    variant: 'qcm',
    name: 'QCM',
    description: 'Présenter une question avec plusieurs réponses.',
    icon: 'CircleCheck',
    accentColor: '#7C3AED',
    genres: ['manuels', 'formation', 'magazines', 'enfants'],
    keywords: ['qcm', 'quiz', 'choix multiples', 'cocher'],
    defaultLayout: 'qcm',
    sampleTitle: 'Quiz rapide — Cochez la bonne réponse',
    sampleBody: 'Question : Parmi les propositions suivantes, laquelle est exacte ?',
    zones: [
      { id: 'z1', label: 'A', content: 'Première proposition à analyser.', role: 'option' },
      { id: 'z2', label: 'B', content: 'Deuxième proposition (réponse attendue).', role: 'option' },
      { id: 'z3', label: 'C', content: 'Troisième proposition (piège fréquent).', role: 'option' },
      { id: 'z4', label: 'D', content: 'Aucune des propositions ci-dessus.', role: 'option' },
    ],
  },
  {
    index: 34,
    familyId: 'F04',
    variant: 'qcm',
    name: 'Vrai ou faux',
    description: 'Proposer des affirmations à vérifier.',
    icon: 'ToggleLeft',
    accentColor: '#4F46E5',
    genres: ['manuels', 'formation', 'enfants', 'magazines'],
    keywords: ['vrai', 'faux', 'affirmation', 'justifier'],
    defaultLayout: 'qcm',
    isNew: true,
    sampleTitle: 'Vrai ou Faux ? Justifiez',
    sampleBody: 'Indiquez si chaque affirmation est vraie ou fausse et justifiez en une phrase.',
    zones: [
      { id: 'z1', label: '1', content: 'Affirmation A : …  [Vrai / Faux]', role: 'option' },
      { id: 'z2', label: '2', content: 'Affirmation B : …  [Vrai / Faux]', role: 'option' },
      { id: 'z3', label: '3', content: 'Affirmation C : …  [Vrai / Faux]', role: 'option' },
    ],
  },
  {
    index: 35,
    familyId: 'F04',
    variant: 'exercice',
    name: 'Question ouverte',
    description: 'Proposer une question nécessitant une réponse développée.',
    icon: 'MessageSquare',
    accentColor: '#B45309',
    genres: ['manuels', 'philosophie', 'essais', 'histoire'],
    keywords: ['question ouverte', 'rédiger', 'argumenter', 'développer'],
    defaultLayout: 'standard',
    isNew: true,
    sampleTitle: 'Question ouverte — Argumentation',
    sampleBody: 'Rédigez une réponse structurée en vous appuyant sur deux arguments et un exemple précis.',
  },
  {
    index: 36,
    familyId: 'F04',
    variant: 'exercice',
    name: 'Problème complexe',
    description: 'Organiser un problème en plusieurs étapes.',
    icon: 'Layers',
    accentColor: '#9A3412',
    genres: ['manuels', 'sciences', 'economie', 'technique'],
    keywords: ['problème', 'complexe', 'synthèse', 'tâche complexe'],
    defaultLayout: 'numbered-steps',
    isNew: true,
    sampleTitle: 'Problème de synthèse multi-étapes',
    sampleBody: 'Travail guidé en 3 parties : modélisation, résolution et critique du résultat.',
    zones: [
      { id: 'z1', label: 'Partie A', content: 'Mise en équation et lecture des documents.', role: 'step' },
      { id: 'z2', label: 'Partie B', content: 'Résolution complète et vérification d’ordre de grandeur.', role: 'step' },
      { id: 'z3', label: 'Partie C', content: 'Interprétation critique dans le contexte réel.', role: 'step' },
    ],
  },
  {
    index: 37,
    familyId: 'F04',
    variant: 'conseil-examen',
    name: 'Sujet d’examen',
    description: 'Présenter un sujet complet avec consignes.',
    icon: 'GraduationCap',
    accentColor: '#1E3A8A',
    genres: ['manuels', 'formation', 'sciences', 'histoire'],
    keywords: ['examen', 'concours', 'bac', 'sujet', 'épreuve'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Sujet type d’examen (Durée : 1 h)',
    sampleBody: 'Consignes officielles, barème indicatif et énoncé complet de l’épreuve.',
    zones: [
      { id: 'z1', label: 'Consignes', content: 'Calculatrice autorisée · Rédaction soignée exigée.', role: 'meta' },
      { id: 'z2', label: 'Énoncé', content: 'Traitez les trois questions dans l’ordre de votre choix.', role: 'text' },
    ],
  },
  {
    index: 38,
    familyId: 'F04',
    variant: 'correction',
    name: 'Corrigé détaillé',
    description: 'Présenter les réponses et leurs explications.',
    icon: 'CheckCheck',
    accentColor: '#16A34A',
    genres: ['manuels', 'formation', 'sciences'],
    keywords: ['corrigé', 'solution', 'réponse', 'explication'],
    defaultLayout: 'numbered-steps',
    sampleTitle: 'Corrigé détaillé',
    sampleBody: '1. Réponse attendue et justification.\n2. Détail du raisonnement étape par étape.',
  },
  {
    index: 39,
    familyId: 'F04',
    variant: 'correction',
    name: 'Barème de notation',
    description: 'Présenter les critères et les points attribués.',
    icon: 'Percent',
    accentColor: '#0F766E',
    genres: ['manuels', 'formation', 'gestion'],
    keywords: ['barème', 'notation', 'points', 'critères'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Barème et critères d’évaluation',
    sampleBody: 'Répartition précise des points par compétence et critère de réussite.',
    zones: [
      { id: 'z1', label: 'Critère 1 · Méthode (4 pts)', content: 'Choix pertinent de la formule ou de l’axe.', role: 'text' },
      { id: 'z2', label: 'Critère 2 · Rédaction (6 pts)', content: 'Exactitude des calculs et clarté de la conclusion.', role: 'text' },
    ],
  },
  {
    index: 40,
    familyId: 'F04',
    variant: 'auto-evaluation',
    name: 'Autoévaluation',
    description: 'Permettre au lecteur de vérifier sa compréhension.',
    icon: 'Gauge',
    accentColor: '#059669',
    genres: ['manuels', 'formation', 'guides', 'developpement-personnel'],
    keywords: ['autoévaluation', 'bilan', 'score', 'progression'],
    defaultLayout: 'checklist',
    sampleTitle: 'Mon bilan d’autoévaluation',
    sampleBody: 'Je sais définir les notions : □ Oui  □ À revoir\nJe sais faire les exercices : □ Oui  □ À revoir',
    zones: [
      { id: 'z1', label: 'Compréhension du cours', content: 'Je maîtrise les définitions et règles essentielles.', role: 'option' },
      { id: 'z2', label: 'Autonomie pratique', content: 'Je résous l’exercice type sans relire le corrigé.', role: 'option' },
    ],
  },

  // FAMILLE 05 — ALERTES, CONSEILS ET REMARQUES (41–50)
  {
    index: 41,
    familyId: 'F05',
    variant: 'attention',
    name: 'Attention',
    description: 'Attirer l’attention sur un point important.',
    icon: 'TriangleAlert',
    accentColor: '#D97706',
    genres: ['manuels', 'guides', 'technique', 'cuisine', 'sciences'],
    keywords: ['attention', 'vigilance', 'prudence', 'alerte'],
    defaultLayout: 'standard',
    sampleTitle: 'Attention',
    sampleBody: 'Vérifiez bien les hypothèses avant d’appliquer ce résultat.',
  },
  {
    index: 42,
    familyId: 'F05',
    variant: 'erreur',
    name: 'Erreur fréquente',
    description: 'Présenter une erreur courante et sa correction.',
    icon: 'CircleX',
    accentColor: '#E11D48',
    genres: ['manuels', 'guides', 'formation', 'technique'],
    keywords: ['erreur', 'faute', 'éviter', 'confusion'],
    defaultLayout: 'comparison',
    sampleTitle: 'Erreur fréquente à éviter',
    sampleBody: '✕ Ce qu’il ne faut pas écrire : …\n✓ Ce qu’il faut écrire : …',
    zones: [
      { id: 'z1', label: '✕ Erreur courante', content: 'Oublier la condition préalable ou confondre les unités.', role: 'text' },
      { id: 'z2', label: '✓ Bonne pratique', content: 'Toujours vérifier la cohérence avant de conclure.', role: 'text' },
    ],
  },
  {
    index: 43,
    familyId: 'F05',
    variant: 'conseil-examen',
    name: 'Conseil pratique',
    description: 'Proposer une recommandation.',
    icon: 'Compass',
    accentColor: '#B45309',
    genres: ['guides', 'cuisine', 'voyage', 'developpement-personnel', 'manuels'],
    keywords: ['conseil', 'recommandation', 'pratique', 'astuce'],
    defaultLayout: 'standard',
    sampleTitle: 'Conseil pratique',
    sampleBody: 'Recommandation directe pour gagner en efficacité et éviter toute hésitation.',
  },
  {
    index: 44,
    familyId: 'F05',
    variant: 'astuce',
    name: 'Astuce',
    description: 'Présenter une méthode permettant de gagner du temps.',
    icon: 'Zap',
    accentColor: '#059669',
    genres: ['guides', 'cuisine', 'manuels', 'formation', 'technique'],
    keywords: ['astuce', 'raccourci', 'réflexe', 'malin'],
    defaultLayout: 'standard',
    sampleTitle: 'Astuce pratique',
    sampleBody: 'Gagnez du temps en repérant immédiatement cet indice clé.',
  },
  {
    index: 45,
    familyId: 'F05',
    variant: 'erreur',
    name: 'Piège à éviter',
    description: 'Signaler un raisonnement ou comportement trompeur.',
    icon: 'ShieldAlert',
    accentColor: '#DC2626',
    genres: ['manuels', 'guides', 'economie', 'sciences'],
    keywords: ['piège', 'trompeur', 'vigilance', 'faux ami'],
    defaultLayout: 'asymmetric',
    isNew: true,
    sampleTitle: 'Piège classique à éviter',
    sampleBody: 'Ne vous laissez pas tromper par cette apparence : vérifiez systématiquement le sens inverse.',
  },
  {
    index: 46,
    familyId: 'F05',
    variant: 'important',
    name: 'Remarque importante',
    description: 'Ajouter une précision.',
    icon: 'CircleAlert',
    accentColor: '#DC2626',
    genres: ['manuels', 'sciences', 'technique', 'essais'],
    keywords: ['important', 'crucial', 'précision', 'essentiel'],
    defaultLayout: 'standard',
    sampleTitle: 'Remarque importante',
    sampleBody: 'Information capitale : cette condition doit toujours être vérifiée.',
  },
  {
    index: 47,
    familyId: 'F05',
    variant: 'regle',
    name: 'Exception',
    description: 'Signaler une exception à une règle.',
    icon: 'Split',
    accentColor: '#991B1B',
    genres: ['manuels', 'dictionnaires', 'sciences', 'technique'],
    keywords: ['exception', 'cas hors norme', 'dérogation'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Exception à la règle',
    sampleBody: 'Bien que la règle s’applique dans 95 % des cas, notez cette exception notable.',
    zones: [
      { id: 'z1', label: 'Règle ordinaire', content: 'Comportement standard attendu.', role: 'text' },
      { id: 'z2', label: 'Exception', content: 'Cas particulier où une autre règle s’applique.', role: 'meta' },
    ],
  },
  {
    index: 48,
    familyId: 'F05',
    variant: 'important',
    name: 'Avertissement',
    description: 'Présenter une mise en garde.',
    icon: 'OctagonAlert',
    accentColor: '#B91C1C',
    genres: ['technique', 'guides', 'cuisine', 'sciences'],
    keywords: ['avertissement', 'sécurité', 'danger', 'mise en garde'],
    defaultLayout: 'standard',
    isNew: true,
    sampleTitle: 'Avertissement — Sécurité',
    sampleBody: 'Respectez impérativement ces précautions avant toute manipulation.',
  },
  {
    index: 49,
    familyId: 'F05',
    variant: 'remarque',
    name: 'Information complémentaire',
    description: 'Ajouter une information secondaire.',
    icon: 'Info',
    accentColor: '#475569',
    genres: ['manuels', 'magazines', 'guides', 'histoire'],
    keywords: ['information', 'complément', 'remarque', 'détail'],
    defaultLayout: 'standard',
    sampleTitle: 'Information complémentaire',
    sampleBody: 'Précision utile pour éclairer le contexte sans alourdir le propos principal.',
  },
  {
    index: 50,
    familyId: 'F05',
    variant: 'saviez-vous',
    name: 'Note de l’auteur',
    description: 'Présenter un commentaire personnel de l’auteur.',
    icon: 'MessageCircle',
    accentColor: '#0D9488',
    genres: ['romans', 'poesie', 'essais', 'histoire', 'religieux'],
    keywords: ['note auteur', 'aparté', 'commentaire', 'édition'],
    defaultLayout: 'pull-quote',
    sampleTitle: 'Note de l’auteur',
    sampleBody: 'Éclairage personnel sur la genèse de ce passage ou un choix d’interprétation.',
  },

  // FAMILLE 06 — CITATIONS, LITTÉRATURE ET ANALYSE (51–60)
  {
    index: 51,
    familyId: 'F06',
    variant: 'citation',
    name: 'Citation simple',
    description: 'Mettre en valeur une citation.',
    icon: 'Quote',
    accentColor: '#374151',
    genres: ['romans', 'poesie', 'essais', 'philosophie', 'magazines'],
    keywords: ['citation', 'exergue', 'épigraphe', 'phrase'],
    defaultLayout: 'pull-quote',
    sampleTitle: 'Citation',
    sampleBody: '« Une phrase marquante qui éclaire et résume l’esprit de ce passage. »',
  },
  {
    index: 52,
    familyId: 'F06',
    variant: 'citation',
    name: 'Citation d’auteur',
    description: 'Présenter une citation avec son auteur et sa référence.',
    icon: 'BookText',
    accentColor: '#7C2D12',
    genres: ['essais', 'philosophie', 'manuels', 'histoire', 'romans'],
    keywords: ['auteur', 'source', 'référence', 'citation'],
    defaultLayout: 'pull-quote',
    isNew: true,
    sampleTitle: 'Parole d’auteur',
    sampleBody: '« La clarté est la bonne foi des philosophes. »',
    sampleReference: 'Vauvenargues, Réflexions et maximes (1746)',
  },
  {
    index: 53,
    familyId: 'F06',
    variant: 'citation',
    name: 'Extrait littéraire',
    description: 'Présenter un passage d’une œuvre.',
    icon: 'ScrollText',
    accentColor: '#6D28D9',
    genres: ['manuels', 'romans', 'poesie', 'essais'],
    keywords: ['extrait', 'œuvre', 'texte', 'passage'],
    defaultLayout: 'asymmetric',
    isNew: true,
    sampleTitle: 'Extrait littéraire',
    sampleBody: 'Passage sélectionné pour sa valeur stylistique, narrative ou thématique.',
    sampleReference: 'Chapitre III, édition de référence',
  },
  {
    index: 54,
    familyId: 'F06',
    variant: 'etude-de-cas',
    name: 'Analyse de texte',
    description: 'Organiser une analyse littéraire.',
    icon: 'ScanText',
    accentColor: '#991B1B',
    genres: ['manuels', 'essais', 'philosophie'],
    keywords: ['analyse', 'texte', 'commentaire', 'axes'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Analyse méthodique du texte',
    sampleBody: 'Problématique, mouvements du texte et procédés majeurs.',
    zones: [
      { id: 'z1', label: 'Axe 1 · Construction', content: 'Progression thématique et structure énonciative.', role: 'text' },
      { id: 'z2', label: 'Axe 2 · Écriture', content: 'Rythme, tonalité et champs sémantiques.', role: 'text' },
    ],
  },
  {
    index: 55,
    familyId: 'F06',
    variant: 'vocabulaire',
    name: 'Procédé stylistique',
    description: 'Présenter une figure de style ou un procédé littéraire.',
    icon: 'Feather',
    accentColor: '#9333EA',
    genres: ['manuels', 'poesie', 'essais'],
    keywords: ['figure de style', 'métaphore', 'procédé', 'rhétorique'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Procédé stylistique',
    sampleBody: 'Définition du procédé, exemple tiré du texte et effet produit sur le lecteur.',
    zones: [
      { id: 'z1', label: 'Définition & Exemple', content: 'La métaphore rapproche deux réalités sans outil de comparaison.', role: 'text' },
      { id: 'z2', label: 'Effet produit', content: 'Crée une image poétique forte et saisissante.', role: 'meta' },
    ],
  },
  {
    index: 56,
    familyId: 'F06',
    variant: 'saviez-vous',
    name: 'Portrait de personnage',
    description: 'Présenter les caractéristiques d’un personnage.',
    icon: 'SquareUser',
    accentColor: '#B45309',
    genres: ['romans', 'enfants', 'bd', 'manuels'],
    keywords: ['personnage', 'portrait', 'traits', 'rôle'],
    defaultLayout: 'magazine',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Portrait du personnage',
    sampleBody: 'Traits distinctifs, tempérament, rôle dans l’intrigue et relations clés.',
    zones: [
      { id: 'z1', label: 'Identité', content: 'Nom, origine, fonction dans le récit.', role: 'meta' },
      { id: 'z2', label: 'Caractère', content: 'Qualités, failles et ligne directrice.', role: 'text' },
    ],
  },
  {
    index: 57,
    familyId: 'F06',
    variant: 'chronologie',
    name: 'Portrait d’auteur',
    description: 'Présenter la biographie et le parcours d’un écrivain.',
    icon: 'UserCheck',
    accentColor: '#4338CA',
    genres: ['manuels', 'histoire', 'essais', 'poesie'],
    keywords: ['auteur', 'écrivain', 'biographie', 'œuvres'],
    defaultLayout: 'magazine',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Portrait d’auteur',
    sampleBody: 'Dates clés, courant littéraire et œuvres majeures à connaître.',
    zones: [
      { id: 'z1', label: 'Repères (1802–1885)', content: 'Parcours intellectuel et engagements majeurs.', role: 'meta' },
      { id: 'z2', label: 'Œuvres phares', content: 'Titres emblématiques et apport stylistique.', role: 'text' },
    ],
  },
  {
    index: 58,
    familyId: 'F06',
    variant: 'etude-de-cas',
    name: 'Analyse de personnage',
    description: 'Présenter la psychologie, les motivations et l’évolution d’un personnage.',
    icon: 'Brain',
    accentColor: '#6D28D9',
    genres: ['romans', 'psychologie', 'manuels', 'essais'],
    keywords: ['psychologie', 'évolution', 'motivations', 'arc'],
    defaultLayout: 'timeline',
    isNew: true,
    sampleTitle: 'Évolution psychologique du personnage',
    sampleBody: 'État initial, conflit intérieur et transformation au fil du récit.',
    zones: [
      { id: 'z1', label: 'Désir initial', content: 'Motivation profonde au début de l’histoire.', role: 'step' },
      { id: 'z2', label: 'Crise & dilemme', content: 'Épreuve révélatrice et bascule intérieure.', role: 'step' },
      { id: 'z3', label: 'Métamorphose', content: 'Ce qui a changé chez le personnage à la fin.', role: 'step' },
    ],
  },
  {
    index: 59,
    familyId: 'F06',
    variant: 'vocabulaire',
    name: 'Champ lexical',
    description: 'Présenter un ensemble de mots et leur relation.',
    icon: 'Network',
    accentColor: '#0F766E',
    genres: ['manuels', 'poesie', 'enfants'],
    keywords: ['champ lexical', 'mots', 'thème', 'réseau'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Champ lexical dominant',
    sampleBody: 'Regroupement des termes clés structurant l’atmosphère du passage.',
    zones: [
      { id: 'z1', label: 'Noms & Adjectifs', content: 'Clarté, aube, scintillant, horizon, lumineux…', role: 'text' },
      { id: 'z2', label: 'Verbes & Effet', content: 'Éclairer, rayonner — suggère l’espoir et l’ouverture.', role: 'meta' },
    ],
  },
  {
    index: 60,
    familyId: 'F06',
    variant: 'synthese',
    name: 'Commentaire littéraire',
    description: 'Présenter une interprétation structurée d’un texte.',
    icon: 'FileText',
    accentColor: '#334155',
    genres: ['manuels', 'essais', 'philosophie'],
    keywords: ['commentaire', 'interprétation', 'plan détaillé'],
    defaultLayout: 'numbered-steps',
    isNew: true,
    sampleTitle: 'Commentaire littéraire structuré',
    sampleBody: 'Introduction · Développement en deux axes · Conclusion synthétique.',
  },

  // FAMILLE 07 — SCIENCES, MATHÉMATIQUES ET TECHNIQUES (61–70)
  {
    index: 61,
    familyId: 'F07',
    variant: 'formule',
    name: 'Équation',
    description: 'Présenter une équation avec ses éléments.',
    icon: 'Sigma',
    accentColor: '#0369A1',
    genres: ['sciences', 'manuels', 'technique'],
    keywords: ['équation', 'algèbre', 'inconnue', 'égalité'],
    defaultLayout: 'equation-box',
    sampleTitle: 'Équation caractéristique',
    sampleBody: 'a·x² + b·x + c = 0   (avec a ≠ 0)',
    zones: [
      { id: 'z1', label: 'Équation', content: 'Δ = b² - 4ac', role: 'formula' },
      { id: 'z2', label: 'Paramètres', content: 'a, b, c ∈ ℝ — Discriminant réel Δ', role: 'meta' },
    ],
  },
  {
    index: 62,
    familyId: 'F07',
    variant: 'formule',
    name: 'Formule scientifique',
    description: 'Présenter une formule avec ses variables.',
    icon: 'Atom',
    accentColor: '#0284C7',
    genres: ['sciences', 'manuels', 'technique'],
    keywords: ['formule', 'physique', 'chimie', 'variables'],
    defaultLayout: 'equation-box',
    isNew: true,
    sampleTitle: 'Formule scientifique',
    sampleBody: 'P · V = n · R · T  — Loi des gaz parfaits.',
    zones: [
      { id: 'z1', label: 'Expression', content: 'P · V = n · R · T', role: 'formula' },
      { id: 'z2', label: 'Variables', content: 'P (Pa) · V (m³) · n (mol) · T (K)', role: 'meta' },
    ],
  },
  {
    index: 63,
    familyId: 'F07',
    variant: 'methode',
    name: 'Calcul détaillé',
    description: 'Organiser un calcul étape par étape.',
    icon: 'ListChecks',
    accentColor: '#4F46E5',
    genres: ['sciences', 'manuels', 'economie', 'technique'],
    keywords: ['calcul', 'étapes', 'application numérique', 'détail'],
    defaultLayout: 'numbered-steps',
    isNew: true,
    sampleTitle: 'Calcul détaillé pas à pas',
    sampleBody: 'Expression littérale → Substitution numérique → Résultat avec chiffres significatifs.',
    zones: [
      { id: 'z1', label: '1. Formule littérale', content: 'v = d / Δt', role: 'formula' },
      { id: 'z2', label: '2. Application numérique', content: 'v = 150 m / 12 s', role: 'step' },
      { id: 'z3', label: '3. Résultat', content: 'v = 12,5 m·s⁻¹', role: 'formula' },
    ],
  },
  {
    index: 64,
    familyId: 'F07',
    variant: 'memo',
    name: 'Tableau de données',
    description: 'Afficher des données structurées.',
    icon: 'Table2',
    accentColor: '#0F766E',
    genres: ['sciences', 'economie', 'gestion', 'technique', 'manuels'],
    keywords: ['tableau', 'données', 'mesures', 'valeurs'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Tableau des mesures & valeurs',
    sampleBody: 'Synthèse structurée des relevés expérimentaux ou statistiques.',
    zones: [
      { id: 'z1', label: 'Paramètre A (t = 0 → 10 s)', content: '0,0 · 2,4 · 4,9 · 7,3 · 9,8', role: 'text' },
      { id: 'z2', label: 'Paramètre B (écart)', content: '± 0,05 unité SI (incertitude type)', role: 'meta' },
    ],
  },
  {
    index: 65,
    familyId: 'F07',
    variant: 'etude-de-cas',
    name: 'Graphique',
    description: 'Afficher des représentations statistiques ou scientifiques.',
    icon: 'ChartLine',
    accentColor: '#2563EB',
    genres: ['sciences', 'economie', 'gestion', 'magazines'],
    keywords: ['graphique', 'courbe', 'statistique', 'diagramme'],
    defaultLayout: 'magazine',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Analyse graphique & tendances',
    sampleBody: 'Lecture commentée de l’évolution des courbes et points d’inflexion.',
    zones: [
      { id: 'z1', label: 'Tendance (+24 %)', content: 'Croissance régulière observée sur les trois périodes.', role: 'text' },
      { id: 'z2', label: 'Seuil critique', content: 'Point d’équilibre atteint au palier 3.', role: 'meta' },
    ],
  },
  {
    index: 66,
    familyId: 'F07',
    variant: 'experience',
    name: 'Schéma explicatif',
    description: 'Représenter visuellement un mécanisme.',
    icon: 'Workflow',
    accentColor: '#0891B2',
    genres: ['sciences', 'technique', 'manuels', 'guides'],
    keywords: ['schéma', 'mécanisme', 'flux', 'diagramme'],
    defaultLayout: 'timeline',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Schéma explicatif du mécanisme',
    sampleBody: 'Entrée du système → Transformation → Sortie régulée.',
    zones: [
      { id: 'z1', label: 'Entrée', content: 'Signal / énergie initiale captée.', role: 'node' },
      { id: 'z2', label: 'Traitement', content: 'Conversion et régulation interne.', role: 'node' },
      { id: 'z3', label: 'Sortie', content: 'Effet produit et rétroaction.', role: 'node' },
    ],
  },
  {
    index: 67,
    familyId: 'F07',
    variant: 'experience',
    name: 'Protocole expérimental',
    description: 'Présenter les étapes d’une expérience.',
    icon: 'FlaskConical',
    accentColor: '#0D9488',
    genres: ['sciences', 'manuels', 'technique'],
    keywords: ['protocole', 'expérience', 'tp', 'laboratoire'],
    defaultLayout: 'numbered-steps',
    sampleTitle: 'Protocole expérimental',
    sampleBody: 'Matériel · Sécurité · Étapes de manipulation · Relevé des mesures.',
    zones: [
      { id: 'z1', label: 'Matériel requis', content: 'Éprouvette, capteur étalonné, solution témoin.', role: 'meta' },
      { id: 'z2', label: 'Manipulation', content: '1. Calibrer · 2. Mesurer · 3. Noter les écarts.', role: 'step' },
    ],
  },
  {
    index: 68,
    familyId: 'F07',
    variant: 'experience',
    name: 'Observation scientifique',
    description: 'Organiser les observations et résultats.',
    icon: 'Eye',
    accentColor: '#0369A1',
    genres: ['sciences', 'manuels', 'naturel' as never],
    keywords: ['observation', 'résultats', 'interprétation', 'mesure'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Observation & Interprétation',
    sampleBody: 'Distinction rigoureuse entre les faits observés et leur interprétation théorique.',
    zones: [
      { id: 'z1', label: 'Faits observés', content: 'Changement mesurable sans hypothèse hâtive.', role: 'text' },
      { id: 'z2', label: 'Interprétation', content: 'Modèle scientifique rendant compte des faits.', role: 'text' },
    ],
  },
  {
    index: 69,
    familyId: 'F07',
    variant: 'vocabulaire',
    name: 'Classification',
    description: 'Présenter des catégories et leurs caractéristiques.',
    icon: 'FolderTree',
    accentColor: '#15803D',
    genres: ['sciences', 'manuels', 'dictionnaires', 'technique'],
    keywords: ['classification', 'taxonomie', 'catégories', 'critères'],
    defaultLayout: 'family-tree',
    isNew: true,
    sampleTitle: 'Classification méthodique',
    sampleBody: 'Arborescence des catégories et critères distinctifs.',
    zones: [
      { id: 'z1', label: 'Ensemble principal', content: 'Critère fédérateur', role: 'node' },
      { id: 'z2', label: 'Sous-groupe A', content: 'Propriété spécifique 1', role: 'node' },
      { id: 'z3', label: 'Sous-groupe B', content: 'Propriété spécifique 2', role: 'node' },
    ],
  },
  {
    index: 70,
    familyId: 'F07',
    variant: 'chronologie',
    name: 'Chronologie scientifique',
    description: 'Représenter une succession d’événements ou de découvertes.',
    icon: 'History',
    accentColor: '#92400E',
    genres: ['sciences', 'histoire', 'manuels', 'magazines'],
    keywords: ['chronologie', 'découvertes', 'histoire des sciences', 'dates'],
    defaultLayout: 'timeline',
    sampleTitle: 'Chronologie des découvertes',
    sampleBody: 'Les jalons majeurs qui ont transformé la discipline.',
    zones: [
      { id: 'z1', label: '1687', content: 'Formulation des lois classiques du mouvement.', role: 'step' },
      { id: 'z2', label: '1905', content: 'Publication de la relativité restreinte.', role: 'step' },
      { id: 'z3', label: '1953', content: 'Découverte de la structure en double hélice.', role: 'step' },
    ],
  },

  // FAMILLE 08 — LIVRES PRATIQUES ET PROFESSIONNELS (71–80)
  {
    index: 71,
    familyId: 'F08',
    variant: 'checklist',
    name: 'Liste de contrôle',
    description: 'Proposer une checklist.',
    icon: 'SquareCheck',
    accentColor: '#15803D',
    genres: ['guides', 'gestion', 'technique', 'voyage', 'cuisine'],
    keywords: ['checklist', 'liste de contrôle', 'cocher', 'vérification'],
    defaultLayout: 'checklist',
    sampleTitle: 'Check-list de vérification',
    sampleBody: '□ Étape 1 vérifiée\n□ Étape 2 complétée\n□ Contrôle final validé',
    zones: [
      { id: 'z1', label: 'Préparation', content: 'Réunir tous les documents et outils requis.', role: 'option' },
      { id: 'z2', label: 'Exécution', content: 'Contrôler chaque point de passage critique.', role: 'option' },
      { id: 'z3', label: 'Validation', content: 'Archiver la version finale approuvée.', role: 'option' },
    ],
  },
  {
    index: 72,
    familyId: 'F08',
    variant: 'methode',
    name: 'Procédure étape par étape',
    description: 'Présenter une méthode.',
    icon: 'ListOrdered',
    accentColor: '#7C3AED',
    genres: ['guides', 'technique', 'formation', 'gestion'],
    keywords: ['procédure', 'étapes', 'méthode', 'pas à pas'],
    defaultLayout: 'numbered-steps',
    sampleTitle: 'Procédure étape par étape',
    sampleBody: '1. Préparer l’environnement\n2. Exécuter l’opération\n3. Vérifier le résultat',
  },
  {
    index: 73,
    familyId: 'F08',
    variant: 'activite',
    name: 'Tutoriel',
    description: 'Organiser une explication pratique illustrée.',
    icon: 'SquarePlay',
    accentColor: '#0284C7',
    genres: ['guides', 'technique', 'formation', 'cuisine', 'enfants'],
    keywords: ['tutoriel', 'atelier', 'guide', 'illustré'],
    defaultLayout: 'numbered-steps',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Tutoriel pratique guidé',
    sampleBody: 'Durée : 15 min · Niveau : Accessible · Résultat concret garanti.',
    zones: [
      { id: 'z1', label: 'Action 1', content: 'Positionner l’élément principal selon le repère.', role: 'step' },
      { id: 'z2', label: 'Action 2', content: 'Ajuster les paramètres et tester immédiatement.', role: 'step' },
    ],
  },
  {
    index: 74,
    familyId: 'F08',
    variant: 'checklist',
    name: 'Plan d’action',
    description: 'Organiser des actions à accomplir.',
    icon: 'Target',
    accentColor: '#059669',
    genres: ['gestion', 'developpement-personnel', 'guides', 'economie'],
    keywords: ['plan d’action', 'priorités', 'objectifs', 'échéances'],
    defaultLayout: 'timeline',
    isNew: true,
    sampleTitle: 'Plan d’action opérationnel',
    sampleBody: 'Actions prioritaires, responsables et échéances mesurables.',
    zones: [
      { id: 'z1', label: 'Court terme (J+7)', content: 'Cadrage et lancement des actions immédiates.', role: 'step' },
      { id: 'z2', label: 'Moyen terme (J+30)', content: 'Déploiement et suivi des indicateurs.', role: 'step' },
    ],
  },
  {
    index: 75,
    familyId: 'F08',
    variant: 'memo',
    name: 'Fiche pratique',
    description: 'Résumer les informations nécessaires pour effectuer une tâche.',
    icon: 'FileBadge',
    accentColor: '#CA8A04',
    genres: ['guides', 'formation', 'gestion', 'technique'],
    keywords: ['fiche pratique', 'mémo', 'synthèse', 'outils'],
    defaultLayout: 'two-columns',
    sampleTitle: 'Fiche pratique express',
    sampleBody: 'L’essentiel à garder sous la main au moment d’agir.',
    zones: [
      { id: 'z1', label: 'Points clés', content: '3 réflexes indispensables pour réussir.', role: 'text' },
      { id: 'z2', label: 'Ressources', content: 'Outils, contacts ou modèles associés.', role: 'meta' },
    ],
  },
  {
    index: 76,
    familyId: 'F08',
    variant: 'auto-evaluation',
    name: 'Modèle à remplir',
    description: 'Proposer un document réutilisable.',
    icon: 'ClipboardPen',
    accentColor: '#4F46E5',
    genres: ['guides', 'formation', 'developpement-personnel', 'gestion', 'manuels'],
    keywords: ['modèle', 'à remplir', 'formulaire', 'canevas'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Canevas à compléter',
    sampleBody: 'Objectif : ________________\nActions : ________________\nBilan : ________________',
    zones: [
      { id: 'z1', label: 'Champ 1 · Constat', content: '________________________________________', role: 'text' },
      { id: 'z2', label: 'Champ 2 · Décision', content: '________________________________________', role: 'text' },
    ],
  },
  {
    index: 77,
    familyId: 'F08',
    variant: 'etude-de-cas',
    name: 'Tableau comparatif',
    description: 'Comparer des produits, méthodes ou solutions.',
    icon: 'Columns2',
    accentColor: '#1E40AF',
    genres: ['guides', 'magazines', 'economie', 'catalogues', 'technique'],
    keywords: ['comparatif', 'solutions', 'critères', 'avantages'],
    defaultLayout: 'comparison',
    isNew: true,
    sampleTitle: 'Tableau comparatif des solutions',
    sampleBody: 'Critères objectifs pour choisir l’option la mieux adaptée.',
    zones: [
      { id: 'z1', label: 'Option Standard', content: 'Coût maîtrisé · Mise en place immédiate.', role: 'text' },
      { id: 'z2', label: 'Option Avancée', content: 'Personnalisation étendue · Hautes performances.', role: 'text' },
    ],
  },
  {
    index: 78,
    familyId: 'F08',
    variant: 'regle',
    name: 'Fiche technique',
    description: 'Présenter des caractéristiques techniques.',
    icon: 'Cpu',
    accentColor: '#334155',
    genres: ['technique', 'catalogues', 'guides', 'sciences'],
    keywords: ['fiche technique', 'spécifications', 'normes', 'dimensions'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Fiche technique & spécifications',
    sampleBody: 'Caractéristiques normalisées, tolérances et recommandations d’usage.',
    zones: [
      { id: 'z1', label: 'Spécifications', content: 'Format · Capacité · Rendement · Norme ISO', role: 'meta' },
      { id: 'z2', label: 'Conditions d’emploi', content: 'Plage optimale d’utilisation et maintenance.', role: 'text' },
    ],
  },
  {
    index: 79,
    familyId: 'F08',
    variant: 'etude-de-cas',
    name: 'Étude de rentabilité',
    description: 'Organiser des données économiques et financières.',
    icon: 'TrendingUp',
    accentColor: '#047857',
    genres: ['economie', 'gestion', 'formation'],
    keywords: ['rentabilité', 'budget', 'marge', 'roi', 'finance'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Étude économique & rentabilité',
    sampleBody: 'Investissement initial, coûts récurrents et seuil de rentabilité.',
    zones: [
      { id: 'z1', label: 'Coûts & Investissement', content: 'Charges fixes + charges variables estimées.', role: 'text' },
      { id: 'z2', label: 'Retour attendu', content: 'Point mort atteint à M+8 · Marge nette +18 %.', role: 'meta' },
    ],
  },
  {
    index: 80,
    familyId: 'F08',
    variant: 'plan-seance',
    name: 'Planification',
    description: 'Présenter un calendrier ou un programme d’action.',
    icon: 'CalendarDays',
    accentColor: '#0369A1',
    genres: ['gestion', 'guides', 'voyage', 'formation'],
    keywords: ['planification', 'calendrier', 'jalons', 'planning'],
    defaultLayout: 'timeline',
    isNew: true,
    sampleTitle: 'Calendrier & jalons du projet',
    sampleBody: 'Organisation chronologique des livrables et points de contrôle.',
    zones: [
      { id: 'z1', label: 'Semaine 1–2', content: 'Préparation, cadrage et validation initiale.', role: 'step' },
      { id: 'z2', label: 'Semaine 3–6', content: 'Production principale et revues intermédiaires.', role: 'step' },
      { id: 'z3', label: 'Semaine 7', content: 'Tests finaux et livraison.', role: 'step' },
    ],
  },

  // FAMILLE 09 — HISTOIRES, ROMANS ET NARRATION (81–90)
  {
    index: 81,
    familyId: 'F09',
    variant: 'citation',
    name: 'Ouverture de chapitre',
    description: 'Créer une introduction visuelle à un chapitre de roman.',
    icon: 'BookOpenCheck',
    accentColor: '#4C1D95',
    genres: ['romans', 'poesie', 'histoire', 'enfants'],
    keywords: ['chapitre', 'ouverture', 'roman', 'incipit'],
    defaultLayout: 'pull-quote',
    isNew: true,
    sampleTitle: 'Chapitre I — L’Aube sur le port',
    sampleBody: '« Il est des matins où la brume semble retenir le souffle même du monde. »',
    sampleReference: 'Lieu : Le Havre · Saison : Automne',
  },
  {
    index: 82,
    familyId: 'F09',
    variant: 'citation',
    name: 'Extrait narratif',
    description: 'Mettre en valeur un passage important.',
    icon: 'Feather',
    accentColor: '#6D28D9',
    genres: ['romans', 'histoire', 'essais', 'enfants'],
    keywords: ['extrait', 'récit', 'scène', 'narration'],
    defaultLayout: 'asymmetric',
    isNew: true,
    sampleTitle: 'Passage clé du récit',
    sampleBody: 'Moment charnière où le destin des protagonistes bascule irrémédiablement.',
  },
  {
    index: 83,
    familyId: 'F09',
    variant: 'remarque',
    name: 'Dialogue',
    description: 'Présenter une conversation entre personnages.',
    icon: 'MessagesSquare',
    accentColor: '#7C3AED',
    genres: ['romans', 'enfants', 'bd', 'manuels'],
    keywords: ['dialogue', 'répliques', 'conversation', 'théâtre'],
    defaultLayout: 'dialogue',
    isNew: true,
    sampleTitle: 'Échange entre personnages',
    sampleBody: '— Êtes-vous certain de vouloir partir avant l’aube ?\n— Plus que jamais, répondit-elle.',
    zones: [
      { id: 'z1', label: 'Clara', content: '« Vous savez bien que ce chemin n’apparaît sur aucune carte. »', role: 'speaker' },
      { id: 'z2', label: 'Julien', content: '« Raison de plus pour partir avant le lever du jour. »', role: 'speaker' },
    ],
  },
  {
    index: 84,
    familyId: 'F09',
    variant: 'citation',
    name: 'Monologue intérieur',
    description: 'Représenter les pensées d’un personnage.',
    icon: 'Cloud',
    accentColor: '#475569',
    genres: ['romans', 'psychologie', 'poesie'],
    keywords: ['monologue', 'pensées', 'introspection', 'flux'],
    defaultLayout: 'pull-quote',
    isNew: true,
    sampleTitle: 'Pensées intérieures',
    sampleBody: 'Et si tout ce que je croyais savoir n’était qu’un reflet de mes propres craintes ?',
  },
  {
    index: 85,
    familyId: 'F09',
    variant: 'citation',
    name: 'Lettre ou journal intime',
    description: 'Présenter une lettre ou une page de journal.',
    icon: 'Mail',
    accentColor: '#92400E',
    genres: ['romans', 'histoire', 'religieux'],
    keywords: ['lettre', 'correspondance', 'journal intime', 'manuscrit'],
    defaultLayout: 'asymmetric',
    isNew: true,
    sampleTitle: 'Lettre du 14 octobre',
    sampleBody: 'Mon cher ami,\nJe t’écris à la lueur d’une lampe alors que la pluie bat les volets…',
    sampleFooter: 'Bien à toi, — H.',
  },
  {
    index: 86,
    familyId: 'F09',
    variant: 'chronologie',
    name: 'Flashback',
    description: 'Signaler un retour dans le passé.',
    icon: 'Rewind',
    accentColor: '#78350F',
    genres: ['romans', 'bd', 'histoire'],
    keywords: ['flashback', 'souvenir', 'passé', 'analepse'],
    defaultLayout: 'asymmetric',
    isNew: true,
    sampleTitle: 'Retour en arrière — Dix ans plus tôt',
    sampleBody: 'Souvenir fondateur éclairant les motivations actuelles du narrateur.',
  },
  {
    index: 87,
    familyId: 'F09',
    variant: 'remarque',
    name: 'Changement de scène',
    description: 'Créer une transition narrative.',
    icon: 'Sparkle',
    accentColor: '#5B21B6',
    genres: ['romans', 'bd', 'enfants'],
    keywords: ['transition', 'scène', 'ellipse', 'séparateur'],
    defaultLayout: 'pull-quote',
    isNew: true,
    sampleTitle: 'Transition — Pendant ce temps, à Lyon',
    sampleBody: 'Ellipse temporelle ou changement de point de vue entre deux séquences.',
  },
  {
    index: 88,
    familyId: 'F09',
    variant: 'saviez-vous',
    name: 'Présentation de personnage',
    description: 'Présenter un personnage et ses caractéristiques.',
    icon: 'User',
    accentColor: '#6D28D9',
    genres: ['romans', 'enfants', 'bd'],
    keywords: ['fiche personnage', 'protagoniste', 'héros', 'rôle'],
    defaultLayout: 'magazine',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Fiche personnage',
    sampleBody: 'Âge, origine, objectif secret et alliés dans l’histoire.',
    zones: [
      { id: 'z1', label: 'Traits principaux', content: 'Observateur, loyal, tenace.', role: 'meta' },
      { id: 'z2', label: 'Quête', content: 'Retrouver l’archive disparue avant l’hiver.', role: 'text' },
    ],
  },
  {
    index: 89,
    familyId: 'F09',
    variant: 'chronologie',
    name: 'Chronologie narrative',
    description: 'Représenter les événements d’une histoire.',
    icon: 'Clock',
    accentColor: '#92400E',
    genres: ['romans', 'histoire', 'bd'],
    keywords: ['chronologie', 'intrigue', 'événements', 'arc narratif'],
    defaultLayout: 'timeline',
    sampleTitle: 'Chronologie de l’intrigue',
    sampleBody: 'Succession exacte des événements clés du récit.',
    zones: [
      { id: 'z1', label: 'Acte I', content: 'Élément déclencheur et départ du héros.', role: 'step' },
      { id: 'z2', label: 'Acte II', content: 'Péripéties et révélation centrale.', role: 'step' },
      { id: 'z3', label: 'Acte III', content: 'Affrontement final et dénouement.', role: 'step' },
    ],
  },
  {
    index: 90,
    familyId: 'F09',
    variant: 'chronologie',
    name: 'Arbre généalogique',
    description: 'Représenter les relations familiales entre personnages.',
    icon: 'GitFork',
    accentColor: '#7C2D12',
    genres: ['romans', 'histoire', 'religieux'],
    keywords: ['arbre généalogique', 'lignée', 'famille', 'dynastie'],
    defaultLayout: 'family-tree',
    complexity: 'avance',
    isNew: true,
    sampleTitle: 'Lignée & Arbre généalogique',
    sampleBody: 'Relations familiales et filiations sur trois générations.',
    zones: [
      { id: 'z1', label: 'Génération 1 (Aïeux)', content: 'Henri Valmont × Jeanne de Courcel', role: 'node' },
      { id: 'z2', label: 'Génération 2 (Enfants)', content: 'Arthur Valmont · Éléonore Valmont', role: 'node' },
      { id: 'z3', label: 'Génération 3 (Héritiers)', content: 'Camille · Lucas · Émile', role: 'node' },
    ],
  },

  // FAMILLE 10 — LIVRES ILLUSTRÉS, RELIGIEUX ET ÉDITORIAUX (91–100)
  {
    index: 91,
    familyId: 'F10',
    variant: 'exemple',
    name: 'Galerie d’images',
    description: 'Organiser plusieurs images avec légendes.',
    icon: 'Images',
    accentColor: '#0284C7',
    genres: ['magazines', 'voyage', 'catalogues', 'enfants', 'cuisine'],
    keywords: ['galerie', 'photos', 'légendes', 'grille'],
    defaultLayout: 'gallery',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Galerie visuelle commentée',
    sampleBody: 'Composition multi-cadres avec légendes descriptives harmonisées.',
    zones: [
      { id: 'z1', label: 'Fig. 1', content: 'Vue d’ensemble du site ou de l’objet.', role: 'image' },
      { id: 'z2', label: 'Fig. 2', content: 'Détail rapproché mettant en valeur la texture.', role: 'image' },
      { id: 'z3', label: 'Fig. 3', content: 'Mise en situation dans son environnement.', role: 'image' },
    ],
  },
  {
    index: 92,
    familyId: 'F10',
    variant: 'exemple',
    name: 'Image commentée',
    description: 'Présenter une image accompagnée d’explications.',
    icon: 'ImagePlus',
    accentColor: '#2563EB',
    genres: ['magazines', 'manuels', 'histoire', 'voyage', 'sciences'],
    keywords: ['image commentée', 'légende', 'analyse visuelle'],
    defaultLayout: 'magazine',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Document iconographique commenté',
    sampleBody: 'Analyse précise des détails visibles et contexte historique ou technique.',
    zones: [
      { id: 'z1', label: 'Visuel principal', content: 'Cadre illustration haute définition', role: 'image' },
      { id: 'z2', label: 'Décryptage', content: 'Observez au premier plan les éléments caractéristiques…', role: 'text' },
    ],
  },
  {
    index: 93,
    familyId: 'F10',
    variant: 'activite',
    name: 'Planche illustrée',
    description: 'Organiser plusieurs illustrations dans une composition.',
    icon: 'LayoutGrid',
    accentColor: '#9333EA',
    genres: ['enfants', 'bd', 'sciences', 'magazines', 'atlas'],
    keywords: ['planche', 'illustrations', 'encyclopédie', 'atlas'],
    defaultLayout: 'gallery',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Planche encyclopédique illustrée',
    sampleBody: 'Assemblage visuel thématique avec repères numérotés.',
    zones: [
      { id: 'z1', label: 'A · Vue globale', content: 'Organisation générale et proportions.', role: 'image' },
      { id: 'z2', label: 'B · Coupe détaillée', content: 'Structure interne et légendes clés.', role: 'image' },
    ],
  },
  {
    index: 94,
    familyId: 'F10',
    variant: 'chronologie',
    name: 'Carte géographique',
    description: 'Intégrer une carte avec ses indications.',
    icon: 'MapPin',
    accentColor: '#0F766E',
    genres: ['atlas', 'voyage', 'histoire', 'manuels', 'magazines'],
    keywords: ['carte', 'géographie', 'repères', 'itinéraire', 'échelle'],
    defaultLayout: 'magazine',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Carte & Repères géographiques',
    sampleBody: 'Localisation, échelle, orientation et légende structurée.',
    zones: [
      { id: 'z1', label: 'Zone cartographique', content: 'Nord ↑ · Échelle 1 : 250 000', role: 'image' },
      { id: 'z2', label: 'Légende des repères', content: '● Capitale · ▲ Sommet · — Axe principal', role: 'meta' },
    ],
  },
  {
    index: 95,
    familyId: 'F10',
    variant: 'citation',
    name: 'Verset ou passage sacré',
    description: 'Présenter un texte religieux avec sa référence.',
    icon: 'BookHeart',
    accentColor: '#854D0E',
    genres: ['religieux', 'histoire', 'philosophie'],
    keywords: ['verset', 'texte sacré', 'écriture', 'référence'],
    defaultLayout: 'pull-quote',
    isNew: true,
    sampleTitle: 'Passage sacré',
    sampleBody: '« Que la lumière éclaire les pas de celui qui cherche la sagesse avec droiture. »',
    sampleReference: 'Référence précise (Chapitre, verset)',
  },
  {
    index: 96,
    familyId: 'F10',
    variant: 'remarque',
    name: 'Explication religieuse',
    description: 'Organiser un commentaire ou une explication.',
    icon: 'Scroll',
    accentColor: '#4C1D24',
    genres: ['religieux', 'philosophie', 'histoire'],
    keywords: ['commentaire', 'exégèse', 'enseignement', 'méditation'],
    defaultLayout: 'two-columns',
    isNew: true,
    sampleTitle: 'Commentaire & Enseignement',
    sampleBody: 'Sens littéral, portée spirituelle et application dans la vie quotidienne.',
    zones: [
      { id: 'z1', label: 'Sens du passage', content: 'Contexte historique et signification du texte.', role: 'text' },
      { id: 'z2', label: 'Portée pratique', content: 'Enseignement à méditer et mettre en pratique.', role: 'meta' },
    ],
  },
  {
    index: 97,
    familyId: 'F10',
    variant: 'citation',
    name: 'Prière ou invocation',
    description: 'Présenter un texte de prière dans une composition adaptée.',
    icon: 'Sparkles',
    accentColor: '#B4833E',
    genres: ['religieux', 'poesie'],
    keywords: ['prière', 'invocation', 'bénédiction', 'recueillement'],
    defaultLayout: 'pull-quote',
    isNew: true,
    sampleTitle: 'Prière & Recueillement',
    sampleBody: 'Texte méditatif présenté avec des blancs respirants et une typographie recueillie.',
  },
  {
    index: 98,
    familyId: 'F10',
    variant: 'checklist',
    name: 'Recette',
    description: 'Organiser ingrédients, préparation, durée et illustration.',
    icon: 'UtensilsCrossed',
    accentColor: '#C2410C',
    genres: ['cuisine', 'guides', 'magazines'],
    keywords: ['recette', 'ingrédients', 'préparation', 'cuisson', 'plat'],
    defaultLayout: 'recipe',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Recette — Tarte fine aux pommes caramélisées',
    sampleBody: 'Une recette équilibrée distinguant ingrédients, temps de préparation et étapes.',
    zones: [
      { id: 'z1', label: 'Préparation · Cuisson', content: '20 min · 30 min · 4 pers. · Facile', role: 'meta' },
      { id: 'z2', label: 'Ingrédients', content: '• 4 pommes · 1 pâte feuilletée\n• 40 g beurre · 50 g sucre blond', role: 'list' },
      { id: 'z3', label: 'Préparation', content: '1. Préchauffer le four à 190 °C.\n2. Disposer les lamelles en rosace et dorer.', role: 'step' },
    ],
  },
  {
    index: 99,
    familyId: 'F10',
    variant: 'saviez-vous',
    name: 'Fiche biographique',
    description: 'Présenter la vie et les réalisations d’une personne.',
    icon: 'UserCheck',
    accentColor: '#1E3A8A',
    genres: ['histoire', 'magazines', 'manuels', 'religieux', 'sciences'],
    keywords: ['biographie', 'personnalité', 'parcours', 'réalisations'],
    defaultLayout: 'magazine',
    hasImage: true,
    isNew: true,
    sampleTitle: 'Fiche biographique',
    sampleBody: 'Origines, dates décisives et héritage majeur de la personnalité présentée.',
    zones: [
      { id: 'z1', label: 'Dates & Repères', content: 'Naissance · Formation · Distinctions majeures', role: 'meta' },
      { id: 'z2', label: 'Apport majeur', content: 'Synthèse des contributions marquantes à son domaine.', role: 'text' },
    ],
  },
  {
    index: 100,
    familyId: 'F10',
    variant: 'synthese',
    name: 'Conclusion éditoriale',
    description: 'Présenter une conclusion, une synthèse ou un message final.',
    icon: 'Flag',
    accentColor: '#334155',
    genres: ['manuels', 'essais', 'romans', 'religieux', 'guides', 'magazines'],
    keywords: ['conclusion', 'synthèse', 'message final', 'épilogue'],
    defaultLayout: 'asymmetric',
    sampleTitle: 'Conclusion & Message final',
    sampleBody: 'Synthèse finale des idées clés et ouverture vers les prochains chapitres.',
  },
];

interface StyleTemplateBlueprint {
  modelIndex: number;
  stylePreset: CalloutStylePreset;
  styleLabel: string;
  nameSuffix: string;
  description: string;
  aestheticTag: 'minimaliste' | 'illustre' | 'professionnel' | 'academique';
  layoutAdjust?: (base: EditorialLayoutVariant) => EditorialLayoutVariant;
  columns?: 1 | 2 | 3;
  styleOverrides?: EditorialStyleOverrides;
}

const TEN_STYLE_BLUEPRINTS: StyleTemplateBlueprint[] = [
  {
    modelIndex: 1,
    stylePreset: 'header-bar',
    styleLabel: '1. Bandeau coloré',
    nameSuffix: 'Bandeau éditorial',
    description: 'Titre intégré dans une bande horizontale contrastée sans bordure superflue.',
    aestheticTag: 'professionnel',
    columns: 1,
    styleOverrides: { shapeVariant: 'banner', shadowVariant: 'light' },
  },
  {
    modelIndex: 2,
    stylePreset: 'accent-left',
    styleLabel: '2. Barre latérale',
    nameSuffix: 'Barre latérale épurée',
    description: 'Accent graphique vertical sur le côté gauche avec respiration typographique.',
    aestheticTag: 'minimaliste',
    columns: 1,
    styleOverrides: { shapeVariant: 'sidebar', borderVariant: 'left' },
  },
  {
    modelIndex: 3,
    stylePreset: 'minimal-shadow',
    styleLabel: '3. Carte flottante',
    nameSuffix: 'Carte flottante',
    description: 'Composition indépendante sur fond pur avec ombre douce et repère net.',
    aestheticTag: 'minimaliste',
    columns: 1,
    styleOverrides: { shapeVariant: 'card', shadowVariant: 'medium' },
  },
  {
    modelIndex: 4,
    stylePreset: 'double-frame',
    styleLabel: '4. Cadre académique',
    nameSuffix: 'Cadre académique',
    description: 'Présentation classique et institutionnelle à double filet éditorial.',
    aestheticTag: 'academique',
    columns: 1,
    styleOverrides: { borderVariant: 'double', cornerOrnament: 'brackets' },
  },
  {
    modelIndex: 5,
    stylePreset: 'bookmark-tab',
    styleLabel: '5. Onglet marque-page',
    nameSuffix: 'Onglet marque-page',
    description: 'Étiquette positionnée sur le bord supérieur avec séparateur élégant.',
    aestheticTag: 'professionnel',
    columns: 1,
    styleOverrides: { shapeVariant: 'tab', separatorStyle: 'solid' },
  },
  {
    modelIndex: 6,
    stylePreset: 'dotted-sheet',
    styleLabel: '6. Fiche éditoriale',
    nameSuffix: 'Fiche structurée',
    description: 'Présentation structurée multi-zones façon carnet ou fiche de référence.',
    aestheticTag: 'academique',
    layoutAdjust: (base) => (base === 'standard' ? 'two-columns' : base),
    columns: 2,
    styleOverrides: { decorationPattern: 'dots', separatorStyle: 'dotted' },
  },
  {
    modelIndex: 7,
    stylePreset: 'classic',
    styleLabel: '7. Composition asymétrique',
    nameSuffix: 'Asymétrique décalée',
    description: 'Éléments disposés de manière décalée avec colonne d’en-tête contrastée.',
    aestheticTag: 'professionnel',
    layoutAdjust: () => 'asymmetric',
    columns: 2,
    styleOverrides: { shapeVariant: 'asymmetric', borderVariant: 'top' },
  },
  {
    modelIndex: 8,
    stylePreset: 'classic',
    styleLabel: '8. Style minimaliste',
    nameSuffix: 'Minimaliste typographique',
    description: 'Bordures discrètes, grands blancs et hiérarchie typographique dominante.',
    aestheticTag: 'minimaliste',
    columns: 1,
    styleOverrides: {
      borderVariant: 'thin',
      shadowVariant: 'none',
      bgColor: '#FFFFFF',
      letterSpacingPx: 0.2,
    },
  },
  {
    modelIndex: 9,
    stylePreset: 'split-pill',
    styleLabel: '9. Style magazine',
    nameSuffix: 'Composition magazine',
    description: 'Mise en page éditoriale expressive à colonnes et étiquette contrastée.',
    aestheticTag: 'illustre',
    layoutAdjust: (base) => (base === 'standard' ? 'magazine' : base),
    columns: 2,
    styleOverrides: { shapeVariant: 'pill', shadowVariant: 'light', uppercase: false },
  },
  {
    modelIndex: 10,
    stylePreset: 'badge',
    styleLabel: '10. Style illustré',
    nameSuffix: 'Illustré avec icône',
    description: 'Intégration d’icône, badge visuel et ornements décoratifs harmonisés.',
    aestheticTag: 'illustre',
    columns: 1,
    styleOverrides: {
      shapeVariant: 'rounded-rect',
      shadowVariant: 'medium',
      cornerOrnament: 'dots',
      separatorStyle: 'ornament',
    },
  },
];

// Compatibilité stricte avec les tests existants pour theoreme (#2), attention (#2) et definition (#1)
const LEGACY_COMPAT_OVERRIDES: Partial<
  Record<
    number,
    Partial<
      Record<
        number,
        {
          name?: string;
          stylePreset?: CalloutStylePreset;
          defaultTitle?: string;
          starterText?: string;
          layoutVariant?: EditorialLayoutVariant;
        }
      >
    >
  >
> = {
  11: {
    // Définition #1
    1: {
      name: 'Classique encadrée',
      stylePreset: 'classic',
      defaultTitle: 'Définition',
      starterText: 'Terme clé : énoncé précis, concis et sans ambiguïté de la notion.',
    },
  },
  14: {
    // Théorème / Propriété #2
    2: {
      name: 'Bandeau théorème',
      stylePreset: 'header-bar',
      defaultTitle: 'Théorème fondamental',
      starterText: 'Énoncé complet du théorème et conditions de validité.',
      layoutVariant: 'standard',
    },
  },
  41: {
    // Attention #2
    2: {
      name: 'Carte vigilance badge',
      stylePreset: 'badge',
      defaultTitle: 'Point de vigilance',
      starterText: 'Précaution particulière à prendre lors de cette étape.',
      layoutVariant: 'standard',
    },
  },
};

export const EDITORIAL_COMPONENTS_100: EditorialComponentDef[] = RAW_100_COMPONENTS.map((raw) => ({
  id: `C${String(raw.index).padStart(3, '0')}`,
  index: raw.index,
  familyId: raw.familyId,
  variant: raw.variant,
  name: raw.name,
  description: raw.description,
  editorialFunction: raw.description,
  keywords: raw.keywords,
  genres: raw.genres,
  accentColor: raw.accentColor,
  icon: raw.icon,
  complexity: raw.complexity ?? (raw.zones && raw.zones.length >= 3 ? 'avance' : raw.zones ? 'modere' : 'simple'),
  hasImage: Boolean(raw.hasImage),
  defaultLayout: raw.defaultLayout,
  sampleTitle: raw.sampleTitle,
  sampleBody: raw.sampleBody,
  sampleZones: raw.zones,
  sampleFooter: raw.sampleFooter,
  sampleReference: raw.sampleReference,
  isNew: raw.isNew,
  version: 1,
}));

function buildModelsForComponent(comp: EditorialComponentDef): EditorialModelVariant[] {
  return TEN_STYLE_BLUEPRINTS.map((bp) => {
    const compat = LEGACY_COMPAT_OVERRIDES[comp.index]?.[bp.modelIndex];
    const layoutVariant = compat?.layoutVariant ?? (bp.layoutAdjust ? bp.layoutAdjust(comp.defaultLayout) : comp.defaultLayout);
    const defaultTitle = compat?.defaultTitle ?? comp.sampleTitle;
    const starterText = compat?.starterText ?? comp.sampleBody;
    const stylePreset = compat?.stylePreset ?? bp.stylePreset;
    const zones: EditorialZoneItem[] | undefined = comp.sampleZones
      ? comp.sampleZones.map((z) => ({ ...z }))
      : layoutVariant === 'two-columns' || layoutVariant === 'asymmetric'
        ? [
            { id: `${comp.id}_m${bp.modelIndex}_z1`, label: 'Essentiel', content: starterText, role: 'text' },
            { id: `${comp.id}_m${bp.modelIndex}_z2`, label: 'Repère', content: 'Application ou précision clé.', role: 'meta' },
          ]
        : undefined;

    return {
      id: `${comp.id}_M${String(bp.modelIndex).padStart(2, '0')}`,
      componentId: comp.id,
      componentIndex: comp.index,
      familyId: comp.familyId,
      variant: comp.variant,
      modelIndex: bp.modelIndex,
      name: compat?.name ?? `${comp.name} — ${bp.nameSuffix}`,
      styleLabel: bp.styleLabel,
      description: bp.description,
      stylePreset,
      layoutVariant,
      defaultTitle,
      starterText,
      zones,
      columns: bp.columns ?? (layoutVariant === 'two-columns' || layoutVariant === 'comparison' ? 2 : 1),
      accentColor: comp.accentColor,
      styleOverrides: {
        iconName: comp.icon,
        numberLabel: bp.modelIndex === 8 ? `${String(comp.index).padStart(2, '0')}` : undefined,
        ...bp.styleOverrides,
      },
      hasImage: comp.hasImage,
      complexity: comp.complexity,
      aestheticTag: bp.aestheticTag,
      genres: comp.genres,
      footerNote: comp.sampleFooter,
      referenceText: comp.sampleReference,
    };
  });
}

export const ALL_EDITORIAL_MODELS_1000: EditorialModelVariant[] =
  EDITORIAL_COMPONENTS_100.flatMap((comp) => buildModelsForComponent(comp));

const MODELS_BY_COMPONENT_CACHE = new Map<string, EditorialModelVariant[]>();
for (const model of ALL_EDITORIAL_MODELS_1000) {
  const existing = MODELS_BY_COMPONENT_CACHE.get(model.componentId) ?? [];
  existing.push(model);
  MODELS_BY_COMPONENT_CACHE.set(model.componentId, existing);
}

export function getComponentById(componentId: string): EditorialComponentDef {
  return EDITORIAL_COMPONENTS_100.find((c) => c.id === componentId) ?? EDITORIAL_COMPONENTS_100[0];
}

export function getComponentForVariant(variant: CalloutVariant): EditorialComponentDef {
  return EDITORIAL_COMPONENTS_100.find((c) => c.variant === variant) ?? EDITORIAL_COMPONENTS_100[0];
}

export function getModelsForComponent(componentId: string): EditorialModelVariant[] {
  return MODELS_BY_COMPONENT_CACHE.get(componentId) ?? [];
}

export function detectBookGenreFromDoc(doc: BookDocument): BookGenreKey {
  const text = `${doc.title} ${doc.subtitle} ${doc.category}`.toLowerCase();
  if (/cuisine|recette|gastronomie|pâtisserie/.test(text)) return 'cuisine';
  if (/poésie|poème|haïku|vers/.test(text)) return 'poesie';
  if (/religieux|prière|bible|coran|théologie|catéchèse|spirituel/.test(text)) return 'religieux';
  if (/enfant|jeunesse|conte|album|coloriage/.test(text)) return 'enfants';
  if (/histoire|biographie|mémoires|chronique/.test(text)) return 'histoire';
  if (/science|math|physique|chimie|biologie|médecine/.test(text)) return 'sciences';
  if (/philosophie/.test(text)) return 'philosophie';
  if (/psychologie/.test(text)) return 'psychologie';
  if (/économie|finance|comptabilité/.test(text)) return 'economie';
  if (/gestion|management|entreprise|marketing/.test(text)) return 'gestion';
  if (/développement personnel|bien-être|coaching/.test(text)) return 'developpement-personnel';
  if (/voyage|tourisme|itinéraire/.test(text)) return 'voyage';
  if (/atlas|géographie|carte/.test(text)) return 'atlas';
  if (/dictionnaire|encyclopédie|glossaire/.test(text)) return 'dictionnaires';
  if (/bd|bande dessinée|manga|comics/.test(text)) return 'bd';
  if (/technique|ingénierie|informatique|code/.test(text)) return 'technique';
  if (/essai/.test(text)) return 'essais';

  const catMap: Partial<Record<ProjectCategory, BookGenreKey>> = {
    'livres-scolaires': 'manuels',
    'manuels-pedagogiques': 'manuels',
    'cahiers-exercices': 'manuels',
    litterature: 'romans',
    formation: 'formation',
    'guides-pratiques': 'guides',
    'livres-professionnels': 'gestion',
    magazines: 'magazines',
    catalogues: 'catalogues',
    'rapports-memoires': 'sciences',
    'presentations-visuelles': 'magazines',
    'documents-personnalises': 'guides',
  };
  return catMap[doc.category] ?? 'manuels';
}

export interface IntelligentSuggestionItem {
  component: EditorialComponentDef;
  reason: string;
  score: number;
}

export function getIntelligentSuggestions(
  doc: BookDocument,
  activePage?: ProjectedPage,
  selectedBlock?: FlowBlock
): IntelligentSuggestionItem[] {
  const genre = detectBookGenreFromDoc(doc);
  const pageText = [
    selectedBlock?.runs.map((r) => r.text).join(' ') ?? '',
    activePage?.flowSlices.map((b) => b.block.runs.map((r) => r.text).join(' ')).join(' ') ?? '',
  ]
    .join(' ')
    .toLowerCase();

  const rules: { test: RegExp; ids: string[]; reason: string }[] = [
    {
      test: /définition|signifie|on appelle|notion|concept/,
      ids: ['C011', 'C018', 'C019', 'C012'],
      reason: 'Votre page mentionne une définition ou un concept clé.',
    },
    {
      test: /=|∑|√|équation|formule|théorème|calcul|hypo/,
      ids: ['C015', 'C014', 'C016', 'C061', 'C063', 'C022'],
      reason: 'Contenu mathématique ou scientifique détecté.',
    },
    {
      test: /chapitre|personnage|il dit|répondit|monologue|lettre|histoire/,
      ids: ['C081', 'C082', 'C083', 'C088', 'C051', 'C089'],
      reason: 'Passage narratif ou littéraire détecté.',
    },
    {
      test: /ingrédient|recette|cuisson|four|minutes|plat/,
      ids: ['C098', 'C043', 'C044', 'C071'],
      reason: 'Contenu culinaire détecté.',
    },
    {
      test: /question|exercice|qcm|vrai|faux|corrig|note/,
      ids: ['C031', 'C033', 'C034', 'C038', 'C040'],
      reason: 'Activité d’entraînement ou d’évaluation détectée.',
    },
    {
      test: /attention|piège|erreur|risque|danger|éviter/,
      ids: ['C041', 'C042', 'C045', 'C046'],
      reason: 'Point de vigilance ou mise en garde détectée.',
    },
    {
      test: /prière|verset|sacré|dieu|foi|spirituel/,
      ids: ['C095', 'C096', 'C097', 'C052'],
      reason: 'Contenu religieux ou spirituel détecté.',
    },
  ];

  const scores = new Map<string, { score: number; reason: string }>();

  for (const comp of EDITORIAL_COMPONENTS_100) {
    if (comp.genres.includes(genre)) {
      scores.set(comp.id, {
        score: 20,
        reason: `Adapté au genre « ${BOOK_GENRE_OPTIONS.find((g) => g.id === genre)?.label ?? genre} ».`,
      });
    }
  }

  for (const rule of rules) {
    if (rule.test.test(pageText)) {
      rule.ids.forEach((id, i) => {
        const prev = scores.get(id)?.score ?? 0;
        scores.set(id, { score: prev + 45 - i * 4, reason: rule.reason });
      });
    }
  }

  const results: IntelligentSuggestionItem[] = [];
  for (const [id, meta] of scores.entries()) {
    const comp = getComponentById(id);
    results.push({ component: comp, reason: meta.reason, score: meta.score });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 12);
}

// Sous-bibliothèque d'éléments graphiques indépendants (§14)
export type GraphicSubCollectionId = 'formes' | 'separateurs' | 'titrage' | 'information' | 'decoratifs';

export interface GraphicSubAssetItem {
  id: string;
  collection: GraphicSubCollectionId;
  name: string;
  description: string;
  insertKind: 'shape' | 'icon' | 'text' | 'callout';
  shapeKind?: ShapeKind;
  iconName?: IconName;
  textSample?: string;
  defaultColor: string;
  widthMm: number;
  heightMm: number;
}

export const GRAPHIC_SUB_COLLECTIONS: { id: GraphicSubCollectionId; label: string; countLabel: string }[] = [
  { id: 'formes', label: 'Formes', countLabel: '15' },
  { id: 'separateurs', label: 'Séparateurs', countLabel: '8' },
  { id: 'titrage', label: 'Éléments de titrage', countLabel: '9' },
  { id: 'information', label: 'Éléments d’information', countLabel: '8' },
  { id: 'decoratifs', label: 'Éléments décoratifs', countLabel: '8' },
];

export const GRAPHIC_SUB_LIBRARY: GraphicSubAssetItem[] = [
  // Formes (15)
  { id: 'g-f1', collection: 'formes', name: 'Rectangle', description: 'Bloc géométrique net', insertKind: 'shape', shapeKind: 'rectangle', defaultColor: '#2563EB', widthMm: 55, heightMm: 28 },
  { id: 'g-f2', collection: 'formes', name: 'Cercle', description: 'Pastille circulaire pleine', insertKind: 'shape', shapeKind: 'circle', defaultColor: '#0891B2', widthMm: 30, heightMm: 30 },
  { id: 'g-f3', collection: 'formes', name: 'Ellipse', description: 'Ovale doux de mise en valeur', insertKind: 'shape', shapeKind: 'ellipse', defaultColor: '#7C3AED', widthMm: 50, heightMm: 26 },
  { id: 'g-f4', collection: 'formes', name: 'Triangle', description: 'Flèche ou repère directionnel', insertKind: 'shape', shapeKind: 'triangle', defaultColor: '#EA580C', widthMm: 32, heightMm: 28 },
  { id: 'g-f5', collection: 'formes', name: 'Polygone', description: 'Pentagone éditorial', insertKind: 'shape', shapeKind: 'pentagon', defaultColor: '#4F46E5', widthMm: 34, heightMm: 34 },
  { id: 'g-f6', collection: 'formes', name: 'Hexagone', description: 'Cellule modulaire scientifique', insertKind: 'shape', shapeKind: 'hexagon', defaultColor: '#0D9488', widthMm: 34, heightMm: 32 },
  { id: 'g-f7', collection: 'formes', name: 'Ruban', description: 'Bandeau ruban de titre', insertKind: 'shape', shapeKind: 'ribbon', defaultColor: '#B91C1C', widthMm: 72, heightMm: 18 },
  { id: 'g-f8', collection: 'formes', name: 'Étoile', description: 'Repère de mérite ou focus', insertKind: 'shape', shapeKind: 'star', defaultColor: '#D97706', widthMm: 26, heightMm: 26 },
  { id: 'g-f9', collection: 'formes', name: 'Bulle', description: 'Bulle de dialogue narrative', insertKind: 'shape', shapeKind: 'speech-bubble', defaultColor: '#2563EB', widthMm: 55, heightMm: 34 },
  { id: 'g-f10', collection: 'formes', name: 'Flèche', description: 'Connexion logique ou étape', insertKind: 'shape', shapeKind: 'arrow-right', defaultColor: '#0F766E', widthMm: 48, heightMm: 18 },
  { id: 'g-f11', collection: 'formes', name: 'Crochets', description: 'Encadrement typographique [ ]', insertKind: 'text', textSample: '[   ]', defaultColor: '#1E293B', widthMm: 26, heightMm: 18 },
  { id: 'g-f12', collection: 'formes', name: 'Accolades', description: 'Regroupement logique { }', insertKind: 'text', textSample: '{   }', defaultColor: '#1E293B', widthMm: 26, heightMm: 18 },
  { id: 'g-f13', collection: 'formes', name: 'Étiquettes', description: 'Étiquette de catégorie', insertKind: 'shape', shapeKind: 'badge', defaultColor: '#6366F1', widthMm: 46, heightMm: 14 },
  { id: 'g-f14', collection: 'formes', name: 'Pastilles', description: 'Pastille numérotée', insertKind: 'shape', shapeKind: 'circle', defaultColor: '#E11D48', widthMm: 16, heightMm: 16 },
  { id: 'g-f15', collection: 'formes', name: 'Formes organiques', description: 'Nuage ou forme libre douce', insertKind: 'shape', shapeKind: 'cloud', defaultColor: '#14B8A6', widthMm: 52, heightMm: 32 },

  // Séparateurs (8)
  { id: 'g-s1', collection: 'separateurs', name: 'Ligne simple', description: 'Filet horizontal fin', insertKind: 'shape', shapeKind: 'rectangle', defaultColor: '#64748B', widthMm: 140, heightMm: 1.5 },
  { id: 'g-s2', collection: 'separateurs', name: 'Ligne double', description: 'Double filet académique', insertKind: 'text', textSample: '════════════════════════════', defaultColor: '#1E3A5F', widthMm: 140, heightMm: 8 },
  { id: 'g-s3', collection: 'separateurs', name: 'Ligne pointillée', description: 'Séparation légère en points', insertKind: 'text', textSample: '• • • • • • • • • • • • • • •', defaultColor: '#64748B', widthMm: 130, heightMm: 8 },
  { id: 'g-s4', collection: 'separateurs', name: 'Ligne décorative', description: 'Filet centré avec losange', insertKind: 'text', textSample: '────── ◆ ──────', defaultColor: '#92400E', widthMm: 120, heightMm: 8 },
  { id: 'g-s5', collection: 'separateurs', name: 'Séparateur floral', description: 'Fleuron littéraire classique', insertKind: 'text', textSample: '❦   ❧   ❦', defaultColor: '#7C2D12', widthMm: 90, heightMm: 10 },
  { id: 'g-s6', collection: 'separateurs', name: 'Séparateur géométrique', description: 'Nœuds alignés sur ligne', insertKind: 'shape', shapeKind: 'timeline-node', defaultColor: '#2563EB', widthMm: 120, heightMm: 12 },
  { id: 'g-s7', collection: 'separateurs', name: 'Séparateur typographique', description: 'Astérisque triple de scène', insertKind: 'text', textSample: '*   *   *', defaultColor: '#334155', widthMm: 70, heightMm: 8 },
  { id: 'g-s8', collection: 'separateurs', name: 'Séparateur asymétrique', description: 'Vague graphique de transition', insertKind: 'shape', shapeKind: 'wave', defaultColor: '#0EA5E9', widthMm: 140, heightMm: 12 },

  // Éléments de titrage (9)
  { id: 'g-t1', collection: 'titrage', name: 'Numéro de chapitre', description: 'Grand numéro éditorial 01', insertKind: 'text', textSample: 'CHAPITRE 01', defaultColor: '#1E3A8A', widthMm: 64, heightMm: 16 },
  { id: 'g-t2', collection: 'titrage', name: 'Badge de section', description: 'Cartouche Section I', insertKind: 'shape', shapeKind: 'badge', defaultColor: '#4F46E5', widthMm: 52, heightMm: 14 },
  { id: 'g-t3', collection: 'titrage', name: 'Rubrique', description: 'Surtitre thématique en capitales', insertKind: 'text', textSample: 'DOSSIER THÉMATIQUE', defaultColor: '#991B1B', widthMm: 76, heightMm: 10 },
  { id: 'g-t4', collection: 'titrage', name: 'Onglet', description: 'Onglet de repérage latéral', insertKind: 'shape', shapeKind: 'process-box', defaultColor: '#0891B2', widthMm: 46, heightMm: 14 },
  { id: 'g-t5', collection: 'titrage', name: 'Bandeau', description: 'Bandeau plein format de titre', insertKind: 'shape', shapeKind: 'ribbon', defaultColor: '#1E293B', widthMm: 145, heightMm: 18 },
  { id: 'g-t6', collection: 'titrage', name: 'En-tête', description: 'Ligne d’en-tête éditoriale', insertKind: 'text', textSample: 'TITRE DE L’OUVRAGE · CHAPITRE', defaultColor: '#475569', widthMm: 140, heightMm: 10 },
  { id: 'g-t7', collection: 'titrage', name: 'Pied de page', description: 'Ligne de pied avec folio', insertKind: 'text', textSample: 'Collection Éditoriale — Page 12', defaultColor: '#64748B', widthMm: 140, heightMm: 10 },
  { id: 'g-t8', collection: 'titrage', name: 'Lettrine', description: 'Grande lettre initiale ornée', insertKind: 'text', textSample: 'L', defaultColor: '#991B1B', widthMm: 22, heightMm: 24 },
  { id: 'g-t9', collection: 'titrage', name: 'Initiale décorative', description: 'Monogramme encadré', insertKind: 'shape', shapeKind: 'rounded-rect', defaultColor: '#B4833E', widthMm: 24, heightMm: 24 },

  // Éléments d'information (8)
  { id: 'g-i1', collection: 'information', name: 'Icône', description: 'Icône éditoriale vectorielle', insertKind: 'icon', iconName: 'BookOpen', defaultColor: '#2563EB', widthMm: 18, heightMm: 18 },
  { id: 'g-i2', collection: 'information', name: 'Pictogramme', description: 'Pictogramme science ou méthode', insertKind: 'icon', iconName: 'Lightbulb', defaultColor: '#D97706', widthMm: 18, heightMm: 18 },
  { id: 'g-i3', collection: 'information', name: 'Badge', description: 'Pastille Niveau / Essentiel', insertKind: 'shape', shapeKind: 'badge', defaultColor: '#059669', widthMm: 40, heightMm: 12 },
  { id: 'g-i4', collection: 'information', name: 'Indicateur', description: 'Indicateur de progression', insertKind: 'icon', iconName: 'Target', defaultColor: '#4F46E5', widthMm: 18, heightMm: 18 },
  { id: 'g-i5', collection: 'information', name: 'Pastille de couleur', description: 'Repère chromatique rond', insertKind: 'shape', shapeKind: 'circle', defaultColor: '#DC2626', widthMm: 14, heightMm: 14 },
  { id: 'g-i6', collection: 'information', name: 'Étiquette', description: 'Étiquette mot-clé', insertKind: 'text', textSample: 'NOUVEAU', defaultColor: '#7C3AED', widthMm: 38, heightMm: 11 },
  { id: 'g-i7', collection: 'information', name: 'Repère', description: 'Repère marque-page', insertKind: 'icon', iconName: 'Bookmark', defaultColor: '#0891B2', widthMm: 18, heightMm: 18 },
  { id: 'g-i8', collection: 'information', name: 'Légende', description: 'Zone de légende d’image', insertKind: 'text', textSample: 'Fig. 1 — Légende descriptive de l’illustration.', defaultColor: '#475569', widthMm: 110, heightMm: 12 },

  // Éléments décoratifs (8)
  { id: 'g-d1', collection: 'decoratifs', name: 'Motif géométrique', description: 'Pyramide structurée', insertKind: 'shape', shapeKind: 'pyramid', defaultColor: '#4F46E5', widthMm: 46, heightMm: 42 },
  { id: 'g-d2', collection: 'decoratifs', name: 'Texture douce', description: 'Surface teintée arrondie', insertKind: 'shape', shapeKind: 'rounded-rect', defaultColor: '#F1F5F9', widthMm: 80, heightMm: 45 },
  { id: 'g-d3', collection: 'decoratifs', name: 'Filet ornemental', description: 'Double filet classique', insertKind: 'text', textSample: '──────── ✦ ────────', defaultColor: '#B4833E', widthMm: 110, heightMm: 10 },
  { id: 'g-d4', collection: 'decoratifs', name: 'Coin décoratif', description: 'Ornement d’angle classique', insertKind: 'text', textSample: '╔═══', defaultColor: '#854D0E', widthMm: 28, heightMm: 16 },
  { id: 'g-d5', collection: 'decoratifs', name: 'Ornement', description: 'Fleuron typographique central', insertKind: 'text', textSample: '❖', defaultColor: '#991B1B', widthMm: 18, heightMm: 18 },
  { id: 'g-d6', collection: 'decoratifs', name: 'Cadre', description: 'Cadre vide pour composition', insertKind: 'shape', shapeKind: 'rectangle', defaultColor: '#CBD5E1', widthMm: 95, heightMm: 60 },
  { id: 'g-d7', collection: 'decoratifs', name: 'Arrière-plan', description: 'Bloc de fond coloré', insertKind: 'shape', shapeKind: 'rounded-rect', defaultColor: '#EFF6FF', widthMm: 150, heightMm: 65 },
  { id: 'g-d8', collection: 'decoratifs', name: 'Illustration vectorielle', description: 'Soleil ou symbole vectoriel', insertKind: 'shape', shapeKind: 'sun', defaultColor: '#F59E0B', widthMm: 28, heightMm: 28 },
];
