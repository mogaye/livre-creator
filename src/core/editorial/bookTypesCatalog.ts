import type { PageFormatKey, ProjectCategory } from '../model/types';

export type BookTypeIconKey =
  | 'Activity'
  | 'Atom'
  | 'Award'
  | 'BarChart3'
  | 'BookHeart'
  | 'BookMarked'
  | 'BookOpen'
  | 'Briefcase'
  | 'Calculator'
  | 'Camera'
  | 'Clapperboard'
  | 'Clock'
  | 'Code2'
  | 'Compass'
  | 'Cpu'
  | 'Dumbbell'
  | 'Feather'
  | 'FileText'
  | 'Flame'
  | 'FlaskConical'
  | 'Gamepad2'
  | 'Gavel'
  | 'Globe'
  | 'GraduationCap'
  | 'Hammer'
  | 'Headphones'
  | 'Heart'
  | 'HeartHandshake'
  | 'HeartPulse'
  | 'History'
  | 'Home'
  | 'Image'
  | 'Landmark'
  | 'Languages'
  | 'Layers'
  | 'Library'
  | 'Lightbulb'
  | 'Map'
  | 'Mic'
  | 'Microscope'
  | 'Mountain'
  | 'Music'
  | 'Newspaper'
  | 'NotebookPen'
  | 'Palette'
  | 'PenTool'
  | 'Plane'
  | 'Puzzle'
  | 'QrCode'
  | 'Quote'
  | 'Scale'
  | 'ScrollText'
  | 'Search'
  | 'Shapes'
  | 'Shield'
  | 'Smile'
  | 'Sparkles'
  | 'Star'
  | 'Stethoscope'
  | 'Sun'
  | 'Target'
  | 'TrendingUp'
  | 'Trophy'
  | 'Users'
  | 'Utensils'
  | 'Wrench';

export interface BookTypeCatalogEntry {
  id: string;
  number: number;
  label: string;
  family: string;
  category: ProjectCategory;
  themeId: string;
  format: PageFormatKey;
  iconKey: BookTypeIconKey;
  tileGrad: string;
}

