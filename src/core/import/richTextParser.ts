import type { Chapter, FlowBlock, TableCell, TableData, TextRun } from '../model/types';
import { createId } from '../model/defaults';
import {
  containsMathExpression,
  extractMathFromDomElement,
  looksLikeStandaloneMathEquation,
  parseStandaloneEquationLine,
  renderKatexHtml,
  splitProsePrefixFromMath,
  splitTextIntoMathSegments,
} from '../editorial/mathEngine';

export interface ParsedNovelContent {
  chapters: Chapter[];
  blocks: FlowBlock[];
  paragraphCount: number;
  wordCount: number;
  equationCount: number;
  headingCount: number;
  listCount: number;
  tableCount: number;
}

export interface ParseNovelOptions {
  sectionId: string;
  detectChapters?: boolean;
  chapterColor?: string;
  extractEquations?: boolean;
  extractTables?: boolean;
  reorganize?: boolean;
}

interface InlineFormatState {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  sup?: boolean;
  sub?: boolean;
  color?: string;
}

function sameFormat(a: TextRun, b: TextRun): boolean {
  return (
    Boolean(a.bold) === Boolean(b.bold) &&
    Boolean(a.italic) === Boolean(b.italic) &&
    Boolean(a.underline) === Boolean(b.underline) &&
    Boolean(a.strike) === Boolean(b.strike) &&
    Boolean(a.sup) === Boolean(b.sup) &&
    Boolean(a.sub) === Boolean(b.sub) &&
    a.color === b.color &&
    a.fontFamily === b.fontFamily &&
    a.fontSizePt === b.fontSizePt
  );
}

export function compactRuns(runs: TextRun[]): TextRun[] {
  const out: TextRun[] = [];
  for (const r of runs) {
    if (!r.text) continue;
    const prev = out[out.length - 1];
    if (prev && sameFormat(prev, r)) {
      prev.text += r.text;
    } else {
      const clean: TextRun = { text: r.text };
      if (r.bold) clean.bold = true;
      if (r.italic) clean.italic = true;
      if (r.underline) clean.underline = true;
      if (r.strike) clean.strike = true;
      if (r.sup) clean.sup = true;
      if (r.sub) clean.sub = true;
      if (r.color) clean.color = r.color;
      if (r.fontFamily) clean.fontFamily = r.fontFamily;
      if (r.fontSizePt) clean.fontSizePt = r.fontSizePt;
      out.push(clean);
    }
  }
  return out;
}

function parseStyleOverrides(styleAttr: string | null, current: InlineFormatState): InlineFormatState {
  if (!styleAttr) return current;
  const next: InlineFormatState = { ...current };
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
    if (val === 'italic' || val === 'oblique') {
      next.italic = true;
    } else if (val === 'normal') {
      next.italic = false;
    }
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

  const colorMatch = s.match(/(?:^|;)\s*color\s*:\s*([^;]+)/);
  if (colorMatch) {
    const rawColor = colorMatch[1].trim();
    const isNeutralDefault =
      rawColor === 'inherit' ||
      rawColor === 'initial' ||
      rawColor === 'black' ||
      rawColor === '#000' ||
      rawColor === '#000000' ||
      rawColor === 'rgb(0, 0, 0)' ||
      rawColor === 'rgb(0,0,0)';
    if (rawColor && !isNeutralDefault) {
      next.color = rawColor;
    }
  }

  return next;
}

function deriveElementFormat(el: Element, parentFmt: InlineFormatState): InlineFormatState {
  const tag = el.tagName.toLowerCase();
  let fmt: InlineFormatState = { ...parentFmt };

  if (tag === 'b' || tag === 'strong') fmt.bold = true;
  if (tag === 'i' || tag === 'em') fmt.italic = true;
  if (tag === 'u' || tag === 'ins') fmt.underline = true;
  if (tag === 's' || tag === 'strike' || tag === 'del') fmt.strike = true;
  if (tag === 'sup') fmt.sup = true;
  if (tag === 'sub') fmt.sub = true;

  // CSS inline style overrides HTML tag (important pour Google Docs qui enveloppe dans <b style="font-weight:normal">)
  fmt = parseStyleOverrides(el.getAttribute('style'), fmt);
  // Ne jamais importer le soulignement automatique des liens hypertexte <a>
  if (tag === 'a') {
    fmt.underline = parentFmt.underline ?? false;
  }
  return fmt;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function inlineTextToHtml(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/__([^_]+)__/g, '<u>$1</u>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/~~([^~]+)~~/g, '<s>$1</s>');
  return out;
}

export function plainTextToCleanHtml(text: string): string {
  const normalized = text.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const parts: string[] = [];
  let consecutiveBlanks = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      consecutiveBlanks += 1;
      if (consecutiveBlanks >= 2 && parts.length > 0) {
        parts.push('<p><br></p>');
      }
      continue;
    }
    consecutiveBlanks = 0;
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const lvl = hMatch[1].length;
      parts.push(`<h${lvl}>${inlineTextToHtml(hMatch[2])}</h${lvl}>`);
    } else {
      parts.push(`<p>${inlineTextToHtml(line)}</p>`);
    }
  }
  return parts.join('');
}

const ORDINAL_OR_FOOTNOTE_SUP_RE =
  /^(?:er|ère|ere|re|e|ème|eme|ième|ieme|o|os|me|mes|de|des|ie|nd|nde|rd|th|st|bis|ter|quater|\[\d+\]|\*+|†|‡)$/i;
const MATH_SCRIPT_FUNC_BASES = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'ln', 'log', 'exp', 'lim', 'max', 'min', 'sup', 'inf']);

function getHtmlScriptKind(el: Element): 'sup' | 'sub' | null {
  const tag = el.tagName.toLowerCase();
  if (tag === 'sup') return 'sup';
  if (tag === 'sub') return 'sub';
  const style = (el.getAttribute('style') ?? '').toLowerCase();
  if (/vertical-align\s*:\s*super\b/.test(style)) return 'sup';
  if (/vertical-align\s*:\s*sub\b/.test(style)) return 'sub';
  return null;
}

function shouldConvertHtmlScriptToMath(el: Element, kind: 'sup' | 'sub', prevPlainText: string): boolean {
  const inner = (el.textContent ?? '').replace(/\u00a0/g, ' ').trim();
  if (!inner || inner.length > 24 || inner.includes('\n')) return false;
  if (el.querySelector('a, img, button, sup, sub')) return false;
  if (!prevPlainText || /\s$/.test(prevPlainText)) return false;

  if (kind === 'sup' && ORDINAL_OR_FOOTNOTE_SUP_RE.test(inner)) {
    return false;
  }

  // Vérifier que le contenu du sup/sub ressemble bien à un exposant/indice mathématique
  if (!/^[+\-−]?[0-9a-zA-Zα-ωΑ-Ω()+*×·/,\s-]+$/.test(inner)) {
    return false;
  }

  // Vérifier la base qui précède immédiatement
  if (/[)\]}]$/.test(prevPlainText)) {
    return true;
  }
  const numMatch = prevPlainText.match(/(\d+)$/);
  if (numMatch) {
    // Éviter de convertir une note de bas de page après une année à 4 chiffres ("en 2024¹")
    if (kind === 'sup' && numMatch[1].length >= 4 && /^\d+$/.test(inner)) {
      return false;
    }
    return true;
  }
  const wordMatch = prevPlainText.match(/([A-Za-zÀ-ÖØ-öø-ÿα-ωΑ-Ω]+)$/);
  if (wordMatch) {
    const base = wordMatch[1];
    if (/[À-ÖØ-öø-ÿ]/.test(base)) return false;
    if (base.length <= 2) return true;
    if (MATH_SCRIPT_FUNC_BASES.has(base.toLowerCase())) return true;
    return false;
  }
  return false;
}

