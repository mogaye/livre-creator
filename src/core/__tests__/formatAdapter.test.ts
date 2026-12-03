import { describe, expect, it } from 'vitest';
import { createId } from '../model/defaults';
import { applySectionFormatToDocument } from '../layout/formatAdapter';
import { paginateDocument, wrapTextToLines } from '../layout/paginator';
import { buildSectionFormatPatch, getSectionDimensionsMm } from '../layout/units';
import { generateStructuredBook, PROJECT_TEMPLATES } from '../templates/templates';

describe('Automatic Page Format & Text Adaptation', () => {
  it('reflows flowing prose and adapts margins, typography, and columns when changing format', () => {
    const doc = generateStructuredBook({
      title: 'Roman Adaptatif',
      subtitle: 'Test multi-formats',
      author: 'Auteur',
      category: 'litterature',
      themeId: 'elegant',
      chapterTitles: ['Chapitre 1', 'Chapitre 2'],
      includeToc: false,
      includeExercises: false,
      includeGlossary: false,
      format: 'A4',
      orientation: 'portrait',
    });

    const secId = doc.sections[0].id;
    const chapId = doc.chapters[0].id;
    const longParagraph = Array.from(
      { length: 70 },
      (_, i) =>
        `Phrase ${i + 1} décrivant la scène nocturne avec suffisamment de détails pour tester l'adaptation automatique du texte aux dimensions de la feuille.`
    ).join(' ');

    doc.flow.splice(2, 0, {
      id: createId('blk'),
      sectionId: secId,
      chapterId: chapId,
      type: 'paragraph',
      styleId: 'body',
      firstLineIndentMm: 8,
      runs: [
        { text: 'Début important ', bold: true, fontSizePt: 11 },
        { text: longParagraph, fontSizePt: 11 },
      ],
    });

    const layoutA4 = paginateDocument(doc);
    const bodyA4Pt = doc.styles.body.fontSizePt;

    // A4 -> Format Poche (110 × 178 mm)
    const pocheDoc = applySectionFormatToDocument(
      doc,
      secId,
      buildSectionFormatPatch('POCHE', doc.sections[0]),
      { currentLayout: layoutA4 }
    );
    const pocheSec = pocheDoc.sections[0];
    expect(getSectionDimensionsMm(pocheSec)).toEqual({ widthMm: 110, heightMm: 178 });
    // Les marges se réduisent pour préserver une zone de texte confortable
    expect(pocheSec.margins.inner + pocheSec.margins.outer + pocheSec.margins.gutter).toBeLessThanOrEqual(40);
    // La police du corps s'adapte tout en restant lisible
    expect(pocheDoc.styles.body.fontSizePt).toBeLessThanOrEqual(bodyA4Pt);
    expect(pocheDoc.styles.body.fontSizePt).toBeGreaterThanOrEqual(9.5);

    const layoutPoche = paginateDocument(pocheDoc);
    expect(layoutPoche.pages.length).toBeGreaterThan(layoutA4.pages.length);

    // Format Poche -> A3 (297 × 420 mm)
    const a3Doc = applySectionFormatToDocument(
      pocheDoc,
      secId,
      buildSectionFormatPatch('A3', pocheSec),
      { currentLayout: layoutPoche }
    );
    const layoutA3 = paginateDocument(a3Doc);
    expect(layoutA3.pages.length).toBeLessThan(layoutPoche.pages.length);
    expect(a3Doc.styles.body.fontSizePt).toBeGreaterThanOrEqual(pocheDoc.styles.body.fontSizePt);
  });

  it('reduces multi-column count on narrow formats so columns stay readable', () => {
    const doc = generateStructuredBook({
      title: 'Revue 3 Colonnes',
      subtitle: '',
      author: 'Rédaction',
      category: 'magazines',
      themeId: 'editorial-magazine',
      chapterTitles: ['Dossier'],
      includeToc: false,
      includeExercises: false,
      includeGlossary: false,
      format: 'A4',
      orientation: 'portrait',
    });
    doc.sections[0].columns = 3;

    const pocheDoc = applySectionFormatToDocument(
      doc,
      doc.sections[0].id,
      buildSectionFormatPatch('POCHE', doc.sections[0])
    );
    const pocheSec = pocheDoc.sections[0];
    const contentW =
      110 - (pocheSec.margins.inner + pocheSec.margins.gutter + pocheSec.margins.outer);
    const colW = (contentW - (pocheSec.columns - 1) * pocheSec.columnGapMm) / pocheSec.columns;
    expect(pocheSec.columns).toBeLessThan(3);
    expect(colW).toBeGreaterThanOrEqual(34);
  });

  it('scales Modèle 1 template elements and text sizes within bounds on Poche, A5, Landscape, and back to A4', () => {
    const model1 = PROJECT_TEMPLATES[0].build();
    const secId = model1.sections[0].id;
    const layoutA4 = paginateDocument(model1);

    const checkElementsWithin = (docToCheck: typeof model1, maxW: number, maxH: number) => {
      expect(docToCheck.elements.length).toBeGreaterThan(5);
      for (const el of docToCheck.elements) {
        expect(el.xMm).toBeGreaterThanOrEqual(0);
        expect(el.yMm).toBeGreaterThanOrEqual(0);
        expect(el.xMm + el.widthMm).toBeLessThanOrEqual(maxW + 0.05);
        expect(el.yMm + el.heightMm).toBeLessThanOrEqual(maxH + 0.05);
      }
    };

    // A4 -> POCHE (110 × 178)
    const pocheDoc = applySectionFormatToDocument(
      model1,
      secId,
      buildSectionFormatPatch('POCHE', model1.sections[0]),
      { currentLayout: layoutA4 }
    );
    checkElementsWithin(pocheDoc, 110, 178);

    const firstA4Text = model1.elements.find((e) => e.type === 'text' && e.textData?.runs[0]?.fontSizePt);
    const firstPocheText = pocheDoc.elements.find((e) => e.id === firstA4Text?.id);
    expect(firstPocheText?.textData?.runs[0]?.fontSizePt).toBeLessThan(
      firstA4Text!.textData!.runs[0].fontSizePt!
    );

    // A4 -> Paysage (297 × 210)
    const landscapeDoc = applySectionFormatToDocument(
      model1,
      secId,
      { orientation: 'landscape' },
      { currentLayout: layoutA4 }
    );
    checkElementsWithin(landscapeDoc, 297, 210);

    // A4 -> A5 (148 × 210) -> A4 (210 × 297)
    const a5Doc = applySectionFormatToDocument(
      model1,
      secId,
      buildSectionFormatPatch('A5', model1.sections[0]),
      { currentLayout: layoutA4 }
    );
    checkElementsWithin(a5Doc, 148, 210);

    const restoredA4Doc = applySectionFormatToDocument(
      a5Doc,
      secId,
      buildSectionFormatPatch('A4', a5Doc.sections[0])
    );
    checkElementsWithin(restoredA4Doc, 210, 297);
  });

  it('accounts for firstLineIndentMm on the first line when wrapping prose', () => {
    const sample = 'Premier mot qui doit respecter le retrait de première ligne sur petite largeur.';
    const noIndent = wrapTextToLines(sample, 45, 11, false, { firstLineIndentMm: 0 });
    const withIndent = wrapTextToLines(sample, 45, 11, false, { firstLineIndentMm: 14 });
    expect(withIndent[0].text.length).toBeLessThanOrEqual(noIndent[0].text.length);
    expect(withIndent.length).toBeGreaterThanOrEqual(noIndent.length);
  });
});
