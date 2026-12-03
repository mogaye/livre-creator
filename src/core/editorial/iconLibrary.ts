import { icons, type LucideIcon } from 'lucide-react';

export type IconName = keyof typeof icons;

export type IconCategoryId =
  | 'all'
  | 'education'
  | 'sciences'
  | 'nature'
  | 'arrows'
  | 'symbols'
  | 'objects';

export interface IconCategoryDef {
  id: IconCategoryId;
  label: string;
}

export interface IconEntry {
  name: IconName;
  category: Exclude<IconCategoryId, 'all'>;
  keywords: string;
}

export const ICON_CATEGORIES: IconCategoryDef[] = [
  { id: 'all', label: 'Toutes' },
  { id: 'education', label: 'Éducation & Cours' },
  { id: 'sciences', label: 'Sciences & Maths' },
  { id: 'nature', label: 'Nature & Géo' },
  { id: 'arrows', label: 'Flèches & Schémas' },
  { id: 'symbols', label: 'Repères & Symboles' },
  { id: 'objects', label: 'Objets & Médias' },
];

export const ICON_COLOR_SWATCHES: { color: string; label: string }[] = [
  { color: '#2E6F40', label: 'Vert manuel' },
  { color: '#059669', label: 'Vert émeraude' },
  { color: '#0D9488', label: 'Turquoise' },
  { color: '#2563EB', label: 'Bleu cobalt' },
  { color: '#1E3A8A', label: 'Bleu marine' },
  { color: '#7C3AED', label: 'Violet' },
  { color: '#DB2777', label: 'Rose' },
  { color: '#DC2626', label: 'Rouge' },
  { color: '#EA580C', label: 'Orange' },
  { color: '#D97706', label: 'Ambre' },
  { color: '#334155', label: 'Ardoise' },
  { color: '#0F172A', label: 'Noir encre' },
];

// Mots-clés français associés aux fragments de noms d'icônes Lucide
const TOKEN_FRENCH_SYNONYMS: [RegExp, string][] = [
  [/pencil|pen(?![a-z])|stylus/i, 'crayon stylo ecrire exercice rediger'],
  [/book|notebook|library|journal/i, 'livre manuel cahier lecture cours bibliotheque'],
  [/graduation|school|backpack|university/i, 'ecole etude diplome eleve classe universite'],
  [/file|document|clipboard|note|sticky/i, 'document fiche feuille note exercice'],
  [/highlighter|eraser|ruler/i, 'surligneur gomme regle mesurer geometrie'],
  [/lightbulb|sparkles|brain/i, 'idee astuce retenir cerveau reflexion intelligence'],
  [/alert|trianglealert|octagon|shieldalert|siren/i, 'attention danger piege erreur avertissement'],
  [/info|help|circlehelp/i, 'information aide question savoir'],
  [/check|badgecheck|circlecheck/i, 'valider juste correct coche objectif reussite'],
  [/x(?=[A-Z]|$)|ban|slash/i, 'faux erreur fermer interdit annuler'],
  [/atom|flask|testtube|microscope|dna|telescope|beaker/i, 'science chimie physique biologie laboratoire experience'],
  [/calc|sigma|pi(?=[A-Z]|$)|divide|plus|minus|percent|equal|infinity|function/i, 'maths calcul equation nombre operation'],
  [/triangle|circle|square|hexagon|pentagon|octagon|diamond|cone|cylinder|pyramid|box/i, 'geometrie forme figure volume'],
  [/compass|scale|thermometer|gauge|magnet|zap|flame|droplet/i, 'mesure temperature aimant energie electricite feu eau'],
  [/leaf|tree|flower|sprout|clover|palmtree|wheat/i, 'plante feuille arbre nature botanique ecologie'],
  [/sun|moon|cloud|rain|snow|wind|rainbow|umbrella|sunrise|sunset/i, 'soleil lune nuage pluie neige meteo climat'],
  [/globe|earth|map|mountain|waves|compass/i, 'terre monde geographie carte montagne mer ocean'],
  [/fish|bird|bug|cat|dog|rabbit|turtle|paw|bone|feather|egg|snail|squirrel|worm|rat/i, 'animal faune poisson oiseau insecte'],
  [/apple|carrot|banana|cherry|grape|lemon|milk|bread|utensils|coffee|cake|pizza/i, 'fruit aliment nourriture pomme nutrition'],
  [/arrow|chevron|corner|move|undo|redo|refresh|rotate|repeat|trending|shuffle/i, 'fleche direction schema cycle progression'],
  [/git|workflow|waypoints|network|share/i, 'diagramme reseau schema etape lien'],
  [/star|heart|award|trophy|medal|crown|flag|target|bookmark|pin|tag/i, 'etoile coeur recompense trophee drapeau cible favori'],
  [/bell|megaphone|message|quote|speech|mic|volume/i, 'cloche annonce dialogue citation oral son audio'],
  [/eye|ear|hand|thumbs|smile|frown|user|users|baby/i, 'oeil vue ecoute main pouce visage personne eleve'],
  [/search|zoom|filter|sliders/i, 'loupe chercher observer zoomer'],
  [/lock|unlock|key|shield/i, 'cadenas cle securite proteger'],
  [/clock|timer|alarm|hourglass|watch|calendar|history/i, 'horloge temps heure minute calendrier date duree'],
  [/camera|image|video|film|music|headphones|radio|tv|play|pause/i, 'photo image video musique casque ecouter lire'],
  [/mail|inbox|send|phone|smartphone|laptop|monitor|printer|wifi/i, 'courrier lettre message telephone ordinateur ecran imprimante'],
  [/home|building|factory|store|hospital|church|landmark|tent/i, 'maison batiment ville lieu monument'],
  [/car|bus|train|bike|plane|ship|rocket|truck|anchor/i, 'voiture bus train velo avion bateau fusee transport'],
  [/wrench|hammer|scissors|paperclip|pin|trash|folder|archive|briefcase/i, 'outil bricolage ciseaux trombone poubelle dossier'],
  [/euro|dollar|coins|wallet|banknote|creditcard|receipt|shopping/i, 'argent monnaie prix euro achat budget economie'],
  [/bar|pie|linechart|chart|table|grid|layout|columns/i, 'graphique statistique tableau grille mise en page'],
];

