import React, { useEffect, useState } from 'react';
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
  Maximize,
  Maximize2,
  MessageSquare,
  Minimize,
  Minimize2,
  PanelLeft,
  PanelRight,
  Play,
  Printer,
  Redo2,
  Save,
  Settings,
  Sparkles,
  Type,
  Undo2,
} from 'lucide-react';
import { useBookStudio } from '../../state/useBookStudio';
import { useFullscreen } from '../components/useFullscreen';

export const TopBar: React.FC<{
  showLeftPanel?: boolean;
  onToggleLeftPanel?: () => void;
  showRightPanel?: boolean;
  onToggleRightPanel?: () => void;
  isFocusMode?: boolean;
  onToggleFocusMode?: () => void;
}> = ({
  showLeftPanel = true,
  onToggleLeftPanel,
  showRightPanel = true,
  onToggleRightPanel,
  isFocusMode = false,
  onToggleFocusMode,
}) => {
  const {
    doc,
    layout,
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
    activeTool,
    setActiveTool,
    showToast,
    updatePreferences,
    preferences,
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
    <header className="no-print h-11 border-b border-[var(--bs-border)] bg-[var(--bs-surface)] px-3.5 flex items-center justify-between gap-2.5 select-none shrink-0">
      {/* Gauche : Retour + Logo + Titre + Sauvegarde */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={() => void returnToDashboard()}
          title="Retour au tableau de bord (sauvegarde automatique conservée)"
          className="p-1.5 rounded-lg hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shadow-xs shrink-0">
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
            className="px-2.5 py-1 text-sm font-semibold border border-blue-500 rounded-lg bg-[var(--bs-surface-alt)] outline-none max-w-[220px]"
          />
        ) : (
          <button
            onClick={() => {
              setTitleDraft(doc.title);
              setEditingTitle(true);
            }}
            title="Cliquer pour renommer le document"
            className="text-sm font-semibold truncate max-w-[160px] lg:max-w-[230px] hover:text-blue-600 px-2 py-1 rounded-lg hover:bg-[var(--bs-surface-alt)] transition"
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
          className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[var(--bs-muted)] px-2 py-0.5 rounded-full bg-[var(--bs-surface-alt)] hover:text-[var(--bs-text)] whitespace-nowrap shrink-0 transition"
        >
          {autoSaveStatus === 'saving' ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin text-blue-600" /> Sauvegarde…
            </>
          ) : autoSaveStatus === 'dirty' ? (
            <>
              <Clock className="w-3 h-3 text-amber-500" /> Auto-save en attente
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Enregistré
            </>
          )}
        </button>

        <span className="hidden xl:inline text-[11px] text-[var(--bs-muted)] whitespace-nowrap shrink-0">
          {layout.pages.length} p. · {layout.wordCount} mots
        </span>
      </div>

      {/* Centre : Actions d'édition + Outils éditoriaux */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--bs-surface-alt)] shrink-0">
          <button
            onClick={() => void saveNow()}
            title="Enregistrer maintenant (Ctrl+S)"
            className="p-1.5 rounded-md hover:bg-[var(--bs-surface)] text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={undo}
            disabled={!canUndo}
            title={undoLabel ? `Annuler : ${undoLabel} (Ctrl+Z)` : 'Annuler (Ctrl+Z)'}
            className="p-1.5 rounded-md hover:bg-[var(--bs-surface)] disabled:opacity-30 transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            title={redoLabel ? `Rétablir : ${redoLabel} (Ctrl+Y)` : 'Rétablir (Ctrl+Y)'}
            className="p-1.5 rounded-md hover:bg-[var(--bs-surface)] disabled:opacity-30 transition"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setActiveModal('history')}
            title="Historique des modifications et versions"
            className="hidden md:flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium hover:bg-[var(--bs-surface)] whitespace-nowrap shrink-0 transition"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Historique</span>
          </button>
        </div>

        <button
          onClick={() => {
            const next = activeTool === 'text' ? 'select' : 'text';
            setActiveTool(next);
            if (next === 'text') {
              showToast('Cliquez sur la page pour placer une zone de texte');
            }
          }}
          title="Poser une zone de texte sur la page"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 transition ${
            activeTool === 'text'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 text-[var(--bs-text)]'
          }`}
        >
          <Type className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Zone de texte</span>
        </button>

        <button
          onClick={() => setActiveModal('cover-studio')}
          title="Studio de couverture (1re, dos, 4e, ISBN)"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/60 whitespace-nowrap shrink-0 transition"
        >
          <LayoutTemplate className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Couverture</span>
        </button>

        <button
          onClick={() => setActiveModal('ai-assistant')}
          title="Assistant IA Éditorial & Graphique"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-200 dark:hover:bg-violet-900/60 whitespace-nowrap shrink-0 transition"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Assistant IA</span>
        </button>

        <button
          onClick={() => setActiveModal('preflight')}
          title="Révision & Contrôle qualité prépresse"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-[var(--bs-surface-alt)] whitespace-nowrap shrink-0 transition"
        >
          <BookOpenCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="hidden lg:inline">Prépresse</span>
        </button>
      </div>

      {/* Droite : Panneaux, Focus, Aperçu, Présentation, Export, Paramètres */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--bs-surface-alt)]">
          {onToggleLeftPanel && (
            <button
              onClick={onToggleLeftPanel}
              title={showLeftPanel ? 'Replier le panneau gauche' : 'Afficher le panneau gauche'}
              className={`p-1.5 rounded-md transition ${
                showLeftPanel ? 'bg-[var(--bs-surface)] text-blue-600 shadow-2xs' : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
              }`}
            >
              <PanelLeft className="w-3.5 h-3.5" />
            </button>
          )}
          {onToggleFocusMode && (
            <button
              onClick={onToggleFocusMode}
              title={isFocusMode ? 'Quitter le mode Focus' : 'Mode Focus (replier panneaux et ruban pour libérer le centre)'}
              className={`p-1.5 rounded-md transition ${
                isFocusMode ? 'bg-blue-600 text-white' : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
              }`}
            >
              {isFocusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}
          {onToggleRightPanel && (
            <button
              onClick={onToggleRightPanel}
              title={showRightPanel ? 'Replier le panneau droit' : 'Afficher le panneau droit'}
              className={`p-1.5 rounded-md transition ${
                showRightPanel ? 'bg-[var(--bs-surface)] text-blue-600 shadow-2xs' : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
              }`}
            >
              <PanelRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          title={
            isFullscreen
              ? 'Quitter le mode plein écran'
              : 'Plein écran navigateur (sans barre de recherche / d’adresse)'
          }
          aria-label={isFullscreen ? 'Quitter le mode plein écran' : 'Plein écran sans barre de recherche'}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition ${
            isFullscreen
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-[var(--bs-border)] hover:bg-[var(--bs-surface-alt)] text-[var(--bs-text)]'
          }`}
        >
          {isFullscreen ? <Minimize className="w-3.5 h-3.5 shrink-0" /> : <Maximize className="w-3.5 h-3.5 shrink-0" />}
          <span className="hidden 2xl:inline">{isFullscreen ? 'Quitter écran' : 'Plein écran'}</span>
        </button>

        <button
          onClick={() =>
            updatePreferences({
              viewMode: preferences.viewMode === 'facing' ? 'single' : 'facing',
            })
          }
          title="Basculer aperçu page seule / double page en vis-à-vis"
          className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition ${
            preferences.viewMode === 'facing'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-[var(--bs-border)] hover:bg-[var(--bs-surface-alt)]'
          }`}
        >
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">{preferences.viewMode === 'facing' ? 'Double page' : 'Aperçu'}</span>
        </button>

        <button
          onClick={() => setActiveModal('presentation')}
          title="Mode présentation plein écran"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--bs-border)] hover:bg-[var(--bs-surface-alt)] whitespace-nowrap shrink-0 transition"
        >
          <Play className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span className="hidden lg:inline">Présenter</span>
        </button>

        <button
          onClick={() => setActiveModal('notes-biblio')}
          title="Commentaires, notes & bibliographie"
          className="hidden sm:flex items-center gap-1 p-1.5 rounded-lg text-xs hover:bg-[var(--bs-surface-alt)] relative transition"
        >
          <MessageSquare className="w-4 h-4 text-[var(--bs-muted)]" />
          {doc.comments.filter((c) => !c.resolved).length > 0 && (
            <span className="text-[10px] font-bold px-1 rounded-full bg-amber-500 text-white">
              {doc.comments.filter((c) => !c.resolved).length}
            </span>
          )}
        </button>

        <button
          onClick={() => window.print()}
          title="Imprimer (Ctrl+P)"
          className="hidden sm:flex p-1.5 rounded-lg hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] transition"
        >
          <Printer className="w-4 h-4" />
        </button>

        <button
          onClick={() => setActiveModal('export')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs whitespace-nowrap shrink-0 transition"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          Exporter
        </button>

        <button
          onClick={() => setActiveModal('preferences')}
          title="Paramètres et préférences"
          className="p-1.5 rounded-lg hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] transition"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
