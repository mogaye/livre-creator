import PptxGenJS from 'pptxgenjs';
import type { BookDocument } from '../model/types';
import { getPlainTextFromRuns, paginateDocument } from '../layout/paginator';
import { getThemeById } from '../themes/themes';

export async function exportDocumentToPptxBlob(doc: BookDocument): Promise<Blob> {
  const pptx = new PptxGenJS();
  pptx.title = doc.title;
  pptx.author = doc.author;
  pptx.layout = 'LAYOUT_16x9';

  const theme = getThemeById(doc.themeId);
  const layout = paginateDocument(doc);

  if (doc.cover.enabled) {
    const slide = pptx.addSlide();
    slide.background = { color: doc.cover.bgColor.replace('#', '') };
    slide.addText(doc.cover.title || doc.title, {
      x: 0.9,
      y: 1.5,
      w: 8.2,
      h: 1.5,
      fontSize: 34,
      bold: true,
      color: doc.cover.textColor.replace('#', ''),
    });
    if (doc.cover.subtitle) {
      slide.addText(doc.cover.subtitle, {
        x: 0.9,
        y: 3.1,
        w: 8.2,
        h: 0.8,
        fontSize: 18,
        color: doc.cover.textColor.replace('#', ''),
      });
    }
    slide.addText(doc.cover.author || doc.author, {
      x: 0.9,
      y: 4.5,
      w: 8.2,
      h: 0.6,
      fontSize: 14,
      color: doc.cover.accentColor.replace('#', ''),
    });
  }

  for (const page of layout.pages) {
    const slide = pptx.addSlide();
    slide.background = { color: 'FFFFFF' };
    const toInX = (mm: number) => (mm / page.widthMm) * 10;
    const toInY = (mm: number) => (mm / page.heightMm) * 5.625;
    const toInW = (mm: number) => Math.max(0.4, (mm / page.widthMm) * 10);
    const toInH = (mm: number) => Math.max(0.25, (mm / page.heightMm) * 5.625);

    for (const slice of page.flowSlices) {
      const txt =
        slice.lines?.map((l) => l.text).join('\n') ||
        getPlainTextFromRuns(slice.block.runs);
      if (!txt.trim() && slice.block.type !== 'callout') continue;
      const isHeading = slice.block.type === 'heading';
      slide.addText(txt, {
        x: toInX(slice.xMm),
        y: toInY(slice.yMm),
        w: toInW(slice.widthMm),
        h: toInH(slice.heightMm),
        fontSize: isHeading ? 18 : 11,
        bold: isHeading,
        color: (isHeading ? theme.palette.primary : theme.palette.text).replace('#', ''),
      });
    }

    for (const el of page.elements.filter((e) => e.visible)) {
      if (el.type === 'text' && el.textData) {
        slide.addText(getPlainTextFromRuns(el.textData.runs), {
          x: toInX(el.xMm),
          y: toInY(el.yMm),
          w: toInW(el.widthMm),
          h: toInH(el.heightMm),
          fontSize: 12,
          color: '1E293B',
        });
      } else if (el.type === 'shape') {
        slide.addShape(pptx.ShapeType.rect, {
          x: toInX(el.xMm),
          y: toInY(el.yMm),
          w: toInW(el.widthMm),
          h: toInH(el.heightMm),
          fill: { color: (el.fillColor || theme.palette.mutedSurface).replace('#', '') },
          line: { color: (el.strokeColor || theme.palette.primary).replace('#', ''), pt: 1 },
        });
      } else if (el.type === 'image' && el.imageData?.src?.startsWith('data:image/')) {
        slide.addImage({
          data: el.imageData.src,
          x: toInX(el.xMm),
          y: toInY(el.yMm),
          w: toInW(el.widthMm),
          h: toInH(el.heightMm),
        });
      }
    }
  }

  const out = await pptx.write({ outputType: 'blob' });
  return out as Blob;
}
