import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { openGlobalContextMenu, type ContextMenuState } from './EditorContextMenu';
import type {
  CanvasElement,
  Chapter,
  DrawingPoint,
  EquationStyleConfig,
  FlowBlock,
  StyleDefinition,
  TextRun,
} from '../../core/model/types';
import {
  getPlainTextFromRuns,
  sliceRunsByCharRange,
  type PlacedBlockSlice,
  type ProjectedPage,
} from '../../core/layout/paginator';
import { mmToPx, pxToMm } from '../../core/layout/units';
import { createId } from '../../core/model/defaults';
import {
  buildAlphabeticalIndex,
  computeListMarkersMap,
  resolveHeaderFooterText,
} from '../../core/editorial/editorialTools';
import {
  estimateCalloutHeightMm,
  shouldRenderCalloutPrimaryBody,
} from '../../core/editorial/editorialZones';
import { buildInlineRunCss } from '../../core/editorial/formatting';
import { parseStandaloneEquationLine } from '../../core/editorial/mathEngine';
import {
  domToTextRuns,
  getCaretCharOffset,
  getSelectionCharRange,
  runsToEditableHtml,
  setCaretCharOffset,
  shouldAutoConvertMathInDom,
  splitRunsAtOffset,
} from '../../core/editorial/inlineRichText';
import {
  compactRuns,
  parseRichContentToNovelBlocks,
  sanitizePastedHtml,
} from '../../core/import/richTextParser';
import { getThemeById } from '../../core/themes/themes';
import {
  BarcodeSvgRenderer,
  CalloutCardRenderer,
  ChartSvgRenderer,
  CustomCompositionRenderer,
  EditableRichRuns,
  EquationRenderer,
  IconElementRenderer,
  InlineMathPopover,
  type InlineMathEditTarget,
  ShapeSvgRenderer,
  TableRenderer,
  colorWithOpacity,
  renderRunsInline,
  replaceNthMathAtomInRuns,
} from '../components/ElementRenderers';
import { PageDesignOverlay } from '../components/PageDesignOverlay';
import { resolveEffectivePageDesign } from '../../core/editorial/pageDesigns';
import { runPreflightCheck } from '../../core/preflight/preflightEngine';
import { useBookStudio } from '../../state/useBookStudio';

function focusFlowBlockElement(blockId: string, caretOffset?: number, preferLast = false) {
  const tryFocus = () => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(`[data-flow-block-id="${blockId}"]`));
    const el = preferLast ? nodes[nodes.length - 1] : nodes[0];
    if (!el) return false;
    el.focus();
    const len = (el.textContent ?? '').length;
    const target = caretOffset !== undefined ? Math.min(len, Math.max(0, caretOffset)) : len;
    setCaretCharOffset(el, target);
    return true;
  };
  if (!tryFocus() && typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      tryFocus();
    });
  }
}

interface SnapGuide {
  axis: 'x' | 'y';
  posMm: number;
}

