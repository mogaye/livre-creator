import {
  LineCapStyle,
  PDFArray,
  PDFDocument,
  PDFName,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import type {
  BookDocument,
  BookIndexCustomEntry,
  BookStructureSettings,
  BookTocEntryOverride,
  CanvasElement,
  CoverLayoutKind,
  EditorialLayoutVariant,
  EditorialZoneItem,
  FlowBlock,
} from '../model/types';
import { getPlainTextFromRuns, paginateDocument, sliceRunsByCharRange, wrapTextToLines } from '../layout/paginator';
import { calculateSpineWidthMm, mmToPt, ptToMm } from '../layout/units';
import { CALLOUT_PRESETS } from '../model/defaults';
import {
  buildAlphabeticalIndex,
  computeListMarkersMap,
  resolveHeaderFooterText,
} from '../editorial/editorialTools';
import { shouldRenderCalloutPrimaryBody } from '../editorial/editorialZones';
import { getThemeById } from '../themes/themes';
import {
  normalizeBookStructure,
  resolveIndexEntriesForDocument,
  resolveTocEntriesForDocument,
} from '../editorial/coverPresets';
import { base64ToBytes } from '../import/pdfBookAnalyzer';
import { extractIconSvgPaths } from '../editorial/iconSvgExtractor';
import { resolveEffectivePageDesign } from '../editorial/pageDesigns';
import { drawPageDesignToPdf } from './pageDesignPdf';

export type PdfExportPreset = 'standard' | 'print' | 'web' | 'compressed';

export interface PdfExportOptions {
  preset: PdfExportPreset;
  includeCover: boolean;
  includeBackCover?: boolean;
  includeBookStructure?: boolean;
  includeCropMarks: boolean;
  includeBleed: boolean;
  includeClickableToc: boolean;
  pageRange?: { from: number; to: number };
}

interface PdfFontPack {
  sans: PDFFont;
  sansBold: PDFFont;
  sansItalic: PDFFont;
  serif: PDFFont;
  serifBold: PDFFont;
  serifItalic: PDFFont;
  mono: PDFFont;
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
    .replace(/★/g, '*')
    .replace(/✓/g, 'OK')
    .replace(/≡/g, '=')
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
    let settled = false;
    const finish = (bytes: Uint8Array | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(bytes);
    };
    const timer = setTimeout(() => finish(null), 1500);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(200, img.naturalWidth || 600);
        canvas.height = Math.max(150, img.naturalHeight || 400);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png');
        const base64 = dataUrl.split(',')[1];
        finish(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
      } catch {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function pickFont(
  family: string | undefined,
  bold: boolean,
  italic: boolean,
  fonts: PdfFontPack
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

function addClickablePageLink(
  pdfDoc: PDFDocument,
  sourcePage: PDFPage,
  targetPage: PDFPage,
  rectPt: [number, number, number, number]
) {
  const linkAnnot = pdfDoc.context.obj({
    Type: 'Annot',
    Subtype: 'Link',
    Rect: rectPt,
    Border: [0, 0, 0],
    Dest: [targetPage.ref, PDFName.of('Fit')],
  });
  const annots = sourcePage.node.lookupMaybe(PDFName.of('Annots'), PDFArray) ?? pdfDoc.context.obj([]);
  annots.push(pdfDoc.context.register(linkAnnot));
  sourcePage.node.set(PDFName.of('Annots'), annots);
}

async function renderFrontCoverPage(
  pdfDoc: PDFDocument,
  doc: BookDocument,
  wMm: number,
  hMm: number,
  bodyPagesTotal: number,
  fonts: PdfFontPack
) {
  const theme = getThemeById(doc.themeId);
  const wPt = mmToPt(wMm);
  const hPt = mmToPt(hMm);
  const coverPage = pdfDoc.addPage([wPt, hPt]);
  const layoutKind: CoverLayoutKind = doc.cover.layoutKind ?? 'midnight-poetic';
  const imageLayout = doc.cover.coverImageLayout ?? (layoutKind === 'full-image-cover' ? 'full-bleed' : 'contained');

  const bgRgb = hexToRgb(doc.cover.bgColor, theme.palette.primary);
  const accentRgb = hexToRgb(doc.cover.accentColor, theme.palette.accent);
  const textRgb = hexToRgb(doc.cover.textColor, '#FFFFFF');

  // Fond général
  coverPage.drawRectangle({ x: 0, y: 0, width: wPt, height: hPt, color: bgRgb });

  // Si image importée en mode pleine page ou image pure
  if (doc.cover.coverImageSrc && (imageLayout === 'pure-image' || imageLayout === 'full-bleed')) {
    const img = await tryEmbedImage(pdfDoc, doc.cover.coverImageSrc);
    if (img) {
      coverPage.drawImage(img, { x: 0, y: 0, width: wPt, height: hPt });
    }
    if (imageLayout === 'pure-image') {
      return coverPage;
    }
    const overlayOp = doc.cover.coverImageOverlayOpacity ?? 0.36;
    if (overlayOp > 0) {
      coverPage.drawRectangle({
        x: 0,
        y: 0,
        width: wPt,
        height: hPt,
        color: bgRgb,
        opacity: overlayOp,
      });
    }
  } else {
    // Cadres et filets éditoriaux selon le modèle choisi
    if (layoutKind === 'sage-notched' || layoutKind === 'parchment-archival' || layoutKind === 'double-frame' || layoutKind === 'vintage-parchment') {
      coverPage.drawRectangle({
        x: mmToPt(14),
        y: mmToPt(14),
        width: wPt - mmToPt(28),
        height: hPt - mmToPt(28),
        borderColor: accentRgb,
        borderWidth: 0.9,
      });
    } else if (layoutKind === 'burgundy-filigree' || layoutKind === 'luxury-gold') {
      coverPage.drawRectangle({
        x: mmToPt(12),
        y: mmToPt(12),
        width: wPt - mmToPt(24),
        height: hPt - mmToPt(24),
        borderColor: accentRgb,
        borderWidth: 1.6,
      });
      coverPage.drawRectangle({
        x: mmToPt(16),
        y: mmToPt(16),
        width: wPt - mmToPt(32),
        height: hPt - mmToPt(32),
        borderColor: accentRgb,
        borderWidth: 0.7,
      });
    } else if (layoutKind === 'noir-gold-line') {
      coverPage.drawLine({
        start: { x: mmToPt(20), y: hPt - mmToPt(36) },
        end: { x: wPt - mmToPt(20), y: hPt - mmToPt(36) },
        thickness: 0.8,
        color: accentRgb,
        opacity: 0.75,
      });
    } else if (layoutKind === 'cobalt-serif') {
      coverPage.drawLine({
        start: { x: wPt / 2 - mmToPt(28), y: hPt - mmToPt(24) },
        end: { x: wPt / 2 + mmToPt(28), y: hPt - mmToPt(24) },
        thickness: 0.7,
        color: accentRgb,
        opacity: 0.6,
      });
      coverPage.drawLine({
        start: { x: wPt / 2 - mmToPt(28), y: mmToPt(34) },
        end: { x: wPt / 2 + mmToPt(28), y: mmToPt(34) },
        thickness: 0.7,
        color: accentRgb,
        opacity: 0.5,
      });
    } else if (layoutKind === 'sidebar-stripe' || layoutKind === 'editorial-clean') {
      coverPage.drawRectangle({ x: 0, y: 0, width: mmToPt(layoutKind === 'sidebar-stripe' ? 16 : 6), height: hPt, color: accentRgb });
    } else if (layoutKind === 'split-bicolor') {
      coverPage.drawRectangle({ x: 0, y: 0, width: wPt, height: hPt * 0.42, color: accentRgb });
    } else if (layoutKind === 'school-rounded' || layoutKind === 'magazine-pop') {
      coverPage.drawRectangle({ x: 0, y: hPt - mmToPt(46), width: wPt, height: mmToPt(46), color: accentRgb });
    } else if (layoutKind === 'diagonal-modern') {
      coverPage.drawRectangle({ x: 0, y: 0, width: wPt, height: mmToPt(40), color: accentRgb, opacity: 0.9 });
    }

    if (doc.cover.coverImageSrc) {
      const img = await tryEmbedImage(pdfDoc, doc.cover.coverImageSrc);
      if (img) {
        coverPage.drawImage(img, {
          x: mmToPt(24),
          y: mmToPt(58),
          width: wPt - mmToPt(48),
          height: mmToPt(98),
          opacity: 0.96,
        });
      }
    }
  }

  const coverHeadingFont = pickFont(doc.cover.fontFamily, true, false, fonts);
  const coverBodyFont = pickFont(doc.cover.fontFamily, false, false, fonts);
  const isCenteredLayout = [
    'ivory-classical',
    'noir-gold-line',
    'cobalt-serif',
    'midnight-poetic',
    'code-slate',
    'terracotta-minimal',
    'sage-notched',
    'burgundy-filigree',
    'terracotta-editorial',
    'parchment-archival',
    'academic-crest',
    'vintage-parchment',
  ].includes(layoutKind);

  if (isCenteredLayout) {
    const drawCenteredText = (txt: string, y: number, size: number, font: typeof coverHeadingFont, color: typeof textRgb, opacity = 1) => {
      const safe = toWinAnsiSafe(txt);
      const tw = font.widthOfTextAtSize(safe, size);
      coverPage.drawText(safe, {
        x: Math.max(mmToPt(18), (wPt - tw) / 2),
        y,
        size,
        font,
        color,
        opacity,
      });
    };

    if (layoutKind === 'noir-gold-line' && (doc.cover.author || doc.author)) {
      drawCenteredText((doc.cover.author || doc.author).toUpperCase(), hPt - mmToPt(28), 11, coverBodyFont, accentRgb, 0.95);
    } else if (doc.cover.editionLabel && layoutKind !== 'ivory-classical' && layoutKind !== 'terracotta-minimal') {
      drawCenteredText(doc.cover.editionLabel.toUpperCase(), hPt - mmToPt(32), 9.5, coverBodyFont, accentRgb, 0.85);
    }

    const titleText = doc.cover.title || doc.title;
    const titleSize = layoutKind === 'cobalt-serif' ? 36 : 30;
    const titleLines = wrapTextToLines(titleText, wMm - 46, titleSize, true);
    let ty = hPt * 0.58 + (titleLines.length - 1) * 16;
    for (const line of titleLines) {
      drawCenteredText(line.text, ty, titleSize, coverHeadingFont, textRgb);
      ty -= titleSize + 8;
    }

    coverPage.drawLine({
      start: { x: wPt / 2 - mmToPt(18), y: ty - 4 },
      end: { x: wPt / 2 + mmToPt(18), y: ty - 4 },
      thickness: 0.8,
      color: accentRgb,
      opacity: 0.65,
    });

    if (doc.cover.subtitle) {
      const subLines = wrapTextToLines(doc.cover.subtitle, wMm - 52, 12.5, false);
      let sy = ty - 22;
      for (const line of subLines.slice(0, 3)) {
        drawCenteredText(line.text, sy, 12.5, coverBodyFont, textRgb, 0.85);
        sy -= 17;
      }
    }

    const authorLine = layoutKind === 'ivory-classical'
      ? `par ${doc.cover.author || doc.author}`
      : (doc.cover.author || doc.author).toUpperCase();
    if (authorLine) {
      drawCenteredText(authorLine, mmToPt(30), 11.5, coverBodyFont, textRgb, 0.9);
    }
    const spineMm = calculateSpineWidthMm(bodyPagesTotal, doc.cover.paperWeightGsm, doc.cover.coverType);
    const pubInfo = [doc.cover.publisher, `Dos : ${spineMm} mm`].filter(Boolean).join('  ·  ');
    if (pubInfo) {
      drawCenteredText(pubInfo, mmToPt(18), 8.5, coverBodyFont, textRgb, 0.7);
    }
    return coverPage;
  }

  // Mise en page alignée à gauche (Swiss poster & anciens modèles)
  if (doc.cover.editionLabel) {
    coverPage.drawText(toWinAnsiSafe(doc.cover.editionLabel.toUpperCase()), {
      x: mmToPt(22),
      y: hPt - mmToPt(40),
      size: 10,
      font: doc.cover.fontFamily ? coverHeadingFont : fonts.sansBold,
      color: accentRgb,
    });
  }

  const titleSize = layoutKind === 'swiss-poster' ? 42 : 30;
  const titleLines = wrapTextToLines(doc.cover.title || doc.title, wMm - 44, titleSize, true);
  let ty = hPt - mmToPt(66);
  for (const line of titleLines) {
    coverPage.drawText(toWinAnsiSafe(line.text), {
      x: mmToPt(22),
      y: ty,
      size: titleSize,
      font: doc.cover.fontFamily ? coverHeadingFont : fonts.serifBold,
      color: layoutKind === 'swiss-poster' ? accentRgb : textRgb,
    });
    ty -= titleSize + 8;
  }

  if (doc.cover.subtitle) {
    const subLines = wrapTextToLines(doc.cover.subtitle, wMm - 44, 15, false);
    ty -= 6;
    for (const line of subLines) {
      coverPage.drawText(toWinAnsiSafe(line.text), {
        x: mmToPt(22),
        y: ty,
        size: 15,
        font: doc.cover.fontFamily ? coverBodyFont : fonts.sans,
        color: textRgb,
        opacity: 0.9,
      });
      ty -= 20;
    }
  }

  coverPage.drawLine({
    start: { x: mmToPt(22), y: mmToPt(40) },
    end: { x: wPt - mmToPt(22), y: mmToPt(40) },
    thickness: 1,
    color: accentRgb,
    opacity: 0.6,
  });

  if (doc.cover.author || doc.author) {
    coverPage.drawText(toWinAnsiSafe(doc.cover.author || doc.author), {
      x: mmToPt(22),
      y: mmToPt(28),
      size: 15,
      font: doc.cover.fontFamily ? coverHeadingFont : fonts.sansBold,
      color: textRgb,
    });
  }

  const spineMm = calculateSpineWidthMm(bodyPagesTotal, doc.cover.paperWeightGsm, doc.cover.coverType);
  const publisherInfo = [doc.cover.publisher, `Dos : ${spineMm} mm`].filter(Boolean).join('  |  ');
  if (publisherInfo) {
    coverPage.drawText(toWinAnsiSafe(publisherInfo), {
      x: mmToPt(22),
      y: mmToPt(17),
      size: 9.5,
      font: doc.cover.fontFamily ? coverBodyFont : fonts.sans,
      color: textRgb,
      opacity: 0.78,
    });
  }

  return coverPage;
}

async function renderBackCoverPage(
  pdfDoc: PDFDocument,
  doc: BookDocument,
  wMm: number,
  hMm: number,
  fonts: PdfFontPack
) {
  const theme = getThemeById(doc.themeId);
  const wPt = mmToPt(wMm);
  const hPt = mmToPt(hMm);
  const backPage = pdfDoc.addPage([wPt, hPt]);

  const bgRgb = hexToRgb(doc.cover.bgColor, theme.palette.primary);
  const accentRgb = hexToRgb(doc.cover.accentColor, theme.palette.accent);
  const textRgb = hexToRgb(doc.cover.textColor, '#FFFFFF');
  const backImgLayout = doc.cover.backCoverImageLayout ?? 'contained';

  backPage.drawRectangle({ x: 0, y: 0, width: wPt, height: hPt, color: bgRgb });

  if (doc.cover.backCoverImageSrc && (backImgLayout === 'pure-image' || backImgLayout === 'full-bleed')) {
    const img = await tryEmbedImage(pdfDoc, doc.cover.backCoverImageSrc);
    if (img) {
      backPage.drawImage(img, { x: 0, y: 0, width: wPt, height: hPt });
    }
    if (backImgLayout === 'pure-image') {
      return backPage;
    }
    backPage.drawRectangle({
      x: 0,
      y: 0,
      width: wPt,
      height: hPt,
      color: bgRgb,
      opacity: 0.45,
    });
  }

  const backKind = doc.cover.backLayoutKind ?? 'parchment-split';
  if (backKind === 'midnight-press') {
    backPage.drawRectangle({
      x: mmToPt(12),
      y: mmToPt(12),
      width: wPt - mmToPt(24),
      height: hPt - mmToPt(24),
      borderColor: accentRgb,
      borderWidth: 1,
    });
  } else {
    backPage.drawRectangle({ x: mmToPt(22), y: hPt - mmToPt(26), width: mmToPt(24), height: mmToPt(1.2), color: accentRgb });
  }

  const backHeadingFont = pickFont(doc.cover.fontFamily, true, false, fonts);
  const backBodyFont = pickFont(doc.cover.fontFamily, false, false, fonts);

  const backTitle = doc.cover.backTitle || 'Résumé';
  backPage.drawText(toWinAnsiSafe(backTitle.toUpperCase()), {
    x: mmToPt(22),
    y: hPt - mmToPt(36),
    size: 11,
    font: doc.cover.fontFamily ? backHeadingFont : fonts.sansBold,
    color: accentRgb,
  });

  let curY = hPt - mmToPt(50);

  if (doc.cover.backQuote) {
    const quoteLines = wrapTextToLines(doc.cover.backQuote, wMm - 44, 15, true);
    for (const ql of quoteLines.slice(0, 3)) {
      backPage.drawText(toWinAnsiSafe(ql.text), {
        x: mmToPt(22),
        y: curY,
        size: 15,
        font: backHeadingFont,
        color: textRgb,
      });
      curY -= 20;
    }
    curY -= 8;
  }

  const blurb = doc.cover.backBlurb || doc.subtitle || '';
  if (blurb) {
    const paragraphs = blurb.split(/\r?\n/);
    for (const para of paragraphs) {
      if (!para.trim()) {
        curY -= 12;
        continue;
      }
      const lines = wrapTextToLines(para, wMm - 44, 11.5, false);
      for (const ln of lines) {
        if (curY < mmToPt(85)) break;
        backPage.drawText(toWinAnsiSafe(ln.text), {
          x: mmToPt(22),
          y: curY,
          size: 11.5,
          font: doc.cover.fontFamily ? backBodyFont : fonts.sans,
          color: textRgb,
          opacity: 0.92,
        });
        curY -= 17;
      }
      curY -= 6;
    }
  }

  if (doc.cover.backPressQuotes && doc.cover.backPressQuotes.length > 0 && curY > mmToPt(72)) {
    curY -= 4;
    for (const pq of doc.cover.backPressQuotes.slice(0, 3)) {
      if (curY < mmToPt(62)) break;
      const pqLines = wrapTextToLines(pq, wMm - 44, 10, false);
      for (const pl of pqLines.slice(0, 2)) {
        backPage.drawText(toWinAnsiSafe(pl.text), {
          x: mmToPt(22),
          y: curY,
          size: 10,
          font: fonts.serifItalic,
          color: textRgb,
          opacity: 0.88,
        });
        curY -= 14;
      }
    }
  }

  if (doc.cover.backCoverImageSrc && backImgLayout === 'contained') {
    const img = await tryEmbedImage(pdfDoc, doc.cover.backCoverImageSrc);
    if (img) {
      backPage.drawImage(img, {
        x: mmToPt(22),
        y: mmToPt(56),
        width: mmToPt(70),
        height: mmToPt(46),
      });
    }
  }

  // Auteur / Biographie / Éditeur en bas à gauche
  if (doc.cover.backAuthorBio) {
    const bioLines = wrapTextToLines(doc.cover.backAuthorBio, wMm - 102, 9, false);
    let bioY = mmToPt(42);
    for (const bl of bioLines.slice(0, 2)) {
      backPage.drawText(toWinAnsiSafe(bl.text), {
        x: mmToPt(22),
        y: bioY,
        size: 9,
        font: backBodyFont,
        color: textRgb,
        opacity: 0.82,
      });
      bioY -= 12;
    }
  }
  if (doc.cover.publisher) {
    backPage.drawText(toWinAnsiSafe(doc.cover.publisher), {
      x: mmToPt(22),
      y: mmToPt(24),
      size: 10.5,
      font: doc.cover.fontFamily ? backHeadingFont : fonts.sansBold,
      color: textRgb,
    });
  }
  const footerMeta = [doc.cover.editionLabel, doc.cover.backPriceLabel].filter(Boolean).join(' · ');
  if (footerMeta) {
    backPage.drawText(toWinAnsiSafe(footerMeta), {
      x: mmToPt(22),
      y: mmToPt(17),
      size: 9,
      font: doc.cover.fontFamily ? backBodyFont : fonts.sans,
      color: textRgb,
      opacity: 0.8,
    });
  }

  // Code-barres ISBN vectoriel en bas à droite
  if (doc.cover.showBarcode !== false) {
    const isbnDigits = (doc.cover.isbn || '9782490123014').replace(/[^0-9X]/gi, '') || '9782490123014';
    const boxW = mmToPt(46);
    const boxH = mmToPt(22);
    const boxX = wPt - mmToPt(22) - boxW;
    const boxY = mmToPt(16);

    backPage.drawRectangle({ x: boxX, y: boxY, width: boxW, height: boxH, color: rgb(1, 1, 1) });
    let bx = boxX + 8;
    for (let i = 0; i < 34; i++) {
      const code = isbnDigits.charCodeAt(i % isbnDigits.length) + i * 7;
      const barW = (code % 3 === 0 ? 2.1 : 1.1);
      if (bx + barW > boxX + boxW - 8) break;
      backPage.drawRectangle({
        x: bx,
        y: boxY + 13,
        width: barW,
        height: boxH - 18,
        color: rgb(0.05, 0.05, 0.05),
      });
      bx += barW + (code % 2 === 0 ? 1.5 : 2.3);
    }
    backPage.drawText(toWinAnsiSafe(`ISBN ${doc.cover.isbn || '978-2-490123-01-4'}`), {
      x: boxX + 6,
      y: boxY + 4,
      size: 7,
      font: fonts.mono,
      color: rgb(0.1, 0.1, 0.1),
    });
  }

  return backPage;
}

function splitForewordChunks(struct: BookStructureSettings, wMm: number): { paraLines: string[][] }[] {
  const maxLinesPerPage = 32;
  const paragraphs = (struct.foreword.body || '').split(/\r?\n/);
  const pages: { paraLines: string[][] }[] = [];
  let curPage: string[][] = [];
  let lineCount = 0;

  for (const p of paragraphs) {
    if (!p.trim()) {
      curPage.push([]);
      lineCount += 1;
      continue;
    }
    const wrapped = wrapTextToLines(p, Math.max(80, wMm - 44), 11, false).map((l) => l.text);
    if (lineCount + wrapped.length > maxLinesPerPage && curPage.length > 0) {
      pages.push({ paraLines: curPage });
      curPage = [];
      lineCount = 0;
    }
    curPage.push(wrapped);
    lineCount += wrapped.length + 1;
  }
  if (curPage.length > 0 || pages.length === 0) {
    pages.push({ paraLines: curPage });
  }
  return pages;
}

function getTocCapacityPerPage(presetId: BookStructureSettings['toc']['presetId']): number {
  if (presetId === 'modern-cards') return 12;
  if (presetId === 'two-columns') return 44;
  return 24;
}

function renderTocPages(
  pdfDoc: PDFDocument,
  pagesOut: PDFPage[],
  entries: BookTocEntryOverride[],
  struct: BookStructureSettings,
  wMm: number,
  hMm: number,
  bodyTargetOffset: number,
  bodyPdfPages: PDFPage[],
  includeClickable: boolean,
  fonts: PdfFontPack,
  themePrimaryHex: string
) {
  const perPage = getTocCapacityPerPage(struct.toc.presetId);
  const accentHex = struct.toc.accentColor || themePrimaryHex;
  const accentRgb = hexToRgb(accentHex, '#1E3A5F');
  const trimW = mmToPt(wMm);
  const trimH = mmToPt(hMm);
  const toY = (yMm: number) => trimH - mmToPt(yMm);

  for (let idx = 0; idx < pagesOut.length; idx++) {
    const pdfPage = pagesOut[idx];
    const sliceEntries = entries.slice(idx * perPage, (idx + 1) * perPage);

    pdfPage.drawRectangle({ x: 0, y: 0, width: trimW, height: trimH, color: rgb(1, 1, 1) });
    pdfPage.drawText(toWinAnsiSafe(idx === 0 ? struct.toc.title || 'Sommaire' : `${struct.toc.title || 'Sommaire'} (suite)`), {
      x: mmToPt(22),
      y: toY(26),
      size: 20,
      font: fonts.serifBold,
      color: accentRgb,
    });
    pdfPage.drawLine({
      start: { x: mmToPt(22), y: toY(30) },
      end: { x: trimW - mmToPt(22), y: toY(30) },
      thickness: 1.2,
      color: accentRgb,
    });

    if (sliceEntries.length === 0) {
      pdfPage.drawText(toWinAnsiSafe('Aucune entree de sommaire detectee dans ce document.'), {
        x: mmToPt(22),
        y: toY(45),
        size: 11,
        font: fonts.sansItalic,
        color: rgb(0.45, 0.5, 0.58),
      });
      continue;
    }

    const isTwoCols = struct.toc.presetId === 'two-columns';
    const isCards = struct.toc.presetId === 'modern-cards';
    const isBadges = struct.toc.presetId === 'colored-badges';
    const isMinimal = struct.toc.presetId === 'minimal-rules';

    sliceEntries.forEach((entry, rowIdx) => {
      const targetBodyIdx = Math.max(0, entry.pageNumber - 1);
      const displayNum = String(bodyTargetOffset + targetBodyIdx);

      if (isTwoCols) {
        const half = Math.ceil(sliceEntries.length / 2);
        const col = rowIdx >= half ? 1 : 0;
        const r = col === 0 ? rowIdx : rowIdx - half;
        const colX = col === 0 ? 22 : wMm / 2 + 6;
        const colW = wMm / 2 - 28;
        const yMm = 42 + r * 9.5;
        const pdfY = toY(yMm);
        const indent = (entry.level - 1) * 3.5;

        pdfPage.drawText(toWinAnsiSafe(entry.title).slice(0, 38), {
          x: mmToPt(colX + indent),
          y: pdfY,
          size: entry.level === 1 ? 10 : 9,
          font: entry.level === 1 ? fonts.sansBold : fonts.sans,
          color: rgb(0.12, 0.16, 0.24),
        });
        if (struct.toc.showPageNumbers) {
          const pw = fonts.sansBold.widthOfTextAtSize(displayNum, 9.5);
          pdfPage.drawText(displayNum, {
            x: mmToPt(colX + colW) - pw,
            y: pdfY,
            size: 9.5,
            font: fonts.sansBold,
            color: accentRgb,
          });
        }
        if (includeClickable && bodyPdfPages[targetBodyIdx]) {
          addClickablePageLink(pdfDoc, pdfPage, bodyPdfPages[targetBodyIdx], [
            mmToPt(colX),
            pdfY - 3,
            mmToPt(colX + colW),
            pdfY + 10,
          ]);
        }
        return;
      }

      if (isCards) {
        const yMm = 38 + rowIdx * 18;
        const boxBottom = toY(yMm + 14);
        pdfPage.drawRectangle({
          x: mmToPt(22),
          y: boxBottom,
          width: trimW - mmToPt(44),
          height: mmToPt(14),
          color: rgb(0.97, 0.98, 1),
          borderColor: hexToRgb('#E2E8F0'),
          borderWidth: 0.8,
        });
        pdfPage.drawRectangle({ x: mmToPt(22), y: boxBottom, width: 4, height: mmToPt(14), color: accentRgb });
        pdfPage.drawText(toWinAnsiSafe(entry.title).slice(0, 68), {
          x: mmToPt(28),
          y: toY(yMm + 8.5),
          size: entry.level === 1 ? 11.5 : 10,
          font: fonts.sansBold,
          color: rgb(0.08, 0.12, 0.2),
        });
        if (struct.toc.showPageNumbers) {
          const label = `p. ${displayNum}`;
          const pw = fonts.sansBold.widthOfTextAtSize(label, 10);
          pdfPage.drawText(label, {
            x: trimW - mmToPt(26) - pw,
            y: toY(yMm + 8.5),
            size: 10,
            font: fonts.sansBold,
            color: accentRgb,
          });
        }
        if (includeClickable && bodyPdfPages[targetBodyIdx]) {
          addClickablePageLink(pdfDoc, pdfPage, bodyPdfPages[targetBodyIdx], [
            mmToPt(22),
            boxBottom,
            trimW - mmToPt(22),
            boxBottom + mmToPt(14),
          ]);
        }
        return;
      }

      const yMm = 42 + rowIdx * 9.5;
      const pdfY = toY(yMm);
      const indentMm = (entry.level - 1) * 6;
      const xStart = mmToPt(22 + indentMm);

      if (isBadges && entry.level === 1) {
        pdfPage.drawRectangle({
          x: mmToPt(22),
          y: pdfY - 2.5,
          width: 14,
          height: 12,
          color: accentRgb,
        });
        pdfPage.drawText(String(idx * perPage + rowIdx + 1), {
          x: mmToPt(22) + 4,
          y: pdfY + 0.5,
          size: 8.5,
          font: fonts.sansBold,
          color: rgb(1, 1, 1),
        });
      }

      const titleX = isBadges && entry.level === 1 ? mmToPt(30) : xStart;
      const cleanTitle = toWinAnsiSafe(entry.title).slice(0, 72);
      const titleFont = entry.level === 1 ? fonts.sansBold : fonts.sans;
      const titleSize = entry.level === 1 ? 11 : 10;
      pdfPage.drawText(cleanTitle, {
        x: titleX,
        y: pdfY,
        size: titleSize,
        font: titleFont,
        color: rgb(0.12, 0.16, 0.24),
      });

      if (struct.toc.showPageNumbers) {
        const pw = fonts.sansBold.widthOfTextAtSize(displayNum, 10.5);
        pdfPage.drawText(displayNum, {
          x: trimW - mmToPt(22) - pw,
          y: pdfY,
          size: 10.5,
          font: fonts.sansBold,
          color: accentRgb,
        });
        if (struct.toc.leaderDots && !isMinimal) {
          const titleW = titleFont.widthOfTextAtSize(cleanTitle, titleSize);
          const dotsStart = titleX + titleW + 6;
          const dotsEnd = trimW - mmToPt(22) - pw - 6;
          if (dotsEnd > dotsStart + 10) {
            pdfPage.drawLine({
              start: { x: dotsStart, y: pdfY + 2 },
              end: { x: dotsEnd, y: pdfY + 2 },
              thickness: 0.4,
              color: rgb(0.75, 0.78, 0.84),
              dashArray: [1.5, 3],
            });
          }
        }
      }

      if (isMinimal) {
        pdfPage.drawLine({
          start: { x: mmToPt(22), y: pdfY - 4 },
          end: { x: trimW - mmToPt(22), y: pdfY - 4 },
          thickness: 0.4,
          color: rgb(0.88, 0.9, 0.94),
        });
      }

      if (includeClickable && bodyPdfPages[targetBodyIdx]) {
        addClickablePageLink(pdfDoc, pdfPage, bodyPdfPages[targetBodyIdx], [
          mmToPt(22),
          pdfY - 3,
          trimW - mmToPt(22),
          pdfY + 11,
        ]);
      }
    });
  }
}

function renderForewordPages(
  pagesOut: PDFPage[],
  chunks: { paraLines: string[][] }[],
  struct: BookStructureSettings,
  wMm: number,
  hMm: number,
  fonts: PdfFontPack,
  accentHex: string
) {
  const trimW = mmToPt(wMm);
  const trimH = mmToPt(hMm);
  const toY = (yMm: number) => trimH - mmToPt(yMm);
  const accentRgb = hexToRgb(accentHex, '#1E3A5F');

  pagesOut.forEach((pdfPage, pIdx) => {
    pdfPage.drawRectangle({ x: 0, y: 0, width: trimW, height: trimH, color: rgb(1, 1, 1) });
    let curY = 28;
    if (pIdx === 0) {
      pdfPage.drawRectangle({ x: mmToPt(22), y: toY(20), width: mmToPt(18), height: mmToPt(1.5), color: accentRgb });
      pdfPage.drawText(toWinAnsiSafe(struct.foreword.title || 'Avant-propos'), {
        x: mmToPt(22),
        y: toY(30),
        size: 21,
        font: fonts.serifBold,
        color: accentRgb,
      });
      curY = 39;
      if (struct.foreword.subtitle) {
        pdfPage.drawText(toWinAnsiSafe(struct.foreword.subtitle), {
          x: mmToPt(22),
          y: toY(curY),
          size: 11.5,
          font: fonts.serifItalic,
          color: rgb(0.4, 0.45, 0.55),
        });
        curY += 12;
      } else {
        curY += 6;
      }
    }

    const chunk = chunks[pIdx];
    if (chunk) {
      for (const wrappedLines of chunk.paraLines) {
        if (wrappedLines.length === 0) {
          curY += 4;
          continue;
        }
        for (const ln of wrappedLines) {
          pdfPage.drawText(toWinAnsiSafe(ln), {
            x: mmToPt(22),
            y: toY(curY),
            size: 11,
            font: fonts.serif,
            color: rgb(0.12, 0.16, 0.23),
          });
          curY += 6;
        }
        curY += 3;
      }
    }

    if (pIdx === pagesOut.length - 1 && struct.foreword.signature) {
      const sig = toWinAnsiSafe(struct.foreword.signature);
      const sw = fonts.serifItalic.widthOfTextAtSize(sig, 11.5);
      pdfPage.drawText(sig, {
        x: trimW - mmToPt(22) - sw,
        y: toY(Math.min(hMm - 28, curY + 10)),
        size: 11.5,
        font: fonts.serifItalic,
        color: rgb(0.18, 0.22, 0.3),
      });
    }
  });
}

function renderHowToUsePage(
  pdfPage: PDFPage,
  struct: BookStructureSettings,
  wMm: number,
  hMm: number,
  fonts: PdfFontPack,
  accentHex: string
) {
  const trimW = mmToPt(wMm);
  const trimH = mmToPt(hMm);
  const toY = (yMm: number) => trimH - mmToPt(yMm);
  const accentRgb = hexToRgb(accentHex, '#1E3A5F');

  pdfPage.drawRectangle({ x: 0, y: 0, width: trimW, height: trimH, color: rgb(1, 1, 1) });
  pdfPage.drawText(toWinAnsiSafe(struct.howToUse.title || 'Mode d’utilisation'), {
    x: mmToPt(22),
    y: toY(26),
    size: 20,
    font: fonts.serifBold,
    color: accentRgb,
  });
  pdfPage.drawLine({
    start: { x: mmToPt(22), y: toY(30) },
    end: { x: trimW - mmToPt(22), y: toY(30) },
    thickness: 1.2,
    color: accentRgb,
  });

  let curY = 40;
  if (struct.howToUse.intro) {
    const introLines = wrapTextToLines(struct.howToUse.intro, wMm - 44, 11, false);
    for (const ln of introLines) {
      pdfPage.drawText(toWinAnsiSafe(ln.text), {
        x: mmToPt(22),
        y: toY(curY),
        size: 11,
        font: fonts.sans,
        color: rgb(0.25, 0.3, 0.38),
      });
      curY += 6;
    }
    curY += 6;
  }

  for (const item of struct.howToUse.items) {
    if (curY > hMm - 38) break;
    const itemColor = hexToRgb(item.color, accentHex);
    const cardH = 26;
    const cardBottom = toY(curY + cardH);

    pdfPage.drawRectangle({
      x: mmToPt(22),
      y: cardBottom,
      width: trimW - mmToPt(44),
      height: mmToPt(cardH),
      color: rgb(0.97, 0.98, 1),
      borderColor: hexToRgb('#CBD5E1'),
      borderWidth: 0.7,
    });
    pdfPage.drawRectangle({ x: mmToPt(22), y: cardBottom, width: 5, height: mmToPt(cardH), color: itemColor });

    pdfPage.drawRectangle({
      x: mmToPt(28),
      y: toY(curY + 10),
      width: mmToPt(18),
      height: mmToPt(7),
      color: itemColor,
    });
    pdfPage.drawText(toWinAnsiSafe(item.badge).slice(0, 10), {
      x: mmToPt(29.5),
      y: toY(curY + 8.5),
      size: 8.5,
      font: fonts.sansBold,
      color: rgb(1, 1, 1),
    });

    pdfPage.drawText(toWinAnsiSafe(item.title), {
      x: mmToPt(50),
      y: toY(curY + 8.5),
      size: 12,
      font: fonts.sansBold,
      color: rgb(0.08, 0.12, 0.2),
    });

    const descLines = wrapTextToLines(item.description, wMm - 76, 10, false);
    descLines.slice(0, 2).forEach((ln, i) => {
      pdfPage.drawText(toWinAnsiSafe(ln.text), {
        x: mmToPt(28),
        y: toY(curY + 16 + i * 5.2),
        size: 10,
        font: fonts.sans,
        color: rgb(0.28, 0.34, 0.42),
      });
    });

    curY += cardH + 6;
  }
}

function renderIndexPages(
  pagesOut: PDFPage[],
  entries: BookIndexCustomEntry[],
  struct: BookStructureSettings,
  wMm: number,
  hMm: number,
  bodyTargetOffset: number,
  fonts: PdfFontPack,
  accentHex: string
) {
  const twoCols = struct.index.columns === 2 || struct.index.presetId === 'two-columns';
  const perPage = twoCols ? 52 : 28;
  const trimW = mmToPt(wMm);
  const trimH = mmToPt(hMm);
  const toY = (yMm: number) => trimH - mmToPt(yMm);
  const accentRgb = hexToRgb(accentHex, '#1E3A5F');

  const remapPageNumbers = (rawPages: string): string => {
    const nums = rawPages
      .split(',')
      .map((s) => Number.parseInt(s.trim(), 10))
      .filter((n) => !Number.isNaN(n) && n > 0);
    if (nums.length === 0) return rawPages;
    return nums.map((n) => String(bodyTargetOffset + n - 1)).join(', ');
  };

  for (let idx = 0; idx < pagesOut.length; idx++) {
    const pdfPage = pagesOut[idx];
    const slice = entries.slice(idx * perPage, (idx + 1) * perPage);
    pdfPage.drawRectangle({ x: 0, y: 0, width: trimW, height: trimH, color: rgb(1, 1, 1) });
    pdfPage.drawText(toWinAnsiSafe(idx === 0 ? struct.index.title || 'Index' : `${struct.index.title || 'Index'} (suite)`), {
      x: mmToPt(22),
      y: toY(26),
      size: 20,
      font: fonts.serifBold,
      color: accentRgb,
    });
    pdfPage.drawLine({
      start: { x: mmToPt(22), y: toY(30) },
      end: { x: trimW - mmToPt(22), y: toY(30) },
      thickness: 1.2,
      color: accentRgb,
    });

    if (slice.length === 0) {
      pdfPage.drawText(toWinAnsiSafe('Aucun terme indexe pour le moment.'), {
        x: mmToPt(22),
        y: toY(45),
        size: 11,
        font: fonts.sansItalic,
        color: rgb(0.45, 0.5, 0.58),
      });
      continue;
    }

    let lastInitial = '';
    slice.forEach((entry, rIdx) => {
      const half = twoCols ? Math.ceil(slice.length / 2) : slice.length;
      const col = twoCols && rIdx >= half ? 1 : 0;
      const r = col === 0 ? rIdx : rIdx - half;
      const colX = col === 0 ? 22 : wMm / 2 + 6;
      const colW = twoCols ? wMm / 2 - 28 : wMm - 44;
      const yMm = 40 + r * 8.2;
      const pdfY = toY(yMm);

      const initial = entry.term.trim().charAt(0).toUpperCase();
      if (struct.index.presetId === 'grouped-letters' && initial && initial !== lastInitial) {
        lastInitial = initial;
        pdfPage.drawText(toWinAnsiSafe(initial), {
          x: mmToPt(colX),
          y: pdfY + 1,
          size: 9.5,
          font: fonts.sansBold,
          color: accentRgb,
        });
      }

      const termOffset = struct.index.presetId === 'grouped-letters' ? 6 : 0;
      pdfPage.drawText(toWinAnsiSafe(entry.term).slice(0, 36), {
        x: mmToPt(colX + termOffset),
        y: pdfY,
        size: 9.5,
        font: fonts.sans,
        color: rgb(0.12, 0.16, 0.24),
      });

      const pageStr = toWinAnsiSafe(remapPageNumbers(entry.pages));
      const pw = fonts.sansBold.widthOfTextAtSize(pageStr, 9.5);
      pdfPage.drawText(pageStr, {
        x: mmToPt(colX + colW) - pw,
        y: pdfY,
        size: 9.5,
        font: fonts.sansBold,
        color: accentRgb,
      });
    });
  }
}

export async function exportDocumentToPdfBytes(
  doc: BookDocument,
  options: PdfExportOptions = {
    preset: 'standard',
    includeCover: true,
    includeBackCover: true,
    includeBookStructure: true,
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

  const fonts: PdfFontPack = {
    sans: await pdfDoc.embedFont(StandardFonts.Helvetica),
    sansBold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    sansItalic: await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
    serif: await pdfDoc.embedFont(StandardFonts.TimesRoman),
    serifBold: await pdfDoc.embedFont(StandardFonts.TimesRomanBold),
    serifItalic: await pdfDoc.embedFont(StandardFonts.TimesRomanItalic),
    mono: await pdfDoc.embedFont(StandardFonts.Courier),
  };

  const layout = paginateDocument(doc);
  const listMarkers = computeListMarkersMap(doc.flow);
  const inlineAlphaIndex = doc.flow.some((b) => b.type === 'index') ? buildAlphabeticalIndex(doc, layout) : [];
  const theme = getThemeById(doc.themeId);
  const struct = normalizeBookStructure(doc);

  const fromIdx = options.pageRange ? Math.max(0, options.pageRange.from - 1) : 0;
  const toIdx = options.pageRange ? Math.min(layout.pages.length - 1, options.pageRange.to - 1) : layout.pages.length - 1;
  const selectedPages = layout.pages.slice(fromIdx, toIdx + 1);

  const refW = layout.pages[0]?.widthMm ?? 210;
  const refH = layout.pages[0]?.heightMm ?? 297;

  const useImportedPdf = Boolean(doc.importedPdf?.useImportedPagesInPdf && doc.importedPdf.dataBase64);
  const bodyPagesCount = useImportedPdf ? doc.importedPdf!.pageCount : selectedPages.length;

  const includeFrontCover = options.includeCover && doc.cover.enabled;
  const includeBackCover =
    options.includeCover && doc.cover.enabled && (options.includeBackCover ?? doc.cover.backCoverEnabled !== false);
  const useStructure = options.includeBookStructure !== false;

  // 1. 1re de couverture tout en début du livre
  if (includeFrontCover) {
    await renderFrontCoverPage(pdfDoc, doc, refW, refH, bodyPagesCount, fonts);
  }

  // Pré-calcul des pages d'ouverture pour connaître le folio exact du corps du livre
  const tocEntries = resolveTocEntriesForDocument(doc, layout);
  const forewordChunks = splitForewordChunks(struct, refW);
  const tocPerPage = getTocCapacityPerPage(struct.toc.presetId);
  const tocPageCount = useStructure && struct.toc.enabled ? Math.max(1, Math.ceil(tocEntries.length / tocPerPage)) : 0;
  const forewordPageCount = useStructure && struct.foreword.enabled ? forewordChunks.length : 0;
  const howToUsePageCount = useStructure && struct.howToUse.enabled ? 1 : 0;

  const indexEntries = resolveIndexEntriesForDocument(doc, layout);
  const indexPerPage = struct.index.columns === 2 || struct.index.presetId === 'two-columns' ? 52 : 28;
  const indexPageCount = useStructure && struct.index.enabled ? Math.max(1, Math.ceil(indexEntries.length / indexPerPage)) : 0;
  const indexBeforeBook = indexPageCount > 0 && !struct.index.placeAfterBook;

  const frontPagesTotal = tocPageCount + forewordPageCount + howToUsePageCount + (indexBeforeBook ? indexPageCount : 0);
  const coverOffset = includeFrontCover ? 1 : 0;
  const bodyStartPdfPageNumber = coverOffset + frontPagesTotal + 1;

  // Allouer les pages préliminaires dans l'ordre exact choisi
  const tocPdfPages: PDFPage[] = [];
  const forewordPdfPages: PDFPage[] = [];
  let howToUsePdfPage: PDFPage | null = null;
  const earlyIndexPdfPages: PDFPage[] = [];

  if (useStructure) {
    for (const key of struct.frontOrder) {
      if (key === 'toc' && struct.toc.enabled) {
        for (let i = 0; i < tocPageCount; i++) tocPdfPages.push(pdfDoc.addPage([mmToPt(refW), mmToPt(refH)]));
      } else if (key === 'foreword' && struct.foreword.enabled) {
        for (let i = 0; i < forewordPageCount; i++) forewordPdfPages.push(pdfDoc.addPage([mmToPt(refW), mmToPt(refH)]));
      } else if (key === 'howToUse' && struct.howToUse.enabled) {
        howToUsePdfPage = pdfDoc.addPage([mmToPt(refW), mmToPt(refH)]);
      }
    }
    if (indexBeforeBook) {
      for (let i = 0; i < indexPageCount; i++) earlyIndexPdfPages.push(pdfDoc.addPage([mmToPt(refW), mmToPt(refH)]));
    }
  }

  // 2. Corps du livre (PDF importé intact OU pages BookStudio éditées)
  const pdfPages: PDFPage[] = [];
  if (useImportedPdf && doc.importedPdf) {
    const srcPdf = await PDFDocument.load(base64ToBytes(doc.importedPdf.dataBase64), { ignoreEncryption: true });
    const copiedPages = await pdfDoc.copyPages(srcPdf, srcPdf.getPageIndices());
    for (const cp of copiedPages) {
      pdfDoc.addPage(cp);
      pdfPages.push(cp);
    }
  } else {
    for (const page of selectedPages) {
      const bleedMm = options.includeBleed ? page.bleedMm : 0;
      const trimW = mmToPt(page.widthMm);
      const trimH = mmToPt(page.heightMm);
      const bleedPt = mmToPt(bleedMm);
      const pdfPage = pdfDoc.addPage([trimW + bleedPt * 2, trimH + bleedPt * 2]);
      pdfPages.push(pdfPage);
    }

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

      const activeChapter = doc.chapters.find((c) => c.title === page.activeChapterTitle);
      const hfVars = {
        page: page.displayNumber || String(page.pageNumber),
        totalPages: layout.pages.length,
        bookTitle: doc.title,
        chapterTitle: page.activeChapterTitle,
        author: doc.author,
        chapterNumber: activeChapter?.number ?? '1',
      };

      const effectiveDesign = resolveEffectivePageDesign(section, page.meta);
      if (effectiveDesign && !page.isParityBlank) {
        drawPageDesignToPdf({
          pdfPage,
          design: effectiveDesign,
          widthMm: page.widthMm,
          heightMm: page.heightMm,
          isEven: page.isEven,
          resolvedHeaderText: resolveHeaderFooterText(effectiveDesign.headerText || '{chapterTitle}', hfVars),
          pageNumberText: page.displayNumber || String(page.pageNumber),
          hideHeader: Boolean(page.meta?.hideHeader),
          hideFooter: Boolean(page.meta?.hideFooter),
          toPdfX,
          toPdfYTop,
          fontBold: fonts.sansBold,
        });
      }

      if (page.showHeader && !effectiveDesign) {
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
        if (slot.centerText) {
          const centerTxt = toWinAnsiSafe(resolveHeaderFooterText(slot.centerText, hfVars));
          const cw = fonts.sans.widthOfTextAtSize(centerTxt, slot.fontSizePt);
          pdfPage.drawText(centerTxt, {
            x: (colLeft + colRight) / 2 - cw / 2,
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

      if (page.showFooter && !effectiveDesign) {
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

      for (const el of page.elements.filter((e) => e.visible && e.wrapMode === 'behind')) {
        await drawCanvasElementToPdf(pdfDoc, pdfPage, el, toPdfX, toPdfYTop, fonts);
      }

      for (const slice of page.flowSlices) {
        const blk: FlowBlock = slice.block;
        const style = doc.styles[blk.styleId] ?? doc.styles.body;
        const fontSizePt = blk.runs[0]?.fontSizePt ?? style.fontSizePt ?? 11;
        const lineHeightMm = Math.max(3.5, ptToMm(fontSizePt) * (blk.lineHeight ?? style.lineHeight ?? 1.45));

        if (blk.type === 'callout' && blk.callout) {
          const preset = CALLOUT_PRESETS[blk.callout.variant] ?? CALLOUT_PRESETS.retenir;
          const sp = blk.callout.stylePreset;
          const ov = blk.callout.styleOverrides ?? {};
          const accentHex = ov.primaryColor || ov.accentColor || blk.callout.color || preset.defaultColor;
          const borderless = ov.borderVariant ? ov.borderVariant === 'none' : blk.callout.borderless !== false;
          const boxX = toPdfX(slice.xMm);
          const boxW = mmToPt(slice.widthMm);
          const boxH = mmToPt(slice.heightMm);
          const boxBottom = toPdfYTop(slice.yMm + slice.heightMm);
          const isWhiteBg = sp === 'badge' || sp === 'split-pill' || sp === 'minimal-shadow';
          const isWarmBg = sp === 'double-frame';
          const isSlateBg = sp === 'dotted-sheet';
          const bgFill = ov.bgColor
            ? hexToRgb(ov.bgColor)
            : isWhiteBg
            ? rgb(0.985, 0.99, 1)
            : isWarmBg
            ? hexToRgb('#FAF9F6')
            : isSlateBg
            ? hexToRgb('#F8FAFC')
            : hexToRgb(preset.bgTint, '#EFF6FF');

          pdfPage.drawRectangle({
            x: boxX,
            y: boxBottom,
            width: boxW,
            height: boxH,
            color: bgFill,
            borderColor: borderless ? undefined : hexToRgb(ov.borderColor || accentHex),
            borderWidth: borderless ? 0 : ov.borderVariant === 'thick' ? 2 : sp === 'filled' || sp === 'badge' || sp === 'header-bar' ? 1.4 : 0.9,
          });
          if (sp === 'header-bar') {
            const barH = Math.min(boxH, 18);
            pdfPage.drawRectangle({
              x: boxX,
              y: boxBottom + boxH - barH,
              width: boxW,
              height: barH,
              color: hexToRgb(accentHex),
            });
          } else if (sp === 'split-pill') {
            const barH = Math.min(boxH, 18);
            pdfPage.drawRectangle({
              x: boxX,
              y: boxBottom + boxH - barH,
              width: boxW,
              height: barH,
              color: hexToRgb(preset.bgTint, '#EFF6FF'),
            });
          } else if (sp === 'classic' || sp === 'bookmark-tab') {
            pdfPage.drawRectangle({
              x: boxX,
              y: boxBottom + boxH - 3,
              width: boxW,
              height: 3,
              color: hexToRgb(accentHex),
            });
          } else if (sp === 'double-frame' && boxW > 8 && boxH > 8) {
            if (!borderless) {
              pdfPage.drawRectangle({
                x: boxX + 2.5,
                y: boxBottom + 2.5,
                width: boxW - 5,
                height: boxH - 5,
                borderColor: hexToRgb(accentHex),
                borderWidth: 0.7,
              });
            } else {
              pdfPage.drawRectangle({ x: boxX + 6, y: boxBottom + boxH - 3, width: boxW - 12, height: 1.5, color: hexToRgb(accentHex) });
              pdfPage.drawRectangle({ x: boxX + 6, y: boxBottom + 2, width: boxW - 12, height: 1.5, color: hexToRgb(accentHex) });
            }
          } else if (sp === 'accent-left') {
            pdfPage.drawRectangle({ x: boxX + 4, y: boxBottom + 4, width: 3, height: Math.max(4, boxH - 8), color: hexToRgb(accentHex) });
          }

          const titleShiftPt = ov.iconName ? 14 : 0;
          if (ov.iconName) {
            const svgPaths = extractIconSvgPaths(ov.iconName);
            const iconBoxPt = 10;
            const iconColor = sp === 'header-bar' ? rgb(1, 1, 1) : hexToRgb(ov.iconColor || accentHex);
            for (const d of svgPaths) {
              pdfPage.drawSvgPath(d, {
                x: boxX + 10,
                y: toPdfYTop(slice.yMm + 2.2),
                scale: iconBoxPt / 24,
                borderColor: iconColor,
                borderWidth: 1.6,
              });
            }
          }
          pdfPage.drawText(toWinAnsiSafe(blk.callout.title || preset.label), {
            x: boxX + 12 + titleShiftPt,
            y: toPdfYTop(slice.yMm + 5.2),
            size: 10.5,
            font: fonts.sansBold,
            color: sp === 'header-bar' ? rgb(1, 1, 1) : sp === 'minimal-shadow' ? rgb(0.06, 0.09, 0.16) : hexToRgb(ov.titleColor || accentHex),
          });
          const showPrimaryBody = shouldRenderCalloutPrimaryBody(blk.callout.layoutVariant, blk.callout.zones);
          const bodyLines = showPrimaryBody ? (slice.lines ?? []) : [];
          let cursorY = slice.yMm + 11;
          bodyLines.forEach((ln) => {
            pdfPage.drawText(toWinAnsiSafe(ln.text), {
              x: boxX + 12,
              y: toPdfYTop(cursorY),
              size: Math.max(9.5, fontSizePt - 0.5),
              font: fonts.sans,
              color: hexToRgb(ov.textColor || theme.palette.text),
            });
            cursorY += lineHeightMm;
          });
          drawCalloutZonesAndFooterToPdf({
            pdfPage,
            zones: blk.callout.zones,
            layoutVariant: blk.callout.layoutVariant,
            footerNote: blk.callout.footerNote,
            referenceText: blk.callout.referenceText,
            startXPt: boxX + 10,
            startYMm: cursorY,
            maxYMm: slice.yMm + slice.heightMm - 2.5,
            availWidthMm: Math.max(20, slice.widthMm - 10),
            fontSizePt: Math.max(8, (ov.fontSizePt ?? fontSizePt) * 0.92),
            accentRgb: hexToRgb(accentHex),
            textRgb: hexToRgb(ov.textColor || theme.palette.text),
            opacity: 1,
            toPdfYTop,
            fonts,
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
            pdfPage.drawText(toWinAnsiSafe(entry.title), {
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
            const targetPdfPageIndex = entry.pageIndex - fromIdx;
            if (options.includeClickableToc && targetPdfPageIndex >= 0 && targetPdfPageIndex < pdfPages.length) {
              addClickablePageLink(pdfDoc, pdfPage, pdfPages[targetPdfPageIndex], [
                toPdfX(slice.xMm),
                pdfY - 3,
                toPdfX(slice.xMm + slice.widthMm),
                pdfY + 11,
              ]);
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
            const rawWMm = slice.widthMm * ((blk.image.widthPct || 70) / 100);
            const hMm = slice.heightMm - (blk.image.caption ? 7 : 0);
            const imgAspect = img.height && img.width ? img.height / img.width : hMm / Math.max(1, rawWMm);
            const wMm = Math.min(rawWMm, hMm / Math.max(0.1, imgAspect));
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

        if (blk.type === 'bibliography') {
          pdfPage.drawText(toWinAnsiSafe('Références bibliographiques'), {
            x: toPdfX(slice.xMm),
            y: toPdfYTop(slice.yMm + 6),
            size: 13,
            font: fonts.serifBold,
            color: hexToRgb(theme.palette.primary),
          });
          doc.bibliography.slice(0, 18).forEach((b, idx) => {
            pdfPage.drawText(toWinAnsiSafe(`[${b.key}] ${b.author} (${b.year}). ${b.title}`), {
              x: toPdfX(slice.xMm),
              y: toPdfYTop(slice.yMm + 13 + idx * 5.5),
              size: 9.5,
              font: fonts.sans,
              color: hexToRgb(theme.palette.text),
            });
          });
          continue;
        }

        if (blk.type === 'glossary') {
          pdfPage.drawText(toWinAnsiSafe('Glossaire'), {
            x: toPdfX(slice.xMm),
            y: toPdfYTop(slice.yMm + 6),
            size: 13,
            font: fonts.serifBold,
            color: hexToRgb(theme.palette.primary),
          });
          doc.glossary.slice(0, 18).forEach((g, idx) => {
            pdfPage.drawText(toWinAnsiSafe(`${g.term} : ${g.definition}`), {
              x: toPdfX(slice.xMm),
              y: toPdfYTop(slice.yMm + 13 + idx * 5.5),
              size: 9.5,
              font: fonts.sans,
              color: hexToRgb(theme.palette.text),
            });
          });
          continue;
        }

        if (blk.type === 'index') {
          pdfPage.drawText(toWinAnsiSafe('Index alphabétique'), {
            x: toPdfX(slice.xMm),
            y: toPdfYTop(slice.yMm + 6),
            size: 13,
            font: fonts.serifBold,
            color: hexToRgb(theme.palette.primary),
          });
          inlineAlphaIndex.slice(0, 20).forEach((item, idx) => {
            pdfPage.drawText(toWinAnsiSafe(`${item.term} ........ ${item.pages.join(', ')}`), {
              x: toPdfX(slice.xMm),
              y: toPdfYTop(slice.yMm + 13 + idx * 5.2),
              size: 9,
              font: fonts.sans,
              color: hexToRgb(theme.palette.text),
            });
          });
          continue;
        }

        const align = blk.align ?? style.align ?? 'left';
        const lines = slice.lines ?? [{ text: getPlainTextFromRuns(blk.runs), charStart: 0, charEnd: 0 }];
        const indentLeft = (blk.leftIndentMm ?? 0) + (blk.type === 'list-item' ? 6 : 0);

        lines.forEach((ln, idx) => {
          const linePlain = toWinAnsiSafe(ln.text);
          if (!linePlain) return;
          const lineYMm = slice.yMm + ptToMm(fontSizePt) + idx * lineHeightMm;
          const baseLineY = toPdfYTop(lineYMm);
          const firstIndent = idx === 0 && slice.isFirstSlice ? (blk.firstLineIndentMm ?? style.firstLineIndentMm ?? 0) : 0;

          const lineRuns =
            ln.charEnd > ln.charStart
              ? sliceRunsByCharRange(blk.runs, ln.charStart, ln.charEnd)
              : blk.runs;
          const segments = (lineRuns.length > 0 ? lineRuns : [{ text: ln.text }]).map((seg) => {
            const segBold = Boolean(style.bold || seg.bold || blk.type === 'heading');
            const segItalic = Boolean(style.italic || seg.italic);
            const segFont = pickFont(seg.fontFamily || style.fontFamily, segBold, segItalic, fonts);
            const segSize = seg.fontSizePt ?? fontSizePt;
            const segTxt = toWinAnsiSafe(seg.text.replace(/\n/g, ''));
            const segWidth = segTxt ? segFont.widthOfTextAtSize(segTxt, segSize) : 0;
            return {
              seg,
              segFont,
              segSize,
              segTxt,
              segWidth,
              segColor: hexToRgb(seg.color || style.color, '#1E293B'),
            };
          });

          const totalTw = segments.reduce((acc, s) => acc + s.segWidth, 0);
          let curX = toPdfX(slice.xMm + indentLeft + firstIndent);
          const maxW = mmToPt(slice.widthMm - indentLeft);
          if (align === 'center') {
            curX = toPdfX(slice.xMm + indentLeft) + Math.max(0, (maxW - totalTw) / 2);
          } else if (align === 'right') {
            curX = toPdfX(slice.xMm + indentLeft) + Math.max(0, maxW - totalTw);
          }

          if (idx === 0 && slice.isFirstSlice && blk.type === 'list-item') {
            const marker = toWinAnsiSafe(listMarkers[blk.id] || '-');
            pdfPage.drawText(marker, {
              x: toPdfX(slice.xMm + 1),
              y: baseLineY,
              size: fontSizePt,
              font: fonts.sansBold,
              color: hexToRgb(blk.runs[0]?.color || style.color, '#1E293B'),
            });
          }

          for (const item of segments) {
            if (!item.segTxt) continue;
            pdfPage.drawText(item.segTxt, {
              x: curX,
              y: baseLineY,
              size: item.segSize,
              font: item.segFont,
              color: item.segColor,
            });
            if (item.seg.underline) {
              pdfPage.drawLine({
                start: { x: curX, y: baseLineY - 1.5 },
                end: { x: curX + item.segWidth, y: baseLineY - 1.5 },
                thickness: Math.max(0.6, item.segSize * 0.065),
                color: item.segColor,
              });
            }
            if (item.seg.strike) {
              pdfPage.drawLine({
                start: { x: curX, y: baseLineY + item.segSize * 0.3 },
                end: { x: curX + item.segWidth, y: baseLineY + item.segSize * 0.3 },
                thickness: Math.max(0.6, item.segSize * 0.065),
                color: item.segColor,
              });
            }
            curX += item.segWidth;
          }
        });
      }

      // Notes de bas de page ou de marge sur cette page PDF
      const pageBlockIds = new Set(page.flowSlices.map((s) => s.block.id));
      const pdfPageFootnotes = doc.footnotes.filter((fn) => pageBlockIds.has(fn.blockId));
      if (pdfPageFootnotes.length > 0) {
        const fnSize = 7.5;
        if (doc.footnotePlacement === 'margin') {
          const onLeftMargin = page.isEven && section.mirrorMargins;
          const fnX = onLeftMargin ? 3 : page.widthMm - page.rightMarginMm + 2;
          const baseBottomMm = page.bottomMarginMm + (effectiveDesign ? 14 : 9);
          pdfPageFootnotes.forEach((fn, fIdx) => {
            const lineY = toPdfYTop(page.heightMm - baseBottomMm - (pdfPageFootnotes.length - 1 - fIdx) * 3.8);
            pdfPage.drawText(toWinAnsiSafe(`${fn.number}. ${fn.text}`).slice(0, 42), {
              x: toPdfX(fnX),
              y: lineY,
              size: 6.8,
              font: fonts.sans,
              color: hexToRgb('#475569'),
            });
          });
        } else {
          const baseBottomMm = page.bottomMarginMm + (effectiveDesign ? 13 : 7);
          const ruleY = toPdfYTop(page.heightMm - baseBottomMm - pdfPageFootnotes.length * 3.8 - 1.5);
          pdfPage.drawLine({
            start: { x: toPdfX(page.leftMarginMm), y: ruleY },
            end: { x: toPdfX(page.widthMm - page.rightMarginMm), y: ruleY },
            thickness: 0.5,
            color: hexToRgb('#CBD5E1'),
          });
          pdfPageFootnotes.forEach((fn, fIdx) => {
            const lineY = toPdfYTop(page.heightMm - baseBottomMm - (pdfPageFootnotes.length - 1 - fIdx) * 3.8);
            pdfPage.drawText(toWinAnsiSafe(`${fn.number}. ${fn.text}`), {
              x: toPdfX(page.leftMarginMm),
              y: lineY,
              size: fnSize,
              font: fonts.sans,
              color: hexToRgb('#475569'),
            });
          });
        }
      }

      for (const el of page.elements.filter((e) => e.visible && e.wrapMode !== 'behind')) {
        await drawCanvasElementToPdf(pdfDoc, pdfPage, el, toPdfX, toPdfYTop, fonts);
      }
    }
  }

  // Remplir maintenant les pages préliminaires avec les liens exacts vers pdfPages
  if (tocPdfPages.length > 0) {
    renderTocPages(
      pdfDoc,
      tocPdfPages,
      tocEntries,
      struct,
      refW,
      refH,
      bodyStartPdfPageNumber,
      pdfPages,
      options.includeClickableToc,
      fonts,
      theme.palette.primary
    );
  }
  if (forewordPdfPages.length > 0) {
    renderForewordPages(forewordPdfPages, forewordChunks, struct, refW, refH, fonts, theme.palette.primary);
  }
  if (howToUsePdfPage) {
    renderHowToUsePage(howToUsePdfPage, struct, refW, refH, fonts, theme.palette.primary);
  }

  // 3. Index (après le corps du livre par défaut, avant la 4e de couverture)
  if (indexPageCount > 0) {
    const idxPages = indexBeforeBook
      ? earlyIndexPdfPages
      : Array.from({ length: indexPageCount }, () => pdfDoc.addPage([mmToPt(refW), mmToPt(refH)]));
    renderIndexPages(idxPages, indexEntries, struct, refW, refH, bodyStartPdfPageNumber, fonts, theme.palette.primary);
  }

  // 4. Couverture de fin du livre (4e de couverture) tout à la fin après le livre
  if (includeBackCover) {
    await renderBackCoverPage(pdfDoc, doc, refW, refH, fonts);
  }

  return await pdfDoc.save({
    useObjectStreams: options.preset === 'compressed' || options.preset === 'web',
  });
}

function drawCalloutZonesAndFooterToPdf(params: {
  pdfPage: PDFPage;
  zones: EditorialZoneItem[] | undefined;
  layoutVariant: EditorialLayoutVariant | undefined;
  footerNote?: string;
  referenceText?: string;
  startXPt: number;
  startYMm: number;
  maxYMm: number;
  availWidthMm: number;
  fontSizePt: number;
  accentRgb: ReturnType<typeof rgb>;
  textRgb: ReturnType<typeof rgb>;
  opacity: number;
  toPdfYTop: (y: number) => number;
  fonts: { sans: PDFFont; sansBold: PDFFont; serifItalic: PDFFont };
}) {
  const {
    pdfPage,
    zones,
    layoutVariant,
    footerNote,
    referenceText,
    startXPt,
    startYMm,
    maxYMm,
    availWidthMm,
    fontSizePt,
    accentRgb,
    textRgb,
    opacity,
    toPdfYTop,
    fonts,
  } = params;

  let curY = startYMm;
  const lineStepMm = Math.max(3.6, ptToMm(fontSizePt) * 1.35);

  if (zones && zones.length > 0) {
    zones.forEach((z, idx) => {
      if (curY >= maxYMm) return;
      const cleanLbl = (z.label || '')
        .replace(/^\s*(?:\d+[.)\-:]|[IVXLC]+\.)\s*/i, '')
        .replace(/\s*:+\s*$/, '')
        .trim();
      const contentStr = (z.content || '').replace(/^\s*\d+[.)\-]\s*/, '');

      const isChecklist = layoutVariant === 'checklist';
      const isQcm = layoutVariant === 'qcm';
      const isTimeline = layoutVariant === 'timeline';

      const badgeCenterX = startXPt + 5.5;
      const badgeCenterY = toPdfYTop(curY - 1.1);
      if (isChecklist) {
        pdfPage.drawRectangle({
          x: startXPt + 1,
          y: badgeCenterY - 4,
          width: 8,
          height: 8,
          borderColor: accentRgb,
          borderWidth: 0.9,
          borderOpacity: opacity,
        });
      } else if (isQcm) {
        pdfPage.drawRectangle({
          x: startXPt + 0.5,
          y: badgeCenterY - 4.5,
          width: 10,
          height: 9,
          borderColor: accentRgb,
          borderWidth: 0.8,
          borderOpacity: opacity,
        });
        const letter = cleanLbl || String.fromCharCode(65 + idx);
        pdfPage.drawText(toWinAnsiSafe(letter.slice(0, 2)), {
          x: startXPt + 3.2,
          y: badgeCenterY - 2.6,
          size: Math.max(7, fontSizePt - 1),
          font: fonts.sansBold,
          color: accentRgb,
          opacity,
        });
      } else if (isTimeline) {
        pdfPage.drawCircle({
          x: badgeCenterX,
          y: badgeCenterY,
          size: 2.5,
          color: accentRgb,
          opacity,
        });
      } else {
        pdfPage.drawCircle({
          x: badgeCenterX,
          y: badgeCenterY,
          size: 5,
          color: accentRgb,
          opacity,
        });
        const numStr = String(idx + 1);
        pdfPage.drawText(numStr, {
          x: badgeCenterX - (numStr.length > 1 ? 3.4 : 1.9),
          y: badgeCenterY - 2.4,
          size: 7,
          font: fonts.sansBold,
          color: rgb(1, 1, 1),
          opacity,
        });
      }

      const textOffsetPt = 16;
      const labelPrefix = !isQcm && cleanLbl ? `${cleanLbl} : ` : '';
      const fullLine = `${labelPrefix}${contentStr}`;
      const wrapped = wrapTextToLines(
        fullLine,
        Math.max(15, availWidthMm - 7),
        fontSizePt
      );

      wrapped.forEach((wl, lineIdx) => {
        if (curY >= maxYMm) return;
        const yTop = toPdfYTop(curY);
        if (lineIdx === 0 && labelPrefix && wl.text.startsWith(labelPrefix)) {
          const safeLbl = toWinAnsiSafe(labelPrefix);
          pdfPage.drawText(safeLbl, {
            x: startXPt + textOffsetPt,
            y: yTop,
            size: fontSizePt,
            font: fonts.sansBold,
            color: accentRgb,
            opacity,
          });
          const lblWidth = fonts.sansBold.widthOfTextAtSize(safeLbl, fontSizePt);
          const rest = wl.text.slice(labelPrefix.length);
          if (rest) {
            pdfPage.drawText(toWinAnsiSafe(rest), {
              x: startXPt + textOffsetPt + lblWidth,
              y: yTop,
              size: fontSizePt,
              font: fonts.sans,
              color: textRgb,
              opacity,
            });
          }
        } else {
          pdfPage.drawText(toWinAnsiSafe(wl.text), {
            x: startXPt + textOffsetPt,
            y: yTop,
            size: fontSizePt,
            font: fonts.sans,
            color: textRgb,
            opacity,
          });
        }
        curY += lineStepMm;
      });
      curY += 1.2;
    });
  }

  const footerTxt = [referenceText, footerNote].filter(Boolean).join(' · ');
  if (footerTxt && curY < maxYMm + 1) {
    pdfPage.drawText(toWinAnsiSafe(footerTxt), {
      x: startXPt + 2,
      y: toPdfYTop(Math.min(maxYMm, curY + 0.5)),
      size: 7.5,
      font: fonts.serifItalic,
      color: rgb(0.39, 0.45, 0.55),
      opacity,
    });
  }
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
        color: cell.bgColor ? hexToRgb(cell.bgColor) : isHeader ? rgb(0.92, 0.94, 0.98) : rgb(1, 1, 1),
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
  fonts: PdfFontPack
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
    const fillOpacity = el.fillOpacity ?? 1;
    const hasFill = Boolean(el.fillColor && el.fillColor !== 'transparent' && fillOpacity > 0);
    const fill = hasFill ? hexToRgb(el.fillColor) : undefined;
    const bw = el.strokeWidthPt ?? 1;
    const hasStroke = Boolean(el.strokeColor && el.strokeColor !== 'transparent' && bw > 0);
    const stroke = hasStroke ? hexToRgb(el.strokeColor) : undefined;
    const dash = el.strokeStyle === 'dashed' ? [6, 4] : el.strokeStyle === 'dotted' ? [2, 3] : undefined;

    if (el.shapeData.shapeKind === 'circle' || el.shapeData.shapeKind === 'ellipse') {
      pdfPage.drawEllipse({
        x: x + w / 2,
        y: y + h / 2,
        xScale: w / 2,
        yScale: h / 2,
        color: fill,
        opacity: opacity * fillOpacity,
        borderColor: stroke,
        borderWidth: hasStroke ? bw : 0,
        borderOpacity: opacity,
        borderDashArray: dash,
      });
    } else {
      pdfPage.drawRectangle({
        x,
        y,
        width: w,
        height: h,
        color: fill,
        opacity: opacity * fillOpacity,
        borderColor: stroke,
        borderWidth: hasStroke ? bw : 0,
        borderOpacity: opacity,
        borderDashArray: dash,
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
    const fillOpacity = el.fillOpacity ?? 1;
    const hasFill = Boolean(el.fillColor && el.fillColor !== 'transparent' && fillOpacity > 0);
    const bw = el.strokeWidthPt ?? 0;
    const hasStroke = Boolean(el.strokeColor && el.strokeColor !== 'transparent' && bw > 0);
    const dash = el.strokeStyle === 'dashed' ? [6, 4] : el.strokeStyle === 'dotted' ? [2, 3] : undefined;
    if (hasFill || hasStroke) {
      pdfPage.drawRectangle({
        x,
        y,
        width: w,
        height: h,
        color: hasFill ? hexToRgb(el.fillColor) : undefined,
        opacity: opacity * fillOpacity,
        borderColor: hasStroke ? hexToRgb(el.strokeColor) : undefined,
        borderWidth: hasStroke ? bw : 0,
        borderOpacity: opacity,
        borderDashArray: dash,
      });
    }
    const text = getPlainTextFromRuns(el.textData.runs);
    if (!text) return;
    const fontSizePt = el.textData.runs[0]?.fontSizePt ?? 11;
    const lines = wrapTextToLines(text, Math.max(15, el.widthMm - el.textData.paddingMm * 2), fontSizePt);
    const lineH = ptToMm(fontSizePt) * (el.textData.lineHeight || 1.4);
    lines.forEach((ln, idx) => {
      if (!ln.text) return;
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
    const preset = CALLOUT_PRESETS[el.calloutData.variant] ?? CALLOUT_PRESETS.retenir;
    const sp = el.calloutData.stylePreset;
    const ov = el.calloutData.styleOverrides ?? {};
    const accent = hexToRgb(ov.primaryColor || ov.accentColor || el.calloutData.color || preset.defaultColor);
    const bodySize = ov.fontSizePt ?? el.calloutData.fontSizePt ?? 10;
    const fillOpacity = ov.bgOpacity ?? el.fillOpacity ?? 1;
    const borderless = ov.borderVariant
      ? ov.borderVariant === 'none'
      : el.strokeColor === 'transparent' ||
        el.strokeWidthPt === 0 ||
        (!el.strokeColor && el.strokeWidthPt === undefined);
    const hasExplicitStroke = !borderless && (ov.borderColor || (el.strokeColor && el.strokeColor !== 'transparent'));
    const strokeRgb = hasExplicitStroke ? hexToRgb(ov.borderColor || el.strokeColor) : accent;
    const strokeW = borderless ? 0 : ov.borderVariant === 'thick' ? 2.2 : el.strokeWidthPt ?? 1.4;
    const isWhiteBg = sp === 'badge' || sp === 'split-pill' || sp === 'minimal-shadow';
    const isWarmBg = sp === 'double-frame';
    const isSlateBg = sp === 'dotted-sheet';
    const bgColor = ov.bgColor
      ? hexToRgb(ov.bgColor)
      : el.fillColor === 'transparent'
      ? undefined
      : el.fillColor
      ? hexToRgb(el.fillColor)
      : isWhiteBg
      ? rgb(0.985, 0.99, 1)
      : isWarmBg
      ? hexToRgb('#FAF9F6')
      : isSlateBg
      ? hexToRgb('#F8FAFC')
      : hexToRgb(preset.bgTint);
    pdfPage.drawRectangle({
      x,
      y,
      width: w,
      height: h,
      color: bgColor,
      opacity: opacity * fillOpacity,
      borderColor: borderless ? undefined : strokeRgb,
      borderWidth: strokeW,
      borderOpacity: opacity,
    });
    if (sp === 'header-bar') {
      const barH = Math.min(h, 18);
      pdfPage.drawRectangle({
        x,
        y: y + h - barH,
        width: w,
        height: barH,
        color: accent,
        opacity,
      });
    } else if (sp === 'split-pill') {
      const barH = Math.min(h, 18);
      pdfPage.drawRectangle({
        x,
        y: y + h - barH,
        width: w,
        height: barH,
        color: hexToRgb(preset.bgTint, '#EFF6FF'),
        opacity,
      });
    } else if (sp === 'classic' || sp === 'bookmark-tab') {
      pdfPage.drawRectangle({ x, y: y + h - 3, width: w, height: 3, color: accent, opacity });
    } else if (sp === 'double-frame' && w > 8 && h > 8) {
      if (!borderless) {
        pdfPage.drawRectangle({
          x: x + 2.5,
          y: y + 2.5,
          width: w - 5,
          height: h - 5,
          borderColor: strokeRgb,
          borderWidth: 0.7,
          borderOpacity: opacity,
        });
      } else {
        pdfPage.drawRectangle({ x: x + 6, y: y + h - 3, width: w - 12, height: 1.5, color: accent, opacity });
        pdfPage.drawRectangle({ x: x + 6, y: y + 2, width: w - 12, height: 1.5, color: accent, opacity });
      }
    } else if (sp === 'accent-left') {
      pdfPage.drawRectangle({ x: x + 4, y: y + 4, width: 3, height: Math.max(4, h - 8), color: accent, opacity });
    }
    const titleShiftPt = ov.iconName ? 14 : 0;
    if (ov.iconName) {
      const svgPaths = extractIconSvgPaths(ov.iconName);
      const iconBoxPt = 10;
      const iconColor = sp === 'header-bar' ? rgb(1, 1, 1) : ov.iconColor ? hexToRgb(ov.iconColor) : accent;
      for (const d of svgPaths) {
        pdfPage.drawSvgPath(d, {
          x: x + 10,
          y: toPdfYTop(el.yMm + 2.2),
          scale: iconBoxPt / 24,
          borderColor: iconColor,
          borderWidth: 1.6,
          borderOpacity: opacity,
        });
      }
    }
    pdfPage.drawText(toWinAnsiSafe(el.calloutData.title || preset.label), {
      x: x + 10 + titleShiftPt,
      y: toPdfYTop(el.yMm + 5.2),
      size: Math.max(9.5, bodySize * 1.05),
      font: fonts.sansBold,
      color: sp === 'header-bar' ? rgb(1, 1, 1) : sp === 'minimal-shadow' ? rgb(0.06, 0.09, 0.16) : ov.titleColor ? hexToRgb(ov.titleColor) : accent,
    });
    const showPrimaryBody = shouldRenderCalloutPrimaryBody(el.calloutData.layoutVariant, el.calloutData.zones);
    const lines = showPrimaryBody
      ? wrapTextToLines(getPlainTextFromRuns(el.calloutData.runs), Math.max(15, el.widthMm - 8), bodySize)
      : [];
    let curY = el.yMm + 11;
    lines.forEach((ln) => {
      pdfPage.drawText(toWinAnsiSafe(ln.text), {
        x: x + 10,
        y: toPdfYTop(curY),
        size: bodySize,
        font: fonts.sans,
        color: ov.textColor ? hexToRgb(ov.textColor) : rgb(0.12, 0.16, 0.22),
      });
      curY += 4.6;
    });
    drawCalloutZonesAndFooterToPdf({
      pdfPage,
      zones: el.calloutData.zones,
      layoutVariant: el.calloutData.layoutVariant,
      footerNote: el.calloutData.footerNote,
      referenceText: el.calloutData.referenceText,
      startXPt: x + 10,
      startYMm: curY,
      maxYMm: el.yMm + el.heightMm - 2.5,
      availWidthMm: Math.max(15, el.widthMm - 10),
      fontSizePt: Math.max(8, bodySize * 0.92),
      accentRgb: accent,
      textRgb: ov.textColor ? hexToRgb(ov.textColor) : rgb(0.15, 0.2, 0.28),
      opacity,
      toPdfYTop,
      fonts,
    });
    return;
  }

  if (el.type === 'custom-component' && el.customComponentData) {
    const cd = el.customComponentData;
    pdfPage.drawRectangle({
      x,
      y,
      width: w,
      height: h,
      color: hexToRgb(cd.bgColor || '#FFFFFF'),
      opacity,
      borderColor: cd.borderWidthPx > 0 ? hexToRgb(cd.borderColor || cd.accentColor) : undefined,
      borderWidth: cd.borderWidthPx > 0 ? Math.min(3, cd.borderWidthPx * 0.75) : 0,
    });
    cd.elements.forEach((item) => {
      const ix = x + (item.xPct / 100) * w;
      const iy = y + h - ((item.yPct + item.hPct) / 100) * h;
      const iw = (item.wPct / 100) * w;
      const ih = (item.hPct / 100) * h;
      if (item.kind === 'shape' || item.kind === 'color-zone' || item.kind === 'line') {
        pdfPage.drawRectangle({
          x: ix,
          y: iy,
          width: Math.max(2, iw),
          height: Math.max(1.5, ih),
          color: hexToRgb(item.bgColor || cd.accentColor || '#EFF6FF'),
          opacity: opacity * (item.opacity ?? 1),
        });
      } else {
        const val = (item.fieldConfig?.key && cd.fieldValues?.[item.fieldConfig.key]) || item.text || item.name;
        pdfPage.drawText(toWinAnsiSafe(val), {
          x: ix + 2,
          y: iy + Math.max(2, ih - 10),
          size: Math.max(7.5, Math.min(14, item.fontSizePt ?? 9.5)),
          font: item.bold || item.kind === 'title' ? fonts.sansBold : fonts.sans,
          color: hexToRgb(item.color || '#1E293B'),
        });
      }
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

  if (el.type === 'equation' && el.equationData) {
    const fillOpacity = el.fillOpacity ?? 1;
    const hasFill = Boolean(el.fillColor && el.fillColor !== 'transparent' && fillOpacity > 0);
    pdfPage.drawRectangle({
      x,
      y,
      width: w,
      height: h,
      color: hasFill ? hexToRgb(el.fillColor, '#F8FAFC') : rgb(0.97, 0.98, 1),
      opacity: opacity * fillOpacity,
      borderColor: el.strokeColor && el.strokeColor !== 'transparent' ? hexToRgb(el.strokeColor, '#CBD5E1') : undefined,
      borderWidth: el.strokeWidthPt && el.strokeColor !== 'transparent' ? el.strokeWidthPt : 0.6,
    });
    pdfPage.drawText(toWinAnsiSafe(el.equationData.latex), {
      x: x + 10,
      y: y + h / 2 - 4,
      size: el.equationData.fontSizePt || 11,
      font: fonts.mono,
      color: hexToRgb(el.equationData.color, '#0F172A'),
    });
    return;
  }

  if (el.type === 'barcode' && el.barcodeData) {
    pdfPage.drawRectangle({
      x,
      y,
      width: w,
      height: h,
      color: rgb(1, 1, 1),
      borderColor: hexToRgb('#CBD5E1'),
      borderWidth: 0.7,
    });
    const clean = (el.barcodeData.isbn || '9782123456789').replace(/[^0-9X]/gi, '') || '9782123456789';
    const barsCount = 26;
    const innerW = Math.max(20, w - 16);
    const barStep = innerW / barsCount;
    const barBottom = el.barcodeData.showText ? y + 14 : y + 6;
    const barHeight = Math.max(8, h - (el.barcodeData.showText ? 22 : 12));
    for (let i = 0; i < barsCount; i++) {
      const ch = clean.charCodeAt(i % clean.length);
      const bwBar = Math.max(0.8, ((ch + i) % 3 === 0 ? 1.8 : 0.9));
      pdfPage.drawRectangle({
        x: x + 8 + i * barStep,
        y: barBottom,
        width: Math.min(bwBar, barStep * 0.75),
        height: barHeight,
        color: rgb(0.05, 0.08, 0.14),
      });
    }
    if (el.barcodeData.showText) {
      const label = toWinAnsiSafe(
        `ISBN ${el.barcodeData.isbn}${el.barcodeData.price ? `  |  ${el.barcodeData.price}` : ''}`
      );
      pdfPage.drawText(label, {
        x: x + 8,
        y: y + 4,
        size: 7.5,
        font: fonts.mono,
        color: rgb(0.1, 0.14, 0.2),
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
    return;
  }

  if (el.type === 'icon' && el.iconData) {
    const fillOpacity = el.fillOpacity ?? 1;
    const hasFill = Boolean(el.fillColor && el.fillColor !== 'transparent' && fillOpacity > 0);
    const bw = el.strokeWidthPt ?? 0;
    const hasStroke = Boolean(el.strokeColor && el.strokeColor !== 'transparent' && bw > 0);
    const dash = el.strokeStyle === 'dashed' ? [6, 4] : el.strokeStyle === 'dotted' ? [2, 3] : undefined;

    if (hasFill || hasStroke) {
      const isRound = (el.borderRadiusMm ?? 0) >= Math.min(el.widthMm, el.heightMm) * 0.45;
      if (isRound) {
        pdfPage.drawEllipse({
          x: x + w / 2,
          y: y + h / 2,
          xScale: w / 2,
          yScale: h / 2,
          color: hasFill ? hexToRgb(el.fillColor) : undefined,
          opacity: opacity * fillOpacity,
          borderColor: hasStroke ? hexToRgb(el.strokeColor) : undefined,
          borderWidth: hasStroke ? bw : 0,
          borderOpacity: opacity,
          borderDashArray: dash,
        });
      } else {
        pdfPage.drawRectangle({
          x,
          y,
          width: w,
          height: h,
          color: hasFill ? hexToRgb(el.fillColor) : undefined,
          opacity: opacity * fillOpacity,
          borderColor: hasStroke ? hexToRgb(el.strokeColor) : undefined,
          borderWidth: hasStroke ? bw : 0,
          borderOpacity: opacity,
          borderDashArray: dash,
        });
      }
    }

    const padRatio = hasFill || hasStroke ? 0.16 : 0;
    const innerW = Math.max(4, w * (1 - padRatio * 2));
    const innerH = Math.max(4, h * (1 - padRatio * 2));
    const boxSize = Math.min(innerW, innerH);
    const scale = boxSize / 24;
    const iconX = x + (w - boxSize) / 2;
    const iconTopY = y + h - (h - boxSize) / 2;
    const iconColor = hexToRgb(el.iconData.color, '#2E6F40');
    const strokeWidth = el.iconData.strokeWidth ?? 2;
    const svgPaths = extractIconSvgPaths(el.iconData.name);

    for (const d of svgPaths) {
      pdfPage.drawSvgPath(d, {
        x: iconX,
        y: iconTopY,
        scale,
        borderColor: iconColor,
        borderWidth: strokeWidth,
        borderOpacity: opacity,
        borderLineCap: LineCapStyle.Round,
      });
    }
  }
}

export function pdfBytesToBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes.slice().buffer], { type: 'application/pdf' });
}
