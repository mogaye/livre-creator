import React from 'react';
import { ChevronLeft, ChevronRight, PanelLeft, PanelRight } from 'lucide-react';
import { BookStudioProvider, useBookStudio } from './state/useBookStudio';
import { Dashboard } from './ui/dashboard/Dashboard';
import { TopBar } from './ui/editor/TopBar';
import { Ribbon } from './ui/editor/Ribbon';
import { LeftSidebar } from './ui/editor/LeftSidebar';
import { PageViewport } from './ui/editor/PageViewport';
import { RightInspector } from './ui/editor/RightInspector';
import { CoverStudio } from './ui/editor/CoverStudio';
import { AIAssistantModal } from './ui/modals/AIAssistantModal';
import { PresentationModal } from './ui/modals/PresentationModal';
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
    ribbonCollapsed,
    setRibbonCollapsed,
  } = useBookStudio();

  const closeModal = () => setActiveModal('none');
  const leftOpen = preferences.leftPanelOpen ?? true;
  const rightOpen = preferences.rightPanelOpen ?? true;
  const leftWidth = preferences.leftPanelWidthPx ?? 244;
  const rightWidth = preferences.rightPanelWidthPx ?? 264;

  const startResizeLeft = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const origW = leftWidth;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(180, Math.min(440, origW + (ev.clientX - startX)));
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
      const next = Math.max(200, Math.min(460, origW - (ev.clientX - startX)));
      updatePreferences({ rightPanelWidthPx: Math.round(next) });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const isFocusMode = !leftOpen && !rightOpen && ribbonCollapsed;
  const toggleFocusMode = () => {
    if (isFocusMode) {
      updatePreferences({ leftPanelOpen: true, rightPanelOpen: true });
      setRibbonCollapsed(false);
    } else {
      updatePreferences({ leftPanelOpen: false, rightPanelOpen: false });
      setRibbonCollapsed(true);
    }
  };

  return (
    <>
      {screen === 'dashboard' ? (
        <Dashboard />
      ) : (
        <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bs-bg)] text-[var(--bs-text)]">
          <TopBar
            showLeftPanel={leftOpen}
            onToggleLeftPanel={() => updatePreferences({ leftPanelOpen: !leftOpen })}
            showRightPanel={rightOpen}
            onToggleRightPanel={() => updatePreferences({ rightPanelOpen: !rightOpen })}
            isFocusMode={isFocusMode}
            onToggleFocusMode={toggleFocusMode}
          />
          <Ribbon />

          {/* Raccourcis panneaux mobiles */}
          <div className="no-print md:hidden flex items-center justify-between px-3 py-1 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs">
            <button
              onClick={() => updatePreferences({ leftPanelOpen: !leftOpen })}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <PanelLeft className="w-3.5 h-3.5" /> {leftOpen ? 'Masquer nav.' : 'Navigation'}
            </button>
            <button
              onClick={() => updatePreferences({ rightPanelOpen: !rightOpen })}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              {rightOpen ? 'Masquer prop.' : 'Propriétés'} <PanelRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 flex min-h-0 overflow-hidden relative">
            {/* Panneau gauche ou languette discrète quand replié */}
            {leftOpen ? (
              <>
                <LeftSidebar
                  widthPx={leftWidth}
                  onCollapse={() => updatePreferences({ leftPanelOpen: false })}
                />
                <div
                  onPointerDown={startResizeLeft}
                  onDoubleClick={() => updatePreferences({ leftPanelWidthPx: 244 })}
                  title="Glisser pour redimensionner le panneau gauche (double-clic : réinitialiser)"
                  className="no-print hidden md:block w-1.5 shrink-0 cursor-col-resize bg-transparent hover:bg-blue-500/35 active:bg-blue-600 transition-colors z-20"
                />
              </>
            ) : (
              <div className="no-print hidden md:flex flex-col items-center py-3 w-8 border-r border-[var(--bs-border)] bg-[var(--bs-surface)] shrink-0">
                <button
                  onClick={() => updatePreferences({ leftPanelOpen: true })}
                  title="Déplier le panneau de navigation"
                  className="p-1.5 rounded-lg hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <PageViewport />

            {/* Panneau droit ou languette discrète quand replié */}
            {rightOpen ? (
              <>
                <div
                  onPointerDown={startResizeRight}
                  onDoubleClick={() => updatePreferences({ rightPanelWidthPx: 264 })}
                  title="Glisser pour redimensionner le panneau droit (double-clic : réinitialiser)"
                  className="no-print hidden md:block w-1.5 shrink-0 cursor-col-resize bg-transparent hover:bg-blue-500/35 active:bg-blue-600 transition-colors z-20"
                />
                <RightInspector
                  widthPx={rightWidth}
                  onCollapse={() => updatePreferences({ rightPanelOpen: false })}
                />
              </>
            ) : (
              <div className="no-print hidden md:flex flex-col items-center py-3 w-8 border-l border-[var(--bs-border)] bg-[var(--bs-surface)] shrink-0">
                <button
                  onClick={() => updatePreferences({ rightPanelOpen: true })}
                  title="Déplier le panneau des propriétés"
                  className="p-1.5 rounded-lg hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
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
        </div>
      )}

      {toastMessage && (
        <div className="no-print fixed bottom-11 right-6 z-[60] px-4 py-2.5 rounded-2xl bg-slate-900/95 text-white text-xs font-medium shadow-2xl border border-slate-700/70 backdrop-blur-sm">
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
