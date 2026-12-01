import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFString,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import type { BookDocument, CanvasElement, FlowBlock } from '../model/types';
import { getPlainTextFromRuns, paginateDocument, wrapTextToLines } from '../layout/paginator';
import { calculateSpineWidthMm, mmToPt, ptToMm } from '../layout/units';
import { CALLOUT_PRESETS } from '../model/defaults';
import { resolveHeaderFooterText } from '../editorial/editorialTools';
import { getThemeById } from '../themes/themes';

export type PdfExportPreset = 'standard' | 'print' | 'web' | 'compressed';

export interface PdfExportOptions {
  preset: PdfExportPreset;
  includeCover: boolean;
  includeCropMarks: boolean;
  includeBleed: boolean;
  includeClickableToc: boolean;
  pageRange?: { from: number; to: number };
}

function hexToRgb(hex: string | undefined, fallback = '#1E293B') {
  const raw = (hex || fallback).replace('#', '').trim();
  const norm =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(norm, 16);
  if (Number.isNaN(num)) return rgb(0.12, 0.16, 0.23);
  return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255);
}

/**
 * Normalise les caractères hors encodage WinAnsi pour éviter toute erreur pdf-lib.
 */
export function toWinAnsiSafe(text: string): string {
  return text
    .replace(/\u00A0|\u202F/g, ' ')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/↔/g, '<->')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/×/g, 'x')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/•/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF€ŒœŠšŽžŸƒˆ˜–—‘’‚“”„†‡•…‰‹›™]/g, '?');
}

function drawCropMarks(page: PDFPage, trimW: number, trimH: number, bleedPt: number) {
  if (bleedPt <= 0) return;
  const markLen = mmToPt(4);
  const offset = mmToPt(1.5);
  const color = rgb(0.15, 0.15, 0.15);
  const left = bleedPt;
  const right = bleedPt + trimW;
  const bottom = bleedPt;
  const top = bleedPt + trimH;

  const corners: [number, number, number, number][] = [
    [left - offset - markLen, bottom, left - offset, bottom],
    [left, bottom - offset - markLen, left, bottom - offset],
    [right + offset, bottom, right + offset + markLen, bottom],
    [right, bottom - offset - markLen, right, bottom - offset],
    [left - offset - markLen, top, left - offset, top],
    [left, top + offset, left, top + offset + markLen],
    [right + offset, top, right + offset + markLen, top],
    [right, top + offset, right, top + offset + markLen],
  ];

  for (const [x1, y1, x2, y2] of corners) {
    page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.4, color });
  }
}