const RAW_BOOK_TYPE_LABELS: readonly string[] = [
  'Roman classique',
  'Roman contemporain',
  'Roman historique',
  'Roman policier',
  'Roman à suspense',
  'Roman psychologique',
  'Roman philosophique',
  'Roman romantique',
  "Roman d'amour",
  'Roman dramatique',
  'Roman familial',
  'Roman social',
  'Roman politique',
  'Roman autobiographique',
  'Roman biographique',
  "Roman d'aventure",
  'Roman fantastique',
  'Roman de science-fiction',
  'Roman dystopique',
  'Roman utopique',
  "Roman d'anticipation",
  "Roman d'horreur",
  'Roman gothique',
  'Roman épistolaire',
  'Roman initiatique',
  'Roman expérimental',
  'Roman satirique',
  'Roman humoristique',
  'Roman régional',
  'Roman rural',
  'Roman urbain',
  'Roman de guerre',
  'Roman maritime',
  'Roman de voyage',
  'Roman de survie',
  'Roman de vengeance',
  "Roman d'espionnage",
  'Roman judiciaire',
  'Roman noir',
  'Roman érotique',
  'Roman jeunesse',
  'Roman pour adolescents',
  'Roman pour enfants',
  'Novella',
  'Nouvelle littéraire',
  'Recueil de nouvelles',
  'Conte',
  'Conte philosophique',
  'Conte fantastique',
  'Fable',
  'Légende',
  'Mythe',
  'Saga',
  'Chronique fictive',
  'Parodie littéraire',
  'Recueil de poésie',
  'Poésie lyrique',
  'Poésie romantique',
  'Poésie engagée',
  'Poésie philosophique',
  'Poésie spirituelle',
  'Poésie religieuse',
  'Poésie satirique',
  'Poésie narrative',
  'Poésie épique',
  'Haïku',
  'Sonnet',
  'Ballade',
  'Élégie',
  'Ode',
  'Slam',
  'Anthologie poétique',
  'Recueil de pensées',
  'Aphorismes',
  'Maximes',
  'Proverbes',
  'Recueil de citations',
  'Méditations littéraires',
  'Fragments littéraires',
  'Journal poétique',
  'Manuel scolaire',
  'Manuel parascolaire',
  'Livre de cours',
  "Cahier d'exercices",
  'Cahier de révision',
  'Livre de préparation aux examens',
  'Annales corrigées',
  'Livre de méthodologie',
  'Livre de grammaire',
  "Livre d'orthographe",
  'Livre de conjugaison',
  'Livre de vocabulaire',
  'Livre de mathématiques',
  'Livre de physique',
  'Livre de chimie',
  'Livre de biologie',
  "Livre d'histoire",
  'Livre de géographie',
  'Livre de philosophie',
  'Livre de littérature',
  'Livre de langues étrangères',
  "Livre d'apprentissage de la lecture",
  "Livre d'alphabétisation",
  "Livre d'éducation civique",
  'Livre de culture générale',
  'Livre de préparation aux concours',
  'Livre de travaux pratiques',
  'Guide pédagogique',
  "Guide de l'enseignant",
  'Livre universitaire',
  'Livre de recherche académique',
  'Livre de formation professionnelle',
  "Livre d'autoformation",
  'Livre de soutien scolaire',
  'Livre de dictées',
  'Livre de problèmes et solutions',
  'Atlas scolaire',
  'Encyclopédie scolaire',
  'Dictionnaire scolaire',
  'Livre de lecture',
  'Livre de mathématiques avancées',
  'Livre de physique théorique',
  'Livre de chimie expérimentale',
  'Livre de biologie',
  'Livre de médecine',
  "Livre d'anatomie",
  'Livre de neurosciences',
  'Livre de psychologie scientifique',
  "Livre d'astronomie",
  "Livre d'astrophysique",
  'Livre de géologie',
  "Livre d'écologie",
  'Livre de climatologie',
  'Livre de zoologie',
  'Livre de botanique',
  'Livre de génétique',
  'Livre de microbiologie',
  "Livre d'informatique",
  'Livre de programmation',
  "Livre d'intelligence artificielle",
  'Livre de cybersécurité',
  'Livre de robotique',
  "Livre d'ingénierie",
  "Livre d'électronique",
  'Livre de mécanique',
  "Livre d'architecture",
  'Livre de génie civil',
  'Livre de télécommunications',
  'Livre de recherche scientifique',
  'Livre de vulgarisation scientifique',
  'Livre de développement personnel',
  'Livre de motivation',
  'Livre de discipline personnelle',
  'Livre de confiance en soi',
  "Livre d'estime de soi",
  'Livre de gestion du temps',
  'Livre de productivité',
  'Livre de leadership',
  'Livre de communication',
  'Livre de prise de décision',
  'Livre de gestion des émotions',
  'Livre de résilience',
  'Livre de gestion du stress',
  'Livre sur les habitudes',
  'Livre sur la réussite',
  "Livre sur l'échec",
  'Livre sur la solitude',
  'Livre sur les relations humaines',
  'Livre sur les comportements humains',
  'Livre de psychologie sociale',
  'Livre de psychologie cognitive',
  'Livre de psychologie comportementale',
  'Livre sur la mémoire',
  "Livre sur l'intelligence",
  'Livre sur la personnalité',
  'Livre sur la manipulation psychologique',
  'Livre sur la persuasion',
  'Livre sur la communication non verbale',
  'Livre sur les traumatismes',
  'Livre de philosophie pratique',
  'Livre de théologie',
  'Livre de spiritualité',
  'Livre de méditation',
  'Livre de prières',
  'Livre de commentaires religieux',
  "Livre d'exégèse",
  'Livre de jurisprudence religieuse',
  'Livre de biographies de prophètes',
  "Livre d'histoire des religions",
  'Livre de morale religieuse',
  'Livre de philosophie religieuse',
  'Livre de sagesse',
  'Livre de sermons',
  'Recueil de textes sacrés',
  'Livre de chants religieux',
  'Livre de mysticisme',
  'Livre de soufisme',
  'Livre de traditions religieuses',
  "Livre d'éducation spirituelle",
  'Livre de réflexion sur la foi',
  'Biographie',
  'Autobiographie',
  'Mémoires',
  'Journal intime',
  'Journal de voyage',
  'Témoignage historique',
  'Chronique historique',
  "Livre d'histoire mondiale",
  "Livre d'histoire africaine",
  "Livre d'histoire nationale",
  "Livre d'histoire militaire",
  "Livre d'histoire politique",
  "Livre d'histoire économique",
  "Livre d'histoire culturelle",
  "Livre d'histoire des civilisations",
  'Livre sur les grandes personnalités',
  'Livre sur les grandes découvertes',
  'Livre sur les guerres',
  'Livre sur les révolutions',
  'Livre sur les dynasties',
  'Livre généalogique',
  "Livre d'archives",
  'Livre de correspondances historiques',
  'Livre de témoignages personnels',
  'Livre documentaire historique',
  "Livre d'économie",
  'Livre de finance personnelle',
  "Livre d'investissement",
  'Livre de comptabilité',
  'Livre de fiscalité',
  "Livre d'entrepreneuriat",
  "Livre de création d'entreprise",
  "Livre de gestion d'entreprise",
  'Livre de marketing',
  'Livre de commerce',
  'Livre de vente',
  'Livre de négociation',
  'Livre de stratégie commerciale',
  'Livre de management',
  'Livre de ressources humaines',
  'Livre de commerce international',
  "Livre d'immobilier",
  'Livre de banque',
  "Livre d'assurance",
  'Livre sur les marchés financiers',
  'Livre sur le commerce électronique',
  'Livre sur le dropshipping',
  'Livre sur les startups',
  'Livre sur les métiers',
  'Guide de carrière professionnelle',
  'Livre de droit',
  'Livre de droit constitutionnel',
  'Livre de droit pénal',
  'Livre de droit civil',
  'Livre de droit international',
  'Livre de droit commercial',
  'Livre de sciences politiques',
  'Livre de géopolitique',
  'Livre de relations internationales',
  'Livre de diplomatie',
  'Livre de sociologie',
  "Livre d'anthropologie",
  'Livre de criminologie',
  'Livre sur la justice',
  'Livre sur la démocratie',
  'Livre sur les droits humains',
  'Livre sur les inégalités',
  'Livre sur la pauvreté',
  'Livre sur les migrations',
  'Livre sur les mouvements sociaux',
  'Livre sur les institutions',
  'Livre sur la citoyenneté',
  'Livre sur les conflits sociaux',
  'Essai politique',
  'Essai sociologique',
  'Livre de cuisine',
  'Livre de pâtisserie',
  'Livre de recettes traditionnelles',
  'Livre de nutrition',
  'Livre de jardinage',
  "Livre d'agriculture",
  "Livre d'élevage",
  'Livre de bricolage',
  'Livre de décoration intérieure',
  'Livre de mode',
  'Livre de couture',
  'Livre de coiffure',
  'Livre de beauté',
  'Livre de photographie',
  'Livre de dessin',
  'Livre de peinture',
  'Livre de musique',
  "Livre d'apprentissage d'un instrument",
  'Livre de réparation automobile',
  'Livre de mécanique pratique',
  'Livre de construction',
  'Livre de plomberie',
  "Livre d'électricité domestique",
  'Guide de voyage',
  'Guide de survie',
  'Guide de premiers secours',
  "Guide d'organisation familiale",
  'Guide de parentalité',
  'Guide de mariage',
  "Guide d'éducation des enfants",
  'Guide de consommation',
  "Guide d'utilisation d'un logiciel",
  'Guide de maintenance',
  'Guide de vie quotidienne',
  'Manuel de sécurité',
  'Album illustré',
  "Livre d'images",
  "Livre d'éveil",
  "Livre d'apprentissage des lettres",
  "Livre d'apprentissage des chiffres",
  'Livre de coloriage',
  'Livre de jeux',
  'Livre de devinettes',
  "Livre d'énigmes",
  'Livre de contes pour enfants',
  'Livre de fables',
  'Livre de comptines',
  'Livre de chansons',
  "Livre d'activités",
  'Livre de sciences pour enfants',
  "Livre d'histoire pour enfants",
  'Livre de découverte du monde',
  "Livre d'aventures jeunesse",
  'Roman adolescent',
  'Livre éducatif sur les émotions',
  'Livre sur les valeurs morales',
  'Livre de culture générale jeunesse',
  'Bande dessinée jeunesse',
  'Manga jeunesse',
  'Livre de jeux éducatifs',
  "Livre d'art",
  'Livre de photographie',
  "Livre d'illustrations",
  'Livre de peinture',
  'Livre de sculpture',
  "Livre d'architecture",
  'Livre de design graphique',
  'Livre de typographie',
  'Livre de mode',
  'Livre de bande dessinée',
  'Roman graphique',
  'Manga',
  'Webtoon imprimé',
  'Livre de caricatures',
  'Livre de dessins humoristiques',
  'Livre de croquis',
  'Livre de tatouages',
  'Livre de calligraphie',
  'Livre de beaux-arts',
  'Livre de collection',
  "Livre d'exposition",
  'Livre de création visuelle',
  'Livre de décoration',
  'Enquête journalistique',
  'Reportage',
  'Livre documentaire',
  "Livre d'investigation",
  'Livre de faits divers',
  'Livre sur les affaires criminelles',
  'Livre de témoignages',
  "Livre d'entretiens",
  "Recueil d'interviews",
  'Livre de portraits',
  'Livre sur les médias',
  'Livre sur la désinformation',
  'Livre de critique sociale',
  'Livre de vulgarisation',
  'Livre de reportage de guerre',
  'Livre de voyage documentaire',
  'Livre sur les phénomènes de société',
  'Essai philosophique',
  'Traité philosophique',
  'Livre de métaphysique',
  "Livre d'éthique",
  'Livre de logique',
  "Livre d'épistémologie",
  'Livre de philosophie politique',
  'Livre sur la liberté',
  'Livre sur la mort',
  'Livre sur le bonheur',
  "Livre sur l'existence",
  'Livre sur la vérité',
  'Livre sur la conscience',
  'Livre sur le pouvoir',
  'Livre sur la nature humaine',
  'Livre sur le temps',
  'Livre sur la justice',
  'Livre sur le sens de la vie',
  'Livre de critique littéraire',
  'Livre de réflexion intellectuelle',
  'Carnet de voyage',
  'Récit de voyage',
  'Guide touristique',
  'Atlas géographique',
  'Livre sur les pays',
  'Livre sur les peuples',
  'Livre sur les cultures',
  'Livre sur les traditions',
  'Livre sur les langues',
  'Livre sur les paysages',
  'Livre sur les monuments',
  'Livre sur les explorations',
  'Livre sur les expéditions',
  'Livre sur les océans',
  'Livre sur les déserts',
  'Livre sur les montagnes',
  'Livre sur les villes',
  'Livre sur les villages',
  'Livre sur le patrimoine',
  'Livre sur les merveilles du monde',
  'Livre de football',
  'Livre de basketball',
  'Livre de boxe',
  "Livre d'arts martiaux",
  'Livre de musculation',
  'Livre de fitness',
  'Livre de course à pied',
  'Livre de natation',
  'Livre de cyclisme',
  'Livre de yoga',
  'Livre de préparation physique',
  'Livre de nutrition sportive',
  'Biographie de sportifs',
  "Livre d'histoire du sport",
  'Livre de tactique sportive',
  "Manuel d'entraînement",
  'Livre de psychologie sportive',
  'Livre de santé publique',
  'Livre de prévention',
  'Livre de médecine générale',
  'Livre de santé infantile',
  'Livre de santé maternelle',
  'Livre de nutrition',
  'Livre sur le sommeil',
  "Livre sur l'hygiène",
  'Livre de premiers secours',
  'Livre de santé mentale',
  'Livre sur le vieillissement',
  'Livre sur les maladies',
  'Livre de santé communautaire',
  'Livre de bien-être',
  "Livre sur l'activité physique",
  'Livre de vulgarisation médicale',
  'Pièce de théâtre',
  'Tragédie',
  'Comédie',
  'Drame',
  'Tragédie historique',
  'Théâtre politique',
  'Théâtre philosophique',
  'Monologue',
  'Dialogue dramatique',
  'Recueil de pièces',
  'Livre de scénarios',
  "Manuel d'écriture théâtrale",
  'Dictionnaire',
  'Encyclopédie',
  'Lexique',
  'Glossaire',
  'Répertoire',
  'Annuaire',
  'Catalogue',
  'Bibliographie',
  'Livre de statistiques',
  'Livre de données',
  'Livre de normes',
  'Livre de réglementation',
  'Manuel technique',
  'Répertoire professionnel',
  'Livre de formules',
  'Livre de tableaux',
  'Livre de cartes',
  'Livre de chronologies',
  'Livre de citations thématiques',
  'Livre de référence juridique',
  'Livre interactif',
  'Livre à choix multiples',
  'Livre dont vous êtes le héros',
  'Livre-jeu',
  'Livre puzzle',
  "Livre d'énigmes",
  'Livre à remplir',
  'Journal guidé',
  'Carnet personnel',
  'Cahier de planification',
  'Livre de défis sur 30 jours',
  'Livre de questions',
  'Livre de conversations',
  'Livre de souvenirs familiaux',
  'Livre de recettes familiales',
  'Livre collaboratif',
  'Livre multimédia',
  'Livre numérique interactif',
  'Livre audio',
  'Livre augmenté avec QR codes',
];

