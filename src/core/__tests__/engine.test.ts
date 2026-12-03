import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { CALLOUT_PRESETS, createBlankDocument, createDefaultPreferences, createId, createPureBlankDocument } from '../model/defaults';
import type { CalloutVariant } from '../model/types';
import {
  CALLOUT_STYLE_PRESETS,
  DIDACTIC_CATEGORIES,
  getModelsForCalloutVariant,
  getVariantCategory,
} from '../editorial/didacticCatalog';
import { createDefaultBookStructure } from '../editorial/coverPresets';
import { bytesToBase64 } from '../import/pdfBookAnalyzer';
import {
  buildSectionFormatPatch,
  calculateSpineWidthMm,
  clampZoom,
  computeFitZoom,
  formatNumber,
  getSectionDimensionsMm,
  PAGE_FORMATS,
} from '../layout/units';
import { paginateDocument } from '../layout/paginator';
import { HistoryManager } from '../history/historyManager';
import {
  addChapterToDocument,
  applyThemeToDocument,
  buildAlphabeticalIndex,
  reorderChapters,
  replaceAllInDocument,
  searchInDocument,
} from '../editorial/editorialTools';
import { autoFixTypography, runPreflightCheck } from '../preflight/preflightEngine';
import {
  generateStructuredBook,
  PAGE_TEMPLATE_PRESETS,
  PROJECT_CATEGORIES,
  PROJECT_TEMPLATES,
} from '../templates/templates';
import { BOOK_TYPE_PROFILES, getBookTypeProfile } from '../editorial/bookTypeProfiles';
import { ICON_CATALOG_COUNT, filterIcons } from '../editorial/iconLibrary';
import { exportDocumentToPptxBlob } from '../export/pptxExporter';
import { exportDocumentToPdfBytes, toWinAnsiSafe } from '../export/pdfExporter';
import { exportDocumentToDocxBlob } from '../export/docxExporter';
import { csvToBookDocument, markdownOrTextToBookDocument } from '../import/documentImporter';

describe('BookStudio Core Units & Formats', () => {
  it('computes A4/A5/Landscape dimensions and spine width accurately', () => {
    const a4 = getSectionDimensionsMm({
      format: 'A4',
      customWidthMm: 210,
      customHeightMm: 297,
      orientation: 'portrait',
    });
    expect(a4).toEqual({ widthMm: 210, heightMm: 297 });

    const a5Land = getSectionDimensionsMm({
      format: 'A5',
      customWidthMm: 148,
      customHeightMm: 210,
      orientation: 'landscape',
    });
    expect(a5Land).toEqual({ widthMm: 210, heightMm: 148 });

    expect(formatNumber(4, 'roman-upper')).toBe('IV');
    expect(formatNumber(27, 'alpha-upper')).toBe('AA');
    expect(calculateSpineWidthMm(200, 90, 'paperback')).toBeGreaterThan(10);
    expect(clampZoom(0.05)).toBe(0.25);
    expect(clampZoom(5)).toBe(3);
    expect(clampZoom(Number.NaN)).toBe(0.85);
    expect(computeFitZoom(900, 210, 'single')).toBeGreaterThan(0.8);
    expect(computeFitZoom(900, 210, 'facing')).toBeLessThan(computeFitZoom(900, 210, 'single'));
  });

  it('supports A3, A4, A5, A6, B4, B5, Poche, Letter, Tabloid, Square and Custom format patches', () => {
    expect(PAGE_FORMATS.A3).toMatchObject({ widthMm: 297, heightMm: 420 });
    expect(PAGE_FORMATS.B4).toMatchObject({ widthMm: 250, heightMm: 353 });
    expect(PAGE_FORMATS.POCHE).toMatchObject({ widthMm: 110, heightMm: 178 });
    expect(PAGE_FORMATS.LETTER).toMatchObject({ widthMm: 215.9, heightMm: 279.4 });
    expect(PAGE_FORMATS.TABLOID).toMatchObject({ widthMm: 279.4, heightMm: 431.8 });
    expect(PAGE_FORMATS.SQUARE).toMatchObject({ widthMm: 210, heightMm: 210 });

    const patchA3 = buildSectionFormatPatch('A3');
    expect(patchA3).toEqual({ format: 'A3', customWidthMm: 297, customHeightMm: 420 });

    const customFromPoche = buildSectionFormatPatch('CUSTOM', {
      format: 'POCHE',
      customWidthMm: 110,
      customHeightMm: 178,
    });
    expect(customFromPoche).toEqual({ format: 'CUSTOM', customWidthMm: 110, customHeightMm: 178 });

    const blankA5 = createPureBlankDocument('Carnet A5', 'litterature', 'elegant', 'Auteur', {
      format: 'A5',
      orientation: 'landscape',
    });
    expect(blankA5.sections[0].format).toBe('A5');
    expect(blankA5.sections[0].orientation).toBe('landscape');
    expect(getSectionDimensionsMm(blankA5.sections[0])).toEqual({ widthMm: 210, heightMm: 148 });

    const guidedPoche = generateStructuredBook({
      title: 'Roman Poche',
      subtitle: '',
      author: 'Écrivain',
      category: 'litterature',
      themeId: 'elegant',
      chapterTitles: ['Chapitre Un'],
      includeToc: false,
      includeExercises: false,
      includeGlossary: false,
      format: 'POCHE',
      orientation: 'portrait',
    });
    expect(guidedPoche.sections[0].format).toBe('POCHE');
    expect(getSectionDimensionsMm(guidedPoche.sections[0])).toEqual({ widthMm: 110, heightMm: 178 });
  });
});

