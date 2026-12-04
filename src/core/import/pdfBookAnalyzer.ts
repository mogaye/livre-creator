import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRawStream,
  PDFRef,
  PDFString,
} from 'pdf-lib';
import type { BookTocEntryOverride } from '../model/types';
import { createId } from '../model/defaults';

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function decodePdfTextObject(obj: unknown): string {
  if (obj instanceof PDFString) {
    return obj.decodeText();
  }
  if (obj instanceof PDFHexString) {
    return obj.decodeText();
  }
  return '';
}

function resolveDestPageIndex(
  item: PDFDict,
  pageRefToIdx: Map<string, number>
): number | null {
  try {
    let dest = item.lookup(PDFName.of('Dest'));
    if (!dest) {
      const action = item.lookupMaybe(PDFName.of('A'), PDFDict);
      if (action) {
        dest = action.lookup(PDFName.of('D'));
      }
    }
    if (dest instanceof PDFArray && dest.size() > 0) {
      const first = dest.get(0);
      if (first instanceof PDFRef) {
        const idx = pageRefToIdx.get(first.toString());
        if (idx !== undefined) return idx;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function extractOutlines(pdfDoc: PDFDocument): BookTocEntryOverride[] {
  const entries: BookTocEntryOverride[] = [];
  try {
    const pageRefToIdx = new Map<string, number>();
    pdfDoc.getPages().forEach((page, idx) => {
      pageRefToIdx.set(page.ref.toString(), idx);
    });

    const outlines = pdfDoc.catalog.lookupMaybe(PDFName.of('Outlines'), PDFDict);
    if (!outlines) return entries;

    const visit = (dict: PDFDict | undefined, level: 1 | 2 | 3, guard: number) => {
      let cur = dict;
      let steps = 0;
      while (cur && steps < 250 && guard < 600) {
        steps++;
        const titleObj = cur.lookup(PDFName.of('Title'));
        const rawTitle = decodePdfTextObject(titleObj).replace(/\s+/g, ' ').trim();
        const pIdx = resolveDestPageIndex(cur, pageRefToIdx);
        if (rawTitle) {
          entries.push({
            id: createId('toc'),
            title: rawTitle.slice(0, 120),
            level,
            pageNumber: (pIdx ?? 0) + 1,
          });
        }
        const firstChild = cur.lookupMaybe(PDFName.of('First'), PDFDict);
        if (firstChild && level < 3) {
          visit(firstChild, (level + 1) as 1 | 2 | 3, guard + 1);
        }
        cur = cur.lookupMaybe(PDFName.of('Next'), PDFDict);
      }
    };

    const first = outlines.lookupMaybe(PDFName.of('First'), PDFDict);
    visit(first, 1, 0);
  } catch {
    return entries;
  }
  return entries;
}

async function tryInflateWithFormat(
  rawBytes: Uint8Array,
  format: 'deflate' | 'deflate-raw'
): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  let ds: DecompressionStream;
  try {
    ds = new DecompressionStream(format);
  } catch {
    return null;
  }
  const writer = ds.writable.getWriter();
  const readPromise = new Response(ds.readable).arrayBuffer();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const writeAndClose = (async () => {
      await writer.write(new Uint8Array(rawBytes));
      await writer.close();
    })();
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error('Decompression timeout')), 1500);
    });
    const [, buf] = await Promise.race([
      Promise.all([writeAndClose, readPromise]),
      timeoutPromise,
    ]);
    return new Uint8Array(buf);
  } catch {
    void writer.abort().catch(() => {});
    void readPromise.catch(() => {});
    return null;
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

async function tryInflateStream(rawBytes: Uint8Array): Promise<Uint8Array | null> {
  return (await tryInflateWithFormat(rawBytes, 'deflate')) ?? tryInflateWithFormat(rawBytes, 'deflate-raw');
}

function parseTextOperatorsFromStream(decoded: string): string[] {
  const lines: string[] = [];
  const tjRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
  let m: RegExpExecArray | null;
  while ((m = tjRegex.exec(decoded)) !== null) {
    const clean = m[1]
      .replace(/\\n/g, ' ')
      .replace(/\\([()\\])/g, '$1')
      .replace(/[^\x20-\x7E\xA0-\xFF€Œœ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean.length >= 2) lines.push(clean);
  }
  const arrRegex = /\[([^\]]+)\]\s*TJ/g;
  while ((m = arrRegex.exec(decoded)) !== null) {
    const inner = m[1];
    const subParts: string[] = [];
    const strRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
    let sm: RegExpExecArray | null;
    while ((sm = strRe.exec(inner)) !== null) {
      subParts.push(sm[1].replace(/\\([()\\])/g, '$1'));
    }
    const merged = subParts.join('').replace(/[^\x20-\x7E\xA0-\xFF€Œœ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (merged.length >= 2) lines.push(merged);
  }
  return lines;
}

function isLikelyHeadingLine(line: string): { isHeading: boolean; level: 1 | 2 | 3 } {
  const clean = line.trim();
  if (clean.length < 3 || clean.length > 90) return { isHeading: false, level: 2 };
  if (/^(chapitre|partie|module|section|tome|livre)\s+[ivxlcdm0-9]+/i.test(clean)) {
    return { isHeading: true, level: 1 };
  }
  if (/^(introduction|avant-propos|conclusion|résumé|sommaire|table des matières|bibliographie|annexe|index)/i.test(clean)) {
    return { isHeading: true, level: 1 };
  }
  if (/^\d+\.\d+\.\s+\S+/.test(clean)) return { isHeading: true, level: 3 };
  if (/^\d+\.\s+[A-ZÀ-Ÿ\S]{2,}/.test(clean)) return { isHeading: true, level: 2 };
  return { isHeading: false, level: 2 };
}

export interface PdfAnalysisResult {
  pageCount: number;
  dataBase64: string;
  detectedToc: BookTocEntryOverride[];
  extractedMarkdown: string;
}

export async function analyzePdfBook(bytes: Uint8Array, fallbackTitle = 'Document PDF'): Promise<PdfAnalysisResult> {
  const dataBase64 = bytesToBase64(bytes);
  let pageCount = 1;
  let detectedToc: BookTocEntryOverride[] = [];
  const markdownLines: string[] = [`# ${fallbackTitle}`, ''];

  try {
    const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    pageCount = Math.max(1, pdfDoc.getPageCount());
    detectedToc = extractOutlines(pdfDoc);

    const pages = pdfDoc.getPages();
    const scannedPageLimit = Math.min(pages.length, 60);
    const seenHeadings = new Set<string>();

    for (let pIdx = 0; pIdx < scannedPageLimit; pIdx++) {
      const page = pages[pIdx];
      const contents = page.node.Contents();
      const rawStreams: PDFRawStream[] = [];
      if (contents instanceof PDFRawStream) {
        rawStreams.push(contents);
      } else if (contents instanceof PDFArray) {
        for (let k = 0; k < contents.size(); k++) {
          const item = contents.lookup(k);
          if (item instanceof PDFRawStream) rawStreams.push(item);
        }
      }

      const pageLines: string[] = [];
      for (const stream of rawStreams) {
        const raw = stream.contents;
        const filterObj = stream.dict.lookup(PDFName.of('Filter'));
        const isFlate =
          (filterObj instanceof PDFName && filterObj.asString() === '/FlateDecode') ||
          (filterObj instanceof PDFArray &&
            Array.from({ length: filterObj.size() }, (_, idx) => filterObj.get(idx)).some(
              (f) => f instanceof PDFName && f.asString() === '/FlateDecode'
            ));

        let decodedBytes: Uint8Array | null = raw;
        if (isFlate) {
          decodedBytes = await tryInflateStream(raw);
        }
        if (!decodedBytes) continue;
        const textChunk = new TextDecoder('latin1').decode(decodedBytes);
        pageLines.push(...parseTextOperatorsFromStream(textChunk));
      }

      for (const ln of pageLines) {
        const headingCheck = isLikelyHeadingLine(ln);
        if (headingCheck.isHeading) {
          if (detectedToc.length < 40 && !seenHeadings.has(ln.toLowerCase())) {
            seenHeadings.add(ln.toLowerCase());
            detectedToc.push({
              id: createId('toc'),
              title: ln,
              level: headingCheck.level,
              pageNumber: pIdx + 1,
            });
          }
          markdownLines.push(`${'#'.repeat(headingCheck.level)} ${ln}`);
        } else {
          markdownLines.push(ln);
        }
      }
    }
  } catch {
    // Fallback minimal si structure PDF atypique
  }

  return {
    pageCount,
    dataBase64,
    detectedToc,
    extractedMarkdown:
      markdownLines.length > 2
        ? markdownLines.join('\n')
        : `# ${fallbackTitle}\n\nLivre PDF importé (${pageCount} page(s) prêtes pour assemblage avec couverture, sommaire, avant-propos, index et 4e de couverture).`,
  };
}