function serializeCleanInlineNodes(
  node: Node,
  parentFmt: InlineFormatState,
  preserveNewlines = false
): string {
  if (node.nodeType === 3) {
    const txt = (node.textContent ?? '').replace(/\u00a0/g, ' ');
    if (!txt) return '';
    let html = escapeHtml(txt);
    if (preserveNewlines) {
      html = html.replace(/\r\n?|\n/g, '<br>');
    }
    if (parentFmt.sub) html = `<sub>${html}</sub>`;
    if (parentFmt.sup) html = `<sup>${html}</sup>`;
    if (parentFmt.strike) html = `<s>${html}</s>`;
    if (parentFmt.underline) html = `<u>${html}</u>`;
    if (parentFmt.italic) html = `<em>${html}</em>`;
    if (parentFmt.bold) html = `<strong>${html}</strong>`;
    if (parentFmt.color) html = `<span style="color:${escapeAttrVal(parentFmt.color)}">${html}</span>`;
    return html;
  }

  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  const role = (el.getAttribute('role') ?? '').toLowerCase();

  // Extract equations from KaTeX / MathJax / MathML / data-bs-math BEFORE stripping script or duplicating DOM
  const mathFound = extractMathFromDomElement(el);
  if (mathFound) {
    const isStandaloneDisplay =
      mathFound.displayMode && looksLikeStandaloneMathEquation(`$$${mathFound.latex}$$`);
    if (isStandaloneDisplay) {
      return `<br>${escapeHtml(`$$${mathFound.latex}$$`)}<br>`;
    }
    if (mathFound.displayMode) {
      const splitProse = splitProsePrefixFromMath(mathFound.latex);
      if (splitProse) {
        return escapeHtml(splitProse.prefix) + escapeHtml(`$${splitProse.math}$`);
      }
      return escapeHtml(`$${mathFound.latex}$`);
    }
    return escapeHtml(`$${mathFound.latex}$`);
  }

  if (tag === 'script' || tag === 'style' || tag === 'meta' || tag === 'link' || tag === 'xml' || tag === 'colgroup' || tag === 'col') {
    return '';
  }
  if (tag === 'br') return '<br>';

  const styleAttr = (el.getAttribute('style') ?? '').toLowerCase();
  const nextPreserveNewlines =
    preserveNewlines || tag === 'pre' || /white-space\s*:\s*pre/i.test(styleAttr);

  const fmt = deriveElementFormat(el, parentFmt);

  // Convertir les grilles/tableaux ARIA (Notion, Airtable, apps web) en véritables <table>
  if ((role === 'table' || role === 'grid') && el.querySelector('[role="row"]')) {
    const rowEls = Array.from(el.querySelectorAll('[role="row"]')).filter(
      (r) => r.closest('[role="table"], [role="grid"]') === el
    );
    const rowsHtml = rowEls
      .map((r) => {
        const cells = Array.from(
          r.querySelectorAll('[role="columnheader"], [role="rowheader"], [role="cell"], [role="gridcell"]')
        ).filter((c) => c.closest('[role="row"]') === r);
        if (cells.length === 0) return '';
        return `<tr>${cells
          .map((c) => {
            const cRole = (c.getAttribute('role') ?? '').toLowerCase();
            const cellTag = cRole === 'columnheader' ? 'th' : 'td';
            let inner = '';
            for (const ch of Array.from(c.childNodes)) {
              inner += serializeCleanInlineNodes(ch, fmt, nextPreserveNewlines);
            }
            return `<${cellTag}>${inner}</${cellTag}>`;
          })
          .join('')}</tr>`;
      })
      .filter(Boolean)
      .join('');
    return rowsHtml ? `<table><tbody>${rowsHtml}</tbody></table>` : '';
  }

  let childrenHtml = '';
  let captionHtml = '';
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === 1) {
      const childEl = child as Element;
      if (tag === 'table' && childEl.tagName.toLowerCase() === 'caption') {
        const capInner = Array.from(childEl.childNodes)
          .map((cn) => serializeCleanInlineNodes(cn, fmt, nextPreserveNewlines))
          .join('')
          .trim();
        if (capInner) captionHtml += `<p><strong>${capInner}</strong></p>`;
        continue;
      }
      const scriptKind = !fmt.sup && !fmt.sub ? getHtmlScriptKind(childEl) : null;
      if (scriptKind) {
        const prevPlain = childrenHtml.replace(/<[^>]+>/g, '');
        if (shouldConvertHtmlScriptToMath(childEl, scriptKind, prevPlain)) {
          const inner = (childEl.textContent ?? '').replace(/\u00a0/g, ' ').trim();
          const token = `${scriptKind === 'sup' ? '^' : '_'}{${inner}}`;
          childrenHtml += escapeHtml(token);
          continue;
        }
      }
    }
    childrenHtml += serializeCleanInlineNodes(child, fmt, nextPreserveNewlines);
  }

  if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
    return `<${tag}>${childrenHtml}</${tag}>`;
  }
  if (tag === 'p' || tag === 'div' || tag === 'blockquote' || tag === 'li') {
    return `<${tag}>${childrenHtml || '<br>'}</${tag}>`;
  }
  if (tag === 'pre') {
    return `<p>${childrenHtml || '<br>'}</p>`;
  }
  if (tag === 'table') {
    return `${captionHtml}<table>${childrenHtml}</table>`;
  }
  if (tag === 'ul' || tag === 'ol' || tag === 'thead' || tag === 'tbody' || tag === 'tfoot' || tag === 'tr') {
    return `<${tag}>${childrenHtml}</${tag}>`;
  }
  if (tag === 'th' || tag === 'td') {
    const colspan = el.getAttribute('colspan');
    const rowspan = el.getAttribute('rowspan');
    const alignAttr = (el.getAttribute('align') ?? '').toLowerCase();
    const alignMatch = styleAttr.match(/text-align\s*:\s*(left|center|right|justify)/);
    const alignVal = alignMatch?.[1] ?? (['left', 'center', 'right', 'justify'].includes(alignAttr) ? alignAttr : '');
    const attrs = [
      colspan && Number(colspan) > 1 ? ` colspan="${escapeAttrVal(colspan)}"` : '',
      rowspan && Number(rowspan) > 1 ? ` rowspan="${escapeAttrVal(rowspan)}"` : '',
      alignVal && alignVal !== 'left' ? ` style="text-align:${escapeAttrVal(alignVal)}"` : '',
    ].join('');
    return `<${tag}${attrs}>${childrenHtml}</${tag}>`;
  }
  return childrenHtml;
}

export function sanitizePastedHtml(rawHtml: string): string {
  if (typeof DOMParser === 'undefined') {
    return plainTextToCleanHtml(rawHtml.replace(/<[^>]+>/g, ' '));
  }
  const cleanedRaw = rawHtml
    .replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '')
    .replace(/<!--StartFragment-->|<!--EndFragment-->/gi, '');
  const parser = new DOMParser();
  const doc = parser.parseFromString(cleanedRaw, 'text/html');
  let out = '';
  for (const child of Array.from(doc.body.childNodes)) {
    if (child.nodeType === 1) {
      const childEl = child as Element;
      const scriptKind = getHtmlScriptKind(childEl);
      if (scriptKind) {
        const prevPlain = out.replace(/<[^>]+>/g, '');
        if (shouldConvertHtmlScriptToMath(childEl, scriptKind, prevPlain)) {
          const inner = (childEl.textContent ?? '').replace(/\u00a0/g, ' ').trim();
          out += escapeHtml(`${scriptKind === 'sup' ? '^' : '_'}{${inner}}`);
          continue;
        }
      }
    }
    out += serializeCleanInlineNodes(child, {});
  }
  return out;
}

