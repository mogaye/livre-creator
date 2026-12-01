import type {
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
  bg: string;
  accent: string;
  text: string;
  description: string;
  prefersImage?: boolean;
}

export const COVER_TEMPLATES: CoverTemplatePreset[] = [
  {
    id: 'editorial-classic',
    name: 'Éditorial Classique',
    category: 'Littérature & Essais',
    layoutKind: 'classic-band',
    bg: '#1E3A5F',
    accent: '#D97706',
    text: '#FFFFFF',
    description: 'Bandeau doré supérieur et filets sobres.',
  },
  {
    id: 'modern-sky',
    name: 'Manuel Moderne',
    category: 'Scolaire',
    layoutKind: 'sidebar-stripe',
    bg: '#0F172A',
    accent: '#38BDF8',
    text: '#FFFFFF',
    description: 'Bande verticale latérale dynamique et mise en page structurée.',
  },
  {
    id: 'ivory-literary',
    name: 'Littéraire Ivoire',
    category: 'Roman',
    layoutKind: 'double-frame',
    bg: '#F7F2EC',
    accent: '#991B1B',
    text: '#1C1917',
    description: 'Papier crème avec double cadre typographique raffiné.',
  },
  {
    id: 'emerald-science',
    name: 'Scientifique Sauge',
    category: 'Sciences',
    layoutKind: 'cyber-grid',
    bg: '#14532D',
    accent: '#FACC15',
    text: '#FFFFFF',
    description: 'Trame géométrique scientifique et accent jaune vif.',
  },
  {
    id: 'swiss-minimal',
    name: 'Minimaliste Suisse',
    category: 'Design & Art',
    layoutKind: 'swiss-minimal',
    bg: '#FFFFFF',
    accent: '#E11D48',
    text: '#0F172A',
    description: 'Asymétrie typographique pure avec barre d’accentuation.',
  },
  {
    id: 'academic-crest',
    name: 'Académique Prestige',
    category: 'Universitaire',
    layoutKind: 'academic-crest',
    bg: '#1E1B4B',
    accent: '#F59E0B',
    text: '#FFFFFF',
    description: 'Bandeau central prestigieux pour thèses et traités.',
  },
  {
    id: 'diagonal-modern',
    name: 'Géométrique Oblique',
    category: 'Business & Tech',
    layoutKind: 'diagonal-modern',
    bg: '#111827',
    accent: '#10B981',
    text: '#FFFFFF',
    description: 'Découpe géométrique moderne bicolore à fort impact.',
  },
  {
    id: 'school-rounded',
    name: 'Cahier Pédagogique',
    category: 'Primaire & Collège',
    layoutKind: 'school-rounded',
    bg: '#EFF6FF',
    accent: '#2563EB',
    text: '#1E293B',
    description: 'En-tête coloré lumineux et cartouche d’illustration central.',
  },
  {
    id: 'noir-thriller',
    name: 'Polar & Suspense',
    category: 'Fiction',
    layoutKind: 'noir-thriller',
    bg: '#09090B',
    accent: '#DC2626',
    text: '#FAFAFA',
    description: 'Contraste dramatique noir profond et ligne écarlate.',
  },
  {
    id: 'luxury-gold',
    name: 'Luxe Or & Ébène',
    category: 'Collection',
    layoutKind: 'luxury-gold',
    bg: '#171717',
    accent: '#EAB308',
    text: '#FEF3C7',
    description: 'Double encadrement doré façon édition collector.',
  },
  {
    id: 'magazine-pop',
    name: 'Magazine & Revue',
    category: 'Presse',
    layoutKind: 'magazine-pop',
    bg: '#FFF1F2',
    accent: '#E11D48',
    text: '#18181B',
    description: 'Titrage fort en bloc contrasté façon couverture de revue.',
  },
  {
    id: 'nature-hero',
    name: 'Nature & Grand Format',
    category: 'Documentaire',
    layoutKind: 'nature-hero',
    bg: '#064E3B',
    accent: '#34D399',
    text: '#FFFFFF',
    description: 'Composition aérée avec large emplacement visuel.',
    prefersImage: true,
  },
  {
    id: 'vintage-parchment',
    name: 'Archive Parchemin',
    category: 'Histoire',
    layoutKind: 'vintage-parchment',
    bg: '#F3E8D2',
    accent: '#78350F',
    text: '#292524',
    description: 'Cartouche central traditionnel sur teinte papier ancien.',
  },
  {
    id: 'split-bicolor',
    name: 'Bicolore Éditorial',
    category: 'Guide pratique',
    layoutKind: 'split-bicolor',
    bg: '#4C1D95',
    accent: '#F97316',
    text: '#FFFFFF',
    description: 'Moitié haute colorée, moitié basse épurée très lisible.',
  },
  {
    id: 'editorial-clean',
    name: 'Essai Contemporain',
    category: 'Essais',
    layoutKind: 'editorial-clean',
    bg: '#F8FAFC',
    accent: '#0284C7',
    text: '#0F172A',
    description: 'Filet latéral minimaliste et grande respiration blanche.',
  },
  {
    id: 'full-image-cover',
    name: 'Image Importée Pleine Page',
    category: 'Couverture Photo / Canva',
    layoutKind: 'full-image-cover',
    bg: '#0F172A',
    accent: '#3B82F6',
    text: '#FFFFFF',
    description: 'Met votre image de couverture importée en plein format.',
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
