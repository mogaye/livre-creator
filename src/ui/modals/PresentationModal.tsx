import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns,
  Maximize,
  Minimize,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import { clampZoom, MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from '../../core/layout/units';
import { useBookStudio } from '../../state/useBookStudio';
import { useFullscreen } from '../components/useFullscreen';
import { PageSurface } from '../editor/PageSurface';

export const PresentationModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { layout, activePageIndex, showToast } = useBookStudio();
  const { isFullscreen, toggleFullscreen } = useFullscreen(showToast);
  const [slideIdx, setSlideIdx] = useState(activePageIndex);
  const [doublePage, setDoublePage] = useState(false);
  const [book3dMode, setBook3dMode] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [previewZoom, setPreviewZoom] = useState<number | null>(null);

  const visiblePages = layout.pages.filter((p) => !p.meta?.isHidden);
  const total = visiblePages.length;
  const effectiveDouble = doublePage || book3dMode;
  const current = visiblePages[slideIdx] ?? visiblePages[0];
  const partner = effectiveDouble ? visiblePages[slideIdx + 1] : undefined;
  const defaultZoom = effectiveDouble ? 0.62 : 0.78;
  const effectiveZoom = previewZoom ?? defaultZoom;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === ' ') {
        setSlideIdx((i) => Math.min(total - 1, i + (effectiveDouble ? 2 : 1)));
      }
      if (e.key === 'ArrowLeft') {
        setSlideIdx((i) => Math.max(0, i - (effectiveDouble ? 2 : 1)));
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
  }, [onClose, total, effectiveDouble, defaultZoom]);

  useEffect(() => {
    if (!autoPlay) return;
    const t = setInterval(() => {
      setSlideIdx((i) => (i + (effectiveDouble ? 2 : 1) < total ? i + (effectiveDouble ? 2 : 1) : 0));
    }, 4500);
    return () => clearInterval(t);
  }, [autoPlay, total, effectiveDouble]);

  const transitionCls = book3dMode
    ? 'bs-anim-page-flip'
    : current?.meta?.transition === 'fade'
    ? 'bs-anim-fade'
    : current?.meta?.transition === 'slide'
    ? 'bs-anim-slide-left'
    : current?.meta?.transition === 'zoom'
    ? 'bs-anim-zoom'
    : '';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-xl text-white flex flex-col">
      <div className="px-5 py-3 bg-slate-900/75 backdrop-blur-xl border-b border-white/10 shadow-lg flex items-center justify-between gap-2 text-xs">
        <div className="font-bold">
          Mode Présentation — Page {slideIdx + 1} / {total}
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/8 backdrop-blur-md px-1.5 py-0.5 shadow-inner">
            <button
              type="button"
              aria-label="Dézoomer la présentation"
              title="Dézoomer"
              disabled={effectiveZoom <= MIN_ZOOM + 0.001}
              onClick={() => setPreviewZoom((z) => clampZoom((z ?? defaultZoom) - ZOOM_STEP))}
              className="p-1 rounded-lg hover:bg-white/15 disabled:opacity-35"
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
              className="p-1 rounded-lg hover:bg-white/15 disabled:opacity-35"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Réinitialiser le zoom de la présentation"
              title="Réinitialiser le zoom"
              onClick={() => setPreviewZoom(null)}
              className="p-1 rounded-lg hover:bg-white/15"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setBook3dMode(false);
              setDoublePage(!doublePage);
            }}
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition ${
              doublePage && !book3dMode
                ? 'bs-win-primary border-white/25'
                : 'border-white/15 bg-white/8 hover:bg-white/15'
            }`}
          >
            <Columns className="w-3.5 h-3.5" /> Double page
          </button>
          <button
            type="button"
            onClick={() => setBook3dMode((v) => !v)}
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition ${
              book3dMode
                ? 'bs-win-primary border-white/25'
                : 'border-white/15 bg-white/8 hover:bg-white/15'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Livre ouvert 3D
          </button>
          <button
            type="button"
            onClick={() => setAutoPlay(!autoPlay)}
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition ${
              autoPlay
                ? 'bg-emerald-600 border-emerald-400/50 shadow-lg'
                : 'border-white/15 bg-white/8 hover:bg-white/15'
            }`}
          >
            {autoPlay ? <Square className="w-3 h-3" /> : <Play className="w-3.5 h-3.5" />}
            {autoPlay ? 'Arrêter auto' : 'Diaporama auto'}
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition ${
              isFullscreen
                ? 'bs-win-primary border-white/25'
                : 'border-white/15 bg-white/8 hover:bg-white/15'
            }`}
          >
            {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
            {isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la présentation"
            className="p-1.5 rounded-xl border border-white/15 bg-white/8 hover:bg-white/15"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        className={`flex-1 flex items-center justify-center p-6 overflow-auto relative ${
          book3dMode ? 'bs-book3d-stage' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => setSlideIdx((i) => Math.max(0, i - (effectiveDouble ? 2 : 1)))}
          disabled={slideIdx === 0}
          aria-label="Page précédente"
          className="absolute left-4 z-10 p-3 rounded-2xl border border-white/20 bg-white/12 backdrop-blur-md shadow-xl hover:bg-white/20 disabled:opacity-25 transition"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        {book3dMode ? (
          <div
            key={slideIdx}
            data-testid="bs-book3d-spread"
            className={`bs-book3d-spread ${transitionCls}`}
          >
            <div className="bs-book3d-stack-left rounded-l-sm overflow-hidden">
              {current && <PageSurface page={current} zoom={effectiveZoom} interactive={false} />}
            </div>
            <div className="bs-book3d-spine" aria-hidden="true" />
            <div className="bs-book3d-stack-right rounded-r-sm overflow-hidden bg-white">
              {partner ? (
                <PageSurface page={partner} zoom={effectiveZoom} interactive={false} />
              ) : (
                <div
                  style={{
                    width: `${Math.round((current?.widthMm ?? 210) * 3.779527559 * effectiveZoom)}px`,
                    height: `${Math.round((current?.heightMm ?? 297) * 3.779527559 * effectiveZoom)}px`,
                  }}
                  className="bg-[#fdfcf9] flex items-center justify-center text-xs text-slate-400 italic"
                >
                  Fin de l’ouvrage
                </div>
              )}
            </div>
          </div>
        ) : (
          <div key={slideIdx} className={`flex items-center gap-4 ${transitionCls}`}>
            {current && <PageSurface page={current} zoom={effectiveZoom} interactive={false} />}
            {partner && <PageSurface page={partner} zoom={effectiveZoom} interactive={false} />}
          </div>
        )}

        <button
          type="button"
          onClick={() => setSlideIdx((i) => Math.min(total - 1, i + (effectiveDouble ? 2 : 1)))}
          disabled={slideIdx >= total - 1}
          aria-label="Page suivante"
          className="absolute right-4 z-10 p-3 rounded-2xl border border-white/20 bg-white/12 backdrop-blur-md shadow-xl hover:bg-white/20 disabled:opacity-25 transition"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
