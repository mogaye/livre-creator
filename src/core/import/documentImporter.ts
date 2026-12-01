import mammoth from 'mammoth';
import type { BookDocument, Chapter, FlowBlock, TableCell, TableData } from '../model/types';
import { createBlankDocument, createId } from '../model/defaults';
import { createDefaultBookStructure } from '../editorial/coverPresets';
import { analyzePdfBook } from './pdfBookAnalyzer';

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

export async function importFileToDocument(file: File): Promise<ImportResult> {
  const lower = file.name.toLowerCase();
  const baseTitle = file.name.replace(/\.[^.]+$/, '') || 'Document importé';

  if (lower.endsWith('.json')) {
    const text = await file.text();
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
    const buffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const warnings = result.messages.map((m) => m.message);
    return htmlToBookDocument(baseTitle, result.value, warnings);
  }

  if (lower.endsWith('.csv')) {
    const text = await file.text();
    return csvToBookDocument(baseTitle, text);
  }

  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.rtf')) {
    const raw = await file.text();
    const cleaned = lower.endsWith('.rtf') ? stripBasicRtf(raw) : raw;
    return markdownOrTextToBookDocument(baseTitle, cleaned, lower.endsWith('.rtf') ? ['Mise en forme RTF complexe convertie en texte structuré.'] : []);
  }

  if (lower.endsWith('.pdf')) {
    const buffer = new Uint8Array(await file.arrayBuffer());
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

function htmlToBookDocument(title: string, html: string, warnings: string[]): ImportResult {
  const doc = createBlankDocument(title, 'documents-personnalises', 'academique', 'Auteur importé');
  const secId = doc.sections[0].id;
  const chapters: Chapter[] = [];
  const flow: FlowBlock[] = [];
  let currentChapterId: string | undefined;
  let tables = 0;
  let images = 0;

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const dom = parser.parseFromString(html, 'text/html');
    const nodes = Array.from(dom.body.children);

    for (const el of nodes) {
      const tag = el.tagName.toLowerCase();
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
      } else if (tag === 'ul' || tag === 'ol') {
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
      } else if (tag === 'table') {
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
      } else {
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
