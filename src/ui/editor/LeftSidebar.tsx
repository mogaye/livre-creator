import React, { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  FilePlus,
  FolderKanban,
  GripVertical,
  Heading,
  Image as ImageIcon,
  Layers,
  Library,
  Pencil,
  Plus,
  SlidersHorizontal,
  Star,
  Table2,
  Trash2,
} from 'lucide-react';
import type {
  CanvasElement,
  HeaderFooterSlot,
  MasterPageTemplate,
  NumberingFormat,
  PageFormatKey,
  PageOrientation,
  Section,
} from '../../core/model/types';
import { createDefaultSection, createId } from '../../core/model/defaults';
import {
  addChapterToDocument,
  reorderChapters,
} from '../../core/editorial/editorialTools';
import { replaceRunsPreservingFirstStyle } from '../../core/editorial/formatting';
import { getPlainTextFromRuns } from '../../core/layout/paginator';
import { buildSectionFormatPatch, PAGE_FORMAT_GROUPS, PAGE_FORMATS } from '../../core/layout/units';
import { type LeftSidebarTab, useBookStudio } from '../../state/useBookStudio';
import { openGlobalContextMenu } from './EditorContextMenu';
import { RIBBON_TABS } from './Ribbon';
import { SideToolPanel } from './SideToolPanel';

const SIDEBAR_TABS: { id: LeftSidebarTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'thumbnails', label: 'Pages', icon: Layers },
  { id: 'chapters', label: 'Chapitres', icon: BookOpen },
  { id: 'headings', label: 'Plan', icon: Heading },
  { id: 'sections', label: 'Sections', icon: FolderKanban },
  { id: 'images', label: 'Images', icon: ImageIcon },
  { id: 'tables', label: 'Tableaux', icon: Table2 },
  { id: 'bookmarks', label: 'Signets', icon: Bookmark },
  { id: 'library', label: 'Biblio', icon: Library },
];

export const CollapsedLeftRail: React.FC = () => {
  const {
    bookProfile,
    showAllTools,
    leftDockMode,
    setLeftDockMode,
    activeRibbonTab,
    leftTab,
    setLeftTab,
    updatePreferences,
  } = useBookStudio();

  const visibleSidebarTabs = (
    showAllTools
      ? SIDEBAR_TABS
      : SIDEBAR_TABS.filter((t) => bookProfile.sidebarTabs.includes(t.id))
  ).map((t) => (t.id === 'thumbnails' ? { ...t, label: bookProfile.pagesTabLabel } : t));

  const activeRibbonLabel = RIBBON_TABS.find((t) => t.id === activeRibbonTab)?.label ?? 'Outils';

  return (
    <aside
      aria-label="Barre d'icônes navigation"
      className="no-print hidden md:flex flex-col items-center py-2.5 gap-1.5 w-12 border-r bs-edit-panel shrink-0 select-none overflow-y-auto bs-no-scrollbar"
    >
      <button
        type="button"
        onClick={() => updatePreferences({ leftPanelOpen: true })}
        title="Déplier le panneau de navigation"
        aria-label="Déplier le panneau de navigation"
        className="w-8 h-8 rounded-xl bs-edit-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center justify-center transition shrink-0"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      <div className="w-6 h-px bg-[var(--bs-border)] my-0.5 shrink-0" />

      <button
        type="button"
        onClick={() => {
          setLeftDockMode('tools');
          updatePreferences({ leftPanelOpen: true });
        }}
        title={`Outils : ${activeRibbonLabel}`}
        aria-label={`Outils : ${activeRibbonLabel}`}
        className={`w-8 h-8 rounded-xl flex items-center justify-center transition shrink-0 ${
          leftDockMode === 'tools'
            ? 'bs-edit-primary'
            : 'text-[var(--bs-muted)] hover:bg-white/70 dark:hover:bg-white/10 hover:text-[var(--bs-text)]'
        }`}
      >
        <SlidersHorizontal className="w-4 h-4" />
      </button>

      <div className="w-6 h-px bg-[var(--bs-border)] my-0.5 shrink-0" />

      {visibleSidebarTabs.map((t) => {
        const Icon = t.icon;
        const active = leftDockMode === 'nav' && leftTab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setLeftDockMode('nav');
              setLeftTab(t.id);
              updatePreferences({ leftPanelOpen: true });
            }}
            title={t.label}
            aria-label={t.label}
            className={`w-8 h-8 rounded-xl flex items-center justify-center transition shrink-0 ${
              active
                ? 'bs-edit-primary'
                : 'text-[var(--bs-muted)] hover:bg-white/70 dark:hover:bg-white/10 hover:text-[var(--bs-text)]'
            }`}
          >
            <Icon className="w-4 h-4" />
          </button>
        );
      })}
    </aside>
  );
};

