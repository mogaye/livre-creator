import {
  AlignmentType,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun as DocxTextRun,
  WidthType,
} from 'docx';
import type { BookDocument, TextAlign } from '../model/types';
import { getPlainTextFromRuns } from '../layout/paginator';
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

  for (const blk of doc.flow) {
    if (blk.type === 'page-break' || blk.type === 'section-break') {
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
      const preset = CALLOUT_PRESETS[blk.callout.variant];
      children.push(
        new Paragraph({
          spacing: { before: 160, after: 160 },
          children: [
            new DocxTextRun({
              text: `[${blk.callout.title || preset.label}] `,
              bold: true,
              color: (blk.callout.color || preset.defaultColor).replace('#', ''),
            }),
            new DocxTextRun({ text: getPlainTextFromRuns(blk.runs) }),
          ],
        })
      );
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

    const style = doc.styles[blk.styleId] ?? doc.styles.body;
    const runs = (blk.runs.length > 0 ? blk.runs : [{ text: '' }]).map(
      (r) =>
        new DocxTextRun({
          text: r.text,
          bold: r.bold ?? style.bold,
          italics: r.italic ?? style.italic,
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
        bullet: blk.type === 'list-item' && blk.listType === 'bullet' ? { level: (blk.level ?? 1) - 1 } : undefined,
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
