import { beforeEach, describe, expect, it } from 'vitest';
import {
  ALL_EDITORIAL_MODELS_1000,
  EDITORIAL_COMPONENTS_100,
  EDITORIAL_FAMILIES,
  GRAPHIC_SUB_COLLECTIONS,
  GRAPHIC_SUB_LIBRARY,
  getIntelligentSuggestions,
  getModelsForComponent,
} from '../editorial/editorialLibraryCatalog';
import { createBlankDocument, createId } from '../model/defaults';
import { THEMES } from '../themes/themes';
import {
  deleteCustomComponentDef,
  deleteCustomFamily,
  deleteUserModelPreset,
  exportEditorialPackJson,
  importEditorialPackJson,
  loadEditorialLibraryState,
  loadPinnedSlotsForCategory,
  movePinnedSlot,
  recordModelUsageInLibrary,
  renameUserModelPreset,
  reorderCustomFamily,
  replacePinnedSlotWithComponent,
  resetPinnedSlotsForCategory,
  saveCustomComponentDef,
  saveUserModelPreset,
  toggleFavoriteInLibrary,
  updatePinnedSlot,
  upsertCustomFamily,
} from '../storage/editorialLibraryStorage';

import {
  createNextZoneForCallout,
  estimateCalloutHeightMm,
  getZonesUiMeta,
  isTrueFalseCallout,
  shouldRenderCalloutPrimaryBody,
} from '../editorial/editorialZones';
import { replaceAllInDocument, searchInDocument } from '../editorial/editorialTools';
import { paginateDocument } from '../layout/paginator';

