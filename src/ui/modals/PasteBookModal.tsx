import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  BookOpen,
  ClipboardPaste,
  Eraser,
  Italic,
  Sparkles,
  Underline,
  X,
} from 'lucide-react';
import type { PageFormatKey } from '../../core/model/types';
import { BOOK_TYPE_PROFILES } from '../../core/editorial/bookTypeProfiles';
import {
  parseRichContentToNovelBlocks,
  plainTextToCleanHtml,
  sanitizePastedHtml,
} from '../../core/import/richTextParser';
import { getPlainTextFromRuns, paginateDocument } from '../../core/layout/paginator';
import { buildSectionFormatPatch } from '../../core/layout/units';
import { getThemeById } from '../../core/themes/themes';
import { useBookStudio } from '../../state/useBookStudio';

type NovelFormatChoice = 'keep' | 'ROMAN' | 'POCHE' | 'A5';

export const PasteBookModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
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
  const [romanOnly, setRomanOnly] = useState<boolean>(true);
  const [formatChoice, setFormatChoice] = useState<NovelFormatChoice>('keep');
  const [detectChapters, setDetectChapters] = useState<boolean>(true);
  const [insertMode, setInsertMode] = useState<'replace' | 'append'>(
    hasRealContent ? 'append' : 'replace'
  );

  useEffect(() => {
    const t = setTimeout(() => {
      editorRef.current?.focus();
    }, 30);
    return () => clearTimeout(t);
  }, []);

  const syncFromDom = () => {
    const el = editorRef.current;
    if (!el) return;
    setHtmlValue(el.innerHTML);
    setPlainValue((el as HTMLElement).innerText ?? el.textContent ?? '');
  };

  const insertHtmlAtCursor = (cleanHtml: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();

    const sel = typeof window !== 'undefined' ? window.getSelection() : null;
    if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      const tpl = document.createElement('template');
      tpl.innerHTML = cleanHtml;
      const frag = tpl.content;
      const lastNode = frag.lastChild;
      range.insertNode(frag);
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

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rawHtml = e.clipboardData?.getData('text/html') ?? '';
    const rawPlain = e.clipboardData?.getData('text/plain') ?? '';
    const cleanHtml = rawHtml.trim()
      ? sanitizePastedHtml(rawHtml)
      : plainTextToCleanHtml(rawPlain);
    if (!cleanHtml) return;
    insertHtmlAtCursor(cleanHtml);
  };

  const handleClipboardButton = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        if (typeof navigator.clipboard.read === 'function') {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            if (item.types.includes('text/html')) {
              const blob = await item.getType('text/html');
              const rawHtml = await blob.text();
              if (rawHtml.trim()) {
                insertHtmlAtCursor(sanitizePastedHtml(rawHtml));
                return;
              }
            }
            if (item.types.includes('text/plain')) {
              const blob = await item.getType('text/plain');
              const rawPlain = await blob.text();
              if (rawPlain.trim()) {
                insertHtmlAtCursor(plainTextToCleanHtml(rawPlain));
                return;
              }
            }
          }
        }
        if (typeof navigator.clipboard.readText === 'function') {
          const txt = await navigator.clipboard.readText();
          if (txt.trim()) {
            insertHtmlAtCursor(plainTextToCleanHtml(txt));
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

  const execFormat = (cmd: 'bold' | 'italic' | 'underline') => {
    editorRef.current?.focus();
    try {
      document.execCommand(cmd, false);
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
  };

  const targetSection = doc.sections[0];
  const theme = getThemeById(doc.themeId);

  const previewParsed = useMemo(() => {
    if (!plainValue.trim() && !htmlValue.trim()) {
      return { chapters: [], blocks: [], paragraphCount: 0, wordCount: 0 };
    }
    return parseRichContentToNovelBlocks(htmlValue, plainValue, {
      sectionId: targetSection.id,
      detectChapters,
      chapterColor: theme.palette.primary,
    });
  }, [htmlValue, plainValue, targetSection.id, detectChapters, theme.palette.primary]);

  const estimatedPages = Math.max(
    previewParsed.wordCount > 0 ? 1 : 0,
    Math.ceil(previewParsed.wordCount / 260)
  );

  const handleApplyToBook = () => {
    if (previewParsed.blocks.length === 0) {
      showToast('Collez d’abord votre texte dans la fenêtre');
      return;
    }

    const firstNewBlockId = previewParsed.blocks[0].id;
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
      const nextFlow = isReplace
        ? previewParsed.blocks
        : [...prev.flow, ...previewParsed.blocks];

      let nextChapters = prev.chapters;
      if (isReplace) {
        nextChapters =
          previewParsed.chapters.length > 0
            ? previewParsed.chapters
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
      } else if (previewParsed.chapters.length > 0) {
        const offset = prev.chapters.length;
        const renumbered = previewParsed.chapters.map((c, idx) => ({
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
    }, romanOnly ? 'Coller texte (Interface Roman)' : 'Coller texte dans le livre');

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
      `Livre rempli : ${previewParsed.paragraphCount} paragraphe(s) sur ${computedLayout.pages.length} page(s)`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bs-win-backdrop flex items-center justify-center p-4 sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={romanOnly ? 'Interface Roman — Coller un texte' : 'Coller un texte dans le livre'}
        className="w-full max-w-3xl max-h-[90vh] rounded-[9px] bs-win-shell flex flex-col overflow-hidden"
      >
        {/* En-tête */}
        <div className="px-5 py-3.5 bs-win-header flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[7px] bs-win-primary flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">
                {romanOnly ? 'Interface Roman — Collage direct' : 'Coller un texte dans le livre'}
              </h2>
              <p className="text-[11px] text-[var(--bs-muted)] truncate">
                Collez votre texte : les pages se remplissent automatiquement avec gras, italique, souligné et retours à la ligne.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="p-2 rounded-[6px] bs-win-btn shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Options Interface Roman & Placement */}
        <div className="px-5 py-3 border-b border-[var(--bs-border)] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={romanOnly}
                onChange={(e) => setRomanOnly(e.target.checked)}
                className="accent-blue-600 rounded"
              />
              <span>Interface Roman uniquement</span>
            </label>

            {romanOnly && !isAlreadyNovel && (
              <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                (Bascule en Atelier Littéraire sans outils scolaires)
              </span>
            )}

            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[var(--bs-muted)]">
              <input
                type="checkbox"
                checked={detectChapters}
                onChange={(e) => setDetectChapters(e.target.checked)}
                className="accent-blue-600 rounded"
              />
              <span>Détecter les chapitres</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {romanOnly && (
              <select
                aria-label="Format roman"
                value={formatChoice}
                onChange={(e) => setFormatChoice(e.target.value as NovelFormatChoice)}
                className="px-2.5 py-1 rounded-[6px] bs-win-inset text-[11px] font-medium outline-none cursor-pointer"
              >
                <option value="keep">Format actuel</option>
                <option value="ROMAN">Format Roman (140×215 mm)</option>
                <option value="POCHE">Format Poche (110×178 mm)</option>
                <option value="A5">Format A5 (148×210 mm)</option>
              </select>
            )}

            <div className="inline-flex items-center p-0.5 rounded-[7px] bs-win-inset text-[11px]">
              <button
                type="button"
                onClick={() => setInsertMode('replace')}
                className={`px-2.5 py-1 rounded-[5px] font-semibold transition ${
                  insertMode === 'replace'
                    ? 'bs-win-primary'
                    : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                }`}
              >
                Remplacer
              </button>
              <button
                type="button"
                onClick={() => setInsertMode('append')}
                className={`px-2.5 py-1 rounded-[5px] font-semibold transition ${
                  insertMode === 'append'
                    ? 'bs-win-primary'
                    : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                }`}
              >
                Ajouter à la suite
              </button>
            </div>
          </div>
        </div>

        {/* Barre d'outils minimaliste pour le texte collé */}
        <div className="px-5 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat('bold')}
              title="Gras"
              aria-label="Mettre en gras"
              className="p-1.5 rounded-[5px] bs-win-btn text-[var(--bs-text)]"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat('italic')}
              title="Italique"
              aria-label="Mettre en italique"
              className="p-1.5 rounded-[5px] bs-win-btn text-[var(--bs-text)]"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => execFormat('underline')}
              title="Souligné"
              aria-label="Souligner"
              className="p-1.5 rounded-[5px] bs-win-btn text-[var(--bs-text)]"
            >
              <Underline className="w-3.5 h-3.5" />
            </button>
            <span className="ml-2 text-[11px] text-[var(--bs-muted)] hidden sm:inline">
              Collez depuis Word, Google Docs, Pages ou texte brut (Ctrl+V)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleClipboardButton()}
              className="px-2.5 py-1 rounded-[6px] bs-win-btn text-[11px] font-semibold flex items-center gap-1"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-blue-600" />
              Coller
            </button>
            <button
              type="button"
              onClick={clearEditor}
              disabled={!plainValue && !htmlValue}
              className="px-2.5 py-1 rounded-[6px] bs-win-btn text-[11px] font-medium flex items-center gap-1 disabled:opacity-40"
            >
              <Eraser className="w-3.5 h-3.5" />
              Vider
            </button>
          </div>
        </div>

        {/* Zone de collage riche (conserve gras, italique, souligné et retours à la ligne) */}
        <div className="px-5 flex-1 min-h-[240px] flex flex-col overflow-hidden">
          <div className="relative flex-1 min-h-[220px] rounded-[7px] bs-win-inset overflow-y-auto">
            {!plainValue.trim() && (
              <div className="pointer-events-none absolute inset-0 p-4 text-sm text-[var(--bs-muted)]/75 leading-relaxed select-none">
                Collez votre texte ou votre roman ici (Ctrl+V / Cmd+V)…
                <br />
                <span className="text-xs">
                  Le <strong>gras</strong>, l’<em>italique</em>, le <u>souligné</u> et tous vos retours à la ligne seront conservés et mis en page automatiquement sur le livre.
                </span>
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
              className="min-h-full w-full p-4 outline-none text-sm leading-relaxed text-[var(--bs-text)] font-serif [&_p]:mb-2 [&_div]:mb-1 [&_h1]:text-lg [&_h1]:font-bold [&_h2]:text-base [&_h2]:font-bold"
            />
          </div>
        </div>

        {/* Pied de fenêtre avec aperçu instantané et bouton d'application */}
        <div className="px-5 py-3.5 mt-3 border-t border-[var(--bs-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[var(--bs-muted)] flex flex-wrap items-center gap-2">
            {previewParsed.paragraphCount > 0 ? (
              <>
                <span className="font-semibold text-[var(--bs-text)]">
                  {previewParsed.paragraphCount} paragraphe(s)
                </span>
                <span>·</span>
                <span>{previewParsed.wordCount.toLocaleString('fr-FR')} mots</span>
                {previewParsed.chapters.length > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-blue-600 dark:text-blue-400 font-semibold">
                      {previewParsed.chapters.length} chapitre(s)
                    </span>
                  </>
                )}
                <span>·</span>
                <span>~{estimatedPages} page(s)</span>
              </>
            ) : (
              <span>En attente de texte collé…</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[6px] bs-win-btn text-xs font-semibold"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleApplyToBook}
              disabled={previewParsed.blocks.length === 0}
              className="px-4 py-2 rounded-[6px] bs-win-primary text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Mettre dans le livre
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
