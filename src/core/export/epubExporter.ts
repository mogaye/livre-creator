import type { BookDocument, FlowBlock, TextRun } from '../model/types';
import { getPlainTextFromRuns } from '../layout/paginator';
import { shouldRenderCalloutPrimaryBody } from '../editorial/editorialZones';
import { CALLOUT_PRESETS } from '../model/defaults';
import { getThemeById } from '../themes/themes';

const encoder = new TextEncoder();

// Table CRC32 précalculée pour archive ZIP conforme
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

/**
 * Construit une archive ZIP non compressée (méthode Store 0) sans dépendance externe.
 * La spécification EPUB 3 exige que `mimetype` soit la première entrée non compressée sans extra field.
 */
function buildZipBytes(entries: ZipEntryInput[]): Uint8Array {
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);
    const size = data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Compression method: 0 (store)
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0, true); // Mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // Extra field length
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0x0800, true); // UTF-8
    cv.setUint16(10, 0, true); // Store
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralSize = centralChunks.reduce((acc, c) => acc + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // EOCD signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const c of localChunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  for (const c of centralChunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  out.set(eocd, cursor);
  return out;
}

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function runsToXhtml(runs: TextRun[]): string {
  if (!runs || runs.length === 0) return '&#160;';
  return runs
    .map((r) => {
      let chunk = escapeXml(r.text || '');
      if (r.bold) chunk = `<strong>${chunk}</strong>`;
      if (r.italic) chunk = `<em>${chunk}</em>`;
      if (r.underline) chunk = `<u>${chunk}</u>`;
      if (r.strike) chunk = `<s>${chunk}</s>`;
      if (r.sup) chunk = `<sup>${chunk}</sup>`;
      if (r.sub) chunk = `<sub>${chunk}</sub>`;
      if (r.href) chunk = `<a href="${escapeXml(r.href)}">${chunk}</a>`;
      return chunk;
    })
    .join('');
}

function blockToXhtml(blk: FlowBlock): string {
  if (blk.type === 'page-break' || blk.type === 'column-break' || blk.type === 'section-break') {
    return '';
  }
  if (blk.type === 'heading') {
    const lvl = Math.min(4, Math.max(1, blk.level ?? 1));
    return `<h${lvl}>${runsToXhtml(blk.runs)}</h${lvl}>`;
  }
  if (blk.type === 'list-item') {
    return `<p class="list-item">• ${runsToXhtml(blk.runs)}</p>`;
  }
  if (blk.type === 'callout' && blk.callout) {
    const preset = CALLOUT_PRESETS[blk.callout.variant] ?? CALLOUT_PRESETS.retenir;
    const accentColor = blk.callout.styleOverrides?.primaryColor || blk.callout.color || preset.defaultColor;
    const bgTint = blk.callout.styleOverrides?.bgColor || preset.bgTint;
    const zones = blk.callout.zones ?? [];
    const showBody = shouldRenderCalloutPrimaryBody(blk.callout.layoutVariant, zones);
    const bodyHtml = showBody && getPlainTextFromRuns(blk.runs).trim() ? `<p>${runsToXhtml(blk.runs)}</p>` : '';
    let zonesHtml = '';
    if (zones.length > 0) {
      const isOrdered = !blk.callout.layoutVariant || blk.callout.layoutVariant === 'numbered-steps' || blk.callout.layoutVariant === 'timeline' || blk.callout.layoutVariant === 'qcm';
      const listTag = isOrdered ? 'ol' : 'ul';
      const listClass = blk.callout.layoutVariant === 'qcm' ? 'callout-qcm' : isOrdered ? 'callout-steps' : 'callout-list';
      zonesHtml = `<${listTag} class="${listClass}">\n${zones
        .map((z) => {
          const cleanLbl = (z.label || '').replace(/\s*:+\s*$/, '').trim();
          const prefix = blk.callout!.layoutVariant === 'checklist' ? '☐ ' : '';
          return `<li>${prefix}${cleanLbl ? `<strong style="color:${escapeXml(accentColor)}">${escapeXml(cleanLbl)}&#160;: </strong>` : ''}${escapeXml(z.content)}</li>`;
        })
        .join('\n')}\n</${listTag}>`;
    }
    const footerParts = [blk.callout.referenceText, blk.callout.footerNote].filter(Boolean);
    const footerHtml =
      footerParts.length > 0
        ? `<div class="callout-footer">${escapeXml(footerParts.join(' · '))}</div>`
        : '';
    return `<aside class="callout" style="border-left-color:${escapeXml(accentColor)};background-color:${escapeXml(bgTint)}">
      <div class="callout-title" style="color:${escapeXml(accentColor)}">${escapeXml(blk.callout.title || preset.label)}</div>
      <div class="callout-body">${bodyHtml}${zonesHtml}${footerHtml}</div>
    </aside>`;
  }
  if (blk.type === 'table' && blk.table) {
    const rows = blk.table.rows
      .map(
        (row, rIdx) =>
          `<tr>${row
            .map((cell) => {
              const tag = rIdx < blk.table!.headerRows ? 'th' : 'td';
              return `<${tag}>${runsToXhtml(cell.runs)}</${tag}>`;
            })
            .join('')}</tr>`
      )
      .join('\n');
    return `<table>${rows}</table>`;
  }
  if (blk.type === 'equation' && blk.equation) {
    return `<p class="equation"><code>${escapeXml(blk.equation.latex)}</code></p>`;
  }
  if (blk.type === 'image-inline' && blk.image) {
    const caption = blk.image.caption ? `<figcaption>${escapeXml(blk.image.caption)}</figcaption>` : '';
    const src = blk.image.src.startsWith('data:image/') ? blk.image.src : '';
    if (!src) {
      return caption ? `<figure>${caption}</figure>` : '';
    }
    return `<figure><img src="${escapeXml(src)}" alt="${escapeXml(blk.image.alt || 'Illustration')}" />${caption}</figure>`;
  }
  const plain = getPlainTextFromRuns(blk.runs).trim();
  if (!plain) return '';
  return `<p>${runsToXhtml(blk.runs)}</p>`;
}

