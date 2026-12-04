import { CALLOUT_PRESETS, type DidacticCategoryId } from '../model/defaults';
import type { CalloutStylePreset, CalloutVariant } from '../model/types';

export interface DidacticCategoryMeta {
  id: DidacticCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  accent: string;
}

export const DIDACTIC_CATEGORIES: DidacticCategoryMeta[] = [
  {
    id: 'objectifs',
    label: 'Objectifs & Structuration',
    shortLabel: 'Objectifs & Plan',
    description: 'Cadrer les attendus, prérequis, plans de séquence et pistes d’approfondissement.',
    accent: '#0891B2',
  },
  {
    id: 'savoirs',
    label: 'Savoirs & Cours',
    shortLabel: 'Savoirs & Cours',
    description: 'Définitions, théorèmes, règles fondamentales, formules et lexique.',
    accent: '#4F46E5',
  },
  {
    id: 'pratique',
    label: 'Méthodes & Pratique',
    shortLabel: 'Méthodes & TP',
    description: 'Démarches pas-à-pas, exemples commentés, études de cas et check-lists.',
    accent: '#7C3AED',
  },
  {
    id: 'evaluation',
    label: 'Exercices & Évaluation',
    shortLabel: 'Exercices & Quiz',
    description: 'Activités, QCM, énoncés gradués, corrigés et fiches d’auto-évaluation.',
    accent: '#EA580C',
  },
  {
    id: 'reperes',
    label: 'Vigilance, Repères & Synthèse',
    shortLabel: 'Repères & Bilans',
    description: 'Points clés, erreurs fréquentes, repères historiques, citations et résumés.',
    accent: '#DC2626',
  },
];

export interface CalloutStylePresetMeta {
  id: CalloutStylePreset;
  label: string;
  shortLabel: string;
  description: string;
}

export const CALLOUT_STYLE_PRESETS: CalloutStylePresetMeta[] = [
  {
    id: 'header-bar',
    label: 'Bandeau titre coloré',
    shortLabel: 'Bandeau',
    description: 'En-tête plein format contrasté sur surface teintée sans contour.',
  },
  {
    id: 'accent-left',
    label: 'Barre latérale épurée',
    shortLabel: 'Barre G',
    description: 'Liseré vertical coloré à gauche sur fond pastel doux.',
  },
  {
    id: 'classic',
    label: 'Liseré supérieur',
    shortLabel: 'Liseré haut',
    description: 'Ruban d’accent en tête de carte sur fond teinté léger.',
  },
  {
    id: 'filled',
    label: 'Carte pastel unie',
    shortLabel: 'Pastel',
    description: 'Surface entièrement teintée et arrondie, douce à la lecture.',
  },
  {
    id: 'badge',
    label: 'Carte à pastille',
    shortLabel: 'Pastille',
    description: 'Fond clair avec ombre légère et étiquette pilule en en-tête.',
  },
  {
    id: 'double-frame',
    label: 'Éditorial académique',
    shortLabel: 'Académique',
    description: 'Composition universitaire à double filet intérieur en tête et pied.',
  },
  {
    id: 'bookmark-tab',
    label: 'Onglet marque-page',
    shortLabel: 'Onglet',
    description: 'Languette colorée en haut à gauche avec séparateur discret.',
  },
  {
    id: 'dotted-sheet',
    label: 'Fiche pointillée mémo',
    shortLabel: 'Fiche mémo',
    description: 'Trame de points légère et séparateur en pointillés façon carnet.',
  },
  {
    id: 'split-pill',
    label: 'En-tête pilule & carte',
    shortLabel: 'Pilule',
    description: 'Bandeau d’en-tête pastel abritant une pilule titre contrastée.',
  },
  {
    id: 'minimal-shadow',
    label: 'Carte flottante minimaliste',
    shortLabel: 'Flottante',
    description: 'Carte blanche aérienne avec ombre douce et repère typographique.',
  },
];

export interface DidacticBlockModel {
  id: string;
  name: string;
  description: string;
  stylePreset: CalloutStylePreset;
  defaultTitle: string;
  starterText: string;
  accentColor?: string;
}

interface ModelSpec {
  name: string;
  description: string;
  stylePreset: CalloutStylePreset;
  title: string;
  starterText: string;
}

