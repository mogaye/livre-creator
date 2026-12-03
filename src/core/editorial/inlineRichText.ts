import type { TextRun } from '../model/types';
import { compactRuns } from '../import/richTextParser';

interface InlineFormat {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  sup?: boolean;
  sub?: boolean;
  color?: string;
  bgColor?: string;
  fontFamily?: string;
  fontSizePt?: number;
  letterSpacingPt?: number;
  smallCaps?: boolean;
  textCase?: TextRun['textCase'];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(val: string): string {
  return val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function runsToEditableHtml(runs: TextRun[], zoom = 1): string {
  if (!runs || runs.length === 0) return '';
  let html = runs
    .map((run) => {
      if (!run.text) return '';
      const lines = run.text.split('\n');
      const inner = lines.map((seg) => escapeHtml(seg)).join('<br>');

      const cssParts: string[] = [];
      const dataAttrs: string[] = [];
      if (run.bold) cssParts.push('font-weight: 700');
      if (run.italic) cssParts.push('font-style: italic');
      const decorations = [run.underline ? 'underline' : '', run.strike ? 'line-through' : ''].filter(Boolean);
      if (decorations.length > 0) cssParts.push(`text-decoration: ${decorations.join(' ')}`);
      if (run.color) cssParts.push(`color: ${escapeAttr(run.color)}`);
      if (run.bgColor) cssParts.push(`background-color: ${escapeAttr(run.bgColor)}`);
      if (run.fontFamily) cssParts.push(`font-family: ${escapeAttr(run.fontFamily)}`);
      if (run.fontSizePt) {
        cssParts.push(`font-size: ${run.fontSizePt * zoom}pt`);
        dataAttrs.push(`data-font-pt="${run.fontSizePt}"`);
      }
      if (run.letterSpacingPt) {
        cssParts.push(`letter-spacing: ${run.letterSpacingPt * zoom}pt`);
        dataAttrs.push(`data-ls-pt="${run.letterSpacingPt}"`);
      }
      if (run.smallCaps) cssParts.push('font-variant: small-caps');
      if (run.textCase === 'upper') cssParts.push('text-transform: uppercase');
      else if (run.textCase === 'lower') cssParts.push('text-transform: lowercase');
      else if (run.textCase === 'title') cssParts.push('text-transform: capitalize');

      const attrsStr = [
        ...(cssParts.length > 0 ? [`style="${cssParts.join('; ')}"`] : []),
        ...dataAttrs,
      ].join(' ');

      if (run.sup) {
        return attrsStr ? `<sup ${attrsStr}>${inner}</sup>` : `<sup>${inner}</sup>`;
      }
      if (run.sub) {
        return attrsStr ? `<sub ${attrsStr}>${inner}</sub>` : `<sub>${inner}</sub>`;
      }
      if (attrsStr) {
        return `<span ${attrsStr}>${inner}</span>`;
      }
      return inner;
    })
    .join('');

  const fullPlain = runs.map((r) => r.text).join('');
  if (fullPlain.endsWith('\n')) {
    html += '<br data-sentinel="1">';
  }
  return html;
}

function parseInlineCss(el: Element, parent: InlineFormat, zoom = 1): InlineFormat {
  const next: InlineFormat = { ...parent };
  const styleAttr = el.getAttribute('style');
  const dataFontPt = el.getAttribute('data-font-pt');
  const dataLsPt = el.getAttribute('data-ls-pt');
  if (dataFontPt) {
    const parsed = Number.parseFloat(dataFontPt);
    if (Number.isFinite(parsed) && parsed > 0) next.fontSizePt = parsed;
  }
  if (dataLsPt) {
    const parsed = Number.parseFloat(dataLsPt);
    if (Number.isFinite(parsed)) next.letterSpacingPt = parsed;
  }
  if (!styleAttr) return next;
  const s = styleAttr.toLowerCase();

  const fwMatch = s.match(/font-weight\s*:\s*([^;]+)/);
  if (fwMatch) {
    const val = fwMatch[1].trim();
    const num = Number.parseInt(val, 10);
    if (val === 'bold' || val === 'bolder' || (Number.isFinite(num) && num >= 600)) {
      next.bold = true;
    } else if (val === 'normal' || val === 'lighter' || (Number.isFinite(num) && num < 600)) {
      next.bold = false;
    }
  }

  const fsMatch = s.match(/font-style\s*:\s*([^;]+)/);
  if (fsMatch) {
    const val = fsMatch[1].trim();
    if (val === 'italic' || val === 'oblique') next.italic = true;
    else if (val === 'normal') next.italic = false;
  }

  const tdMatch = s.match(/text-decoration(?:-line)?\s*:\s*([^;]+)/);
  if (tdMatch) {
    const val = tdMatch[1].trim();
    if (val.includes('underline')) next.underline = true;
    if (val.includes('line-through')) next.strike = true;
    if (val === 'none') {
      next.underline = false;
      next.strike = false;
    }
  }

  const htmlEl = el as HTMLElement;
  if (htmlEl.style) {
    if (htmlEl.style.color) next.color = htmlEl.style.color;
    if (htmlEl.style.backgroundColor) next.bgColor = htmlEl.style.backgroundColor;
    if (htmlEl.style.fontFamily) next.fontFamily = htmlEl.style.fontFamily;
    if (!dataFontPt && htmlEl.style.fontSize && htmlEl.style.fontSize.endsWith('pt')) {
      const parsed = Number.parseFloat(htmlEl.style.fontSize);
      if (Number.isFinite(parsed) && parsed > 0) {
        next.fontSizePt = zoom > 0 ? Math.round((parsed / zoom) * 100) / 100 : parsed;
      }
    }
    if (!dataLsPt && htmlEl.style.letterSpacing && htmlEl.style.letterSpacing.endsWith('pt')) {
      const parsed = Number.parseFloat(htmlEl.style.letterSpacing);
      if (Number.isFinite(parsed)) {
        next.letterSpacingPt = zoom > 0 ? Math.round((parsed / zoom) * 100) / 100 : parsed;
      }
    }
    if (htmlEl.style.fontVariant === 'small-caps') next.smallCaps = true;
  }

  return next;
}

function buildRunFromFormat(text: string, fmt: InlineFormat): TextRun {
  const run: TextRun = { text };
  if (fmt.bold) run.bold = true;
  if (fmt.italic) run.italic = true;
  if (fmt.underline) run.underline = true;
  if (fmt.strike) run.strike = true;
  if (fmt.sup) run.sup = true;
  if (fmt.sub) run.sub = true;
  if (fmt.color) run.color = fmt.color;
  if (fmt.bgColor) run.bgColor = fmt.bgColor;
  if (fmt.fontFamily) run.fontFamily = fmt.fontFamily;
  if (fmt.fontSizePt) run.fontSizePt = fmt.fontSizePt;
  if (fmt.letterSpacingPt) run.letterSpacingPt = fmt.letterSpacingPt;
  if (fmt.smallCaps) run.smallCaps = true;
  if (fmt.textCase && fmt.textCase !== 'none') run.textCase = fmt.textCase;
  return run;
}

export function domToTextRuns(rootEl: HTMLElement, zoom = 1): TextRun[] {
  const rawRuns: TextRun[] = [];
  const blockChildTags = new Set(['div', 'p', 'li', 'blockquote']);

  const walk = (node: Node, parentFmt: InlineFormat) => {
    const children = Array.from(node.childNodes);
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (child.nodeType === 3) {
        const text = (child.textContent ?? '').replace(/\u00a0/g, ' ');
        if (text.length > 0) {
          rawRuns.push(buildRunFromFormat(text, parentFmt));
        }
        continue;
      }
      if (child.nodeType !== 1) continue;
      const el = child as Element;
      const tag = el.tagName.toLowerCase();

      if (tag === 'br') {
        if (el.hasAttribute('data-sentinel')) {
          continue;
        }
        // Ignorer un éventuel <br> synthétique ajouté par le navigateur tout à la fin du contentEditable
        const isTrailingSynthetic =
          node === rootEl && i === children.length - 1 && (el.getAttribute('type') === '_moz' || rawRuns.length === 0 || !rawRuns[rawRuns.length - 1].text.endsWith('\n'));
        if (isTrailingSynthetic && node === rootEl && i === children.length - 1 && children.length > 1) {
          // Si le texte se termine déjà par du contenu et que le navigateur ajoute un <br> sentinelle final
          continue;
        }
        if (node === rootEl && children.length === 1) {
          continue;
        }
        rawRuns.push(buildRunFromFormat('\n', parentFmt));
        continue;
      }

      let fmt: InlineFormat = { ...parentFmt };
      if (tag === 'b' || tag === 'strong') fmt.bold = true;
      if (tag === 'i' || tag === 'em') fmt.italic = true;
      if (tag === 'u' || tag === 'ins') fmt.underline = true;
      if (tag === 's' || tag === 'strike' || tag === 'del') fmt.strike = true;
      if (tag === 'sup') fmt.sup = true;
      if (tag === 'sub') fmt.sub = true;
      fmt = parseInlineCss(el, fmt, zoom);

      if (blockChildTags.has(tag) && rawRuns.length > 0 && !rawRuns[rawRuns.length - 1].text.endsWith('\n')) {
        rawRuns.push(buildRunFromFormat('\n', parentFmt));
      }

      walk(el, fmt);
    }
  };

  walk(rootEl, {});
  const compacted = compactRuns(rawRuns);
  return compacted.length > 0 ? compacted : [{ text: '' }];
}

export function splitRunsAtOffset(runs: TextRun[], offset: number): { before: TextRun[]; after: TextRun[] } {
  const safeRuns = runs.length > 0 ? runs : [{ text: '' }];
  const before: TextRun[] = [];
  const after: TextRun[] = [];
  let cursor = 0;

  for (const run of safeRuns) {
    const len = run.text.length;
    const start = cursor;
    const end = cursor + len;
    cursor = end;

    if (end <= offset) {
      before.push({ ...run });
    } else if (start >= offset) {
      after.push({ ...run });
    } else {
      const splitAt = offset - start;
      const leftTxt = run.text.slice(0, splitAt);
      const rightTxt = run.text.slice(splitAt);
      if (leftTxt.length > 0) before.push({ ...run, text: leftTxt });
      if (rightTxt.length > 0) after.push({ ...run, text: rightTxt });
    }
  }

  return {
    before: before.length > 0 ? compactRuns(before) : [{ text: '' }],
    after: after.length > 0 ? compactRuns(after) : [{ text: '' }],
  };
}

export function getCaretCharOffset(rootEl: HTMLElement): number | null {
  if (typeof window === 'undefined') return null;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!rootEl.contains(range.startContainer)) return null;