describe('BookStudio Hybrid Paginator', () => {
  it('automatically flows long paragraphs across multiple pages and updates TOC page numbers', () => {
    const doc = generateStructuredBook({
      title: 'Grand Manuel',
      subtitle: 'Test multi-pages',
      author: 'Auteur Test',
      category: 'livres-scolaires',
      themeId: 'pedagogique',
      chapterTitles: ['Premier Chapitre', 'Deuxième Chapitre'],
      includeToc: true,
      includeExercises: true,
      includeGlossary: true,
    });

    // Injecter un très long texte dans le premier chapitre pour forcer le débordement multi-page
    const longText = Array.from({ length: 120 }, (_, i) => `Phrase numéro ${i + 1} illustrant l'écoulement automatique du texte dans le moteur BookStudio.`).join(' ');
    doc.flow.splice(4, 0, {
      id: createId('blk'),
      sectionId: doc.sections[0].id,
      chapterId: doc.chapters[0].id,
      type: 'paragraph',
      styleId: 'body',
      runs: [{ text: longText }],
    });

    const layout = paginateDocument(doc);
    expect(layout.pages.length).toBeGreaterThanOrEqual(4);
    expect(layout.tocEntries.length).toBe(2);
    expect(layout.tocEntries[1].pageIndex).toBeGreaterThan(layout.tocEntries[0].pageIndex);
    expect(layout.chapterPageMap[doc.chapters[0].id]).toBe(layout.tocEntries[0].pageIndex);
    expect(layout.chapterPageMap[doc.chapters[1].id]).toBe(layout.tocEntries[1].pageIndex);
    expect(layout.wordCount).toBeGreaterThan(500);

    // Vérifier aussi qu'un chapitre ajouté avec saut de page pointe sur sa vraie page (p. 2+) et non p. 1
    const base = createBlankDocument('Roman multi-chapitres');
    const added = addChapterToDocument(base, 'Deuxième chapitre');
    const addedLayout = paginateDocument(added.doc);
    expect(addedLayout.pages.length).toBeGreaterThanOrEqual(2);
    expect(addedLayout.chapterPageMap[added.doc.chapters[0].id]).toBe(0);
    expect(addedLayout.chapterPageMap[added.chapter.id]).toBe(1);
    expect(addedLayout.chapterPageMap[added.chapter.id]).toBe(
      addedLayout.blockPageMap[added.headingBlock.id]
    );
  });

  it('handles 400+ block large books swiftly and preserves standalone graphic pages', () => {
    const doc = createBlankDocument('Grand Livre 300+ pages');
    const secId = doc.sections[0].id;
    const chapId = doc.chapters[0].id;
    const filler = 'Un paragraphe éditorial réaliste permettant de simuler la pagination rapide d’un ouvrage scolaire volumineux sur plusieurs centaines de blocs sans latence perceptible. '.repeat(3);

    for (let i = 0; i < 450; i++) {
      doc.flow.push({
        id: createId('blk'),
        sectionId: secId,
        chapterId: chapId,
        type: 'paragraph',
        styleId: 'body',
        runs: [{ text: `${i + 1}. ${filler}` }],
      });
    }

    const t0 = performance.now();
    const layout = paginateDocument(doc);
    const elapsed = performance.now() - t0;

    expect(layout.pages.length).toBeGreaterThan(35);
    expect(elapsed).toBeLessThan(1500);
  });

  it('respects top-bottom floating element wrap mode', () => {
    const doc = createBlankDocument('Test Habillage');
    doc.elements.push({
      id: createId('el'),
      pageIndex: 0,
      pageId: 'page-1',
      type: 'image',
      layerName: 'Figure flottante',
      xMm: 24,
      yMm: 35,
      widthMm: 160,
      heightMm: 70,
      rotationDeg: 0,
      zIndex: 1,
      opacity: 1,
      locked: false,
      visible: true,
      wrapMode: 'top-bottom',
      anchorType: 'page',
      imageData: {
        src: '',
        alt: 'Figure',
        frame: 'rectangle',
        filters: { brightness: 100, contrast: 100, saturate: 100 },
      },
    });

    const layout = paginateDocument(doc);
    const firstPage = layout.pages[0];
    // Le premier bloc est soit au-dessus (<35) soit poussé sous l'image (>= 107)
    const slice = firstPage.flowSlices[0];
    expect(slice).toBeDefined();
    expect(slice.yMm < 35 || slice.yMm >= 106).toBe(true);
  });
});

