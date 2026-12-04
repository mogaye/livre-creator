import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Clock,
  Download,
  History,
  LayoutTemplate,
  Loader2,
  Maximize,
  MessageSquare,
  Minimize,
  Play,
  Printer,
  Redo2,
  Save,
  Settings,
  Undo2,
} from 'lucide-react';
import { useBookStudio } from '../../state/useBookStudio';
import { useFullscreen } from '../components/useFullscreen';
import { Ribbon } from './Ribbon';

export const TopBar: React.FC = () => {
  const {
    doc,
    returnToDashboard,
    autoSaveStatus,
    lastSavedAt,
    saveNow,
    mutateDoc,
    undo,
    redo,
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    setActiveModal,
    showToast,
  } = useBookStudio();

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(doc.title);
  const { isFullscreen, toggleFullscreen } = useFullscreen(showToast);
  const ribbonScrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    if (!editingTitle) {
      setTitleDraft(doc.title);
    }
  }, [doc.title, editingTitle]);

  const syncRibbonOverflow = () => {
    const el = ribbonScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    syncRibbonOverflow();
    window.addEventListener('resize', syncRibbonOverflow);
    return () => window.removeEventListener('resize', syncRibbonOverflow);
  }, [doc.category]);

  const nudgeRibbon = (dir: -1 | 1) => {
    ribbonScrollRef.current?.scrollBy({ left: dir * 160, behavior: 'smooth' });
  };

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== doc.title) {
      mutateDoc((prev) => ({ ...prev, title: trimmed, cover: { ...prev.cover, title: trimmed } }), 'Renommer document');
    }
  };

  const unresolvedComments = doc.comments.filter((c) => !c.resolved).length;

  return (
    <header className="no-print h-9 sm:h-10 border-b bs-edit-bar px-2 flex items-center gap-1.5 select-none shrink-0">
      {/* Bord gauche : Retour + Logo + Titre + statut discret */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => void returnToDashboard()}
          title="Retour au tableau de bord (sauvegarde automatique conservée)"
          aria-label="Retour au tableau de bord"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center justify-center shrink-0 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>

        <div className="w-6 h-6 rounded-lg bs-edit-primary font-bold text-[10px] flex items-center justify-center shrink-0">
          B
        </div>

        {editingTitle ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') {
                setTitleDraft(doc.title);
                setEditingTitle(false);
              }
            }}
            className="px-1.5 py-0.5 text-[11px] font-semibold rounded bs-edit-inset border-blue-500 outline-none min-w-[80px] max-w-[145px]"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setTitleDraft(doc.title);
              setEditingTitle(true);
            }}
            title={`${doc.title} — Cliquer pour renommer`}
            className="text-[11px] font-semibold whitespace-nowrap max-w-[125px] truncate hover:text-blue-600 px-1.5 py-0.5 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 transition shrink-0"
          >
            {doc.title}
          </button>
        )}

        <button
          type="button"
          onClick={() => void saveNow()}
          title={
            autoSaveStatus === 'saving'
              ? 'Sauvegarde en cours…'
              : autoSaveStatus === 'dirty'
              ? 'Modifications non enregistrées — cliquer pour sauvegarder'
              : lastSavedAt
              ? `Enregistré à ${new Date(lastSavedAt).toLocaleTimeString('fr-FR')} — cliquer pour sauvegarder`
              : 'Enregistré — cliquer pour sauvegarder'
          }
          aria-label="État de la sauvegarde"
          className="w-6 h-6 rounded-lg flex items-center justify-center hover:bg-white/60 dark:hover:bg-white/10 shrink-0 transition"
        >
          {autoSaveStatus === 'saving' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--bs-muted)]" />
          ) : autoSaveStatus === 'dirty' ? (
            <Clock className="w-3.5 h-3.5 text-amber-500" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--bs-muted)]" />
          )}
        </button>
      </div>

      {/* Une seule ligne : Onglets du ruban + Couverture collé à Exportation + Coller texte */}
      <div className="min-w-0 flex-1 flex items-center gap-0.5">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => nudgeRibbon(-1)}
            aria-label="Faire défiler les onglets à gauche"
            className="w-5 h-6 rounded hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-muted)] flex items-center justify-center shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}
        <div
          ref={ribbonScrollRef}
          onScroll={syncRibbonOverflow}
          className="min-w-0 flex-1 flex items-center gap-1 overflow-x-auto bs-no-scrollbar py-0.5"
        >
          <Ribbon />

          <button
            type="button"
            onClick={() => setActiveModal('cover-studio')}
            title="Studio de couverture (1re, dos, 4e, ISBN)"
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold leading-tight bs-edit-btn text-[var(--bs-text)] whitespace-nowrap shrink-0"
          >
            <LayoutTemplate className="w-3 h-3 shrink-0 text-[var(--bs-muted)]" />
            <span>Couverture</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('paste-book')}
            title={
              doc.category === 'litterature'
                ? 'Coller un texte dans le roman (gras, italique, souligné, retours à la ligne)'
                : 'Coller un texte directement dans le livre (gras, italique, souligné, retours à la ligne)'
            }
            aria-label="Coller un texte dans le livre"
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold leading-tight bs-edit-btn text-[var(--bs-text)] whitespace-nowrap shrink-0"
          >
            <ClipboardPaste className="w-3 h-3 shrink-0 text-[var(--bs-muted)]" />
            <span>{doc.category === 'litterature' ? 'Coller roman' : 'Coller texte'}</span>
          </button>
        </div>
        {canScrollRight && (
          <button
            type="button"
            onClick={() => nudgeRibbon(1)}
            aria-label="Faire défiler les onglets à droite"
            className="w-5 h-6 rounded hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-muted)] flex items-center justify-center shrink-0"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Bord droit : Actions compactes hiérarchisées */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => void saveNow()}
          title="Enregistrer maintenant (Ctrl+S)"
          aria-label="Enregistrer maintenant"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center justify-center shrink-0 transition"
        >
          <Save className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          title={undoLabel ? `Annuler : ${undoLabel} (Ctrl+Z)` : 'Annuler (Ctrl+Z)'}
          aria-label="Annuler"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-text)] disabled:opacity-30 flex items-center justify-center shrink-0 transition"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          title={redoLabel ? `Rétablir : ${redoLabel} (Ctrl+Y)` : 'Rétablir (Ctrl+Y)'}
          aria-label="Rétablir"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-text)] disabled:opacity-30 flex items-center justify-center shrink-0 transition"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('history')}
          title="Historique des modifications et versions"
          aria-label="Historique des modifications"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center justify-center shrink-0 transition"
        >
          <History className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          title={
            isFullscreen
              ? 'Quitter le mode plein écran'
              : 'Plein écran navigateur (sans barre de recherche / d’adresse)'
          }
          aria-label={isFullscreen ? 'Quitter le mode plein écran' : 'Plein écran sans barre de recherche'}
          className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 transition ${
            isFullscreen
              ? 'bs-edit-primary'
              : 'hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
          }`}
        >
          {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('presentation')}
          title="Mode présentation plein écran & lecture 3D"
          aria-label="Mode présentation"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center justify-center shrink-0 transition"
        >
          <Play className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('notes-biblio')}
          title="Commentaires, notes & bibliographie"
          aria-label="Commentaires, notes et bibliographie"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-muted)] hover:text-[var(--bs-text)] relative flex items-center justify-center shrink-0 transition"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          {unresolvedComments > 0 && (
            <span className="absolute -top-0.5 -right-0.5 text-[9px] font-bold px-1 leading-tight rounded-full bg-amber-500 text-white">
              {unresolvedComments}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          title="Imprimer (Ctrl+P)"
          aria-label="Imprimer"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center justify-center shrink-0 transition"
        >
          <Printer className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('export')}
          title="Exporter le document"
          aria-label="Exporter"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bs-edit-primary flex items-center justify-center shrink-0 transition"
        >
          <Download className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('preferences')}
          title="Paramètres et préférences"
          aria-label="Paramètres et préférences"
          className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg hover:bg-white/75 dark:hover:bg-white/10 text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center justify-center shrink-0 transition"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
