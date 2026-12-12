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
function wrapFullText(text: string, maxCharsPerLine: number, maxLines = 8): string[] {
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
 * Génère une figure vectorielle SVG propre, lisible, à hauteur et retour à la ligne dynamiques,
 * fidèle à la palette du livre, sans aucun appel à un modèle de génération d'image raster.
 */
export function buildVectorFigureSvgDataUrl(
  spec: VectorFigureSpec,
  design: Pick<BookDesign, 'palette' | 'typography'>
): string {
  const p = design.palette;
  const nodes = spec.nodes.slice(0, 6);
  const width =
    spec.figureKind === 'cycle' || spec.figureKind === 'concept-map' ? 860 : 840;

  const titleMaxChars = Math.floor((width - 96) / 9.2);
  const titleLines = wrapFullText(spec.title || 'Schéma conceptuel', titleMaxChars, 2);
  const headerH = titleLines.length > 1 ? 66 : 48;
  const contentTopY = 20 + headerH + 22;

  let height = 340;
  let defsSvg = '';
  let bodySvg = '';

  if (spec.figureKind === 'process' || spec.figureKind === 'timeline') {
    const count = Math.max(2, Math.min(5, nodes.length));
    const marginX = 32;
    const isTimeline = spec.figureKind === 'timeline';
    const gap = isTimeline ? 20 : 28;
    const boxW = (width - marginX * 2 - gap * (count - 1)) / count;
    const innerW = Math.max(80, boxW - 24);
    const labelMaxChars = Math.max(10, Math.floor(innerW / 7.2));
    const detailMaxChars = Math.max(12, Math.floor(innerW / 5.8));

    const prepared = Array.from({ length: count }, (_, i) => {
      const node = nodes[i] ?? { label: `Étape ${i + 1}` };
      const labelLines = wrapFullText(node.label, labelMaxChars, 4);
      const detailLines = node.detail ? wrapFullText(node.detail, detailMaxChars, 8) : [];
      const topOffset = isTimeline ? 20 : 50;
      const detailGap = detailLines.length > 0 ? 8 : 0;
      const neededH =
        topOffset +
        Math.max(1, labelLines.length) * 16 +
        detailGap +
        detailLines.length * 14.5 +
        18;
      return { node, labelLines, detailLines, neededH };
    });

    const maxNeededH = Math.max(...prepared.map((it) => it.neededH));

    if (isTimeline) {
      const railY = contentTopY + 18;
      const cardY = railY + 26;
      const cardH = Math.max(126, Math.ceil(maxNeededH));
      height = cardY + cardH + 26;

      bodySvg += `<line x1="${marginX}" y1="${railY}" x2="${width - marginX}" y2="${railY}" stroke="${p.primary}" stroke-width="3" stroke-opacity="0.35"/>`;

      prepared.forEach((item, i) => {
        const x = marginX + i * (boxW + gap);
        const cx = x + boxW / 2;
        const accent = i % 2 === 0 ? p.primary : p.secondary;

        bodySvg += `<circle cx="${cx}" cy="${railY}" r="14" fill="${accent}" stroke="#FFFFFF" stroke-width="3"/>`;
        bodySvg += `<text x="${cx}" y="${railY + 4.5}" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">${i + 1}</text>`;
        bodySvg += `<rect x="${x}" y="${cardY}" width="${boxW}" height="${cardH}" rx="12" fill="#FFFFFF" stroke="${p.border}" stroke-width="1.5"/>`;

        const labelStartY = cardY + 24;
        item.labelLines.forEach((line, li) => {
          bodySvg += `<text x="${cx}" y="${labelStartY + li * 16}" text-anchor="middle" font-family="sans-serif" font-size="12.5" font-weight="700" fill="${p.heading}">${escapeXml(line)}</text>`;
        });

        const detailStartY = labelStartY + Math.max(1, item.labelLines.length) * 16 + 8;
        item.detailLines.forEach((line, li) => {
          bodySvg += `<text x="${cx}" y="${detailStartY + li * 14.5}" text-anchor="middle" font-family="sans-serif" font-size="10.8" fill="${p.mutedText}">${escapeXml(line)}</text>`;
        });
      });
    } else {
      const boxY = contentTopY + 6;
      const boxH = Math.max(142, Math.ceil(maxNeededH));
      height = boxY + boxH + 26;

      prepared.forEach((item, i) => {
        const x = marginX + i * (boxW + gap);
        const cx = x + boxW / 2;
        const accent = i % 2 === 0 ? p.primary : p.secondary;
        const clipId = `vf_proc_clip_${i}`;

        defsSvg += `<clipPath id="${clipId}"><rect x="${x}" y="${boxY}" width="${boxW}" height="${boxH}" rx="14"/></clipPath>`;
        bodySvg += `<rect x="${x}" y="${boxY}" width="${boxW}" height="${boxH}" rx="14" fill="#FFFFFF" stroke="${accent}" stroke-width="2"/>`;
        bodySvg += `<rect x="${x}" y="${boxY}" width="${boxW}" height="32" fill="${accent}" clip-path="url(#${clipId})"/>`;
        bodySvg += `<text x="${cx}" y="${boxY + 21}" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">${i + 1}</text>`;

        const labelStartY = boxY + 54;
        item.labelLines.forEach((line, li) => {
          bodySvg += `<text x="${cx}" y="${labelStartY + li * 16}" text-anchor="middle" font-family="sans-serif" font-size="12.5" font-weight="700" fill="${p.heading}">${escapeXml(line)}</text>`;
        });

        const detailStartY = labelStartY + Math.max(1, item.labelLines.length) * 16 + 8;
        item.detailLines.forEach((line, li) => {
          bodySvg += `<text x="${cx}" y="${detailStartY + li * 14.5}" text-anchor="middle" font-family="sans-serif" font-size="10.8" fill="${p.mutedText}">${escapeXml(line)}</text>`;
        });

        if (i < count - 1) {
          const ax1 = x + boxW + 4;
          const ax2 = x + boxW + gap - 7;
          const ay = boxY + boxH / 2;
          bodySvg += `<line x1="${ax1}" y1="${ay}" x2="${ax2}" y2="${ay}" stroke="${p.accent}" stroke-width="2.5" stroke-linecap="round"/>`;
          bodySvg += `<polygon points="${ax2},${ay - 5} ${ax2 + 7},${ay} ${ax2},${ay + 5}" fill="${p.accent}"/>`;
        }
      });
    }
  } else if (spec.figureKind === 'cycle') {
    const count = Math.max(3, Math.min(6, nodes.length));
    const cardW = count <= 4 ? 204 : 186;
    const labelMaxChars = Math.max(12, Math.floor((cardW - 22) / 6.8));
    const detailMaxChars = Math.max(14, Math.floor((cardW - 22) / 5.6));

    const prepared = Array.from({ length: count }, (_, i) => {
      const node = nodes[i] ?? { label: `Phase ${i + 1}` };
      const labelLines = wrapFullText(node.label, labelMaxChars, 3);
      const detailLines = node.detail ? wrapFullText(node.detail, detailMaxChars, 3) : [];
      const cardH = Math.max(
        52,
        16 +
          Math.max(1, labelLines.length) * 14.5 +
          (detailLines.length > 0 ? 5 + detailLines.length * 12.5 : 0) +
          10
      );
      return { labelLines, detailLines, cardH };
    });

    const maxCardH = Math.max(...prepared.map((it) => it.cardH));
    const radiusX = count <= 4 ? 220 : 242;
    const radiusY = Math.max(132, Math.round(maxCardH * 0.9 + 72));
    const cx = width / 2;
    const cy = contentTopY + radiusY + maxCardH / 2 + 12;
    height = cy + radiusY + maxCardH / 2 + 26;

    bodySvg += `<ellipse cx="${cx}" cy="${cy}" rx="${radiusX}" ry="${radiusY}" fill="none" stroke="${p.accent}" stroke-width="2.5" stroke-dasharray="6 5" stroke-opacity="0.65"/>`;
    bodySvg += `<circle cx="${cx}" cy="${cy}" r="42" fill="${p.surfaceTint}" stroke="${p.primary}" stroke-width="2"/>`;
    bodySvg += `<text x="${cx}" y="${cy + 4.5}" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="${p.primary}">CYCLE</text>`;

    prepared.forEach((item, i) => {
      const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
      const nx = cx + Math.cos(angle) * radiusX;
      const ny = cy + Math.sin(angle) * radiusY;
      const cardX = nx - cardW / 2;
      const cardY = ny - item.cardH / 2;

      bodySvg += `<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${item.cardH}" rx="11" fill="#FFFFFF" stroke="${i % 2 === 0 ? p.primary : p.secondary}" stroke-width="2"/>`;

      const labelStartY = cardY + 21;
      item.labelLines.forEach((line, li) => {
        bodySvg += `<text x="${nx}" y="${labelStartY + li * 14.5}" text-anchor="middle" font-family="sans-serif" font-size="11.5" font-weight="700" fill="${p.heading}">${escapeXml(line)}</text>`;
      });

      const detailStartY = labelStartY + Math.max(1, item.labelLines.length) * 14.5 + 3;
      item.detailLines.forEach((line, li) => {
        bodySvg += `<text x="${nx}" y="${detailStartY + li * 12.5}" text-anchor="middle" font-family="sans-serif" font-size="9.8" fill="${p.mutedText}">${escapeXml(line)}</text>`;
      });
    });
  } else if (spec.figureKind === 'comparison') {
    const cols = Math.min(3, Math.max(2, nodes.length));
    const marginX = 32;
    const gap = 22;
    const colW = (width - marginX * 2 - gap * (cols - 1)) / cols;
    const labelMaxChars = Math.max(14, Math.floor((colW - 24) / 7.5));
    const detailMaxChars = Math.max(18, Math.floor((colW - 32) / 6.2));

    const prepared = Array.from({ length: cols }, (_, i) => {
      const node = nodes[i] ?? { label: `Option ${i + 1}` };
      const labelLines = wrapFullText(node.label, labelMaxChars, 2);
      const detailLines = wrapFullText(
        node.detail || 'Analyse comparative des caractéristiques principales.',
        detailMaxChars,
        10
      );
      return { labelLines, detailLines };
    });

    const colHeaderH = Math.max(...prepared.map((it) => (it.labelLines.length > 1 ? 54 : 42)));
    const maxDetailLines = Math.max(...prepared.map((it) => it.detailLines.length));
    const colH = Math.max(176, colHeaderH + 22 + maxDetailLines * 18.5 + 18);
    const colY = contentTopY + 4;
    height = colY + colH + 26;

    prepared.forEach((item, i) => {
      const x = marginX + i * (colW + gap);
      const colColor = i === 0 ? p.primary : i === 1 ? p.secondary : p.accent;
      const clipId = `vf_cmp_clip_${i}`;

      defsSvg += `<clipPath id="${clipId}"><rect x="${x}" y="${colY}" width="${colW}" height="${colH}" rx="14"/></clipPath>`;
      bodySvg += `<rect x="${x}" y="${colY}" width="${colW}" height="${colH}" rx="14" fill="#FFFFFF" stroke="${p.border}" stroke-width="1.5"/>`;
      bodySvg += `<rect x="${x}" y="${colY}" width="${colW}" height="${colHeaderH}" fill="${colColor}" clip-path="url(#${clipId})"/>`;

      const titleStartY = item.labelLines.length > 1 ? colY + 23 : colY + 26;
      item.labelLines.forEach((line, li) => {
        bodySvg += `<text x="${x + colW / 2}" y="${titleStartY + li * 17}" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">${escapeXml(line)}</text>`;
      });

      const detailStartY = colY + colHeaderH + 26;
      item.detailLines.forEach((line, li) => {
        bodySvg += `<text x="${x + 16}" y="${detailStartY + li * 18.5}" font-family="sans-serif" font-size="11.5" fill="${p.text}">${escapeXml(line)}</text>`;
      });
    });
  } else if (spec.figureKind === 'hierarchy') {
    const root = nodes[0] ?? { label: spec.title };
    const children = nodes.slice(1, 5);
    const rootW = 320;
    const rootX = (width - rootW) / 2;
    const rootY = contentTopY + 2;
    const rootLabelLines = wrapFullText(root.label, 34, 2);
    const rootDetailLines = root.detail ? wrapFullText(root.detail, 42, 2) : [];
    const rootH =
      18 +
      Math.max(1, rootLabelLines.length) * 16 +
      (rootDetailLines.length > 0 ? 4 + rootDetailLines.length * 13 : 0) +
      12;

    bodySvg += `<rect x="${rootX}" y="${rootY}" width="${rootW}" height="${rootH}" rx="10" fill="${p.primary}"/>`;
    const rootLabelStartY = rootY + 23;
    rootLabelLines.forEach((line, li) => {
      bodySvg += `<text x="${width / 2}" y="${rootLabelStartY + li * 16}" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">${escapeXml(line)}</text>`;
    });
    const rootDetailStartY = rootLabelStartY + Math.max(1, rootLabelLines.length) * 16 + 3;
    rootDetailLines.forEach((line, li) => {
      bodySvg += `<text x="${width / 2}" y="${rootDetailStartY + li * 13}" text-anchor="middle" font-family="sans-serif" font-size="10.2" fill="#E2E8F0">${escapeXml(line)}</text>`;
    });

    const count = Math.max(2, children.length);
    const marginX = 32;
    const gap = 18;
    const childW = (width - marginX * 2 - gap * (count - 1)) / count;
    const labelMaxChars = Math.max(10, Math.floor((childW - 22) / 7.0));
    const detailMaxChars = Math.max(12, Math.floor((childW - 22) / 5.7));

    const preparedChildren = Array.from({ length: count }, (_, i) => {
      const node = children[i] ?? { label: `Branche ${i + 1}` };
      const labelLines = wrapFullText(node.label, labelMaxChars, 4);
      const detailLines = node.detail ? wrapFullText(node.detail, detailMaxChars, 6) : [];
      const neededH =
        20 +
        Math.max(1, labelLines.length) * 15.5 +
        (detailLines.length > 0 ? 8 + detailLines.length * 14 : 0) +
        16;
      return { labelLines, detailLines, neededH };
    });

    const childH = Math.max(108, Math.ceil(Math.max(...preparedChildren.map((c) => c.neededH))));
    const branchBarY = rootY + rootH + 24;
    const childY = branchBarY + 22;
    height = childY + childH + 26;

    bodySvg += `<line x1="${width / 2}" y1="${rootY + rootH}" x2="${width / 2}" y2="${branchBarY}" stroke="${p.primary}" stroke-width="2"/>`;
    const firstCx = marginX + childW / 2;
    const lastCx = marginX + (count - 1) * (childW + gap) + childW / 2;
    bodySvg += `<line x1="${firstCx}" y1="${branchBarY}" x2="${lastCx}" y2="${branchBarY}" stroke="${p.primary}" stroke-width="2"/>`;

    preparedChildren.forEach((item, i) => {
      const x = marginX + i * (childW + gap);
      const cx = x + childW / 2;
      bodySvg += `<line x1="${cx}" y1="${branchBarY}" x2="${cx}" y2="${childY}" stroke="${p.primary}" stroke-width="2"/>`;
      bodySvg += `<rect x="${x}" y="${childY}" width="${childW}" height="${childH}" rx="10" fill="#FFFFFF" stroke="${p.secondary}" stroke-width="1.8"/>`;

      const lblStartY = childY + 24;
      item.labelLines.forEach((line, li) => {
        bodySvg += `<text x="${cx}" y="${lblStartY + li * 15.5}" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="${p.heading}">${escapeXml(line)}</text>`;
      });

      const detStartY = lblStartY + Math.max(1, item.labelLines.length) * 15.5 + 8;
      item.detailLines.forEach((line, li) => {
        bodySvg += `<text x="${cx}" y="${detStartY + li * 14}" text-anchor="middle" font-family="sans-serif" font-size="10.2" fill="${p.mutedText}">${escapeXml(line)}</text>`;
      });
    });
  } else {
    // 'concept-map' | 'geometric'
    const center = nodes[0] ?? { label: spec.title };
    const satellites = nodes.slice(1, 6);
    const satW = satellites.length <= 4 ? 222 : 196;
    const labelMaxChars = Math.max(14, Math.floor((satW - 24) / 6.7));
    const detailMaxChars = Math.max(16, Math.floor((satW - 24) / 5.5));

    const cLines = wrapFullText(center.label, 16, 3);
    const centerR = Math.max(54, 34 + cLines.length * 10);

    const preparedSats = satellites.map((sat) => {
      const labelLines = wrapFullText(sat.label, labelMaxChars, 3);
      const detailLines = sat.detail ? wrapFullText(sat.detail, detailMaxChars, 4) : [];
      const satH = Math.max(
        52,
        16 +
          Math.max(1, labelLines.length) * 14.5 +
          (detailLines.length > 0 ? 5 + detailLines.length * 12.5 : 0) +
          10
      );
      return { labelLines, detailLines, satH };
    });

    const maxSatH = Math.max(52, ...preparedSats.map((s) => s.satH));
    const rx = 248;
    const ry = Math.max(124, Math.round(maxSatH * 0.85 + 70));
    const cx = width / 2;
    const cy = contentTopY + ry + maxSatH / 2 + 12;
    height = cy + ry + maxSatH / 2 + 26;

    preparedSats.forEach((item, i) => {
      const angle = (Math.PI * 2 * i) / Math.max(1, preparedSats.length) - Math.PI / 2;
      const sx = cx + Math.cos(angle) * rx;
      const sy = cy + Math.sin(angle) * ry;
      const cardX = sx - satW / 2;
      const cardY = sy - item.satH / 2;

      bodySvg += `<line x1="${cx}" y1="${cy}" x2="${sx}" y2="${sy}" stroke="${p.border}" stroke-width="2"/>`;
      bodySvg += `<rect x="${cardX}" y="${cardY}" width="${satW}" height="${item.satH}" rx="12" fill="#FFFFFF" stroke="${p.secondary}" stroke-width="1.8"/>`;

      const lblStartY = cardY + 21;
      item.labelLines.forEach((line, li) => {
        bodySvg += `<text x="${sx}" y="${lblStartY + li * 14.5}" text-anchor="middle" font-family="sans-serif" font-size="11.2" font-weight="600" fill="${p.heading}">${escapeXml(line)}</text>`;
      });

      const detStartY = lblStartY + Math.max(1, item.labelLines.length) * 14.5 + 3;
      item.detailLines.forEach((line, li) => {
        bodySvg += `<text x="${sx}" y="${detStartY + li * 12.5}" text-anchor="middle" font-family="sans-serif" font-size="9.8" fill="${p.mutedText}">${escapeXml(line)}</text>`;
      });
    });

    bodySvg += `<circle cx="${cx}" cy="${cy}" r="${centerR}" fill="${p.primary}" stroke="#FFFFFF" stroke-width="3"/>`;
    const cBlockH = Math.max(1, cLines.length) * 15;
    const cStartY = cy - cBlockH / 2 + 11;
    cLines.forEach((line, li) => {
      bodySvg += `<text x="${cx}" y="${cStartY + li * 15}" text-anchor="middle" font-family="sans-serif" font-size="12.5" font-weight="700" fill="#FFFFFF">${escapeXml(line)}</text>`;
    });
  }

  const titleTextSvg = titleLines
    .map((line, li) => {
      const ty = titleLines.length > 1 ? 45 + li * 21 : 50;
      return `<text x="42" y="${ty}" font-family="sans-serif" font-size="16" font-weight="700" fill="#FFFFFF">${escapeXml(line)}</text>`;
    })
    .join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  ${defsSvg ? `<defs>${defsSvg}</defs>` : ''}
  <rect width="${width}" height="${height}" rx="16" fill="${p.surfaceTint}" stroke="${p.border}" stroke-width="2"/>
  <rect x="24" y="20" width="${width - 48}" height="${headerH}" rx="10" fill="${p.primary}"/>
  ${titleTextSvg}
  ${bodySvg}
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
