import type { NumberingFormat, PageFormatKey, PageOrientation, Section } from '../model/types';

export const MM_TO_PX = 96 / 25.4;
export const MM_TO_PT = 72 / 25.4;
export const PT_TO_MM = 25.4 / 72;

export const PAGE_FORMATS: Record<PageFormatKey, { label: string; widthMm: number; heightMm: number }> = {
  A4: { label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  A5: { label: 'A5 (148 × 210 mm)', widthMm: 148, heightMm: 210 },
  A6: { label: 'A6 (105 × 148 mm)', widthMm: 105, heightMm: 148 },
  B5: { label: 'B5 (176 × 250 mm)', widthMm: 176, heightMm: 250 },
  LETTER: { label: 'US Letter (215,9 × 279,4 mm)', widthMm: 215.9, heightMm: 279.4 },
  LEGAL: { label: 'US Legal (215,9 × 355,6 mm)', widthMm: 215.9, heightMm: 355.6 },
  SQUARE: { label: 'Format Carré (210 × 210 mm)', widthMm: 210, heightMm: 210 },
  CUSTOM: { label: 'Format personnalisé', widthMm: 170, heightMm: 240 },
};

export function getSectionDimensionsMm(section: Pick<Section, 'format' | 'customWidthMm' | 'customHeightMm' | 'orientation'>): {
  widthMm: number;
  heightMm: number;
} {
  const base =
    section.format === 'CUSTOM'
      ? { widthMm: Math.max(50, section.customWidthMm), heightMm: Math.max(50, section.customHeightMm) }
      : PAGE_FORMATS[section.format] ?? PAGE_FORMATS.A4;

  const orientation: PageOrientation = section.orientation;
  if (orientation === 'landscape' && base.widthMm < base.heightMm) {
    return { widthMm: base.heightMm, heightMm: base.widthMm };
  }
  if (orientation === 'portrait' && base.widthMm > base.heightMm) {
    return { widthMm: base.heightMm, heightMm: base.widthMm };
  }
  return { widthMm: base.widthMm, heightMm: base.heightMm };
}

export function mmToPx(mm: number, zoom = 1): number {
  return mm * MM_TO_PX * zoom;
}

export function pxToMm(px: number, zoom = 1): number {
  return px / (MM_TO_PX * zoom);
}

export function mmToPt(mm: number): number {
  return mm * MM_TO_PT;
}

export function ptToMm(pt: number): number {
  return pt * PT_TO_MM;
}

export function formatNumber(n: number, format: NumberingFormat): string {
  if (format === 'none' || n <= 0) return '';
  switch (format) {
    case 'arabic':
      return String(n);
    case 'roman-upper':
      return toRoman(n);
    case 'roman-lower':
      return toRoman(n).toLowerCase();
    case 'alpha-upper':
      return toAlpha(n);
    case 'alpha-lower':
      return toAlpha(n).toLowerCase();
    default:
      return String(n);
  }
}

function toRoman(num: number): string {
  const map: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = Math.max(1, Math.floor(num));
  let out = '';
  for (const [val, sym] of map) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

function toAlpha(num: number): string {
  let n = Math.max(1, Math.floor(num));
  let res = '';
  while (n > 0) {
    n--;
    res = String.fromCharCode(65 + (n % 26)) + res;
    n = Math.floor(n / 26);
  }
  return res;
}

/**
 * Calcule l'épaisseur du dos (tranche) d'un livre en millimètres selon le nombre de pages,
 * le grammage du papier (g/m²) et le type de reliure.
 */
export function calculateSpineWidthMm(
  pageCount: number,
  paperWeightGsm = 90,
  coverType: 'paperback' | 'hardcover' = 'paperback'
): number {
  const sheets = Math.max(1, Math.ceil(pageCount / 2));
  // Épaisseur moyenne feuille bouffante/standard : ~0.105 mm à 80gsm, proportionnelle au grammage
  const sheetThicknessMm = (paperWeightGsm / 80) * 0.105;
  const coverAllowanceMm = coverType === 'hardcover' ? 4.5 : 0.8;
  return Number((sheets * sheetThicknessMm + coverAllowanceMm).toFixed(2));
}