export const PageSurface: React.FC<{
  page: ProjectedPage;
  zoom: number;
  interactive?: boolean;
  onOpenContextMenu?: (menu: ContextMenuState) => void;
}> = ({ page, zoom, interactive = true, onOpenContextMenu }) => {
  const {
    doc,
    layout,
    preferences,
    updatePreferences,
    activePageIndex,
    setActivePageIndex,
    selectedBlockId,
    setSelectedBlockId,
    selectedElementIds,
    setSelectedElementIds,
    editingElementId,
    setEditingElementId,
    toggleElementSelection,
    activeTool,
    setActiveTool,
    drawColor,
    drawWidthPt,
    mutateDoc,
    updateBlock,
    deleteBlock,
    addCanvasElement,
    updateCanvasElement,
    setActiveModal,
    showToast,
  } = useBookStudio();
  const triggerContextMenu = onOpenContextMenu ?? openGlobalContextMenu;

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [dragHud, setDragHud] = useState<{
    xMm: number;
    yMm: number;
    leftGapMm: number;
    rightGapMm: number;
    topGapMm: number;
    bottomGapMm: number;
  } | null>(null);
  const [editingCalloutPart, setEditingCalloutPart] = useState<'title' | 'body' | 'zone'>('body');
  const [editingZoneTarget, setEditingZoneTarget] = useState<{
    zoneId: string;
    field: 'label' | 'content';
  } | null>(null);
  const [drawingPoints, setDrawingPoints] = useState<DrawingPoint[] | null>(null);

  const detectCalloutEditTarget = (target: EventTarget | null) => {
    const elNode = target as HTMLElement | null;
    const zoneNode = elNode?.closest<HTMLElement>('[data-callout-part="zone"]');
    if (zoneNode) {
      const zoneId = zoneNode.getAttribute('data-zone-id');
      const field = zoneNode.getAttribute('data-zone-field') === 'label' ? 'label' : 'content';
      if (zoneId) {
        return {
          part: 'zone' as const,
          zoneTarget: { zoneId, field } as { zoneId: string; field: 'label' | 'content' },
        };
      }
    }
    if (elNode?.closest('[data-callout-part="title"]')) {
      return { part: 'title' as const, zoneTarget: null };
    }
    return { part: 'body' as const, zoneTarget: null };
  };

  const section = doc.sections.find((s) => s.id === page.sectionId) ?? doc.sections[0];
  const theme = getThemeById(doc.themeId);
  const widthPx = mmToPx(page.widthMm, zoom);
  const heightPx = mmToPx(page.heightMm, zoom);
  const isActivePage = activePageIndex === page.pageIndex;

  const isDrawingMode =
    interactive &&
    ['pencil', 'pen', 'brush', 'highlighter', 'line', 'arrow', 'connector'].includes(activeTool);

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

  // Notes de bas de page référencées sur cette page
  const pageFootnotes = useMemo(() => {
    const blockIds = new Set(page.flowSlices.map((s) => s.block.id));
    return doc.footnotes.filter((fn) => blockIds.has(fn.blockId));
  }, [doc.footnotes, page.flowSlices]);

  // Alertes prépresse sur cette page (si superposition activée)
  const pagePreflightIssues = useMemo(() => {
    if (!interactive || !preferences.showPreflightOverlay) return [];
    return runPreflightCheck(doc, layout).filter((issue) => issue.pageIndex === page.pageIndex);
  }, [interactive, preferences.showPreflightOverlay, doc, layout, page.pageIndex]);

  const alphaIndex = useMemo(() => {
    const hasIndex = page.flowSlices.some((s) => s.block.type === 'index');
    return hasIndex ? buildAlphabeticalIndex(doc, layout) : [];
  }, [doc, layout, page.flowSlices]);

  const listMarkers = useMemo(() => computeListMarkersMap(doc.flow), [doc.flow]);

  const pageBreakBlocks = useMemo(
    () =>
      doc.flow.filter(
        (b) =>
          (b.type === 'page-break' || b.type === 'column-break' || b.type === 'section-break') &&
          layout.blockPageMap[b.id] === page.pageIndex
      ),
    [doc.flow, layout.blockPageMap, page.pageIndex]
  );

  // Garde-fou DOM anti-chevauchement par colonne (garantit que deux blocs ou équations ne se croisent jamais verticalement)
  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const minGapPx = Math.max(2, Math.round(2.5 * zoom));

    const adjustColumnOverlaps = () => {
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
          const nextTop = prevBottom === -Infinity ? safeBase : Math.max(safeBase, prevBottom + minGapPx);
          node.style.top = `${nextTop}px`;
          const nodeRect = node.getBoundingClientRect();
          let measuredHeight = Math.max(
            node.offsetHeight,
            node.scrollHeight,
            Number.parseFloat(node.style.minHeight || '0') || 0
          );
          if (nodeRect.height > 0 || nodeRect.width > 0) {
            measuredHeight = Math.max(measuredHeight, nodeRect.height);
            const mathDescendants = node.querySelectorAll<HTMLElement>('.katex, .bs-math-atom, [data-eq-frame]');
            for (const kid of mathDescendants) {
              const kr = kid.getBoundingClientRect();
              if (kr.height > 0) {
                measuredHeight = Math.max(measuredHeight, kr.bottom - nodeRect.top);
              }
            }
          }
          prevBottom = nextTop + measuredHeight;
        }
      }
    };

    adjustColumnOverlaps();
    const rafId = typeof requestAnimationFrame !== 'undefined' ? requestAnimationFrame(adjustColumnOverlaps) : 0;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => adjustColumnOverlaps());
    }

    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => adjustColumnOverlaps());
      const nodes = sheet.querySelectorAll<HTMLElement>('[data-flow-slice-col]');
      nodes.forEach((n) => ro!.observe(n));
    }
    return () => {
      if (rafId && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  });

  const snapValue = (valMm: number, candidates: number[]): { value: number; snappedTo?: number } => {
    const thresholdMm = 2.2;
    if (preferences.snapToGuides) {
      for (const c of candidates) {
        if (Math.abs(valMm - c) <= thresholdMm) {
          return { value: c, snappedTo: c };
        }
      }
    }
    if (preferences.snapToGrid) {
      const step = preferences.gridStepMm || 5;
      const g = Math.round(valMm / step) * step;
      if (Math.abs(valMm - g) <= thresholdMm) {
        return { value: g };
      }
    }
    return { value: Number(valMm.toFixed(1)) };
  };

  const captureEditableContext = (target: EventTarget | null) => {
    const node = target as HTMLElement | null;
    const editableEl = node?.closest<HTMLElement>('[contenteditable="true"]') ?? null;
    const selectionRange = editableEl ? getSelectionCharRange(editableEl) : null;
    return { editableEl, selectionRange };
  };

  const isPointerOnBorderRim = (e: React.PointerEvent, rimPx = 8) => {
    const elNode = e.currentTarget as HTMLElement | null;
    if (!elNode) return false;
    const rect = elNode.getBoundingClientRect();
    if (rect.width <= 24 || rect.height <= 24) return false;
    return (
      e.clientX - rect.left <= rimPx ||
      rect.right - e.clientX <= rimPx ||
      e.clientY - rect.top <= rimPx ||
      rect.bottom - e.clientY <= rimPx
    );
  };

  const startElementDrag = (e: React.PointerEvent, el: CanvasElement) => {
    if (!interactive || isDrawingMode || e.button !== 0) return;
    e.stopPropagation();
    setActivePageIndex(page.pageIndex);
    const wasSingleSelected = selectedElementIds.includes(el.id) && selectedElementIds.length === 1;
    if (editingElementId && editingElementId !== el.id) {
      setEditingElementId(null);
    }
    toggleElementSelection(el.id, e.shiftKey || e.ctrlKey);

    const canClickToEdit =
      el.type === 'text' || el.type === 'callout' || el.type === 'shape' || el.type === 'custom-component';

    // Si verrouillé ou en cours d'édition intérieure (hors bordure), on ne déplace pas l'objet
    const isEditingInside = editingElementId === el.id && !isPointerOnBorderRim(e);
    if (el.locked || isEditingInside) {
      if (el.locked && wasSingleSelected && !(e.shiftKey || e.ctrlKey) && canClickToEdit) {
        const downX = e.clientX;
        const downY = e.clientY;
        const downTarget = e.target;
        const onLockedUp = (ev: PointerEvent) => {
          window.removeEventListener('pointerup', onLockedUp);
          if (Math.hypot(ev.clientX - downX, ev.clientY - downY) < 6) {
            const { part, zoneTarget } = detectCalloutEditTarget(downTarget);
            setEditingCalloutPart(part);
            setEditingZoneTarget(zoneTarget);
            setEditingElementId(el.id);
          }
        };
        window.addEventListener('pointerup', onLockedUp);
      }
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = el.xMm;
    const origY = el.yMm;
    const groupSet = el.groupId
      ? new Set(page.elements.filter((item) => item.groupId === el.groupId && !item.locked).map((item) => item.id))
      : new Set([el.id]);
    const origPositions = new Map(
      page.elements.filter((item) => groupSet.has(item.id)).map((item) => [item.id, { x: item.xMm, y: item.yMm }])
    );

    const otherX: number[] = [
      page.leftMarginMm,
      page.widthMm / 2,
      page.widthMm - page.rightMarginMm,
      ...(preferences.guides?.xMm ?? []),
    ];
    const otherY: number[] = [
      page.topMarginMm,
      page.heightMm / 2,
      page.heightMm - page.bottomMarginMm,
      ...(preferences.guides?.yMm ?? []),
    ];
    for (const o of page.elements) {
      if (groupSet.has(o.id)) continue;
      otherX.push(o.xMm, o.xMm + o.widthMm / 2, o.xMm + o.widthMm);
      otherY.push(o.yMm, o.yMm + o.heightMm / 2, o.yMm + o.heightMm);
    }

    const DRAG_THRESHOLD_PX = 6;
    let moved = false;
    const onMove = (ev: PointerEvent) => {
      if (!moved) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD_PX) {
          return;
        }
        moved = true;
      }

      const dxMm = pxToMm(ev.clientX - startX, zoom);
      const dyMm = pxToMm(ev.clientY - startY, zoom);

      const rawX = origX + dxMm;
      const rawY = origY + dyMm;

      const sxLeft = snapValue(rawX, otherX);
      const sxCenter = snapValue(rawX + el.widthMm / 2, otherX);
      const syTop = snapValue(rawY, otherY);
      const syCenter = snapValue(rawY + el.heightMm / 2, otherY);

      const finalX = sxLeft.snappedTo !== undefined ? sxLeft.value : sxCenter.snappedTo !== undefined ? sxCenter.value - el.widthMm / 2 : sxLeft.value;
      const finalY = syTop.snappedTo !== undefined ? syTop.value : syCenter.snappedTo !== undefined ? syCenter.value - el.heightMm / 2 : syTop.value;
      const deltaX = finalX - origX;
      const deltaY = finalY - origY;

      const guides: SnapGuide[] = [];
      if (sxLeft.snappedTo !== undefined) guides.push({ axis: 'x', posMm: sxLeft.snappedTo });
      else if (sxCenter.snappedTo !== undefined) guides.push({ axis: 'x', posMm: sxCenter.snappedTo });
      if (syTop.snappedTo !== undefined) guides.push({ axis: 'y', posMm: syTop.snappedTo });
      else if (syCenter.snappedTo !== undefined) guides.push({ axis: 'y', posMm: syCenter.snappedTo });
      setSnapGuides(guides);

      setDragHud({
        xMm: Number(finalX.toFixed(1)),
        yMm: Number(finalY.toFixed(1)),
        leftGapMm: Number((finalX - page.leftMarginMm).toFixed(1)),
        rightGapMm: Number((page.widthMm - page.rightMarginMm - (finalX + el.widthMm)).toFixed(1)),
        topGapMm: Number((finalY - page.topMarginMm).toFixed(1)),
        bottomGapMm: Number((page.heightMm - page.bottomMarginMm - (finalY + el.heightMm)).toFixed(1)),
      });

      mutateDoc(
        (prev) => ({
          ...prev,
          elements: prev.elements.map((item) => {
            const orig = origPositions.get(item.id);
            if (!orig) return item;
            return {
              ...item,
              xMm: Number((orig.x + deltaX).toFixed(1)),
              yMm: Number((orig.y + deltaY).toFixed(1)),
            };
          }),
        }),
        'Déplacer objet',
        true
      );
    };

    const onUp = () => {
      setSnapGuides([]);
      setDragHud(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        updateCanvasElement(el.id, {}, 'Déplacement objet');
      } else if (wasSingleSelected && !(e.shiftKey || e.ctrlKey) && canClickToEdit) {
        const { part, zoneTarget } = detectCalloutEditTarget(e.target);
        setEditingCalloutPart(part);
        setEditingZoneTarget(zoneTarget);
        setEditingElementId(el.id);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResize = (e: React.PointerEvent, el: CanvasElement, handle: string) => {
    if (!interactive || el.locked || e.button !== 0) return;
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: el.xMm, y: el.yMm, w: el.widthMm, h: el.heightMm };

    const onMove = (ev: PointerEvent) => {
      const dx = pxToMm(ev.clientX - startX, zoom);
      const dy = pxToMm(ev.clientY - startY, zoom);
      let { x, y, w, h } = orig;

      const minW = el.type === 'icon' ? 3 : 8;
      const minH = el.type === 'icon' ? 3 : 6;
      if (handle.includes('e')) w = Math.max(minW, orig.w + dx);
      if (handle.includes('s')) h = Math.max(minH, orig.h + dy);
      if (handle.includes('w')) {
        const nw = Math.max(minW, orig.w - dx);
        x = orig.x + (orig.w - nw);
        w = nw;
      }
      if (handle.includes('n')) {
        const nh = Math.max(minH, orig.h - dy);
        y = orig.y + (orig.h - nh);
        h = nh;
      }

      mutateDoc(
        (prev) => ({
          ...prev,
          elements: prev.elements.map((item) =>
            item.id === el.id
              ? {
                  ...item,
                  xMm: Number(x.toFixed(1)),
                  yMm: Number(y.toFixed(1)),
                  widthMm: Number(w.toFixed(1)),
                  heightMm: Number(h.toFixed(1)),
                }
              : item
          ),
        }),
        'Redimensionner objet',
        true
      );
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      updateCanvasElement(el.id, {}, 'Redimensionner objet');
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startRotate = (e: React.PointerEvent, el: CanvasElement) => {
    if (!interactive || el.locked || !sheetRef.current || e.button !== 0) return;
    e.stopPropagation();
    const rect = sheetRef.current.getBoundingClientRect();
    const cx = rect.left + mmToPx(el.xMm + el.widthMm / 2, zoom);
    const cy = rect.top + mmToPx(el.yMm + el.heightMm / 2, zoom);

    const onMove = (ev: PointerEvent) => {
      let deg = (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90;
      if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
      const norm = ((Math.round(deg) % 360) + 360) % 360;
      mutateDoc(
        (prev) => ({
          ...prev,
          elements: prev.elements.map((item) => (item.id === el.id ? { ...item, rotationDeg: norm } : item)),
        }),
        'Pivoter objet',
        true
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      updateCanvasElement(el.id, {}, 'Pivoter objet');
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Dessin à main levée / ligne / flèche sur la page
  const handleSheetPointerDown = (e: React.PointerEvent) => {
    if (!interactive || e.button !== 0) return;
    setActivePageIndex(page.pageIndex);

    if (activeTool === 'text' && sheetRef.current) {
      const rect = sheetRef.current.getBoundingClientRect();
      const xMm = Math.max(10, Math.min(page.widthMm - 60, pxToMm(e.clientX - rect.left, zoom)));
      const yMm = Math.max(10, Math.min(page.heightMm - 30, pxToMm(e.clientY - rect.top, zoom)));
      const newId = createId('txt');
      addCanvasElement(
        {
          id: newId,
          pageIndex: page.pageIndex,
          pageId: page.id,
          type: 'text',
          layerName: 'Zone de texte libre',
          xMm: Number(xMm.toFixed(1)),
          yMm: Number(yMm.toFixed(1)),
          widthMm: 80,
          heightMm: 26,
          rotationDeg: 0,
          zIndex: doc.elements.length + 1,
          opacity: 1,
          locked: false,
          visible: true,
          wrapMode: 'in-front',
          anchorType: 'page',
          fillColor: '#FFFFFF',
          strokeColor: 'transparent',
          strokeWidthPt: 0,
          borderRadiusMm: 2,
          textData: {
            runs: [{ text: '' }],
            align: 'left',
            verticalAlign: 'top',
            paddingMm: 2.5,
            lineHeight: 1.4,
          },
        },
        'Zone de texte libre'
      );
      setEditingElementId(newId);
      setActiveTool('select');
      return;
    }

    if (!isDrawingMode || !sheetRef.current) {
      if (e.target === sheetRef.current) {
        setSelectedElementIds([]);
        setSelectedBlockId(null);
        setEditingElementId(null);
        sheetRef.current?.focus({ preventScroll: true });
      }
      return;
    }

    const rect = sheetRef.current.getBoundingClientRect();
    const firstPt: DrawingPoint = {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
    const pts: DrawingPoint[] = [firstPt];
    setDrawingPoints(pts);

    const onMove = (ev: PointerEvent) => {
      const pt: DrawingPoint = {
        x: Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height)),
      };
      if (activeTool === 'line' || activeTool === 'arrow' || activeTool === 'connector') {
        pts.splice(1, pts.length - 1, pt);
      } else {
        pts.push(pt);
      }
      setDrawingPoints([...pts]);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDrawingPoints(null);
      if (pts.length < 2) return;

      const xs = pts.map((p) => p.x * page.widthMm);
      const ys = pts.map((p) => p.y * page.heightMm);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const maxX = Math.max(...xs);
      const maxY = Math.max(...ys);
      const wMm = Math.max(6, maxX - minX);
      const hMm = Math.max(6, maxY - minY);

      const normPts = pts.map((p) => ({
        x: (p.x * page.widthMm - minX) / wMm,
        y: (p.y * page.heightMm - minY) / hMm,
      }));

      addCanvasElement(
        {
          id: createId('drw'),
          pageIndex: page.pageIndex,
          pageId: page.id,
          type: 'drawing',
          layerName: `Tracé (${activeTool})`,
          xMm: Number(minX.toFixed(1)),
          yMm: Number(minY.toFixed(1)),
          widthMm: Number(wMm.toFixed(1)),
          heightMm: Number(hMm.toFixed(1)),
          rotationDeg: 0,
          zIndex: doc.elements.length + 1,
          opacity: activeTool === 'highlighter' ? 0.42 : 1,
          locked: false,
          visible: true,
          wrapMode: 'in-front',
          anchorType: 'page',
          drawingData: {
            strokes: [
              {
                id: createId('stk'),
                tool: activeTool as 'pencil' | 'pen' | 'brush' | 'highlighter' | 'line' | 'arrow' | 'connector',
                points: normPts,
                color: drawColor,
                widthPt: activeTool === 'highlighter' ? Math.max(8, drawWidthPt * 3) : drawWidthPt,
                opacity: activeTool === 'highlighter' ? 0.42 : 1,
              },
            ],
          },
        },
        'Tracé à main levée'
      );
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Glisser-déposer d'images depuis le poste
  const handleDropFile = (e: React.DragEvent) => {
    if (!interactive) return;
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith('image/') || !sheetRef.current) return;
    e.preventDefault();
    const rect = sheetRef.current.getBoundingClientRect();
    const dropX = Math.max(10, pxToMm(e.clientX - rect.left, zoom) - 35);
    const dropY = Math.max(10, pxToMm(e.clientY - rect.top, zoom) - 25);

    const reader = new FileReader();
    reader.onload = () => {
      addCanvasElement(
        {
          id: createId('img'),
          pageIndex: page.pageIndex,
          pageId: page.id,
          type: 'image',
          layerName: file.name,
          xMm: Number(dropX.toFixed(1)),
          yMm: Number(dropY.toFixed(1)),
          widthMm: 80,
          heightMm: 56,
          rotationDeg: 0,
          zIndex: doc.elements.length + 1,
          opacity: 1,
          locked: false,
          visible: true,
          wrapMode: 'top-bottom',
          anchorType: 'page',
          imageData: {
            src: String(reader.result || ''),
            alt: file.name,
            frame: 'rounded',
            filters: { brightness: 100, contrast: 100, saturate: 100 },
          },
        },
        'Glisser-déposer image'
      );
      showToast(`Image « ${file.name} » ajoutée à la page ${page.pageNumber}`);
    };
    reader.readAsDataURL(file);
  };

  const bgPatternCss: React.CSSProperties = useMemo(() => {
    const baseColor = page.meta?.customBackground || section.backgroundColor || '#FFFFFF';
    const pat = section.backgroundPattern ?? 'none';
    if (pat === 'dots') {
      return {
        backgroundColor: baseColor,
        backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
        backgroundSize: `${mmToPx(5, zoom)}px ${mmToPx(5, zoom)}px`,
      };
    }
    if (pat === 'grid') {
      return {
        backgroundColor: baseColor,
        backgroundImage:
          'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)',
        backgroundSize: `${mmToPx(5, zoom)}px ${mmToPx(5, zoom)}px`,
      };
    }
    if (pat === 'lined') {
      return {
        backgroundColor: baseColor,
        backgroundImage: 'linear-gradient(to bottom, transparent 94%, rgba(148,163,184,0.35) 95%)',
        backgroundSize: `100% ${mmToPx(7, zoom)}px`,
      };
    }
    if (pat === 'parchment') {
      const customParchment =
        section.backgroundColor && section.backgroundColor.toUpperCase() !== '#FFFFFF'
          ? section.backgroundColor
          : '#FDF8EE';
      return { backgroundColor: page.meta?.customBackground || customParchment };
    }
    return { backgroundColor: baseColor };
  }, [page.meta?.customBackground, section.backgroundColor, section.backgroundPattern, zoom]);

  const bleedPx = preferences.showBleed ? mmToPx(page.bleedMm, zoom) : 0;

  const createDirectParagraphOnSheet = (initialText = '') => {
    const newId = createId('blk');
    const newBlk: FlowBlock = {
      id: newId,
      sectionId: section.id,
      type: 'paragraph',
      styleId: 'body',
      runs: [{ text: initialText }],
    };
    const pageBlockIds = page.flowSlices.map((s) => s.block.id);
    const lastPageBlockId = pageBlockIds[pageBlockIds.length - 1];
    mutateDoc((prev) => {
      const insertIdx = lastPageBlockId
        ? prev.flow.findIndex((b) => b.id === lastPageBlockId)
        : prev.flow.length - 1;
      const nextFlow = [...prev.flow];
      nextFlow.splice(insertIdx >= 0 ? insertIdx + 1 : nextFlow.length, 0, newBlk);
      return { ...prev, flow: nextFlow };
    }, 'Saisie directe sur page');
    setSelectedBlockId(newId);
    setSelectedElementIds([]);
    focusFlowBlockElement(newId, initialText.length);
  };

  const handleSheetDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || isDrawingMode || activeTool === 'text' || e.target !== sheetRef.current) return;
    const textSlices = page.flowSlices.filter(
      (s) => s.block.type === 'paragraph' || s.block.type === 'heading' || s.block.type === 'list-item'
    );
    if (textSlices.length > 0) {
      const lastSlice = textSlices[textSlices.length - 1];
      setSelectedBlockId(lastSlice.block.id);
      setSelectedElementIds([]);
      focusFlowBlockElement(lastSlice.block.id, undefined, true);
      return;
    }
    createDirectParagraphOnSheet('');
  };

  const handleSheetPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (!interactive || isDrawingMode) return;
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl &&
      targetEl !== sheetRef.current &&
      targetEl.closest('[contenteditable="true"], input, textarea, select, [data-bs-canvas-element="true"]')
    ) {
      return;
    }
    const html = e.clipboardData?.getData('text/html') ?? '';
    const plain = e.clipboardData?.getData('text/plain') ?? '';
    if (!html.trim() && !plain.trim()) return;
    e.preventDefault();
    e.stopPropagation();

    const cleanHtml = html.trim() ? sanitizePastedHtml(html) : '';
    const parsed = parseRichContentToNovelBlocks(cleanHtml, plain, {
      sectionId: section.id,
      detectChapters: true,
      chapterColor: theme.palette.primary,
    });
    if (parsed.blocks.length === 0) return;

    mutateDoc((prev) => {
      const isEffectivelyEmpty =
        prev.flow.length === 0 ||
        (prev.flow.length === 1 &&
          prev.flow[0].type === 'paragraph' &&
          !getPlainTextFromRuns(prev.flow[0].runs).trim());

      let nextFlow: FlowBlock[];
      if (isEffectivelyEmpty) {
        nextFlow = parsed.blocks;
      } else {
        const pageBlockIds = page.flowSlices.map((s) => s.block.id);
        const lastPageBlockId = pageBlockIds[pageBlockIds.length - 1];
        const insertIdx = lastPageBlockId
          ? prev.flow.findIndex((b) => b.id === lastPageBlockId)
          : prev.flow.length - 1;
        nextFlow = [...prev.flow];
        nextFlow.splice(insertIdx >= 0 ? insertIdx + 1 : nextFlow.length, 0, ...parsed.blocks);
      }

      const nextChapters =
        parsed.chapters.length > 0
          ? isEffectivelyEmpty
            ? parsed.chapters
            : [
                ...prev.chapters,
                ...parsed.chapters.map((ch, i) => ({
                  ...ch,
                  number: String(prev.chapters.length + i + 1),
                })),
              ]
          : prev.chapters;

      return {
        ...prev,
        flow: nextFlow,
        chapters: nextChapters,
      };
    }, 'Collage direct sur la feuille');

    const lastBlk = parsed.blocks[parsed.blocks.length - 1];
    setSelectedBlockId(lastBlk.id);
    setSelectedElementIds([]);
    focusFlowBlockElement(lastBlk.id, undefined, true);
    showToast(
      `${parsed.blocks.length} paragraphe${parsed.blocks.length > 1 ? 's' : ''} collé${
        parsed.blocks.length > 1 ? 's' : ''
      } sur la feuille`
    );
  };

  const handleSheetKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!interactive || isDrawingMode || e.target !== sheetRef.current) return;
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      createDirectParagraphOnSheet('');
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      createDirectParagraphOnSheet(e.key);
    }
  };

  const finishElementEdit = () => {
    setEditingElementId(null);
    setEditingZoneTarget(null);
  };

  return (
    <div
      id={`bs-page-${page.pageIndex}`}
      className="relative shrink-0"
      style={{ padding: bleedPx }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDropFile}
    >
      {/* Zone Fond Perdu */}
      {preferences.showBleed && page.bleedMm > 0 && (
        <div
          className="no-print absolute inset-0 border border-dashed border-rose-500/80 pointer-events-none"
          title={`Fond perdu : ${page.bleedMm} mm`}
        />
      )}

      {/* Feuille de page physique */}
      <div
        ref={sheetRef}
        tabIndex={interactive ? -1 : undefined}
        onPointerDown={handleSheetPointerDown}
        onDoubleClick={handleSheetDoubleClick}
        onPaste={handleSheetPaste}
        onKeyDown={handleSheetKeyDown}
        onContextMenu={(e) => {
          if (!interactive) return;
          e.preventDefault();
          e.stopPropagation();
          setActivePageIndex(page.pageIndex);
          const { editableEl, selectionRange } = captureEditableContext(e.target);
          triggerContextMenu({
            x: e.clientX,
            y: e.clientY,
            kind: 'sheet',
            pageIndex: page.pageIndex,
            editableEl,
            selectionRange,
            openerEl: sheetRef.current,
          });
        }}
        data-bs-eq-frame={doc.equationStyle?.frameStyle ?? 'none'}
        style={{
          width: widthPx,
          height: heightPx,
          ...bgPatternCss,
          ['--bs-eq-color' as string]: doc.equationStyle?.color || undefined,
          ['--bs-eq-bg-custom' as string]: doc.equationStyle?.bgColor || undefined,
          ['--bs-eq-border-color' as string]: doc.equationStyle?.borderColor || undefined,
          ['--bs-eq-justify' as string]:
            doc.equationStyle?.align === 'left'
              ? 'flex-start'
              : doc.equationStyle?.align === 'right'
                ? 'flex-end'
                : 'center',
          cursor: isDrawingMode ? 'crosshair' : activeTool === 'text' ? 'text' : 'default',
        }}
        className={`bs-page-sheet relative overflow-hidden bs-page-shadow transition-shadow select-text outline-none ${
          isActivePage && interactive ? 'ring-1 ring-blue-500/45' : 'ring-1 ring-black/5 dark:ring-white/10'
        }`}
      >
        {/* Grille magnétique visuelle */}
        {interactive && preferences.showGrid && (
          <div
            className="no-print absolute inset-0 pointer-events-none opacity-25"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(59,130,246,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.22) 1px, transparent 1px)',
              backgroundSize: `${mmToPx(preferences.gridStepMm, zoom)}px ${mmToPx(preferences.gridStepMm, zoom)}px`,
            }}
          />
        )}

        {/* Repères de marges */}
        {interactive && preferences.showMargins && (
          <div
            className="no-print absolute border border-dashed border-sky-500/45 pointer-events-none"
            style={{
              left: mmToPx(page.leftMarginMm, zoom),
              right: mmToPx(page.rightMarginMm, zoom),
              top: mmToPx(page.topMarginMm, zoom),
              bottom: mmToPx(page.bottomMarginMm, zoom),
            }}
          />
        )}

        {/* Zone de sécurité */}
        {interactive && preferences.showSafetyZone && page.safetyMarginMm > 0 && (
          <div
            className="no-print absolute border border-dotted border-amber-500/75 pointer-events-none"
            style={{
              left: mmToPx(page.safetyMarginMm, zoom),
              right: mmToPx(page.safetyMarginMm, zoom),
              top: mmToPx(page.safetyMarginMm, zoom),
              bottom: mmToPx(page.safetyMarginMm, zoom),
            }}
          />
        )}

        {/* Modèle Design de page vectoriel (haut modifiable + bas numéroté, sans manger les flancs) */}
        {effectivePageDesign && !page.isParityBlank && (
          <PageDesignOverlay
            design={effectivePageDesign}
            widthMm={page.widthMm}
            heightMm={page.heightMm}
            isEven={page.isEven}
            resolvedHeaderText={resolveHeaderFooterText(effectivePageDesign.headerText || '{chapterTitle}', hfVars)}
            pageNumberText={page.displayNumber || String(page.pageNumber)}
            pageBgColor={typeof bgPatternCss.backgroundColor === 'string' ? bgPatternCss.backgroundColor : '#FFFFFF'}
            hideHeader={Boolean(page.meta?.hideHeader)}
            hideFooter={Boolean(page.meta?.hideFooter)}
            interactive={interactive}
            onChangeHeaderText={(nextTemplate) => {
              mutateDoc(
                (prev) => {
                  const hasOverride = Boolean(prev.pageMetas[page.pageIndex]?.pageDesignOverride);
                  if (hasOverride) {
                    const metas = [...prev.pageMetas];
                    const cur = metas[page.pageIndex];
                    if (cur?.pageDesignOverride) {
                      metas[page.pageIndex] = {
                        ...cur,
                        pageDesignOverride: {
                          ...cur.pageDesignOverride,
                          headerText: nextTemplate,
                        },
                      };
                    }
                    return { ...prev, pageMetas: metas };
                  }
                  return {
                    ...prev,
                    sections: prev.sections.map((s) =>
                      s.id === section.id && s.pageDesign
                        ? { ...s, pageDesign: { ...s.pageDesign, headerText: nextTemplate } }
                        : s
                    ),
                  };
                },
                'Modifier texte du haut'
              );
            }}
          />
        )}

        {/* En-tête */}
        {page.showHeader && !effectivePageDesign && (() => {
          const headerSlot =
            page.isEven && section.differentEvenOdd && section.evenHeader ? section.evenHeader : section.header;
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

        {/* Pied de page */}
        {page.showFooter && !effectivePageDesign && (() => {
          const footerSlot =
            page.isEven && section.differentEvenOdd && section.evenFooter ? section.evenFooter : section.footer;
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

        {/* Calques en arrière-plan (behind) */}
        {page.elements
          .filter((e) => e.visible && e.wrapMode === 'behind')
          .map((el) => (
            <CanvasElementNode
              key={el.id}
              el={el}
              zoom={zoom}
              interactive={interactive}
              selected={selectedElementIds.includes(el.id)}
              editing={editingElementId === el.id}
              editingCalloutPart={editingElementId === el.id ? editingCalloutPart : null}
              editingZoneTarget={editingElementId === el.id ? editingZoneTarget : null}
              onSelectElement={() => {
                setActivePageIndex(page.pageIndex);
                toggleElementSelection(el.id, false);
              }}
              onEnterZoneEdit={() => {
                setEditingCalloutPart('zone');
                setEditingZoneTarget(null);
                setEditingElementId(el.id);
              }}
              onStartDrag={(e) => startElementDrag(e, el)}
              onStartResize={(e, h) => startResize(e, el, h)}
              onStartRotate={(e) => startRotate(e, el)}
              onContextMenu={(e) => {
                if (!interactive) return;
                e.preventDefault();
                e.stopPropagation();
                setActivePageIndex(page.pageIndex);
                if (!selectedElementIds.includes(el.id)) {
                  toggleElementSelection(el.id, false);
                }
                const { editableEl, selectionRange } = captureEditableContext(e.target);
                triggerContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  kind: 'element',
                  pageIndex: page.pageIndex,
                  elementId: el.id,
                  editableEl,
                  selectionRange,
                  openerEl: e.currentTarget,
                });
              }}
              onDoubleClick={(ev) => {
                if (el.type === 'text' || el.type === 'shape' || el.type === 'callout' || el.type === 'custom-component') {
                  const { part, zoneTarget } = detectCalloutEditTarget(ev.target);
                  setEditingCalloutPart(part);
                  setEditingZoneTarget(zoneTarget);
                  setEditingElementId(el.id);
                } else if (el.type === 'table') setActiveModal('table-edit');
                else if (el.type === 'chart') setActiveModal('chart-edit');
                else if (el.type === 'equation') setActiveModal('equation');
              }}
              onFinishEdit={() => finishElementEdit()}
              onUpdateElement={(patch, lbl) => updateCanvasElement(el.id, patch, lbl)}
            />
          ))}

        {/* Contenu Fluide Paginé (Word) */}
        {page.isParityBlank ? (
          <div className="no-print absolute inset-0 flex items-center justify-center text-xs text-slate-400 italic pointer-events-none">
            Page blanche d’alignement recto/verso
          </div>
        ) : (
          page.flowSlices.map((slice) => (
            <FlowSliceNode
              key={`${slice.block.id}_c${slice.columnIndex}`}
              slice={slice}
              zoom={zoom}
              interactive={interactive}
              isDrawingMode={isDrawingMode}
              isSelected={selectedBlockId === slice.block.id}
              styleDef={doc.styles[slice.block.styleId] ?? doc.styles.body}
              docEquationStyle={doc.equationStyle}
              themePrimary={theme.palette.primary}
              listMarker={listMarkers[slice.block.id]}
              tocEntries={layout.tocEntries}
              bibliography={doc.bibliography}
              glossary={doc.glossary}
              alphaIndex={alphaIndex}
              onSelect={() => {
                setActivePageIndex(page.pageIndex);
                setSelectedBlockId(slice.block.id);
                setSelectedElementIds([]);
                setEditingElementId(null);
              }}
              onChangeRuns={(nextRuns) => {
                updateBlock(slice.block.id, { runs: nextRuns }, 'Saisie texte');
              }}
              onConvertToEquation={(latex, insertParagraphAfter) => {
                const nextParaId = insertParagraphAfter ? createId('blk') : null;
                mutateDoc((prev) => {
                  const idx = prev.flow.findIndex((b) => b.id === slice.block.id);
                  if (idx === -1) return prev;
                  const nextFlow = [...prev.flow];
                  nextFlow[idx] = {
                    ...nextFlow[idx],
                    type: 'equation',
                    styleId: 'body',
                    runs: [],
                    equation: { latex, displayMode: true },
                  };
                  if (nextParaId) {
                    nextFlow.splice(idx + 1, 0, {
                      id: nextParaId,
                      sectionId: slice.block.sectionId,
                      chapterId: slice.block.chapterId,
                      type: 'paragraph',
                      styleId: 'body',
                      align: slice.block.align,
                      lineHeight: slice.block.lineHeight,
                      runs: [{ text: '' }],
                    });
                  }
                  return { ...prev, flow: nextFlow };
                }, 'Équation automatique');
                if (nextParaId) {
                  setSelectedBlockId(nextParaId);
                  setSelectedElementIds([]);
                  focusFlowBlockElement(nextParaId, 0);
                }
              }}
              onSplitAtCaret={(absOffset) => {
                const { before, after } = splitRunsAtOffset(slice.block.runs, absOffset);
                const newId = createId('blk');
                const isList = slice.block.type === 'list-item';
                const beforePlain = getPlainTextFromRuns(before);

                if (isList && beforePlain.length === 0 && getPlainTextFromRuns(after).length === 0) {
                  updateBlock(slice.block.id, { type: 'paragraph', styleId: 'body', runs: [{ text: '' }] }, 'Fin de liste');
                  focusFlowBlockElement(slice.block.id, 0);
                  return;
                }

                const nextBlock: FlowBlock = {
                  id: newId,
                  sectionId: slice.block.sectionId,
                  chapterId: slice.block.chapterId,
                  type: isList ? 'list-item' : 'paragraph',
                  listType: isList ? slice.block.listType : undefined,
                  customBullet: isList ? slice.block.customBullet : undefined,
                  styleId: slice.block.type === 'heading' ? 'body' : slice.block.styleId,
                  align: slice.block.align,
                  lineHeight: slice.block.lineHeight,
                  runs: after,
                };
                mutateDoc((prev) => {
                  const idx = prev.flow.findIndex((b) => b.id === slice.block.id);
                  if (idx === -1) return prev;
                  const nextFlow = [...prev.flow];
                  nextFlow[idx] = { ...nextFlow[idx], runs: before };
                  nextFlow.splice(idx + 1, 0, nextBlock);
                  return { ...prev, flow: nextFlow };
                }, 'Nouveau paragraphe');
                setSelectedBlockId(newId);
                setSelectedElementIds([]);
                focusFlowBlockElement(newId, 0);
              }}
              onMergeWithPrevious={() => {
                const flow = doc.flow;
                const idx = flow.findIndex((b) => b.id === slice.block.id);
                if (idx <= 0) {
                  if (flow.length > 1 && getPlainTextFromRuns(slice.block.runs).length === 0) {
                    const nextBlk = flow[1];
                    deleteBlock(slice.block.id);
                    if (nextBlk) focusFlowBlockElement(nextBlk.id, 0);
                  }
                  return;
                }
                const prevBlk = flow[idx - 1];
                const isPrevText =
                  prevBlk.type === 'paragraph' || prevBlk.type === 'heading' || prevBlk.type === 'list-item';
                if (!isPrevText) {
                  if (getPlainTextFromRuns(slice.block.runs).length === 0) {
                    deleteBlock(slice.block.id);
                  }
                  return;
                }
                const prevLen = getPlainTextFromRuns(prevBlk.runs).length;
                const mergedRuns = compactRuns([...prevBlk.runs, ...slice.block.runs]);
                mutateDoc((prev) => {
                  const currIdx = prev.flow.findIndex((b) => b.id === slice.block.id);
                  if (currIdx <= 0) return prev;
                  const nextFlow = [...prev.flow];
                  nextFlow[currIdx - 1] = {
                    ...nextFlow[currIdx - 1],
                    runs: mergedRuns.length > 0 ? mergedRuns : [{ text: '' }],
                  };
                  nextFlow.splice(currIdx, 1);
                  return { ...prev, flow: nextFlow };
                }, 'Fusion paragraphe');
                setSelectedBlockId(prevBlk.id);
                setSelectedElementIds([]);
                focusFlowBlockElement(prevBlk.id, prevLen, true);
              }}
              onBackspaceAcrossSliceStart={(charStart) => {
                if (charStart <= 0) return;
                const leftPart = sliceRunsByCharRange(slice.block.runs, 0, charStart - 1);
                const rightPart = sliceRunsByCharRange(
                  slice.block.runs,
                  charStart,
                  getPlainTextFromRuns(slice.block.runs).length
                );
                const merged = compactRuns([...leftPart, ...rightPart]);
                updateBlock(
                  slice.block.id,
                  { runs: merged.length > 0 ? merged : [{ text: '' }] },
                  'Suppression caractère'
                );
              }}
              onMergeWithNext={() => {
                const flow = doc.flow;
                const idx = flow.findIndex((b) => b.id === slice.block.id);
                if (idx === -1 || idx >= flow.length - 1) return;
                const nextBlk = flow[idx + 1];
                const isNextText =
                  nextBlk.type === 'paragraph' || nextBlk.type === 'heading' || nextBlk.type === 'list-item';
                if (!isNextText) return;
                const currLen = getPlainTextFromRuns(slice.block.runs).length;
                const mergedRuns = compactRuns([...slice.block.runs, ...nextBlk.runs]);
                mutateDoc((prev) => {
                  const currIdx = prev.flow.findIndex((b) => b.id === slice.block.id);
                  if (currIdx === -1 || currIdx >= prev.flow.length - 1) return prev;
                  const nextFlow = [...prev.flow];
                  nextFlow[currIdx] = {
                    ...nextFlow[currIdx],
                    runs: mergedRuns.length > 0 ? mergedRuns : [{ text: '' }],
                  };
                  nextFlow.splice(currIdx + 1, 1);
                  return { ...prev, flow: nextFlow };
                }, 'Fusion paragraphe');
                focusFlowBlockElement(slice.block.id, currLen, true);
              }}
              onPasteBlocksAtCaret={(absOffset, pastedBlocks, pastedChapters) => {
                if (pastedBlocks.length === 0) return;
                const { before, after } = splitRunsAtOffset(slice.block.runs, absOffset);
                const beforeHasText = getPlainTextFromRuns(before).length > 0;
                const afterHasText = getPlainTextFromRuns(after).length > 0;
                let focusTargetId = pastedBlocks[pastedBlocks.length - 1].id;

                mutateDoc((prev) => {
                  const idx = prev.flow.findIndex((b) => b.id === slice.block.id);
                  if (idx === -1) return prev;
                  const nextFlow = [...prev.flow];
                  const insertion: FlowBlock[] = pastedBlocks.map((b) => ({
                    ...b,
                    sectionId: slice.block.sectionId,
                    chapterId: b.chapterId ?? slice.block.chapterId,
                  }));

                  if (beforeHasText) {
                    if (insertion[0].type === 'paragraph') {
                      nextFlow[idx] = {
                        ...nextFlow[idx],
                        runs: compactRuns([...before, ...insertion[0].runs]),
                      };
                      insertion.shift();
                    } else {
                      nextFlow[idx] = { ...nextFlow[idx], runs: before };
                    }
                  } else {
                    nextFlow.splice(idx, 1);
                  }

                  if (afterHasText) {
                    const lastIns = insertion[insertion.length - 1];
                    if (lastIns && lastIns.type === 'paragraph') {
                      lastIns.runs = compactRuns([...lastIns.runs, ...after]);
                    } else if (!beforeHasText && insertion.length === 0) {
                      nextFlow.splice(idx, 0, { ...slice.block, runs: after });
                    } else {
                      insertion.push({
                        id: createId('blk'),
                        sectionId: slice.block.sectionId,
                        chapterId: slice.block.chapterId,
                        type: 'paragraph',
                        styleId: 'body',
                        runs: after,
                      });
                    }
                  }

                  if (insertion.length > 0) {
                    const insertPos = beforeHasText ? idx + 1 : idx;
                    nextFlow.splice(insertPos, 0, ...insertion);
                    focusTargetId = insertion[insertion.length - 1].id;
                  } else {
                    focusTargetId = slice.block.id;
                  }

                  const nextChapters: Chapter[] =
                    pastedChapters.length > 0
                      ? [
                          ...prev.chapters,
                          ...pastedChapters.map((ch, i) => ({
                            ...ch,
                            sectionId: slice.block.sectionId,
                            number: String(prev.chapters.length + i + 1),
                          })),
                        ]
                      : prev.chapters;

                  return { ...prev, flow: nextFlow, chapters: nextChapters };
                }, 'Collage de texte');

                setSelectedBlockId(focusTargetId);
                setSelectedElementIds([]);
                focusFlowBlockElement(focusTargetId, undefined, true);
              }}
              onIndentBlock={(deltaMm) => {
                const nextIndent = Math.max(0, Math.min(48, (slice.block.leftIndentMm ?? 0) + deltaMm));
                updateBlock(slice.block.id, { leftIndentMm: nextIndent }, 'Retrait paragraphe');
              }}
              onUpdateCallout={(patch) =>
                updateBlock(
                  slice.block.id,
                  { callout: { ...slice.block.callout!, ...patch } },
                  'Modification encadré'
                )
              }
              onUpdateTable={(nextTable) => updateBlock(slice.block.id, { table: nextTable }, 'Édition tableau')}
              onJumpPage={(idx) => {
                setActivePageIndex(idx);
                document.getElementById(`bs-page-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              onOpenEquation={() => setActiveModal('equation')}
              onOpenTableEdit={() => setActiveModal('table-edit')}
              onContextMenu={(e) => {
                if (!interactive) return;
                e.preventDefault();
                e.stopPropagation();
                setActivePageIndex(page.pageIndex);
                setSelectedBlockId(slice.block.id);
                setSelectedElementIds([]);
                setEditingElementId(null);
                const { editableEl, selectionRange } = captureEditableContext(e.target);
                triggerContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  kind: 'flow',
                  pageIndex: page.pageIndex,
                  blockId: slice.block.id,
                  editableEl,
                  selectionRange,
                  openerEl: e.currentTarget,
                });
              }}
            />
          ))
        )}

        {/* Repères interactifs de sauts de page / colonne / section */}
        {interactive && pageBreakBlocks.length > 0 && (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ top: mmToPx(2, zoom), right: mmToPx(page.rightMarginMm, zoom) }}
            className="no-print absolute z-30 flex flex-wrap gap-1 justify-end"
          >
            {pageBreakBlocks.map((brk) => {
              const label =
                brk.type === 'column-break'
                  ? 'Saut colonne'
                  : brk.type === 'section-break'
                  ? 'Saut section'
                  : 'Saut page';
              return (
                <div
                  key={brk.id}
                  onClick={() => {
                    setActivePageIndex(page.pageIndex);
                    setSelectedBlockId(brk.id);
                    setSelectedElementIds([]);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setActivePageIndex(page.pageIndex);
                    setSelectedBlockId(brk.id);
                    setSelectedElementIds([]);
                    triggerContextMenu({
                      x: e.clientX,
                      y: e.clientY,
                      kind: 'flow',
                      pageIndex: page.pageIndex,
                      blockId: brk.id,
                      openerEl: e.currentTarget,
                    });
                  }}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold border cursor-pointer ${
                    selectedBlockId === brk.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-100/95 text-slate-600 border-slate-300 hover:border-blue-400'
                  }`}
                >
                  <span>{label}</span>
                  <button
                    type="button"
                    title="Supprimer ce saut"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      deleteBlock(brk.id);
                    }}
                    className="hover:text-rose-500 font-bold leading-none"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Notes de bas de page (pied ou marge extérieure) */}
        {pageFootnotes.length > 0 && (
          doc.footnotePlacement === 'margin' ? (
            <div
              data-testid="bs-footnotes-margin"
              style={{
                ...(page.isEven && section.mirrorMargins
                  ? { left: mmToPx(2, zoom), width: mmToPx(Math.max(15, page.leftMarginMm - 3), zoom) }
                  : { right: mmToPx(2, zoom), width: mmToPx(Math.max(15, page.rightMarginMm - 3), zoom) }),
                bottom: mmToPx(page.bottomMarginMm + (effectivePageDesign ? 13 : 8), zoom),
                fontSize: `${7.2 * zoom}pt`,
              }}
              className="absolute border-l-2 border-slate-300 pl-1.5 text-slate-600 space-y-1 leading-snug bg-white/85"
            >
              {pageFootnotes.map((fn) => (
                <div key={fn.id}>
                  <sup>{fn.number}</sup> {fn.text}
                </div>
              ))}
            </div>
          ) : (
            <div
              data-testid="bs-footnotes-bottom"
              style={{
                left: mmToPx(page.leftMarginMm, zoom),
                right: mmToPx(page.rightMarginMm, zoom),
                bottom: mmToPx(page.bottomMarginMm + (effectivePageDesign ? 13 : 7), zoom),
                fontSize: `${8.5 * zoom}pt`,
              }}
              className="absolute border-t border-slate-300 pt-1 text-slate-600 space-y-0.5 bg-white/85"
            >
              {pageFootnotes.map((fn) => (
                <div key={fn.id}>
                  <sup>{fn.number}</sup> {fn.text}
                </div>
              ))}
            </div>
          )
        )}

        {/* Calques libres (PowerPoint / InDesign) */}
        {page.elements
          .filter((e) => e.visible && e.wrapMode !== 'behind')
          .map((el) => (
            <CanvasElementNode
              key={el.id}
              el={el}
              zoom={zoom}
              interactive={interactive}
              selected={selectedElementIds.includes(el.id)}
              editing={editingElementId === el.id}
              editingCalloutPart={editingElementId === el.id ? editingCalloutPart : null}
              editingZoneTarget={editingElementId === el.id ? editingZoneTarget : null}
              onSelectElement={() => {
                setActivePageIndex(page.pageIndex);
                toggleElementSelection(el.id, false);
              }}
              onEnterZoneEdit={() => {
                setEditingCalloutPart('zone');
                setEditingZoneTarget(null);
                setEditingElementId(el.id);
              }}
              onStartDrag={(e) => startElementDrag(e, el)}
              onStartResize={(e, h) => startResize(e, el, h)}
              onStartRotate={(e) => startRotate(e, el)}
              onContextMenu={(e) => {
                if (!interactive) return;
                e.preventDefault();
                e.stopPropagation();
                setActivePageIndex(page.pageIndex);
                if (!selectedElementIds.includes(el.id)) {
                  toggleElementSelection(el.id, false);
                }
                const { editableEl, selectionRange } = captureEditableContext(e.target);
                triggerContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  kind: 'element',
                  pageIndex: page.pageIndex,
                  elementId: el.id,
                  editableEl,
                  selectionRange,
                  openerEl: e.currentTarget,
                });
              }}
              onDoubleClick={(ev) => {
                if (el.type === 'text' || el.type === 'shape' || el.type === 'callout' || el.type === 'custom-component') {
                  const { part, zoneTarget } = detectCalloutEditTarget(ev.target);
                  setEditingCalloutPart(part);
                  setEditingZoneTarget(zoneTarget);
                  setEditingElementId(el.id);
                } else if (el.type === 'table') setActiveModal('table-edit');
                else if (el.type === 'chart') setActiveModal('chart-edit');
                else if (el.type === 'equation') setActiveModal('equation');
              }}
              onFinishEdit={() => finishElementEdit()}
              onUpdateElement={(patch, lbl) => updateCanvasElement(el.id, patch, lbl)}
            />
          ))}

        {/* Aperçu du tracé en cours */}
        {drawingPoints && drawingPoints.length >= 2 && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none z-50">
            <polyline
              fill="none"
              stroke={drawColor}
              strokeWidth={drawWidthPt * 0.45}
              strokeOpacity={activeTool === 'highlighter' ? 0.45 : 1}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={drawingPoints.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
            />
          </svg>
        )}

        {/* Guides utilisateur persistants et déplaçables */}
        {interactive && preferences.showRulers && (preferences.guides?.xMm ?? []).map((gx, i) => (
          <div
            key={`ux-${i}`}
            data-testid={`bs-guide-x-${i}`}
            style={{ left: mmToPx(gx, zoom) }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              triggerContextMenu({
                x: e.clientX,
                y: e.clientY,
                kind: 'ruler',
                pageIndex: page.pageIndex,
                rulerAxis: 'x',
                rulerMm: gx,
                guideIndex: i,
                openerEl: e.currentTarget,
              });
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              const startX = e.clientX;
              const orig = gx;
              const onMove = (ev: PointerEvent) => {
                const nextVal = Math.max(0, Math.min(page.widthMm, Number((orig + pxToMm(ev.clientX - startX, zoom)).toFixed(1))));
                const cur = preferences.guides ?? { xMm: [], yMm: [] };
                updatePreferences({
                  guides: { ...cur, xMm: cur.xMm.map((v, idx) => (idx === i ? nextVal : v)) },
                });
              };
              const onUp = () => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
              };
              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', onUp);
            }}
            title={`Repère vertical (${gx} mm) — glisser ou clic droit pour options`}
            className="no-print group bs-guide-wrap absolute top-0 bottom-0 w-1.5 -ml-[3px] cursor-ew-resize z-40 flex flex-col items-center"
          >
            <div className="w-px h-full bg-cyan-500/80 bs-guide-line" />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const cur = preferences.guides ?? { xMm: [], yMm: [] };
                updatePreferences({ guides: { ...cur, xMm: cur.xMm.filter((_, idx) => idx !== i) } });
              }}
              aria-label={`Supprimer repère vertical ${gx} mm`}
              className="opacity-0 group-hover:opacity-100 absolute top-1 px-1 rounded bg-cyan-600 text-white text-[8px] font-bold leading-tight shadow"
            >
              ×
            </button>
          </div>
        ))}

        {interactive && preferences.showRulers && (preferences.guides?.yMm ?? []).map((gy, i) => (
          <div
            key={`uy-${i}`}
            data-testid={`bs-guide-y-${i}`}
            style={{ top: mmToPx(gy, zoom) }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              triggerContextMenu({
                x: e.clientX,
                y: e.clientY,
                kind: 'ruler',
                pageIndex: page.pageIndex,
                rulerAxis: 'y',
                rulerMm: gy,
                guideIndex: i,
                openerEl: e.currentTarget,
              });
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              const startY = e.clientY;
              const orig = gy;
              const onMove = (ev: PointerEvent) => {
                const nextVal = Math.max(0, Math.min(page.heightMm, Number((orig + pxToMm(ev.clientY - startY, zoom)).toFixed(1))));
                const cur = preferences.guides ?? { xMm: [], yMm: [] };
                updatePreferences({
                  guides: { ...cur, yMm: cur.yMm.map((v, idx) => (idx === i ? nextVal : v)) },
                });
              };
              const onUp = () => {
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
              };
              window.addEventListener('pointermove', onMove);
              window.addEventListener('pointerup', onUp);
            }}
            title={`Repère horizontal (${gy} mm) — glisser ou clic droit pour options`}
            className="no-print group bs-guide-wrap absolute left-0 right-0 h-1.5 -mt-[3px] cursor-ns-resize z-40 flex items-center"
          >
            <div className="h-px w-full bg-cyan-500/80 bs-guide-line" />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const cur = preferences.guides ?? { xMm: [], yMm: [] };
                updatePreferences({ guides: { ...cur, yMm: cur.yMm.filter((_, idx) => idx !== i) } });
              }}
              aria-label={`Supprimer repère horizontal ${gy} mm`}
              className="opacity-0 group-hover:opacity-100 absolute left-1 px-1 rounded bg-cyan-600 text-white text-[8px] font-bold leading-tight shadow"
            >
              ×
            </button>
          </div>
        ))}

        {/* Guides d'alignement dynamiques */}
        {snapGuides.map((g, i) =>
          g.axis === 'x' ? (
            <div
              key={i}
              style={{ left: mmToPx(g.posMm, zoom) }}
              className="no-print absolute top-0 bottom-0 w-px bg-fuchsia-500 z-50 pointer-events-none"
            />
          ) : (
            <div
              key={i}
              style={{ top: mmToPx(g.posMm, zoom) }}
              className="no-print absolute left-0 right-0 h-px bg-fuchsia-500 z-50 pointer-events-none"
            />
          )
        )}

        {/* HUD distances & coordonnées pendant le glisser-déposer */}
        {dragHud && (
          <div
            data-testid="bs-drag-hud"
            className="no-print absolute top-2 left-2 z-50 px-2 py-1 rounded-md bg-slate-900/90 text-white text-[9.5px] font-mono pointer-events-none shadow-md tabular-nums"
          >
            X {dragHud.xMm} · Y {dragHud.yMm} mm | Marge G:{dragHud.leftGapMm} D:{dragHud.rightGapMm} H:{dragHud.topGapMm}
          </div>
        )}

        {/* Superposition visuelle Prépresse (Preflight Overlay) */}
        {pagePreflightIssues.length > 0 && (
          <>
            <button
              type="button"
              data-testid={`bs-preflight-badge-${page.pageIndex}`}
              onClick={(e) => {
                e.stopPropagation();
                setActiveModal('preflight');
              }}
              title={pagePreflightIssues.map((i) => i.title).join(' · ')}
              className="no-print absolute top-1.5 left-1.5 z-50 px-2 py-0.5 rounded-md bg-amber-500 text-white text-[9.5px] font-bold shadow cursor-pointer hover:bg-amber-600"
            >
              {pagePreflightIssues.length} alerte{pagePreflightIssues.length > 1 ? 's' : ''} prépresse
            </button>
            {pagePreflightIssues
              .filter((issue) => issue.targetType === 'element' && issue.targetId)
              .map((issue) => {
                const targetEl = page.elements.find((el) => el.id === issue.targetId);
                if (!targetEl) return null;
                return (
                  <div
                    key={issue.id}
                    style={{
                      left: mmToPx(targetEl.xMm, zoom),
                      top: mmToPx(targetEl.yMm, zoom),
                      width: mmToPx(targetEl.widthMm, zoom),
                      height: mmToPx(targetEl.heightMm, zoom),
                    }}
                    title={`${issue.title} : ${issue.description}`}
                    className={`no-print absolute z-45 pointer-events-none border-2 border-dashed ${
                      issue.severity === 'error' ? 'border-rose-500 bg-rose-500/10' : 'border-amber-500 bg-amber-500/10'
                    }`}
                  />
                );
              })}
          </>
        )}
      </div>
    </div>
  );
};

