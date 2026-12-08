import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Copy,
  Layers,
  LayoutGrid,
  Move,
  Paintbrush,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  Type,
  Unlink,
} from 'lucide-react';
import type {
  CalloutStylePreset,
  CalloutVariant,
  CanvasElement,
  CustomComponentInstanceData,
  EditorialBehavior,
  EditorialBorderVariant,
  EditorialLayoutVariant,
  EditorialShadowVariant,
  EditorialShapeVariant,
  EditorialStyleOverrides,
  EditorialZoneItem,
  FlowBlock,
  TextAlign,
} from '../../core/model/types';
import { CALLOUT_PRESETS, createId } from '../../core/model/defaults';
import {
  createNextZoneForCallout,
  estimateCalloutHeightMm,
  getZonesUiMeta,
} from '../../core/editorial/editorialZones';
import { replaceRunsPreservingFirstStyle } from '../../core/editorial/formatting';
import { filterIcons, getLucideIconComponent } from '../../core/editorial/iconLibrary';
import {
  loadEditorialLibraryState,
  saveUserModelPreset,
  saveUserPalette,
  saveUserTextStyle,
} from '../../core/storage/editorialLibraryStorage';
import { THEMES } from '../../core/themes/themes';
import { useBookStudio } from '../../state/useBookStudio';
import { FontSelect } from '../components/FontSelect';

export type EditorialInspectorTabId =
  | 'contenu'
  | 'apparence'
  | 'typographie'
  | 'disposition'
  | 'structure'
  | 'comportement';

const INSPECTOR_TABS: {
  id: EditorialInspectorTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'contenu', label: 'Contenu', icon: Settings2 },
  { id: 'apparence', label: 'Apparence', icon: Paintbrush },
  { id: 'typographie', label: 'Typo', icon: Type },
  { id: 'disposition', label: 'Dispos.', icon: LayoutGrid },
  { id: 'structure', label: 'Struct.', icon: Layers },
  { id: 'comportement', label: 'Comport.', icon: Move },
];

const LAYOUT_VARIANTS: { id: EditorialLayoutVariant; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'two-columns', label: 'Deux colonnes' },
  { id: 'asymmetric', label: 'Asymétrique' },
  { id: 'timeline', label: 'Chronologie' },
  { id: 'qcm', label: 'QCM / Choix multiples' },
  { id: 'recipe', label: 'Recette / Protocole' },
  { id: 'dialogue', label: 'Dialogue / Répliques' },
  { id: 'family-tree', label: 'Arbre / Hiérarchie' },
  { id: 'equation-box', label: 'Équation & Démonstration' },
  { id: 'gallery', label: 'Galerie visuelle' },
  { id: 'comparison', label: 'Comparaison A / B' },
  { id: 'checklist', label: 'Check-list' },
  { id: 'numbered-steps', label: 'Étapes numérotées' },
  { id: 'pull-quote', label: 'Citation mise en exergue' },
  { id: 'magazine', label: 'Encadré magazine' },
];

const SHAPE_VARIANTS: { id: EditorialShapeVariant; label: string }[] = [
  { id: 'rectangle', label: 'Rectangle net' },
  { id: 'rounded-rect', label: 'Rectangle arrondi' },
  { id: 'card', label: 'Carte éditoriale' },
  { id: 'pill', label: 'Pilule douce' },
  { id: 'ellipse', label: 'Capsule / Ovale' },
  { id: 'asymmetric', label: 'Coins asymétriques' },
  { id: 'banner', label: 'Bannière' },
  { id: 'ribbon', label: 'Ruban' },
  { id: 'tag', label: 'Étiquette' },
  { id: 'tab', label: 'Onglet marque-page' },
  { id: 'sidebar', label: 'Encart latéral' },
];

const BORDER_VARIANTS: { id: EditorialBorderVariant; label: string }[] = [
  { id: 'none', label: 'Aucune' },
  { id: 'thin', label: 'Fine' },
  { id: 'thick', label: 'Épaisse' },
  { id: 'double', label: 'Double filet' },
  { id: 'dotted', label: 'Pointillée' },
  { id: 'dashed', label: 'Tiretée' },
  { id: 'left', label: 'Barre gauche' },
  { id: 'right', label: 'Barre droite' },
  { id: 'top', label: 'Filet haut' },
  { id: 'bottom', label: 'Filet bas' },
];

const SHADOW_VARIANTS: { id: EditorialShadowVariant; label: string }[] = [
  { id: 'none', label: 'Aucune' },
  { id: 'light', label: 'Légère' },
  { id: 'medium', label: 'Moyenne' },
  { id: 'strong', label: 'Prononcée' },
  { id: 'inner', label: 'Intérieure' },
];

const BEHAVIOR_OPTIONS: { id: EditorialBehavior; label: string }[] = [
  { id: 'free', label: 'Objet libre & déplaçable' },
  { id: 'inline', label: 'Ancré dans le flux texte' },
  { id: 'anchor-paragraph', label: 'Ancré à un paragraphe' },
  { id: 'anchor-page', label: 'Ancré à la page courante' },
  { id: 'repeatable', label: 'Répétable sur les pages' },
  { id: 'reusable', label: 'Modèle réutilisable' },
  { id: 'locked', label: 'Position verrouillée' },
];

interface EditorialInspectorTabsProps {
  mode: 'element' | 'block';
  element?: CanvasElement;
  block?: FlowBlock;
}