export interface EpubSectionGroup {
  id: string;
  title: string;
  fileName: string;
  blocks: FlowBlock[];
}

function groupBlocksForEpub(doc: BookDocument): EpubSectionGroup[] {
  if (doc.chapters.length === 0) {
    return [
      {
        id: 'chap-1',
        title: doc.title || 'Contenu',
        fileName: 'chapter-1.xhtml',
        blocks: doc.flow,
      },
    ];
  }

  const groups: EpubSectionGroup[] = [];
  const introBlocks = doc.flow.filter((b) => !b.chapterId);
  if (introBlocks.length > 0) {
    groups.push({
      id: 'intro',
      title: 'Avant-propos',
      fileName: 'chapter-0.xhtml',
      blocks: introBlocks,
    });
  }

  doc.chapters.forEach((ch, idx) => {
    const chBlocks = doc.flow.filter((b) => b.chapterId === ch.id);
    groups.push({
      id: `chap-${idx + 1}`,
      title: `${ch.number}. ${ch.title}`,
      fileName: `chapter-${idx + 1}.xhtml`,
      blocks: chBlocks,
    });
  });

  return groups.filter((g) => g.blocks.length > 0 || groups.length === 1);
}

export function exportDocumentToEpubBytes(doc: BookDocument): Uint8Array {
  const theme = getThemeById(doc.themeId);
  const palette = doc.bookPalette ?? {
    primary: theme.palette.primary,
    secondary: theme.palette.secondary,
    accent: theme.palette.accent,
    softSurface: theme.palette.mutedSurface,
  };
  const lang = doc.language || 'fr';
  const uid = `urn:uuid:${doc.id || 'bookstudio-epub'}`;
  const groups = groupBlocksForEpub(doc);

  const cssContent = `body {
  font-family: Georgia, serif;
  line-height: 1.55;
  color: #1e293b;
  margin: 1.2em;
}
h1, h2, h3, h4 {
  color: ${palette.primary};
  line-height: 1.25;
  margin-top: 1.2em;
  margin-bottom: 0.45em;
}
p {
  margin: 0 0 0.7em 0;
  text-align: justify;
}
.list-item {
  margin-left: 1.2em;
  text-align: left;
}
.callout {
  border-left: 3px solid ${palette.accent};
  background-color: ${palette.softSurface};
  padding: 0.75em 1em;
  margin: 1em 0;
  border-radius: 6px;
}
.callout-title {
  font-weight: 700;
  margin-bottom: 0.35em;
}
.callout-steps, .callout-list, .callout-qcm {
  margin: 0.35em 0 0 1.2em;
  padding: 0;
}
.callout-qcm {
  list-style-type: upper-alpha;
}
.callout-steps li, .callout-list li, .callout-qcm li {
  margin-bottom: 0.25em;
}
.callout-footer {
  margin-top: 0.4em;
  font-size: 0.85em;
  font-style: italic;
  color: #64748b;
}
table {
  width: 100%;
  border-collapse: collapse;
  margin: 1em 0;
}
th, td {
  border: 1px solid #cbd5e1;
  padding: 0.4em 0.6em;
  text-align: left;
}
th {
  background-color: ${palette.softSurface};
}
figure {
  margin: 1em 0;
  text-align: center;
}
figure img {
  max-width: 100%;
  height: auto;
}
figcaption {
  font-size: 0.85em;
  color: #64748b;
  margin-top: 0.3em;
}
.footnotes {
  margin-top: 2em;
  border-top: 1px solid #cbd5e1;
  padding-top: 0.75em;
  font-size: 0.85em;
  color: #475569;
}`;

  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;

  const navXhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(lang)}">
