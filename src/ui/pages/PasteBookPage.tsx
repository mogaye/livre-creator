import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  BookOpen,
  Check,
  ClipboardPaste,
  Eraser,
  Eye,
  FileText,
  Highlighter,
  Italic,
  Layers,
  ListChecks,
  ListOrdered,
  Palette,
  Sparkles,
  Table2,
  Underline,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BookDocument, PageFormatKey } from '../../core/model/types';
import { BOOK_TYPE_PROFILES } from '../../core/editorial/bookTypeProfiles';
import {
  analyzeAndBeautifyPastedContent,
  SAMPLE_EDITORIAL_TEXT,
  type EditorialColorProfile,
} from '../../core/import/editorialTextAnalyzer';
import {
  plainTextToCleanHtml,
  reorganizePastedContentToCleanHtml,
  sanitizePastedHtml,
  unwrapMathWidgetsFromHtml,
} from '../../core/import/richTextParser';
import { getPlainTextFromRuns, paginateDocument } from '../../core/layout/paginator';
import { buildSectionFormatPatch } from '../../core/layout/units';
import { getThemeById } from '../../core/themes/themes';
import { SheetPreviewList } from '../components/SheetPreviewList';
import { useBookStudio } from '../../state/useBookStudio';

type NovelFormatChoice = 'keep' | 'ROMAN' | 'POCHE' | 'A5';

const BLOCK_BOUNDARY_TAGS = new Set([
  'p',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'li',
  'blockquote',
  'section',
  'article',
  'table',
  'tr',
]);

function extractPlainTextWithMathFromDom(rootEl: HTMLElement): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      parts.push((node.textContent ?? '').replace(/\u00a0/g, ' '));
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (el.hasAttribute('data-bs-math')) {
      parts.push(el.getAttribute('data-bs-math') ?? '');
      return;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'br') {
      parts.push('\n');
      return;
    }
    if (tag === 'tr') {
      if (parts.length > 0 && !parts[parts.length - 1].endsWith('\n')) {
        parts.push('\n');
      }
      const cells = Array.from(el.children).filter((c) => {
        const ct = c.tagName.toLowerCase();
        return ct === 'td' || ct === 'th';
      });
      if (cells.length > 0) {
        cells.forEach((cell, idx) => {
          if (idx > 0) parts.push('\t');
          for (const child of Array.from(cell.childNodes)) {
            walk(child);
          }
        });
      } else {
        for (const child of Array.from(el.childNodes)) {
          walk(child);
        }
      }
      if (parts.length > 0 && !parts[parts.length - 1].endsWith('\n')) {
        parts.push('\n');
      }
      return;
    }
    const isBlock = el !== rootEl && BLOCK_BOUNDARY_TAGS.has(tag);
    if (isBlock && parts.length > 0 && !parts[parts.length - 1].endsWith('\n')) {
      parts.push('\n');
    }
    for (const child of Array.from(el.childNodes)) {
      walk(child);
    }
    if (isBlock && parts.length > 0 && !parts[parts.length - 1].endsWith('\n')) {
      parts.push('\n');
    }
  };
  walk(rootEl);
  return parts.join('').replace(/\n{3,}/g, '\n\n').trim();
}

const COLOR_PROFILE_OPTIONS: { id: EditorialColorProfile; label: string }[] = [
  { id: 'pedagogical', label: 'Pédagogique structuré' },
  { id: 'editorial', label: 'Éditorial classique' },
  { id: 'vivid', label: 'Contraste vif' },
  { id: 'literary', label: 'Littéraire sobre' },
];

const QUICK_TEXT_COLORS = [
  { label: 'Bleu encre', value: '#1D4ED8' },
  { label: 'Émeraude', value: '#047857' },
  { label: 'Pourpre', value: '#B91C1C' },
  { label: 'Ambre', value: '#B45309' },
  { label: 'Violet', value: '#6D28D9' },
];

