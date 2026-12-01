import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type RibbonTabId, useBookStudio } from '../../state/useBookStudio';

export const RIBBON_TABS: { id: RibbonTabId; label: string }[] = [
  { id: 'accueil', label: 'Accueil' },
  { id: 'insertion', label: 'Insertion' },
  { id: 'mise-en-page', label: 'Mise en page' },
  { id: 'conception', label: 'Conception' },
  { id: 'dessin', label: 'Dessin' },
  { id: 'formes', label: 'Formes' },
  { id: 'images', label: 'Images' },
  { id: 'tableaux', label: 'Tableaux' },
  { id: 'graphiques', label: 'Graphiques' },
  { id: 'references', label: 'Références' },
  { id: 'revision', label: 'Révision' },
  { id: 'affichage', label: 'Affichage' },
  { id: 'animation', label: 'Animation et présentation' },
  { id: 'exportation', label: 'Exportation' },
];

export const Ribbon: React.FC = () => {
  const {
    activeRibbonTab,
    setActiveRibbonTab,
    leftDockMode,
    setLeftDockMode,
    preferences,
    updatePreferences,
    ribbonCollapsed,
    setRibbonCollapsed,
  } = useBookStudio();

  const isToolsDrawerOpen = (preferences.leftPanelOpen ?? true) && leftDockMode === 'tools';

  const handleTabClick = (tabId: RibbonTabId) => {
    if (activeRibbonTab === tabId && isToolsDrawerOpen) {
      // Re-cliquer sur l'onglet ouvert replie le tiroir latéral pour dégager le centre
      updatePreferences({ leftPanelOpen: false });
      return;
    }
    setActiveRibbonTab(tabId);
    setLeftDockMode('tools');
    setRibbonCollapsed(false);
    updatePreferences({ leftPanelOpen: true });
  };

  if (ribbonCollapsed) {
    return (
      <div className="no-print h-6 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/70 px-4 flex items-center justify-between text-[11px] select-none shrink-0">
        <span className="text-[var(--bs-muted)]">Barre d’onglets masquée (Mode Focus)</span>
        <button
          onClick={() => setRibbonCollapsed(false)}
          className="text-blue-600 font-semibold hover:underline"
        >
          Afficher les onglets
        </button>
      </div>
    );
  }

  return (
    <nav className="no-print h-8.5 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/65 px-3 flex items-center justify-between gap-2 select-none shrink-0">
      <div className="flex items-center gap-0.5 overflow-x-auto bs-no-scrollbar">
        {RIBBON_TABS.map((tab) => {
          const active = activeRibbonTab === tab.id && isToolsDrawerOpen;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabClick(tab.id)}
              title={
                active
                  ? `Replier les composants « ${tab.label} »`
                  : `Ouvrir les composants « ${tab.label} » sur le côté`
              }
              className={`px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap rounded-md transition shrink-0 ${
                active
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:bg-[var(--bs-surface)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => {
          if (isToolsDrawerOpen) {
            updatePreferences({ leftPanelOpen: false });
          } else {
            setLeftDockMode('tools');
            updatePreferences({ leftPanelOpen: true });
          }
        }}
        title={isToolsDrawerOpen ? 'Replier le tiroir d’outils latéral' : 'Ouvrir les outils sur le côté'}
        className="hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-medium text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:bg-[var(--bs-surface)] shrink-0 transition"
      >
        {isToolsDrawerOpen ? (
          <>
            <ChevronLeft className="w-3 h-3" /> Masquer outils
          </>
        ) : (
          <>
            <ChevronRight className="w-3 h-3" /> Outils côté
          </>
        )}
      </button>
    </nav>
  );
};
