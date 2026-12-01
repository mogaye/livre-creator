import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlankDocument, createId, createPureBlankDocument } from '../src/core/model/defaults';
import {
  computeListMarkersMap,
  replaceAllInDocument,
  searchInDocument,
} from '../src/core/editorial/editorialTools';
import { paginateDocument } from '../src/core/layout/paginator';
import { calculateSpineWidthMm, clampZoom, computeFitZoom } from '../src/core/layout/units';
import { replaceRunsPreservingFirstStyle } from '../src/core/editorial/formatting';
import { applyPreflightFix, runPreflightCheck } from '../src/core/preflight/preflightEngine';
import { exportDocumentToPdfBytes } from '../src/core/export/pdfExporter';
import { exportDocumentToDocxBlob } from '../src/core/export/docxExporter';
import { exportDocumentToPptxBlob } from '../src/core/export/pptxExporter';

test('computeListMarkersMap formats decimal, alpha-lower, alpha-upper, roman-upper and resets properly', () => {
  const doc = createPureBlankDocument();
  const sId = doc.sections[0].id;
  doc.flow = [
    { id: 'd1', sectionId: sId, type: 'list-item', listType: 'decimal', styleId: 'body', runs: [{ text: 'Un' }] },
    { id: 'd2', sectionId: sId, type: 'list-item', listType: 'decimal', styleId: 'body', runs: [{ text: 'Deux' }] },
    { id: 'p1', sectionId: sId, type: 'paragraph', styleId: 'body', runs: [{ text: 'Pause' }] },
    { id: 'a1', sectionId: sId, type: 'list-item', listType: 'alpha-lower', styleId: 'body', runs: [{ text: 'Alpha' }] },
    { id: 'a2', sectionId: sId, type: 'list-item', listType: 'alpha-lower', styleId: 'body', runs: [{ text: 'Beta' }] },
    { id: 'A1', sectionId: sId, type: 'list-item', listType: 'alpha-upper', styleId: 'body', runs: [{ text: 'Maj' }] },
    { id: 'r1', sectionId: sId, type: 'list-item', listType: 'roman-upper', styleId: 'body', runs: [{ text: 'Romain 1' }] },
    { id: 'r2', sectionId: sId, type: 'list-item', listType: 'roman-upper', styleId: 'body', runs: [{ text: 'Romain 2' }] },
    { id: 'b1', sectionId: sId, type: 'list-item', listType: 'bullet', customBullet: '▪', styleId: 'body', runs: [{ text: 'Puce' }] },
  ];

  const markers = computeListMarkersMap(doc.flow);
  assert.equal(markers.d1, '1.');
  assert.equal(markers.d2, '2.');
  assert.equal(markers.p1, undefined);
  assert.equal(markers.a1, 'a.');
  assert.equal(markers.a2, 'b.');
  assert.equal(markers.A1, 'A.');
  assert.equal(markers.r1, 'I.');
  assert.equal(markers.r2, 'II.');
  assert.equal(markers.b1, '▪');
});

