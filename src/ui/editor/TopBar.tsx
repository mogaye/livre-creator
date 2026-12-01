import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  History,
  LayoutTemplate,
  Loader2,
  MessageSquare,
  Play,
  Printer,
  Redo2,
  Save,
  Settings,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { useBookStudio } from '../../state/useBookStudio';

export const TopBar: React.FC = () => {
  const {
    doc,
    layout,
    setScreen,
    autoSaveStatus,
    saveNow,
    mutateDoc,
    undo,
    redo,
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    setActiveModal,
    updatePreferences,
    preferences,
  } = useBookStudio();

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(doc.title);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== doc.title) {
      mutateDoc((prev) => ({ ...prev, title: trimmed, cover: { ...prev.cover, title: trimmed } }), 'Renommer document');
    }
  };

  return (
    <header className="no-print h-12 border-b border-[var(--bs-border)] bg-[var(--bs-surface)] px-3 flex items-center justify-between gap-2 select-none shrink-0">
      {/* Gauche : Retour + Logo + Titre + Sauvegarde */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={async () => {
            await saveNow();
            setScreen('dashboard');
          }}
          title="Retour au tableau de bord"
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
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
            className="px-2 py-0.5 text-sm font-bold border border-blue-500 rounded bg-[var(--bs-surface-alt)] outline-none max-w-[220px]"
          />
        ) : (
          <button
            onClick={() => {
              setTitleDraft(doc.title);
              setEditingTitle(true);
            }}
            title="Cliquer pour renommer le document"
            className="text-sm font-bold truncate max-w-[200px] lg:max-w-[280px] hover:text-blue-600 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {doc.title}
          </button>
        )}

        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--bs-muted)] px-2 py-0.5 rounded-full bg-[var(--bs-surface-alt)] border border-[var(--bs-border)]">
          {autoSaveStatus === 'saving' ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin text-blue-600" /> Sauvegarde…
            </>
          ) : autoSaveStatus === 'dirty' ? (
            <>
              <Clock className="w-3 h-3 text-amber-500" /> Modifié
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Enregistré
            </>
          )}
        </span>

        <span className="hidden xl:inline text-[11px] text-[var(--bs-muted)] ml-1">
          {layout.pages.length} p. · {layout.wordCount} mots
        </span>
      </div>

      {/* Centre : Annuler / Rétablir / Historique / Studio Couverture / IA / Prépresse */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => void saveNow()}
          title="Enregistrer maintenant (Ctrl+S)"
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
        >
          <Save className="w-4 h-4" />
        </button>

        <button
          onClick={undo}
          disabled={!canUndo}
          title={undoLabel ? `Annuler : ${undoLabel} (Ctrl+Z)` : 'Annuler (Ctrl+Z)'}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={redo}
          disabled={!canRedo}
          title={redoLabel ? `Rétablir : ${redoLabel} (Ctrl+Y)` : 'Rétablir (Ctrl+Y)'}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => setActiveModal('history')}
          title="Historique des modifications et versions"
          className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <History className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Historique</span>
        </button>

        <div className="h-4 w-px bg-[var(--bs-border)] mx-1" />

        <button
          onClick={() => setActiveModal('cover-studio')}
          title="Studio de couverture (1re, dos, 4e, ISBN)"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 hover:bg-indigo-100 transition"
        >
          <LayoutTemplate className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Couverture</span>
        </button>

        <button
          onClick={() => setActiveModal('ai-assistant')}
          title="Assistant IA Éditorial & Graphique"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 hover:bg-violet-100 transition"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Assistant IA</span>
        </button>

        <button
          onClick={() => setActiveModal('preflight')}
          title="Révision & Contrôle qualité prépresse"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <BookOpenCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span className="hidden lg:inline">Prépresse</span>
        </button>
      </div>

      {/* Droite : Aperçu, Présentation, Commentaires, Export, Imprimer, Paramètres */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={() =>
            updatePreferences({
              viewMode: preferences.viewMode === 'facing' ? 'single' : 'facing',
            })
          }
          title="Basculer aperçu page seule / double page en vis-à-vis"
          className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg text-xs border border-[var(--bs-border)] hover:border-blue-500"
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{preferences.viewMode === 'facing' ? 'Double page' : 'Aperçu'}</span>
        </button>

        <button
          onClick={() => setActiveModal('presentation')}
          title="Mode présentation plein écran"
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-[var(--bs-border)] hover:border-blue-500"
        >
          <Play className="w-3.5 h-3.5 text-blue-600" />
          <span className="hidden lg:inline">Présenter</span>
        </button>

        <button
          onClick={() => setActiveModal('notes-biblio')}
          title="Commentaires, notes & bibliographie"
          className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 relative"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          {doc.comments.filter((c) => !c.resolved).length > 0 && (
            <span className="text-[10px] font-bold px-1 rounded-full bg-amber-500 text-white">
              {doc.comments.filter((c) => !c.resolved).length}
            </span>
          )}
        </button>

        <button
          onClick={() => window.print()}
          title="Imprimer (Ctrl+P)"
          className="hidden sm:flex p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Printer className="w-4 h-4" />
        </button>

        <button
          onClick={() => setActiveModal('export')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition"
        >
          <Download className="w-3.5 h-3.5" />
          Exporter
        </button>

        <button
          onClick={() => setActiveModal('preferences')}
          title="Paramètres et préférences"
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
