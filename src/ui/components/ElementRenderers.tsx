import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import type {
  CalloutStylePreset,
  CalloutVariant,
  ChartData,
  CustomComponentInstanceData,
  EditorialLayoutVariant,
  EditorialStyleOverrides,
  EditorialZoneItem,
  ShapeKind,
  TableData,
  TextRun,
  WorkshopElementItem,
} from '../../core/model/types';
import { CALLOUT_PRESETS } from '../../core/model/defaults';
import { getPlainTextFromRuns } from '../../core/layout/paginator';
import { getLucideIconComponent } from '../../core/editorial/iconLibrary';
import {
  createNextZoneForCallout,
  getZonesUiMeta,
  shouldRenderCalloutPrimaryBody,
} from '../../core/editorial/editorialZones';
import {
  domToMathPlainText,
  domToTextRuns,
  getCaretCharOffset,
  getSelectionCharRange,
  plainTextToEditableMathHtml,
  runsToEditableHtml,
  setCaretCharOffset,
  shouldAutoConvertMathInDom,
  splitRunsAtOffset,
} from '../../core/editorial/inlineRichText';
import {
  containsMathExpression,
  normalizeMathToLatex,
  renderKatexHtml,
  splitTextIntoMathSegments,
} from '../../core/editorial/mathEngine';
import {
  compactRuns,
  parseRichContentToNovelBlocks,
  plainTextToCleanHtml,
  sanitizePastedHtml,
} from '../../core/import/richTextParser';

export const MathRichText: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className }) => {
  if (!text) return null;
  if (!containsMathExpression(text)) {
    return className ? <span className={className}>{text}</span> : <>{text}</>;
  }
  const segments = splitTextIntoMathSegments(text);
  const content = segments.map((seg, idx) => {
    if (seg.type === 'text') {
      return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
    }
    const katexHtml = renderKatexHtml(seg.latex ?? seg.raw ?? seg.text, Boolean(seg.displayMode));
    return (
      <span
        key={idx}
        className={seg.displayMode ? 'bs-math-atom bs-math-block' : 'bs-math-atom bs-math-inline'}
        dangerouslySetInnerHTML={{ __html: katexHtml }}
      />
    );
  });
  return className ? <span className={className}>{content}</span> : <>{content}</>;
};

export interface InlineMathEditTarget {
  raw: string;
  atomIndex: number;
  rect: { top: number; left: number; bottom: number };
}

export const InlineMathPopover: React.FC<{
  target: InlineMathEditTarget | null;
  onApply: (nextRaw: string) => void;
  onClose: () => void;
}> = ({ target, onApply, onClose }) => {
  const [draft, setDraft] = useState(target?.raw ?? '');

  useEffect(() => {
    setDraft(target?.raw ?? '');
  }, [target]);

  const previewHtml = useMemo(() => {
    if (!target) return '';
    const trimmed = draft.trim();
    if (!trimmed) return '';
    const isDisplay = trimmed.startsWith('$$') || trimmed.startsWith('\\[');
    const inner = trimmed
      .replace(/^\$\$|\$\$$/g, '')
      .replace(/^\\\[|\\\]$/g, '')
      .replace(/^\\\(|\\\)$/g, '')
      .replace(/^\$|\$$/g, '')
      .trim();
    return renderKatexHtml(normalizeMathToLatex(inner || trimmed), isDisplay);
  }, [draft, target]);

  if (!target) return null;

  const top = Math.max(12, Math.min(typeof window !== 'undefined' ? window.innerHeight - 170 : 500, target.rect.bottom + 6));
  const left = Math.max(12, Math.min(typeof window !== 'undefined' ? window.innerWidth - 340 : 500, target.rect.left));

  return (
    <div
      data-bs-math-popover="true"
      style={{ top, left }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="no-print fixed z-[90] w-80 rounded-lg border border-slate-300 bg-white p-2.5 shadow-xl text-slate-800 space-y-2"
    >
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
        <span>Modifier l’équation</span>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 px-1"
          aria-label="Fermer l’éditeur d’équation"
        >
          ×
        </button>
      </div>
      {previewHtml && (
        <div
          className="rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-center overflow-x-auto"
          dangerouslySetInnerHTML={{ __html: previewHtml }}
        />
      )}
      <input
        type="text"
        autoFocus
        aria-label="Formule de l’équation"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            onApply(draft);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          }
        }}
        className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono outline-none focus:border-blue-500"
      />
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onClose}
          className="px-2 py-1 rounded border border-slate-200 text-[11px] text-slate-600 hover:bg-slate-50"
        >
          Annuler
        </button>
        <button
          type="button"
          onClick={() => onApply(draft)}
          className="px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700"
        >
          Appliquer
        </button>
      </div>
    </div>
  );
};

export function replaceNthMathAtomInRuns(
  runs: TextRun[],
  atomIndex: number,
  nextRaw: string
): TextRun[] {
  let seen = 0;
  let replaced = false;
  const out: TextRun[] = [];
  for (const run of runs) {
    if (replaced || !containsMathExpression(run.text)) {
      out.push(run);
      continue;
    }
    const segs = splitTextIntoMathSegments(run.text);
    let rebuilt = '';
    for (const seg of segs) {
      if (seg.type === 'math') {
        if (seen === atomIndex) {
          rebuilt += nextRaw;
          replaced = true;
        } else {
          rebuilt += seg.raw ?? seg.text;
        }
        seen += 1;
      } else {
        rebuilt += seg.text;
      }
    }
    if (rebuilt) {
      out.push({ ...run, text: rebuilt });
    }
  }
  return compactRuns(out);
}

export function replaceNthMathAtomInText(
  text: string,
  atomIndex: number,
  nextRaw: string
): string {
  if (!containsMathExpression(text)) return text;
  const segs = splitTextIntoMathSegments(text);
  let seen = 0;
  return segs
    .map((seg) => {
      if (seg.type !== 'math') return seg.text;
      const cur = seg.raw ?? seg.text;
      const res = seen === atomIndex ? nextRaw : cur;
      seen += 1;
      return res;
    })
    .join('');
}

export function renderRunsInline(runs: TextRun[], zoom = 1): React.ReactNode {
  if (!runs || runs.length === 0) return null;
  return runs.map((run, idx) => {
    let text = run.text;
    if (run.textCase === 'upper') text = text.toUpperCase();
    else if (run.textCase === 'lower') text = text.toLowerCase();
    else if (run.textCase === 'title') {
      text = text.replace(/\b\w/g, (c) => c.toUpperCase());
    }

    const style: React.CSSProperties = {
      fontWeight: run.bold ? 700 : undefined,
      fontStyle: run.italic ? 'italic' : undefined,
      textDecoration:
        [run.underline ? 'underline' : '', run.strike ? 'line-through' : ''].filter(Boolean).join(' ') || undefined,
      color: run.color,
      backgroundColor: run.bgColor,
      fontFamily: run.fontFamily,
      fontSize: run.fontSizePt ? `${run.fontSizePt * zoom}pt` : undefined,
      letterSpacing: run.letterSpacingPt ? `${run.letterSpacingPt * zoom}pt` : undefined,
      fontVariant: run.smallCaps ? 'small-caps' : undefined,
      WebkitTextStroke: run.textOutline ? `0.5px ${run.textOutline}` : undefined,
    };

    const wrapLeaf = (node: React.ReactNode, key: React.Key) => {
      if (run.sup) {
        return (
          <sup key={key} style={style}>
            {node}
          </sup>
        );
      }
      if (run.sub) {
        return (
          <sub key={key} style={style}>
            {node}
          </sub>
        );
      }
      return (
        <span key={key} style={style}>
          {node}
        </span>
      );
    };

    if (!containsMathExpression(text)) {
      return wrapLeaf(text, idx);
    }

    const segments = splitTextIntoMathSegments(text);
    return (
      <React.Fragment key={idx}>
        {segments.map((seg, sIdx) => {
          if (seg.type === 'text') {
            return wrapLeaf(seg.text, `${idx}-t-${sIdx}`);
          }
          const katexHtml = renderKatexHtml(seg.latex ?? seg.raw ?? seg.text, Boolean(seg.displayMode));
          return (
            <span
              key={`${idx}-m-${sIdx}`}
              style={style}
              className={seg.displayMode ? 'bs-math-atom bs-math-block' : 'bs-math-atom bs-math-inline'}
              dangerouslySetInnerHTML={{ __html: katexHtml }}
            />
          );
        })}
      </React.Fragment>
    );
  });
}

export function colorWithOpacity(color: string | undefined, opacity = 1, fallback = '#FFFFFF'): string {
  const c = color || fallback;
  if (c === 'transparent' || opacity <= 0) return 'transparent';
  if (opacity >= 0.999) return c;
  const hex = c.replace('#', '').trim();
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    const r = Number.parseInt(hex[0] + hex[0], 16);
    const g = Number.parseInt(hex[1] + hex[1], 16);
    const b = Number.parseInt(hex[2] + hex[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    const r = Number.parseInt(hex.slice(0, 2), 16);
    const g = Number.parseInt(hex.slice(2, 4), 16);
    const b = Number.parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }
  return c;
}

export const ShapeSvgRenderer: React.FC<{
  kind: ShapeKind;
  fill?: string;
  fillOpacity?: number;
  stroke?: string;
  strokeWidthPt?: number;
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  borderRadiusMm?: number;
}> = ({
  kind,
  fill = '#DBEAFE',
  fillOpacity = 1,
  stroke = '#2563EB',
  strokeWidthPt = 1.5,
  strokeStyle = 'solid',
  borderRadiusMm = 2,
}) => {
  const dash = strokeStyle === 'dashed' ? '6 4' : strokeStyle === 'dotted' ? '2 3' : undefined;
  const effectiveStroke = stroke === 'transparent' || strokeWidthPt <= 0 ? 'none' : stroke;
  const common = {
    fill: fill === 'transparent' ? 'none' : fill,
    fillOpacity: fill === 'transparent' ? 0 : fillOpacity,
    stroke: effectiveStroke,
    strokeWidth: strokeWidthPt * 1.3,
    strokeDasharray: dash,
    vectorEffect: 'non-scaling-stroke' as const,
  };

  let body: React.ReactNode;
  switch (kind) {
    case 'circle':
    case 'ellipse':
      body = <ellipse cx="50" cy="50" rx="47" ry="47" {...common} />;
      break;
    case 'triangle':
      body = <polygon points="50,4 96,94 4,94" {...common} />;
      break;
    case 'triangle-down':
      body = <polygon points="4,6 96,6 50,96" {...common} />;
      break;
    case 'diamond':
      body = <polygon points="50,4 96,50 50,96 4,50" {...common} />;
      break;
    case 'trapezoid':
      body = <polygon points="18,10 82,10 96,90 4,90" {...common} />;
      break;
    case 'parallelogram':
      body = <polygon points="20,10 96,10 80,90 4,90" {...common} />;
      break;
    case 'pentagon':
      body = <polygon points="50,4 95,38 78,94 22,94 5,38" {...common} />;
      break;
    case 'hexagon':
      body = <polygon points="25,6 75,6 96,50 75,94 25,94 4,50" {...common} />;
      break;
    case 'octagon':
      body = <polygon points="30,4 70,4 96,30 96,70 70,96 30,96 4,70 4,30" {...common} />;
      break;
    case 'arrow-right':
      body = <polygon points="4,30 62,30 62,12 96,50 62,88 62,70 4,70" {...common} />;
      break;
    case 'arrow-left':
      body = <polygon points="96,30 38,30 38,12 4,50 38,88 38,70 96,70" {...common} />;
      break;
    case 'arrow-double':
      body = <polygon points="4,50 28,16 28,34 72,34 72,16 96,50 72,84 72,66 28,66 28,84" {...common} />;
      break;
    case 'arrow-curved':
      body = (
        <path
          d="M 10,82 Q 20,22 72,26 L 72,10 L 94,34 L 72,58 L 72,42 Q 36,40 24,82 Z"
          {...common}
        />
      );
      break;
    case 'ribbon':
      body = <polygon points="4,20 96,20 84,50 96,80 4,80 16,50" {...common} />;
      break;
    case 'badge':
      body = <rect x="4" y="16" width="92" height="68" rx="34" {...common} />;
      break;
    case 'speech-bubble':
      body = (
        <path
          d="M 10,12 H 90 A 6,6 0 0 1 96,18 V 68 A 6,6 0 0 1 90,74 H 38 L 20,92 L 24,74 H 10 A 6,6 0 0 1 4,68 V 18 A 6,6 0 0 1 10,12 Z"
          {...common}
        />
      );
      break;
    case 'thought-bubble':
      body = (
        <>
          <path
            d="M 24,68 C 10,68 4,56 8,44 C 4,30 16,18 30,20 C 38,8 62,8 70,20 C 86,18 96,32 92,46 C 96,58 86,68 72,68 Z"
            {...common}
          />
          <circle cx="24" cy="80" r="6" {...common} />
          <circle cx="14" cy="91" r="3.5" {...common} />
        </>
      );
      break;
    case 'star':
      body = (
        <polygon
          points="50,4 62,36 96,38 69,59 78,94 50,74 22,94 31,59 4,38 38,36"
          {...common}
        />
      );
      break;
    case 'heart':
      body = (
        <path
          d="M 50,88 C 20,66 6,46 6,28 C 6,14 18,6 30,6 C 40,6 47,12 50,20 C 53,12 60,6 70,6 C 82,6 94,14 94,28 C 94,46 80,66 50,88 Z"
          {...common}
        />
      );
      break;
    case 'cloud':
      body = (
        <path
          d="M 22,78 H 78 A 18,18 0 0 0 82,42 A 22,22 0 0 0 42,26 A 20,20 0 0 0 14,46 A 16,16 0 0 0 22,78 Z"
          {...common}
        />
      );
      break;
    case 'lightning':
      body = <polygon points="56,4 18,54 46,54 38,96 82,42 52,42" {...common} />;
      break;
    case 'sun':
      body = (
        <>
          <circle cx="50" cy="50" r="24" {...common} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = 50 + Math.cos(rad) * 32;
            const y1 = 50 + Math.sin(rad) * 32;
            const x2 = 50 + Math.cos(rad) * 45;
            const y2 = 50 + Math.sin(rad) * 45;
            return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} {...common} strokeLinecap="round" />;
          })}
        </>
      );
      break;
    case 'moon':
      body = (
        <path
          d="M 62,10 A 40,40 0 1 0 90,68 A 30,30 0 1 1 62,10 Z"
          {...common}
        />
      );
      break;
    case 'wave':
      body = (
        <path
          d="M 4,40 Q 26,10 50,40 T 96,40 V 88 H 4 Z"
          {...common}
        />
      );
      break;
    case 'process-box':
      body = <polygon points="4,16 82,16 96,50 82,84 4,84 18,50" {...common} />;
      break;
    case 'cycle-ring':
      body = (
        <>
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke={effectiveStroke}
            strokeWidth={Math.max(2, strokeWidthPt * 3)}
            strokeDasharray={dash || '48 16'}
          />
          <polygon points="88,36 97,52 78,52" fill={effectiveStroke} />
        </>
      );
      break;
    case 'pyramid':
      body = (
        <>
          <polygon points="50,6 94,92 6,92" {...common} />
          <line x1="34" y1="36" x2="66" y2="36" stroke={effectiveStroke} strokeWidth={Math.max(1, strokeWidthPt)} strokeDasharray={dash} />
          <line x1="20" y1="64" x2="80" y2="64" stroke={effectiveStroke} strokeWidth={Math.max(1, strokeWidthPt)} strokeDasharray={dash} />
        </>
      );
      break;
    case 'timeline-node':
      body = (
        <>
          <line x1="6" y1="50" x2="94" y2="50" stroke={effectiveStroke} strokeWidth={Math.max(1.5, strokeWidthPt * 1.5)} strokeDasharray={dash} />
          <circle cx="22" cy="50" r="10" {...common} />
          <circle cx="50" cy="50" r="10" {...common} />
          <circle cx="78" cy="50" r="10" {...common} />
        </>
      );
      break;
    case 'rounded-rect':
      body = <rect x="3" y="3" width="94" height="94" rx={Math.min(45, Math.max(4, borderRadiusMm * 2.5))} {...common} />;
      break;
    default:
      body = <rect x="3" y="3" width="94" height="94" rx={borderRadiusMm > 0 ? Math.min(45, borderRadiusMm * 2.5) : 0} {...common} />;
  }

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full block overflow-visible">
      {body}
    </svg>
  );
};

