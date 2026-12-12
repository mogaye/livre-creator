import type { BookDesign, VectorFigureKind, VectorFigureNode } from '../types/index.ts';

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function splitOversizedWord(word: string, maxChars: number): string[] {
  if (word.length <= maxChars) return [word];
  const parts: string[] = [];
  let remaining = word;
  while (remaining.length > maxChars) {
    const hyphenIdx = remaining.lastIndexOf('-', maxChars);
    const cut = hyphenIdx >= Math.floor(maxChars * 0.45) ? hyphenIdx + 1 : maxChars;
    parts.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut);
  }
  if (remaining) parts.push(remaining);
  return parts;
}

/**
 * Découpe un texte sur plusieurs lignes sans tronquer au milieu des phrases,
 * sauf dépassement exceptionnel au-delà de `maxLines`.
 */
function wrapFullText(text: string, maxCharsPerLine: number, maxLines = 10): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  const safeMaxChars = Math.max(6, maxCharsPerLine);
  const rawWords = clean.split(' ').filter(Boolean);
  const words = rawWords.flatMap((w) => splitOversizedWord(w, safeMaxChars));

  const lines: string[] = [];
  let current = '';
  let truncated = false;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= safeMaxChars) {
      current = candidate;
    } else {
      if (current) {
        if (lines.length + 1 >= maxLines) {
          lines.push(current);
          current = '';
          truncated = true;
          break;
        }
        lines.push(current);
      }
      current = w;
    }
  }

  if (current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      truncated = true;
    }
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    const last = lines[lastIdx];
    lines[lastIdx] =
      last.length >= safeMaxChars
        ? `${last.slice(0, Math.max(1, safeMaxChars - 1)).trimEnd()}…`
        : `${last.trimEnd()}…`;
  }

  return lines;
}

export interface VectorFigureSpec {
  figureKind: VectorFigureKind;
  title: string;
  nodes: VectorFigureNode[];
}

/**
 * Génère une figure vectorielle SVG nette, proportionnée au format de page et
 * parfaitement lisible (typographie généreuse, grille adaptative multi-lignes pour 4+ nœuds,
 * ombres douces et dégradés fidèles à la palette du livre), sans aucune image raster.
 */
