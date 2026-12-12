import type {
  BookDocument,
  CanvasElement,
  FlowBlock,
  PageMeta,
  Section,
  StyleDefinition,
  TextRun,
} from '../model/types';
import { formatNumber, getSectionDimensionsMm, ptToMm } from './units';
import {
  estimateCalloutHeightMm,
  shouldRenderCalloutPrimaryBody,
} from '../editorial/editorialZones';
import { estimateEquationHeightMm, estimateMathTextExtraHeightMm } from '../editorial/mathEngine';

export interface FlowLineSlice {
  text: string;
  charStart: number;
  charEnd: number;
}

export interface PlacedBlockSlice {
  block: FlowBlock;
  columnIndex: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  lineStart: number;
  lineEnd: number;
  totalLines: number;
  isFirstSlice: boolean;
  isLastSlice: boolean;
  lines?: FlowLineSlice[];
}

export interface TocEntry {
  blockId: string;
  title: string;
  level: 1 | 2 | 3 | 4;
  pageIndex: number;
  displayPageNumber: string;
  chapterId?: string;
}

export interface ProjectedPage {
  id: string;
  pageIndex: number; // 0-based global index
  pageNumber: number; // 1-based global number
  displayNumber: string;
  sectionId: string;
  sectionTitle: string;
  widthMm: number;
  heightMm: number;
  leftMarginMm: number;
  rightMarginMm: number;
  topMarginMm: number;
  bottomMarginMm: number;
  bleedMm: number;
  safetyMarginMm: number;
  columns: 1 | 2 | 3;
  columnGapMm: number;
  isEven: boolean;
  isFirstOfSection: boolean;
  isParityBlank?: boolean;
  activeChapterTitle: string;
  flowSlices: PlacedBlockSlice[];
  elements: CanvasElement[];
  meta?: PageMeta;
  showHeader: boolean;
  showFooter: boolean;
}

export interface DocumentLayoutResult {
  pages: ProjectedPage[];
  tocEntries: TocEntry[];
  blockPageMap: Record<string, number>;
  chapterPageMap: Record<string, number>;
  wordCount: number;
  characterCount: number;
}

export function getPlainTextFromRuns(runs: TextRun[]): string {
  return runs.map((r) => r.text).join('');
}

export function sliceRunsByCharRange(runs: TextRun[], start: number, end: number): TextRun[] {
  if (end <= start) return [];
  const out: TextRun[] = [];
  let cursor = 0;

  for (const run of runs) {
    const len = run.text.length;
    const runStart = cursor;
    const runEnd = cursor + len;
    cursor = runEnd;

    if (runEnd <= start || runStart >= end) continue;

    const sliceStart = Math.max(0, start - runStart);
    const sliceEnd = Math.min(len, end - runStart);
    const text = run.text.slice(sliceStart, sliceEnd);
    if (text.length > 0) {
      out.push({ ...run, text });
    }
  }

  return out;
}

let cachedMeasureCtx: CanvasRenderingContext2D | null | undefined;

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (cachedMeasureCtx !== undefined) return cachedMeasureCtx;
  if (
    typeof document === 'undefined' ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
  ) {
    cachedMeasureCtx = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    cachedMeasureCtx = canvas.getContext('2d');
  } catch {
    cachedMeasureCtx = null;
  }
  return cachedMeasureCtx;
}

function measureSliceWidthMm(
  text: string,
  fontSizePt: number,
  isBold: boolean,
  isItalic: boolean,
  fontFamily?: string
): number {
  const ctx = getMeasureCtx();
  if (ctx) {
    const pxSize = (fontSizePt * 96) / 72;
    const weight = isBold ? '700' : '400';
    const style = isItalic ? 'italic' : 'normal';
    const fam = fontFamily || 'Georgia, serif';
    ctx.font = `${style} ${weight} ${pxSize}px ${fam}`;
    const px = ctx.measureText(text).width;
    if (Number.isFinite(px) && px >= 0) {
      return (px * 25.4) / 96;
    }
  }
  const fontMm = ptToMm(fontSizePt);
  const avgCharMm = fontMm * (isBold ? 0.56 : 0.50);
  return text.length * avgCharMm;
}

export interface WrapTextOptions {
  fontFamily?: string;
  firstLineIndentMm?: number;
  isItalic?: boolean;
}

