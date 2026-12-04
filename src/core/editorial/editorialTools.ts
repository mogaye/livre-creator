import type {
  BookDocument,
  BookPalette,
  Chapter,
  DocumentSnapshot,
  FlowBlock,
  StyleDefinition,
  TextRun,
} from '../model/types';
import { createId } from '../model/defaults';
import { getPlainTextFromRuns, paginateDocument, type DocumentLayoutResult } from '../layout/paginator';
import { formatNumber } from '../layout/units';
import { buildStylesForTheme, getThemeById, type FontPairingPreset } from '../themes/themes';

export function computeListMarkersMap(flow: FlowBlock[]): Record<string, string> {
  const markers: Record<string, string> = {};
  let activeKind: string | null = null;
  let counter = 0;

  for (const blk of flow) {
    if (blk.type !== 'list-item') {
      activeKind = null;
      counter = 0;
      continue;
    }
    const kind = blk.listType ?? 'bullet';
    if (kind === 'bullet') {
      activeKind = 'bullet';
      counter = 0;
      markers[blk.id] = blk.customBullet || '•';
      continue;
    }
    if (activeKind === kind) {
      counter += 1;
    } else {
      activeKind = kind;
      counter = 1;
    }
    if (kind === 'decimal') {
      markers[blk.id] = `${counter}.`;
    } else if (kind === 'alpha-lower') {
      markers[blk.id] = `${formatNumber(counter, 'alpha-lower')}.`;
    } else if (kind === 'alpha-upper') {
      markers[blk.id] = `${formatNumber(counter, 'alpha-upper')}.`;
    } else if (kind === 'roman-upper') {
      markers[blk.id] = `${formatNumber(counter, 'roman-upper')}.`;
    } else {
      markers[blk.id] = `${counter}.`;
    }
  }
  return markers;
}

export interface SearchMatch {
  id: string;
  blockId: string;
  elementId?: string;
  pageIndex: number;
  chapterTitle: string;
  snippet: string;
  matchIndex: number;
  matchLength: number;
  source: 'flow' | 'heading' | 'footnote' | 'element';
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
    chapterNumber?: string;
  }
): string {
  return template
    .replaceAll('{page}', vars.page)
    .replaceAll('{totalPages}', String(vars.totalPages))
    .replaceAll('{bookTitle}', vars.bookTitle)
    .replaceAll('{chapterTitle}', vars.chapterTitle)
    .replaceAll('{author}', vars.author)
    .replaceAll('{chapter}', vars.chapterNumber ?? '1');
}