export function buildVectorFigureSvgDataUrl(
  spec: VectorFigureSpec,
  design: Pick<BookDesign, 'palette' | 'typography'>
): string {
  const p = design.palette;
  const headingFontRaw = escapeXml((design.typography?.headingFont || 'Plus Jakarta Sans').replace(/["']/g, ''));
  const bodyFontRaw = escapeXml((design.typography?.bodyFont || 'Inter').replace(/["']/g, ''));
  const headFamily = `'${headingFontRaw}', 'Plus Jakarta Sans', 'Inter', sans-serif`;
  const bodyFamily = `'${bodyFontRaw}', 'Inter', sans-serif`;

  const nodes = spec.nodes.slice(0, 6);
  const width =
    spec.figureKind === 'cycle' || spec.figureKind === 'concept-map' || spec.figureKind === 'geometric'
      ? 580
      : 560;

  const titleMaxChars = Math.max(24, Math.floor((width - 76) / 10.2));
  const titleLines = wrapFullText(spec.title || 'Schéma conceptuel', titleMaxChars, 2);
  const headerH = titleLines.length > 1 ? 66 : 46;
  const contentTopY = 18 + headerH + 20;

  let height = 320;
  let defsSvg = `
    <linearGradient id="vf_hdr_grad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${p.primary}"/>
      <stop offset="100%" stop-color="${p.secondary}"/>
    </linearGradient>
    <filter id="vf_shadow" x="-6%" y="-6%" width="112%" height="118%">
      <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#0F172A" flood-opacity="0.08"/>
    </filter>`;
  let bodySvg = '';

  if (spec.figureKind === 'process' || spec.figureKind === 'timeline') {
    const count = Math.max(2, Math.min(6, nodes.length));
    const isTimeline = spec.figureKind === 'timeline';
    const marginX = 22;
    const cols = count <= 3 ? count : count === 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const colGap = isTimeline ? 18 : 22;
    const rowGap = isTimeline ? 28 : 24;
    const boxW = (width - marginX * 2 - colGap * (cols - 1)) / cols;
    const innerW = Math.max(88, boxW - 22);
    const labelMaxChars = Math.max(10, Math.floor(innerW / 8.5));
    const detailMaxChars = Math.max(12, Math.floor(innerW / 6.9));

    const prepared = Array.from({ length: count }, (_, i) => {
      const node = nodes[i] ?? { label: `Étape ${i + 1}` };
      const labelLines = wrapFullText(node.label, labelMaxChars, 4);
      const detailLines = node.detail ? wrapFullText(node.detail, detailMaxChars, 8) : [];
      const topOffset = isTimeline ? 22 : 46;
      const detailGap = detailLines.length > 0 ? 8 : 0;
      const neededH =
        topOffset +
        Math.max(1, labelLines.length) * 18.5 +
        detailGap +
        detailLines.length * 16.5 +
        16;
      return { node, labelLines, detailLines, neededH };
    });

    const rowHeights: number[] = [];
    for (let r = 0; r < rows; r++) {
      const slice = prepared.slice(r * cols, (r + 1) * cols);
      const minH = isTimeline ? 114 : 128;
      rowHeights.push(Math.max(minH, Math.ceil(Math.max(...slice.map((it) => it.neededH)))));
    }

    let cursorY = contentTopY + (isTimeline ? 14 : 4);
    for (let r = 0; r < rows; r++) {
      const rowItems = prepared.slice(r * cols, (r + 1) * cols);
      const rowItemCount = rowItems.length;
      const rowTotalW = rowItemCount * boxW + (rowItemCount - 1) * colGap;
      const rowStartX = (width - rowTotalW) / 2;
      const cardH = rowHeights[r];

      if (isTimeline) {
        const railY = cursorY + 4;
        const cardY = railY + 24;
        bodySvg += `<line x1="${rowStartX + 12}" y1="${railY}" x2="${rowStartX + rowTotalW - 12}" y2="${railY}" stroke="${p.primary}" stroke-width="3" stroke-opacity="0.35"/>`;

        rowItems.forEach((item, colIdx) => {
          const i = r * cols + colIdx;
          const x = rowStartX + colIdx * (boxW + colGap);
          const cx = x + boxW / 2;
          const accent = i % 2 === 0 ? p.primary : p.secondary;

          bodySvg += `<circle cx="${cx}" cy="${railY}" r="14" fill="${accent}" stroke="#FFFFFF" stroke-width="2.5"/>`;
          bodySvg += `<text x="${cx}" y="${railY + 4.5}" text-anchor="middle" font-family="${headFamily}" font-size="13" font-weight="700" fill="#FFFFFF">${i + 1}</text>`;
          bodySvg += `<rect x="${x}" y="${cardY}" width="${boxW}" height="${cardH}" rx="11" fill="#FFFFFF" stroke="${p.border}" stroke-width="1.5" filter="url(#vf_shadow)"/>`;
          bodySvg += `<rect x="${x + 16}" y="${cardY}" width="${Math.max(24, boxW - 32)}" height="3.5" rx="1.75" fill="${accent}"/>`;

          const labelStartY = cardY + 25;
          item.labelLines.forEach((line, li) => {
            bodySvg += `<text x="${cx}" y="${labelStartY + li * 18.5}" text-anchor="middle" font-family="${headFamily}" font-size="14.5" font-weight="700" fill="${p.heading}">${escapeXml(line)}</text>`;
          });

          const detailStartY = labelStartY + Math.max(1, item.labelLines.length) * 18.5 + 7;
          item.detailLines.forEach((line, li) => {
            bodySvg += `<text x="${cx}" y="${detailStartY + li * 16.5}" text-anchor="middle" font-family="${bodyFamily}" font-size="12.5" fill="${p.mutedText}">${escapeXml(line)}</text>`;
          });
        });

        cursorY = cardY + cardH + rowGap;
      } else {
        const boxY = cursorY;

        rowItems.forEach((item, colIdx) => {
          const i = r * cols + colIdx;
          const x = rowStartX + colIdx * (boxW + colGap);
          const cx = x + boxW / 2;
          const accent = i % 2 === 0 ? p.primary : p.secondary;
          const clipId = `vf_proc_clip_${i}`;

          defsSvg += `<clipPath id="${clipId}"><rect x="${x}" y="${boxY}" width="${boxW}" height="${cardH}" rx="12"/></clipPath>`;
          bodySvg += `<rect x="${x}" y="${boxY}" width="${boxW}" height="${cardH}" rx="12" fill="#FFFFFF" stroke="${accent}" stroke-width="1.8" filter="url(#vf_shadow)"/>`;
          bodySvg += `<rect x="${x}" y="${boxY}" width="${boxW}" height="30" fill="${accent}" clip-path="url(#${clipId})"/>`;
          bodySvg += `<text x="${cx}" y="${boxY + 20}" text-anchor="middle" font-family="${headFamily}" font-size="13" font-weight="700" fill="#FFFFFF">Étape ${i + 1}</text>`;

          const labelStartY = boxY + 52;
          item.labelLines.forEach((line, li) => {
            bodySvg += `<text x="${cx}" y="${labelStartY + li * 18.5}" text-anchor="middle" font-family="${headFamily}" font-size="14.5" font-weight="700" fill="${p.heading}">${escapeXml(line)}</text>`;
          });

          const detailStartY = labelStartY + Math.max(1, item.labelLines.length) * 18.5 + 7;
          item.detailLines.forEach((line, li) => {
            bodySvg += `<text x="${cx}" y="${detailStartY + li * 16.5}" text-anchor="middle" font-family="${bodyFamily}" font-size="12.5" fill="${p.mutedText}">${escapeXml(line)}</text>`;
          });

          if (colIdx < rowItemCount - 1) {
            const ax1 = x + boxW + 3;
            const ax2 = x + boxW + colGap - 6;
            const ay = boxY + cardH / 2;
            bodySvg += `<line x1="${ax1}" y1="${ay}" x2="${ax2}" y2="${ay}" stroke="${p.accent}" stroke-width="2.5" stroke-linecap="round"/>`;
            bodySvg += `<polygon points="${ax2},${ay - 4.5} ${ax2 + 6.5},${ay} ${ax2},${ay + 4.5}" fill="${p.accent}"/>`;
          }
        });

        // Connecteur discret entre la fin de la rangée et la rangée suivante
        if (r < rows - 1) {
          const midY = boxY + cardH + rowGap / 2;
          const prevRightCx = rowStartX + (rowItemCount - 1) * (boxW + colGap) + boxW / 2;
          const nextItems = prepared.slice((r + 1) * cols, (r + 2) * cols);
          const nextTotalW = nextItems.length * boxW + (nextItems.length - 1) * colGap;
          const nextFirstCx = (width - nextTotalW) / 2 + boxW / 2;
          bodySvg += `<path d="M ${prevRightCx} ${boxY + cardH + 2} L ${prevRightCx} ${midY} L ${nextFirstCx} ${midY} L ${nextFirstCx} ${boxY + cardH + rowGap - 5}" fill="none" stroke="${p.accent}" stroke-width="2.2" stroke-dasharray="4 3"/>`;
          bodySvg += `<polygon points="${nextFirstCx - 4.5},${boxY + cardH + rowGap - 6} ${nextFirstCx},${boxY + cardH + rowGap} ${nextFirstCx + 4.5},${boxY + cardH + rowGap - 6}" fill="${p.accent}"/>`;
        }

        cursorY = boxY + cardH + rowGap;
      }
    }

    height = cursorY - rowGap + 22;
  } else if (spec.figureKind === 'cycle') {
    const count = Math.max(3, Math.min(6, nodes.length));
    const cardW = count <= 4 ? 196 : 168;
    const labelMaxChars = Math.max(11, Math.floor((cardW - 20) / 8.0));
    const detailMaxChars = Math.max(13, Math.floor((cardW - 20) / 6.5));

    const prepared = Array.from({ length: count }, (_, i) => {
      const node = nodes[i] ?? { label: `Phase ${i + 1}` };
      const labelLines = wrapFullText(node.label, labelMaxChars, 3);
      const detailLines = node.detail ? wrapFullText(node.detail, detailMaxChars, 4) : [];
      const cardH = Math.max(
        60,
        16 +
          Math.max(1, labelLines.length) * 17.5 +
          (detailLines.length > 0 ? 5 + detailLines.length * 15 : 0) +
          12
      );
      return { labelLines, detailLines, cardH };
    });

    const maxCardH = Math.max(...prepared.map((it) => it.cardH));
    const radiusX = count <= 4 ? 170 : 185;
    const radiusY = Math.max(126, Math.round(maxCardH * 0.85 + 72));
    const cx = width / 2;
    const cy = contentTopY + radiusY + maxCardH / 2 + 6;
    height = cy + radiusY + maxCardH / 2 + 22;

    bodySvg += `<ellipse cx="${cx}" cy="${cy}" rx="${radiusX}" ry="${radiusY}" fill="none" stroke="${p.accent}" stroke-width="2.5" stroke-dasharray="6 5" stroke-opacity="0.72"/>`;
    bodySvg += `<circle cx="${cx}" cy="${cy}" r="42" fill="#FFFFFF" stroke="${p.primary}" stroke-width="2.5" filter="url(#vf_shadow)"/>`;
    bodySvg += `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-family="${headFamily}" font-size="13.5" font-weight="700" fill="${p.primary}">CYCLE</text>`;

    prepared.forEach((item, i) => {
      const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
      const nx = cx + Math.cos(angle) * radiusX;
      const ny = cy + Math.sin(angle) * radiusY;
      const cardX = nx - cardW / 2;
      const cardY = ny - item.cardH / 2;

      bodySvg += `<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${item.cardH}" rx="11" fill="#FFFFFF" stroke="${i % 2 === 0 ? p.primary : p.secondary}" stroke-width="2" filter="url(#vf_shadow)"/>`;

      const labelStartY = cardY + 23;
      item.labelLines.forEach((line, li) => {
        bodySvg += `<text x="${nx}" y="${labelStartY + li * 17.5}" text-anchor="middle" font-family="${headFamily}" font-size="14" font-weight="700" fill="${p.heading}">${escapeXml(line)}</text>`;
      });

      const detailStartY = labelStartY + Math.max(1, item.labelLines.length) * 17.5 + 4;
      item.detailLines.forEach((line, li) => {
        bodySvg += `<text x="${nx}" y="${detailStartY + li * 15}" text-anchor="middle" font-family="${bodyFamily}" font-size="12" fill="${p.mutedText}">${escapeXml(line)}</text>`;
      });
    });
  } else if (spec.figureKind === 'comparison') {
    const count = Math.max(2, Math.min(4, nodes.length));
    const cols = count === 4 ? 2 : Math.min(3, count);
    const rows = Math.ceil(count / cols);
    const marginX = 22;
    const colGap = 18;
    const rowGap = 18;
    const colW = (width - marginX * 2 - colGap * (cols - 1)) / cols;
    const labelMaxChars = Math.max(12, Math.floor((colW - 22) / 8.5));
    const detailMaxChars = Math.max(15, Math.floor((colW - 26) / 6.9));

    const prepared = Array.from({ length: count }, (_, i) => {
      const node = nodes[i] ?? { label: `Option ${i + 1}` };
      const labelLines = wrapFullText(node.label, labelMaxChars, 3);
      const detailLines = wrapFullText(
        node.detail || 'Analyse comparative des caractéristiques principales.',
        detailMaxChars,
        10
      );
      return { labelLines, detailLines };
    });

    let cursorY = contentTopY + 2;
    for (let r = 0; r < rows; r++) {
      const rowItems = prepared.slice(r * cols, (r + 1) * cols);
      const colHeaderH = Math.max(...rowItems.map((it) => (it.labelLines.length > 1 ? 56 : 42)));
      const maxDetailLines = Math.max(...rowItems.map((it) => it.detailLines.length));
      const colH = Math.max(132, colHeaderH + 22 + maxDetailLines * 19.5 + 16);

      rowItems.forEach((item, colIdx) => {
        const i = r * cols + colIdx;
        const x = marginX + colIdx * (colW + colGap);
        const colColor = i === 0 ? p.primary : i === 1 ? p.secondary : i === 2 ? p.accent : p.heading;
        const clipId = `vf_cmp_clip_${i}`;

        defsSvg += `<clipPath id="${clipId}"><rect x="${x}" y="${cursorY}" width="${colW}" height="${colH}" rx="12"/></clipPath>`;
        bodySvg += `<rect x="${x}" y="${cursorY}" width="${colW}" height="${colH}" rx="12" fill="#FFFFFF" stroke="${p.border}" stroke-width="1.5" filter="url(#vf_shadow)"/>`;
        bodySvg += `<rect x="${x}" y="${cursorY}" width="${colW}" height="${colHeaderH}" fill="${colColor}" clip-path="url(#${clipId})"/>`;

        const titleStartY = item.labelLines.length > 1 ? cursorY + 24 : cursorY + 27;
        item.labelLines.forEach((line, li) => {
          bodySvg += `<text x="${x + colW / 2}" y="${titleStartY + li * 18}" text-anchor="middle" font-family="${headFamily}" font-size="14.5" font-weight="700" fill="#FFFFFF">${escapeXml(line)}</text>`;
        });

        const detailStartY = cursorY + colHeaderH + 26;
        item.detailLines.forEach((line, li) => {
          bodySvg += `<text x="${x + 14}" y="${detailStartY + li * 19.5}" font-family="${bodyFamily}" font-size="13" fill="${p.text}">${escapeXml(line)}</text>`;
        });
      });

      cursorY += colH + rowGap;
    }
    height = cursorY - rowGap + 22;
  } else if (spec.figureKind === 'hierarchy') {
    const root = nodes[0] ?? { label: spec.title };
    const children = nodes.slice(1, 6);
    const rootW = 310;
    const rootX = (width - rootW) / 2;
    const rootY = contentTopY + 2;
    const rootLabelLines = wrapFullText(root.label, 28, 2);
    const rootDetailLines = root.detail ? wrapFullText(root.detail, 36, 2) : [];
    const rootH =
      18 +
      Math.max(1, rootLabelLines.length) * 18 +
      (rootDetailLines.length > 0 ? 5 + rootDetailLines.length * 15.5 : 0) +
      12;

    bodySvg += `<rect x="${rootX}" y="${rootY}" width="${rootW}" height="${rootH}" rx="10" fill="${p.primary}" filter="url(#vf_shadow)"/>`;
    const rootLabelStartY = rootY + 25;
    rootLabelLines.forEach((line, li) => {
      bodySvg += `<text x="${width / 2}" y="${rootLabelStartY + li * 18}" text-anchor="middle" font-family="${headFamily}" font-size="15" font-weight="700" fill="#FFFFFF">${escapeXml(line)}</text>`;
    });
    const rootDetailStartY = rootLabelStartY + Math.max(1, rootLabelLines.length) * 18 + 3;
    rootDetailLines.forEach((line, li) => {
      bodySvg += `<text x="${width / 2}" y="${rootDetailStartY + li * 15.5}" text-anchor="middle" font-family="${bodyFamily}" font-size="12" fill="#E2E8F0">${escapeXml(line)}</text>`;
    });

    const count = Math.max(2, children.length);
    const cols = count <= 3 ? count : 2;
    const rows = Math.ceil(count / cols);
    const marginX = 22;
    const gap = 18;
    const rowGap = 20;
    const childW = (width - marginX * 2 - gap * (cols - 1)) / cols;
    const labelMaxChars = Math.max(11, Math.floor((childW - 22) / 8.3));
    const detailMaxChars = Math.max(13, Math.floor((childW - 22) / 6.8));

    const preparedChildren = Array.from({ length: count }, (_, i) => {
      const node = children[i] ?? { label: `Branche ${i + 1}` };
      const labelLines = wrapFullText(node.label, labelMaxChars, 4);
      const detailLines = node.detail ? wrapFullText(node.detail, detailMaxChars, 6) : [];
      const neededH =
        20 +
        Math.max(1, labelLines.length) * 18 +
        (detailLines.length > 0 ? 7 + detailLines.length * 16 : 0) +
        14;
      return { labelLines, detailLines, neededH };
    });

    const branchBarY = rootY + rootH + 22;
    let cursorY = branchBarY + 20;

    bodySvg += `<line x1="${width / 2}" y1="${rootY + rootH}" x2="${width / 2}" y2="${branchBarY}" stroke="${p.primary}" stroke-width="2.2"/>`;
    const firstCx = marginX + childW / 2;
    const lastCx = marginX + (cols - 1) * (childW + gap) + childW / 2;
    bodySvg += `<line x1="${firstCx}" y1="${branchBarY}" x2="${lastCx}" y2="${branchBarY}" stroke="${p.primary}" stroke-width="2.2"/>`;

    for (let r = 0; r < rows; r++) {
      const rowItems = preparedChildren.slice(r * cols, (r + 1) * cols);
      const childH = Math.max(106, Math.ceil(Math.max(...rowItems.map((c) => c.neededH))));
      const rowTotalW = rowItems.length * childW + (rowItems.length - 1) * gap;
      const rowStartX = (width - rowTotalW) / 2;

      rowItems.forEach((item, colIdx) => {
        const x = rowStartX + colIdx * (childW + gap);
        const cx = x + childW / 2;
        if (r === 0) {
          bodySvg += `<line x1="${cx}" y1="${branchBarY}" x2="${cx}" y2="${cursorY}" stroke="${p.primary}" stroke-width="2.2"/>`;
        } else {
          bodySvg += `<line x1="${cx}" y1="${cursorY - rowGap}" x2="${cx}" y2="${cursorY}" stroke="${p.primary}" stroke-width="1.8" stroke-dasharray="4 3"/>`;
        }
        bodySvg += `<rect x="${x}" y="${cursorY}" width="${childW}" height="${childH}" rx="10" fill="#FFFFFF" stroke="${p.secondary}" stroke-width="1.8" filter="url(#vf_shadow)"/>`;

        const lblStartY = cursorY + 25;
        item.labelLines.forEach((line, li) => {
          bodySvg += `<text x="${cx}" y="${lblStartY + li * 18}" text-anchor="middle" font-family="${headFamily}" font-size="14" font-weight="700" fill="${p.heading}">${escapeXml(line)}</text>`;
        });

        const detStartY = lblStartY + Math.max(1, item.labelLines.length) * 18 + 7;
        item.detailLines.forEach((line, li) => {
          bodySvg += `<text x="${cx}" y="${detStartY + li * 16}" text-anchor="middle" font-family="${bodyFamily}" font-size="12.2" fill="${p.mutedText}">${escapeXml(line)}</text>`;
        });
      });

      cursorY += childH + rowGap;
    }

    height = cursorY - rowGap + 22;
  } else {
    // 'concept-map' | 'geometric'
    const center = nodes[0] ?? { label: spec.title };
    const satellites = nodes.slice(1, 6);
    const satW = satellites.length <= 4 ? 196 : 168;
    const labelMaxChars = Math.max(11, Math.floor((satW - 20) / 8.0));
    const detailMaxChars = Math.max(13, Math.floor((satW - 20) / 6.5));

    const cLines = wrapFullText(center.label, 14, 3);
    const centerR = Math.max(54, 34 + cLines.length * 11);

    const preparedSats = satellites.map((sat) => {
      const labelLines = wrapFullText(sat.label, labelMaxChars, 3);
      const detailLines = sat.detail ? wrapFullText(sat.detail, detailMaxChars, 4) : [];
      const satH = Math.max(
        60,
        16 +
          Math.max(1, labelLines.length) * 17.5 +
          (detailLines.length > 0 ? 5 + detailLines.length * 15 : 0) +
          12
      );
      return { labelLines, detailLines, satH };
    });

    const maxSatH = Math.max(60, ...preparedSats.map((s) => s.satH));
    const rx = satellites.length <= 4 ? 172 : 186;
    const ry = Math.max(126, Math.round(maxSatH * 0.85 + 68));
    const cx = width / 2;
    const cy = contentTopY + ry + maxSatH / 2 + 6;
    height = cy + ry + maxSatH / 2 + 22;

    preparedSats.forEach((item, i) => {
      const angle = (Math.PI * 2 * i) / Math.max(1, preparedSats.length) - Math.PI / 2;
      const sx = cx + Math.cos(angle) * rx;
      const sy = cy + Math.sin(angle) * ry;
      const cardX = sx - satW / 2;
      const cardY = sy - item.satH / 2;

      bodySvg += `<line x1="${cx}" y1="${cy}" x2="${sx}" y2="${sy}" stroke="${p.border}" stroke-width="2.2"/>`;
      bodySvg += `<rect x="${cardX}" y="${cardY}" width="${satW}" height="${item.satH}" rx="11" fill="#FFFFFF" stroke="${p.secondary}" stroke-width="1.8" filter="url(#vf_shadow)"/>`;

      const lblStartY = cardY + 23;
      item.labelLines.forEach((line, li) => {
        bodySvg += `<text x="${sx}" y="${lblStartY + li * 17.5}" text-anchor="middle" font-family="${headFamily}" font-size="14" font-weight="700" fill="${p.heading}">${escapeXml(line)}</text>`;
      });

      const detStartY = lblStartY + Math.max(1, item.labelLines.length) * 17.5 + 4;
      item.detailLines.forEach((line, li) => {
        bodySvg += `<text x="${sx}" y="${detStartY + li * 15}" text-anchor="middle" font-family="${bodyFamily}" font-size="12" fill="${p.mutedText}">${escapeXml(line)}</text>`;
      });
    });

    bodySvg += `<circle cx="${cx}" cy="${cy}" r="${centerR}" fill="${p.primary}" stroke="#FFFFFF" stroke-width="3" filter="url(#vf_shadow)"/>`;
    const cBlockH = Math.max(1, cLines.length) * 17.5;
    const cStartY = cy - cBlockH / 2 + 12;
    cLines.forEach((line, li) => {
      bodySvg += `<text x="${cx}" y="${cStartY + li * 17.5}" text-anchor="middle" font-family="${headFamily}" font-size="14.5" font-weight="700" fill="#FFFFFF">${escapeXml(line)}</text>`;
    });
  }

  const titleTextSvg = titleLines
    .map((line, li) => {
      const ty = titleLines.length > 1 ? 42 + li * 22 : 47;
      return `<text x="34" y="${ty}" font-family="${headFamily}" font-size="17.5" font-weight="700" fill="#FFFFFF">${escapeXml(line)}</text>`;
    })
    .join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>${defsSvg}</defs>
  <rect width="${width}" height="${height}" rx="14" fill="${p.surfaceTint}" stroke="${p.border}" stroke-width="1.8"/>
  <rect x="18" y="18" width="${width - 36}" height="${headerH}" rx="10" fill="url(#vf_hdr_grad)"/>
  ${titleTextSvg}
  ${bodySvg}
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