const VARIANT_MODELS_MAP: Record<CalloutVariant, ModelSpec[]> = {
  // 1. OBJECTIFS & STRUCTURATION
  objectif: [
    {
      name: 'Bandeau programme',
      description: 'En-tête contrasté avec liste des objectifs visés.',
      stylePreset: 'header-bar',
      title: 'Objectifs du chapitre',
      starterText:
        'À l’issue de ce chapitre, vous serez capable de :\n• Identifier les notions fondamentales\n• Appliquer la méthode sur des cas concrets',
    },
    {
      name: 'Barre latérale cibles',
      description: 'Présentation synthétique à placer en ouverture de leçon.',
      stylePreset: 'accent-left',
      title: 'Cap sur l’objectif',
      starterText:
        '• Comprendre le mécanisme principal\n• Savoir justifier chaque étape du raisonnement',
    },
    {
      name: 'Carte à étiquette',
      description: 'Encart blanc épuré pour repère rapide.',
      stylePreset: 'badge',
      title: 'Objectif de la séance',
      starterText: 'Maîtriser la notion clé et résoudre un exercice type en autonomie.',
    },
    {
      name: 'Cadre académique',
      description: 'Double filet structuré en 3 paliers progressifs.',
      stylePreset: 'double-frame',
      title: 'Objectifs d’apprentissage',
      starterText:
        '1. Découvrir et observer le phénomène\n2. Formuler la règle générale\n3. Réinvestir en situation nouvelle',
    },
    {
      name: 'Onglet marque-page',
      description: 'Onglet compact idéal en marge ou en tête de séquence.',
      stylePreset: 'bookmark-tab',
      title: 'Objectif visé',
      starterText: 'Savoir-faire attendu : mobiliser les outils appropriés avec rigueur.',
    },
    {
      name: 'Fiche feuille de route',
      description: 'Format cahier avec durée et critères de réussite.',
      stylePreset: 'dotted-sheet',
      title: 'Feuille de route',
      starterText: 'Durée conseillée : 45 min · Prérequis vérifiés · Bilan en fin de séance.',
    },
  ],

  competence: [
    {
      name: 'Référentiel bandeau',
      description: 'Bandeau officiel de compétences du socle ou programme.',
      stylePreset: 'header-bar',
      title: 'Compétences travaillées',
      starterText:
        '• Chercher et modéliser une situation\n• Raisonner et argumenter avec précision\n• Communiquer les résultats',
    },
    {
      name: 'Étiquette domaine',
      description: 'Carte claire associant domaine et niveau attendu.',
      stylePreset: 'badge',
      title: 'Compétence ciblée',
      starterText: 'Domaine : Analyse et résolution — Niveau : Maîtrise satisfaisante.',
    },
    {
      name: 'Grille de progression',
      description: 'Barre latérale avec niveaux d’acquisition.',
      stylePreset: 'accent-left',
      title: 'Échelle de compétence',
      starterText: '□ En cours d’acquisition   □ Maîtrisée   □ Expert',
    },
    {
      name: 'Encadré teinté',
      description: 'Bloc visuel doux pour atelier ou séquence pratique.',
      stylePreset: 'filled',
      title: 'Savoir-faire mobilisé',
      starterText: 'Extraire les informations pertinentes d’un document et les synthétiser.',
    },
    {
      name: 'Onglet savoir-être',
      description: 'Format compact pour compétences transversales.',
      stylePreset: 'bookmark-tab',
      title: 'Compétence clé',
      starterText: 'Travailler en autonomie, vérifier ses calculs et présenter sa démarche.',
    },
    {
      name: 'Fiche portfolio',
      description: 'Cadre pointillé avec auto-validation.',
      stylePreset: 'dotted-sheet',
      title: 'Validation de compétence',
      starterText: 'Indicateur de réussite : 4 réponses justes sur 5 sans aide extérieure.',
    },
  ],

  prerequis: [
    {
      name: 'Rappel express',
      description: 'Bloc filet haut pour vérifier les bases avant le cours.',
      stylePreset: 'classic',
      title: 'Avant de commencer — Prérequis',
      starterText:
        'Vérifiez que vous maîtrisez déjà :\n• Notion antérieure 1\n• Notion antérieure 2',
    },
    {
      name: 'Bandeau diagnostic',
      description: 'Bandeau net listant les acquis nécessaires.',
      stylePreset: 'header-bar',
      title: 'Prérequis indispensables',
      starterText: 'Pour aborder cette séquence sereinement, révisez les chapitres 1 et 2.',
    },
    {
      name: 'Check-list d’entrée',
      description: 'Cases à cocher avant de démarrer le chapitre.',
      stylePreset: 'dotted-sheet',
      title: 'Je vérifie mes acquis',
      starterText: '□ Je connais les définitions de base\n□ Je sais effectuer la transformation',
    },
    {
      name: 'Carte repère',
      description: 'Pastille visuelle discrète en début de page.',
      stylePreset: 'badge',
      title: 'Acquis préalables',
      starterText: 'Niveau requis : notions fondamentales vues au cycle précédent.',
    },
    {
      name: 'Barre latérale',
      description: 'Rappel rapide avec renvoi de page.',
      stylePreset: 'accent-left',
      title: 'Pour bien démarrer',
      starterText: 'Rappel : relisez la fiche méthode page précédente en cas de doute.',
    },
    {
      name: 'Cadre de liaison',
      description: 'Pont entre le chapitre précédent et le nouveau.',
      stylePreset: 'filled',
      title: 'Du connu vers le nouveau',
      starterText: 'Ce que je sais déjà : … → Ce que je vais découvrir : …',
    },
  ],

  'plan-seance': [
    {
      name: 'Sommaire structuré',
      description: 'Plan détaillé en bandeau pour structurer le cours.',
      stylePreset: 'header-bar',
      title: 'Plan de la séquence',
      starterText: 'I. Découverte et problématique\nII. Notions essentielles\nIII. Applications',
    },
    {
      name: 'Fil conducteur',
      description: 'Barre latérale présentant les étapes de la leçon.',
      stylePreset: 'accent-left',
      title: 'Fil conducteur',
      starterText: '1. Observer → 2. Comprendre → 3. Formaliser → 4. S’entraîner',
    },
    {
      name: 'Cadre académique',
      description: 'Plan formel avec problématique directrice.',
      stylePreset: 'double-frame',
      title: 'Architecture du chapitre',
      starterText: 'Problématique : Comment expliquer ce phénomène ?\nAxes d’étude : A · B · C',
    },
    {
      name: 'Onglet progression',
      description: 'Repère visuel compact en début de module.',
      stylePreset: 'bookmark-tab',
      title: 'Au programme',
      starterText: 'Séance 1 : Concepts · Séance 2 : Méthode · Séance 3 : Évaluation.',
    },
    {
      name: 'Carte étapes',
      description: 'Carte épurée avec badge et objectifs horaires.',
      stylePreset: 'badge',
      title: 'Déroulé de la séance',
      starterText: '• Mise en route (10 min)\n• Cours guidé (25 min)\n• Exercices (20 min)',
    },
    {
      name: 'Feuille de route',
      description: 'Format fiche de suivi élève ou formateur.',
      stylePreset: 'dotted-sheet',
      title: 'Parcours du module',
      starterText: 'Étape 1 : Lire le cours · Étape 2 : Faire les exercices · Étape 3 : Corriger.',
    },
  ],

  prolongement: [
    {
      name: 'Ouverture culturelle',
      description: 'Encart pour élargir vers une autre discipline.',
      stylePreset: 'bookmark-tab',
      title: 'Pour aller plus loin',
      starterText: 'Lien interdisciplinaire : découvrez comment cette notion s’applique en architecture.',
    },
    {
      name: 'Piste d’approfondissement',
      description: 'Bandeau dédié aux lecteurs curieux ou avancés.',
      stylePreset: 'header-bar',
      title: 'Approfondissement',
      starterText: 'Problème ouvert : que se passe-t-il si l’on modifie le paramètre initial ?',
    },
    {
      name: 'Carte lectures & liens',
      description: 'Références documentaires et ressources complémentaires.',
      stylePreset: 'badge',
      title: 'Ressources & lectures',
      starterText: '• Ouvrage conseillé : …\n• Expérience complémentaire à explorer : …',
    },
    {
      name: 'Cadre recherche',
      description: 'Double encadrement pour exposé ou projet.',
      stylePreset: 'double-frame',
      title: 'Sujet de recherche',
      starterText: 'Piste de travail personnel ou d’exposé oral sur un cas réel.',
    },
    {
      name: 'Encart teinté',
      description: 'Bloc doux en fin de chapitre.',
      stylePreset: 'filled',
      title: 'Vers le niveau supérieur',
      starterText: 'Aperçu de la généralisation étudiée au niveau suivant.',
    },
    {
      name: 'Filet discret',
      description: 'Note d’ouverture éditoriale épurée.',
      stylePreset: 'classic',
      title: 'Ouverture & perspectives',
      starterText: 'Application contemporaine : impact technologique, scientifique ou artistique.',
    },
  ],

  // 2. SAVOIRS & COURS
  definition: [
    {
      name: 'Classique encadrée',
      description: 'Filet supérieur et formulation rigoureuse du terme.',
      stylePreset: 'classic',
      title: 'Définition',
      starterText: 'Terme clé : énoncé précis, concis et sans ambiguïté de la notion.',
    },
    {
      name: 'Bandeau dictionnaire',
      description: 'En-tête plein format pour repérer les définitions du cours.',
      stylePreset: 'header-bar',
      title: 'Définition officielle',
      starterText: 'On appelle […] tout élément qui vérifie les deux conditions suivantes : …',
    },
    {
      name: 'Double filet académique',
      description: 'Présentation formelle de manuel universitaire.',
      stylePreset: 'double-frame',
      title: 'Définition formelle',
      starterText: 'Soit E un ensemble. On définit […] par la relation fondamentale suivante.',
    },
    {
      name: 'Carte à étiquette',
      description: 'Pastille nette suivie du terme et de sa signification.',
      stylePreset: 'badge',
      title: 'Mot / Notion clé',
      starterText: 'Sens principal : …\nÀ ne pas confondre avec : …',
    },
    {
      name: 'Barre latérale + exemple',
      description: 'Définition suivie immédiatement d’une illustration.',
      stylePreset: 'accent-left',
      title: 'Définition & illustration',
      starterText: 'Définition : …\nExemple immédiat : …',
    },
    {
      name: 'Onglet glossaire',
      description: 'Format compact idéal pour les marges ou lexiques.',
      stylePreset: 'bookmark-tab',
      title: 'À définir',
      starterText: 'Étymologie et sens exact dans le contexte du chapitre.',
    },
  ],

  retenir: [
    {
      name: 'Carte essentielle',
      description: 'Pastille RETENIR très visible sur fond blanc.',
      stylePreset: 'badge',
      title: 'À retenir',
      starterText: 'L’idée maîtresse du paragraphe en deux phrases claires et mémorisables.',
    },
    {
      name: 'Bandeau savoir clé',
      description: 'En-tête contrasté pour les points incontournables.',
      stylePreset: 'header-bar',
      title: 'Savoir clé à retenir',
      starterText: '• Point essentiel 1\n• Point essentiel 2\n• Résultat indispensable',
    },
    {
      name: 'Bloc teinté mémorisation',
      description: 'Carte colorée douce dédiée à la révision.',
      stylePreset: 'filled',
      title: 'L’essentiel du cours',
      starterText: 'Ce qu’il faut absolument connaître pour les exercices et l’évaluation.',
    },
    {
      name: 'Barre latérale synthèse',
      description: 'Accent vertical net en marge du texte principal.',
      stylePreset: 'accent-left',
      title: 'Point clé à mémoriser',
      starterText: 'Formulation synthétique à retenir mot pour mot.',
    },
    {
      name: 'Cadre académique',
      description: 'Double bordure solennelle pour loi ou principe central.',
      stylePreset: 'double-frame',
      title: 'Principe fondamental',
      starterText: 'Énoncé central du chapitre à maîtriser durablement.',
    },
    {
      name: 'Fiche mémo express',
      description: 'Format fiche de révision pointillée.',
      stylePreset: 'dotted-sheet',
      title: 'Flash mémo',
      starterText: 'En 10 secondes : mot-clé → mécanisme → conséquence directe.',
    },
  ],

  regle: [
    {
      name: 'Cadre double officiel',
      description: 'Présentation normative type grammaire ou code.',
      stylePreset: 'double-frame',
      title: 'Règle fondamentale',
      starterText: 'Énoncé de la règle générale et domaine d’application strict.',
    },
    {
      name: 'Bandeau normatif',
      description: 'Titre blanc sur bandeau vif pour règle impérative.',
      stylePreset: 'header-bar',
      title: 'Règle d’or',
      starterText: 'Toujours vérifier la condition préalable avant d’appliquer cette règle.',
    },
    {
      name: 'Classique filet haut',
      description: 'Règle accompagnée de ses cas particuliers.',
      stylePreset: 'classic',
      title: 'Règle & exceptions',
      starterText: 'Règle générale : …\nExceptions notables : …',
    },
    {
      name: 'Carte étiquette',
      description: 'Format carte rapide avec pastille RÈGLE.',
      stylePreset: 'badge',
      title: 'Règle à appliquer',
      starterText: '1. Identifier le cas · 2. Appliquer la règle · 3. Vérifier l’accord/le signe.',
    },
    {
      name: 'Barre latérale',
      description: 'Signalement latéral fort dans le fil du cours.',
      stylePreset: 'accent-left',
      title: 'Règle de méthode',
      starterText: 'Dans tous les cas similaires, procédez selon l’ordre exact ci-dessous.',
    },
    {
      name: 'Carte teintée',
      description: 'Encadré complet avec fond léger protecteur.',
      stylePreset: 'filled',
      title: 'Loi / Règle',
      starterText: 'Formulation complète et exemple d’application directe.',
    },
  ],

  theoreme: [
    {
      name: 'Cadre double mathématique',
      description: 'Style éditorial classique des manuels scientifiques.',
      stylePreset: 'double-frame',
      title: 'Théorème',
      starterText: 'Hypothèses : Soient …\nConclusion : Alors la propriété suivante est vérifiée.',
    },
    {
      name: 'Bandeau théorème',
      description: 'En-tête coloré bien détaché du corps du cours.',
      stylePreset: 'header-bar',
      title: 'Théorème fondamental',
      starterText: 'Énoncé complet du théorème et conditions de validité.',
    },
    {
      name: 'Propriété / Corollaire',
      description: 'Barre latérale idéale pour les propriétés dérivées.',
      stylePreset: 'accent-left',
      title: 'Propriété caractéristique',
      starterText: 'Si la condition A est réalisée, alors B l’est nécessairement (et réciproquement).',
    },
    {
      name: 'Carte encadrée',
      description: 'Bloc teinté avec mise en relief du résultat.',
      stylePreset: 'filled',
      title: 'Propriété à connaître',
      starterText: 'Énoncé clair suivi de son interprétation géométrique ou physique.',
    },
    {
      name: 'Onglet théorème',
      description: 'Onglet supérieur pour enchaîner plusieurs énoncés.',
      stylePreset: 'bookmark-tab',
      title: 'Théorème & réciproque',
      starterText: 'Sens direct : Si … alors …\nRéciproque : Si … alors …',
    },
    {
      name: 'Carte badge',
      description: 'Carte moderne avec étiquette THÉORÈME.',
      stylePreset: 'badge',
      title: 'Résultat clé',
      starterText: 'À citer explicitement lors de toute rédaction de démonstration.',
    },
  ],

  formule: [
    {
      name: 'Carte formule centrale',
      description: 'Mise en valeur nette d’une relation mathématique ou physique.',
      stylePreset: 'filled',
      title: 'Formule à retenir',
      starterText: 'Relation : E = m × c²\nAvec les grandeurs et leurs unités légales (SI).',
    },
    {
      name: 'Bandeau formulaire',
      description: 'En-tête structuré avec légende des variables.',
      stylePreset: 'header-bar',
      title: 'Formule & unités',
      starterText: 'Formule : v = d / t\n• v en m/s · d en m · t en s',
    },
    {
      name: 'Cadre double scientifique',
      description: 'Présentation rigoureuse pour formulaire d’examen.',
      stylePreset: 'double-frame',
      title: 'Relation fondamentale',
      starterText: 'Expression générale et formes équivalentes pour isoler chaque terme.',
    },
    {
      name: 'Barre latérale mémo',
      description: 'Bloc compact pour regrouper 2 ou 3 formules liées.',
      stylePreset: 'accent-left',
      title: 'Boîte à formules',
      starterText: '1) …\n2) …\n3) …',
    },
    {
      name: 'Fiche formulaire pointillée',
      description: 'Idéal en fin de chapitre pour révision rapide.',
      stylePreset: 'dotted-sheet',
      title: 'Fiche formulaire',
      starterText: 'Formule principale + conditions d’application + ordre de grandeur.',
    },
    {
      name: 'Étiquette formule',
      description: 'Carte épurée avec badge FORMULE.',
      stylePreset: 'badge',
      title: 'Relation clé',
      starterText: 'Astuce mémo pour retrouver facilement l’expression sans erreur.',
    },
  ],

  demonstration: [
    {
      name: 'Preuve structurée',
      description: 'Barre latérale discrète typique des démonstrations.',
      stylePreset: 'accent-left',
      title: 'Démonstration',
      starterText:
        'Initialisation / Hypothèses : …\nRaisonnement : …\nConclusion : CQFD.',
    },
    {
      name: 'Classique filet haut',
      description: 'Mise en page sobre pour raisonnement détaillé.',
      stylePreset: 'classic',
      title: 'Preuve du théorème',
      starterText: '1. Posons les notations…\n2. En appliquant la propriété précédente…',
    },
    {
      name: 'Onglet démonstration',
      description: 'Sépare nettement la preuve du cours principal.',
      stylePreset: 'bookmark-tab',
      title: 'Justification',
      starterText: 'Pourquoi cette propriété est-elle vraie ? Suivons le raisonnement pas à pas.',
    },
    {
      name: 'Bandeau raisonnement',
      description: 'En-tête net pour preuve exigible au programme.',
      stylePreset: 'header-bar',
      title: 'Démonstration exigible',
      starterText: 'Démonstration par l’absurde / par récurrence / directe :',
    },
    {
      name: 'Cadre double preuve',
      description: 'Style académique soigné avec conclusion encadrée.',
      stylePreset: 'double-frame',
      title: 'Preuve rigoureuse',
      starterText: 'Soit n ∈ ℕ. Montrons que P(n) est vraie…',
    },
    {
      name: 'Fiche brouillon / preuve',
      description: 'Format cahier de recherche avec étapes clés.',
      stylePreset: 'dotted-sheet',
      title: 'Idée de la preuve',
      starterText: 'Stratégie : relier l’hypothèse H à la conclusion C via l’identité suivante.',
    },
  ],

  vocabulaire: [
    {
      name: 'Onglet lexique',
      description: 'Bloc dédié aux mots nouveaux du chapitre.',
      stylePreset: 'bookmark-tab',
      title: 'Vocabulaire clé',
      starterText: '• Terme 1 : explication simple\n• Terme 2 : explication simple',
    },
    {
      name: 'Carte mot nouveau',
      description: 'Pastille LEXIQUE avec nature grammaticale et sens.',
      stylePreset: 'badge',
      title: 'Lexique du thème',
      starterText: 'Mot (n. m.) — Définition accessible et contexte d’usage.',
    },
    {
      name: 'Bandeau glossaire',
      description: 'En-tête structuré bilingue ou thématique.',
      stylePreset: 'header-bar',
      title: 'Mots à connaître',
      starterText: 'Notion A ↔ Traduction / Synonyme\nNotion B ↔ Traduction / Synonyme',
    },
    {
      name: 'Barre latérale',
      description: 'Liste verticale claire en marge du texte.',
      stylePreset: 'accent-left',
      title: 'Boîte à mots',
      starterText: 'Champs lexicaux et expressions utiles pour rédiger la réponse.',
    },
    {
      name: 'Fiche vocabulaire',
      description: 'Format pointillé à compléter ou réviser.',
      stylePreset: 'dotted-sheet',
      title: 'Carnet de vocabulaire',
      starterText: 'Mot : … | Définition personnelle : … | Exemple : …',
    },
    {
      name: 'Encart teinté',
      description: 'Présentation douce pour terminologie scientifique ou littéraire.',
      stylePreset: 'filled',
      title: 'Terminologie précise',
      starterText: 'Distinction entre deux termes proches souvent confondus.',
    },
  ],

  // 3. MÉTHODES & PRATIQUE
  methode: [
    {
      name: 'Bandeau étapes numérotées',
      description: 'Méthodologie structurée étape par étape.',
      stylePreset: 'header-bar',
      title: 'Méthode pas à pas',
      starterText: 'Étape 1 : Analyser la question\nÉtape 2 : Choisir l’outil\nÉtape 3 : Rédiger et vérifier',
    },
    {
      name: 'Barre latérale savoir-faire',
      description: 'Guide pratique à côté d’un exercice résolu.',
      stylePreset: 'accent-left',
      title: 'Savoir-faire — Méthode',
      starterText: 'Pour réussir ce type de question, appliquez systématiquement ces 3 réflexes.',
    },
    {
      name: 'Carte méthode badge',
      description: 'Carte moderne avec étiquette MÉTHODE.',
      stylePreset: 'badge',
      title: 'Comment procéder ?',
      starterText: '1. Repérer les indices\n2. Organiser les arguments\n3. Conclure clairement',
    },
    {
      name: 'Classique filet haut',
      description: 'Présentation sobre pour manuel de référence.',
      stylePreset: 'classic',
      title: 'Méthodologie générale',
      starterText: 'Démarche recommandée pour traiter le sujet sans hors-sujet.',
    },
    {
      name: 'Onglet boîte à outils',
      description: 'Onglet supérieur pour fiches outils.',
      stylePreset: 'bookmark-tab',
      title: 'Outil méthodologique',
      starterText: 'Technique de résolution rapide applicable dans 90 % des cas.',
    },
    {
      name: 'Fiche protocole',
      description: 'Format pointillé type guide pratique.',
      stylePreset: 'dotted-sheet',
      title: 'Fiche méthode',
      starterText: 'Avant : préparer… · Pendant : contrôler… · Après : relire…',
    },
  ],

  exemple: [
    {
      name: 'Exemple résolu classique',
      description: 'Énoncé court suivi de sa résolution rédigée.',
      stylePreset: 'classic',
      title: 'Exemple d’application',
      starterText: 'Énoncé : …\nSolution rédigée : …',
    },
    {
      name: 'Barre latérale illustration',
      description: 'Mise en parallèle immédiate avec le cours.',
      stylePreset: 'accent-left',
      title: 'Exemple commenté',
      starterText: 'Cas concret : observons comment la règle s’applique ici ligne par ligne.',
    },
    {
      name: 'Bandeau exercice modèle',
      description: 'En-tête bien marqué pour exemple type d’examen.',
      stylePreset: 'header-bar',
      title: 'Exemple modèle rédigé',
      starterText: 'Question type : …\nRédaction attendue le jour de l’épreuve : …',
    },
    {
      name: 'Carte exemple badge',
      description: 'Carte légère avec pastille EXEMPLE.',
      stylePreset: 'badge',
      title: 'Illustration concrète',
      starterText: 'Application numérique ou exemple littéraire commenté.',
    },
    {
      name: 'Bloc teinté',
      description: 'Distinction visuelle douce par rapport au texte théorique.',
      stylePreset: 'filled',
      title: 'Pour bien illustrer',
      starterText: 'Prenons un exemple simple tiré de la vie quotidienne : …',
    },
    {
      name: 'Cadre comparatif',
      description: 'Double encadrement pour comparer deux exemples.',
      stylePreset: 'double-frame',
      title: 'Exemple & contre-exemple',
      starterText: '✓ Exemple valide : …\n✕ Contre-exemple : …',
    },
  ],

  experience: [
    {
      name: 'Protocole de TP bandeau',
      description: 'Structure complète matériel + protocole + observation.',
      stylePreset: 'header-bar',
      title: 'Protocole expérimental',
      starterText: 'Matériel : …\nManipulation : 1. … 2. …\nObservation attendue : …',
    },
    {
      name: 'Fiche observation',
      description: 'Format pointillé pour noter les mesures en direct.',
      stylePreset: 'dotted-sheet',
      title: 'Carnet d’expérience',
      starterText: 'Hypothèse : …\nMesures relevées : …\nInterprétation : …',
    },
    {
      name: 'Carte labo badge',
      description: 'Carte propre avec pastille EXPÉRIENCE.',
      stylePreset: 'badge',
      title: 'Manipulation / TP',
      starterText: 'Consigne de sécurité + démarche d’investigation scientifique.',
    },
    {
      name: 'Barre latérale protocole',
      description: 'Accompagnement visuel en colonne de TP.',
      stylePreset: 'accent-left',
      title: 'Expérience guidée',
      starterText: 'Suivez les étapes ci-dessous et notez les changements observés.',
    },
    {
      name: 'Onglet manipulation',
      description: 'Repère rapide pour atelier scientifique ou technique.',
      stylePreset: 'bookmark-tab',
      title: 'En pratique (TP)',
      starterText: 'Montage recommandé et précautions d’étalonnage.',
    },
    {
      name: 'Encart teinté',
      description: 'Bloc dédié aux résultats expérimentaux.',
      stylePreset: 'filled',
      title: 'Observation & conclusion',
      starterText: 'On constate que… Ce qui confirme l’hypothèse initiale.',
    },
  ],

  'etude-de-cas': [
    {
      name: 'Dossier bandeau',
      description: 'Présentation structurée contexte + problématique + analyse.',
      stylePreset: 'header-bar',
      title: 'Étude de cas concrète',
      starterText: 'Contexte : …\nProblème posé : …\nPistes de solution : …',
    },
    {
      name: 'Cadre analyse pro',
      description: 'Double bordure sérieuse pour management, droit ou histoire.',
      stylePreset: 'double-frame',
      title: 'Analyse de situation',
      starterText: 'Faits marquants · Enjeux · Décision argumentée.',
    },
    {
      name: 'Carte cas pratique',
      description: 'Pastille CAS PRATIQUE sur fond blanc contrasté.',
      stylePreset: 'badge',
      title: 'Cas d’entreprise / terrain',
      starterText: 'Données initiales et questions d’analyse guidée.',
    },
    {
      name: 'Barre latérale retex',
      description: 'Retour d’expérience structuré.',
      stylePreset: 'accent-left',
      title: 'Retour d’expérience',
      starterText: 'Situation de départ → Action menée → Résultat mesuré.',
    },
    {
      name: 'Onglet document',
      description: 'Idéal pour commenter un document source.',
      stylePreset: 'bookmark-tab',
      title: 'Document à analyser',
      starterText: 'Source, contexte de production et questions d’exploitation.',
    },
    {
      name: 'Bloc teinté',
      description: 'Synthèse de cas en fin de module.',
      stylePreset: 'filled',
      title: 'Enseignements du cas',
      starterText: 'Ce que cette étude de cas démontre sur le plan pratique.',
    },
  ],

  astuce: [
    {
      name: 'Carte astuce badge',
      description: 'Mise en avant dynamique d’un conseil malin.',
      stylePreset: 'badge',
      title: 'Astuce pratique',
      starterText: 'Gagnez du temps en repérant immédiatement cet indice.',
    },
    {
      name: 'Barre latérale réflexe',
      description: 'Petit conseil vert vif en marge du cours.',
      stylePreset: 'accent-left',
      title: 'Le bon réflexe',
      starterText: 'Pensez toujours à vérifier la cohérence du résultat final !',
    },
    {
      name: 'Onglet coup de pouce',
      description: 'Aide discrète pour débloquer un exercice.',
      stylePreset: 'bookmark-tab',
      title: 'Coup de pouce',
      starterText: 'Indice : essayez de factoriser ou de reformuler la question.',
    },
    {
      name: 'Fiche mémo rapide',
      description: 'Astuce mémorisation ou moyen mnémotechnique.',
      stylePreset: 'dotted-sheet',
      title: 'Moyen mnémotechnique',
      starterText: 'Phrase ou image mentale pour ne plus jamais hésiter.',
    },
    {
      name: 'Encart teinté',
      description: 'Bloc doux pour conseil rédactionnel ou pratique.',
      stylePreset: 'filled',
      title: 'Conseil de rédaction',
      starterText: 'Utilisez des connecteurs logiques clairs pour structurer votre réponse.',
    },
    {
      name: 'Filet discret',
      description: 'Note courte et élégante.',
      stylePreset: 'classic',
      title: 'Astuce de calcul / style',
      starterText: 'Astuce rapide pour vérifier mentalement votre résultat.',
    },
  ],

  'conseil-examen': [
    {
      name: 'Bandeau jury / examen',
      description: 'Attentes précises des correcteurs.',
      stylePreset: 'header-bar',
      title: 'Objectif Examen — Attentes du jury',
      starterText: 'Ce qui rapporte des points le jour J :\n• Rédaction soignée\n• Justification complète',
    },
    {
      name: 'Carte stratégie badge',
      description: 'Gestion du temps et priorisation.',
      stylePreset: 'badge',
      title: 'Stratégie d’épreuve',
      starterText: 'Temps conseillé : 15 min · Commencez par les questions les plus rentables.',
    },
    {
      name: 'Barre latérale barème',
      description: 'Focus sur les points clés évalués.',
      stylePreset: 'accent-left',
      title: 'Côté barème',
      starterText: 'Attention : l’absence d’unité ou de conclusion fait perdre des points.',
    },
    {
      name: 'Cadre académique',
      description: 'Présentation sérieuse pour préparation concours/bac.',
      stylePreset: 'double-frame',
      title: 'Rédaction attendue',
      starterText: 'Modèle de phrase d’accroche et de conclusion exigé à l’écrit.',
    },
    {
      name: 'Fiche révision épreuve',
      description: 'Check-list avant de rendre sa copie.',
      stylePreset: 'dotted-sheet',
      title: 'Relecture avant de rendre',
      starterText: '□ Unités vérifiées   □ Résultats encadrés   □ Orthographe relue',
    },
    {
      name: 'Onglet oral / écrit',
      description: 'Conseils ciblés pour l’oral ou la soutenance.',
      stylePreset: 'bookmark-tab',
      title: 'Réussir l’oral',
      starterText: 'Annoncez clairement votre plan dès les 30 premières secondes.',
    },
  ],

  checklist: [
    {
      name: 'Fiche à cocher',
      description: 'Cases à cocher nettes sur fond pointillé.',
      stylePreset: 'dotted-sheet',
      title: 'Check-list de vérification',
      starterText: '□ Étape 1 vérifiée\n□ Étape 2 complétée\n□ Contrôle final validé',
    },
    {
      name: 'Bandeau plan d’action',
      description: 'Liste ordonnée pour passage à l’action.',
      stylePreset: 'header-bar',
      title: 'Plan d’action étape par étape',
      starterText: '1. Préparer les éléments\n2. Exécuter dans l’ordre\n3. Valider la qualité',
    },
    {
      name: 'Carte étapes badge',
      description: 'Carte moderne avec badge ÉTAPES.',
      stylePreset: 'badge',
      title: 'Points de contrôle',
      starterText: 'Assurez-vous que chaque critère est rempli avant de passer à la suite.',
    },
    {
      name: 'Barre latérale',
      description: 'Liste claire en marge d’un guide pratique.',
      stylePreset: 'accent-left',
      title: 'Avant de continuer',
      starterText: '□ Matériel prêt   □ Données sauvegardées   □ Consigne comprise',
    },
    {
      name: 'Encart teinté',
      description: 'Bloc visuel complet pour procédure standard.',
      stylePreset: 'filled',
      title: 'Procédure type',
      starterText: 'Ordre impératif des opérations à respecter.',
    },
    {
      name: 'Onglet qualité',
      description: 'Mini check-list qualité en fin d’atelier.',
      stylePreset: 'bookmark-tab',
      title: 'Auto-contrôle',
      starterText: '3 vérifications rapides pour éviter les oublis.',
    },
  ],

  // 4. EXERCICES & ÉVALUATION
  exercice: [
    {
      name: 'Énoncé classique',
      description: 'Présentation claire avec questions numérotées.',
      stylePreset: 'classic',
      title: 'Exercice d’application',
      starterText: 'Consigne : Lisez l’énoncé puis répondez aux questions :\n1. …\n2. …',
    },
    {
      name: 'Exercice guidé par étapes',
      description: 'Aide progressive pour accompagner l’élève.',
      stylePreset: 'accent-left',
      title: 'Exercice guidé',
      starterText: 'Étape 1 : Relever les données.\nÉtape 2 : Appliquer la formule.\nÉtape 3 : Conclure.',
    },
    {
      name: 'Défi / Approfondissement',
      description: 'Bandeau contrasté pour problème complexe.',
      stylePreset: 'header-bar',
      title: 'Défi — Problème ouvert',
      starterText: 'Niveau avancé — Proposez une démarche argumentée pour résoudre ce problème.',
    },
    {
      name: 'Entraînement encadré',
      description: 'Bloc teinté avec indication de durée.',
      stylePreset: 'filled',
      title: 'Entraînement autonome',
      starterText: 'Temps conseillé : 15 min · Sans calculatrice.\nQuestion : …',
    },
    {
      name: 'Carte mise en pratique',
      description: 'Carte blanche avec pastille EXERCICE et niveau.',
      stylePreset: 'badge',
      title: 'Mise en pratique ★☆☆',
      starterText: 'Appliquez directement la notion vue dans le paragraphe précédent.',
    },
    {
      name: 'Zone cahier à compléter',
      description: 'Fiche pointillée avec lignes de réponse.',
      stylePreset: 'dotted-sheet',
      title: 'À vous de jouer',
      starterText: 'Réponse :\n________________________________________\n________________________________________',
    },
  ],

  activite: [
    {
      name: 'Atelier collaboratif',
      description: 'Bandeau pour travail en groupe ou binôme.',
      stylePreset: 'header-bar',
      title: 'Atelier en équipe',
      starterText: 'En binôme (20 min) : comparez vos résultats et préparez une synthèse commune.',
    },
    {
      name: 'Activité découverte',
      description: 'Barre latérale d’exploration avant le cours.',
      stylePreset: 'accent-left',
      title: 'Activité de découverte',
      starterText: 'Observez les documents A et B puis formulez une première hypothèse.',
    },
    {
      name: 'Fiche manipulation',
      description: 'Format cahier à compléter pendant l’activité.',
      stylePreset: 'dotted-sheet',
      title: 'Fiche d’activité',
      starterText: '1. Observer : …\n2. Comparer : …\n3. Déduire : …',
    },
    {
      name: 'Carte défi rapide',
      description: 'Pastille ACTIVITÉ pour exercice oral ou flash.',
      stylePreset: 'badge',
      title: 'Atelier flash (5 min)',
      starterText: 'Activité d’échauffement en début de séance.',
    },
    {
      name: 'Onglet projet',
      description: 'Mini-projet guidé avec production attendue.',
      stylePreset: 'bookmark-tab',
      title: 'Mini-projet',
      starterText: 'Production attendue : affiche, exposé court ou fiche technique.',
    },
    {
      name: 'Encart atelier',
      description: 'Bloc teinté avec rôle de chaque participant.',
      stylePreset: 'filled',
      title: 'Mise en situation',
      starterText: 'Consigne du jeu de rôle ou de l’atelier pratique.',
    },
  ],

  qcm: [
    {
      name: 'Quiz express 3 choix',
      description: 'Question à choix multiples compacte avec pastille.',
      stylePreset: 'badge',
      title: 'Quiz rapide — Cochez la bonne réponse',
      starterText: 'Question : …\n□ A. Première proposition\n□ B. Deuxième proposition\n□ C. Troisième proposition',
    },
    {
      name: 'Bandeau évaluation QCM',
      description: 'En-tête contrasté pour série de questions.',
      stylePreset: 'header-bar',
      title: 'Test de connaissances (QCM)',
      starterText: 'Pour chaque item, une seule réponse est exacte.\n1) □ a  □ b  □ c    2) □ a  □ b  □ c',
    },
    {
      name: 'Vrai ou Faux commenté',
      description: 'Classique filet haut pour tester les idées reçues.',
      stylePreset: 'classic',
      title: 'Vrai ou Faux ? Justifiez',
      starterText: 'Affirmation 1 : …  [Vrai / Faux]\nAffirmation 2 : …  [Vrai / Faux]',
    },
    {
      name: 'Test diagnostique',
      description: 'Barre latérale rapide en début ou fin de chapitre.',
      stylePreset: 'accent-left',
      title: 'Test éclair',
      starterText: 'Répondez sans regarder le cours puis vérifiez vos acquis.',
    },
    {
      name: 'QCM multi-réponses',
      description: 'Bloc teinté précisant que plusieurs choix peuvent être vrais.',
      stylePreset: 'filled',
      title: 'QCM à choix multiples',
      starterText: 'Attention : plusieurs réponses peuvent être exactes !\n□ Proposition 1   □ Proposition 2   □ Proposition 3',
    },
    {
      name: 'Grille réponse cahier',
      description: 'Fiche pointillée pour noter les réponses et le score.',
      stylePreset: 'dotted-sheet',
      title: 'Grille QCM élève',
      starterText: 'Q1 : ___ · Q2 : ___ · Q3 : ___ · Q4 : ___\nScore : ___ / 4',
    },
  ],

  correction: [
    {
      name: 'Corrigé complet teinté',
      description: 'Fond vert doux bien identifiable par l’apprenant.',
      stylePreset: 'filled',
      title: 'Corrigé détaillé',
      starterText: '1. Réponse attendue et explication.\n2. Détail du calcul ou de l’argument.',
    },
    {
      name: 'Bandeau solution',
      description: 'En-tête contrasté pour page de corrigés.',
      stylePreset: 'header-bar',
      title: 'Correction & barème',
      starterText: 'Éléments de réponse attendus et répartition des points.',
    },
    {
      name: 'Corrigé commenté',
      description: 'Barre latérale soulignant les étapes clés de la solution.',
      stylePreset: 'accent-left',
      title: 'Corrigé commenté',
      starterText: 'Démarche pas à pas + justification de chaque étape.',
    },
    {
      name: 'Carte réponse rapide',
      description: 'Pastille CORRECTION pour QCM ou exercice court.',
      stylePreset: 'badge',
      title: 'Réponses clés',
      starterText: '1 → B · 2 → A · 3 → C (explication succincte ci-dessous).',
    },
    {
      name: 'Corrigé académique',
      description: 'Double encadrement pour rédaction type modèle.',
      stylePreset: 'double-frame',
      title: 'Proposition de corrigé rédigé',
      starterText: 'Introduction, développement structuré et phrase de conclusion.',
    },
    {
      name: 'Fiche auto-correction',
      description: 'Format cahier avec critères de réussite.',
      stylePreset: 'dotted-sheet',
      title: 'Grille d’auto-correction',
      starterText: 'Vérifiez vos réponses : méthode juste (+2), rédaction claire (+1).',
    },
  ],

  'auto-evaluation': [
    {
      name: 'Bilan pointillé à cocher',
      description: 'Grille d’auto-évaluation par compétences.',
      stylePreset: 'dotted-sheet',
      title: 'Mon bilan de fin de chapitre',
      starterText: 'Je sais définir les notions : □ Oui  □ À revoir\nJe sais faire les exercices : □ Oui  □ À revoir',
    },
    {
      name: 'Bandeau positionnement',
      description: 'En-tête clair pour faire le point avant le devoir.',
      stylePreset: 'header-bar',
      title: 'Auto-évaluation — Où en suis-je ?',
      starterText: 'Faites le test rapide puis reportez-vous aux exercices de remédiation adaptés.',
    },
    {
      name: 'Carte score badge',
      description: 'Pastille BILAN avec barème indicatif.',
      stylePreset: 'badge',
      title: 'Évaluez votre maîtrise',
      starterText: '0–4 pts : Reprendre le cours · 5–7 pts : S’entraîner · 8–10 pts : Maîtrisé !',
    },
    {
      name: 'Barre latérale bilan',
      description: 'Récapitulatif rapide des points forts et à retravailler.',
      stylePreset: 'accent-left',
      title: 'Points de progrès',
      starterText: 'Ce que j’ai bien réussi : …\nCe que je dois retravailler : …',
    },
    {
      name: 'Bloc teinté remédiation',
      description: 'Orientation vers la suite selon le résultat.',
      stylePreset: 'filled',
      title: 'Parcours personnalisé',
      starterText: 'Si vous avez hésité sur la question 2, reprenez la fiche méthode n° 1.',
    },
    {
      name: 'Onglet validation',
      description: 'Tampon de validation en fin de séquence.',
      stylePreset: 'bookmark-tab',
      title: 'Cap validé',
      starterText: 'Objectifs atteints — Prêt(e) pour l’évaluation finale.',
    },
  ],

  // 5. VIGILANCE, REPÈRES & SYNTHÈSE
  important: [
    {
      name: 'Alerte bandeau rouge',
      description: 'Signal fort impossible à manquer dans la page.',
      stylePreset: 'header-bar',
      title: 'Point crucial — Important',
      starterText: 'Information capitale : cette condition doit toujours être vérifiée.',
    },
    {
      name: 'Carte badge important',
      description: 'Pastille rouge sur fond blanc épuré.',
      stylePreset: 'badge',
      title: 'À ne pas manquer',
      starterText: 'Retenez impérativement cette distinction essentielle.',
    },
    {
      name: 'Barre latérale',
      description: 'Accent vertical fort pour mise en garde.',
      stylePreset: 'accent-left',
      title: 'Point essentiel',
      starterText: 'Ne négligez pas ce paramètre lors de l’interprétation.',
    },
    {
      name: 'Bloc teinté',
      description: 'Fond rouge très doux avec encadrement net.',
      stylePreset: 'filled',
      title: 'Important',
      starterText: 'Rappel critique de sécurité, de méthode ou de cours.',
    },
    {
      name: 'Classique filet haut',
      description: 'Style éditorial sobre pour note importante.',
      stylePreset: 'classic',
      title: 'Point de vigilance majeur',
      starterText: 'Cette notion revient systématiquement dans les sujets.',
    },
    {
      name: 'Cadre double',
      description: 'Encadrement solennel pour consigne impérative.',
      stylePreset: 'double-frame',
      title: 'Consigne impérative',
      starterText: 'Respectez scrupuleusement l’ordre et les unités indiquées.',
    },
  ],

  attention: [
    {
      name: 'Mise en garde barre gauche',
      description: 'Alerte ambre bien lisible sans agresser la page.',
      stylePreset: 'accent-left',
      title: 'Attention',
      starterText: 'Vérifiez bien les hypothèses avant d’appliquer ce résultat.',
    },
    {
      name: 'Carte vigilance badge',
      description: 'Pastille ambre pour alerte ponctuelle.',
      stylePreset: 'badge',
      title: 'Point de vigilance',
      starterText: 'Précaution particulière à prendre lors de cette étape.',
    },
    {
      name: 'Bandeau prudence',
      description: 'En-tête ambre contrasté pour consigne de sécurité.',
      stylePreset: 'header-bar',
      title: 'Précaution indispensable',
      starterText: 'Attention aux cas limites ou aux conditions particulières.',
    },
    {
      name: 'Encart teinté',
      description: 'Fond ambre doux pour nuance importante.',
      stylePreset: 'filled',
      title: 'Nuance à surveiller',
      starterText: 'La réciproque n’est pas toujours vraie : vérifiez chaque cas.',
    },
    {
      name: 'Onglet alerte',
      description: 'Onglet compact en marge d’un exercice.',
      stylePreset: 'bookmark-tab',
      title: 'Prudence',
      starterText: 'Relisez bien l’unité demandée dans la question.',
    },
    {
      name: 'Classique filet haut',
      description: 'Avertissement éditorial équilibré.',
      stylePreset: 'classic',
      title: 'Attention aux confusions',
      starterText: 'Distinguez clairement ces deux grandeurs ou notions.',
    },
  ],

  erreur: [
    {
      name: 'Piège à éviter bandeau',
      description: 'Compare directement l’erreur courante et la bonne réponse.',
      stylePreset: 'header-bar',
      title: 'Erreur fréquente à éviter',
      starterText: '✕ Ce qu’il ne faut pas écrire : …\n✓ Ce qu’il faut écrire : …',
    },
    {
      name: 'Carte piège badge',
      description: 'Pastille PIÈGE très repérable.',
      stylePreset: 'badge',
      title: 'Attention au piège !',
      starterText: 'Erreur classique observée en copie et moyen simple de l’éviter.',
    },
    {
      name: 'Barre latérale correctif',
      description: 'Correction rapide d’un réflexe erroné.',
      stylePreset: 'accent-left',
      title: 'Confusion fréquente',
      starterText: 'Beaucoup confondent A et B : voici comment les distinguer à coup sûr.',
    },
    {
      name: 'Cadre double comparaison',
      description: 'Mise en regard Faux / Juste bien structurée.',
      stylePreset: 'double-frame',
      title: 'Ne dites pas… mais dites…',
      starterText: 'Formulation fautive : …\nFormulation rigoureuse : …',
    },
    {
      name: 'Fiche anti-erreurs',
      description: 'Check-list pointillée des fautes à éliminer.',
      stylePreset: 'dotted-sheet',
      title: 'Réflexes anti-erreurs',
      starterText: '□ Oubli du signe   □ Erreur d’unité   □ Hors-sujet évité',
    },
    {
      name: 'Bloc teinté',
      description: 'Signalement doux en marge d’un exercice.',
      stylePreset: 'filled',
      title: 'Piège classique',
      starterText: 'Pensez à vérifier la condition d’existence avant de conclure.',
    },
  ],

  remarque: [
    {
      name: 'Note éditoriale classique',
      description: 'Filet discret pour précision utile en marge du cours.',
      stylePreset: 'classic',
      title: 'Remarque',
      starterText: 'Précision complémentaire utile pour bien comprendre le contexte.',
    },
    {
      name: 'Barre latérale sobre',
      description: 'Note grise élégante dans le flux de lecture.',
      stylePreset: 'accent-left',
      title: 'À noter',
      starterText: 'Cette notation peut varier selon les ouvrages de référence.',
    },
    {
      name: 'Onglet précision',
      description: 'Mini encart discret sans alourdir la page.',
      stylePreset: 'bookmark-tab',
      title: 'Précision',
      starterText: 'Cas particulier à garder à l’esprit pour la suite.',
    },
    {
      name: 'Carte remarque badge',
      description: 'Carte neutre épurée avec pastille REMARQUE.',
      stylePreset: 'badge',
      title: 'Note de lecture',
      starterText: 'Observation complémentaire liée au paragraphe précédent.',
    },
    {
      name: 'Bloc teinté léger',
      description: 'Surface grisée douce pour commentaire.',
      stylePreset: 'filled',
      title: 'Commentaire',
      starterText: 'Mise en perspective ou remarque méthodologique.',
    },
    {
      name: 'Fiche note',
      description: 'Format pointillé pour remarque personnelle ou annexe.',
      stylePreset: 'dotted-sheet',
      title: 'Note complémentaire',
      starterText: 'Détail technique ou linguistique supplémentaire.',
    },
  ],

  'saviez-vous': [
    {
      name: 'Carte anecdote badge',
      description: 'Pastille INFO sur fond blanc lumineux.',
      stylePreset: 'badge',
      title: 'Le saviez-vous ?',
      starterText: 'Anecdote scientifique, historique ou culturelle surprenante sur ce thème.',
    },
    {
      name: 'Bandeau culture',
      description: 'En-tête coloré pour encadré magazine ou manuel.',
      stylePreset: 'header-bar',
      title: 'Culture & curiosités',
      starterText: 'À l’origine, cette découverte provient d’une observation inattendue…',
    },
    {
      name: 'Onglet chiffre clé',
      description: 'Parfait pour une statistique ou un fait marquant.',
      stylePreset: 'bookmark-tab',
      title: 'Chiffre clé',
      starterText: '85 % des applications modernes reposent directement sur ce principe.',
    },
    {
      name: 'Encart teinté',
      description: 'Pause culturelle au milieu d’un chapitre dense.',
      stylePreset: 'filled',
      title: 'Un peu d’histoire',
      starterText: 'Portrait rapide du chercheur ou de l’inventeur à l’origine du concept.',
    },
    {
      name: 'Barre latérale',
      description: 'Fait insolite en colonne.',
      stylePreset: 'accent-left',
      title: 'Bon à savoir',
      starterText: 'Information pratique ou application étonnante dans la vie quotidienne.',
    },
    {
      name: 'Classique filet haut',
      description: 'Encart documentaire sobre.',
      stylePreset: 'classic',
      title: 'Éclairage documentaire',
      starterText: 'Origine du mot, date marquante ou record notable.',
    },
  ],

  chronologie: [
    {
      name: 'Frise bandeau',
      description: 'Repères datés en ordre chronologique.',
      stylePreset: 'header-bar',
      title: 'Repères chronologiques',
      starterText: '• Date 1 : Événement fondateur\n• Date 2 : Tournant majeur\n• Date 3 : Aboutissement',
    },
    {
      name: 'Barre latérale dates',
      description: 'Ligne du temps verticale épurée.',
      stylePreset: 'accent-left',
      title: 'Ligne du temps',
      starterText: 'Avant → Pendant → Après : enchaînement des faits essentiels.',
    },
    {
      name: 'Carte époque badge',
      description: 'Pastille REPÈRE avec contexte historique.',
      stylePreset: 'badge',
      title: 'Repère historique',
      starterText: 'Période : … · Contexte politique, scientifique ou artistique.',
    },
    {
      name: 'Cadre double archive',
      description: 'Style document d’archive ou manuel d’histoire.',
      stylePreset: 'double-frame',
      title: 'Chronologie clé',
      starterText: 'Les grandes dates à maîtriser pour situer le document.',
    },
    {
      name: 'Onglet date clé',
      description: 'Mise en avant d’une date pivot unique.',
      stylePreset: 'bookmark-tab',
      title: 'Date pivot',
      starterText: 'Année — Événement et portée historique immédiate.',
    },
    {
      name: 'Fiche mémo dates',
      description: 'Format fiche de révision chronologique.',
      stylePreset: 'dotted-sheet',
      title: 'Mémo des dates',
      starterText: 'Date A : … | Date B : … | Date C : …',
    },
  ],

  citation: [
    {
      name: 'Extrait encadré double',
      description: 'Présentation littéraire et académique d’un texte.',
      stylePreset: 'double-frame',
      title: 'Texte de référence',
      starterText: '« Citation exacte du texte ou de l’auteur… »\n— Auteur, Titre de l’œuvre (année)',
    },
    {
      name: 'Barre latérale citation',
      description: 'Citation sobre mise en exergue.',
      stylePreset: 'accent-left',
      title: 'Exergue / Citation',
      starterText: '« Une phrase marquante qui éclaire l’ensemble du chapitre. »\n— Référence',
    },
    {
      name: 'Classique filet haut',
      description: 'Extrait court suivi d’une piste de lecture.',
      stylePreset: 'classic',
      title: 'Citation commentée',
      starterText: '« … »\nCommentaire : ce passage illustre parfaitement la thèse développée.',
    },
    {
      name: 'Carte auteur badge',
      description: 'Pastille CITATION avec source complète.',
      stylePreset: 'badge',
      title: 'Parole d’auteur / d’expert',
      starterText: '« Citation… » — Source bibliographique complète.',
    },
    {
      name: 'Onglet source',
      description: 'Extrait d’archive ou article de loi.',
      stylePreset: 'bookmark-tab',
      title: 'Article / Source',
      starterText: 'Extrait officiel ou témoignage direct à analyser.',
    },
    {
      name: 'Bloc teinté',
      description: 'Citation douce en ouverture ou clôture de section.',
      stylePreset: 'filled',
      title: 'Extrait clé',
      starterText: '« … »',
    },
  ],

  memo: [
    {
      name: 'Fiche mémo pointillée',
      description: 'Aspect carnet de notes pratique et aéré.',
      stylePreset: 'dotted-sheet',
      title: 'Mémo rapide',
      starterText: '• Rappel 1\n• Rappel 2\n• Rappel 3',
    },
    {
      name: 'Carte pense-bête badge',
      description: 'Pastille MÉMO sur fond clair.',
      stylePreset: 'badge',
      title: 'Pense-bête',
      starterText: 'Les 3 mots-clés ou valeurs numériques à avoir toujours en tête.',
    },
    {
      name: 'Onglet marge',
      description: 'Compact pour rappel express en coin de page.',
      stylePreset: 'bookmark-tab',
      title: 'En bref — Mémo',
      starterText: 'Rappel express d’une règle ou d’une notation.',
    },
    {
      name: 'Encart teinté',
      description: 'Fond jaune pastel doux façon post-it éditorial.',
      stylePreset: 'filled',
      title: 'Mémo de séance',
      starterText: 'À revoir avant le prochain cours.',
    },
    {
      name: 'Barre latérale',
      description: 'Rappel rapide vertical.',
      stylePreset: 'accent-left',
      title: 'Rappel utile',
      starterText: 'Conversions, notations ou abréviations courantes.',
    },
    {
      name: 'Classique filet haut',
      description: 'Boîte mémo propre et minimaliste.',
      stylePreset: 'classic',
      title: 'À garder sous les yeux',
      starterText: 'Tableau mental des correspondances essentielles.',
    },
  ],

  resume: [
    {
      name: 'Bandeau bilan chapitre',
      description: 'En-tête solide pour clore une séquence complète.',
      stylePreset: 'header-bar',
      title: 'Résumé du chapitre',
      starterText: '1. Idée directrice\n2. Mécanisme principal\n3. Conclusion à retenir',
    },
    {
      name: 'Fiche de révision pointillée',
      description: 'Format prêt à détacher ou relire avant un contrôle.',
      stylePreset: 'dotted-sheet',
      title: 'Fiche de révision',
      starterText: 'Définition clé : …\nFormule / Règle : …\nPiège à éviter : …',
    },
    {
      name: 'Encart teinté',
      description: 'Résumé fluide en 4 ou 5 lignes.',
      stylePreset: 'filled',
      title: 'L’essentiel en 1 minute',
      starterText: 'En résumé, retenez comment les trois notions étudiées s’articulent entre elles.',
    },
    {
      name: 'Barre latérale',
      description: 'Résumé exécutif ou chapeau de section.',
      stylePreset: 'accent-left',
      title: 'Résumé analytique',
      starterText: 'Constat · Analyse · Recommandation clé.',
    },
    {
      name: 'Cadre double',
      description: 'Clôture solennelle de fin de partie.',
      stylePreset: 'double-frame',
      title: 'Bilan des acquis',
      starterText: 'Ce chapitre a permis d’établir les principes suivants : …',
    },
    {
      name: 'Carte badge',
      description: 'Pastille RÉSUMÉ pour carte de synthèse.',
      stylePreset: 'badge',
      title: 'En un coup d’œil',
      starterText: 'Les 3 points cardinaux du chapitre.',
    },
  ],

  synthese: [
    {
      name: 'Bandeau synthèse finale',
      description: 'Vue d’ensemble structurée reliant notions et méthodes.',
      stylePreset: 'header-bar',
      title: 'Synthèse générale',
      starterText: 'Notions clés → Méthodes associées → Applications types.',
    },
    {
      name: 'Cadre double comparatif',
      description: 'Tableau mental ou synthèse croisée.',
      stylePreset: 'double-frame',
      title: 'Tableau de synthèse',
      starterText: 'Situation A : … | Situation B : …\nCritère de choix : …',
    },
    {
      name: 'Carte synthèse badge',
      description: 'Pastille SYNTHÈSE pour bilan modulaire.',
      stylePreset: 'badge',
      title: 'L’essentiel à articuler',
      starterText: 'Comment passer de la théorie à la pratique en 3 étapes.',
    },
    {
      name: 'Barre latérale',
      description: 'Synthèse partielle entre deux sous-chapitres.',
      stylePreset: 'accent-left',
      title: 'Conclusion partielle',
      starterText: 'Ainsi, cette première partie montre que…',
    },
    {
      name: 'Bloc teinté',
      description: 'Encadré complet de fin de thème.',
      stylePreset: 'filled',
      title: 'Carte mentale écrite',
      starterText: 'Thème central : …\n• Branche 1 : …\n• Branche 2 : …',
    },
    {
      name: 'Classique filet haut',
      description: 'Synthèse rédactionnelle sobre.',
      stylePreset: 'classic',
      title: 'Mise en perspective',
      starterText: 'Bilan critique et ouverture vers le chapitre suivant.',
    },
  ],
};

