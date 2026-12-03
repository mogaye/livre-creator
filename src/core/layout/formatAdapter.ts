import type {
  BookDocument,
  CanvasElement,
  FlowBlock,
  Section,
  StyleDefinition,
  TextRun,
} from '../model/types';
import type { DocumentLayoutResult } from './paginator';
import { getPlainTextFromRuns } from './paginator';
import { getSectionDimensionsMm, PT_TO_MM } from './units';

export interface FormatAdaptationOptions {
  applyToMatchingSections?: boolean;
  currentLayout?: DocumentLayoutResult;
}

function roundHalf(val: number): number {
  return Math.round(val * 2) / 2;
}

function roundTwo(val: number): number {
  return Math.round(val * 100) / 100;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function sectionsHaveSameGeometry(a: Section, b: Section): boolean {
  const da = getSectionDimensionsMm(a);
  const db = getSectionDimensionsMm(b);
  return Math.abs(da.widthMm - db.widthMm) < 0.5 && Math.abs(da.heightMm - db.heightMm) < 0.5;
}

function adaptMarginsForDimensions(
  margins: Section['margins'],
  areaScale: number,
  newW: number,
  newH: number
): Section['margins'] {
  const scaledTop = roundHalf(clamp(margins.top * areaScale, 7, 36));
  const scaledBottom = roundHalf(clamp(margins.bottom * areaScale, 7, 36));
  const scaledInner = roundHalf(clamp(margins.inner * areaScale, 6, 36));
  const scaledOuter = roundHalf(clamp(margins.outer * areaScale, 6, 36));
  const scaledGutter = margins.gutter > 0 ? roundHalf(clamp(margins.gutter * areaScale, 1, 18)) : 0;

  // Empêcher les marges d'écraser la zone d'écriture sur petits formats (Poche, A6, etc.)
  const maxHorizTotal = Math.max(14, newW * 0.34);
  const horizTotal = scaledInner + scaledOuter + scaledGutter;
  const hFactor = horizTotal > maxHorizTotal ? maxHorizTotal / horizTotal : 1;

  const maxVertTotal = Math.max(16, newH * 0.28);
  const vertTotal = scaledTop + scaledBottom;
  const vFactor = vertTotal > maxVertTotal ? maxVertTotal / vertTotal : 1;

  return {
    top: roundHalf(Math.max(6, scaledTop * vFactor)),
    bottom: roundHalf(Math.max(6, scaledBottom * vFactor)),
    inner: roundHalf(Math.max(5, scaledInner * hFactor)),
    outer: roundHalf(Math.max(5, scaledOuter * hFactor)),
    gutter: roundHalf(Math.max(0, scaledGutter * hFactor)),
  };
}

function adaptColumnsForWidth(
  sec: Section,
  margins: Section['margins'],
  newW: number,
  areaScale: number
): { columns: 1 | 2 | 3; columnGapMm: number } {
  const nextGap = roundHalf(clamp(sec.columnGapMm * areaScale, 3, 14));
  const contentW = Math.max(20, newW - (margins.inner + margins.gutter + margins.outer));
  let cols: 1 | 2 | 3 = sec.columns;
  while (cols > 1) {
    const colW = (contentW - (cols - 1) * nextGap) / cols;
    if (colW >= 34) break;
    cols = (cols - 1) as 1 | 2 | 3;
  }
  return { columns: cols, columnGapMm: nextGap };
}

function estimateElementLinesNeeded(
  text: string,
  innerWidthMm: number,
  fontSizePt: number,
  isBold: boolean
): number {
  if (!text.trim()) return 1;
  const safeW = Math.max(8, innerWidthMm);
  const avgCharMm = fontSizePt * PT_TO_MM * (isBold ? 0.56 : 0.50);
  const maxChars = Math.max(3, Math.floor(safeW / Math.max(0.8, avgCharMm)));
  let lines = 0;
  for (const para of text.split('\n')) {
    lines += Math.max(1, Math.ceil(para.length / maxChars));
  }
  return Math.max(1, lines);
}

function scaleRunsFontSize(
  runs: TextRun[],
  scale: number,
  minPt = 6.5,
  maxPt = 72
): TextRun[] {
  return runs.map((r) => {
    if (r.fontSizePt === undefined) return r;
    const nextPt = roundHalf(clamp(r.fontSizePt * scale, minPt, maxPt));
    return { ...r, fontSizePt: nextPt };
  });
}

function adaptCanvasElement(
  el: CanvasElement,
  sx: number,
  sy: number,
  newW: number,
  newH: number
): CanvasElement {
  const areaScale = Math.sqrt(sx * sy);
  const minAxisScale = Math.min(sx, sy);

  const rawX = el.xMm * sx;
  const rawY = el.yMm * sy;
  const minW = el.type === 'icon' ? 3 : 4;
  const minH = 0.4;

  const nextX = roundTwo(clamp(rawX, 0, Math.max(0, newW - minW)));
  const nextY = roundTwo(clamp(rawY, 0, Math.max(0, newH - minH)));
  const nextWidth = roundTwo(clamp(Math.max(minW, el.widthMm * sx), minW, Math.max(minW, newW - nextX)));
  const nextHeight = roundTwo(clamp(Math.max(minH, el.heightMm * sy), minH, Math.max(minH, newH - nextY)));

  const nextBorderRadius =
    el.borderRadiusMm !== undefined ? roundTwo(clamp(el.borderRadiusMm * areaScale, 0, 24)) : undefined;
  const nextStrokeWidth =
    el.strokeWidthPt !== undefined && el.strokeWidthPt > 0
      ? roundTwo(clamp(el.strokeWidthPt * clamp(areaScale, 0.55, 1.4), 0.3, 12))
      : el.strokeWidthPt;

  const updated: CanvasElement = {
    ...el,
    xMm: nextX,
    yMm: nextY,
    widthMm: nextWidth,
    heightMm: nextHeight,
    ...(nextBorderRadius !== undefined ? { borderRadiusMm: nextBorderRadius } : {}),
    ...(nextStrokeWidth !== undefined ? { strokeWidthPt: nextStrokeWidth } : {}),
  };

  if (el.type === 'text' && el.textData) {
    const nextPad = roundTwo(clamp(el.textData.paddingMm * minAxisScale, 0.25, 12));
    const basePt = el.textData.runs[0]?.fontSizePt ?? 10.5;
    let targetScale = areaScale;

    // Si le format se tasse verticalement (ex: Portrait -> Paysage), vérifier que le texte reste lisible dans la boîte
    const plain = getPlainTextFromRuns(el.textData.runs);
    const innerW = Math.max(8, nextWidth - nextPad * 2);
    const innerH = Math.max(2, nextHeight - nextPad * 2);
    const scaledPt = basePt * targetScale;
    const isBold = Boolean(el.textData.runs[0]?.bold);
    const neededLines = estimateElementLinesNeeded(plain, innerW, scaledPt, isBold);
    const neededH = neededLines * scaledPt * PT_TO_MM * (el.textData.lineHeight || 1.35);

    if (neededH > innerH * 1.04 && innerH > 0) {
      const fitRatio = Math.sqrt(innerH / neededH);
      targetScale = clamp(targetScale * fitRatio, 0.48, 1.8);
    }

    const adaptedRuns =
      el.textData.runs.some((r) => r.fontSizePt !== undefined)
        ? scaleRunsFontSize(el.textData.runs, targetScale, 6.5, 72)
        : el.textData.runs.map((r, idx) =>
            idx === 0
              ? { ...r, fontSizePt: roundHalf(clamp(basePt * targetScale, 6.5, 72)) }
              : r
          );

    updated.textData = {
      ...el.textData,
      paddingMm: nextPad,
      runs: adaptedRuns,
    };
  }

  if (el.type === 'callout' && el.calloutData) {
    const prevFontPt = el.calloutData.fontSizePt ?? 10;
    const nextFontPt = roundHalf(clamp(prevFontPt * areaScale, 6.5, 42));
    updated.calloutData = {
      ...el.calloutData,
      fontSizePt: nextFontPt,
      runs: scaleRunsFontSize(el.calloutData.runs, areaScale, 6.5, 42),
    };
  }

  if (el.type === 'shape' && el.shapeData?.labelRuns) {
    updated.shapeData = {
      ...el.shapeData,
      labelRuns: scaleRunsFontSize(el.shapeData.labelRuns, areaScale, 6.5, 42),
    };
  }

  if (el.type === 'table' && el.tableData) {
    updated.tableData = {
      ...el.tableData,
      cellPaddingMm: roundTwo(clamp(el.tableData.cellPaddingMm * minAxisScale, 0.5, 8)),
      rows: el.tableData.rows.map((row) =>
        row.map((cell) => ({
          ...cell,
          runs: scaleRunsFontSize(cell.runs, areaScale, 6.5, 28),
        }))
      ),
    };
  }

  return updated;
}

function adaptStylesForScale(
  styles: Record<string, StyleDefinition>,
  areaScale: number
): Record<string, StyleDefinition> {
  if (Math.abs(areaScale - 1) <= 0.02) return styles;

  const bodyScale = Math.pow(areaScale, 0.18);
  const headingScale = Math.pow(areaScale, 0.38);
  const spaceScale = Math.pow(areaScale, 0.5);

  const next: Record<string, StyleDefinition> = {};
  for (const [id, st] of Object.entries(styles)) {
    const isHeadingLike = id.startsWith('heading') || id === 'title' || id === 'subtitle';
    const fontScale = isHeadingLike ? headingScale : bodyScale;
    const minPt = isHeadingLike ? 11.5 : 9.5;
    const maxPt = isHeadingLike ? 36 : 14;

    next[id] = {
      ...st,
      fontSizePt: roundHalf(clamp(st.fontSizePt * fontScale, minPt, maxPt)),
      spaceBeforeMm:
        st.spaceBeforeMm > 0 ? roundHalf(clamp(st.spaceBeforeMm * spaceScale, 0.5, 24)) : 0,
      spaceAfterMm:
        st.spaceAfterMm > 0 ? roundHalf(clamp(st.spaceAfterMm * spaceScale, 0.5, 24)) : 0,
      firstLineIndentMm:
        st.firstLineIndentMm > 0
          ? roundHalf(clamp(st.firstLineIndentMm * spaceScale, 2, 14))
          : 0,
    };
  }
  return next;
}

function adaptFlowBlockForScale(block: FlowBlock, areaScale: number): FlowBlock {
  if (Math.abs(areaScale - 1) <= 0.02) return block;

  const bodyScale = Math.pow(areaScale, 0.18);
  const headingScale = Math.pow(areaScale, 0.38);
  const spaceScale = Math.pow(areaScale, 0.5);
  const isHeading = block.type === 'heading';
  const fontScale = isHeading ? headingScale : bodyScale;

  const hasRunFont = block.runs.some((r) => r.fontSizePt !== undefined);
  const nextRuns = hasRunFont
    ? scaleRunsFontSize(block.runs, fontScale, isHeading ? 11.5 : 9.5, isHeading ? 36 : 16)
    : block.runs;

  return {
    ...block,
    runs: nextRuns,
    ...(block.spaceBeforeMm !== undefined && block.spaceBeforeMm > 0
      ? { spaceBeforeMm: roundHalf(clamp(block.spaceBeforeMm * spaceScale, 0.5, 50)) }
      : {}),
    ...(block.spaceAfterMm !== undefined && block.spaceAfterMm > 0
      ? { spaceAfterMm: roundHalf(clamp(block.spaceAfterMm * spaceScale, 0.5, 30)) }
      : {}),
    ...(block.firstLineIndentMm !== undefined && block.firstLineIndentMm > 0
      ? { firstLineIndentMm: roundHalf(clamp(block.firstLineIndentMm * spaceScale, 2, 16)) }
      : {}),
    ...(block.leftIndentMm !== undefined && block.leftIndentMm > 0
      ? { leftIndentMm: roundHalf(clamp(block.leftIndentMm * spaceScale, 1, 24)) }
      : {}),
    ...(block.rightIndentMm !== undefined && block.rightIndentMm > 0
      ? { rightIndentMm: roundHalf(clamp(block.rightIndentMm * spaceScale, 1, 24)) }
      : {}),
  };
}

/**
 * Adapte automatiquement la mise en page, les marges, les colonnes, les styles et
 * les éléments positionnés lorsqu'on change le format ou l'orientation des pages
 * dans n'importe quel livre.
 */
export function applySectionFormatToDocument(
  doc: BookDocument,
  sectionId: string,
  patch: Partial<Section>,
  options: FormatAdaptationOptions = {}
): BookDocument {
  const { applyToMatchingSections = true, currentLayout } = options;
  const targetSec = doc.sections.find((s) => s.id === sectionId) ?? doc.sections[0];
  if (!targetSec) return doc;

  const matchingIds = new Set<string>([targetSec.id]);
  if (applyToMatchingSections) {
    for (const sec of doc.sections) {
      if (sectionsHaveSameGeometry(sec, targetSec)) {
        matchingIds.add(sec.id);
      }
    }
  }

  const oldDims = getSectionDimensionsMm(targetSec);
  const patchedTarget = { ...targetSec, ...patch };
  const newDims = getSectionDimensionsMm(patchedTarget);

  const sx = newDims.widthMm / Math.max(1, oldDims.widthMm);
  const sy = newDims.heightMm / Math.max(1, oldDims.heightMm);
  const areaScale = Math.sqrt(sx * sy);
  const dimensionsChanged = Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002;

  const nextSections = doc.sections.map((sec) => {
    if (!matchingIds.has(sec.id)) return sec;
    const merged: Section = { ...sec, ...patch };
    if (!dimensionsChanged) return merged;

    const nextMargins = patch.margins
      ? merged.margins
      : adaptMarginsForDimensions(sec.margins, areaScale, newDims.widthMm, newDims.heightMm);
    const { columns, columnGapMm } = adaptColumnsForWidth(
      merged,
      nextMargins,
      newDims.widthMm,
      areaScale
    );

    return {
      ...merged,
      margins: nextMargins,
      columns,
      columnGapMm,
    };
  });

  if (!dimensionsChanged) {
    return {
      ...doc,
      sections: nextSections,
    };
  }

  // Pages affectées pour adapter les éléments positionnés (modèles scolaires, zones libres, etc.)
  const affectedPageIndices = new Set<number>();
  if (doc.sections.length === 1 || matchingIds.size === doc.sections.length) {
    for (const el of doc.elements) {
      affectedPageIndices.add(el.pageIndex);
    }
  } else if (currentLayout) {
    for (const p of currentLayout.pages) {
      if (matchingIds.has(p.sectionId)) {
        affectedPageIndices.add(p.pageIndex);
      }
    }
  } else {
    doc.pageMetas.forEach((m, idx) => {
      if (matchingIds.has(m.sectionId)) affectedPageIndices.add(idx);
    });
  }

  const nextElements = doc.elements.map((el) =>
    affectedPageIndices.has(el.pageIndex)
      ? adaptCanvasElement(el, sx, sy, newDims.widthMm, newDims.heightMm)
      : el
  );

  // Adapter la typographie du flux proportionnellement si la majorité du livre change de gabarit
  const shouldAdaptStyles = doc.sections.length === 1 || matchingIds.size === doc.sections.length;
  const nextStyles = shouldAdaptStyles ? adaptStylesForScale(doc.styles, areaScale) : doc.styles;
  const nextFlow = doc.flow.map((blk) =>
    matchingIds.has(blk.sectionId) ? adaptFlowBlockForScale(blk, areaScale) : blk
  );

  return {
    ...doc,
    sections: nextSections,
    elements: nextElements,
    styles: nextStyles,
    flow: nextFlow,
  };
}