function collectRunsFromNode(node: Node, parentFmt: InlineFormatState, out: TextRun[]): void {
  if (node.nodeType === 3) {
    const raw = (node.textContent ?? '').replace(/\u00a0/g, ' ');
    if (!raw) return;
    out.push({
      text: raw,
      ...(parentFmt.bold ? { bold: true } : {}),
      ...(parentFmt.italic ? { italic: true } : {}),
      ...(parentFmt.underline ? { underline: true } : {}),
      ...(parentFmt.strike ? { strike: true } : {}),
      ...(parentFmt.sup ? { sup: true } : {}),
      ...(parentFmt.sub ? { sub: true } : {}),
      ...(parentFmt.color ? { color: parentFmt.color } : {}),
    });
    return;
  }

  if (node.nodeType !== 1) return;
  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  const mathFound = extractMathFromDomElement(el);
  if (mathFound) {
    const rawAttr = el.getAttribute('data-bs-math');
    const isStandaloneDisplay =
      mathFound.displayMode && looksLikeStandaloneMathEquation(`$$${mathFound.latex}$$`);
    if (isStandaloneDisplay) {
      const token = rawAttr || `$$${mathFound.latex}$$`;
      if (out.length > 0 && !out[out.length - 1].text.endsWith('\n')) {
        out.push({ text: '\n' });
      }
      out.push({
        text: token,
        ...(parentFmt.bold ? { bold: true } : {}),
        ...(parentFmt.italic ? { italic: true } : {}),
      });
      out.push({ text: '\n' });
    } else if (mathFound.displayMode) {
      const splitProse = splitProsePrefixFromMath(mathFound.latex);
      if (splitProse) {
        out.push({
          text: splitProse.prefix,
          ...(parentFmt.bold ? { bold: true } : {}),
          ...(parentFmt.italic ? { italic: true } : {}),
        });
        out.push({
          text: `$${splitProse.math}$`,
          ...(parentFmt.bold ? { bold: true } : {}),
          ...(parentFmt.italic ? { italic: true } : {}),
        });
      } else {
        out.push({
          text: rawAttr && !rawAttr.startsWith('$$') ? rawAttr : `$${mathFound.latex}$`,
          ...(parentFmt.bold ? { bold: true } : {}),
          ...(parentFmt.italic ? { italic: true } : {}),
        });
      }
    } else {
      const token = rawAttr || `$${mathFound.latex}$`;
      out.push({
        text: token,
        ...(parentFmt.bold ? { bold: true } : {}),
        ...(parentFmt.italic ? { italic: true } : {}),
      });
    }
    return;
  }

  if (tag === 'script' || tag === 'style' || tag === 'meta' || tag === 'xml') return;
  if (tag === 'br') {
    out.push({
      text: '\n',
      ...(parentFmt.bold ? { bold: true } : {}),
      ...(parentFmt.italic ? { italic: true } : {}),
      ...(parentFmt.underline ? { underline: true } : {}),
    });
    return;
  }

  const scriptKind = !parentFmt.sup && !parentFmt.sub ? getHtmlScriptKind(el) : null;
  if (scriptKind) {
    const prevRun = out[out.length - 1];
    const prevText = prevRun?.text ?? '';
    if (shouldConvertHtmlScriptToMath(el, scriptKind, prevText)) {
      const inner = (el.textContent ?? '').replace(/\u00a0/g, ' ').trim();
      const token = `${scriptKind === 'sup' ? '^' : '_'}{${inner}}`;
      if (prevRun && !prevRun.text.endsWith('\n')) {
        prevRun.text += token;
      } else {
        out.push({
          text: token,
          ...(parentFmt.bold ? { bold: true } : {}),
          ...(parentFmt.italic ? { italic: true } : {}),
          ...(parentFmt.underline ? { underline: true } : {}),
          ...(parentFmt.strike ? { strike: true } : {}),
        });
      }
      return;
    }
  }

  const fmt = deriveElementFormat(el, parentFmt);
  const isNestedCellBlock = tag === 'p' || tag === 'div' || tag === 'li' || tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4';
  if (isNestedCellBlock && out.length > 0 && !out[out.length - 1].text.endsWith('\n')) {
    out.push({ text: '\n' });
  }
  for (const child of Array.from(el.childNodes)) {
    collectRunsFromNode(child, fmt, out);
  }
  if (isNestedCellBlock && out.length > 0 && !out[out.length - 1].text.endsWith('\n')) {
    out.push({ text: '\n' });
  }
}

function isLikelyNovelChapterHeading(plain: string): boolean {
  const t = plain.trim();
  if (!t || t.length > 96 || t.includes('\n')) return false;
  if (/^(chapitre|chapter|prologue|épilogue|epilogue|partie|acte|livre|tome)\b/i.test(t)) {
    return true;
  }
  if (/^[IVXLCDM]{1,6}\s*[.\-:–—]\s+\S/.test(t)) {
    return true;
  }
  return false;
}

function detectReorganizedHeadingLevel(plain: string): 2 | 3 | null {
  const t = plain.trim();
  if (!t || t.length > 74 || t.includes('\n')) return null;
  if (/[.!?]$/.test(t)) return null;
  // Éviter de confondre une équation ou une ligne de prose "Ligne 1 : ..." avec un titre
  if (parseStandaloneEquationLine(t)) return null;
  if (/^ligne\s+\d+\s*:/i.test(t)) return null;
  if (/^(?:introduction|conclusion|résumé|resume|méthode|methode|définition|definition|théorème|theoreme|propriété|propriete|exemple|exercice|corrigé|corrige|remarque|sommaire|bibliographie|annexe)\s*:?$/i.test(t)) {
    return 2;
  }
  if (/^\d+\.\d+(?:\.\d+)*\.?\s+[A-ZÀ-Ÿ][^.!?]{2,64}$/.test(t) && !t.includes('=')) {
    return 3;
  }
  if (/^\d+\s*[.)]\s+[A-ZÀ-Ÿ][^.!?]{2,60}$/.test(t) && !t.includes('=')) {
    return 2;
  }
  if (/^(?:section|sous-partie|grand\s+[IVX]+)\s+\S/i.test(t)) {
    return 2;
  }
  return null;
}

function normalizeRunsWhitespace(runs: TextRun[]): TextRun[] {
  return compactRuns(
    runs.map((r) => ({
      ...r,
      text: r.text
        .replace(/[\u200B-\u200D\uFEFF]/g, '')
        .replace(/\u00a0/g, ' ')
        .replace(/ {2,}/g, ' '),
    }))
  );
}

function splitRunsByNewlineLines(runs: TextRun[]): TextRun[][] {
  const lines: TextRun[][] = [[]];
  for (const run of runs) {
    const parts = run.text.split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (parts[i]) {
        lines[lines.length - 1].push({ ...run, text: parts[i] });
      }
      if (i < parts.length - 1) {
        lines.push([]);
      }
    }
  }
  return lines.map((line) => compactRuns(line));
}

function joinRunLinesWithNewline(lines: TextRun[][]): TextRun[] {
  const out: TextRun[] = [];
  lines.forEach((lineRuns, idx) => {
    if (idx > 0) out.push({ text: '\n' });
    out.push(...lineRuns);
  });
  return compactRuns(out);
}

function stripTrailingBreaks(runs: TextRun[]): TextRun[] {
  const trimmed = runs.map((r) => ({ ...r }));
  while (trimmed.length > 0) {
    const last = trimmed[trimmed.length - 1];
    const cleanText = last.text.replace(/\n+$/, '');
    if (cleanText.length === 0) {
      trimmed.pop();
    } else {
      last.text = cleanText;
      break;
    }
  }
  return compactRuns(trimmed);
}

export function parsePlainTextWithInlineFormatting(text: string): TextRun[] {
  const out: TextRun[] = [];
  const tokenRe = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|~~[^~]+~~)/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(text)) !== null) {
    if (m.index > lastIdx) {
      out.push({ text: text.slice(lastIdx, m.index) });
    }
    const tok = m[0];
    if (tok.startsWith('***') && tok.endsWith('***')) {
      out.push({ text: tok.slice(3, -3), bold: true, italic: true });
    } else if (tok.startsWith('**') && tok.endsWith('**')) {
      out.push({ text: tok.slice(2, -2), bold: true });
    } else if (tok.startsWith('__') && tok.endsWith('__')) {
      out.push({ text: tok.slice(2, -2), underline: true });
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      out.push({ text: tok.slice(1, -1), italic: true });
    } else if (tok.startsWith('~~') && tok.endsWith('~~')) {
      out.push({ text: tok.slice(2, -2), strike: true });
    }
    lastIdx = m.index + tok.length;
  }
  if (lastIdx < text.length) {
    out.push({ text: text.slice(lastIdx) });
  }
  return compactRuns(out.length > 0 ? out : [{ text }]);
}

const BLOCK_TAGS = new Set([
  'p',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'li',
  'blockquote',
  'section',
  'article',
]);