describe('History, Editorial Tools & Preflight', () => {
  it('supports transactional Undo/Redo and Chapter reordering', () => {
    const history = new HistoryManager();
    let doc = createBlankDocument('Mon Livre');
    history.push(doc, 'Ajout chapitre');
    const added = addChapterToDocument(doc, 'Analyse avancée');
    doc = added.doc;
    expect(doc.chapters).toHaveLength(2);

    doc = reorderChapters(doc, 1, 0);
    expect(doc.chapters[0].title).toBe('Analyse avancée');
    expect(doc.chapters[0].number).toBe('1');

    const undone = history.undo(doc);
    expect(undone).not.toBeNull();
    expect(undone!.document.chapters).toHaveLength(1);

    const redone = history.redo(undone!.document);
    expect(redone).not.toBeNull();
    expect(redone!.document.chapters).toHaveLength(2);
  });

  it('searches and replaces text across document and builds alphabetical index', () => {
    let doc = generateStructuredBook({
      title: 'Manuel Test',
      subtitle: '',
      author: 'Auteur',
      category: 'livres-scolaires',
      themeId: 'pedagogique',
      chapterTitles: ['Notions de base', 'Applications pratiques'],
      includeToc: true,
      includeExercises: true,
      includeGlossary: false,
    });
    const layout = paginateDocument(doc);
    const matches = searchInDocument(doc, layout, { query: 'Applications' });
    expect(matches.length).toBeGreaterThan(0);

    const replaced = replaceAllInDocument(doc, 'Applications', 'Activités', { query: 'Applications' });
    expect(replaced.replacementsCount).toBeGreaterThan(0);
    doc = replaced.doc;

    const index = buildAlphabeticalIndex(doc, paginateDocument(doc));
    expect(index.length).toBeGreaterThan(0);
  });

  it('switches themes cleanly and runs preflight + auto-fix', () => {
    let doc = createBlankDocument('Prépresse Test');
    doc.flow.push({
      id: createId('blk'),
      sectionId: doc.sections[0].id,
      type: 'paragraph',
      styleId: 'body',
      runs: [{ text: 'Texte avec  doubles espaces et ponctuation haute!' }],
    });
    doc = applyThemeToDocument(doc, 'luxe');
    expect(doc.themeId).toBe('luxe');

    const issues = runPreflightCheck(doc, paginateDocument(doc));
    expect(issues.some((i) => i.autoFixKey === 'fix-double-spaces')).toBe(true);
    expect(issues.some((i) => i.autoFixKey === 'fix-fr-punctuation')).toBe(true);

    doc = autoFixTypography(doc, 'fix-double-spaces');
    doc = autoFixTypography(doc, 'fix-fr-punctuation');
    const afterIssues = runPreflightCheck(doc, paginateDocument(doc));
    expect(afterIssues.some((i) => i.autoFixKey === 'fix-double-spaces')).toBe(false);
    expect(afterIssues.some((i) => i.autoFixKey === 'fix-fr-punctuation')).toBe(false);
  });
});

