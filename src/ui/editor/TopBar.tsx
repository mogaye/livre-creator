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
import { BOOK_TYPE_PROFILES } from '../../core/editorial/bookTypeProfiles';
import { PROJECT_CATEGORIES } from '../../core/templates/templates';
import type { ProjectCategory } from '../../core/model/types';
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
      <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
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
            title="Cliquer pour renommer le document"
            className="text-xs sm:text-sm font-semibold truncate min-w-[48px] max-w-[140px] xl:max-w-[200px] hover:text-blue-600 px-2 py-1 rounded-xl hover:bg-white/60 dark:hover:bg-white/10 transition shrink"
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
          className="hidden lg:inline-flex items-center gap-1 text-[11px] font-medium text-[var(--bs-muted)] px-2.5 py-1 rounded-full bs-edit-inset hover:text-[var(--bs-text)] whitespace-nowrap shrink-0 transition"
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
          className="hidden md:inline-block min-w-[88px] w-full max-w-[170px] xl:max-w-[210px] text-[11px] font-medium px-2.5 py-1 rounded-xl bs-edit-inset text-[var(--bs-text)] outline-none cursor-pointer truncate shrink transition hover:border-blue-500"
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

        <span className="hidden 2xl:inline text-[11px] text-[var(--bs-muted)] whitespace-nowrap shrink-0 font-editorial-mono">
          {layout.pages.length} p. · {layout.wordCount} mots
        </span>
      </div>

      {/* Centre : Actions d'édition + Outils éditoriaux */}
      <div className="flex items-center gap-1.5 shrink-0">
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
            className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium hover:bg-white/80 dark:hover:bg-white/10 whitespace-nowrap shrink-0 transition"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Historique</span>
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
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition ${
            activeTool === 'text'
              ? 'bs-edit-primary'
              : 'bs-edit-btn text-[var(--bs-text)]'
          }`}
        >
          <Type className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">Zone de texte</span>
        </button>

        <button
          onClick={() => setActiveModal('cover-studio')}
          title="Studio de couverture (1re, dos, 4e, ISBN)"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bs-edit-btn text-indigo-700 dark:text-indigo-300 whitespace-nowrap shrink-0"
        >
          <LayoutTemplate className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Couverture</span>
        </button>

        <button
          onClick={() => setActiveModal('ai-assistant')}
          title="Assistant IA Éditorial & Graphique"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bs-edit-btn text-violet-700 dark:text-violet-300 whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Assistant IA</span>
        </button>

        <button
          onClick={() => setActiveModal('preflight')}
          title="Révision & Contrôle qualité prépresse"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bs-edit-btn whitespace-nowrap shrink-0"
        >
          <BookOpenCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="hidden 2xl:inline">Prépresse</span>
        </button>
      </div>

      {/* Droite : Panneaux, Focus, Aperçu, Présentation, Export, Paramètres */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-xl bs-edit-inset">
          {onToggleLeftPanel && (
            <button
              onClick={onToggleLeftPanel}
              title={showLeftPanel ? 'Replier le panneau gauche' : 'Afficher le panneau gauche'}
              className={`p-1.5 rounded-lg transition ${
                showLeftPanel ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-2xs' : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
              }`}
            >
              <PanelLeft className="w-3.5 h-3.5" />
            </button>
          )}
          {onToggleFocusMode && (
            <button
              onClick={onToggleFocusMode}
              title={isFocusMode ? 'Quitter le mode Focus' : 'Mode Focus (replier panneaux et ruban pour libérer le centre)'}
              className={`p-1.5 rounded-lg transition ${
                isFocusMode ? 'bs-edit-primary' : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
              }`}
            >
              {isFocusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}
          {onToggleRightPanel && (
            <button
              onClick={onToggleRightPanel}
              title={showRightPanel ? 'Replier le panneau droit' : 'Afficher le panneau droit'}
              className={`p-1.5 rounded-lg transition ${
                showRightPanel ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-2xs' : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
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
          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition ${
            isFullscreen ? 'bs-edit-primary' : 'bs-edit-btn text-[var(--bs-text)]'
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
          className={`hidden lg:flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition ${
            preferences.viewMode === 'facing' ? 'bs-edit-primary' : 'bs-edit-btn text-[var(--bs-text)]'
          }`}
        >
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden 2xl:inline">{preferences.viewMode === 'facing' ? 'Double page' : 'Aperçu'}</span>
        </button>

        <button
          onClick={() => setActiveModal('presentation')}
          title="Mode présentation plein écran"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bs-edit-btn whitespace-nowrap shrink-0"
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