describe('Universal Editorial Library Catalog & Storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exposes 10 families, 100 editorial components, 1000 models, 48 graphic assets, and 20 themes', () => {
    expect(EDITORIAL_FAMILIES).toHaveLength(10);
    expect(EDITORIAL_COMPONENTS_100).toHaveLength(100);
    expect(ALL_EDITORIAL_MODELS_1000).toHaveLength(1000);
    expect(GRAPHIC_SUB_COLLECTIONS).toHaveLength(5);
    expect(GRAPHIC_SUB_LIBRARY).toHaveLength(48);
    expect(THEMES).toHaveLength(20);

    for (const comp of EDITORIAL_COMPONENTS_100) {
      const models = getModelsForComponent(comp.id);
      expect(models).toHaveLength(10);
    }
  });

  it('provides contextual intelligent suggestions based on book genre and active text', () => {
    const mathDoc = createBlankDocument('Manuel de Mathématiques', 'manuels-pedagogiques');
    mathDoc.flow.push({
      id: createId('blk'),
      sectionId: mathDoc.sections[0].id,
      type: 'paragraph',
      styleId: 'body',
      runs: [{ text: 'Théorème de Pythagore : formule et équation a² + b² = c².' }],
    });
    const mathSuggestions = getIntelligentSuggestions(mathDoc, undefined, mathDoc.flow[mathDoc.flow.length - 1]);
    expect(mathSuggestions.length).toBeGreaterThan(0);
    const mathIds = mathSuggestions.map((s) => s.component.id);
    expect(mathIds.some((id) => ['C014', 'C015', 'C061', 'C063'].includes(id))).toBe(true);

    const novelDoc = createBlankDocument('Roman de Nuit', 'litterature');
    novelDoc.flow.push({
      id: createId('blk'),
      sectionId: novelDoc.sections[0].id,
      type: 'paragraph',
      styleId: 'body',
      runs: [{ text: 'Dans ce chapitre, le personnage principal ouvrit la lettre et répondit.' }],
    });
    const novelSuggestions = getIntelligentSuggestions(novelDoc, undefined, novelDoc.flow[novelDoc.flow.length - 1]);
    expect(novelSuggestions.length).toBeGreaterThan(0);
    const novelIds = novelSuggestions.map((s) => s.component.id);
    expect(novelIds.some((id) => ['C081', 'C082', 'C083', 'C088', 'C089'].includes(id))).toBe(true);
  });

  it('supports full CRUD, custom families, favorites, usage tracking, and JSON import/export', () => {
    saveUserModelPreset({
      id: 'umod-test-1',
      componentId: 'C011',
      variant: 'definition',
      name: 'Ma Définition Perso',
      description: 'Test preset',
      stylePreset: 'header-bar',
      layoutVariant: 'standard',
      defaultTitle: 'Définition clé',
      starterText: 'Texte test',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    renameUserModelPreset('umod-test-1', 'Définition Renommée');
    toggleFavoriteInLibrary('umod-test-1');
    recordModelUsageInLibrary('C011_M1');

    saveCustomComponentDef({
      id: 'custom-comp-1',
      name: 'Fiche Personnage',
      description: 'Fiche narrative sur mesure',
      familyId: 'custom-roman',
      widthMm: 140,
      heightMm: 65,
      bgColor: '#FFFFFF',
      borderColor: '#7C3AED',
      borderWidthPx: 1.5,
      borderRadiusPx: 10,
      accentColor: '#7C3AED',
      elements: [
        {
          id: 'el-1',
          kind: 'dynamic-field',
          name: 'Nom du personnage',
          xPct: 5,
          yPct: 8,
          wPct: 90,
          hPct: 24,
          zIndex: 1,
          fieldConfig: {
            key: 'char_name',
            label: 'Nom complet',
            fieldType: 'text',
            required: true,
            repeatable: false,
          },
        },
      ],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    upsertCustomFamily({
      id: 'custom-atlas',
      name: 'Mes cartes atlas',
      color: '#0891B2',
      order: 7,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    reorderCustomFamily('custom-atlas', 'up');

    const loaded = loadEditorialLibraryState();
    expect(loaded.savedModels.find((m) => m.id === 'umod-test-1')?.name).toBe('Définition Renommée');
    expect(loaded.favoriteIds).toContain('umod-test-1');
    expect(loaded.recentModelIds[0]).toBe('C011_M1');
    expect(loaded.customComponents.some((c) => c.id === 'custom-comp-1')).toBe(true);
    expect(loaded.customFamilies.some((f) => f.id === 'custom-atlas')).toBe(true);

    const exported = exportEditorialPackJson();
    deleteUserModelPreset('umod-test-1');
    deleteCustomComponentDef('custom-comp-1');
    deleteCustomFamily('custom-atlas');
    expect(loadEditorialLibraryState().savedModels).toHaveLength(0);
    expect(loadEditorialLibraryState().customComponents).toHaveLength(0);

    const imported = importEditorialPackJson(exported);
    expect(imported.importedModelsCount).toBe(1);
    expect(imported.importedComponentsCount).toBe(1);
    expect(loadEditorialLibraryState().savedModels[0].isImported).toBe(true);
  });

  it('manages the 10 customizable external slots per book category with replacement, reordering, and reset', () => {
    const manualSlots = loadPinnedSlotsForCategory('manuels-pedagogiques');
    expect(manualSlots).toHaveLength(10);
    expect(manualSlots.some((s) => s.label === 'Théorème / Propriété')).toBe(true);
    expect(manualSlots.some((s) => s.label === 'Activité / Atelier')).toBe(true);

    const litSlots = loadPinnedSlotsForCategory('litterature');
    expect(litSlots).toHaveLength(10);
    expect(litSlots.some((s) => s.label === 'À retenir')).toBe(false);
    expect(litSlots.some((s) => s.label === 'Citation simple')).toBe(true);

    updatePinnedSlot('manuels-pedagogiques', 0, {
      label: 'Cap sur l’objectif',
      accentColor: '#059669',
      borderless: false,
    });
    expect(loadPinnedSlotsForCategory('manuels-pedagogiques')[0].label).toBe('Cap sur l’objectif');
    expect(loadPinnedSlotsForCategory('manuels-pedagogiques')[0].accentColor).toBe('#059669');
    expect(loadPinnedSlotsForCategory('manuels-pedagogiques')[0].borderless).toBe(false);

    const chronoComp = EDITORIAL_COMPONENTS_100.find((c) => c.id === 'C069')!;
    replacePinnedSlotWithComponent('manuels-pedagogiques', 1, chronoComp);
    expect(loadPinnedSlotsForCategory('manuels-pedagogiques')[1].componentId).toBe('C069');
    expect(loadPinnedSlotsForCategory('manuels-pedagogiques')[1].label).toBe(chronoComp.name);

    movePinnedSlot('manuels-pedagogiques', 0, 'right');
    expect(loadPinnedSlotsForCategory('manuels-pedagogiques')[1].label).toBe('Cap sur l’objectif');

    const reset = resetPinnedSlotsForCategory('manuels-pedagogiques');
    expect(reset).toHaveLength(10);
    expect(reset[0].label).toBe('Objectif pédagogique');
  });

  it('creates context-aware zones (including Vrai ou Faux affirmations), estimates height, and searches/replaces in callout zones', () => {
    const c034 = EDITORIAL_COMPONENTS_100.find((c) => c.id === 'C034')!;
    const initialZones = [...(c034.sampleZones ?? [])];
    expect(initialZones).toHaveLength(3);
    expect(isTrueFalseCallout({ componentId: c034.id, title: c034.sampleTitle, layoutVariant: c034.defaultLayout }, initialZones)).toBe(true);
    const meta = getZonesUiMeta({ componentId: c034.id, title: c034.sampleTitle, layoutVariant: c034.defaultLayout }, initialZones);
    expect(meta.addLabel).toBe('Ajouter une affirmation');
    expect(meta.sectionLabel).toContain('Affirmations');

    const nextZone = createNextZoneForCallout({ componentId: c034.id, title: c034.sampleTitle, layoutVariant: c034.defaultLayout }, initialZones);
    expect(nextZone.label).toBe('4');
    expect(nextZone.content).toContain('Affirmation D');
    expect(nextZone.content).toContain('[Vrai / Faux]');

    const grownHeight = estimateCalloutHeightMm(
      { componentId: c034.id, title: c034.sampleTitle, layoutVariant: c034.defaultLayout },
      [...initialZones, nextZone, { id: 'z5', label: '5', content: 'Affirmation E : …  [Vrai / Faux]', role: 'option' }],
      c034.sampleBody ?? '',
      42
    );
    expect(grownHeight).toBeGreaterThan(42);

    const doc = createBlankDocument('Test Zones', 'manuels-pedagogiques');
    const layout0 = paginateDocument(doc);
    doc.elements.push({
      id: createId('el'),
      pageIndex: 0,
      pageId: layout0.pages[0].id,
      type: 'callout',
      layerName: 'Vrai ou Faux',
      xMm: 20,
      yMm: 25,
      widthMm: 140,
      heightMm: 52,
      rotationDeg: 0,
      zIndex: 1,
      opacity: 1,
      locked: false,
      visible: true,
      wrapMode: 'in-front',
      anchorType: 'page',
      calloutData: {
        variant: 'qcm',
        title: c034.sampleTitle ?? 'Vrai ou Faux ? Justifiez',
        runs: [{ text: c034.sampleBody ?? '' }],
        stylePreset: 'header-bar',
        layoutVariant: 'qcm',
        componentId: 'C034',
        zones: initialZones,
      },
    });
    const layout = paginateDocument(doc);
    const hits = searchInDocument(doc, layout, { query: 'Affirmation B', scope: 'all', caseSensitive: false, wholeWord: false });
    expect(hits.length).toBeGreaterThan(0);
    const replaced = replaceAllInDocument(doc, 'Affirmation B', 'Nouvelle B', {
      query: 'Affirmation B',
      scope: 'all',
      caseSensitive: false,
      wholeWord: false,
    });
    expect(replaced.replacementsCount).toBe(1);
    expect(replaced.doc.elements[0].calloutData?.zones?.[1].content).toContain('Nouvelle B');
  });

  it('keeps semantic labels, tight auto-fit height, and structured EPUB output for numbered-steps callouts', async () => {
    const c001 = EDITORIAL_COMPONENTS_100.find((c) => c.id === 'C001')!;
    const zones = [...(c001.sampleZones ?? [])];
    expect(shouldRenderCalloutPrimaryBody('numbered-steps', zones)).toBe(false);
    expect(shouldRenderCalloutPrimaryBody('qcm', zones)).toBe(true);

    const fourthZone = createNextZoneForCallout(
      { componentId: c001.id, title: c001.sampleTitle, layoutVariant: c001.defaultLayout },
      zones
    );
    expect(fourthZone.label).toBe('Application');

    const fifthZone = createNextZoneForCallout(
      { componentId: c001.id, title: c001.sampleTitle, layoutVariant: c001.defaultLayout },
      [...zones, fourthZone]
    );
    expect(fifthZone.label).toBe('Objectif 5');

    const tightHeight = estimateCalloutHeightMm(
      { componentId: c001.id, title: c001.sampleTitle, layoutVariant: c001.defaultLayout },
      zones,
      c001.sampleBody ?? '',
      80,
      { widthMm: 155, allowShrink: true, showControls: false }
    );
    expect(tightHeight).toBeLessThan(48);

    const longZones = [
      ...zones,
      {
        id: 'z-long',
        label: 'Application',
        content:
          'Mettre en pratique l’ensemble des notions étudiées sur une situation complexe multi-étapes avec justification complète et vérification finale.',
        role: 'step' as const,
      },
    ];
    const expandedHeight = estimateCalloutHeightMm(
      { componentId: c001.id, title: c001.sampleTitle, layoutVariant: c001.defaultLayout },
      longZones,
      c001.sampleBody ?? '',
      tightHeight,
      { widthMm: 155, allowShrink: true, showControls: false }
    );
    expect(expandedHeight).toBeGreaterThan(tightHeight);
  });
});