export const PasteBookPage: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    doc,
    mutateDoc,
    setActivePageIndex,
    setSelectedBlockId,
    setSelectedElementIds,
    setShowAllTools,
    setLeftTab,
    activeRibbonTab,
    setActiveRibbonTab,
    showToast,
  } = useBookStudio();

  const isAlreadyNovel = doc.category === 'litterature';
  const hasRealContent = useMemo(() => {
    if (doc.flow.length > 2) return true;
    const totalWords = doc.flow
      .map((b) => getPlainTextFromRuns(b.runs))
      .join(' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    return totalWords > 45;
  }, [doc.flow]);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const [htmlValue, setHtmlValue] = useState('');
  const [plainValue, setPlainValue] = useState('');

  // Paramètres de mise en page & d'analyse de fond en comble
  const [romanOnly, setRomanOnly] = useState<boolean>(true);
  const [formatChoice, setFormatChoice] = useState<NovelFormatChoice>('keep');
  const [insertMode, setInsertMode] = useState<'replace' | 'append'>(
    hasRealContent ? 'append' : 'replace'
  );
  const [colorProfile, setColorProfile] = useState<EditorialColorProfile>('pedagogical');

  const [detectParts, setDetectParts] = useState(true);
  const [detectChapters, setDetectChapters] = useState(true);
  const [detectOutlines, setDetectOutlines] = useState(true);
  const [autoUnderline, setAutoUnderline] = useState(true);
  const [autoColor, setAutoColor] = useState(true);
  const [autoBold, setAutoBold] = useState(true);
  const [autoBulletsAndNumbering, setAutoBulletsAndNumbering] = useState(true);
  const [autoCallouts, setAutoCallouts] = useState(true);
  const [autoTables, setAutoTables] = useState(true);
  const [splitDenseParagraphs, setSplitDenseParagraphs] = useState(true);

  const [previewZoom, setPreviewZoom] = useState(0.68);
  const [highlightedBlockId, setHighlightedBlockId] = useState<string | null>(null);
  const [leftAnalysisTab, setLeftAnalysisTab] = useState<'outline' | 'enrichments'>('outline');
  const [maxPreviewPages, setMaxPreviewPages] = useState(20);

  useEffect(() => {
    const t = setTimeout(() => {
      editorRef.current?.focus();
    }, 30);
    return () => clearTimeout(t);
  }, []);

  const syncFromDom = () => {
    const el = editorRef.current;
    if (!el) return;
    setHtmlValue(unwrapMathWidgetsFromHtml(el.innerHTML));
    setPlainValue(extractPlainTextWithMathFromDom(el));
  };

  const insertHtmlAtCursor = (cleanHtml: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();

    const isEditorEmpty =
      !el.textContent?.trim() && !el.querySelector('table, .katex, [data-bs-math]');
    if (isEditorEmpty) {
      el.innerHTML = cleanHtml;
      syncFromDom();
      return;
    }

    const sel = typeof window !== 'undefined' ? window.getSelection() : null;
    if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const tpl = document.createElement('template');
      tpl.innerHTML = cleanHtml;
      const frag = tpl.content;
      const hasBlockInsert = Boolean(frag.querySelector('table, p, h1, h2, h3, h4, ul, ol, blockquote'));
      const lastNode = frag.lastChild;

      // Éviter d'imbriquer un <table> dans un <p> parent : insérer après le bloc courant si pertinent
      const startEl =
        range.startContainer.nodeType === 1
          ? (range.startContainer as Element)
          : range.startContainer.parentElement;
      const hostBlock = startEl?.closest('p, div, h1, h2, h3, h4, blockquote');
      if (hasBlockInsert && hostBlock && hostBlock !== el && hostBlock.parentElement === el) {
        if (!hostBlock.textContent?.trim() && !hostBlock.querySelector('.katex, table')) {
          hostBlock.replaceWith(frag);
        } else {
          hostBlock.after(frag);
        }
      } else {
        range.insertNode(frag);
      }

      if (lastNode) {
        const nextRange = document.createRange();
        nextRange.setStartAfter(lastNode);
        nextRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }
    } else {
      el.innerHTML = (el.innerHTML ? `${el.innerHTML}` : '') + cleanHtml;
    }
    syncFromDom();
  };

  const formatPastedPayload = (rawHtml: string, rawPlain: string): string => {
    if (detectOutlines || autoBulletsAndNumbering || autoTables) {
      return reorganizePastedContentToCleanHtml(rawHtml, rawPlain, {
        detectChapters,
        renderMathWidgets: true,
        extractTables: autoTables,
      });
    }
    return rawHtml.trim() ? sanitizePastedHtml(rawHtml) : plainTextToCleanHtml(rawPlain);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rawHtml = e.clipboardData?.getData('text/html') ?? '';
    const rawPlain = e.clipboardData?.getData('text/plain') ?? '';
    const cleanHtml = formatPastedPayload(rawHtml, rawPlain);
    if (!cleanHtml) return;
    insertHtmlAtCursor(cleanHtml);
  };

  const handleClipboardButton = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        if (typeof navigator.clipboard.read === 'function') {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            let rawHtml = '';
            let rawPlain = '';
            if (item.types.includes('text/html')) {
              const blob = await item.getType('text/html');
              rawHtml = await blob.text();
            }
            if (item.types.includes('text/plain')) {
              const blob = await item.getType('text/plain');
              rawPlain = await blob.text();
            }
            if (rawHtml.trim() || rawPlain.trim()) {
              insertHtmlAtCursor(formatPastedPayload(rawHtml, rawPlain));
              return;
            }
          }
        }
        if (typeof navigator.clipboard.readText === 'function') {
          const txt = await navigator.clipboard.readText();
          if (txt.trim()) {
            insertHtmlAtCursor(formatPastedPayload('', txt));
            return;
          }
        }
      }
      showToast('Utilisez Ctrl+V (ou Cmd+V) directement dans la zone de texte');
      editorRef.current?.focus();
    } catch {
      showToast('Utilisez Ctrl+V (ou Cmd+V) directement dans la zone de texte');
      editorRef.current?.focus();
    }
  };

  const handleLoadSample = () => {
    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = formatPastedPayload('', SAMPLE_EDITORIAL_TEXT);
    syncFromDom();
    showToast('Exemple structuré chargé et analysé dans la feuille');
  };

  const handleReorganizeNow = () => {
    const el = editorRef.current;
    if (!el) return;
    const rawHtml = unwrapMathWidgetsFromHtml(el.innerHTML);
    const rawPlain = extractPlainTextWithMathFromDom(el);
    if (!rawPlain.trim() && !rawHtml.trim()) return;
    const organizedHtml = reorganizePastedContentToCleanHtml(rawHtml, rawPlain, {
      detectChapters,
      renderMathWidgets: true,
      extractTables: autoTables,
    });
    el.innerHTML = organizedHtml;
    syncFromDom();
    showToast('Analyse complète et réorganisation actualisées');
  };

  const execFormat = (cmd: 'bold' | 'italic' | 'underline' | 'foreColor', value?: string) => {
    editorRef.current?.focus();
    try {
      document.execCommand(cmd, false, value);
    } catch {
      // ignore in non-browser test environments
    }
    syncFromDom();
  };

  const clearEditor = () => {
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
      editorRef.current.focus();
    }
    setHtmlValue('');
    setPlainValue('');
    setHighlightedBlockId(null);
  };

  const targetSection = doc.sections[0];
  const theme = getThemeById(doc.themeId);

  const analysis = useMemo(() => {
    if (!plainValue.trim() && !htmlValue.trim()) {
      return {
        chapters: [],
        blocks: [],
        outline: [],
        highlights: [],
        stats: {
          wordCount: 0,
          blockCount: 0,
          partsCount: 0,
          chaptersCount: 0,
          outlinesCount: 0,
          listItemsCount: 0,
          calloutsCount: 0,
          tablesCount: 0,
          equationsCount: 0,
          underlinedCount: 0,
          boldedCount: 0,
          coloredCount: 0,
        },
      };
    }
    return analyzeAndBeautifyPastedContent(htmlValue, plainValue, {
      sectionId: targetSection.id,
      theme,
      colorProfile,
      detectParts,
      detectChapters,
      detectOutlines,
      autoBulletsAndNumbering,
      autoBold,
      autoUnderline,
      autoColor,
      autoCallouts,
      autoTables,
      splitDenseParagraphs,
      extractEquations: true,
    });
  }, [
    htmlValue,
    plainValue,
    targetSection.id,
    theme,
    colorProfile,
    detectParts,
    detectChapters,
    detectOutlines,
    autoBulletsAndNumbering,
    autoBold,
    autoUnderline,
    autoColor,
    autoCallouts,
    autoTables,
    splitDenseParagraphs,
  ]);

  const previewDoc: BookDocument = useMemo(() => {
    const nextSections =
      romanOnly && formatChoice !== 'keep'
        ? doc.sections.map((sec, idx) =>
            idx === 0
              ? {
                  ...sec,
                  ...buildSectionFormatPatch(formatChoice as PageFormatKey, sec),
                  columns: 1 as const,
                  mirrorMargins: true,
                }
              : sec
          )
        : doc.sections;

    return {
      ...doc,
      sections: nextSections,
      chapters:
        analysis.chapters.length > 0
          ? analysis.chapters
          : [
              {
                id: 'chap_preview',
                number: '1',
                title: doc.title || 'Aperçu du texte',
                color: theme.palette.primary,
                sectionId: targetSection.id,
                startBlockId: analysis.blocks[0]?.id ?? 'blk_preview',
              },
            ],
      flow: analysis.blocks,
    };
  }, [doc, romanOnly, formatChoice, analysis, theme.palette.primary, targetSection.id]);

  const previewLayout = useMemo(() => {
    if (analysis.blocks.length === 0) return null;
    return paginateDocument(previewDoc);
  }, [previewDoc, analysis.blocks.length]);

  const displayedLayout = useMemo(() => {
    if (!previewLayout) return null;
    if (previewLayout.pages.length <= maxPreviewPages) return previewLayout;
    return {
      ...previewLayout,
      pages: previewLayout.pages.slice(0, maxPreviewPages),
    };
  }, [previewLayout, maxPreviewPages]);

  const jumpToOutlineItem = (blockId: string) => {
    setHighlightedBlockId(blockId);
    if (!previewLayout) return;
    const pageIdx = previewLayout.blockPageMap[blockId] ?? 0;
    if (pageIdx >= maxPreviewPages) {
      setMaxPreviewPages(pageIdx + 4);
    }
    setTimeout(() => {
      const pageEl = document.getElementById(`bs-paste-preview-page-${pageIdx}`);
      if (pageEl && typeof pageEl.scrollIntoView === 'function') {
        pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 30);
  };

  const handleApplyToBook = () => {
    if (analysis.blocks.length === 0) {
      showToast('Collez d’abord votre texte avant de l’appliquer au livre');
      return;
    }

    const firstNewBlockId = analysis.blocks[0].id;
    let resultingDoc = doc;

    mutateDoc((prev) => {
      const nextCategory = romanOnly ? 'litterature' : prev.category;
      const nextSections =
        romanOnly && formatChoice !== 'keep'
          ? prev.sections.map((sec, idx) =>
              idx === 0
                ? {
                    ...sec,
                    ...buildSectionFormatPatch(formatChoice as PageFormatKey, sec),
                    columns: 1 as const,
                    mirrorMargins: true,
                  }
                : sec
            )
          : prev.sections;

      const isReplace = insertMode === 'replace';
      const nextFlow = isReplace ? analysis.blocks : [...prev.flow, ...analysis.blocks];

      let nextChapters = prev.chapters;
      if (isReplace) {
        nextChapters =
          analysis.chapters.length > 0
            ? analysis.chapters
            : [
                {
                  id: prev.chapters[0]?.id ?? 'chap_1',
                  number: '1',
                  title: prev.title || 'Chapitre 1',
                  color: theme.palette.primary,
                  sectionId: targetSection.id,
                  startBlockId: firstNewBlockId,
                },
              ];
      } else if (analysis.chapters.length > 0) {
        const offset = prev.chapters.length;
        const renumbered = analysis.chapters.map((c, idx) => ({
          ...c,
          number: String(offset + idx + 1),
        }));
        nextChapters = [...prev.chapters, ...renumbered];
      }

      resultingDoc = {
        ...prev,
        category: nextCategory,
        sections: nextSections,
        chapters: nextChapters,
        flow: nextFlow,
      };
      return resultingDoc;
    }, romanOnly ? 'Coller texte (Interface Roman)' : 'Coller texte analysé dans le livre');

    if (romanOnly) {
      const novelProfile = BOOK_TYPE_PROFILES.litterature;
      setShowAllTools(false);
      setLeftTab(novelProfile.defaultLeftTab);
      if (!novelProfile.ribbonTabs.includes(activeRibbonTab)) {
        setActiveRibbonTab('accueil');
      }
    }

    const computedLayout = paginateDocument(resultingDoc);
    const targetPageIdx =
      insertMode === 'replace'
        ? 0
        : computedLayout.blockPageMap[firstNewBlockId] ?? Math.max(0, computedLayout.pages.length - 1);

    setSelectedBlockId(null);
    setSelectedElementIds([]);
    setActivePageIndex(targetPageIdx);

    setTimeout(() => {
      const pageEl = document.getElementById(`bs-page-${targetPageIdx}`);
      if (pageEl && typeof pageEl.scrollIntoView === 'function') {
        pageEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);

    showToast(
      `Texte analysé et intégré : ${analysis.stats.blockCount} bloc(s) sur ${computedLayout.pages.length} page(s)`
    );
    onClose();
  };

  const ruleSwitches: {
    id: string;
    label: string;
    checked: boolean;
    onChange: (v: boolean) => void;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'parts',
      label: 'Parties',
      checked: detectParts,
      onChange: setDetectParts,
      icon: <Layers className="w-3.5 h-3.5" />,
    },
    {
      id: 'chapters',
      label: 'Chapitres',
      checked: detectChapters,
      onChange: setDetectChapters,
      icon: <BookOpen className="w-3.5 h-3.5" />,
    },
    {
      id: 'outlines',
      label: 'Grandes lignes',
      checked: detectOutlines,
      onChange: setDetectOutlines,
      icon: <FileText className="w-3.5 h-3.5" />,
    },
    {
      id: 'underline',
      label: 'Soulignement auto',
      checked: autoUnderline,
      onChange: setAutoUnderline,
      icon: <Underline className="w-3.5 h-3.5" />,
    },
    {
      id: 'color',
      label: 'Couleurs auto',
      checked: autoColor,
      onChange: setAutoColor,
      icon: <Palette className="w-3.5 h-3.5" />,
    },
    {
      id: 'bold',
      label: 'Gras auto',
      checked: autoBold,
      onChange: setAutoBold,
      icon: <Bold className="w-3.5 h-3.5" />,
    },
    {
      id: 'lists',
      label: 'Puces & Numéros',
      checked: autoBulletsAndNumbering,
      onChange: setAutoBulletsAndNumbering,
      icon: <ListOrdered className="w-3.5 h-3.5" />,
    },
    {
      id: 'callouts',
      label: 'Encadrés auto',
      checked: autoCallouts,
      onChange: setAutoCallouts,
      icon: <Highlighter className="w-3.5 h-3.5" />,
    },
    {
      id: 'tables',
      label: 'Tableaux auto',
      checked: autoTables,
      onChange: setAutoTables,
      icon: <Table2 className="w-3.5 h-3.5" />,
    },
  ];

  const totalPreviewPages = previewLayout?.pages.length ?? 0;

  return (
    <main
      data-paste-book-page="true"
      aria-label={romanOnly ? 'Interface Roman — Page de collage et mise en forme' : 'Page de collage et mise en forme du livre'}
      className="h-screen w-screen flex flex-col overflow-hidden bg-[var(--bs-bg)] text-[var(--bs-text)]"
    >
      {/* En-tête de page pleine largeur à 3 zones */}
      <header className="h-14 px-4 sm:px-6 border-b border-[var(--bs-border-strong)] bg-[var(--bs-surface)] flex items-center justify-between gap-6 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-[8px] bs-edit-btn text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Retour à l’éditeur
          </button>

          <div className="h-5 w-px bg-[var(--bs-border-strong)] hidden sm:block" />

          <div className="min-w-0 flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-[var(--bs-accent)] shrink-0 hidden sm:block" />
            <h1 className="text-sm sm:text-base font-bold truncate whitespace-nowrap">
              Studio de collage &amp; analyse éditoriale
            </h1>
            <span className="hidden xl:inline text-xs text-[var(--bs-muted)] truncate">
              · {doc.title}
            </span>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <label className="text-xs text-[var(--bs-muted)] flex items-center gap-1.5 whitespace-nowrap">
            <span>Style :</span>
            <select
              aria-label="Style d’analyse et de coloration"
              value={colorProfile}
              onChange={(e) => setColorProfile(e.target.value as EditorialColorProfile)}
              className="px-2.5 py-1 rounded-[7px] bs-select text-xs font-semibold text-[var(--bs-text)] cursor-pointer"
            >
              {COLOR_PROFILE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {romanOnly && (
            <select
              aria-label="Format roman"
              value={formatChoice}
              onChange={(e) => setFormatChoice(e.target.value as NovelFormatChoice)}
              className="px-2.5 py-1 rounded-[7px] bs-select text-xs font-medium cursor-pointer"
            >
              <option value="keep">Format actuel</option>
              <option value="ROMAN">Roman (140×215 mm)</option>
              <option value="POCHE">Poche (110×178 mm)</option>
              <option value="A5">Format A5 (148×210 mm)</option>
            </select>
          )}

          <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[var(--bs-surface-alt)] border border-[var(--bs-border-strong)] text-xs">
            <button
              type="button"
              onClick={() => setInsertMode('replace')}
              className={`px-2.5 py-1 rounded-[6px] font-semibold whitespace-nowrap transition ${
                insertMode === 'replace'
                  ? 'bg-[var(--bs-accent)] text-white shadow-sm'
                  : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
              }`}
            >
              Remplacer
            </button>
            <button
              type="button"
              onClick={() => setInsertMode('append')}
              className={`px-2.5 py-1 rounded-[6px] font-semibold whitespace-nowrap transition ${
                insertMode === 'append'
                  ? 'bg-[var(--bs-accent)] text-white shadow-sm'
                  : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
              }`}
            >
              Ajouter à la suite
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="hidden sm:inline-flex px-3.5 py-2 rounded-[8px] bs-edit-btn text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleApplyToBook}
            disabled={analysis.blocks.length === 0}
            className="px-4 py-2 rounded-[8px] bg-[var(--bs-accent)] hover:bg-[var(--bs-accent-hover)] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm disabled:opacity-40 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Mettre dans le livre
          </button>
        </div>
      </header>

      {/* Barre de règles d'analyse en profondeur */}
      <section
        aria-label="Règles d’analyse et mise en forme automatique"
        className="px-4 sm:px-6 py-2.5 border-b border-[var(--bs-border-strong)] bg-[var(--bs-surface-alt)] flex flex-wrap items-center justify-between gap-2.5 shrink-0"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer select-none mr-2 pr-2 border-r border-[var(--bs-border-strong)]">
            <input
              type="checkbox"
              checked={romanOnly}
              onChange={(e) => setRomanOnly(e.target.checked)}
              className="accent-blue-600 rounded"
            />
            <span>Interface Roman uniquement</span>
            {romanOnly && !isAlreadyNovel && (
              <span className="text-[11px] font-normal text-[var(--bs-muted)] hidden xl:inline">
                (Atelier littéraire)
              </span>
            )}
          </label>

          {ruleSwitches.map((sw) => (
            <button
              key={sw.id}
              type="button"
              role="switch"
              aria-checked={sw.checked}
              onClick={() => sw.onChange(!sw.checked)}
              className={`px-2.5 py-1 rounded-[7px] text-xs font-medium flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
                sw.checked
                  ? 'bg-[var(--bs-surface)] border-[var(--bs-accent)] text-[var(--bs-text)] shadow-xs'
                  : 'bg-transparent border-transparent text-[var(--bs-muted)] hover:bg-[var(--bs-surface)]/60'
              }`}
            >
              <span className={sw.checked ? 'text-[var(--bs-accent)]' : ''}>{sw.icon}</span>
              <span>{sw.label}</span>
              {sw.checked && <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />}
            </button>
          ))}

          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--bs-muted)] cursor-pointer select-none ml-1">
            <input
              type="checkbox"
              checked={splitDenseParagraphs}
              onChange={(e) => setSplitDenseParagraphs(e.target.checked)}
              className="accent-blue-600 rounded"
            />
            <span>Aérer longs textes</span>
          </label>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleLoadSample}
            className="px-2.5 py-1 rounded-[7px] bs-edit-btn text-xs font-medium flex items-center gap-1 whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5 text-[var(--bs-accent)]" />
            Charger un exemple
          </button>
          <button
            type="button"
            onClick={handleReorganizeNow}
            disabled={!plainValue.trim() && !htmlValue.trim()}
            className="px-2.5 py-1 rounded-[7px] bs-edit-btn text-xs font-semibold flex items-center gap-1 whitespace-nowrap disabled:opacity-40"
          >
            <Wand2 className="w-3.5 h-3.5 text-emerald-600" />
            Réanalyser
          </button>
          <button
            type="button"
            onClick={() => void handleClipboardButton()}
            className="px-2.5 py-1 rounded-[7px] bs-edit-btn text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
          >
            <ClipboardPaste className="w-3.5 h-3.5 text-blue-600" />
            Coller
          </button>
          <button
            type="button"
            onClick={clearEditor}
            disabled={!plainValue && !htmlValue}
            className="px-2.5 py-1 rounded-[7px] bs-edit-btn text-xs font-medium flex items-center gap-1 whitespace-nowrap disabled:opacity-40"
          >
            <Eraser className="w-3.5 h-3.5" />
            Vider
          </button>
        </div>
      </section>

      {/* Corps principal pleine page : Colonne Source + Analyse | Colonne Visuelle Feuille par Feuille */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Colonne gauche : Zone de collage + Plan & Analyse */}
        <div className="lg:col-span-5 flex flex-col min-h-0 border-r border-[var(--bs-border-strong)] bg-[var(--bs-surface)]">
          {/* Barre d'outils manuelle de mise en forme */}
          <div className="px-4 py-2 border-b border-[var(--bs-border-strong)] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execFormat('bold')}
                title="Mettre en gras"
                aria-label="Mettre en gras"
                className="p-1.5 rounded-[6px] bs-edit-btn"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execFormat('italic')}
                title="Mettre en italique"
                aria-label="Mettre en italique"
                className="p-1.5 rounded-[6px] bs-edit-btn"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => execFormat('underline')}
                title="Souligner"
                aria-label="Souligner"
                className="p-1.5 rounded-[6px] bs-edit-btn"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>

              <div className="h-4 w-px bg-[var(--bs-border-strong)] mx-1" />

              {QUICK_TEXT_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => execFormat('foreColor', c.value)}
                  title={`Colorer en ${c.label}`}
                  aria-label={`Colorer en ${c.label}`}
                  style={{ backgroundColor: c.value }}
                  className="w-4 h-4 rounded-full border border-white/80 shadow-xs hover:scale-110 transition-transform"
                />
              ))}
            </div>

            <span className="text-[11px] text-[var(--bs-muted)]">
              Word · Docs · LaTeX · Texte brut
            </span>
          </div>

          {/* Zone d'édition / collage */}
          <div className="relative flex-1 min-h-[220px] overflow-y-auto bg-[var(--bs-bg)]/50">
            {!plainValue.trim() && !htmlValue.trim() && (
              <div className="pointer-events-none absolute inset-0 p-5 text-sm text-[var(--bs-muted)] leading-relaxed select-none space-y-2">
                <p className="font-semibold text-[var(--bs-text)]">
                  Collez votre texte ici (Ctrl+V / Cmd+V)
                </p>
                <p className="text-xs leading-relaxed">
                  Dès le collage, l’analyse détecte automatiquement les{' '}
                  <strong>parties</strong>, <strong>chapitres</strong>,{' '}
                  <strong>grandes lignes</strong>, transforme les énumérations en{' '}
                  <strong>puces et numérotations</strong>, met en{' '}
                  <strong>gras</strong> et <u>souligne</u> les notions clés, adapte les{' '}
                  <span className="text-blue-600 dark:text-blue-400 font-semibold">couleurs</span>{' '}
                  et crée des encadrés avant d’afficher le rendu exact sur les feuilles à droite.
                </p>
              </div>
            )}
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Zone de collage du texte du livre"
              onPaste={handlePaste}
              onInput={syncFromDom}
              className="min-h-full w-full p-5 outline-none text-sm leading-relaxed text-[var(--bs-text)] font-serif [&_p]:mb-2.5 [&_div]:mb-1.5 [&_h1]:text-lg [&_h1]:font-bold [&_h1]:mt-2 [&_h1]:mb-1.5 [&_h2]:text-base [&_h2]:font-bold [&_h2]:mt-2 [&_h2]:mb-1 [&_h3]:text-sm [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-2 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-400 [&_blockquote]:pl-3 [&_blockquote]:italic [&_table]:w-full [&_table]:border-collapse [&_table]:my-2.5 [&_table]:text-xs [&_table]:border [&_table]:border-[var(--bs-border-strong)] [&_thead_th]:bg-emerald-700/15 [&_th]:border [&_th]:border-[var(--bs-border-strong)] [&_th]:bg-[var(--bs-surface-alt)] [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:font-bold [&_th]:text-left [&_td]:border [&_td]:border-[var(--bs-border-strong)] [&_td]:px-2.5 [&_td]:py-1.5 [&_tbody_tr:nth-child(even)]:bg-[var(--bs-surface-alt)]/35"
            />
          </div>

          {/* Panneau d'analyse : Plan détecté & Transformations appliquées */}
          <div className="h-[235px] border-t border-[var(--bs-border-strong)] flex flex-col shrink-0 bg-[var(--bs-surface)]">
            <div className="px-4 py-2 border-b border-[var(--bs-border-strong)] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1 p-0.5 rounded-[7px] bg-[var(--bs-surface-alt)] text-xs">
                <button
                  type="button"
                  onClick={() => setLeftAnalysisTab('outline')}
                  className={`px-2.5 py-1 rounded-[5px] font-semibold transition ${
                    leftAnalysisTab === 'outline'
                      ? 'bg-[var(--bs-surface)] text-[var(--bs-text)] shadow-xs'
                      : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                  }`}
                >
                  Plan &amp; grandes lignes ({analysis.outline.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLeftAnalysisTab('enrichments')}
                  className={`px-2.5 py-1 rounded-[5px] font-semibold transition ${
                    leftAnalysisTab === 'enrichments'
                      ? 'bg-[var(--bs-surface)] text-[var(--bs-text)] shadow-xs'
                      : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                  }`}
                >
                  Analyse du texte
                </button>
              </div>

              <span className="text-[11px] text-[var(--bs-muted)] tabular-nums">
                {analysis.stats.wordCount.toLocaleString('fr-FR')} mots · {totalPreviewPages} feuille(s)
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1.5 text-xs">
              {analysis.blocks.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center text-[var(--bs-muted)] px-4">
                  Le plan détaillé (parties, chapitres, grandes lignes, encadrés) et les statistiques de mise en forme apparaîtront ici dès que vous collerez votre texte.
                </div>
              ) : leftAnalysisTab === 'outline' ? (
                analysis.outline.length === 0 ? (
                  <p className="text-[var(--bs-muted)] px-2 py-2">
                    Texte continu prêt pour la mise en page. Ajoutez un titre ou une ligne terminée par « : » pour structurer des grandes lignes.
                  </p>
                ) : (
                  analysis.outline.map((item) => {
                    const pageIdx = previewLayout?.blockPageMap[item.blockId] ?? 0;
                    const indentCls =
                      item.kind === 'part' || item.kind === 'chapter'
                        ? 'pl-2 font-bold'
                        : item.level === 2
                        ? 'pl-5 font-semibold'
                        : 'pl-8';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => jumpToOutlineItem(item.blockId)}
                        className={`w-full text-left py-1.5 pr-2.5 rounded-[6px] flex items-center justify-between gap-2 hover:bg-[var(--bs-surface-alt)] transition ${indentCls} ${
                          highlightedBlockId === item.blockId ? 'bg-[var(--bs-surface-alt)] ring-1 ring-[var(--bs-accent)]' : ''
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span
                            style={{ color: item.color }}
                            className="text-[10.5px] font-bold uppercase tracking-wide shrink-0"
                          >
                            {item.badgeLabel}
                          </span>
                          <span className="truncate text-[var(--bs-text)]">{item.title}</span>
                        </div>
                        <span className="text-[11px] text-[var(--bs-muted)] tabular-nums shrink-0">
                          p. {pageIdx + 1}
                        </span>
                      </button>
                    );
                  })
                )
              ) : (
                <div className="space-y-2.5 px-1">
                  <div className="grid grid-cols-3 gap-2 tabular-nums">
                    <div className="p-2 rounded-[7px] border border-[var(--bs-border-strong)] bg-[var(--bs-bg)]/50">
                      <div className="text-[11px] text-[var(--bs-muted)]">Parties / Chap.</div>
                      <div className="text-sm font-bold">
                        {analysis.stats.partsCount} / {analysis.stats.chaptersCount}
                      </div>
                    </div>
                    <div className="p-2 rounded-[7px] border border-[var(--bs-border-strong)] bg-[var(--bs-bg)]/50">
                      <div className="text-[11px] text-[var(--bs-muted)]">Soulignés / Couleurs</div>
                      <div className="text-sm font-bold">
                        {analysis.stats.underlinedCount} / {analysis.stats.coloredCount}
                      </div>
                    </div>
                    <div className="p-2 rounded-[7px] border border-[var(--bs-border-strong)] bg-[var(--bs-bg)]/50">
                      <div className="text-[11px] text-[var(--bs-muted)]">Puces / Enc. / Tab.</div>
                      <div className="text-sm font-bold">
                        {analysis.stats.listItemsCount} / {analysis.stats.calloutsCount} / {analysis.stats.tablesCount}
                      </div>
                    </div>
                  </div>
                  {analysis.highlights.length > 0 && (
                    <div className="text-[11.5px] text-[var(--bs-muted)] leading-relaxed">
                      <span className="font-semibold text-[var(--bs-text)]">
                        Améliorations appliquées :{' '}
                      </span>
                      {analysis.highlights.join(' · ')}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Colonne droite : Visuelle réelle feuille par feuille avant import */}
        <section
          aria-label="Aperçu réorganisé avant import"
          className="lg:col-span-7 flex flex-col min-h-0 bg-[var(--bs-canvas)] overflow-hidden"
        >
          {/* En-tête de la visuelle des feuilles */}
          <div className="px-5 py-2.5 border-b border-[var(--bs-border-strong)] bg-[var(--bs-surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <ListChecks className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-xs font-bold truncate">
                Visuelle réelle sur la feuille avant intégration
              </span>
              {analysis.blocks.length > 0 && (
                <span className="text-xs text-[var(--bs-muted)] tabular-nums hidden sm:inline">
                  · {totalPreviewPages} page(s)
                  {analysis.stats.tablesCount > 0
                    ? ` · ${analysis.stats.tablesCount} tableau(x)`
                    : ''}
                  {analysis.stats.equationsCount > 0
                    ? ` · ${analysis.stats.equationsCount} équation(s)`
                    : ''}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(0.45, Math.round((z - 0.1) * 100) / 100))}
                aria-label="Réduire le zoom de l’aperçu"
                className="p-1.5 rounded-[6px] bs-edit-btn"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono tabular-nums w-11 text-center">
                {Math.round(previewZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(1.15, Math.round((z + 0.1) * 100) / 100))}
                aria-label="Augmenter le zoom de l’aperçu"
                className="p-1.5 rounded-[6px] bs-edit-btn"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Canevas des feuilles paginées */}
          <div className="flex-1 overflow-y-auto">
            {!displayedLayout || analysis.blocks.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-8 py-12">
                <div className="max-w-md space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-[var(--bs-surface)] border border-[var(--bs-border-strong)] flex items-center justify-center text-[var(--bs-accent)]">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h2 className="text-base font-bold">
                    Aperçu fidèle de vos futures pages
                  </h2>
                  <p className="text-xs text-[var(--bs-muted)] leading-relaxed">
                    Collez votre texte à gauche (ou cliquez sur « Charger un exemple ») pour voir
                    instantanément le rendu exact sur les feuilles du livre : parties, chapitres,
                    grandes lignes, soulignements, couleurs, gras, puces, numérotations, encadrés et
                    équations.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <SheetPreviewList
                  doc={previewDoc}
                  layout={displayedLayout}
                  zoom={previewZoom}
                  highlightedBlockId={highlightedBlockId}
                />
                {previewLayout && previewLayout.pages.length > displayedLayout.pages.length && (
                  <div className="pb-8 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setMaxPreviewPages((n) => n + 20)}
                      className="px-4 py-2 rounded-[8px] bs-edit-btn text-xs font-semibold"
                    >
                      Afficher les pages suivantes ({previewLayout.pages.length - displayedLayout.pages.length} restante(s))
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};
