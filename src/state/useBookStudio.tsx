import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BookDocument,
  CalloutVariant,
  CanvasElement,
  FlowBlock,
  LibraryAsset,
  ProjectStatus,
  Section,
  StyleDefinition,
  TextRun,
  UIPreferences,
} from '../core/model/types';
import { createDefaultPreferences, createId, createPureBlankDocument } from '../core/model/defaults';
import { HistoryManager } from '../core/history/historyManager';
import { applySectionFormatToDocument } from '../core/layout/formatAdapter';
import { paginateDocument, type DocumentLayoutResult } from '../core/layout/paginator';
import { clampZoom, ZOOM_STEP } from '../core/layout/units';
import {
  clearActiveSessionMeta,
  clearDraftBackup,
  deleteLibraryAsset,
  deleteProject,
  estimateStorageBytes,
  listLibraryAssets,
  listProjects,
  loadActiveSessionMeta,
  loadDraftBackup,
  loadPreferences,
  saveActiveSessionMeta,
  saveDraftBackupSync,
  saveLibraryAsset,
  savePreferences,
  saveProject,
} from '../core/storage/indexedDbStorage';
import {
  clampPageIndex,
  pickNewerDocument,
  type ActiveSessionMeta,
} from '../core/storage/draftRecovery';
import { createSnapshot } from '../core/editorial/editorialTools';
import {
  getBookTypeProfile,
  type BookTypeProfile,
} from '../core/editorial/bookTypeProfiles';
import { toggleNativeFullscreen } from '../core/editorial/fullscreen';

export type RibbonTabId =
  | 'accueil'
  | 'insertion'
  | 'mise-en-page'
  | 'conception'
  | 'dessin'
  | 'formes'
  | 'images'
  | 'tableaux'
  | 'graphiques'
  | 'references'
  | 'revision'
  | 'affichage'
  | 'animation'
  | 'exportation';

export function normalizeRibbonTab(tab: string | undefined): RibbonTabId {
  switch (tab) {
    case 'accueil':
    case 'insertion':
    case 'mise-en-page':
    case 'conception':
    case 'dessin':
    case 'formes':
    case 'images':
    case 'tableaux':
    case 'graphiques':
    case 'references':
    case 'revision':
    case 'affichage':
    case 'animation':
    case 'exportation':
      return tab;
    case 'pedagogie':
      return 'insertion';
    default:
      return 'accueil';
  }
}

export type LeftSidebarTab =
  | 'thumbnails'
  | 'chapters'
  | 'headings'
  | 'sections'
  | 'images'
  | 'tables'
  | 'bookmarks'
  | 'library';

export type RightInspectorTab = 'properties' | 'typography' | 'styles' | 'layers';

export type RightInspectorSection =
  | 'all'
  | 'geometry'
  | 'alignment'
  | 'appearance'
  | 'content'
  | 'typography'
  | 'font-pairings'
  | 'spacing'
  | 'palette'
  | 'styles'
  | 'layers'
  | 'page-format'
  | 'page-margins'
  | 'page-background';

export type ActiveTool =
  | 'select'
  | 'text'
  | 'pencil'
  | 'pen'
  | 'brush'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'connector';

export type ModalKind =
  | 'none'
  | 'new-project'
  | 'find-replace'
  | 'equation'
  | 'cover-studio'
  | 'ai-assistant'
  | 'preflight'
  | 'export'
  | 'presentation'
  | 'preferences'
  | 'history'
  | 'table-edit'
  | 'chart-edit'
  | 'notes-biblio'
  | 'paste-book'
  | 'didactic-blocks'
  | 'editorial-workshop'
  | 'page-design-studio'
  | 'quick-actions'
  | 'doc-info';

interface BookStudioContextValue {
  screen: 'dashboard' | 'editor';
  setScreen: (s: 'dashboard' | 'editor') => void;
  projects: BookDocument[];
  storageInfo: { usedBytes: number; quotaBytes: number };
  libraryAssets: LibraryAsset[];
  preferences: UIPreferences;
  updatePreferences: (patch: Partial<UIPreferences>) => void;
  setZoom: (zoom: number) => void;
  zoomIn: (step?: number) => void;
  zoomOut: (step?: number) => void;
  resetZoom: () => void;

  doc: BookDocument;
  layout: DocumentLayoutResult;
  autoSaveStatus: 'saved' | 'saving' | 'dirty' | 'error';
  lastSavedAt: string | null;
  activeSessionMeta: ActiveSessionMeta | null;
  recoveredDraftProjectId: string | null;

  // Navigation & sélections
  activePageIndex: number;
  setActivePageIndex: (idx: number) => void;
  selectedBlockId: string | null;
  setSelectedBlockId: (id: string | null) => void;
  selectedElementIds: string[];
  setSelectedElementIds: (ids: string[]) => void;
  editingElementId: string | null;
  setEditingElementId: (id: string | null) => void;
  toggleElementSelection: (id: string, additive: boolean) => void;

  // UI Chrome & Profil d'interface par type d'ouvrage
  bookProfile: BookTypeProfile;
  showAllTools: boolean;
  setShowAllTools: (v: boolean) => void;
  activeRibbonTab: RibbonTabId;
  setActiveRibbonTab: (tab: RibbonTabId) => void;
  ribbonCollapsed: boolean;
  setRibbonCollapsed: (v: boolean) => void;
  isFocusMode: boolean;
  toggleFocusMode: () => void;
  leftDockMode: 'tools' | 'nav';
  setLeftDockMode: (m: 'tools' | 'nav') => void;
  leftTab: LeftSidebarTab;
  setLeftTab: (t: LeftSidebarTab) => void;
  rightTab: RightInspectorTab;
  setRightTab: (t: RightInspectorTab) => void;
  rightSection: RightInspectorSection;
  setRightSection: (s: RightInspectorSection) => void;
  openInspectorSection: (tab: RightInspectorTab, section: RightInspectorSection) => void;
  activeTool: ActiveTool;
  setActiveTool: (t: ActiveTool) => void;
  drawColor: string;
  setDrawColor: (c: string) => void;
  drawWidthPt: number;
  setDrawWidthPt: (w: number) => void;
  activeModal: ModalKind;
  setActiveModal: (m: ModalKind) => void;
  didacticModalVariant: CalloutVariant | null;
  didacticModalInline: boolean;
  setDidacticModalInline: (v: boolean) => void;
  openDidacticModal: (variant?: CalloutVariant, inline?: boolean) => void;
  editingWorkshopComponentId: string | null;
  openWorkshopModal: (componentId?: string | null) => void;
  applyThemeWithScope: (themeId: string, scope: 'book' | 'chapter' | 'page' | 'component') => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Mutations & Undo/Redo
  mutateDoc: (updater: (prev: BookDocument) => BookDocument, label: string, skipHistory?: boolean) => void;
  updateSectionFormat: (
    sectionId: string,
    patch: Partial<Section>,
    label?: string,
    applyToMatchingSections?: boolean
  ) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel?: string;
  redoLabel?: string;
  historyTrail: { label: string; timestamp: string }[];
  saveNow: () => Promise<void>;
  saveAsCopyFile: () => void;
  createManualSnapshot: (label: string) => void;
  resetSelectedElementStyle: () => void;

  // Actions Projets
  openProject: (project: BookDocument, initialPageIndex?: number) => void;
  resumeProject: (project: BookDocument, pageIndex?: number) => void;
  returnToDashboard: () => Promise<void>;
  dismissResumeBanner: () => void;
  createNewProject: (project: BookDocument) => Promise<void>;
  duplicateProject: (project: BookDocument) => Promise<void>;
  renameProject: (id: string, newTitle: string) => Promise<void>;
  updateProjectStatus: (id: string, status: ProjectStatus) => Promise<void>;
  toggleProjectFavorite: (id: string) => Promise<void>;
  toggleProjectShared: (id: string) => Promise<void>;
  removeProject: (id: string) => Promise<void>;
  refreshProjects: () => Promise<void>;

  // Actions Blocs & Éléments
  updateBlock: (blockId: string, patch: Partial<FlowBlock>, label?: string) => void;
  insertBlockAfter: (afterBlockId: string | null, newBlock: FlowBlock, label?: string) => void;
  deleteBlock: (blockId: string) => void;
  moveFlowBlock: (blockId: string, dir: 'up' | 'down') => void;
  detachFlowBlockToCanvas: (
    blockId: string,
    rect?: { pageIndex: number; xMm: number; yMm: number; widthMm: number; heightMm: number }
  ) => void;
  addCanvasElement: (el: CanvasElement, label?: string) => void;
  updateCanvasElement: (id: string, patch: Partial<CanvasElement>, label?: string) => void;
  deleteSelectedElements: () => void;
  copySelectedElements: () => void;
  cutSelectedElements: () => void;
  pasteElements: () => void;
  canPaste: boolean;
  duplicateSelectedElements: () => void;
  groupSelectedElements: () => void;
  ungroupSelectedElements: () => void;
  alignSelectedElements: (align: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  reorderElementZ: (id: string, dir: 'front' | 'forward' | 'backward' | 'back') => void;
  updateRunFormattingForBlock: (blockId: string, patch: Partial<TextRun>) => void;
  applyStyleToBlock: (blockId: string, style: StyleDefinition) => void;

  // Bibliothèque personnelle
  saveToPersonalLibrary: (asset: Omit<LibraryAsset, 'id' | 'createdAt'>) => Promise<void>;
  removeFromPersonalLibrary: (id: string) => Promise<void>;
}

const BookStudioContext = createContext<BookStudioContextValue | null>(null);

export const BookStudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<'dashboard' | 'editor'>('dashboard');
  const [projects, setProjects] = useState<BookDocument[]>([]);
  const [storageInfo, setStorageInfo] = useState({ usedBytes: 0, quotaBytes: 500 * 1024 * 1024 });
  const [libraryAssets, setLibraryAssets] = useState<LibraryAsset[]>([]);
  const [preferences, setPreferences] = useState<UIPreferences>(() => loadPreferences(createDefaultPreferences()));