<head>
  <meta charset="utf-8"/>
  <title>Sommaire</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>${escapeXml(doc.title || 'Sommaire')}</h1>
    <ol>
${groups.map((g) => `      <li><a href="${escapeXml(g.fileName)}">${escapeXml(g.title)}</a></li>`).join('\n')}
    </ol>
  </nav>
</body>
</html>`;

  const manifestItems = [
    `    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `    <item id="css" href="styles.css" media-type="text/css"/>`,
    ...groups.map(
      (g) => `    <item id="${escapeXml(g.id)}" href="${escapeXml(g.fileName)}" media-type="application/xhtml+xml"/>`
    ),
  ].join('\n');

  const spineItems = groups.map((g) => `    <itemref idref="${escapeXml(g.id)}"/>`).join('\n');

  const modifiedDate = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="${escapeXml(lang)}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${escapeXml(uid)}</dc:identifier>
    <dc:title>${escapeXml(doc.title || 'Livre sans titre')}</dc:title>
    <dc:creator>${escapeXml(doc.author || 'Auteur')}</dc:creator>
    <dc:publisher>${escapeXml(doc.publisher || 'BookStudio')}</dc:publisher>
    <dc:language>${escapeXml(lang)}</dc:language>
    <meta property="dcterms:modified">${modifiedDate}</meta>
  </metadata>
  <manifest>
${manifestItems}
  </manifest>
  <spine>
${spineItems}
  </spine>
</package>`;

  const entries: ZipEntryInput[] = [
    { name: 'mimetype', data: encoder.encode('application/epub+zip') },
    { name: 'META-INF/container.xml', data: encoder.encode(containerXml) },
    { name: 'OEBPS/content.opf', data: encoder.encode(contentOpf) },
    { name: 'OEBPS/nav.xhtml', data: encoder.encode(navXhtml) },
    { name: 'OEBPS/styles.css', data: encoder.encode(cssContent) },
  ];

  for (const g of groups) {
    const blockIds = new Set(g.blocks.map((b) => b.id));
    const chapFootnotes = doc.footnotes.filter((fn) => blockIds.has(fn.blockId));
    const bodyHtml = g.blocks.map(blockToXhtml).filter(Boolean).join('\n    ');
    const fnHtml =
      chapFootnotes.length > 0
        ? `\n    <section class="footnotes">\n${chapFootnotes
            .map((fn) => `      <p><sup>${fn.number}</sup> ${escapeXml(fn.text)}</p>`)
            .join('\n')}\n    </section>`
        : '';

    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(lang)}">
<head>
  <meta charset="utf-8"/>
  <title>${escapeXml(g.title)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body>
  <section>
    ${bodyHtml || `<h1>${escapeXml(g.title)}</h1>`}${fnHtml}
  </section>
</body>
</html>`;
    entries.push({ name: `OEBPS/${g.fileName}`, data: encoder.encode(xhtml) });
  }

  return buildZipBytes(entries);
}

export async function exportDocumentToEpubBlob(doc: BookDocument): Promise<Blob> {
  const bytes = exportDocumentToEpubBytes(doc);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/epub+zip' });
}