export function wrapTextToLines(
  text: string,
  widthMm: number,
  fontSizePt: number,
  isBold = false,
  options: WrapTextOptions = {}
): FlowLineSlice[] {
  const safeWidth = Math.max(15, widthMm);
  const firstLineIndentMm = Math.max(0, Math.min(safeWidth * 0.45, options.firstLineIndentMm ?? 0));
  const isItalic = Boolean(options.isItalic);
  const fontFamily = options.fontFamily;
  const useCanvas = getMeasureCtx() !== null;
  const fontMm = ptToMm(fontSizePt);
  const avgCharMm = fontMm * (isBold ? 0.56 : 0.50);

  if (!text) {
    return [{ text: '', charStart: 0, charEnd: 0 }];
  }

  const lines: FlowLineSlice[] = [];
  const paragraphs = text.split('\n');
  let cursor = 0;

  for (let p = 0; p < paragraphs.length; p++) {
    const seg = paragraphs[p];
    if (seg.length === 0) {
      lines.push({ text: '', charStart: cursor, charEnd: cursor });
    } else {
      let pos = 0;
      while (pos < seg.length) {
        const isVeryFirstLine = p === 0 && pos === 0;
        const lineAvailMm = (isVeryFirstLine ? Math.max(12, safeWidth - firstLineIndentMm) : safeWidth) * 0.94;

        if (!useCanvas) {
          const maxCharsPerLine = Math.max(6, Math.floor(lineAvailMm / Math.max(0.8, avgCharMm)));
          if (seg.length - pos <= maxCharsPerLine) {
            const piece = seg.slice(pos);
            lines.push({ text: piece, charStart: cursor + pos, charEnd: cursor + seg.length });
            break;
          }
          let splitAt = seg.lastIndexOf(' ', pos + maxCharsPerLine);
          if (splitAt <= pos) {
            splitAt = pos + maxCharsPerLine;
          }
          const piece = seg.slice(pos, splitAt).trimEnd();
          lines.push({ text: piece, charStart: cursor + pos, charEnd: cursor + splitAt });
          pos = splitAt;
          while (pos < seg.length && seg[pos] === ' ') {
            pos++;
          }
        } else {
          const rest = seg.slice(pos);
          if (measureSliceWidthMm(rest, fontSizePt, isBold, isItalic, fontFamily) <= lineAvailMm) {
            lines.push({ text: rest, charStart: cursor + pos, charEnd: cursor + seg.length });
            break;
          }
          // Recherche binaire de l'indice maximal tenant sur la ligne
          let lo = 1;
          let hi = rest.length;
          let best = 1;
          while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            const w = measureSliceWidthMm(rest.slice(0, mid), fontSizePt, isBold, isItalic, fontFamily);
            if (w <= lineAvailMm) {
              best = mid;
              lo = mid + 1;
            } else {
              hi = mid - 1;
            }
          }
          const spaceIdx = rest.lastIndexOf(' ', best);
          const breakLen = spaceIdx > 0 ? spaceIdx : best;
          const splitAt = pos + Math.max(1, breakLen);
          const piece = seg.slice(pos, splitAt).trimEnd();
          lines.push({ text: piece, charStart: cursor + pos, charEnd: cursor + splitAt });
          pos = splitAt;
          while (pos < seg.length && seg[pos] === ' ') {
            pos++;
          }
        }
      }
    }
    cursor += seg.length + 1;
  }

  return lines.length > 0 ? lines : [{ text: '', charStart: 0, charEnd: 0 }];
}