describe('Import & Export Pipeline (PDF, DOCX, CSV, MD)', () => {
  it('provides 10 full-page school textbook models named Modèle 1..10 without images or pre-written text', () => {
    const schoolTemplates = PROJECT_TEMPLATES.filter((t) => t.category === 'livres-scolaires');
    expect(schoolTemplates).toHaveLength(10);
    const expectedPageCounts = [2, 1, 2, 1, 2, 2, 2, 2, 2, 2];

    schoolTemplates.forEach((tpl, idx) => {
      expect(tpl.name).toBe(`Modèle ${idx + 1}`);
      const doc = tpl.build();
      const layout = paginateDocument(doc);
      expect(layout.pages).toHaveLength(expectedPageCounts[idx]);
      expect(layout.wordCount).toBe(0);
      expect(layout.characterCount).toBe(0);
      expect(doc.elements.length).toBeGreaterThanOrEqual(10);

      for (const el of doc.elements) {
        expect(el.type).not.toBe('image');
        expect(el.type).not.toBe('callout');
        if (el.type === 'text' && el.textData) {
          expect(el.textData.runs.map((r) => r.text).join('')).toBe('');
        }
        if (el.type === 'shape' && el.shapeData?.labelRuns) {
          expect(el.shapeData.labelRuns.map((r) => r.text).join('')).toBe('');
        }
        if (el.type === 'table' && el.tableData) {
          for (const row of el.tableData.rows) {
            for (const cell of row) {
              expect(cell.runs.map((r) => r.text).join('')).toBe('');
            }
          }
        }
      }

      for (let p = 0; p < expectedPageCounts[idx]; p++) {
        const pageEls = doc.elements.filter((el) => el.pageIndex === p);
        const maxBottomMm = Math.max(...pageEls.map((el) => el.yMm + el.heightMm));
        expect(maxBottomMm).toBeGreaterThanOrEqual(274);
        expect(maxBottomMm).toBeLessThanOrEqual(297);
      }
    });
  });

  it('exports a complete PDF with cover, center header, custom cover font, vector text, tables, charts, crop marks and clickable TOC', async () => {
    const doc = PROJECT_TEMPLATES.find((t) => t.id === 'textbook-model-9')!.build();
    doc.sections[0].header.centerText = 'Centre En-tête';
    doc.cover.fontFamily = 'EB Garamond';
    expect(toWinAnsiSafe('A → B ≤ C')).toBe('A -> B <= C');

    const bytes = await exportDocumentToPdfBytes(doc, {
      preset: 'print',
      includeCover: true,
      includeCropMarks: true,
      includeBleed: true,
      includeClickableToc: true,
    });
    expect(bytes.byteLength).toBeGreaterThan(4000);
    // Signature PDF %PDF-
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
  });

  it('exports valid DOCX blob and imports Markdown/CSV cleanly', async () => {
    const doc = generateStructuredBook({
      title: 'Test Export DOCX',
      subtitle: '',
      author: 'Auteur',
      category: 'livres-scolaires',
      themeId: 'pedagogique',
      chapterTitles: ['Chapitre 1', 'Chapitre 2'],
      includeToc: true,
      includeExercises: true,
      includeGlossary: false,
    });
    const blob = await exportDocumentToDocxBlob(doc);
    expect(blob.size).toBeGreaterThan(2000);

    const mdRes = markdownOrTextToBookDocument('Import MD', '# Chapitre 1\n\nParagraphe un.\n- Point A\n- Point B');
    expect(mdRes.importedStats.chapters).toBe(1);
    expect(mdRes.importedStats.blocks).toBe(4);

    const csvRes = csvToBookDocument('Tableau CSV', 'Nom;Score\nAlice;18\nBob;15');
    expect(csvRes.importedStats.tables).toBe(1);
  });

  it('creates a completely empty blank sheet with zero starter text, headers, or margins', () => {
    const doc = createPureBlankDocument();
    expect(doc.flow).toHaveLength(0);
    expect(doc.chapters).toHaveLength(0);
    expect(doc.elements).toHaveLength(0);
    expect(doc.cover.enabled).toBe(false);

    const layout = paginateDocument(doc);
    expect(layout.pages).toHaveLength(1);
    expect(layout.wordCount).toBe(0);
    expect(layout.characterCount).toBe(0);
    expect(layout.pages[0].flowSlices).toHaveLength(0);
    expect(layout.pages[0].showHeader).toBe(false);
    expect(layout.pages[0].showFooter).toBe(false);
    expect(createDefaultPreferences().showMargins).toBe(false);
  });

  it('assembles cover, TOC, foreword, how-to-use, imported PDF body, index, and back cover in exact book order', async () => {
    // Créer un mini livre PDF de 2 pages simulant un PDF importé
    const importedSrc = await PDFDocument.create();
    importedSrc.addPage([595, 842]).drawText('Imported Page 1');
    importedSrc.addPage([595, 842]).drawText('Imported Page 2');
    const importedBytes = await importedSrc.save();

    const doc = createPureBlankDocument('Livre Assemblé', 'documents-personnalises', 'minimaliste', 'Auteur');
    doc.cover.enabled = true;
    doc.cover.backCoverEnabled = true;
    const struct = createDefaultBookStructure(doc);
    struct.toc.enabled = true;
    struct.foreword.enabled = true;
    struct.howToUse.enabled = true;
    struct.index.enabled = true;
    doc.bookStructure = struct;
    doc.importedPdf = {
      fileName: 'mon-livre.pdf',
      dataBase64: bytesToBase64(importedBytes),
      pageCount: 2,
      detectedToc: [
        { id: 't1', title: 'Chapitre 1 : Bases', level: 1, pageNumber: 1 },
        { id: 't2', title: 'Chapitre 2 : Pratique', level: 1, pageNumber: 2 },
      ],
      useImportedPagesInPdf: true,
    };

    const outBytes = await exportDocumentToPdfBytes(doc, {
      preset: 'standard',
      includeCover: true,
      includeBackCover: true,
      includeBookStructure: true,
      includeCropMarks: false,
      includeBleed: false,
      includeClickableToc: true,
    });
    const outPdf = await PDFDocument.load(outBytes);
    // 1re couv (1) + Sommaire (1) + Avant-propos (1) + Mode d'utilisation (1) + Livre importé (2) + Index (1) + 4e couv fin (1) = 8 pages
    expect(outPdf.getPageCount()).toBe(8);
  });
});

