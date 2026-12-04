import React from 'react';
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
    bookProfile,
    showAllTools,
    activeRibbonTab,
    setActiveRibbonTab,
    leftDockMode,
    setLeftDockMode,
    preferences,
    updatePreferences,
    ribbonCollapsed,
    setRibbonCollapsed,
    isFocusMode,
    toggleFocusMode,
  } = useBookStudio();

  const isToolsDrawerOpen = (preferences.leftPanelOpen ?? true) && leftDockMode === 'tools';

  const visibleTabs = showAllTools
    ? RIBBON_TABS
    : bookProfile.ribbonTabs
        .map((id) => RIBBON_TABS.find((t) => t.id === id))
        .filter((t): t is { id: RibbonTabId; label: string } => Boolean(t));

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
      <nav className="contents">
        <button
          type="button"
          onClick={() => {
            if (isFocusMode) {
              toggleFocusMode();
            } else {
              setRibbonCollapsed(false);
            }
          }}
          className="px-1.5 py-0.5 text-[10.5px] text-blue-600 font-semibold rounded hover:bg-white/65 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
        >
          Afficher les onglets
        </button>
      </nav>
    );
  }

  return (
    <nav className="contents">
      {visibleTabs.map((tab) => {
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
            className={`px-[3px] py-0.5 text-[10.5px] font-semibold leading-tight whitespace-nowrap rounded transition shrink-0 ${
              active
                ? 'bs-edit-primary'
                : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:bg-white/65 dark:hover:bg-white/10'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
};