export const EditableRichRuns: React.FC<{
  runs: TextRun[];
  zoom?: number;
  placeholder?: string;
  style?: React.CSSProperties;
  className?: string;
  autoFocus?: boolean;
  ariaLabel?: string;
  onChangeRuns: (runs: TextRun[]) => void;
  onFocus?: () => void;
  onEscape?: () => void;
}> = ({
  runs,
  zoom = 1,
  placeholder = 'Écrire librement…',
  style,
  className = '',
  autoFocus = false,
  ariaLabel,
  onChangeRuns,
  onFocus,
  onEscape,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const suppressNextSyncRef = useRef(false);
  const pendingCaretRef = useRef<number | null>(null);
  const [mathEditTarget, setMathEditTarget] = useState<InlineMathEditTarget | null>(null);

  const expectedHtml = useMemo(() => runsToEditableHtml(runs, zoom), [runs, zoom]);
  const fullPlainText = useMemo(() => getPlainTextFromRuns(runs), [runs]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const isFocused = document.activeElement === el;

    if (suppressNextSyncRef.current && isFocused && pendingCaretRef.current === null) {
      suppressNextSyncRef.current = false;
      if (getPlainTextFromRuns(domToTextRuns(el, zoom)) === fullPlainText) {
        return;
      }
    }
    suppressNextSyncRef.current = false;

    if (el.innerHTML !== expectedHtml) {
      const savedCaret = pendingCaretRef.current ?? (isFocused ? getCaretCharOffset(el) : null);
      el.innerHTML = expectedHtml;
      if (isFocused && savedCaret !== null) {
        setCaretCharOffset(el, savedCaret);
      }
      pendingCaretRef.current = null;
    } else if (isFocused && pendingCaretRef.current !== null) {
      setCaretCharOffset(el, pendingCaretRef.current);
      pendingCaretRef.current = null;
    }
  }, [expectedHtml, fullPlainText, zoom]);

  useEffect(() => {
    if (!autoFocus) return;
    const el = ref.current;
    if (!el) return;
    if (document.activeElement !== el) {
      el.focus({ preventScroll: true });
      setCaretCharOffset(el, fullPlainText.length);
    }
  }, [autoFocus]);

  const handleInput = () => {
    const el = ref.current;
    if (!el) return;
    const nextRuns = domToTextRuns(el, zoom);
    const plain = getPlainTextFromRuns(nextRuns);
    if (shouldAutoConvertMathInDom(el, plain)) {
      pendingCaretRef.current = getCaretCharOffset(el);
      suppressNextSyncRef.current = false;
    } else {
      suppressNextSyncRef.current = true;
    }
    onChangeRuns(nextRuns);
  };

  const handleBlur = () => {
    const el = ref.current;
    if (!el) return;
    suppressNextSyncRef.current = false;
    if (el.innerHTML !== expectedHtml) {
      el.innerHTML = expectedHtml;
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const el = ref.current;
    if (!el) return;
    const atomEl = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-bs-math]');
    if (!atomEl) return;
    const atoms = Array.from(el.querySelectorAll<HTMLElement>('[data-bs-math]'));
    const atomIndex = atoms.indexOf(atomEl);
    if (atomIndex < 0) return;
    const rect = atomEl.getBoundingClientRect();
    setMathEditTarget({
      raw: atomEl.getAttribute('data-bs-math') ?? '',
      atomIndex,
      rect: { top: rect.top, left: rect.left, bottom: rect.bottom },
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onEscape?.();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const selRange = getSelectionCharRange(el) ?? { start: fullPlainText.length, end: fullPlainText.length };
      const { before } = splitRunsAtOffset(runs, selRange.start);
      const { after } = splitRunsAtOffset(runs, selRange.end);
      const nextRuns = compactRuns([...before, { text: '\n' }, ...after]);
      pendingCaretRef.current = selRange.start + 1;
      onChangeRuns(nextRuns.length > 0 ? nextRuns : [{ text: '\n' }]);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const html = e.clipboardData?.getData('text/html') ?? '';
    const plain = e.clipboardData?.getData('text/plain') ?? '';
    if (!html.trim() && !plain.trim()) return;
    e.preventDefault();
    e.stopPropagation();

    const cleanHtml = html.trim() ? sanitizePastedHtml(html) : plainTextToCleanHtml(plain);
    const parsed = parseRichContentToNovelBlocks(cleanHtml, plain, {
      sectionId: 'sec-inline',
      detectChapters: false,
    });
    const pastedRuns: TextRun[] = [];
    parsed.blocks.forEach((blk, idx) => {
      if (idx > 0) pastedRuns.push({ text: '\n' });
      if (blk.type === 'equation' && blk.equation) {
        pastedRuns.push({ text: `$$${blk.equation.latex}$$` });
      } else {
        pastedRuns.push(...blk.runs);
      }
    });
    const compactedPaste = compactRuns(pastedRuns);
    const finalPaste = compactedPaste.length > 0 ? compactedPaste : [{ text: plain }];
    const insertedLen = getPlainTextFromRuns(finalPaste).length;
    const selRange = getSelectionCharRange(el) ?? { start: fullPlainText.length, end: fullPlainText.length };
    const { before } = splitRunsAtOffset(runs, selRange.start);
    const { after } = splitRunsAtOffset(runs, selRange.end);
    const merged = compactRuns([...before, ...finalPaste, ...after]);
    pendingCaretRef.current = selRange.start + insertedLen;
    suppressNextSyncRef.current = false;
    onChangeRuns(merged.length > 0 ? merged : [{ text: '' }]);
  };

  return (
    <>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        aria-label={ariaLabel}
        data-bs-placeholder={placeholder}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={handleClick}
        onFocus={onFocus}
        onBlur={handleBlur}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        style={{
          whiteSpace: 'pre-wrap',
          overflowWrap: 'break-word',
          ...style,
        }}
        className={`outline-none cursor-text min-h-[1.2em] ${className}`}
      />
      <InlineMathPopover
        target={mathEditTarget}
        onClose={() => setMathEditTarget(null)}
        onApply={(nextRaw) => {
          if (!mathEditTarget) return;
          const nextRuns = replaceNthMathAtomInRuns(runs, mathEditTarget.atomIndex, nextRaw);
          suppressNextSyncRef.current = false;
          setMathEditTarget(null);
          onChangeRuns(nextRuns.length > 0 ? nextRuns : [{ text: '' }]);
        }}
      />
    </>
  );
};

function extractPlainClipboardText(clipboardData: DataTransfer | null | undefined, multiline = true): string {
  if (!clipboardData) return '';
  const html = clipboardData.getData('text/html') ?? '';
  const plain = clipboardData.getData('text/plain') ?? '';

  const hasRichMathDom =
    Boolean(html.trim()) &&
    /(?:class=["'][^"']*katex|<math\b|<mjx-container\b|<su[pb]\b|vertical-align\s*:\s*(?:super|sub)|data-latex=|data-tex=|data-math=|data-bs-math=)/i.test(
      html
    );

  if (hasRichMathDom || (!plain.trim() && html.trim())) {
    const cleanHtml = sanitizePastedHtml(html);
    const parsed = parseRichContentToNovelBlocks(cleanHtml, plain, {
      sectionId: 'sec-clip',
      detectChapters: false,
      reorganize: false,
    });
    if (parsed.blocks.length > 0) {
      const joined = parsed.blocks
        .map((blk) =>
          blk.type === 'equation' && blk.equation
            ? `$$${blk.equation.latex}$$`
            : blk.runs.map((r) => r.text).join('')
        )
        .filter(Boolean)
        .join(multiline ? '\n' : ' ');
      if (joined.trim()) return joined;
    }
    if (typeof DOMParser !== 'undefined') {
      const parsedDom = new DOMParser().parseFromString(cleanHtml, 'text/html');
      return parsedDom.body.textContent ?? plain;
    }
    return cleanHtml.replace(/<[^>]+>/g, '');
  }

  return plain;
}

function focusNextEditableField(currentEl: HTMLElement): boolean {
  const container = currentEl.closest('[data-bs-canvas-element="true"]');
  if (!container) return false;
  const fields = Array.from(container.querySelectorAll<HTMLElement>('[contenteditable="true"]'));
  const idx = fields.indexOf(currentEl);
  if (idx >= 0 && idx < fields.length - 1) {
    const next = fields[idx + 1];
    next.focus({ preventScroll: true });
    setCaretCharOffset(next, (next.textContent ?? '').length);
    return true;
  }
  return false;
}

const EditableInlineTitle: React.FC<{
  value: string;
  placeholder: string;
  style?: React.CSSProperties;
  className?: string;
  autoFocus?: boolean;
  ariaLabel?: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onEscape?: () => void;
}> = ({ value, placeholder, style, className = '', autoFocus = false, ariaLabel, onChange, onFocus, onEscape }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const suppressSyncRef = useRef(false);
  const pendingCaretRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const isFocused = document.activeElement === el;
    if (suppressSyncRef.current && isFocused && pendingCaretRef.current === null && (el.textContent ?? '') === value) {
      suppressSyncRef.current = false;
      return;
    }
    suppressSyncRef.current = false;
    if ((el.textContent ?? '') !== value) {
      const saved = pendingCaretRef.current ?? (isFocused ? getCaretCharOffset(el) : null);
      el.textContent = value;
      if (isFocused && saved !== null) {
        setCaretCharOffset(el, saved);
      }
      pendingCaretRef.current = null;
    } else if (isFocused && pendingCaretRef.current !== null) {
      setCaretCharOffset(el, pendingCaretRef.current);
      pendingCaretRef.current = null;
    }
  }, [value]);

  useEffect(() => {
    if (!autoFocus) return;
    const el = ref.current;
    if (!el) return;
    if (document.activeElement !== el) {
      el.focus({ preventScroll: true });
      setCaretCharOffset(el, (el.textContent ?? '').length);
    }
  }, [autoFocus]);

  const handlePaste = (e: React.ClipboardEvent<HTMLSpanElement>) => {
    const el = ref.current;
    if (!el) return;
    const raw = extractPlainClipboardText(e.clipboardData, false);
    const cleanPaste = raw.replace(/[\r\n]+/g, ' ');
    if (!cleanPaste) return;
    e.preventDefault();
    e.stopPropagation();

    const current = el.textContent ?? value;
    const selRange = getSelectionCharRange(el) ?? { start: current.length, end: current.length };
    const nextVal = current.slice(0, selRange.start) + cleanPaste + current.slice(selRange.end);
    pendingCaretRef.current = selRange.start + cleanPaste.length;
    suppressSyncRef.current = false;
    onChange(nextVal);
  };

  return (
    <span
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      data-callout-part="title"
      aria-label={ariaLabel}
      data-bs-placeholder={placeholder}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onFocus={onFocus}
      onPaste={handlePaste}
      onInput={(e) => {
        const clean = (e.currentTarget.textContent ?? '').replace(/\r?\n/g, ' ');
        if (!clean && e.currentTarget.innerHTML !== '') {
          e.currentTarget.innerHTML = '';
        }
        suppressSyncRef.current = true;
        onChange(clean);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onEscape?.();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          if (!focusNextEditableField(e.currentTarget)) {
            e.currentTarget.blur();
          }
        }
      }}
      style={style}
      className={`inline-block min-w-[2em] outline-none bg-transparent cursor-text ${className}`}
    />
  );
};