function resolveFamilyAndConfig(
  num: number,
  label: string
): {
  family: string;
  category: ProjectCategory;
  themeId: string;
  format: PageFormatKey;
  tileGrad: string;
  defaultIcon: BookTypeIconKey;
} {
  if (num <= 55) {
    return {
      family: 'Romans & Fiction',
      category: 'litterature',
      themeId: 'elegant',
      format: 'A5',
      tileGrad: 'from-blue-500 to-indigo-600',
      defaultIcon: 'BookOpen',
    };
  }
  if (num <= 80) {
    return {
      family: 'Poésie & Pensées',
      category: 'litterature',
      themeId: 'elegant',
      format: 'A5',
      tileGrad: 'from-indigo-500 to-purple-600',
      defaultIcon: 'Feather',
    };
  }
  if (num <= 120) {
    const isExercise = /exercice|révision|annales|problèmes|dictées|travaux pratiques/i.test(label);
    return {
      family: 'Scolaire & Pédagogie',
      category: isExercise ? 'cahiers-exercices' : num >= 108 && num <= 114 ? 'manuels-pedagogiques' : 'livres-scolaires',
      themeId: isExercise ? 'creatif' : 'pedagogique',
      format: 'A4',
      tileGrad: isExercise ? 'from-amber-500 to-orange-600' : 'from-violet-500 to-indigo-600',
      defaultIcon: isExercise ? 'NotebookPen' : 'GraduationCap',
    };
  }
  if (num <= 150) {
    return {
      family: 'Sciences & Technologies',
      category: 'livres-professionnels',
      themeId: 'academique',
      format: 'A4',
      tileGrad: 'from-cyan-500 to-blue-600',
      defaultIcon: 'Atom',
    };
  }
  if (num <= 180) {
    return {
      family: 'Psychologie & Développement',
      category: 'guides-pratiques',
      themeId: 'naturel',
      format: 'A5',
      tileGrad: 'from-emerald-500 to-teal-600',
      defaultIcon: 'Sparkles',
    };
  }
  if (num <= 200) {
    return {
      family: 'Spiritualité & Sagesse',
      category: 'litterature',
      themeId: 'elegant',
      format: 'A5',
      tileGrad: 'from-amber-500 to-yellow-600',
      defaultIcon: 'Sun',
    };
  }
  if (num <= 225) {
    return {
      family: 'Histoire & Biographies',
      category: num <= 205 ? 'litterature' : 'rapports-memoires',
      themeId: 'academique',
      format: num <= 205 ? 'A5' : 'A4',
      tileGrad: 'from-stone-600 to-slate-800',
      defaultIcon: 'History',
    };
  }
  if (num <= 250) {
    return {
      family: 'Économie & Entreprise',
      category: 'livres-professionnels',
      themeId: 'corporate',
      format: 'A4',
      tileGrad: 'from-emerald-600 to-green-700',
      defaultIcon: 'TrendingUp',
    };
  }
  if (num <= 275) {
    return {
      family: 'Droit, Politique & Société',
      category: 'rapports-memoires',
      themeId: 'academique',
      format: 'A4',
      tileGrad: 'from-slate-600 to-indigo-700',
      defaultIcon: 'Scale',
    };
  }
  if (num <= 310) {
    return {
      family: 'Vie pratique & Guides',
      category: 'guides-pratiques',
      themeId: 'naturel',
      format: 'A4',
      tileGrad: 'from-teal-500 to-emerald-600',
      defaultIcon: 'Compass',
    };
  }
  if (num <= 335) {
    return {
      family: 'Jeunesse & Éveil',
      category: 'cahiers-exercices',
      themeId: 'creatif',
      format: 'A4',
      tileGrad: 'from-pink-500 to-rose-600',
      defaultIcon: 'Smile',
    };
  }
  if (num <= 358) {
    return {
      family: 'Art, Photo & BD',
      category: 'magazines',
      themeId: 'geometrique',
      format: 'A4',
      tileGrad: 'from-fuchsia-500 to-purple-600',
      defaultIcon: 'Palette',
    };
  }
  if (num <= 375) {
    return {
      family: 'Presse & Documentaires',
      category: 'magazines',
      themeId: 'editorial',
      format: 'A4',
      tileGrad: 'from-rose-500 to-red-600',
      defaultIcon: 'Newspaper',
    };
  }
  if (num <= 395) {
    return {
      family: 'Philosophie & Essais',
      category: 'litterature',
      themeId: 'academique',
      format: 'A5',
      tileGrad: 'from-indigo-600 to-slate-800',
      defaultIcon: 'Lightbulb',
    };
  }
  if (num <= 415) {
    return {
      family: 'Voyages & Cultures',
      category: 'guides-pratiques',
      themeId: 'naturel',
      format: 'A4',
      tileGrad: 'from-sky-500 to-cyan-600',
      defaultIcon: 'Map',
    };
  }
  if (num <= 432) {
    return {
      family: 'Sport & Entraînement',
      category: 'guides-pratiques',
      themeId: 'moderne',
      format: 'A5',
      tileGrad: 'from-orange-500 to-red-600',
      defaultIcon: 'Trophy',
    };
  }
  if (num <= 448) {
    return {
      family: 'Santé & Bien-être',
      category: 'guides-pratiques',
      themeId: 'naturel',
      format: 'A5',
      tileGrad: 'from-rose-500 to-pink-600',
      defaultIcon: 'HeartPulse',
    };
  }
  if (num <= 460) {
    return {
      family: 'Théâtre & Scénario',
      category: 'litterature',
      themeId: 'elegant',
      format: 'A5',
      tileGrad: 'from-purple-600 to-indigo-700',
      defaultIcon: 'Clapperboard',
    };
  }
  if (num <= 480) {
    return {
      family: 'Référence & Catalogues',
      category: 'catalogues',
      themeId: 'corporate',
      format: 'A4',
      tileGrad: 'from-slate-600 to-slate-800',
      defaultIcon: 'Library',
    };
  }
  return {
    family: 'Interactif, Carnets & Numérique',
    category: /interactif|numérique|multimédia|qr/i.test(label) ? 'presentations-visuelles' : 'cahiers-exercices',
    themeId: 'moderne',
    format: 'A4',
    tileGrad: 'from-blue-600 to-cyan-600',
    defaultIcon: 'Sparkles',
  };
}