const FlowSliceNode: React.FC<{
  slice: PlacedBlockSlice;
  zoom: number;
  interactive: boolean;
  isDrawingMode: boolean;
  isSelected: boolean;
  styleDef: StyleDefinition;
  docEquationStyle?: EquationStyleConfig;
  themePrimary: string;
  listMarker?: string;
  tocEntries: ReturnType<typeof useBookStudio>['layout']['tocEntries'];
  bibliography: ReturnType<typeof useBookStudio>['doc']['bibliography'];
  glossary: ReturnType<typeof useBookStudio>['doc']['glossary'];
  alphaIndex: { term: string; pages: number[] }[];
  onSelect: () => void;
  onChangeRuns: (runs: TextRun[]) => void;
  onConvertToEquation?: (latex: string, insertParagraphAfter?: boolean) => void;
  onSplitAtCaret: (absOffset: number) => void;
  onMergeWithPrevious: () => void;
  onBackspaceAcrossSliceStart: (charStart: number) => void;
  onMergeWithNext: () => void;
  onPasteBlocksAtCaret: (absOffset: number, blocks: FlowBlock[], chapters: Chapter[]) => void;
  onIndentBlock: (deltaMm: number) => void;
  onUpdateCallout: (patch: Partial<NonNullable<FlowBlock['callout']>>) => void;
  onUpdateTable: (table: NonNullable<FlowBlock['table']>) => void;
  onJumpPage: (idx: number) => void;
  onOpenEquation: () => void;
  onOpenTableEdit: () => void;
  onContextMenu?: (e: React.MouseEvent<HTMLDivElement>) => void;
}> = ({
  slice,
  zoom,
  interactive,
  isDrawingMode,
  isSelected,
  styleDef,
  docEquationStyle,
  themePrimary,
  listMarker,
  tocEntries,
  bibliography,
  glossary,
  alphaIndex,
  onSelect,
  onChangeRuns,
  onConvertToEquation,
  onSplitAtCaret,
  onMergeWithPrevious,
  onBackspaceAcrossSliceStart,
  onMergeWithNext,
  onPasteBlocksAtCaret,
  onIndentBlock,
  onUpdateCallout,
  onUpdateTable,
  onJumpPage,
  onOpenEquation,
  onOpenTableEdit,
  onContextMenu,
}) => {
  const { block } = slice;
  const firstRun = block.runs[0];
  const fontSizePt = (firstRun?.fontSizePt ?? styleDef.fontSizePt ?? 11) * zoom;
  const fontFamily = firstRun?.fontFamily ?? styleDef.fontFamily;
  const color = firstRun?.color ?? styleDef.color;
  const align = block.align ?? styleDef.align ?? 'left';
  const lineHeight = block.lineHeight ?? styleDef.lineHeight ?? 1.45;
  const indentLeftPx = mmToPx((block.leftIndentMm ?? 0) + (block.type === 'list-item' ? 6 : 0), zoom);
  const fullText = getPlainTextFromRuns(block.runs);

  const editableRef = useRef<HTMLDivElement | null>(null);
  const suppressNextDomSyncRef = useRef(false);
  const pendingCaretRef = useRef<number | null>(null);
  const [mathEditTarget, setMathEditTarget] = useState<InlineMathEditTarget | null>(null);

  const isTextProseBlock = block.type === 'paragraph' || block.type === 'heading' || block.type === 'list-item';
  const isSplitSlice = !slice.isFirstSlice || !slice.isLastSlice;
  const firstSliceLine = slice.lines?.[0];
  const lastSliceLine = slice.lines?.[slice.lines.length - 1];
  const sliceStart = slice.isFirstSlice ? 0 : (firstSliceLine?.charStart ?? 0);
  const sliceEnd = slice.isLastSlice ? fullText.length : (lastSliceLine?.charEnd ?? fullText.length);
  const renderedRuns = isTextProseBlock
    ? slice.isFirstSlice && slice.isLastSlice
      ? block.runs
      : firstSliceLine && lastSliceLine
      ? sliceRunsByCharRange(block.runs, firstSliceLine.charStart, lastSliceLine.charEnd)
      : block.runs
    : block.runs;
  const expectedHtml = useMemo(
    () => (isTextProseBlock ? runsToEditableHtml(renderedRuns, zoom) : ''),
    [isTextProseBlock, renderedRuns, zoom]
  );

  useLayoutEffect(() => {
    const el = editableRef.current;
    if (!el || !interactive || !isTextProseBlock) return;
    const isFocused = document.activeElement === el;

    if (suppressNextDomSyncRef.current && isFocused && pendingCaretRef.current === null) {
      suppressNextDomSyncRef.current = false;
      if (getPlainTextFromRuns(domToTextRuns(el, zoom)) === getPlainTextFromRuns(renderedRuns)) {
        return;
      }
    }
    suppressNextDomSyncRef.current = false;

    if (el.innerHTML !== expectedHtml) {
      const savedCaret = pendingCaretRef.current ?? (isFocused ? getCaretCharOffset(el) : null);
      el.innerHTML = expectedHtml;
      if (isFocused && savedCaret !== null) {
        setCaretCharOffset(el, savedCaret);
      }
      pendingCaretRef.current = null;
    } else if (isFocused && pendingCaretRef.current !== null) {
      setCaretCharOffset(el, pendingCaretRef.current);
      pendingCaretRef.current = null;
    }
  }, [expectedHtml, interactive, isTextProseBlock, renderedRuns]);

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
    borderLeft: styleDef.borderLeftColor ? `${3 * zoom}px solid ${styleDef.borderLeftColor}` : undefined,
  };

  if (block.type === 'callout' && block.callout) {
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect();
        }}
        onContextMenu={onContextMenu}
        style={{
          left: mmToPx(slice.xMm, zoom),
          top: mmToPx(slice.yMm, zoom),
          width: mmToPx(slice.widthMm, zoom),
          minHeight: mmToPx(slice.heightMm, zoom),
        }}
        className={`absolute ${isSelected && interactive ? 'ring-2 ring-blue-500 rounded-md z-30' : ''}`}
      >
        {block.callout.customComponentData ? (
          <div style={{ height: mmToPx(Math.max(32, slice.heightMm), zoom) }}>
            <CustomCompositionRenderer
              data={block.callout.customComponentData}
              zoom={zoom}
              editable={interactive && isSelected && !isDrawingMode}
              onUpdateData={(nextData) => onUpdateCallout({ customComponentData: nextData })}
            />
          </div>
        ) : (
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
            componentId={block.callout.componentId}
            layoutVariant={block.callout.layoutVariant}
            zones={block.callout.zones}
            columnsCount={block.callout.columns}
            styleOverrides={block.callout.styleOverrides}
            footerNote={block.callout.footerNote}
            referenceText={block.callout.referenceText}
            editable={interactive && !isDrawingMode}
            showZoneControls={interactive && isSelected && !isDrawingMode}
            onFocusEdit={onSelect}
            onTitleChange={(title) => onUpdateCallout({ title })}
            onRunsChange={(nextRuns) => onChangeRuns(nextRuns)}
            onZonesChange={(nextZones) => onUpdateCallout({ zones: nextZones })}
          />
        )}
      </div>
    );
  }

  if (block.type === 'table' && block.table) {
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect();
        }}
        onContextMenu={onContextMenu}
        onDoubleClick={() => interactive && onOpenTableEdit()}
        style={{
          left: mmToPx(slice.xMm, zoom),
          top: mmToPx(slice.yMm, zoom),
          width: mmToPx(slice.widthMm, zoom),
        }}
        className={`absolute ${isSelected && interactive ? 'ring-2 ring-blue-500 z-30' : ''}`}
      >
        <TableRenderer
          table={block.table}
          editable={interactive && isSelected}
          zoom={zoom}
          onCellChange={(r, c, val) => {
            const nextRows = block.table!.rows.map((row, rIdx) =>
              rIdx === r ? row.map((cell, cIdx) => (cIdx === c ? { ...cell, runs: [{ text: val, bold: cell.bold }] } : cell)) : row
            );
            onUpdateTable({ ...block.table!, rows: nextRows });
          }}
        />
      </div>
    );
  }

  if (block.type === 'equation' && block.equation) {
    const eq = block.equation;
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect();
        }}
        onContextMenu={onContextMenu}
        onDoubleClick={() => interactive && onOpenEquation()}
        style={{
          left: mmToPx(slice.xMm, zoom),
          top: mmToPx(slice.yMm, zoom),
          width: mmToPx(slice.widthMm, zoom),
          minHeight: mmToPx(slice.heightMm, zoom),
        }}
        className={`absolute cursor-pointer transition-shadow ${isSelected && interactive ? 'ring-2 ring-blue-500 rounded z-30' : ''}`}
      >
        <EquationRenderer
          latex={eq.latex}
          numberLabel={eq.numberLabel}
          fontSizePt={(eq.fontSizePt ?? docEquationStyle?.fontSizePt ?? 11) * zoom}
          color={eq.color ?? docEquationStyle?.color ?? '#0F172A'}
          bgColor={eq.bgColor ?? docEquationStyle?.bgColor}
          borderColor={eq.borderColor ?? docEquationStyle?.borderColor}
          borderRadiusPx={eq.borderRadiusPx}
          frameStyle={eq.frameStyle ?? docEquationStyle?.frameStyle ?? 'none'}
          align={eq.align ?? docEquationStyle?.align ?? 'center'}
        />
      </div>
    );
  }

  if (block.type === 'image-inline' && block.image) {
    const wPx = mmToPx(slice.widthMm * (block.image.widthPct / 100), zoom);
    const inlineFrameCls =
      block.image.frame === 'circle'
        ? 'rounded-full object-cover aspect-square'
        : block.image.frame === 'oval'
        ? 'rounded-[50%] object-cover'
        : block.image.frame === 'rounded'
        ? 'rounded-lg object-contain'
        : block.image.frame === 'polaroid'
        ? 'p-2 pb-5 bg-white shadow-md border border-slate-200 object-contain'
        : block.image.frame === 'double'
        ? 'p-1 border-2 border-double border-slate-700 object-contain'
        : block.image.frame === 'shadow'
        ? 'rounded shadow-xl object-contain'
        : 'rounded object-contain';
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect();
        }}
        onContextMenu={onContextMenu}
        style={{
          left: mmToPx(slice.xMm, zoom),
          top: mmToPx(slice.yMm, zoom),
          width: mmToPx(slice.widthMm, zoom),
        }}
        className={`absolute flex flex-col items-center ${isSelected && interactive ? 'ring-2 ring-blue-500 rounded z-30' : ''}`}
      >
        <img
          src={block.image.src}
          alt={block.image.alt}
          style={{
            width: wPx,
            maxHeight: mmToPx(Math.max(30, slice.heightMm - (block.image.caption ? 7 : 0)), zoom),
          }}
          className={inlineFrameCls}
        />
        {block.image.caption && (
          <div style={{ fontSize: `${9 * zoom}pt` }} className="italic text-slate-500 mt-1">
            {block.image.caption}
          </div>
        )}
      </div>
    );
  }

  if (block.type === 'toc') {
    const maxLevel = block.tocConfig?.maxLevel ?? 3;
    const entries = tocEntries.filter((e) => e.level <= maxLevel);
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect();
        }}
        onContextMenu={onContextMenu}
        style={{
          left: mmToPx(slice.xMm, zoom),
          top: mmToPx(slice.yMm, zoom),
          width: mmToPx(slice.widthMm, zoom),
          fontSize: `${10 * zoom}pt`,
        }}
        className={`absolute text-slate-800 ${isSelected && interactive ? 'ring-2 ring-blue-500 rounded p-1 z-30' : ''}`}
      >
        <h2 style={{ color: themePrimary, fontSize: `${15 * zoom}pt` }} className="font-bold mb-2">
          {block.tocConfig?.title || 'Sommaire'}
        </h2>
        <div className="space-y-1">
          {entries.map((entry) => (
            <button
              key={entry.blockId}
              type="button"
              onClick={() => onJumpPage(entry.pageIndex)}
              style={{ paddingLeft: `${(entry.level - 1) * 14 * zoom}px` }}
              className="w-full flex items-baseline gap-1.5 text-left hover:text-blue-600 transition"
            >
              <span className={entry.level === 1 ? 'font-bold' : ''}>{entry.title}</span>
              {block.tocConfig?.leaderDots !== false && (
                <span className="flex-1 border-b border-dotted border-slate-300 mx-1" />
              )}
              {block.tocConfig?.showPageNumbers !== false && (
                <span className="font-semibold text-blue-700">{entry.displayPageNumber}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (block.type === 'bibliography') {
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect();
        }}
        onContextMenu={onContextMenu}
        style={{ left: mmToPx(slice.xMm, zoom), top: mmToPx(slice.yMm, zoom), width: mmToPx(slice.widthMm, zoom), fontSize: `${10 * zoom}pt` }}
        className={`absolute text-slate-800 space-y-1 ${isSelected && interactive ? 'ring-2 ring-blue-500 rounded p-1 z-30' : ''}`}
      >
        <h3 className="font-bold text-slate-900">Références bibliographiques</h3>
        {bibliography.length === 0 ? (
          <p className="text-slate-400 italic">Aucune référence ajoutée (onglet Références).</p>
        ) : (
          bibliography.map((b) => (
            <div key={b.id}>
              [{b.key}] {b.author} ({b.year}). <em>{b.title}</em>.
            </div>
          ))
        )}
      </div>
    );
  }

  if (block.type === 'glossary') {
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect();
        }}
        onContextMenu={onContextMenu}
        style={{ left: mmToPx(slice.xMm, zoom), top: mmToPx(slice.yMm, zoom), width: mmToPx(slice.widthMm, zoom), fontSize: `${10 * zoom}pt` }}
        className={`absolute text-slate-800 space-y-1 ${isSelected && interactive ? 'ring-2 ring-blue-500 rounded p-1 z-30' : ''}`}
      >
        <h3 className="font-bold text-slate-900">Glossaire</h3>
        {glossary.length === 0 ? (
          <p className="text-slate-400 italic">Aucun terme défini.</p>
        ) : (
          glossary.map((g) => (
            <div key={g.id}>
              <strong>{g.term} :</strong> {g.definition}
            </div>
          ))
        )}
      </div>
    );
  }

  if (block.type === 'index') {
    return (
      <div
        data-flow-slice-col={slice.columnIndex}
        data-base-top-px={mmToPx(slice.yMm, zoom)}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect();
        }}
        onContextMenu={onContextMenu}
        style={{ left: mmToPx(slice.xMm, zoom), top: mmToPx(slice.yMm, zoom), width: mmToPx(slice.widthMm, zoom), fontSize: `${9.5 * zoom}pt` }}
        className={`absolute text-slate-800 space-y-0.5 ${isSelected && interactive ? 'ring-2 ring-blue-500 rounded p-1 z-30' : ''}`}
      >
        <h3 className="font-bold text-slate-900 mb-1">Index alphabétique</h3>
        {alphaIndex.length === 0 ? (
          <p className="text-slate-400 italic">Aucun terme indexé automatiquement.</p>
        ) : (
          alphaIndex.map((item) => (
            <div key={item.term} className="flex justify-between">
              <span>{item.term}</span>
              <span className="text-slate-500">{item.pages.join(', ')}</span>
            </div>
          ))
        )}
      </div>
    );
  }

  // Paragraphe / Titre / Liste : saisie directe sur la feuille (sans zone de texte ni encadré)
  const slicePlainLen = getPlainTextFromRuns(renderedRuns).length;

  const handleEditableInput = () => {
    const el = editableRef.current;
    if (!el || !interactive) return;
    const editedRuns = domToTextRuns(el, zoom);
    const editedPlain = getPlainTextFromRuns(editedRuns);
    if (shouldAutoConvertMathInDom(el, editedPlain)) {
      pendingCaretRef.current = getCaretCharOffset(el);
      suppressNextDomSyncRef.current = false;
    } else {
      suppressNextDomSyncRef.current = true;
    }
    if (!isSplitSlice) {
      onChangeRuns(editedRuns);
      return;
    }
    const prefix = sliceStart > 0 ? sliceRunsByCharRange(block.runs, 0, sliceStart) : [];
    const suffix = sliceEnd < fullText.length ? sliceRunsByCharRange(block.runs, sliceEnd, fullText.length) : [];
    const merged = compactRuns([...prefix, ...editedRuns, ...suffix]);
    onChangeRuns(merged.length > 0 ? merged : [{ text: '' }]);
  };

  const handleEditableKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const el = editableRef.current;
    if (!el) return;

    if (e.key === 'Tab') {
      e.preventDefault();
      onIndentBlock(e.shiftKey ? -6 : 6);
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const caretInSlice = getCaretCharOffset(el) ?? slicePlainLen;
      if (!isSplitSlice && block.type === 'paragraph' && caretInSlice >= slicePlainLen && onConvertToEquation) {
        const eq = parseStandaloneEquationLine(getPlainTextFromRuns(block.runs).trim());
        if (eq) {
          onConvertToEquation(eq.latex, true);
          return;
        }
      }
      onSplitAtCaret(sliceStart + caretInSlice);
      return;
    }

    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      const caretInSlice = getCaretCharOffset(el) ?? slicePlainLen;
      const absOffset = sliceStart + caretInSlice;
      const { before, after } = splitRunsAtOffset(block.runs, absOffset);
      const nextRuns = compactRuns([...before, { text: '\n' }, ...after]);
      pendingCaretRef.current = caretInSlice + 1;
      onChangeRuns(nextRuns.length > 0 ? nextRuns : [{ text: '\n' }]);
      return;
    }

    if (e.key === 'ArrowUp' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const sel = window.getSelection();
      const isCollapsed = !sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed;
      const rawCaret = getCaretCharOffset(el);
      if (isCollapsed && rawCaret === 0 && slice.isFirstSlice) {
        const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-flow-block-id]'));
        const idx = nodes.indexOf(el);
        if (idx > 0) {
          e.preventDefault();
          const prevEl = nodes[idx - 1];
          prevEl.focus();
          setCaretCharOffset(prevEl, (prevEl.textContent ?? '').length);
        }
        return;
      }
    }

    if (e.key === 'ArrowDown' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const sel = window.getSelection();
      const isCollapsed = !sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed;
      const rawCaret = getCaretCharOffset(el);
      if (isCollapsed && rawCaret !== null && rawCaret >= slicePlainLen && slice.isLastSlice) {
        const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-flow-block-id]'));
        const idx = nodes.indexOf(el);
        if (idx >= 0 && idx < nodes.length - 1) {
          e.preventDefault();
          const nextEl = nodes[idx + 1];
          nextEl.focus();
          setCaretCharOffset(nextEl, 0);
        }
        return;
      }
    }

    if (e.key === 'Backspace') {
      const sel = window.getSelection();
      const isCollapsed = !sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed;
      const rawCaret = getCaretCharOffset(el);
      const effectiveCaret = rawCaret ?? (slicePlainLen === 0 ? 0 : null);
      if (isCollapsed && effectiveCaret === 0) {
        e.preventDefault();
        if (slice.isFirstSlice) {
          onMergeWithPrevious();
        } else if (sliceStart > 0) {
          onBackspaceAcrossSliceStart(sliceStart);
        }
        return;
      }
    }

    if (e.key === 'Delete') {
      const sel = window.getSelection();
      const isCollapsed = !sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed;
      const rawCaret = getCaretCharOffset(el);
      if (isCollapsed && rawCaret !== null && rawCaret >= slicePlainLen && slice.isLastSlice) {
        e.preventDefault();
        onMergeWithNext();
      }
    }
  };

  const handleEditablePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const el = editableRef.current;
    if (!el) return;
    const html = e.clipboardData?.getData('text/html') ?? '';
    const plain = e.clipboardData?.getData('text/plain') ?? '';
    if (!html.trim() && !plain.trim()) return;
    e.preventDefault();
    e.stopPropagation();

    const cleanHtml = html.trim() ? sanitizePastedHtml(html) : '';
    const parsed = parseRichContentToNovelBlocks(cleanHtml, plain, {
      sectionId: block.sectionId,
      detectChapters: true,
      chapterColor: themePrimary,
    });
    if (parsed.blocks.length === 0) return;

    const selRange = getSelectionCharRange(el);
    const selStart = selRange?.start ?? slicePlainLen;
    const selEnd = selRange?.end ?? selStart;
    const absStart = sliceStart + selStart;
    const absEnd = sliceStart + selEnd;

    if (parsed.blocks.length === 1 && parsed.blocks[0].type === 'paragraph') {
      const pastedRuns = parsed.blocks[0].runs;
      const insertedLen = getPlainTextFromRuns(pastedRuns).length;
      if (fullText.length === 0) {
        pendingCaretRef.current = insertedLen;
        onChangeRuns(pastedRuns);
      } else {
        const before = absStart > 0 ? sliceRunsByCharRange(block.runs, 0, absStart) : [];
        const after = absEnd < fullText.length ? sliceRunsByCharRange(block.runs, absEnd, fullText.length) : [];
        const merged = compactRuns([...before, ...pastedRuns, ...after]);
        pendingCaretRef.current = selStart + insertedLen;
        onChangeRuns(merged.length > 0 ? merged : [{ text: '' }]);
      }
      return;
    }

    onPasteBlocksAtCaret(absStart, parsed.blocks, parsed.chapters);
  };

  return (
    <div
      data-flow-slice-col={slice.columnIndex}
      data-base-top-px={mmToPx(slice.yMm, zoom)}
      onClick={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        onSelect();
      }}
      onContextMenu={onContextMenu}
      style={boxStyle}
      className={`absolute ${styleDef.borderLeftColor ? 'pl-2.5' : ''}`}
    >
      {slice.isFirstSlice && block.type === 'list-item' && (
        <span style={{ left: mmToPx(1.5, zoom) }} className="absolute font-bold select-none pointer-events-none">
          {listMarker || (block.listType === 'decimal' ? '1.' : block.customBullet || '•')}
        </span>
      )}

      {interactive ? (
        <>
          <div
            ref={editableRef}
            data-flow-block-id={block.id}
            contentEditable={!isDrawingMode}
            suppressContentEditableWarning
            onFocus={() => onSelect()}
            onBlur={(e) => {
              suppressNextDomSyncRef.current = false;
              const related = e.relatedTarget as HTMLElement | null;
              if (related?.closest('[data-bs-math-popover="true"]')) return;
              const el = editableRef.current;
              if (!isSplitSlice && block.type === 'paragraph' && onConvertToEquation) {
                const eq = parseStandaloneEquationLine(getPlainTextFromRuns(block.runs).trim());
                if (eq) {
                  onConvertToEquation(eq.latex, false);
                  return;
                }
              }
              if (el && el.innerHTML !== expectedHtml) {
                el.innerHTML = expectedHtml;
              }
            }}
            onClick={(e) => {
              const mathEl = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-bs-math]');
              const root = editableRef.current;
              if (!mathEl || !root || !root.contains(mathEl)) return;
              e.stopPropagation();
              const atoms = Array.from(root.querySelectorAll<HTMLElement>('[data-bs-math]'));
              const atomIndex = atoms.indexOf(mathEl);
              if (atomIndex < 0) return;
              const rect = mathEl.getBoundingClientRect();
              setMathEditTarget({
                raw: mathEl.getAttribute('data-bs-math') ?? '',
                atomIndex,
                rect: { top: rect.top, left: rect.left, bottom: rect.bottom },
              });
            }}
            onInput={handleEditableInput}
            onKeyDown={handleEditableKeyDown}
            onPaste={handleEditablePaste}
            style={{
              whiteSpace: 'pre-wrap',
              overflowWrap: 'break-word',
              textIndent:
                slice.isFirstSlice ? `${mmToPx(block.firstLineIndentMm ?? styleDef.firstLineIndentMm ?? 0, zoom)}px` : undefined,
              fontWeight: styleDef.bold ? 700 : undefined,
              fontStyle: styleDef.italic ? 'italic' : undefined,
              minHeight: mmToPx(slice.heightMm, zoom),
            }}
            className="w-full outline-none cursor-text"
          />
          <InlineMathPopover
            target={mathEditTarget}
            onClose={() => setMathEditTarget(null)}
            onApply={(nextRaw) => {
              if (!mathEditTarget) return;
              const nextSliceRuns = replaceNthMathAtomInRuns(renderedRuns, mathEditTarget.atomIndex, nextRaw);
              if (!isSplitSlice) {
                onChangeRuns(nextSliceRuns);
              } else {
                const prefix = sliceStart > 0 ? sliceRunsByCharRange(block.runs, 0, sliceStart) : [];
                const suffix = sliceEnd < fullText.length ? sliceRunsByCharRange(block.runs, sliceEnd, fullText.length) : [];
                const merged = compactRuns([...prefix, ...nextSliceRuns, ...suffix]);
                onChangeRuns(merged.length > 0 ? merged : [{ text: '' }]);
              }
              setMathEditTarget(null);
            }}
          />
        </>
      ) : (
        <div
          style={{
            whiteSpace: 'pre-wrap',
            overflowWrap: 'break-word',
            textIndent:
              slice.isFirstSlice ? `${mmToPx(block.firstLineIndentMm ?? styleDef.firstLineIndentMm ?? 0, zoom)}px` : undefined,
            fontWeight: styleDef.bold ? 700 : undefined,
            fontStyle: styleDef.italic ? 'italic' : undefined,
          }}
        >
          {renderedRuns.length > 0 ? renderRunsInline(renderedRuns, zoom) : slice.lines?.map((l) => l.text).join('\n') ?? fullText}
        </div>
      )}
    </div>
  );
};

