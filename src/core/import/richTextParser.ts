import type { Chapter, FlowBlock, TextRun } from '../model/types';
import { createId } from '../model/defaults';

export interface ParsedNovelContent {
  chapters: Chapter[];
  blocks: FlowBlock[];
  paragraphCount: number;
  wordCount: number;
}

export interface ParseNovelOptions {
  sectionId: string;
  detectChapters?: boolean;
  chapterColor?: string;
}

interface InlineFormatState {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  sup?: boolean;
  sub?: boolean;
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

function serializeCleanInlineNodes(node: Node, parentFmt: InlineFormatState): string {
  if (node.nodeType === 3) {
    const txt = (node.textContent ?? '').replace(/\u00a0/g, ' ');
    if (!txt) return '';
    let html = escapeHtml(txt);
    if (parentFmt.sub) html = `<sub>${html}</sub>`;
    if (parentFmt.sup) html = `<sup>${html}</sup>`;
    if (parentFmt.strike) html = `<s>${html}</s>`;
    if (parentFmt.underline) html = `<u>${html}</u>`;
    if (parentFmt.italic) html = `<em>${html}</em>`;
    if (parentFmt.bold) html = `<strong>${html}</strong>`;
    return html;
  }

  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (tag === 'script' || tag === 'style' || tag === 'meta' || tag === 'link' || tag === 'xml') {
    return '';
  }
  if (tag === 'br') return '<br>';

  const fmt = deriveElementFormat(el, parentFmt);
  const childrenHtml = Array.from(el.childNodes)
    .map((c) => serializeCleanInlineNodes(c, fmt))
    .join('');

  if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
    return `<${tag}>${childrenHtml}</${tag}>`;
  }
  if (tag === 'p' || tag === 'div' || tag === 'blockquote' || tag === 'li') {
    return `<${tag}>${childrenHtml || '<br>'}</${tag}>`;
  }
  if (tag === 'ul' || tag === 'ol') {
    return `<${tag}>${childrenHtml}</${tag}>`;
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
  const out = Array.from(doc.body.childNodes)
    .map((n) => serializeCleanInlineNodes(n, {}))
    .join('');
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
    });
    return;
  }

  if (node.nodeType !== 1) return;
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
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

  const fmt = deriveElementFormat(el, parentFmt);
  for (const child of Array.from(el.childNodes)) {
    collectRunsFromNode(child, fmt, out);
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

export function parseRichContentToNovelBlocks(
  htmlInput: string,
  plainFallback: string,
  options: ParseNovelOptions
): ParsedNovelContent {
  const { sectionId, detectChapters = true, chapterColor = '#1E3A5F' } = options;
  const chapters: Chapter[] = [];
  const blocks: FlowBlock[] = [];
  let currentChapterId: string | undefined;

  const pushHeading = (runs: TextRun[], level: 1 | 2 | 3 | 4) => {
    const plain = runs.map((r) => r.text).join('').trim();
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
      runs,
    });
  };

  const pushParagraph = (runs: TextRun[], styleId: string = 'body') => {
    const cleaned = stripTrailingBreaks(runs);
    const plain = cleaned.map((r) => r.text).join('');
    if (!plain.trim()) return;

    if (detectChapters && styleId === 'body' && isLikelyNovelChapterHeading(plain)) {
      pushHeading(cleaned, 1);
      return;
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
        if (tag === 'script' || tag === 'style' || tag === 'meta' || tag === 'xml') continue;

        if (tag === 'ul' || tag === 'ol') {
          flushInlineAcc();
          const listType = tag === 'ol' ? 'decimal' : 'bullet';
          for (const li of Array.from(el.children)) {
            if (li.tagName.toLowerCase() !== 'li') continue;
            const liRuns: TextRun[] = [];
            collectRunsFromNode(li, parentFmt, liRuns);
            const cleaned = stripTrailingBreaks(liRuns);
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
          const nestedBlocks = Array.from(el.children).some((c) => BLOCK_TAGS.has(c.tagName.toLowerCase()) || c.tagName.toLowerCase() === 'ul' || c.tagName.toLowerCase() === 'ol');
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
    while (blocks.length > 0 && !blocks[blocks.length - 1].runs.map((r) => r.text).join('').trim()) {
      blocks.pop();
    }
  } else {
    const lines = (plainFallback || htmlInput).replace(/\r\n?/g, '\n').split('\n');
    let consecutiveBlanks = 0;
    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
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
        continue;
      }
      consecutiveBlanks = 0;

      const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const level = hMatch[1].length as 1 | 2 | 3 | 4;
        pushHeading(parsePlainTextWithInlineFormatting(hMatch[2].trim()), level);
        continue;
      }

      if (/^[-*•]\s+/.test(trimmed)) {
        blocks.push({
          id: createId('blk'),
          sectionId,
          chapterId: currentChapterId,
          type: 'list-item',
          listType: 'bullet',
          styleId: 'body',
          runs: parsePlainTextWithInlineFormatting(trimmed.replace(/^[-*•]\s+/, '')),
        });
        continue;
      }

      pushParagraph(parsePlainTextWithInlineFormatting(rawLine.trimEnd()), 'body');
    }
    while (blocks.length > 0 && !blocks[blocks.length - 1].runs.map((r) => r.text).join('').trim()) {
      blocks.pop();
    }
  }

  let wordCount = 0;
  for (const b of blocks) {
    const t = b.runs.map((r) => r.text).join('').trim();
    if (t) wordCount += t.split(/\s+/).filter(Boolean).length;
  }

  return {
    chapters,
    blocks,
    paragraphCount: blocks.length,
    wordCount,
  };
}
