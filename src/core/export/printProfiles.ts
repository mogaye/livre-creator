import type { BookDocument, PageFormatKey } from '../model/types';
import { buildSectionFormatPatch } from '../layout/units';

export type PrintProfileId =
  | 'kdp-6x9'
  | 'lulu-royal'
  | 'imprimeur-a4'
  | 'imprimeur-a5'
  | 'poche-11x18';

export interface PrintProfile {
  id: PrintProfileId;
  name: string;
  provider: string;
  format: PageFormatKey;
  dimensionsLabel: string;
  margins: {
    top: number;
    bottom: number;
    inner: number;
    outer: number;
    gutter: number;
  };
  bleedMm: number;
  safetyMarginMm: number;
  mirrorMargins: boolean;
  description: string;
}

export const PRINT_PROFILES: PrintProfile[] = [
  {
    id: 'kdp-6x9',
    name: 'Amazon KDP 6 × 9 po',
    provider: 'KDP',
    format: 'TRADE_6X9',
    dimensionsLabel: '152.4 × 228.6 mm',
    margins: { top: 19, bottom: 19, inner: 19, outer: 14, gutter: 4 },
    bleedMm: 3.2,
    safetyMarginMm: 6.4,
    mirrorMargins: true,
    description: 'Format standard roman/essai Amazon KDP avec fond perdu 3.2 mm et marges miroir.',
  },
  {
    id: 'lulu-royal',
    name: 'Lulu Royal (156 × 234 mm)',
    provider: 'Lulu',
    format: 'ROYAL',
    dimensionsLabel: '156 × 234 mm',
    margins: { top: 20, bottom: 20, inner: 20, outer: 16, gutter: 4 },
    bleedMm: 3.175,
    safetyMarginMm: 6.35,
    mirrorMargins: true,
    description: 'Gabarit Lulu grand format littéraire et essais universitaires.',
  },
  {
    id: 'imprimeur-a4',
    name: 'Imprimeur Offset A4',
    provider: 'Imprimerie',
    format: 'A4',
    dimensionsLabel: '210 × 297 mm',
    margins: { top: 20, bottom: 20, inner: 20, outer: 18, gutter: 4 },
    bleedMm: 3,
    safetyMarginMm: 5,
    mirrorMargins: false,
    description: 'Standard manuels scolaires, cahiers d’exercices et rapports professionnels.',
  },
  {
    id: 'imprimeur-a5',
    name: 'Imprimeur A5 Compact',
    provider: 'Imprimerie',
    format: 'A5',
    dimensionsLabel: '148 × 210 mm',
    margins: { top: 16, bottom: 18, inner: 18, outer: 14, gutter: 3 },
    bleedMm: 3,
    safetyMarginMm: 5,
    mirrorMargins: true,
    description: 'Format guide pratique, livret de formation ou carnet de poche.',
  },
  {
    id: 'poche-11x18',
    name: 'Poche Français 11 × 18 cm',
    provider: 'Édition Poche',
    format: 'POCHE',
    dimensionsLabel: '110 × 180 mm',
    margins: { top: 14, bottom: 16, inner: 15, outer: 12, gutter: 3 },
    bleedMm: 3,
    safetyMarginMm: 4,
    mirrorMargins: true,
    description: 'Format livre de poche classique à marges intérieures renforcées.',
  },
];

export function applyPrintProfileToDocument(doc: BookDocument, profileId: PrintProfileId): BookDocument {
  const profile = PRINT_PROFILES.find((p) => p.id === profileId);
  if (!profile) return doc;
  const formatPatch = buildSectionFormatPatch(profile.format);

  return {
    ...doc,
    sections: doc.sections.map((sec) => ({
      ...sec,
      ...formatPatch,
      orientation: 'portrait',
      margins: { ...profile.margins },
      bleedMm: profile.bleedMm,
      safetyMarginMm: profile.safetyMarginMm,
      mirrorMargins: profile.mirrorMargins,
    })),
  };
}
