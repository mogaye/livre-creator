import type { EditorialLayoutVariant, EditorialZoneItem } from '../model/types';
import { createId } from '../model/defaults';
import { containsMathExpression, splitTextIntoMathSegments } from './mathEngine';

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

export function shouldRenderCalloutPrimaryBody(
  layoutVariant: EditorialLayoutVariant | undefined,
  zones: EditorialZoneItem[] | undefined
): boolean {
  if (!zones || zones.length === 0) return true;
  return (
    !layoutVariant ||
    layoutVariant === 'standard' ||
    layoutVariant === 'qcm' ||
    layoutVariant === 'pull-quote'
  );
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
      if (existingZones.some((z) => /^Étape\s+/i.test(z.label || ''))) {
        return {
          id: createId('zone'),
          label: `Étape ${nextNum}`,
          content: 'Décrire cette étape…',
          role: 'step',
        };
      }
      const isObjectiveBlock =
        meta.componentId === 'C001' || /objectif/i.test(meta.title || '');
      if (isObjectiveBlock) {
        const existingLabels = existingZones.map((z) => (z.label || '').trim().toLowerCase());
        const suggestedObjectiveLabel =
          nextNum === 4 &&
          existingLabels.includes('savoir') &&
          existingLabels.includes('savoir-faire') &&
          existingLabels.includes('maîtrise')
            ? 'Application'
            : `Objectif ${nextNum}`;
        return {
          id: createId('zone'),
          label: suggestedObjectiveLabel,
          content: 'Préciser l’objectif attendu…',
          role: 'step',
        };
      }
      if (existingZones.length > 0) {
        return {
          id: createId('zone'),
          label: `Point ${nextNum}`,
          content: 'Préciser le contenu…',
          role: 'step',
        };
      }
      return {
        id: createId('zone'),
        label: `Étape ${nextNum}`,
        content: 'Décrire cette étape…',
        role: 'step',
      };
    }
  }
}

function countWrappedLines(text: string, charsPerLine: number): number {
  const safeChars = Math.max(12, charsPerLine);
  const trimmed = text.trim();
  if (!trimmed) return 1;
  return trimmed
    .split('\n')
    .reduce((sum, line) => {
      if (!containsMathExpression(line)) {
        return sum + Math.max(1, Math.ceil(line.length / safeChars));
      }
      const segs = splitTextIntoMathSegments(line);
      let visualChars = 0;
      let extraLines = 0;
      for (const seg of segs) {
        if (seg.type === 'text') {
          visualChars += seg.text.length;
        } else {
          const latex = seg.latex ?? seg.raw ?? '';
          const hasTallConstruct = /\\(?:frac|dfrac|cfrac|sum|int|prod|lim|binom|begin\{)/.test(latex);
          if (seg.displayMode) {
            extraLines += hasTallConstruct ? 2.4 : 1.6;
          } else {
            visualChars += Math.min(28, Math.max(6, Math.round(latex.length * 0.55)));
            if (hasTallConstruct) extraLines += 0.6;
          }
        }
      }
      const wrappedTextLines = visualChars > 0 ? Math.max(1, Math.ceil(visualChars / safeChars)) : 0;
      return sum + Math.max(1, Math.ceil(wrappedTextLines + extraLines));
    }, 0);
}

export function estimateCalloutHeightMm(
  meta: CalloutZoneContextMeta,
  zones: EditorialZoneItem[],
  bodyText: string,
  currentHeightMm: number,
  options?: {
    widthMm?: number;
    fontSizePt?: number;
    lineHeight?: number;
    allowShrink?: boolean;
    showControls?: boolean;
    hasFooterNote?: boolean;
  }
): number {
  const layout = meta.layoutVariant || 'standard';
  const widthMm = options?.widthMm ?? 145;
  const fontSizePt = options?.fontSizePt ?? 10;
  const lineHeight = options?.lineHeight ?? 1.4;
  const charsPerLine = Math.max(18, Math.round(((widthMm - 16) / 131) * 58 * (10 / Math.max(7, fontSizePt))));
  const lineStepMm = (fontSizePt * 0.3528) * lineHeight;

  const showPrimaryBody = shouldRenderCalloutPrimaryBody(layout, zones);
  const bodyLines =
    showPrimaryBody && bodyText.trim()
      ? Math.max(1, countWrappedLines(bodyText, charsPerLine))
      : 0;
  const headerAndPaddingMm = 15;
  const bodyMm = bodyLines > 0 ? bodyLines * lineStepMm + 2.5 : 0;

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
      const cellChars = Math.max(12, Math.round(charsPerLine / cols));
      for (let i = 0; i < zones.length; i += cols) {
        let maxRowLines = 1;
        for (let c = 0; c < cols && i + c < zones.length; c++) {
          const z = zones[i + c];
          const lines = (z.label ? 1 : 0) + countWrappedLines(z.content || '', cellChars);
          maxRowLines = Math.max(maxRowLines, lines);
        }
        zonesMm += 4 + maxRowLines * (lineStepMm * 0.92);
      }
    } else if (layout === 'gallery') {
      zonesMm = Math.ceil(zones.length / 3) * 18;
    } else if (layout === 'recipe') {
      const metaZones = zones.filter((z) => z.role === 'meta');
      const otherZones = zones.filter((z) => z.role !== 'meta');
      const otherRows = Math.ceil(otherZones.length / 2);
      zonesMm = metaZones.length * 7.5 + otherRows * 15;
    } else if (layout === 'family-tree') {
      zonesMm = zones.reduce((sum, z) => {
        const lines = (z.label ? 1 : 0) + countWrappedLines(z.content || '', charsPerLine - 6);
        return sum + 5 + lines * (lineStepMm * 0.9);
      }, 0);
    } else if (layout === 'timeline') {
      zonesMm = zones.reduce((sum, z) => {
        const lines = countWrappedLines(z.content || '', charsPerLine - 4);
        return sum + 4.5 + lines * (lineStepMm * 0.88);
      }, 0);
    } else if (layout === 'qcm' || layout === 'dialogue') {
      zonesMm = zones.reduce((sum, z) => {
        const combined = z.label ? `${z.label} ${z.content || ''}` : z.content || '';
        const lines = countWrappedLines(combined, charsPerLine - 6);
        return sum + 3.8 + lines * (lineStepMm * 0.9);
      }, 0);
    } else {
      zonesMm = zones.reduce((sum, z) => {
        const cleanLabel = (z.label || '').replace(/\s*:+\s*$/, '').trim();
        const combined = cleanLabel ? `${cleanLabel} : ${z.content || ''}` : z.content || '';
        const lines = countWrappedLines(combined, charsPerLine - 4);
        return sum + 1.8 + lines * (lineStepMm * 0.92);
      }, 0);
    }
  }

  const controlsMm = options?.showControls === false ? 0 : 7;
  const footerMm = options?.hasFooterNote ? 5.5 : 0;
  const computedMm = Math.max(24, Math.ceil(headerAndPaddingMm + bodyMm + zonesMm + controlsMm + footerMm));

  if (options?.allowShrink) {
    return computedMm;
  }
  return Math.max(currentHeightMm, computedMm);
}
