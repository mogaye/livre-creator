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
  recordModelUsageInLibrary,
  renameUserModelPreset,
  reorderCustomFamily,
  saveCustomComponentDef,
  saveUserModelPreset,
  toggleFavoriteInLibrary,
  upsertCustomFamily,
} from '../storage/editorialLibraryStorage';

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
});
