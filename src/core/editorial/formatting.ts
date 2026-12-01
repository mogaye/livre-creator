import type {
  BookDocument,
  CanvasElement,
  FlowBlock,
  StyleDefinition,
  TextAlign,
  TextRun,
} from '../model/types';

export type ActiveTextTarget =
  | { kind: 'element'; element: CanvasElement }
  | { kind: 'other-element'; element: CanvasElement }
  | { kind: 'block'; block: FlowBlock }
  | { kind: 'none' };

export interface FormattingSnapshot {
  fontFamily: string;
  fontSizePt: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  sup: boolean;
  sub: boolean;
  textCase: NonNullable<TextRun['textCase']>;
  color: string;
  bgColor: string | undefined;
  align: TextAlign;
  lineHeight: number;
  firstLineIndentMm: number;
  styleId: string | undefined;
  listType: FlowBlock['listType'] | undefined;
  isListItem: boolean;
  canFormatRuns: boolean;
  canFormatParagraphAlign: boolean;
  canFormatFlowStructure: boolean;
}

export function resolveActiveTextTarget(
  doc: BookDocument,
  selectedElementIds: string[],
  selectedBlockId: string | null
): ActiveTextTarget {
  if (selectedElementIds.length > 0) {
    const el = doc.elements.find((e) => e.id === selectedElementIds[0]);
    if (el) {
      if (
        (el.type === 'text' && el.textData) ||
        (el.type === 'callout' && el.calloutData) ||
        (el.type === 'shape' && el.shapeData)
      ) {
        return { kind: 'element', element: el };
      }
      return { kind: 'other-element', element: el };
    }
  }

  if (selectedBlockId) {
    const blk = doc.flow.find((b) => b.id === selectedBlockId);
    if (blk) {
      return { kind: 'block', block: blk };
    }
  }

  return { kind: 'none' };
}

