import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlankDocument, createId, createPureBlankDocument } from '../src/core/model/defaults';
import {
  applyParagraphPatchToElement,
  applyRunPatchToElement,
  applyStyleToElement,
  buildInlineRunCss,
  getFormattingSnapshot,
  replaceRunsPreservingFirstStyle,
  resolveActiveTextTarget,
} from '../src/core/editorial/formatting';
import type { CanvasElement } from '../src/core/model/types';

test('resolveActiveTextTarget prioritizes selected CanvasElement over flow[0]', () => {
  const doc = createBlankDocument('Test');
  const txtEl: CanvasElement = {
    id: createId('txt'),
    pageIndex: 0,
    pageId: 'page-1',
    type: 'text',
    layerName: 'Zone libre',
    xMm: 20,
    yMm: 20,
    widthMm: 80,
    heightMm: 25,
    rotationDeg: 0,
    zIndex: 1,
    opacity: 1,
    locked: false,
    visible: true,
    wrapMode: 'in-front',
    anchorType: 'page',
    textData: {
      runs: [{ text: 'bonjour toi', fontFamily: '"Kalam", cursive', fontSizePt: 14, bold: true }],
      align: 'center',
      verticalAlign: 'top',
      paddingMm: 2,
      lineHeight: 1.5,
    },
  };
  doc.elements.push(txtEl);

  const target = resolveActiveTextTarget(doc, [txtEl.id], doc.flow[0]?.id ?? null);
  assert.equal(target.kind, 'element');
  if (target.kind === 'element') {
    assert.equal(target.element.id, txtEl.id);
  }

  const snap = getFormattingSnapshot(doc, target);
  assert.equal(snap.fontFamily, '"Kalam", cursive');
  assert.equal(snap.fontSizePt, 14);
  assert.equal(snap.bold, true);
  assert.equal(snap.align, 'center');
  assert.equal(snap.canFormatRuns, true);
  assert.equal(snap.canFormatParagraphAlign, true);
  assert.equal(snap.canFormatFlowStructure, false);
});

test('resolveActiveTextTarget returns none on blank document when nothing selected', () => {
  const doc = createPureBlankDocument();
  const target = resolveActiveTextTarget(doc, [], null);
  assert.equal(target.kind, 'none');
  const snap = getFormattingSnapshot(doc, target);
  assert.equal(snap.canFormatRuns, false);
});

test('applyRunPatchToElement updates text, callout, and shape labelRuns without losing runs', () => {
  const doc = createPureBlankDocument();
  const calEl: CanvasElement = {
    id: 'cal-1',
    pageIndex: 0,
    pageId: 'page-1',
    type: 'callout',
    layerName: 'Encadré',
    xMm: 10,
    yMm: 10,
    widthMm: 100,
    heightMm: 40,
    rotationDeg: 0,
    zIndex: 1,
    opacity: 1,
    locked: false,
    visible: true,
    wrapMode: 'top-bottom',
    anchorType: 'page',
    calloutData: {
      variant: 'objectif',
      title: 'Objectif',
      runs: [{ text: 'Comprendre' }],
      stylePreset: 'accent-left',
      fontSizePt: 10,
    },
  };

  const patch = applyRunPatchToElement(calEl, { bold: true, strike: true, fontSizePt: 13, fontFamily: '"Inter", sans-serif' });
  assert.ok(patch?.calloutData);
  assert.equal(patch!.calloutData!.fontSizePt, 13);
  assert.equal(patch!.calloutData!.fontFamily, '"Inter", sans-serif');
  assert.equal(patch!.calloutData!.runs[0].bold, true);
  assert.equal(patch!.calloutData!.runs[0].strike, true);

  const shapeEl: CanvasElement = {
    ...calEl,
    id: 'shp-1',
    type: 'shape',
    calloutData: undefined,
    shapeData: { shapeKind: 'rectangle', labelRuns: [] },
  };
  const shpPatch = applyRunPatchToElement(shapeEl, { underline: true });
  assert.ok(shpPatch?.shapeData?.labelRuns);
  assert.equal(shpPatch!.shapeData!.labelRuns![0].underline, true);

  const paraPatch = applyParagraphPatchToElement(calEl, { align: 'right', lineHeight: 1.8 });
  assert.equal(paraPatch?.calloutData?.align, 'right');
  assert.equal(paraPatch?.calloutData?.lineHeight, 1.8);

  const styled = applyStyleToElement(calEl, doc.styles['heading-1']);
  assert.equal(styled?.calloutData?.runs[0].bold, doc.styles['heading-1'].bold);
});

test('buildInlineRunCss preserves underline, strike, bgColor, textCase, and super/sub scaling', () => {
  const css = buildInlineRunCss({
    run: {
      text: 'Test',
      bold: true,
      italic: true,
      underline: true,
      strike: true,
      textCase: 'upper',
      bgColor: '#FEF08A',
      color: '#1D4ED8',
      fontSizePt: 14,
      fontFamily: '"Kalam", cursive',
    },
    zoom: 1,
  });

  assert.equal(css.fontWeight, 700);
  assert.equal(css.fontStyle, 'italic');
  assert.equal(css.textDecoration, 'underline line-through');
  assert.equal(css.textTransform, 'uppercase');
  assert.equal(css.backgroundColor, '#FEF08A');
  assert.equal(css.color, '#1D4ED8');
  assert.equal(css.fontSize, '14pt');

  const supCss = buildInlineRunCss({ run: { text: '2', sup: true, fontSizePt: 10 }, zoom: 1 });
  assert.equal(supCss.verticalAlign, 'super');
  assert.equal(supCss.fontSize, '7.8pt');
});

test('replaceRunsPreservingFirstStyle keeps formatting metadata when editing inline text', () => {
  const updated = replaceRunsPreservingFirstStyle(
    [{ text: 'Ancien', bold: true, strike: true, bgColor: '#FEF08A' }],
    'Nouveau texte'
  );
  assert.equal(updated.length, 1);
  assert.equal(updated[0].text, 'Nouveau texte');
  assert.equal(updated[0].bold, true);
  assert.equal(updated[0].strike, true);
  assert.equal(updated[0].bgColor, '#FEF08A');
});
