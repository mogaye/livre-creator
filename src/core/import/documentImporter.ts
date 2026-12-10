import mammoth from 'mammoth';
import type { BookDocument, Chapter, FlowBlock, TableCell, TableData } from '../model/types';
import { createBlankDocument, createId } from '../model/defaults';
import { createDefaultBookStructure } from '../editorial/coverPresets';
import { analyzePdfBook } from './pdfBookAnalyzer';
import { extractMathFromDomElement, parseStandaloneEquationLine } from '../editorial/mathEngine';

export interface ImportResult {
  document: BookDocument;
  warnings: string[];
  importedStats: {
    chapters: number;
    blocks: number;
    tables: number;
    images: number;
  };
}

async function readFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Impossible de lire le fichier texte'));
    reader.readAsText(file);
  });
}

async function readFileArrayBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') {
    return file.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Impossible de lire le contenu binaire du fichier'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Impossible de lire le fichier'));
    reader.readAsArrayBuffer(file);
  });
}

export async function importFileToDocument(file: File): Promise<ImportResult> {
  const lower = file.name.toLowerCase();
  const baseTitle = file.name.replace(/\.[^.]+$/, '') || 'Document importé';

  if (lower.endsWith('.json')) {
    const text = await readFileText(file);
    const parsed = JSON.parse(text) as BookDocument;
    if (!parsed.sections || !parsed.flow) {
      throw new Error('Ce fichier JSON ne correspond pas à un projet BookStudio valide.');
    }
    return {
      document: {
        ...parsed,
        id: createId('doc'),
        updatedAt: new Date().toISOString(),
      },
      warnings: [],
      importedStats: {
        chapters: parsed.chapters?.length ?? 0,
        blocks: parsed.flow.length,
        tables: parsed.flow.filter((b) => b.type === 'table').length,
        images: parsed.flow.filter((b) => b.type === 'image-inline').length + (parsed.elements?.filter((e) => e.type === 'image').length ?? 0),
      },
    };
  }

  if (lower.endsWith('.docx')) {
    const buffer = await readFileArrayBuffer(file);
    const mammothMod = mammoth as unknown as {
      convertToHtml?: typeof mammoth.convertToHtml;
      default?: { convertToHtml?: typeof mammoth.convertToHtml };
    };
    const convertToHtml = mammothMod?.convertToHtml ?? mammothMod?.default?.convertToHtml;
    if (typeof convertToHtml !== 'function') {
      throw new Error('Lecteur DOCX indisponible dans ce navigateur.');
    }
    const result = await convertToHtml({ arrayBuffer: buffer });
    const warnings = (result.messages ?? []).map((m) => m.message);
    return htmlToBookDocument(baseTitle, result.value ?? '', warnings);
  }

  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    const html = await readFileText(file);
    return htmlToBookDocument(baseTitle, html, []);
  }

  if (lower.endsWith('.csv') || lower.endsWith('.tsv')) {
    const text = await readFileText(file);
    return csvToBookDocument(baseTitle, text);
  }

  if (
    lower.endsWith('.txt') ||
    lower.endsWith('.text') ||
    lower.endsWith('.md') ||
    lower.endsWith('.markdown') ||
    lower.endsWith('.rtf') ||
    file.type.startsWith('text/')
  ) {
    const raw = await readFileText(file);
    const cleaned = lower.endsWith('.rtf') ? stripBasicRtf(raw) : raw;
    return markdownOrTextToBookDocument(
      baseTitle,
      cleaned,
      lower.endsWith('.rtf') ? ['Mise en forme RTF complexe convertie en texte structuré.'] : []
    );
  }

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    const buffer = new Uint8Array(await readFileArrayBuffer(file));
    const analysis = await analyzePdfBook(buffer, baseTitle);
    const parsed = markdownOrTextToBookDocument(baseTitle, analysis.extractedMarkdown, []);
    const struct = createDefaultBookStructure(parsed.document);
    struct.toc.enabled = true;
    struct.index.enabled = true;
    return {
      ...parsed,
      document: {
        ...parsed.document,
        cover: {
          ...parsed.document.cover,
          enabled: true,
          backCoverEnabled: true,
        },
        bookStructure: struct,
        importedPdf: {
          fileName: file.name,
          dataBase64: analysis.dataBase64,
          pageCount: analysis.pageCount,
          detectedToc: analysis.detectedToc,
          useImportedPagesInPdf: true,
        },
      },
      warnings:
        analysis.detectedToc.length > 0
          ? []
          : ['PDF importé : les pages originales sont conservées intégralement. Ajoutez ou ajustez les entrées du sommaire dans Couverture.'],
    };
  }

  throw new Error(`Format non pris en charge pour l’importation directe : ${file.name}`);
}

const CONTAINER_HTML_TAGS = new Set([
  'div',
  'section',
  'article',
  'main',
  'header',
  'footer',
  'aside',
  'blockquote',
  'figure',
  'figcaption',
]);

