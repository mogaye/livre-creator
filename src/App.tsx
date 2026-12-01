import React, { useState } from 'react';
import { PanelLeft, PanelRight } from 'lucide-react';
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
  const { screen, activeModal, setActiveModal, toastMessage } = useBookStudio();
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);

  const closeModal = () => setActiveModal('none');

  return (
    <>
      {screen === 'dashboard' ? (
        <Dashboard />
      ) : (
        <div className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bs-bg)] text-[var(--bs-text)]">
          <TopBar
            showLeftPanel={showLeftPanel}
            onToggleLeftPanel={() => setShowLeftPanel((v) => !v)}
            showRightPanel={showRightPanel}
            onToggleRightPanel={() => setShowRightPanel((v) => !v)}
          />
          <Ribbon />

          {/* Raccourcis panneaux mobiles */}
          <div className="no-print md:hidden flex items-center justify-between px-4 py-1.5 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs">
            <button
              onClick={() => setShowLeftPanel((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <PanelLeft className="w-3.5 h-3.5" /> Navigation
            </button>
            <button
              onClick={() => setShowRightPanel((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              Propriétés <PanelRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 flex min-h-0 overflow-hidden">
            {showLeftPanel && <LeftSidebar />}
            <PageViewport />
            {showRightPanel && <RightInspector />}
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
