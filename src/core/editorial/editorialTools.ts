import type {
  BookDocument,
  Chapter,
  DocumentSnapshot,
  FlowBlock,
  StyleDefinition,
  TextRun,
} from '../model/types';
import { createId } from '../model/defaults';
import { getPlainTextFromRuns, paginateDocument, type DocumentLayoutResult } from '../layout/paginator';
import { buildStylesForTheme, getThemeById } from '../themes/themes';

export interface SearchMatch {
  id: string;
  blockId: string;
  pageIndex: number;
  chapterTitle: string;
  snippet: string;
  matchIndex: number;
  matchLength: number;
  source: 'flow' | 'heading' | 'footnote';
}

export interface SearchOptions {
  query: string;
  caseSensitive?: boolean;
  wholeWord?: boolean;
  scope?: 'all' | 'chapter' | 'headings' | 'notes';
  chapterId?: string;
}

export function resolveHeaderFooterText(
  template: string,
  vars: {
    page: string;
    totalPages: number;
    bookTitle: string;
    chapterTitle: string;
    author: string;
  }
): string {
  return template
    .replaceAll('{page}', vars.page)
    .replaceAll('{totalPages}', String(vars.totalPages))
    .replaceAll('{bookTitle}', vars.bookTitle)
    .replaceAll('{chapterTitle}', vars.chapterTitle)
    .replaceAll('{author}', vars.author);
}

export function applyThemeToDocument(doc: BookDocument, themeId: string): BookDocument {
  const theme = getThemeById(themeId);
  const newStyles = buildStylesForTheme(theme);

  // Préserve les styles personnalisés ajoutés par l'utilisateur tout en mettant à jour les styles de base
  const mergedStyles: Record<string, StyleDefinition> = { ...doc.styles };
  for (const [key, def] of Object.entries(newStyles)) {
    mergedStyles[key] = def;
  }

  return {
    ...doc,
    themeId: theme.id,
    styles: mergedStyles,
    chapters: doc.chapters.map((c, idx) => ({
      ...c,
      color: idx % 2 === 0 ? theme.palette.primary : theme.palette.secondary,
    })),
    cover: {
      ...doc.cover,
      primaryColor: theme.palette.primary,
      accentColor: theme.palette.accent,
      bgColor: theme.palette.primary,
    },
  };
}

export function updateStyleAndPropagate(
  doc: BookDocument,
  styleId: string,
  patch: Partial<StyleDefinition>
): BookDocument {
  const existing = doc.styles[styleId];
  if (!existing) return doc;
  const updated: StyleDefinition = { ...existing, ...patch };
  return {
    ...doc,
    styles: {
      ...doc.styles,
      [styleId]: updated,
    },
  };
}

export function addChapterToDocument(
  doc: BookDocument,
  title: string,
  subtitle = '',
  objective = ''
): { doc: BookDocument; chapter: Chapter; headingBlock: FlowBlock } {
  const theme = getThemeById(doc.themeId);
  const chapterNumber = String(doc.chapters.filter((c) => !c.parentId).length + 1);
  const sectionId = doc.sections[doc.sections.length - 1]?.id ?? doc.sections[0].id;
  const chapterId = createId('chap');
  const headingId = createId('blk');
  const paraId = createId('blk');

  const chapter: Chapter = {
    id: chapterId,
    number: chapterNumber,
    title,
    subtitle,
    objective,
    color: theme.palette.primary,
    sectionId,
    startBlockId: headingId,
  };

  const blocksToAppend: FlowBlock[] = [];
  if (doc.flow.length > 0) {
    blocksToAppend.push({
      id: createId('brk'),
      sectionId,
      chapterId,
      type: 'page-break',
      styleId: 'body',
      runs: [],
      breakKind: 'page',
    });
  }

  const headingBlock: FlowBlock = {
    id: headingId,
    sectionId,
    chapterId,
    type: 'heading',
    level: 1,
    styleId: 'heading-1',
    runs: [{ text: `Chapitre ${chapterNumber} — ${title}` }],
  };

  const introBlock: FlowBlock = {
    id: paraId,
    sectionId,
    chapterId,
    type: 'paragraph',
    styleId: 'body',
    runs: [
      {
        text: objective
          ? `Objectif : ${objective}. Rédigez ici l’introduction de ce chapitre.`
          : 'Rédigez ici le contenu de ce nouveau chapitre.',
      },
    ],
  };

  blocksToAppend.push(headingBlock, introBlock);

  return {
    doc: {
      ...doc,
      chapters: [...doc.chapters, chapter],
      flow: [...doc.flow, ...blocksToAppend],
    },
    chapter,
    headingBlock,
  };
}

export function reorderChapters(doc: BookDocument, fromIndex: number, toIndex: number): BookDocument {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= doc.chapters.length ||
    toIndex >= doc.chapters.length
  ) {
    return doc;
  }

  const chaptersCopy = [...doc.chapters];
  const [moved] = chaptersCopy.splice(fromIndex, 1);
  chaptersCopy.splice(toIndex, 0, moved);

  // Regrouper les blocs de flux par chapitre tout en conservant les blocs sans chapitre (ex. sommaire initial) en tête
  const unattached: FlowBlock[] = [];
  const byChapter = new Map<string, FlowBlock[]>();
  for (const ch of chaptersCopy) {
    byChapter.set(ch.id, []);
  }
  for (const blk of doc.flow) {
    if (blk.chapterId && byChapter.has(blk.chapterId)) {
      byChapter.get(blk.chapterId)!.push(blk);
    } else {
      unattached.push(blk);
    }
  }

  const reorderedFlow: FlowBlock[] = [...unattached];
  const renumberedChapters = chaptersCopy.map((ch, idx) => {
    const blocks = byChapter.get(ch.id) ?? [];
    reorderedFlow.push(...blocks);
    return {
      ...ch,
      number: String(idx + 1),
    };
  });

  return {
    ...doc,
    chapters: renumberedChapters,
    flow: reorderedFlow,
  };
}