export function getFormattingSnapshot(doc: BookDocument, target: ActiveTextTarget): FormattingSnapshot {
  const bodyStyle = doc.styles.body ?? Object.values(doc.styles)[0];

  if (target.kind === 'element') {
    const el = target.element;
    if (el.type === 'text' && el.textData) {
      const r0 = el.textData.runs[0] ?? {};
      const st = (el.textData.styleId && doc.styles[el.textData.styleId]) || bodyStyle;
      return {
        fontFamily: r0.fontFamily ?? st.fontFamily,
        fontSizePt: r0.fontSizePt ?? st.fontSizePt ?? 11,
        bold: Boolean(r0.bold),
        italic: Boolean(r0.italic),
        underline: Boolean(r0.underline),
        strike: Boolean(r0.strike),
        sup: Boolean(r0.sup),
        sub: Boolean(r0.sub),
        textCase: r0.textCase ?? 'none',
        color: r0.color ?? '#1E293B',
        bgColor: r0.bgColor,
        align: el.textData.align ?? 'left',
        lineHeight: el.textData.lineHeight ?? 1.4,
        firstLineIndentMm: 0,
        styleId: el.textData.styleId,
        listType: undefined,
        isListItem: false,
        canFormatRuns: true,
        canFormatParagraphAlign: true,
        canFormatFlowStructure: false,
      };
    }

    if (el.type === 'callout' && el.calloutData) {
      const r0 = el.calloutData.runs[0] ?? {};
      return {
        fontFamily: r0.fontFamily ?? el.calloutData.fontFamily ?? bodyStyle.fontFamily,
        fontSizePt: r0.fontSizePt ?? el.calloutData.fontSizePt ?? 10,
        bold: Boolean(r0.bold),
        italic: Boolean(r0.italic),
        underline: Boolean(r0.underline),
        strike: Boolean(r0.strike),
        sup: Boolean(r0.sup),
        sub: Boolean(r0.sub),
        textCase: r0.textCase ?? 'none',
        color: r0.color ?? '#1E293B',
        bgColor: r0.bgColor,
        align: el.calloutData.align ?? 'left',
        lineHeight: el.calloutData.lineHeight ?? 1.4,
        firstLineIndentMm: 0,
        styleId: undefined,
        listType: undefined,
        isListItem: false,
        canFormatRuns: true,
        canFormatParagraphAlign: true,
        canFormatFlowStructure: false,
      };
    }

    if (el.type === 'shape' && el.shapeData) {
      const r0: Partial<TextRun> = el.shapeData.labelRuns?.[0] ?? {};
      return {
        fontFamily: r0.fontFamily ?? bodyStyle.fontFamily,
        fontSizePt: r0.fontSizePt ?? 11,
        bold: Boolean(r0.bold),
        italic: Boolean(r0.italic),
        underline: Boolean(r0.underline),
        strike: Boolean(r0.strike),
        sup: Boolean(r0.sup),
        sub: Boolean(r0.sub),
        textCase: r0.textCase ?? 'none',
        color: r0.color ?? '#1E293B',
        bgColor: r0.bgColor,
        align: 'center',
        lineHeight: 1.3,
        firstLineIndentMm: 0,
        styleId: undefined,
        listType: undefined,
        isListItem: false,
        canFormatRuns: true,
        canFormatParagraphAlign: false,
        canFormatFlowStructure: false,
      };
    }
  }

  if (target.kind === 'block') {
    const blk = target.block;
    const st = doc.styles[blk.styleId] ?? bodyStyle;
    const r0 = blk.runs[0] ?? {};
    return {
      fontFamily: r0.fontFamily ?? st.fontFamily,
      fontSizePt: r0.fontSizePt ?? st.fontSizePt,
      bold: r0.bold ?? st.bold,
      italic: r0.italic ?? st.italic,
      underline: Boolean(r0.underline),
      strike: Boolean(r0.strike),
      sup: Boolean(r0.sup),
      sub: Boolean(r0.sub),
      textCase: r0.textCase ?? 'none',
      color: r0.color ?? st.color,
      bgColor: r0.bgColor,
      align: blk.align ?? st.align,
      lineHeight: blk.lineHeight ?? st.lineHeight,
      firstLineIndentMm: blk.firstLineIndentMm ?? st.firstLineIndentMm ?? 0,
      styleId: blk.styleId,
      listType: blk.listType,
      isListItem: blk.type === 'list-item',
      canFormatRuns: true,
      canFormatParagraphAlign: true,
      canFormatFlowStructure: true,
    };
  }

  return {
    fontFamily: bodyStyle.fontFamily,
    fontSizePt: bodyStyle.fontSizePt,
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    sup: false,
    sub: false,
    textCase: 'none',
    color: bodyStyle.color,
    bgColor: undefined,
    align: bodyStyle.align,
    lineHeight: bodyStyle.lineHeight,
    firstLineIndentMm: 0,
    styleId: undefined,
    listType: undefined,
    isListItem: false,
    canFormatRuns: false,
    canFormatParagraphAlign: false,
    canFormatFlowStructure: false,
  };
}

export function applyRunPatchToRuns(runs: TextRun[] | undefined, patch: Partial<TextRun>): TextRun[] {
  const safeRuns = runs && runs.length > 0 ? runs : [{ text: '' }];
  return safeRuns.map((r) => ({ ...r, ...patch }));
}

export function replaceRunsPreservingFirstStyle(runs: TextRun[] | undefined, newText: string): TextRun[] {
  const firstRun = runs?.[0] ?? {};
  return [{ ...firstRun, text: newText }];
}

export function applyRunPatchToElement(el: CanvasElement, patch: Partial<TextRun>): Partial<CanvasElement> | null {
  if (el.type === 'text' && el.textData) {
    return {
      textData: {
        ...el.textData,
        runs: applyRunPatchToRuns(el.textData.runs, patch),
      },
    };
  }

  if (el.type === 'callout' && el.calloutData) {
    return {
      calloutData: {
        ...el.calloutData,
        ...(patch.fontSizePt !== undefined ? { fontSizePt: patch.fontSizePt } : {}),
        ...(patch.fontFamily !== undefined ? { fontFamily: patch.fontFamily } : {}),
        runs: applyRunPatchToRuns(el.calloutData.runs, patch),
      },
    };
  }

  if (el.type === 'shape' && el.shapeData) {
    return {
      shapeData: {
        ...el.shapeData,
        labelRuns: applyRunPatchToRuns(el.shapeData.labelRuns, patch),
      },
    };
  }

  return null;
}