function parseHtmlTableToTableData(
  tableEl: Element,
  parentFmt: InlineFormatState,
  reorganize: boolean
): TableData | null {
  const rowEls = Array.from(tableEl.querySelectorAll('tr')).filter(
    (tr) => tr.closest('table') === tableEl
  );
  if (rowEls.length === 0) return null;

  const theadRows = tableEl.querySelectorAll('thead tr').length;
  const rows: TableCell[][] = [];
  let maxCols = 0;

  rowEls.forEach((tr, rIdx) => {
    const cellEls = Array.from(tr.children).filter((c) => {
      const t = c.tagName.toLowerCase();
      return t === 'th' || t === 'td';
    });
    if (cellEls.length === 0) return;

    const rowCells: TableCell[] = cellEls.map((cellEl) => {
      const isTh = cellEl.tagName.toLowerCase() === 'th';
      const cellRuns: TextRun[] = [];
      collectRunsFromNode(cellEl, parentFmt, cellRuns);
      let cleaned = stripTrailingBreaks(reorganize ? normalizeRunsWhitespace(cellRuns) : cellRuns);
      if (cleaned.length === 0) cleaned = [{ text: '' }];

      const colSpanRaw = Number.parseInt(cellEl.getAttribute('colspan') ?? '', 10);
      const rowSpanRaw = Number.parseInt(cellEl.getAttribute('rowspan') ?? '', 10);
      const alignAttr = (cellEl.getAttribute('align') ?? '').toLowerCase();
      const styleAttr = (cellEl.getAttribute('style') ?? '').toLowerCase();
      const alignMatch = styleAttr.match(/text-align\s*:\s*(left|center|right|justify)/);
      const align = (alignMatch?.[1] ??
        (['left', 'center', 'right', 'justify'].includes(alignAttr) ? alignAttr : undefined)) as
        | TableCell['align']
        | undefined;

      const isHeader = isTh || (theadRows > 0 && rIdx < theadRows) || (theadRows === 0 && rIdx === 0 && rowEls.length > 1);
      return {
        id: createId('cell'),
        runs: cleaned,
        ...(Number.isFinite(colSpanRaw) && colSpanRaw > 1 ? { colSpan: colSpanRaw } : {}),
        ...(Number.isFinite(rowSpanRaw) && rowSpanRaw > 1 ? { rowSpan: rowSpanRaw } : {}),
        ...(align ? { align } : {}),
        ...(isHeader ? { bold: true } : {}),
      };
    });

    maxCols = Math.max(maxCols, rowCells.length);
    rows.push(rowCells);
  });

  if (rows.length === 0 || maxCols === 0) return null;

  // Normaliser le nombre de colonnes si une ligne est plus courte (hors colspan)
  const hasSpans = rows.some((r) => r.some((c) => (c.colSpan ?? 1) > 1 || (c.rowSpan ?? 1) > 1));
  if (!hasSpans) {
    for (const r of rows) {
      while (r.length < maxCols) {
        r.push({ id: createId('cell'), runs: [{ text: '' }] });
      }
    }
  }

  const firstRowHasTh = rowEls[0]?.querySelector('th') !== null;
  const headerRows = theadRows > 0 ? theadRows : firstRowHasTh || rows.length > 1 ? 1 : 0;

  return {
    rows,
    preset: 'academic',
    headerRows,
    repeatHeader: true,
    keepTogether: true,
    borderColor: '#CBD5E1',
    cellPaddingMm: 2,
  };
}

function isBoxDrawingBorderLine(line: string): boolean {
  const t = line.trim();
  if (!t || t.length < 3) return false;
  if (/^\+(?:[-=:+ ]+)\+?$/.test(t) && t.includes('-')) return true;
  if (/^[┌├└╔╠╚┏┣┗╭╰╞╟╡╢╤╧╪][─═━┬┼┴╦╬╩┳╋┻+\- ]+[┐┤┘╗╣╝┓┫┛╮╯]?$/.test(t)) return true;
  if (/^[─═━┬┼┴╦╬╩┳╋┻]{4,}$/.test(t)) return true;
  return false;
}

function isMarkdownSeparatorRow(line: string): ('left' | 'center' | 'right')[] | null {
  const normalized = line.trim().replace(/[│┃║｜]/g, '|').replace(/[—–]/g, '--');
  if (!normalized.includes('|') && !/^-+$/.test(normalized)) return null;
  const raw = normalized.replace(/^\|/, '').replace(/\|$/, '');
  const parts = raw.split('|').map((p) => p.trim());
  if (parts.length < 2) return null;
  const aligns: ('left' | 'center' | 'right')[] = [];
  for (const part of parts) {
    if (!/^:?[-=]+:?$/.test(part)) return null;
    if (part.startsWith(':') && part.endsWith(':')) aligns.push('center');
    else if (part.endsWith(':')) aligns.push('right');
    else aligns.push('left');
  }
  return aligns;
}

