import { rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { PageDesignConfig } from '../model/types';
import { mmToPt } from '../layout/units';

function parseHexRgb(hex: string | undefined, fallback = '#0A6E44') {
  const raw = (hex || fallback).replace('#', '').trim();
  const norm =
    raw.length === 3
      ? raw
          .split('')
          .map((c) => c + c)
          .join('')
      : raw.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(norm, 16);
  if (Number.isNaN(num)) return rgb(0.04, 0.43, 0.27);
  return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255);
}

function toWinAnsiSafeLocal(text: string): string {
  return text
    .replace(/\u00A0|\u202F/g, ' ')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/—|–/g, '-')
    .replace(/•|·/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF€ŒœŠšŽžŸƒˆ˜‘’‚“”„†‡…‰‹›™]/g, '?');
}

function drawRuleToPdf(
  page: PDFPage,
  style: PageDesignConfig['topRuleStyle'],
  yMm: number,
  x1Mm: number,
  x2Mm: number,
  primaryHex: string,
  secondaryHex: string,
  accentStart: 'left' | 'right',
  toX: (xMm: number) => number,
  toYTop: (yMm: number) => number
) {
  if (style === 'none' || x2Mm <= x1Mm + 6) return;
  const primary = parseHexRgb(primaryHex);
  const secondary = parseHexRgb(secondaryHex, '#F59E0B');
  const y = toYTop(yMm);
  const span = x2Mm - x1Mm;
  const accentLen = Math.min(24, span * 0.2);

  if (style === 'solid' || style === 'tapered') {
    page.drawLine({
      start: { x: toX(x1Mm), y },
      end: { x: toX(x2Mm), y },
      thickness: mmToPt(0.55),
      color: primary,
    });
    if (style === 'tapered') {
      page.drawCircle({ x: toX((x1Mm + x2Mm) / 2), y, size: mmToPt(0.95), color: secondary });
    }
    return;
  }

  if (style === 'dual-tone') {
    if (accentStart === 'left') {
      const split = x1Mm + accentLen;
      page.drawLine({ start: { x: toX(x1Mm), y }, end: { x: toX(split), y }, thickness: mmToPt(0.75), color: secondary });
      page.drawLine({ start: { x: toX(split + 0.8), y }, end: { x: toX(x2Mm), y }, thickness: mmToPt(0.55), color: primary });
    } else {
      const split = x2Mm - accentLen;
      page.drawLine({ start: { x: toX(x1Mm), y }, end: { x: toX(split), y }, thickness: mmToPt(0.55), color: primary });
      page.drawLine({ start: { x: toX(split + 0.8), y }, end: { x: toX(x2Mm), y }, thickness: mmToPt(0.75), color: secondary });
    }
    return;
  }

  if (style === 'dot-ended') {
    page.drawLine({ start: { x: toX(x1Mm + 2), y }, end: { x: toX(x2Mm - 2), y }, thickness: mmToPt(0.55), color: primary });
    page.drawCircle({ x: toX(x1Mm + 1.2), y, size: mmToPt(1.05), color: primary });
    page.drawCircle({ x: toX(x2Mm - 1.2), y, size: mmToPt(1.05), color: secondary });
    return;
  }

  if (style === 'double-hairline') {
    page.drawLine({ start: { x: toX(x1Mm), y: toYTop(yMm - 0.75) }, end: { x: toX(x2Mm), y: toYTop(yMm - 0.75) }, thickness: mmToPt(0.45), color: primary });
    page.drawLine({ start: { x: toX(x1Mm + 3), y: toYTop(yMm + 0.65) }, end: { x: toX(x2Mm - 3), y: toYTop(yMm + 0.65) }, thickness: mmToPt(0.35), color: secondary });
    return;
  }

  if (style === 'dashed-accent' || style === 'morse-cadence') {
    page.drawLine({
      start: { x: toX(x1Mm), y },
      end: { x: toX(x2Mm), y },
      thickness: mmToPt(style === 'morse-cadence' ? 0.65 : 0.55),
      color: primary,
      dashArray:
        style === 'morse-cadence'
          ? [mmToPt(4.8), mmToPt(1.5), mmToPt(1.1), mmToPt(1.5)]
          : [mmToPt(2.2), mmToPt(1.8)],
    });
    return;
  }

  if (style === 'thick-thin-step') {
    const outerSpan = Math.min(34, span * 0.24);
    page.drawLine({ start: { x: toX(x1Mm), y }, end: { x: toX(x1Mm + outerSpan), y }, thickness: mmToPt(1.3), color: primary });
    page.drawLine({ start: { x: toX(x1Mm + outerSpan + 1), y }, end: { x: toX(x2Mm - outerSpan - 1), y }, thickness: mmToPt(0.45), color: secondary });
    page.drawLine({ start: { x: toX(x2Mm - outerSpan), y }, end: { x: toX(x2Mm), y }, thickness: mmToPt(1.3), color: primary });
    return;
  }

  if (style === 'triple-bar') {
    page.drawLine({ start: { x: toX(x1Mm), y: toYTop(yMm - 1.1) }, end: { x: toX(x2Mm), y: toYTop(yMm - 1.1) }, thickness: mmToPt(0.4), color: primary });
    page.drawLine({ start: { x: toX(x1Mm + 2), y }, end: { x: toX(x2Mm - 2), y }, thickness: mmToPt(0.55), color: secondary });
    page.drawLine({ start: { x: toX(x1Mm), y: toYTop(yMm + 1.1) }, end: { x: toX(x2Mm), y: toYTop(yMm + 1.1) }, thickness: mmToPt(0.4), color: primary });
    return;
  }

  if (style === 'scallop-wave' || style === 'zigzag-tooth') {
    page.drawLine({ start: { x: toX(x1Mm), y }, end: { x: toX(x2Mm), y }, thickness: mmToPt(0.55), color: primary });
    page.drawLine({
      start: { x: toX(x1Mm + 2), y: toYTop(yMm + 1.1) },
      end: { x: toX(x2Mm - 2), y: toYTop(yMm + 1.1) },
      thickness: mmToPt(0.35),
      color: secondary,
      dashArray: [mmToPt(2), mmToPt(2)],
    });
    return;
  }

  // split-center
  const gap = Math.min(44, span * 0.34);
  const cx = (x1Mm + x2Mm) / 2;
  page.drawLine({ start: { x: toX(x1Mm), y }, end: { x: toX(cx - gap / 2), y }, thickness: mmToPt(0.55), color: primary });
  page.drawLine({ start: { x: toX(cx + gap / 2), y }, end: { x: toX(x2Mm), y }, thickness: mmToPt(0.55), color: primary });
}

