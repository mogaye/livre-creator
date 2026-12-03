import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getLucideIconComponent } from './iconLibrary';

function readAttr(attrs: string, name: string): string | null {
  const match = attrs.match(new RegExp(`\\b${name}="([^"]*)"`, 'i'));
  return match ? match[1] : null;
}

function numAttr(attrs: string, name: string, fallback = 0): number {
  const raw = readAttr(attrs, name);
  if (raw === null) return fallback;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : fallback;
}

function pointsToPath(pointsRaw: string, close: boolean): string | null {
  const nums = pointsRaw
    .trim()
    .split(/[\s,]+/)
    .map((s) => Number.parseFloat(s))
    .filter((n) => Number.isFinite(n));
  if (nums.length < 4) return null;
  const parts: string[] = [`M ${nums[0]} ${nums[1]}`];
  for (let i = 2; i + 1 < nums.length; i += 2) {
    parts.push(`L ${nums[i]} ${nums[i + 1]}`);
  }
  if (close) parts.push('Z');
  return parts.join(' ');
}

export function renderIconSvgMarkup(name: string, color = '#2E6F40', strokeWidth = 2): string {
  const Comp = getLucideIconComponent(name);
  return renderToStaticMarkup(
    React.createElement(Comp, {
      color,
      strokeWidth,
    })
  );
}

export function extractIconSvgPaths(name: string): string[] {
  const svg = renderIconSvgMarkup(name, 'currentColor', 2);
  const paths: string[] = [];
  const tagRegex = /<(path|circle|ellipse|rect|line|polyline|polygon)\b([^>]*?)\/?>/gi;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(svg)) !== null) {
    const tag = match[1].toLowerCase();
    const attrs = match[2] || '';

    if (tag === 'path') {
      const d = readAttr(attrs, 'd');
      if (d) paths.push(d);
    } else if (tag === 'circle') {
      const cx = numAttr(attrs, 'cx');
      const cy = numAttr(attrs, 'cy');
      const r = numAttr(attrs, 'r');
      if (r > 0) {
        paths.push(`M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`);
      }
    } else if (tag === 'ellipse') {
      const cx = numAttr(attrs, 'cx');
      const cy = numAttr(attrs, 'cy');
      const rx = numAttr(attrs, 'rx');
      const ry = numAttr(attrs, 'ry');
      if (rx > 0 && ry > 0) {
        paths.push(`M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`);
      }
    } else if (tag === 'rect') {
      const x = numAttr(attrs, 'x');
      const y = numAttr(attrs, 'y');
      const w = numAttr(attrs, 'width');
      const h = numAttr(attrs, 'height');
      const rx = Math.min(w / 2, numAttr(attrs, 'rx', numAttr(attrs, 'ry', 0)));
      if (w > 0 && h > 0) {
        if (rx > 0.01) {
          paths.push(
            `M ${x + rx} ${y} L ${x + w - rx} ${y} Q ${x + w} ${y} ${x + w} ${y + rx} L ${x + w} ${y + h - rx} Q ${x + w} ${y + h} ${x + w - rx} ${y + h} L ${x + rx} ${y + h} Q ${x} ${y + h} ${x} ${y + h - rx} L ${x} ${y + rx} Q ${x} ${y} ${x + rx} ${y} Z`
          );
        } else {
          paths.push(`M ${x} ${y} L ${x + w} ${y} L ${x + w} ${y + h} L ${x} ${y + h} Z`);
        }
      }
    } else if (tag === 'line') {
      const x1 = numAttr(attrs, 'x1');
      const y1 = numAttr(attrs, 'y1');
      const x2 = numAttr(attrs, 'x2');
      const y2 = numAttr(attrs, 'y2');
      paths.push(`M ${x1} ${y1} L ${x2} ${y2}`);
    } else if (tag === 'polyline' || tag === 'polygon') {
      const pts = readAttr(attrs, 'points');
      if (pts) {
        const d = pointsToPath(pts, tag === 'polygon');
        if (d) paths.push(d);
      }
    }
  }

  return paths;
}
