import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Columns, Maximize, Minimize, Play, Square, X } from 'lucide-react';
import { useBookStudio } from '../../state/useBookStudio';
import { useFullscreen } from '../components/useFullscreen';
import { PageSurface } from '../editor/PageSurface';

export const PresentationModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { layout, activePageIndex, showToast } = useBookStudio();
  const { isFullscreen, toggleFullscreen } = useFullscreen(showToast);
  const [slideIdx, setSlideIdx] = useState(activePageIndex);
  const [doublePage, setDoublePage] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);

  const visiblePages = layout.pages.filter((p) => !p.meta?.isHidden);
  const total = visiblePages.length;
  const current = visiblePages[slideIdx] ?? visiblePages[0];
  const partner = doublePage ? visiblePages[slideIdx + 1] : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === ' ') {
        setSlideIdx((i) => Math.min(total - 1, i + (doublePage ? 2 : 1)));
      }
      if (e.key === 'ArrowLeft') {
        setSlideIdx((i) => Math.max(0, i - (doublePage ? 2 : 1)));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, total, doublePage]);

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
      <div className="px-5 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-xs">
        <div className="font-bold">
          Mode Présentation — Page {slideIdx + 1} / {total}
        </div>
        <div className="flex items-center gap-2">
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
          {current && <PageSurface page={current} zoom={doublePage ? 0.62 : 0.78} interactive={false} />}
          {partner && <PageSurface page={partner} zoom={0.62} interactive={false} />}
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
