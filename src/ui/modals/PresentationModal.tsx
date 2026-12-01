import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Columns, Maximize, Minimize, Minus, Play, Plus, RotateCcw, Square, X } from 'lucide-react';
import { clampZoom, MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from '../../core/layout/units';
import { useBookStudio } from '../../state/useBookStudio';
import { useFullscreen } from '../components/useFullscreen';
import { PageSurface } from '../editor/PageSurface';

export const PresentationModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { layout, activePageIndex, showToast } = useBookStudio();
  const { isFullscreen, toggleFullscreen } = useFullscreen(showToast);
  const [slideIdx, setSlideIdx] = useState(activePageIndex);
  const [doublePage, setDoublePage] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [previewZoom, setPreviewZoom] = useState<number | null>(null);

  const visiblePages = layout.pages.filter((p) => !p.meta?.isHidden);
  const total = visiblePages.length;
  const current = visiblePages[slideIdx] ?? visiblePages[0];
  const partner = doublePage ? visiblePages[slideIdx + 1] : undefined;
  const defaultZoom = doublePage ? 0.62 : 0.78;
  const effectiveZoom = previewZoom ?? defaultZoom;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === ' ') {
        setSlideIdx((i) => Math.min(total - 1, i + (doublePage ? 2 : 1)));
      }
      if (e.key === 'ArrowLeft') {
        setSlideIdx((i) => Math.max(0, i - (doublePage ? 2 : 1)));
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        setPreviewZoom((z) => clampZoom((z ?? defaultZoom) + ZOOM_STEP));
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        setPreviewZoom((z) => clampZoom((z ?? defaultZoom) - ZOOM_STEP));
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        setPreviewZoom(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, total, doublePage, defaultZoom]);

  useEffect(() => {
    if (!autoPlay) return;
    const t = setInterval(() => {
      setSlideIdx((i) => (i + 1 < total ? i + 1 : 0));
    }, 4500);
    return () => clearInterval(t);
  }, [autoPlay, total]);

  const transitionCls =
    current?.meta?.transition === 'fade'
      ? 'bs-anim-fade'
      : current?.meta?.transition === 'slide'
      ? 'bs-anim-slide-left'
      : current?.meta?.transition === 'zoom'
      ? 'bs-anim-zoom'
      : '';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col">
      <div className="px-5 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2 text-xs">
        <div className="font-bold">
          Mode Présentation — Page {slideIdx + 1} / {total}
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-1.5 py-0.5">
            <button
              type="button"
              aria-label="Dézoomer la présentation"
              title="Dézoomer"
              disabled={effectiveZoom <= MIN_ZOOM + 0.001}
              onClick={() => setPreviewZoom((z) => clampZoom((z ?? defaultZoom) - ZOOM_STEP))}
              className="p-1 rounded hover:bg-slate-700 disabled:opacity-35"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 font-semibold min-w-[42px] text-center">
              {Math.round(effectiveZoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoomer la présentation"
              title="Zoomer"
              disabled={effectiveZoom >= MAX_ZOOM - 0.001}
              onClick={() => setPreviewZoom((z) => clampZoom((z ?? defaultZoom) + ZOOM_STEP))}
              className="p-1 rounded hover:bg-slate-700 disabled:opacity-35"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Réinitialiser le zoom de la présentation"
              title="Réinitialiser le zoom"
              onClick={() => setPreviewZoom(null)}
              className="p-1 rounded hover:bg-slate-700"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
          <button
            onClick={() => setDoublePage(!doublePage)}
            className={`px-3 py-1.5 rounded-lg border border-slate-700 flex items-center gap-1.5 ${
              doublePage ? 'bg-blue-600 border-blue-500' : ''
            }`}
          >
            <Columns className="w-3.5 h-3.5" /> Double page
          </button>
          <button
            onClick={() => setAutoPlay(!autoPlay)}
            className={`px-3 py-1.5 rounded-lg border border-slate-700 flex items-center gap-1.5 ${
              autoPlay ? 'bg-emerald-600 border-emerald-500' : ''
            }`}
          >
            {autoPlay ? <Square className="w-3 h-3" /> : <Play className="w-3.5 h-3.5" />}
            {autoPlay ? 'Arrêter auto' : 'Diaporama auto'}
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className={`px-3 py-1.5 rounded-lg border border-slate-700 flex items-center gap-1.5 ${
              isFullscreen ? 'bg-blue-600 border-blue-500' : ''
            }`}
          >
            {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
            {isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
          </button>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 overflow-auto relative">
        <button
          onClick={() => setSlideIdx((i) => Math.max(0, i - (doublePage ? 2 : 1)))}
          disabled={slideIdx === 0}
          className="absolute left-4 z-10 p-3 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-25"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <div key={slideIdx} className={`flex items-center gap-4 ${transitionCls}`}>
          {current && <PageSurface page={current} zoom={effectiveZoom} interactive={false} />}
          {partner && <PageSurface page={partner} zoom={effectiveZoom} interactive={false} />}
        </div>

        <button
          onClick={() => setSlideIdx((i) => Math.min(total - 1, i + (doublePage ? 2 : 1)))}
          disabled={slideIdx >= total - 1}
          className="absolute right-4 z-10 p-3 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-25"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