export function applyParagraphPatchToElement(
  el: CanvasElement,
  patch: { align?: TextAlign; lineHeight?: number }
): Partial<CanvasElement> | null {
  if (el.type === 'text' && el.textData) {
    return {
      textData: {
        ...el.textData,
        ...(patch.align !== undefined ? { align: patch.align } : {}),
        ...(patch.lineHeight !== undefined ? { lineHeight: patch.lineHeight } : {}),
      },
    };
  }
  if (el.type === 'callout' && el.calloutData) {
    return {
      calloutData: {
        ...el.calloutData,
        ...(patch.align !== undefined ? { align: patch.align } : {}),
        ...(patch.lineHeight !== undefined ? { lineHeight: patch.lineHeight } : {}),
      },
    };
  }
  return null;
}

export function applyStyleToElement(el: CanvasElement, style: StyleDefinition): Partial<CanvasElement> | null {
  const runPatch: Partial<TextRun> = {
    fontFamily: style.fontFamily,
    fontSizePt: style.fontSizePt,
    bold: style.bold,
    italic: style.italic,
    color: style.color,
  };
  if (el.type === 'text' && el.textData) {
    return {
      textData: {
        ...el.textData,
        styleId: style.id,
        align: style.align,
        lineHeight: style.lineHeight,
        runs: applyRunPatchToRuns(el.textData.runs, runPatch),
      },
    };
  }
  if (el.type === 'callout' && el.calloutData) {
    return {
      calloutData: {
        ...el.calloutData,
        fontFamily: style.fontFamily,
        fontSizePt: style.fontSizePt,
        align: style.align,
        lineHeight: style.lineHeight,
        runs: applyRunPatchToRuns(el.calloutData.runs, runPatch),
      },
    };
  }
  if (el.type === 'shape' && el.shapeData) {
    return {
      shapeData: {
        ...el.shapeData,
        labelRuns: applyRunPatchToRuns(el.shapeData.labelRuns, runPatch),
      },
    };
  }
  return null;
}

export interface InlineRunCssOptions {
  run?: TextRun;
  styleDef?: StyleDefinition;
  zoom?: number;
  fallbackColor?: string;
  defaultFontSizePt?: number;
  align?: TextAlign;
  lineHeight?: number;
}

export function buildInlineRunCss(opts: InlineRunCssOptions): {
  fontFamily?: string;
  fontSize: string;
  fontWeight: number;
  fontStyle: 'italic' | 'normal';
  textDecoration: string;
  textTransform: 'uppercase' | 'lowercase' | 'capitalize' | 'none';
  color: string;
  backgroundColor?: string;
  letterSpacing?: string;
  fontVariant?: string;
  verticalAlign?: 'super' | 'sub';
  textAlign?: TextAlign;
  lineHeight?: number;
} {
  const {
    run,
    styleDef,
    zoom = 1,
    fallbackColor = '#1E293B',
    defaultFontSizePt = 11,
    align,
    lineHeight,
  } = opts;

  const baseSizePt = run?.fontSizePt ?? styleDef?.fontSizePt ?? defaultFontSizePt;
  const scaledPt = Math.round((run?.sup || run?.sub ? baseSizePt * 0.78 : baseSizePt) * zoom * 100) / 100;
  const decorations = [run?.underline ? 'underline' : '', run?.strike ? 'line-through' : ''].filter(Boolean);
  const textTransform =
    run?.textCase === 'upper'
      ? 'uppercase'
      : run?.textCase === 'lower'
      ? 'lowercase'
      : run?.textCase === 'title'
      ? 'capitalize'
      : 'none';

  return {
    fontFamily: run?.fontFamily ?? styleDef?.fontFamily,
    fontSize: `${scaledPt}pt`,
    fontWeight: (run?.bold ?? styleDef?.bold) ? 700 : 400,
    fontStyle: (run?.italic ?? styleDef?.italic) ? 'italic' : 'normal',
    textDecoration: decorations.length > 0 ? decorations.join(' ') : 'none',
    textTransform,
    color: run?.color ?? styleDef?.color ?? fallbackColor,
    backgroundColor: run?.bgColor,
    letterSpacing: run?.letterSpacingPt ? `${run.letterSpacingPt * zoom}pt` : undefined,
    fontVariant: run?.smallCaps ? 'small-caps' : undefined,
    verticalAlign: run?.sup ? 'super' : run?.sub ? 'sub' : undefined,
    textAlign: align,
    lineHeight,
  };
}
