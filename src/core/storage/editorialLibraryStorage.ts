import type {
  CalloutStylePreset,
  CustomEditorialComponentDef,
  CustomEditorialFamily,
  EditorialStyleOverrides,
  PinnedExternalSlot,
  ProjectCategory,
  SavedUserModelPreset,
} from '../model/types';
import { CALLOUT_PRESETS } from '../model/defaults';
import {
  EDITORIAL_COMPONENTS_100,
  EDITORIAL_FAMILIES,
  type EditorialComponentDef,
} from '../editorial/editorialLibraryCatalog';

export interface UserPalettePreset {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  bgColor: string;
  textColor: string;
  accentColor: string;
}

export interface UserTextStylePreset {
  id: string;
  name: string;
  titleFont: string;
  bodyFont: string;
  fontSizePt: number;
  lineHeight: number;
  titleColor?: string;
  textColor?: string;
}

export interface EditorialLibraryState {
  customFamilies: CustomEditorialFamily[];
  customComponents: CustomEditorialComponentDef[];
  savedModels: SavedUserModelPreset[];
  favoriteIds: string[]; // model IDs or component IDs or custom IDs
  recentModelIds: string[];
  usageCounts: Record<string, number>;
  userPalettes: UserPalettePreset[];
  userTextStyles: UserTextStylePreset[];
  pinnedByCategory?: Record<string, PinnedExternalSlot[]>;
}

const STORAGE_KEY = 'bookstudio_editorial_library_v1';

const DEFAULT_CUSTOM_FAMILIES: CustomEditorialFamily[] = [
  { id: 'custom-pedagogie', name: 'Mes blocs pédagogiques', color: '#4F46E5', order: 1, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'custom-litteraire', name: 'Mes modèles littéraires', color: '#991B1B', order: 2, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'custom-scientifique', name: 'Mes fiches scientifiques', color: '#0284C7', order: 3, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'custom-religieux', name: 'Mes encadrés religieux', color: '#854D0E', order: 4, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'custom-roman', name: 'Mes modèles de roman', color: '#7C3AED', order: 5, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'custom-perso', name: 'Mes compositions personnelles', color: '#0F766E', order: 6, createdAt: '2026-01-01T00:00:00.000Z' },
];

export const DEFAULT_EDITORIAL_PALETTES: UserPalettePreset[] = [
  { id: 'pal-azur', name: 'Azur Académique', primary: '#1E3A8A', secondary: '#3B82F6', bgColor: '#EFF6FF', textColor: '#1E293B', accentColor: '#0EA5E9' },
  { id: 'pal-emeraude', name: 'Émeraude Nature', primary: '#065F46', secondary: '#10B981', bgColor: '#ECFDF5', textColor: '#14281D', accentColor: '#D97706' },
  { id: 'pal-bordeaux', name: 'Bordeaux Littéraire', primary: '#881337', secondary: '#E11D48', bgColor: '#FFF1F2', textColor: '#292220', accentColor: '#B4833E' },
  { id: 'pal-ambre', name: 'Ambre Solaire', primary: '#B45309', secondary: '#F59E0B', bgColor: '#FFFBEB', textColor: '#292524', accentColor: '#EA580C' },
  { id: 'pal-ardoise', name: 'Ardoise Sobre', primary: '#1E293B', secondary: '#64748B', bgColor: '#F8FAFC', textColor: '#0F172A', accentColor: '#4F46E5' },
  { id: 'pal-indigo', name: 'Indigo Éditorial', primary: '#4338CA', secondary: '#818CF8', bgColor: '#EEF2FF', textColor: '#1E1B4B', accentColor: '#EC4899' },
];

function buildSlotFromComponent(
  comp: EditorialComponentDef,
  idx: number,
  overrides?: Partial<PinnedExternalSlot>
): PinnedExternalSlot {
  const fam = EDITORIAL_FAMILIES.find((f) => f.id === comp.familyId);
  return {
    id: `slot_${comp.id}_${idx}`,
    componentId: comp.id,
    variant: comp.variant,
    label: overrides?.label || comp.name,
    familyLabel: overrides?.familyLabel || fam?.shortName || 'Édition',
    accentColor: overrides?.accentColor || comp.accentColor || CALLOUT_PRESETS[comp.variant]?.defaultColor || '#2563EB',
    stylePreset: overrides?.stylePreset || 'classic',
    borderless: overrides?.borderless ?? true,
    defaultBody: overrides?.defaultBody || comp.sampleBody,
    styleOverrides: overrides?.styleOverrides,
  };
}

