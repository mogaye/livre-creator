import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Heart,
  Layers,
  LayoutGrid,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  CalloutStylePreset,
  CustomComponentInstanceData,
  CustomEditorialComponentDef,
  EditorialFamilyId,
  EditorialStyleOverrides,
  PinnedExternalSlot,
  SavedUserModelPreset,
} from '../../core/model/types';
import { CALLOUT_PRESETS, createId } from '../../core/model/defaults';
import { CALLOUT_STYLE_PRESETS } from '../../core/editorial/didacticCatalog';
import {
  ALL_EDITORIAL_MODELS_1000,
  BOOK_GENRE_OPTIONS,
  detectBookGenreFromDoc,
  EDITORIAL_COMPONENTS_100,
  EDITORIAL_FAMILIES,
  getComponentById,
  getComponentForVariant,
  getIntelligentSuggestions,
  getModelsForComponent,
  GRAPHIC_SUB_COLLECTIONS,
  GRAPHIC_SUB_LIBRARY,
  type BookGenreKey,
  type ComponentComplexity,
  type EditorialComponentDef,
  type EditorialModelVariant,
  type GraphicSubAssetItem,
  type GraphicSubCollectionId,
} from '../../core/editorial/editorialLibraryCatalog';
import {
  deleteCustomComponentDef,
  deleteUserModelPreset,
  exportEditorialPackJson,
  importEditorialPackJson,
  loadEditorialLibraryState,
  loadPinnedSlotsForCategory,
  movePinnedSlot,
  recordModelUsageInLibrary,
  renameUserModelPreset,
  replacePinnedSlotWithComponent,
  replacePinnedSlotWithCustomComponent,
  resetPinnedSlotsForCategory,
  saveCustomComponentDef,
  saveUserModelPreset,
  toggleFavoriteInLibrary,
  updatePinnedSlot,
  type EditorialLibraryState,
} from '../../core/storage/editorialLibraryStorage';
import { getLucideIconComponent } from '../../core/editorial/iconLibrary';
import { useBookStudio } from '../../state/useBookStudio';
import {
  CalloutCardRenderer,
  CustomCompositionRenderer,
  ShapeSvgRenderer,
} from '../components/ElementRenderers';
import { EditorialPreCustomizePanel } from './EditorialPreCustomizePanel';
import { EditorialPreviewModal } from './EditorialPreviewModal';

type LibraryNavView =
  | 'families'
  | 'all-components'
  | 'recommended'
  | 'recent'
  | 'favorites'
  | 'my-models'
  | 'my-creations'
  | 'imported'
  | 'new'
  | 'graphic-elements';

type SortOrder = 'recommended' | 'most-used' | 'recent' | 'favorites' | 'alpha' | 'custom';