const CanvasElementNode: React.FC<{
  el: CanvasElement;
  zoom: number;
  interactive: boolean;
  selected: boolean;
  editing: boolean;
  editingCalloutPart: 'title' | 'body' | 'zone' | null;
  editingZoneTarget: { zoneId: string; field: 'label' | 'content' } | null;
  onSelectElement: () => void;
  onEnterZoneEdit: () => void;
  onStartDrag: (e: React.PointerEvent) => void;
  onStartResize: (e: React.PointerEvent, handle: string) => void;
  onStartRotate: (e: React.PointerEvent) => void;
  onContextMenu?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onDoubleClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  onFinishEdit: () => void;
  onUpdateElement: (patch: Partial<CanvasElement>, label?: string) => void;
}> = ({
  el,
  zoom,
  interactive,
  selected,
  editing,
  editingCalloutPart,
  editingZoneTarget,
  onSelectElement,
  onEnterZoneEdit,
  onStartDrag,
  onStartResize,
  onStartRotate,
  onContextMenu,
  onDoubleClick,
  onFinishEdit,
  onUpdateElement,
}) => {
  const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const animCls =
    !interactive && el.animation?.effect && el.animation.effect !== 'none'
      ? `bs-anim-${el.animation.effect}`
      : '';

  const imgFrameCls = (frame: string | undefined) => {
    switch (frame) {
      case 'circle':
        return 'rounded-full object-cover';
      case 'oval':
        return 'rounded-[50%] object-cover';
      case 'rounded':
        return 'rounded-lg object-cover';
      case 'polaroid':
        return 'p-2 pb-6 bg-white shadow-md border border-slate-200 object-cover';
      case 'double':
        return 'p-1 border-2 border-double border-slate-700 object-cover';
      case 'shadow':
        return 'rounded shadow-xl object-cover';
      default:
        return 'object-cover';
    }
  };

  return (
    <div
      data-bs-canvas-element="true"
      data-element-id={el.id}
      tabIndex={interactive ? 0 : undefined}
      onPointerDown={(e) => onStartDrag(e)}
      onContextMenu={onContextMenu}
      onKeyDown={(e) => {
        if (!interactive) return;
        if (editing) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onFinishEdit();
          }
          return;
        }
        if (e.target !== e.currentTarget) return;
        if (e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onSelectElement();
          return;
        }
        if (e.key === 'Enter' || e.key === 'F2') {
          e.preventDefault();
          e.stopPropagation();
          onSelectElement();
          onDoubleClick(e as unknown as React.MouseEvent<HTMLDivElement>);
        }
      }}
      onBlur={(e) => {
        const related = e.relatedTarget as HTMLElement | null;
        if (
          editing &&
          !e.currentTarget.contains(related) &&
          !related?.closest('[data-testid="bs-context-menu"], [data-bs-math-popover="true"]')
        ) {
          onFinishEdit();
        }
      }}
      onDoubleClick={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        onDoubleClick(e);
      }}
      style={{
        left: mmToPx(el.xMm, zoom),
        top: mmToPx(el.yMm, zoom),
        width: mmToPx(el.widthMm, zoom),
        height: mmToPx(el.heightMm, zoom),
        zIndex: el.zIndex + 10,
        transform: el.rotationDeg ? `rotate(${el.rotationDeg}deg)` : undefined,
      }}
      className={`absolute outline-none ${animCls} ${interactive ? (editing ? 'cursor-text' : 'cursor-move') : ''} ${
        selected && interactive ? 'ring-2 ring-blue-600' : 'focus-visible:ring-2 focus-visible:ring-blue-400'
      }`}
    >
      {/* Contenu visuel avec opacité et ombre indépendantes des poignées */}
      <div
        style={{
          opacity: el.opacity ?? 1,
          filter:
            el.shadow && (el.type === 'shape' || el.type === 'drawing' || (el.type === 'icon' && (!el.fillColor || el.fillColor === 'transparent')))
              ? `drop-shadow(${el.shadow.offsetX}px ${el.shadow.offsetY}px ${Math.round(el.shadow.blur / 2)}px ${el.shadow.color})`
              : undefined,
          boxShadow:
            el.shadow && el.type !== 'shape' && el.type !== 'drawing' && !(el.type === 'icon' && (!el.fillColor || el.fillColor === 'transparent'))
              ? `${el.shadow.offsetX}px ${el.shadow.offsetY}px ${el.shadow.blur}px ${el.shadow.color}`
              : undefined,
          borderRadius:
            el.shadow && el.type !== 'shape' && el.borderRadiusMm
              ? `${mmToPx(el.borderRadiusMm, zoom)}px`
              : undefined,
        }}
        className="w-full h-full"
      >
        {/* Contenu par type d'élément */}
        {el.type === 'text' && el.textData && (
          <div
            style={{
              backgroundColor: colorWithOpacity(el.fillColor, el.fillOpacity ?? 1, '#FFFFFF'),
              border:
                el.strokeWidthPt && el.strokeColor !== 'transparent'
                  ? `${el.strokeWidthPt * 1.33}px ${el.strokeStyle === 'dashed' ? 'dashed' : el.strokeStyle === 'dotted' ? 'dotted' : 'solid'} ${el.strokeColor || '#CBD5E1'}`
                  : 'none',
              borderRadius: `${mmToPx(el.borderRadiusMm ?? 0, zoom)}px`,
              padding: `${mmToPx(el.textData.paddingMm, zoom)}px`,
              textAlign: el.textData.align,
              lineHeight: el.textData.lineHeight,
              fontFamily: el.textData.runs[0]?.fontFamily,
              fontSize: `${(el.textData.runs[0]?.fontSizePt ?? 11) * zoom}pt`,
              color: el.textData.runs[0]?.color ?? '#1E293B',
            }}
            className={`w-full h-full overflow-hidden box-border flex flex-col ${
              el.textData.verticalAlign === 'middle'
                ? 'justify-center'
                : el.textData.verticalAlign === 'bottom'
                ? 'justify-end'
                : 'justify-start'
            }`}
          >
            {editing ? (
              <EditableRichRuns
                runs={el.textData.runs}
                zoom={zoom}
                autoFocus
                ariaLabel="Contenu texte libre"
                placeholder="Écrire librement…"
                style={buildInlineRunCss({
                  run: el.textData.runs[0],
                  zoom,
                  fallbackColor: '#1E293B',
                  defaultFontSizePt: 11,
                  align: el.textData.align,
                  lineHeight: el.textData.lineHeight,
                })}
                className="w-full h-full overflow-y-auto"
                onChangeRuns={(nextRuns) =>
                  onUpdateElement(
                    {
                      textData: {
                        ...el.textData!,
                        runs: nextRuns,
                      },
                    },
                    'Texte libre'
                  )
                }
                onEscape={onFinishEdit}
              />
            ) : (
              <div className="whitespace-pre-wrap break-words w-full">
                {getPlainTextFromRuns(el.textData.runs).length > 0 ? (
                  renderRunsInline(el.textData.runs, zoom)
                ) : interactive && selected ? (
                  <span className="no-print text-slate-400 italic opacity-75">Écrire librement…</span>
                ) : null}
              </div>
            )}
          </div>
        )}

        {el.type === 'shape' && el.shapeData && (
          <div className="w-full h-full relative flex items-center justify-center">
            <div
              style={{
                transform:
                  el.flipX || el.flipY
                    ? [el.flipX ? 'scaleX(-1)' : '', el.flipY ? 'scaleY(-1)' : ''].filter(Boolean).join(' ')
                    : undefined,
              }}
              className="w-full h-full"
            >
              <ShapeSvgRenderer
                kind={el.shapeData.shapeKind}
                fill={el.fillColor}
                fillOpacity={el.fillOpacity ?? 1}
                stroke={el.strokeColor}
                strokeWidthPt={el.strokeWidthPt}
                strokeStyle={el.strokeStyle}
                borderRadiusMm={el.borderRadiusMm}
              />
            </div>
            {editing ? (
              <EditableRichRuns
                runs={el.shapeData.labelRuns ?? []}
                zoom={zoom}
                autoFocus
                ariaLabel="Texte dans la forme"
                placeholder="Écrire…"
                style={buildInlineRunCss({
                  run: el.shapeData.labelRuns?.[0],
                  zoom,
                  fallbackColor: '#1E293B',
                  defaultFontSizePt: 11,
                  align: 'center',
                })}
                className="absolute inset-x-2 text-center bg-transparent outline-none"
                onChangeRuns={(nextRuns) =>
                  onUpdateElement(
                    {
                      shapeData: {
                        ...el.shapeData!,
                        labelRuns: nextRuns,
                      },
                    },
                    'Étiquette forme'
                  )
                }
                onEscape={onFinishEdit}
              />
            ) : (
              el.shapeData.labelRuns &&
              el.shapeData.labelRuns.length > 0 && (
                <span
                  style={buildInlineRunCss({
                    run: el.shapeData.labelRuns[0],
                    zoom,
                    fallbackColor: '#1E293B',
                    defaultFontSizePt: 11,
                    align: 'center',
                  })}
                  className="absolute inset-2 flex items-center justify-center text-center pointer-events-none"
                >
                  {renderRunsInline(el.shapeData.labelRuns, zoom)}
                </span>
              )
            )}
          </div>
        )}

        {el.type === 'image' && el.imageData && (
          <div
            style={{
              transform:
                el.flipX || el.flipY
                  ? [el.flipX ? 'scaleX(-1)' : '', el.flipY ? 'scaleY(-1)' : ''].filter(Boolean).join(' ')
                  : undefined,
            }}
            className="w-full h-full flex flex-col"
          >
            {el.imageData.src ? (
              <img
                src={el.imageData.src}
                alt={el.imageData.alt}
                style={{
                  filter: `brightness(${el.imageData.filters.brightness}%) contrast(${el.imageData.filters.contrast}%) saturate(${el.imageData.filters.saturate}%)`,
                  borderRadius: el.borderRadiusMm ? `${mmToPx(el.borderRadiusMm, zoom)}px` : undefined,
                  border:
                    el.strokeWidthPt && el.strokeColor !== 'transparent'
                      ? `${el.strokeWidthPt * 1.33}px ${el.strokeStyle === 'dashed' ? 'dashed' : el.strokeStyle === 'dotted' ? 'dotted' : 'solid'} ${el.strokeColor || '#CBD5E1'}`
                      : undefined,
                }}
                className={`w-full flex-1 min-h-0 ${imgFrameCls(el.imageData.frame)}`}
              />
            ) : (
              <div className="w-full flex-1 bg-slate-100 border border-dashed border-slate-400 flex items-center justify-center text-[10px] text-slate-500">
                {el.imageData.alt || 'Image'}
              </div>
            )}
            {el.imageData.caption && (
              <div style={{ fontSize: `${8.5 * zoom}pt` }} className="text-center italic text-slate-600 mt-0.5 truncate">
                {el.imageData.caption}
              </div>
            )}
          </div>
        )}

        {el.type === 'callout' && el.calloutData && (
          <CalloutCardRenderer
            variant={el.calloutData.variant}
            title={el.calloutData.title}
            runs={el.calloutData.runs}
            stylePreset={el.calloutData.stylePreset}
            color={el.calloutData.color}
            bgColorOverride={el.fillColor}
            fillOpacity={el.fillOpacity ?? 1}
            borderless={
              el.strokeColor === 'transparent' ||
              el.strokeWidthPt === 0 ||
              (!el.strokeColor && el.strokeWidthPt === undefined)
            }
            strokeColor={el.strokeColor}
            strokeWidthPt={el.strokeWidthPt}
            strokeStyle={el.strokeStyle}
            borderRadiusPx={el.borderRadiusMm !== undefined ? mmToPx(el.borderRadiusMm, zoom) : undefined}
            fontSizePt={(el.calloutData.fontSizePt ?? 10) * zoom}
            fontFamily={el.calloutData.fontFamily ?? el.calloutData.runs[0]?.fontFamily}
            align={el.calloutData.align}
            lineHeight={el.calloutData.lineHeight}
            zoom={zoom}
            componentId={el.calloutData.componentId}
            layoutVariant={el.calloutData.layoutVariant}
            zones={el.calloutData.zones}
            columnsCount={el.calloutData.columns}
            styleOverrides={el.calloutData.styleOverrides}
            footerNote={el.calloutData.footerNote}
            referenceText={el.calloutData.referenceText}
            editable={interactive && editing}
            autoFocusTarget={editing ? editingCalloutPart : null}
            editingZoneTarget={editing ? editingZoneTarget : null}
            showEmptyHint={interactive && selected}
            showZoneControls={interactive && (selected || editing)}
            onFocusEdit={onEnterZoneEdit}
            onTitleChange={(title) =>
              onUpdateElement(
                { calloutData: { ...el.calloutData!, title } },
                'Titre encadré'
              )
            }
            onRunsChange={(nextRuns) => {
              const showBody = shouldRenderCalloutPrimaryBody(
                el.calloutData?.layoutVariant,
                el.calloutData?.zones
              );
              const nextHeightMm = showBody
                ? estimateCalloutHeightMm(
                    {
                      componentId: el.calloutData?.componentId,
                      title: el.calloutData?.title,
                      layoutVariant: el.calloutData?.layoutVariant,
                      columns: el.calloutData?.columns,
                    },
                    el.calloutData?.zones ?? [],
                    getPlainTextFromRuns(nextRuns),
                    el.heightMm,
                    {
                      widthMm: el.widthMm,
                      fontSizePt: el.calloutData?.fontSizePt ?? 10,
                      lineHeight: el.calloutData?.lineHeight ?? 1.4,
                      allowShrink: true,
                      showControls: interactive && (selected || editing),
                      hasFooterNote: Boolean(el.calloutData?.footerNote || el.calloutData?.referenceText),
                    }
                  )
                : el.heightMm;
              onUpdateElement(
                {
                  ...(nextHeightMm !== el.heightMm ? { heightMm: nextHeightMm } : {}),
                  calloutData: {
                    ...el.calloutData!,
                    runs: nextRuns,
                  },
                },
                'Édition encadré'
              );
            }}
            onZonesChange={(nextZones) => {
              const bodyPlain = getPlainTextFromRuns(el.calloutData?.runs ?? []);
              const nextHeightMm = estimateCalloutHeightMm(
                {
                  componentId: el.calloutData?.componentId,
                  title: el.calloutData?.title,
                  layoutVariant: el.calloutData?.layoutVariant,
                  columns: el.calloutData?.columns,
                },
                nextZones,
                bodyPlain,
                el.heightMm,
                {
                  widthMm: el.widthMm,
                  fontSizePt: el.calloutData?.fontSizePt ?? 10,
                  lineHeight: el.calloutData?.lineHeight ?? 1.4,
                  allowShrink: true,
                  showControls: interactive && (selected || editing),
                  hasFooterNote: Boolean(el.calloutData?.footerNote || el.calloutData?.referenceText),
                }
              );
              onUpdateElement(
                {
                  ...(nextHeightMm !== el.heightMm ? { heightMm: nextHeightMm } : {}),
                  calloutData: {
                    ...el.calloutData!,
                    zones: nextZones,
                  },
                },
                'Zones encadré'
              );
            }}
            onEscapeEdit={onFinishEdit}
          />
        )}

        {el.type === 'custom-component' && el.customComponentData && (
          <CustomCompositionRenderer
            data={el.customComponentData}
            zoom={zoom}
            editable={interactive && editing}
            onUpdateData={(nextData) =>
              onUpdateElement({ customComponentData: nextData }, 'Édition composant personnalisé')
            }
            onEscapeEdit={onFinishEdit}
          />
        )}

        {el.type === 'table' && el.tableData && (
          <div
            style={{
              backgroundColor: colorWithOpacity(el.fillColor, el.fillOpacity ?? 1, '#FFFFFF'),
              border:
                el.strokeWidthPt && el.strokeColor !== 'transparent'
                  ? `${el.strokeWidthPt * 1.33}px ${el.strokeStyle === 'dashed' ? 'dashed' : el.strokeStyle === 'dotted' ? 'dotted' : 'solid'} ${el.strokeColor || '#CBD5E1'}`
                  : undefined,
              borderRadius: el.borderRadiusMm ? `${mmToPx(el.borderRadiusMm, zoom)}px` : undefined,
            }}
            className="w-full h-full overflow-hidden box-border"
          >
            <TableRenderer table={el.tableData} zoom={zoom} />
          </div>
        )}

        {el.type === 'chart' && el.chartData && (
          <div
            style={{
              backgroundColor: colorWithOpacity(el.fillColor, el.fillOpacity ?? 1, '#FFFFFF'),
              border:
                el.strokeWidthPt && el.strokeColor !== 'transparent'
                  ? `${el.strokeWidthPt * 1.33}px ${el.strokeStyle === 'dashed' ? 'dashed' : el.strokeStyle === 'dotted' ? 'dotted' : 'solid'} ${el.strokeColor || '#CBD5E1'}`
                  : undefined,
              borderRadius: `${mmToPx(el.borderRadiusMm ?? 2, zoom)}px`,
            }}
            className="w-full h-full overflow-hidden box-border"
          >
            <ChartSvgRenderer chart={el.chartData} />
          </div>
        )}

        {el.type === 'drawing' && el.drawingData && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full overflow-visible">
            {el.drawingData.strokes.map((stk) => {
              const pts = stk.points.map((p) => `${p.x * 100},${p.y * 100}`).join(' ');
              const last = stk.points[stk.points.length - 1];
              const prev = stk.points[stk.points.length - 2];
              const angle =
                stk.tool === 'arrow' && last && prev
                  ? Math.atan2((last.y - prev.y) * 100, (last.x - prev.x) * 100)
                  : 0;
              return (
                <g key={stk.id}>
                  <polyline
                    fill="none"
                    stroke={stk.color}
                    strokeWidth={stk.widthPt * 1.4}
                    strokeOpacity={stk.opacity}
                    strokeDasharray={stk.tool === 'connector' ? '4 2' : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    points={pts}
                  />
                  {stk.tool === 'arrow' && last && prev && (
                    <polygon
                      points="0,-3.5 7,0 0,3.5"
                      fill={stk.color}
                      transform={`translate(${last.x * 100}, ${last.y * 100}) rotate(${(angle * 180) / Math.PI})`}
                    />
                  )}
                  {stk.tool === 'connector' && stk.points[0] && last && (
                    <>
                      <circle cx={stk.points[0].x * 100} cy={stk.points[0].y * 100} r={2.5} fill={stk.color} />
                      <circle cx={last.x * 100} cy={last.y * 100} r={2.5} fill={stk.color} />
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        )}

        {el.type === 'equation' && el.equationData && (
          <EquationRenderer
            latex={el.equationData.latex}
            color={el.equationData.color}
            fontSizePt={el.equationData.fontSizePt * zoom}
            frameStyle={el.equationData.frameStyle ?? 'none'}
            align={el.equationData.align ?? 'center'}
            bgColor={el.fillColor && el.fillColor !== 'transparent' ? colorWithOpacity(el.fillColor, el.fillOpacity ?? 1, '#FFFFFF') : undefined}
            borderColor={el.strokeColor && el.strokeColor !== 'transparent' ? el.strokeColor : undefined}
            borderCss={
              el.strokeColor === 'transparent' || el.strokeWidthPt === 0
                ? 'none'
                : el.strokeWidthPt && el.strokeColor
                ? `${el.strokeWidthPt * 1.33}px ${el.strokeStyle === 'dashed' ? 'dashed' : el.strokeStyle === 'dotted' ? 'dotted' : 'solid'} ${el.strokeColor}`
                : undefined
            }
            borderRadiusPx={el.borderRadiusMm !== undefined ? mmToPx(el.borderRadiusMm, zoom) : undefined}
          />
        )}

        {el.type === 'barcode' && el.barcodeData && (
          <BarcodeSvgRenderer isbn={el.barcodeData.isbn} price={el.barcodeData.price} showText={el.barcodeData.showText} />
        )}

        {el.type === 'icon' && el.iconData && (
          <IconElementRenderer
            name={el.iconData.name}
            color={el.iconData.color}
            strokeWidth={el.iconData.strokeWidth ?? 2}
            fillColor={el.fillColor}
            fillOpacity={el.fillOpacity ?? 1}
            strokeColor={el.strokeColor}
            strokeWidthPt={el.strokeWidthPt}
            strokeStyle={el.strokeStyle}
            borderRadiusPx={el.borderRadiusMm !== undefined ? mmToPx(el.borderRadiusMm, zoom) : 0}
            flipX={el.flipX}
            flipY={el.flipY}
          />
        )}
      </div>

      {/* Poignées de redimensionnement & rotation (actions disponibles au clic droit) */}
      {selected && interactive && !el.locked && (
        <>
          <div
            onPointerDown={onStartRotate}
            title="Faire pivoter (Maintenir Maj pour pas de 15°)"
            className="no-print absolute -top-6 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white shadow cursor-grab"
          />
          {handles.map((h) => {
            const posCls: Record<string, string> = {
              nw: '-top-1.5 -left-1.5 cursor-nwse-resize',
              n: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
              ne: '-top-1.5 -right-1.5 cursor-nesw-resize',
              e: 'top-1/2 -translate-y-1/2 -right-1.5 cursor-ew-resize',
              se: '-bottom-1.5 -right-1.5 cursor-nwse-resize',
              s: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
              sw: '-bottom-1.5 -left-1.5 cursor-nesw-resize',
              w: 'top-1/2 -translate-y-1/2 -left-1.5 cursor-ew-resize',
            };
            return (
              <div
                key={h}
                onPointerDown={(ev) => onStartResize(ev, h)}
                className={`no-print absolute w-2.5 h-2.5 bg-white border-2 border-blue-600 rounded-xs ${posCls[h]}`}
              />
            );
          })}
        </>
      )}
    </div>
  );
};