export function getDefaultPinnedSlotsForCategory(category: ProjectCategory): PinnedExternalSlot[] {
  const specs: { compId: string; label?: string; stylePreset?: CalloutStylePreset }[] = (() => {
    if (category === 'litterature') {
      return [
        { compId: 'C051', label: 'Citation simple' },
        { compId: 'C052', label: 'Citation d’auteur' },
        { compId: 'C053', label: 'Extrait littéraire' },
        { compId: 'C054', label: 'Champ lexical' },
        { compId: 'C055', label: 'Figure de style' },
        { compId: 'C056', label: 'Portrait de personnage' },
        { compId: 'C081', label: 'Ouverture de chapitre' },
        { compId: 'C082', label: 'Dialogue mis en forme' },
        { compId: 'C084', label: 'Journal intime' },
        { compId: 'C085', label: 'Lettre' },
      ];
    }
    if (category === 'guides-pratiques' || category === 'livres-professionnels' || category === 'catalogues') {
      return [
        { compId: 'C071', label: 'Check-list pratique' },
        { compId: 'C072', label: 'Procédure étape par étape' },
        { compId: 'C073', label: 'Fiche outil / technique' },
        { compId: 'C025', label: 'Étude de cas' },
        { compId: 'C044', label: 'Astuce' },
        { compId: 'C041', label: 'Attention' },
        { compId: 'C012', label: 'À retenir' },
        { compId: 'C075', label: 'Indicateur / KPI' },
        { compId: 'C046', label: 'Remarque importante' },
        { compId: 'C020', label: 'Synthèse' },
      ];
    }
    if (category === 'magazines' || category === 'presentations-visuelles') {
      return [
        { compId: 'C051', label: 'Citation en exergue' },
        { compId: 'C091', label: 'Galerie visuelle' },
        { compId: 'C025', label: 'Dossier / Étude de cas' },
        { compId: 'C069', label: 'Chronologie' },
        { compId: 'C056', label: 'Portrait' },
        { compId: 'C093', label: 'Infographie clé' },
        { compId: 'C049', label: 'Encart info' },
        { compId: 'C027', label: 'Comparaison' },
        { compId: 'C050', label: 'Note de la rédaction' },
        { compId: 'C100', label: 'Conclusion d’article' },
      ];
    }
    // Scolaire, Manuels pédagogiques, Cahiers d'exercices, Formation, Rapports
    return [
      { compId: 'C001', label: 'Objectif pédagogique' },
      { compId: 'C011', label: 'Définition' },
      { compId: 'C012', label: 'À retenir' },
      { compId: 'C014', label: 'Théorème / Propriété' },
      { compId: 'C015', label: 'Formule clé' },
      { compId: 'C021', label: 'Méthode & Exemple' },
      { compId: 'C024', label: 'Activité / Atelier' },
      { compId: 'C031', label: 'Exercice simple' },
      { compId: 'C033', label: 'QCM / Quiz rapide' },
      { compId: 'C041', label: 'Attention' },
    ];
  })();

  return specs.map((spec, idx) => {
    const comp = EDITORIAL_COMPONENTS_100.find((c) => c.id === spec.compId) ?? EDITORIAL_COMPONENTS_100[idx];
    return buildSlotFromComponent(comp, idx, {
      label: spec.label || comp.name,
      stylePreset: spec.stylePreset,
    });
  });
}

export function createDefaultEditorialLibraryState(): EditorialLibraryState {
  return {
    customFamilies: DEFAULT_CUSTOM_FAMILIES,
    customComponents: [],
    savedModels: [],
    favoriteIds: [],
    recentModelIds: [],
    usageCounts: {},
    userPalettes: DEFAULT_EDITORIAL_PALETTES,
    userTextStyles: [],
    pinnedByCategory: {},
  };
}