const STYLE_FALLBACK_SPECS: Record<
  CalloutStylePreset,
  {
    nameFor: (label: string) => string;
    descFor: (label: string) => string;
    titleFor: (label: string) => string;
    starterFor: (label: string, badge: string) => string;
  }
> = {
  'header-bar': {
    nameFor: (label) => `Bandeau ${label.toLowerCase()}`,
    descFor: () => 'En-tête plein format contrasté et corps lisible sans contour.',
    titleFor: (label) => `${label} — Vue d’ensemble`,
    starterFor: (label) => `Présentation structurée : ${label.toLowerCase()} à maîtriser dans cette section.`,
  },
  'accent-left': {
    nameFor: () => 'Barre latérale épurée',
    descFor: () => 'Liseré vertical coloré à gauche sur fond doux sans bordure.',
    titleFor: (label) => `${label} — Repère`,
    starterFor: (label) => `Point d’appui : développez ici l’essentiel pour « ${label} ».`,
  },
  classic: {
    nameFor: () => 'Liseré supérieur éditorial',
    descFor: () => 'Ruban fin en haut de carte pour une mise en page sobre.',
    titleFor: (label) => `${label} — Essentiel`,
    starterFor: (label) => `Formulation claire et synthétique liée à « ${label} ».`,
  },
  filled: {
    nameFor: () => 'Carte pastel douce',
    descFor: () => 'Fond teinté homogène et angles arrondis, agréable à l’œil.',
    titleFor: (label) => `${label} — Focus`,
    starterFor: (label) => `Mise en valeur douce : idées clés de « ${label} ».`,
  },
  badge: {
    nameFor: () => 'Carte à pastille',
    descFor: () => 'Carte claire avec ombre légère et pastille d’identification.',
    titleFor: (label) => `${label} — Point clé`,
    starterFor: (label) => `Repère immédiat : résumez l’idée maîtresse de « ${label} ».`,
  },
  'double-frame': {
    nameFor: () => 'Style académique structuré',
    descFor: () => 'Filets éditoriaux en tête et pied pour manuels et précis.',
    titleFor: (label) => `${label} — Référence`,
    starterFor: (label) => `Énoncé rigoureux et conditions d’application pour « ${label} ».`,
  },
  'bookmark-tab': {
    nameFor: () => 'Onglet marque-page',
    descFor: () => 'Languette supérieure compacte idéale en marge ou fin de page.',
    titleFor: (label) => `${label} — En bref`,
    starterFor: (label) => `L’information directe à retrouver en un coup d’œil (${label.toLowerCase()}).`,
  },
  'dotted-sheet': {
    nameFor: () => 'Fiche mémo pointillée',
    descFor: () => 'Fond à micro-trame de points et ligne pointillée façon carnet.',
    titleFor: (label) => `${label} — Fiche mémo`,
    starterFor: (label) => `• Point 1 à noter\n• Point 2 à vérifier (${label.toLowerCase()})`,
  },
  'split-pill': {
    nameFor: () => 'En-tête pilule & carte',
    descFor: () => 'Bandeau supérieur pastel avec pastille titre colorée et ombre douce.',
    titleFor: (label) => `${label} — Synthèse active`,
    starterFor: (label) => `Structure en deux temps : constat puis mise en pratique (${label.toLowerCase()}).`,
  },
  'minimal-shadow': {
    nameFor: () => 'Carte flottante minimaliste',
    descFor: () => 'Carte blanche moderne avec élévation légère et typographie aérée.',
    titleFor: (label) => `${label} — Édition épurée`,
    starterFor: (label) => `Présentation moderne et aérée sans aucun contour pour « ${label} ».`,
  },
};