export function paletteFromTheme(themeId: string): BookPalette {
  const theme = getThemeById(themeId);
  return {
    primary: theme.palette.primary,
    secondary: theme.palette.secondary,
    accent: theme.palette.accent,
    softSurface: theme.palette.mutedSurface,
  };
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
    bookPalette: paletteFromTheme(theme.id),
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

export function applyFontPairingToDocument(doc: BookDocument, pairing: FontPairingPreset): BookDocument {
  const nextStyles: Record<string, StyleDefinition> = { ...doc.styles };
  const headingKeys = ['heading-1', 'heading-2', 'heading-3', 'heading-4', 'subtitle', 'title', 'h1', 'h2', 'h3'];
  const bodyKeys = ['body', 'quote', 'note', 'caption', 'callout', 'secondary', 'bibliography'];

  for (const key of headingKeys) {
    if (nextStyles[key]) {
      nextStyles[key] = { ...nextStyles[key], fontFamily: pairing.headingCssFamily };
    }
  }
  for (const key of bodyKeys) {
    if (nextStyles[key]) {
      nextStyles[key] = { ...nextStyles[key], fontFamily: pairing.bodyCssFamily };
    }
  }

  return {
    ...doc,
    styles: nextStyles,
    cover: {
      ...doc.cover,
      fontFamily: pairing.headingCssFamily,
    },
  };
}

export function updateBookPaletteAndPropagate(doc: BookDocument, nextPalette: BookPalette): BookDocument {
  const prevPalette = doc.bookPalette ?? paletteFromTheme(doc.themeId);
  const norm = (v?: string) => (v ?? '').trim().toLowerCase();

  const remapColor = (val?: string): string | undefined => {
    if (!val) return val;
    const lower = norm(val);
    if (lower === norm(prevPalette.primary)) return nextPalette.primary;
    if (lower === norm(prevPalette.secondary)) return nextPalette.secondary;
    if (lower === norm(prevPalette.accent)) return nextPalette.accent;
    if (lower === norm(prevPalette.softSurface)) return nextPalette.softSurface;
    return val;
  };

  const nextStyles: Record<string, StyleDefinition> = {};
  for (const [key, st] of Object.entries(doc.styles)) {
    nextStyles[key] = {
      ...st,
      color: remapColor(st.color) ?? st.color,
      borderLeftColor: remapColor(st.borderLeftColor),
      bgColor: remapColor(st.bgColor),
    };
  }
  if (nextStyles['heading-1']) nextStyles['heading-1'] = { ...nextStyles['heading-1'], color: nextPalette.primary };
  if (nextStyles['heading-2']) nextStyles['heading-2'] = { ...nextStyles['heading-2'], color: nextPalette.secondary };
  if (nextStyles.quote) nextStyles.quote = { ...nextStyles.quote, borderLeftColor: nextPalette.accent, bgColor: nextPalette.softSurface };

  const nextSections = doc.sections.map((sec) => ({
    ...sec,
    pageDesign: sec.pageDesign
      ? {
          ...sec.pageDesign,
          primaryColor: nextPalette.primary,
          secondaryColor: nextPalette.secondary,
          accentColor: nextPalette.accent,
        }
      : sec.pageDesign,
  }));

  const nextPageMetas = doc.pageMetas.map((meta) =>
    meta.pageDesignOverride
      ? {
          ...meta,
          pageDesignOverride: {
            ...meta.pageDesignOverride,
            ...(meta.pageDesignOverride.primaryColor ? { primaryColor: nextPalette.primary } : {}),
            ...(meta.pageDesignOverride.secondaryColor ? { secondaryColor: nextPalette.secondary } : {}),
            ...(meta.pageDesignOverride.accentColor ? { accentColor: nextPalette.accent } : {}),
          },
        }
      : meta
  );

  const nextElements = doc.elements.map((el) => ({
    ...el,
    fillColor: remapColor(el.fillColor),
    strokeColor: remapColor(el.strokeColor),
    iconData: el.iconData
      ? { ...el.iconData, color: remapColor(el.iconData.color) ?? el.iconData.color }
      : el.iconData,
    calloutData: el.calloutData
      ? { ...el.calloutData, color: remapColor(el.calloutData.color) }
      : el.calloutData,
  }));

  return {
    ...doc,
    bookPalette: nextPalette,
    styles: nextStyles,
    sections: nextSections,
    pageMetas: nextPageMetas,
    chapters: doc.chapters.map((c, idx) => ({
      ...c,
      color: idx % 2 === 0 ? nextPalette.primary : nextPalette.secondary,
    })),
    cover: {
      ...doc.cover,
      primaryColor: nextPalette.primary,
      accentColor: nextPalette.accent,
      bgColor: norm(doc.cover.bgColor) === norm(prevPalette.primary) ? nextPalette.primary : doc.cover.bgColor,
    },
    elements: nextElements,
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

    const collectMatches = (
      text: string,
      meta: { blockId: string; elementId?: string; pageIndex: number; chapterTitle: string; source: SearchMatch['source'] }
    ) => {
      if (!text) return;
      regex.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(text)) !== null) {
        const start = Math.max(0, m.index - 24);
        const end = Math.min(text.length, m.index + m[0].length + 24);
        const snippet = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
        matches.push({
          id: createId('match'),
          blockId: meta.blockId,
          elementId: meta.elementId,
          pageIndex: meta.pageIndex,
          chapterTitle: meta.chapterTitle,
          snippet,
          matchIndex: m.index,
          matchLength: m[0].length,
          source: meta.source,
        });
      }
    };

    const pageIndex = layout.blockPageMap[blk.id] ?? 0;
    const chapterTitle = (blk.chapterId && chapterMap.get(blk.chapterId)) || 'Document';
    const source: SearchMatch['source'] = blk.type === 'heading' ? 'heading' : 'flow';

    if (options.scope === 'all' && blk.type === 'callout' && blk.callout) {
      if (blk.callout.title) {
        collectMatches(blk.callout.title, { blockId: blk.id, pageIndex, chapterTitle, source });
      }
      if (blk.callout.zones) {
        for (const z of blk.callout.zones) {
          const zText = [z.label, z.content].filter(Boolean).join(' : ');
          if (zText) {
            collectMatches(zText, { blockId: blk.id, pageIndex, chapterTitle, source });
          }
        }
      }
    }

    if (options.scope === 'all' && blk.type === 'table' && blk.table) {
      for (const row of blk.table.rows) {
        for (const cell of row) {
          collectMatches(getPlainTextFromRuns(cell.runs), { blockId: blk.id, pageIndex, chapterTitle, source });
        }
      }
    }

    const text = getPlainTextFromRuns(blk.runs);
    if (text) {
      collectMatches(text, { blockId: blk.id, pageIndex, chapterTitle, source });
    }
  }

  if (options.scope === 'all') {
    for (const el of doc.elements) {
      const label = `${el.layerName} (Page ${el.pageIndex + 1})`;
      if (el.type === 'text' && el.textData) {
        const text = getPlainTextFromRuns(el.textData.runs);
        if (text) {
          regex.lastIndex = 0;
          let m: RegExpExecArray | null;
          while ((m = regex.exec(text)) !== null) {
            const start = Math.max(0, m.index - 24);
            const end = Math.min(text.length, m.index + m[0].length + 24);
            const snippet = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
            matches.push({
              id: createId('match'),
              blockId: '',
              elementId: el.id,
              pageIndex: el.pageIndex,
              chapterTitle: label,
              snippet,
              matchIndex: m.index,
              matchLength: m[0].length,
              source: 'element',
            });
          }
        }
      } else if (el.type === 'callout' && el.calloutData) {
        const zonesText = (el.calloutData.zones ?? [])
          .map((z) => [z.label, z.content].filter(Boolean).join(' : '))
          .join(' — ');
        const combined = [el.calloutData.title, getPlainTextFromRuns(el.calloutData.runs), zonesText]
          .filter(Boolean)
          .join(' — ');
        if (combined) {
          regex.lastIndex = 0;
          let m: RegExpExecArray | null;
          while ((m = regex.exec(combined)) !== null) {
            const start = Math.max(0, m.index - 24);
            const end = Math.min(combined.length, m.index + m[0].length + 24);
            const snippet = (start > 0 ? '…' : '') + combined.slice(start, end) + (end < combined.length ? '…' : '');
            matches.push({
              id: createId('match'),
              blockId: '',
              elementId: el.id,
              pageIndex: el.pageIndex,
              chapterTitle: label,
              snippet,
              matchIndex: m.index,
              matchLength: m[0].length,
              source: 'element',
            });
          }
        }
      }
    }

    for (const fn of doc.footnotes) {
      regex.lastIndex = 0;
      let m: RegExpExecArray | null;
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

function replaceInString(
  text: string,
  query: string,
  replacement: string,
  options: { caseSensitive?: boolean; wholeWord?: boolean }
): { text: string; count: number } {
  if (!query || !text) return { text, count: 0 };
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = options.wholeWord ? `\\b${escaped}\\b` : escaped;
  const flags = options.caseSensitive ? 'g' : 'gi';
  const regex = new RegExp(pattern, flags);
  let count = 0;
  const nextText = text.replace(regex, () => {
    count += 1;
    return replacement;
  });
  return { text: nextText, count };
}

export function replaceAllInDocument(
  doc: BookDocument,
  query: string,
  replacement: string,
  options: SearchOptions
): { doc: BookDocument; replacementsCount: number } {
  let total = 0;

  if (options.scope === 'notes') {
    const nextFootnotes = doc.footnotes.map((fn) => {
      const res = replaceInString(fn.text, query, replacement, options);
      total += res.count;
      return res.count > 0 ? { ...fn, text: res.text } : fn;
    });
    return {
      doc: { ...doc, footnotes: nextFootnotes },
      replacementsCount: total,
    };
  }

  const nextFlow = doc.flow.map((blk) => {
    if (options.scope === 'headings' && blk.type !== 'heading') return blk;
    if (options.scope === 'chapter' && options.chapterId && blk.chapterId !== options.chapterId) return blk;
    let nextBlk = blk;
    let changed = false;

    const res = replaceInRuns(blk.runs, query, replacement, options);
    if (res.count > 0) {
      total += res.count;
      nextBlk = { ...nextBlk, runs: res.runs };
      changed = true;
    }

    if (options.scope === 'all' && blk.type === 'callout' && blk.callout) {
      let nextCallout = nextBlk.callout ?? blk.callout;
      let calloutChanged = false;
      if (nextCallout.title) {
        const titleRes = replaceInString(nextCallout.title, query, replacement, options);
        if (titleRes.count > 0) {
          total += titleRes.count;
          nextCallout = { ...nextCallout, title: titleRes.text };
          calloutChanged = true;
        }
      }
      if (nextCallout.zones && nextCallout.zones.length > 0) {
        let zonesChanged = false;
        const nextZones = nextCallout.zones.map((z) => {
          const lblRes = z.label ? replaceInString(z.label, query, replacement, options) : { text: '', count: 0 };
          const cntRes = replaceInString(z.content, query, replacement, options);
          if (lblRes.count > 0 || cntRes.count > 0) {
            total += lblRes.count + cntRes.count;
            zonesChanged = true;
            return {
              ...z,
              ...(z.label !== undefined ? { label: lblRes.text } : {}),
              content: cntRes.text,
            };
          }
          return z;
        });
        if (zonesChanged) {
          nextCallout = { ...nextCallout, zones: nextZones };
          calloutChanged = true;
        }
      }
      if (calloutChanged) {
        nextBlk = { ...nextBlk, callout: nextCallout };
        changed = true;
      }
    }

    if (options.scope === 'all' && blk.type === 'table' && blk.table) {
      let tableChanged = false;
      const nextRows = blk.table.rows.map((row) =>
        row.map((cell) => {
          const cellRes = replaceInRuns(cell.runs, query, replacement, options);
          if (cellRes.count > 0) {
            total += cellRes.count;
            tableChanged = true;
            return { ...cell, runs: cellRes.runs };
          }
          return cell;
        })
      );
      if (tableChanged) {
        nextBlk = { ...nextBlk, table: { ...blk.table, rows: nextRows } };
        changed = true;
      }
    }

    return changed ? nextBlk : blk;
  });

  if (options.scope !== 'all') {
    return {
      doc: { ...doc, flow: nextFlow },
      replacementsCount: total,
    };
  }

  const nextFootnotes = doc.footnotes.map((fn) => {
    const res = replaceInString(fn.text, query, replacement, options);
    total += res.count;
    return res.count > 0 ? { ...fn, text: res.text } : fn;
  });

  const nextElements = doc.elements.map((el) => {
    if (el.type === 'text' && el.textData) {
      const res = replaceInRuns(el.textData.runs, query, replacement, options);
      if (res.count > 0) {
        total += res.count;
        return { ...el, textData: { ...el.textData, runs: res.runs } };
      }
    }
    if (el.type === 'callout' && el.calloutData) {
      let nextCallout = el.calloutData;
      let changed = false;
      const titleRes = replaceInString(nextCallout.title, query, replacement, options);
      if (titleRes.count > 0) {
        total += titleRes.count;
        nextCallout = { ...nextCallout, title: titleRes.text };
        changed = true;
      }
      const runsRes = replaceInRuns(nextCallout.runs, query, replacement, options);
      if (runsRes.count > 0) {
        total += runsRes.count;
        nextCallout = { ...nextCallout, runs: runsRes.runs };
        changed = true;
      }
      if (nextCallout.zones && nextCallout.zones.length > 0) {
        let zonesChanged = false;
        const nextZones = nextCallout.zones.map((z) => {
          const lblRes = z.label ? replaceInString(z.label, query, replacement, options) : { text: '', count: 0 };
          const cntRes = replaceInString(z.content, query, replacement, options);
          if (lblRes.count > 0 || cntRes.count > 0) {
            total += lblRes.count + cntRes.count;
            zonesChanged = true;
            return {
              ...z,
              ...(z.label !== undefined ? { label: lblRes.text } : {}),
              content: cntRes.text,
            };
          }
          return z;
        });
        if (zonesChanged) {
          nextCallout = { ...nextCallout, zones: nextZones };
          changed = true;
        }
      }
      if (changed) {
        return { ...el, calloutData: nextCallout };
      }
    }
    return el;
  });

  return {
    doc: { ...doc, flow: nextFlow, footnotes: nextFootnotes, elements: nextElements },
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
