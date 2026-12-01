import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getPlainTextFromRuns } from '../../core/layout/paginator';
import { mmToPx } from '../../core/layout/units';
import { useBookStudio } from '../../state/useBookStudio';
import { PageSurface } from './PageSurface';

/**
 * Zone centrale de création avec virtualisation intelligente pour supporter 100-500+ pages,
 * règles graduées, mode page seule / vis-à-vis / grille / flux continu.
 */
export const PageViewport: React.FC = () => {
  const {
    doc,
    layout,
    preferences,
    activePageIndex,
    setActivePageIndex,
    setSelectedBlockId,
    updateBlock,
  } = useBookStudio();

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [visibleWindow, setVisibleWindow] = useState({ start: 0, end: 8 });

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

  const handleScroll = () => {
    if (!useVirtualization || !scrollRef.current) return;
    const container = scrollRef.current;
    const estPagePx = mmToPx(layout.pages[0]?.heightMm ?? 297, preferences.zoom) + 32;
    const approxIdx = Math.max(0, Math.floor(container.scrollTop / Math.max(120, estPagePx)));
    const start = Math.max(0, approxIdx - 4);
    const end = Math.min(layout.pages.length - 1, approxIdx + 7);
    if (start !== visibleWindow.start || end !== visibleWindow.end) {
      setVisibleWindow({ start, end });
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

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-[var(--bs-canvas)] relative overflow-hidden">
      {/* Règle horizontale graduée (en mm ou cm) */}
      {preferences.showRulers && preferences.viewMode !== 'flow' && activePage && (
        <div className="no-print h-7 border-b border-[var(--bs-border)] bg-[var(--bs-surface)]/85 backdrop-blur-xs flex items-center justify-center px-8 overflow-hidden shrink-0 select-none">
          <div
            style={{ width: mmToPx(activePage.widthMm, preferences.zoom) }}
            className="relative h-full border-x border-[var(--bs-border)] text-[9px] text-[var(--bs-muted)]/80"
          >
            {Array.from({ length: Math.floor(activePage.widthMm / 10) + 1 }, (_, cm) => (
              <div
                key={cm}
                style={{ left: mmToPx(cm * 10, preferences.zoom) }}
                className="absolute bottom-0 h-2.5 border-l border-slate-300 dark:border-slate-600 pl-1 leading-none"
              >
                {preferences.unit === 'cm' ? cm : cm * 10}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Zone de défilement des pages */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="print-only-container flex-1 overflow-auto p-10 sm:p-14 flex flex-col items-center gap-10"
      >
        {preferences.viewMode === 'flow' ? (
          /* Mode Flux Continu (style Word brouillon/plan pour frappe longue) */
          <div className="w-full max-w-3xl bg-white text-slate-900 rounded-xl shadow-lg p-8 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-blue-600 border-b pb-2 mb-4">
              Mode Flux Continu — Rédaction rapide (pagination calculée en direct)
            </div>
            {doc.flow.map((blk) => {
              const pIdx = layout.blockPageMap[blk.id] ?? 0;
              if (blk.type === 'page-break' || blk.type === 'section-break') {
                return (
                  <div key={blk.id} className="my-3 flex items-center gap-2 text-[11px] text-slate-400">
                    <div className="flex-1 border-t border-dashed border-slate-300" />
                    <span>Saut ({blk.type === 'page-break' ? 'Page' : 'Section'})</span>
                    <div className="flex-1 border-t border-dashed border-slate-300" />
                  </div>
                );
              }
              return (
                <div key={blk.id} className="group flex items-start gap-3">
                  <span className="w-10 text-[10px] text-slate-400 pt-2 shrink-0">p. {pIdx + 1}</span>
                  <textarea
                    value={getPlainTextFromRuns(blk.runs)}
                    rows={Math.max(1, Math.ceil(getPlainTextFromRuns(blk.runs).length / 75))}
                    onFocus={() => setSelectedBlockId(blk.id)}
                    onChange={(e) => {
                      const r0 = blk.runs[0] ?? {};
                      updateBlock(blk.id, { runs: [{ ...r0, text: e.target.value }] }, 'Saisie flux');
                    }}
                    className={`flex-1 bg-transparent outline-none focus:bg-blue-50/40 rounded p-1.5 resize-none ${
                      blk.type === 'heading' ? 'font-bold text-lg text-blue-900' : 'text-sm leading-relaxed'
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
              <PageSurface key={page.id + page.pageIndex} page={page} zoom={Math.min(preferences.zoom, 0.52)} />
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

      {/* Barre d'état inférieure */}
      <footer className="no-print h-9 border-t border-[var(--bs-border)] bg-[var(--bs-surface)] px-6 flex items-center justify-between text-xs text-[var(--bs-muted)] shrink-0">
        <div className="flex items-center gap-4">
          <span>
            Page <strong className="text-[var(--bs-text)]">{activePageIndex + 1}</strong> / {layout.pages.length}
          </span>
          {activePage && (
            <span className="hidden sm:inline">
              {activePage.widthMm} × {activePage.heightMm} mm · {activePage.columns} col.
            </span>
          )}
          <span className="hidden md:inline truncate max-w-[260px]">{activePage?.activeChapterTitle}</span>
        </div>
        <div className="flex items-center gap-4">
          <span>{layout.wordCount} mots</span>
          <span className="hidden sm:inline">{layout.characterCount} caractères</span>
          <span className="px-2 py-0.5 rounded-md bg-[var(--bs-surface-alt)] font-medium text-[var(--bs-text)]">
            {Math.round(preferences.zoom * 100)}%
          </span>
        </div>
      </footer>
    </main>
  );
};