const EditableZoneText: React.FC<{
  value: string;
  placeholder: string;
  zoneId: string;
  field: 'label' | 'content';
  multiline?: boolean;
  style?: React.CSSProperties;
  className?: string;
  autoFocus?: boolean;
  ariaLabel?: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onEscape?: () => void;
}> = ({
  value,
  placeholder,
  zoneId,
  field,
  multiline = false,
  style,
  className = '',
  autoFocus = false,
  ariaLabel,
  onChange,
  onFocus,
  onEscape,
}) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const suppressSyncRef = useRef(false);
  const pendingCaretRef = useRef<number | null>(null);
  const [mathEditTarget, setMathEditTarget] = useState<InlineMathEditTarget | null>(null);
  const expectedMathHtml = useMemo(() => plainTextToEditableMathHtml(value), [value]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const isFocused = document.activeElement === el;
    const currentPlain = domToMathPlainText(el, multiline);
    if (suppressSyncRef.current && isFocused && pendingCaretRef.current === null && currentPlain === value) {
      suppressSyncRef.current = false;
      return;
    }
    suppressSyncRef.current = false;

    if (expectedMathHtml !== null) {
      if (el.innerHTML !== expectedMathHtml) {
        const saved = pendingCaretRef.current ?? (isFocused ? getCaretCharOffset(el) : null);
        el.innerHTML = expectedMathHtml;
        if (isFocused && saved !== null) {
          setCaretCharOffset(el, saved);
        }
        pendingCaretRef.current = null;
      } else if (isFocused && pendingCaretRef.current !== null) {
        setCaretCharOffset(el, pendingCaretRef.current);
        pendingCaretRef.current = null;
      }
    } else if (el.querySelector('[data-bs-math]') || (el.textContent ?? '') !== value) {
      const saved = pendingCaretRef.current ?? (isFocused ? getCaretCharOffset(el) : null);
      el.textContent = value;
      if (isFocused && saved !== null) {
        setCaretCharOffset(el, saved);
      }
      pendingCaretRef.current = null;
    } else if (isFocused && pendingCaretRef.current !== null) {
      setCaretCharOffset(el, pendingCaretRef.current);
      pendingCaretRef.current = null;
    }
  }, [value, expectedMathHtml, multiline]);

  useEffect(() => {
    if (!autoFocus) return;
    const el = ref.current;
    if (!el) return;
    if (document.activeElement !== el) {
      el.focus({ preventScroll: true });
      setCaretCharOffset(el, domToMathPlainText(el, multiline).length);
    }
  }, [autoFocus, multiline]);

  const handlePaste = (e: React.ClipboardEvent<HTMLSpanElement>) => {
    const el = ref.current;
    if (!el) return;
    const raw = extractPlainClipboardText(e.clipboardData, multiline);
    const cleanPaste = multiline ? raw.replace(/\r\n?/g, '\n') : raw.replace(/[\r\n]+/g, ' ');
    if (!cleanPaste) return;
    e.preventDefault();
    e.stopPropagation();

    const current = domToMathPlainText(el, multiline) || value;
    const selRange = getSelectionCharRange(el) ?? { start: current.length, end: current.length };
    const nextVal = current.slice(0, selRange.start) + cleanPaste + current.slice(selRange.end);
    pendingCaretRef.current = selRange.start + cleanPaste.length;
    suppressSyncRef.current = false;
    onChange(nextVal);
  };

  return (
    <>
      <span
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        data-callout-part="zone"
        data-zone-id={zoneId}
        data-zone-field={field}
        aria-label={ariaLabel}
        data-bs-placeholder={placeholder}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          const el = ref.current;
          if (!el) return;
          const atomEl = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-bs-math]');
          if (!atomEl) return;
          const atoms = Array.from(el.querySelectorAll<HTMLElement>('[data-bs-math]'));
          const atomIndex = atoms.indexOf(atomEl);
          if (atomIndex < 0) return;
          const rect = atomEl.getBoundingClientRect();
          setMathEditTarget({
            raw: atomEl.getAttribute('data-bs-math') ?? '',
            atomIndex,
            rect: { top: rect.top, left: rect.left, bottom: rect.bottom },
          });
        }}
        onFocus={onFocus}
        onBlur={(e) => {
          suppressSyncRef.current = false;
          if (expectedMathHtml !== null && e.currentTarget.innerHTML !== expectedMathHtml) {
            e.currentTarget.innerHTML = expectedMathHtml;
          }
        }}
        onPaste={handlePaste}
        onInput={(e) => {
          const clean = domToMathPlainText(e.currentTarget, multiline);
          if (!clean && e.currentTarget.innerHTML !== '') {
            e.currentTarget.innerHTML = '';
          }
          if (shouldAutoConvertMathInDom(e.currentTarget, clean)) {
            pendingCaretRef.current = getCaretCharOffset(e.currentTarget);
            suppressSyncRef.current = false;
          } else {
            suppressSyncRef.current = true;
          }
          onChange(clean);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onEscape?.();
          } else if (e.key === 'Enter' && multiline) {
            e.preventDefault();
            e.stopPropagation();
            const current = domToMathPlainText(e.currentTarget, multiline);
            const selRange = getSelectionCharRange(e.currentTarget) ?? { start: current.length, end: current.length };
            const nextVal = current.slice(0, selRange.start) + '\n' + current.slice(selRange.end);
            pendingCaretRef.current = selRange.start + 1;
            suppressSyncRef.current = false;
            onChange(nextVal);
          } else if (e.key === 'Enter' && !multiline) {
            e.preventDefault();
            e.stopPropagation();
            if (!focusNextEditableField(e.currentTarget)) {
              e.currentTarget.blur();
            }
          }
        }}
        style={{
          whiteSpace: multiline ? 'pre-wrap' : undefined,
          ...style,
        }}
        className={`${/\b(block|inline-block|inline|flex|grid)\b/.test(className) ? '' : 'inline-block'} ${/\binline\b/.test(className) ? '' : 'min-w-[2em]'} outline-none bg-transparent cursor-text ${className}`.trim()}
      />
      <InlineMathPopover
        target={mathEditTarget}
        onClose={() => setMathEditTarget(null)}
        onApply={(nextRaw) => {
          if (!mathEditTarget) return;
          const nextVal = replaceNthMathAtomInText(value, mathEditTarget.atomIndex, nextRaw);
          suppressSyncRef.current = false;
          setMathEditTarget(null);
          onChange(nextVal);
        }}
      />
    </>
  );
};