function htmlToBookDocument(title: string, html: string, warnings: string[]): ImportResult {
  const doc = createBlankDocument(title, 'documents-personnalises', 'academique', 'Auteur importé');
  const secId = doc.sections[0].id;
  const chapters: Chapter[] = [];
  const flow: FlowBlock[] = [];
  let currentChapterId: string | undefined;
  let tables = 0;
  let images = 0;

  const visitElement = (el: Element) => {
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'noscript') return;

    const extractedMath = extractMathFromDomElement(el);
    if (extractedMath && (extractedMath.displayMode || tag === 'div' || el.classList.contains('katex-display'))) {
      flow.push({
        id: createId('blk'),
        sectionId: secId,
        chapterId: currentChapterId,
        type: 'equation',
        styleId: 'body',
        runs: [],
        equation: { latex: extractedMath.latex, displayMode: true },
      });
      return;
    }

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const level = Number(tag.slice(1)) as 1 | 2 | 3 | 4;
      const text = el.textContent?.trim() || 'Sans titre';
      const blkId = createId('blk');
      if (level === 1) {
        const chapId = createId('chap');
        currentChapterId = chapId;
        chapters.push({
          id: chapId,
          number: String(chapters.length + 1),
          title: text,
          color: '#1E3A5F',
          sectionId: secId,
          startBlockId: blkId,
        });
      }
      flow.push({
        id: blkId,
        sectionId: secId,
        chapterId: currentChapterId,
        type: 'heading',
        level,
        styleId: `heading-${level}`,
        runs: [{ text }],
      });
      return;
    }

    if (tag === 'ul' || tag === 'ol') {
      const listType = tag === 'ol' ? 'decimal' : 'bullet';
      for (const li of Array.from(el.querySelectorAll('li'))) {
        const txt = li.textContent?.trim();
        if (txt) {
          flow.push({
            id: createId('blk'),
            sectionId: secId,
            chapterId: currentChapterId,
            type: 'list-item',
            listType,
            styleId: 'body',
            runs: [{ text: txt }],
          });
        }
      }
      return;
    }

    if (tag === 'table') {
      const rows: TableCell[][] = Array.from(el.querySelectorAll('tr')).map((tr, rIdx) =>
        Array.from(tr.querySelectorAll('th,td')).map((cell) => ({
          id: createId('cell'),
          runs: [{ text: cell.textContent?.trim() || '', bold: rIdx === 0 || cell.tagName.toLowerCase() === 'th' }],
          bold: rIdx === 0 || cell.tagName.toLowerCase() === 'th',
        }))
      );
      if (rows.length > 0) {
        tables += 1;
        const tableData: TableData = {
          rows,
          preset: 'academic',
          headerRows: 1,
          repeatHeader: true,
          keepTogether: true,
          borderColor: '#CBD5E1',
          cellPaddingMm: 2,
        };
        flow.push({
          id: createId('blk'),
          sectionId: secId,
          chapterId: currentChapterId,
          type: 'table',
          styleId: 'body',
          runs: [],
          table: tableData,
        });
      }
      return;
    }

    if (tag === 'img') {
      const src = (el as HTMLImageElement).src || el.getAttribute('src');
      if (src) {
        images += 1;
        flow.push({
          id: createId('blk'),
          sectionId: secId,
          chapterId: currentChapterId,
          type: 'image-inline',
          styleId: 'body',
          runs: [],
          image: {
            src,
            alt: el.getAttribute('alt') || 'Image importée',
            widthPct: 75,
            frame: 'rounded',
          },
        });
      }
      return;
    }

    if (CONTAINER_HTML_TAGS.has(tag) && el.children.length > 0) {
      for (const child of Array.from(el.children)) {
        visitElement(child);
      }
      return;
    }

    const img = el.querySelector('img');
    if (img?.src) {
      images += 1;
      flow.push({
        id: createId('blk'),
        sectionId: secId,
        chapterId: currentChapterId,
        type: 'image-inline',
        styleId: 'body',
        runs: [],
        image: {
          src: img.src,
          alt: img.alt || 'Image importée',
          widthPct: 75,
          frame: 'rounded',
        },
      });
    }
    const text = el.textContent?.trim();
    if (text) {
      const eq = parseStandaloneEquationLine(text);
      if (eq) {
        flow.push({
          id: createId('blk'),
          sectionId: secId,
          chapterId: currentChapterId,
          type: 'equation',
          styleId: 'body',
          runs: [],
          equation: { latex: eq.latex, displayMode: true },
        });
      } else {
        flow.push({
          id: createId('blk'),
          sectionId: secId,
          chapterId: currentChapterId,
          type: 'paragraph',
          styleId: 'body',
          runs: [{ text }],
        });
      }
    }
  };

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const dom = parser.parseFromString(html, 'text/html');
    for (const el of Array.from(dom.body.children)) {
      visitElement(el);
    }
  }

  if (flow.length === 0) {
    flow.push({
      id: createId('blk'),
      sectionId: secId,
      type: 'paragraph',
      styleId: 'body',
      runs: [{ text: html.replace(/<[^>]+>/g, ' ').trim() || 'Document importé.' }],
    });
  }

  return {
    document: {
      ...doc,
      chapters: chapters.length > 0 ? chapters : doc.chapters,
      flow,
    },
    warnings,
    importedStats: { chapters: chapters.length, blocks: flow.length, tables, images },
  };
}

