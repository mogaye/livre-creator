import type { EditorialLayoutVariant, EditorialZoneItem } from '../model/types';
import { createId } from '../model/defaults';

export interface CalloutZoneContextMeta {
  componentId?: string;
  title?: string;
  layoutVariant?: EditorialLayoutVariant;
  columns?: 1 | 2 | 3;
}

export interface ZonesUiMeta {
  sectionLabel: string;
  addLabel: string;
  itemSingular: string;
  isTrueFalse: boolean;
}

export function isTrueFalseCallout(
  meta: CalloutZoneContextMeta,
  zones: EditorialZoneItem[] = []
): boolean {
  if (meta.componentId === 'C034') return true;
  const titleLower = (meta.title || '').toLowerCase();
  if (titleLower.includes('vrai') && titleLower.includes('faux')) return true;
  return zones.some(
    (z) => /affirmation/i.test(z.content) || /\[\s*vrai\s*\/\s*faux\s*\]/i.test(z.content)
  );
}

export function getZonesUiMeta(
  meta: CalloutZoneContextMeta,
  zones: EditorialZoneItem[] = []
): ZonesUiMeta {
  const count = zones.length;
  if (isTrueFalseCallout(meta, zones)) {
    return {
      sectionLabel: `Affirmations (${count})`,
      addLabel: 'Ajouter une affirmation',
      itemSingular: 'Affirmation',
      isTrueFalse: true,
    };
  }

  switch (meta.layoutVariant) {
    case 'qcm':
      return {
        sectionLabel: `Propositions (${count})`,
        addLabel: 'Ajouter une proposition',
        itemSingular: 'Proposition',
        isTrueFalse: false,
      };
    case 'checklist':
      return {
        sectionLabel: `Éléments à cocher (${count})`,
        addLabel: 'Ajouter un élément',
        itemSingular: 'Élément',
        isTrueFalse: false,
      };
    case 'timeline':
      return {
        sectionLabel: `Étapes chronologiques (${count})`,
        addLabel: 'Ajouter une étape',
        itemSingular: 'Étape',
        isTrueFalse: false,
      };
    case 'dialogue':
      return {
        sectionLabel: `Répliques (${count})`,
        addLabel: 'Ajouter une réplique',
        itemSingular: 'Réplique',
        isTrueFalse: false,
      };
    case 'recipe':
      return {
        sectionLabel: `Blocs du protocole (${count})`,
        addLabel: 'Ajouter un bloc',
        itemSingular: 'Bloc',
        isTrueFalse: false,
      };
    case 'family-tree':
      return {
        sectionLabel: `Nœuds hiérarchiques (${count})`,
        addLabel: 'Ajouter un nœud',
        itemSingular: 'Nœud',
        isTrueFalse: false,
      };
    case 'equation-box':
      return {
        sectionLabel: `Formules & remarques (${count})`,
        addLabel: 'Ajouter une ligne',
        itemSingular: 'Ligne',
        isTrueFalse: false,
      };
    case 'gallery':
      return {
        sectionLabel: `Vignettes (${count})`,
        addLabel: 'Ajouter une vignette',
        itemSingular: 'Vignette',
        isTrueFalse: false,
      };
    case 'comparison':
    case 'two-columns':
    case 'asymmetric':
    case 'magazine':
      return {
        sectionLabel: `Colonnes / Blocs (${count})`,
        addLabel: 'Ajouter un bloc',
        itemSingular: 'Bloc',
        isTrueFalse: false,
      };
    case 'numbered-steps':
      return {
        sectionLabel: `Étapes (${count})`,
        addLabel: 'Ajouter une étape',
        itemSingular: 'Étape',
        isTrueFalse: false,
      };
    default:
      return {
        sectionLabel: `Zones internes (${count})`,
        addLabel: 'Ajouter une zone',
        itemSingular: 'Zone',
        isTrueFalse: false,
      };
  }
}