export const CalloutCardRenderer: React.FC<{
  variant: CalloutVariant;
  title: string;
  runs: TextRun[];
  stylePreset: CalloutStylePreset;
  color?: string;
  bgColorOverride?: string;
  fillOpacity?: number;
  borderless?: boolean;
  strokeColor?: string;
  strokeWidthPt?: number;
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  borderRadiusPx?: number;
  fontSizePt?: number;
  fontFamily?: string;
  align?: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: number;
  zoom?: number;
  editable?: boolean;
  autoFocusBody?: boolean;
  autoFocusTarget?: 'title' | 'body' | 'zone' | null;
  editingZoneTarget?: { zoneId: string; field: 'label' | 'content' } | null;
  showEmptyHint?: boolean;
  showZoneControls?: boolean;
  componentId?: string;
  layoutVariant?: EditorialLayoutVariant;
  zones?: EditorialZoneItem[];
  columnsCount?: 1 | 2 | 3;
  styleOverrides?: EditorialStyleOverrides;
  footerNote?: string;
  referenceText?: string;
  onTitleChange?: (title: string) => void;
  onRunsChange?: (runs: TextRun[]) => void;
  onZonesChange?: (zones: EditorialZoneItem[]) => void;
  onFocusEdit?: () => void;
  onBlurEdit?: (e: React.FocusEvent<HTMLDivElement>) => void;
  onEscapeEdit?: () => void;
}> = ({
  variant,
  title,
  runs,
  stylePreset,
  color,
  bgColorOverride,
  fillOpacity = 1,
  borderless = true,
  strokeColor,
  strokeWidthPt,
  strokeStyle = 'solid',
  borderRadiusPx,
  fontSizePt = 10,
  fontFamily,
  align = 'left',
  lineHeight = 1.4,
  zoom = 1,
  editable = false,
  autoFocusBody = false,
  autoFocusTarget = null,
  editingZoneTarget = null,
  showEmptyHint = false,
  showZoneControls = false,
  componentId,
  layoutVariant = 'standard',
  zones,
  columnsCount = 1,
  styleOverrides,
  footerNote,
  referenceText,
  onTitleChange,
  onRunsChange,
  onZonesChange,
  onFocusEdit,
  onBlurEdit,
  onEscapeEdit,
}) => {
  const preset = CALLOUT_PRESETS[variant] ?? CALLOUT_PRESETS.retenir;
  const ov = styleOverrides ?? {};
  const accent = ov.primaryColor || ov.accentColor || color || preset.defaultColor;
  const secondary = ov.secondaryColor || accent;
  const effectiveFontSize = ov.fontSizePt ?? fontSizePt;
  const effectiveTitleFont = ov.titleFont || fontFamily;
  const effectiveBodyFont = ov.bodyFont || fontFamily;
  const effectiveLineHeight = ov.lineHeight ?? lineHeight;
  const effectiveAlign = ov.align ?? align;
  const effectiveOpacity = ov.bgOpacity !== undefined ? ov.bgOpacity : fillOpacity;

  const whiteSurfaceDefault =
    stylePreset === 'badge' ||
    stylePreset === 'split-pill' ||
    stylePreset === 'minimal-shadow';
  const warmSurfaceDefault = stylePreset === 'double-frame';
  const slateSurfaceDefault = stylePreset === 'dotted-sheet';
  const defaultBg = whiteSurfaceDefault
    ? '#FFFFFF'
    : warmSurfaceDefault
    ? '#FAF9F6'
    : slateSurfaceDefault
    ? '#F8FAFC'
    : preset.bgTint;
  const bgRaw = ov.bgColor || bgColorOverride || defaultBg;
  const bg = colorWithOpacity(bgRaw, effectiveOpacity, bgRaw);

  const hasCustomStroke =
    !borderless &&
    ((strokeColor !== undefined && strokeColor !== 'transparent') ||
      (strokeWidthPt !== undefined && strokeWidthPt > 0) ||
      strokeStyle !== 'solid');

  const resolvedBorderColor =
    ov.borderColor || (strokeColor && strokeColor !== 'transparent' ? strokeColor : accent);
  const resolvedStrokePx = Math.max(0.5, (strokeWidthPt ?? 1.5) * 1.33);
  const resolvedBorderStyle = strokeStyle || 'solid';

  const shapeRadius = (() => {
    switch (ov.shapeVariant) {
      case 'rectangle':
        return '0px';
      case 'pill':
        return '18px';
      case 'ellipse':
        return '24px';
      case 'asymmetric':
        return '18px 4px 18px 4px';
      case 'rounded-rect':
      case 'card':
        return '12px';
      case 'banner':
      case 'ribbon':
        return '6px';
      default:
        return undefined;
    }
  })();

  const defaultRadius =
    stylePreset === 'filled' || stylePreset === 'split-pill' || stylePreset === 'badge'
      ? '10px'
      : stylePreset === 'minimal-shadow'
      ? '12px'
      : stylePreset === 'header-bar' || stylePreset === 'dotted-sheet' || stylePreset === 'bookmark-tab'
      ? '8px'
      : stylePreset === 'double-frame'
      ? '4px'
      : '6px';
  const resolvedRadius =
    borderRadiusPx !== undefined ? `${borderRadiusPx}px` : shapeRadius || defaultRadius;

  const shadowCss = (() => {
    switch (ov.shadowVariant) {
      case 'none':
        return undefined;
      case 'light':
        return '0 2px 8px rgba(15,23,42,0.06)';
      case 'medium':
        return '0 6px 20px -4px rgba(15,23,42,0.12), 0 2px 6px rgba(15,23,42,0.05)';
      case 'strong':
        return '0 14px 32px -6px rgba(15,23,42,0.20), 0 4px 10px rgba(15,23,42,0.08)';
      case 'inner':
        return 'inset 0 2px 8px rgba(15,23,42,0.10)';
      default:
        return stylePreset === 'minimal-shadow'
          ? '0 6px 20px -4px rgba(15,23,42,0.11), 0 2px 6px rgba(15,23,42,0.05)'
          : stylePreset === 'badge' || stylePreset === 'split-pill'
          ? '0 3px 12px -2px rgba(15,23,42,0.08), 0 1px 3px rgba(15,23,42,0.04)'
          : undefined;
    }
  })();

  const patternStyle: React.CSSProperties | undefined = (() => {
    if (ov.gradientEnabled && ov.gradientFrom && ov.gradientTo) {
      return {
        backgroundImage: `linear-gradient(${ov.gradientAngleDeg ?? 135}deg, ${ov.gradientFrom}, ${ov.gradientTo})`,
      };
    }
    if (ov.decorationPattern === 'grid') {
      return {
        backgroundImage: `linear-gradient(${accent}14 1px, transparent 1px), linear-gradient(90deg, ${accent}14 1px, transparent 1px)`,
        backgroundSize: '12px 12px',
      };
    }
    if (ov.decorationPattern === 'stripes') {
      return {
        backgroundImage: `repeating-linear-gradient(135deg, ${accent}0C, ${accent}0C 6px, transparent 6px, transparent 14px)`,
      };
    }
    if (stylePreset === 'dotted-sheet' || ov.decorationPattern === 'dots') {
      return {
        backgroundImage: `radial-gradient(${accent}26 1px, transparent 1px)`,
        backgroundSize: '10px 10px',
      };
    }
    return undefined;
  })();

  const borderOverrideCss = (() => {
    const bv = ov.borderVariant;
    if (!bv) return null;
    switch (bv) {
      case 'none':
        return { border: 'none' };
      case 'thin':
        return { border: `1px solid ${resolvedBorderColor}` };
      case 'thick':
        return { border: `2.5px solid ${resolvedBorderColor}` };
      case 'double':
        return { border: `3.5px double ${resolvedBorderColor}` };
      case 'dotted':
        return { border: `1.5px dotted ${resolvedBorderColor}` };
      case 'dashed':
        return { border: `1.5px dashed ${resolvedBorderColor}` };
      case 'left':
        return { border: 'none', borderLeft: `4px solid ${resolvedBorderColor}` };
      case 'right':
        return { border: 'none', borderRight: `4px solid ${resolvedBorderColor}` };
      case 'top':
        return { border: 'none', borderTop: `3.5px solid ${resolvedBorderColor}` };
      case 'bottom':
        return { border: 'none', borderBottom: `3.5px solid ${resolvedBorderColor}` };
      default:
        return null;
    }
  })();

  const containerStyle: React.CSSProperties = {
    backgroundColor: bg,
    borderRadius: resolvedRadius,
    ...(shadowCss ? { boxShadow: shadowCss } : {}),
    ...(patternStyle ?? {}),
    ...(borderOverrideCss ??
      (borderless
        ? { border: 'none' }
        : hasCustomStroke
        ? { border: `${resolvedStrokePx}px ${resolvedBorderStyle} ${resolvedBorderColor}` }
        : stylePreset === 'double-frame'
        ? { border: `3.5px double ${accent}` }
        : stylePreset === 'dotted-sheet'
        ? { border: `1.5px dashed ${accent}` }
        : { border: `1.5px solid ${accent}` })),
  };

  const [pendingFocusZoneId, setPendingFocusZoneId] = useState<string | null>(null);
  const titleText = title || preset.label;
  const hasBodyText = getPlainTextFromRuns(runs).length > 0;
  const canEditInline = Boolean(editable && onRunsChange);
  const canEditZonesInline = Boolean(editable && onZonesChange);
  const canManageZones = Boolean(showZoneControls && onZonesChange);
  const focusTarget = autoFocusTarget ?? (autoFocusBody ? 'body' : null);
  const IconComp = ov.iconName ? getLucideIconComponent(ov.iconName) : null;
  const effectiveTextColor = ov.textColor || '#1E293B';
  const zonesUiMeta = useMemo(
    () => getZonesUiMeta({ componentId, title: titleText, layoutVariant, columns: columnsCount }, zones ?? []),
    [componentId, titleText, layoutVariant, columnsCount, zones]
  );

  const handleUpdateZone = (zoneIdx: number, patch: Partial<EditorialZoneItem>) => {
    if (!onZonesChange || !zones) return;
    onZonesChange(zones.map((item, idx) => (idx === zoneIdx ? { ...item, ...patch } : item)));
  };

  const handleRemoveZone = (zoneIdx: number) => {
    if (!onZonesChange || !zones) return;
    onZonesChange(zones.filter((_, idx) => idx !== zoneIdx));
  };

  const handleMoveZone = (zoneIdx: number, delta: -1 | 1) => {
    if (!onZonesChange || !zones) return;
    const targetIdx = zoneIdx + delta;
    if (targetIdx < 0 || targetIdx >= zones.length) return;
    const next = [...zones];
    [next[zoneIdx], next[targetIdx]] = [next[targetIdx], next[zoneIdx]];
    onZonesChange(next);
  };

  const handleAddZone = () => {
    if (!onZonesChange) return;
    const current = zones ?? [];
    const nextZone = createNextZoneForCallout(
      { componentId, title: titleText, layoutVariant, columns: columnsCount },
      current
    );
    setPendingFocusZoneId(nextZone.id);
    onZonesChange([...current, nextZone]);
    onFocusEdit?.();
  };

  const handleZoneFieldFocus = () => {
    setPendingFocusZoneId(null);
    onFocusEdit?.();
  };

  const isZoneFieldFocused = (zoneId: string, field: 'label' | 'content') =>
    (editingZoneTarget?.zoneId === zoneId && editingZoneTarget?.field === field) ||
    (pendingFocusZoneId === zoneId && field === 'content');

  const renderZoneRemoveBtn = (zoneIdx: number, itemLabel?: string) => {
    if (!canManageZones) return null;
    const totalZones = zones?.length ?? 0;
    return (
      <span className="no-print inline-flex items-center gap-0.5 shrink-0 opacity-45 group-hover/zone:opacity-100 focus-within:opacity-100 transition-opacity">
        {totalZones > 1 && (
          <>
            <button
              type="button"
              disabled={zoneIdx === 0}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleMoveZone(zoneIdx, -1);
              }}
              title={`Monter ${itemLabel || zonesUiMeta.itemSingular.toLowerCase()}`}
              aria-label={`Monter ${itemLabel || zonesUiMeta.itemSingular}`}
              className="w-4 h-4 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 disabled:opacity-25 disabled:pointer-events-none"
            >
              <ArrowUp className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              disabled={zoneIdx === totalZones - 1}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleMoveZone(zoneIdx, 1);
              }}
              title={`Descendre ${itemLabel || zonesUiMeta.itemSingular.toLowerCase()}`}
              aria-label={`Descendre ${itemLabel || zonesUiMeta.itemSingular}`}
              className="w-4 h-4 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 disabled:opacity-25 disabled:pointer-events-none"
            >
              <ArrowDown className="w-2.5 h-2.5" />
            </button>
          </>
        )}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            handleRemoveZone(zoneIdx);
          }}
          title={`Supprimer ${itemLabel || zonesUiMeta.itemSingular.toLowerCase()}`}
          aria-label={`Supprimer ${itemLabel || zonesUiMeta.itemSingular}`}
          className="w-4 h-4 rounded flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50"
        >
          <X className="w-3 h-3" />
        </button>
      </span>
    );
  };

  const renderZoneAddFooter = () => {
    if (!canManageZones) return null;
    return (
      <div className="no-print mt-1.5 flex items-center justify-start">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            handleAddZone();
          }}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-dashed text-[7.5pt] font-semibold transition hover:bg-white/90"
          style={{ borderColor: `${accent}88`, color: accent }}
        >
          <Plus className="w-3 h-3" />
          <span>{zonesUiMeta.addLabel}</span>
        </button>
      </div>
    );
  };

  const renderZoneLabelNode = (
    z: EditorialZoneItem,
    zoneIdx: number,
    fallback: string,
    className: string,
    inlineStyle?: React.CSSProperties,
    displayTransform?: (raw: string) => string
  ) => {
    const rawVal = z.label ?? fallback;
    const normalizedVal = displayTransform ? displayTransform(rawVal) : rawVal;
    if (canEditZonesInline) {
      return (
        <EditableZoneText
          value={normalizedVal}
          placeholder={fallback}
          zoneId={z.id}
          field="label"
          autoFocus={isZoneFieldFocused(z.id, 'label')}
          ariaLabel={`Libellé ${zonesUiMeta.itemSingular} ${zoneIdx + 1}`}
          style={inlineStyle}
          className={className}
          onChange={(val) =>
            handleUpdateZone(zoneIdx, {
              label: displayTransform ? val.replace(/\s*:+\s*$/, '') : val,
            })
          }
          onFocus={handleZoneFieldFocus}
          onEscape={onEscapeEdit}
        />
      );
    }
    return (
      <span
        data-callout-part="zone"
        data-zone-id={z.id}
        data-zone-field="label"
        style={inlineStyle}
        className={className}
      >
        <MathRichText text={normalizedVal} />
      </span>
    );
  };

  const renderZoneContentNode = (
    z: EditorialZoneItem,
    zoneIdx: number,
    placeholder: string,
    className: string,
    inlineStyle?: React.CSSProperties,
    multiline = false,
    displayTransform?: (raw: string) => string
  ) => {
    const rawVal = z.content ?? '';
    const normalizedVal = displayTransform ? displayTransform(rawVal) : rawVal;
    if (canEditZonesInline) {
      return (
        <EditableZoneText
          value={normalizedVal}
          placeholder={placeholder}
          zoneId={z.id}
          field="content"
          multiline={multiline}
          autoFocus={isZoneFieldFocused(z.id, 'content')}
          ariaLabel={`Contenu ${zonesUiMeta.itemSingular} ${zoneIdx + 1}`}
          style={inlineStyle}
          className={className}
          onChange={(val) => handleUpdateZone(zoneIdx, { content: val })}
          onFocus={handleZoneFieldFocus}
          onEscape={onEscapeEdit}
        />
      );
    }
    return (
      <span
        data-callout-part="zone"
        data-zone-id={z.id}
        data-zone-field="content"
        style={inlineStyle}
        className={className}
      >
        <MathRichText text={normalizedVal} />
      </span>
    );
  };

  const titleTransformCss: React.CSSProperties = {
    ...(ov.titleColor ? { color: ov.titleColor } : {}),
    ...(ov.uppercase ? { textTransform: 'uppercase' } : {}),
    ...(ov.smallCaps ? { fontVariant: 'small-caps' } : {}),
    ...(ov.letterSpacingPx ? { letterSpacing: `${ov.letterSpacingPx}px` } : {}),
    ...(ov.fontWeight === 'normal' ? { fontWeight: 500 } : {}),
  };

  const bodyTypoCss: React.CSSProperties = {
    fontSize: `${effectiveFontSize}pt`,
    fontFamily: effectiveBodyFont,
    textAlign: effectiveAlign,
    lineHeight: effectiveLineHeight,
    color: effectiveTextColor,
    fontStyle: ov.italic ? 'italic' : undefined,
    textDecoration: ov.underline ? 'underline' : undefined,
    letterSpacing: ov.letterSpacingPx ? `${ov.letterSpacingPx}px` : undefined,
    paddingLeft: ov.indentMm ? `${ov.indentMm}mm` : undefined,
  };

  const renderTitleNode = (className: string, inlineStyle: React.CSSProperties) => {
    const mergedStyle = { ...inlineStyle, ...titleTransformCss };
    return canEditInline && onTitleChange ? (
      <EditableInlineTitle
        value={title}
        placeholder={preset.label}
        autoFocus={focusTarget === 'title'}
        ariaLabel="Titre de l’encadré"
        style={mergedStyle}
        className={className}
        onChange={onTitleChange}
        onFocus={onFocusEdit}
        onEscape={onEscapeEdit}
      />
    ) : (
      <span data-callout-part="title" style={mergedStyle} className={`${className} truncate`}>
        <MathRichText text={titleText} />
      </span>
    );
  };

  const renderSpecializedZones = () => {
    const hasZones = Boolean(zones && zones.length > 0);
    if (!hasZones) {
      if (canManageZones && layoutVariant !== 'standard' && layoutVariant !== 'pull-quote') {
        return renderZoneAddFooter();
      }
      return null;
    }
    const zoneList = zones!;
    const gapPx = ov.itemGapPx ?? 6;

    if (layoutVariant === 'qcm') {
      return (
        <div className="mt-1.5">
          <div className="grid grid-cols-1 gap-1" style={{ gap: `${Math.max(3, gapPx * 0.7)}px` }}>
            {zoneList.map((z, idx) => (
              <div
                key={z.id || idx}
                className="group/zone flex items-start gap-1.5 rounded-md px-2 py-1 bg-white/80 border border-slate-200/80"
              >
                <span
                  className="min-w-[1rem] px-1 h-4 rounded-sm border flex items-center justify-center text-[8pt] font-bold shrink-0 mt-0.5"
                  style={{ borderColor: accent, color: accent }}
                >
                  {renderZoneLabelNode(z, idx, String.fromCharCode(65 + idx), 'text-center leading-none')}
                </span>
                <div className="flex-1 min-w-0">
                  {renderZoneContentNode(
                    z,
                    idx,
                    'Saisir le texte…',
                    'w-full block leading-snug',
                    { fontSize: `${Math.max(7.5, effectiveFontSize * 0.92)}pt`, color: effectiveTextColor }
                  )}
                </div>
                {renderZoneRemoveBtn(idx, z.label)}
              </div>
            ))}
          </div>
          {renderZoneAddFooter()}
        </div>
      );
    }

    if (layoutVariant === 'checklist') {
      return (
        <div className="mt-1.5">
          <div className="space-y-1">
            {zoneList.map((z, idx) => {
              const cleanLbl = (z.label || '').replace(/\s*:+\s*$/, '').trim();
              return (
                <div key={z.id || idx} className="group/zone flex items-start gap-1.5">
                  <span
                    className="w-3.5 h-3.5 rounded border shrink-0 mt-0.5 flex items-center justify-center text-[7pt]"
                    style={{ borderColor: accent, color: accent }}
                  >
                    ✓
                  </span>
                  <div className="min-w-0 flex-1">
                    {(cleanLbl || (canEditZonesInline && showZoneControls)) && (
                      <>
                        {renderZoneLabelNode(
                          z,
                          idx,
                          `Critère ${idx + 1}`,
                          'inline font-semibold leading-snug',
                          { color: accent, fontSize: `${Math.max(7.5, effectiveFontSize * 0.92)}pt` },
                          (raw) => raw.replace(/\s*:+\s*$/, '').trim()
                        )}
                        {cleanLbl && (
                          <span className="font-bold mr-1.5 leading-snug" style={{ color: accent, fontSize: `${Math.max(7.5, effectiveFontSize * 0.92)}pt` }}>
                            {' :'}
                          </span>
                        )}
                      </>
                    )}
                    {renderZoneContentNode(
                      z,
                      idx,
                      'Élément à vérifier…',
                      'inline leading-snug',
                      { fontSize: `${Math.max(7.5, effectiveFontSize * 0.92)}pt`, color: effectiveTextColor },
                      true
                    )}
                  </div>
                  {renderZoneRemoveBtn(idx, cleanLbl || undefined)}
                </div>
              );
            })}
          </div>
          {renderZoneAddFooter()}
        </div>
      );
    }

    if (layoutVariant === 'timeline') {
      return (
        <div className="mt-1.5">
          <div className="pl-3 border-l-2 space-y-1.5" style={{ borderColor: `${accent}66` }}>
            {zoneList.map((z, idx) => (
              <div key={z.id || idx} className="group/zone relative flex items-start gap-1">
                <span
                  className="w-2 h-2 rounded-full absolute -left-[17px] top-1"
                  style={{ backgroundColor: accent }}
                />
                <div className="flex-1 min-w-0">
                  <div className="font-bold leading-tight">
                    {renderZoneLabelNode(
                      z,
                      idx,
                      `Étape ${idx + 1}`,
                      'w-full block',
                      { color: accent, fontSize: `${Math.max(7.5, effectiveFontSize * 0.9)}pt` }
                    )}
                  </div>
                  <div>
                    {renderZoneContentNode(
                      z,
                      idx,
                      'Description de l’étape…',
                      'w-full block',
                      { fontSize: `${Math.max(7.2, effectiveFontSize * 0.88)}pt`, color: effectiveTextColor }
                    )}
                  </div>
                </div>
                {renderZoneRemoveBtn(idx, z.label)}
              </div>
            ))}
          </div>
          {renderZoneAddFooter()}
        </div>
      );
    }

    if (layoutVariant === 'family-tree') {
      return (
        <div className="mt-1.5">
          <div className="flex flex-col items-center gap-1.5">
            {zoneList.map((z, idx) => (
              <React.Fragment key={z.id || idx}>
                {idx > 0 && <div className="w-0.5 h-2" style={{ backgroundColor: `${accent}88` }} />}
                <div
                  className="group/zone w-full rounded-md px-2 py-1 text-center bg-white/85 border relative flex items-center gap-1"
                  style={{ borderColor: `${accent}55` }}
                >
                  <div className="flex-1 min-w-0">
                    {(z.label || canEditZonesInline) && (
                      <div className="text-[7pt] font-bold uppercase tracking-wider">
                        {renderZoneLabelNode(z, idx, `Niveau ${idx + 1}`, 'text-center', { color: accent })}
                      </div>
                    )}
                    <div className="font-medium">
                      {renderZoneContentNode(
                        z,
                        idx,
                        'Intitulé du nœud…',
                        'w-full block text-center',
                        { fontSize: `${Math.max(7.5, effectiveFontSize * 0.9)}pt`, color: effectiveTextColor }
                      )}
                    </div>
                  </div>
                  {renderZoneRemoveBtn(idx, z.label)}
                </div>
              </React.Fragment>
            ))}
          </div>
          {renderZoneAddFooter()}
        </div>
      );
    }

    if (layoutVariant === 'dialogue') {
      return (
        <div className="mt-1.5">
          <div className="space-y-1.5">
            {zoneList.map((z, idx) => {
              const isSecond = idx % 2 === 1;
              return (
                <div
                  key={z.id || idx}
                  className={`group/zone rounded-lg px-2 py-1 flex items-start gap-1 ${isSecond ? 'ml-4 bg-white/90' : 'mr-4 bg-white/70'}`}
                  style={{ borderLeft: `2.5px solid ${isSecond ? secondary : accent}` }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-[7.5pt]">
                      {renderZoneLabelNode(
                        z,
                        idx,
                        `Interlocuteur ${idx + 1}`,
                        'w-full block',
                        { color: isSecond ? secondary : accent }
                      )}
                    </div>
                    <div>
                      {renderZoneContentNode(
                        z,
                        idx,
                        'Réplique…',
                        'w-full block',
                        { fontSize: `${Math.max(7.5, effectiveFontSize * 0.92)}pt`, color: effectiveTextColor },
                        true
                      )}
                    </div>
                  </div>
                  {renderZoneRemoveBtn(idx, z.label)}
                </div>
              );
            })}
          </div>
          {renderZoneAddFooter()}
        </div>
      );
    }

    if (layoutVariant === 'recipe') {
      const metaEntries = zoneList.map((z, idx) => ({ z, idx })).filter((it) => it.z.role === 'meta');
      const otherEntries = zoneList.map((z, idx) => ({ z, idx })).filter((it) => it.z.role !== 'meta');
      return (
        <div className="mt-1.5 space-y-1.5">
          {metaEntries.map(({ z, idx }) => (
            <div
              key={z.id || idx}
              className="group/zone rounded px-2 py-0.5 text-[7.5pt] font-semibold flex items-center justify-between gap-2"
              style={{ backgroundColor: `${accent}18`, color: accent }}
            >
              {renderZoneLabelNode(z, idx, 'Info', 'shrink-0')}
              <div className="flex items-center gap-1 min-w-0">
                {renderZoneContentNode(z, idx, 'Valeur…', 'text-right')}
                {renderZoneRemoveBtn(idx, z.label)}
              </div>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-1.5">
            {otherEntries.map(({ z, idx }) => (
              <div key={z.id || idx} className="group/zone rounded p-1.5 bg-white/80 border border-slate-200/70">
                <div className="flex items-start justify-between gap-1 mb-0.5">
                  {(z.label || canEditZonesInline) && (
                    <div className="font-bold text-[7.5pt] flex-1 min-w-0">
                      {renderZoneLabelNode(z, idx, `Bloc ${idx + 1}`, 'w-full block', { color: accent })}
                    </div>
                  )}
                  {renderZoneRemoveBtn(idx, z.label)}
                </div>
                <div className="whitespace-pre-wrap">
                  {renderZoneContentNode(
                    z,
                    idx,
                    'Contenu…',
                    'w-full block',
                    { fontSize: `${Math.max(7.2, effectiveFontSize * 0.88)}pt`, color: effectiveTextColor },
                    true
                  )}
                </div>
              </div>
            ))}
          </div>
          {renderZoneAddFooter()}
        </div>
      );
    }

    if (layoutVariant === 'equation-box') {
      return (
        <div className="mt-1.5">
          <div className="space-y-1">
            {zoneList.map((z, idx) => {
              const cleanLbl = (z.label || '').replace(/^\s*(?:\d+[.)\-:]|[IVXLC]+\.)\s*/i, '').replace(/\s*:+\s*$/, '').trim();
              return (
                <div
                  key={z.id || idx}
                  className={`group/zone rounded px-2 py-1 flex items-center justify-between gap-1 ${
                    z.role === 'formula' ? 'bg-white/95 text-center font-serif font-semibold tracking-wide' : 'bg-white/60'
                  }`}
                  style={z.role === 'formula' ? { borderLeft: `2px solid ${accent}`, borderRight: `2px solid ${accent}` } : undefined}
                >
                  <div className="flex-1 min-w-0">
                    {(cleanLbl || (canEditZonesInline && showZoneControls)) && (
                      <>
                        {renderZoneLabelNode(
                          z,
                          idx,
                          'Formule',
                          'inline text-[7pt] font-bold uppercase',
                          { color: accent },
                          (raw) => raw.replace(/^\s*(?:\d+[.)\-:]|[IVXLC]+\.)\s*/i, '').replace(/\s*:+\s*$/, '').trim()
                        )}
                        {cleanLbl && (
                          <span className="text-[7pt] font-bold uppercase mr-1.5" style={{ color: accent }}>
                            {' :'}
                          </span>
                        )}
                      </>
                    )}
                    {renderZoneContentNode(
                      z,
                      idx,
                      'Formule ou remarque…',
                      'inline',
                      {
                        fontSize: `${z.role === 'formula' ? effectiveFontSize * 1.06 : Math.max(7.2, effectiveFontSize * 0.88)}pt`,
                        color: effectiveTextColor,
                      }
                    )}
                  </div>
                  {renderZoneRemoveBtn(idx, cleanLbl || undefined)}
                </div>
              );
            })}
          </div>
          {renderZoneAddFooter()}
        </div>
      );
    }

    if (layoutVariant === 'gallery') {
      return (
        <div className="mt-1.5">
          <div className="grid grid-cols-3 gap-1.5">
            {zoneList.map((z, idx) => (
              <div key={z.id || idx} className="group/zone rounded bg-white/85 border border-slate-200/80 p-1 flex flex-col gap-0.5 relative">
                <div className="flex items-center justify-between gap-1">
                  <div
                    className="h-8 flex-1 rounded-sm flex items-center justify-center text-[7pt] font-semibold overflow-hidden"
                    style={{ backgroundColor: `${accent}1A`, color: accent }}
                  >
                    {z.imageSrc ? (
                      <img src={z.imageSrc} alt={z.label || 'Illustration'} className="w-full h-full object-cover" />
                    ) : (
                      renderZoneLabelNode(z, idx, `Fig. ${idx + 1}`, 'px-1 text-center truncate')
                    )}
                  </div>
                  {renderZoneRemoveBtn(idx, z.label)}
                </div>
                <div className="text-[7pt] leading-tight">
                  {renderZoneContentNode(
                    z,
                    idx,
                    'Légende…',
                    'w-full block',
                    { color: effectiveTextColor },
                    true
                  )}
                </div>
              </div>
            ))}
          </div>
          {renderZoneAddFooter()}
        </div>
      );
    }

    if (layoutVariant === 'comparison' || layoutVariant === 'two-columns' || layoutVariant === 'asymmetric' || layoutVariant === 'magazine' || columnsCount >= 2) {
      const gridClass =
        layoutVariant === 'asymmetric'
          ? 'grid-cols-[1.2fr_1.8fr]'
          : columnsCount === 3
          ? 'grid-cols-3'
          : 'grid-cols-2';
      return (
        <div className="mt-1.5">
          <div className={`grid ${gridClass} gap-1.5`}>
            {zoneList.map((z, idx) => (
              <div
                key={z.id || idx}
                className="group/zone rounded-md p-1.5 bg-white/75 border border-slate-200/70"
                style={layoutVariant === 'comparison' ? { borderTop: `2px solid ${idx % 2 === 0 ? accent : secondary}` } : undefined}
              >
                <div className="flex items-start justify-between gap-1 mb-0.5">
                  {(z.label || canEditZonesInline) && (
                    <div className="font-bold text-[7.5pt] flex-1 min-w-0">
                      {renderZoneLabelNode(
                        z,
                        idx,
                        `Bloc ${String.fromCharCode(65 + idx)}`,
                        'w-full block',
                        { color: idx % 2 === 0 ? accent : secondary }
                      )}
                    </div>
                  )}
                  {renderZoneRemoveBtn(idx, z.label)}
                </div>
                <div className="whitespace-pre-wrap leading-snug">
                  {renderZoneContentNode(
                    z,
                    idx,
                    'Contenu du bloc…',
                    'w-full block',
                    { fontSize: `${Math.max(7.2, effectiveFontSize * 0.88)}pt`, color: effectiveTextColor },
                    true
                  )}
                </div>
              </div>
            ))}
          </div>
          {renderZoneAddFooter()}
        </div>
      );
    }

    // numbered-steps & fallback
    const stepFontSize = `${Math.max(7.5, effectiveFontSize * 0.92)}pt`;
    return (
      <div className={shouldRenderCalloutPrimaryBody(layoutVariant, zones) ? 'mt-1.5' : ''}>
        <div className="space-y-1.5">
          {zoneList.map((z, idx) => {
            const cleanLbl = (z.label || '')
              .replace(/^\s*(?:\d+[.)\-:]|[IVXLC]+\.)\s*/i, '')
              .replace(/\s*:+\s*$/, '')
              .trim();
            return (
              <div key={z.id || idx} className="group/zone flex items-start gap-2">
                <span
                  className="w-4 h-4 rounded-full text-white text-[7pt] font-bold flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: accent }}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1 leading-snug" style={{ fontSize: stepFontSize }}>
                  {(cleanLbl || (canEditZonesInline && showZoneControls)) && (
                    <>
                      {renderZoneLabelNode(
                        z,
                        idx,
                        `Point ${idx + 1}`,
                        'inline font-bold leading-snug',
                        { color: accent, fontSize: stepFontSize },
                        (raw) => raw.replace(/^\s*(?:\d+[.)\-:]|[IVXLC]+\.)\s*/i, '').replace(/\s*:+\s*$/, '').trim()
                      )}
                      {cleanLbl && (
                        <span className="font-bold mr-1.5 leading-snug" style={{ color: accent, fontSize: stepFontSize }}>
                          {' :'}
                        </span>
                      )}
                    </>
                  )}
                  {renderZoneContentNode(
                    z,
                    idx,
                    'Préciser ce point…',
                    'inline leading-snug',
                    { fontSize: stepFontSize, color: effectiveTextColor },
                    true,
                    (raw) => raw.replace(/^\s*\d+[.)\-]\s*/, '')
                  )}
                </div>
                {renderZoneRemoveBtn(idx, cleanLbl || undefined)}
              </div>
            );
          })}
        </div>
        {renderZoneAddFooter()}
      </div>
    );
  };

  const renderBodyNode = (className: string) => {
    const showBodyPrimary = shouldRenderCalloutPrimaryBody(layoutVariant, zones);
    return (
      <div className={`${className} flex-1 min-h-0 flex flex-col ${canEditInline ? 'overflow-y-auto' : 'overflow-hidden'}`}>
        {showBodyPrimary &&
          (canEditInline && onRunsChange ? (
            <EditableRichRuns
              runs={runs}
              zoom={zoom}
              autoFocus={focusTarget === 'body'}
              ariaLabel="Contenu de l’encadré"
              placeholder="Écrire librement…"
              style={bodyTypoCss}
              className={zones && zones.length > 0 ? 'shrink-0' : 'overflow-y-auto flex-1'}
              onChangeRuns={onRunsChange}
              onFocus={onFocusEdit}
              onEscape={onEscapeEdit}
            />
          ) : (
            <div
              data-callout-part="body"
              style={bodyTypoCss}
              className={`whitespace-pre-wrap overflow-hidden ${zones && zones.length > 0 ? 'shrink-0' : 'flex-1'} ${
                layoutVariant === 'pull-quote' ? 'italic font-serif text-center px-2 py-1' : ''
              }`}
            >
              {hasBodyText ? (
                renderRunsInline(runs, zoom)
              ) : showEmptyHint ? (
                <span className="no-print text-slate-400 italic opacity-75">Écrire librement…</span>
              ) : null}
            </div>
          ))}
        {renderSpecializedZones()}
        {(referenceText || footerNote) && (
          <div
            className="mt-1.5 pt-1 border-t border-slate-200/70 text-[7.5pt] italic flex items-center justify-between gap-2 shrink-0"
            style={{ color: ov.secondaryColor || '#64748B' }}
          >
            <span className="truncate">{referenceText || ''}</span>
            {footerNote && <span className="truncate">{footerNote}</span>}
          </div>
        )}
      </div>
    );
  };

  const renderMetaChips = () => (
    <>
      {ov.numberLabel && (
        <span
          className="px-1.5 py-0.5 rounded text-[7.5pt] font-bold shrink-0 bg-white/25"
          style={{ color: stylePreset === 'header-bar' ? '#FFFFFF' : accent }}
        >
          {ov.numberLabel}
        </span>
      )}
      {IconComp && (
        <IconComp
          className={`${stylePreset === 'header-bar' ? 'w-4 h-4' : 'w-3.5 h-3.5'} shrink-0`}
          style={{ color: ov.iconColor || (stylePreset === 'header-bar' ? '#FFFFFF' : accent) }}
        />
      )}
    </>
  );

  const editStopProps = editable
    ? {
        onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
          if (e.button === 0) e.stopPropagation();
        },
        onClick: (e: React.MouseEvent<HTMLDivElement>) => {
          const target = e.target as HTMLElement | null;
          if (!target || target.closest('button, [contenteditable="true"], [data-zone-field]')) return;
          const sel = typeof window !== 'undefined' ? window.getSelection() : null;
          if (sel && !sel.isCollapsed) return;
          const zoneRow = target.closest('.group\\/zone');
          const rowField =
            zoneRow?.querySelector<HTMLElement>('[data-zone-field="content"][contenteditable="true"]') ??
            zoneRow?.querySelector<HTMLElement>('[contenteditable="true"]');
          if (rowField) {
            rowField.focus({ preventScroll: true });
            setCaretCharOffset(rowField, (rowField.textContent ?? '').length);
          }
        },
      }
    : {};

  if (stylePreset === 'header-bar') {
    return (
      <div
        {...editStopProps}
        onBlur={editable ? onBlurEdit : undefined}
        style={containerStyle}
        className="h-full w-full box-border text-slate-800 overflow-hidden flex flex-col"
      >
        <div
          data-callout-part="title"
          style={{ backgroundColor: accent }}
          className="px-2.5 py-1.5 flex items-center gap-2 shrink-0"
        >
          {renderMetaChips()}
          {renderTitleNode('font-bold leading-tight text-white flex-1 min-w-0', {
            fontSize: `${Math.max(8.5, effectiveFontSize * 1.05)}pt`,
            fontFamily: effectiveTitleFont,
          })}
          {ov.badgeText && (
            <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[7pt] font-bold shrink-0">
              {ov.badgeText}
            </span>
          )}
        </div>
        {renderBodyNode('px-2.5 py-2')}
      </div>
    );
  }

  if (stylePreset === 'split-pill') {
    return (
      <div
        {...editStopProps}
        onBlur={editable ? onBlurEdit : undefined}
        style={containerStyle}
        className="h-full w-full box-border text-slate-800 overflow-hidden flex flex-col"
      >
        <div
          style={{ backgroundColor: `${accent}18` }}
          className="px-2.5 py-1.5 flex items-center gap-2 shrink-0"
        >
          <div
            data-callout-part="title"
            style={{ backgroundColor: accent }}
            className="px-2.5 py-0.5 rounded-full text-white max-w-full min-w-0 inline-flex items-center gap-1.5"
          >
            {IconComp && <IconComp className="w-3 h-3 shrink-0 text-white" />}
            {renderTitleNode('font-bold leading-tight text-white min-w-0', {
              fontSize: `${Math.max(8, effectiveFontSize * 0.98)}pt`,
              fontFamily: effectiveTitleFont,
            })}
          </div>
        </div>
        {renderBodyNode('px-2.5 py-2')}
      </div>
    );
  }

  if (stylePreset === 'minimal-shadow') {
    return (
      <div
        {...editStopProps}
        onBlur={editable ? onBlurEdit : undefined}
        style={containerStyle}
        className="p-3 h-full w-full box-border text-slate-800 overflow-hidden flex flex-col"
      >
        <div data-callout-part="title" className="flex items-center gap-2 mb-1 shrink-0">
          {IconComp ? (
            <IconComp className="w-3.5 h-3.5 shrink-0" style={{ color: ov.iconColor || accent }} />
          ) : (
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accent }} />
          )}
          {renderTitleNode('font-bold leading-tight text-slate-900 flex-1 min-w-0', {
            fontSize: `${Math.max(8.5, effectiveFontSize * 1.1)}pt`,
            fontFamily: effectiveTitleFont,
          })}
        </div>
        {renderBodyNode('')}
      </div>
    );
  }

  if (stylePreset === 'bookmark-tab') {
    return (
      <div
        {...editStopProps}
        onBlur={editable ? onBlurEdit : undefined}
        style={containerStyle}
        className="h-full w-full box-border text-slate-800 overflow-hidden flex flex-col"
      >
        <div
          style={{ borderBottom: `1px solid ${accent}2E` }}
          className="flex items-center pr-2.5 pb-1 mb-1 shrink-0"
        >
          <div
            data-callout-part="title"
            style={{ backgroundColor: accent }}
            className="text-white px-2.5 py-0.5 rounded-br-lg max-w-full min-w-0 inline-flex items-center gap-1.5"
          >
            {IconComp && <IconComp className="w-3 h-3 shrink-0 text-white" />}
            {renderTitleNode('font-bold leading-tight text-white tracking-wide min-w-0', {
              fontSize: `${Math.max(8, effectiveFontSize * 0.96)}pt`,
              fontFamily: effectiveTitleFont,
            })}
          </div>
        </div>
        {renderBodyNode('px-2.5 pb-2')}
      </div>
    );
  }

  if (stylePreset === 'accent-left') {
    return (
      <div
        {...editStopProps}
        onBlur={editable ? onBlurEdit : undefined}
        style={containerStyle}
        className="p-2.5 h-full w-full box-border text-slate-800 overflow-hidden flex gap-2.5"
      >
        <div style={{ backgroundColor: accent }} className="w-1 rounded-full shrink-0 self-stretch" />
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <div className="flex items-center gap-1.5 mb-1 shrink-0">
            {renderMetaChips()}
            {renderTitleNode('font-bold leading-tight flex-1 min-w-0', {
              color: accent,
              fontSize: `${Math.max(8.5, effectiveFontSize * 1.08)}pt`,
              fontFamily: effectiveTitleFont,
            })}
          </div>
          {renderBodyNode('')}
        </div>
      </div>
    );
  }

  if (stylePreset === 'classic') {
    return (
      <div
        {...editStopProps}
        onBlur={editable ? onBlurEdit : undefined}
        style={containerStyle}
        className="h-full w-full box-border text-slate-800 overflow-hidden flex flex-col"
      >
        <div style={{ backgroundColor: accent }} className="h-[3px] w-full shrink-0" />
        <div className="p-2.5 flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex items-center gap-1.5 mb-1 shrink-0">
            {renderMetaChips()}
            {renderTitleNode('font-bold leading-tight flex-1 min-w-0', {
              color: accent,
              fontSize: `${Math.max(8.5, effectiveFontSize * 1.08)}pt`,
              fontFamily: effectiveTitleFont,
            })}
          </div>
          {renderBodyNode('')}
        </div>
      </div>
    );
  }

  return (
    <div
      {...editStopProps}
      onBlur={editable ? onBlurEdit : undefined}
      style={containerStyle}
      className="p-2.5 h-full w-full box-border text-slate-800 overflow-hidden flex flex-col"
    >
      <div
        style={
          stylePreset === 'double-frame'
            ? {
                borderTop: borderless && !ov.borderVariant ? `3px double ${accent}` : undefined,
                borderBottom: `1px solid ${accent}44`,
                paddingTop: borderless ? '4px' : undefined,
                paddingBottom: '4px',
                marginBottom: '5px',
              }
            : stylePreset === 'dotted-sheet'
            ? { borderBottom: `1px dashed ${accent}66`, paddingBottom: '4px', marginBottom: '5px' }
            : undefined
        }
        className="flex items-center justify-between gap-2 mb-1 shrink-0"
      >
        {stylePreset === 'badge' ? (
          <div
            data-callout-part="title"
            style={{ backgroundColor: accent }}
            className="text-white px-2.5 py-0.5 rounded-full max-w-full min-w-0 inline-flex items-center gap-1.5"
          >
            {IconComp && <IconComp className="w-3 h-3 shrink-0 text-white" />}
            {renderTitleNode('font-bold leading-tight text-white tracking-wide min-w-0', {
              fontSize: `${Math.max(8, effectiveFontSize * 0.96)}pt`,
              fontFamily: effectiveTitleFont,
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {stylePreset === 'filled' && (
              <span
                style={{ backgroundColor: accent }}
                className="w-1.5 h-4 rounded-full shrink-0 select-none"
              />
            )}
            {renderMetaChips()}
            {renderTitleNode('font-bold leading-tight flex-1 min-w-0', {
              color: accent,
              fontSize: `${Math.max(8.5, effectiveFontSize * 1.08)}pt`,
              fontFamily: effectiveTitleFont,
            })}
          </div>
        )}
      </div>
      {renderBodyNode('')}
      {stylePreset === 'double-frame' && borderless && !ov.borderVariant && (
        <div style={{ borderBottom: `3px double ${accent}` }} className="mt-1.5 shrink-0" />
      )}
    </div>
  );
};

export const CustomCompositionRenderer: React.FC<{
  data: CustomComponentInstanceData;
  zoom?: number;
  editable?: boolean;
  onUpdateData?: (nextData: CustomComponentInstanceData) => void;
  onEscapeEdit?: () => void;
}> = ({ data, zoom = 1, editable = false, onUpdateData, onEscapeEdit }) => {
  const sorted = useMemo(
    () => [...data.elements].filter((e) => e.visible !== false).sort((a, b) => a.zIndex - b.zIndex),
    [data.elements]
  );

  const updateItemValue = (item: WorkshopElementItem, nextVal: string) => {
    if (!onUpdateData) return;
    if (item.fieldConfig?.key) {
      onUpdateData({
        ...data,
        fieldValues: {
          ...(data.fieldValues ?? {}),
          [item.fieldConfig.key]: nextVal,
        },
      });
    } else {
      onUpdateData({
        ...data,
        elements: data.elements.map((elItem) => (elItem.id === item.id ? { ...elItem, text: nextVal } : elItem)),
      });
    }
  };

  const renderItem = (item: WorkshopElementItem) => {
    const fieldVal =
      item.fieldConfig?.key && data.fieldValues?.[item.fieldConfig.key] !== undefined
        ? data.fieldValues[item.fieldConfig.key]
        : item.text ?? '';
    const fontSize = (item.fontSizePt ?? 10) * zoom;
    const canEditItem = Boolean(editable && onUpdateData);

    if (item.kind === 'line') {
      return (
        <div
          className="w-full h-0.5 my-auto"
          style={{
            backgroundColor: item.bgColor || item.borderColor || data.accentColor,
            opacity: item.opacity ?? 1,
          }}
        />
      );
    }
    if (item.kind === 'icon') {
      const IconC = getLucideIconComponent(item.iconName || 'Sparkles');
      return (
        <div className="w-full h-full flex items-center justify-center">
          <IconC className="w-full h-full max-w-[26px] max-h-[26px]" style={{ color: item.color || data.accentColor }} />
        </div>
      );
    }
    if (item.kind === 'shape' || item.kind === 'color-zone') {
      return (
        <ShapeSvgRenderer
          kind={item.shapeKind || 'rounded-rect'}
          fill={item.bgColor || `${data.accentColor}22`}
          fillOpacity={item.opacity ?? 1}
          stroke={item.borderColor || data.accentColor}
          strokeWidthPt={item.borderWidthPx ?? 1}
        />
      );
    }
    if (item.kind === 'image' || item.kind === 'illustration') {
      return (
        <div
          className="w-full h-full rounded overflow-hidden flex items-center justify-center border border-slate-200 bg-slate-50"
          style={{ borderRadius: item.borderRadiusPx ? `${item.borderRadiusPx}px` : undefined }}
        >
          {fieldVal && (fieldVal.startsWith('data:') || fieldVal.startsWith('http') || fieldVal.startsWith('/')) ? (
            <img src={fieldVal} alt={item.name} className="w-full h-full object-cover" />
          ) : (
            <span className="text-[8pt] text-slate-400 px-1 text-center">{item.name}</span>
          )}
        </div>
      );
    }
    if (item.kind === 'badge' || item.kind === 'tag' || item.kind === 'numbering') {
      return (
        <div
          className="w-full h-full flex items-center justify-center px-2 rounded-full font-bold truncate"
          style={{
            backgroundColor: item.bgColor || data.accentColor,
            color: item.color || '#FFFFFF',
            fontSize: `${Math.max(7, fontSize)}pt`,
          }}
        >
          {canEditItem ? (
            <EditableZoneText
              value={fieldVal || item.name}
              placeholder={item.name}
              zoneId={item.id}
              field="label"
              ariaLabel={item.name}
              className="text-center"
              onChange={(val) => updateItemValue(item, val)}
              onEscape={onEscapeEdit}
            />
          ) : (
            <MathRichText text={fieldVal || item.name} />
          )}
        </div>
      );
    }
    const textStyle: React.CSSProperties = {
      color: item.color || '#1E293B',
      backgroundColor: item.bgColor || 'transparent',
      fontSize: `${Math.max(7, fontSize)}pt`,
      fontFamily: item.fontFamily,
      fontWeight: item.bold || item.kind === 'title' ? 700 : undefined,
      fontStyle: item.italic ? 'italic' : undefined,
      textDecoration: item.underline ? 'underline' : undefined,
      textAlign: item.align || 'left',
      border: item.borderWidthPx ? `${item.borderWidthPx}px ${item.borderStyle || 'solid'} ${item.borderColor || data.borderColor}` : undefined,
      borderRadius: item.borderRadiusPx ? `${item.borderRadiusPx}px` : undefined,
      padding: item.bgColor && item.bgColor !== 'transparent' ? '2px 5px' : undefined,
    };
    return (
      <div className="w-full h-full overflow-hidden whitespace-pre-wrap" style={textStyle}>
        {canEditItem ? (
          <EditableZoneText
            value={fieldVal}
            placeholder={item.fieldConfig?.placeholder || item.name}
            zoneId={item.id}
            field="content"
            multiline
            ariaLabel={item.fieldConfig?.label || item.name}
            className="w-full h-full block"
            onChange={(val) => updateItemValue(item, val)}
            onEscape={onEscapeEdit}
          />
        ) : (
          <MathRichText text={fieldVal || item.fieldConfig?.placeholder || item.name} />
        )}
      </div>
    );
  };

  return (
    <div
      onPointerDown={editable ? (e) => { if (e.button === 0) e.stopPropagation(); } : undefined}
      className="relative w-full h-full overflow-hidden box-border"
      style={{
        backgroundColor: data.bgColor || '#FFFFFF',
        border: data.borderWidthPx > 0 ? `${data.borderWidthPx}px solid ${data.borderColor}` : 'none',
        borderRadius: `${data.borderRadiusPx ?? 8}px`,
      }}
    >
      {sorted.map((item) => (
        <div
          key={item.id}
          style={{
            position: 'absolute',
            left: `${item.xPct}%`,
            top: `${item.yPct}%`,
            width: `${item.wPct}%`,
            height: `${item.hPct}%`,
            transform: item.rotationDeg ? `rotate(${item.rotationDeg}deg)` : undefined,
            opacity: item.opacity ?? 1,
            zIndex: item.zIndex,
          }}
          className="flex items-stretch"
        >
          {renderItem(item)}
        </div>
      ))}
    </div>
  );
};

export const EquationRenderer: React.FC<{
  latex: string;
  numberLabel?: string;
  color?: string;
  fontSizePt?: number;
  bgColor?: string;
  borderCss?: string;
  borderColor?: string;
  borderRadiusPx?: number;
  frameStyle?: import('../../core/model/types').EquationFrameStyle;
  align?: 'left' | 'center' | 'right';
}> = ({
  latex,
  numberLabel,
  color = '#0F172A',
  fontSizePt = 11,
  bgColor,
  borderCss,
  borderColor,
  borderRadiusPx,
  frameStyle = 'none',
  align = 'center',
}) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex || 'x = 0', {
        displayMode: true,
        throwOnError: false,
      });
    } catch {
      return null;
    }
  }, [latex]);

  const effectiveFrame = frameStyle ?? 'none';
  const resolvedBg = (() => {
    if (bgColor && bgColor !== 'transparent') return bgColor;
    if (effectiveFrame === 'subtle') return 'rgba(248, 250, 252, 0.78)';
    if (effectiveFrame === 'tinted') return 'rgba(239, 246, 255, 0.76)';
    if (effectiveFrame === 'accent-left') return 'rgba(248, 250, 252, 0.65)';
    return 'transparent';
  })();

  const resolvedBorderColor = borderColor || (effectiveFrame === 'tinted' ? '#BFDBFE' : effectiveFrame === 'accent-left' ? '#2563EB' : effectiveFrame === 'double' ? '#94A3B8' : '#CBD5E1');

  const resolvedBorders: React.CSSProperties = (() => {
    if (borderCss && borderCss !== 'none') {
      return { border: borderCss };
    }
    if (effectiveFrame === 'none') {
      return { border: 'none' };
    }
    if (effectiveFrame === 'subtle' || effectiveFrame === 'bordered' || effectiveFrame === 'tinted') {
      return { border: `1px solid ${resolvedBorderColor}` };
    }
    if (effectiveFrame === 'accent-left') {
      return { border: 'none', borderLeft: `3px solid ${resolvedBorderColor}` };
    }
    if (effectiveFrame === 'double') {
      return { border: `3px double ${resolvedBorderColor}` };
    }
    return { border: 'none' };
  })();

  const textAlignClass = align === 'left' ? 'text-left' : align === 'right' ? 'text-right' : 'text-center';

  return (
    <div
      data-eq-frame={effectiveFrame}
      style={{
        color,
        fontSize: `${fontSizePt}pt`,
        backgroundColor: resolvedBg,
        ...resolvedBorders,
        borderRadius:
          effectiveFrame === 'accent-left'
            ? '0 6px 6px 0'
            : borderRadiusPx !== undefined
              ? `${borderRadiusPx}px`
              : effectiveFrame === 'none'
                ? '4px'
                : '6px',
        padding: effectiveFrame === 'none' && (!bgColor || bgColor === 'transparent') ? '3px 2px' : '6px 12px',
        transition: 'background-color 180ms ease, border-color 180ms ease, color 180ms ease',
      }}
      className="w-full min-h-full flex items-center justify-between box-border max-w-full overflow-visible"
    >
      <div className={`flex-1 min-w-0 ${textAlignClass} [&_.katex-display]:!my-0 [&_.katex-display]:max-w-full [&_.katex-display>.katex]:whitespace-normal [&_.katex-display>.katex]:leading-[1.75]`}>
        {html ? (
          <div dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <code className="font-mono text-sm break-words">{latex}</code>
        )}
      </div>
      {numberLabel && <span className="text-xs text-slate-500 ml-2 shrink-0">({numberLabel})</span>}
    </div>
  );
};