  let offset = 0;
  let found = false;

  const walk = (node: Node) => {
    if (found) return;
    if (node === range.startContainer) {
      if (node.nodeType === 3) {
        offset += range.startOffset;
        found = true;
        return;
      }
      const children = Array.from(node.childNodes);
      for (let i = 0; i < Math.min(range.startOffset, children.length); i++) {
        countFullNode(children[i]);
      }
      found = true;
      return;
    }

    if (node.nodeType === 3) {
      offset += (node.textContent ?? '').length;
      return;
    }
    if (node.nodeType === 1) {
      const tag = (node as Element).tagName.toLowerCase();
      if (tag === 'br') {
        offset += 1;
        return;
      }
      for (const child of Array.from(node.childNodes)) {
        if (found) break;
        walk(child);
      }
    }
  };

  const countFullNode = (node: Node) => {
    if (node.nodeType === 3) {
      offset += (node.textContent ?? '').length;
      return;
    }
    if (node.nodeType === 1) {
      const tag = (node as Element).tagName.toLowerCase();
      if (tag === 'br') {
        offset += 1;
        return;
      }
      for (const child of Array.from(node.childNodes)) {
        countFullNode(child);
      }
    }
  };

  walk(rootEl);
  return found ? offset : null;
}

export function setCaretCharOffset(rootEl: HTMLElement, targetOffset: number): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const sel = window.getSelection();
  if (!sel) return;

  let remaining = Math.max(0, targetOffset);
  const range = document.createRange();
  let placed = false;

  const walk = (node: Node) => {
    if (placed) return;
    if (node.nodeType === 3) {
      const len = (node.textContent ?? '').length;
      if (remaining <= len) {
        range.setStart(node, remaining);
        range.collapse(true);
        placed = true;
        return;
      }
      remaining -= len;
      return;
    }
    if (node.nodeType === 1) {
      const el = node as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === 'br') {
        if (remaining <= 1) {
          const parent = el.parentNode;
          if (parent) {
            const idx = Array.from(parent.childNodes).indexOf(el);
            range.setStart(parent, remaining === 0 ? idx : idx + 1);
            range.collapse(true);
            placed = true;
            return;
          }
        }
        remaining -= 1;
        return;
      }
      for (const child of Array.from(node.childNodes)) {
        if (placed) break;
        walk(child);
      }
    }
  };

  walk(rootEl);

  if (!placed) {
    range.selectNodeContents(rootEl);
    range.collapse(false);
  }

  sel.removeAllRanges();
  sel.addRange(range);
}
