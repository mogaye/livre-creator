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

export function wrapTextToLines(
  text: string,
  widthMm: number,
  fontSizePt: number,
  isBold = false
): FlowLineSlice[] {
  const safeWidth = Math.max(15, widthMm);
  const fontMm = ptToMm(fontSizePt);
  const avgCharMm = fontMm * (isBold ? 0.54 : 0.48);
  const maxCharsPerLine = Math.max(6, Math.floor(safeWidth / Math.max(0.8, avgCharMm)));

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
      }
    }
    cursor += seg.length + 1;
  }

  return lines.length > 0 ? lines : [{ text: '', charStart: 0, charEnd: 0 }];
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
  tocCount: number
): {
  lines: FlowLineSlice[];
  lineHeightMm: number;
  spaceBeforeMm: number;
  spaceAfterMm: number;
  fixedHeightMm?: number;
} {
  const fontSizePt = block.runs[0]?.fontSizePt ?? style.fontSizePt ?? 11;
  const lineHeightFactor = block.lineHeight ?? style.lineHeight ?? 1.45;
  const lineHeightMm = Math.max(3.5, ptToMm(fontSizePt) * lineHeightFactor);
  const spaceBeforeMm = block.spaceBeforeMm ?? style.spaceBeforeMm ?? 0;
  const spaceAfterMm = block.spaceAfterMm ?? style.spaceAfterMm ?? 2.5;
  const indentLeft = (block.leftIndentMm ?? 0) + (block.type === 'list-item' ? 6 : 0);
  const indentRight = block.rightIndentMm ?? 0;
  const effectiveWidth = Math.max(20, widthMm - indentLeft - indentRight);

  if (block.type === 'callout') {
    const titleLines = 1;
    const bodyText = getPlainTextFromRuns(block.runs);
    const bodyLines = wrapTextToLines(bodyText, Math.max(20, effectiveWidth - 10), Math.max(9.5, fontSizePt - 0.5));
    const fixedHeightMm = 11 + (titleLines + bodyLines.length) * (lineHeightMm * 0.95);
    return { lines: bodyLines, lineHeightMm, spaceBeforeMm: spaceBeforeMm + 2, spaceAfterMm: spaceAfterMm + 2, fixedHeightMm };
  }

  if (block.type === 'table' && block.table) {
    const colCount = Math.max(1, block.table.rows[0]?.length ?? 1);
    const colWidth = effectiveWidth / colCount;
    let totalRowMm = 0;
    for (const row of block.table.rows) {
      let maxCellLines = 1;
      for (const cell of row) {
        const cellLines = wrapTextToLines(getPlainTextFromRuns(cell.runs), colWidth - 4, 9.5);
        maxCellLines = Math.max(maxCellLines, cellLines.length);
      }
      totalRowMm += maxCellLines * 4.8 + block.table.cellPaddingMm * 2 + 1.5;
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
    return {
      lines: [],
      lineHeightMm,
      spaceBeforeMm: spaceBeforeMm + 2,
      spaceAfterMm: spaceAfterMm + 2,
      fixedHeightMm: 16,
    };
  }

  if (block.type === 'image-inline') {
    const pct = (block.image?.widthPct ?? 70) / 100;
    const estWidth = effectiveWidth * pct;
    const estHeight = Math.min(130, Math.max(30, estWidth * 0.62)) + (block.image?.caption ? 7 : 0);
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
  const isBold = Boolean(style.bold || block.runs[0]?.bold || block.type === 'heading');
  const lines = wrapTextToLines(text, effectiveWidth, fontSizePt, isBold);
  return { lines, lineHeightMm, spaceBeforeMm, spaceAfterMm };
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

  const headerOffset = section.header.enabled ? 11 : 0;
  const footerOffset = section.footer.enabled ? 11 : 0;
  const topMarginMm = section.margins.top;
  const bottomMarginMm = section.margins.bottom;

  const contentWidth = Math.max(30, widthMm - leftMarginMm - rightMarginMm);
  const cols = section.columns;
  const totalGap = (cols - 1) * section.columnGapMm;
  const colWidthMm = Math.max(20, (contentWidth - totalGap) / cols);
  const colXMm = leftMarginMm + columnIndex * (colWidthMm + section.columnGapMm);
  const bodyTopMm = topMarginMm + headerOffset;
  const bodyHeightMm = Math.max(35, heightMm - bodyTopMm - bottomMarginMm - footerOffset);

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

    if (block.chapterId) {
      const chapTitle = chapterMap.get(block.chapterId);
      if (chapTitle) {
        currentChapterTitle = chapTitle;
        activePage.activeChapterTitle = chapTitle;
      }
      if (chapterPageMap[block.chapterId] === undefined) {
        chapterPageMap[block.chapterId] = activePage.pageIndex;
      }
    }

    if (block.type === 'page-break') {
      blockPageMap[block.id] = activePage.pageIndex;
      advanceColumnOrPage(true);
      continue;
    }

    if (block.type === 'column-break') {
      blockPageMap[block.id] = activePage.pageIndex;
      advanceColumnOrPage(false);
      continue;
    }

    if (block.type === 'section-break') {
      blockPageMap[block.id] = activePage.pageIndex;
      const targetSec = block.targetSectionId ? sectionsMap.get(block.targetSectionId) : undefined;
      advanceColumnOrPage(true, targetSec ?? currentSection);
      continue;
    }

    const style = resolveStyle(doc, block);
    const metrics = estimateBlockMetrics(doc, block, style, colRect.colWidthMm, tocCount);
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
      const sliceHeight = takeLines * metrics.lineHeightMm;

      if (firstSlice) {
        cursorY += topGap;
        blockPageMap[block.id] = activePage.pageIndex;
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

  return {
    pages,
    tocEntries,
    blockPageMap,
    chapterPageMap,
    wordCount,
    characterCount,
  };
}
