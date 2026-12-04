import PptxGenJS from 'pptxgenjs';
import type { BookDocument } from '../model/types';
import { getPlainTextFromRuns, paginateDocument } from '../layout/paginator';
import { CALLOUT_PRESETS } from '../model/defaults';
import { computeListMarkersMap } from '../editorial/editorialTools';
import { getThemeById } from '../themes/themes';
import { renderIconSvgMarkup } from '../editorial/iconSvgExtractor';

export async function exportDocumentToPptxBlob(doc: BookDocument): Promise<Blob> {
  const pptx = new PptxGenJS();
  pptx.title = doc.title;
  pptx.author = doc.author;
  pptx.layout = 'LAYOUT_16x9';

  const theme = getThemeById(doc.themeId);
  const layout = paginateDocument(doc);
  const listMarkers = computeListMarkersMap(doc.flow);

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
      if (slice.block.type === 'callout' && slice.block.callout) {
        const preset = CALLOUT_PRESETS[slice.block.callout.variant] ?? CALLOUT_PRESETS.retenir;
        const bodyTxt = slice.lines?.map((l) => l.text).join('\n') || getPlainTextFromRuns(slice.block.runs);
        const zonesTxt = (slice.block.callout.zones ?? [])
          .map((z) => [z.label ? `${z.label} :` : '', z.content].filter(Boolean).join(' '))
          .filter(Boolean)
          .join('\n');
        const fullTxt = [slice.block.callout.title || preset.label, bodyTxt, zonesTxt].filter(Boolean).join('\n');
        slide.addText(fullTxt, {
          x: toInX(slice.xMm),
          y: toInY(slice.yMm),
          w: toInW(slice.widthMm),
          h: toInH(slice.heightMm),
          fontSize: 10.5,
          fill: { color: preset.bgTint.replace('#', '') },
          color: theme.palette.text.replace('#', ''),
        });
        continue;
      }

      if (slice.block.type === 'table' && slice.block.table) {
        const tableRows = slice.block.table.rows.map((r) =>
          r.map((c) => ({ text: getPlainTextFromRuns(c.runs) }))
        );
        if (tableRows.length > 0) {
          slide.addTable(tableRows, {
            x: toInX(slice.xMm),
            y: toInY(slice.yMm),
            w: toInW(slice.widthMm),
            fontSize: 9,
          });
        }
        continue;
      }

      if (slice.block.type === 'bibliography') {
        const lines = doc.bibliography.map((b) => `[${b.key}] ${b.author} (${b.year}) — ${b.title}`);
        slide.addText(['Références bibliographiques', ...lines].join('\n'), {
          x: toInX(slice.xMm),
          y: toInY(slice.yMm),
          w: toInW(slice.widthMm),
          h: toInH(slice.heightMm),
          fontSize: 10,
          color: theme.palette.text.replace('#', ''),
        });
        continue;
      }

      if (slice.block.type === 'glossary') {
        const lines = doc.glossary.map((g) => `${g.term} : ${g.definition}`);
        slide.addText(['Glossaire', ...lines].join('\n'), {
          x: toInX(slice.xMm),
          y: toInY(slice.yMm),
          w: toInW(slice.widthMm),
          h: toInH(slice.heightMm),
          fontSize: 10,
          color: theme.palette.text.replace('#', ''),
        });
        continue;
      }

      let txt = slice.lines?.map((l) => l.text).join('\n') || getPlainTextFromRuns(slice.block.runs);
      if (slice.block.type === 'list-item' && slice.isFirstSlice && txt.trim()) {
        txt = `${listMarkers[slice.block.id] || '•'} ${txt}`;
      }
      if (!txt.trim()) continue;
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
          fontSize: el.textData.runs[0]?.fontSizePt ?? 12,
          color: (el.textData.runs[0]?.color || '#1E293B').replace('#', ''),
        });
      } else if (el.type === 'shape') {
        slide.addShape(pptx.ShapeType.rect, {
          x: toInX(el.xMm),
          y: toInY(el.yMm),
          w: toInW(el.widthMm),
          h: toInH(el.heightMm),
          fill: { color: (el.fillColor && el.fillColor !== 'transparent' ? el.fillColor : theme.palette.mutedSurface).replace('#', '') },
          line: { color: (el.strokeColor && el.strokeColor !== 'transparent' ? el.strokeColor : theme.palette.primary).replace('#', ''), pt: 1 },
        });
      } else if (el.type === 'image' && el.imageData?.src?.startsWith('data:image/')) {
        slide.addImage({
          data: el.imageData.src,
          x: toInX(el.xMm),
          y: toInY(el.yMm),
          w: toInW(el.widthMm),
          h: toInH(el.heightMm),
        });
      } else if (el.type === 'callout' && el.calloutData) {
        const preset = CALLOUT_PRESETS[el.calloutData.variant] ?? CALLOUT_PRESETS.retenir;
        const bodyTxt = getPlainTextFromRuns(el.calloutData.runs);
        const zonesTxt = (el.calloutData.zones ?? [])
          .map((z) => [z.label ? `${z.label} :` : '', z.content].filter(Boolean).join(' '))
          .filter(Boolean)
          .join('\n');
        const fullTxt = [el.calloutData.title || preset.label, bodyTxt, zonesTxt].filter(Boolean).join('\n');
        slide.addText(fullTxt, {
          x: toInX(el.xMm),
          y: toInY(el.yMm),
          w: toInW(el.widthMm),
          h: toInH(el.heightMm),
          fontSize: el.calloutData.fontSizePt ?? 10,
          fill: { color: preset.bgTint.replace('#', '') },
          color: '1E293B',
        });
      } else if (el.type === 'table' && el.tableData) {
        const tableRows = el.tableData.rows.map((r) => r.map((c) => ({ text: getPlainTextFromRuns(c.runs) })));
        if (tableRows.length > 0) {
          slide.addTable(tableRows, {
            x: toInX(el.xMm),
            y: toInY(el.yMm),
            w: toInW(el.widthMm),
            fontSize: 9,
          });
        }
      } else if (el.type === 'chart' && el.chartData) {
        const summary = el.chartData.series
          .map((s) => `${s.name}: ${s.values.join(', ')}`)
          .join('\n');
        slide.addText(`${el.chartData.title}\n${el.chartData.labels.join(' | ')}\n${summary}`, {
          x: toInX(el.xMm),
          y: toInY(el.yMm),
          w: toInW(el.widthMm),
          h: toInH(el.heightMm),
          fontSize: 10,
          fill: { color: 'F8FAFC' },
          color: '1E293B',
        });
      } else if (el.type === 'equation' && el.equationData) {
        slide.addText(el.equationData.latex, {
          x: toInX(el.xMm),
          y: toInY(el.yMm),
          w: toInW(el.widthMm),
          h: toInH(el.heightMm),
          fontSize: el.equationData.fontSizePt ?? 12,
          color: (el.equationData.color || '#0F172A').replace('#', ''),
        });
      } else if (el.type === 'barcode' && el.barcodeData) {
        slide.addText(
          `ISBN ${el.barcodeData.isbn}${el.barcodeData.price ? ` · ${el.barcodeData.price}` : ''}`,
          {
            x: toInX(el.xMm),
            y: toInY(el.yMm),
            w: toInW(el.widthMm),
            h: toInH(el.heightMm),
            fontSize: 10,
            fill: { color: 'FFFFFF' },
            color: '0F172A',
          }
        );
      } else if (el.type === 'icon' && el.iconData) {
        const iconColor = el.iconData.color || '#2E6F40';
        const svgMarkup = renderIconSvgMarkup(
          el.iconData.name,
          iconColor,
          el.iconData.strokeWidth ?? 2
        );
        let pngDataUrl: string | null = null;
        if (
          typeof document !== 'undefined' &&
          typeof Image !== 'undefined' &&
          !(typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
        ) {
          try {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (ctx) {
              canvas.width = 192;
              canvas.height = 192;
              const bytes = new TextEncoder().encode(svgMarkup);
              let bin = '';
              for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
              const svgUrl = `data:image/svg+xml;base64,${btoa(bin)}`;
              pngDataUrl = await new Promise<string | null>((resolve) => {
                const img = new Image();
                const timer = setTimeout(() => resolve(null), 300);
                img.onload = () => {
                  clearTimeout(timer);
                  ctx.drawImage(img, 0, 0, 192, 192);
                  resolve(canvas.toDataURL('image/png'));
                };
                img.onerror = () => {
                  clearTimeout(timer);
                  resolve(null);
                };
                img.src = svgUrl;
              });
            }
          } catch {
            pngDataUrl = null;
          }
        }
        if (pngDataUrl) {
          slide.addImage({
            data: pngDataUrl,
            x: toInX(el.xMm),
            y: toInY(el.yMm),
            w: toInW(el.widthMm),
            h: toInH(el.heightMm),
          });
        } else {
          slide.addShape(pptx.ShapeType.ellipse, {
            x: toInX(el.xMm),
            y: toInY(el.yMm),
            w: toInW(el.widthMm),
            h: toInH(el.heightMm),
            fill: { color: (el.fillColor && el.fillColor !== 'transparent' ? el.fillColor : 'FFFFFF').replace('#', '') },
            line: { color: iconColor.replace('#', ''), pt: el.iconData.strokeWidth ?? 2 },
          });
        }
      }
    }
  }

  const out = await pptx.write({ outputType: 'blob' });
  return out as Blob;
}
