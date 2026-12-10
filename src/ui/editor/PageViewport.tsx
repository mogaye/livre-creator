import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { getPlainTextFromRuns } from '../../core/layout/paginator';
import { computeListMarkersMap } from '../../core/editorial/editorialTools';
import { replaceRunsPreservingFirstStyle } from '../../core/editorial/formatting';
import { mmToPt, mmToPx, pxToMm } from '../../core/layout/units';
import { useBookStudio } from '../../state/useBookStudio';
import { openGlobalContextMenu } from './EditorContextMenu';
import { PageSurface } from './PageSurface';

/**
 * Zone centrale de création avec virtualisation intelligente pour supporter 100-500+ pages,
 * règles graduées horizontale & verticale cliquables (repères magnétiques), zoom/dézoom interactif,
 * mode page seule / vis-à-vis / grille / flux continu.
 */
export const PageViewport: React.FC = () => {
  const {
    doc,
    layout,
    preferences,
    updatePreferences,
    setZoom,
    activePageIndex,
    setActivePageIndex,
    setSelectedBlockId,
    setSelectedElementIds,
    updateBlock,
    deleteBlock,
    setActiveModal,
    showToast,
  } = useBookStudio();

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef(preferences.zoom);
  zoomRef.current = preferences.zoom;
  const [visibleWindow, setVisibleWindow] = useState({ start: 0, end: 8 });
  const [verticalOriginPx, setVerticalOriginPx] = useState(36);
  const listMarkers = useMemo(() => computeListMarkersMap(doc.flow), [doc.flow]);

  const guidesX = preferences.guides?.xMm ?? [];
  const guidesY = preferences.guides?.yMm ?? [];
  const hasGuides = guidesX.length > 0 || guidesY.length > 0;

  // Virtualisation légère sur documents longs (> 18 pages)
  const useVirtualization = layout.pages.length > 18 && preferences.viewMode !== 'flow';

  useEffect(() => {
    if (!useVirtualization) {
      setVisibleWindow({ start: 0, end: layout.pages.length - 1 });
      return;
    }
    const start = Math.max(0, activePageIndex - 5);
    const end = Math.min(layout.pages.length - 1, activePageIndex + 7);
    setVisibleWindow({ start, end });
  }, [activePageIndex, layout.pages.length, useVirtualization]);

  const syncVerticalRulerOffset = () => {
    const container = scrollRef.current;
    if (!container) return;
    const pageEl = document.getElementById(`bs-page-${activePageIndex}`);
    if (!pageEl) return;
    const cRect = container.getBoundingClientRect();
    const pRect = pageEl.getBoundingClientRect();
    if (cRect.height > 0 && pRect.height > 0) {
      setVerticalOriginPx(Math.round(pRect.top - cRect.top));
    }
  };

  useEffect(() => {
    syncVerticalRulerOffset();
  }, [activePageIndex, preferences.zoom, preferences.viewMode, layout.pages.length]);

  // Zoom / dézoom à la molette ou au pincement trackpad (Ctrl/Cmd + molette)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setZoom(zoomRef.current + delta);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setZoom]);

  const handleScroll = () => {
    const container = scrollRef.current;
    if (!container) return;

    syncVerticalRulerOffset();

    if (useVirtualization) {
      const estPagePx = mmToPx(layout.pages[0]?.heightMm ?? 297, preferences.zoom) + 32;
      const approxIdx = Math.max(0, Math.floor(container.scrollTop / Math.max(120, estPagePx)));
      const start = Math.max(0, approxIdx - 4);
      const end = Math.min(layout.pages.length - 1, approxIdx + 7);
      if (start !== visibleWindow.start || end !== visibleWindow.end) {
        setVisibleWindow({ start, end });
      }
    }

    if (preferences.viewMode !== 'flow' && layout.pages.length > 1) {
      const containerRect = container.getBoundingClientRect();
      if (containerRect.height > 0) {
        const targetY = containerRect.top + containerRect.height * 0.38;
        let closestIdx = activePageIndex;
        let bestDist = Infinity;
        const nodes = container.querySelectorAll<HTMLElement>('[id^="bs-page-"]');
        nodes.forEach((node) => {
          const idxStr = node.id.replace('bs-page-', '');
          const idx = Number(idxStr);
          if (!Number.isFinite(idx)) return;
          const rect = node.getBoundingClientRect();
          if (rect.height === 0) return;
          const centerY = rect.top + rect.height / 2;
          const dist = Math.abs(centerY - targetY);
          if (dist < bestDist) {
            bestDist = dist;
            closestIdx = idx;
          }
        });
        if (closestIdx !== activePageIndex && closestIdx >= 0 && closestIdx < layout.pages.length) {
          setActivePageIndex(closestIdx);
        }
      }
    }
  };

  // Construction des rangées (Pages en vis-à-vis : p.1 isolée à droite, puis [2,3], [4,5]...)
  const spreads = useMemo(() => {
    if (preferences.viewMode !== 'facing') return [];
    const rows: { left?: (typeof layout.pages)[0]; right?: (typeof layout.pages)[0] }[] = [];
    if (layout.pages.length > 0) {
      rows.push({ right: layout.pages[0] });
    }
    for (let i = 1; i < layout.pages.length; i += 2) {
      rows.push({ left: layout.pages[i], right: layout.pages[i + 1] });
    }
    return rows;
  }, [layout.pages, preferences.viewMode]);

  const activePage = layout.pages[activePageIndex] ?? layout.pages[0];

  const formatRulerTick = (cm: number) => {
    if (preferences.unit === 'cm') return cm;
    if (preferences.unit === 'pt') return Math.round(mmToPt(cm * 10));
    return cm * 10;
  };

  const rulerStepCm = preferences.zoom < 0.45 ? 5 : preferences.zoom < 0.7 ? 2 : 1;

  const addHorizontalOrVerticalGuide = (axis: 'x' | 'y', mmValue: number) => {
    const clamped =
      axis === 'x'
        ? Math.max(0, Math.min(activePage?.widthMm ?? 210, Number(mmValue.toFixed(1))))
        : Math.max(0, Math.min(activePage?.heightMm ?? 297, Number(mmValue.toFixed(1))));
    const currentGuides = preferences.guides ?? { xMm: [], yMm: [] };
    if (axis === 'x') {
      if (currentGuides.xMm.some((v) => Math.abs(v - clamped) < 0.5)) return;
      updatePreferences({ guides: { ...currentGuides, xMm: [...currentGuides.xMm, clamped] } });
      showToast(`Repère vertical ajouté à ${clamped} mm`);
    } else {
      if (currentGuides.yMm.some((v) => Math.abs(v - clamped) < 0.5)) return;
      updatePreferences({ guides: { ...currentGuides, yMm: [...currentGuides.yMm, clamped] } });
      showToast(`Repère horizontal ajouté à ${clamped} mm`);
    }
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 bs-edit-canvas relative overflow-hidden">
      {/* Règle horizontale graduée (mm, cm ou pt) + clic pour créer un repère vertical */}
      {preferences.showRulers && preferences.viewMode !== 'flow' && activePage && (
        <div
          data-testid="bs-ruler"
          data-unit={preferences.unit}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const track = e.currentTarget.querySelector<HTMLElement>('[data-ruler-track="x"]');
            const rect = track?.getBoundingClientRect();
            const rawMm = rect && rect.width > 0 ? pxToMm(e.clientX - rect.left, preferences.zoom) : 20;
            const rulerMm = Math.max(0, Math.min(activePage.widthMm, Number(rawMm.toFixed(1))));
            openGlobalContextMenu({
              x: e.clientX,
              y: e.clientY,
              kind: 'ruler',
              pageIndex: activePageIndex,
              rulerAxis: 'x',
              rulerMm,
              openerEl: e.currentTarget,
            });
          }}
          className="no-print h-5 border-b bs-edit-bar flex items-center overflow-hidden shrink-0 select-none"
        >
          <button
            type="button"
            onClick={() => {
              if (hasGuides) {
                updatePreferences({ guides: { xMm: [], yMm: [] } });
                showToast('Tous les repères supprimés');
              }
            }}
            title={hasGuides ? 'Cliquer pour effacer tous les repères' : `Unité active : ${preferences.unit}`}
            aria-label={hasGuides ? 'Effacer tous les repères' : `Unité ${preferences.unit}`}
            className="w-6 shrink-0 text-center text-[8.5px] font-bold uppercase text-[var(--bs-muted)] border-r border-[var(--bs-border)] h-full flex items-center justify-center hover:text-[var(--bs-text)]"
          >
            {hasGuides ? '×' : preferences.unit}
          </button>
          <div className="flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden px-4">
            <div
              data-ruler-track="x"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const offsetX = rect.width > 0 ? e.clientX - rect.left : mmToPx(20, preferences.zoom);
                addHorizontalOrVerticalGuide('x', pxToMm(offsetX, preferences.zoom));
              }}
              title="Cliquer sur la règle pour placer un repère vertical"
              style={{ width: mmToPx(activePage.widthMm, preferences.zoom) }}
              className="relative h-full border-x border-[var(--bs-border)] text-[8.5px] text-[var(--bs-muted)]/75 shrink-0 cursor-crosshair"
            >
              {Array.from({ length: Math.floor(activePage.widthMm / 5) + 1 }, (_, halfCm) => {
                const mm = halfCm * 5;
                const isMajor = halfCm % (rulerStepCm * 2) === 0;
                const cm = halfCm / 2;
                if (!isMajor && halfCm % 2 !== 0 && preferences.zoom < 0.75) return null;
                return (
                  <div
                    key={mm}
                    style={{ left: mmToPx(mm, preferences.zoom) }}
                    className={`absolute bottom-0 ${isMajor ? 'h-3.5' : 'h-2'} flex items-end bs-ruler-tick-hit`}
                  >
                    <span className={`block w-px ${isMajor ? 'h-3' : 'h-1.5'} bs-ruler-tick`} />
                    {isMajor && (
                      <span className="pl-0.5 leading-none pointer-events-none select-none bs-ruler-tick-label">
                        {formatRulerTick(cm)}
                      </span>
                    )}
                  </div>
                );
              })}
              {guidesX.map((gx, i) => (
                <div
                  key={`rx-${i}`}
                  style={{ left: mmToPx(gx, preferences.zoom) }}
                  className="absolute top-0 bottom-0 w-0.5 bg-cyan-500 hover:bg-blue-600 transition-colors"
                />
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Règle verticale graduée synchronisée avec la hauteur de page et le défilement */}
        {preferences.showRulers && preferences.viewMode !== 'flow' && activePage && (
          <div
            data-testid="bs-vertical-ruler"
            data-unit={preferences.unit}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const track = e.currentTarget.querySelector<HTMLElement>('[data-ruler-track="y"]');
              const rect = track?.getBoundingClientRect();
              const rawMm = rect && rect.height > 0 ? pxToMm(e.clientY - rect.top, preferences.zoom) : 20;
              const rulerMm = Math.max(0, Math.min(activePage.heightMm, Number(rawMm.toFixed(1))));
              openGlobalContextMenu({
                x: e.clientX,
                y: e.clientY,
                kind: 'ruler',
                pageIndex: activePageIndex,
                rulerAxis: 'y',
                rulerMm,
                openerEl: e.currentTarget,
              });
            }}
            className="no-print w-6 border-r bs-edit-bar relative overflow-hidden shrink-0 select-none"
          >
            <div
              data-ruler-track="y"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const offsetY = rect.height > 0 ? e.clientY - rect.top : mmToPx(20, preferences.zoom);
                addHorizontalOrVerticalGuide('y', pxToMm(offsetY, preferences.zoom));
              }}
              title="Cliquer sur la règle pour placer un repère horizontal"
              style={{
                top: verticalOriginPx,
                height: mmToPx(activePage.heightMm, preferences.zoom),
              }}
              className="absolute left-0 right-0 border-y border-[var(--bs-border)] text-[8px] text-[var(--bs-muted)]/75 cursor-crosshair"
            >
              {Array.from({ length: Math.floor(activePage.heightMm / 5) + 1 }, (_, halfCm) => {
                const mm = halfCm * 5;
                const isMajor = halfCm % (rulerStepCm * 2) === 0;
                const cm = halfCm / 2;
                if (!isMajor && halfCm % 2 !== 0 && preferences.zoom < 0.75) return null;
                return (
                  <div
                    key={mm}
                    style={{ top: mmToPx(mm, preferences.zoom) }}
                    className={`absolute right-0 ${isMajor ? 'w-4' : 'w-2.5'} flex flex-col items-end bs-ruler-tick-hit bs-ruler-tick-hit-y`}
                  >
                    <span className={`block h-px ${isMajor ? 'w-4' : 'w-2'} bs-ruler-tick`} />
                    {isMajor && (
                      <span className="pt-0.5 text-right pr-0.5 leading-none pointer-events-none select-none bs-ruler-tick-label">
                        {formatRulerTick(cm)}
                      </span>
                    )}
                  </div>
                );
              })}
              {guidesY.map((gy, i) => (
                <div
                  key={`ry-${i}`}
                  style={{ top: mmToPx(gy, preferences.zoom) }}
                  className="absolute left-0 right-0 h-0.5 bg-cyan-500 hover:bg-blue-600 transition-colors"
                />
              ))}
            </div>
          </div>
        )}

        {/* Zone de défilement des pages */}
        <div
          ref={scrollRef}
          data-testid="bs-viewport-scroll"
          onScroll={handleScroll}
          onContextMenu={(e) => {
            if ((e.target as HTMLElement | null)?.closest('.bs-page-sheet, [data-flow-block-id], textarea, input')) {
              return;
            }
            e.preventDefault();
            openGlobalContextMenu({
              x: e.clientX,
              y: e.clientY,
              kind: 'sheet',
              pageIndex: activePageIndex,
              openerEl: e.currentTarget,
            });
          }}
          className="print-only-container flex-1 overflow-auto p-8 sm:p-10 flex flex-col items-center gap-8"
        >
          {preferences.viewMode === 'flow' ? (
            /* Mode Flux Continu (style Word brouillon/plan pour frappe longue) */
            <div
              style={{
                width: `${Math.round(720 * preferences.zoom)}px`,
                minWidth: '300px',
                fontSize: `${Math.max(10, Math.round(14 * preferences.zoom))}px`,
              }}
              className="bg-white text-slate-900 rounded-[8px] border border-[var(--bs-border)] shadow-[var(--bs-shadow-md)] p-8 space-y-3 shrink-0 transition-[width] duration-150"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-blue-600 border-b pb-2 mb-4">
                Mode Flux Continu — Rédaction rapide (pagination calculée en direct)
              </div>
              {doc.flow.map((blk) => {
                const pIdx = layout.blockPageMap[blk.id] ?? 0;
                if (blk.type === 'page-break' || blk.type === 'section-break' || blk.type === 'column-break') {
                  const breakLabel =
                    blk.type === 'page-break' ? 'Page' : blk.type === 'column-break' ? 'Colonne' : 'Section';
                  return (
                    <div
                      key={blk.id}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedBlockId(blk.id);
                        setSelectedElementIds([]);
                        openGlobalContextMenu({
                          x: e.clientX,
                          y: e.clientY,
                          kind: 'flow',
                          pageIndex: pIdx,
                          blockId: blk.id,
                          openerEl: e.currentTarget,
                        });
                      }}
                      className="my-3 flex items-center gap-2 text-[11px] text-slate-500"
                    >
                      <div className="flex-1 border-t border-dashed border-slate-300" />
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-medium">
                        Saut ({breakLabel})
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteBlock(blk.id)}
                        title={`Supprimer saut (${breakLabel})`}
                        className="px-1.5 py-0.5 rounded text-rose-600 hover:bg-rose-50 font-semibold flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Suppr.
                      </button>
                      <div className="flex-1 border-t border-dashed border-slate-300" />
                    </div>
                  );
                }
                if (
                  blk.type === 'table' ||
                  blk.type === 'equation' ||
                  blk.type === 'image-inline' ||
                  blk.type === 'toc' ||
                  blk.type === 'bibliography' ||
                  blk.type === 'glossary' ||
                  blk.type === 'index'
                ) {
                  const specialSummary: Record<string, string> = {
                    table: `Tableau (${blk.table?.rows.length ?? 0} lignes × ${blk.table?.rows[0]?.length ?? 0} col.)`,
                    equation: `Équation LaTeX : ${blk.equation?.latex ?? ''}`,
                    'image-inline': `Image intégrée : ${blk.image?.caption || blk.image?.alt || 'Illustration'}`,
                    toc: `Sommaire automatique (${layout.tocEntries.length} entrées)`,
                    bibliography: `Bibliographie (${doc.bibliography.length} référence(s))`,
                    glossary: `Glossaire (${doc.glossary.length} terme(s))`,
                    index: `Index alphabétique automatique`,
                  };
                  return (
                    <div
                      key={blk.id}
                      onClick={() => {
                        setSelectedBlockId(blk.id);
                        setSelectedElementIds([]);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedBlockId(blk.id);
                        setSelectedElementIds([]);
                        openGlobalContextMenu({
                          x: e.clientX,
                          y: e.clientY,
                          kind: 'flow',
                          pageIndex: pIdx,
                          blockId: blk.id,
                          openerEl: e.currentTarget,
                        });
                      }}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 text-[10px] text-slate-400 shrink-0">p. {pIdx + 1}</span>
                        <span className="font-semibold truncate">{specialSummary[blk.type]}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(blk.type === 'table' ||
                          blk.type === 'equation' ||
                          blk.type === 'bibliography' ||
                          blk.type === 'glossary') && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedBlockId(blk.id);
                              setSelectedElementIds([]);
                              setActiveModal(
                                blk.type === 'table'
                                  ? 'table-edit'
                                  : blk.type === 'equation'
                                  ? 'equation'
                                  : 'notes-biblio'
                              );
                            }}
                            className="px-2 py-1 rounded border border-blue-500 text-blue-600 font-semibold hover:bg-blue-50"
                          >
                            Éditer
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteBlock(blk.id);
                          }}
                          className="p-1 rounded text-rose-600 hover:bg-rose-50"
                          title="Supprimer ce bloc"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }
                return (
                  <div
                    key={blk.id}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedBlockId(blk.id);
                      setSelectedElementIds([]);
                      openGlobalContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        kind: 'flow',
                        pageIndex: pIdx,
                        blockId: blk.id,
                        openerEl: e.currentTarget,
                      });
                    }}
                    className="group flex items-start gap-3"
                  >
                    <span className="w-10 text-[10px] text-slate-400 pt-2 shrink-0">p. {pIdx + 1}</span>
                    {blk.type === 'list-item' && (
                      <span className="pt-2 text-xs font-bold text-slate-600 shrink-0">
                        {listMarkers[blk.id] || '•'}
                      </span>
                    )}
                    <textarea
                      value={getPlainTextFromRuns(blk.runs)}
                      rows={Math.max(1, Math.ceil(getPlainTextFromRuns(blk.runs).length / 75))}
                      onFocus={() => {
                        setSelectedBlockId(blk.id);
                        setSelectedElementIds([]);
                      }}
                      onChange={(e) => {
                        updateBlock(
                          blk.id,
                          { runs: replaceRunsPreservingFirstStyle(blk.runs, e.target.value) },
                          'Saisie flux'
                        );
                      }}
                      style={{
                        fontSize:
                          blk.type === 'heading'
                            ? `${Math.max(13, Math.round(18 * preferences.zoom))}px`
                            : `${Math.max(10, Math.round(14 * preferences.zoom))}px`,
                      }}
                      className={`flex-1 bg-transparent outline-none focus:bg-blue-50/40 rounded p-1.5 resize-none ${
                        blk.type === 'heading' ? 'font-bold text-blue-900' : 'leading-relaxed'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          ) : preferences.viewMode === 'facing' ? (
            spreads.map((sp, rIdx) => (
              <div key={rIdx} className="flex items-start justify-center gap-1.5">
                {sp.left ? (
                  <PageSurface page={sp.left} zoom={preferences.zoom} onOpenContextMenu={openGlobalContextMenu} />
                ) : (
                  <div style={{ width: mmToPx(sp.right?.widthMm ?? 210, preferences.zoom) }} className="no-print" />
                )}
                {sp.right && <PageSurface page={sp.right} zoom={preferences.zoom} onOpenContextMenu={openGlobalContextMenu} />}
              </div>
            ))
          ) : preferences.viewMode === 'grid' ? (
            <div className="w-full flex flex-wrap justify-center gap-6">
              {layout.pages.map((page) => (
                <PageSurface key={page.id + page.pageIndex} page={page} zoom={preferences.zoom} onOpenContextMenu={openGlobalContextMenu} />
              ))}
            </div>
          ) : (
            layout.pages.map((page) => {
              const isMounted =
                !useVirtualization ||
                (page.pageIndex >= visibleWindow.start && page.pageIndex <= visibleWindow.end);
              if (!isMounted) {
                return (
                  <div
                    key={page.id + page.pageIndex}
                    id={`bs-page-${page.pageIndex}`}
                    onClick={() => setActivePageIndex(page.pageIndex)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setActivePageIndex(page.pageIndex);
                      openGlobalContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        kind: 'sheet',
                        pageIndex: page.pageIndex,
                        openerEl: e.currentTarget,
                      });
                    }}
                    style={{
                      width: mmToPx(page.widthMm, preferences.zoom),
                      height: mmToPx(page.heightMm, preferences.zoom),
                    }}
                    className="bg-white/75 rounded border border-slate-300 flex items-center justify-center text-xs text-slate-400 shrink-0"
                  >
                    Page {page.pageNumber} (défilement rapide…)
                  </div>
                );
              }
              return (
                <PageSurface
                  key={page.id + page.pageIndex}
                  page={page}
                  zoom={preferences.zoom}
                  onOpenContextMenu={openGlobalContextMenu}
                />
              );
            })
          )}
        </div>
      </div>
    </main>
  );
};
