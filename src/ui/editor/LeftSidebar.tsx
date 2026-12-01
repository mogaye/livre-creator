import React, { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ChevronLeft,
  Copy,
  Eye,
  EyeOff,
  FilePlus,
  FolderKanban,
  Heading,
  Image as ImageIcon,
  Layers,
  Library,
  Plus,
  Star,
  Table2,
  Trash2,
} from 'lucide-react';
import type { CanvasElement, NumberingFormat } from '../../core/model/types';
import { createDefaultSection, createId } from '../../core/model/defaults';
import {
  addChapterToDocument,
  reorderChapters,
} from '../../core/editorial/editorialTools';
import { getPlainTextFromRuns } from '../../core/layout/paginator';
import { type LeftSidebarTab, useBookStudio } from '../../state/useBookStudio';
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

export const LeftSidebar: React.FC<{ widthPx?: number; onCollapse?: () => void }> = ({
  widthPx = 244,
  onCollapse,
}) => {
  const {
    doc,
    layout,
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
    libraryAssets,
    addCanvasElement,
    removeFromPersonalLibrary,
    showToast,
  } = useBookStudio();

  const [selectedPageSet, setSelectedPageSet] = useState<number[]>([]);
  const [dragPageIdx, setDragPageIdx] = useState<number | null>(null);
  const [dragChapterIdx, setDragChapterIdx] = useState<number | null>(null);
  const [showAddChapterForm, setShowAddChapterForm] = useState(false);
  const [chapterTitleDraft, setChapterTitleDraft] = useState('Nouveau Chapitre');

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
  };

  const handleSwapPageElements = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    mutateDoc((prev) => {
      const nextElems = prev.elements.map((e) => {
        if (e.pageIndex === fromIdx) return { ...e, pageIndex: toIdx, pageId: `page-${toIdx + 1}` };
        if (e.pageIndex === toIdx) return { ...e, pageIndex: fromIdx, pageId: `page-${fromIdx + 1}` };
        return e;
      });
      return { ...prev, elements: nextElems };
    }, `Déplacer page ${fromIdx + 1} → ${toIdx + 1}`);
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

  const activeTabInfo = SIDEBAR_TABS.find((t) => t.id === leftTab) ?? SIDEBAR_TABS[0];
  const activeRibbonLabel = RIBBON_TABS.find((t) => t.id === activeRibbonTab)?.label ?? 'Outils';

  return (
    <aside
      style={{ width: `${widthPx}px` }}
      className="no-print border-r border-[var(--bs-border)] bg-[var(--bs-surface)] flex flex-col shrink-0 select-none overflow-hidden"
    >
      {/* En-tête compact : Bascule Outils / Navigation + bouton Replier */}
      <div className="h-9 px-2 border-b border-[var(--bs-border)] flex items-center justify-between gap-1.5 bg-[var(--bs-surface-alt)]/55 shrink-0">
        <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-lg bg-[var(--bs-surface-alt)] flex-1">
          <button
            onClick={() => setLeftDockMode('tools')}
            className={`py-1 px-1.5 rounded-md text-[11px] font-semibold truncate transition ${
              leftDockMode === 'tools'
                ? 'bg-[var(--bs-surface)] text-blue-600 shadow-2xs'
                : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
            }`}
          >
            {activeRibbonLabel}
          </button>
          <button
            onClick={() => setLeftDockMode('nav')}
            className={`py-1 px-1.5 rounded-md text-[11px] font-semibold truncate transition ${
              leftDockMode === 'nav'
                ? 'bg-[var(--bs-surface)] text-blue-600 shadow-2xs'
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
            className="p-1 rounded-md text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:bg-[var(--bs-surface)] transition shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {leftDockMode === 'tools' ? (
        <div className="flex-1 overflow-y-auto p-3">
          <SideToolPanel />
        </div>
      ) : (
        <>
          {/* Barre d'icônes compacte sur 1 seule ligne */}
          <div className="grid grid-cols-8 gap-0.5 p-1.5 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/30 shrink-0">
            {SIDEBAR_TABS.map((t) => {
              const Icon = t.icon;
              const active = leftTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setLeftTab(t.id)}
                  title={t.label}
                  className={`py-1.5 rounded-lg flex items-center justify-center transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-[var(--bs-muted)] hover:bg-[var(--bs-surface-alt)] hover:text-[var(--bs-text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          <div className="px-3 pt-2 text-[10.5px] font-bold uppercase tracking-wider text-[var(--bs-muted)]">
            {activeTabInfo.label}
          </div>

          {/* Contenu du panneau gauche */}
          <div className="flex-1 overflow-y-auto p-3 pt-2 space-y-2.5">
        {/* 1. MINIATURES DES PAGES */}
        {leftTab === 'thumbnails' && (
          <>
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--bs-muted)]">
                {layout.pages.length} Page{layout.pages.length > 1 ? 's' : ''}
              </span>
              <button
                onClick={handleAddStandalonePage}
                className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 text-[11px] font-semibold flex items-center gap-1 hover:bg-blue-600 hover:text-white transition"
              >
                <FilePlus className="w-3 h-3" /> Page
              </button>
            </div>

            <div className="space-y-3.5">
              {layout.pages.map((page) => {
                const isActive = page.pageIndex === activePageIndex;
                const isSelected = selectedPageSet.includes(page.pageIndex);
                const hidden = Boolean(page.meta?.isHidden);
                const bookmarked = Boolean(page.meta?.isBookmarked);
                const favorite = Boolean(page.meta?.isFavorite);

                return (
                  <div
                    key={page.id + page.pageIndex}
                    draggable
                    onDragStart={() => setDragPageIdx(page.pageIndex)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragPageIdx !== null) {
                        handleSwapPageElements(dragPageIdx, page.pageIndex);
                        setDragPageIdx(null);
                      }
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
                    className={`group rounded-2xl border p-3 cursor-pointer transition ${
                      isActive
                        ? 'border-blue-500/70 bg-blue-50/50 dark:bg-blue-950/30 shadow-xs'
                        : isSelected
                        ? 'border-indigo-400 bg-indigo-50/40'
                        : 'border-transparent bg-[var(--bs-surface-alt)]/65 hover:bg-[var(--bs-surface-alt)] hover:border-[var(--bs-border)]'
                    } ${hidden ? 'opacity-50' : ''}`}
                  >
                    {/* Miniature réelle */}
                    <div className="mx-auto w-28 aspect-[210/297] bg-white rounded-md shadow-sm border border-slate-200/80 p-2 overflow-hidden flex flex-col gap-1 relative text-[5px] text-slate-700 leading-tight">
                      {page.isParityBlank ? (
                        <div className="m-auto text-center text-[7px] text-slate-400 italic">Page paire/impaire blanche</div>
                      ) : (
                        <>
                          {page.flowSlices.slice(0, 7).map((s, idx) => (
                            <div
                              key={s.block.id + idx}
                              className={
                                s.block.type === 'heading'
                                  ? 'font-bold text-blue-900 truncate'
                                  : s.block.type === 'callout'
                                  ? 'bg-blue-50 border-l-2 border-blue-500 px-1 py-0.5 truncate'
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

                    <div className="mt-2.5 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[var(--bs-text)]">
                        p. {page.displayNumber || page.pageNumber}
                        {page.meta?.groupName ? ` · ${page.meta.groupName}` : ''}
                      </span>
                      <div
                        className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => togglePageMetaFlag(page.pageIndex, 'isBookmarked')}
                          title="Signet"
                          className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 ${bookmarked ? 'text-blue-600' : ''}`}
                        >
                          <Bookmark className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => togglePageMetaFlag(page.pageIndex, 'isFavorite')}
                          title="Favori"
                          className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 ${favorite ? 'text-amber-500' : ''}`}
                        >
                          <Star className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => togglePageMetaFlag(page.pageIndex, 'isHidden')}
                          title={hidden ? 'Afficher la page' : 'Masquer temporairement'}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          {hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        </button>
                        <button
                          onClick={() => handleDuplicatePage(page.pageIndex)}
                          title="Dupliquer la page"
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleDeletePage(page.pageIndex)}
                          title="Supprimer la page"
                          className="p-1 rounded hover:bg-rose-100 text-rose-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* 2. CHAPITRES */}
        {leftTab === 'chapters' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-[var(--bs-muted)]">Chapitres</span>
              <button
                onClick={() => {
                  setChapterTitleDraft(`Chapitre ${doc.chapters.length + 1}`);
                  setShowAddChapterForm(true);
                }}
                className="px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold flex items-center gap-1"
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
              const pIdx = layout.chapterPageMap[ch.id] ?? 0;
              return (
                <div
                  key={ch.id}
                  draggable
                  onDragStart={() => setDragChapterIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragChapterIdx !== null && dragChapterIdx !== idx) {
                      mutateDoc((prev) => reorderChapters(prev, dragChapterIdx, idx), 'Réorganiser chapitres');
                    }
                    setDragChapterIdx(null);
                  }}
                  onClick={() => {
                    jumpToPage(pIdx);
                    if (ch.startBlockId) setSelectedBlockId(ch.startBlockId);
                  }}
                  className="p-2.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: ch.color }} />
                      {ch.number}. {ch.title}
                    </span>
                    <span className="text-[10px] font-semibold text-[var(--bs-muted)]">p. {pIdx + 1}</span>
                  </div>
                  {ch.subtitle && <div className="text-[10px] text-[var(--bs-muted)] truncate">{ch.subtitle}</div>}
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
              <span className="text-[11px] font-bold uppercase text-[var(--bs-muted)]">Sections</span>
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
                }}
                className="px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Section
              </button>
            </div>
            {doc.sections.map((sec) => (
              <div key={sec.id} className="p-2.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] space-y-2 text-xs">
                <input
                  value={sec.title}
                  onChange={(e) =>
                    mutateDoc(
                      (prev) => ({
                        ...prev,
                        sections: prev.sections.map((s) => (s.id === sec.id ? { ...s, title: e.target.value } : s)),
                      }),
                      'Renommer section'
                    )
                  }
                  className="w-full font-bold bg-transparent border-b border-[var(--bs-border)] pb-1 outline-none"
                />
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <select
                    value={sec.numberingFormat}
                    onChange={(e) =>
                      mutateDoc(
                        (prev) => ({
                          ...prev,
                          sections: prev.sections.map((s) =>
                            s.id === sec.id ? { ...s, numberingFormat: e.target.value as NumberingFormat } : s
                          ),
                        }),
                        'Numérotation section'
                      )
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
                    value={sec.startOn}
                    onChange={(e) =>
                      mutateDoc(
                        (prev) => ({
                          ...prev,
                          sections: prev.sections.map((s) =>
                            s.id === sec.id ? { ...s, startOn: e.target.value as typeof sec.startOn } : s
                          ),
                        }),
                        'Début de section'
                      )
                    }
                    className="px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                  >
                    <option value="next">Page suivante</option>
                    <option value="odd">Page impaire (recto)</option>
                    <option value="even">Page paire (verso)</option>
                  </select>
                </div>
              </div>
            ))}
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