function downloadJsonFile(filename: string, jsonText: string): void {
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const DidacticBlocksModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    doc,
    layout,
    bookProfile,
    showAllTools,
    activePageIndex,
    selectedBlockId,
    didacticModalVariant,
    didacticModalInline,
    setDidacticModalInline,
    insertBlockAfter,
    addCanvasElement,
    openWorkshopModal,
    showToast,
  } = useBookStudio();

  const activePage = layout.pages[activePageIndex] ?? layout.pages[0];
  const activeSection = doc.sections.find((s) => s.id === activePage?.sectionId) ?? doc.sections[0];
  const selectedBlock = doc.flow.find((b) => b.id === selectedBlockId);
  const pageElemCount = activePage?.elements.length ?? 0;

  const detectedGenre = useMemo(() => detectBookGenreFromDoc(doc), [doc]);

  const initialComponent = useMemo<EditorialComponentDef>(() => {
    if (didacticModalVariant) {
      return getComponentForVariant(didacticModalVariant);
    }
    return EDITORIAL_COMPONENTS_100[0];
  }, [didacticModalVariant]);

  const [libState, setLibState] = useState<EditorialLibraryState>(() => loadEditorialLibraryState());
  const [navView, setNavView] = useState<LibraryNavView>('families');
  const [selectedFamilyFilter, setSelectedFamilyFilter] = useState<EditorialFamilyId | 'all'>('all');
  const [expandedFamilies, setExpandedFamilies] = useState<Record<string, boolean>>(() => ({
    [initialComponent.familyId]: true,
  }));
  const [selectedComponentId, setSelectedComponentId] = useState<string>(initialComponent.id);
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => getModelsForComponent(initialComponent.id)[0]?.id ?? ''
  );

  // Filtres & recherche avancée
  const [searchQuery, setSearchQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState<BookGenreKey | 'all'>('all');
  const [styleFilter, setStyleFilter] = useState<'all' | 'minimaliste' | 'illustre' | 'professionnel' | 'academique'>('all');
  const [complexityFilter, setComplexityFilter] = useState<'all' | ComponentComplexity>('all');
  const [imageFilter, setImageFilter] = useState<'all' | 'with' | 'without'>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('recommended');

  // Personnalisation avant insertion
  const [customTitle, setCustomTitle] = useState('');
  const [customBody, setCustomBody] = useState('');
  const [customAccentColor, setCustomAccentColor] = useState<string>('');
  const [withBorder, setWithBorder] = useState<boolean>(false);
  const [preCustomizeOpen, setPreCustomizeOpen] = useState<boolean>(false);
  const [preOverrides, setPreOverrides] = useState<EditorialStyleOverrides>({});
  const [previewModel, setPreviewModel] = useState<EditorialModelVariant | null>(null);

  // Mes modèles / Mes créations / Éléments graphiques
  const [renamingPresetId, setRenamingPresetId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [customFamilyFilter, setCustomFamilyFilter] = useState<string>('all');
  const [graphicCollection, setGraphicCollection] = useState<GraphicSubCollectionId | 'all'>('all');
  const [graphicColor, setGraphicColor] = useState<string>('#2563EB');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // Raccourcis affichés dehors (sélection active personnalisable)
  const [pinnedSlots, setPinnedSlots] = useState<PinnedExternalSlot[]>(() =>
    loadPinnedSlotsForCategory(doc.category)
  );
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);
  const [dockExpanded, setDockExpanded] = useState<boolean>(true);

  // Remplissage dynamique pour composant personnalisé
  const [pendingCustomComp, setPendingCustomComp] = useState<CustomEditorialComponentDef | null>(null);
  const [pendingFieldValues, setPendingFieldValues] = useState<Record<string, string>>({});

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const activeSlot = pinnedSlots[selectedSlotIdx] ?? pinnedSlots[0];

  const selectedComponent = useMemo(
    () => getComponentById(selectedComponentId),
    [selectedComponentId]
  );

  const componentModels = useMemo(
    () => getModelsForComponent(selectedComponent.id),
    [selectedComponent.id]
  );

  const highlightedModel = useMemo(
    () => componentModels.find((m) => m.id === selectedModelId) ?? componentModels[0],
    [componentModels, selectedModelId]
  );

  const filteredComponents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = EDITORIAL_COMPONENTS_100.filter((comp) => {
      if (selectedFamilyFilter !== 'all' && comp.familyId !== selectedFamilyFilter) return false;
      if (genreFilter !== 'all' && !comp.genres.includes(genreFilter)) return false;
      if (complexityFilter !== 'all' && comp.complexity !== complexityFilter) return false;
      if (imageFilter === 'with' && !comp.hasImage) return false;
      if (imageFilter === 'without' && comp.hasImage) return false;
      if (navView === 'new' && !comp.isNew) return false;

      if (!q) return true;
      const fam = EDITORIAL_FAMILIES.find((f) => f.id === comp.familyId);
      const overrideLabel =
        (!showAllTools && bookProfile.calloutLabelOverrides[comp.variant]) || '';
      const haystack = [
        comp.name,
        comp.description,
        comp.sampleTitle,
        overrideLabel,
        fam?.name ?? '',
        fam?.shortName ?? '',
        ...comp.keywords,
        ...comp.genres,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sortOrder === 'alpha') {
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    } else if (sortOrder === 'most-used') {
      const scoreOf = (c: EditorialComponentDef) =>
        getModelsForComponent(c.id).reduce((sum, m) => sum + (libState.usageCounts[m.id] ?? 0), 0);
      sorted.sort((a, b) => scoreOf(b) - scoreOf(a));
    } else if (sortOrder === 'favorites') {
      const hasFav = (c: EditorialComponentDef) =>
        libState.favoriteIds.includes(c.id) ||
        getModelsForComponent(c.id).some((m) => libState.favoriteIds.includes(m.id));
      sorted.sort((a, b) => Number(hasFav(b)) - Number(hasFav(a)));
    } else if (sortOrder === 'recommended') {
      sorted.sort((a, b) => {
        const aMatch = a.genres.includes(detectedGenre) ? 1 : 0;
        const bMatch = b.genres.includes(detectedGenre) ? 1 : 0;
        if (bMatch !== aMatch) return bMatch - aMatch;
        return a.index - b.index;
      });
    }
    return sorted;
  }, [
    searchQuery,
    selectedFamilyFilter,
    genreFilter,
    complexityFilter,
    imageFilter,
    navView,
    sortOrder,
    showAllTools,
    bookProfile.calloutLabelOverrides,
    libState.usageCounts,
    libState.favoriteIds,
    detectedGenre,
  ]);

  const visibleComponentModels = useMemo(() => {
    let models = componentModels;
    if (styleFilter !== 'all') {
      const filtered = models.filter((m) => m.aestheticTag === styleFilter);
      if (filtered.length > 0) models = filtered;
    }
    if (sortOrder === 'favorites') {
      models = [...models].sort(
        (a, b) =>
          Number(libState.favoriteIds.includes(b.id)) - Number(libState.favoriteIds.includes(a.id))
      );
    } else if (sortOrder === 'most-used') {
      models = [...models].sort(
        (a, b) => (libState.usageCounts[b.id] ?? 0) - (libState.usageCounts[a.id] ?? 0)
      );
    }
    return models;
  }, [componentModels, styleFilter, sortOrder, libState.favoriteIds, libState.usageCounts]);

  const intelligentSuggestions = useMemo(
    () => getIntelligentSuggestions(doc, activePage, selectedBlock),
    [doc, activePage, selectedBlock]
  );

  const favoriteModels = useMemo(
    () => ALL_EDITORIAL_MODELS_1000.filter((m) => libState.favoriteIds.includes(m.id)),
    [libState.favoriteIds]
  );

  const recentModels = useMemo(
    () =>
      libState.recentModelIds
        .map((id) => ALL_EDITORIAL_MODELS_1000.find((m) => m.id === id))
        .filter((m): m is EditorialModelVariant => Boolean(m)),
    [libState.recentModelIds]
  );

  const importedModels = useMemo(
    () => libState.savedModels.filter((m) => m.isImported),
    [libState.savedModels]
  );

  const importedComponents = useMemo(
    () => libState.customComponents.filter((c) => c.isImported),
    [libState.customComponents]
  );

  const filteredGraphicAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GRAPHIC_SUB_LIBRARY.filter((item) => {
      if (graphicCollection !== 'all' && item.collection !== graphicCollection) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.collection.includes(q)
      );
    });
  }, [graphicCollection, searchQuery]);

  const handleSelectComponent = (comp: EditorialComponentDef) => {
    setSelectedComponentId(comp.id);
    const models = getModelsForComponent(comp.id);
    setSelectedModelId(models[0]?.id ?? '');
    setCustomTitle('');
    setCustomBody('');
    setCustomAccentColor('');
    setPreOverrides({});
    if (navView !== 'families' && navView !== 'all-components' && navView !== 'new') {
      setNavView('families');
    }
  };

  const toggleFamilyExpand = (famId: string) => {
    setExpandedFamilies((prev) => ({ ...prev, [famId]: !prev[famId] }));
  };

  const handleToggleFavorite = (id: string) => {
    setLibState(toggleFavoriteInLibrary(id));
  };

  const buildMergedOverrides = (
    model: EditorialModelVariant | SavedUserModelPreset,
    useActivePreOverrides: boolean
  ): EditorialStyleOverrides => {
    const baseOverrides: EditorialStyleOverrides = {
      ...(model.styleOverrides ?? {}),
      ...(useActivePreOverrides ? preOverrides : {}),
    };
    if (customAccentColor) {
      baseOverrides.primaryColor = customAccentColor;
    }
    if (!withBorder && !(useActivePreOverrides && preOverrides.borderVariant)) {
      delete baseOverrides.borderVariant;
    }
    return baseOverrides;
  };

  const insertEditorialModel = (model: EditorialModelVariant, useActivePreOverrides = false) => {
    const comp = getComponentById(model.componentId);
    const variantPreset = CALLOUT_PRESETS[model.variant] ?? CALLOUT_PRESETS.retenir;
    const isHighlighted = useActivePreOverrides || model.id === highlightedModel?.id;
    const finalTitle = customTitle.trim() || model.defaultTitle;
    const finalBody = (isHighlighted && customBody.trim()) ? customBody.trim() : model.starterText;
    const mergedOverrides = buildMergedOverrides(model, isHighlighted);
    const finalColor =
      mergedOverrides.primaryColor || customAccentColor || model.accentColor || variantPreset.defaultColor;

    setLibState(recordModelUsageInLibrary(model.id));

    if (didacticModalInline) {
      insertBlockAfter(
        selectedBlock?.id ?? null,
        {
          id: createId('blk'),
          sectionId: activeSection.id,
          chapterId: selectedBlock?.chapterId,
          type: 'callout',
          styleId: 'callout',
          runs: [{ text: finalBody }],
          callout: {
            variant: model.variant,
            title: finalTitle,
            stylePreset: model.stylePreset,
            color: finalColor,
            fontSizePt: mergedOverrides.fontSizePt ?? 10,
            fontFamily: mergedOverrides.bodyFont,
            align: mergedOverrides.align,
            lineHeight: mergedOverrides.lineHeight,
            borderless: !withBorder,
            componentId: comp.id,
            familyId: comp.familyId,
            modelId: model.id,
            layoutVariant: model.layoutVariant,
            zones: model.zones ? model.zones.map((z) => ({ ...z })) : undefined,
            columns: model.columns,
            styleOverrides: mergedOverrides,
            footerNote: model.footerNote,
            referenceText: model.referenceText,
          },
        },
        `${comp.name} — ${model.name}`
      );
      showToast(`Bloc « ${finalTitle} » (${model.name}) inséré dans le texte`);
      onClose();
      return;
    }

    addCanvasElement(
      {
        id: createId('cal'),
        pageIndex: activePageIndex,
        pageId: activePage?.id ?? 'page-1',
        type: 'callout',
        layerName: finalTitle,
        xMm: 24 + (pageElemCount % 3) * 6,
        yMm: 42 + (pageElemCount % 5) * 16,
        widthMm: 155,
        heightMm: model.zones && model.zones.length > 0 ? 48 : 38,
        rotationDeg: 0,
        zIndex: doc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        strokeColor: withBorder ? mergedOverrides.borderColor || finalColor : 'transparent',
        strokeWidthPt: withBorder ? 1.5 : 0,
        calloutData: {
          variant: model.variant,
          title: finalTitle,
          runs: [{ text: finalBody }],
          stylePreset: model.stylePreset,
          color: finalColor,
          fontSizePt: mergedOverrides.fontSizePt ?? 10,
          fontFamily: mergedOverrides.bodyFont,
          align: mergedOverrides.align,
          lineHeight: mergedOverrides.lineHeight,
          componentId: comp.id,
          familyId: comp.familyId,
          modelId: model.id,
          layoutVariant: model.layoutVariant,
          zones: model.zones ? model.zones.map((z) => ({ ...z })) : undefined,
          columns: model.columns,
          styleOverrides: mergedOverrides,
          footerNote: model.footerNote,
          referenceText: model.referenceText,
        },
      },
      `${comp.name} — ${model.name}`
    );
    showToast(`Bloc « ${finalTitle} » (${model.name}) ajouté sur la page`);
    onClose();
  };

  const insertSavedUserPreset = (preset: SavedUserModelPreset) => {
    const finalTitle = customTitle.trim() || preset.defaultTitle;
    const overrides: EditorialStyleOverrides = { ...(preset.styleOverrides ?? {}) };
    if (!withBorder && !preset.styleOverrides?.borderVariant) {
      delete overrides.borderVariant;
    }
    const finalColor = overrides.primaryColor || customAccentColor || '#2563EB';
    setLibState(recordModelUsageInLibrary(preset.id));

    if (didacticModalInline) {
      insertBlockAfter(
        selectedBlock?.id ?? null,
        {
          id: createId('blk'),
          sectionId: activeSection.id,
          chapterId: selectedBlock?.chapterId,
          type: 'callout',
          styleId: 'callout',
          runs: [{ text: preset.starterText }],
          callout: {
            variant: preset.variant,
            title: finalTitle,
            stylePreset: preset.stylePreset,
            color: finalColor,
            fontSizePt: overrides.fontSizePt ?? 10,
            fontFamily: overrides.bodyFont,
            align: overrides.align,
            lineHeight: overrides.lineHeight,
            borderless: !withBorder,
            componentId: preset.componentId,
            modelId: preset.id,
            layoutVariant: preset.layoutVariant,
            zones: preset.zones ? preset.zones.map((z) => ({ ...z })) : undefined,
            columns: preset.columns ?? 1,
            styleOverrides: overrides,
          },
        },
        preset.name
      );
      showToast(`Modèle personnel « ${preset.name} » inséré dans le texte`);
      onClose();
      return;
    }

    addCanvasElement(
      {
        id: createId('cal'),
        pageIndex: activePageIndex,
        pageId: activePage?.id ?? 'page-1',
        type: 'callout',
        layerName: preset.name,
        xMm: 24 + (pageElemCount % 3) * 6,
        yMm: 42 + (pageElemCount % 5) * 16,
        widthMm: 155,
        heightMm: 42,
        rotationDeg: 0,
        zIndex: doc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        strokeColor: withBorder ? overrides.borderColor || finalColor : 'transparent',
        strokeWidthPt: withBorder ? 1.5 : 0,
        calloutData: {
          variant: preset.variant,
          title: finalTitle,
          runs: [{ text: preset.starterText }],
          stylePreset: preset.stylePreset,
          color: finalColor,
          fontSizePt: overrides.fontSizePt ?? 10,
          fontFamily: overrides.bodyFont,
          align: overrides.align,
          lineHeight: overrides.lineHeight,
          componentId: preset.componentId,
          modelId: preset.id,
          layoutVariant: preset.layoutVariant,
          zones: preset.zones ? preset.zones.map((z) => ({ ...z })) : undefined,
          columns: preset.columns ?? 1,
          styleOverrides: overrides,
        },
      },
      preset.name
    );
    showToast(`Modèle personnel « ${preset.name} » ajouté sur la page`);
    onClose();
  };

  const commitCustomComponentInsert = (
    comp: CustomEditorialComponentDef,
    fieldValues: Record<string, string>
  ) => {
    const instanceData: CustomComponentInstanceData = {
      definitionId: comp.id,
      name: comp.name,
      bgColor: comp.bgColor,
      borderColor: comp.borderColor,
      borderWidthPx: comp.borderWidthPx,
      borderRadiusPx: comp.borderRadiusPx,
      accentColor: comp.accentColor,
      elements: comp.elements.map((el) => ({ ...el })),
      fieldValues,
    };
    setLibState(recordModelUsageInLibrary(comp.id));

    if (didacticModalInline) {
      insertBlockAfter(
        selectedBlock?.id ?? null,
        {
          id: createId('blk'),
          sectionId: activeSection.id,
          chapterId: selectedBlock?.chapterId,
          type: 'callout',
          styleId: 'callout',
          runs: [{ text: Object.values(fieldValues).filter(Boolean).join(' — ') || comp.name }],
          callout: {
            variant: 'memo',
            title: comp.name,
            stylePreset: 'classic',
            color: comp.accentColor,
            fontSizePt: 10,
            borderless: comp.borderWidthPx === 0,
            componentId: comp.id,
            familyId: comp.familyId,
            customComponentData: instanceData,
          },
        },
        comp.name
      );
      showToast(`Création « ${comp.name} » insérée dans le texte`);
      onClose();
      return;
    }

    addCanvasElement(
      {
        id: createId('cmp'),
        pageIndex: activePageIndex,
        pageId: activePage?.id ?? 'page-1',
        type: 'custom-component',
        layerName: comp.name,
        xMm: 24 + (pageElemCount % 3) * 6,
        yMm: 42 + (pageElemCount % 5) * 16,
        widthMm: Math.max(40, Math.min(180, comp.widthMm || 140)),
        heightMm: Math.max(20, Math.min(200, comp.heightMm || 52)),
        rotationDeg: 0,
        zIndex: doc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        customComponentData: instanceData,
      },
      comp.name
    );
    showToast(`Création « ${comp.name} » ajoutée sur la page`);
    onClose();
  };

  const handleRequestInsertCustomComponent = (comp: CustomEditorialComponentDef) => {
    const fieldItems = comp.elements.filter((el) => el.kind === 'dynamic-field' || Boolean(el.fieldConfig));
    if (fieldItems.length === 0) {
      commitCustomComponentInsert(comp, {});
      return;
    }
    const defaults: Record<string, string> = {};
    for (const item of fieldItems) {
      const key = item.fieldConfig?.key || item.id;
      defaults[key] = item.text || '';
    }
    setPendingFieldValues(defaults);
    setPendingCustomComp(comp);
  };

  const handleInsertGraphicAsset = (asset: GraphicSubAssetItem) => {
    const pageId = activePage?.id ?? `page-${activePageIndex + 1}`;
    const col = graphicColor || asset.defaultColor;
    const base = {
      id: createId('gfx'),
      pageIndex: activePageIndex,
      pageId,
      layerName: asset.name,
      xMm: 30 + (pageElemCount % 4) * 8,
      yMm: 45 + (pageElemCount % 5) * 14,
      widthMm: asset.widthMm,
      heightMm: asset.heightMm,
      rotationDeg: 0,
      zIndex: doc.elements.length + 1,
      opacity: 1,
      locked: false,
      visible: true,
      wrapMode: 'in-front' as const,
      anchorType: 'page' as const,
    };

    if (asset.insertKind === 'icon') {
      addCanvasElement(
        {
          ...base,
          type: 'icon',
          fillColor: 'transparent',
          strokeColor: 'transparent',
          strokeWidthPt: 0,
          iconData: { name: asset.iconName || 'Sparkles', color: col, strokeWidth: 2 },
        },
        `Élément graphique : ${asset.name}`
      );
    } else if (asset.insertKind === 'text') {
      addCanvasElement(
        {
          ...base,
          type: 'text',
          fillColor: 'transparent',
          strokeColor: 'transparent',
          strokeWidthPt: 0,
          textData: {
            runs: [{ text: asset.textSample || asset.name, color: col, bold: asset.collection === 'titrage', fontSizePt: asset.id === 'g-t8' ? 28 : 11 }],
            align: 'center',
            verticalAlign: 'middle',
            paddingMm: 1,
            lineHeight: 1.3,
          },
        },
        `Élément graphique : ${asset.name}`
      );
    } else {
      addCanvasElement(
        {
          ...base,
          type: 'shape',
          fillColor: asset.collection === 'decoratifs' && asset.id === 'g-d7' ? `${col}22` : col,
          strokeColor: col,
          strokeWidthPt: 1.5,
          borderRadiusMm: 2,
          shapeData: {
            shapeKind: asset.shapeKind || 'rounded-rect',
            labelRuns: asset.id === 'g-t2' ? [{ text: 'SECTION', bold: true, color: '#FFFFFF' }] : [],
          },
        },
        `Élément graphique : ${asset.name}`
      );
    }
    showToast(`Élément « ${asset.name} » inséré sur la page`);
    onClose();
  };

  const handlePinComponentToSelectedSlot = (
    comp: EditorialComponentDef,
    overrides?: Partial<PinnedExternalSlot>
  ) => {
    const next = replacePinnedSlotWithComponent(doc.category, selectedSlotIdx, comp, overrides);
    setPinnedSlots(next);
    showToast(`« ${overrides?.label || comp.name} » placé dans l’accès rapide`);
  };

  const handlePinModelToSelectedSlot = (model: EditorialModelVariant, useDraft: boolean) => {
    const mergedOverrides = buildMergedOverrides(model, useDraft);
    const titleToPin =
      (useDraft && customTitle.trim()) ||
      (selectedComponent.id === model.componentId && customTitle.trim()) ||
      selectedComponent.name;
    const next = replacePinnedSlotWithComponent(doc.category, selectedSlotIdx, selectedComponent, {
      label: titleToPin,
      accentColor: mergedOverrides.primaryColor || customAccentColor || model.accentColor,
      stylePreset: model.stylePreset,
      borderless: !withBorder,
      defaultBody: (useDraft && customBody.trim()) || model.starterText,
      styleOverrides: mergedOverrides,
    });
    setPinnedSlots(next);
    showToast(`Style « ${model.name} » épinglé dehors`);
  };

  const handlePinCustomCompToSelectedSlot = (comp: CustomEditorialComponentDef) => {
    const next = replacePinnedSlotWithCustomComponent(doc.category, selectedSlotIdx, comp);
    setPinnedSlots(next);
    showToast(`Création « ${comp.name} » placée dehors`);
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = importEditorialPackJson(text);
      setLibState(res.state);
      const msg = `${res.importedModelsCount} modèle(s) et ${res.importedComponentsCount} création(s) importé(s).`;
      setImportFeedback(msg);
      showToast(msg);
      if (res.importedComponentsCount > 0) setNavView('my-creations');
      else setNavView('imported');
    } catch (err) {
      setImportFeedback(err instanceof Error ? err.message : 'Fichier JSON invalide.');
    }
    e.target.value = '';
  };

  const selectedFamilyMeta = EDITORIAL_FAMILIES.find((f) => f.id === selectedComponent.familyId);
  const SelectedCompIcon = getLucideIconComponent(selectedComponent.icon);

  const navItems: { id: LibraryNavView; label: string }[] = [
    { id: 'families', label: 'Toutes les familles' },
    { id: 'all-components', label: 'Tous les composants' },
    { id: 'recommended', label: 'Recommandés' },
    { id: 'recent', label: 'Récemment utilisés' },
    { id: 'favorites', label: 'Favoris' },
    { id: 'my-models', label: 'Mes modèles' },
    { id: 'my-creations', label: 'Mes créations' },
    { id: 'imported', label: 'Importés' },
    { id: 'new', label: 'Nouveautés' },
    { id: 'graphic-elements', label: 'Éléments graphiques' },
  ];

  const isStandardModelsGrid =
    navView === 'families' || navView === 'all-components' || navView === 'new';

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-[var(--bs-surface)] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Galerie des blocs didactiques et modèles"
    >
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportJsonFile}
        className="hidden"
      />

      <div className="w-full h-full flex flex-col overflow-hidden">
        {/* Barre supérieure pleine page */}
        <div className="px-5 py-3 border-b border-[var(--bs-border)] bs-win-header flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 text-xs font-medium flex items-center gap-1.5 text-[var(--bs-text)] shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Retour à l’éditeur</span>
            </button>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[var(--bs-text)] flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Concept &amp; Bibliothèque éditoriale</span>
              </h2>
              <p className="text-[11px] text-[var(--bs-muted)] mt-0.5 truncate">
                Choisissez vos blocs affichés dehors dans le panneau d’insertion et personnalisez-les librement · {bookProfile.calloutSectionTitle || 'Édition universelle'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                onClose();
                openWorkshopModal(null);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-2xs transition"
            >
              <Wand2 className="w-3.5 h-3.5 shrink-0" />
              <span>Créer un bloc personnalisé</span>
            </button>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 text-[11px] font-medium flex items-center gap-1"
              title="Importer un modèle ou composant éditorial (.json)"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Importer un modèle</span>
            </button>

            <button
              type="button"
              onClick={() => {
                downloadJsonFile('bibliotheque-editoriale-bookstudio.json', exportEditorialPackJson());
                showToast('Pack éditorial JSON exporté');
              }}
              className="px-2 py-1.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 text-[11px] font-medium flex items-center gap-1"
              title="Exporter vos modèles et créations (.json)"
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bs-surface-alt)] border border-[var(--bs-border)] text-[11px]">
              <button
                type="button"
                onClick={() => setDidacticModalInline(false)}
                className={`px-2 py-1 rounded-lg font-medium transition ${
                  !didacticModalInline
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                }`}
              >
                Libre &amp; déplaçable
              </button>
              <button
                type="button"
                onClick={() => setDidacticModalInline(true)}
                className={`px-2 py-1 rounded-lg font-medium transition ${
                  didacticModalInline
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                }`}
              >
                Ancré dans le flux
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la galerie"
              className="p-1.5 rounded-lg hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Zone dédiée : Sélection affichée dehors (personnalisable & remplaçable à volonté) */}
        <section
          aria-label="Sélection affichée dehors"
          className="px-5 py-2.5 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/55 shrink-0 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Pin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="text-xs font-bold text-[var(--bs-text)]">
                Blocs présents dehors (accès rapide)
              </span>
              <span className="text-[11px] text-[var(--bs-muted)] hidden md:inline">
                Sélectionnez un emplacement pour le personnaliser ou le remplacer ci-dessous.
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const reset = resetPinnedSlotsForCategory(doc.category);
                  setPinnedSlots(reset);
                  setSelectedSlotIdx(0);
                  showToast('Sélection rapide réinitialisée');
                }}
                className="px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 text-[10.5px] font-medium flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Réinitialiser</span>
              </button>
              <button
                type="button"
                onClick={() => setDockExpanded((v) => !v)}
                className="px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[10.5px] font-medium"
              >
                {dockExpanded ? 'Réduire' : 'Personnaliser la sélection'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-1.5">
            {pinnedSlots.map((slot, idx) => {
              const isSelectedSlot = idx === selectedSlotIdx;
              return (
                <button
                  key={`${slot.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedSlotIdx(idx);
                    if (!slot.customComponentId) {
                      const comp = EDITORIAL_COMPONENTS_100.find((c) => c.id === slot.componentId);
                      if (comp) handleSelectComponent(comp);
                    }
                  }}
                  aria-label={`Emplacement externe ${slot.label}`}
                  className={`px-2 py-1.5 rounded-xl border text-left transition flex items-center gap-1.5 min-w-0 ${
                    isSelectedSlot
                      ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/40 ring-1 ring-blue-500/40 font-semibold'
                      : 'border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-400'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: slot.accentColor }}
                  />
                  <span className="text-[11px] truncate text-[var(--bs-text)]">{slot.label}</span>
                </button>
              );
            })}
          </div>

          {dockExpanded && activeSlot && (
            <div className="p-2 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-[10.5px] font-semibold text-blue-600 shrink-0">
                Emplacement actif :
              </span>
              <input
                type="text"
                aria-label="Nom affiché dehors"
                value={activeSlot.label}
                onChange={(e) =>
                  setPinnedSlots(updatePinnedSlot(doc.category, selectedSlotIdx, { label: e.target.value }))
                }
                placeholder="Nom du raccourci…"
                className="w-40 px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px] font-medium outline-none"
              />
              <label className="flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                <span className="text-[var(--bs-muted)]">Couleur</span>
                <input
                  type="color"
                  aria-label="Couleur du raccourci externe"
                  value={activeSlot.accentColor}
                  onChange={(e) =>
                    setPinnedSlots(
                      updatePinnedSlot(doc.category, selectedSlotIdx, { accentColor: e.target.value })
                    )
                  }
                  className="w-5 h-4 border-0 bg-transparent cursor-pointer"
                />
              </label>
              <select
                aria-label="Style du raccourci externe"
                value={activeSlot.stylePreset}
                onChange={(e) =>
                  setPinnedSlots(
                    updatePinnedSlot(doc.category, selectedSlotIdx, {
                      stylePreset: e.target.value as CalloutStylePreset,
                    })
                  )
                }
                className="px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
              >
                {CALLOUT_STYLE_PRESETS.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.label}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[var(--bs-border)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={!activeSlot.borderless}
                  onChange={(e) =>
                    setPinnedSlots(
                      updatePinnedSlot(doc.category, selectedSlotIdx, { borderless: !e.target.checked })
                    )
                  }
                />
                <span>Contour</span>
              </label>
              <div className="flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  disabled={selectedSlotIdx === 0}
                  onClick={() => {
                    setPinnedSlots(movePinnedSlot(doc.category, selectedSlotIdx, 'left'));
                    setSelectedSlotIdx((i) => Math.max(0, i - 1));
                  }}
                  title="Déplacer vers la gauche"
                  className="p-1 rounded-lg border border-[var(--bs-border)] disabled:opacity-35"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={selectedSlotIdx >= pinnedSlots.length - 1}
                  onClick={() => {
                    setPinnedSlots(movePinnedSlot(doc.category, selectedSlotIdx, 'right'));
                    setSelectedSlotIdx((i) => Math.min(pinnedSlots.length - 1, i + 1));
                  }}
                  title="Déplacer vers la droite"
                  className="p-1 rounded-lg border border-[var(--bs-border)] disabled:opacity-35"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Barre de recherche & filtres */}
        <div className="px-5 py-2 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/30 flex flex-wrap items-center gap-2 shrink-0">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-[var(--bs-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher (composant, famille, genre, mot-clé…)"
              aria-label="Rechercher un bloc didactique"
              className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bs-win-inset text-xs outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <select
              aria-label="Filtrer par genre de livre"
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value as BookGenreKey | 'all')}
              className="px-2 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <option value="all">Tous les genres</option>
              {BOOK_GENRE_OPTIONS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label} {g.id === detectedGenre ? '★' : ''}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par style visuel"
              value={styleFilter}
              onChange={(e) =>
                setStyleFilter(e.target.value as 'all' | 'minimaliste' | 'illustre' | 'professionnel' | 'academique')
              }
              className="px-2 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <option value="all">Tous les styles</option>
              <option value="minimaliste">Minimaliste</option>
              <option value="academique">Académique</option>
              <option value="professionnel">Professionnel</option>
              <option value="illustre">Illustré</option>
            </select>

            <select
              aria-label="Filtrer par complexité"
              value={complexityFilter}
              onChange={(e) => setComplexityFilter(e.target.value as 'all' | ComponentComplexity)}
              className="px-2 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <option value="all">Complexité</option>
              <option value="simple">Simple</option>
              <option value="modere">Modéré</option>
              <option value="avance">Avancé</option>
            </select>

            <select
              aria-label="Filtrer par présence d’image"
              value={imageFilter}
              onChange={(e) => setImageFilter(e.target.value as 'all' | 'with' | 'without')}
              className="px-2 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <option value="all">Image : tout</option>
              <option value="with">Avec image</option>
              <option value="without">Sans image</option>
            </select>

            <select
              aria-label="Trier les composants"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="px-2 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <option value="recommended">Tri : Recommandés</option>
              <option value="most-used">Plus utilisés</option>
              <option value="favorites">Favoris d’abord</option>
              <option value="alpha">Alphabétique (A–Z)</option>
              <option value="custom">Ordre du catalogue</option>
            </select>
          </div>
        </div>

        {importFeedback && (
          <div className="px-5 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
            <span>{importFeedback}</span>
            <button type="button" onClick={() => setImportFeedback(null)} className="font-bold px-1">
              ✕
            </button>
          </div>
        )}

        {/* Corps principal : Sidebar gauche + Zone centrale */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[268px_1fr] overflow-hidden">
          {/* Colonne gauche */}
          <div className="border-b md:border-b-0 md:border-r border-[var(--bs-border)] flex flex-col min-h-0 bg-[var(--bs-surface-alt)]/30">
            {/* Sections de navigation */}
            <div className="p-2 border-b border-[var(--bs-border)] space-y-0.5 shrink-0 max-h-48 overflow-y-auto">
              {navItems.map((item) => {
                const active = navView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setNavView(item.id)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between gap-2 transition ${
                      active
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'text-[var(--bs-text)] hover:bg-[var(--bs-surface)]'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Filtre familles */}
            <div className="p-2 border-b border-[var(--bs-border)] shrink-0">
              <select
                aria-label="Filtrer par famille de blocs"
                value={selectedFamilyFilter}
                onChange={(e) => {
                  const val = e.target.value as EditorialFamilyId | 'all';
                  setSelectedFamilyFilter(val);
                  if (val !== 'all') {
                    setExpandedFamilies((prev) => ({ ...prev, [val]: true }));
                  }
                }}
                className="w-full text-[11px] px-2 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[var(--bs-text)] outline-none"
              >
                <option value="all">Toutes les familles</option>
                {EDITORIAL_FAMILIES.map((fam) => (
                  <option key={fam.id} value={fam.id}>
                    {fam.shortName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-2">
              {filteredComponents.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--bs-muted)]">
                  Aucun composant ne correspond aux filtres.
                </div>
              ) : navView === 'all-components' ? (
                <div className="space-y-1">
                  {filteredComponents.map((comp) => {
                    const isActive = comp.id === selectedComponent.id && isStandardModelsGrid;
                    const IconC = getLucideIconComponent(comp.icon);
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={() => handleSelectComponent(comp)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl text-[11.5px] flex items-center gap-2 transition ${
                          isActive
                            ? 'bg-blue-600 text-white font-semibold'
                            : 'hover:bg-[var(--bs-surface)] text-[var(--bs-text)]'
                        }`}
                      >
                        <IconC className="w-3.5 h-3.5 shrink-0" style={{ color: isActive ? '#FFFFFF' : comp.accentColor }} />
                        <span className="truncate">{comp.name}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                EDITORIAL_FAMILIES.map((fam) => {
                  const famComps = filteredComponents.filter((c) => c.familyId === fam.id);
                  if (famComps.length === 0) return null;
                  const isOpen =
                    Boolean(searchQuery.trim()) ||
                    selectedFamilyFilter !== 'all' ||
                    expandedFamilies[fam.id] ||
                    fam.id === selectedComponent.familyId;
                  return (
                    <div key={fam.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => toggleFamilyExpand(fam.id)}
                        className="w-full px-1.5 py-1 rounded-lg hover:bg-[var(--bs-surface)] text-[10.5px] font-bold uppercase tracking-wider text-[var(--bs-muted)] flex items-center gap-1.5"
                      >
                        {isOpen ? <ChevronDown className="w-3 h-3 shrink-0" /> : <ChevronRight className="w-3 h-3 shrink-0" />}
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: fam.color }} />
                        <span className="truncate">{fam.shortName}</span>
                      </button>

                      {isOpen && (
                        <div className="space-y-0.5 pl-1">
                          {famComps.map((comp) => {
                            const isActive = comp.id === selectedComponent.id && isStandardModelsGrid;
                            const IconC = getLucideIconComponent(comp.icon);
                            return (
                              <button
                                key={comp.id}
                                type="button"
                                onClick={() => handleSelectComponent(comp)}
                                className={`w-full text-left px-2 py-1.5 rounded-xl text-[11.5px] flex items-center gap-1.5 transition ${
                                  isActive
                                    ? 'bg-blue-600 text-white shadow-2xs font-semibold'
                                    : 'hover:bg-[var(--bs-surface)] text-[var(--bs-text)] border border-transparent hover:border-[var(--bs-border)]'
                                }`}
                              >
                                <IconC
                                  className="w-3.5 h-3.5 shrink-0"
                                  style={{ color: isActive ? '#FFFFFF' : comp.accentColor }}
                                />
                                <span className="truncate">{comp.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Zone centrale */}
          <div className="flex flex-col min-h-0 overflow-hidden bg-[var(--bs-surface)]">
            {/* VUE STANDARD : 10 modèles d'un composant */}
            {isStandardModelsGrid && (
              <>
                <div className="px-5 py-3 border-b border-[var(--bs-border)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <SelectedCompIcon
                        className="w-4 h-4 shrink-0"
                        style={{ color: customAccentColor || selectedComponent.accentColor }}
                      />
                      <h3 className="text-sm font-bold text-[var(--bs-text)] truncate">
                        {selectedComponent.name}
                      </h3>
                      <span className="text-[11px] text-[var(--bs-muted)]">
                        · {selectedFamilyMeta?.shortName}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(selectedComponent.id)}
                        title="Ajouter ce composant aux favoris"
                        className="p-1 rounded-md hover:bg-[var(--bs-surface-alt)]"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            libState.favoriteIds.includes(selectedComponent.id)
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-[var(--bs-muted)]'
                          }`}
                        />
                      </button>
                    </div>
                    <p className="text-[11px] text-[var(--bs-muted)] mt-0.5 truncate">
                      {selectedComponent.editorialFunction}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder={`Titre perso (défaut : ${selectedComponent.sampleTitle})`}
                      aria-label="Titre personnalisé du bloc"
                      className="w-44 px-2.5 py-1.5 rounded-xl bs-win-inset text-xs outline-none"
                    />
                    <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--bs-border)] text-[11px] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        aria-label="Ajouter un contour"
                        checked={withBorder}
                        onChange={(e) => setWithBorder(e.target.checked)}
                      />
                      <span className="text-[var(--bs-text)] font-medium">Avec contour</span>
                    </label>
                    <label className="flex items-center gap-1.5 px-2 py-1 rounded-xl border border-[var(--bs-border)] text-[11px] cursor-pointer">
                      <span className="text-[var(--bs-muted)]">Couleur</span>
                      <input
                        type="color"
                        aria-label="Couleur d’accent du bloc"
                        value={customAccentColor || selectedComponent.accentColor}
                        onChange={(e) => setCustomAccentColor(e.target.value)}
                        className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                      />
                    </label>
                      <button
                        type="button"
                        onClick={() => handlePinComponentToSelectedSlot(selectedComponent)}
                        aria-label="Afficher ce bloc dehors"
                        className="px-2.5 py-1.5 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-semibold flex items-center gap-1 transition"
                      >
                        <Pin className="w-3.5 h-3.5" />
                        <span>Afficher dehors</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreCustomizeOpen((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 transition ${
                          preCustomizeOpen
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-[var(--bs-border)] hover:border-blue-500'
                        }`}
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>Personnaliser</span>
                      </button>
                    </div>
                  </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
                  {preCustomizeOpen && highlightedModel && (
                    <EditorialPreCustomizePanel
                      model={highlightedModel}
                      overrides={preOverrides}
                      customTitle={customTitle}
                      customBody={customBody}
                      onChangeOverrides={setPreOverrides}
                      onChangeTitle={setCustomTitle}
                      onChangeBody={setCustomBody}
                      onReset={() => {
                        setPreOverrides({});
                        setCustomTitle('');
                        setCustomBody('');
                        setCustomAccentColor('');
                      }}
                      onSavedPreset={(name) => {
                        setLibState(loadEditorialLibraryState());
                        showToast(`Nouveau modèle « ${name} » enregistré dans Mes modèles`);
                      }}
                    />
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {visibleComponentModels.map((model) => {
                      const isHighlighted = highlightedModel?.id === model.id;
                      const isFav = libState.favoriteIds.includes(model.id);
                      const effectiveOverrides = buildMergedOverrides(model, isHighlighted);
                      const previewTitle = customTitle.trim() || model.defaultTitle;
                      const previewBody =
                        isHighlighted && customBody.trim() ? customBody.trim() : model.starterText;
                      const previewColor =
                        effectiveOverrides.primaryColor || customAccentColor || model.accentColor;

                      return (
                        <div
                          key={model.id}
                          onClick={() => setSelectedModelId(model.id)}
                          className={`group rounded-2xl border p-3 flex flex-col gap-2 transition cursor-pointer ${
                            isHighlighted
                              ? 'border-blue-500 bg-blue-50/30 dark:bg-blue-950/20 shadow-xs'
                              : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/35 hover:border-blue-400 hover:bg-[var(--bs-surface)]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[var(--bs-text)] truncate">
                                {model.name}
                              </div>
                              <div className="text-[10.5px] text-[var(--bs-muted)] truncate">
                                {model.styleLabel}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleFavorite(model.id);
                              }}
                              title="Ajouter aux favoris"
                              className="p-1 rounded-lg hover:bg-[var(--bs-surface)] shrink-0"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  isFav ? 'fill-rose-500 text-rose-500' : 'text-[var(--bs-muted)]'
                                }`}
                              />
                            </button>
                          </div>

                          <div className="h-32 rounded-xl overflow-hidden bg-white p-1.5 pointer-events-none border border-slate-100">
                            <CalloutCardRenderer
                              variant={model.variant}
                              title={previewTitle}
                              runs={[{ text: previewBody }]}
                              stylePreset={model.stylePreset}
                              color={previewColor}
                              borderless={!withBorder}
                              strokeColor={
                                withBorder
                                  ? effectiveOverrides.borderColor || previewColor
                                  : 'transparent'
                              }
                              strokeWidthPt={withBorder ? 1.5 : 0}
                              layoutVariant={model.layoutVariant}
                              zones={model.zones}
                              columnsCount={model.columns}
                              styleOverrides={effectiveOverrides}
                              footerNote={model.footerNote}
                              referenceText={model.referenceText}
                              fontSizePt={8.5}
                              lineHeight={1.32}
                            />
                          </div>

                          <p className="text-[11px] text-[var(--bs-muted)] leading-snug line-clamp-2 flex-1">
                            {model.description}
                          </p>

                          <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                insertEditorialModel(model, isHighlighted);
                              }}
                              className="flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold bs-edit-primary flex items-center justify-center gap-1 transition"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Insérer ce modèle</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedModelId(model.id);
                                setPreviewModel(model);
                              }}
                              title="Prévisualiser en grand"
                              aria-label={`Prévisualiser ${model.name}`}
                              className="p-1.5 rounded-xl border border-[var(--bs-border)] hover:border-blue-500 bg-[var(--bs-surface)]"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePinModelToSelectedSlot(model, isHighlighted);
                              }}
                              title="Épingler ce style dehors"
                              aria-label={`Épingler ${model.name} dehors`}
                              className="p-1.5 rounded-xl border border-[var(--bs-border)] hover:border-blue-500 bg-[var(--bs-surface)]"
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedModelId(model.id);
                                setPreCustomizeOpen(true);
                              }}
                              title="Personnaliser avant insertion"
                              aria-label={`Personnaliser ${model.name}`}
                              className="p-1.5 rounded-xl border border-[var(--bs-border)] hover:border-blue-500 bg-[var(--bs-surface)]"
                            >
                              <Sliders className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* VUE RECOMMANDÉS (Suggestions intelligentes) */}
            {navView === 'recommended' && (
              <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--bs-text)] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      Suggestions intelligentes pour votre page
                    </h3>
                    <p className="text-[11px] text-[var(--bs-muted)]">
                      Genre détecté :{' '}
                      <strong className="text-[var(--bs-text)]">
                        {BOOK_GENRE_OPTIONS.find((g) => g.id === detectedGenre)?.label}
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {intelligentSuggestions.map(({ component, reason }) => {
                    const firstModel = getModelsForComponent(component.id)[0];
                    const IconC = getLucideIconComponent(component.icon);
                    return (
                      <div
                        key={component.id}
                        className="rounded-2xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/35 p-3.5 flex flex-col gap-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <IconC className="w-4 h-4 shrink-0" style={{ color: component.accentColor }} />
                            <span className="text-xs font-bold truncate">{component.name}</span>
                          </div>
                        </div>
                        <div className="text-[10.5px] px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border border-amber-200/70">
                          {reason}
                        </div>
                        {firstModel && (
                          <div className="h-24 rounded-xl overflow-hidden bg-white p-1.5 pointer-events-none border border-slate-100">
                            <CalloutCardRenderer
                              variant={firstModel.variant}
                              title={firstModel.defaultTitle}
                              runs={[{ text: firstModel.starterText }]}
                              stylePreset={firstModel.stylePreset}
                              color={firstModel.accentColor}
                              borderless
                              layoutVariant={firstModel.layoutVariant}
                              zones={firstModel.zones}
                              fontSizePt={8}
                            />
                          </div>
                        )}
                        <div className="flex gap-1.5 mt-auto">
                          <button
                            type="button"
                            onClick={() => handleSelectComponent(component)}
                            className="flex-1 py-1.5 px-2.5 rounded-xl border border-[var(--bs-border)] hover:border-blue-500 text-[11px] font-semibold"
                          >
                            Voir les modèles
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePinComponentToSelectedSlot(component)}
                            title="Afficher dehors"
                            className="py-1.5 px-2 rounded-xl border border-[var(--bs-border)] hover:border-blue-500 text-[11px]"
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          {firstModel && (
                            <button
                              type="button"
                              onClick={() => insertEditorialModel(firstModel, false)}
                              className="py-1.5 px-3 rounded-xl bs-edit-primary text-[11px] font-semibold"
                            >
                              Insérer
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* VUE FAVORIS / RÉCENTS */}
            {(navView === 'favorites' || navView === 'recent') && (
              <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
                <h3 className="text-sm font-bold text-[var(--bs-text)]">
                  {navView === 'favorites' ? 'Modèles & composants favoris' : 'Modèles récemment utilisés'}
                </h3>
                {(navView === 'favorites' ? favoriteModels : recentModels).length === 0 ? (
                  <div className="py-12 text-center text-xs text-[var(--bs-muted)] border border-dashed border-[var(--bs-border)] rounded-2xl">
                    {navView === 'favorites'
                      ? 'Aucun favori enregistré. Cliquez sur le cœur d’un modèle pour le retrouver ici.'
                      : 'Aucun modèle inséré récemment dans cette session.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {(navView === 'favorites' ? favoriteModels : recentModels).map((model) => (
                      <div
                        key={model.id}
                        className="rounded-2xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/35 p-3 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{model.name}</div>
                            <div className="text-[10.5px] text-[var(--bs-muted)] truncate">{model.styleLabel}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(model.id)}
                            className="p-1 rounded-lg hover:bg-[var(--bs-surface)]"
                          >
                            <Heart
                              className={`w-3.5 h-3.5 ${
                                libState.favoriteIds.includes(model.id)
                                  ? 'fill-rose-500 text-rose-500'
                                  : 'text-[var(--bs-muted)]'
                              }`}
                            />
                          </button>
                        </div>
                        <div className="h-28 rounded-xl overflow-hidden bg-white p-1.5 pointer-events-none border border-slate-100">
                          <CalloutCardRenderer
                            variant={model.variant}
                            title={model.defaultTitle}
                            runs={[{ text: model.starterText }]}
                            stylePreset={model.stylePreset}
                            color={model.accentColor}
                            borderless={!withBorder}
                            layoutVariant={model.layoutVariant}
                            zones={model.zones}
                            styleOverrides={model.styleOverrides}
                            fontSizePt={8.5}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => insertEditorialModel(model, false)}
                          className="w-full py-1.5 px-3 rounded-xl text-xs font-semibold bs-edit-primary flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Insérer ce modèle</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* VUE MES MODÈLES / IMPORTÉS */}
            {(navView === 'my-models' || navView === 'imported') && (
              <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--bs-text)]">
                      {navView === 'imported' ? 'Modèles et créations importés' : 'Mes modèles enregistrés'}
                    </h3>
                    <p className="text-[11px] text-[var(--bs-muted)]">
                      Vos modèles personnalisés sont sauvegardés sans modifier les modèles de référence.
                    </p>
                  </div>
                </div>

                {(navView === 'imported' ? importedModels : libState.savedModels).length === 0 ? (
                  <div className="py-12 text-center text-xs text-[var(--bs-muted)] border border-dashed border-[var(--bs-border)] rounded-2xl">
                    Aucun modèle enregistré ici. Ouvrez un composant, cliquez sur « Personnaliser » puis « Enregistrer comme nouveau modèle ».
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {(navView === 'imported' ? importedModels : libState.savedModels).map((preset) => (
                      <div
                        key={preset.id}
                        className="rounded-2xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/35 p-3 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          {renamingPresetId === preset.id ? (
                            <input
                              autoFocus
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onBlur={() => {
                                if (renameDraft.trim()) {
                                  setLibState(renameUserModelPreset(preset.id, renameDraft.trim()));
                                }
                                setRenamingPresetId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  if (renameDraft.trim()) {
                                    setLibState(renameUserModelPreset(preset.id, renameDraft.trim()));
                                  }
                                  setRenamingPresetId(null);
                                }
                              }}
                              className="flex-1 px-2 py-0.5 rounded border border-blue-500 text-xs bg-white text-slate-900"
                            />
                          ) : (
                            <div className="text-xs font-bold truncate flex-1">{preset.name}</div>
                          )}
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              title="Renommer"
                              onClick={() => {
                                setRenamingPresetId(preset.id);
                                setRenameDraft(preset.name);
                              }}
                              className="p-1 rounded hover:bg-[var(--bs-surface)]"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Dupliquer"
                              onClick={() => {
                                const copy: SavedUserModelPreset = {
                                  ...structuredClone(preset),
                                  id: `usr_mod_${Date.now()}`,
                                  name: `${preset.name} (Copie)`,
                                  createdAt: new Date().toISOString(),
                                };
                                setLibState(saveUserModelPreset(copy));
                              }}
                              className="p-1 rounded hover:bg-[var(--bs-surface)]"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Exporter ce modèle (.json)"
                              onClick={() =>
                                downloadJsonFile(
                                  `${preset.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.json`,
                                  exportEditorialPackJson({ savedModels: [preset], customComponents: [] })
                                )
                              }
                              className="p-1 rounded hover:bg-[var(--bs-surface)]"
                            >
                              <Download className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Supprimer"
                              onClick={() => setLibState(deleteUserModelPreset(preset.id))}
                              className="p-1 rounded text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="h-28 rounded-xl overflow-hidden bg-white p-1.5 pointer-events-none border border-slate-100">
                          <CalloutCardRenderer
                            variant={preset.variant}
                            title={preset.defaultTitle}
                            runs={[{ text: preset.starterText }]}
                            stylePreset={preset.stylePreset}
                            color={preset.styleOverrides?.primaryColor || '#2563EB'}
                            borderless={!withBorder}
                            layoutVariant={preset.layoutVariant}
                            zones={preset.zones}
                            columnsCount={preset.columns ?? 1}
                            styleOverrides={preset.styleOverrides}
                            fontSizePt={8.5}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => insertSavedUserPreset(preset)}
                          className="w-full py-1.5 px-3 rounded-xl text-xs font-semibold bs-edit-primary flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Insérer ce modèle</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {navView === 'imported' && importedComponents.length > 0 && (
                  <div className="pt-4 border-t border-[var(--bs-border)] space-y-2">
                    <h4 className="text-xs font-bold uppercase text-[var(--bs-muted)]">Composants personnalisés importés</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {importedComponents.map((comp) => (
                        <div key={comp.id} className="rounded-2xl border border-[var(--bs-border)] p-3 space-y-2">
                          <div className="text-xs font-bold truncate">{comp.name}</div>
                          <button
                            type="button"
                            onClick={() => handleRequestInsertCustomComponent(comp)}
                            className="w-full py-1.5 px-3 rounded-xl text-xs font-semibold bs-edit-primary"
                          >
                            Insérer
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* VUE MES CRÉATIONS (Atelier de création éditoriale) */}
            {navView === 'my-creations' && (
              <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--bs-text)] flex items-center gap-2">
                      <Bookmark className="w-4 h-4 text-indigo-600" />
                      Mes créations personnalisées
                    </h3>
                    <p className="text-[11px] text-[var(--bs-muted)]">
                      Composants conçus dans l’Atelier de création éditoriale, réutilisables et dotés de champs libres.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Filtrer mes créations par famille"
                      value={customFamilyFilter}
                      onChange={(e) => setCustomFamilyFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs"
                    >
                      <option value="all">Toutes mes familles</option>
                      {libState.customFamilies.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openWorkshopModal(null);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Nouvelle création</span>
                    </button>
                  </div>
                </div>

                {libState.customComponents.filter(
                  (c) => customFamilyFilter === 'all' || c.familyId === customFamilyFilter
                ).length === 0 ? (
                  <div className="py-12 text-center space-y-3 border border-dashed border-[var(--bs-border)] rounded-2xl">
                    <p className="text-xs text-[var(--bs-muted)]">
                      Aucune création personnalisée dans cette famille pour le moment.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openWorkshopModal(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Wand2 className="w-3.5 h-3.5" /> Ouvrir l’Atelier de création éditoriale
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {libState.customComponents
                      .filter((c) => customFamilyFilter === 'all' || c.familyId === customFamilyFilter)
                      .map((comp) => {
                        const fam = libState.customFamilies.find((f) => f.id === comp.familyId);
                        const dynCount = comp.elements.filter((el) => el.kind === 'dynamic-field' || el.fieldConfig).length;
                        return (
                          <div
                            key={comp.id}
                            className="rounded-2xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/35 p-3 flex flex-col gap-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">{comp.name}</div>
                                <div className="text-[10.5px] text-[var(--bs-muted)] truncate">
                                  {fam?.name || 'Mes créations'}
                                  {dynCount > 0 ? ' · Avec champs libres' : ''}
                                </div>
                              </div>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  title="Modifier dans l’Atelier"
                                  onClick={() => {
                                    onClose();
                                    openWorkshopModal(comp.id);
                                  }}
                                  className="p-1 rounded hover:bg-[var(--bs-surface)]"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Dupliquer"
                                  onClick={() => {
                                    const copy: CustomEditorialComponentDef = {
                                      ...structuredClone(comp),
                                      id: `cust_${Date.now()}`,
                                      name: `${comp.name} (Copie)`,
                                      createdAt: new Date().toISOString(),
                                      updatedAt: new Date().toISOString(),
                                    };
                                    setLibState(saveCustomComponentDef(copy));
                                  }}
                                  className="p-1 rounded hover:bg-[var(--bs-surface)]"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Exporter (.json)"
                                  onClick={() =>
                                    downloadJsonFile(
                                      `${comp.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.json`,
                                      exportEditorialPackJson({ customComponents: [comp], savedModels: [] })
                                    )
                                  }
                                  className="p-1 rounded hover:bg-[var(--bs-surface)]"
                                >
                                  <Download className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Supprimer"
                                  onClick={() => setLibState(deleteCustomComponentDef(comp.id))}
                                  className="p-1 rounded text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            <div className="h-32 rounded-xl overflow-hidden bg-white p-1.5 pointer-events-none border border-slate-100">
                              <CustomCompositionRenderer
                                data={{
                                  definitionId: comp.id,
                                  name: comp.name,
                                  bgColor: comp.bgColor,
                                  borderColor: comp.borderColor,
                                  borderWidthPx: comp.borderWidthPx,
                                  borderRadiusPx: comp.borderRadiusPx,
                                  accentColor: comp.accentColor,
                                  elements: comp.elements,
                                  fieldValues: {},
                                }}
                                zoom={0.85}
                              />
                            </div>

                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleRequestInsertCustomComponent(comp)}
                                className="flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold bs-edit-primary flex items-center justify-center gap-1"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Insérer sur la page</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePinCustomCompToSelectedSlot(comp)}
                                title="Afficher cette création dehors"
                                className="px-2.5 py-1.5 rounded-xl border border-[var(--bs-border)] hover:border-blue-500 bg-[var(--bs-surface)]"
                              >
                                <Pin className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}

                {pendingCustomComp && (
                  <div className="rounded-2xl border-2 border-indigo-500 bg-[var(--bs-surface)] p-4 space-y-3 shadow-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                          Renseigner les champs de « {pendingCustomComp.name} »
                        </h4>
                        <p className="text-[11px] text-[var(--bs-muted)]">
                          Chaque champ pourra ensuite être modifié dans l’inspecteur à droite.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingCustomComp(null)}
                        className="p-1 rounded hover:bg-[var(--bs-surface-alt)]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {pendingCustomComp.elements
                        .filter((el) => el.kind === 'dynamic-field' || Boolean(el.fieldConfig))
                        .map((item) => {
                          const key = item.fieldConfig?.key || item.id;
                          const lbl = item.fieldConfig?.label || item.name;
                          const fType = item.fieldConfig?.fieldType || 'text';
                          return (
                            <label key={key} className="block space-y-1">
                              <span className="text-[11px] font-semibold">
                                {lbl} {item.fieldConfig?.required ? '*' : ''}
                              </span>
                              {fType === 'textarea' ? (
                                <textarea
                                  rows={2}
                                  value={pendingFieldValues[key] ?? ''}
                                  placeholder={item.fieldConfig?.placeholder || ''}
                                  onChange={(e) =>
                                    setPendingFieldValues((prev) => ({ ...prev, [key]: e.target.value }))
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                                />
                              ) : fType === 'image' ? (
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    const reader = new FileReader();
                                    reader.onload = () => {
                                      setPendingFieldValues((prev) => ({ ...prev, [key]: String(reader.result || '') }));
                                    };
                                    reader.readAsDataURL(f);
                                  }}
                                  className="w-full text-[11px]"
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={pendingFieldValues[key] ?? ''}
                                  placeholder={item.fieldConfig?.placeholder || ''}
                                  onChange={(e) =>
                                    setPendingFieldValues((prev) => ({ ...prev, [key]: e.target.value }))
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                                />
                              )}
                            </label>
                          );
                        })}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingCustomComp(null)}
                        className="px-3 py-1.5 rounded-xl border border-[var(--bs-border)] text-xs"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={() => commitCustomComponentInsert(pendingCustomComp, pendingFieldValues)}
                        className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                      >
                        Confirmer et insérer
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* VUE SOUS-BIBLIOTHÈQUE ÉLÉMENTS GRAPHIQUES (48 éléments) */}
            {navView === 'graphic-elements' && (
              <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--bs-text)]">
                      Éléments graphiques éditoriaux
                    </h3>
                    <p className="text-[11px] text-[var(--bs-muted)]">
                      Formes, séparateurs, titrage, repères d’information et ornements à insérer librement.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs px-2.5 py-1 rounded-xl border border-[var(--bs-border)]">
                    <span className="text-[var(--bs-muted)]">Couleur</span>
                    <input
                      type="color"
                      value={graphicColor}
                      onChange={(e) => setGraphicColor(e.target.value)}
                      className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGraphicCollection('all')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                      graphicCollection === 'all'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
                    }`}
                  >
                    Tous
                  </button>
                  {GRAPHIC_SUB_COLLECTIONS.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setGraphicCollection(col.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                        graphicCollection === col.id
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
                      }`}
                    >
                      {col.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {filteredGraphicAssets.map((asset) => {
                    const IconC = asset.iconName ? getLucideIconComponent(asset.iconName) : null;
                    return (
                      <div
                        key={asset.id}
                        className="rounded-2xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/35 p-3 flex flex-col gap-2"
                      >
                        <div className="text-xs font-bold truncate">{asset.name}</div>
                        <div className="h-16 rounded-xl bg-white border border-slate-100 flex items-center justify-center p-2 overflow-hidden">
                          {asset.insertKind === 'icon' && IconC ? (
                            <IconC className="w-7 h-7" style={{ color: graphicColor }} />
                          ) : asset.insertKind === 'text' ? (
                            <span
                              className="text-xs font-semibold truncate max-w-full"
                              style={{ color: graphicColor }}
                            >
                              {asset.textSample}
                            </span>
                          ) : (
                            <div className="w-12 h-10">
                              <ShapeSvgRenderer
                                kind={asset.shapeKind || 'rounded-rect'}
                                fill={`${graphicColor}28`}
                                stroke={graphicColor}
                                strokeWidthPt={1.5}
                              />
                            </div>
                          )}
                        </div>
                        <p className="text-[10.5px] text-[var(--bs-muted)] line-clamp-1 flex-1">{asset.description}</p>
                        <button
                          type="button"
                          onClick={() => handleInsertGraphicAsset(asset)}
                          className="w-full py-1 px-2 rounded-xl text-[11px] font-semibold bs-edit-primary"
                        >
                          Insérer
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Barre inférieure (§2.4) */}
            <div className="px-5 py-2.5 border-t border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--bs-muted)] shrink-0">
              <div className="flex items-center gap-3 flex-wrap min-w-0">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>
                    Insertion :{' '}
                    <strong className="text-[var(--bs-text)]">
                      {didacticModalInline ? 'Dans le flux du texte' : 'Objet libre déplaçable sur la page'}
                    </strong>
                  </span>
                </span>
                <span className="hidden lg:inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                  <Check className="w-3.5 h-3.5" /> Personnalisable ensuite dans l’inspecteur à droite
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs font-medium hover:border-slate-400"
                >
                  Annuler
                </button>
                {isStandardModelsGrid && highlightedModel && (
                  <button
                    type="button"
                    onClick={() => insertEditorialModel(highlightedModel, true)}
                    className="px-3.5 py-1 rounded-xl bs-edit-primary text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Insérer la sélection</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {previewModel && (
        <EditorialPreviewModal
          model={previewModel}
          title={customTitle.trim() || previewModel.defaultTitle}
          bodyText={customBody.trim() || previewModel.starterText}
          withBorder={withBorder}
          overrides={buildMergedOverrides(previewModel, previewModel.id === highlightedModel?.id)}
          onClose={() => setPreviewModel(null)}
          onCustomize={() => {
            setSelectedModelId(previewModel.id);
            setPreCustomizeOpen(true);
          }}
          onInsert={() => insertEditorialModel(previewModel, previewModel.id === highlightedModel?.id)}
        />
      )}
    </div>
  );
};