function splitPipeRowCells(line: string): string[] {
  const normalized = line.trim().replace(/[│┃║｜]/g, '|');
  const trimmed = normalized.replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

function hasPipeDelimiter(line: string): boolean {
  return (
    line.includes('|') ||
    line.includes('│') ||
    line.includes('┃') ||
    line.includes('║') ||
    line.includes('｜')
  );
}

function tryParsePlainTextTableAt(
  lines: string[],
  startIdx: number
): { table: TableData; nextIdx: number } | null {
  const firstRaw = lines[startIdx] ?? '';
  const firstLine = firstRaw.trim();
  if (!firstLine) return null;

  // 0) Lignes de bordure supérieure ASCII/Unicode (+---+---+ ou ┌───┬───┐) suivies d'une ligne avec | / │
  let pipeStartIdx = startIdx;
  let hasLeadingBoxBorder = false;
  while (pipeStartIdx < lines.length && isBoxDrawingBorderLine(lines[pipeStartIdx])) {
    hasLeadingBoxBorder = true;
    pipeStartIdx += 1;
  }
  if (hasLeadingBoxBorder && (pipeStartIdx >= lines.length || !hasPipeDelimiter(lines[pipeStartIdx]))) {
    pipeStartIdx = startIdx;
    hasLeadingBoxBorder = false;
  }

  const pipeLine = lines[pipeStartIdx]?.trim() ?? '';

  // 1) Tableau Markdown / Pipe / Boîte ASCII-Unicode (multi-colonnes, avec titre éventuel sur 1 colonne, ou boîte 1 colonne fermée)
  if (pipeLine && hasPipeDelimiter(pipeLine)) {
    const firstCells = splitPipeRowCells(pipeLine);
    const hasOuterPipes = /^[|│┃║｜]/.test(pipeLine) || /[|│┃║｜]$/.test(pipeLine);
    let boxContextSeen = hasLeadingBoxBorder;
    let separatorAfterRow0 = false;

    let sepCheckIdx = pipeStartIdx + 1;
    while (sepCheckIdx < lines.length && isBoxDrawingBorderLine(lines[sepCheckIdx])) {
      boxContextSeen = true;
      separatorAfterRow0 = true;
      sepCheckIdx += 1;
    }
    const sepAligns =
      sepCheckIdx < lines.length ? isMarkdownSeparatorRow(lines[sepCheckIdx]) : null;
    if (sepAligns) separatorAfterRow0 = true;

    const collectedRows: string[][] = [firstCells];
    let expectedMultiCols = firstCells.length >= 2 ? firstCells.length : 0;
    let j = sepAligns ? sepCheckIdx + 1 : sepCheckIdx;

    while (j < lines.length) {
      const cur = lines[j].trim();
      if (!cur) break;
      if (isBoxDrawingBorderLine(cur)) {
        boxContextSeen = true;
        j += 1;
        continue;
      }
      if (isMarkdownSeparatorRow(cur)) {
        j += 1;
        continue;
      }
      if (!hasPipeDelimiter(cur)) break;
      const cells = splitPipeRowCells(cur);
      if (boxContextSeen && cells.every((c) => !c)) {
        j += 1;
        continue;
      }
      if (expectedMultiCols === 0) {
        if (cells.length >= 2) {
          expectedMultiCols = cells.length;
        }
      } else if (cells.length !== 1 && Math.abs(cells.length - expectedMultiCols) > 1) {
        break;
      }
      collectedRows.push(cells);
      j += 1;
    }

    const maxCols = Math.max(
      ...collectedRows.map((r) => r.length),
      sepAligns?.length ?? 0
    );

    const isValidMultiCol =
      maxCols >= 2 &&
      (collectedRows.length >= 2 || Boolean(sepAligns && collectedRows.length >= 1 && (hasOuterPipes || firstCells.length >= 2)));
    const isValidSingleColBox =
      maxCols === 1 && hasOuterPipes && boxContextSeen && collectedRows.length >= 2;

    if (isValidMultiCol || isValidSingleColBox) {
      const hasBannerTitleRow = maxCols >= 2 && collectedRows[0].length === 1 && collectedRows.length >= 2;
      const headerRows = isValidSingleColBox
        ? separatorAfterRow0
          ? 1
          : 0
        : hasBannerTitleRow
        ? 2
        : 1;

      const rows: TableCell[][] = collectedRows.map((cells, rIdx) => {
        if (maxCols >= 2 && cells.length === 1) {
          return [
            {
              id: createId('cell'),
              runs: parsePlainTextWithInlineFormatting(cells[0] ?? ''),
              colSpan: maxCols,
              align: 'center',
              bold: true,
            },
          ];
        }
        const outRow: TableCell[] = [];
        for (let cIdx = 0; cIdx < maxCols; cIdx++) {
          const rawTxt = cells[cIdx] ?? '';
          const runs = parsePlainTextWithInlineFormatting(rawTxt);
          const isHeader = rIdx < headerRows;
          outRow.push({
            id: createId('cell'),
            runs,
            ...(sepAligns?.[cIdx] ? { align: sepAligns[cIdx] } : {}),
            ...(isHeader ? { bold: true } : {}),
          });
        }
        return outRow;
      });

      return {
        table: {
          rows,
          preset: 'academic',
          headerRows,
          repeatHeader: true,
          keepTogether: true,
          borderColor: '#CBD5E1',
          cellPaddingMm: 2,
        },
        nextIdx: j,
      };
    }
  }

  // 2) Tableau séparé par tabulations (copié depuis Excel / Calc / Google Sheets)
  if (lines[startIdx].includes('\t')) {
    const splitTab = (l: string) => l.split('\t').map((c) => c.trim());
    const firstCols = splitTab(lines[startIdx]);
    if (firstCols.length >= 2) {
      const collected: string[][] = [firstCols];
      let j = startIdx + 1;
      while (j < lines.length) {
        const raw = lines[j];
        if (!raw.trim() || !raw.includes('\t')) break;
        const cols = splitTab(raw);
        if (Math.abs(cols.length - firstCols.length) > 1) break;
        collected.push(cols);
        j += 1;
      }
      if (collected.length >= 2) {
        const colCount = Math.max(...collected.map((r) => r.length));
        const rows: TableCell[][] = collected.map((cells, rIdx) =>
          Array.from({ length: colCount }, (_, cIdx) => ({
            id: createId('cell'),
            runs: parsePlainTextWithInlineFormatting(cells[cIdx] ?? ''),
            ...(rIdx === 0 ? { bold: true } : {}),
          }))
        );
        return {
          table: {
            rows,
            preset: 'academic',
            headerRows: 1,
            repeatHeader: true,
            keepTogether: true,
            borderColor: '#CBD5E1',
            cellPaddingMm: 2,
          },
          nextIdx: j,
        };
      }
    }
  }

  // 3) Tableau structuré par points-virgules (>= 2 colonnes constantes, cellules concises)
  const semiCount = (firstLine.match(/;/g) ?? []).length;
  if (semiCount >= 1 && !/[.!?]$/.test(firstLine)) {
    const splitSemi = (l: string) => l.trim().split(';').map((c) => c.trim());
    const firstCols = splitSemi(firstLine);
    const maxLenForSemi = firstCols.length >= 3 ? 70 : 40;
    const looksConciseHeader =
      firstCols.length >= 2 &&
      firstCols.every((c) => c.length > 0 && c.length <= maxLenForSemi && !/[.!?]$/.test(c));
    if (looksConciseHeader) {
      const collected: string[][] = [firstCols];
      let j = startIdx + 1;
      while (j < lines.length) {
        const cur = lines[j].trim();
        if (!cur || !cur.includes(';')) break;
        const cols = splitSemi(cur);
        if (
          cols.length !== firstCols.length ||
          cols.some((c) => c.length > (firstCols.length >= 3 ? 80 : 48))
        ) {
          break;
        }
        if (firstCols.length === 2 && cols.some((c) => c.split(/\s+/).length > 6)) break;
        collected.push(cols);
        j += 1;
      }
      if (collected.length >= 2) {
        const rows: TableCell[][] = collected.map((cells, rIdx) =>
          cells.map((txt) => ({
            id: createId('cell'),
            runs: parsePlainTextWithInlineFormatting(txt),
            ...(rIdx === 0 ? { bold: true } : {}),
          }))
        );
        return {
          table: {
            rows,
            preset: 'academic',
            headerRows: 1,
            repeatHeader: true,
            keepTogether: true,
            borderColor: '#CBD5E1',
            cellPaddingMm: 2,
          },
          nextIdx: j,
        };
      }
    }
  }

  // 4) Tableau en colonnes alignées par espaces multiples (>= 2 lignes si écart >= 4 espaces, sinon >= 3 lignes)
  if (!/^[-*•▪>\d]/.test(firstLine) && /\s{2,}/.test(firstLine)) {
    const splitSpaces = (l: string) => l.trim().split(/\s{2,}/).map((c) => c.trim()).filter(Boolean);
    const firstCols = splitSpaces(firstLine);
    const hasWideGap = /\s{4,}/.test(firstLine);
    if (firstCols.length >= 2 && firstCols.length <= 8 && firstCols.every((c) => c.length <= 55)) {
      const collected: string[][] = [firstCols];
      let j = startIdx + 1;
      while (j < lines.length) {
        const cur = lines[j].trim();
        if (!cur || !/\s{2,}/.test(cur) || /^[-*•▪>]/.test(cur)) break;
        const cols = splitSpaces(cur);
        if (cols.length !== firstCols.length || cols.some((c) => c.length > 65)) break;
        collected.push(cols);
        j += 1;
      }
      const minRows = hasWideGap ? 2 : 3;
      if (collected.length >= minRows) {
        const rows: TableCell[][] = collected.map((cells, rIdx) =>
          cells.map((txt) => ({
            id: createId('cell'),
            runs: parsePlainTextWithInlineFormatting(txt),
            ...(rIdx === 0 ? { bold: true } : {}),
          }))
        );
        return {
          table: {
            rows,
            preset: 'academic',
            headerRows: 1,
            repeatHeader: true,
            keepTogether: true,
            borderColor: '#CBD5E1',
            cellPaddingMm: 2,
          },
          nextIdx: j,
        };
      }
    }
  }

  return null;
}

export function parseRichContentToNovelBlocks(
  htmlInput: string,
  plainFallback: string,
  options: ParseNovelOptions
): ParsedNovelContent {
  const {
    sectionId,
    detectChapters = true,
    chapterColor = '#1E3A5F',
    extractEquations = true,
    extractTables = true,
    reorganize = true,
  } = options;
  const chapters: Chapter[] = [];
  const blocks: FlowBlock[] = [];
  let currentChapterId: string | undefined;

  const pushTableBlock = (tableData: TableData) => {
    blocks.push({
      id: createId('blk'),
      sectionId,
      chapterId: currentChapterId,
      type: 'table',
      styleId: 'body',
      runs: [],
      table: tableData,
    });
  };

  const pushEquationBlock = (latex: string) => {
    const clean = latex.trim();
    if (!clean) return;
    blocks.push({
      id: createId('blk'),
      sectionId,
      chapterId: currentChapterId,
      type: 'equation',
      styleId: 'body',
      runs: [],
      equation: {
        latex: clean,
        displayMode: true,
      },
    });
  };

  const pushHeading = (runs: TextRun[], level: 1 | 2 | 3 | 4) => {
    const normalized = reorganize ? normalizeRunsWhitespace(runs) : runs;
    const plain = normalized.map((r) => r.text).join('').trim();
    if (!plain) return;
    const blkId = createId('blk');
    if (level === 1) {
      const chapId = createId('chap');
      currentChapterId = chapId;
      chapters.push({
        id: chapId,
        number: String(chapters.length + 1),
        title: plain,
        color: chapterColor,
        sectionId,
        startBlockId: blkId,
      });
    }
    blocks.push({
      id: blkId,
      sectionId,
      chapterId: currentChapterId,
      type: 'heading',
      level,
      styleId: `heading-${level}`,
      runs: normalized,
    });
  };

  const pushParagraph = (runs: TextRun[], styleId: string = 'body') => {
    let cleaned = stripTrailingBreaks(runs);
    if (reorganize) {
      cleaned = normalizeRunsWhitespace(cleaned);
    }
    const plain = cleaned.map((r) => r.text).join('');
    if (!plain.trim()) return;

    if (detectChapters && styleId === 'body' && isLikelyNovelChapterHeading(plain)) {
      pushHeading(cleaned, 1);
      return;
    }

    // Détecter bloc multi-lignes d'équation explicite ($$...$$ ou \[...\] ou \begin{...})
    if (extractEquations) {
      const trimmedWhole = plain.trim();
      if (/(?:\$\$|\\\]|\\end\{[^}]+\})\s*(?:\$\$|\\\[|\\begin\{)/.test(trimmedWhole)) {
        const separatedRuns = cleaned.map((r) => ({
          ...r,
          text: r.text.replace(/(\$\$|\\\]|\\end\{[^}]+\})\s*(\$\$|\\\[|\\begin\{)/g, '$1\n$2'),
        }));
        const splitLines = splitRunsByNewlineLines(separatedRuns);
        let pendingLines: TextRun[][] = [];
        const flushPending = () => {
          if (pendingLines.length === 0) return;
          const joined = joinRunLinesWithNewline(pendingLines);
          if (joined.map((r) => r.text).join('').trim()) {
            blocks.push({
              id: createId('blk'),
              sectionId,
              chapterId: currentChapterId,
              type: 'paragraph',
              styleId,
              runs: joined,
            });
          }
          pendingLines = [];
        };
        for (const lr of splitLines) {
          const lineTxt = lr.map((r) => r.text).join('').trim();
          const eq = parseStandaloneEquationLine(lineTxt);
          if (eq) {
            flushPending();
            pushEquationBlock(eq.latex);
          } else if (lineTxt) {
            pendingLines.push(lr);
          }
        }
        flushPending();
        return;
      }

      const wholeStandalone = parseStandaloneEquationLine(trimmedWhole);
      if (wholeStandalone) {
        pushEquationBlock(wholeStandalone.latex);
        return;
      }

      // Découper autour des lignes d'équations autonomes à l'intérieur d'un paragraphe multi-lignes (<br> / \n)
      if (plain.includes('\n')) {
        const lineRunsList = splitRunsByNewlineLines(cleaned);
        const hasAnyEquationLine = lineRunsList.some((lr) =>
          Boolean(parseStandaloneEquationLine(lr.map((r) => r.text).join('').trim()))
        );
        if (hasAnyEquationLine) {
          let pendingTextLines: TextRun[][] = [];
          const flushPendingText = () => {
            if (pendingTextLines.length === 0) return;
            const joined = joinRunLinesWithNewline(pendingTextLines);
            const joinedPlain = joined.map((r) => r.text).join('');
            if (joinedPlain.trim()) {
              blocks.push({
                id: createId('blk'),
                sectionId,
                chapterId: currentChapterId,
                type: 'paragraph',
                styleId,
                runs: joined,
              });
            }
            pendingTextLines = [];
          };
          for (const lr of lineRunsList) {
            const lineTxt = lr.map((r) => r.text).join('').trim();
            const eq = parseStandaloneEquationLine(lineTxt);
            if (eq) {
              flushPendingText();
              pushEquationBlock(eq.latex);
            } else {
              pendingTextLines.push(lr);
            }
          }
          flushPendingText();
          return;
        }
      }
    }

    if (reorganize && styleId === 'body') {
      const subLevel = detectReorganizedHeadingLevel(plain);
      if (subLevel) {
        pushHeading(cleaned, subLevel);
        return;
      }
      const trimmed = plain.trim();
      if (/^[-*•▪]\s+/.test(trimmed) && !trimmed.includes('\n')) {
        const stripped = trimmed.replace(/^[-*•▪]\s+/, '');
        blocks.push({
          id: createId('blk'),
          sectionId,
          chapterId: currentChapterId,
          type: 'list-item',
          listType: 'bullet',
          styleId: 'body',
          runs: [{ text: stripped }],
        });
        return;
      }
      if (/^>\s+/.test(trimmed) && !trimmed.includes('\n')) {
        blocks.push({
          id: createId('blk'),
          sectionId,
          chapterId: currentChapterId,
          type: 'paragraph',
          styleId: 'quote',
          runs: [{ text: trimmed.replace(/^>\s+/, '') }],
        });
        return;
      }
    }

    blocks.push({
      id: createId('blk'),
      sectionId,
      chapterId: currentChapterId,
      type: 'paragraph',
      styleId,
      runs: cleaned,
    });
  };

  const hasTags = /<[a-z][\s\S]*>/i.test(htmlInput);

  if (typeof DOMParser !== 'undefined' && hasTags) {
    const parser = new DOMParser();
    const dom = parser.parseFromString(htmlInput, 'text/html');

    let inlineAcc: TextRun[] = [];
    let lastWasSpacer = false;
    const flushInlineAcc = () => {
      if (inlineAcc.length > 0) {
        pushParagraph(inlineAcc, 'body');
        inlineAcc = [];
        lastWasSpacer = false;
      }
    };

    const pushSpacerIfAppropriate = () => {
      if (blocks.length > 0 && !lastWasSpacer) {
        blocks.push({
          id: createId('blk'),
          sectionId,
          chapterId: currentChapterId,
          type: 'paragraph',
          styleId: 'body',
          runs: [{ text: '' }],
        });
        lastWasSpacer = true;
      }
    };

    const walkBlockNodes = (parent: Node, parentFmt: InlineFormatState) => {
      for (const child of Array.from(parent.childNodes)) {
        if (child.nodeType === 3) {
          const txt = (child.textContent ?? '').replace(/\u00a0/g, ' ');
          if (txt.trim() || inlineAcc.length > 0) {
            inlineAcc.push({ text: txt, ...parentFmt });
          }
          continue;
        }
        if (child.nodeType !== 1) continue;
        const el = child as Element;
        const tag = el.tagName.toLowerCase();

        const directMath = extractMathFromDomElement(el);
        if (directMath) {
          const rawAttr = el.getAttribute('data-bs-math');
          const isStandaloneDisplay =
            directMath.displayMode && looksLikeStandaloneMathEquation(`$$${directMath.latex}$$`);
          if (isStandaloneDisplay && extractEquations) {
            flushInlineAcc();
            pushEquationBlock(directMath.latex);
            lastWasSpacer = false;
          } else if (directMath.displayMode) {
            const splitProse = splitProsePrefixFromMath(directMath.latex);
            if (splitProse) {
              inlineAcc.push({ text: splitProse.prefix, ...parentFmt });
              inlineAcc.push({
                text: `$${splitProse.math}$`,
                ...(parentFmt.bold ? { bold: true } : {}),
                ...(parentFmt.italic ? { italic: true } : {}),
              });
            } else {
              inlineAcc.push({
                text: rawAttr && !rawAttr.startsWith('$$') ? rawAttr : `$${directMath.latex}$`,
                ...(parentFmt.bold ? { bold: true } : {}),
                ...(parentFmt.italic ? { italic: true } : {}),
              });
            }
          } else {
            const token = rawAttr || `$${directMath.latex}$`;
            inlineAcc.push({
              text: token,
              ...(parentFmt.bold ? { bold: true } : {}),
              ...(parentFmt.italic ? { italic: true } : {}),
            });
          }
          continue;
        }

        if (tag === 'script' || tag === 'style' || tag === 'meta' || tag === 'xml') continue;

        if (tag === 'table' && extractTables) {
          flushInlineAcc();
          const parsedTable = parseHtmlTableToTableData(el, parentFmt, reorganize);
          if (parsedTable) {
            pushTableBlock(parsedTable);
            lastWasSpacer = false;
            continue;
          }
        }

        if (tag === 'ul' || tag === 'ol') {
          flushInlineAcc();
          const listType = tag === 'ol' ? 'decimal' : 'bullet';
          for (const li of Array.from(el.children)) {
            if (li.tagName.toLowerCase() !== 'li') continue;
            const liRuns: TextRun[] = [];
            collectRunsFromNode(li, parentFmt, liRuns);
            const cleaned = stripTrailingBreaks(reorganize ? normalizeRunsWhitespace(liRuns) : liRuns);
            if (cleaned.some((r) => r.text.trim())) {
              blocks.push({
                id: createId('blk'),
                sectionId,
                chapterId: currentChapterId,
                type: 'list-item',
                listType,
                styleId: 'body',
                runs: cleaned,
              });
              lastWasSpacer = false;
            }
          }
          continue;
        }

        if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
          flushInlineAcc();
          const level = Math.min(4, Number(tag.slice(1))) as 1 | 2 | 3 | 4;
          const hRuns: TextRun[] = [];
          collectRunsFromNode(el, parentFmt, hRuns);
          pushHeading(stripTrailingBreaks(hRuns), level);
          lastWasSpacer = false;
          continue;
        }

        if (BLOCK_TAGS.has(tag)) {
          flushInlineAcc();
          const nestedBlocks = Array.from(
            el.querySelectorAll('p, div, h1, h2, h3, h4, h5, h6, ul, ol, table, blockquote, section, article, .katex-display, mjx-container[display="true"]')
          ).some((desc) => !desc.closest('.katex, math'));
          const fmt = deriveElementFormat(el, parentFmt);
          if (nestedBlocks) {
            walkBlockNodes(el, fmt);
            flushInlineAcc();
          } else {
            const pRuns: TextRun[] = [];
            collectRunsFromNode(el, fmt, pRuns);
            const plain = pRuns.map((r) => r.text).join('');
            if (plain.trim()) {
              pushParagraph(pRuns, tag === 'blockquote' ? 'quote' : 'body');
              lastWasSpacer = false;
            } else if (plain.includes('\n') || el.querySelector('br')) {
              pushSpacerIfAppropriate();
            }
          }
          continue;
        }

        // Noeud inline au niveau racine (<b>, <i>, <u>, <span>, <br>...)
        if (tag === 'br') {
          inlineAcc.push({ text: '\n', ...parentFmt });
        } else {
          collectRunsFromNode(el, parentFmt, inlineAcc);
        }
      }
    };

    walkBlockNodes(dom.body, {});
    flushInlineAcc();
    // Retirer d'éventuels espaces vides en fin de collage
    while (
      blocks.length > 0 &&
      blocks[blocks.length - 1].type !== 'equation' &&
      blocks[blocks.length - 1].type !== 'table' &&
      !blocks[blocks.length - 1].runs.map((r) => r.text).join('').trim()
    ) {
      blocks.pop();
    }

    // Détecter aussi les tableaux Markdown/TSV/point-virgule collés sous forme de lignes <p>/<div>/<br> en HTML
    if (extractTables && blocks.some((b) => b.type === 'paragraph')) {
      const collapsed: FlowBlock[] = [];
      let bIdx = 0;
      while (bIdx < blocks.length) {
        const cur = blocks[bIdx];
        if (cur.type !== 'paragraph' || cur.styleId !== 'body') {
          collapsed.push(cur);
          bIdx += 1;
          continue;
        }
        // Regrouper les paragraphes contigus de type 'body' jusqu'à une ligne vide ou un autre type de bloc
        const runStart = bIdx;
        const lineEntries: { line: string; runs: TextRun[]; blockIdx: number }[] = [];
        while (bIdx < blocks.length) {
          const candidate = blocks[bIdx];
          if (candidate.type !== 'paragraph' || candidate.styleId !== 'body') break;
          const pText = candidate.runs.map((r) => r.text).join('');
          if (!pText.trim()) break;
          const subLines = splitRunsByNewlineLines(candidate.runs);
          for (const sl of subLines) {
            lineEntries.push({
              line: sl.map((r) => r.text).join(''),
              runs: sl,
              blockIdx: bIdx,
            });
          }
          bIdx += 1;
        }

        if (lineEntries.length < 2) {
          for (let k = runStart; k < bIdx; k++) collapsed.push(blocks[k]);
          if (lineEntries.length === 0 && bIdx === runStart) {
            collapsed.push(cur);
            bIdx += 1;
          }
          continue;
        }

        const rawLines = lineEntries.map((e) => e.line);
        let lIdx = 0;
        let foundTableInGroup = false;
        const tempGroupBlocks: FlowBlock[] = [];
        let pendingRunLines: TextRun[][] = [];
        const flushPending = () => {
          if (pendingRunLines.length === 0) return;
          const joined = joinRunLinesWithNewline(pendingRunLines);
          if (joined.map((r) => r.text).join('').trim()) {
            tempGroupBlocks.push({
              id: createId('blk'),
              sectionId,
              chapterId: cur.chapterId,
              type: 'paragraph',
              styleId: 'body',
              runs: joined,
            });
          }
          pendingRunLines = [];
        };

        while (lIdx < rawLines.length) {
          const tbl = tryParsePlainTextTableAt(rawLines, lIdx);
          if (tbl) {
            foundTableInGroup = true;
            flushPending();
            tempGroupBlocks.push({
              id: createId('blk'),
              sectionId,
              chapterId: cur.chapterId,
              type: 'table',
              styleId: 'body',
              runs: [],
              table: tbl.table,
            });
            lIdx = tbl.nextIdx;
          } else {
            pendingRunLines.push(lineEntries[lIdx].runs);
            lIdx += 1;
          }
        }
        flushPending();

        if (foundTableInGroup) {
          collapsed.push(...tempGroupBlocks);
        } else {
          for (let k = runStart; k < bIdx; k++) collapsed.push(blocks[k]);
        }
      }
      blocks.splice(0, blocks.length, ...collapsed);
    }
  } else {
    const rawText = (plainFallback || htmlInput).replace(/\r\n?/g, '\n');
    const lines = rawText.split('\n');
    let consecutiveBlanks = 0;

    // Pré-regrouper d'éventuels blocs multi-lignes $$...$$ ou \[...\] ou \begin{...}...\end{...}
    let idx = 0;
    while (idx < lines.length) {
      const rawLine = lines[idx];
      const trimmed = rawLine.trim();

      if (extractEquations) {
        if (trimmed.startsWith('$$') && !trimmed.slice(2).includes('$$')) {
          const acc: string[] = [rawLine];
          let j = idx + 1;
          while (j < lines.length) {
            acc.push(lines[j]);
            if (lines[j].includes('$$')) break;
            j += 1;
          }
          const eq = parseStandaloneEquationLine(acc.join('\n'));
          if (eq) {
            pushEquationBlock(eq.latex);
            consecutiveBlanks = 0;
            idx = j + 1;
            continue;
          }
        }
        if (trimmed.startsWith('\\[') && !trimmed.includes('\\]')) {
          const acc: string[] = [rawLine];
          let j = idx + 1;
          while (j < lines.length) {
            acc.push(lines[j]);
            if (lines[j].includes('\\]')) break;
            j += 1;
          }
          const eq = parseStandaloneEquationLine(acc.join('\n'));
          if (eq) {
            pushEquationBlock(eq.latex);
            consecutiveBlanks = 0;
            idx = j + 1;
            continue;
          }
        }
        const beginMatch = trimmed.match(/^\\begin\{(equation\*?|align\*?|aligned|gather\*?|gathered|cases|pmatrix|bmatrix|vmatrix|matrix|split|array)\}/);
        if (beginMatch && !trimmed.includes(`\\end{${beginMatch[1]}}`)) {
          const acc: string[] = [rawLine];
          let j = idx + 1;
          while (j < lines.length) {
            acc.push(lines[j]);
            if (lines[j].includes(`\\end{${beginMatch[1]}}`)) break;
            j += 1;
          }
          const eq = parseStandaloneEquationLine(acc.join('\n'));
          if (eq) {
            pushEquationBlock(eq.latex);
            consecutiveBlanks = 0;
            idx = j + 1;
            continue;
          }
        }
      }

      if (extractTables) {
        const plainTable = tryParsePlainTextTableAt(lines, idx);
        if (plainTable) {
          pushTableBlock(plainTable.table);
          consecutiveBlanks = 0;
          idx = plainTable.nextIdx;
          continue;
        }
      }

      if (!trimmed) {
        consecutiveBlanks += 1;
        if (consecutiveBlanks >= 2 && blocks.length > 0) {
          blocks.push({
            id: createId('blk'),
            sectionId,
            chapterId: currentChapterId,
            type: 'paragraph',
            styleId: 'body',
            runs: [{ text: '' }],
          });
          consecutiveBlanks = 0;
        }
        idx += 1;
        continue;
      }
      consecutiveBlanks = 0;

      const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const level = hMatch[1].length as 1 | 2 | 3 | 4;
        pushHeading(parsePlainTextWithInlineFormatting(hMatch[2].trim()), level);
        idx += 1;
        continue;
      }

      if (/^[-*•▪]\s+/.test(trimmed)) {
        blocks.push({
          id: createId('blk'),
          sectionId,
          chapterId: currentChapterId,
          type: 'list-item',
          listType: 'bullet',
          styleId: 'body',
          runs: parsePlainTextWithInlineFormatting(trimmed.replace(/^[-*•▪]\s+/, '')),
        });
        idx += 1;
        continue;
      }

      if (reorganize && /^\d+[.)]\s+\S/.test(trimmed) && !detectReorganizedHeadingLevel(trimmed)) {
        blocks.push({
          id: createId('blk'),
          sectionId,
          chapterId: currentChapterId,
          type: 'list-item',
          listType: 'decimal',
          styleId: 'body',
          runs: parsePlainTextWithInlineFormatting(trimmed.replace(/^\d+[.)]\s+/, '')),
        });
        idx += 1;
        continue;
      }

      if (reorganize && /^>\s+/.test(trimmed)) {
        pushParagraph(parsePlainTextWithInlineFormatting(trimmed.replace(/^>\s+/, '')), 'quote');
        idx += 1;
        continue;
      }

      pushParagraph(parsePlainTextWithInlineFormatting(rawLine.trimEnd()), 'body');
      idx += 1;
    }

    while (
      blocks.length > 0 &&
      blocks[blocks.length - 1].type !== 'equation' &&
      blocks[blocks.length - 1].type !== 'table' &&
      !blocks[blocks.length - 1].runs.map((r) => r.text).join('').trim()
    ) {
      blocks.pop();
    }
  }

  let wordCount = 0;
  let equationCount = 0;
  let headingCount = 0;
  let listCount = 0;
  let tableCount = 0;
  for (const b of blocks) {
    if (b.type === 'equation') {
      equationCount += 1;
      continue;
    }
    if (b.type === 'table' && b.table) {
      tableCount += 1;
      for (const row of b.table.rows) {
        for (const cell of row) {
          const ct = cell.runs.map((r) => r.text).join('').trim();
          if (ct) wordCount += ct.split(/\s+/).filter(Boolean).length;
        }
      }
      continue;
    }
    if (b.type === 'heading') headingCount += 1;
    if (b.type === 'list-item') listCount += 1;
    const t = b.runs.map((r) => r.text).join('').trim();
    if (t) wordCount += t.split(/\s+/).filter(Boolean).length;
  }

  return {
    chapters,
    blocks,
    paragraphCount: blocks.length,
    wordCount,
    equationCount,
    headingCount,
    listCount,
    tableCount,
  };
}