export const EditorialInspectorTabs: React.FC<EditorialInspectorTabsProps> = ({
  mode,
  element,
  block,
}) => {
  const {
    doc,
    updateBlock,
    updateCanvasElement,
    detachFlowBlockToCanvas,
    applyThemeWithScope,
    showToast,
  } = useBookStudio();

  const [activeTab, setActiveTab] = useState<EditorialInspectorTabId>('contenu');
  const [iconQuery, setIconQuery] = useState('');
  const [newModelName, setNewModelName] = useState('');
  const [newPaletteName, setNewPaletteName] = useState('');
  const [newTextStyleName, setNewTextStyleName] = useState('');
  const [libTick, setLibTick] = useState(0);

  const libState = useMemo(() => {
    void libTick;
    return loadEditorialLibraryState();
  }, [libTick]);

  const iconChoices = useMemo(() => filterIcons(iconQuery, 'all').slice(0, 12), [iconQuery]);

  const isCustomCanvasEl = mode === 'element' && element?.type === 'custom-component';
  const callout = mode === 'element' ? element?.calloutData : block?.callout;
  const customCompData: CustomComponentInstanceData | undefined = isCustomCanvasEl
    ? element?.customComponentData
    : block?.callout?.customComponentData;

  if (!callout && !customCompData) return null;

  const ov: EditorialStyleOverrides = callout?.styleOverrides ?? {};
  const variant: CalloutVariant = callout?.variant ?? 'retenir';
  const presetMeta = CALLOUT_PRESETS[variant] ?? CALLOUT_PRESETS.retenir;
  const primaryAccent =
    ov.primaryColor || ov.accentColor || callout?.color || customCompData?.accentColor || presetMeta.defaultColor;

  const patchCallout = (patch: Partial<NonNullable<FlowBlock['callout']>>, label = 'Propriétés éditoriales') => {
    if (mode === 'element' && element && element.calloutData) {
      updateCanvasElement(
        element.id,
        {
          ...(patch.color ? { fillColor: undefined } : {}),
          calloutData: {
            ...element.calloutData,
            ...(patch as Partial<NonNullable<CanvasElement['calloutData']>>),
          },
        },
        label
      );
    } else if (mode === 'block' && block && block.callout) {
      updateBlock(
        block.id,
        {
          callout: {
            ...block.callout,
            ...patch,
          },
        },
        label
      );
    }
  };

  const patchOverrides = (patch: Partial<EditorialStyleOverrides>, label = 'Apparence éditoriale') => {
    if (mode === 'element' && element && element.calloutData) {
      updateCanvasElement(
        element.id,
        {
          calloutData: {
            ...element.calloutData,
            ...(patch.primaryColor ? { color: patch.primaryColor } : {}),
            ...(patch.borderVariant ? { strokeWidthPt: patch.borderVariant === 'none' ? 0 : element.strokeWidthPt } : {}),
            styleOverrides: {
              ...(element.calloutData.styleOverrides ?? {}),
              ...patch,
            },
          },
          ...(patch.borderVariant === 'none'
            ? { strokeColor: 'transparent', strokeWidthPt: 0 }
            : patch.borderVariant
              ? {
                  strokeColor: patch.borderColor || ov.borderColor || primaryAccent,
                  strokeWidthPt: Math.max(1, element.strokeWidthPt ?? 1.5),
                }
              : {}),
        },
        label
      );
    } else if (mode === 'block' && block && block.callout) {
      updateBlock(
        block.id,
        {
          callout: {
            ...block.callout,
            ...(patch.primaryColor ? { color: patch.primaryColor } : {}),
            ...(patch.borderVariant ? { borderless: patch.borderVariant === 'none' } : {}),
            styleOverrides: {
              ...(block.callout.styleOverrides ?? {}),
              ...patch,
            },
          },
        },
        label
      );
    }
  };

  const patchCustomComponent = (patch: Partial<CustomComponentInstanceData>, label = 'Composant personnalisé') => {
    if (isCustomCanvasEl && element && element.customComponentData) {
      updateCanvasElement(
        element.id,
        {
          customComponentData: {
            ...element.customComponentData,
            ...patch,
          },
        },
        label
      );
    } else if (mode === 'block' && block && block.callout?.customComponentData) {
      updateBlock(
        block.id,
        {
          callout: {
            ...block.callout,
            customComponentData: {
              ...block.callout.customComponentData,
              ...patch,
            },
          },
        },
        label
      );
    }
  };

  const bodyPlainText =
    mode === 'element' && element?.calloutData
      ? element.calloutData.runs.map((r) => r.text).join('')
      : block
        ? block.runs.map((r) => r.text).join('')
        : '';

  const updateBodyPlainText = (nextText: string) => {
    if (mode === 'element' && element?.calloutData) {
      updateCanvasElement(
        element.id,
        {
          calloutData: {
            ...element.calloutData,
            runs: replaceRunsPreservingFirstStyle(element.calloutData.runs, nextText),
          },
        },
        'Texte encadré'
      );
    } else if (mode === 'block' && block) {
      updateBlock(
        block.id,
        {
          runs: replaceRunsPreservingFirstStyle(block.runs, nextText),
        },
        'Texte bloc éditorial'
      );
    }
  };

  const zones: EditorialZoneItem[] = callout?.zones ?? [];
  const zonesUiMeta = useMemo(
    () =>
      getZonesUiMeta(
        {
          componentId: callout?.componentId,
          title: callout?.title,
          layoutVariant: callout?.layoutVariant,
          columns: callout?.columns,
        },
        zones
      ),
    [callout?.componentId, callout?.title, callout?.layoutVariant, callout?.columns, zones]
  );

  const updateZones = (nextZones: EditorialZoneItem[], label = 'Zones éditoriales') => {
    if (mode === 'element' && element && element.calloutData) {
      const nextHeightMm = estimateCalloutHeightMm(
        {
          componentId: element.calloutData.componentId,
          title: element.calloutData.title,
          layoutVariant: element.calloutData.layoutVariant,
          columns: element.calloutData.columns,
        },
        nextZones,
        bodyPlainText,
        element.heightMm,
        {
          widthMm: element.widthMm,
          fontSizePt: element.calloutData.fontSizePt ?? 10,
          lineHeight: element.calloutData.lineHeight ?? 1.4,
          allowShrink: true,
          showControls: true,
          hasFooterNote: Boolean(element.calloutData.footerNote || element.calloutData.referenceText),
        }
      );
      updateCanvasElement(
        element.id,
        {
          ...(nextHeightMm !== element.heightMm ? { heightMm: nextHeightMm } : {}),
          calloutData: {
            ...element.calloutData,
            zones: nextZones,
          },
        },
        label
      );
      return;
    }
    patchCallout({ zones: nextZones }, label);
  };

  const handleAddContextZone = () => {
    const nextZone = createNextZoneForCallout(
      {
        componentId: callout?.componentId,
        title: callout?.title,
        layoutVariant: callout?.layoutVariant,
        columns: callout?.columns,
      },
      zones
    );
    updateZones([...zones, nextZone], zonesUiMeta.addLabel);
  };

  const renderZonesEditor = () => (
    <div className="space-y-1.5 pt-1 border-t border-[var(--bs-border)]/70">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10.5px] font-semibold text-[var(--bs-muted)]">
          {zonesUiMeta.sectionLabel}
        </span>
        <button
          type="button"
          onClick={handleAddContextZone}
          className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-semibold flex items-center gap-1 hover:bg-blue-700"
        >
          <Plus className="w-3 h-3" />
          <span>{zonesUiMeta.addLabel}</span>
        </button>
      </div>

      {zones.length === 0 ? (
        <div className="p-2 rounded-lg border border-dashed border-[var(--bs-border)] text-[10.5px] text-[var(--bs-muted)] text-center">
          Aucun élément. Cliquez sur « {zonesUiMeta.addLabel} » pour ajouter des lignes, étapes ou propositions.
        </div>
      ) : (
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
          {zones.map((z, idx) => (
            <div
              key={z.id}
              className="p-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] space-y-1"
            >
              <div className="flex items-center gap-1">
                <input
                  aria-label={`Libellé ${zonesUiMeta.itemSingular} ${idx + 1}`}
                  value={z.label ?? ''}
                  onChange={(e) =>
                    updateZones(
                      zones.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                      `Libellé ${zonesUiMeta.itemSingular.toLowerCase()}`
                    )
                  }
                  placeholder={`${zonesUiMeta.itemSingular} ${idx + 1}`}
                  className="flex-1 min-w-0 px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px] font-semibold"
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => {
                    if (idx === 0) return;
                    const copy = [...zones];
                    [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                    updateZones(copy, 'Monter élément');
                  }}
                  title="Monter"
                  className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-30"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === zones.length - 1}
                  onClick={() => {
                    if (idx === zones.length - 1) return;
                    const copy = [...zones];
                    [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                    updateZones(copy, 'Descendre élément');
                  }}
                  title="Descendre"
                  className="p-0.5 rounded hover:bg-slate-100 disabled:opacity-30"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const dup: EditorialZoneItem = { ...z, id: createId('zone') };
                    const copy = [...zones];
                    copy.splice(idx + 1, 0, dup);
                    updateZones(copy, `Dupliquer ${zonesUiMeta.itemSingular.toLowerCase()}`);
                  }}
                  title="Dupliquer"
                  className="p-0.5 rounded hover:bg-slate-100"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  aria-label={`Supprimer ${zonesUiMeta.itemSingular} ${idx + 1}`}
                  onClick={() =>
                    updateZones(
                      zones.filter((_, i) => i !== idx),
                      `Supprimer ${zonesUiMeta.itemSingular.toLowerCase()}`
                    )
                  }
                  title="Supprimer"
                  className="p-0.5 rounded text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
              <textarea
                rows={2}
                aria-label={`Contenu ${zonesUiMeta.itemSingular} ${idx + 1}`}
                value={z.content}
                onChange={(e) =>
                  updateZones(
                    zones.map((item, i) => (i === idx ? { ...item, content: e.target.value } : item)),
                    `Contenu ${zonesUiMeta.itemSingular.toLowerCase()}`
                  )
                }
                placeholder={`Contenu (${zonesUiMeta.itemSingular.toLowerCase()})…`}
                className="w-full px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px] resize-y"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const handleSaveAsModel = () => {
    if (!callout) return;
    const cleanName = newModelName.trim() || `${callout.title || presetMeta.label} (Perso)`;
    saveUserModelPreset({
      id: createId('umod'),
      componentId: callout.componentId || `custom_${variant}`,
      variant,
      name: cleanName,
      description: `Modèle personnalisé créé depuis l’inspecteur (${callout.stylePreset}).`,
      stylePreset: (callout.stylePreset || 'classic') as CalloutStylePreset,
      layoutVariant: callout.layoutVariant || 'standard',
      defaultTitle: callout.title || presetMeta.label,
      starterText: bodyPlainText,
      zones: callout.zones,
      columns: callout.columns ?? 1,
      styleOverrides: {
        ...ov,
        primaryColor: primaryAccent,
      },
      createdAt: new Date().toISOString(),
    });
    setNewModelName('');
    setLibTick((t) => t + 1);
    showToast(`Modèle « ${cleanName} » ajouté à « Mes modèles »`);
  };

  return (
    <div
      aria-label="Inspecteur éditorial avancé"
      className="border-t border-[var(--bs-border)] pt-2.5 space-y-2.5"
    >
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-bold uppercase tracking-wide text-[var(--bs-muted)] flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-blue-600" />
          Inspecteur éditorial
        </span>
        {callout?.componentId && (
          <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-[var(--bs-surface-alt)] border border-[var(--bs-border)] text-[var(--bs-muted)]">
            {callout.componentId}
          </span>
        )}
      </div>

      {/* 6 Onglets */}
      <div
        role="tablist"
        aria-label="Onglets de l’inspecteur éditorial"
        className="grid grid-cols-3 gap-1 p-1 rounded-[7px] bs-edit-inset"
      >
        {INSPECTOR_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`py-1 px-1.5 rounded-[5px] text-[10.5px] font-medium flex items-center justify-center gap-1 transition ${
                active
                  ? 'bs-edit-primary font-semibold'
                  : 'text-[var(--bs-muted)] hover:bg-[var(--bs-surface)] hover:text-[var(--bs-text)]'
              }`}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. CONTENU */}
      {activeTab === 'contenu' && (
        <div className="space-y-2.5">
          {customCompData ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-1">
                <div className="text-[11px] font-semibold text-[var(--bs-text)] truncate">
                  {customCompData.name}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = customCompData.elements.length + 1;
                    patchCustomComponent(
                      {
                        elements: [
                          ...customCompData.elements,
                          {
                            id: createId('witem'),
                            kind: 'text',
                            name: `Texte ${nextIdx}`,
                            xPct: 6,
                            yPct: Math.min(82, 18 + (customCompData.elements.length % 5) * 14),
                            wPct: 88,
                            hPct: 16,
                            zIndex: nextIdx,
                            text: 'Nouveau texte…',
                            fontSizePt: 10,
                            color: '#1E293B',
                            visible: true,
                          },
                        ],
                      },
                      'Ajouter un texte au composant'
                    );
                  }}
                  className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-semibold flex items-center gap-1 hover:bg-blue-700 shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>Ajouter</span>
                </button>
              </div>

              {customCompData.elements
                .filter(
                  (it) =>
                    it.fieldConfig ||
                    it.kind === 'title' ||
                    it.kind === 'subtitle' ||
                    it.kind === 'paragraph' ||
                    it.kind === 'text' ||
                    it.kind === 'dynamic-field' ||
                    it.kind === 'badge' ||
                    it.kind === 'tag' ||
                    it.kind === 'numbering' ||
                    it.kind === 'list' ||
                    it.kind === 'equation'
                )
                .map((item) => {
                  const key = item.fieldConfig?.key || item.id;
                  const val =
                    item.fieldConfig?.key && customCompData.fieldValues?.[item.fieldConfig.key] !== undefined
                      ? customCompData.fieldValues[item.fieldConfig.key]
                      : item.text ?? '';
                  const fType =
                    item.fieldConfig?.fieldType ??
                    (item.kind === 'paragraph' || item.kind === 'list' ? 'textarea' : 'text');

                  const updateVal = (nextVal: string) => {
                    if (item.fieldConfig?.key) {
                      patchCustomComponent({
                        fieldValues: {
                          ...(customCompData.fieldValues ?? {}),
                          [item.fieldConfig.key]: nextVal,
                        },
                      });
                    } else {
                      patchCustomComponent({
                        elements: customCompData.elements.map((elItem) =>
                          elItem.id === item.id ? { ...elItem, text: nextVal } : elItem
                        ),
                      });
                    }
                  };

                  return (
                    <div key={key} className="block space-y-0.5">
                      <div className="text-[10.5px] text-[var(--bs-muted)] flex items-center justify-between gap-1">
                        <span className="truncate">
                          {item.fieldConfig?.label || item.name}
                          {item.fieldConfig?.required && <span className="text-red-500 ml-0.5">*</span>}
                        </span>
                        {customCompData.elements.length > 1 && (
                          <button
                            type="button"
                            title={`Supprimer ${item.name}`}
                            aria-label={`Supprimer ${item.name}`}
                            onClick={() =>
                              patchCustomComponent(
                                {
                                  elements: customCompData.elements.filter((elItem) => elItem.id !== item.id),
                                },
                                'Supprimer élément composant'
                              )
                            }
                            className="p-0.5 rounded text-red-600 hover:bg-red-50 shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {fType === 'textarea' ? (
                        <textarea
                          rows={2}
                          value={val}
                          onChange={(e) => updateVal(e.target.value)}
                          className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                        />
                      ) : fType === 'image' ? (
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') updateVal(reader.result);
                            };
                            reader.readAsDataURL(file);
                          }}
                          className="w-full text-[10.5px]"
                        />
                      ) : (
                        <input
                          value={val}
                          onChange={(e) => updateVal(e.target.value)}
                          placeholder={item.fieldConfig?.placeholder || item.name}
                          className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                        />
                      )}
                    </div>
                  );
                })}
            </div>
          ) : (
            callout && (
              <>
                <label className="block space-y-0.5">
                  <span className="text-[10.5px] text-[var(--bs-muted)]">Texte principal</span>
                  <textarea
                    aria-label="Texte principal du bloc éditorial"
                    rows={3}
                    value={bodyPlainText}
                    onChange={(e) => updateBodyPlainText(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                  />
                </label>

                {zones.length > 0 || (callout.layoutVariant && callout.layoutVariant !== 'standard') ? (
                  renderZonesEditor()
                ) : (
                  <button
                    type="button"
                    onClick={handleAddContextZone}
                    className="w-full py-1 px-2 rounded-lg border border-dashed border-[var(--bs-border)] hover:border-blue-500 text-[10.5px] font-medium text-blue-600 flex items-center justify-center gap-1 transition"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{zonesUiMeta.addLabel}</span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  <label className="block space-y-0.5">
                    <span className="text-[10px] text-[var(--bs-muted)]">Numéro / Repère</span>
                    <input
                      value={ov.numberLabel ?? ''}
                      onChange={(e) => patchOverrides({ numberLabel: e.target.value || undefined }, 'Numéro bloc')}
                      placeholder="Ex: § 2.1"
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                    />
                  </label>
                  <label className="block space-y-0.5">
                    <span className="text-[10px] text-[var(--bs-muted)]">Badge / Étiquette</span>
                    <input
                      value={ov.badgeText ?? ''}
                      onChange={(e) => patchOverrides({ badgeText: e.target.value || undefined }, 'Badge bloc')}
                      placeholder="Ex: Essentiel"
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <label className="block space-y-0.5">
                    <span className="text-[10px] text-[var(--bs-muted)]">Référence / Source</span>
                    <input
                      value={callout.referenceText ?? ''}
                      onChange={(e) => patchCallout({ referenceText: e.target.value || undefined }, 'Référence bloc')}
                      placeholder="Auteur, source…"
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                    />
                  </label>
                  <label className="block space-y-0.5">
                    <span className="text-[10px] text-[var(--bs-muted)]">Note de bas de bloc</span>
                    <input
                      value={callout.footerNote ?? ''}
                      onChange={(e) => patchCallout({ footerNote: e.target.value || undefined }, 'Note bas bloc')}
                      placeholder="Indice, durée…"
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                    />
                  </label>
                </div>

                {/* Icône */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] text-[var(--bs-muted)]">Icône associée</span>
                    {ov.iconName && (
                      <button
                        type="button"
                        onClick={() => patchOverrides({ iconName: undefined }, 'Retirer icône')}
                        className="text-[10px] text-red-600 hover:underline"
                      >
                        Retirer
                      </button>
                    )}
                  </div>
                  <input
                    type="search"
                    value={iconQuery}
                    onChange={(e) => setIconQuery(e.target.value)}
                    placeholder="Chercher une icône (livre, cible…)"
                    className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                  />
                  <div className="grid grid-cols-6 gap-1">
                    {iconChoices.map((ic) => {
                      const Ic = getLucideIconComponent(ic.name);
                      const active = ov.iconName === ic.name;
                      return (
                        <button
                          key={ic.name}
                          type="button"
                          onClick={() => patchOverrides({ iconName: ic.name }, 'Icône encadré')}
                          title={ic.name}
                          className={`p-1.5 rounded border flex items-center justify-center transition ${
                            active
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-400'
                          }`}
                        >
                          <Ic className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )
          )}
        </div>
      )}

      {/* 2. APPARENCE */}
      {activeTab === 'apparence' && (
        <div className="space-y-2.5">
          {isCustomCanvasEl && customCompData ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                  <span className="text-[10.5px]">Fond</span>
                  <input
                    type="color"
                    value={customCompData.bgColor}
                    onChange={(e) => patchCustomComponent({ bgColor: e.target.value }, 'Fond composant')}
                    className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                  <span className="text-[10.5px]">Accent</span>
                  <input
                    type="color"
                    value={customCompData.accentColor}
                    onChange={(e) => patchCustomComponent({ accentColor: e.target.value }, 'Accent composant')}
                    className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                  <span className="text-[10.5px]">Bordure</span>
                  <input
                    type="color"
                    value={customCompData.borderColor}
                    onChange={(e) => patchCustomComponent({ borderColor: e.target.value }, 'Bordure composant')}
                    className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                  <span className="text-[10.5px]">Rayon</span>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    value={customCompData.borderRadiusPx}
                    onChange={(e) => patchCustomComponent({ borderRadiusPx: Number(e.target.value) || 0 }, 'Rayon composant')}
                    className="w-10 text-right bg-transparent outline-none"
                  />
                </label>
              </div>
            </div>
          ) : (
            <>
              {/* Palettes rapides */}
              <div className="space-y-1">
                <span className="text-[10.5px] font-semibold text-[var(--bs-muted)]">Palettes rapides</span>
                <div className="flex flex-wrap gap-1">
                  {libState.userPalettes.slice(0, 6).map((pal) => (
                    <button
                      key={pal.id}
                      type="button"
                      title={pal.name}
                      onClick={() =>
                        patchOverrides(
                          {
                            primaryColor: pal.primary,
                            secondaryColor: pal.secondary,
                            bgColor: pal.bgColor,
                            textColor: pal.textColor,
                            accentColor: pal.accentColor,
                            borderColor: pal.primary,
                          },
                          `Palette ${pal.name}`
                        )
                      }
                      className="px-1.5 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 flex items-center gap-1 text-[10px]"
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pal.primary }} />
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pal.bgColor }} />
                      <span className="truncate max-w-[68px]">{pal.name.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
                <div className="flex gap-1 pt-0.5">
                  <input
                    value={newPaletteName}
                    onChange={(e) => setNewPaletteName(e.target.value)}
                    placeholder="Nom palette…"
                    className="flex-1 min-w-0 px-2 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const name = newPaletteName.trim() || `Palette ${libState.userPalettes.length + 1}`;
                      saveUserPalette({
                        id: createId('pal'),
                        name,
                        primary: primaryAccent,
                        secondary: ov.secondaryColor || primaryAccent,
                        bgColor: ov.bgColor || '#FFFFFF',
                        textColor: ov.textColor || '#1E293B',
                        accentColor: ov.accentColor || primaryAccent,
                      });
                      setNewPaletteName('');
                      setLibTick((t) => t + 1);
                      showToast(`Palette « ${name} » enregistrée`);
                    }}
                    className="px-2 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 text-[10px] font-medium"
                  >
                    + Palette
                  </button>
                </div>
              </div>

              {/* Couleurs indépendantes */}
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['primaryColor', 'Principale', primaryAccent],
                    ['secondaryColor', 'Secondaire', ov.secondaryColor || primaryAccent],
                    ['bgColor', 'Arrière-plan', ov.bgColor || '#FFFFFF'],
                    ['titleColor', 'Titre', ov.titleColor || primaryAccent],
                    ['textColor', 'Texte', ov.textColor || '#1E293B'],
                    ['borderColor', 'Bordure', ov.borderColor || primaryAccent],
                    ['accentColor', 'Accent', ov.accentColor || primaryAccent],
                    ['iconColor', 'Icône', ov.iconColor || primaryAccent],
                  ] as const
                ).map(([key, label, fallback]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[10.5px]"
                  >
                    <span className="truncate">{label}</span>
                    <input
                      type="color"
                      value={(ov[key] as string) || fallback}
                      onChange={(e) => patchOverrides({ [key]: e.target.value }, `Couleur ${label}`)}
                      className="w-5 h-4 border-0 bg-transparent cursor-pointer shrink-0"
                    />
                  </label>
                ))}
              </div>

              {/* Opacité et dégradé */}
              <label className="block space-y-0.5">
                <div className="flex justify-between text-[10.5px]">
                  <span className="text-[var(--bs-muted)]">Opacité du fond</span>
                  <span className="font-semibold">{Math.round((ov.bgOpacity ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={ov.bgOpacity ?? 1}
                  onChange={(e) => patchOverrides({ bgOpacity: Number(e.target.value) }, 'Opacité fond')}
                  className="w-full"
                />
              </label>

              <div className="p-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/50 space-y-1.5">
                <label className="flex items-center justify-between text-[10.5px] font-medium cursor-pointer">
                  <span>Dégradé de fond</span>
                  <input
                    type="checkbox"
                    checked={Boolean(ov.gradientEnabled)}
                    onChange={(e) =>
                      patchOverrides(
                        {
                          gradientEnabled: e.target.checked,
                          gradientFrom: ov.gradientFrom || ov.bgColor || '#EFF6FF',
                          gradientTo: ov.gradientTo || '#FFFFFF',
                          gradientAngleDeg: ov.gradientAngleDeg ?? 135,
                        },
                        'Dégradé fond'
                      )
                    }
                  />
                </label>
                {ov.gradientEnabled && (
                  <div className="grid grid-cols-3 gap-1 items-center">
                    <input
                      type="color"
                      aria-label="Début dégradé"
                      value={ov.gradientFrom || '#EFF6FF'}
                      onChange={(e) => patchOverrides({ gradientFrom: e.target.value }, 'Dégradé début')}
                      className="w-full h-6 border-0 bg-transparent cursor-pointer"
                    />
                    <input
                      type="color"
                      aria-label="Fin dégradé"
                      value={ov.gradientTo || '#FFFFFF'}
                      onChange={(e) => patchOverrides({ gradientTo: e.target.value }, 'Dégradé fin')}
                      className="w-full h-6 border-0 bg-transparent cursor-pointer"
                    />
                    <input
                      type="number"
                      min={0}
                      max={360}
                      value={ov.gradientAngleDeg ?? 135}
                      onChange={(e) =>
                        patchOverrides({ gradientAngleDeg: Number(e.target.value) || 135 }, 'Angle dégradé')
                      }
                      className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[10.5px]"
                    />
                  </div>
                )}
              </div>

              {/* Forme, Bordure, Ombre, Motif */}
              <div className="grid grid-cols-2 gap-1.5">
                <label className="block space-y-0.5">
                  <span className="text-[10px] text-[var(--bs-muted)]">Forme du bloc</span>
                  <select
                    aria-label="Forme du bloc éditorial"
                    value={ov.shapeVariant || 'rounded-rect'}
                    onChange={(e) =>
                      patchOverrides({ shapeVariant: e.target.value as EditorialShapeVariant }, 'Forme bloc')
                    }
                    className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
                  >
                    {SHAPE_VARIANTS.map((sv) => (
                      <option key={sv.id} value={sv.id}>
                        {sv.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-0.5">
                  <span className="text-[10px] text-[var(--bs-muted)]">Bordure</span>
                  <select
                    aria-label="Bordure du bloc éditorial"
                    value={ov.borderVariant || 'thin'}
                    onChange={(e) =>
                      patchOverrides({ borderVariant: e.target.value as EditorialBorderVariant }, 'Bordure bloc')
                    }
                    className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
                  >
                    {BORDER_VARIANTS.map((bv) => (
                      <option key={bv.id} value={bv.id}>
                        {bv.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-0.5">
                  <span className="text-[10px] text-[var(--bs-muted)]">Ombre</span>
                  <select
                    aria-label="Ombre du bloc éditorial"
                    value={ov.shadowVariant || 'none'}
                    onChange={(e) =>
                      patchOverrides({ shadowVariant: e.target.value as EditorialShadowVariant }, 'Ombre bloc')
                    }
                    className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
                  >
                    {SHADOW_VARIANTS.map((sh) => (
                      <option key={sh.id} value={sh.id}>
                        {sh.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-0.5">
                  <span className="text-[10px] text-[var(--bs-muted)]">Texture / Motif</span>
                  <select
                    value={ov.decorationPattern || 'none'}
                    onChange={(e) =>
                      patchOverrides(
                        { decorationPattern: e.target.value as EditorialStyleOverrides['decorationPattern'] },
                        'Motif fond'
                      )
                    }
                    className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
                  >
                    <option value="none">Uni</option>
                    <option value="dots">Points</option>
                    <option value="grid">Quadrillage</option>
                    <option value="stripes">Rayures légères</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="block space-y-0.5">
                  <span className="text-[10px] text-[var(--bs-muted)]">Séparateur</span>
                  <select
                    value={ov.separatorStyle || 'none'}
                    onChange={(e) =>
                      patchOverrides(
                        { separatorStyle: e.target.value as EditorialStyleOverrides['separatorStyle'] },
                        'Séparateur'
                      )
                    }
                    className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
                  >
                    <option value="none">Aucun</option>
                    <option value="solid">Continu</option>
                    <option value="dashed">Tireté</option>
                    <option value="dotted">Pointillé</option>
                    <option value="double">Double</option>
                    <option value="ornament">Ornement</option>
                  </select>
                </label>

                <label className="block space-y-0.5">
                  <span className="text-[10px] text-[var(--bs-muted)]">Ornement de coin</span>
                  <select
                    value={ov.cornerOrnament || 'none'}
                    onChange={(e) =>
                      patchOverrides(
                        { cornerOrnament: e.target.value as EditorialStyleOverrides['cornerOrnament'] },
                        'Ornement'
                      )
                    }
                    className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
                  >
                    <option value="none">Aucun</option>
                    <option value="brackets">Crochets</option>
                    <option value="dots">Points d’angle</option>
                    <option value="flourish">Fleuron</option>
                  </select>
                </label>
              </div>

              {/* Appliquer un des 20 thèmes graphiques uniquement à ce composant */}
              <label className="block space-y-0.5 pt-1">
                <span className="text-[10px] text-[var(--bs-muted)]">Appliquer un thème à ce composant</span>
                <select
                  value={callout?.themeId || ''}
                  onChange={(e) => {
                    if (e.target.value) applyThemeWithScope(e.target.value, 'component');
                  }}
                  className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
                >
                  <option value="">Choisir un thème…</option>
                  {THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
      )}

      {/* 3. TYPOGRAPHIE */}
      {activeTab === 'typographie' && (
        <div className="space-y-2">
          <label className="block space-y-0.5">
            <span className="text-[10.5px] text-[var(--bs-muted)]">Police du titre</span>
            <FontSelect
              ariaLabel="Police du titre du bloc"
              value={ov.titleFont || callout?.fontFamily || doc.styles['heading-2']?.fontFamily || doc.styles.body.fontFamily}
              onChange={(f) => patchOverrides({ titleFont: f }, 'Police titre bloc')}
              className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
            />
          </label>
          <label className="block space-y-0.5">
            <span className="text-[10.5px] text-[var(--bs-muted)]">Police du corps</span>
            <FontSelect
              ariaLabel="Police du corps du bloc"
              value={ov.bodyFont || callout?.fontFamily || doc.styles.body.fontFamily}
              onChange={(f) => {
                patchOverrides({ bodyFont: f }, 'Police corps bloc');
                patchCallout({ fontFamily: f }, 'Police corps bloc');
              }}
              className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
            />
          </label>

          <div className="grid grid-cols-3 gap-1.5">
            <label className="block space-y-0.5">
              <span className="text-[10px] text-[var(--bs-muted)]">Taille (pt)</span>
              <input
                type="number"
                min={7}
                max={32}
                value={ov.fontSizePt ?? callout?.fontSizePt ?? 10}
                onChange={(e) => {
                  const pt = Number(e.target.value) || 10;
                  patchOverrides({ fontSizePt: pt }, 'Taille police bloc');
                  patchCallout({ fontSizePt: pt }, 'Taille police bloc');
                }}
                className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
              />
            </label>
            <label className="block space-y-0.5">
              <span className="text-[10px] text-[var(--bs-muted)]">Interligne</span>
              <input
                type="number"
                min={1}
                max={2.6}
                step={0.05}
                value={ov.lineHeight ?? callout?.lineHeight ?? 1.4}
                onChange={(e) => {
                  const lh = Number(e.target.value) || 1.4;
                  patchOverrides({ lineHeight: lh }, 'Interligne bloc');
                  patchCallout({ lineHeight: lh }, 'Interligne bloc');
                }}
                className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
              />
            </label>
            <label className="block space-y-0.5">
              <span className="text-[10px] text-[var(--bs-muted)]">Espacement</span>
              <input
                type="number"
                min={-1}
                max={8}
                step={0.5}
                value={ov.letterSpacingPx ?? 0}
                onChange={(e) =>
                  patchOverrides({ letterSpacingPx: Number(e.target.value) || 0 }, 'Espacement lettres')
                }
                className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <label className="block space-y-0.5">
              <span className="text-[10px] text-[var(--bs-muted)]">Graisse titre</span>
              <select
                value={ov.fontWeight || 'bold'}
                onChange={(e) =>
                  patchOverrides({ fontWeight: e.target.value as EditorialStyleOverrides['fontWeight'] }, 'Graisse')
                }
                className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
              >
                <option value="normal">Régulier</option>
                <option value="medium">Moyen</option>
                <option value="semibold">Semi-gras</option>
                <option value="bold">Gras</option>
              </select>
            </label>
            <label className="block space-y-0.5">
              <span className="text-[10px] text-[var(--bs-muted)]">Alignement</span>
              <select
                value={ov.align ?? callout?.align ?? 'left'}
                onChange={(e) => {
                  const al = e.target.value as TextAlign;
                  patchOverrides({ align: al }, 'Alignement');
                  patchCallout({ align: al }, 'Alignement');
                }}
                className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
              >
                <option value="left">Gauche</option>
                <option value="center">Centré</option>
                <option value="right">Droite</option>
                <option value="justify">Justifié</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {(
              [
                ['italic', 'I', 'italic'],
                ['underline', 'S', 'underline'],
                ['uppercase', 'MAJ', 'uppercase font-semibold'],
                ['smallCaps', 'Pet.Cap', 'font-semibold'],
              ] as const
            ).map(([prop, lbl, cls]) => {
              const active = Boolean(ov[prop]);
              return (
                <button
                  key={prop}
                  type="button"
                  onClick={() => patchOverrides({ [prop]: !active }, `Typo ${prop}`)}
                  className={`py-1 rounded border text-[10.5px] ${cls} ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
            <span className="text-[10.5px]">Retrait interne (mm)</span>
            <input
              type="number"
              min={0}
              max={20}
              step={0.5}
              value={ov.indentMm ?? 0}
              onChange={(e) => patchOverrides({ indentMm: Number(e.target.value) || 0 }, 'Retrait texte')}
              className="w-14 text-right bg-transparent outline-none"
            />
          </label>

          {/* Enregistrer / appliquer style typographique */}
          <div className="pt-1 border-t border-[var(--bs-border)] space-y-1">
            <div className="flex gap-1">
              <input
                value={newTextStyleName}
                onChange={(e) => setNewTextStyleName(e.target.value)}
                placeholder="Nom du style texte…"
                className="flex-1 min-w-0 px-2 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
              />
              <button
                type="button"
                onClick={() => {
                  const name = newTextStyleName.trim() || `Style ${libState.userTextStyles.length + 1}`;
                  saveUserTextStyle(ov, name);
                  setNewTextStyleName('');
                  setLibTick((t) => t + 1);
                  showToast(`Style typographique « ${name} » enregistré`);
                }}
                className="px-2 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 text-[10px] font-medium"
              >
                Mémoriser
              </button>
            </div>
            {libState.userTextStyles.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {libState.userTextStyles.slice(0, 4).map((ts) => (
                  <button
                    key={ts.id}
                    type="button"
                    onClick={() =>
                      patchOverrides(
                        {
                          titleFont: ts.titleFont,
                          bodyFont: ts.bodyFont,
                          fontSizePt: ts.fontSizePt,
                          lineHeight: ts.lineHeight,
                          ...(ts.titleColor ? { titleColor: ts.titleColor } : {}),
                          ...(ts.textColor ? { textColor: ts.textColor } : {}),
                        },
                        `Style ${ts.name}`
                      )
                    }
                    className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[10px] hover:border-blue-500"
                  >
                    {ts.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. DISPOSITION */}
      {activeTab === 'disposition' && (
        <div className="space-y-2">
          {mode === 'element' && element && (
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['xMm', 'X (mm)'],
                  ['yMm', 'Y (mm)'],
                  ['widthMm', 'Largeur (mm)'],
                  ['heightMm', 'Hauteur (mm)'],
                ] as const
              ).map(([prop, lbl]) => (
                <label
                  key={prop}
                  className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                >
                  <span className="text-[10px] text-[var(--bs-muted)]">{lbl}</span>
                  <input
                    type="number"
                    step={0.5}
                    value={Number(element[prop].toFixed(1))}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      updateCanvasElement(element.id, { [prop]: val }, 'Géométrie bloc');
                    }}
                    className="w-12 text-right bg-transparent outline-none font-semibold"
                  />
                </label>
              ))}
            </div>
          )}

          {callout && (
            <>
              <div>
                <span className="text-[10px] text-[var(--bs-muted)] block mb-1">Colonnes internes</span>
                <div className="grid grid-cols-3 gap-1">
                  {([1, 2, 3] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      onClick={() => patchCallout({ columns: cols }, `${cols} colonne(s)`)}
                      className={`py-1 rounded border text-[10.5px] font-medium ${
                        (callout.columns ?? 1) === cols
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
                      }`}
                    >
                      {cols} col.
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="block space-y-0.5">
                  <span className="text-[10px] text-[var(--bs-muted)]">Marge interne (mm)</span>
                  <input
                    type="number"
                    min={0}
                    max={25}
                    step={0.5}
                    value={ov.paddingMm ?? 3}
                    onChange={(e) => patchOverrides({ paddingMm: Number(e.target.value) || 0 }, 'Marge interne')}
                    className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                  />
                </label>
                <label className="block space-y-0.5">
                  <span className="text-[10px] text-[var(--bs-muted)]">Écart zones (px)</span>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={ov.itemGapPx ?? 6}
                    onChange={(e) => patchOverrides({ itemGapPx: Number(e.target.value) || 0 }, 'Écart zones')}
                    className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                  />
                </label>
                <label className="block space-y-0.5">
                  <span className="text-[10px] text-[var(--bs-muted)]">Marge avant (mm)</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={0.5}
                    value={ov.marginBeforeMm ?? block?.spaceBeforeMm ?? 2}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      patchOverrides({ marginBeforeMm: val }, 'Marge avant');
                      if (mode === 'block' && block) updateBlock(block.id, { spaceBeforeMm: val }, 'Marge avant');
                    }}
                    className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                  />
                </label>
                <label className="block space-y-0.5">
                  <span className="text-[10px] text-[var(--bs-muted)]">Marge après (mm)</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={0.5}
                    value={ov.marginAfterMm ?? block?.spaceAfterMm ?? 2}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      patchOverrides({ marginAfterMm: val }, 'Marge après');
                      if (mode === 'block' && block) updateBlock(block.id, { spaceAfterMm: val }, 'Marge après');
                    }}
                    className="w-full px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                  />
                </label>
              </div>

              <label className="block space-y-0.5">
                <span className="text-[10px] text-[var(--bs-muted)]">Alignement vertical</span>
                <select
                  value={ov.verticalAlign || 'top'}
                  onChange={(e) =>
                    patchOverrides(
                      { verticalAlign: e.target.value as EditorialStyleOverrides['verticalAlign'] },
                      'Alignement vertical'
                    )
                  }
                  className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                >
                  <option value="top">Haut</option>
                  <option value="middle">Milieu</option>
                  <option value="bottom">Bas</option>
                </select>
              </label>
            </>
          )}
        </div>
      )}

      {/* 5. STRUCTURE */}
      {activeTab === 'structure' && callout && (
        <div className="space-y-2">
          <label className="block space-y-0.5">
            <span className="text-[10.5px] text-[var(--bs-muted)]">Disposition interne</span>
            <select
              aria-label="Disposition interne du bloc"
              value={callout.layoutVariant || 'standard'}
              onChange={(e) =>
                patchCallout({ layoutVariant: e.target.value as EditorialLayoutVariant }, 'Disposition interne')
              }
              className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
            >
              {LAYOUT_VARIANTS.map((lv) => (
                <option key={lv.id} value={lv.id}>
                  {lv.label}
                </option>
              ))}
            </select>
          </label>

          {mode === 'block' && block && (
            <label className="flex items-center justify-between px-2 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] cursor-pointer text-[11px]">
              <span>Garder le bloc solidaire (sans coupure)</span>
              <input
                type="checkbox"
                checked={block.keepTogether ?? true}
                onChange={(e) => updateBlock(block.id, { keepTogether: e.target.checked }, 'Bloc solidaire')}
              />
            </label>
          )}

          {renderZonesEditor()}
        </div>
      )}

      {/* 6. COMPORTEMENT */}
      {activeTab === 'comportement' && (
        <div className="space-y-2.5">
          {callout && (
            <>
              <label className="block space-y-0.5">
                <span className="text-[10.5px] text-[var(--bs-muted)]">Mode de comportement</span>
                <select
                  aria-label="Mode de comportement du bloc"
                  value={callout.behavior || (mode === 'element' ? 'free' : 'inline')}
                  onChange={(e) => {
                    const nextB = e.target.value as EditorialBehavior;
                    patchCallout({ behavior: nextB }, 'Comportement bloc');
                    if (mode === 'element' && element) {
                      if (nextB === 'locked') {
                        updateCanvasElement(element.id, { locked: true }, 'Verrouiller bloc');
                      } else if (nextB === 'anchor-page') {
                        updateCanvasElement(element.id, { anchorType: 'page' }, 'Ancrer page');
                      } else if (nextB === 'anchor-paragraph') {
                        updateCanvasElement(element.id, { anchorType: 'block' }, 'Ancrer paragraphe');
                      }
                    }
                  }}
                  className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                >
                  {BEHAVIOR_OPTIONS.map((bo) => (
                    <option key={bo.id} value={bo.id}>
                      {bo.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center justify-between px-2 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] cursor-pointer text-[11px]">
                <span>Répétable automatiquement sur les pages</span>
                <input
                  type="checkbox"
                  checked={Boolean(callout.repeatableAcrossPages)}
                  onChange={(e) =>
                    patchCallout({ repeatableAcrossPages: e.target.checked }, 'Répétition page')
                  }
                />
              </label>
            </>
          )}

          {mode === 'element' && element && (
            <label className="flex items-center justify-between px-2 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] cursor-pointer text-[11px]">
              <span>Verrouiller position et dimensions</span>
              <input
                type="checkbox"
                checked={element.locked}
                onChange={(e) =>
                  updateCanvasElement(element.id, { locked: e.target.checked }, 'Verrouillage')
                }
              />
            </label>
          )}

          {mode === 'block' && block && (
            <button
              type="button"
              onClick={() => detachFlowBlockToCanvas(block.id)}
              className="w-full py-1.5 px-2.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 text-[11px] font-medium flex items-center justify-center gap-1.5 transition"
            >
              <Unlink className="w-3.5 h-3.5 text-blue-600" />
              Convertir en objet libre &amp; déplaçable
            </button>
          )}

          {callout && (
            <div className="p-2.5 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] space-y-1.5">
              <div className="text-[10.5px] font-semibold text-[var(--bs-text)] flex items-center gap-1">
                <BookmarkPlus className="w-3.5 h-3.5 text-blue-600" />
                Enregistrer comme nouveau modèle
              </div>
              <p className="text-[10px] text-[var(--bs-muted)] leading-snug">
                Sauvegarde une nouvelle variante réutilisable dans « Mes modèles » sans modifier les modèles officiels.
              </p>
              <input
                aria-label="Nom du nouveau modèle personnalisé"
                value={newModelName}
                onChange={(e) => setNewModelName(e.target.value)}
                placeholder={`${callout.title || presetMeta.label} (Perso)`}
                className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[11px]"
              />
              <button
                type="button"
                onClick={handleSaveAsModel}
                className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold transition"
              >
                Enregistrer dans « Mes modèles »
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