export function drawPageDesignToPdf(params: {
  pdfPage: PDFPage;
  design: PageDesignConfig;
  widthMm: number;
  heightMm: number;
  isEven: boolean;
  resolvedHeaderText: string;
  pageNumberText: string;
  hideHeader?: boolean;
  hideFooter?: boolean;
  toPdfX: (xMm: number) => number;
  toPdfYTop: (yMm: number) => number;
  fontBold: PDFFont;
}) {
  const {
    pdfPage,
    design,
    widthMm,
    heightMm,
    isEven,
    resolvedHeaderText,
    pageNumberText,
    hideHeader = false,
    hideFooter = false,
    toPdfX,
    toPdfYTop,
    fontBold,
  } = params;

  if (!design.enabled) return;

  const primary = parseHexRgb(design.primaryColor);
  const secondary = parseHexRgb(design.secondaryColor, '#F59E0B');
  const accent = parseHexRgb(design.accentColor, '#10B981');
  const textWhite = rgb(1, 1, 1);
  const headerTextColor =
    design.headerBadgeStyle === 'pill-solid' ||
    design.headerBadgeStyle === 'banner-ribbon' ||
    design.headerBadgeStyle === 'tag-tab' ||
    design.headerBadgeStyle === 'hexagon-crest'
      ? parseHexRgb(design.textColor, '#FFFFFF')
      : primary;

  const topY = 7.5;
  const botY = heightMm - 7.5;
  const marginH = 11.5;
  const outerIsLeft = design.evenOddMirror ? isEven : true;
  const ox = outerIsLeft ? 0 : widthMm;
  const dirX = outerIsLeft ? 1 : -1;

  // 1. Ornements d'angle compacts (jamais dans les flancs)
  if (design.cornerStyle === 'quarter-circle' || design.cornerStyle === 'concentric-arc') {
    const r = 9;
    const path = `M 0 0 L ${dirX * r} 0 A ${r} ${r} 0 0 ${outerIsLeft ? 1 : 0} 0 ${r} Z`;
    pdfPage.drawSvgPath(path, {
      x: toPdfX(ox),
      y: toPdfYTop(0),
      scale: mmToPt(1),
      color: design.cornerStyle === 'quarter-circle' ? secondary : primary,
    });
    pdfPage.drawCircle({
      x: toPdfX(ox + dirX * 7.5),
      y: toPdfYTop(heightMm - 7.5),
      size: mmToPt(1.85),
      color: primary,
    });
  } else if (design.cornerStyle === 'diagonal-wedge' || design.cornerStyle === 'soft-wave') {
    pdfPage.drawSvgPath(`M 0 0 L ${dirX * 14} 0 L 0 11 Z`, {
      x: toPdfX(ox),
      y: toPdfYTop(0),
      scale: mmToPt(1),
      color: primary,
    });
    pdfPage.drawSvgPath(`M 0 0 L ${dirX * 14} 0 L 0 -11 Z`, {
      x: toPdfX(ox),
      y: toPdfYTop(heightMm),
      scale: mmToPt(1),
      color: primary,
    });
  } else if (design.cornerStyle === 'three-dots') {
    for (const yDot of [topY, botY]) {
      pdfPage.drawCircle({ x: toPdfX(ox + dirX * 7.2), y: toPdfYTop(yDot), size: mmToPt(1.15), color: primary });
      pdfPage.drawCircle({ x: toPdfX(ox + dirX * 10.6), y: toPdfYTop(yDot), size: mmToPt(1.15), color: accent });
      pdfPage.drawCircle({ x: toPdfX(ox + dirX * 14), y: toPdfYTop(yDot), size: mmToPt(1.15), color: secondary });
    }
  } else if (design.cornerStyle === 'overlapping-squares') {
    for (const [cx, cy] of [
      [8.5, 7.5],
      [widthMm - 8.5, 7.5],
      [8.5, heightMm - 7.5],
      [widthMm - 8.5, heightMm - 7.5],
    ]) {
      pdfPage.drawRectangle({
        x: toPdfX(cx - 1.5),
        y: toPdfYTop(cy + 2.7),
        width: mmToPt(4.2),
        height: mmToPt(4.2),
        borderColor: primary,
        borderWidth: mmToPt(0.5),
      });
      pdfPage.drawRectangle({
        x: toPdfX(cx - 3),
        y: toPdfYTop(cy + 0.2),
        width: mmToPt(3.2),
        height: mmToPt(3.2),
        color: primary,
      });
    }
  } else if (design.cornerStyle === 'double-slash') {
    const drawPair = (bx: number, dX: number, yS: number) => {
      pdfPage.drawLine({
        start: { x: toPdfX(bx + dX * 6.5), y: toPdfYTop(yS + 4.2) },
        end: { x: toPdfX(bx + dX * 9.5), y: toPdfYTop(yS) },
        thickness: mmToPt(1.6),
        color: primary,
      });
      pdfPage.drawLine({
        start: { x: toPdfX(bx + dX * 10.3), y: toPdfYTop(yS + 4.2) },
        end: { x: toPdfX(bx + dX * 13.3), y: toPdfYTop(yS) },
        thickness: mmToPt(1.6),
        color: secondary,
      });
    };
    drawPair(0, 1, 5.2);
    drawPair(widthMm, -1, 5.2);
    drawPair(0, 1, heightMm - 9.8);
    drawPair(widthMm, -1, heightMm - 9.8);
  } else if (design.cornerStyle === 'bracket-frame' || design.cornerStyle === 'chamfer-fold' || design.cornerStyle === 'step-corner') {
    const m = 5.2;
    const len = 8.5;
    pdfPage.drawLine({ start: { x: toPdfX(m), y: toPdfYTop(m) }, end: { x: toPdfX(m + len), y: toPdfYTop(m) }, thickness: mmToPt(0.6), color: primary });
    pdfPage.drawLine({ start: { x: toPdfX(m), y: toPdfYTop(m) }, end: { x: toPdfX(m), y: toPdfYTop(m + len) }, thickness: mmToPt(0.6), color: primary });
    pdfPage.drawLine({ start: { x: toPdfX(widthMm - m), y: toPdfYTop(m) }, end: { x: toPdfX(widthMm - m - len), y: toPdfYTop(m) }, thickness: mmToPt(0.6), color: primary });
    pdfPage.drawLine({ start: { x: toPdfX(widthMm - m), y: toPdfYTop(m) }, end: { x: toPdfX(widthMm - m), y: toPdfYTop(m + len) }, thickness: mmToPt(0.6), color: primary });
    pdfPage.drawLine({ start: { x: toPdfX(m), y: toPdfYTop(heightMm - m) }, end: { x: toPdfX(m + len), y: toPdfYTop(heightMm - m) }, thickness: mmToPt(0.6), color: secondary });
    pdfPage.drawLine({ start: { x: toPdfX(widthMm - m), y: toPdfYTop(heightMm - m) }, end: { x: toPdfX(widthMm - m - len), y: toPdfYTop(heightMm - m) }, thickness: mmToPt(0.6), color: secondary });
  } else if (design.cornerStyle === 'botanical-leaf' || design.cornerStyle === 'floral-branch' || design.cornerStyle === 'arabesque-arc') {
    for (const [cx, cy] of [
      [8, 6.5],
      [widthMm - 8, 6.5],
      [8, heightMm - 6.5],
      [widthMm - 8, heightMm - 6.5],
    ]) {
      pdfPage.drawCircle({ x: toPdfX(cx), y: toPdfYTop(cy), size: mmToPt(2.0), color: secondary });
      pdfPage.drawCircle({ x: toPdfX(cx), y: toPdfYTop(cy), size: mmToPt(0.85), color: primary });
    }
  } else if (design.cornerStyle === 'ribbon-tab') {
    const rx = outerIsLeft ? 10 : widthMm - 18;
    pdfPage.drawRectangle({ x: toPdfX(rx), y: toPdfYTop(9), width: mmToPt(8), height: mmToPt(9), color: primary });
  } else if (
    design.cornerStyle === 'sunburst-rays' ||
    design.cornerStyle === 'crescent-moon' ||
    design.cornerStyle === 'ink-splatter'
  ) {
    for (const [cx, cy] of [
      [7, 6],
      [widthMm - 7, 6],
      [7, heightMm - 6],
      [widthMm - 7, heightMm - 6],
    ]) {
      pdfPage.drawCircle({ x: toPdfX(cx), y: toPdfYTop(cy), size: mmToPt(2.1), color: primary });
      pdfPage.drawCircle({ x: toPdfX(cx + (cx < widthMm / 2 ? 3.5 : -3.5)), y: toPdfYTop(cy), size: mmToPt(0.95), color: secondary });
    }
  } else if (
    design.cornerStyle === 'chevron-arrows' ||
    design.cornerStyle === 'hexagon-cluster' ||
    design.cornerStyle === 'pixel-mosaic'
  ) {
    for (const [cx, cy] of [
      [6, 5.5],
      [widthMm - 9, 5.5],
      [6, heightMm - 8],
      [widthMm - 9, heightMm - 8],
    ]) {
      pdfPage.drawRectangle({ x: toPdfX(cx), y: toPdfYTop(cy + 2.4), width: mmToPt(2.4), height: mmToPt(2.4), color: primary });
      pdfPage.drawRectangle({ x: toPdfX(cx + 3), y: toPdfYTop(cy + 2.4), width: mmToPt(2.4), height: mmToPt(2.4), color: secondary });
    }
  } else if (design.cornerStyle === 'arch-dome' || design.cornerStyle === 'stitch-border') {
    const m = 4.6;
    const len = 10;
    const opts = { thickness: mmToPt(0.55), color: secondary, dashArray: design.cornerStyle === 'stitch-border' ? [mmToPt(1.6), mmToPt(1.2)] : undefined };
    pdfPage.drawLine({ start: { x: toPdfX(m), y: toPdfYTop(m) }, end: { x: toPdfX(m + len), y: toPdfYTop(m) }, ...opts });
    pdfPage.drawLine({ start: { x: toPdfX(widthMm - m), y: toPdfYTop(m) }, end: { x: toPdfX(widthMm - m - len), y: toPdfYTop(m) }, ...opts });
    pdfPage.drawLine({ start: { x: toPdfX(m), y: toPdfYTop(heightMm - m) }, end: { x: toPdfX(m + len), y: toPdfYTop(heightMm - m) }, ...opts });
    pdfPage.drawLine({ start: { x: toPdfX(widthMm - m), y: toPdfYTop(heightMm - m) }, end: { x: toPdfX(widthMm - m - len), y: toPdfYTop(heightMm - m) }, ...opts });
  }

  // 2. Liseré de bord extrême (jamais sur les flancs du texte)
  if (design.sideAccent !== 'none') {
    const outerIsRight = design.evenOddMirror ? !isEven : true;
    const edgeX = outerIsRight ? widthMm - 4.2 : 4.2;
    if (design.sideAccent === 'top-hook') {
      pdfPage.drawLine({
        start: { x: toPdfX(edgeX), y: toPdfYTop(16) },
        end: { x: toPdfX(edgeX), y: toPdfYTop(Math.min(heightMm * 0.42, 95)) },
        thickness: mmToPt(0.65),
        color: secondary,
      });
    } else if (design.sideAccent === 'edge-dashed-stitch') {
      pdfPage.drawLine({
        start: { x: toPdfX(edgeX), y: toPdfYTop(26) },
        end: { x: toPdfX(edgeX), y: toPdfYTop(heightMm - 26) },
        thickness: mmToPt(0.5),
        color: secondary,
        dashArray: [mmToPt(2.0), mmToPt(1.6)],
      });
    } else {
      pdfPage.drawLine({
        start: { x: toPdfX(edgeX), y: toPdfYTop(26) },
        end: { x: toPdfX(edgeX), y: toPdfYTop(heightMm - 26) },
        thickness: mmToPt(0.4),
        color: primary,
      });
      if (design.sideAccent === 'edge-ruler-ticks') {
        const tickDir = outerIsRight ? -1 : 1;
        for (let y = 26; y <= heightMm - 26; y += 8) {
          pdfPage.drawLine({
            start: { x: toPdfX(edgeX), y: toPdfYTop(y) },
            end: { x: toPdfX(edgeX + tickDir * 1.5), y: toPdfYTop(y) },
            thickness: mmToPt(0.35),
            color: secondary,
          });
        }
      } else if (design.sideAccent !== 'edge-hairline') {
        const midY = heightMm / 2;
        pdfPage.drawCircle({ x: toPdfX(edgeX), y: toPdfYTop(midY - 3), size: mmToPt(0.9), color: primary });
        pdfPage.drawCircle({ x: toPdfX(edgeX), y: toPdfYTop(midY), size: mmToPt(0.9), color: secondary });
        pdfPage.drawCircle({ x: toPdfX(edgeX), y: toPdfYTop(midY + 3), size: mmToPt(0.9), color: primary });
      }
    }
  }

  // 3. Filets haut & bas
  if (!hideHeader) {
    drawRuleToPdf(
      pdfPage,
      design.topRuleStyle,
      topY,
      marginH,
      widthMm - marginH,
      design.primaryColor,
      design.secondaryColor,
      isEven && design.evenOddMirror ? 'left' : 'right',
      toPdfX,
      toPdfYTop
    );
  }
  if (!hideFooter) {
    drawRuleToPdf(
      pdfPage,
      design.bottomRuleStyle,
      botY,
      marginH,
      widthMm - marginH,
      design.primaryColor,
      design.secondaryColor,
      isEven && design.evenOddMirror ? 'left' : 'right',
      toPdfX,
      toPdfYTop
    );
  }

  // 4. En-tête haut modifiable
  if (!hideHeader) {
    const fontSizePt = Math.max(6.5, Math.min(13, design.headerFontSizePt ?? 8.5));
    const safeHeader = toWinAnsiSafeLocal(resolvedHeaderText.trim() || 'Sans titre');
    const textW = fontBold.widthOfTextAtSize(safeHeader, fontSizePt);
    const pillW = Math.min(mmToPt(widthMm - 44), Math.max(mmToPt(34), textW + mmToPt(14)));
    const pillH = mmToPt(6.6);
    const align = design.headerAlign ?? 'center';
    const anchorXPt =
      align === 'left'
        ? toPdfX(18) + pillW / 2
        : align === 'right'
        ? toPdfX(widthMm - 18) - pillW / 2
        : toPdfX(widthMm / 2);
    const topYPt = toPdfYTop(topY);

    if (
      design.headerBadgeStyle === 'pill-solid' ||
      design.headerBadgeStyle === 'banner-ribbon' ||
      design.headerBadgeStyle === 'tag-tab' ||
      design.headerBadgeStyle === 'hexagon-crest'
    ) {
      pdfPage.drawRectangle({
        x: anchorXPt - pillW / 2,
        y: topYPt - pillH / 2,
        width: pillW,
        height: pillH,
        color: primary,
      });
    } else if (
      design.headerBadgeStyle === 'pill-outline' ||
      design.headerBadgeStyle === 'stamp-sealed' ||
      design.headerBadgeStyle === 'floating-shadow'
    ) {
      if (design.headerBadgeStyle === 'floating-shadow') {
        pdfPage.drawRectangle({
          x: anchorXPt - pillW / 2 + mmToPt(1.2),
          y: topYPt - pillH / 2 - mmToPt(1.2),
          width: pillW,
          height: pillH,
          color: secondary,
        });
      }
      pdfPage.drawRectangle({
        x: anchorXPt - pillW / 2,
        y: topYPt - pillH / 2,
        width: pillW,
        height: pillH,
        color: textWhite,
        borderColor: primary,
        borderWidth: mmToPt(0.55),
      });
    } else if (design.headerBadgeStyle === 'split-highlight') {
      pdfPage.drawRectangle({
        x: anchorXPt - pillW / 2,
        y: topYPt - pillH / 2,
        width: pillW,
        height: pillH,
        color: accent,
      });
      pdfPage.drawRectangle({
        x: anchorXPt - pillW / 2,
        y: topYPt - pillH / 2,
        width: mmToPt(2.2),
        height: pillH,
        color: primary,
      });
      pdfPage.drawLine({
        start: { x: anchorXPt - pillW / 2, y: topYPt - pillH / 2 },
        end: { x: anchorXPt + pillW / 2, y: topYPt - pillH / 2 },
        thickness: mmToPt(0.75),
        color: secondary,
      });
    } else {
      pdfPage.drawRectangle({
        x: anchorXPt - pillW / 2,
        y: topYPt - mmToPt(2.5),
        width: pillW,
        height: mmToPt(5),
        color: textWhite,
      });
      if (design.headerBadgeStyle === 'underline-title' || design.headerBadgeStyle === 'double-rule-title') {
        pdfPage.drawLine({
          start: { x: anchorXPt - pillW / 2 + 6, y: topYPt - mmToPt(2.5) },
          end: { x: anchorXPt + pillW / 2 - 6, y: topYPt - mmToPt(2.5) },
          thickness: mmToPt(0.55),
          color: secondary,
        });
      }
    }

    const displayTop = design.headerBadgeStyle === 'bracketed' ? `[ ${safeHeader} ]` : safeHeader;
    const finalW = fontBold.widthOfTextAtSize(displayTop, fontSizePt);
    pdfPage.drawText(displayTop, {
      x: anchorXPt - finalW / 2,
      y: topYPt - fontSizePt * 0.34,
      size: fontSizePt,
      font: fontBold,
      color: headerTextColor,
    });
  }

  // 5. Bas de page = Numéro de page automatique
  if (!hideFooter && design.showPageNumber !== false) {
    const safeNum = toWinAnsiSafeLocal(pageNumberText);
    const outerIsLeftFolio = design.evenOddMirror ? isEven : false;
    const isCorner =
      design.footerNumberStyle === 'corner-folio' || design.footerNumberStyle === 'underline-accent';
    const folioXMm = isCorner ? (outerIsLeftFolio ? 19 : widthMm - 19) : widthMm / 2;
    const folioXPt = toPdfX(folioXMm);
    const botYPt = toPdfYTop(botY);
    const numSize = 9;

    if (
      design.footerNumberStyle === 'circle-solid' ||
      design.footerNumberStyle === 'diamond-badge' ||
      design.footerNumberStyle === 'hexagon-folio'
    ) {
      pdfPage.drawCircle({ x: folioXPt, y: botYPt, size: mmToPt(3.4), color: primary });
      const nw = fontBold.widthOfTextAtSize(safeNum, numSize);
      pdfPage.drawText(safeNum, {
        x: folioXPt - nw / 2,
        y: botYPt - numSize * 0.34,
        size: numSize,
        font: fontBold,
        color: textWhite,
      });
    } else if (
      design.footerNumberStyle === 'pill-solid' ||
      design.footerNumberStyle === 'square-badge' ||
      design.footerNumberStyle === 'ribbon-folio'
    ) {
      const bw = design.footerNumberStyle === 'pill-solid' ? mmToPt(13) : mmToPt(7.2);
      const bh = design.footerNumberStyle === 'pill-solid' ? mmToPt(5.6) : mmToPt(6.4);
      pdfPage.drawRectangle({
        x: folioXPt - bw / 2,
        y: botYPt - bh / 2,
        width: bw,
        height: bh,
        color: primary,
      });
      const nw = fontBold.widthOfTextAtSize(safeNum, numSize);
      pdfPage.drawText(safeNum, {
        x: folioXPt - nw / 2,
        y: botYPt - numSize * 0.34,
        size: numSize,
        font: fontBold,
        color: textWhite,
      });
    } else if (design.footerNumberStyle === 'ring-double') {
      pdfPage.drawCircle({
        x: folioXPt,
        y: botYPt,
        size: mmToPt(3.7),
        color: textWhite,
        borderColor: secondary,
        borderWidth: mmToPt(0.55),
      });
      const nw = fontBold.widthOfTextAtSize(safeNum, numSize);
      pdfPage.drawText(safeNum, {
        x: folioXPt - nw / 2,
        y: botYPt - numSize * 0.34,
        size: numSize,
        font: fontBold,
        color: primary,
      });
    } else {
      const label =
        design.footerNumberStyle === 'bracket-folio'
          ? `- ${safeNum} -`
          : design.footerNumberStyle === 'bracket-box'
          ? `[ ${safeNum} ]`
          : safeNum;
      pdfPage.drawRectangle({
        x: folioXPt - mmToPt(6),
        y: botYPt - mmToPt(2.2),
        width: mmToPt(12),
        height: mmToPt(4.4),
        color: textWhite,
        borderColor: design.footerNumberStyle === 'bracket-box' ? primary : undefined,
        borderWidth: design.footerNumberStyle === 'bracket-box' ? mmToPt(0.55) : undefined,
      });
      const nw = fontBold.widthOfTextAtSize(label, numSize);
      pdfPage.drawText(label, {
        x: folioXPt - nw / 2,
        y: botYPt - numSize * 0.34,
        size: numSize,
        font: fontBold,
        color: primary,
      });
      if (design.footerNumberStyle === 'underline-accent' || design.footerNumberStyle === 'bracket-box') {
        pdfPage.drawLine({
          start: { x: folioXPt - mmToPt(3.2), y: botYPt - mmToPt(2.4) },
          end: { x: folioXPt + mmToPt(3.2), y: botYPt - mmToPt(2.4) },
          thickness: mmToPt(0.75),
          color: secondary,
        });
      }
    }
  }
}
