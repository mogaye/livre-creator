import { describe, expect, it } from 'vitest';
import { createBlankDocument, createDefaultPreferences, createId } from '../model/defaults';
import { FONT_PAIRINGS } from '../themes/themes';
import {
  applyFontPairingToDocument,
  paletteFromTheme,
  updateBookPaletteAndPropagate,
} from '../editorial/editorialTools';
import { applyPrintProfileToDocument, PRINT_PROFILES } from '../export/printProfiles';
import { exportDocumentToEpubBlob, exportDocumentToEpubBytes } from '../export/epubExporter';

describe('BookStudio Editorial Enhancements', () => {
  it('applies curated Google Font pairings to headings, body and cover', () => {
    const doc = createBlankDocument('Essai typographique');
    const pairing = FONT_PAIRINGS.find((p) => p.id === 'presse-magazine') ?? FONT_PAIRINGS[0];
    const updated = applyFontPairingToDocument(doc, pairing);

    expect(updated.styles['heading-1']?.fontFamily).toBe(pairing.headingCssFamily);
    expect(updated.styles['heading-2']?.fontFamily).toBe(pairing.headingCssFamily);
    expect(updated.styles['heading-3']?.fontFamily).toBe(pairing.headingCssFamily);
    expect(updated.styles['heading-4']?.fontFamily).toBe(pairing.headingCssFamily);
    expect(updated.styles.subtitle?.fontFamily).toBe(pairing.headingCssFamily);
    expect(updated.styles.body?.fontFamily).toBe(pairing.bodyCssFamily);
    expect(updated.styles.quote?.fontFamily).toBe(pairing.bodyCssFamily);
    expect(updated.cover.fontFamily).toBe(pairing.headingCssFamily);
  });

  it('propagates bookPalette changes across styles, chapters, cover, pageDesign and matching elements', () => {
    const base = createBlankDocument('Livre Palette');
    const initialPalette = paletteFromTheme(base.themeId);
    const elementId = createId('el');
    base.bookPalette = initialPalette;
    base.sections[0].pageDesign = {
      enabled: true,
      presetId: 'test-design',
      name: 'Design test',
      category: 'classique',
      cornerStyle: 'none',
      topRuleStyle: 'solid',
      bottomRuleStyle: 'solid',
      sideAccent: 'none',
      headerBadgeStyle: 'clean-caps',
      footerNumberStyle: 'minimal-rule',
      motif: 'none',
      primaryColor: initialPalette.primary,
      secondaryColor: initialPalette.secondary,
      accentColor: initialPalette.accent,
      textColor: '#1E293B',
      headerText: '{chapterTitle}',
      showPageNumber: true,
      evenOddMirror: false,
    };
    base.elements.push({
      id: elementId,
      pageIndex: 0,
      pageId: 'page-1',
      type: 'shape',
      layerName: 'Forme palette',
      xMm: 20,
      yMm: 30,
      widthMm: 40,
      heightMm: 20,
      rotationDeg: 0,
      zIndex: 1,
      opacity: 1,
      locked: false,
      visible: true,
      wrapMode: 'top-bottom',
      anchorType: 'page',
      fillColor: initialPalette.softSurface,
      strokeColor: initialPalette.primary,
      strokeWidthPt: 1,
    });

    const nextPalette = {
      primary: '#7C2D12',
      secondary: '#9A3412',
      accent: '#EA580C',
      softSurface: '#FFF7ED',
    };
    const propagated = updateBookPaletteAndPropagate(base, nextPalette);

    expect(propagated.bookPalette).toEqual(nextPalette);
    expect(propagated.styles['heading-1']?.color).toBe(nextPalette.primary);
    expect(propagated.cover.primaryColor).toBe(nextPalette.primary);
    expect(propagated.cover.accentColor).toBe(nextPalette.accent);
    expect(propagated.sections[0].pageDesign?.primaryColor).toBe(nextPalette.primary);
    expect(propagated.sections[0].pageDesign?.accentColor).toBe(nextPalette.accent);

    const updatedEl = propagated.elements.find((e) => e.id === elementId);
    expect(updatedEl?.fillColor).toBe(nextPalette.softSurface);
    expect(updatedEl?.strokeColor).toBe(nextPalette.primary);
  });

  it('applies print profiles (KDP, Lulu, Poche) with dimensions, margins, bleed and safety zones', () => {
    const doc = createBlankDocument('Roman Imprimé');
    expect(PRINT_PROFILES.length).toBeGreaterThanOrEqual(5);

    const kdpDoc = applyPrintProfileToDocument(doc, 'kdp-6x9');
    expect(kdpDoc.sections[0].format).toBe('TRADE_6X9');
    expect(kdpDoc.sections[0].customWidthMm).toBe(152.4);
    expect(kdpDoc.sections[0].customHeightMm).toBe(228.6);
    expect(kdpDoc.sections[0].bleedMm).toBe(3.2);
    expect(kdpDoc.sections[0].safetyMarginMm).toBe(6.4);
    expect(kdpDoc.sections[0].mirrorMargins).toBe(true);
    expect(kdpDoc.sections[0].orientation).toBe('portrait');

    const pocheDoc = applyPrintProfileToDocument(kdpDoc, 'poche-11x18');
    expect(pocheDoc.sections[0].format).toBe('POCHE');
    expect(pocheDoc.sections[0].margins.inner).toBe(15);
    expect(pocheDoc.sections[0].margins.outer).toBe(12);
  });

  it('exports a valid uncompressed EPUB 3 ZIP archive with mimetype first, OPF, nav and footnotes', async () => {
    const doc = createBlankDocument('Guide Numérique');
    const firstBlockId = doc.flow[0]?.id ?? 'blk-1';
    doc.footnotes = [
      { id: 'fn-1', number: 1, text: 'Source vérifiée en édition numérique.', blockId: firstBlockId },
    ];
    doc.flow.push({
      id: createId('blk'),
      sectionId: doc.sections[0].id,
      chapterId: doc.chapters[0]?.id,
      type: 'callout',
      styleId: 'callout',
      runs: [{ text: 'Point clé à retenir.' }],
      callout: { variant: 'definition', title: 'Définition', stylePreset: 'classic' },
    });

    const bytes = exportDocumentToEpubBytes(doc);
    // Signature ZIP locale PK\x03\x04
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    // Première entrée non compressée : mimetype + application/epub+zip
    const asciiView = new TextDecoder('latin1').decode(bytes);
    const utf8View = new TextDecoder('utf-8').decode(bytes);
    expect(asciiView.slice(30, 38)).toBe('mimetype');
    expect(asciiView.slice(38, 58)).toBe('application/epub+zip');

    // Contenu EPUB 3 requis
    expect(utf8View).toContain('META-INF/container.xml');
    expect(utf8View).toContain('OEBPS/content.opf');
    expect(utf8View).toContain('OEBPS/nav.xhtml');
    expect(utf8View).toContain('OEBPS/styles.css');
    expect(utf8View).toContain('Guide Numérique');
    expect(utf8View).toContain('Source vérifiée en édition numérique.');
    expect(utf8View).toContain('Point clé à retenir.');

    const blob = await exportDocumentToEpubBlob(doc);
    expect(blob.type).toBe('application/epub+zip');
    expect(blob.size).toBe(bytes.length);
  });

  it('initializes guide and preflight overlay preferences safely', () => {
    const prefs = createDefaultPreferences();
    expect(prefs.showPreflightOverlay).toBe(false);
    expect(prefs.guides).toEqual({ xMm: [], yMm: [] });
  });
});
