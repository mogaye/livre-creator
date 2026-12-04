import { describe, expect, it, beforeEach } from 'vitest';
import { createBlankDocument, createPureBlankDocument } from '../model/defaults';
import { paginateDocument } from '../layout/paginator';
import {
  PAGE_DESIGN_PRESETS,
  PAGE_DESIGN_SAFE_BOUNDS,
  buildPageDesignConfigFromPreset,
  deleteCustomPageDesign,
  getAllPageDesignPresets,
  resolveEffectivePageDesign,
  saveCustomPageDesign,
} from '../editorial/pageDesigns';
import { exportDocumentToPdfBytes } from '../export/pdfExporter';

describe('Page Design Models (50+ creatable, flank-safe, top editable, bottom folio)', () => {
  beforeEach(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it('provides at least 100 distinct built-in page design presets with unique IDs and names', () => {
    expect(PAGE_DESIGN_PRESETS.length).toBeGreaterThanOrEqual(100);
    const ids = new Set(PAGE_DESIGN_PRESETS.map((p) => p.id));
    const names = new Set(PAGE_DESIGN_PRESETS.map((p) => p.name));
    expect(ids.size).toBe(PAGE_DESIGN_PRESETS.length);
    expect(names.size).toBe(PAGE_DESIGN_PRESETS.length);

    // Vérifier la grande diversité visuelle (multiples styles d'angles, filets, hauts et bas)
    expect(new Set(PAGE_DESIGN_PRESETS.map((p) => p.cornerStyle)).size).toBeGreaterThanOrEqual(20);
    expect(new Set(PAGE_DESIGN_PRESETS.map((p) => p.topRuleStyle)).size).toBeGreaterThanOrEqual(12);
    expect(new Set(PAGE_DESIGN_PRESETS.map((p) => p.headerBadgeStyle)).size).toBeGreaterThanOrEqual(11);
    expect(new Set(PAGE_DESIGN_PRESETS.map((p) => p.footerNumberStyle)).size).toBeGreaterThanOrEqual(12);

    for (const preset of PAGE_DESIGN_PRESETS) {
      const cfg = buildPageDesignConfigFromPreset(preset);
      expect(cfg.enabled).toBe(true);
      expect(cfg.showPageNumber).toBe(true);
      expect(cfg.headerText.trim().length).toBeGreaterThan(0);
    }
  });

  it('does not eat into left/right writing flanks and keeps columns/margins identical when applied', () => {
    expect(PAGE_DESIGN_SAFE_BOUNDS.maxSideIntrusionMm).toBeLessThanOrEqual(6);

    const baseDoc = createBlankDocument('Manuel Test Flancs');
    const baseLayout = paginateDocument(baseDoc);
    const basePage = baseLayout.pages[0];
    const baseSlice = basePage.flowSlices[0];
    expect(baseSlice).toBeDefined();

    for (const preset of PAGE_DESIGN_PRESETS) {
      const styledDoc = structuredClone(baseDoc);
      styledDoc.sections[0].pageDesign = buildPageDesignConfigFromPreset(preset);
      const styledLayout = paginateDocument(styledDoc);
      const styledPage = styledLayout.pages[0];

      // Flancs gauche/droite (marges horizontales et largeur d'écriture) 100 % préservés
      expect(styledPage.leftMarginMm).toBe(basePage.leftMarginMm);
      expect(styledPage.rightMarginMm).toBe(basePage.rightMarginMm);
      expect(styledPage.flowSlices[0].xMm).toBe(baseSlice.xMm);
      expect(styledPage.flowSlices[0].widthMm).toBe(baseSlice.widthMm);
      // Garde une zone de sécurité haute/basse >= 11 mm
      expect(styledPage.flowSlices[0].yMm).toBeGreaterThanOrEqual(11);
    }
  });

  it('supports creating, saving, listing, and deleting custom creatable presets', () => {
    const baseCount = getAllPageDesignPresets().length;
    expect(baseCount).toBeGreaterThanOrEqual(50);

    const customPreset = {
      ...PAGE_DESIGN_PRESETS[0],
      id: 'custom-test-creable',
      name: 'Mon Modèle Créable Test',
      headerText: 'LEÇON {chapter} · {chapterTitle}',
      isCustom: true,
    };
    saveCustomPageDesign(customPreset);

    const afterSave = getAllPageDesignPresets();
    expect(afterSave.length).toBe(baseCount + 1);
    expect(afterSave[0].id).toBe('custom-test-creable');
    expect(afterSave[0].isCustom).toBe(true);

    deleteCustomPageDesign('custom-test-creable');
    expect(getAllPageDesignPresets().length).toBe(baseCount);
  });

  it('resolves per-page override over section design and exports valid PDF bytes', async () => {
    const doc = createPureBlankDocument('Livre Design PDF');
    doc.sections[0].pageDesign = buildPageDesignConfigFromPreset(PAGE_DESIGN_PRESETS[0]);
    const page1Override = buildPageDesignConfigFromPreset(PAGE_DESIGN_PRESETS[10]);
    doc.pageMetas[0] = {
      id: 'page-1',
      sectionId: doc.sections[0].id,
      pageDesignOverride: page1Override,
    };

    expect(resolveEffectivePageDesign(doc.sections[0], doc.pageMetas[0])?.presetId).toBe(
      PAGE_DESIGN_PRESETS[10].id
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
  });
});