test('searchInDocument and replaceAllInDocument cover footnotes, tables, callouts, and canvas elements', () => {
  const doc = createBlankDocument('Recherche complète');
  const sId = doc.sections[0].id;
  doc.flow.push({
    id: 'tbl-1',
    sectionId: sId,
    type: 'table',
    styleId: 'body',
    runs: [],
    table: {
      preset: 'academic',
      headerRows: 1,
      rows: [[{ id: 'c1', runs: [{ text: 'CibleTableau' }] }]],
    },
  });
  doc.flow.push({
    id: 'cal-1',
    sectionId: sId,
    type: 'callout',
    styleId: 'callout',
    runs: [{ text: 'Corps encadré' }],
    callout: { variant: 'definition', title: 'CibleEncadré', stylePreset: 'classic' },
  });
  doc.footnotes.push({ id: 'fn-1', number: 1, text: 'Note CibleNote détaillée', blockId: doc.flow[0].id });
  doc.elements.push({
    id: 'el-txt-1',
    pageIndex: 0,
    pageId: 'page-1',
    type: 'text',
    layerName: 'Zone libre',
    xMm: 10,
    yMm: 10,
    widthMm: 60,
    heightMm: 20,
    rotationDeg: 0,
    zIndex: 1,
    opacity: 1,
    locked: false,
    visible: true,
    wrapMode: 'in-front',
    anchorType: 'page',
    textData: {
      runs: [{ text: 'Texte libre CibleCanvas' }],
      align: 'left',
      verticalAlign: 'top',
      paddingMm: 2,
      lineHeight: 1.4,
    },
  });

  const layout = paginateDocument(doc);
  const allMatches = searchInDocument(doc, layout, { query: 'Cible', caseSensitive: false, wholeWord: false, scope: 'all' });
  assert.equal(allMatches.length, 4);
  const canvasMatch = allMatches.find((m) => m.elementId === 'el-txt-1');
  assert.ok(canvasMatch, 'Canvas text match must carry elementId');

  const noteMatches = searchInDocument(doc, layout, { query: 'CibleNote', caseSensitive: true, wholeWord: true, scope: 'notes' });
  assert.equal(noteMatches.length, 1);
  assert.equal(noteMatches[0].source, 'footnote');

  const replacedNotes = replaceAllInDocument(doc, 'CibleNote', 'RemplNote', {
    query: 'CibleNote',
    caseSensitive: true,
    wholeWord: true,
    scope: 'notes',
  });
  assert.equal(replacedNotes.replacementsCount, 1);
  assert.ok(replacedNotes.doc.footnotes[0].text.includes('RemplNote'));

  const replacedAll = replaceAllInDocument(replacedNotes.doc, 'Cible', 'OK', {
    query: 'Cible',
    caseSensitive: false,
    wholeWord: false,
    scope: 'all',
  });
  assert.equal(replacedAll.replacementsCount, 3);
  assert.equal(replacedAll.doc.elements[0].textData?.runs[0].text, 'Texte libre OKCanvas');
});

test('applyPreflightFix resolves add-toc, set-bleed-3mm, and clamp-to-page issues', () => {
  const doc = createPureBlankDocument('Prépresse');
  const sId = doc.sections[0].id;
  doc.sections[0].bleedMm = 0;
  doc.chapters = [
    { id: 'ch1', number: 1, title: 'Chapitre 1' },
    { id: 'ch2', number: 2, title: 'Chapitre 2' },
  ];
  doc.flow = [
    { id: 'h1', sectionId: sId, chapterId: 'ch1', type: 'heading', level: 1, styleId: 'heading-1', runs: [{ text: 'Chapitre 1' }] },
    { id: 'h2', sectionId: sId, chapterId: 'ch2', type: 'heading', level: 1, styleId: 'heading-1', runs: [{ text: 'Chapitre 2' }] },
    { id: 'h3', sectionId: sId, type: 'heading', level: 1, styleId: 'heading-1', runs: [{ text: 'Chapitre 3' }] },
    { id: 'p1', sectionId: sId, type: 'paragraph', styleId: 'body', runs: [{ text: 'Texte  double espace !' }] },
  ];
  doc.elements.push({
    id: 'out-el',
    pageIndex: 0,
    pageId: 'page-1',
    type: 'shape',
    layerName: 'Débordement',
    xMm: 200,
    yMm: 280,
    widthMm: 40,
    heightMm: 40,
    rotationDeg: 0,
    zIndex: 1,
    opacity: 1,
    locked: false,
    visible: true,
    wrapMode: 'in-front',
    anchorType: 'page',
    shapeData: { shapeKind: 'rectangle', labelRuns: [] },
  });

  const layout = paginateDocument(doc);
  const issues = runPreflightCheck(doc, layout);
  const tocIssue = issues.find((i) => i.autoFixKey === 'add-toc');
  const bleedIssue = issues.find((i) => i.autoFixKey === 'set-bleed-3mm');
  const clampIssue = issues.find((i) => i.autoFixKey === 'clamp-to-page');
  assert.ok(tocIssue && bleedIssue && clampIssue);

  let fixed = applyPreflightFix(doc, tocIssue!);
  fixed = applyPreflightFix(fixed, bleedIssue!);
  fixed = applyPreflightFix(fixed, clampIssue!);

  assert.equal(fixed.flow[0].type, 'toc');
  assert.equal(fixed.sections[0].bleedMm, 3);
  assert.ok(fixed.elements[0].xMm + fixed.elements[0].widthMm <= fixed.sections[0].customWidthMm || fixed.elements[0].xMm < 200);
});