const CATEGORY_RULES: [Exclude<IconCategoryId, 'all'>, RegExp][] = [
  ['arrows', /^(Arrow|Chevron|Corner|Move|Undo|Redo|Refresh|Rotate|Repeat|Shuffle|Trending|Chevrons|Git|Workflow|Waypoints|Split|Merge|Fold|Unfold)/i],
  ['sciences', /^(Atom|Flask|TestTube|Microscope|Dna|Telescope|Beaker|Calculator|Sigma|Pi$|Divide|Plus|Minus|Percent|Equal|Infinity|Binary|Orbit|Magnet|Zap|Flame|Droplet|Thermometer|Scale|Gauge|Radius|Diameter|Axis|Chart|BarChart|PieChart|LineChart|Activity|Cpu|Circuit|Syringe|Pill|Stethoscope|HeartPulse|Biohazard|Radiation|Satellite)/i],
  ['nature', /^(Leaf|Tree|Flower|Sprout|Clover|Sun|Moon|Cloud|Rain|Snow|Wind|Rainbow|Mountain|Globe|Earth|Map|Waves|Fish|Bird|Bug|Cat|Dog|Rabbit|Turtle|Paw|Feather|Egg|Snail|Squirrel|Worm|Rat|Apple|Carrot|Banana|Cherry|Grape|Wheat|Citrus|Anchor|Palmtree|Tent|Compass)/i],
  ['education', /^(Book|Notebook|Library|GraduationCap|School|Backpack|Pencil|Pen|Highlighter|Eraser|Ruler|Clipboard|FileText|Files|FileCheck|StickyNote|Lightbulb|Brain|SpellCheck|Languages|WholeWord|CaseSensitive|Quote|List|Heading|Type|Align|Table|Presentation|Projector)/i],
  ['symbols', /^(Alert|Info|Help|CircleHelp|Check|Badge|Shield|Star|Heart|Award|Trophy|Medal|Crown|Flag|Target|Bookmark|Pin|Tag|Bell|Sparkle|Flame|Eye|Lock|Unlock|Key|Smile|Frown|Laugh|Meh|Thumbs|Ban|CircleAlert|TriangleAlert|Octagon|CircleCheck|CircleX|SquareCheck)/i],
];

function classifyIcon(name: string): Exclude<IconCategoryId, 'all'> {
  for (const [cat, re] of CATEGORY_RULES) {
    if (re.test(name)) return cat;
  }
  return 'objects';
}

function buildKeywords(name: string): string {
  const spaced = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase();
  const extras: string[] = [spaced, name.toLowerCase()];
  for (const [re, tags] of TOKEN_FRENCH_SYNONYMS) {
    if (re.test(name)) {
      extras.push(tags);
    }
  }
  return extras.join(' ');
}

export const ALL_ICON_NAMES: IconName[] = Object.keys(icons) as IconName[];

export const ICON_CATALOG_COUNT: number = ALL_ICON_NAMES.length;

export const ICON_CATALOG: IconEntry[] = ALL_ICON_NAMES.map((name) => ({
  name,
  category: classifyIcon(name),
  keywords: buildKeywords(name),
}));

export function filterIcons(query: string, category: IconCategoryId = 'all'): IconEntry[] {
  const q = query
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const terms = q ? q.split(/\s+/).filter(Boolean) : [];

  return ICON_CATALOG.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (terms.length === 0) return true;
    return terms.every((term) => entry.keywords.includes(term));
  });
}

export function getLucideIconComponent(name: string): LucideIcon {
  const candidate = icons[name as IconName];
  return candidate ?? icons.Sparkles;
}

export function formatIconDisplayName(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}