function resolveSpecificIcon(label: string, fallback: BookTypeIconKey): BookTypeIconKey {
  const l = label.toLowerCase();
  if (/(qr code)/.test(l)) return 'QrCode';
  if (/(audio)/.test(l)) return 'Headphones';
  if (/(musique|chanson|chant|instrument)/.test(l)) return 'Music';
  if (/(cuisine|pâtisserie|recette|nutrition)/.test(l)) return 'Utensils';
  if (/(amour|romantique|érotique|mariage)/.test(l)) return 'Heart';
  if (/(poésie|poétique|haïku|sonnet|ballade|élégie|ode|slam)/.test(l)) return 'Feather';
  if (/(citation|aphorisme|maxime|proverbe)/.test(l)) return 'Quote';
  if (/(mathématique|chiffre|statistique|formule|calcul)/.test(l)) return 'Calculator';
  if (/(physique|astronomie|astrophysique|atom)/.test(l)) return 'Atom';
  if (/(chimie)/.test(l)) return 'FlaskConical';
  if (/(biologie|microbiologie|génétique)/.test(l)) return 'Microscope';
  if (/(médecine|anatomie|maladie)/.test(l)) return 'Stethoscope';
  if (/(santé|sommeil|hygiène|bien-être|secours)/.test(l)) return 'HeartPulse';
  if (/(informatique|programmation|logiciel|webtoon)/.test(l)) return 'Code2';
  if (/(intelligence artificielle|robotique|électronique)/.test(l)) return 'Cpu';
  if (/(cybersécurité|sécurité|guerre|espionnage|survie)/.test(l)) return 'Shield';
  if (/(neuroscience|psychologie|mémoire|intelligence|conscience|émotions)/.test(l)) return 'Brain' as BookTypeIconKey;
  if (/(football|basketball|boxe|arts martiaux|sport)/.test(l)) return 'Trophy';
  if (/(musculation|fitness|physique|yoga)/.test(l)) return 'Dumbbell';
  if (/(course|natation|cyclisme)/.test(l)) return 'Activity';
  if (/(photographie|caméra)/.test(l)) return 'Camera';
  if (/(peinture|dessin|coloriage|illustration|beaux-arts|art|croquis|tatouage)/.test(l)) return 'Palette';
  if (/(calligraphie|typographie|design graphique|scénario)/.test(l)) return 'PenTool';
  if (/(bande dessinée|manga|roman graphique|caricature)/.test(l)) return 'Shapes';
  if (/(image|album)/.test(l)) return 'Image';
  if (/(bricolage|réparation|mécanique|plomberie|électricité|construction|maintenance|ingénierie)/.test(l))
    return 'Wrench';
  if (/(décoration|immobilier)/.test(l)) return 'Home';
  if (/(jardinage|agriculture|botanique|écologie|climatologie)/.test(l)) return 'Sun';
  if (/(montagne)/.test(l)) return 'Mountain';
  if (/(voyage|touristique|expédition|exploration|maritime)/.test(l)) return 'Plane';
  if (/(atlas|géographie|carte|pays|monde|océan|désert|ville|village)/.test(l)) return 'Globe';
  if (/(droit|justice|judiciaire|réglementation|norme)/.test(l)) return 'Scale';
  if (/(criminel|criminologie|policier|enquête|faits divers)/.test(l)) return 'Search';
  if (/(gouvernement|politique|diplomatie|démocratie|institution|patrimoine|monument|architecture|génie civil)/.test(l))
    return 'Landmark';
  if (/(économie|finance|investissement|banque|marché|comptabilité|fiscalité)/.test(l)) return 'BarChart3';
  if (/(entreprise|management|commerce|vente|marketing|startup|métier|carrière)/.test(l)) return 'Briefcase';
  if (/(négociation|relations|sociologie|mouvement|famille|parentalité|éducation des enfants)/.test(l))
    return 'Users';
  if (/(jeu|puzzle|énigme|devinette|héros|choix multiples|défis)/.test(l)) return 'Gamepad2';
  if (/(langue|grammaire|orthographe|conjugaison|vocabulaire|dictionnaire|lexique|glossaire)/.test(l))
    return 'Languages';
  if (/(journal|cahier|carnet|dictée|exercice|planification)/.test(l)) return 'NotebookPen';
  if (/(théâtre|tragédie|comédie|drame|monologue|dialogue)/.test(l)) return 'Clapperboard';
  if (/(interview|entretien|sermon|conversation|discours)/.test(l)) return 'Mic';
  if (/(horreur|gothique|vengeance|feu)/.test(l)) return 'Flame';
  if (/(catalogue|répertoire|annuaire|collection|exposition)/.test(l)) return 'Layers';
  if (/(encyclopédie|bibliographie|archive|chronique|chronologie)/.test(l)) return 'Library';
  if (/(temps|histoire|dynastie|généalogique)/.test(l)) return 'Clock';
  if (/(réussite|concours|leadership|motivation|productivité)/.test(l)) return 'Target';
  if (/(prière|sacré|théologie|spiritualité|soufisme|mysticisme|foi)/.test(l)) return 'BookHeart';
  if (/(reportage|média|désinformation|presse)/.test(l)) return 'Newspaper';
  if (/(philosoph|éthique|logique|vérité|sens de la vie)/.test(l)) return 'Lightbulb';
  return fallback;
}

export const BOOK_TYPES_CATALOG: BookTypeCatalogEntry[] = RAW_BOOK_TYPE_LABELS.map((label, idx) => {
  const number = idx + 1;
  const cfg = resolveFamilyAndConfig(number, label);
  let iconKey = resolveSpecificIcon(label, cfg.defaultIcon);
  // Ensure iconKey exists in our supported icon map (Brain wasn't imported in our test list -> map to Lightbulb)
  if ((iconKey as string) === 'Brain') {
    iconKey = 'Lightbulb';
  }
  return {
    id: `book-type-${number}`,
    number,
    label,
    family: cfg.family,
    category: cfg.category,
    themeId: cfg.themeId,
    format: cfg.format,
    iconKey,
    tileGrad: cfg.tileGrad,
  };
});

export const BOOK_TYPE_FAMILIES: string[] = Array.from(new Set(BOOK_TYPES_CATALOG.map((b) => b.family)));