export function searchInDocument(
  doc: BookDocument,
  layout: DocumentLayoutResult,
  options: SearchOptions
): SearchMatch[] {
  const q = options.query.trim();
  if (!q) return [];

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = options.wholeWord ? `\\b${escaped}\\b` : escaped;
  const flags = options.caseSensitive ? 'g' : 'gi';
  const regex = new RegExp(pattern, flags);

  const chapterMap = new Map(doc.chapters.map((c) => [c.id, c.title]));
  const matches: SearchMatch[] = [];

  if (options.scope === 'notes') {
    for (const fn of doc.footnotes) {
      let m: RegExpExecArray | null;
      regex.lastIndex = 0;
      while ((m = regex.exec(fn.text)) !== null) {
        matches.push({
          id: createId('match'),
          blockId: fn.blockId,
          pageIndex: layout.blockPageMap[fn.blockId] ?? 0,
          chapterTitle: `Note ${fn.number}`,
          snippet: fn.text,
          matchIndex: m.index,
          matchLength: m[0].length,
          source: 'footnote',
        });
      }
    }
    return matches;
  }

  for (const blk of doc.flow) {
    if (options.scope === 'headings' && blk.type !== 'heading') continue;
    if (options.scope === 'chapter' && options.chapterId && blk.chapterId !== options.chapterId) continue;

    const text = getPlainTextFromRuns(blk.runs);
    if (!text) continue;

    regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      const start = Math.max(0, m.index - 24);
      const end = Math.min(text.length, m.index + m[0].length + 24);
      const snippet = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
      matches.push({
        id: createId('match'),
        blockId: blk.id,
        pageIndex: layout.blockPageMap[blk.id] ?? 0,
        chapterTitle: (blk.chapterId && chapterMap.get(blk.chapterId)) || 'Document',
        snippet,
        matchIndex: m.index,
        matchLength: m[0].length,
        source: blk.type === 'heading' ? 'heading' : 'flow',
      });
    }
  }

  return matches;
}

export function replaceInRuns(
  runs: TextRun[],
  query: string,
  replacement: string,
  options: { caseSensitive?: boolean; wholeWord?: boolean }
): { runs: TextRun[]; count: number } {
  if (!query) return { runs, count: 0 };
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = options.wholeWord ? `\\b${escaped}\\b` : escaped;
  const flags = options.caseSensitive ? 'g' : 'gi';
  const regex = new RegExp(pattern, flags);

  let count = 0;
  const nextRuns = runs.map((run) => {
    const newText = run.text.replace(regex, () => {
      count += 1;
      return replacement;
    });
    return newText === run.text ? run : { ...run, text: newText };
  });
  return { runs: nextRuns, count };
}

export function replaceAllInDocument(
  doc: BookDocument,
  query: string,
  replacement: string,
  options: SearchOptions
): { doc: BookDocument; replacementsCount: number } {
  let total = 0;
  const nextFlow = doc.flow.map((blk) => {
    if (options.scope === 'headings' && blk.type !== 'heading') return blk;
    if (options.scope === 'chapter' && options.chapterId && blk.chapterId !== options.chapterId) return blk;
    const res = replaceInRuns(blk.runs, query, replacement, options);
    total += res.count;
    return res.count > 0 ? { ...blk, runs: res.runs } : blk;
  });

  return {
    doc: { ...doc, flow: nextFlow },
    replacementsCount: total,
  };
}

export function createSnapshot(doc: BookDocument, label: string): DocumentSnapshot {
  const layout = paginateDocument(doc);
  return {
    id: createId('snap'),
    label,
    createdAt: new Date().toISOString(),
    wordCount: layout.wordCount,
    pageCount: layout.pages.length,
    serializedDocument: JSON.stringify({ ...doc, snapshots: [] }),
  };
}

export function buildAlphabeticalIndex(doc: BookDocument, layout: DocumentLayoutResult): { term: string; pages: number[] }[] {
  const indexMap = new Map<string, Set<number>>();
  const terms = new Set<string>();

  for (const g of doc.glossary) {
    if (g.term.trim()) terms.add(g.term.trim());
  }
  for (const h of layout.tocEntries) {
    if (h.level <= 2 && h.title.trim()) {
      terms.add(h.title.trim());
    }
  }

  for (const term of terms) {
    const pageSet = new Set<number>();
    const lower = term.toLowerCase();
    for (const blk of doc.flow) {
      const txt = getPlainTextFromRuns(blk.runs).toLowerCase();
      if (txt.includes(lower)) {
        const pageIdx = layout.blockPageMap[blk.id];
        if (pageIdx !== undefined) pageSet.add(pageIdx + 1);
      }
    }
    if (pageSet.size > 0) {
      indexMap.set(term, pageSet);
    }
  }

  return Array.from(indexMap.entries())
    .map(([term, set]) => ({ term, pages: Array.from(set).sort((a, b) => a - b) }))
    .sort((a, b) => a.term.localeCompare(b.term, 'fr'));
}