function safeParseState(raw: string | null): EditorialLibraryState {
  if (!raw) return createDefaultEditorialLibraryState();
  try {
    const parsed = JSON.parse(raw) as Partial<EditorialLibraryState>;
    const base = createDefaultEditorialLibraryState();
    return {
      customFamilies: Array.isArray(parsed.customFamilies) && parsed.customFamilies.length > 0 ? parsed.customFamilies : base.customFamilies,
      customComponents: Array.isArray(parsed.customComponents) ? parsed.customComponents : [],
      savedModels: Array.isArray(parsed.savedModels) ? parsed.savedModels : [],
      favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : [],
      recentModelIds: Array.isArray(parsed.recentModelIds) ? parsed.recentModelIds : [],
      usageCounts: parsed.usageCounts && typeof parsed.usageCounts === 'object' ? parsed.usageCounts : {},
      userPalettes: Array.isArray(parsed.userPalettes) && parsed.userPalettes.length > 0 ? parsed.userPalettes : base.userPalettes,
      userTextStyles: Array.isArray(parsed.userTextStyles) ? parsed.userTextStyles : [],
      pinnedByCategory: parsed.pinnedByCategory && typeof parsed.pinnedByCategory === 'object' ? parsed.pinnedByCategory : {},
    };
  } catch {
    return createDefaultEditorialLibraryState();
  }
}

export function loadEditorialLibraryState(): EditorialLibraryState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultEditorialLibraryState();
    }
    return safeParseState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return createDefaultEditorialLibraryState();
  }
}

export function saveEditorialLibraryState(state: EditorialLibraryState): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      window.dispatchEvent(new CustomEvent('bs-editorial-library-changed'));
    }
  } catch {
    // ignore quota errors gracefully
  }
}

export function loadPinnedSlotsForCategory(category: ProjectCategory): PinnedExternalSlot[] {
  const state = loadEditorialLibraryState();
  const stored = state.pinnedByCategory?.[category];
  if (Array.isArray(stored) && stored.length === 10) {
    return stored;
  }
  return getDefaultPinnedSlotsForCategory(category);
}

export function savePinnedSlotsForCategory(category: ProjectCategory, slots: PinnedExternalSlot[]): PinnedExternalSlot[] {
  const normalized = slots.slice(0, 10);
  const state = loadEditorialLibraryState();
  const next: EditorialLibraryState = {
    ...state,
    pinnedByCategory: {
      ...(state.pinnedByCategory ?? {}),
      [category]: normalized,
    },
  };
  saveEditorialLibraryState(next);
  return normalized;
}

export function updatePinnedSlot(
  category: ProjectCategory,
  slotIndex: number,
  patch: Partial<PinnedExternalSlot>
): PinnedExternalSlot[] {
  const slots = loadPinnedSlotsForCategory(category);
  const next = slots.map((s, idx) => (idx === slotIndex ? { ...s, ...patch } : s));
  return savePinnedSlotsForCategory(category, next);
}

export function replacePinnedSlotWithComponent(
  category: ProjectCategory,
  slotIndex: number,
  comp: EditorialComponentDef,
  overrides?: Partial<PinnedExternalSlot>
): PinnedExternalSlot[] {
  const slots = loadPinnedSlotsForCategory(category);
  const safeIdx = Math.max(0, Math.min(slots.length - 1, slotIndex));
  const replacement = buildSlotFromComponent(comp, safeIdx, overrides);
  const next = slots.map((s, idx) => (idx === safeIdx ? replacement : s));
  return savePinnedSlotsForCategory(category, next);
}

export function replacePinnedSlotWithCustomComponent(
  category: ProjectCategory,
  slotIndex: number,
  customComp: CustomEditorialComponentDef
): PinnedExternalSlot[] {
  const slots = loadPinnedSlotsForCategory(category);
  const safeIdx = Math.max(0, Math.min(slots.length - 1, slotIndex));
  const replacement: PinnedExternalSlot = {
    id: `slot_${customComp.id}_${safeIdx}`,
    componentId: customComp.id,
    variant: 'memo',
    label: customComp.name,
    familyLabel: 'Mes créations',
    accentColor: customComp.accentColor || '#4F46E5',
    stylePreset: 'classic',
    borderless: customComp.borderWidthPx === 0,
    customComponentId: customComp.id,
  };
  const next = slots.map((s, idx) => (idx === safeIdx ? replacement : s));
  return savePinnedSlotsForCategory(category, next);
}

export function movePinnedSlot(
  category: ProjectCategory,
  slotIndex: number,
  direction: 'left' | 'right'
): PinnedExternalSlot[] {
  const slots = [...loadPinnedSlotsForCategory(category)];
  const target = direction === 'left' ? slotIndex - 1 : slotIndex + 1;
  if (slotIndex < 0 || slotIndex >= slots.length || target < 0 || target >= slots.length) {
    return slots;
  }
  const tmp = slots[slotIndex];
  slots[slotIndex] = slots[target];
  slots[target] = tmp;
  return savePinnedSlotsForCategory(category, slots);
}

