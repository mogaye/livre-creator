import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun as DocxTextRun,
  UnderlineType,
  WidthType,
} from 'docx';
import type { BookDocument, TextAlign } from '../model/types';
import { getPlainTextFromRuns, paginateDocument } from '../layout/paginator';
import { buildAlphabeticalIndex, computeListMarkersMap } from '../editorial/editorialTools';
import { shouldRenderCalloutPrimaryBody } from '../editorial/editorialZones';
import { CALLOUT_PRESETS } from '../model/defaults';

function mapAlignment(align: TextAlign | undefined) {
  switch (align) {
    case 'center':
      return AlignmentType.CENTER;
    case 'right':
      return AlignmentType.RIGHT;
    case 'justify':
      return AlignmentType.JUSTIFIED;
    default:
      return AlignmentType.LEFT;
  }
}

function mapHeadingLevel(level: 1 | 2 | 3 | 4 | undefined) {
  switch (level) {
    case 1:
      return HeadingLevel.HEADING_1;
    case 2:
      return HeadingLevel.HEADING_2;
    case 3:
      return HeadingLevel.HEADING_3;
    default:
      return HeadingLevel.HEADING_4;
  }
}

export async function exportDocumentToDocxBlob(doc: BookDocument): Promise<Blob> {
  const children: (Paragraph | Table)[] = [];
  const listMarkers = computeListMarkersMap(doc.flow);
  const needsLayout = doc.flow.some((b) => b.type === 'toc' || b.type === 'index');
  const layout = needsLayout ? paginateDocument(doc) : null;
  const alphaIndex = layout && doc.flow.some((b) => b.type === 'index') ? buildAlphabeticalIndex(doc, layout) : [];

  for (const blk of doc.flow) {
    if (blk.type === 'page-break' || blk.type === 'section-break' || blk.type === 'column-break') {
      children.push(new Paragraph({ children: [new PageBreak()] }));
      continue;
    }

    if (blk.type === 'table' && blk.table) {
      const rows = blk.table.rows.map(
        (r) =>
          new TableRow({
            children: r.map(
              (c) =>
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [
                        new DocxTextRun({
                          text: getPlainTextFromRuns(c.runs),
                          bold: Boolean(c.bold),
                        }),
                      ],
                    }),
                  ],
                })
            ),
          })
      );
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows,
        })
      );
      continue;
    }

    if (blk.type === 'callout' && blk.callout) {
      const preset = CALLOUT_PRESETS[blk.callout.variant] ?? CALLOUT_PRESETS.retenir;
      const accentHex = (
        blk.callout.styleOverrides?.primaryColor ||
        blk.callout.color ||
        preset.defaultColor
      ).replace('#', '');
      const tintHex = (blk.callout.styleOverrides?.bgColor || preset.bgTint || 'EFF6FF').replace('#', '');
      const zones = blk.callout.zones ?? [];
      const showPrimaryBody = shouldRenderCalloutPrimaryBody(blk.callout.layoutVariant, zones);
      const bodyTxt = showPrimaryBody ? getPlainTextFromRuns(blk.runs) : '';
      const hasFooter = Boolean(blk.callout.referenceText || blk.callout.footerNote);
      const calloutBorder = {
        left: { style: BorderStyle.SINGLE, size: 18, space: 8, color: accentHex },
      };
      const calloutShading = { type: ShadingType.CLEAR, fill: tintHex, color: 'auto' };

      children.push(
        new Paragraph({
          spacing: { before: 160, after: zones.length > 0 || hasFooter ? 60 : 160 },
          border: calloutBorder,
          shading: calloutShading,
          children: [
            new DocxTextRun({
              text: blk.callout.title || preset.label,
              bold: true,
              color: accentHex,
            }),
            ...(bodyTxt.trim() ? [new DocxTextRun({ text: `\n${bodyTxt}` })] : []),
          ],
        })
      );
      zones.forEach((z, idx) => {
        const cleanLbl = (z.label || '').replace(/\s*:+\s*$/, '').trim();
        const isLast = idx === zones.length - 1 && !hasFooter;
        const prefix =
          blk.callout!.layoutVariant === 'checklist'
            ? '☐ '
            : blk.callout!.layoutVariant === 'qcm'
            ? `${String.fromCharCode(65 + idx)}. `
            : `${idx + 1}. `;
        children.push(
          new Paragraph({
            spacing: { after: isLast ? 160 : 50 },
            indent: { left: 260 },
            border: calloutBorder,
            shading: calloutShading,
            children: [
              new DocxTextRun({ text: prefix, bold: true, color: accentHex }),
              ...(cleanLbl
                ? [
                    new DocxTextRun({ text: `${cleanLbl} : `, bold: true, color: accentHex }),
                  ]
                : []),
              new DocxTextRun({ text: z.content || '' }),
            ],
          })
        );
      });
      if (hasFooter) {
        children.push(
          new Paragraph({
            spacing: { after: 160 },
            border: calloutBorder,
            shading: calloutShading,
            children: [
              new DocxTextRun({
                text: [blk.callout.referenceText, blk.callout.footerNote].filter(Boolean).join(' · '),
                italics: true,
                size: 18,
                color: '64748B',
              }),
            ],
          })
        );
      }
      continue;
    }

    if (blk.type === 'equation' && blk.equation) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new DocxTextRun({
              text: `${blk.equation.latex} ${blk.equation.numberLabel ? `(${blk.equation.numberLabel})` : ''}`,
              italics: true,
            }),
          ],
        })
      );
      continue;
    }

    if (blk.type === 'toc' && layout) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          children: [new DocxTextRun({ text: blk.tocConfig?.title || 'Sommaire', bold: true })],
        })
      );
      for (const entry of layout.tocEntries.filter((e) => e.level <= (blk.tocConfig?.maxLevel ?? 3))) {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new DocxTextRun({
                text: `${'  '.repeat(entry.level - 1)}${entry.title} — p. ${entry.displayPageNumber}`,
                bold: entry.level === 1,
              }),
            ],
          })
        );
      }
      continue;
    }

    if (blk.type === 'bibliography') {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          children: [new DocxTextRun({ text: 'Références bibliographiques', bold: true })],
        })
      );
      for (const b of doc.bibliography) {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new DocxTextRun({ text: `[${b.key}] `, bold: true }),
              new DocxTextRun({ text: `${b.author} (${b.year}). ` }),
              new DocxTextRun({ text: b.title, italics: true }),
            ],
          })
        );
      }
      continue;
    }

    if (blk.type === 'glossary') {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          children: [new DocxTextRun({ text: 'Glossaire', bold: true })],
        })
      );
      for (const g of doc.glossary) {
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new DocxTextRun({ text: `${g.term} : `, bold: true }),
              new DocxTextRun({ text: g.definition }),
            ],
          })
        );
      }
      continue;
    }

    if (blk.type === 'index') {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          children: [new DocxTextRun({ text: 'Index alphabétique', bold: true })],
        })
      );
      for (const item of alphaIndex) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new DocxTextRun({ text: `${item.term} ........ ${item.pages.join(', ')}` }),
            ],
          })
        );
      }
      continue;
    }

    if (blk.type === 'image-inline' && blk.image) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new DocxTextRun({
              text: `[Image : ${blk.image.caption || blk.image.alt || 'Illustration'}]`,
              italics: true,
              color: '475569',
            }),
          ],
        })
      );
      continue;
    }

    const style = doc.styles[blk.styleId] ?? doc.styles.body;
    const isBulletList = blk.type === 'list-item' && (blk.listType ?? 'bullet') === 'bullet';
    const isOrderedList = blk.type === 'list-item' && !isBulletList;
    const orderedPrefix = isOrderedList ? `${listMarkers[blk.id] || '1.'} ` : '';

    const runs = (blk.runs.length > 0 ? blk.runs : [{ text: '' }]).map(
      (r, idx) =>
        new DocxTextRun({
          text: idx === 0 && orderedPrefix ? `${orderedPrefix}${r.text}` : r.text,
          bold: r.bold ?? style.bold,
          italics: r.italic ?? style.italic,
          underline: r.underline ? { type: UnderlineType.SINGLE } : undefined,
          strike: r.strike,
          superScript: r.sup,
          subScript: r.sub,
          color: (r.color ?? style.color).replace('#', ''),
          size: Math.round((r.fontSizePt ?? style.fontSizePt) * 2),
        })
    );

    children.push(
      new Paragraph({
        heading: blk.type === 'heading' ? mapHeadingLevel(blk.level) : undefined,
        bullet: isBulletList ? { level: Math.max(0, (blk.level ?? 1) - 1) } : undefined,
        alignment: mapAlignment(blk.align ?? style.align),
        spacing: {
          before: Math.round((blk.spaceBeforeMm ?? style.spaceBeforeMm) * 20),
          after: Math.round((blk.spaceAfterMm ?? style.spaceAfterMm) * 20),
        },
        children: runs,
      })
    );
  }

  const firstSec = doc.sections[0];
  const docx = new Document({
    title: doc.title,
    creator: doc.author,
    description: doc.subtitle,
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new DocxTextRun({ text: `${doc.title} — ${doc.author}`, size: 16, color: '64748B' })],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new DocxTextRun({ text: firstSec?.footer.enabled ? 'Page ' : '', size: 16, color: '64748B' }),
                  new DocxTextRun({ children: [PageNumber.CURRENT], size: 16, color: '64748B' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return await Packer.toBlob(docx);
}
