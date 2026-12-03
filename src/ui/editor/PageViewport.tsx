import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, RotateCcw, RotateCw, Trash2 } from 'lucide-react';
import type { PageFormatKey } from '../../core/model/types';
import { getPlainTextFromRuns } from '../../core/layout/paginator';
import { computeListMarkersMap } from '../../core/editorial/editorialTools';
import { replaceRunsPreservingFirstStyle } from '../../core/editorial/formatting';
import {
  buildSectionFormatPatch,
  computeFitZoom,
  MAX_ZOOM,
  MIN_ZOOM,
  mmToPt,
  mmToPx,
  PAGE_FORMAT_GROUPS,
  PAGE_FORMATS,
  ZOOM_PRESETS,
} from '../../core/layout/units';
import { useBookStudio } from '../../state/useBookStudio';
import { PageSurface } from './PageSurface';

/**
 * Zone centrale de création avec virtualisation intelligente pour supporter 100-500+ pages,
 * règles graduées, zoom/dézoom interactif, mode page seule / vis-à-vis / grille / flux continu.
 */
export const PageViewport: React.FC = () => {
  const {
    doc,
    layout,
    preferences,
    setZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    activePageIndex,
    setActivePageIndex,
    setSelectedBlockId,
    setSelectedElementIds,
    mutateDoc,
    updateBlock,
    deleteBlock,
    setActiveModal,
  } = useBookStudio();

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef(preferences.zoom);
  zoomRef.current = preferences.zoom;
  const [visibleWindow, setVisibleWindow] = useState({ start: 0, end: 8 });
  const listMarkers = useMemo(() => computeListMarkersMap(doc.flow), [doc.flow]);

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
  const activeSection = doc.sections.find((s) => s.id === activePage?.sectionId) ?? doc.sections[0];

  const formatRulerTick = (cm: number) => {
    if (preferences.unit === 'cm') return cm;
    if (preferences.unit === 'pt') return Math.round(mmToPt(cm * 10));
    return cm * 10;
  };

  const rulerStepCm = preferences.zoom < 0.45 ? 5 : preferences.zoom < 0.7 ? 2 : 1;
  const zoomPct = Math.round(preferences.zoom * 100);
  const presetValues = useMemo(() => {
    const base = new Set<number>(ZOOM_PRESETS.map((z) => Math.round(z * 100)));
    base.add(zoomPct);
    return Array.from(base).sort((a, b) => a - b);
  }, [zoomPct]);

  const handleFitWidth = () => {
    const containerWidth = scrollRef.current?.clientWidth ?? 900;
    const fit = computeFitZoom(containerWidth, activePage?.widthMm ?? 210, preferences.viewMode);
    setZoom(fit);
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 bs-edit-canvas relative overflow-hidden">
      {/* Règle horizontale graduée (mm, cm ou pt) */}
      {preferences.showRulers && preferences.viewMode !== 'flow' && activePage && (
        <div
          data-testid="bs-ruler"
          data-unit={preferences.unit}
          className="no-print h-5 border-b bs-edit-bar flex items-center overflow-hidden shrink-0 select-none"
        >
          <span className="w-8 shrink-0 text-center text-[8.5px] font-bold uppercase text-[var(--bs-muted)] border-r border-[var(--bs-border)] h-full flex items-center justify-center">
            {preferences.unit}
          </span>
          <div className="flex-1 min-w-0 h-full flex items-center justify-center overflow-hidden px-4">
            <div
              style={{ width: mmToPx(activePage.widthMm, preferences.zoom) }}
              className="relative h-full border-x border-[var(--bs-border)] text-[8.5px] text-[var(--bs-muted)]/75 shrink-0"
            >
              {Array.from({ length: Math.floor(activePage.widthMm / 10) + 1 }, (_, cm) =>
                cm % rulerStepCm === 0 ? (
                  <div
                    key={cm}
                    style={{ left: mmToPx(cm * 10, preferences.zoom) }}
                    className="absolute bottom-0 h-2 border-l border-slate-300 dark:border-slate-600 pl-0.5 leading-none"
                  >
                    {formatRulerTick(cm)}
                  </div>
                ) : null
              )}
            </div>
          </div>
        </div>
      )}

      {/* Zone de défilement des pages */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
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
            className="bg-white text-slate-900 rounded-xl shadow-lg p-8 space-y-3 shrink-0 transition-[width] duration-150"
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
                  <div key={blk.id} className="my-3 flex items-center gap-2 text-[11px] text-slate-500">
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
                <div key={blk.id} className="group flex items-start gap-3">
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
                <PageSurface page={sp.left} zoom={preferences.zoom} />
              ) : (
                <div style={{ width: mmToPx(sp.right?.widthMm ?? 210, preferences.zoom) }} className="no-print" />
              )}
              {sp.right && <PageSurface page={sp.right} zoom={preferences.zoom} />}
            </div>
          ))
        ) : preferences.viewMode === 'grid' ? (
          <div className="w-full flex flex-wrap justify-center gap-6">
            {layout.pages.map((page) => (
              <PageSurface key={page.id + page.pageIndex} page={page} zoom={preferences.zoom} />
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
            return <PageSurface key={page.id + page.pageIndex} page={page} zoom={preferences.zoom} />;
          })
        )}
      </div>

      {/* Barre d'état inférieure avec format de page et contrôle zoom / dézoom */}
      <footer className="no-print h-10 border-t bs-edit-bar px-3 sm:px-5 flex items-center justify-between gap-2 text-xs text-[var(--bs-muted)] shrink-0 overflow-x-auto bs-no-scrollbar">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="whitespace-nowrap font-editorial-mono shrink-0">
            Page <strong className="text-[var(--bs-text)]">{activePageIndex + 1}</strong> / {layout.pages.length}
          </span>
          {activePage && activeSection && (
            <div className="flex items-center gap-1 bs-edit-inset rounded-xl px-2 py-0.5 shrink-0">
              <select
                aria-label="Format de page"
                title="Changer le format de la page"
                value={activeSection.format}
                onChange={(e) => {
                  const nextFmt = e.target.value as PageFormatKey;
                  const patch = buildSectionFormatPatch(nextFmt, activeSection);
                  mutateDoc(
                    (prev) => ({
                      ...prev,
                      sections: prev.sections.map((s) => (s.id === activeSection.id ? { ...s, ...patch } : s)),
                    }),
                    `Format ${PAGE_FORMATS[nextFmt].shortLabel}`
                  );
                }}
                className="bg-transparent text-[11px] font-semibold text-[var(--bs-text)] outline-none cursor-pointer max-w-[140px] sm:max-w-[180px]"
              >
                {PAGE_FORMAT_GROUPS.map((grp) => (
                  <optgroup key={grp.label} label={grp.label}>
                    {grp.keys.map((k) => (
                      <option key={k} value={k}>
                        {PAGE_FORMATS[k].label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button
                type="button"
                aria-label="Orientation de la page"
                title={
                  activeSection.orientation === 'portrait'
                    ? 'Orientation Portrait — cliquer pour passer en Paysage'
                    : 'Orientation Paysage — cliquer pour passer en Portrait'
                }
                onClick={() => {
                  const nextOrientation = activeSection.orientation === 'portrait' ? 'landscape' : 'portrait';
                  mutateDoc(
                    (prev) => ({
                      ...prev,
                      sections: prev.sections.map((s) =>
                        s.id === activeSection.id ? { ...s, orientation: nextOrientation } : s
                      ),
                    }),
                    `Orientation ${nextOrientation === 'portrait' ? 'portrait' : 'paysage'}`
                  );
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[var(--bs-surface)] text-[10.5px] font-medium text-[var(--bs-text)] transition"
              >
                <RotateCw className="w-3 h-3" />
                <span className="hidden md:inline">
                  {activeSection.orientation === 'portrait' ? 'Portrait' : 'Paysage'}
                </span>
              </button>
              <span className="hidden lg:inline text-[10.5px] text-[var(--bs-muted)] pl-1 border-l border-[var(--bs-border)] whitespace-nowrap">
                {activePage.widthMm} × {activePage.heightMm} mm · {activePage.columns} col.
              </span>
            </div>
          )}
          <span className="hidden xl:inline truncate max-w-[200px]">{activePage?.activeChapterTitle}</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="hidden lg:inline whitespace-nowrap font-editorial-mono">{layout.wordCount} mots</span>
          <span className="hidden 2xl:inline whitespace-nowrap font-editorial-mono">{layout.characterCount} caractères</span>

          <div
            role="group"
            aria-label="Contrôles de zoom de la feuille"
            className="flex items-center gap-1 bs-edit-inset rounded-xl px-1.5 py-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => zoomOut()}
              disabled={preferences.zoom <= MIN_ZOOM + 0.001}
              aria-label="Dézoomer"
              title="Dézoomer (Ctrl+-)"
              className="p-1 rounded-lg hover:bg-white/80 dark:hover:bg-white/10 text-[var(--bs-text)] disabled:opacity-35 disabled:cursor-not-allowed transition"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <input
              type="range"
              aria-label="Niveau de zoom"
              title={`Zoom : ${zoomPct}%`}
              min={Math.round(MIN_ZOOM * 100)}
              max={Math.round(MAX_ZOOM * 100)}
              step={5}
              value={zoomPct}
              onChange={(e) => setZoom(Number(e.target.value) / 100)}
              className="hidden sm:block w-16 md:w-20 accent-blue-600 cursor-pointer"
            />

            <button
              type="button"
              onClick={() => zoomIn()}
              disabled={preferences.zoom >= MAX_ZOOM - 0.001}
              aria-label="Zoomer"
              title="Zoomer (Ctrl++)"
              className="p-1 rounded-lg hover:bg-white/80 dark:hover:bg-white/10 text-[var(--bs-text)] disabled:opacity-35 disabled:cursor-not-allowed transition"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            <select
              aria-label="Préréglages de zoom"
              title="Choisir un niveau de zoom"
              value={zoomPct}
              onChange={(e) => setZoom(Number(e.target.value) / 100)}
              className="px-1.5 py-0.5 rounded-lg bs-edit-btn text-[11px] font-semibold text-[var(--bs-text)] outline-none cursor-pointer"
            >
              {presetValues.map((pct) => (
                <option key={pct} value={pct}>
                  {pct}%
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => resetZoom()}
              aria-label="Réinitialiser le zoom à 100%"
              title="Taille réelle 100% (Ctrl+0)"
              className={`hidden md:inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[11px] font-medium transition ${
                zoomPct === 100
                  ? 'bs-edit-primary'
                  : 'hover:bg-white/80 dark:hover:bg-white/10 text-[var(--bs-text)]'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              100%
            </button>

            <button
              type="button"
              onClick={handleFitWidth}
              aria-label="Ajuster la feuille à la largeur"
              title="Ajuster la feuille à la largeur de l'écran"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium hover:bg-white/80 dark:hover:bg-white/10 text-[var(--bs-text)] transition"
            >
              <Maximize2 className="w-3 h-3" />
              Ajuster
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
};

