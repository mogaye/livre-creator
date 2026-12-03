import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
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
import { BOOK_TYPE_PROFILES } from '../../core/editorial/bookTypeProfiles';
import { PROJECT_CATEGORIES } from '../../core/templates/templates';
import type { ProjectCategory } from '../../core/model/types';
import { useFullscreen } from '../components/useFullscreen';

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
    bookProfile,
    activeRibbonTab,
    setActiveRibbonTab,
    setLeftTab,
    setShowAllTools,
  } = useBookStudio();

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(doc.title);
  const { isFullscreen, toggleFullscreen } = useFullscreen(showToast);

  useEffect(() => {
    if (!editingTitle) {
      setTitleDraft(doc.title);
    }
  }, [doc.title, editingTitle]);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== doc.title) {
      mutateDoc((prev) => ({ ...prev, title: trimmed, cover: { ...prev.cover, title: trimmed } }), 'Renommer document');
    }
  };

  return (
    <header className="no-print h-12 border-b bs-edit-bar px-3 flex items-center justify-between gap-2 select-none shrink-0 overflow-hidden">
      {/* Gauche : Retour + Logo + Titre + Sauvegarde + Type d'ouvrage */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <button
          onClick={() => void returnToDashboard()}
          title="Retour au tableau de bord (sauvegarde automatique conservée)"
          className="p-1.5 rounded-xl bs-edit-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="w-7 h-7 rounded-xl bs-edit-primary font-bold text-xs flex items-center justify-center shrink-0">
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
            className="px-2.5 py-1 text-xs font-semibold rounded-xl bs-edit-inset border-blue-500 outline-none min-w-[90px] max-w-[180px]"
          />
        ) : (
          <button
            onClick={() => {
              setTitleDraft(doc.title);
              setEditingTitle(true);
            }}
            title={`${doc.title} — Cliquer pour renommer`}
            className="text-xs sm:text-sm font-semibold truncate min-w-0 max-w-[150px] xl:max-w-[200px] 2xl:max-w-[240px] hover:text-blue-600 px-2 py-1 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 transition shrink"
          >
            {doc.title}
          </button>
        )}

        <button
          type="button"
          onClick={() => void saveNow()}
          title={
            lastSavedAt
              ? `Sauvegarde auto à ${new Date(lastSavedAt).toLocaleTimeString('fr-FR')} — cliquer pour sauvegarder maintenant`
              : 'Sauvegarde automatique active — cliquer pour enregistrer maintenant'
          }
          className="hidden xl:inline-flex items-center gap-1 text-[11px] font-medium text-[var(--bs-muted)] px-2 py-1 rounded-full bs-edit-inset hover:text-[var(--bs-text)] whitespace-nowrap shrink-0 transition"
        >
          {autoSaveStatus === 'saving' ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin text-blue-600" /> Sauvegarde…
            </>
          ) : autoSaveStatus === 'dirty' ? (
            <>
              <Clock className="w-3 h-3 text-amber-500" /> Auto-save
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Enregistré
            </>
          )}
        </button>

        <select
          aria-label="Type d'ouvrage et interface"
          value={doc.category}
          onChange={(e) => {
            const nextCat = e.target.value as ProjectCategory;
            const nextProfile = BOOK_TYPE_PROFILES[nextCat];
            mutateDoc(
              (prev) => ({ ...prev, category: nextCat }),
              `Type d’ouvrage : ${nextProfile.workspaceLabel}`
            );
            setShowAllTools(false);
            setLeftTab(nextProfile.defaultLeftTab);
            setActiveRibbonTab(
              nextProfile.ribbonTabs.includes(activeRibbonTab) ? activeRibbonTab : 'accueil'
            );
            showToast(`Interface adaptée : ${nextProfile.workspaceLabel}`);
          }}
          title={`${bookProfile.workspaceLabel} — ${bookProfile.workspaceSubtitle}`}
          className="hidden md:inline-block min-w-0 w-auto max-w-[140px] xl:max-w-[175px] 2xl:max-w-[210px] text-[11px] font-medium px-2 py-1 rounded-xl bs-edit-inset text-[var(--bs-text)] outline-none cursor-pointer truncate shrink transition hover:border-blue-500"
        >
          {PROJECT_CATEGORIES.map((cat) => (
            <option
              key={cat.id}
              value={cat.id}
              className="bg-[var(--bs-surface)] text-[var(--bs-text)]"
            >
              {BOOK_TYPE_PROFILES[cat.id].workspaceLabel} · {cat.label}
            </option>
          ))}
        </select>
      </div>

      {/* Centre : Actions d'édition + Outils éditoriaux */}
      <div className="flex items-center gap-1 shrink-0">
        <div className="flex items-center gap-0.5 p-0.5 rounded-xl bs-edit-inset shrink-0">
          <button
            onClick={() => void saveNow()}
            title="Enregistrer maintenant (Ctrl+S)"
            className="p-1.5 rounded-lg hover:bg-white/80 dark:hover:bg-white/10 text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={undo}
            disabled={!canUndo}
            title={undoLabel ? `Annuler : ${undoLabel} (Ctrl+Z)` : 'Annuler (Ctrl+Z)'}
            className="p-1.5 rounded-lg hover:bg-white/80 dark:hover:bg-white/10 disabled:opacity-30 transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            title={redoLabel ? `Rétablir : ${redoLabel} (Ctrl+Y)` : 'Rétablir (Ctrl+Y)'}
            className="p-1.5 rounded-lg hover:bg-white/80 dark:hover:bg-white/10 disabled:opacity-30 transition"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setActiveModal('history')}
            title="Historique des modifications et versions"
            className="hidden md:flex items-center gap-1 px-1.5 py-1 rounded-lg text-xs font-medium hover:bg-white/80 dark:hover:bg-white/10 whitespace-nowrap shrink-0 transition"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden min-[1680px]:inline">Historique</span>
          </button>
        </div>

        <button
          onClick={() => setActiveModal('cover-studio')}
          title="Studio de couverture (1re, dos, 4e, ISBN)"
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-semibold bs-edit-btn text-indigo-700 dark:text-indigo-300 whitespace-nowrap shrink-0"
        >
          <LayoutTemplate className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">Couverture</span>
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
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-semibold bs-edit-btn text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0"
        >
          <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">
            {doc.category === 'litterature' ? 'Coller roman' : 'Coller texte'}
          </span>
        </button>
      </div>

      {/* Droite : Plein écran, Présentation, Notes, Imprimer, Export, Paramètres */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          title={
            isFullscreen
              ? 'Quitter le mode plein écran'
              : 'Plein écran navigateur (sans barre de recherche / d’adresse)'
          }
          aria-label={isFullscreen ? 'Quitter le mode plein écran' : 'Plein écran sans barre de recherche'}
          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition ${
            isFullscreen ? 'bs-edit-primary' : 'bs-edit-btn text-[var(--bs-text)]'
          }`}
        >
          {isFullscreen ? <Minimize className="w-3.5 h-3.5 shrink-0" /> : <Maximize className="w-3.5 h-3.5 shrink-0" />}
          <span className="hidden min-[1680px]:inline">{isFullscreen ? 'Quitter écran' : 'Plein écran'}</span>
        </button>

        <button
          onClick={() => setActiveModal('presentation')}
          title="Mode présentation plein écran"
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-medium bs-edit-btn whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span className="hidden xl:inline">Présenter</span>
        </button>

        <button
          onClick={() => setActiveModal('notes-biblio')}
          title="Commentaires, notes & bibliographie"
          className="hidden sm:flex items-center gap-1 p-1.5 rounded-xl text-xs bs-edit-btn relative shrink-0"
        >
          <MessageSquare className="w-3.5 h-3.5 text-[var(--bs-muted)]" />
          {doc.comments.filter((c) => !c.resolved).length > 0 && (
            <span className="text-[10px] font-bold px-1 rounded-full bg-amber-500 text-white">
              {doc.comments.filter((c) => !c.resolved).length}
            </span>
          )}
        </button>

        <button
          onClick={() => window.print()}
          title="Imprimer (Ctrl+P)"
          className="hidden sm:flex p-1.5 rounded-xl bs-edit-btn text-[var(--bs-muted)] shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setActiveModal('export')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bs-edit-primary text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          Exporter
        </button>

        <button
          onClick={() => setActiveModal('preferences')}
          title="Paramètres et préférences"
          className="p-1.5 rounded-xl bs-edit-btn text-[var(--bs-muted)] shrink-0"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