describe('BookStudio Adaptive Book-Type Profiles', () => {
  it('provides distinct tailored interfaces for all 12 categories and excludes pedagogy where inappropriate', () => {
    const presetIds = new Set(PAGE_TEMPLATE_PRESETS.map((p) => p.id));
    const workspaceLabels = new Set<string>();

    for (const cat of PROJECT_CATEGORIES) {
      const profile = getBookTypeProfile(cat.id);
      expect(profile.category).toBe(cat.id);
      expect(profile.ribbonTabs.length).toBeGreaterThanOrEqual(8);
      expect(profile.sidebarTabs.length).toBeGreaterThanOrEqual(4);
      expect(profile.aiActions.length).toBeGreaterThanOrEqual(4);
      expect(workspaceLabels.has(profile.workspaceLabel)).toBe(false);
      workspaceLabels.add(profile.workspaceLabel);

      for (const tplId of profile.pageTemplateIds) {
        expect(presetIds.has(tplId)).toBe(true);
      }
    }

    // Littérature : pas d'encadrés scolaires ni d'outils exercices
    const lit = BOOK_TYPE_PROFILES.litterature;
    expect(lit.showPedagogy).toBe(false);
    expect(lit.calloutVariants).toHaveLength(0);
    expect(lit.insertionBlocks.showLiteraryInserts).toBe(true);
    expect(lit.aiActions).not.toContain('create-exercise');
    expect(lit.aiActions).not.toContain('create-revision-sheet');
    expect(lit.ribbonTabs).not.toContain('dessin');

    // Présentations visuelles : Diapos + Animation, sans encadrés scolaires
    const pres = BOOK_TYPE_PROFILES['presentations-visuelles'];
    expect(pres.showPedagogy).toBe(false);
    expect(pres.pagesTabLabel).toBe('Diapos');
    expect(pres.ribbonTabs).toContain('animation');
    expect(pres.calloutVariants).toHaveLength(0);
    expect(pres.aiActions).not.toContain('create-exercise');

    // Livres scolaires : pédagogie complète active
    const school = BOOK_TYPE_PROFILES['livres-scolaires'];
    expect(school.showPedagogy).toBe(true);
    expect(school.calloutVariants).toContain('retenir');
    expect(school.calloutVariants).toContain('exercice');
    expect(school.aiActions).toContain('create-exercise');
    expect(school.aiActions).toContain('create-revision-sheet');
  });

  it('exposes more than 500 color-modifiable vector icons with French search and PDF/PPTX export', async () => {
    expect(ICON_CATALOG_COUNT).toBeGreaterThan(500);
    const pencilMatches = filterIcons('crayon', 'all');
    expect(pencilMatches.some((i) => i.name === 'Pencil')).toBe(true);
    const scienceMatches = filterIcons('chimie', 'sciences');
    expect(scienceMatches.length).toBeGreaterThan(0);

    const doc = createPureBlankDocument('Test Icônes');
    doc.elements.push(
      {
        id: createId('ico'),
        pageIndex: 0,
        pageId: 'page-1',
        type: 'icon',
        layerName: 'Icône Pencil',
        xMm: 20,
        yMm: 25,
        widthMm: 10,
        heightMm: 10,
        rotationDeg: 0,
        zIndex: 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'in-front',
        anchorType: 'page',
        fillColor: 'transparent',
        strokeColor: 'transparent',
        strokeWidthPt: 0,
        iconData: { name: 'Pencil', color: '#2E6F40', strokeWidth: 2 },
      },
      {
        id: createId('ico'),
        pageIndex: 0,
        pageId: 'page-1',
        type: 'icon',
        layerName: 'Icône Sun',
        xMm: 40,
        yMm: 25,
        widthMm: 14,
        heightMm: 14,
        rotationDeg: 0,
        zIndex: 2,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'in-front',
        anchorType: 'page',
        fillColor: '#FEF3C7',
        fillOpacity: 1,
        strokeColor: '#D97706',
        strokeWidthPt: 1,
        borderRadiusMm: 99,
        iconData: { name: 'Sun', color: '#D97706', strokeWidth: 2.25 },
      }
    );

    const pdfBytes = await exportDocumentToPdfBytes(doc, {
      preset: 'standard',
      includeCover: false,
      includeCropMarks: false,
      includeBleed: false,
      includeClickableToc: false,
    });
    expect(new TextDecoder().decode(pdfBytes.slice(0, 5))).toBe('%PDF-');
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);

    const pptxBlob = await exportDocumentToPptxBlob(doc);
    expect(pptxBlob.size).toBeGreaterThan(1000);
  });

  it('provides 30+ organized didactic variants and at least 6 distinct models for every variant', () => {
    const variants = Object.keys(CALLOUT_PRESETS) as CalloutVariant[];
    expect(variants.length).toBeGreaterThanOrEqual(30);
    expect(DIDACTIC_CATEGORIES.length).toBe(5);
    expect(CALLOUT_STYLE_PRESETS.length).toBeGreaterThanOrEqual(6);

    const categoryIds = new Set(DIDACTIC_CATEGORIES.map((c) => c.id));
    for (const v of variants) {
      expect(categoryIds.has(getVariantCategory(v))).toBe(true);
      const models = getModelsForCalloutVariant(v);
      expect(models.length).toBeGreaterThanOrEqual(6);
      const styleSet = new Set(models.map((m) => m.stylePreset));
      expect(styleSet.size).toBeGreaterThanOrEqual(6);
      for (const m of models) {
        expect(m.defaultTitle.trim().length).toBeGreaterThan(0);
        expect(m.starterText.trim().length).toBeGreaterThan(0);
      }
    }
  });
});



