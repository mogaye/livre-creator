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
  // Suite : autres types de livres (501 à 800)
  'Roman choral',
  'Roman fragmentaire',
  'Roman minimaliste',
  'Roman expérimental numérique',
  'Roman métatextuel',
  'Roman à narrateurs multiples',
  'Roman à narration inversée',
  'Roman en temps réel',
  'Roman post-apocalyptique',
  'Roman uchronique',
  'Roman de campus',
  'Roman de formation',
  "Roman maritime d'exploration",
  'Roman de chevalerie',
  'Roman picaresque',
  'Roman pastoral',
  'Roman régionaliste',
  'Roman naturaliste',
  'Roman réaliste',
  'Roman merveilleux',
  'Roman métaphysique',
  'Roman confessionnel',
  'Roman de mœurs',
  'Roman de famille multigénérationnel',
  "Roman d'apprentissage amoureux",
  'Roman de huis clos',
  "Roman d'enquête historique",
  'Roman de catastrophe',
  'Roman de voyage temporel',
  'Roman de mondes parallèles',
  'Nouvelle fantastique',
  'Nouvelle policière',
  'Nouvelle historique',
  'Nouvelle psychologique',
  'Nouvelle réaliste',
  'Nouvelle humoristique',
  'Nouvelle de science-fiction',
  "Nouvelle d'anticipation",
  'Microfiction',
  'Flash fiction',
  'Fiction courte expérimentale',
  'Recueil de micro-récits',
  'Récit fragmentaire',
  'Récit autobiographique',
  'Récit de filiation',
  'Récit de conversion',
  'Récit de voyage initiatique',
  "Récit d'apprentissage",
  'Récit de captivité',
  'Récit de survivant',
  'Livre de haïbun',
  'Livre de poésie concrète',
  'Livre de poésie visuelle',
  'Livre de poésie sonore',
  'Livre de poésie narrative expérimentale',
  'Livre de poésie en prose',
  'Livre de poésie bilingue',
  'Livre de poésie orale',
  'Livre de poésie traditionnelle',
  'Livre de poésie contemporaine',
  'Livre de chansons populaires',
  'Livre de chants traditionnels',
  'Livre de paroles de chansons',
  'Livre de comptines traditionnelles',
  'Livre de récits oraux transcrits',
  'Livre de mythologie africaine',
  'Livre de mythologie grecque',
  'Livre de mythologie égyptienne',
  'Livre de mythologie nordique',
  'Livre de mythologie asiatique',
  'Livre de folklore',
  'Livre de traditions orales',
  'Livre de généalogies royales',
  'Livre de contes initiatiques',
  'Livre de légendes urbaines',
  'Livre de croyances populaires',
  'Livre de rites traditionnels',
  'Livre de symbolisme',
  "Livre d'ésotérisme",
  "Livre d'histoire des civilisations anciennes",
  'Livre de pédagogie',
  'Livre de didactique',
  "Livre de sciences de l'éducation",
  'Livre de pédagogie Montessori',
  'Livre de pédagogie alternative',
  "Livre d'éducation inclusive",
  "Livre d'éducation spécialisée",
  "Livre d'éducation préscolaire",
  "Livre d'éducation parentale",
  'Livre de formation des formateurs',
  'Livre de pédagogie universitaire',
  "Livre d'évaluation scolaire",
  'Livre de conception de programmes scolaires',
  'Livre de méthodologie de recherche',
  'Livre de rédaction scientifique',
  'Livre de préparation aux olympiades',
  'Livre de culture numérique',
  "Livre d'éducation aux médias",
  "Livre d'éducation environnementale",
  "Livre d'apprentissage par projets",
  'Livre de gestion de projets',
  'Livre de gestion des risques',
  "Livre de stratégie d'entreprise",
  'Livre de franchise commerciale',
  'Livre de commerce de détail',
  'Livre de logistique',
  "Livre de chaîne d'approvisionnement",
  "Livre d'import-export",
  'Livre de commerce africain',
  'Livre de microfinance',
  'Livre de finance islamique',
  'Livre de finance comportementale',
  'Livre de fiscalité internationale',
  "Livre de gouvernance d'entreprise",
  'Livre de transformation numérique',
  'Livre de stratégie digitale',
  'Livre de publicité',
  'Livre de branding',
  'Livre de commerce sur les réseaux sociaux',
  'Livre de fidélisation client',
  "Livre d'agroécologie",
  "Livre d'agriculture biologique",
  'Livre de permaculture',
  "Livre d'hydroponie",
  "Livre d'aquaculture",
  "Livre d'apiculture",
  "Livre d'aviculture",
  "Livre d'agriculture tropicale",
  'Livre de transformation alimentaire',
  "Livre d'agro-industrie",
  'Livre de gestion des exploitations agricoles',
  'Livre de conservation des aliments',
  'Livre de pêche artisanale',
  'Livre de gestion forestière',
  'Livre de protection de la faune',
  "Livre de gestion de l'eau",
  "Livre d'énergies renouvelables",
  'Livre de développement rural',
  'Livre de sécurité alimentaire',
  "Livre d'économie circulaire",
  "Livre d'archéologie",
  'Livre de paléontologie',
  "Livre d'épigraphie",
  'Livre de numismatique',
  'Livre de généalogie',
  'Livre de héraldique',
  'Livre de codicologie',
  'Livre de conservation du patrimoine',
  "Livre d'histoire de l'art",
  "Livre d'histoire des sciences",
  "Livre d'histoire des inventions",
  "Livre d'histoire des techniques",
  "Livre d'histoire de la médecine",
  "Livre d'histoire du droit",
  "Livre d'histoire des religions comparées",
  "Livre d'histoire des langues",
  "Livre d'histoire de la musique",
  "Livre d'histoire du cinéma",
  "Livre d'histoire de la photographie",
  "Livre d'histoire de l'imprimerie",
  'Livre de scénarisation cinématographique',
  'Livre de réalisation audiovisuelle',
  'Livre de production cinématographique',
  'Livre de montage vidéo',
  'Livre de direction artistique',
  'Livre de narration audiovisuelle',
  'Livre de création de podcasts',
  'Livre de production musicale',
  'Livre de composition musicale',
  "Livre d'orchestration",
  "Livre d'histoire de la danse",
  'Livre de chorégraphie',
  'Livre de mise en scène',
  'Livre de doublage',
  'Livre de création de jeux vidéo',
  'Livre de conception narrative de jeux',
  'Livre de game design',
  "Livre d'animation 2D",
  "Livre d'animation 3D",
  "Livre d'effets spéciaux",
  'Livre de droit du travail',
  'Livre de droit de la famille',
  'Livre de droit immobilier',
  'Livre de droit fiscal',
  'Livre de droit des affaires',
  'Livre de droit numérique',
  'Livre de propriété intellectuelle',
  "Livre de droit de l'environnement",
  'Livre de droit humanitaire',
  'Livre de droit pénitentiaire',
  'Livre de procédure civile',
  'Livre de procédure pénale',
  'Livre de médiation',
  "Livre d'arbitrage",
  'Livre de législation comparée',
  'Livre de droit africain',
  'Livre de droit sénégalais',
  'Livre de gouvernance publique',
  "Livre d'administration publique",
  'Livre de politiques publiques',
  'Livre sur la communication familiale',
  "Livre sur la psychologie de l'enfant",
  "Livre sur la psychologie de l'adolescent",
  'Livre sur la psychologie du travail',
  'Livre sur la psychologie des foules',
  'Livre sur la psychologie des relations amoureuses',
  'Livre sur la psychologie de la décision',
  'Livre sur les biais cognitifs',
  'Livre sur les mécanismes de persuasion',
  'Livre sur les conflits interpersonnels',
  'Livre sur la négociation sociale',
  'Livre sur les relations professionnelles',
  'Livre sur la solitude moderne',
  'Livre sur les générations',
  'Livre sur les comportements collectifs',
  'Livre sur la sociologie de la famille',
  "Livre sur la sociologie de l'éducation",
  'Livre sur la sociologie du travail',
  'Livre sur la sociologie des religions',
  'Livre sur les transformations sociales',
  'Livre de cuisine régionale',
  'Livre de cuisine végétarienne',
  'Livre de cuisine végétalienne',
  'Livre de cuisine économique',
  'Livre de cuisine gastronomique',
  'Livre de cuisine thérapeutique',
  'Livre de cuisine du monde',
  'Livre de boissons traditionnelles',
  'Livre de boulangerie',
  'Livre de chocolaterie',
  'Livre de conservation et fermentation',
  "Livre d'art culinaire",
  "Livre d'étiquette à table",
  "Livre d'organisation des repas",
  'Livre de pâtisserie traditionnelle',
  'Livre de jardinage urbain',
  'Livre de plantes médicinales',
  'Livre de botanique tropicale',
  "Livre d'aménagement paysager",
  "Livre d'entretien des plantes",
  'Livre de décoration événementielle',
  "Livre d'aménagement intérieur",
  'Livre de mobilier',
  'Livre de restauration de meubles',
  'Livre de construction écologique',
  "Livre d'architecture bioclimatique",
  "Livre d'urbanisme",
  'Livre de design industriel',
  'Livre de design textile',
  "Livre d'artisanat traditionnel",
  'Livre de jeux de société',
  'Livre de jeux de logique',
  'Livre de casse-têtes mathématiques',
  'Livre de sudoku',
  'Livre de mots croisés',
  'Livre de mots mêlés',
  'Livre de labyrinthes',
  'Livre de quiz',
  'Livre de culture générale en questions-réponses',
  'Livre de tests de personnalité',
  'Livre de tests psychotechniques',
  'Livre de jeux linguistiques',
  'Livre de jeux mathématiques',
  'Livre de défis intellectuels',
  'Livre de chasse au trésor',
  "Livre d'enquêtes à résoudre",
  'Livre de puzzles visuels',
  "Livre d'exercices de mémoire",
  'Livre de logique pour enfants',
  'Livre de casse-têtes pour adultes',
  'Livre de correspondance amoureuse',
  'Recueil de lettres historiques',
  'Recueil de lettres fictives',
  'Livre de discours célèbres',
  'Recueil de discours politiques',
  'Recueil de conversations philosophiques',
  'Livre de dialogues imaginaires',
  'Livre de confessions',
  'Livre de témoignages collectifs',
  "Livre de souvenirs d'enfance",
  'Livre de récits familiaux',
  'Livre de portraits de femmes',
  "Livre de portraits d'hommes",
  'Livre de récits de migration',
  'Livre de récits de diaspora',
  'Livre de parcours professionnels',
  'Livre de success stories',
  'Livre de leçons tirées de la vie',
  'Livre de réflexions quotidiennes',
  'Livre de méditations journalières',
  'Livre de prospective',
  'Livre de futurologie',
  'Livre de scénarios du futur',
  'Livre sur les civilisations futures',
  "Livre sur l'avenir de l'Afrique",
  "Livre sur l'avenir du travail",
  "Livre sur l'avenir de l'éducation",
  'Livre sur l’avenir de la médecine',
  'Livre sur l’avenir des technologies',
  "Livre sur les transformations de l'humanité",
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
  if (num <= 500) {
    return {
      family: 'Interactif, Carnets & Numérique',
      category: /interactif|numérique|multimédia|qr/i.test(label) ? 'presentations-visuelles' : 'cahiers-exercices',
      themeId: 'moderne',
      format: 'A4',
      tileGrad: 'from-blue-600 to-cyan-600',
      defaultIcon: 'Sparkles',
    };
  }
  if (num <= 530) {
    return {
      family: 'Romans & Fiction',
      category: 'litterature',
      themeId: 'elegant',
      format: 'A5',
      tileGrad: 'from-blue-500 to-indigo-600',
      defaultIcon: 'BookOpen',
    };
  }
  if (num <= 550) {
    return {
      family: 'Nouvelles & Récits',
      category: 'litterature',
      themeId: 'elegant',
      format: 'A5',
      tileGrad: 'from-indigo-500 to-blue-600',
      defaultIcon: 'BookMarked',
    };
  }
  if (num <= 565) {
    return {
      family: 'Poésie & Chants',
      category: 'litterature',
      themeId: 'elegant',
      format: 'A5',
      tileGrad: 'from-purple-500 to-indigo-600',
      defaultIcon: 'Feather',
    };
  }
  if (num <= 580) {
    return {
      family: 'Mythologie, Folklore & Civilisations',
      category: 'litterature',
      themeId: 'academique',
      format: 'A5',
      tileGrad: 'from-amber-600 to-orange-700',
      defaultIcon: 'Landmark',
    };
  }
  if (num <= 600) {
    return {
      family: 'Pédagogie & Éducation',
      category: 'manuels-pedagogiques',
      themeId: 'pedagogique',
      format: 'A4',
      tileGrad: 'from-violet-500 to-indigo-600',
      defaultIcon: 'GraduationCap',
    };
  }
  if (num <= 620) {
    return {
      family: 'Économie & Entreprise',
      category: 'livres-professionnels',
      themeId: 'corporate',
      format: 'A4',
      tileGrad: 'from-emerald-600 to-green-700',
      defaultIcon: 'Briefcase',
    };
  }
  if (num <= 640) {
    return {
      family: 'Agriculture, Écologie & Ressources',
      category: 'guides-pratiques',
      themeId: 'naturel',
      format: 'A4',
      tileGrad: 'from-lime-600 to-emerald-700',
      defaultIcon: 'Sun',
    };
  }
  if (num <= 660) {
    return {
      family: 'Patrimoine, Archéologie & Histoire',
      category: 'rapports-memoires',
      themeId: 'academique',
      format: 'A4',
      tileGrad: 'from-stone-600 to-slate-800',
      defaultIcon: 'History',
    };
  }
  if (num <= 680) {
    return {
      family: 'Cinéma, Audio, Danse & Jeux vidéo',
      category: 'formation',
      themeId: 'moderne',
      format: 'A4',
      tileGrad: 'from-fuchsia-600 to-purple-700',
      defaultIcon: 'Clapperboard',
    };
  }
  if (num <= 700) {
    return {
      family: 'Droit & Gouvernance',
      category: 'rapports-memoires',
      themeId: 'academique',
      format: 'A4',
      tileGrad: 'from-slate-600 to-indigo-700',
      defaultIcon: 'Scale',
    };
  }
  if (num <= 720) {
    return {
      family: 'Psychologie sociale & Sociologie',
      category: 'guides-pratiques',
      themeId: 'naturel',
      format: 'A5',
      tileGrad: 'from-teal-500 to-cyan-700',
      defaultIcon: 'Users',
    };
  }
  if (num <= 735) {
    return {
      family: 'Cuisine & Gastronomie',
      category: 'guides-pratiques',
      themeId: 'creatif',
      format: 'A4',
      tileGrad: 'from-orange-500 to-rose-600',
      defaultIcon: 'Utensils',
    };
  }
  if (num <= 750) {
    return {
      family: 'Maison, Jardin, Architecture & Design',
      category: 'guides-pratiques',
      themeId: 'naturel',
      format: 'A4',
      tileGrad: 'from-emerald-500 to-teal-600',
      defaultIcon: 'Home',
    };
  }
  if (num <= 770) {
    return {
      family: 'Jeux, Logique & Casse-têtes',
      category: 'cahiers-exercices',
      themeId: 'creatif',
      format: 'A4',
      tileGrad: 'from-pink-500 to-rose-600',
      defaultIcon: 'Puzzle',
    };
  }
  if (num <= 790) {
    return {
      family: 'Lettres, Discours & Témoignages',
      category: 'litterature',
      themeId: 'elegant',
      format: 'A5',
      tileGrad: 'from-rose-500 to-amber-600',
      defaultIcon: 'ScrollText',
    };
  }
  return {
    family: 'Prospective & Avenir',
    category: 'rapports-memoires',
    themeId: 'moderne',
    format: 'A4',
    tileGrad: 'from-cyan-600 to-indigo-700',
    defaultIcon: 'Compass',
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

/**
 * Formate un libellé court pour la bande défilante de l'accueil :
 * supprime les préfixes répétitifs (« Livre de », « Livre sur », « Roman de », « Récit de », etc.)
 * sans modifier le catalogue complet utilisé dans la fenêtre de création de projet.
 */
export function formatBookTypeTickerLabel(label: string): string {
  let out = label.trim();
  if (!out) return label;
  if (/^Livre dont vous êtes le héros$/i.test(out)) {
    return 'Vous êtes le héros';
  }
  // Supprimer "<Type> de/d'/du/des/sur/pour/en ..."
  out = out.replace(
    /^(?:Livre|Roman|Manuel|Guide|Recueil|Cahier|Récit|Carnet|Journal|Pièce|Nouvelle|Anthologie|Biographie)\s+(?:sur\s+(?:les\s+|la\s+|le\s+|l['’])?|pour\s+(?:les\s+|la\s+|le\s+|l['’])?|de\s+(?:la\s+|l['’])?|du\s+|des\s+|d['’]|en\s+)/i,
    ''
  );
  // Supprimer "Livre à ..." / "Roman à ..." (sauf "à remplir")
  out = out.replace(/^(?:Livre|Roman)\s+à\s+(?!remplir\b)/i, '');
  // Supprimer "Livre " / "Livre-" / "Roman " restant en tête
  out = out.replace(/^(?:Livre|Roman)(?:\s+|-)/i, '');
  out = out.trim();
  if (!out) return label;
  return out.charAt(0).toUpperCase() + out.slice(1);
}

