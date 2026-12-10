import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Heart,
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
  X,
} from 'lucide-react';
import type {
  CalloutStylePreset,
  EditorialStyleOverrides,
  EditorialZoneItem,
  PinnedExternalSlot,
  SavedUserModelPreset,
} from '../../core/model/types';
import { CALLOUT_PRESETS, createId } from '../../core/model/defaults';
import { estimateCalloutHeightMm } from '../../core/editorial/editorialZones';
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
  deleteUserModelPreset,
  exportEditorialPackJson,
  importEditorialPackJson,
  loadEditorialLibraryState,
  loadPinnedSlotsForCategory,
  movePinnedSlot,
  recordModelUsageInLibrary,
  renameUserModelPreset,
  replacePinnedSlotWithComponent,
  resetPinnedSlotsForCategory,
  saveUserModelPreset,
  toggleFavoriteInLibrary,
  updatePinnedSlot,
  type EditorialLibraryState,
} from '../../core/storage/editorialLibraryStorage';
import { getLucideIconComponent } from '../../core/editorial/iconLibrary';
import { useBookStudio } from '../../state/useBookStudio';
import {
  CalloutCardRenderer,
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
  const [expandedFamilies, setExpandedFamilies] = useState<Record<string, boolean>>(() => ({
    [initialComponent.familyId]: true,
  }));
  const [selectedComponentId, setSelectedComponentId] = useState<string>(initialComponent.id);
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => getModelsForComponent(initialComponent.id)[0]?.id ?? ''
  );

  // Filtres & recherche avancée
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [genreFilter, setGenreFilter] = useState<BookGenreKey | 'all'>('all');
  const [styleFilter, setStyleFilter] = useState<'all' | 'minimaliste' | 'illustre' | 'professionnel' | 'academique'>('all');
  const [complexityFilter, setComplexityFilter] = useState<'all' | ComponentComplexity>('all');
  const [imageFilter, setImageFilter] = useState<'all' | 'with' | 'without'>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('recommended');

  // Personnalisation avant insertion
  const [customTitle, setCustomTitle] = useState('');
  const [customBody, setCustomBody] = useState('');
  const [customZones, setCustomZones] = useState<EditorialZoneItem[] | null>(null);
  const [customAccentColor, setCustomAccentColor] = useState<string>('');
  const [withBorder, setWithBorder] = useState<boolean>(false);
  const [preCustomizeOpen, setPreCustomizeOpen] = useState<boolean>(false);
  const [preOverrides, setPreOverrides] = useState<EditorialStyleOverrides>({});
  const [previewModel, setPreviewModel] = useState<EditorialModelVariant | null>(null);

  // Mes modèles / Éléments graphiques
  const [renamingPresetId, setRenamingPresetId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [graphicCollection, setGraphicCollection] = useState<GraphicSubCollectionId | 'all'>('all');
  const [graphicColor, setGraphicColor] = useState<string>('#2563EB');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  // Raccourcis affichés dehors (sélection active personnalisable)
  const [pinnedSlots, setPinnedSlots] = useState<PinnedExternalSlot[]>(() =>
    loadPinnedSlotsForCategory(doc.category)
  );
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);
  const [dockExpanded, setDockExpanded] = useState<boolean>(false);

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
    setCustomZones(null);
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
    const effectiveZonesRaw = isHighlighted && customZones ? customZones : model.zones;
    const finalZones = effectiveZonesRaw ? effectiveZonesRaw.map((z) => ({ ...z })) : undefined;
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
            zones: finalZones,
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
        heightMm:
          finalZones && finalZones.length > 0
            ? estimateCalloutHeightMm(
                {
                  componentId: comp.id,
                  title: finalTitle,
                  layoutVariant: model.layoutVariant,
                  columns: model.columns,
                },
                finalZones,
                finalBody,
                24,
                {
                  widthMm: 155,
                  fontSizePt: mergedOverrides.fontSizePt ?? 10,
                  lineHeight: mergedOverrides.lineHeight ?? 1.4,
                  allowShrink: true,
                  showControls: false,
                  hasFooterNote: Boolean(model.footerNote || model.referenceText),
                }
              )
            : 38,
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
          zones: finalZones,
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
        heightMm:
          preset.zones && preset.zones.length > 0
            ? estimateCalloutHeightMm(
                {
                  componentId: preset.componentId,
                  title: finalTitle,
                  layoutVariant: preset.layoutVariant,
                  columns: preset.columns ?? 1,
                },
                preset.zones,
                preset.starterText,
                24,
                {
                  widthMm: 155,
                  fontSizePt: overrides.fontSizePt ?? 10,
                  lineHeight: overrides.lineHeight ?? 1.4,
                  allowShrink: true,
                  showControls: false,
                }
              )
            : 42,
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

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = importEditorialPackJson(text);
      setLibState(res.state);
      const msg = 'Modèles importés avec succès.';
      setImportFeedback(msg);
      showToast(msg);
      setNavView('imported');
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
        {/* En-tête épuré pleine page */}
        <header className="px-5 py-2.5 border-b border-[var(--bs-border)] bg-[var(--bs-surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center gap-1.5 shrink-0 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour à l’éditeur</span>
            </button>
            <span className="h-4 w-px bs-trait-v shrink-0" />
            <h2 className="text-sm font-bold text-[var(--bs-text)] flex items-center gap-1.5 truncate">
              <LayoutGrid className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Page Concept</span>
            </h2>
          </div>

          <div className="flex-1 max-w-md min-w-[180px] relative">
            <Search className="w-3.5 h-3.5 text-[var(--bs-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un bloc, style ou thème…"
              aria-label="Rechercher un bloc didactique"
              className="w-full pl-8 pr-2.5 py-1.5 rounded-[6px] bg-[var(--bs-surface-alt)] border border-[var(--bs-border)] text-xs outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-3 shrink-0 text-[11.5px]">
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              className={`px-2 py-1 rounded-[6px] flex items-center gap-1 font-medium transition ${
                filtersOpen
                  ? 'text-blue-600 bg-blue-50 dark:bg-blue-950/30'
                  : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Filtres</span>
            </button>

            <span className="h-4 w-px bs-trait-v" />

            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setDidacticModalInline(false)}
                className={`pb-0.5 border-b-2 font-medium transition ${
                  !didacticModalInline
                    ? 'border-blue-600 text-blue-600 font-semibold'
                    : 'border-transparent text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                }`}
              >
                Libre &amp; déplaçable
              </button>
              <button
                type="button"
                onClick={() => setDidacticModalInline(true)}
                className={`pb-0.5 border-b-2 font-medium transition ${
                  didacticModalInline
                    ? 'border-blue-600 text-blue-600 font-semibold'
                    : 'border-transparent text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                }`}
              >
                Ancré dans le flux
              </button>
            </div>
          </div>
        </header>

        {/* Panneau Filtres & Import/Export dépliable uniquement sur clic */}
        {filtersOpen && (
          <div className="px-5 py-2 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)] flex flex-wrap items-center gap-2 text-[11px] shrink-0">
            <select
              aria-label="Filtrer par genre de livre"
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value as BookGenreKey | 'all')}
              className="px-2 py-1 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)]"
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
              className="px-2 py-1 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)]"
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
              className="px-2 py-1 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)]"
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
              className="px-2 py-1 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <option value="all">Image : tout</option>
              <option value="with">Avec image</option>
              <option value="without">Sans image</option>
            </select>

            <select
              aria-label="Trier les composants"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="px-2 py-1 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <option value="recommended">Tri : Recommandés</option>
              <option value="most-used">Plus utilisés</option>
              <option value="favorites">Favoris d’abord</option>
              <option value="alpha">Alphabétique (A–Z)</option>
              <option value="custom">Ordre du catalogue</option>
            </select>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="px-2 py-1 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 flex items-center gap-1"
              >
                <Upload className="w-3 h-3" />
                <span>Importer (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadJsonFile('bibliotheque-editoriale-bookstudio.json', exportEditorialPackJson());
                  showToast('Pack éditorial JSON exporté');
                }}
                className="px-2 py-1 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>Exporter</span>
              </button>
            </div>
          </div>
        )}

        {/* Barre fine des blocs affichés dehors : cliquez un emplacement pour le personnaliser */}
        <section
          aria-label="Sélection affichée dehors"
          className="px-5 py-1.5 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)] shrink-0 space-y-1.5"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--bs-muted)] shrink-0 mr-1">
              <Pin className="w-3 h-3 text-blue-600" />
              <span>Dehors :</span>
            </span>
            <div className="flex items-center gap-1 flex-1 min-w-0">
              {pinnedSlots.map((slot, idx) => {
                const isSelectedSlot = idx === selectedSlotIdx;
                return (
                  <button
                    key={`${slot.id}-${idx}`}
                    type="button"
                    onClick={() => {
                      if (dockExpanded && isSelectedSlot) {
                        setDockExpanded(false);
                      } else {
                        setSelectedSlotIdx(idx);
                        setDockExpanded(true);
                      }
                      const comp = EDITORIAL_COMPONENTS_100.find((c) => c.id === slot.componentId);
                      if (comp) handleSelectComponent(comp);
                    }}
                    aria-label={`Emplacement externe ${slot.label}`}
                    className={`px-2 py-1 rounded-[5px] text-[11px] transition flex items-center gap-1.5 min-w-0 shrink-0 ${
                      isSelectedSlot && dockExpanded
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-200 font-semibold border-b-2 border-blue-600'
                        : isSelectedSlot
                        ? 'text-[var(--bs-text)] font-semibold bg-[var(--bs-surface)]'
                        : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:bg-[var(--bs-surface)]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: slot.accentColor }}
                    />
                    <span className="max-w-[115px] truncate">{slot.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                const reset = resetPinnedSlotsForCategory(doc.category);
                setPinnedSlots(reset);
                setSelectedSlotIdx(0);
                showToast('Sélection rapide réinitialisée');
              }}
              title="Réinitialiser les raccourcis dehors"
              aria-label="Réinitialiser les raccourcis dehors"
              className="p-1 rounded-[5px] text-[var(--bs-muted)] hover:text-[var(--bs-text)] shrink-0 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {dockExpanded && activeSlot && (
            <div className="pt-1 border-t border-[var(--bs-border)] flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-[10.5px] font-semibold text-blue-600 shrink-0">
                Personnaliser ce raccourci :
              </span>
              <input
                type="text"
                aria-label="Nom affiché dehors"
                value={activeSlot.label}
                onChange={(e) =>
                  setPinnedSlots(updatePinnedSlot(doc.category, selectedSlotIdx, { label: e.target.value }))
                }
                placeholder="Nom affiché dehors…"
                className="w-40 px-2 py-0.5 rounded-[5px] border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[11px] font-medium outline-none focus:border-blue-500"
              />
              <label className="flex items-center gap-1 text-[var(--bs-muted)]">
                <span>Couleur</span>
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
                className="px-2 py-0.5 rounded-[5px] border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[11px]"
              >
                {CALLOUT_STYLE_PRESETS.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.label}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1 cursor-pointer">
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
                  className="p-1 rounded-[5px] hover:bg-[var(--bs-surface)] disabled:opacity-35"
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
                  className="p-1 rounded-[5px] hover:bg-[var(--bs-surface)] disabled:opacity-35"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDockExpanded(false)}
                  title="Refermer"
                  className="px-1.5 py-0.5 text-[11px] font-semibold text-blue-600 hover:text-blue-700 dark:hover:text-blue-400 transition-colors flex items-center gap-0.5"
                >
                  <Check className="w-3 h-3" />
                  <span>OK</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {importFeedback && (
          <div className="px-5 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-200 flex items-center justify-between shrink-0">
            <span>{importFeedback}</span>
            <button type="button" onClick={() => setImportFeedback(null)} aria-label="Fermer le message" className="p-1 rounded-[5px] hover:bg-emerald-100 dark:hover:bg-emerald-900/40">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Corps principal : Une seule colonne gauche scrollable + Zone centrale */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[248px_1fr] overflow-hidden">
          <aside className="border-b md:border-b-0 md:border-r border-[var(--bs-border)] overflow-y-auto bg-[var(--bs-surface-alt)] p-2.5 space-y-3">
            <div className="space-y-0.5">
              {navItems.map((item) => {
                const active = navView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setNavView(item.id)}
                    className={`w-full px-2.5 py-1.5 rounded-[6px] text-[11.5px] text-left truncate transition ${
                      active
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'text-[var(--bs-text)] hover:bg-[var(--bs-surface)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="border-t border-[var(--bs-border)] pt-2.5 space-y-1.5">
              {filteredComponents.length === 0 ? (
                <div className="py-6 text-center text-xs text-[var(--bs-muted)]">
                  Aucun composant trouvé.
                </div>
              ) : navView === 'all-components' ? (
                <div className="space-y-0.5">
                  {filteredComponents.map((comp) => {
                    const isActive = comp.id === selectedComponent.id && isStandardModelsGrid;
                    const IconC = getLucideIconComponent(comp.icon);
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        onClick={() => handleSelectComponent(comp)}
                        className={`w-full text-left px-2 py-1.5 rounded-[6px] text-[11.5px] flex items-center gap-2 transition ${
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
                    expandedFamilies[fam.id] ||
                    fam.id === selectedComponent.familyId;
                  return (
                    <div key={fam.id} className="space-y-0.5">
                      <button
                        type="button"
                        onClick={() => toggleFamilyExpand(fam.id)}
                        className="w-full px-1.5 py-1 rounded-[5px] hover:bg-[var(--bs-surface)] text-[10.5px] font-bold uppercase tracking-wider text-[var(--bs-muted)] flex items-center gap-1.5"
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
                                className={`w-full text-left px-2 py-1 rounded-[6px] text-[11.5px] flex items-center gap-1.5 transition ${
                                  isActive
                                    ? 'bg-blue-600 text-white font-semibold'
                                    : 'hover:bg-[var(--bs-surface)] text-[var(--bs-text)]'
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
          </aside>

          {/* Zone centrale */}
          <div className="flex flex-col min-h-0 overflow-hidden bg-[var(--bs-surface)]">
            {/* VUE STANDARD : Modèles d'un composant */}
            {isStandardModelsGrid && (
              <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
                <div className="pb-2.5 border-b border-[var(--bs-border)]/60 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <SelectedCompIcon
                      className="w-4 h-4 shrink-0"
                      style={{ color: customAccentColor || selectedComponent.accentColor }}
                    />
                    <h3 className="text-sm font-bold text-[var(--bs-text)] truncate">
                      {selectedComponent.name}
                    </h3>
                    <span className="text-[11px] text-[var(--bs-muted)] hidden sm:inline">
                      · {selectedFamilyMeta?.shortName}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(selectedComponent.id)}
                      title="Ajouter aux favoris"
                      className="p-0.5 text-[var(--bs-muted)] hover:text-amber-500"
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

                  <div className="flex items-center gap-3 flex-wrap text-[11px]">
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder={`Titre perso (${selectedComponent.sampleTitle})`}
                      aria-label="Titre personnalisé du bloc"
                      className="w-44 px-1.5 py-0.5 border-b border-[var(--bs-border)] focus:border-blue-500 bg-transparent text-xs outline-none"
                    />
                    <label className="flex items-center gap-1 cursor-pointer select-none text-[var(--bs-muted)] hover:text-[var(--bs-text)]">
                      <input
                        type="checkbox"
                        aria-label="Ajouter un contour"
                        checked={withBorder}
                        onChange={(e) => setWithBorder(e.target.checked)}
                      />
                      <span>Contour</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer text-[var(--bs-muted)]">
                      <span>Couleur</span>
                      <input
                        type="color"
                        aria-label="Couleur d’accent du bloc"
                        value={customAccentColor || selectedComponent.accentColor}
                        onChange={(e) => setCustomAccentColor(e.target.value)}
                        className="w-5 h-4 border-0 bg-transparent cursor-pointer"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handlePinComponentToSelectedSlot(selectedComponent)}
                      aria-label="Afficher ce bloc dehors"
                      className="text-blue-600 hover:text-blue-700 dark:hover:text-blue-400 transition-colors font-semibold flex items-center gap-1"
                    >
                      <Pin className="w-3 h-3" />
                      <span>Afficher dehors</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreCustomizeOpen((v) => !v)}
                      className={`font-semibold flex items-center gap-1 transition-colors ${
                        preCustomizeOpen ? 'text-blue-600 dark:text-blue-400' : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                      }`}
                    >
                      <Sliders className="w-3 h-3" />
                      <span>Personnaliser</span>
                    </button>
                  </div>
                </div>
                  {preCustomizeOpen && highlightedModel && (
                    <EditorialPreCustomizePanel
                      model={highlightedModel}
                      overrides={preOverrides}
                      customTitle={customTitle}
                      customBody={customBody}
                      customZones={customZones ?? undefined}
                      onChangeOverrides={setPreOverrides}
                      onChangeTitle={setCustomTitle}
                      onChangeBody={setCustomBody}
                      onChangeZones={setCustomZones}
                      onReset={() => {
                        setPreOverrides({});
                        setCustomTitle('');
                        setCustomBody('');
                        setCustomZones(null);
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
                      const previewZones =
                        isHighlighted && customZones ? customZones : model.zones;
                      const previewColor =
                        effectiveOverrides.primaryColor || customAccentColor || model.accentColor;

                      return (
                        <div
                          key={model.id}
                          onClick={() => {
                            if (model.id !== selectedModelId) {
                              setSelectedModelId(model.id);
                              setCustomZones(null);
                            }
                          }}
                          className={`group rounded-[8px] border p-3 flex flex-col gap-2 transition cursor-pointer ${
                            isHighlighted
                              ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20 shadow-[var(--bs-shadow-sm)]'
                              : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-400 hover:bg-[var(--bs-surface)]'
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
                              className="p-1 rounded-[5px] hover:bg-[var(--bs-surface)] shrink-0"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  isFav ? 'fill-rose-500 text-rose-500' : 'text-[var(--bs-muted)]'
                                }`}
                              />
                            </button>
                          </div>

                          <div className="h-32 rounded-[7px] overflow-hidden bg-white p-1.5 pointer-events-none border border-[var(--bs-border)]">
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
                              componentId={model.componentId}
                              layoutVariant={model.layoutVariant}
                              zones={previewZones}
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
                              className="flex-1 py-1.5 px-2.5 rounded-[6px] text-xs font-semibold bs-edit-primary flex items-center justify-center gap-1 transition"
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
                              className="p-1.5 rounded-[6px] border border-[var(--bs-border)] hover:border-blue-500 bg-[var(--bs-surface)]"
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
                              className="p-1.5 rounded-[6px] border border-[var(--bs-border)] hover:border-blue-500 bg-[var(--bs-surface)]"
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
                              className="p-1.5 rounded-[6px] border border-[var(--bs-border)] hover:border-blue-500 bg-[var(--bs-surface)]"
                            >
                              <Sliders className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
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
                        className="rounded-[8px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] p-3.5 flex flex-col gap-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <IconC className="w-4 h-4 shrink-0" style={{ color: component.accentColor }} />
                            <span className="text-xs font-bold truncate">{component.name}</span>
                          </div>
                        </div>
                        <div className="text-[10.5px] px-2 py-1 rounded-[5px] bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border border-amber-200">
                          {reason}
                        </div>
                        {firstModel && (
                          <div className="h-24 rounded-[7px] overflow-hidden bg-white p-1.5 pointer-events-none border border-[var(--bs-border)]">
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
                            className="flex-1 py-1.5 px-2.5 rounded-[6px] border border-[var(--bs-border)] hover:border-blue-500 text-[11px] font-semibold"
                          >
                            Voir les modèles
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePinComponentToSelectedSlot(component)}
                            title="Afficher dehors"
                            className="py-1.5 px-2 rounded-[6px] border border-[var(--bs-border)] hover:border-blue-500 text-[11px]"
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          {firstModel && (
                            <button
                              type="button"
                              onClick={() => insertEditorialModel(firstModel, false)}
                              className="py-1.5 px-3 rounded-[6px] bs-edit-primary text-[11px] font-semibold"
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
                  <div className="py-12 text-center text-xs text-[var(--bs-muted)] border border-dashed border-[var(--bs-border)] rounded-[8px]">
                    {navView === 'favorites'
                      ? 'Aucun favori enregistré. Cliquez sur le cœur d’un modèle pour le retrouver ici.'
                      : 'Aucun modèle inséré récemment dans cette session.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {(navView === 'favorites' ? favoriteModels : recentModels).map((model) => (
                      <div
                        key={model.id}
                        className="rounded-[8px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] p-3 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{model.name}</div>
                            <div className="text-[10.5px] text-[var(--bs-muted)] truncate">{model.styleLabel}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(model.id)}
                            className="p-1 rounded-[5px] hover:bg-[var(--bs-surface)]"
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
                        <div className="h-28 rounded-[7px] overflow-hidden bg-white p-1.5 pointer-events-none border border-[var(--bs-border)]">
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
                          className="w-full py-1.5 px-3 rounded-[6px] text-xs font-semibold bs-edit-primary flex items-center justify-center gap-1"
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
                  <div className="py-12 text-center text-xs text-[var(--bs-muted)] border border-dashed border-[var(--bs-border)] rounded-[8px]">
                    Aucun modèle enregistré ici. Ouvrez un composant, cliquez sur « Personnaliser » puis « Enregistrer comme nouveau modèle ».
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {(navView === 'imported' ? importedModels : libState.savedModels).map((preset) => (
                      <div
                        key={preset.id}
                        className="rounded-[8px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] p-3 flex flex-col gap-2"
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
                              className="flex-1 px-2 py-0.5 rounded-[5px] border border-blue-500 text-xs bg-white text-slate-900"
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
                              className="p-1 rounded-[5px] hover:bg-[var(--bs-surface)]"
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
                              className="p-1 rounded-[5px] hover:bg-[var(--bs-surface)]"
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
                              className="p-1 rounded-[5px] hover:bg-[var(--bs-surface)]"
                            >
                              <Download className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Supprimer"
                              onClick={() => setLibState(deleteUserModelPreset(preset.id))}
                              className="p-1 rounded-[5px] text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="h-28 rounded-[7px] overflow-hidden bg-white p-1.5 pointer-events-none border border-[var(--bs-border)]">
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
                          className="w-full py-1.5 px-3 rounded-[6px] text-xs font-semibold bs-edit-primary flex items-center justify-center gap-1"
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
                  <label className="flex items-center gap-2 text-xs px-2.5 py-1 rounded-[6px] border border-[var(--bs-border)]">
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
                    className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold border ${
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
                      className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold border ${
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
                        className="rounded-[8px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] p-3 flex flex-col gap-2"
                      >
                        <div className="text-xs font-bold truncate">{asset.name}</div>
                        <div className="h-16 rounded-[7px] bg-white border border-[var(--bs-border)] flex items-center justify-center p-2 overflow-hidden">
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
                          className="w-full py-1 px-2 rounded-[6px] text-[11px] font-semibold bs-edit-primary"
                        >
                          Insérer
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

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