function escapeAttrVal(val: string): string {
  return val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function runsToCleanHtml(runs: TextRun[], renderMathWidgets: boolean): string {
  return runs
    .map((r) => {
      if (!r.text) return '';
      const segHtml = r.text
        .split('\n')
        .map((line) => {
          if (!renderMathWidgets || !containsMathExpression(line)) {
            return escapeHtml(line);
          }
          return splitTextIntoMathSegments(line)
            .map((m) => {
              if (m.type === 'text') return escapeHtml(m.text);
              const raw = m.raw ?? m.text;
              const katexHtml = renderKatexHtml(m.latex ?? raw, Boolean(m.displayMode));
              const cls = m.displayMode ? 'bs-math-atom bs-math-block' : 'bs-math-atom bs-math-inline';
              return `<span contenteditable="false" data-bs-math="${escapeAttrVal(raw)}" data-bs-math-display="${m.displayMode ? '1' : '0'}" class="${cls}">${katexHtml}</span>`;
            })
            .join('');
        })
        .join('<br>');

      let out = segHtml;
      if (r.sub) out = `<sub>${out}</sub>`;
      if (r.sup) out = `<sup>${out}</sup>`;
      if (r.strike) out = `<s>${out}</s>`;
      if (r.underline) out = `<u>${out}</u>`;
      if (r.italic) out = `<em>${out}</em>`;
      if (r.bold) out = `<strong>${out}</strong>`;
      if (r.color) out = `<span style="color:${escapeAttrVal(r.color)}">${out}</span>`;
      return out;
    })
    .join('');
}

export function blocksToOrganizedHtml(
  blocks: FlowBlock[],
  renderMathWidgets = true
): string {
  const parts: string[] = [];
  let listOpen: 'ul' | 'ol' | null = null;

  const closeList = () => {
    if (listOpen) {
      parts.push(`</${listOpen}>`);
      listOpen = null;
    }
  };

  for (const blk of blocks) {
    if (blk.type === 'list-item') {
      const targetTag = blk.listType === 'decimal' ? 'ol' : 'ul';
      if (listOpen !== targetTag) {
        closeList();
        parts.push(`<${targetTag}>`);
        listOpen = targetTag;
      }
      parts.push(`<li>${runsToCleanHtml(blk.runs, renderMathWidgets)}</li>`);
      continue;
    }

    closeList();

    if (blk.type === 'table' && blk.table) {
      const { rows, headerRows } = blk.table;
      const headRows = rows.slice(0, headerRows);
      const bodyRows = rows.slice(headerRows);
      const renderRows = (rs: typeof rows, cellTag: 'th' | 'td') =>
        rs
          .map(
            (r) =>
              `<tr>${r
                .map((c) => {
                  const attrs = [
                    c.colSpan && c.colSpan > 1 ? ` colspan="${c.colSpan}"` : '',
                    c.rowSpan && c.rowSpan > 1 ? ` rowspan="${c.rowSpan}"` : '',
                    c.align && c.align !== 'left' ? ` style="text-align:${escapeAttrVal(c.align)}"` : '',
                  ].join('');
                  return `<${cellTag}${attrs}>${runsToCleanHtml(c.runs, renderMathWidgets)}</${cellTag}>`;
                })
                .join('')}</tr>`
          )
          .join('');
      const theadHtml = headRows.length > 0 ? `<thead>${renderRows(headRows, 'th')}</thead>` : '';
      const tbodyHtml = bodyRows.length > 0 ? `<tbody>${renderRows(bodyRows, 'td')}</tbody>` : '';
      parts.push(`<table>${theadHtml}${tbodyHtml}</table>`);
      continue;
    }

    if (blk.type === 'equation' && blk.equation) {
      const rawToken = `$$${blk.equation.latex}$$`;
      if (renderMathWidgets) {
        const katexHtml = renderKatexHtml(blk.equation.latex, true);
        parts.push(
          `<p><span contenteditable="false" data-bs-math="${escapeAttrVal(rawToken)}" data-bs-math-display="1" class="bs-math-atom bs-math-block">${katexHtml}</span></p>`
        );
      } else {
        parts.push(`<p>${escapeHtml(rawToken)}</p>`);
      }
      continue;
    }

    if (blk.type === 'heading') {
      const lvl = Math.min(4, Math.max(1, blk.level ?? 2));
      parts.push(`<h${lvl}>${runsToCleanHtml(blk.runs, renderMathWidgets)}</h${lvl}>`);
      continue;
    }

    const inner = runsToCleanHtml(blk.runs, renderMathWidgets);
    if (!inner.trim()) {
      parts.push('<p><br></p>');
    } else if (blk.styleId === 'quote') {
      parts.push(`<blockquote>${inner}</blockquote>`);
    } else {
      parts.push(`<p>${inner}</p>`);
    }
  }

  closeList();
  return parts.join('');
}

export function reorganizePastedContentToCleanHtml(
  htmlInput: string,
  plainInput: string,
  options?: { detectChapters?: boolean; renderMathWidgets?: boolean; extractTables?: boolean }
): string {
  const hasRawHtml = Boolean(htmlInput.trim());
  const extractTables = options?.extractTables ?? true;
  const cleanSourceHtml = hasRawHtml ? sanitizePastedHtml(htmlInput) : '';
  let parsed = parseRichContentToNovelBlocks(cleanSourceHtml, plainInput, {
    sectionId: 'sec_reorg',
    detectChapters: options?.detectChapters ?? true,
    extractEquations: true,
    extractTables,
    reorganize: true,
  });

  // Si le HTML du presse-papiers a perdu la structure de tableau (ex. div/span sans <table>)
  // alors que le texte brut contient un vrai tableau (TSV, Markdown, boîtes ASCII/Unicode), utiliser le texte brut.
  if (hasRawHtml && extractTables && parsed.tableCount === 0 && plainInput.trim()) {
    const plainParsed = parseRichContentToNovelBlocks('', plainInput, {
      sectionId: 'sec_reorg',
      detectChapters: options?.detectChapters ?? true,
      extractEquations: true,
      extractTables: true,
      reorganize: true,
    });
    if (plainParsed.tableCount > 0) {
      parsed = plainParsed;
    }
  }

  if (parsed.blocks.length === 0) {
    return hasRawHtml ? cleanSourceHtml : plainTextToCleanHtml(plainInput);
  }
  return blocksToOrganizedHtml(parsed.blocks, options?.renderMathWidgets ?? true);
}

export function unwrapMathWidgetsFromHtml(html: string): string {
  if (!html || !html.includes('data-bs-math')) return html;
  if (typeof DOMParser === 'undefined') return html;
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  for (const el of Array.from(doc.body.querySelectorAll('[data-bs-math]'))) {
    const raw = el.getAttribute('data-bs-math') ?? '';
    el.replaceWith(doc.createTextNode(raw));
  }
  return doc.body.innerHTML;
}