async function tryEmbedImage(pdfDoc: PDFDocument, src: string) {
  if (!src) return null;
  try {
    if (src.startsWith('data:image/png')) {
      const base64 = src.split(',')[1];
      return await pdfDoc.embedPng(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
    }
    if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg')) {
      const base64 = src.split(',')[1];
      return await pdfDoc.embedJpg(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
    }
    // Conversion canvas pour SVG/WebP lorsque disponible dans le navigateur
    if (typeof document !== 'undefined') {
      const pngBytes = await rasterizeImageToPngBytes(src);
      if (pngBytes) {
        return await pdfDoc.embedPng(pngBytes);
      }
    }
  } catch {
    return null;
  }
  return null;
}

function rasterizeImageToPngBytes(src: string): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(200, img.naturalWidth || 600);
        canvas.height = Math.max(150, img.naturalHeight || 400);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png');
        const base64 = dataUrl.split(',')[1];
        resolve(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function pickFont(
  family: string | undefined,
  bold: boolean,
  italic: boolean,
  fonts: {
    sans: PDFFont;
    sansBold: PDFFont;
    sansItalic: PDFFont;
    serif: PDFFont;
    serifBold: PDFFont;
    serifItalic: PDFFont;
    mono: PDFFont;
  }
): PDFFont {
  const lower = (family || '').toLowerCase();
  if (lower.includes('courier') || lower.includes('mono')) return fonts.mono;
  const isSerif =
    lower.includes('garamond') ||
    lower.includes('georgia') ||
    lower.includes('baskerville') ||
    lower.includes('times') ||
    lower.includes('merriweather') ||
    lower.includes('playfair') ||
    lower.includes('palatino');
  if (isSerif) {
    if (bold) return fonts.serifBold;
    if (italic) return fonts.serifItalic;
    return fonts.serif;
  }
  if (bold) return fonts.sansBold;
  if (italic) return fonts.sansItalic;
  return fonts.sans;
}

export async function exportDocumentToPdfBytes(
  doc: BookDocument,
  options: PdfExportOptions = {
    preset: 'standard',
    includeCover: true,
    includeCropMarks: false,
    includeBleed: false,
    includeClickableToc: true,
  }
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(toWinAnsiSafe(doc.title));
  pdfDoc.setAuthor(toWinAnsiSafe(doc.author));
  pdfDoc.setCreator('BookStudio Editorial Engine');
  pdfDoc.setSubject(toWinAnsiSafe(doc.subtitle || doc.category));

  const fonts = {
    sans: await pdfDoc.embedFont(StandardFonts.Helvetica),
    sansBold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    sansItalic: await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
    serif: await pdfDoc.embedFont(StandardFonts.TimesRoman),
    serifBold: await pdfDoc.embedFont(StandardFonts.TimesRomanBold),
    serifItalic: await pdfDoc.embedFont(StandardFonts.TimesRomanItalic),
    mono: await pdfDoc.embedFont(StandardFonts.Courier),
  };

  const layout = paginateDocument(doc);
  const theme = getThemeById(doc.themeId);

  const fromIdx = options.pageRange ? Math.max(0, options.pageRange.from - 1) : 0;
  const toIdx = options.pageRange ? Math.min(layout.pages.length - 1, options.pageRange.to - 1) : layout.pages.length - 1;
  const selectedPages = layout.pages.slice(fromIdx, toIdx + 1);

  const pageOffset = options.includeCover && doc.cover.enabled ? 1 : 0;

  // 1. Page de couverture (1re de couverture) si activée
  if (options.includeCover && doc.cover.enabled) {
    const refPage = layout.pages[0];
    const wMm = refPage?.widthMm ?? 210;
    const hMm = refPage?.heightMm ?? 297;
    const wPt = mmToPt(wMm);
    const hPt = mmToPt(hMm);
    const coverPage = pdfDoc.addPage([wPt, hPt]);

    coverPage.drawRectangle({
      x: 0,
      y: 0,
      width: wPt,
      height: hPt,
      color: hexToRgb(doc.cover.bgColor, theme.palette.primary),
    });

    // Bandeau d'accentuation
    coverPage.drawRectangle({
      x: 0,
      y: hPt - mmToPt(28),
      width: wPt,
      height: mmToPt(6),
      color: hexToRgb(doc.cover.accentColor, theme.palette.accent),
    });

    if (doc.cover.coverImageSrc) {
      const img = await tryEmbedImage(pdfDoc, doc.cover.coverImageSrc);
      if (img) {
        coverPage.drawImage(img, {
          x: mmToPt(24),
          y: mmToPt(65),
          width: wPt - mmToPt(48),
          height: mmToPt(95),
          opacity: 0.9,
        });
      }
    }

    const titleLines = wrapTextToLines(doc.cover.title || doc.title, wMm - 40, 30, true);
    let ty = hPt - mmToPt(64);
    for (const line of titleLines) {
      coverPage.drawText(toWinAnsiSafe(line.text), {
        x: mmToPt(20),
        y: ty,
        size: 30,
        font: fonts.serifBold,
        color: hexToRgb(doc.cover.textColor, '#FFFFFF'),
      });
      ty -= 36;
    }

    if (doc.cover.subtitle) {
      const subLines = wrapTextToLines(doc.cover.subtitle, wMm - 40, 15, false);
      ty -= 6;
      for (const line of subLines) {
        coverPage.drawText(toWinAnsiSafe(line.text), {
          x: mmToPt(20),
          y: ty,
          size: 15,
          font: fonts.sans,
          color: hexToRgb(doc.cover.textColor, '#FFFFFF'),
          opacity: 0.9,
        });
        ty -= 20;
      }
    }

    coverPage.drawText(toWinAnsiSafe(doc.cover.author || doc.author), {
      x: mmToPt(20),
      y: mmToPt(32),
      size: 16,
      font: fonts.sansBold,
      color: hexToRgb(doc.cover.textColor, '#FFFFFF'),
    });

    const spineMm = calculateSpineWidthMm(layout.pages.length, doc.cover.paperWeightGsm, doc.cover.coverType);
    coverPage.drawText(toWinAnsiSafe(`${doc.cover.publisher}  |  Dos estimé : ${spineMm} mm`), {
      x: mmToPt(20),
      y: mmToPt(18),
      size: 9.5,
      font: fonts.sans,
      color: hexToRgb(doc.cover.textColor, '#FFFFFF'),
      opacity: 0.78,
    });
  }

  // Pré-création des PDFPages pour permettre les liens cliquables de sommaire
  const pdfPages: PDFPage[] = [];
  for (const page of selectedPages) {
    const bleedMm = options.includeBleed ? page.bleedMm : 0;
    const trimW = mmToPt(page.widthMm);
    const trimH = mmToPt(page.heightMm);
    const bleedPt = mmToPt(bleedMm);
    const pdfPage = pdfDoc.addPage([trimW + bleedPt * 2, trimH + bleedPt * 2]);
    pdfPages.push(pdfPage);
  }

  // 2. Rendu de chaque page
  for (let p = 0; p < selectedPages.length; p++) {
    const page = selectedPages[p];
    const pdfPage = pdfPages[p];
    const section = doc.sections.find((s) => s.id === page.sectionId) ?? doc.sections[0];
    const bleedMm = options.includeBleed ? page.bleedMm : 0;
    const bleedPt = mmToPt(bleedMm);
    const trimW = mmToPt(page.widthMm);
    const trimH = mmToPt(page.heightMm);

    const toPdfX = (xMm: number) => bleedPt + mmToPt(xMm);
    const toPdfYTop = (yMm: number) => bleedPt + trimH - mmToPt(yMm);

    // Fond de page
    pdfPage.drawRectangle({
      x: 0,
      y: 0,
      width: trimW + bleedPt * 2,
      height: trimH + bleedPt * 2,
      color: hexToRgb(page.meta?.customBackground || section.backgroundColor, '#FFFFFF'),
    });

    if (options.includeCropMarks && bleedPt > 0) {
      drawCropMarks(pdfPage, trimW, trimH, bleedPt);
    }

    // En-tête et pied de page
    const hfVars = {
      page: page.displayNumber || String(page.pageNumber),
      totalPages: layout.pages.length,
      bookTitle: doc.title,
      chapterTitle: page.activeChapterTitle,
      author: doc.author,
    };

    if (page.showHeader) {
      const slot = page.isEven && section.differentEvenOdd && section.evenHeader ? section.evenHeader : section.header;
      const yHeader = toPdfYTop(page.topMarginMm + 4);
      const colLeft = toPdfX(page.leftMarginMm);
      const colRight = toPdfX(page.widthMm - page.rightMarginMm);
      const colColor = hexToRgb(slot.color, '#64748B');
      if (slot.leftText) {
        pdfPage.drawText(toWinAnsiSafe(resolveHeaderFooterText(slot.leftText, hfVars)), {
          x: colLeft,
          y: yHeader,
          size: slot.fontSizePt,
          font: fonts.sans,
          color: colColor,
        });
      }
      if (slot.rightText) {
        const rightTxt = toWinAnsiSafe(resolveHeaderFooterText(slot.rightText, hfVars));
        const tw = fonts.sans.widthOfTextAtSize(rightTxt, slot.fontSizePt);
        pdfPage.drawText(rightTxt, {
          x: colRight - tw,
          y: yHeader,
          size: slot.fontSizePt,
          font: fonts.sans,
          color: colColor,
        });
      }
      if (slot.showRule) {
        pdfPage.drawLine({
          start: { x: colLeft, y: yHeader - 4 },
          end: { x: colRight, y: yHeader - 4 },
          thickness: 0.5,
          color: hexToRgb(theme.palette.border, '#CBD5E1'),
        });
      }
    }

    if (page.showFooter) {
      const slot = page.isEven && section.differentEvenOdd && section.evenFooter ? section.evenFooter : section.footer;
      const yFooter = bleedPt + mmToPt(page.bottomMarginMm - 6);
      const colLeft = toPdfX(page.leftMarginMm);
      const colRight = toPdfX(page.widthMm - page.rightMarginMm);
      const colColor = hexToRgb(slot.color, '#64748B');
      if (slot.showRule) {
        pdfPage.drawLine({
          start: { x: colLeft, y: yFooter + 11 },
          end: { x: colRight, y: yFooter + 11 },
          thickness: 0.5,
          color: hexToRgb(theme.palette.border, '#CBD5E1'),
        });
      }
      if (slot.leftText) {
        pdfPage.drawText(toWinAnsiSafe(resolveHeaderFooterText(slot.leftText, hfVars)), {
          x: colLeft,
          y: yFooter,
          size: slot.fontSizePt,
          font: fonts.sans,
          color: colColor,
        });
      }
      if (slot.centerText) {
        const cTxt = toWinAnsiSafe(resolveHeaderFooterText(slot.centerText, hfVars));
        const cw = fonts.sans.widthOfTextAtSize(cTxt, slot.fontSizePt);
        pdfPage.drawText(cTxt, {
          x: (colLeft + colRight) / 2 - cw / 2,
          y: yFooter,
          size: slot.fontSizePt,
          font: fonts.sans,
          color: colColor,
        });
      }
      if (slot.rightText) {
        const rTxt = toWinAnsiSafe(resolveHeaderFooterText(slot.rightText, hfVars));
        const rw = fonts.sans.widthOfTextAtSize(rTxt, slot.fontSizePt);
        pdfPage.drawText(rTxt, {
          x: colRight - rw,
          y: yFooter,
          size: slot.fontSizePt,
          font: fonts.sans,
          color: colColor,
        });
      }
    }

    // Calques arrière-plan (behind)
    for (const el of page.elements.filter((e) => e.visible && e.wrapMode === 'behind')) {
      await drawCanvasElementToPdf(pdfDoc, pdfPage, el, toPdfX, toPdfYTop, fonts);
    }

    // Flux paginé (Word)
    for (const slice of page.flowSlices) {
      const blk: FlowBlock = slice.block;
      const style = doc.styles[blk.styleId] ?? doc.styles.body;
      const fontSizePt = blk.runs[0]?.fontSizePt ?? style.fontSizePt ?? 11;
      const lineHeightMm = Math.max(3.5, ptToMm(fontSizePt) * (blk.lineHeight ?? style.lineHeight ?? 1.45));

      if (blk.type === 'callout' && blk.callout) {
        const preset = CALLOUT_PRESETS[blk.callout.variant];
        const accentHex = blk.callout.color || preset.defaultColor;
        const boxX = toPdfX(slice.xMm);
        const boxW = mmToPt(slice.widthMm);
        const boxH = mmToPt(slice.heightMm);
        const boxBottom = toPdfYTop(slice.yMm + slice.heightMm);

        pdfPage.drawRectangle({
          x: boxX,
          y: boxBottom,
          width: boxW,
          height: boxH,
          color: hexToRgb(preset.bgTint, '#EFF6FF'),
          borderColor: hexToRgb(accentHex),
          borderWidth: 1,
        });
        pdfPage.drawRectangle({
          x: boxX,
          y: boxBottom,
          width: 4,
          height: boxH,
          color: hexToRgb(accentHex),
        });
        pdfPage.drawText(toWinAnsiSafe(blk.callout.title || preset.label), {
          x: boxX + 10,
          y: toPdfYTop(slice.yMm + 5.5),
          size: 10.5,
          font: fonts.sansBold,
          color: hexToRgb(accentHex),
        });
        const bodyLines = slice.lines ?? [];
        bodyLines.forEach((ln, idx) => {
          pdfPage.drawText(toWinAnsiSafe(ln.text), {
            x: boxX + 10,
            y: toPdfYTop(slice.yMm + 11 + idx * lineHeightMm),
            size: Math.max(9.5, fontSizePt - 0.5),
            font: fonts.sans,
            color: hexToRgb(theme.palette.text),
          });
        });
        continue;
      }

      if (blk.type === 'table' && blk.table) {
        await drawTableToPdf(pdfPage, blk.table, slice.xMm, slice.yMm, slice.widthMm, toPdfX, toPdfYTop, fonts);
        continue;
      }

      if (blk.type === 'toc') {
        const title = blk.tocConfig?.title || 'Sommaire';
        pdfPage.drawText(toWinAnsiSafe(title), {
          x: toPdfX(slice.xMm),
          y: toPdfYTop(slice.yMm + 6),
          size: 16,
          font: fonts.serifBold,
          color: hexToRgb(theme.palette.primary),
        });
        const entries = layout.tocEntries.filter((e) => e.level <= (blk.tocConfig?.maxLevel ?? 3));
        entries.forEach((entry, idx) => {
          const rowY = slice.yMm + 14 + idx * 6.5;
          const indent = (entry.level - 1) * 5;
          const pdfY = toPdfYTop(rowY);
          const safeTitle = toWinAnsiSafe(entry.title);
          pdfPage.drawText(safeTitle, {
            x: toPdfX(slice.xMm + indent),
            y: pdfY,
            size: entry.level === 1 ? 10.5 : 9.5,
            font: entry.level === 1 ? fonts.sansBold : fonts.sans,
            color: hexToRgb(theme.palette.text),
          });
          if (blk.tocConfig?.showPageNumbers ?? true) {
            const pStr = toWinAnsiSafe(entry.displayPageNumber);
            const pw = fonts.sansBold.widthOfTextAtSize(pStr, 10);
            pdfPage.drawText(pStr, {
              x: toPdfX(slice.xMm + slice.widthMm) - pw,
              y: pdfY,
              size: 10,
              font: fonts.sansBold,
              color: hexToRgb(theme.palette.primary),
            });
          }
          // Lien cliquable PDF vers la page cible
          const targetPdfPageIndex = entry.pageIndex - fromIdx;
          if (options.includeClickableToc && targetPdfPageIndex >= 0 && targetPdfPageIndex < pdfPages.length) {
            const targetRef = pdfPages[targetPdfPageIndex].ref;
            const linkAnnot = pdfDoc.context.obj({
              Type: 'Annot',
              Subtype: 'Link',
              Rect: [
                toPdfX(slice.xMm),
                pdfY - 3,
                toPdfX(slice.xMm + slice.widthMm),
                pdfY + 11,
              ],
              Border: [0, 0, 0],
              Dest: [targetRef, PDFName.of('Fit')],
            });
            const annots = pdfPage.node.lookupMaybe(PDFName.of('Annots'), PDFArray) ?? pdfDoc.context.obj([]);
            annots.push(pdfDoc.context.register(linkAnnot));
            pdfPage.node.set(PDFName.of('Annots'), annots);
          }
        });
        continue;
      }

      if (blk.type === 'equation' && blk.equation) {
        const boxX = toPdfX(slice.xMm);
        const boxW = mmToPt(slice.widthMm);
        const boxH = mmToPt(slice.heightMm);
        pdfPage.drawRectangle({
          x: boxX,
          y: toPdfYTop(slice.yMm + slice.heightMm),
          width: boxW,
          height: boxH,
          color: rgb(0.97, 0.98, 1),
          borderColor: hexToRgb(theme.palette.border),
          borderWidth: 0.6,
        });
        pdfPage.drawText(toWinAnsiSafe(blk.equation.latex), {
          x: boxX + 12,
          y: toPdfYTop(slice.yMm + slice.heightMm / 2 + 1.5),
          size: 11,
          font: fonts.mono,
          color: hexToRgb(theme.palette.primary),
        });
        if (blk.equation.numberLabel) {
          pdfPage.drawText(toWinAnsiSafe(`(${blk.equation.numberLabel})`), {
            x: boxX + boxW - 56,
            y: toPdfYTop(slice.yMm + slice.heightMm / 2 + 1.5),
            size: 9.5,
            font: fonts.sans,
            color: hexToRgb(theme.palette.mutedText),
          });
        }
        continue;
      }

      if (blk.type === 'image-inline' && blk.image?.src) {
        const img = await tryEmbedImage(pdfDoc, blk.image.src);
        if (img) {
          const wMm = slice.widthMm * ((blk.image.widthPct || 70) / 100);
          const hMm = slice.heightMm - (blk.image.caption ? 7 : 0);
          const xStart = slice.xMm + (slice.widthMm - wMm) / 2;
          pdfPage.drawImage(img, {
            x: toPdfX(xStart),
            y: toPdfYTop(slice.yMm + hMm),
            width: mmToPt(wMm),
            height: mmToPt(hMm),
          });
          if (blk.image.caption) {
            pdfPage.drawText(toWinAnsiSafe(blk.image.caption), {
              x: toPdfX(xStart),
              y: toPdfYTop(slice.yMm + hMm + 5),
              size: 9,
              font: fonts.serifItalic,
              color: hexToRgb(theme.palette.mutedText),
            });
          }
        }
        continue;
      }

      // Paragraphes, titres, listes
      const bold = Boolean(style.bold || blk.runs[0]?.bold || blk.type === 'heading');
      const italic = Boolean(style.italic || blk.runs[0]?.italic);
      const font = pickFont(blk.runs[0]?.fontFamily || style.fontFamily, bold, italic, fonts);
      const textColor = hexToRgb(blk.runs[0]?.color || style.color, '#1E293B');
      const align = blk.align ?? style.align ?? 'left';
      const lines = slice.lines ?? [{ text: getPlainTextFromRuns(blk.runs), charStart: 0, charEnd: 0 }];
      const indentLeft = (blk.leftIndentMm ?? 0) + (blk.type === 'list-item' ? 6 : 0);

      lines.forEach((ln, idx) => {
        const lineText = toWinAnsiSafe(ln.text);
        if (!lineText) return;
        const lineYMm = slice.yMm + ptToMm(fontSizePt) + idx * lineHeightMm;
        const firstIndent = idx === 0 && slice.isFirstSlice ? (blk.firstLineIndentMm ?? style.firstLineIndentMm ?? 0) : 0;
        let xPt = toPdfX(slice.xMm + indentLeft + firstIndent);
        const tw = font.widthOfTextAtSize(lineText, fontSizePt);
        const maxW = mmToPt(slice.widthMm - indentLeft);
        if (align === 'center') {
          xPt = toPdfX(slice.xMm + indentLeft) + Math.max(0, (maxW - tw) / 2);
        } else if (align === 'right') {
          xPt = toPdfX(slice.xMm + indentLeft) + Math.max(0, maxW - tw);
        }

        if (idx === 0 && slice.isFirstSlice && blk.type === 'list-item') {
          pdfPage.drawText('-', {
            x: toPdfX(slice.xMm + 1.5),
            y: toPdfYTop(lineYMm),
            size: fontSizePt,
            font: fonts.sansBold,
            color: textColor,
          });
        }

        pdfPage.drawText(lineText, {
          x: xPt,
          y: toPdfYTop(lineYMm),
          size: fontSizePt,
          font,
          color: textColor,
        });
      });
    }

    // Calques devant / libres (hors behind)
    for (const el of page.elements.filter((e) => e.visible && e.wrapMode !== 'behind')) {
      await drawCanvasElementToPdf(pdfDoc, pdfPage, el, toPdfX, toPdfYTop, fonts);
    }

    // Métadonnées page PDF (optionnel label)
    void PDFNumber;
    void PDFString;
    void pageOffset;
  }

  return await pdfDoc.save({
    useObjectStreams: options.preset === 'compressed' || options.preset === 'web',
  });
}

async function drawTableToPdf(
  pdfPage: PDFPage,
  table: NonNullable<FlowBlock['table']>,
  xMm: number,
  yMm: number,
  widthMm: number,
  toPdfX: (x: number) => number,
  toPdfYTop: (y: number) => number,
  fonts: { sans: PDFFont; sansBold: PDFFont }
) {
  const rowCount = table.rows.length;
  const colCount = Math.max(1, table.rows[0]?.length ?? 1);
  const colW = widthMm / colCount;
  let curY = yMm;

  for (let r = 0; r < rowCount; r++) {
    const row = table.rows[r];
    const rowH = 8.5;
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      const cx = toPdfX(xMm + c * colW);
      const cy = toPdfYTop(curY + rowH);
      const cw = mmToPt(colW);
      const ch = mmToPt(rowH);
      const isHeader = r < table.headerRows;

      pdfPage.drawRectangle({
        x: cx,
        y: cy,
        width: cw,
        height: ch,
        color: isHeader ? rgb(0.92, 0.94, 0.98) : cell.bgColor ? hexToRgb(cell.bgColor) : rgb(1, 1, 1),
        borderColor: hexToRgb(table.borderColor, '#CBD5E1'),
        borderWidth: 0.6,
      });

      const text = toWinAnsiSafe(getPlainTextFromRuns(cell.runs));
      if (text) {
        pdfPage.drawText(text.slice(0, 48), {
          x: cx + 4,
          y: cy + ch / 2 - 3,
          size: 9,
          font: isHeader || cell.bold ? fonts.sansBold : fonts.sans,
          color: rgb(0.1, 0.14, 0.2),
        });
      }
    }
    curY += rowH;
  }
}

async function drawCanvasElementToPdf(
  pdfDoc: PDFDocument,
  pdfPage: PDFPage,
  el: CanvasElement,
  toPdfX: (x: number) => number,
  toPdfYTop: (y: number) => number,
  fonts: {
    sans: PDFFont;
    sansBold: PDFFont;
    sansItalic: PDFFont;
    serif: PDFFont;
    serifBold: PDFFont;
    serifItalic: PDFFont;
    mono: PDFFont;
  }
) {
  const x = toPdfX(el.xMm);
  const y = toPdfYTop(el.yMm + el.heightMm);
  const w = mmToPt(el.widthMm);
  const h = mmToPt(el.heightMm);
  const opacity = el.opacity ?? 1;

  if (el.type === 'image' && el.imageData?.src) {
    const img = await tryEmbedImage(pdfDoc, el.imageData.src);
    if (img) {
      pdfPage.drawImage(img, { x, y, width: w, height: h, opacity });
    } else {
      pdfPage.drawRectangle({
        x,
        y,
        width: w,
        height: h,
        borderColor: rgb(0.6, 0.6, 0.7),
        borderWidth: 0.8,
        color: rgb(0.95, 0.96, 0.98),
      });
    }
    if (el.imageData.caption) {
      pdfPage.drawText(toWinAnsiSafe(el.imageData.caption), {
        x,
        y: y - 11,
        size: 8.5,
        font: fonts.serifItalic,
        color: rgb(0.35, 0.4, 0.48),
      });
    }
    return;
  }

  if (el.type === 'shape' && el.shapeData) {
    const fill = el.fillColor && el.fillColor !== 'transparent' ? hexToRgb(el.fillColor) : undefined;
    const stroke = el.strokeColor && el.strokeColor !== 'transparent' ? hexToRgb(el.strokeColor) : undefined;
    const bw = el.strokeWidthPt ?? 1;
    if (el.shapeData.shapeKind === 'circle' || el.shapeData.shapeKind === 'ellipse') {
      pdfPage.drawEllipse({
        x: x + w / 2,
        y: y + h / 2,
        xScale: w / 2,
        yScale: h / 2,
        color: fill,
        borderColor: stroke,
        borderWidth: bw,
        opacity,
      });
    } else {
      pdfPage.drawRectangle({
        x,
        y,
        width: w,
        height: h,
        color: fill,
        borderColor: stroke,
        borderWidth: bw,
        opacity,
      });
    }
    if (el.shapeData.labelRuns?.length) {
      const label = toWinAnsiSafe(getPlainTextFromRuns(el.shapeData.labelRuns));
      if (label) {
        pdfPage.drawText(label, {
          x: x + 8,
          y: y + h / 2 - 4,
          size: 10.5,
          font: fonts.sansBold,
          color: rgb(0.1, 0.14, 0.2),
        });
      }
    }
    return;
  }

  if (el.type === 'text' && el.textData) {
    if (el.fillColor && el.fillColor !== 'transparent') {
      pdfPage.drawRectangle({
        x,
        y,
        width: w,
        height: h,
        color: hexToRgb(el.fillColor),
        borderColor: el.strokeColor ? hexToRgb(el.strokeColor) : undefined,
        borderWidth: el.strokeWidthPt ?? 0,
        opacity,
      });
    }
    const text = getPlainTextFromRuns(el.textData.runs);
    const fontSizePt = el.textData.runs[0]?.fontSizePt ?? 11;
    const lines = wrapTextToLines(text, Math.max(15, el.widthMm - el.textData.paddingMm * 2), fontSizePt);
    const lineH = ptToMm(fontSizePt) * (el.textData.lineHeight || 1.4);
    lines.forEach((ln, idx) => {
      pdfPage.drawText(toWinAnsiSafe(ln.text), {
        x: x + mmToPt(el.textData!.paddingMm),
        y: toPdfYTop(el.yMm + el.textData!.paddingMm + ptToMm(fontSizePt) + idx * lineH),
        size: fontSizePt,
        font: fonts.sans,
        color: hexToRgb(el.textData!.runs[0]?.color, '#1E293B'),
      });
    });
    return;
  }

  if (el.type === 'callout' && el.calloutData) {
    const preset = CALLOUT_PRESETS[el.calloutData.variant];
    const accent = hexToRgb(el.calloutData.color || preset.defaultColor);
    pdfPage.drawRectangle({
      x,
      y,
      width: w,
      height: h,
      color: hexToRgb(preset.bgTint),
      borderColor: accent,
      borderWidth: 1,
      opacity,
    });
    pdfPage.drawText(toWinAnsiSafe(el.calloutData.title || preset.label), {
      x: x + 8,
      y: toPdfYTop(el.yMm + 5.5),
      size: 10.5,
      font: fonts.sansBold,
      color: accent,
    });
    const lines = wrapTextToLines(getPlainTextFromRuns(el.calloutData.runs), Math.max(15, el.widthMm - 8), 10);
    lines.forEach((ln, idx) => {
      pdfPage.drawText(toWinAnsiSafe(ln.text), {
        x: x + 8,
        y: toPdfYTop(el.yMm + 11 + idx * 4.8),
        size: 10,
        font: fonts.sans,
        color: rgb(0.12, 0.16, 0.22),
      });
    });
    return;
  }

  if (el.type === 'table' && el.tableData) {
    await drawTableToPdf(pdfPage, el.tableData, el.xMm, el.yMm, el.widthMm, toPdfX, toPdfYTop, fonts);
    return;
  }

  if (el.type === 'chart' && el.chartData) {
    pdfPage.drawRectangle({
      x,
      y,
      width: w,
      height: h,
      color: rgb(1, 1, 1),
      borderColor: hexToRgb(el.strokeColor, '#CBD5E1'),
      borderWidth: 0.8,
    });
    pdfPage.drawText(toWinAnsiSafe(el.chartData.title), {
      x: x + 8,
      y: y + h - 14,
      size: 10,
      font: fonts.sansBold,
      color: rgb(0.1, 0.14, 0.2),
    });
    const series = el.chartData.series[0];
    if (series && series.values.length > 0) {
      const maxVal = Math.max(1, ...el.chartData.series.flatMap((s) => s.values));
      const barAreaW = w - 24;
      const barAreaH = h - 38;
      const step = barAreaW / series.values.length;
      series.values.forEach((v, i) => {
        const bh = (v / maxVal) * barAreaH;
        pdfPage.drawRectangle({
          x: x + 12 + i * step + 2,
          y: y + 14,
          width: Math.max(4, step - 6),
          height: Math.max(2, bh),
          color: hexToRgb(series.color, '#2563EB'),
        });
      });
    }
    return;
  }

  if (el.type === 'drawing' && el.drawingData) {
    for (const stroke of el.drawingData.strokes) {
      for (let i = 1; i < stroke.points.length; i++) {
        const p0 = stroke.points[i - 1];
        const p1 = stroke.points[i];
        pdfPage.drawLine({
          start: { x: x + p0.x * w, y: y + (1 - p0.y) * h },
          end: { x: x + p1.x * w, y: y + (1 - p1.y) * h },
          thickness: stroke.widthPt,
          color: hexToRgb(stroke.color, '#0F172A'),
          opacity: stroke.opacity,
        });
      }
    }
  }
}

export function pdfBytesToBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes.slice().buffer], { type: 'application/pdf' });
}
