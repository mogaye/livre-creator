import React, { useLayoutEffect, useMemo, useRef } from 'react';
import type { BookDocument, StyleDefinition } from '../../core/model/types';
import {
  getPlainTextFromRuns,
  sliceRunsByCharRange,
  type DocumentLayoutResult,
  type PlacedBlockSlice,
  type ProjectedPage,
} from '../../core/layout/paginator';
import { mmToPx } from '../../core/layout/units';
import { computeListMarkersMap, resolveHeaderFooterText } from '../../core/editorial/editorialTools';
import { resolveEffectivePageDesign } from '../../core/editorial/pageDesigns';
import { getThemeById } from '../../core/themes/themes';
import {
  CalloutCardRenderer,
  EquationRenderer,
  TableRenderer,
  renderRunsInline,
} from './ElementRenderers';
import { PageDesignOverlay } from './PageDesignOverlay';

const PreviewFlowSlice: React.FC<{
  slice: PlacedBlockSlice;
  zoom: number;
  styleDef: StyleDefinition;
  themePrimary: string;
  listMarker?: string;
  highlighted: boolean;
}> = ({ slice, zoom, styleDef, themePrimary, listMarker, highlighted }) => {
  const { block } = slice;
  const r0 = block.runs[0] ?? {};
  const fontFamily = r0.fontFamily ?? styleDef.fontFamily;
  const fontSizePt = (r0.fontSizePt ?? styleDef.fontSizePt) * zoom;
  const color = r0.color ?? styleDef.color;
  const align = block.align ?? styleDef.align ?? 'left';
  const lineHeight = block.lineHeight ?? styleDef.lineHeight ?? 1.45;
  const indentLeftPx = mmToPx((block.leftIndentMm ?? 0) + (block.type === 'list-item' ? 6 : 0), zoom);
  const fullText = getPlainTextFromRuns(block.runs);

  const isTextProseBlock =
    block.type === 'paragraph' || block.type === 'heading' || block.type === 'list-item';
  const firstSliceLine = slice.lines?.[0];
  const lastSliceLine = slice.lines?.[slice.lines.length - 1];
  const renderedRuns = isTextProseBlock
    ? slice.isFirstSlice && slice.isLastSlice
      ? block.runs
      : firstSliceLine && lastSliceLine
      ? sliceRunsByCharRange(block.runs, firstSliceLine.charStart, lastSliceLine.charEnd)
      : block.runs
    : block.runs;

  if (block.type === 'callout' && block.callout) {
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        data-preview-block-id={block.id}
        style={{
          left: mmToPx(slice.xMm, zoom),
          top: mmToPx(slice.yMm, zoom),
          width: mmToPx(slice.widthMm, zoom),
          minHeight: mmToPx(slice.heightMm, zoom),
        }}
        className={`absolute ${highlighted ? 'ring-2 ring-blue-500 rounded-md' : ''}`}
      >
        <CalloutCardRenderer
          variant={block.callout.variant}
          title={block.callout.title}
          runs={block.runs}
          stylePreset={block.callout.stylePreset}
          color={block.callout.color}
          borderless={block.callout.borderless !== false}
          fontSizePt={(block.callout.fontSizePt ?? 10) * zoom}
          fontFamily={block.callout.fontFamily}
          align={block.callout.align}
          lineHeight={block.callout.lineHeight}
          zoom={zoom}
          editable={false}
        />
      </div>
    );
  }

  if (block.type === 'equation' && block.equation) {
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        data-preview-block-id={block.id}
        style={{
          left: mmToPx(slice.xMm, zoom),
          top: mmToPx(slice.yMm, zoom),
          width: mmToPx(slice.widthMm, zoom),
          minHeight: mmToPx(slice.heightMm, zoom),
        }}
        className="absolute flex items-center justify-center py-0.5"
      >
        <EquationRenderer latex={block.equation.latex} fontSizePt={10.5 * zoom} />
      </div>
    );
  }

  if (block.type === 'table' && block.table) {
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        data-preview-block-id={block.id}
        style={{
          left: mmToPx(slice.xMm, zoom),
          top: mmToPx(slice.yMm, zoom),
          width: mmToPx(slice.widthMm, zoom),
          minHeight: mmToPx(slice.heightMm, zoom),
        }}
        className={`absolute ${highlighted ? 'ring-2 ring-blue-500 rounded-md' : ''}`}
      >
        <TableRenderer table={block.table} zoom={zoom} editable={false} />
      </div>
    );
  }

  if (block.type === 'page-break' || block.type === 'column-break' || block.type === 'section-break') {
    return null;
  }

  const boxStyle: React.CSSProperties = {
    left: mmToPx(slice.xMm, zoom),
    top: mmToPx(slice.yMm, zoom),
    width: mmToPx(slice.widthMm, zoom),
    minHeight: mmToPx(slice.heightMm, zoom),
    fontFamily,
    fontSize: `${fontSizePt}pt`,
    lineHeight,
    color,
    textAlign: align,
    paddingLeft: indentLeftPx,
    backgroundColor: block.paragraphBg ?? styleDef.bgColor,
    borderLeft: styleDef.borderLeftColor
      ? `${3 * zoom}px solid ${styleDef.borderLeftColor}`
      : undefined,
  };

  return (
    <div
      data-flow-slice-col={slice.columnIndex}
      data-base-top-px={mmToPx(slice.yMm, zoom)}
      data-preview-block-id={block.id}
      style={boxStyle}
      className={`absolute ${styleDef.borderLeftColor ? 'pl-2.5' : ''} ${
        highlighted ? 'bg-blue-50/70 rounded' : ''
      }`}
    >
      {slice.isFirstSlice && block.type === 'list-item' && (
        <span
          style={{
            left: mmToPx(1.5, zoom),
            color: themePrimary,
          }}
          className="absolute font-bold select-none pointer-events-none"
        >
          {listMarker || (block.listType === 'decimal' ? '1.' : block.customBullet || '•')}
        </span>
      )}
      <div
        style={{
          whiteSpace: 'pre-wrap',
          overflowWrap: 'break-word',
          textIndent: slice.isFirstSlice
            ? `${mmToPx(block.firstLineIndentMm ?? styleDef.firstLineIndentMm ?? 0, zoom)}px`
            : undefined,
          fontWeight: styleDef.bold ? 700 : undefined,
          fontStyle: styleDef.italic ? 'italic' : undefined,
        }}
      >
        {renderedRuns.length > 0
          ? renderRunsInline(renderedRuns, zoom)
          : slice.lines?.map((l) => l.text).join('\n') ?? fullText}
      </div>
    </div>
  );
};