export function csvToBookDocument(title: string, csvText: string): ImportResult {
  const doc = createBlankDocument(title, 'rapports-memoires', 'corporate', 'Auteur');
  const secId = doc.sections[0].id;
  const rows = parseCsvRows(csvText);
  const tableRows: TableCell[][] = rows.map((cols, rIdx) =>
    cols.map((val) => ({
      id: createId('c'),
      runs: [{ text: val, bold: rIdx === 0 }],
      bold: rIdx === 0,
    }))
  );

  const flow: FlowBlock[] = [
    {
      id: createId('blk'),
      sectionId: secId,
      chapterId: doc.chapters[0].id,
      type: 'heading',
      level: 1,
      styleId: 'heading-1',
      runs: [{ text: title }],
    },
    {
      id: createId('blk'),
      sectionId: secId,
      chapterId: doc.chapters[0].id,
      type: 'table',
      styleId: 'body',
      runs: [],
      table: {
        rows: tableRows.length > 0 ? tableRows : [[{ id: createId('c'), runs: [{ text: 'Colonne 1' }] }]],
        preset: 'modern',
        headerRows: 1,
        repeatHeader: true,
        keepTogether: true,
        borderColor: '#CBD5E1',
        cellPaddingMm: 2,
      },
    },
  ];

  return {
    document: { ...doc, flow },
    warnings: [],
    importedStats: { chapters: 1, blocks: flow.length, tables: 1, images: 0 },
  };
}

export function parseCsvRows(csvText: string): string[][] {
  const sep = csvText.includes(';') && !csvText.includes(',') ? ';' : ',';
  return csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(sep).map((cell) => cell.trim().replace(/^"|"$/g, '')));
}

export function markdownOrTextToBookDocument(
  title: string,
  text: string,
  warnings: string[] = []
): ImportResult {
  const doc = createBlankDocument(title, 'litterature', 'academique', 'Auteur');
  const secId = doc.sections[0].id;
  const lines = text.split(/\r?\n/);
  const chapters: Chapter[] = [];
  const flow: FlowBlock[] = [];
  let curChapId: string | undefined;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const hText = headingMatch[2].trim();
      const blkId = createId('blk');
      if (level === 1) {
        const chapId = createId('chap');
        curChapId = chapId;
        chapters.push({
          id: chapId,
          number: String(chapters.length + 1),
          title: hText,
          color: '#1E3A5F',
          sectionId: secId,
          startBlockId: blkId,
        });
      }
      flow.push({
        id: blkId,
        sectionId: secId,
        chapterId: curChapId,
        type: 'heading',
        level,
        styleId: `heading-${level}`,
        runs: [{ text: hText }],
      });
      continue;
    }

    if (/^[-*•]\s+/.test(line)) {
      flow.push({
        id: createId('blk'),
        sectionId: secId,
        chapterId: curChapId,
        type: 'list-item',
        listType: 'bullet',
        styleId: 'body',
        runs: [{ text: line.replace(/^[-*•]\s+/, '') }],
      });
      continue;
    }

    const eq = parseStandaloneEquationLine(line);
    if (eq) {
      flow.push({
        id: createId('blk'),
        sectionId: secId,
        chapterId: curChapId,
        type: 'equation',
        styleId: 'body',
        runs: [],
        equation: { latex: eq.latex, displayMode: true },
      });
      continue;
    }

    flow.push({
      id: createId('blk'),
      sectionId: secId,
      chapterId: curChapId,
      type: 'paragraph',
      styleId: 'body',
      runs: [{ text: line }],
    });
  }

  if (flow.length === 0) {
    flow.push({
      id: createId('blk'),
      sectionId: secId,
      type: 'paragraph',
      styleId: 'body',
      runs: [{ text: 'Document importé vide.' }],
    });
  }

  return {
    document: {
      ...doc,
      chapters: chapters.length > 0 ? chapters : doc.chapters,
      flow,
    },
    warnings,
    importedStats: { chapters: chapters.length, blocks: flow.length, tables: 0, images: 0 },
  };
}

function stripBasicRtf(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, '\n')
    .replace(/\{\*?\\[^}]+\}/g, '')
    .replace(/\\[a-z]+\d*\s?/gi, '')
    .replace(/[{}]/g, '')
    .trim();
}