export function createNextZoneForCallout(
  meta: CalloutZoneContextMeta,
  existingZones: EditorialZoneItem[] = []
): EditorialZoneItem {
  const nextIndex = existingZones.length;
  const nextNum = nextIndex + 1;
  const nextLetter = String.fromCharCode(65 + (nextIndex % 26));

  if (isTrueFalseCallout(meta, existingZones)) {
    return {
      id: createId('zone'),
      label: String(nextNum),
      content: `Affirmation ${nextLetter} : …  [Vrai / Faux]`,
      role: 'option',
    };
  }

  switch (meta.layoutVariant) {
    case 'qcm':
      return {
        id: createId('zone'),
        label: nextLetter,
        content: 'Nouvelle proposition à analyser.',
        role: 'option',
      };
    case 'checklist':
      return {
        id: createId('zone'),
        label: `Critère ${nextNum}`,
        content: 'Nouvel élément à vérifier.',
        role: 'option',
      };
    case 'timeline':
      return {
        id: createId('zone'),
        label: `Étape ${nextNum}`,
        content: 'Description de l’étape chronologique.',
        role: 'step',
      };
    case 'dialogue':
      return {
        id: createId('zone'),
        label: `Interlocuteur ${nextNum}`,
        content: 'Nouvelle réplique…',
        role: 'text',
      };
    case 'recipe':
      return {
        id: createId('zone'),
        label: `Étape ${nextNum}`,
        content: 'Détail de la préparation…',
        role: 'step',
      };
    case 'family-tree':
      return {
        id: createId('zone'),
        label: `Niveau ${nextNum}`,
        content: 'Nouvel élément hiérarchique',
        role: 'text',
      };
    case 'equation-box':
      return {
        id: createId('zone'),
        label: 'Remarque',
        content: 'Précision ou formule complémentaire',
        role: 'text',
      };
    case 'gallery':
      return {
        id: createId('zone'),
        label: `Fig. ${nextNum}`,
        content: 'Légende de l’illustration',
        role: 'image',
      };
    case 'comparison':
    case 'two-columns':
    case 'asymmetric':
    case 'magazine':
      return {
        id: createId('zone'),
        label: `Bloc ${nextLetter}`,
        content: 'Nouveau contenu…',
        role: 'text',
      };
    default: {
      if (meta.componentId === 'C032' || existingZones.some((z) => (z.label || '').includes('★'))) {
        return {
          id: createId('zone'),
          label: `${'★'.repeat(Math.min(4, nextNum))} Niveau ${nextNum}`,
          content: 'Nouvel exercice d’application.',
          role: 'step',
        };
      }
      if (existingZones.some((z) => /^Partie\s+/i.test(z.label || ''))) {
        return {
          id: createId('zone'),
          label: `Partie ${nextLetter}`,
          content: 'Nouvelle partie du problème.',
          role: 'step',
        };
      }
      return {
        id: createId('zone'),
        label: `Étape ${nextNum}`,
        content: 'Nouveau contenu…',
        role: 'step',
      };
    }
  }
}

export function estimateCalloutHeightMm(
  meta: CalloutZoneContextMeta,
  zones: EditorialZoneItem[],
  bodyText: string,
  currentHeightMm: number
): number {
  const layout = meta.layoutVariant || 'standard';
  const bodyLines = bodyText.trim()
    ? Math.max(1, bodyText.split('\n').reduce((sum, l) => sum + Math.max(1, Math.ceil(l.length / 58)), 0))
    : 0;
  const baseHeaderAndBodyMm = 17 + bodyLines * 4.5;

  let zonesMm = 0;
  if (zones.length > 0) {
    if (
      layout === 'comparison' ||
      layout === 'two-columns' ||
      layout === 'asymmetric' ||
      layout === 'magazine' ||
      (meta.columns ?? 1) >= 2
    ) {
      const cols = meta.columns === 3 ? 3 : 2;
      zonesMm = Math.ceil(zones.length / cols) * 15;
    } else if (layout === 'gallery') {
      zonesMm = Math.ceil(zones.length / 3) * 18;
    } else if (layout === 'recipe') {
      const metaCount = zones.filter((z) => z.role === 'meta').length;
      const otherCount = zones.length - metaCount;
      zonesMm = metaCount * 7.5 + Math.ceil(otherCount / 2) * 16;
    } else if (layout === 'family-tree') {
      zonesMm = zones.length * 13;
    } else {
      zonesMm = zones.length * 9.5;
    }
  }

  const controlsMm = 8;
  return Math.max(currentHeightMm, Math.round(baseHeaderAndBodyMm + zonesMm + controlsMm));
}