const EditableTableCell: React.FC<{
  value: string;
  onChange: (value: string) => void;
}> = ({ value, onChange }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const suppressSyncRef = useRef(false);
  const pendingCaretRef = useRef<number | null>(null);
  const [mathEditTarget, setMathEditTarget] = useState<InlineMathEditTarget | null>(null);
  const expectedMathHtml = useMemo(() => plainTextToEditableMathHtml(value), [value]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const isFocused = document.activeElement === el;
    const currentPlain = domToMathPlainText(el, false);
    if (suppressSyncRef.current && isFocused && pendingCaretRef.current === null && currentPlain === value) {
      suppressSyncRef.current = false;
      return;
    }
    suppressSyncRef.current = false;
    if (expectedMathHtml !== null) {
      if (el.innerHTML !== expectedMathHtml) {
        const saved = pendingCaretRef.current ?? (isFocused ? getCaretCharOffset(el) : null);
        el.innerHTML = expectedMathHtml;
        if (isFocused && saved !== null) {
          setCaretCharOffset(el, saved);
        }
        pendingCaretRef.current = null;
      } else if (isFocused && pendingCaretRef.current !== null) {
        setCaretCharOffset(el, pendingCaretRef.current);
        pendingCaretRef.current = null;
      }
    } else if (el.querySelector('[data-bs-math]') || (el.textContent ?? '') !== value) {
      const saved = pendingCaretRef.current ?? (isFocused ? getCaretCharOffset(el) : null);
      el.textContent = value;
      if (isFocused && saved !== null) {
        setCaretCharOffset(el, saved);
      }
      pendingCaretRef.current = null;
    } else if (isFocused && pendingCaretRef.current !== null) {
      setCaretCharOffset(el, pendingCaretRef.current);
      pendingCaretRef.current = null;
    }
  }, [value, expectedMathHtml]);

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const cleanPaste = extractPlainClipboardText(e.clipboardData, false).replace(/[\r\n]+/g, ' ');
    if (!cleanPaste) return;
    e.preventDefault();
    e.stopPropagation();
    const current = domToMathPlainText(el, false) || value;
    const selRange = getSelectionCharRange(el) ?? { start: current.length, end: current.length };
    const nextVal = current.slice(0, selRange.start) + cleanPaste + current.slice(selRange.end);
    pendingCaretRef.current = selRange.start + cleanPaste.length;
    suppressSyncRef.current = false;
    onChange(nextVal);
  };

  return (
    <>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          const el = ref.current;
          if (!el) return;
          const atomEl = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-bs-math]');
          if (!atomEl) return;
          const atoms = Array.from(el.querySelectorAll<HTMLElement>('[data-bs-math]'));
          const atomIndex = atoms.indexOf(atomEl);
          if (atomIndex < 0) return;
          const rect = atomEl.getBoundingClientRect();
          setMathEditTarget({
            raw: atomEl.getAttribute('data-bs-math') ?? '',
            atomIndex,
            rect: { top: rect.top, left: rect.left, bottom: rect.bottom },
          });
        }}
        onBlur={(e) => {
          suppressSyncRef.current = false;
          if (expectedMathHtml !== null && e.currentTarget.innerHTML !== expectedMathHtml) {
            e.currentTarget.innerHTML = expectedMathHtml;
          }
        }}
        onPaste={handlePaste}
        onInput={(e) => {
          const clean = domToMathPlainText(e.currentTarget, false);
          if (shouldAutoConvertMathInDom(e.currentTarget, clean)) {
            pendingCaretRef.current = getCaretCharOffset(e.currentTarget);
            suppressSyncRef.current = false;
          } else {
            suppressSyncRef.current = true;
          }
          onChange(clean);
        }}
        className="w-full min-h-[1.2em] outline-none bg-transparent cursor-text"
      />
      <InlineMathPopover
        target={mathEditTarget}
        onClose={() => setMathEditTarget(null)}
        onApply={(nextRaw) => {
          if (!mathEditTarget) return;
          const nextVal = replaceNthMathAtomInText(value, mathEditTarget.atomIndex, nextRaw);
          suppressSyncRef.current = false;
          setMathEditTarget(null);
          onChange(nextVal);
        }}
      />
    </>
  );
};