function extractSvgAspectRatio(src?: string): number | null {
  if (!src || typeof src !== 'string' || !src.startsWith('data:image/svg+xml')) {
    return null;
  }
  const commaIdx = src.indexOf(',');
  if (commaIdx < 0) return null;
  const header = src.slice(0, commaIdx);
  const rawPayload = src.slice(commaIdx + 1);
  let svgText = rawPayload;
  if (header.includes(';base64')) {
    try {
      svgText =
        typeof atob === 'function'
          ? atob(rawPayload)
          : Buffer.from(rawPayload, 'base64').toString('utf8');
    } catch {
      svgText = rawPayload;
    }
  } else {
    try {
      svgText = decodeURIComponent(rawPayload);
    } catch {
      svgText = rawPayload;
    }
  }
  const vbMatch = svgText.match(/viewBox\s*=\s*["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (vbMatch) {
    const w = Number(vbMatch[1]);
    const h = Number(vbMatch[2]);
    if (w > 0 && h > 0) return h / w;
  }
  const wMatch = svgText.match(/\bwidth\s*=\s*["']([\d.]+)(?:px)?["']/i);
  const hMatch = svgText.match(/\bheight\s*=\s*["']([\d.]+)(?:px)?["']/i);
  if (wMatch && hMatch) {
    const w = Number(wMatch[1]);
    const h = Number(hMatch[1]);
    if (w > 0 && h > 0) return h / w;
  }
  return null;
}

function resolveStyle(doc: BookDocument, block: FlowBlock): StyleDefinition {
  const fallback = doc.styles.body ?? Object.values(doc.styles)[0];
  return doc.styles[block.styleId] ?? fallback;
}

function estimateBlockMetrics(
  doc: BookDocument,
  block: FlowBlock,
  style: StyleDefinition,
  widthMm: number,
  tocCount: number,
  maxBodyHeightMm = 200
): {
  lines: FlowLineSlice[];
  lineHeightMm: number;
  spaceBeforeMm: number;
  spaceAfterMm: number;
  fixedHeightMm?: number;
  mathExtraHeightMm?: number;
} {
  const maxRunFontPt = block.runs.reduce((mx, r) => Math.max(mx, r.fontSizePt ?? 0), 0);
  const fontSizePt = maxRunFontPt > 0 ? maxRunFontPt : style.fontSizePt ?? 11;
  const fontFamily = block.runs[0]?.fontFamily ?? style.fontFamily;
  const lineHeightFactor = block.lineHeight ?? style.lineHeight ?? 1.45;
  const lineHeightMm = Math.max(3.5, ptToMm(fontSizePt) * lineHeightFactor);
  const spaceBeforeMm = block.spaceBeforeMm ?? style.spaceBeforeMm ?? 0;
  const spaceAfterMm = block.spaceAfterMm ?? style.spaceAfterMm ?? 2.5;
  const indentLeft = (block.leftIndentMm ?? 0) + (block.type === 'list-item' ? 6 : 0);
  const indentRight = block.rightIndentMm ?? 0;
  const effectiveWidth = Math.max(20, widthMm - indentLeft - indentRight);
  const firstLineIndentMm = block.firstLineIndentMm ?? style.firstLineIndentMm ?? 0;

  if (block.type === 'callout') {
    if (block.callout?.customComponentData) {
      return {
        lines: [],
        lineHeightMm,
        spaceBeforeMm: spaceBeforeMm + 2,
        spaceAfterMm: spaceAfterMm + 2,
        fixedHeightMm: 42,
      };
    }
    const zones = block.callout?.zones ?? [];
    const showBody = shouldRenderCalloutPrimaryBody(block.callout?.layoutVariant, zones);
    const bodyText = getPlainTextFromRuns(block.runs);
    const calloutFontPt = block.callout?.fontSizePt ?? Math.max(9.5, fontSizePt - 0.5);
    const bodyLines = showBody
      ? wrapTextToLines(bodyText, Math.max(20, effectiveWidth - 10), calloutFontPt, false, {
          fontFamily: block.callout?.fontFamily ?? fontFamily,
        })
      : [];
    const fixedHeightMm = estimateCalloutHeightMm(
      {
        componentId: block.callout?.componentId,
        title: block.callout?.title,
        layoutVariant: block.callout?.layoutVariant,
        columns: block.callout?.columns,
      },
      zones,
      bodyText,
      24,
      {
        widthMm: effectiveWidth,
        fontSizePt: block.callout?.fontSizePt ?? fontSizePt,
        lineHeight: block.callout?.lineHeight ?? style.lineHeight ?? 1.4,
        allowShrink: true,
        showControls: false,
        hasFooterNote: Boolean(block.callout?.referenceText || block.callout?.footerNote),
      }
    );
    return { lines: bodyLines, lineHeightMm, spaceBeforeMm: spaceBeforeMm + 2, spaceAfterMm: spaceAfterMm + 2, fixedHeightMm };
  }

  if (block.type === 'table' && block.table) {
    const colCount = Math.max(
      1,
      ...block.table.rows.map((row) =>
        row.reduce((sum, cell) => sum + Math.max(1, cell.colSpan ?? 1), 0)
      )
    );
    const colWidth = effectiveWidth / colCount;
    let totalRowMm = 0;
    for (const row of block.table.rows) {
      let maxCellLines = 1;
      for (const cell of row) {
        const spanWidth = colWidth * Math.max(1, cell.colSpan ?? 1);
        const cellAvailWidth = Math.max(10, spanWidth - (block.table.cellPaddingMm * 2 + 2));
        const cellLines = wrapTextToLines(getPlainTextFromRuns(cell.runs), cellAvailWidth, 9.5);
        maxCellLines = Math.max(maxCellLines, cellLines.length);
      }
      totalRowMm += maxCellLines * 5.2 + block.table.cellPaddingMm * 2 + 1.8;
    }
    return {
      lines: [],
      lineHeightMm,
      spaceBeforeMm: spaceBeforeMm + 2,
      spaceAfterMm: spaceAfterMm + 3,
      fixedHeightMm: Math.max(14, totalRowMm),
    };
  }

  if (block.type === 'equation') {
    const eqFontPt = block.equation?.fontSizePt ?? doc.equationStyle?.fontSizePt ?? fontSizePt;
    const eqFrame = block.equation?.frameStyle ?? doc.equationStyle?.frameStyle ?? 'none';
    const framePadMm = eqFrame !== 'none' ? 2.5 : 0;
    return {
      lines: [],
      lineHeightMm,
      spaceBeforeMm: spaceBeforeMm + 2.5,
      spaceAfterMm: spaceAfterMm + 2.5,
      fixedHeightMm: estimateEquationHeightMm(block.equation?.latex ?? '', effectiveWidth, eqFontPt) + framePadMm,
    };
  }

  if (block.type === 'image-inline') {
    const pct = (block.image?.widthPct ?? 70) / 100;
    const estWidth = effectiveWidth * pct;
    const aspectRatio = extractSvgAspectRatio(block.image?.src) ?? 0.62;
    const captionMm = block.image?.caption ? 7 : 0;
    const maxImgHeightMm = Math.min(145, Math.max(30, maxBodyHeightMm - captionMm - 4));
    const estHeight = Math.min(maxImgHeightMm, Math.max(30, estWidth * aspectRatio)) + captionMm;
    return {
      lines: [],
      lineHeightMm,
      spaceBeforeMm: spaceBeforeMm + 2,
      spaceAfterMm: spaceAfterMm + 3,
      fixedHeightMm: estHeight,
    };
  }

  if (block.type === 'toc') {
    const rows = Math.max(3, tocCount);
    return {
      lines: [],
      lineHeightMm,
      spaceBeforeMm: 2,
      spaceAfterMm: 4,
      fixedHeightMm: 14 + rows * 6.5,
    };
  }

  if (block.type === 'bibliography') {
    const count = Math.max(1, doc.bibliography.length);
    return {
      lines: [],
      lineHeightMm,
      spaceBeforeMm: 2,
      spaceAfterMm: 4,
      fixedHeightMm: 12 + count * 9,
    };
  }

  if (block.type === 'glossary') {
    const count = Math.max(1, doc.glossary.length);
    return {
      lines: [],
      lineHeightMm,
      spaceBeforeMm: 2,
      spaceAfterMm: 4,
      fixedHeightMm: 12 + count * 10,
    };
  }

  if (block.type === 'index') {
    return {
      lines: [],
      lineHeightMm,
      spaceBeforeMm: 2,
      spaceAfterMm: 4,
      fixedHeightMm: 28,
    };
  }

  const text = getPlainTextFromRuns(block.runs);
  const isBold = Boolean(style.bold || block.runs.some((r) => r.bold) || block.type === 'heading');
  const isItalic = Boolean(style.italic || block.runs[0]?.italic);
  const lines = wrapTextToLines(text, effectiveWidth, fontSizePt, isBold, {
    fontFamily,
    firstLineIndentMm,
    isItalic,
  });
  const mathExtraHeightMm = estimateMathTextExtraHeightMm(text, effectiveWidth, fontSizePt, lineHeightMm);
  if (block.type === 'heading' && mathExtraHeightMm > 0) {
    return {
      lines,
      lineHeightMm,
      spaceBeforeMm,
      spaceAfterMm,
      fixedHeightMm: Math.max(lineHeightMm, lines.length * lineHeightMm) + mathExtraHeightMm,
    };
  }
  return { lines, lineHeightMm, spaceBeforeMm, spaceAfterMm, mathExtraHeightMm };
}

function getColumnRect(
  section: Section,
  pageNumber: number,
  columnIndex: number,
  widthMm: number,
  heightMm: number
): {
  leftMarginMm: number;
  rightMarginMm: number;
  topMarginMm: number;
  bottomMarginMm: number;
  colXMm: number;
  colWidthMm: number;
  bodyTopMm: number;
  bodyHeightMm: number;
} {
  const isEven = pageNumber % 2 === 0;
  const leftMarginMm =
    section.mirrorMargins && isEven
      ? section.margins.outer
      : section.margins.inner + section.margins.gutter;
  const rightMarginMm =
    section.mirrorMargins && isEven
      ? section.margins.inner + section.margins.gutter
      : section.margins.outer;

  const designActive = Boolean(section.pageDesign?.enabled);
  const hasHeaderBand = section.header.enabled || designActive;
  const hasFooterBand = section.footer.enabled || (designActive && section.pageDesign?.showPageNumber !== false);
  const headerOffset = hasHeaderBand ? 11 : 0;
  const footerOffset = hasFooterBand ? 11 : 0;
  const topMarginMm = section.margins.top;
  const bottomMarginMm = section.margins.bottom;

  const contentWidth = Math.max(30, widthMm - leftMarginMm - rightMarginMm);
  const cols = section.columns;
  const totalGap = (cols - 1) * section.columnGapMm;
  const colWidthMm = Math.max(20, (contentWidth - totalGap) / cols);
  const colXMm = leftMarginMm + columnIndex * (colWidthMm + section.columnGapMm);
  const bodyTopMm = Math.max(topMarginMm + headerOffset, hasHeaderBand ? 16 : topMarginMm);
  const bottomReserve = Math.max(bottomMarginMm + footerOffset, hasFooterBand ? 16 : bottomMarginMm);
  const bodyHeightMm = Math.max(35, heightMm - bodyTopMm - bottomReserve);

  return {
    leftMarginMm,
    rightMarginMm,
    topMarginMm,
    bottomMarginMm,
    colXMm,
    colWidthMm,
    bodyTopMm,
    bodyHeightMm,
  };
}

function adjustHorizontalForFloats(
  colXMm: number,
  colWidthMm: number,
  cursorY: number,
  blockHeight: number,
  pageElements: CanvasElement[]
): { xMm: number; widthMm: number; jumpToY?: number } {
  let xMm = colXMm;
  let widthMm = colWidthMm;
  let jumpToY: number | undefined;

  for (const el of pageElements) {
    if (!el.visible) continue;
    if (el.wrapMode === 'in-front' || el.wrapMode === 'behind') continue;

    const elTop = el.yMm - 2;
    const elBottom = el.yMm + el.heightMm + 2;
    const overlapsY = cursorY < elBottom && cursorY + Math.min(blockHeight, 12) > elTop;
    const overlapsX = el.xMm < colXMm + colWidthMm && el.xMm + el.widthMm > colXMm;

    if (!overlapsY || !overlapsX) continue;

    if (el.wrapMode === 'top-bottom') {
      jumpToY = Math.max(jumpToY ?? 0, elBottom);
    } else if (el.wrapMode === 'square') {
      const leftSpace = el.xMm - 3 - colXMm;
      const rightSpace = colXMm + colWidthMm - (el.xMm + el.widthMm + 3);
      if (leftSpace >= 35 && leftSpace >= rightSpace) {
        xMm = colXMm;
        widthMm = leftSpace;
      } else if (rightSpace >= 35) {
        xMm = el.xMm + el.widthMm + 3;
        widthMm = rightSpace;
      } else {
        jumpToY = Math.max(jumpToY ?? 0, elBottom);
      }
    }
  }

  return { xMm, widthMm, jumpToY };
}

export function paginateDocument(doc: BookDocument): DocumentLayoutResult {
  const headingCount = doc.flow.filter((b) => b.type === 'heading').length;
  const firstPass = runPaginationPass(doc, headingCount);
  const tocEntries = firstPass.tocEntries;

  // Seconde passe rapide uniquement si un bloc sommaire existe et a pu changer le nombre de lignes
  const hasToc = doc.flow.some((b) => b.type === 'toc');
  if (hasToc && tocEntries.length !== headingCount) {
    return runPaginationPass(doc, tocEntries.length);
  }
  return firstPass;
}

function runPaginationPass(doc: BookDocument, tocCount: number): DocumentLayoutResult {
  const pages: ProjectedPage[] = [];
  const blockPageMap: Record<string, number> = {};
  const chapterPageMap: Record<string, number> = {};
  const tocEntries: TocEntry[] = [];

  const elementsByPage = new Map<number, CanvasElement[]>();
  let maxElementPageIndex = -1;
  for (const el of doc.elements) {
    const idx = Math.max(0, el.pageIndex);
    maxElementPageIndex = Math.max(maxElementPageIndex, idx);
    const list = elementsByPage.get(idx) ?? [];
    list.push(el);
    elementsByPage.set(idx, list);
  }

  const metaByIndex = new Map<number, PageMeta>();
  doc.pageMetas.forEach((meta, idx) => {
    metaByIndex.set(idx, meta);
  });

  const sectionsMap = new Map<string, Section>();
  for (const s of doc.sections) {
    sectionsMap.set(s.id, s);
  }

  const chapterMap = new Map<string, string>();
  for (const c of doc.chapters) {
    chapterMap.set(c.id, c.title);
  }

  let wordCount = 0;
  let characterCount = 0;
  for (const blk of doc.flow) {
    const t = getPlainTextFromRuns(blk.runs).trim();
    if (t) {
      characterCount += t.length;
      wordCount += t.split(/\s+/).filter(Boolean).length;
    }
  }

  const defaultSection = doc.sections[0];
  let currentSection = defaultSection;
  let sectionLocalPageNum = currentSection.restartNumbering ? currentSection.startPageNumber : 1;
  let currentChapterTitle = doc.chapters[0]?.title ?? doc.title;

  let pageIndex = 0;
  let columnIndex = 0;

  const createPage = (sec: Section, secPageNum: number, isFirstOfSec: boolean, isParityBlank = false): ProjectedPage => {
    const idx = pageIndex;
    const globalPageNum = idx + 1;
    const { widthMm, heightMm } = getSectionDimensionsMm(sec);
    const rect = getColumnRect(sec, globalPageNum, 0, widthMm, heightMm);
    const meta = metaByIndex.get(idx);
    const pageElems = (elementsByPage.get(idx) ?? []).slice().sort((a, b) => a.zIndex - b.zIndex);
    const displayNum = formatNumber(secPageNum, sec.numberingFormat);
    const hideFirstHeaderFooter = sec.differentFirstPage && isFirstOfSec;

    return {
      id: meta?.id ?? `page-${idx + 1}`,
      pageIndex: idx,
      pageNumber: globalPageNum,
      displayNumber: displayNum,
      sectionId: sec.id,
      sectionTitle: sec.title,
      widthMm,
      heightMm,
      leftMarginMm: rect.leftMarginMm,
      rightMarginMm: rect.rightMarginMm,
      topMarginMm: rect.topMarginMm,
      bottomMarginMm: rect.bottomMarginMm,
      bleedMm: sec.bleedMm,
      safetyMarginMm: sec.safetyMarginMm,
      columns: sec.columns,
      columnGapMm: sec.columnGapMm,
      isEven: globalPageNum % 2 === 0,
      isFirstOfSection: isFirstOfSec,
      isParityBlank,
      activeChapterTitle: currentChapterTitle,
      flowSlices: [],
      elements: pageElems,
      meta,
      showHeader: sec.header.enabled && !hideFirstHeaderFooter && !meta?.hideHeader && !isParityBlank,
      showFooter: sec.footer.enabled && !hideFirstHeaderFooter && !meta?.hideFooter && !isParityBlank,
    };
  };

  let activePage = createPage(currentSection, sectionLocalPageNum, true);
  pages.push(activePage);
  let colRect = getColumnRect(
    currentSection,
    activePage.pageNumber,
    columnIndex,
    activePage.widthMm,
    activePage.heightMm
  );
  let cursorY = colRect.bodyTopMm;

  const advanceColumnOrPage = (forcePage = false, nextSection?: Section) => {
    if (!forcePage && columnIndex + 1 < currentSection.columns) {
      columnIndex += 1;
      colRect = getColumnRect(
        currentSection,
        activePage.pageNumber,
        columnIndex,
        activePage.widthMm,
        activePage.heightMm
      );
      cursorY = colRect.bodyTopMm;
      return;
    }

    let isFirstOfSec = false;
    if (nextSection && nextSection.id !== currentSection.id) {
      currentSection = nextSection;
      isFirstOfSec = true;
      sectionLocalPageNum = currentSection.restartNumbering ? currentSection.startPageNumber : sectionLocalPageNum + 1;
    } else {
      sectionLocalPageNum += 1;
    }

    // Respecter saut page paire / impaire si demandé
    if (nextSection && (nextSection.startOn === 'even' || nextSection.startOn === 'odd')) {
      const nextGlobalNum = pageIndex + 2;
      const nextIsEven = nextGlobalNum % 2 === 0;
      if ((nextSection.startOn === 'even' && !nextIsEven) || (nextSection.startOn === 'odd' && nextIsEven)) {
        pageIndex += 1;
        const blankPage = createPage(currentSection, sectionLocalPageNum, false, true);
        pages.push(blankPage);
        sectionLocalPageNum += 1;
      }
    }

    pageIndex += 1;
    columnIndex = 0;
    activePage = createPage(currentSection, sectionLocalPageNum, isFirstOfSec);
    pages.push(activePage);
    colRect = getColumnRect(
      currentSection,
      activePage.pageNumber,
      columnIndex,
      activePage.widthMm,
      activePage.heightMm
    );
    cursorY = colRect.bodyTopMm;
  };

  const recordChapterPlacement = (blk: FlowBlock) => {
    if (!blk.chapterId) return;
    const chapTitle = chapterMap.get(blk.chapterId);
    if (chapTitle) {
      currentChapterTitle = chapTitle;
      activePage.activeChapterTitle = chapTitle;
    }
    if (chapterPageMap[blk.chapterId] === undefined) {
      chapterPageMap[blk.chapterId] = activePage.pageIndex;
    }
  };

  for (let i = 0; i < doc.flow.length; i++) {
    const block = doc.flow[i];

    // Changement implicite de section si le bloc appartient à une autre section
    const blockSec = sectionsMap.get(block.sectionId);
    if (blockSec && blockSec.id !== currentSection.id) {
      if (activePage.flowSlices.length > 0 || activePage.elements.length > 0) {
        advanceColumnOrPage(true, blockSec);
      } else {
        currentSection = blockSec;
      }
    }

    if (block.type === 'page-break') {
      blockPageMap[block.id] = activePage.pageIndex;
      if (activePage.flowSlices.length > 0 || activePage.elements.length > 0) {
        advanceColumnOrPage(true);
      }
      continue;
    }

    if (block.type === 'column-break') {
      blockPageMap[block.id] = activePage.pageIndex;
      if (activePage.flowSlices.length > 0 || activePage.elements.length > 0) {
        advanceColumnOrPage(false);
      }
      continue;
    }

    if (block.type === 'section-break') {
      blockPageMap[block.id] = activePage.pageIndex;
      const targetSec = block.targetSectionId ? sectionsMap.get(block.targetSectionId) : undefined;
      if (activePage.flowSlices.length > 0 || activePage.elements.length > 0) {
        advanceColumnOrPage(true, targetSec ?? currentSection);
      } else if (targetSec && targetSec.id !== currentSection.id) {
        currentSection = targetSec;
        colRect = getColumnRect(
          currentSection,
          activePage.pageNumber,
          columnIndex,
          activePage.widthMm,
          activePage.heightMm
        );
        cursorY = colRect.bodyTopMm;
      }
      continue;
    }

    const style = resolveStyle(doc, block);
    const metrics = estimateBlockMetrics(doc, block, style, colRect.colWidthMm, tocCount, colRect.bodyHeightMm);
    const bottomLimit = colRect.bodyTopMm + colRect.bodyHeightMm;

    // Éléments non-fractionnables (callout, table, equation, image, heading, toc...)
    if (metrics.fixedHeightMm !== undefined || block.type === 'heading' || block.keepTogether) {
      const blockBodyH =
        metrics.fixedHeightMm ?? Math.max(metrics.lineHeightMm, metrics.lines.length * metrics.lineHeightMm);
      const keepWithNextExtra = (block.keepWithNext ?? style.keepWithNext) ? 14 : 0;
      const totalNeeded = metrics.spaceBeforeMm + blockBodyH + keepWithNextExtra;

      if (cursorY + totalNeeded > bottomLimit && cursorY > colRect.bodyTopMm + 1) {
        advanceColumnOrPage(false);
      }

      const floatAdj = adjustHorizontalForFloats(
        colRect.colXMm,
        colRect.colWidthMm,
        cursorY + metrics.spaceBeforeMm,
        blockBodyH,
        activePage.elements
      );
      if (floatAdj.jumpToY !== undefined) {
        cursorY = floatAdj.jumpToY;
        if (cursorY + totalNeeded > bottomLimit && cursorY > colRect.bodyTopMm + 1) {
          advanceColumnOrPage(false);
        }
      }

      cursorY += metrics.spaceBeforeMm;
      blockPageMap[block.id] = activePage.pageIndex;
      recordChapterPlacement(block);

      if (block.type === 'heading') {
        tocEntries.push({
          blockId: block.id,
          title: getPlainTextFromRuns(block.runs) || 'Sans titre',
          level: block.level ?? 1,
          pageIndex: activePage.pageIndex,
          displayPageNumber: activePage.displayNumber || String(activePage.pageNumber),
          chapterId: block.chapterId,
        });
      }

      activePage.flowSlices.push({
        block,
        columnIndex,
        xMm: floatAdj.xMm,
        yMm: cursorY,
        widthMm: floatAdj.widthMm,
        heightMm: blockBodyH,
        lineStart: 0,
        lineEnd: metrics.lines.length,
        totalLines: metrics.lines.length,
        isFirstSlice: true,
        isLastSlice: true,
        lines: metrics.lines,
      });

      cursorY += blockBodyH + metrics.spaceAfterMm;
      continue;
    }

    // Paragraphes et listes fractionnables entre colonnes/pages
    let currentLine = 0;
    const totalLines = metrics.lines.length;
    let firstSlice = true;

    while (currentLine < totalLines) {
      const topGap = firstSlice ? metrics.spaceBeforeMm : 0;
      const floatAdj = adjustHorizontalForFloats(
        colRect.colXMm,
        colRect.colWidthMm,
        cursorY + topGap,
        metrics.lineHeightMm * 2,
        activePage.elements
      );
      if (floatAdj.jumpToY !== undefined) {
        cursorY = floatAdj.jumpToY;
      }

      const availableMm = bottomLimit - (cursorY + topGap);
      const fittingLines = Math.floor(availableMm / metrics.lineHeightMm);

      // Contrôle veuves/orphelines : au moins 2 lignes si le paragraphe en a >= 3
      const remainingLines = totalLines - currentLine;
      const minLinesNeeded = remainingLines >= 3 ? 2 : remainingLines;

      if (fittingLines < minLinesNeeded && cursorY > colRect.bodyTopMm + 1) {
        advanceColumnOrPage(false);
        continue;
      }

      const takeLines = Math.max(1, Math.min(remainingLines, Math.max(1, fittingLines)));
      const endLine = currentLine + takeLines;
      const isLast = endLine >= totalLines;
      const sliceMathExtra =
        (metrics.mathExtraHeightMm ?? 0) > 0 && totalLines > 0
          ? ((metrics.mathExtraHeightMm ?? 0) * takeLines) / totalLines
          : 0;
      const sliceHeight = takeLines * metrics.lineHeightMm + sliceMathExtra;

      if (firstSlice) {
        cursorY += topGap;
        blockPageMap[block.id] = activePage.pageIndex;
        recordChapterPlacement(block);
      }

      activePage.flowSlices.push({
        block,
        columnIndex,
        xMm: floatAdj.xMm,
        yMm: cursorY,
        widthMm: floatAdj.widthMm,
        heightMm: sliceHeight,
        lineStart: currentLine,
        lineEnd: endLine,
        totalLines,
        isFirstSlice: firstSlice,
        isLastSlice: isLast,
        lines: metrics.lines.slice(currentLine, endLine),
      });

      cursorY += sliceHeight + (isLast ? metrics.spaceAfterMm : 0);
      currentLine = endLine;
      firstSlice = false;

      if (!isLast) {
        advanceColumnOrPage(false);
      }
    }
  }

  // Ajouter d'éventuelles pages libres supplémentaires (ex: pages avec uniquement des éléments graphiques ou métadonnées)
  const targetMinPages = Math.max(pages.length, maxElementPageIndex + 1, doc.pageMetas.length);
  while (pages.length < targetMinPages) {
    sectionLocalPageNum += 1;
    pageIndex += 1;
    pages.push(createPage(currentSection, sectionLocalPageNum, false));
  }

  // Garantir la correspondance exacte des pages de chapitres avec leur bloc de départ réel ou le plan
  for (const ch of doc.chapters) {
    if (ch.startBlockId && blockPageMap[ch.startBlockId] !== undefined) {
      chapterPageMap[ch.id] = blockPageMap[ch.startBlockId];
    } else if (chapterPageMap[ch.id] === undefined) {
      const chapHeadingEntry = tocEntries.find(
        (e) =>
          e.chapterId === ch.id ||
          e.title.trim().toLowerCase() === ch.title.trim().toLowerCase()
      );
      if (chapHeadingEntry) {
        chapterPageMap[ch.id] = chapHeadingEntry.pageIndex;
      }
    }
  }

  return {
    pages,
    tocEntries,
    blockPageMap,
    chapterPageMap,
    wordCount,
    characterCount,
  };
}