export function resetPinnedSlotsForCategory(category: ProjectCategory): PinnedExternalSlot[] {
  const defaults = getDefaultPinnedSlotsForCategory(category);
  return savePinnedSlotsForCategory(category, defaults);
}

export function toggleFavoriteInLibrary(id: string): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const exists = state.favoriteIds.includes(id);
  const next: EditorialLibraryState = {
    ...state,
    favoriteIds: exists ? state.favoriteIds.filter((item) => item !== id) : [id, ...state.favoriteIds],
  };
  saveEditorialLibraryState(next);
  return next;
}

export function recordModelUsageInLibrary(modelId: string): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const nextRecent = [modelId, ...state.recentModelIds.filter((id) => id !== modelId)].slice(0, 30);
  const nextCounts = {
    ...state.usageCounts,
    [modelId]: (state.usageCounts[modelId] ?? 0) + 1,
  };
  const next: EditorialLibraryState = {
    ...state,
    recentModelIds: nextRecent,
    usageCounts: nextCounts,
  };
  saveEditorialLibraryState(next);
  return next;
}

export function saveUserModelPreset(preset: SavedUserModelPreset): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const filtered = state.savedModels.filter((m) => m.id !== preset.id);
  const next: EditorialLibraryState = {
    ...state,
    savedModels: [preset, ...filtered],
  };
  saveEditorialLibraryState(next);
  return next;
}

export function deleteUserModelPreset(id: string): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const next: EditorialLibraryState = {
    ...state,
    savedModels: state.savedModels.filter((m) => m.id !== id),
    favoriteIds: state.favoriteIds.filter((fid) => fid !== id),
  };
  saveEditorialLibraryState(next);
  return next;
}

export function renameUserModelPreset(id: string, name: string): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const next: EditorialLibraryState = {
    ...state,
    savedModels: state.savedModels.map((m) => (m.id === id ? { ...m, name } : m)),
  };
  saveEditorialLibraryState(next);
  return next;
}

export function saveCustomComponentDef(def: CustomEditorialComponentDef): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const exists = state.customComponents.some((c) => c.id === def.id);
  const next: EditorialLibraryState = {
    ...state,
    customComponents: exists
      ? state.customComponents.map((c) => (c.id === def.id ? def : c))
      : [def, ...state.customComponents],
  };
  saveEditorialLibraryState(next);
  return next;
}

export function deleteCustomComponentDef(id: string): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const next: EditorialLibraryState = {
    ...state,
    customComponents: state.customComponents.filter((c) => c.id !== id),
    favoriteIds: state.favoriteIds.filter((fid) => fid !== id),
  };
  saveEditorialLibraryState(next);
  return next;
}

export function upsertCustomFamily(family: CustomEditorialFamily): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const exists = state.customFamilies.some((f) => f.id === family.id);
  const next: EditorialLibraryState = {
    ...state,
    customFamilies: exists
      ? state.customFamilies.map((f) => (f.id === family.id ? family : f))
      : [...state.customFamilies, family],
  };
  saveEditorialLibraryState(next);
  return next;
}

export function deleteCustomFamily(id: string): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const remaining = state.customFamilies.filter((f) => f.id !== id);
  const fallbackFamilyId = remaining[0]?.id ?? 'custom-perso';
  const next: EditorialLibraryState = {
    ...state,
    customFamilies: remaining.length > 0 ? remaining : DEFAULT_CUSTOM_FAMILIES,
    customComponents: state.customComponents.map((c) =>
      c.familyId === id ? { ...c, familyId: fallbackFamilyId } : c
    ),
  };
  saveEditorialLibraryState(next);
  return next;
}

export function reorderCustomFamily(id: string, direction: 'up' | 'down'): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const sorted = [...state.customFamilies].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex((f) => f.id === id);
  if (idx === -1) return state;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return state;
  const tmp = sorted[idx];
  sorted[idx] = sorted[swapIdx];
  sorted[swapIdx] = tmp;
  const normalized = sorted.map((f, index) => ({ ...f, order: index + 1 }));
  const next: EditorialLibraryState = { ...state, customFamilies: normalized };
  saveEditorialLibraryState(next);
  return next;
}

