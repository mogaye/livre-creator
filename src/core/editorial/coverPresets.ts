import type {
  BackCoverLayoutKind,
  BookDocument,
  BookIndexCustomEntry,
  BookStructureSettings,
  BookTocEntryOverride,
  CoverLayoutKind,
  ForewordPresetId,
  HowToUsePresetId,
  IndexPresetId,
  TocPresetId,
} from '../model/types';
import { createId } from '../model/defaults';
import { buildAlphabeticalIndex } from './editorialTools';
import { paginateDocument, type DocumentLayoutResult } from '../layout/paginator';

export interface CoverTemplatePreset {
  id: string;
  name: string;
  category: string;
  layoutKind: CoverLayoutKind;
  backLayoutKind: BackCoverLayoutKind;
  bg: string;
  accent: string;
  text: string;
  fontFamily: string;
  sampleTitle?: string;
  sampleEdition?: string;
  description: string;
  prefersImage?: boolean;
}

export const BACK_COVER_PRESETS: {
  id: BackCoverLayoutKind;
  name: string;
  desc: string;
}[] = [
  {
    id: 'parchment-split',
    name: 'Parchemin & Colonne double',
    desc: 'Résumé centré, citation italique et pied biographie + ISBN séparé.',
  },
  {
    id: 'midnight-press',
    name: 'Cadre Double & Presse',
    desc: 'Double filet fin, séparateurs losanges, résumé et échos de presse.',
  },
  {
    id: 'noir-excerpt',
    name: 'Extrait Littéraire & Presse',
    desc: 'Grand extrait d’ouverture, revue de presse et cartouche éditorial.',
  },
  {
    id: 'terracotta-quote',
    name: 'Grande Citation & Emblème',
    desc: 'Citation condensée XXL, résumé, biographie auteur et monogramme.',
  },
  {
    id: 'editorial-minimal',
    name: 'Éditorial Épuré',
    desc: 'Présentation simple avec filet d’accent et code-barres.',
  },
];