const PreviewSheet: React.FC<{
  page: ProjectedPage;
  doc: BookDocument;
  layout: DocumentLayoutResult;
  zoom: number;
  listMarkers: Record<string, string>;
  highlightedBlockId: string | null;
}> = ({ page, doc, layout, zoom, listMarkers, highlightedBlockId }) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const section = doc.sections.find((s) => s.id === page.sectionId) ?? doc.sections[0];
  const theme = getThemeById(doc.themeId);
  const widthPx = mmToPx(page.widthMm, zoom);
  const heightPx = mmToPx(page.heightMm, zoom);
  const activeChapter = doc.chapters.find((c) => c.title === page.activeChapterTitle);
  const hfVars = {
    page: page.displayNumber || String(page.pageNumber),
    totalPages: layout.pages.length,
    bookTitle: doc.title,
    chapterTitle: page.activeChapterTitle,
    author: doc.author,
    chapterNumber: activeChapter?.number ?? '1',
  };
  const effectivePageDesign = resolveEffectivePageDesign(section, page.meta);

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const minGapPx = Math.max(4, Math.round(6 * zoom));
    const nodes = Array.from(sheet.querySelectorAll<HTMLElement>('[data-flow-slice-col]'));
    if (nodes.length <= 1) return;
    const byCol = new Map<string, HTMLElement[]>();
    for (const n of nodes) {
      const col = n.getAttribute('data-flow-slice-col') ?? '0';
      const list = byCol.get(col) ?? [];
      list.push(n);
      byCol.set(col, list);
    }
    for (const colNodes of byCol.values()) {
      colNodes.sort(
        (a, b) =>
          Number.parseFloat(a.getAttribute('data-base-top-px') ?? '0') -
          Number.parseFloat(b.getAttribute('data-base-top-px') ?? '0')
      );
      let prevBottom = -Infinity;
      for (const node of colNodes) {
        const baseTop = Number.parseFloat(node.getAttribute('data-base-top-px') ?? '0');
        const safeBase = Number.isFinite(baseTop) ? baseTop : 0;
        const nextTop =
          prevBottom === -Infinity ? safeBase : Math.max(safeBase, prevBottom + minGapPx);
        node.style.top = `${nextTop}px`;
        const nodeRect = node.getBoundingClientRect();
        let measuredHeight = Math.max(
          node.offsetHeight,
          node.scrollHeight,
          Number.parseFloat(node.style.minHeight || '0') || 0
        );
        if (nodeRect.height > 0 || nodeRect.width > 0) {
          measuredHeight = Math.max(measuredHeight, nodeRect.height);
        }
        prevBottom = nextTop + measuredHeight;
      }
    }
  }, [page, zoom]);

  return (
    <div id={`bs-paste-preview-page-${page.pageIndex}`} className="flex flex-col items-center gap-2">
      <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--bs-muted)] tabular-nums">
        <span>
          Feuille {page.pageNumber} / {layout.pages.length}
        </span>
        {page.activeChapterTitle && (
          <>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[240px]">{page.activeChapterTitle}</span>
          </>
        )}
      </div>

      <div
        ref={sheetRef}
        data-paste-sheet-preview="true"
        style={{
          width: widthPx,
          height: heightPx,
          backgroundColor: theme.palette.surface || '#FFFFFF',
          color: theme.palette.text || '#1E293B',
        }}
        className="bs-preview-sheet relative overflow-hidden bs-page-shadow ring-1 ring-black/10 dark:ring-white/10 shrink-0"
      >
        {effectivePageDesign && !page.isParityBlank && (
          <PageDesignOverlay
            design={effectivePageDesign}
            widthMm={page.widthMm}
            heightMm={page.heightMm}
            isEven={page.isEven}
            resolvedHeaderText={resolveHeaderFooterText(
              effectivePageDesign.headerText || '{chapterTitle}',
              hfVars
            )}
            pageNumberText={page.displayNumber || String(page.pageNumber)}
            hideHeader={Boolean(page.meta?.hideHeader)}
            hideFooter={Boolean(page.meta?.hideFooter)}
            interactive={false}
          />
        )}

        {page.showHeader && !effectivePageDesign && (() => {
          const headerSlot =
            page.isEven && section.differentEvenOdd && section.evenHeader
              ? section.evenHeader
              : section.header;
          return (
            <div
              style={{
                left: mmToPx(page.leftMarginMm, zoom),
                right: mmToPx(page.rightMarginMm, zoom),
                top: mmToPx(page.topMarginMm, zoom),
                fontSize: `${headerSlot.fontSizePt * zoom}pt`,
                color: headerSlot.color,
              }}
              className={`absolute flex items-center justify-between gap-2 pointer-events-none ${
                headerSlot.showRule ? 'border-b border-slate-200 pb-1' : ''
              }`}
            >
              <span className="truncate">{resolveHeaderFooterText(headerSlot.leftText, hfVars)}</span>
              <span className="truncate">{resolveHeaderFooterText(headerSlot.centerText, hfVars)}</span>
              <span className="truncate">{resolveHeaderFooterText(headerSlot.rightText, hfVars)}</span>
            </div>
          );
        })()}

        {page.showFooter && !effectivePageDesign && (() => {
          const footerSlot =
            page.isEven && section.differentEvenOdd && section.evenFooter
              ? section.evenFooter
              : section.footer;
          return (
            <div
              style={{
                left: mmToPx(page.leftMarginMm, zoom),
                right: mmToPx(page.rightMarginMm, zoom),
                bottom: mmToPx(page.bottomMarginMm - 4, zoom),
                fontSize: `${footerSlot.fontSizePt * zoom}pt`,
                color: footerSlot.color,
              }}
              className={`absolute flex items-center justify-between gap-2 pointer-events-none ${
                footerSlot.showRule ? 'border-t border-slate-200 pt-1' : ''
              }`}
            >
              <span className="truncate">{resolveHeaderFooterText(footerSlot.leftText, hfVars)}</span>
              <span className="truncate">{resolveHeaderFooterText(footerSlot.centerText, hfVars)}</span>
              <span className="truncate">{resolveHeaderFooterText(footerSlot.rightText, hfVars)}</span>
            </div>
          );
        })()}

        {page.flowSlices.map((slice) => (
          <PreviewFlowSlice
            key={`${slice.block.id}_c${slice.columnIndex}`}
            slice={slice}
            zoom={zoom}
            styleDef={doc.styles[slice.block.styleId] ?? doc.styles.body}
            themePrimary={theme.palette.primary}
            listMarker={listMarkers[slice.block.id]}
            highlighted={highlightedBlockId === slice.block.id}
          />
        ))}
      </div>
    </div>
  );
};

export const SheetPreviewList: React.FC<{
  doc: BookDocument;
  layout: DocumentLayoutResult;
  zoom: number;
  highlightedBlockId: string | null;
}> = ({ doc, layout, zoom, highlightedBlockId }) => {
  const listMarkers = useMemo(() => computeListMarkersMap(doc.flow), [doc.flow]);

  return (
    <div className="flex flex-col items-center gap-6 py-4 px-4">
      {layout.pages.map((page) => (
        <PreviewSheet
          key={page.id}
          page={page}
          doc={doc}
          layout={layout}
          zoom={zoom}
          listMarkers={listMarkers}
          highlightedBlockId={highlightedBlockId}
        />
      ))}
    </div>
  );
};