test('PDF, DOCX, and PPTX exporters succeed with barcode, equation, lists, biblio, glossary, and index', async () => {
  const doc = createBlankDocument('Export Complet');
  const sId = doc.sections[0].id;
  doc.bibliography.push({ id: createId('bib'), key: 'DUP2025', author: 'Dupont', title: 'Traité', year: '2025' });
  doc.glossary.push({ id: createId('gl'), term: 'PAO', definition: 'Publication assistée par ordinateur' });
  doc.flow.push(
    { id: 'l1', sectionId: sId, type: 'list-item', listType: 'decimal', styleId: 'body', runs: [{ text: 'Item 1' }] },
    { id: 'l2', sectionId: sId, type: 'list-item', listType: 'decimal', styleId: 'body', runs: [{ text: 'Item 2' }] },
    { id: 'eq1', sectionId: sId, type: 'equation', styleId: 'body', runs: [], equation: { latex: 'E=mc^2', displayMode: true, numberLabel: 'Éq. 1' } },
    { id: 'bib1', sectionId: sId, type: 'bibliography', styleId: 'body', runs: [] },
    { id: 'gl1', sectionId: sId, type: 'glossary', styleId: 'body', runs: [] },
    { id: 'idx1', sectionId: sId, type: 'index', styleId: 'body', runs: [] }
  );
  doc.elements.push(
    {
      id: 'bar1',
      pageIndex: 0,
      pageId: 'page-1',
      type: 'barcode',
      layerName: 'ISBN',
      xMm: 120,
      yMm: 220,
      widthMm: 50,
      heightMm: 22,
      rotationDeg: 0,
      zIndex: 2,
      opacity: 1,
      locked: false,
      visible: true,
      wrapMode: 'in-front',
      anchorType: 'page',
      barcodeData: { isbn: '978-2-1234-5678-9', price: '19,90 €', showText: true },
    },
    {
      id: 'eqel1',
      pageIndex: 0,
      pageId: 'page-1',
      type: 'equation',
      layerName: 'Équation',
      xMm: 40,
      yMm: 180,
      widthMm: 80,
      heightMm: 20,
      rotationDeg: 0,
      zIndex: 3,
      opacity: 1,
      locked: false,
      visible: true,
      wrapMode: 'top-bottom',
      anchorType: 'page',
      equationData: { latex: 'a^2 + b^2 = c^2', fontSizePt: 12, color: '#0F172A' },
    }
  );

  const pdfBytes = await exportDocumentToPdfBytes(doc, {
    preset: 'standard',
    includeCover: true,
    includeBackCover: true,
    includeBookStructure: true,
    includeBleed: false,
    includeCropMarks: false,
    includeClickableToc: true,
  });
  assert.ok(pdfBytes.byteLength > 1000);

  const docxBlob = await exportDocumentToDocxBlob(doc);
  assert.ok(docxBlob.size > 1000);

  const pptxBlob = await exportDocumentToPptxBlob(doc);
  assert.ok(pptxBlob.size > 1000);
});

test('zoom bounds, fit-width calculation, spine paper weight, and run formatting preservation work accurately', () => {
  assert.equal(clampZoom(0.1), 0.25);
  assert.equal(clampZoom(4.5), 3);
  assert.equal(clampZoom(1.234), 1.23);

  const singleFit = computeFitZoom(1000, 210, 'single');
  const facingFit = computeFitZoom(1000, 210, 'facing');
  assert.ok(singleFit > facingFit && facingFit >= 0.25);

  const thinSpine = calculateSpineWidthMm(160, 70, 'paperback');
  const thickHardcoverSpine = calculateSpineWidthMm(160, 140, 'hardcover');
  assert.ok(thickHardcoverSpine > thinSpine);

  const styled = replaceRunsPreservingFirstStyle(
    [{ text: 'Ancien', bold: true, italic: true, color: '#DC2626', fontSizePt: 14 }],
    'Nouveau texte'
  );
  assert.equal(styled.length, 1);
  assert.equal(styled[0].text, 'Nouveau texte');
  assert.equal(styled[0].bold, true);
  assert.equal(styled[0].italic, true);
  assert.equal(styled[0].color, '#DC2626');
  assert.equal(styled[0].fontSizePt, 14);
});