  const [doc, setDoc] = useState<BookDocument>(() => createPureBlankDocument('Document vierge'));
  const historyRef = useRef(new HistoryManager(80));
  const [historyTick, setHistoryTick] = useState(0);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const savingRef = useRef(false);
  const revisionRef = useRef(0);
  const [activeSessionMeta, setActiveSessionMeta] = useState<ActiveSessionMeta | null>(() => loadActiveSessionMeta());
  const [recoveredDraftProjectId, setRecoveredDraftProjectId] = useState<string | null>(null);

  const [activePageIndex, setActivePageIndex] = useState(0);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([]);
  const [editingElementId, setEditingElementId] = useState<string | null>(null);
  const [clipboardElements, setClipboardElements] = useState<CanvasElement[]>([]);
  const clipboardKindRef = useRef<'elements' | 'text'>('elements');

  const [showAllTools, setShowAllTools] = useState(false);
  const [activeRibbonTab, setActiveRibbonTab] = useState<RibbonTabId>('accueil');
  const [ribbonCollapsed, setRibbonCollapsed] = useState(false);
  const [leftDockMode, setLeftDockMode] = useState<'tools' | 'nav'>('nav');
  const [leftTab, setLeftTab] = useState<LeftSidebarTab>('thumbnails');
  const bookProfile = useMemo(() => getBookTypeProfile(doc.category), [doc.category]);
  const [rightTab, setRightTabState] = useState<RightInspectorTab>('properties');
  const [rightSection, setRightSection] = useState<RightInspectorSection>('all');
  const [activeTool, setActiveTool] = useState<ActiveTool>('select');
  const [drawColor, setDrawColor] = useState('#1E3A5F');
  const [drawWidthPt, setDrawWidthPt] = useState(2.2);
  const [activeModal, setActiveModal] = useState<ModalKind>('none');
  const [didacticModalVariant, setDidacticModalVariant] = useState<CalloutVariant | null>(null);
  const [didacticModalInline, setDidacticModalInline] = useState<boolean>(false);
  const [editingWorkshopComponentId, setEditingWorkshopComponentId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const openDidacticModal = useCallback((variant?: CalloutVariant, inline?: boolean) => {
    setDidacticModalVariant(variant ?? null);
    if (typeof inline === 'boolean') setDidacticModalInline(inline);
    setActiveModal('didactic-blocks');
  }, []);

  const openWorkshopModal = useCallback((componentId?: string | null) => {
    setEditingWorkshopComponentId(componentId ?? null);
    setActiveModal('editorial-workshop');
  }, []);

  const setRightTab = useCallback((tab: RightInspectorTab) => {
    setRightTabState(tab);
    setRightSection('all');
  }, []);

  const openInspectorSection = useCallback(
    (tab: RightInspectorTab, section: RightInspectorSection) => {
      setRightTabState(tab);
      setRightSection(section);
      setPreferences((prev) => ({ ...prev, rightPanelOpen: true }));
    },
    []
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Synchroniser la classe dark et la couleur d'accent
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.uiTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.setProperty('--bs-accent', preferences.accentColor);
    savePreferences(preferences);
  }, [preferences]);

  const updatePreferences = useCallback((patch: Partial<UIPreferences>) => {
    setPreferences((prev) => ({
      ...prev,
      ...patch,
      ...(patch.zoom !== undefined ? { zoom: clampZoom(patch.zoom) } : {}),
    }));
  }, []);

  const setZoom = useCallback((zoom: number) => {
    setPreferences((prev) => ({ ...prev, zoom: clampZoom(zoom) }));
  }, []);

  const zoomIn = useCallback((step = ZOOM_STEP) => {
    setPreferences((prev) => ({ ...prev, zoom: clampZoom(prev.zoom + step) }));
  }, []);

  const zoomOut = useCallback((step = ZOOM_STEP) => {
    setPreferences((prev) => ({ ...prev, zoom: clampZoom(prev.zoom - step) }));
  }, []);

  const resetZoom = useCallback(() => {
    setPreferences((prev) => ({ ...prev, zoom: 1 }));
  }, []);

  const isFocusMode =
    !(preferences.leftPanelOpen ?? true) && !(preferences.rightPanelOpen ?? true) && ribbonCollapsed;

  const toggleFocusMode = useCallback(() => {
    if (isFocusMode) {
      updatePreferences({ leftPanelOpen: true, rightPanelOpen: true });
      setRibbonCollapsed(false);
    } else {
      updatePreferences({ leftPanelOpen: false, rightPanelOpen: false });
      setRibbonCollapsed(true);
    }
  }, [isFocusMode, updatePreferences]);

  const refreshProjects = useCallback(async () => {
    const draft = loadDraftBackup();
    const existingSession = loadActiveSessionMeta();
    let list = await listProjects();

    try {
      const cleanedKey = 'bookstudio-removed-legacy-seeds-v1';
      if (typeof localStorage !== 'undefined' && !localStorage.getItem(cleanedKey)) {
        const legacySeeds = list.filter(
          (p) =>
            (p.title === 'Mathématiques — Cycle 4 & Lycée' && p.author === 'Équipe Éditoriale') ||
            (p.title === 'Les Heures Silencieuses' && p.author === 'Claire Valmont')
        );
        for (const seed of legacySeeds) {
          await deleteProject(seed.id);
        }
        if (legacySeeds.length > 0) {
          list = list.filter((p) => !legacySeeds.some((s) => s.id === p.id));
        }
        localStorage.setItem(cleanedKey, '1');
      }
    } catch {
      // ignore storage access issues
    }

    if (draft) {
      const storedMatch = list.find((p) => p.id === draft.doc.id);
      const decision = pickNewerDocument(storedMatch, draft);
      if (decision?.wasRecoveredFromUnsavedDraft) {
        const saved = await saveProject(decision.doc);
        const idx = list.findIndex((p) => p.id === saved.id);
        if (idx === -1) {
          list = [saved, ...list];
        } else {
          list = list.map((p) => (p.id === saved.id ? saved : p));
        }
        list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

        const nextSession: ActiveSessionMeta = {
          projectId: saved.id,
          title: saved.title,
          pageIndex: decision.pageIndex,
          screen: existingSession?.screen ?? 'editor',
          dirty: false,
          lastModifiedAt: saved.updatedAt,
          lastSavedAt: saved.updatedAt,
          wordCount: draft.wordCount,
          pageCount: draft.pageCount,
          dismissedAt: null,
        };
        saveActiveSessionMeta(nextSession);
        saveDraftBackupSync({
          ...draft,
          doc: saved,
          dirty: false,
          capturedAt: saved.updatedAt,
        });
        setActiveSessionMeta(nextSession);
        setRecoveredDraftProjectId(saved.id);
        setLastSavedAt(saved.updatedAt);
      }
    }

    setProjects(list);
    const assets = await listLibraryAssets();
    setLibraryAssets(assets);
    const est = await estimateStorageBytes();
    setStorageInfo(est);
  }, []);

  useEffect(() => {
    void refreshProjects();
  }, [refreshProjects]);

  const layout = useMemo(() => paginateDocument(doc), [doc]);

  // Ajuster activePageIndex si le document rétrécit
  useEffect(() => {
    if (activePageIndex >= layout.pages.length) {
      setActivePageIndex(Math.max(0, layout.pages.length - 1));
    }
  }, [layout.pages.length, activePageIndex]);

  // Auto-save asynchrone dans IndexedDB + secours synchrone localStorage
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxWaitIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const latestDocRef = useRef(doc);
  latestDocRef.current = doc;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const activePageIndexRef = useRef(activePageIndex);
  activePageIndexRef.current = activePageIndex;
  const autoSaveStatusRef = useRef(autoSaveStatus);
  autoSaveStatusRef.current = autoSaveStatus;
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const lastSavedAtRef = useRef(lastSavedAt);
  lastSavedAtRef.current = lastSavedAt;

  const persistLocalDraftSnapshot = useCallback(
    (dirty: boolean, savedAtOverride?: string | null, nextScreen?: 'dashboard' | 'editor') => {
      if (screenRef.current !== 'editor' && nextScreen !== 'dashboard') return;
      const currentDoc = latestDocRef.current;
      const currentPageIdx = clampPageIndex(activePageIndexRef.current, layoutRef.current.pages.length);
      const effectiveSavedAt = savedAtOverride !== undefined ? savedAtOverride : lastSavedAtRef.current;
      const nowIso = new Date().toISOString();

      saveDraftBackupSync({
        doc: currentDoc,
        pageIndex: currentPageIdx,
        dirty,
        capturedAt: nowIso,
        wordCount: layoutRef.current.wordCount,
        pageCount: layoutRef.current.pages.length,
      });

      const meta: ActiveSessionMeta = {
        projectId: currentDoc.id,
        title: currentDoc.title,
        pageIndex: currentPageIdx,
        screen: nextScreen ?? screenRef.current,
        dirty,
        lastModifiedAt: currentDoc.updatedAt || nowIso,
        lastSavedAt: effectiveSavedAt,
        wordCount: layoutRef.current.wordCount,
        pageCount: layoutRef.current.pages.length,
        dismissedAt: null,
      };
      saveActiveSessionMeta(meta);
      setActiveSessionMeta(meta);
    },
    []
  );