export const COVER_TEMPLATES: CoverTemplatePreset[] = [
  {
    id: 'ivory-classical',
    name: 'L’Écho du Silence',
    category: 'Classique · Littéraire',
    layoutKind: 'ivory-classical',
    backLayoutKind: 'parchment-split',
    bg: '#F5EFE4',
    accent: '#78716C',
    text: '#2D2B27',
    fontFamily: 'Cormorant Garamond',
    sampleTitle: 'L’Écho du Silence',
    sampleEdition: 'Roman',
    description: 'Papier ivoire fibrosé, grand titre sérif centré, filet fin et signature discrète.',
  },
  {
    id: 'noir-gold-line',
    name: 'Nuit Blanche',
    category: 'Roman · Noir & Or',
    layoutKind: 'noir-gold-line',
    backLayoutKind: 'noir-excerpt',
    bg: '#181816',
    accent: '#B8965A',
    text: '#F9F8F6',
    fontFamily: 'Playfair Display',
    sampleTitle: 'Nuit Blanche',
    sampleEdition: 'Roman',
    description: 'Noir mat profond, filet doré supérieur, auteur espacé et titrage blanc lumineux.',
  },
  {
    id: 'cobalt-serif',
    name: 'Murmures',
    category: 'Éditorial · Bleu Cobalt',
    layoutKind: 'cobalt-serif',
    backLayoutKind: 'parchment-split',
    bg: '#F4EFE6',
    accent: '#113C7A',
    text: '#113C7A',
    fontFamily: 'Bodoni Moda',
    sampleTitle: 'Murmures',
    sampleEdition: 'Roman',
    description: 'Sérif élancé bleu outremer sur papier crème avec cartouche encadré par deux filets.',
  },
  {
    id: 'midnight-poetic',
    name: 'L’Heure Bleue',
    category: 'Poésie · Nuit Indigo',
    layoutKind: 'midnight-poetic',
    backLayoutKind: 'midnight-press',
    bg: '#0F1F3D',
    accent: '#C9B487',
    text: '#EFEAE0',
    fontFamily: 'Cormorant Garamond',
    sampleTitle: 'L’Heure Bleue',
    sampleEdition: 'Recueil poétique',
    description: 'Indigo nuit texturé, titre italique ivoire, losange doré et auteur très espacé.',
  },
  {
    id: 'swiss-poster',
    name: 'Feu — Affiche Suisse',
    category: 'Essai · Avant-garde',
    layoutKind: 'swiss-poster',
    backLayoutKind: 'terracotta-quote',
    bg: '#ECE2D0',
    accent: '#ED0E00',
    text: '#18181B',
    fontFamily: 'Oswald',
    sampleTitle: 'Feu',
    sampleEdition: 'Essai',
    description: 'Typographie monumentale oblique vermillon sur papier avoine moucheté.',
  },
  {
    id: 'code-slate',
    name: 'Code — Tech Minimal',
    category: 'Technique · Manuel',
    layoutKind: 'code-slate',
    backLayoutKind: 'noir-excerpt',
    bg: '#1C1D1F',
    accent: '#94A3B8',
    text: '#F8FAFC',
    fontFamily: 'Plus Jakarta Sans',
    sampleTitle: 'Code',
    sampleEdition: 'Édition technique · Minimaliste',
    description: 'Ardoise sombre tramée de code source discret et géométrie sans-sérif nette.',
  },
  {
    id: 'terracotta-minimal',
    name: 'Voyage Intérieur',
    category: 'Essai · Moderne',
    layoutKind: 'terracotta-minimal',
    backLayoutKind: 'terracotta-quote',
    bg: '#BC6547',
    accent: '#F5D5C6',
    text: '#FFFFFF',
    fontFamily: 'DM Sans',
    sampleTitle: 'Le Voyage Intérieur',
    sampleEdition: 'Récit moderne',
    description: 'Terre cuite pigmentée et grande respiration minimaliste centrée.',
  },
  {
    id: 'sage-notched',
    name: 'Jardin Secret',
    category: 'Prose · Sauge Encadré',
    layoutKind: 'sage-notched',
    backLayoutKind: 'parchment-split',
    bg: '#DCE1D4',
    accent: '#1B4728',
    text: '#1B4728',
    fontFamily: 'Cormorant Garamond',
    sampleTitle: 'Jardin Secret',
    sampleEdition: 'Recueil de prose & réflexions',
    description: 'Sauge douce, cadre fin vert forêt à coins échancrés et italique botanique.',
  },
  {
    id: 'burgundy-filigree',
    name: 'Lumière Collector',
    category: 'Prestige · Reliure Or',
    layoutKind: 'burgundy-filigree',
    backLayoutKind: 'midnight-press',
    bg: '#4E1118',
    accent: '#E3C879',
    text: '#E3C879',
    fontFamily: 'Cinzel',
    sampleTitle: 'Lumière',
    sampleEdition: 'Édition Prestige',
    description: 'Bordeaux relié façon cuir, filets ornementaux dorés et lauriers d’angle.',
  },
  {
    id: 'terracotta-editorial',
    name: 'Terre & Sienne',
    category: 'Récit · Contemporain',
    layoutKind: 'terracotta-editorial',
    backLayoutKind: 'terracotta-quote',
    bg: '#C46D4B',
    accent: '#181412',
    text: '#181412',
    fontFamily: 'Oswald',
    sampleTitle: 'L’Aube Nouvelle',
    sampleEdition: 'Récit · Édition indépendante',
    description: 'Ocre terracotta chaleureux, titrage condensé fort et monogramme circulaire.',
  },
  {
    id: 'parchment-archival',
    name: 'Les Terrasses',
    category: 'Histoire · Archives',
    layoutKind: 'parchment-archival',
    backLayoutKind: 'parchment-split',
    bg: '#F2EBE0',
    accent: '#57534E',
    text: '#292524',
    fontFamily: 'EB Garamond',
    sampleTitle: 'Mémoires des Terrasses',
    sampleEdition: 'Archives & Récit',
    description: 'Parchemin doux, filet d’encadrement fin et mise en page de maison littéraire.',
  },
  {
    id: 'full-image-cover',
    name: 'Image Importée',
    category: 'Photo · Plein format',
    layoutKind: 'full-image-cover',
    backLayoutKind: 'noir-excerpt',
    bg: '#0F172A',
    accent: '#38BDF8',
    text: '#FFFFFF',
    fontFamily: 'Plus Jakarta Sans',
    description: 'Met votre propre illustration ou photo de couverture en plein format.',
    prefersImage: true,
  },
];

export const TOC_TEMPLATES: { id: TocPresetId; name: string; desc: string }[] = [
  { id: 'classic-dots', name: 'Points classiques', desc: 'Titres alignés à gauche, points de conduite et folios à droite.' },
  { id: 'modern-cards', name: 'Cartes chapitres', desc: 'Grandes entrées encadrées et numérotées par couleur.' },
  { id: 'minimal-rules', name: 'Minimaliste à filets', desc: 'Lignes fines horizontales entre les sections.' },
  { id: 'two-columns', name: 'Deux colonnes compact', desc: 'Idéal pour les gros livres et manuels denses.' },
  { id: 'colored-badges', name: 'Pastilles thématiques', desc: 'Numéros de chapitres dans des badges colorés.' },
];