export function getVariantCategory(variant: CalloutVariant): DidacticCategoryId {
  return CALLOUT_PRESETS[variant]?.category ?? 'reperes';
}

export function getModelsForCalloutVariant(
  variant: CalloutVariant,
  customBaseLabel?: string
): DidacticBlockModel[] {
  const specs = VARIANT_MODELS_MAP[variant] ?? VARIANT_MODELS_MAP.retenir;
  const preset = CALLOUT_PRESETS[variant] ?? CALLOUT_PRESETS.retenir;
  const baseLabel = customBaseLabel?.trim();
  const effectiveLabel = baseLabel || preset.label;

  const usedStyles = new Set<CalloutStylePreset>(specs.map((s) => s.stylePreset));
  const missingPresets = CALLOUT_STYLE_PRESETS.map((p) => p.id).filter((id) => !usedStyles.has(id));

  const extraSpecs: ModelSpec[] = missingPresets.map((styleId) => {
    const tpl = STYLE_FALLBACK_SPECS[styleId];
    return {
      name: tpl.nameFor(effectiveLabel),
      description: tpl.descFor(effectiveLabel),
      stylePreset: styleId,
      title: tpl.titleFor(effectiveLabel),
      starterText: tpl.starterFor(effectiveLabel, preset.badge),
    };
  });

  const combined = [...specs, ...extraSpecs].slice(0, 10);

  return combined.map((spec, idx) => ({
    id: `${variant}__${spec.stylePreset}__${idx + 1}`,
    name: spec.name,
    description: spec.description,
    stylePreset: spec.stylePreset,
    defaultTitle: idx === 0 && baseLabel ? baseLabel : spec.title,
    starterText: spec.starterText,
    accentColor: preset.defaultColor,
  }));
}