  const saveNow = useCallback(async () => {
    if (screenRef.current !== 'editor') return;
    if (savingRef.current) return;
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    savingRef.current = true;
    setAutoSaveStatus('saving');
    const revAtStart = revisionRef.current;
    const snapshot = structuredClone(latestDocRef.current);

    try {
      const savedDoc = await saveProject(snapshot);
      lastSavedAtRef.current = savedDoc.updatedAt;
      setLastSavedAt(savedDoc.updatedAt);

      if (revisionRef.current === revAtStart) {
        persistLocalDraftSnapshot(false, savedDoc.updatedAt);
        setAutoSaveStatus('saved');
      } else {
        // Des modifications ont eu lieu pendant l'enregistrement asynchrone : ne jamais écraser latestDocRef
        persistLocalDraftSnapshot(true, savedDoc.updatedAt);
        setAutoSaveStatus('dirty');
      }

      setProjects((prev) => {
        const idx = prev.findIndex((p) => p.id === savedDoc.id);
        const next = idx === -1 ? [savedDoc, ...prev] : prev.map((p, i) => (i === idx ? savedDoc : p));
        return next.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      const est = await estimateStorageBytes();
      setStorageInfo(est);
    } catch {
      setAutoSaveStatus('error');
      showToast('Échec de sauvegarde. Réessayez.');
    } finally {
      savingRef.current = false;
    }
  }, [persistLocalDraftSnapshot, showToast]);

  const mutateDoc = useCallback(
    (updater: (prev: BookDocument) => BookDocument, label: string, skipHistory = false) => {
      const prev = latestDocRef.current;
      const rawNext = updater(prev);
      if (rawNext === prev) return;
      revisionRef.current += 1;
      const next: BookDocument = { ...rawNext, updatedAt: new Date().toISOString() };
      if (!skipHistory) {
        historyRef.current.push(prev, label);
        setHistoryTick((t) => t + 1);
      }
      latestDocRef.current = next;
      setDoc(next);
      setAutoSaveStatus('dirty');
      if (!skipHistory && screenRef.current === 'editor') {
        const pageCount = layoutRef.current.pages.length;
        const pageIdx = clampPageIndex(activePageIndexRef.current, pageCount);
        const nowIso = next.updatedAt;
        saveDraftBackupSync({
          doc: next,
          pageIndex: pageIdx,
          dirty: true,
          capturedAt: nowIso,
          wordCount: layoutRef.current.wordCount,
          pageCount,
        });
        const meta: ActiveSessionMeta = {
          projectId: next.id,
          title: next.title,
          pageIndex: pageIdx,
          screen: 'editor',
          dirty: true,
          lastModifiedAt: nowIso,
          lastSavedAt: lastSavedAtRef.current,
          wordCount: layoutRef.current.wordCount,
          pageCount,
          dismissedAt: null,
        };
        saveActiveSessionMeta(meta);
        setActiveSessionMeta(meta);
      }
    },
    []
  );

  const applyThemeWithScope = useCallback(
    (themeId: string, scope: 'book' | 'chapter' | 'page' | 'component') => {
      import('../core/themes/themes').then(({ getThemeById, buildStylesForTheme }) => {
        const theme = getThemeById(themeId);
        if (scope === 'book') {
          mutateDoc((prev) => {
            const nextStyles = buildStylesForTheme(theme);
            const nextFlow = prev.flow.map((b) =>
              b.type === 'callout' && b.callout
                ? {
                    ...b,
                    callout: {
                      ...b.callout,
                      color: theme.palette.primary,
                      fontFamily: theme.bodyFont,
                      themeId: theme.id,
                      styleOverrides: {
                        ...(b.callout.styleOverrides ?? {}),
                        primaryColor: theme.palette.primary,
                        secondaryColor: theme.palette.secondary,
                        accentColor: theme.palette.accent,
                        bgColor: theme.palette.mutedSurface,
                        textColor: theme.palette.text,
                        titleFont: theme.headingFont,
                        bodyFont: theme.bodyFont,
                      },
                    },
                  }
                : b
            );
            const nextElements = prev.elements.map((el) =>
              el.type === 'callout' && el.calloutData
                ? {
                    ...el,
                    fillColor: theme.palette.mutedSurface,
                    calloutData: {
                      ...el.calloutData,
                      color: theme.palette.primary,
                      fontFamily: theme.bodyFont,
                      themeId: theme.id,
                      styleOverrides: {
                        ...(el.calloutData.styleOverrides ?? {}),
                        primaryColor: theme.palette.primary,
                        secondaryColor: theme.palette.secondary,
                        accentColor: theme.palette.accent,
                        bgColor: theme.palette.mutedSurface,
                        textColor: theme.palette.text,
                        titleFont: theme.headingFont,
                        bodyFont: theme.bodyFont,
                      },
                    },
                  }
                : el
            );
            return {
              ...prev,
              themeId: theme.id,
              styles: nextStyles,
              flow: nextFlow,
              elements: nextElements,
              chapters: prev.chapters.map((c) => ({ ...c, color: theme.palette.primary })),
            };
          }, `Thème « ${theme.name} » appliqué au livre`);
          showToast(`Thème « ${theme.name} » appliqué à tout le livre`);
          return;
        }

        if (scope === 'component') {
          const selElId = selectedElementIds[0];
          if (selElId) {
            mutateDoc(
              (prev) => ({
                ...prev,
                elements: prev.elements.map((el) =>
                  el.id === selElId && el.calloutData
                    ? {
                        ...el,
                        fillColor: theme.palette.mutedSurface,
                        calloutData: {
                          ...el.calloutData,
                          color: theme.palette.primary,
                          fontFamily: theme.bodyFont,
                          themeId: theme.id,
                          stylePreset: theme.calloutStylePreset,
                          styleOverrides: {
                            ...(el.calloutData.styleOverrides ?? {}),
                            primaryColor: theme.palette.primary,
                            secondaryColor: theme.palette.secondary,
                            accentColor: theme.palette.accent,
                            bgColor: theme.palette.mutedSurface,
                            textColor: theme.palette.text,
                            titleFont: theme.headingFont,
                            bodyFont: theme.bodyFont,
                          },
                        },
                      }
                    : el
                ),
              }),
              `Thème « ${theme.name} » sur composant`
            );
            showToast(`Thème « ${theme.name} » appliqué au composant`);
            return;
          }
          if (selectedBlockId) {
            mutateDoc(
              (prev) => ({
                ...prev,
                flow: prev.flow.map((b) =>
                  b.id === selectedBlockId && b.callout
                    ? {
                        ...b,
                        callout: {
                          ...b.callout,
                          color: theme.palette.primary,
                          fontFamily: theme.bodyFont,
                          themeId: theme.id,
                          stylePreset: theme.calloutStylePreset,
                          styleOverrides: {
                            ...(b.callout.styleOverrides ?? {}),
                            primaryColor: theme.palette.primary,
                            secondaryColor: theme.palette.secondary,
                            accentColor: theme.palette.accent,
                            bgColor: theme.palette.mutedSurface,
                            textColor: theme.palette.text,
                            titleFont: theme.headingFont,
                            bodyFont: theme.bodyFont,
                          },
                        },
                      }
                    : b
                ),
              }),
              `Thème « ${theme.name} » sur bloc`
            );
            showToast(`Thème « ${theme.name} » appliqué au composant`);
            return;
          }
        }

        if (scope === 'page') {
          const activeP = layout.pages[activePageIndex];
          const blockIdsOnPage = new Set(activeP?.flowSlices.map((b) => b.block.id) ?? []);
          mutateDoc(
            (prev) => ({
              ...prev,
              elements: prev.elements.map((el) =>
                el.pageIndex === activePageIndex && el.calloutData
                  ? {
                      ...el,
                      fillColor: theme.palette.mutedSurface,
                      calloutData: {
                        ...el.calloutData,
                        color: theme.palette.primary,
                        fontFamily: theme.bodyFont,
                        themeId: theme.id,
                        styleOverrides: {
                          ...(el.calloutData.styleOverrides ?? {}),
                          primaryColor: theme.palette.primary,
                          secondaryColor: theme.palette.secondary,
                          accentColor: theme.palette.accent,
                          bgColor: theme.palette.mutedSurface,
                          textColor: theme.palette.text,
                          titleFont: theme.headingFont,
                          bodyFont: theme.bodyFont,
                        },
                      },
                    }
                  : el
              ),
              flow: prev.flow.map((b) =>
                blockIdsOnPage.has(b.id) && b.callout
                  ? {
                      ...b,
                      callout: {
                        ...b.callout,
                        color: theme.palette.primary,
                        fontFamily: theme.bodyFont,
                        themeId: theme.id,
                        styleOverrides: {
                          ...(b.callout.styleOverrides ?? {}),
                          primaryColor: theme.palette.primary,
                          secondaryColor: theme.palette.secondary,
                          accentColor: theme.palette.accent,
                          bgColor: theme.palette.mutedSurface,
                          textColor: theme.palette.text,
                          titleFont: theme.headingFont,
                          bodyFont: theme.bodyFont,
                        },
                      },
                    }
                  : b
              ),
            }),
            `Thème « ${theme.name} » sur la page`
          );
          showToast(`Thème « ${theme.name} » appliqué à la page active`);
          return;
        }

        if (scope === 'chapter') {
          const activeP = layout.pages[activePageIndex];
          const activeChapId =
            doc.flow.find((b) => b.id === selectedBlockId)?.chapterId ??
            activeP?.flowSlices.find((b) => b.block.chapterId)?.block.chapterId ??
            doc.chapters[0]?.id;
          mutateDoc(
            (prev) => ({
              ...prev,
              chapters: prev.chapters.map((c) => (c.id === activeChapId ? { ...c, color: theme.palette.primary } : c)),
              flow: prev.flow.map((b) =>
                b.chapterId === activeChapId && b.callout
                  ? {
                      ...b,
                      callout: {
                        ...b.callout,
                        color: theme.palette.primary,
                        fontFamily: theme.bodyFont,
                        themeId: theme.id,
                        styleOverrides: {
                          ...(b.callout.styleOverrides ?? {}),
                          primaryColor: theme.palette.primary,
                          secondaryColor: theme.palette.secondary,
                          accentColor: theme.palette.accent,
                          bgColor: theme.palette.mutedSurface,
                          textColor: theme.palette.text,
                          titleFont: theme.headingFont,
                          bodyFont: theme.bodyFont,
                        },
                      },
                    }
                  : b
              ),
            }),
            `Thème « ${theme.name} » sur chapitre`
          );
          showToast(`Thème « ${theme.name} » appliqué au chapitre`);
        }
      });
    },
    [activePageIndex, doc.chapters, doc.flow, layout.pages, mutateDoc, selectedBlockId, selectedElementIds, showToast]
  );

  const updateSectionFormat = useCallback(
    (
      sectionId: string,
      patch: Partial<Section>,
      label = 'Format de page',
      applyToMatchingSections = true
    ) => {
      mutateDoc(
        (prev) =>
          applySectionFormatToDocument(prev, sectionId, patch, {
            applyToMatchingSections,
            currentLayout: layoutRef.current,
          }),
        label
      );
    },
    [mutateDoc]
  );

  // Déclenchement auto-save après délai configurable
  useEffect(() => {
    if (screen !== 'editor' || autoSaveStatus !== 'dirty') return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    const delayMs = Math.max(400, Math.min(15000, Number(preferences.autoSaveIntervalMs) || 1200));
    saveTimeoutRef.current = setTimeout(() => {
      void saveNow();
    }, delayMs);
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
    };
  }, [doc, screen, autoSaveStatus, preferences.autoSaveIntervalMs, saveNow]);

  // Garde-fou : sauvegarde périodique même pendant la saisie continue
  useEffect(() => {
    if (screen !== 'editor') return;
    const intervalMs = Math.max(4000, Math.min(20000, (Number(preferences.autoSaveIntervalMs) || 1200) * 3));
    maxWaitIntervalRef.current = setInterval(() => {
      if (autoSaveStatusRef.current === 'dirty') {
        void saveNow();
      }
    }, intervalMs);
    return () => {
      if (maxWaitIntervalRef.current) {
        clearInterval(maxWaitIntervalRef.current);
        maxWaitIntervalRef.current = null;
      }
    };
  }, [screen, preferences.autoSaveIntervalMs, saveNow]);

  // Synchroniser la page active dans les métadonnées de session pour la reprise
  useEffect(() => {
    if (screen !== 'editor') return;
    persistLocalDraftSnapshot(autoSaveStatusRef.current === 'dirty');
  }, [activePageIndex, screen, persistLocalDraftSnapshot]);

  // Sauvegarde d'urgence synchrone avant fermeture/rechargement d'onglet ou changement d'onglet
  useEffect(() => {
    const flushOnLeave = () => {
      if (screenRef.current !== 'editor') return;
      const isDirty = autoSaveStatusRef.current === 'dirty';
      persistLocalDraftSnapshot(isDirty);
      if (isDirty) {
        void saveProject(latestDocRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushOnLeave();
      }
    };
    window.addEventListener('pagehide', flushOnLeave);
    window.addEventListener('beforeunload', flushOnLeave);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushOnLeave);
      window.removeEventListener('beforeunload', flushOnLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [persistLocalDraftSnapshot]);

  const syncSelectionAfterDocumentRestore = useCallback((restored: BookDocument) => {
    const elIds = new Set(restored.elements.map((e) => e.id));
    setSelectedElementIds((prev) => prev.filter((id) => elIds.has(id)));
    const blkIds = new Set(restored.flow.map((b) => b.id));
    setSelectedBlockId((prev) => (prev && blkIds.has(prev) ? prev : null));
  }, []);

  const undo = useCallback(() => {
    const res = historyRef.current.undo(latestDocRef.current);
    if (!res) return;
    revisionRef.current += 1;
    latestDocRef.current = res.document;
    setDoc(res.document);
    syncSelectionAfterDocumentRestore(res.document);
    setHistoryTick((t) => t + 1);
    setAutoSaveStatus('dirty');
    showToast(`Annulé : ${res.label}`);
  }, [showToast, syncSelectionAfterDocumentRestore]);

  const redo = useCallback(() => {
    const res = historyRef.current.redo(latestDocRef.current);
    if (!res) return;
    revisionRef.current += 1;
    latestDocRef.current = res.document;
    setDoc(res.document);
    syncSelectionAfterDocumentRestore(res.document);
    setHistoryTick((t) => t + 1);
    setAutoSaveStatus('dirty');
    showToast(`Rétabli : ${res.label}`);
  }, [showToast, syncSelectionAfterDocumentRestore]);

  const createManualSnapshot = useCallback(
    (label: string) => {
      const snap = createSnapshot(latestDocRef.current, label);
      mutateDoc(
        (prev) => ({
          ...prev,
          snapshots: [snap, ...prev.snapshots].slice(0, 25),
        }),
        `Version : ${label}`
      );
      showToast(`Instantané « ${label} » enregistré`);
    },
    [mutateDoc, showToast]
  );

  const saveAsCopyFile = useCallback(() => {
    const current = latestDocRef.current;
    const slug =
      current.title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/gi, '_')
        .replace(/^_+|_+$/g, '') || 'document';
    const blob = new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.bookstudio.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Copie enregistrée (${slug}.bookstudio.json)`);
  }, [showToast]);

  const resetSelectedElementStyle = useCallback(() => {
    if (selectedElementIds.length > 0) {
      const selId = selectedElementIds[0];
      const target = latestDocRef.current.elements.find((e) => e.id === selId);
      if (!target) return;
      mutateDoc(
        (prev) => ({
          ...prev,
          elements: prev.elements.map((el) => {
            if (el.id !== selId) return el;
            const base = {
              ...el,
              opacity: 1,
              fillOpacity: 1,
              rotationDeg: 0,
              flipX: false,
              flipY: false,
              shadow: undefined,
              borderRadiusMm: el.type === 'text' ? 2 : 0,
              strokeStyle: 'solid' as const,
            };
            if (el.type === 'text' && el.textData) {
              return {
                ...base,
                fillColor: '#FFFFFF',
                strokeColor: 'transparent',
                strokeWidthPt: 0,
                textData: {
                  ...el.textData,
                  align: 'left',
                  lineHeight: 1.4,
                  paddingMm: 2.5,
                  runs: el.textData.runs.map((r) => ({ text: r.text })),
                },
              };
            }
            if (el.type === 'shape') {
              return {
                ...base,
                fillColor: '#DBEAFE',
                strokeColor: '#1E3A8A',
                strokeWidthPt: 1.5,
              };
            }
            if (el.type === 'callout' && el.calloutData) {
              return {
                ...base,
                fillColor: undefined,
                strokeColor: 'transparent',
                strokeWidthPt: 0,
                calloutData: {
                  ...el.calloutData,
                  fontSizePt: 10,
                  fontFamily: undefined,
                  align: 'left',
                  lineHeight: 1.45,
                  styleOverrides: undefined,
                },
              };
            }
            if (el.type === 'image' && el.imageData) {
              return {
                ...base,
                strokeColor: 'transparent',
                strokeWidthPt: 0,
                imageData: {
                  ...el.imageData,
                  frame: 'none',
                  filters: { brightness: 100, contrast: 100, saturate: 100 },
                },
              };
            }
            if (el.type === 'icon' && el.iconData) {
              return {
                ...base,
                fillColor: 'transparent',
                iconData: { ...el.iconData, color: '#2563EB', strokeWidth: 2 },
              };
            }
            return base;
          }),
        }),
        'Réinitialiser le style'
      );
      showToast('Style de l’élément réinitialisé');
      return;
    }

    if (selectedBlockId) {
      mutateDoc(
        (prev) => ({
          ...prev,
          flow: prev.flow.map((blk) => {
            if (blk.id !== selectedBlockId) return blk;
            if (blk.type === 'callout' && blk.callout) {
              return {
                ...blk,
                callout: {
                  ...blk.callout,
                  fontSizePt: 10,
                  fontFamily: undefined,
                  align: 'left',
                  lineHeight: 1.45,
                  styleOverrides: undefined,
                },
              };
            }
            return {
              ...blk,
              align: undefined,
              lineHeight: undefined,
              leftIndentMm: undefined,
              firstLineIndentMm: undefined,
              paragraphBg: undefined,
              runs: blk.runs.map((r) => ({ text: r.text })),
            };
          }),
        }),
        'Réinitialiser le style du bloc'
      );
      showToast('Style du bloc réinitialisé');
    }
  }, [mutateDoc, selectedBlockId, selectedElementIds, showToast]);

  const openProject = useCallback((project: BookDocument, initialPageIndex = 0) => {
    historyRef.current.clear();
    revisionRef.current = 0;
    setHistoryTick((t) => t + 1);
    const cloned = structuredClone(project);
    latestDocRef.current = cloned;
    const computedLayout = paginateDocument(cloned);
    const safePageIdx = clampPageIndex(initialPageIndex, computedLayout.pages.length);
    const profile = getBookTypeProfile(cloned.category);
    setDoc(cloned);
    setShowAllTools(false);
    setLeftTab(profile.defaultLeftTab);
    setActiveRibbonTab((prev) => {
      const normalized = normalizeRibbonTab(prev);
      return profile.ribbonTabs.includes(normalized) ? normalized : 'accueil';
    });
    setActivePageIndex(safePageIdx);
    setSelectedBlockId(cloned.flow[0]?.id ?? null);
    setSelectedElementIds([]);
    setAutoSaveStatus('saved');
    setLastSavedAt(cloned.updatedAt);
    lastSavedAtRef.current = cloned.updatedAt;
    setRecoveredDraftProjectId(null);

    const meta: ActiveSessionMeta = {
      projectId: cloned.id,
      title: cloned.title,
      pageIndex: safePageIdx,
      screen: 'editor',
      dirty: false,
      lastModifiedAt: cloned.updatedAt,
      lastSavedAt: cloned.updatedAt,
      wordCount: computedLayout.wordCount,
      pageCount: computedLayout.pages.length,
      dismissedAt: null,
    };
    saveDraftBackupSync({
      doc: cloned,
      pageIndex: safePageIdx,
      dirty: false,
      capturedAt: new Date().toISOString(),
      wordCount: computedLayout.wordCount,
      pageCount: computedLayout.pages.length,
    });
    saveActiveSessionMeta(meta);
    setActiveSessionMeta(meta);
    setScreen('editor');

    if (safePageIdx > 0) {
      setTimeout(() => {
        document.getElementById(`bs-page-${safePageIdx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    }
  }, []);

  const resumeProject = useCallback(
    (project: BookDocument, pageIndex = 0) => {
      openProject(project, pageIndex);
      showToast(`Reprise de « ${project.title} » (page ${pageIndex + 1})`);
    },
    [openProject, showToast]
  );

  const returnToDashboard = useCallback(async () => {
    await saveNow();
    persistLocalDraftSnapshot(false, lastSavedAtRef.current, 'dashboard');
    setScreen('dashboard');
  }, [persistLocalDraftSnapshot, saveNow]);

  const dismissResumeBanner = useCallback(() => {
    setRecoveredDraftProjectId(null);
    const cur = loadActiveSessionMeta();
    if (cur) {
      const next: ActiveSessionMeta = { ...cur, dismissedAt: new Date().toISOString() };
      saveActiveSessionMeta(next);
      setActiveSessionMeta(next);
    }
  }, []);

  const createNewProject = useCallback(
    async (project: BookDocument) => {
      const normalized: BookDocument = {
        ...project,
        updatedAt: project.updatedAt || new Date().toISOString(),
      };
      setProjects((prev) => {
        const next = [normalized, ...prev.filter((p) => p.id !== normalized.id)];
        return next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      openProject(normalized, 0);
      try {
        await saveProject(normalized);
        const est = await estimateStorageBytes();
        setStorageInfo(est);
      } catch {
        // Le projet reste ouvert dans l'éditeur et sauvegardé dans le secours local
      }
    },
    [openProject]
  );

  const duplicateProject = useCallback(
    async (project: BookDocument) => {
      const copy: BookDocument = {
        ...structuredClone(project),
        id: createId('doc'),
        title: `${project.title} (Copie)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await saveProject(copy);
      await refreshProjects();
      showToast('Projet dupliqué');
    },
    [refreshProjects, showToast]
  );

  const renameProject = useCallback(
    async (id: string, newTitle: string) => {
      const target = projects.find((p) => p.id === id);
      if (!target || !newTitle.trim()) return;
      const updated = { ...target, title: newTitle.trim(), updatedAt: new Date().toISOString() };
      await saveProject(updated);
      if (doc.id === id) {
        setDoc((prev) => ({ ...prev, title: newTitle.trim() }));
      }
      if (activeSessionMeta?.projectId === id) {
        const nextMeta = { ...activeSessionMeta, title: newTitle.trim(), lastModifiedAt: updated.updatedAt };
        saveActiveSessionMeta(nextMeta);
        setActiveSessionMeta(nextMeta);
      }
      await refreshProjects();
    },
    [projects, doc.id, activeSessionMeta, refreshProjects]
  );

  const updateProjectStatus = useCallback(
    async (id: string, status: ProjectStatus) => {
      const target = projects.find((p) => p.id === id);
      if (!target) return;
      await saveProject({ ...target, status, updatedAt: new Date().toISOString() });
      if (doc.id === id) {
        setDoc((prev) => ({ ...prev, status }));
      }
      await refreshProjects();
    },
    [projects, doc.id, refreshProjects]
  );

  const toggleProjectFavorite = useCallback(
    async (id: string) => {
      const target = projects.find((p) => p.id === id);
      if (!target) return;
      const nextFav = !target.isFavorite;
      await saveProject({ ...target, isFavorite: nextFav, updatedAt: new Date().toISOString() });
      if (doc.id === id) {
        setDoc((prev) => ({ ...prev, isFavorite: nextFav }));
      }
      await refreshProjects();
    },
    [projects, doc.id, refreshProjects]
  );

  const toggleProjectShared = useCallback(
    async (id: string) => {
      const target = projects.find((p) => p.id === id);
      if (!target) return;
      const nextShared = !target.isShared;
      await saveProject({ ...target, isShared: nextShared, updatedAt: new Date().toISOString() });
      if (doc.id === id) {
        setDoc((prev) => ({ ...prev, isShared: nextShared }));
      }
      await refreshProjects();
      showToast(nextShared ? 'Projet marqué comme partagé' : 'Projet repassé en privé');
    },
    [projects, doc.id, refreshProjects, showToast]
  );

  const removeProject = useCallback(
    async (id: string) => {
      await deleteProject(id);
      const curDraft = loadDraftBackup();
      if (curDraft?.doc.id === id) {
        clearDraftBackup();
      }
      const curSession = loadActiveSessionMeta();
      if (curSession?.projectId === id) {
        clearActiveSessionMeta();
        setActiveSessionMeta(null);
      }
      if (recoveredDraftProjectId === id) {
        setRecoveredDraftProjectId(null);
      }
      await refreshProjects();
      showToast('Projet supprimé');
    },
    [recoveredDraftProjectId, refreshProjects, showToast]
  );

  const toggleElementSelection = useCallback((id: string, additive: boolean) => {
    setSelectedBlockId(null);
    setSelectedElementIds((prev) => {
      if (!additive) return [id];
      return prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    });
  }, []);

  const updateBlock = useCallback(
    (blockId: string, patch: Partial<FlowBlock>, label = 'Modification texte') => {
      mutateDoc(
        (prev) => ({
          ...prev,
          flow: prev.flow.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
        }),
        label
      );
    },
    [mutateDoc]
  );

  const insertBlockAfter = useCallback(
    (afterBlockId: string | null, newBlock: FlowBlock, label = 'Insertion bloc') => {
      mutateDoc((prev) => {
        const idx = afterBlockId ? prev.flow.findIndex((b) => b.id === afterBlockId) : prev.flow.length - 1;
        const nextFlow = [...prev.flow];
        nextFlow.splice(idx >= 0 ? idx + 1 : nextFlow.length, 0, newBlock);
        return { ...prev, flow: nextFlow };
      }, label);
      setSelectedBlockId(newBlock.id);
      setSelectedElementIds([]);
    },
    [mutateDoc]
  );

  const deleteBlock = useCallback(
    (blockId: string) => {
      const prev = latestDocRef.current;
      const idx = prev.flow.findIndex((b) => b.id === blockId);
      if (idx === -1) return;
      const filtered = prev.flow.filter((b) => b.id !== blockId);
      const fallback = filtered[Math.max(0, idx - 1)]?.id ?? null;
      mutateDoc(
        (d) => ({
          ...d,
          flow: d.flow.filter((b) => b.id !== blockId),
        }),
        'Suppression bloc'
      );
      setSelectedBlockId(fallback);
    },
    [mutateDoc]
  );

  const moveFlowBlock = useCallback(
    (blockId: string, dir: 'up' | 'down') => {
      mutateDoc((prev) => {
        const idx = prev.flow.findIndex((b) => b.id === blockId);
        if (idx === -1) return prev;
        const target = dir === 'up' ? idx - 1 : idx + 1;
        if (target < 0 || target >= prev.flow.length) return prev;
        const nextFlow = [...prev.flow];
        const [item] = nextFlow.splice(idx, 1);
        nextFlow.splice(target, 0, item);
        return { ...prev, flow: nextFlow };
      }, dir === 'up' ? 'Monter bloc' : 'Descendre bloc');
    },
    [mutateDoc]
  );

  const detachFlowBlockToCanvas = useCallback(
    (
      blockId: string,
      rect?: { pageIndex: number; xMm: number; yMm: number; widthMm: number; heightMm: number }
    ) => {
      const targetPageIndex = rect?.pageIndex ?? activePageIndex;
      const xMm = rect?.xMm ?? 24;
      const yMm = rect?.yMm ?? 60;
      const widthMm = rect?.widthMm ?? 155;
      const heightMm = Math.max(24, rect?.heightMm ?? 34);
      const blkExists = latestDocRef.current.flow.some((b) => b.id === blockId);
      if (!blkExists) return;
      const elId = createId('el');

      mutateDoc((prev) => {
        const blk = prev.flow.find((b) => b.id === blockId);
        if (!blk) return prev;
        const pageId = `page-${targetPageIndex + 1}`;

        let newEl: CanvasElement;
        if (blk.type === 'callout' && blk.callout) {
          if (blk.callout.customComponentData) {
            newEl = {
              id: elId,
              pageIndex: targetPageIndex,
              pageId,
              type: 'custom-component',
              layerName: blk.callout.customComponentData.name || 'Composant personnalisé',
              xMm: Number(xMm.toFixed(1)),
              yMm: Number(yMm.toFixed(1)),
              widthMm: Number(widthMm.toFixed(1)),
              heightMm: Number(Math.max(30, heightMm).toFixed(1)),
              rotationDeg: 0,
              zIndex: prev.elements.length + 1,
              opacity: 1,
              locked: false,
              visible: true,
              wrapMode: 'top-bottom',
              anchorType: 'page',
              customComponentData: structuredClone(blk.callout.customComponentData),
            };
          } else {
            newEl = {
              id: elId,
              pageIndex: targetPageIndex,
              pageId,
              type: 'callout',
              layerName: blk.callout.title || 'Encadré',
              xMm: Number(xMm.toFixed(1)),
              yMm: Number(yMm.toFixed(1)),
              widthMm: Number(widthMm.toFixed(1)),
              heightMm: Number(heightMm.toFixed(1)),
              rotationDeg: 0,
              zIndex: prev.elements.length + 1,
              opacity: 1,
              locked: false,
              visible: true,
              wrapMode: 'top-bottom',
              anchorType: 'page',
              calloutData: {
                variant: blk.callout.variant,
                title: blk.callout.title,
                runs: structuredClone(blk.runs),
                stylePreset: blk.callout.stylePreset,
                color: blk.callout.color,
                fontSizePt: blk.callout.fontSizePt ?? 10,
                fontFamily: blk.callout.fontFamily,
                align: blk.callout.align,
                lineHeight: blk.callout.lineHeight,
                componentId: blk.callout.componentId,
                familyId: blk.callout.familyId,
                modelId: blk.callout.modelId,
                layoutVariant: blk.callout.layoutVariant,
                zones: blk.callout.zones ? structuredClone(blk.callout.zones) : undefined,
                columns: blk.callout.columns,
                styleOverrides: blk.callout.styleOverrides
                  ? structuredClone(blk.callout.styleOverrides)
                  : undefined,
                themeId: blk.callout.themeId,
                behavior: blk.callout.behavior === 'inline' ? 'free' : blk.callout.behavior,
                footerNote: blk.callout.footerNote,
                referenceText: blk.callout.referenceText,
                repeatableAcrossPages: blk.callout.repeatableAcrossPages,
              },
            };
          }
        } else if (blk.type === 'table' && blk.table) {
          newEl = {
            id: elId,
            pageIndex: targetPageIndex,
            pageId,
            type: 'table',
            layerName: 'Tableau déplaçable',
            xMm: Number(xMm.toFixed(1)),
            yMm: Number(yMm.toFixed(1)),
            widthMm: Number(widthMm.toFixed(1)),
            heightMm: Number(Math.max(36, heightMm).toFixed(1)),
            rotationDeg: 0,
            zIndex: prev.elements.length + 1,
            opacity: 1,
            locked: false,
            visible: true,
            wrapMode: 'top-bottom',
            anchorType: 'page',
            tableData: structuredClone(blk.table),
          };
        } else if (blk.type === 'equation' && blk.equation) {
          newEl = {
            id: elId,
            pageIndex: targetPageIndex,
            pageId,
            type: 'equation',
            layerName: 'Équation déplaçable',
            xMm: Number(xMm.toFixed(1)),
            yMm: Number(yMm.toFixed(1)),
            widthMm: Number(Math.min(130, widthMm).toFixed(1)),
            heightMm: 22,
            rotationDeg: 0,
            zIndex: prev.elements.length + 1,
            opacity: 1,
            locked: false,
            visible: true,
            wrapMode: 'top-bottom',
            anchorType: 'page',
            equationData: {
              latex: blk.equation.latex,
              fontSizePt: 12,
              color: '#0F172A',
            },
          };
        } else if (blk.type === 'image-inline' && blk.image) {
          newEl = {
            id: elId,
            pageIndex: targetPageIndex,
            pageId,
            type: 'image',
            layerName: blk.image.alt || 'Image',
            xMm: Number(xMm.toFixed(1)),
            yMm: Number(yMm.toFixed(1)),
            widthMm: Number(Math.max(50, widthMm * 0.7).toFixed(1)),
            heightMm: Number(Math.max(40, heightMm).toFixed(1)),
            rotationDeg: 0,
            zIndex: prev.elements.length + 1,
            opacity: 1,
            locked: false,
            visible: true,
            wrapMode: 'top-bottom',
            anchorType: 'page',
            imageData: {
              src: blk.image.src,
              alt: blk.image.alt,
              caption: blk.image.caption,
              frame: blk.image.frame,
              filters: { brightness: 100, contrast: 100, saturate: 100 },
            },
          };
        } else {
          newEl = {
            id: elId,
            pageIndex: targetPageIndex,
            pageId,
            type: 'text',
            layerName: 'Bloc texte libre',
            xMm: Number(xMm.toFixed(1)),
            yMm: Number(yMm.toFixed(1)),
            widthMm: Number(widthMm.toFixed(1)),
            heightMm: Number(Math.max(24, heightMm).toFixed(1)),
            rotationDeg: 0,
            zIndex: prev.elements.length + 1,
            opacity: 1,
            locked: false,
            visible: true,
            wrapMode: 'in-front',
            anchorType: 'page',
            fillColor: '#FFFFFF',
            strokeColor: '#CBD5E1',
            strokeWidthPt: 0.6,
            borderRadiusMm: 2,
            textData: {
              runs: structuredClone(blk.runs),
              align: blk.align ?? 'left',
              verticalAlign: 'top',
              paddingMm: 2.5,
              lineHeight: blk.lineHeight ?? 1.4,
            },
          };
        }

        const remainingFlow = prev.flow.filter((b) => b.id !== blockId);
        return {
          ...prev,
          flow: remainingFlow,
          elements: [...prev.elements, newEl],
        };
      }, 'Convertir en objet libre déplaçable');

      setSelectedBlockId(null);
      setSelectedElementIds([elId]);
      showToast('Bloc converti : vous pouvez maintenant le déplacer et le redimensionner librement');
    },
    [activePageIndex, mutateDoc, showToast]
  );

  const addCanvasElement = useCallback(
    (el: CanvasElement, label = `Ajout ${el.layerName}`) => {
      mutateDoc(
        (prev) => ({
          ...prev,
          elements: [...prev.elements, el],
        }),
        label
      );
      setSelectedElementIds([el.id]);
      setSelectedBlockId(null);
    },
    [mutateDoc]
  );

  const updateCanvasElement = useCallback(
    (id: string, patch: Partial<CanvasElement>, label = 'Modification objet') => {
      mutateDoc(
        (prev) => ({
          ...prev,
          elements: prev.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
        }),
        label
      );
    },
    [mutateDoc]
  );

  const deleteSelectedElements = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    const setIds = new Set(selectedElementIds);
    mutateDoc(
      (prev) => ({
        ...prev,
        elements: prev.elements.filter((el) => !setIds.has(el.id) || el.locked),
      }),
      'Suppression objet(s)'
    );
    setSelectedElementIds([]);
    setEditingElementId(null);
  }, [selectedElementIds, mutateDoc]);

  const copySelectedElements = useCallback(() => {
    const items = doc.elements.filter((el) => selectedElementIds.includes(el.id));
    if (items.length === 0) return;
    clipboardKindRef.current = 'elements';
    setClipboardElements(structuredClone(items));
    showToast(`${items.length} élément(s) copié(s)`);
  }, [doc.elements, selectedElementIds, showToast]);

  const cutSelectedElements = useCallback(() => {
    const items = doc.elements.filter((el) => selectedElementIds.includes(el.id) && !el.locked);
    if (items.length === 0) return;
    clipboardKindRef.current = 'elements';
    setClipboardElements(structuredClone(items));
    const cutIds = new Set(items.map((i) => i.id));
    mutateDoc(
      (prev) => ({
        ...prev,
        elements: prev.elements.filter((el) => !cutIds.has(el.id)),
      }),
      'Couper objet(s)'
    );
    setSelectedElementIds([]);
  }, [doc.elements, selectedElementIds, mutateDoc]);

  const pasteElements = useCallback(() => {
    if (clipboardElements.length === 0) {
      showToast('Presse-papiers vide : copiez d’abord un objet');
      return;
    }
    const pageId = layout.pages[activePageIndex]?.id ?? `page-${activePageIndex + 1}`;
    const pasted = clipboardElements.map((item, idx) => ({
      ...structuredClone(item),
      id: createId('el'),
      pageIndex: activePageIndex,
      pageId,
      xMm: item.xMm + 6,
      yMm: item.yMm + 6,
      zIndex: latestDocRef.current.elements.length + idx + 1,
    }));
    mutateDoc(
      (prev) => ({
        ...prev,
        elements: [...prev.elements, ...pasted],
      }),
      'Coller objet(s)'
    );
    setSelectedElementIds(pasted.map((p) => p.id));
  }, [clipboardElements, activePageIndex, layout.pages, mutateDoc, showToast]);

  const duplicateSelectedElements = useCallback(() => {
    const items = doc.elements.filter((el) => selectedElementIds.includes(el.id));
    if (items.length === 0) return;
    const dupes = items.map((item, idx) => ({
      ...structuredClone(item),
      id: createId('el'),
      layerName: `${item.layerName} (copie)`,
      xMm: item.xMm + 6,
      yMm: item.yMm + 6,
      zIndex: doc.elements.length + idx + 1,
    }));
    mutateDoc(
      (prev) => ({
        ...prev,
        elements: [...prev.elements, ...dupes],
      }),
      'Dupliquer objet(s)'
    );
    setSelectedElementIds(dupes.map((d) => d.id));
  }, [doc.elements, selectedElementIds, mutateDoc]);

  const groupSelectedElements = useCallback(() => {
    if (selectedElementIds.length < 2) return;
    const groupId = createId('grp');
    const setIds = new Set(selectedElementIds);
    mutateDoc(
      (prev) => ({
        ...prev,
        elements: prev.elements.map((el) => (setIds.has(el.id) ? { ...el, groupId } : el)),
      }),
      'Grouper objets'
    );
    showToast('Objets groupés');
  }, [selectedElementIds, mutateDoc, showToast]);

  const ungroupSelectedElements = useCallback(() => {
    if (selectedElementIds.length === 0) return;
    const setIds = new Set(selectedElementIds);
    mutateDoc(
      (prev) => ({
        ...prev,
        elements: prev.elements.map((el) => (setIds.has(el.id) ? { ...el, groupId: undefined } : el)),
      }),
      'Dissocier groupe'
    );
  }, [selectedElementIds, mutateDoc]);

  const alignSelectedElements = useCallback(
    (align: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
      const page = layout.pages[activePageIndex];
      if (!page || selectedElementIds.length === 0) return;
      const setIds = new Set(selectedElementIds);

      mutateDoc(
        (prev) => ({
          ...prev,
          elements: prev.elements.map((el) => {
            if (!setIds.has(el.id) || el.locked) return el;
            switch (align) {
              case 'left':
                return { ...el, xMm: page.leftMarginMm };
              case 'center':
                return { ...el, xMm: (page.widthMm - el.widthMm) / 2 };
              case 'right':
                return { ...el, xMm: page.widthMm - page.rightMarginMm - el.widthMm };
              case 'top':
                return { ...el, yMm: page.topMarginMm + 12 };
              case 'middle':
                return { ...el, yMm: (page.heightMm - el.heightMm) / 2 };
              case 'bottom':
                return { ...el, yMm: page.heightMm - page.bottomMarginMm - el.heightMm - 12 };
            }
          }),
        }),
        `Alignement ${align}`
      );
    },
    [layout.pages, activePageIndex, selectedElementIds, mutateDoc]
  );

  const reorderElementZ = useCallback(
    (id: string, dir: 'front' | 'forward' | 'backward' | 'back') => {
      mutateDoc((prev) => {
        const target = prev.elements.find((e) => e.id === id);
        if (!target) return prev;
        const pageElems = prev.elements
          .filter((e) => e.pageIndex === target.pageIndex)
          .sort((a, b) => a.zIndex - b.zIndex);
        const idx = pageElems.findIndex((e) => e.id === id);
        if (idx === -1) return prev;
        const reordered = [...pageElems];
        const [item] = reordered.splice(idx, 1);
        if (dir === 'front') reordered.push(item);
        else if (dir === 'back') reordered.unshift(item);
        else if (dir === 'forward') reordered.splice(Math.min(reordered.length, idx + 1), 0, item);
        else reordered.splice(Math.max(0, idx - 1), 0, item);

        const zMap = new Map(reordered.map((e, i) => [e.id, i + 1]));
        return {
          ...prev,
          elements: prev.elements.map((e) => (zMap.has(e.id) ? { ...e, zIndex: zMap.get(e.id)! } : e)),
        };
      }, 'Ordre des calques');
    },
    [mutateDoc]
  );

  const updateRunFormattingForBlock = useCallback(
    (blockId: string, patch: Partial<TextRun>) => {
      mutateDoc(
        (prev) => ({
          ...prev,
          flow: prev.flow.map((b) =>
            b.id === blockId
              ? {
                  ...b,
                  runs: (b.runs.length ? b.runs : [{ text: '' }]).map((r) => ({ ...r, ...patch })),
                }
              : b
          ),
        }),
        'Mise en forme texte'
      );
    },
    [mutateDoc]
  );

  const applyStyleToBlock = useCallback(
    (blockId: string, style: StyleDefinition) => {
      mutateDoc(
        (prev) => ({
          ...prev,
          flow: prev.flow.map((b) => {
            if (b.id !== blockId) return b;
            const isHeading = style.role.startsWith('heading-');
            const level = isHeading ? (Number(style.role.split('-')[1]) as 1 | 2 | 3 | 4) : undefined;
            return {
              ...b,
              type: isHeading ? 'heading' : b.type === 'heading' ? 'paragraph' : b.type,
              level,
              styleId: style.id,
              align: style.align,
              lineHeight: style.lineHeight,
              runs: b.runs.map((r) => ({
                ...r,
                fontFamily: undefined,
                fontSizePt: undefined,
                color: undefined,
                bold: undefined,
                italic: undefined,
              })),
            };
          }),
        }),
        `Style ${style.name}`
      );
    },
    [mutateDoc]
  );

  const saveToPersonalLibrary = useCallback(
    async (asset: Omit<LibraryAsset, 'id' | 'createdAt'>) => {
      const full: LibraryAsset = {
        ...asset,
        id: createId('lib'),
        createdAt: new Date().toISOString(),
      };
      await saveLibraryAsset(full);
      const list = await listLibraryAssets();
      setLibraryAssets(list);
      showToast(`« ${asset.name} » ajouté à votre bibliothèque`);
    },
    [showToast]
  );

  const removeFromPersonalLibrary = useCallback(async (id: string) => {
    await deleteLibraryAsset(id);
    const list = await listLibraryAssets();
    setLibraryAssets(list);
  }, []);

  // Raccourcis clavier globaux dans l'éditeur
  useEffect(() => {
    if (screen !== 'editor') return;

    const scrollToPage = (idx: number) => {
      setActivePageIndex(idx);
      document.getElementById(`bs-page-${idx}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    };

    const toggleBlockRunFormat = (prop: 'bold' | 'italic' | 'underline') => {
      if (selectedBlockId) {
        const blk = latestDocRef.current.flow.find((b) => b.id === selectedBlockId);
        if (!blk) return;
        const allSet = blk.runs.length > 0 && blk.runs.every((r) => Boolean(r[prop]));
        updateRunFormattingForBlock(selectedBlockId, { [prop]: !allSet });
        return;
      }
      if (selectedElementIds.length === 1) {
        const el = latestDocRef.current.elements.find((item) => item.id === selectedElementIds[0]);
        if (!el || el.locked) return;
        if (el.type === 'text' && el.textData) {
          const runs = el.textData.runs.length ? el.textData.runs : [{ text: '' }];
          const allSet = runs.every((r) => Boolean(r[prop]));
          mutateDoc(
            (prev) => ({
              ...prev,
              elements: prev.elements.map((item) =>
                item.id === el.id && item.textData
                  ? { ...item, textData: { ...item.textData, runs: runs.map((r) => ({ ...r, [prop]: !allSet })) } }
                  : item
              ),
            }),
            'Mise en forme texte'
          );
        } else if (el.type === 'callout' && el.calloutData) {
          const runs = el.calloutData.runs.length ? el.calloutData.runs : [{ text: '' }];
          const allSet = runs.every((r) => Boolean(r[prop]));
          mutateDoc(
            (prev) => ({
              ...prev,
              elements: prev.elements.map((item) =>
                item.id === el.id && item.calloutData
                  ? { ...item, calloutData: { ...item.calloutData, runs: runs.map((r) => ({ ...r, [prop]: !allSet })) } }
                  : item
              ),
            }),
            'Mise en forme encadré'
          );
        }
      }
    };

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputField = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      );
      const isRichEditable = Boolean(
        target && (target.isContentEditable || target.closest?.('[contenteditable="true"]'))
      );
      const isEditingText = isInputField || isRichEditable;
      const isSheetFocused = Boolean(target?.classList?.contains('bs-page-sheet'));
      const hasWindowSelection = Boolean(window.getSelection()?.toString());

      if (e.key === 'F11') {
        e.preventDefault();
        void toggleNativeFullscreen(document);
        return;
      }

      if (e.key === 'F5' && activeModal === 'none') {
        e.preventDefault();
        setActiveModal('presentation');
        return;
      }

      if (activeModal === 'none' && (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('bs:open-context-menu'));
        return;
      }

      if (e.key === 'Escape') {
        if (activeModal !== 'none') {
          setActiveModal('none');
        } else if (editingElementId) {
          setEditingElementId(null);
        } else {
          setSelectedElementIds([]);
          setSelectedBlockId(null);
          setActiveTool('select');
        }
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === 'k') {
          e.preventDefault();
          setActiveModal((prev) => (prev === 'quick-actions' ? 'none' : 'quick-actions'));
          return;
        }
        if (key === 's' && e.shiftKey) {
          e.preventDefault();
          saveAsCopyFile();
          return;
        }
        if (key === 's') {
          e.preventDefault();
          void saveNow();
          showToast('Document enregistré');
          return;
        }
        if (key === 'f' || key === 'h') {
          e.preventDefault();
          setActiveModal('find-replace');
          return;
        }
        if (key === 'p') {
          e.preventDefault();
          setActiveModal('export');
          return;
        }
        if (key === '+' || key === '=' || e.code === 'NumpadAdd') {
          e.preventDefault();
          zoomIn();
          return;
        }
        if (key === '-' || e.code === 'NumpadSubtract') {
          e.preventDefault();
          zoomOut();
          return;
        }
        if (key === '0' || e.code === 'Numpad0') {
          e.preventDefault();
          resetZoom();
          return;
        }

        if (activeModal !== 'none') return;

        if (key === 'b' && !isInputField) {
          e.preventDefault();
          if (isRichEditable && typeof document.execCommand === 'function') {
            document.execCommand('bold');
          } else {
            toggleBlockRunFormat('bold');
          }
          return;
        }
        if (key === 'i' && !isInputField) {
          e.preventDefault();
          if (isRichEditable && typeof document.execCommand === 'function') {
            document.execCommand('italic');
          } else {
            toggleBlockRunFormat('italic');
          }
          return;
        }
        if (key === 'u' && !isInputField) {
          e.preventDefault();
          if (isRichEditable && typeof document.execCommand === 'function') {
            document.execCommand('underline');
          } else {
            toggleBlockRunFormat('underline');
          }
          return;
        }

        if (e.shiftKey && !isInputField && (key === 'l' || key === 'e' || key === 'r' || key === 'j')) {
          const alignMap: Record<string, 'left' | 'center' | 'right' | 'justify'> = {
            l: 'left',
            e: 'center',
            r: 'right',
            j: 'justify',
          };
          const nextAlign = alignMap[key];
          if (selectedBlockId && nextAlign) {
            e.preventDefault();
            mutateDoc(
              (prev) => ({
                ...prev,
                flow: prev.flow.map((b) => (b.id === selectedBlockId ? { ...b, align: nextAlign } : b)),
              }),
              `Alignement ${nextAlign}`
            );
            return;
          }
        }

        if (e.key === 'Enter' && !isInputField) {
          e.preventDefault();
          const curPage = layout.pages[activePageIndex];
          const secId = curPage?.sectionId ?? latestDocRef.current.sections[0]?.id ?? 'sec-1';
          insertBlockAfter(
            selectedBlockId,
            {
              id: createId('blk'),
              sectionId: secId,
              type: 'page-break',
              styleId: 'body',
              runs: [],
            },
            'Saut de page'
          );
          showToast('Saut de page inséré');
          return;
        }

        if (key === 'z' && !isEditingText) {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
          return;
        }
        if (key === 'y' && !isEditingText) {
          e.preventDefault();
          redo();
          return;
        }
        if (!isEditingText) {
          if (key === 'a') {
            const pageEls = layout.pages[activePageIndex]?.elements ?? [];
            if (pageEls.length > 0) {
              e.preventDefault();
              setSelectedBlockId(null);
              setSelectedElementIds(pageEls.map((el) => el.id));
              showToast(`${pageEls.length} élément(s) sélectionné(s)`);
            }
            return;
          }
          if (key === 'c' && selectedElementIds.length > 0 && !hasWindowSelection) {
            e.preventDefault();
            copySelectedElements();
            return;
          }
          if (key === 'x' && selectedElementIds.length > 0 && !hasWindowSelection) {
            e.preventDefault();
            cutSelectedElements();
            return;
          }
          if (
            key === 'v' &&
            clipboardElements.length > 0 &&
            clipboardKindRef.current === 'elements' &&
            (selectedElementIds.length > 0 || (!isSheetFocused && !selectedBlockId))
          ) {
            e.preventDefault();
            pasteElements();
            return;
          }
          if (key === 'd') {
            e.preventDefault();
            duplicateSelectedElements();
            return;
          }
          if (key === 'l' && !e.shiftKey && selectedElementIds.length > 0) {
            e.preventDefault();
            const selSet = new Set(selectedElementIds);
            const selectedItems = latestDocRef.current.elements.filter((item) => selSet.has(item.id));
            const nextLocked = !selectedItems.every((item) => Boolean(item.locked));
            mutateDoc(
              (prev) => ({
                ...prev,
                elements: prev.elements.map((item) =>
                  selSet.has(item.id) ? { ...item, locked: nextLocked } : item
                ),
              }),
              nextLocked ? 'Verrouiller la position' : 'Déverrouiller la position'
            );
            showToast(nextLocked ? 'Position verrouillée (Ctrl+L)' : 'Position déverrouillée (Ctrl+L)');
            return;
          }
          if (key === 'g') {
            e.preventDefault();
            if (e.shiftKey) ungroupSelectedElements();
            else groupSelectedElements();
            return;
          }
          if ((e.key === '[' || e.key === ']') && selectedElementIds.length === 1) {
            e.preventDefault();
            if (e.key === '[') reorderElementZ(selectedElementIds[0], e.shiftKey ? 'back' : 'backward');
            else reorderElementZ(selectedElementIds[0], e.shiftKey ? 'front' : 'forward');
            return;
          }
        }
        return;
      }

      if (activeModal !== 'none') return;

      if (e.key === 'F2' && !isEditingText && selectedElementIds.length === 1) {
        const el = latestDocRef.current.elements.find((item) => item.id === selectedElementIds[0]);
        if (el) {
          e.preventDefault();
          if (el.type === 'text' || el.type === 'shape' || el.type === 'callout' || el.type === 'custom-component') {
            setEditingElementId(el.id);
          } else if (el.type === 'table') setActiveModal('table-edit');
          else if (el.type === 'chart') setActiveModal('chart-edit');
          else if (el.type === 'equation') setActiveModal('equation');
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && !isEditingText) {
        if (selectedElementIds.length > 0) {
          e.preventDefault();
          deleteSelectedElements();
          return;
        }
        if (!isSheetFocused && selectedBlockId) {
          e.preventDefault();
          deleteBlock(selectedBlockId);
          return;
        }
      }

      if (!isEditingText && selectedElementIds.length > 0 && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.altKey ? 0.2 : e.shiftKey ? 5 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const selSet = new Set(selectedElementIds);
        mutateDoc(
          (prev) => ({
            ...prev,
            elements: prev.elements.map((el) =>
              selSet.has(el.id) && !el.locked
                ? {
                    ...el,
                    xMm: Number((el.xMm + dx).toFixed(1)),
                    yMm: Number((el.yMm + dy).toFixed(1)),
                  }
                : el
            ),
          }),
          'Déplacer objet (clavier)'
        );
        return;
      }

      if (!isEditingText && layout.pages.length > 1) {
        if (e.key === 'PageDown' || ((e.altKey || !isSheetFocused) && e.key === 'ArrowRight')) {
          e.preventDefault();
          scrollToPage(Math.min(layout.pages.length - 1, activePageIndex + 1));
          return;
        }
        if (e.key === 'PageUp' || ((e.altKey || !isSheetFocused) && e.key === 'ArrowLeft')) {
          e.preventDefault();
          scrollToPage(Math.max(0, activePageIndex - 1));
          return;
        }
        if (e.key === 'Home' && !isSheetFocused) {
          e.preventDefault();
          scrollToPage(0);
          return;
        }
        if (e.key === 'End' && !isSheetFocused) {
          e.preventDefault();
          scrollToPage(layout.pages.length - 1);
          return;
        }
      }
    };

    const onNativeClipboard = (ev: ClipboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const selText = window.getSelection()?.toString() ?? '';
      const isTargetText = Boolean(
        selText.length > 0 ||
          (target &&
            (target.tagName === 'INPUT' ||
              target.tagName === 'TEXTAREA' ||
              target.isContentEditable ||
              target.closest?.('[contenteditable="true"]')))
      );
      if (isTargetText) {
        clipboardKindRef.current = 'text';
      }
    };

    window.addEventListener('keydown', handler);
    window.addEventListener('copy', onNativeClipboard);
    window.addEventListener('cut', onNativeClipboard);
    return () => {
      window.removeEventListener('keydown', handler);
      window.removeEventListener('copy', onNativeClipboard);
      window.removeEventListener('cut', onNativeClipboard);
    };
  }, [
    screen,
    activeModal,
    editingElementId,
    selectedBlockId,
    selectedElementIds,
    clipboardElements.length,
    activePageIndex,
    layout.pages,
    saveNow,
    saveAsCopyFile,
    showToast,
    zoomIn,
    zoomOut,
    resetZoom,
    undo,
    redo,
    mutateDoc,
    updateRunFormattingForBlock,
    insertBlockAfter,
    deleteBlock,
    copySelectedElements,
    cutSelectedElements,
    pasteElements,
    duplicateSelectedElements,
    groupSelectedElements,
    ungroupSelectedElements,
    reorderElementZ,
    deleteSelectedElements,
  ]);

  const canUndo = useMemo(() => {
    void historyTick;
    return historyRef.current.canUndo();
  }, [historyTick]);

  const canRedo = useMemo(() => {
    void historyTick;
    return historyRef.current.canRedo();
  }, [historyTick]);

  const undoLabel = useMemo(() => {
    void historyTick;
    return historyRef.current.getUndoLabel();
  }, [historyTick]);

  const redoLabel = useMemo(() => {
    void historyTick;
    return historyRef.current.getRedoLabel();
  }, [historyTick]);

  const historyTrail = useMemo(() => {
    void historyTick;
    return historyRef.current.getHistoryTrail();
  }, [historyTick]);

  return (
    <BookStudioContext.Provider
      value={{
        screen,
        setScreen,
        projects,
        storageInfo,
        libraryAssets,
        preferences,
        updatePreferences,
        setZoom,
        zoomIn,
        zoomOut,
        resetZoom,
        doc,
        layout,
        autoSaveStatus,
        lastSavedAt,
        activeSessionMeta,
        recoveredDraftProjectId,
        activePageIndex,
        setActivePageIndex,
        selectedBlockId,
        setSelectedBlockId,
        selectedElementIds,
        setSelectedElementIds,
        editingElementId,
        setEditingElementId,
        toggleElementSelection,
        bookProfile,
        showAllTools,
        setShowAllTools,
        activeRibbonTab,
        setActiveRibbonTab,
        ribbonCollapsed,
        setRibbonCollapsed,
        isFocusMode,
        toggleFocusMode,
        leftDockMode,
        setLeftDockMode,
        leftTab,
        setLeftTab,
        rightTab,
        setRightTab,
        rightSection,
        setRightSection,
        openInspectorSection,
        activeTool,
        setActiveTool,
        drawColor,
        setDrawColor,
        drawWidthPt,
        setDrawWidthPt,
        activeModal,
        setActiveModal,
        didacticModalVariant,
        didacticModalInline,
        setDidacticModalInline,
        openDidacticModal,
        editingWorkshopComponentId,
        openWorkshopModal,
        applyThemeWithScope,
        toastMessage,
        showToast,
        mutateDoc,
        updateSectionFormat,
        undo,
        redo,
        canUndo,
        canRedo,
        undoLabel,
        redoLabel,
        historyTrail,
        saveNow,
        saveAsCopyFile,
        createManualSnapshot,
        resetSelectedElementStyle,
        openProject,
        resumeProject,
        returnToDashboard,
        dismissResumeBanner,
        createNewProject,
        duplicateProject,
        renameProject,
        updateProjectStatus,
        toggleProjectFavorite,
        toggleProjectShared,
        removeProject,
        refreshProjects,
        updateBlock,
        insertBlockAfter,
        deleteBlock,
        moveFlowBlock,
        detachFlowBlockToCanvas,
        addCanvasElement,
        updateCanvasElement,
        deleteSelectedElements,
        copySelectedElements,
        cutSelectedElements,
        pasteElements,
        canPaste: clipboardElements.length > 0,
        duplicateSelectedElements,
        groupSelectedElements,
        ungroupSelectedElements,
        alignSelectedElements,
        reorderElementZ,
        updateRunFormattingForBlock,
        applyStyleToBlock,
        saveToPersonalLibrary,
        removeFromPersonalLibrary,
      }}
    >
      {children}
    </BookStudioContext.Provider>
  );
};

export function useBookStudio(): BookStudioContextValue {
  const ctx = useContext(BookStudioContext);
  if (!ctx) {
    throw new Error('useBookStudio doit être utilisé dans BookStudioProvider');
  }
  return ctx;
}