export const FOREWORD_PRESETS: {
  id: ForewordPresetId;
  name: string;
  title: string;
  subtitle: string;
  body: string;
}[] = [
  {
    id: 'editorial',
    name: 'Avant-propos éditorial',
    title: 'Avant-propos',
    subtitle: 'À l’intention des lecteurs',
    body:
      'Cet ouvrage a été conçu pour offrir une progression claire, rigoureuse et accessible à chaque lecteur.\n\nChaque chapitre articule notions fondamentales, illustrations concrètes et repères méthodologiques afin de faciliter la compréhension durable et la mise en pratique immédiate.',
  },
  {
    id: 'pedagogical',
    name: 'Note pédagogique (Manuel)',
    title: 'Avant-propos pédagogique',
    subtitle: 'Démarche & objectifs d’apprentissage',
    body:
      'Ce manuel accompagne élèves, étudiants et enseignants tout au long de l’année.\n\nLes séquences ont été pensées pour aller de l’observation guidée vers l’autonomie, avec des encadrés de synthèse, des points de vigilance et des exercices gradués.',
  },
  {
    id: 'author-note',
    name: 'Mot de l’auteur',
    title: 'Mot de l’auteur',
    subtitle: 'Genèse de ce livre',
    body:
      'Écrire ce livre est né d’une conviction simple : rendre les idées essentielles limpides sans jamais sacrifier la précision.\n\nJe souhaite à chaque lecteur de trouver dans ces pages autant de plaisir à découvrir que j’en ai eu à les composer.',
  },
  {
    id: 'minimal',
    name: 'Préface concise',
    title: 'Préface',
    subtitle: '',
    body:
      'Ce document rassemble les éléments essentiels du sujet dans un format structuré, prêt pour la consultation directe ou l’impression.',
  },
];

export const HOWTOUSE_PRESETS: {
  id: HowToUsePresetId;
  name: string;
  title: string;
  intro: string;
  items: { badge: string; title: string; description: string; color: string }[];
}[] = [
  {
    id: 'visual-guide',
    name: 'Guide visuel en couleurs',
    title: 'Mode d’utilisation',
    intro: 'Repérez facilement les différentes rubriques de cet ouvrage grâce au code couleur ci-dessous :',
    items: [
      { badge: '01', title: 'Objectifs & repères', description: 'En ouverture de chapitre pour situer les notions clés.', color: '#2563EB' },
      { badge: '02', title: 'À retenir & définitions', description: 'Les encadrés bleus condensent les règles et formules essentielles.', color: '#4F46E5' },
      { badge: '03', title: 'Méthode & exemples', description: 'Des cas détaillés étape par étape pour passer à l’action.', color: '#7C3AED' },
      { badge: '04', title: 'Entraînement & index', description: 'Exercices progressifs, corrigés et index alphabétique en fin d’ouvrage.', color: '#059669' },
    ],
  },
  {
    id: 'numbered-steps',
    name: 'Parcours en 3 étapes',
    title: 'Comment utiliser ce livre',
    intro: 'Tirez le meilleur parti de chaque partie en suivant ce parcours en trois temps :',
    items: [
      { badge: 'Étape 1', title: 'Lire l’essentiel du cours', description: 'Parcourez d’abord les titres et encadrés de synthèse.', color: '#0284C7' },
      { badge: 'Étape 2', title: 'Analyser les exemples commentés', description: 'Vérifiez chaque raisonnement et les points d’attention.', color: '#D97706' },
      { badge: 'Étape 3', title: 'Réviser avec l’index final', description: 'Retrouvez instantanément n’importe quel terme en fin de livre.', color: '#16A34A' },
    ],
  },
  {
    id: 'pictograms',
    name: 'Légende des encadrés',
    title: 'Légende et mode d’emploi',
    intro: 'Chaque pictogramme signale un type d’information spécifique dans les pages du livre :',
    items: [
      { badge: '★', title: 'Fondamental', description: 'Notions incontournables à maîtriser en priorité.', color: '#B91C1C' },
      { badge: '!', title: 'Vigilance', description: 'Erreurs fréquentes et pièges à éviter.', color: '#D97706' },
      { badge: '✓', title: 'Astuce pratique', description: 'Conseils rapides et bonnes pratiques éprouvées.', color: '#059669' },
      { badge: '≡', title: 'Sommaire & Index', description: 'Navigation directe par chapitres au début et par mots-clés à la fin.', color: '#334155' },
    ],
  },
  {
    id: 'compact',
    name: 'Notice rapide',
    title: 'Mode d’utilisation rapide',
    intro: 'Mode d’emploi condensé du document :',
    items: [
      { badge: '•', title: 'Navigation', description: 'Consultez le sommaire au début et l’index alphabétique après le corps du livre.', color: '#1E3A8A' },
      { badge: '•', title: 'Renvois', description: 'Les numéros de pages indiqués tiennent compte de l’ensemble de l’ouvrage assemblé.', color: '#475569' },
    ],
  },
];

