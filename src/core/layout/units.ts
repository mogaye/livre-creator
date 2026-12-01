import type { NumberingFormat, PageFormatKey, PageOrientation, Section } from '../model/types';

export const MM_TO_PX = 96 / 25.4;
export const MM_TO_PT = 72 / 25.4;
export const PT_TO_MM = 25.4 / 72;

export interface PageFormatMeta {
  label: string;
  shortLabel: string;
  category: 'iso' | 'edition' | 'us' | 'custom';
  widthMm: number;
  heightMm: number;
}

export const PAGE_FORMATS: Record<PageFormatKey, PageFormatMeta> = {
  A4: { label: 'A4 (210 × 297 mm)', shortLabel: 'A4', category: 'iso', widthMm: 210, heightMm: 297 },
  A5: { label: 'A5 (148 × 210 mm)', shortLabel: 'A5', category: 'iso', widthMm: 148, heightMm: 210 },
  A6: { label: 'A6 (105 × 148 mm)', shortLabel: 'A6', category: 'iso', widthMm: 105, heightMm: 148 },
  A3: { label: 'A3 (297 × 420 mm)', shortLabel: 'A3', category: 'iso', widthMm: 297, heightMm: 420 },
  B5: { label: 'B5 (176 × 250 mm)', shortLabel: 'B5', category: 'iso', widthMm: 176, heightMm: 250 },
  B4: { label: 'B4 (250 × 353 mm)', shortLabel: 'B4', category: 'iso', widthMm: 250, heightMm: 353 },
  POCHE: { label: 'Livre de poche (110 × 178 mm)', shortLabel: 'Poche', category: 'edition', widthMm: 110, heightMm: 178 },
  ROMAN: { label: 'Roman / Broché (140 × 216 mm)', shortLabel: 'Roman', category: 'edition', widthMm: 140, heightMm: 216 },
  ROYAL: { label: 'Grand format Royal (160 × 240 mm)', shortLabel: 'Royal', category: 'edition', widthMm: 160, heightMm: 240 },
  TRADE_6X9: { label: 'US Trade 6×9" (152,4 × 228,6 mm)', shortLabel: '6×9"', category: 'edition', widthMm: 152.4, heightMm: 228.6 },
  SQUARE: { label: 'Format Carré (210 × 210 mm)', shortLabel: 'Carré', category: 'edition', widthMm: 210, heightMm: 210 },
  LETTER: { label: 'US Letter (215,9 × 279,4 mm)', shortLabel: 'Letter', category: 'us', widthMm: 215.9, heightMm: 279.4 },
  LEGAL: { label: 'US Legal (215,9 × 355,6 mm)', shortLabel: 'Legal', category: 'us', widthMm: 215.9, heightMm: 355.6 },
  TABLOID: { label: 'Tabloïd / Ledger (279,4 × 431,8 mm)', shortLabel: 'Tabloïd', category: 'us', widthMm: 279.4, heightMm: 431.8 },
  CUSTOM: { label: 'Format personnalisé (mm)', shortLabel: 'Perso', category: 'custom', widthMm: 170, heightMm: 240 },
};

export const QUICK_PAGE_FORMATS: PageFormatKey[] = ['A4', 'A5', 'A3', 'B5', 'POCHE', 'LETTER'];

export const PAGE_FORMAT_GROUPS: { label: string; keys: PageFormatKey[] }[] = [
  { label: 'Formats ISO (A / B)', keys: ['A4', 'A5', 'A6', 'A3', 'B5', 'B4'] },
  { label: 'Édition & Livres', keys: ['POCHE', 'ROMAN', 'ROYAL', 'TRADE_6X9', 'SQUARE'] },
  { label: 'Nord-Américains', keys: ['LETTER', 'LEGAL', 'TABLOID'] },
  { label: 'Sur mesure', keys: ['CUSTOM'] },
];

export function buildSectionFormatPatch(
  nextFormat: PageFormatKey,
  currentSection?: Pick<Section, 'format' | 'customWidthMm' | 'customHeightMm'>
): Pick<Section, 'format' | 'customWidthMm' | 'customHeightMm'> {
  if (nextFormat === 'CUSTOM') {
    const prevBase =
      currentSection && currentSection.format !== 'CUSTOM'
        ? PAGE_FORMATS[currentSection.format]
        : undefined;
    const widthMm = prevBase?.widthMm ?? Math.max(50, Math.min(800, currentSection?.customWidthMm ?? 170));
    const heightMm = prevBase?.heightMm ?? Math.max(50, Math.min(800, currentSection?.customHeightMm ?? 240));
    return {
      format: 'CUSTOM',
      customWidthMm: widthMm,
      customHeightMm: heightMm,
    };
  }
  const spec = PAGE_FORMATS[nextFormat] ?? PAGE_FORMATS.A4;
  return {
    format: nextFormat,
    customWidthMm: spec.widthMm,
    customHeightMm: spec.heightMm,
  };
}

export function getSectionDimensionsMm(section: Pick<Section, 'format' | 'customWidthMm' | 'customHeightMm' | 'orientation'>): {
  widthMm: number;
  heightMm: number;
} {
  const base =
    section.format === 'CUSTOM'
      ? {
          widthMm: Math.max(50, Math.min(800, section.customWidthMm || 170)),
          heightMm: Math.max(50, Math.min(800, section.customHeightMm || 240)),
        }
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

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 3.0;
export const ZOOM_STEP = 0.1;
export const ZOOM_PRESETS = [0.25, 0.5, 0.75, 0.85, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0] as const;

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 0.85;
  return Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom)) * 100) / 100;
}

export function computeFitZoom(
  containerWidthPx: number,
  pageWidthMm: number,
  viewMode: 'single' | 'facing' | 'grid' | 'flow' = 'single',
  paddingPx = 80
): number {
  if (!Number.isFinite(containerWidthPx) || containerWidthPx <= 0 || pageWidthMm <= 0) {
    return 0.85;
  }
  const availablePx = Math.max(180, containerWidthPx - paddingPx);
  const spreadCount = viewMode === 'facing' ? 2 : 1;
  const pagePxAt100 = pageWidthMm * MM_TO_PX * spreadCount + (spreadCount === 2 ? 8 : 0);
  return clampZoom(availablePx / pagePxAt100);
}