export const TableRenderer: React.FC<{
  table: TableData;
  editable?: boolean;
  zoom?: number;
  onCellChange?: (rowIdx: number, colIdx: number, value: string) => void;
}> = ({ table, editable = false, zoom = 1, onCellChange }) => {
  const presetHeaderBg: Record<string, string> = {
    simple: '#F8FAFC',
    academic: '#1E3A5F',
    modern: '#2563EB',
    colorful: '#4F46E5',
    minimal: 'transparent',
    comparative: '#991B1B',
    administrative: '#334155',
    pedagogical: '#059669',
  };
  const headerBg = presetHeaderBg[table.preset] ?? '#F1F5F9';
  const darkHeader = ['academic', 'modern', 'colorful', 'comparative', 'administrative', 'pedagogical'].includes(
    table.preset
  );

  return (
    <table
      className="w-full h-full border-collapse"
      style={{
        borderColor: table.borderColor || '#CBD5E1',
        fontSize: `${9.5 * zoom}pt`,
      }}
    >
      <tbody>
        {table.rows.map((row, rIdx) => {
          const isHeader = rIdx < table.headerRows;
          return (
            <tr key={rIdx}>
              {row.map((cell, cIdx) => {
                const bg =
                  cell.bgColor ??
                  (isHeader
                    ? headerBg
                    : rIdx % 2 === 1 && table.preset !== 'minimal'
                    ? '#F8FAFC'
                    : '#FFFFFF');
                return (
                  <td
                    key={cell.id}
                    colSpan={cell.colSpan}
                    rowSpan={cell.rowSpan}
                    style={{
                      backgroundColor: bg,
                      color: isHeader && darkHeader ? '#FFFFFF' : '#1E293B',
                      border:
                        table.preset === 'minimal'
                          ? 'none'
                          : `1px solid ${table.borderColor || '#CBD5E1'}`,
                      borderBottom:
                        table.preset === 'minimal'
                          ? `1.5px solid ${isHeader ? '#0F172A' : '#E2E8F0'}`
                          : undefined,
                      padding: `${table.cellPaddingMm * zoom}mm`,
                      textAlign: cell.align ?? 'left',
                      fontWeight: isHeader || cell.bold ? 600 : 400,
                    }}
                  >
                    {editable && onCellChange ? (
                      <EditableTableCell
                        value={getPlainTextFromRuns(cell.runs)}
                        onChange={(val) => onCellChange(rIdx, cIdx, val)}
                      />
                    ) : (
                      <div className="min-h-[1.2em]">{renderRunsInline(cell.runs, zoom)}</div>
                    )}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

export const ChartSvgRenderer: React.FC<{ chart: ChartData }> = ({ chart }) => {
  const labels = chart.labels.length > 0 ? chart.labels : ['A', 'B', 'C'];
  const series = chart.series.length > 0 ? chart.series : [{ id: 's', name: 'Série', color: '#2563EB', values: [10, 20, 15] }];
  const allVals = series.flatMap((s) => s.values);
  const maxVal = Math.max(1, ...allVals);

  return (
    <div className="w-full h-full flex flex-col p-2 bg-white text-slate-800 select-none box-border">
      {chart.title && <div className="text-[10pt] font-bold text-center mb-1 truncate">{chart.title}</div>}
      <div className="flex-1 min-h-0">
        {chart.chartType === 'pie' || chart.chartType === 'donut' ? (
          <PieOrDonutChart
            labels={labels}
            values={series[0].values}
            isDonut={chart.chartType === 'donut'}
            palette={['#2563EB', '#059669', '#F59E0B', '#E11D48', '#7C3AED', '#0EA5E9']}
          />
        ) : chart.chartType === 'radar' ? (
          <RadarSvgChart labels={labels} series={series} maxVal={maxVal} />
        ) : chart.chartType === 'bar' ? (
          <HorizontalBarSvg labels={labels} series={series} maxVal={maxVal} showValues={chart.showValues} />
        ) : (
          <CartesianSvgChart chart={chart} labels={labels} series={series} maxVal={maxVal} />
        )}
      </div>
      {chart.showLegend && (
        <div className="flex flex-wrap justify-center gap-3 mt-1 text-[7.5pt] text-slate-600">
          {series.map((s) => (
            <span key={s.id} className="flex items-center gap-1">
              <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

const CartesianSvgChart: React.FC<{
  chart: ChartData;
  labels: string[];
  series: ChartData['series'];
  maxVal: number;
}> = ({ chart, labels, series, maxVal }) => {
  const W = 320;
  const H = 170;
  const padL = 32;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const n = labels.length;
  const groupW = plotW / Math.max(1, n);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full">
      {chart.showGrid &&
        [0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
              <text x={padL - 4} y={y + 3} fontSize="8" textAnchor="end" fill="#64748B">
                {Math.round(maxVal * t)}
              </text>
            </g>
          );
        })}

      <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#94A3B8" strokeWidth="1" />

      {chart.chartType === 'column' &&
        labels.map((lbl, i) => {
          const barW = Math.max(4, (groupW - 8) / series.length);
          return (
            <g key={lbl + i}>
              {series.map((s, sIdx) => {
                const v = s.values[i] ?? 0;
                const bh = (v / maxVal) * plotH;
                const x = padL + i * groupW + 4 + sIdx * barW;
                const y = padT + plotH - bh;
                return (
                  <g key={s.id}>
                    <rect x={x} y={y} width={barW - 2} height={bh} rx="2" fill={s.color} />
                    {chart.showValues && (
                      <text x={x + (barW - 2) / 2} y={y - 3} fontSize="7.5" textAnchor="middle" fill="#334155">
                        {v}
                      </text>
                    )}
                  </g>
                );
              })}
              <text x={padL + i * groupW + groupW / 2} y={H - 8} fontSize="8.5" textAnchor="middle" fill="#475569">
                {lbl}
              </text>
            </g>
          );
        })}

      {(chart.chartType === 'line' || chart.chartType === 'area') && (
        <>
          {series.map((s) => {
            const pts = labels.map((_, i) => {
              const x = padL + (i + 0.5) * groupW;
              const y = padT + plotH - ((s.values[i] ?? 0) / maxVal) * plotH;
              return { x, y, val: s.values[i] ?? 0 };
            });
            const polyStr = pts.map((p) => `${p.x},${p.y}`).join(' ');
            const areaStr = `${pts[0]?.x ?? padL},${padT + plotH} ${polyStr} ${pts[pts.length - 1]?.x ?? padL},${padT + plotH}`;
            return (
              <g key={s.id}>
                {chart.chartType === 'area' && <polygon points={areaStr} fill={s.color} fillOpacity="0.18" />}
                <polyline fill="none" stroke={s.color} strokeWidth="2.5" points={polyStr} />
                {pts.map((p, idx) => (
                  <g key={idx}>
                    <circle cx={p.x} cy={p.y} r="3.5" fill="#FFFFFF" stroke={s.color} strokeWidth="2" />
                    {chart.showValues && (
                      <text x={p.x} y={p.y - 6} fontSize="7.5" textAnchor="middle" fill="#334155">
                        {p.val}
                      </text>
                    )}
                  </g>
                ))}
              </g>
            );
          })}
          {labels.map((lbl, i) => (
            <text key={lbl + i} x={padL + (i + 0.5) * groupW} y={H - 8} fontSize="8.5" textAnchor="middle" fill="#475569">
              {lbl}
            </text>
          ))}
        </>
      )}
    </svg>
  );
};

const HorizontalBarSvg: React.FC<{
  labels: string[];
  series: ChartData['series'];
  maxVal: number;
  showValues: boolean;
}> = ({ labels, series, maxVal, showValues }) => {
  const W = 320;
  const H = 170;
  const padL = 62;
  const rowH = (H - 20) / Math.max(1, labels.length);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full">
      {labels.map((lbl, i) => {
        const val = series[0].values[i] ?? 0;
        const bw = (val / maxVal) * (W - padL - 28);
        const y = 10 + i * rowH;
        return (
          <g key={lbl + i}>
            <text x={padL - 6} y={y + rowH / 2 + 3} fontSize="8.5" textAnchor="end" fill="#475569">
              {lbl}
            </text>
            <rect x={padL} y={y + 3} width={Math.max(2, bw)} height={Math.max(6, rowH - 8)} rx="2" fill={series[0].color} />
            {showValues && (
              <text x={padL + bw + 4} y={y + rowH / 2 + 3} fontSize="8" fill="#334155">
                {val}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

const PieOrDonutChart: React.FC<{
  labels: string[];
  values: number[];
  isDonut: boolean;
  palette: string[];
}> = ({ labels, values, isDonut, palette }) => {
  const total = Math.max(1, values.reduce((a, b) => a + Math.max(0, b), 0));
  let angle = -Math.PI / 2;
  const cx = 80;
  const cy = 75;
  const r = 60;

  return (
    <svg viewBox="0 0 260 150" className="w-full h-full">
      {values.map((v, i) => {
        const sliceAngle = (Math.max(0, v) / total) * Math.PI * 2;
        const x1 = cx + Math.cos(angle) * r;
        const y1 = cy + Math.sin(angle) * r;
        angle += sliceAngle;
        const x2 = cx + Math.cos(angle) * r;
        const y2 = cy + Math.sin(angle) * r;
        const largeArc = sliceAngle > Math.PI ? 1 : 0;
        const color = palette[i % palette.length];
        const path = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
        return <path key={i} d={path} fill={color} stroke="#FFFFFF" strokeWidth="1.5" />;
      })}
      {isDonut && <circle cx={cx} cy={cy} r="30" fill="#FFFFFF" />}
      {labels.map((lbl, i) => (
        <g key={lbl + i} transform={`translate(155, ${20 + i * 18})`}>
          <rect width="10" height="10" rx="2" fill={palette[i % palette.length]} />
          <text x="15" y="9" fontSize="9" fill="#334155">
            {lbl} ({values[i] ?? 0})
          </text>
        </g>
      ))}
    </svg>
  );
};

const RadarSvgChart: React.FC<{ labels: string[]; series: ChartData['series']; maxVal: number }> = ({
  labels,
  series,
  maxVal,
}) => {
  const cx = 130;
  const cy = 85;
  const r = 60;
  const n = Math.max(3, labels.length);
  return (
    <svg viewBox="0 0 260 170" className="w-full h-full">
      {[0.33, 0.66, 1].map((ratio) => {
        const pts = Array.from({ length: n }, (_, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
          return `${cx + Math.cos(a) * r * ratio},${cy + Math.sin(a) * r * ratio}`;
        }).join(' ');
        return <polygon key={ratio} points={pts} fill="none" stroke="#CBD5E1" strokeWidth="1" />;
      })}
      {series.map((s) => {
        const pts = Array.from({ length: n }, (_, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
          const ratio = (s.values[i] ?? 0) / maxVal;
          return `${cx + Math.cos(a) * r * ratio},${cy + Math.sin(a) * r * ratio}`;
        }).join(' ');
        return <polygon key={s.id} points={pts} fill={s.color} fillOpacity="0.25" stroke={s.color} strokeWidth="2" />;
      })}
      {labels.map((lbl, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        return (
          <text
            key={lbl + i}
            x={cx + Math.cos(a) * (r + 14)}
            y={cy + Math.sin(a) * (r + 14)}
            fontSize="8.5"
            textAnchor="middle"
            fill="#475569"
          >
            {lbl}
          </text>
        );
      })}
    </svg>
  );
};

export const BarcodeSvgRenderer: React.FC<{ isbn: string; price?: string; showText?: boolean }> = ({
  isbn,
  price,
  showText = true,
}) => {
  const digits = isbn.replace(/[^0-9]/g, '').padEnd(13, '0').slice(0, 13);
  const bars: { x: number; w: number }[] = [];
  let cursor = 8;
  for (let i = 0; i < digits.length; i++) {
    const val = Number(digits[i]);
    const w1 = (val % 3) + 1;
    const gap = ((val + i) % 2) + 1.2;
    bars.push({ x: cursor, w: w1 });
    cursor += w1 + gap + 1.4;
  }

  return (
    <div className="bg-white p-1.5 rounded border border-slate-300 flex flex-col items-center justify-center w-full h-full">
      <svg viewBox={`0 0 ${cursor + 6} 44`} className="w-full h-full">
        {bars.map((b, idx) => (
          <rect key={idx} x={b.x} y="4" width={b.w} height="30" fill="#0F172A" />
        ))}
        {showText && (
          <text x={(cursor + 6) / 2} y="42" fontSize="7.5" textAnchor="middle" fontFamily="monospace" fill="#0F172A">
            ISBN {isbn} {price ? `· ${price}` : ''}
          </text>
        )}
      </svg>
    </div>
  );
};

export const IconElementRenderer: React.FC<{
  name: string;
  color?: string;
  strokeWidth?: number;
  fillColor?: string;
  fillOpacity?: number;
  strokeColor?: string;
  strokeWidthPt?: number;
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  borderRadiusPx?: number;
  flipX?: boolean;
  flipY?: boolean;
}> = ({
  name,
  color = '#2E6F40',
  strokeWidth = 2,
  fillColor = 'transparent',
  fillOpacity = 1,
  strokeColor = 'transparent',
  strokeWidthPt = 0,
  strokeStyle = 'solid',
  borderRadiusPx = 0,
  flipX = false,
  flipY = false,
}) => {
  const IconComp = getLucideIconComponent(name);
  const hasFill = Boolean(fillColor && fillColor !== 'transparent' && fillOpacity > 0);
  const hasBorder = Boolean(strokeColor && strokeColor !== 'transparent' && strokeWidthPt > 0);
  const flipTransform =
    flipX || flipY ? [flipX ? 'scaleX(-1)' : '', flipY ? 'scaleY(-1)' : ''].filter(Boolean).join(' ') : undefined;

  return (
    <div
      style={{
        backgroundColor: hasFill ? colorWithOpacity(fillColor, fillOpacity, 'transparent') : 'transparent',
        border: hasBorder
          ? `${strokeWidthPt * 1.33}px ${strokeStyle === 'dashed' ? 'dashed' : strokeStyle === 'dotted' ? 'dotted' : 'solid'} ${strokeColor}`
          : 'none',
        borderRadius: borderRadiusPx ? `${borderRadiusPx}px` : undefined,
        padding: hasFill || hasBorder ? '16%' : '0',
      }}
      className="w-full h-full flex items-center justify-center box-border overflow-hidden"
    >
      <div
        style={{ transform: flipTransform }}
        className="w-full h-full flex items-center justify-center"
      >
        <IconComp
          color={color}
          strokeWidth={strokeWidth}
          className="w-full h-full"
        />
      </div>
    </div>
  );
};