export const LeftSidebar: React.FC<{ widthPx?: number; onCollapse?: () => void }> = ({
  widthPx = 268,
  onCollapse,
}) => {
  const {
    doc,
    layout,
    bookProfile,
    showAllTools,
    activePageIndex,
    setActivePageIndex,
    setSelectedBlockId,
    setSelectedElementIds,
    leftDockMode,
    setLeftDockMode,
    activeRibbonTab,
    leftTab,
    setLeftTab,
    mutateDoc,
    updateSectionFormat,
    libraryAssets,
    addCanvasElement,
    removeFromPersonalLibrary,
    showToast,
  } = useBookStudio();

  const [selectedPageSet, setSelectedPageSet] = useState<number[]>([]);
  const [dragPageIdx, setDragPageIdx] = useState<number | null>(null);
  const [dragChapterIdx, setDragChapterIdx] = useState<number | null>(null);
  const [dragOverChapterIdx, setDragOverChapterIdx] = useState<number | null>(null);
  const [masterPageName, setMasterPageName] = useState('Gabarit 1');
  const [showAddChapterForm, setShowAddChapterForm] = useState(false);
  const [chapterTitleDraft, setChapterTitleDraft] = useState('Nouveau Chapitre');
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [editChapterTitle, setEditChapterTitle] = useState('');
  const [editChapterSubtitle, setEditChapterSubtitle] = useState('');
  const [editChapterColor, setEditChapterColor] = useState('#2563EB');
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);

  const jumpToPage = (idx: number) => {
    const safeIdx = Math.max(0, Math.min(layout.pages.length - 1, idx));
    setActivePageIndex(safeIdx);
    const el = document.getElementById(`bs-page-${safeIdx}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleAddStandalonePage = () => {
    const nextIdx = layout.pages.length;
    const secId = layout.pages[activePageIndex]?.sectionId ?? doc.sections[0].id;
    mutateDoc((prev) => {
      const metas = [...prev.pageMetas];
      while (metas.length <= nextIdx) {
        metas.push({ id: `page-${metas.length + 1}`, sectionId: secId });
      }
      metas[nextIdx] = { ...metas[nextIdx], isStandalone: true, label: `Page ${nextIdx + 1}` };
      return { ...prev, pageMetas: metas };
    }, 'Ajouter une page');
    setTimeout(() => jumpToPage(nextIdx), 60);
  };

  const handleDuplicatePage = (pageIdx: number) => {
    const targetIdx = layout.pages.length;
    const secId = layout.pages[pageIdx]?.sectionId ?? doc.sections[0].id;
    mutateDoc((prev) => {
      const elems = prev.elements
        .filter((e) => e.pageIndex === pageIdx)
        .map((e) => ({
          ...structuredClone(e),
          id: createId('el'),
          pageIndex: targetIdx,
          pageId: `page-${targetIdx + 1}`,
        }));
      const metas = [...prev.pageMetas];
      while (metas.length <= targetIdx) {
        metas.push({ id: `page-${metas.length + 1}`, sectionId: secId });
      }
      return {
        ...prev,
        pageMetas: metas,
        elements: [...prev.elements, ...elems],
      };
    }, `Dupliquer page ${pageIdx + 1}`);
    showToast(`Page ${pageIdx + 1} dupliquée à la fin du document`);
  };

  const handleDeletePage = (pageIdx: number) => {
    if (layout.pages.length <= 1) return;
    mutateDoc((prev) => {
      // Retirer les éléments libres de cette page et décaler les pages suivantes
      const remainingElems = prev.elements
        .filter((e) => e.pageIndex !== pageIdx)
        .map((e) => (e.pageIndex > pageIdx ? { ...e, pageIndex: e.pageIndex - 1 } : e));
      // Retirer les blocs de flux qui commencent sur cette page si c'est une page fluide isolée
      const sliceBlockIds = new Set(layout.pages[pageIdx]?.flowSlices.map((s) => s.block.id) ?? []);
      const nextFlow =
        sliceBlockIds.size > 0 && prev.flow.length > sliceBlockIds.size
          ? prev.flow.filter((b) => !sliceBlockIds.has(b.id))
          : prev.flow;
      const nextMetas = prev.pageMetas.filter((_, idx) => idx !== pageIdx);
      return {
        ...prev,
        flow: nextFlow,
        elements: remainingElems,
        pageMetas: nextMetas,
      };
    }, `Supprimer page ${pageIdx + 1}`);
    const nextLen = Math.max(1, layout.pages.length - 1);
    if (activePageIndex >= nextLen) {
      setActivePageIndex(nextLen - 1);
    }
  };

  const handleSwapPageElements = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    const hasElementsOrMeta =
      doc.elements.some((e) => e.pageIndex === fromIdx || e.pageIndex === toIdx) ||
      Boolean(doc.pageMetas[fromIdx] || doc.pageMetas[toIdx]);
    if (!hasElementsOrMeta) {
      showToast('Pages purement fluides : réorganisez les chapitres ou les blocs pour modifier l’ordre');
      return;
    }
    mutateDoc((prev) => {
      const nextElems = prev.elements.map((e) => {
        if (e.pageIndex === fromIdx) return { ...e, pageIndex: toIdx, pageId: `page-${toIdx + 1}` };
        if (e.pageIndex === toIdx) return { ...e, pageIndex: fromIdx, pageId: `page-${fromIdx + 1}` };
        return e;
      });
      const metas = [...prev.pageMetas];
      const maxIdx = Math.max(fromIdx, toIdx);
      while (metas.length <= maxIdx) {
        const secId = layout.pages[metas.length]?.sectionId ?? prev.sections[0].id;
        metas.push({ id: `page-${metas.length + 1}`, sectionId: secId });
      }
      const tmp = metas[fromIdx];
      metas[fromIdx] = { ...metas[toIdx], id: `page-${fromIdx + 1}` };
      metas[toIdx] = { ...tmp, id: `page-${toIdx + 1}` };
      return { ...prev, elements: nextElems, pageMetas: metas };
    }, `Échanger éléments page ${fromIdx + 1} ↔ ${toIdx + 1}`);
    jumpToPage(toIdx);
  };

  const togglePageMetaFlag = (pageIdx: number, key: 'isHidden' | 'isBookmarked' | 'isFavorite') => {
    const secId = layout.pages[pageIdx]?.sectionId ?? doc.sections[0].id;
    mutateDoc((prev) => {
      const metas = [...prev.pageMetas];
      while (metas.length <= pageIdx) {
        metas.push({ id: `page-${metas.length + 1}`, sectionId: secId });
      }
      metas[pageIdx] = { ...metas[pageIdx], [key]: !metas[pageIdx][key] };
      return { ...prev, pageMetas: metas };
    }, 'Mettre à jour repère page');
  };

  const imagesList = [
    ...doc.elements
      .filter((e) => e.type === 'image')
      .map((e) => ({ id: e.id, name: e.layerName, pageIndex: e.pageIndex, kind: 'element' as const })),
    ...doc.flow
      .filter((b) => b.type === 'image-inline')
      .map((b) => ({
        id: b.id,
        name: b.image?.alt || 'Image intégrée',
        pageIndex: layout.blockPageMap[b.id] ?? 0,
        kind: 'block' as const,
      })),
  ];

  const tablesList = [
    ...doc.elements
      .filter((e) => e.type === 'table')
      .map((e) => ({ id: e.id, name: e.layerName, pageIndex: e.pageIndex, kind: 'element' as const })),
    ...doc.flow
      .filter((b) => b.type === 'table')
      .map((b, i) => ({
        id: b.id,
        name: `Tableau ${i + 1} (${b.table?.rows.length ?? 0} lignes)`,
        pageIndex: layout.blockPageMap[b.id] ?? 0,
        kind: 'block' as const,
      })),
  ];

  const visibleSidebarTabs = (
    showAllTools
      ? SIDEBAR_TABS
      : SIDEBAR_TABS.filter((t) => bookProfile.sidebarTabs.includes(t.id))
  ).map((t) => (t.id === 'thumbnails' ? { ...t, label: bookProfile.pagesTabLabel } : t));

  const activeTabInfo =
    visibleSidebarTabs.find((t) => t.id === leftTab) ?? visibleSidebarTabs[0] ?? SIDEBAR_TABS[0];
  const activeRibbonLabel = RIBBON_TABS.find((t) => t.id === activeRibbonTab)?.label ?? 'Outils';

  return (
    <aside
      style={{ width: `${widthPx}px` }}
      className="no-print max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:z-30 max-md:shadow-2xl border-r bs-edit-panel flex flex-col shrink-0 select-none overflow-hidden"
    >
      {/* En-tête compact : Bascule Outils / Navigation + bouton Replier */}
      <div className="h-9 px-2 border-b bs-edit-bar flex items-center justify-between gap-1.5 shrink-0">
        <div className="flex items-center gap-0.5 p-0.5 rounded-xl bs-edit-inset flex-1 min-w-0">
          <button
            onClick={() => setLeftDockMode('tools')}
            title={activeRibbonLabel}
            className={`flex-1 min-w-0 py-1 px-2 rounded-lg text-[11px] font-semibold truncate transition ${
              leftDockMode === 'tools'
                ? 'bs-edit-primary'
                : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
            }`}
          >
            {activeRibbonLabel}
          </button>
          <button
            onClick={() => setLeftDockMode('nav')}
            className={`shrink-0 py-1 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
              leftDockMode === 'nav'
                ? 'bs-edit-primary'
                : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
            }`}
          >
            Navigation
          </button>
        </div>

        {onCollapse && (
          <button
            onClick={onCollapse}
            title="Replier ce panneau pour élargir la page"
            aria-label="Replier le panneau gauche"
            className="p-1.5 rounded-lg bs-edit-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition shrink-0"
          >
            <ChevronLeft className="hidden md:block w-3.5 h-3.5" />
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="md:hidden w-3.5 h-3.5" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        )}
      </div>

      {leftDockMode === 'tools' ? (
        <div className="flex-1 overflow-y-auto p-3">
          <SideToolPanel />
        </div>
      ) : (
        <>
          {/* Barre d'icônes compacte adaptée au type de livre */}
          <div className="p-1.5 border-b border-slate-200/70 dark:border-white/10 shrink-0">
            <div
              className="grid gap-0.5 p-1 rounded-xl bs-edit-inset"
              style={{ gridTemplateColumns: `repeat(${visibleSidebarTabs.length}, minmax(0, 1fr))` }}
            >
              {visibleSidebarTabs.map((t) => {
                const Icon = t.icon;
                const active = leftTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setLeftTab(t.id)}
                    title={t.label}
                    className={`py-1.5 rounded-lg flex items-center justify-center transition ${
                      active
                        ? 'bs-edit-primary'
                        : 'text-[var(--bs-muted)] hover:bg-white/60 dark:hover:bg-white/10 hover:text-[var(--bs-text)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-3 pt-2 text-[10.5px] font-bold uppercase tracking-wider text-[var(--bs-muted)]">
            {activeTabInfo.label}
          </div>

          {/* Contenu du panneau gauche */}
          <div className="flex-1 overflow-y-auto p-3 pt-2 space-y-2.5">
        {/* 1. MINIATURES DES PAGES */}
        {leftTab === 'thumbnails' && (
          <>
            <div className="flex items-center justify-between px-1 pb-1 gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--bs-muted)] truncate">
                p. {activePageIndex + 1}/{layout.pages.length} · {layout.wordCount} mots
              </span>
              <button
                onClick={handleAddStandalonePage}
                className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 text-[11px] font-semibold flex items-center gap-1 hover:bg-blue-600 hover:text-white transition shrink-0"
              >
                <FilePlus className="w-3 h-3" /> Page
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {layout.pages.map((page) => {
                const isActive = page.pageIndex === activePageIndex;
                const isSelected = selectedPageSet.includes(page.pageIndex);
                const hidden = Boolean(page.meta?.isHidden);
                const bookmarked = Boolean(page.meta?.isBookmarked);
                const favorite = Boolean(page.meta?.isFavorite);

                return (
                  <div
                    key={page.id + page.pageIndex}
                    data-bs-page-thumb={page.pageIndex}
                    tabIndex={0}
                    draggable
                    onDragStart={() => setDragPageIdx(page.pageIndex)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragPageIdx !== null) {
                        handleSwapPageElements(dragPageIdx, page.pageIndex);
                        setDragPageIdx(null);
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      openGlobalContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        kind: 'page-thumb',
                        pageIndex: page.pageIndex,
                        openerEl: e.currentTarget,
                      });
                    }}
                    onClick={(e) => {
                      if (e.ctrlKey || e.shiftKey) {
                        setSelectedPageSet((prev) =>
                          prev.includes(page.pageIndex) ? prev.filter((i) => i !== page.pageIndex) : [...prev, page.pageIndex]
                        );
                      } else {
                        setSelectedPageSet([]);
                        jumpToPage(page.pageIndex);
                      }
                    }}
                    className={`group relative rounded-xl p-2 cursor-pointer transition ${
                      isActive
                        ? 'bs-edit-card ring-2 ring-blue-500/70'
                        : isSelected
                        ? 'bs-edit-card ring-2 ring-indigo-400/70'
                        : 'bs-edit-card opacity-90 hover:opacity-100'
                    } ${hidden ? 'opacity-50' : ''}`}
                  >
                    {/* Actions rapides au survol */}
                    <div
                      className="absolute top-1.5 right-1.5 z-10 flex items-center gap-0.5 px-1 py-0.5 rounded-lg bg-white/95 dark:bg-slate-800/95 backdrop-blur-xs shadow-sm border border-slate-200/80 dark:border-white/10 transition-opacity opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => togglePageMetaFlag(page.pageIndex, 'isBookmarked')}
                        title="Signet"
                        className={`p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 ${bookmarked ? 'text-blue-600' : ''}`}
                      >
                        <Bookmark className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={() => togglePageMetaFlag(page.pageIndex, 'isFavorite')}
                        title="Favori"
                        className={`p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 ${favorite ? 'text-amber-500' : ''}`}
                      >
                        <Star className="w-2.5 h-2.5" />
                      </button>
                      <button
                        onClick={() => togglePageMetaFlag(page.pageIndex, 'isHidden')}
                        title={hidden ? 'Afficher la page' : 'Masquer temporairement'}
                        className={`p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 ${hidden ? 'text-rose-500' : ''}`}
                      >
                        {hidden ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                      </button>
                      <button
                        onClick={() => handleDuplicatePage(page.pageIndex)}
                        title="Dupliquer la page"
                        className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <Copy className="w-2.5 h-2.5" />
                      </button>
                      <button
                        disabled={layout.pages.length <= 1}
                        onClick={() => handleDeletePage(page.pageIndex)}
                        title={layout.pages.length <= 1 ? 'Impossible de supprimer la dernière page' : 'Supprimer la page'}
                        className="p-0.5 rounded hover:bg-rose-100 text-rose-600 disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>

                    {/* Miniature compacte */}
                    <div
                      style={{ aspectRatio: `${page.widthMm} / ${page.heightMm}` }}
                      className="mx-auto w-16 max-h-24 bg-white rounded shadow-xs border border-slate-200/80 p-1.5 overflow-hidden flex flex-col gap-0.5 relative text-[4px] text-slate-700 leading-tight"
                    >
                      {page.isParityBlank ? (
                        <div className="m-auto text-center text-[5.5px] text-slate-400 italic">Page blanche</div>
                      ) : (
                        <>
                          {page.flowSlices.slice(0, 6).map((s, idx) => (
                            <div
                              key={s.block.id + idx}
                              className={
                                s.block.type === 'heading'
                                  ? 'font-bold text-blue-900 truncate'
                                  : s.block.type === 'callout'
                                  ? 'bg-blue-50 border-l-2 border-blue-500 px-0.5 truncate'
                                  : 'text-slate-600 line-clamp-2'
                              }
                            >
                              {s.lines?.map((l) => l.text).join(' ') || getPlainTextFromRuns(s.block.runs) || 'Bloc'}
                            </div>
                          ))}
                          {page.elements.map((el) => (
                            <div
                              key={el.id}
                              style={{
                                left: `${(el.xMm / page.widthMm) * 100}%`,
                                top: `${(el.yMm / page.heightMm) * 100}%`,
                                width: `${(el.widthMm / page.widthMm) * 100}%`,
                                height: `${(el.heightMm / page.heightMm) * 100}%`,
                                backgroundColor: el.fillColor || '#DBEAFE',
                              }}
                              className="absolute opacity-75 border border-blue-400 rounded-[1px]"
                            />
                          ))}
                        </>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-1 text-[10.5px] min-w-0">
                      <span className="font-semibold text-[var(--bs-text)] whitespace-nowrap truncate">
                        p. {page.displayNumber || page.pageNumber}
                        {page.meta?.groupName ? ` · ${page.meta.groupName}` : ''}
                      </span>
                      {(bookmarked || favorite || hidden) && (
                        <span className="flex items-center gap-0.5 shrink-0">
                          {bookmarked && <Bookmark className="w-2.5 h-2.5 text-blue-600" />}
                          {favorite && <Star className="w-2.5 h-2.5 text-amber-500" />}
                          {hidden && <EyeOff className="w-2.5 h-2.5 text-rose-500" />}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Gabarits de page réutilisables (Master Pages) */}
            <div className="mt-3 pt-3 border-t border-[var(--bs-border)] space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--bs-muted)]">
                  Gabarits de page
                </span>
                <span className="text-[10px] text-[var(--bs-muted)] tabular-nums">
                  {(doc.masterPages ?? []).length}
                </span>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const activePage = layout.pages[activePageIndex] ?? layout.pages[0];
                  if (!activePage) return;
                  const tplName = masterPageName.trim() || `Gabarit ${(doc.masterPages?.length ?? 0) + 1}`;
                  const newMaster: MasterPageTemplate = {
                    id: createId('mp'),
                    name: tplName,
                    createdAt: new Date().toISOString(),
                    hideHeader: activePage.meta?.hideHeader,
                    hideFooter: activePage.meta?.hideFooter,
                    customBackground: activePage.meta?.customBackground,
                    pageDesignOverride: activePage.meta?.pageDesignOverride
                      ? structuredClone(activePage.meta.pageDesignOverride)
                      : undefined,
                    elements: activePage.elements.map((el) => structuredClone(el)),
                  };
                  mutateDoc(
                    (prev) => ({
                      ...prev,
                      masterPages: [...(prev.masterPages ?? []), newMaster],
                    }),
                    `Enregistrer gabarit ${tplName}`
                  );
                  setMasterPageName(`Gabarit ${(doc.masterPages?.length ?? 0) + 2}`);
                  showToast(`Gabarit « ${tplName} » enregistré depuis la page ${activePage.pageNumber}`);
                }}
                className="flex items-center gap-1"
              >
                <input
                  type="text"
                  value={masterPageName}
                  onChange={(e) => setMasterPageName(e.target.value)}
                  aria-label="Nom du gabarit de page"
                  placeholder="Nom du gabarit…"
                  className="flex-1 min-w-0 px-2 py-1 text-[11px] bs-input"
                />
                <button
                  type="submit"
                  className="px-2 py-1 rounded-lg bs-edit-btn text-[10.5px] font-semibold shrink-0"
                  title="Enregistrer la mise en forme et les objets de la page active comme gabarit"
                >
                  Enregistrer
                </button>
              </form>

              {(doc.masterPages ?? []).length > 0 && (
                <div className="space-y-1">
                  {(doc.masterPages ?? []).map((mp) => (
                    <div
                      key={mp.id}
                      className="p-2 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/70 flex items-center justify-between gap-1.5 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{mp.name}</div>
                        <div className="text-[10px] text-[var(--bs-muted)] truncate">
                          {mp.elements.length} objet(s){mp.pageDesignOverride ? ' · Design' : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const targets =
                              selectedPageSet.length > 0 ? selectedPageSet : [activePageIndex];
                            mutateDoc((prev) => {
                              const metas = [...prev.pageMetas];
                              let nextElems = [...prev.elements];
                              for (const targetIdx of targets) {
                                const secId =
                                  layout.pages[targetIdx]?.sectionId ?? prev.sections[0].id;
                                while (metas.length <= targetIdx) {
                                  metas.push({ id: `page-${metas.length + 1}`, sectionId: secId });
                                }
                                metas[targetIdx] = {
                                  ...metas[targetIdx],
                                  hideHeader: mp.hideHeader,
                                  hideFooter: mp.hideFooter,
                                  customBackground: mp.customBackground,
                                  pageDesignOverride: mp.pageDesignOverride
                                    ? structuredClone(mp.pageDesignOverride)
                                    : metas[targetIdx].pageDesignOverride,
                                };
                                const clonedElems = mp.elements.map((el) => ({
                                  ...structuredClone(el),
                                  id: createId('el'),
                                  pageIndex: targetIdx,
                                  pageId: `page-${targetIdx + 1}`,
                                }));
                                nextElems = [...nextElems, ...clonedElems];
                              }
                              return { ...prev, pageMetas: metas, elements: nextElems };
                            }, `Appliquer gabarit ${mp.name}`);
                            showToast(
                              targets.length > 1
                                ? `Gabarit « ${mp.name} » appliqué à ${targets.length} pages`
                                : `Gabarit « ${mp.name} » appliqué à la page ${targets[0] + 1}`
                            );
                          }}
                          className="px-2 py-0.5 rounded-md bs-edit-primary text-[10px] font-semibold"
                        >
                          Appliquer
                        </button>
                        <button
                          type="button"
                          aria-label={`Supprimer gabarit ${mp.name}`}
                          onClick={() =>
                            mutateDoc(
                              (prev) => ({
                                ...prev,
                                masterPages: (prev.masterPages ?? []).filter((m) => m.id !== mp.id),
                              }),
                              `Supprimer gabarit ${mp.name}`
                            )
                          }
                          className="p-1 rounded hover:bg-rose-100 text-rose-600"
                          title="Supprimer ce gabarit"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* 2. CHAPITRES */}
        {leftTab === 'chapters' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--bs-muted)] tabular-nums">
                {doc.chapters.length} chapitre{doc.chapters.length > 1 ? 's' : ''}
              </span>
              <button
                onClick={() => {
                  setChapterTitleDraft(`Chapitre ${doc.chapters.length + 1}`);
                  setShowAddChapterForm(true);
                }}
                className="px-2.5 py-1 rounded-xl bs-edit-primary text-[11px] font-semibold flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Ajouter
              </button>
            </div>
            {showAddChapterForm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = chapterTitleDraft.trim();
                  if (!trimmed) return;
                  const res = addChapterToDocument(doc, trimmed);
                  mutateDoc(() => res.doc, `Chapitre ${trimmed}`);
                  setSelectedBlockId(res.headingBlock.id);
                  setShowAddChapterForm(false);
                  showToast(`Chapitre « ${trimmed} » créé`);
                }}
                className="p-2 rounded-xl border border-blue-400 bg-[var(--bs-surface-alt)] space-y-1.5"
              >
                <input
                  autoFocus
                  type="text"
                  value={chapterTitleDraft}
                  onChange={(e) => setChapterTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowAddChapterForm(false);
                  }}
                  placeholder="Titre du chapitre…"
                  className="w-full px-2 py-1 text-xs rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] outline-none"
                />
                <div className="flex gap-1">
                  <button type="submit" className="flex-1 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold">
                    Créer
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddChapterForm(false)}
                    className="px-2 py-1 rounded border border-[var(--bs-border)] text-[11px]"
                  >
                    Annuler
                  </button>
                </div>
              </form>
            )}
            {doc.chapters.map((ch, idx) => {
              const pIdx =
                (ch.startBlockId ? layout.blockPageMap[ch.startBlockId] : undefined) ??
                layout.chapterPageMap[ch.id] ??
                0;
              const pageLabel = layout.pages[pIdx]?.displayNumber || String(pIdx + 1);
              const isEditing = editingChapterId === ch.id;
              return (
                <div
                  key={ch.id}
                  data-bs-chapter-id={ch.id}
                  tabIndex={isEditing ? undefined : 0}
                  draggable={!isEditing}
                  onDragStart={() => setDragChapterIdx(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverChapterIdx !== idx) setDragOverChapterIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverChapterIdx === idx) setDragOverChapterIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragChapterIdx(null);
                    setDragOverChapterIdx(null);
                  }}
                  onDrop={() => {
                    if (dragChapterIdx !== null && dragChapterIdx !== idx) {
                      mutateDoc((prev) => reorderChapters(prev, dragChapterIdx, idx), 'Réorganiser chapitres');
                    }
                    setDragChapterIdx(null);
                    setDragOverChapterIdx(null);
                  }}
                  onContextMenu={(e) => {
                    if (isEditing) return;
                    e.preventDefault();
                    e.stopPropagation();
                    openGlobalContextMenu({
                      x: e.clientX,
                      y: e.clientY,
                      kind: 'chapter',
                      pageIndex: pIdx,
                      chapterId: ch.id,
                      openerEl: e.currentTarget,
                    });
                  }}
                  onClick={() => {
                    if (isEditing) return;
                    jumpToPage(pIdx);
                    if (ch.startBlockId) setSelectedBlockId(ch.startBlockId);
                  }}
                  className={`group p-2.5 rounded-xl border bg-[var(--bs-surface-alt)] cursor-pointer space-y-1.5 transition ${
                    dragOverChapterIdx === idx && dragChapterIdx !== idx
                      ? 'border-blue-500 ring-2 ring-blue-500/40'
                      : 'border-[var(--bs-border)] hover:border-blue-500'
                  }`}
                >
                  {isEditing ? (
                    <form
                      onClick={(e) => e.stopPropagation()}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = editChapterTitle.trim();
                        if (!trimmed) return;
                        mutateDoc((prev) => {
                          const nextChapters = prev.chapters.map((c) =>
                            c.id === ch.id
                              ? {
                                  ...c,
                                  title: trimmed,
                                  subtitle: editChapterSubtitle.trim() || undefined,
                                  color: editChapterColor,
                                }
                              : c
                          );
                          const nextFlow = ch.startBlockId
                            ? prev.flow.map((b) =>
                                b.id === ch.startBlockId
                                  ? { ...b, runs: replaceRunsPreservingFirstStyle(b.runs, trimmed) }
                                  : b
                              )
                            : prev.flow;
                          return { ...prev, chapters: nextChapters, flow: nextFlow };
                        }, `Modifier chapitre ${trimmed}`);
                        setEditingChapterId(null);
                      }}
                      className="space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          aria-label="Couleur du chapitre"
                          value={editChapterColor}
                          onChange={(e) => setEditChapterColor(e.target.value)}
                          className="w-6 h-6 border-0 bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          autoFocus
                          type="text"
                          aria-label="Nom du chapitre"
                          value={editChapterTitle}
                          onChange={(e) => setEditChapterTitle(e.target.value)}
                          className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        aria-label="Sous-titre du chapitre"
                        placeholder="Sous-titre (optionnel)…"
                        value={editChapterSubtitle}
                        onChange={(e) => setEditChapterSubtitle(e.target.value)}
                        className="w-full px-2 py-1 text-[11px] rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] outline-none"
                      />
                      <div className="flex gap-1">
                        <button
                          type="submit"
                          className="flex-1 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Valider
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingChapterId(null)}
                          className="px-2 py-1 rounded border border-[var(--bs-border)] text-[11px]"
                        >
                          Annuler
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold flex items-center gap-1.5 min-w-0 truncate">
                          <GripVertical className="w-3.5 h-3.5 text-[var(--bs-muted)] shrink-0 cursor-grab" />
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: ch.color }} />
                          <span className="truncate">
                            {ch.number}. {ch.title}
                          </span>
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <span className="text-[10px] font-semibold text-[var(--bs-muted)] mr-0.5 tabular-nums">
                            p. {pageLabel}
                          </span>
                          <button
                            type="button"
                            disabled={idx === 0}
                            title="Monter le chapitre"
                            aria-label={`Monter le chapitre ${ch.title}`}
                            onClick={() =>
                              mutateDoc((prev) => reorderChapters(prev, idx, idx - 1), 'Monter chapitre')
                            }
                            className="p-0.5 rounded hover:bg-[var(--bs-surface)] text-[var(--bs-muted)] hover:text-[var(--bs-text)] disabled:opacity-25"
                          >
                            <ChevronUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === doc.chapters.length - 1}
                            title="Descendre le chapitre"
                            aria-label={`Descendre le chapitre ${ch.title}`}
                            onClick={() =>
                              mutateDoc((prev) => reorderChapters(prev, idx, idx + 1), 'Descendre chapitre')
                            }
                            className="p-0.5 rounded hover:bg-[var(--bs-surface)] text-[var(--bs-muted)] hover:text-[var(--bs-text)] disabled:opacity-25"
                          >
                            <ChevronDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Modifier ce chapitre"
                            aria-label={`Modifier le chapitre ${ch.title}`}
                            onClick={() => {
                              setEditingChapterId(ch.id);
                              setEditChapterTitle(ch.title);
                              setEditChapterSubtitle(ch.subtitle ?? '');
                              setEditChapterColor(ch.color);
                            }}
                            className="p-1 rounded hover:bg-[var(--bs-surface)] text-[var(--bs-muted)] hover:text-blue-600"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Supprimer ce chapitre"
                            aria-label={`Supprimer le chapitre ${ch.title}`}
                            onClick={() => {
                              mutateDoc((prev) => {
                                const filtered = prev.chapters
                                  .filter((c) => c.id !== ch.id)
                                  .map((c, i) => ({ ...c, number: String(i + 1) }));
                                const nextFlow = prev.flow.map((b) =>
                                  b.chapterId === ch.id ? { ...b, chapterId: undefined } : b
                                );
                                return { ...prev, chapters: filtered, flow: nextFlow };
                              }, `Supprimer chapitre ${ch.title}`);
                              showToast(`Chapitre « ${ch.title} » supprimé`);
                            }}
                            className="p-1 rounded hover:bg-rose-100 text-rose-600"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      {ch.subtitle && <div className="text-[10px] text-[var(--bs-muted)] truncate">{ch.subtitle}</div>}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 3. PLAN / TITRES */}
        {leftTab === 'headings' && (
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase text-[var(--bs-muted)] mb-2">Plan du document</div>
            {layout.tocEntries.length === 0 ? (
              <p className="text-xs text-[var(--bs-muted)]">Aucun titre détecté.</p>
            ) : (
              layout.tocEntries.map((entry) => (
                <button
                  key={entry.blockId}
                  onClick={() => {
                    jumpToPage(entry.pageIndex);
                    setSelectedBlockId(entry.blockId);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelectedBlockId(entry.blockId);
                    setSelectedElementIds([]);
                    openGlobalContextMenu({
                      x: e.clientX,
                      y: e.clientY,
                      kind: 'flow',
                      pageIndex: entry.pageIndex,
                      blockId: entry.blockId,
                      openerEl: e.currentTarget,
                    });
                  }}
                  style={{ paddingLeft: `${8 + (entry.level - 1) * 12}px` }}
                  className="w-full text-left py-1.5 pr-2 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                >
                  <span className={`truncate ${entry.level === 1 ? 'font-bold' : ''}`}>{entry.title}</span>
                  <span className="text-[10px] text-[var(--bs-muted)] shrink-0">p. {entry.displayPageNumber}</span>
                </button>
              ))
            )}
          </div>
        )}

        {/* 4. SECTIONS */}
        {leftTab === 'sections' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-[var(--bs-muted)]">Sections ({doc.sections.length})</span>
              <button
                onClick={() => {
                  const sec = createDefaultSection({ title: `Section ${doc.sections.length + 1}` });
                  mutateDoc(
                    (prev) => ({
                      ...prev,
                      sections: [...prev.sections, sec],
                      flow: [
                        ...prev.flow,
                        { id: createId('brk'), sectionId: sec.id, type: 'section-break', styleId: 'body', runs: [], targetSectionId: sec.id },
                        { id: createId('blk'), sectionId: sec.id, type: 'paragraph', styleId: 'body', runs: [{ text: `Début de ${sec.title}` }] },
                      ],
                    }),
                    'Nouvelle section'
                  );
                  setExpandedSectionId(sec.id);
                }}
                className="px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Section
              </button>
            </div>
            {doc.sections.map((sec, secIdx) => {
              const secPageIdx = Math.max(0, layout.pages.findIndex((p) => p.sectionId === sec.id));
              const isExpanded = expandedSectionId === sec.id;
              const updateSec = (patch: Partial<Section>, label: string) =>
                mutateDoc(
                  (prev) => ({
                    ...prev,
                    sections: prev.sections.map((s) => (s.id === sec.id ? { ...s, ...patch } : s)),
                  }),
                  label
                );
              const updateSlot = (
                slotKey: 'header' | 'footer' | 'evenHeader' | 'evenFooter',
                patch: Partial<HeaderFooterSlot>,
                label: string
              ) =>
                mutateDoc(
                  (prev) => ({
                    ...prev,
                    sections: prev.sections.map((s) => {
                      if (s.id !== sec.id) return s;
                      const fallback = slotKey.includes('Header') ? s.header : s.footer;
                      const current = s[slotKey] ?? { ...fallback };
                      return { ...s, [slotKey]: { ...current, ...patch } };
                    }),
                  }),
                  label
                );

              const renderSlotEditor = (
                slotKey: 'header' | 'footer' | 'evenHeader' | 'evenFooter',
                title: string,
                slot: HeaderFooterSlot
              ) => (
                <div className="p-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] space-y-1.5 text-[10.5px]">
                  <div className="flex items-center justify-between font-semibold">
                    <span>{title}</span>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={slot.enabled}
                        onChange={(e) => updateSlot(slotKey, { enabled: e.target.checked }, `Activer ${title}`)}
                      />
                      Actif
                    </label>
                  </div>
                  {slot.enabled && (
                    <>
                      <div className="grid grid-cols-3 gap-1">
                        <input
                          placeholder="Gauche"
                          aria-label={`${title} gauche`}
                          value={slot.leftText}
                          onChange={(e) => updateSlot(slotKey, { leftText: e.target.value }, `${title} gauche`)}
                          className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                        />
                        <input
                          placeholder="Centre"
                          aria-label={`${title} centre`}
                          value={slot.centerText}
                          onChange={(e) => updateSlot(slotKey, { centerText: e.target.value }, `${title} centre`)}
                          className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                        />
                        <input
                          placeholder="Droite"
                          aria-label={`${title} droite`}
                          value={slot.rightText}
                          onChange={(e) => updateSlot(slotKey, { rightText: e.target.value }, `${title} droite`)}
                          className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={slot.showRule}
                            onChange={(e) => updateSlot(slotKey, { showRule: e.target.checked }, `Filet ${title}`)}
                          />
                          Filet
                        </label>
                        <label className="flex items-center gap-1">
                          <span>pt</span>
                          <input
                            type="number"
                            min={6}
                            max={16}
                            value={slot.fontSizePt}
                            onChange={(e) =>
                              updateSlot(slotKey, { fontSizePt: Number(e.target.value) || 9 }, `Taille ${title}`)
                            }
                            className="w-10 px-1 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-right"
                          />
                        </label>
                        <input
                          type="color"
                          aria-label={`Couleur ${title}`}
                          value={slot.color}
                          onChange={(e) => updateSlot(slotKey, { color: e.target.value }, `Couleur ${title}`)}
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </div>
                    </>
                  )}
                </div>
              );

              return (
                <div key={sec.id} className="p-2.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] space-y-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <input
                      value={sec.title}
                      onChange={(e) => updateSec({ title: e.target.value }, 'Renommer section')}
                      className="flex-1 min-w-0 font-bold bg-transparent border-b border-[var(--bs-border)] pb-1 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => jumpToPage(secPageIdx)}
                      title={`Aller à la page ${secPageIdx + 1}`}
                      className="px-1.5 py-0.5 rounded bg-[var(--bs-surface)] border border-[var(--bs-border)] text-[10px] font-semibold hover:border-blue-500"
                    >
                      p. {secPageIdx + 1}
                    </button>
                    {doc.sections.length > 1 && (
                      <button
                        type="button"
                        title="Supprimer cette section"
                        aria-label={`Supprimer ${sec.title}`}
                        onClick={() => {
                          const fallbackSecId = doc.sections[secIdx === 0 ? 1 : secIdx - 1].id;
                          mutateDoc((prev) => ({
                            ...prev,
                            sections: prev.sections.filter((s) => s.id !== sec.id),
                            flow: prev.flow
                              .filter((b) => !(b.type === 'section-break' && b.targetSectionId === sec.id))
                              .map((b) => (b.sectionId === sec.id ? { ...b, sectionId: fallbackSecId } : b)),
                            chapters: prev.chapters.map((c) =>
                              c.sectionId === sec.id ? { ...c, sectionId: fallbackSecId } : c
                            ),
                            pageMetas: prev.pageMetas.map((m) =>
                              m.sectionId === sec.id ? { ...m, sectionId: fallbackSecId } : m
                            ),
                          }), `Supprimer ${sec.title}`);
                          showToast(`Section « ${sec.title} » fusionnée et supprimée`);
                        }}
                        className="p-1 rounded hover:bg-rose-100 text-rose-600"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <select
                      aria-label={`Format page ${sec.title}`}
                      value={sec.format}
                      onChange={(e) => {
                        const nextFmt = e.target.value as PageFormatKey;
                        updateSectionFormat(
                          sec.id,
                          buildSectionFormatPatch(nextFmt, sec),
                          `Format ${PAGE_FORMATS[nextFmt].shortLabel}`,
                          false
                        );
                      }}
                      className="px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] truncate"
                    >
                      {PAGE_FORMAT_GROUPS.map((grp) => (
                        <optgroup key={grp.label} label={grp.label}>
                          {grp.keys.map((k) => (
                            <option key={k} value={k}>
                              {PAGE_FORMATS[k].label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <select
                      aria-label={`Orientation ${sec.title}`}
                      value={sec.orientation}
                      onChange={(e) =>
                        updateSectionFormat(
                          sec.id,
                          { orientation: e.target.value as PageOrientation },
                          'Orientation section',
                          false
                        )
                      }
                      className="px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                    >
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Paysage</option>
                    </select>
                  </div>

                  {sec.format === 'CUSTOM' && (
                    <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                      <input
                        type="number"
                        aria-label={`Largeur ${sec.title}`}
                        min={50}
                        max={800}
                        value={sec.customWidthMm}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (!Number.isFinite(v)) return;
                          updateSectionFormat(
                            sec.id,
                            { customWidthMm: Math.max(50, Math.min(800, v)) },
                            'Largeur section',
                            false
                          );
                        }}
                        className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                      />
                      <input
                        type="number"
                        aria-label={`Hauteur ${sec.title}`}
                        min={50}
                        max={800}
                        value={sec.customHeightMm}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (!Number.isFinite(v)) return;
                          updateSectionFormat(
                            sec.id,
                            { customHeightMm: Math.max(50, Math.min(800, v)) },
                            'Hauteur section',
                            false
                          );
                        }}
                        className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <select
                      aria-label={`Format numérotation ${sec.title}`}
                      value={sec.numberingFormat}
                      onChange={(e) =>
                        updateSec({ numberingFormat: e.target.value as NumberingFormat }, 'Numérotation section')
                      }
                      className="px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                    >
                      <option value="arabic">1, 2, 3</option>
                      <option value="roman-upper">I, II, III</option>
                      <option value="roman-lower">i, ii, iii</option>
                      <option value="alpha-upper">A, B, C</option>
                      <option value="none">Sans numéro</option>
                    </select>
                    <select
                      aria-label={`Début de section ${sec.title}`}
                      value={sec.startOn}
                      onChange={(e) =>
                        updateSec({ startOn: e.target.value as Section['startOn'] }, 'Début de section')
                      }
                      className="px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                    >
                      <option value="any">Continu</option>
                      <option value="next">Page suivante</option>
                      <option value="odd">Page impaire (recto)</option>
                      <option value="even">Page paire (verso)</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedSectionId(isExpanded ? null : sec.id)}
                    className="w-full py-1 px-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[10.5px] font-semibold flex items-center justify-between hover:border-blue-500"
                  >
                    <span>En-têtes, pieds &amp; options</span>
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>

                  {isExpanded && (
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                        <label className="flex items-center gap-1.5 col-span-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sec.restartNumbering}
                            onChange={(e) =>
                              updateSec({ restartNumbering: e.target.checked }, 'Redémarrer numérotation')
                            }
                          />
                          Redémarrer numérotation de page
                        </label>
                        {sec.restartNumbering && (
                          <label className="block">
                            <span className="text-[10px] text-[var(--bs-muted)]">N° départ</span>
                            <input
                              type="number"
                              min={1}
                              value={sec.startPageNumber}
                              onChange={(e) =>
                                updateSec(
                                  { startPageNumber: Math.max(1, Number(e.target.value) || 1) },
                                  'Page départ section'
                                )
                              }
                              className="w-full mt-0.5 px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                            />
                          </label>
                        )}
                        <label className="block">
                          <span className="text-[10px] text-[var(--bs-muted)]">Écart col. (mm)</span>
                          <input
                            type="number"
                            min={2}
                            max={24}
                            step={0.5}
                            value={sec.columnGapMm}
                            onChange={(e) =>
                              updateSec(
                                { columnGapMm: Math.max(2, Math.min(24, Number(e.target.value) || 6)) },
                                'Écart colonnes'
                              )
                            }
                            className="w-full mt-0.5 px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                          />
                        </label>
                      </div>

                      <label className="flex items-center gap-1.5 text-[10.5px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.differentEvenOdd}
                          onChange={(e) =>
                            updateSec({ differentEvenOdd: e.target.checked }, 'Pages paires/impaires')
                          }
                        />
                        En-tête/pied distinct (pages paires/impaires)
                      </label>

                      {renderSlotEditor('header', 'En-tête', sec.header)}
                      {renderSlotEditor('footer', 'Pied de page', sec.footer)}
                      {sec.differentEvenOdd && (
                        <>
                          {renderSlotEditor(
                            'evenHeader',
                            'En-tête (pages paires)',
                            sec.evenHeader ?? { ...sec.header }
                          )}
                          {renderSlotEditor(
                            'evenFooter',
                            'Pied de page (pages paires)',
                            sec.evenFooter ?? { ...sec.footer }
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 5. IMAGES */}
        {leftTab === 'images' && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase text-[var(--bs-muted)] mb-1">
              Liste des images ({imagesList.length})
            </div>
            {imagesList.length === 0 ? (
              <p className="text-xs text-[var(--bs-muted)]">Aucune image dans le document.</p>
            ) : (
              imagesList.map((im) => (
                <button
                  key={im.id}
                  onClick={() => {
                    jumpToPage(im.pageIndex);
                    if (im.kind === 'element') setSelectedElementIds([im.id]);
                    else setSelectedBlockId(im.id);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setActivePageIndex(im.pageIndex);
                    if (im.kind === 'element') {
                      setSelectedElementIds([im.id]);
                      openGlobalContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        kind: 'element',
                        pageIndex: im.pageIndex,
                        elementId: im.id,
                        openerEl: e.currentTarget,
                      });
                    } else {
                      setSelectedBlockId(im.id);
                      setSelectedElementIds([]);
                      openGlobalContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        kind: 'flow',
                        pageIndex: im.pageIndex,
                        blockId: im.id,
                        openerEl: e.currentTarget,
                      });
                    }
                  }}
                  className="w-full text-left p-2 rounded-lg border border-[var(--bs-border)] hover:border-blue-500 text-xs flex items-center justify-between"
                >
                  <span className="truncate">{im.name}</span>
                  <span className="text-[10px] text-[var(--bs-muted)]">p. {im.pageIndex + 1}</span>
                </button>
              ))
            )}
          </div>
        )}

        {/* 6. TABLEAUX */}
        {leftTab === 'tables' && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase text-[var(--bs-muted)] mb-1">
              Liste des tableaux ({tablesList.length})
            </div>
            {tablesList.length === 0 ? (
              <p className="text-xs text-[var(--bs-muted)]">Aucun tableau inséré.</p>
            ) : (
              tablesList.map((tb) => (
                <button
                  key={tb.id}
                  onClick={() => {
                    jumpToPage(tb.pageIndex);
                    if (tb.kind === 'element') setSelectedElementIds([tb.id]);
                    else setSelectedBlockId(tb.id);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setActivePageIndex(tb.pageIndex);
                    if (tb.kind === 'element') {
                      setSelectedElementIds([tb.id]);
                      openGlobalContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        kind: 'element',
                        pageIndex: tb.pageIndex,
                        elementId: tb.id,
                        openerEl: e.currentTarget,
                      });
                    } else {
                      setSelectedBlockId(tb.id);
                      setSelectedElementIds([]);
                      openGlobalContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        kind: 'flow',
                        pageIndex: tb.pageIndex,
                        blockId: tb.id,
                        openerEl: e.currentTarget,
                      });
                    }
                  }}
                  className="w-full text-left p-2 rounded-lg border border-[var(--bs-border)] hover:border-blue-500 text-xs flex items-center justify-between"
                >
                  <span className="truncate">{tb.name}</span>
                  <span className="text-[10px] text-[var(--bs-muted)]">p. {tb.pageIndex + 1}</span>
                </button>
              ))
            )}
          </div>
        )}

        {/* 7. SIGNETS & FAVORIS */}
        {leftTab === 'bookmarks' && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase text-[var(--bs-muted)] mb-1">Signets & Pages favorites</div>
            {layout.pages.filter((p) => p.meta?.isBookmarked || p.meta?.isFavorite).length === 0 ? (
              <p className="text-xs text-[var(--bs-muted)]">
                Marquez une page via l’icône Signet ou Étoile sur sa miniature.
              </p>
            ) : (
              layout.pages
                .filter((p) => p.meta?.isBookmarked || p.meta?.isFavorite)
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => jumpToPage(p.pageIndex)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      openGlobalContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        kind: 'page-thumb',
                        pageIndex: p.pageIndex,
                        openerEl: e.currentTarget,
                      });
                    }}
                    className="w-full text-left p-2 rounded-lg border border-[var(--bs-border)] hover:border-blue-500 text-xs flex items-center justify-between"
                  >
                    <span className="font-semibold">
                      {p.meta?.isFavorite ? '★ ' : ''}
                      {p.meta?.isBookmarked ? '🔖 ' : ''}
                      Page {p.displayNumber || p.pageNumber}
                    </span>
                    <span className="text-[10px] text-[var(--bs-muted)] truncate max-w-[110px]">
                      {p.activeChapterTitle}
                    </span>
                  </button>
                ))
            )}
          </div>
        )}

        {/* 8. BIBLIOTHÈQUE PERSONNELLE */}
        {leftTab === 'library' && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase text-[var(--bs-muted)]">
              Bibliothèque personnelle ({libraryAssets.length})
            </div>
            {libraryAssets.length === 0 ? (
              <p className="text-xs text-[var(--bs-muted)]">
                Sélectionnez un objet graphique ou encadré et cliquez « Enregistrer dans ma bibliothèque » dans le panneau droit.
              </p>
            ) : (
              libraryAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="p-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] flex items-center justify-between gap-2 text-xs"
                >
                  <button
                    onClick={() => {
                      const raw = structuredClone(asset.payload) as CanvasElement;
                      addCanvasElement(
                        {
                          ...raw,
                          id: createId('el'),
                          pageIndex: activePageIndex,
                          pageId: layout.pages[activePageIndex]?.id ?? 'page-1',
                          zIndex: doc.elements.length + 1,
                        },
                        `Insertion depuis bibliothèque : ${asset.name}`
                      );
                    }}
                    className="font-semibold text-left truncate hover:text-blue-600 flex-1"
                  >
                    + {asset.name}
                  </button>
                  <button
                    onClick={() => void removeFromPersonalLibrary(asset.id)}
                    className="text-rose-500 p-1 hover:bg-rose-50 rounded"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
        </>
      )}
    </aside>
  );
};
