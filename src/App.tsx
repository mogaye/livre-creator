import React from 'react';
import { PanelLeft, PanelRight } from 'lucide-react';
import { BookStudioProvider, useBookStudio } from './state/useBookStudio';
import { Dashboard } from './ui/dashboard/Dashboard';
import { TopBar } from './ui/editor/TopBar';
import { CollapsedLeftRail, LeftSidebar } from './ui/editor/LeftSidebar';
import { PageViewport } from './ui/editor/PageViewport';
import { CollapsedRightRail, RightInspector } from './ui/editor/RightInspector';
import { CoverStudio } from './ui/editor/CoverStudio';
import { EditorContextMenuHost } from './ui/editor/EditorContextMenu';
import { AIAssistantModal } from './ui/modals/AIAssistantModal';
import { DidacticBlocksModal } from './ui/modals/DidacticBlocksModal';
import { EditorialWorkshopModal } from './ui/modals/EditorialWorkshopModal';
import { PasteBookPage } from './ui/pages/PasteBookPage';
import { PresentationModal } from './ui/modals/PresentationModal';
import { PageDesignStudioModal } from './ui/modals/PageDesignStudioModal';
import {
  ChartEditorModal,
  EquationModal,
  ExportModal,
  FindReplaceModal,
  HistoryModal,
  NotesBiblioModal,
  PreferencesModal,
  PreflightModal,
  TableEditorModal,
} from './ui/modals/EditorModals';

const BookStudioShell: React.FC = () => {
  const {
    screen,
    activeModal,
    setActiveModal,
    toastMessage,
    preferences,
    updatePreferences,
  } = useBookStudio();

  const closeModal = () => setActiveModal('none');
  const leftOpen = preferences.leftPanelOpen ?? true;
  const rightOpen = preferences.rightPanelOpen ?? true;
  const leftWidth = Math.max(236, preferences.leftPanelWidthPx ?? 268);
  const rightWidth = Math.max(256, preferences.rightPanelWidthPx ?? 292);

  const startResizeLeft = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const origW = leftWidth;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(236, Math.min(440, origW + (ev.clientX - startX)));
      updatePreferences({ leftPanelWidthPx: Math.round(next) });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResizeRight = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const origW = rightWidth;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(256, Math.min(460, origW - (ev.clientX - startX)));
      updatePreferences({ rightPanelWidthPx: Math.round(next) });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <>
      {screen === 'dashboard' ? (
        <Dashboard />
      ) : activeModal === 'paste-book' ? (
        <PasteBookPage onClose={closeModal} />
      ) : (
        <div className="h-screen w-screen flex flex-col overflow-hidden bs-edit-shell">
          <TopBar />

          {/* Raccourcis panneaux mobiles */}
          <div className="no-print md:hidden flex items-center justify-between px-3 py-1.5 border-b bs-edit-bar text-xs">
            <button
              onClick={() => updatePreferences({ leftPanelOpen: !leftOpen })}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bs-edit-btn"
            >
              <PanelLeft className="w-3.5 h-3.5" /> {leftOpen ? 'Masquer nav.' : 'Navigation'}
            </button>
            <button
              onClick={() => updatePreferences({ rightPanelOpen: !rightOpen })}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bs-edit-btn"
            >
              {rightOpen ? 'Masquer prop.' : 'Propriétés'} <PanelRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 flex min-h-0 overflow-hidden relative">
            {(leftOpen || rightOpen) && (
              <div
                onClick={() => updatePreferences({ leftPanelOpen: false, rightPanelOpen: false })}
                aria-hidden="true"
                className="no-print md:hidden fixed inset-0 bg-slate-950/35 backdrop-blur-[2px] z-25"
              />
            )}
            {/* Panneau gauche ou barre d'icônes quand replié */}
            {leftOpen ? (
              <>
                <LeftSidebar
                  widthPx={leftWidth}
                  onCollapse={() => updatePreferences({ leftPanelOpen: false })}
                />
                <div
                  onPointerDown={startResizeLeft}
                  onDoubleClick={() => updatePreferences({ leftPanelWidthPx: 268 })}
                  title="Glisser pour redimensionner le panneau gauche (double-clic : réinitialiser)"
                  className="no-print bs-trait-handle hidden md:flex items-stretch justify-center w-1.5 shrink-0 cursor-col-resize bg-transparent z-20"
                >
                  <div className="w-px h-full bs-trait-v" />
                </div>
              </>
            ) : (
              <CollapsedLeftRail />
            )}

            <PageViewport />

            {/* Panneau droit ou barre d'icônes quand replié */}
            {rightOpen ? (
              <>
                <div
                  onPointerDown={startResizeRight}
                  onDoubleClick={() => updatePreferences({ rightPanelWidthPx: 292 })}
                  title="Glisser pour redimensionner le panneau droit (double-clic : réinitialiser)"
                  className="no-print bs-trait-handle hidden md:flex items-stretch justify-center w-1.5 shrink-0 cursor-col-resize bg-transparent z-20"
                >
                  <div className="w-px h-full bs-trait-v" />
                </div>
                <RightInspector
                  widthPx={rightWidth}
                  onCollapse={() => updatePreferences({ rightPanelOpen: false })}
                />
              </>
            ) : (
              <CollapsedRightRail />
            )}
          </div>

          {activeModal === 'cover-studio' && <CoverStudio onClose={closeModal} />}
          {activeModal === 'ai-assistant' && <AIAssistantModal onClose={closeModal} />}
          {activeModal === 'presentation' && <PresentationModal onClose={closeModal} />}
          {activeModal === 'find-replace' && <FindReplaceModal onClose={closeModal} />}
          {activeModal === 'equation' && <EquationModal onClose={closeModal} />}
          {activeModal === 'table-edit' && <TableEditorModal onClose={closeModal} />}
          {activeModal === 'chart-edit' && <ChartEditorModal onClose={closeModal} />}
          {activeModal === 'preflight' && <PreflightModal onClose={closeModal} />}
          {activeModal === 'export' && <ExportModal onClose={closeModal} />}
          {activeModal === 'history' && <HistoryModal onClose={closeModal} />}
          {activeModal === 'notes-biblio' && <NotesBiblioModal onClose={closeModal} />}
          {activeModal === 'preferences' && <PreferencesModal onClose={closeModal} />}
          {activeModal === 'didactic-blocks' && <DidacticBlocksModal onClose={closeModal} />}
          {activeModal === 'editorial-workshop' && <EditorialWorkshopModal onClose={closeModal} />}
          {activeModal === 'page-design-studio' && <PageDesignStudioModal onClose={closeModal} />}
          <EditorContextMenuHost />
        </div>
      )}

      {toastMessage && (
        <div className="no-print fixed bottom-11 right-6 z-[60] px-4 py-2.5 rounded-[8px] bg-slate-900 text-white text-xs font-medium shadow-lg border border-slate-700/80">
          {toastMessage}
        </div>
      )}
    </>
  );
};

export const App: React.FC = () => (
  <BookStudioProvider>
    <BookStudioShell />
  </BookStudioProvider>
);

export default App;