export function saveUserPalette(palette: UserPalettePreset): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const next: EditorialLibraryState = {
    ...state,
    userPalettes: [palette, ...state.userPalettes.filter((p) => p.id !== palette.id)],
  };
  saveEditorialLibraryState(next);
  return next;
}

export function saveUserTextStyle(overrides: EditorialStyleOverrides, name: string): EditorialLibraryState {
  const state = loadEditorialLibraryState();
  const preset: UserTextStylePreset = {
    id: `tstyle_${Date.now()}`,
    name,
    titleFont: overrides.titleFont || 'Merriweather',
    bodyFont: overrides.bodyFont || 'Open Sans',
    fontSizePt: overrides.fontSizePt ?? 10,
    lineHeight: overrides.lineHeight ?? 1.4,
    titleColor: overrides.titleColor,
    textColor: overrides.textColor,
  };
  const next: EditorialLibraryState = {
    ...state,
    userTextStyles: [preset, ...state.userTextStyles.slice(0, 19)],
  };
  saveEditorialLibraryState(next);
  return next;
}

export interface EditorialExportBundle {
  format: 'bookstudio-editorial-library-v1';
  exportedAt: string;
  savedModels: SavedUserModelPreset[];
  customComponents: CustomEditorialComponentDef[];
  customFamilies: CustomEditorialFamily[];
}

export function exportEditorialPackJson(items?: {
  savedModels?: SavedUserModelPreset[];
  customComponents?: CustomEditorialComponentDef[];
  customFamilies?: CustomEditorialFamily[];
}): string {
  const state = loadEditorialLibraryState();
  const payload: EditorialExportBundle = {
    format: 'bookstudio-editorial-library-v1',
    exportedAt: new Date().toISOString(),
    savedModels: items?.savedModels ?? state.savedModels,
    customComponents: items?.customComponents ?? state.customComponents,
    customFamilies: items?.customFamilies ?? state.customFamilies,
  };
  return JSON.stringify(payload, null, 2);
}

export function importEditorialPackJson(jsonText: string): {
  state: EditorialLibraryState;
  importedModelsCount: number;
  importedComponentsCount: number;
} {
  const parsed = JSON.parse(jsonText) as Partial<EditorialExportBundle> & {
    component?: CustomEditorialComponentDef;
    model?: SavedUserModelPreset;
  };
  const state = loadEditorialLibraryState();
  const now = new Date().toISOString();

  const incomingModels: SavedUserModelPreset[] = Array.isArray(parsed.savedModels)
    ? parsed.savedModels
    : parsed.model
      ? [parsed.model]
      : [];
  const incomingComponents: CustomEditorialComponentDef[] = Array.isArray(parsed.customComponents)
    ? parsed.customComponents
    : parsed.component
      ? [parsed.component]
      : [];
  const incomingFamilies: CustomEditorialFamily[] = Array.isArray(parsed.customFamilies)
    ? parsed.customFamilies
    : [];

  if (incomingModels.length === 0 && incomingComponents.length === 0) {
    throw new Error('Aucun composant ou modèle éditorial valide trouvé dans le fichier JSON.');
  }

  const stampedModels = incomingModels.map((m, idx) => ({
    ...m,
    id: m.id && !state.savedModels.some((e) => e.id === m.id) ? m.id : `imp_mod_${Date.now()}_${idx}`,
    isImported: true,
    createdAt: m.createdAt || now,
  }));

  const stampedComponents = incomingComponents.map((c, idx) => ({
    ...c,
    id: c.id && !state.customComponents.some((e) => e.id === c.id) ? c.id : `imp_cmp_${Date.now()}_${idx}`,
    isImported: true,
    createdAt: c.createdAt || now,
    updatedAt: now,
  }));

  const existingFamIds = new Set(state.customFamilies.map((f) => f.id));
  const mergedFamilies = [
    ...state.customFamilies,
    ...incomingFamilies.filter((f) => !existingFamIds.has(f.id)),
  ];

  const next: EditorialLibraryState = {
    ...state,
    customFamilies: mergedFamilies,
    savedModels: [...stampedModels, ...state.savedModels],
    customComponents: [...stampedComponents, ...state.customComponents],
  };
  saveEditorialLibraryState(next);

  return {
    state: next,
    importedModelsCount: stampedModels.length,
    importedComponentsCount: stampedComponents.length,
  };
}