export const INDEX_PRESETS: { id: IndexPresetId; name: string; desc: string }[] = [
  { id: 'two-columns', name: 'Deux colonnes classique', desc: 'Présentation éditoriale dense sur deux colonnes.' },
  { id: 'grouped-letters', name: 'Groupé par initiales A–Z', desc: 'Grandes lettres repères en tête de chaque groupe.' },
  { id: 'clean-list', name: 'Liste aérée 1 colonne', desc: 'Lecture simple avec filets discrets.' },
];

export function createDefaultBookStructure(doc?: BookDocument): BookStructureSettings {
  const defaultGuide = HOWTOUSE_PRESETS[0];
  const defaultForeword = FOREWORD_PRESETS[0];
  return {
    frontOrder: ['toc', 'foreword', 'howToUse'],
    toc: {
      enabled: Boolean(doc?.importedPdf),
      presetId: 'classic-dots',
      title: 'Sommaire',
      maxLevel: 3,
      showPageNumbers: true,
      leaderDots: true,
      accentColor: '#1E3A5F',
    },
    foreword: {
      enabled: false,
      presetId: 'editorial',
      title: defaultForeword.title,
      subtitle: defaultForeword.subtitle,
      body: defaultForeword.body,
      signature: doc?.author || '',
    },
    howToUse: {
      enabled: false,
      presetId: 'visual-guide',
      title: defaultGuide.title,
      intro: defaultGuide.intro,
      items: defaultGuide.items.map((it) => ({ ...it, id: createId('htu') })),
    },
    index: {
      enabled: false,
      presetId: 'two-columns',
      title: 'Index',
      columns: 2,
      placeAfterBook: true,
    },
  };
}

export function normalizeBookStructure(doc: BookDocument): BookStructureSettings {
  const defaults = createDefaultBookStructure(doc);
  if (!doc.bookStructure) return defaults;
  return {
    frontOrder:
      doc.bookStructure.frontOrder?.length === 3 ? doc.bookStructure.frontOrder : defaults.frontOrder,
    toc: { ...defaults.toc, ...doc.bookStructure.toc },
    foreword: { ...defaults.foreword, ...doc.bookStructure.foreword },
    howToUse: {
      ...defaults.howToUse,
      ...doc.bookStructure.howToUse,
      items: doc.bookStructure.howToUse?.items ?? defaults.howToUse.items,
    },
    index: { ...defaults.index, ...doc.bookStructure.index },
  };
}

/**
 * Calcule le sommaire automatiquement depuis le document rempli (ou le PDF importé).
 */
export function resolveTocEntriesForDocument(
  doc: BookDocument,
  layoutInput?: DocumentLayoutResult
): BookTocEntryOverride[] {
  const struct = normalizeBookStructure(doc);
  if (struct.toc.customEntries && struct.toc.customEntries.length > 0) {
    return struct.toc.customEntries;
  }
  const layout = layoutInput ?? paginateDocument(doc);
  const maxLvl = struct.toc.maxLevel ?? 3;

  if (doc.importedPdf?.useImportedPagesInPdf && doc.importedPdf.detectedToc.length > 0) {
    return doc.importedPdf.detectedToc.filter((e) => e.level <= maxLvl);
  }

  if (layout.tocEntries.length > 0) {
    return layout.tocEntries
      .filter((e) => e.level <= maxLvl)
      .map((e) => ({
        id: e.blockId,
        title: e.title,
        level: (Math.min(3, Math.max(1, e.level)) as 1 | 2 | 3),
        pageNumber: e.pageIndex + 1,
      }));
  }

  // Fallback à partir des chapitres si aucun titre de niveau n'a été détecté
  return doc.chapters.map((ch) => ({
    id: ch.id,
    title: ch.number ? `${ch.number}. ${ch.title}` : ch.title,
    level: 1 as const,
    pageNumber: (layout.chapterPageMap[ch.id] ?? 0) + 1,
  }));
}

/**
 * Extrait les entrées d'index depuis le glossaire, les titres et mots-clés du document.
 */
export function resolveIndexEntriesForDocument(
  doc: BookDocument,
  layoutInput?: DocumentLayoutResult
): BookIndexCustomEntry[] {
  const struct = normalizeBookStructure(doc);
  if (struct.index.customEntries && struct.index.customEntries.length > 0) {
    return struct.index.customEntries;
  }
  const layout = layoutInput ?? paginateDocument(doc);
  const autoIndex = buildAlphabeticalIndex(doc, layout);
  if (autoIndex.length > 0) {
    return autoIndex.map((item) => ({
      id: createId('idx'),
      term: item.term,
      pages: item.pages.join(', '),
    }));
  }
  const tocEntries = resolveTocEntriesForDocument(doc, layout);
  return tocEntries.map((entry) => ({
    id: createId('idx'),
    term: entry.title,
    pages: String(entry.pageNumber),
  }));
}
