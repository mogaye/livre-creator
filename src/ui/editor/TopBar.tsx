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
  PanelLeft,
  PanelRight,
  Play,
  Printer,
  Redo2,
  Save,
  Settings,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { useBookStudio } from '../../state/useBookStudio';

export const TopBar: React.FC<{
  showLeftPanel?: boolean;
  onToggleLeftPanel?: () => void;
  showRightPanel?: boolean;
  onToggleRightPanel?: () => void;
}> = ({ showLeftPanel = true, onToggleLeftPanel, showRightPanel = true, onToggleRightPanel }) => {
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
    <header className="no-print h-14 border-b border-[var(--bs-border)] bg-[var(--bs-surface)] px-5 flex items-center justify-between gap-4 select-none shrink-0">
      {/* Gauche : Retour + Logo + Titre + Sauvegarde */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={async () => {
            await saveNow();
            setScreen('dashboard');
          }}
          title="Retour au tableau de bord"
          className="p-2 rounded-xl hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shadow-xs shrink-0">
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
            className="px-3 py-1 text-sm font-semibold border border-blue-500 rounded-lg bg-[var(--bs-surface-alt)] outline-none max-w-[240px]"
          />
        ) : (
          <button
            onClick={() => {
              setTitleDraft(doc.title);
              setEditingTitle(true);
            }}
            title="Cliquer pour renommer le document"
            className="text-sm font-semibold truncate max-w-[180px] lg:max-w-[260px] hover:text-blue-600 px-2.5 py-1 rounded-lg hover:bg-[var(--bs-surface-alt)] transition"
          >
            {doc.title}
          </button>
        )}

        <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--bs-muted)] px-2.5 py-1 rounded-full bg-[var(--bs-surface-alt)]">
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

        <span className="hidden xl:inline text-xs text-[var(--bs-muted)] ml-1">
          {layout.pages.length} p. · {layout.wordCount} mots
        </span>
      </div>

      {/* Centre : Actions d'édition + Outils éditoriaux */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[var(--bs-surface-alt)]">
          <button
            onClick={() => void saveNow()}
            title="Enregistrer maintenant (Ctrl+S)"
            className="p-1.5 rounded-lg hover:bg-[var(--bs-surface)] text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={undo}
            disabled={!canUndo}
            title={undoLabel ? `Annuler : ${undoLabel} (Ctrl+Z)` : 'Annuler (Ctrl+Z)'}
            className="p-1.5 rounded-lg hover:bg-[var(--bs-surface)] disabled:opacity-30 transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            title={redoLabel ? `Rétablir : ${redoLabel} (Ctrl+Y)` : 'Rétablir (Ctrl+Y)'}
            className="p-1.5 rounded-lg hover:bg-[var(--bs-surface)] disabled:opacity-30 transition"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setActiveModal('history')}
            title="Historique des modifications et versions"
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium hover:bg-[var(--bs-surface)] transition"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Historique</span>
          </button>
        </div>

        <button
          onClick={() => setActiveModal('cover-studio')}
          title="Studio de couverture (1re, dos, 4e, ISBN)"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50/80 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
        >
          <LayoutTemplate className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Couverture</span>
        </button>

        <button
          onClick={() => setActiveModal('ai-assistant')}
          title="Assistant IA Éditorial & Graphique"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-violet-50/80 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/50 transition"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Assistant IA</span>
        </button>

        <button
          onClick={() => setActiveModal('preflight')}
          title="Révision & Contrôle qualité prépresse"
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium hover:bg-[var(--bs-surface-alt)] transition"
        >
          <BookOpenCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span className="hidden lg:inline">Prépresse</span>
        </button>
      </div>

      {/* Droite : Panneaux, Aperçu, Présentation, Export, Paramètres */}
      <div className="flex items-center gap-2">
        {onToggleLeftPanel && (
          <button
            onClick={onToggleLeftPanel}
            title="Afficher / masquer le panneau de navigation"
            className={`hidden md:flex p-2 rounded-xl transition ${
              showLeftPanel ? 'bg-[var(--bs-surface-alt)] text-[var(--bs-text)]' : 'text-[var(--bs-muted)] hover:bg-[var(--bs-surface-alt)]'
            }`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}
        {onToggleRightPanel && (
          <button
            onClick={onToggleRightPanel}
            title="Afficher / masquer l'inspecteur droit"
            className={`hidden md:flex p-2 rounded-xl transition ${
              showRightPanel ? 'bg-[var(--bs-surface-alt)] text-[var(--bs-text)]' : 'text-[var(--bs-muted)] hover:bg-[var(--bs-surface-alt)]'
            }`}
          >
            <PanelRight className="w-4 h-4" />
          </button>
        )}

        <button
          onClick={() =>
            updatePreferences({
              viewMode: preferences.viewMode === 'facing' ? 'single' : 'facing',
            })
          }
          title="Basculer aperçu page seule / double page en vis-à-vis"
          className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-[var(--bs-border)] hover:bg-[var(--bs-surface-alt)] transition"
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{preferences.viewMode === 'facing' ? 'Double page' : 'Aperçu'}</span>
        </button>

        <button
          onClick={() => setActiveModal('presentation')}
          title="Mode présentation plein écran"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-[var(--bs-border)] hover:bg-[var(--bs-surface-alt)] transition"
        >
          <Play className="w-3.5 h-3.5 text-blue-600" />
          <span className="hidden lg:inline">Présenter</span>
        </button>

        <button
          onClick={() => setActiveModal('notes-biblio')}
          title="Commentaires, notes & bibliographie"
          className="hidden sm:flex items-center gap-1 p-2 rounded-xl text-xs hover:bg-[var(--bs-surface-alt)] relative transition"
        >
          <MessageSquare className="w-4 h-4 text-[var(--bs-muted)]" />
          {doc.comments.filter((c) => !c.resolved).length > 0 && (
            <span className="text-[10px] font-bold px-1.5 rounded-full bg-amber-500 text-white">
              {doc.comments.filter((c) => !c.resolved).length}
            </span>
          )}
        </button>

        <button
          onClick={() => window.print()}
          title="Imprimer (Ctrl+P)"
          className="hidden sm:flex p-2 rounded-xl hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] transition"
        >
          <Printer className="w-4 h-4" />
        </button>

        <button
          onClick={() => setActiveModal('export')}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition"
        >
          <Download className="w-3.5 h-3.5" />
          Exporter
        </button>

        <button
          onClick={() => setActiveModal('preferences')}
          title="Paramètres et préférences"
          className="p-2 rounded-xl hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] transition"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
