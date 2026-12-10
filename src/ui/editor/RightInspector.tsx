import React, { useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Maximize2,
  Minus,
  Move,
  Paintbrush,
  Plus,
  RotateCcw,
  RotateCw,
  Sliders,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import type {
  CalloutStylePreset,
  CalloutVariant,
  EquationFrameStyle,
  ImageFramePreset,
  PageFormatKey,
  ShapeKind,
  StyleDefinition,
  WrapMode,
} from '../../core/model/types';
import { CALLOUT_PRESETS, createId } from '../../core/model/defaults';
import {
  CALLOUT_STYLE_PRESETS,
  DIDACTIC_CATEGORIES,
  getVariantCategory,
} from '../../core/editorial/didacticCatalog';
import {
  buildSectionFormatPatch,
  computeFitZoom,
  MAX_ZOOM,
  MIN_ZOOM,
  PAGE_FORMAT_GROUPS,
  PAGE_FORMATS,
  ZOOM_PRESETS,
} from '../../core/layout/units';
import { getPlainTextFromRuns } from '../../core/layout/paginator';
import {
  applyFontPairingToDocument,
  paletteFromTheme,
  updateBookPaletteAndPropagate,
  updateStyleAndPropagate,
} from '../../core/editorial/editorialTools';
import {
  applyRunPatchToElement,
  getFormattingSnapshot,
  replaceRunsPreservingFirstStyle,
  resolveActiveTextTarget,
} from '../../core/editorial/formatting';
import { findFontOptionByFamily, FONT_PAIRINGS } from '../../core/themes/themes';
import { useBookStudio, type RightInspectorSection } from '../../state/useBookStudio';
import { FontSelect } from '../components/FontSelect';
import { GoogleFontBrowser } from '../components/GoogleFontBrowser';
import {
  filterIcons,
  formatIconDisplayName,
  getLucideIconComponent,
  ICON_COLOR_SWATCHES,
} from '../../core/editorial/iconLibrary';
import { EditorialInspectorTabs } from './EditorialInspectorTabs';
import { openGlobalContextMenu } from './EditorContextMenu';

function tintHexWithWhite(hex: string, whiteRatio = 0.86): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#EFF6FF';
  const r = Math.round(Number.parseInt(clean.slice(0, 2), 16) * (1 - whiteRatio) + 255 * whiteRatio);
  const g = Math.round(Number.parseInt(clean.slice(2, 4), 16) * (1 - whiteRatio) + 255 * whiteRatio);
  const b = Math.round(Number.parseInt(clean.slice(4, 6), 16) * (1 - whiteRatio) + 255 * whiteRatio);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

const INSPECTOR_ACCORDIONS_KEY = 'bs-inspector-accordions-v1';

function readInspectorAccordions(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(INSPECTOR_ACCORDIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

const InspectorAccordion: React.FC<{
  id: string;
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  forceOpen?: boolean;
  children: React.ReactNode;
}> = ({ id, title, summary, defaultOpen = true, forceOpen = false, children }) => {
  const [open, setOpen] = useState<boolean>(() => {
    const stored = readInspectorAccordions();
    return id in stored ? Boolean(stored[id]) : defaultOpen;
  });

  if (forceOpen) {
    return <>{children}</>;
  }

  const toggle = () => {
    setOpen((prev) => {
      const next = !prev;
      try {
        const cur = readInspectorAccordions();
        cur[id] = next;
        localStorage.setItem(INSPECTOR_ACCORDIONS_KEY, JSON.stringify(cur));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  return (
    <div className="rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/35 overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left hover:bg-[var(--bs-surface-alt)]/75 transition"
      >
        <span className="font-bold text-[10.5px] uppercase tracking-wider text-[var(--bs-muted)] truncate">
          {title}
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {summary && !open && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--bs-surface)] border border-[var(--bs-border)] text-[9.5px] font-semibold text-[var(--bs-muted)] max-w-[110px] truncate">
              {summary}
            </span>
          )}
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--bs-muted)] shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--bs-muted)] shrink-0" />
          )}
        </span>
      </button>
      {open && <div className="px-2.5 pb-2.5 pt-1 border-t border-[var(--bs-border)]/70 space-y-2">{children}</div>}
    </div>
  );
};

const RIGHT_TABS = [
  { id: 'properties', label: 'Propriétés', icon: Sliders },
  { id: 'typography', label: 'Typo', icon: Type },
  { id: 'styles', label: 'Styles', icon: Paintbrush },
  { id: 'layers', label: 'Calques', icon: Layers },
] as const;

export const CollapsedRightRail: React.FC = () => {
  const { rightTab, setRightTab, updatePreferences } = useBookStudio();

  return (
    <aside
      aria-label="Barre d'icônes inspecteur"
      className="no-print hidden md:flex flex-col items-center py-2.5 gap-1.5 w-12 border-l bs-edit-panel shrink-0 select-none overflow-y-auto bs-no-scrollbar"
    >
      <button
        type="button"
        onClick={() => updatePreferences({ rightPanelOpen: true })}
        title="Déplier le panneau des propriétés"
        aria-label="Déplier le panneau des propriétés"
        className="w-8 h-8 rounded-[6px] bs-edit-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] flex items-center justify-center transition shrink-0"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <div className="w-6 h-px bs-trait-h my-0.5 shrink-0" />

      {RIGHT_TABS.map((tab) => {
        const Icon = tab.icon;
        const active = rightTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setRightTab(tab.id);
              updatePreferences({ rightPanelOpen: true });
            }}
            title={tab.label}
            aria-label={tab.label}
            className={`w-8 h-8 rounded-[6px] flex items-center justify-center transition shrink-0 ${
              active
                ? 'bs-edit-primary'
                : 'text-[var(--bs-muted)] hover:bg-[var(--bs-surface-alt)] hover:text-[var(--bs-text)]'
            }`}
          >
            <Icon className="w-4 h-4" />
          </button>
        );
      })}
    </aside>
  );
};

export const RightInspector: React.FC<{ widthPx?: number; onCollapse?: () => void }> = ({
  widthPx = 292,
  onCollapse,
}) => {
  const {
    doc,
    layout,
    bookProfile,
    showAllTools,
    activePageIndex,
    selectedBlockId,
    selectedElementIds,
    setSelectedElementIds,
    rightTab,
    setRightTab,
    rightSection,
    setRightSection,
    preferences,
    updatePreferences,
    setZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    mutateDoc,
    updateSectionFormat,
    updateBlock,
    deleteBlock,
    moveFlowBlock,
    detachFlowBlockToCanvas,
    updateCanvasElement,
    deleteSelectedElements,
    duplicateSelectedElements,
    alignSelectedElements,
    reorderElementZ,
    updateRunFormattingForBlock,
    applyStyleToBlock,
    saveToPersonalLibrary,
    setActiveModal,
    openDidacticModal,
    showToast,
  } = useBookStudio();

  const [editingStyleId, setEditingStyleId] = useState<string>('body');
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [iconSwapQuery, setIconSwapQuery] = useState('');
  const [typoTargetMode, setTypoTargetMode] = useState<'auto' | 'body' | 'headings'>('auto');
  const [showInlineFontBrowser, setShowInlineFontBrowser] = useState(false);
  const [showStyleFontBrowser, setShowStyleFontBrowser] = useState(false);
  const swapCandidates = useMemo(() => filterIcons(iconSwapQuery, 'all').slice(0, 18), [iconSwapQuery]);

  const activePage = layout.pages[activePageIndex] ?? layout.pages[0];
  const activeSection = doc.sections.find((s) => s.id === activePage?.sectionId) ?? doc.sections[0];
  const selectedElement = doc.elements.find((e) => e.id === selectedElementIds[0]);
  const selectedBlock = doc.flow.find((b) => b.id === selectedBlockId);
  const pageLayers = (activePage?.elements ?? []).slice().sort((a, b) => b.zIndex - a.zIndex);

  const hasBlockContentPanel = Boolean(
    selectedBlock &&
      ['toc', 'bibliography', 'glossary', 'index', 'callout', 'image-inline', 'equation', 'table'].includes(
        selectedBlock.type
      )
  );

  const effectiveSection: RightInspectorSection = (() => {
    if (rightSection === 'all') return 'all';
    if (selectedElement) {
      if (['page-format', 'page-margins', 'page-background', 'spacing'].includes(rightSection)) {
        return 'all';
      }
      return rightSection;
    }
    if (selectedBlock) {
      if (
        ['geometry', 'alignment', 'appearance', 'page-format', 'page-margins', 'page-background'].includes(rightSection)
      ) {
        return 'all';
      }
      if (rightSection === 'content' && !hasBlockContentPanel) {
        return 'all';
      }
      return rightSection;
    }
    if (['geometry', 'alignment', 'appearance', 'content', 'spacing'].includes(rightSection)) {
      return 'all';
    }
    return rightSection;
  })();

  const showAll = effectiveSection === 'all';

  const focusedSectionTitle = (() => {
    const contentLabel = selectedElement
      ? ({
          callout: 'Réglages de l’encadré',
          'custom-component': 'Réglages du composant',
          image: 'Réglages de l’image',
          icon: 'Icône & couleurs',
          shape: 'Forme & symétrie',
          text: 'Zone de texte',
          chart: 'Données du graphique',
          table: 'Réglages du tableau',
          equation: 'Équation KaTeX',
          barcode: 'Code-barres ISBN',
          drawing: 'Tracé',
        }[selectedElement.type] ?? 'Réglages')
      : selectedBlock?.type === 'toc'
      ? 'Sommaire'
      : selectedBlock?.type === 'image-inline'
      ? 'Image dans le flux'
      : 'Réglages';

    const map: Record<Exclude<RightInspectorSection, 'all'>, string> = {
      geometry: 'Dimensions & Position',
      alignment: 'Alignement & Plan',
      appearance: selectedElement?.type === 'icon' ? 'Fond & Bordure du cadre' : 'Couleurs, Fond & Contour',
      content: contentLabel,
      typography: 'Police & Typographie',
      'font-pairings': 'Duos (Titre + Corps)',
      spacing: 'Espacements & Retraits',
      palette: 'Palette du livre',
      styles: 'Styles du livre',
      layers: 'Calques de la page',
      'page-format': 'Format & Orientation',
      'page-margins': 'Marges & Repères',
      'page-background': 'Fond, En-tête & Pied',
    };
    return effectiveSection === 'all' ? 'Inspecteur' : map[effectiveSection];
  })();

  const textTarget = resolveActiveTextTarget(doc, selectedElementIds, selectedBlockId);
  const fmt = getFormattingSnapshot(doc, textTarget);
  const hasSelectionTextTarget = textTarget.kind === 'element' || textTarget.kind === 'block';
  const effectiveTypoScope: 'selection' | 'body' | 'headings' =
    typoTargetMode === 'body'
      ? 'body'
      : typoTargetMode === 'headings'
      ? 'headings'
      : hasSelectionTextTarget
      ? 'selection'
      : 'body';

  const activeTypoFont =
    effectiveTypoScope === 'selection'
      ? fmt.fontFamily
      : effectiveTypoScope === 'headings'
      ? doc.styles['heading-1']?.fontFamily ??
        doc.styles.h1?.fontFamily ??
        doc.styles.title?.fontFamily ??
        doc.styles.body.fontFamily
      : doc.styles.body?.fontFamily ?? fmt.fontFamily;

  const activeTypoFontName =
    findFontOptionByFamily(activeTypoFont)?.name ??
    (activeTypoFont ? activeTypoFont.split(',')[0].replace(/["']/g, '') : 'EB Garamond');

  const applyTypographyFont = (nextFont: string) => {
    const labelName = findFontOptionByFamily(nextFont)?.name ?? nextFont.split(',')[0].replace(/["']/g, '');
    if (effectiveTypoScope === 'selection') {
      if (textTarget.kind === 'element') {
        const elPatch = applyRunPatchToElement(textTarget.element, { fontFamily: nextFont });
        if (elPatch) {
          updateCanvasElement(textTarget.element.id, elPatch, `Police ${labelName}`);
          showToast(`Police appliquée : ${labelName}`);
        }
        return;
      }
      if (textTarget.kind === 'block') {
        updateRunFormattingForBlock(textTarget.block.id, { fontFamily: nextFont });
        showToast(`Police appliquée : ${labelName}`);
        return;
      }
    }
    if (effectiveTypoScope === 'headings') {
      mutateDoc((prev) => {
        let next = prev;
        for (const id of ['heading-1', 'heading-2', 'heading-3', 'heading-4', 'subtitle', 'title', 'h1', 'h2', 'h3']) {
          if (next.styles[id]) {
            next = updateStyleAndPropagate(next, id, { fontFamily: nextFont });
          }
        }
        return next;
      }, `Police des titres : ${labelName}`);
      showToast(`Police des titres : ${labelName}`);
      return;
    }
    mutateDoc(
      (prev) => updateStyleAndPropagate(prev, 'body', { fontFamily: nextFont }),
      `Police du corps : ${labelName}`
    );
    showToast(`Police du corps : ${labelName}`);
  };

  const editingStyle = doc.styles[editingStyleId] ?? doc.styles.body;
  const zoomPct = Math.round(preferences.zoom * 100);
  const presetValues = useMemo(() => {
    const base = new Set<number>(ZOOM_PRESETS.map((z) => Math.round(z * 100)));
    base.add(zoomPct);
    return Array.from(base).sort((a, b) => a - b);
  }, [zoomPct]);

  const handleFitWidth = () => {
    const leftW = preferences.leftPanelOpen ? (preferences.leftPanelWidthPx ?? 268) : 48;
    const rightW = preferences.rightPanelOpen ? (preferences.rightPanelWidthPx ?? 292) : 48;
    const availW = Math.max(320, (typeof window !== 'undefined' ? window.innerWidth : 1280) - leftW - rightW);
    setZoom(computeFitZoom(availW, activePage?.widthMm ?? 210, preferences.viewMode));
  };

  return (
    <aside
      style={{ width: `${widthPx}px` }}
      className="no-print max-md:absolute max-md:inset-y-0 max-md:right-0 max-md:z-30 max-md:shadow-2xl border-l bs-edit-panel flex flex-col shrink-0 select-none overflow-hidden"
    >
      {/* En-tête compact + bouton Replier */}
      <div className="h-9 px-3 border-b bs-edit-bar flex items-center justify-between gap-2 shrink-0">
        {onCollapse && (
          <button
            onClick={onCollapse}
            title="Replier le panneau droit"
            aria-label="Replier le panneau droit"
            className="p-1.5 rounded-[6px] bs-edit-btn text-[var(--bs-muted)] hover:text-[var(--bs-text)] transition shrink-0"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
        <span
          data-testid="bs-inspector-title"
          className="text-[11px] font-semibold text-[var(--bs-text)] truncate flex-1"
        >
          {focusedSectionTitle}
        </span>
        {!showAll && (
          <button
            type="button"
            onClick={() => setRightSection('all')}
            className="px-2 py-0.5 rounded-[6px] bs-edit-btn text-[10px] font-semibold text-blue-600 hover:border-blue-500 transition shrink-0"
          >
            Tout afficher
          </button>
        )}
      </div>

      {/* Onglets inspecteur visibles en mode complet */}
      {showAll && (
        <div className="p-1.5 border-b border-[var(--bs-border)] shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-[7px] bs-edit-inset">
            {RIGHT_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = rightTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setRightTab(tab.id)}
                  title={tab.label}
                  className={`flex-auto min-w-0 py-1.5 px-1.5 rounded-[5px] text-[10.5px] font-medium flex items-center justify-center gap-1 whitespace-nowrap overflow-hidden transition ${
                    active
                      ? 'bs-edit-primary font-semibold'
                      : 'text-[var(--bs-muted)] hover:bg-[var(--bs-surface)] hover:text-[var(--bs-text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        {/* 1. ONGLET PROPRIÉTÉS CONTEXTUELLES */}
        {rightTab === 'properties' && (
          <>
            {selectedElement ? (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between border-b border-[var(--bs-border)] pb-2">
                  <div>
                    <div className="text-[10px] uppercase font-bold text-blue-600">{selectedElement.type}</div>
                    <div className="font-bold text-sm truncate max-w-[160px]">{selectedElement.layerName}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() =>
                        updateCanvasElement(selectedElement.id, { locked: !selectedElement.locked }, 'Verrouillage')
                      }
                      title="Verrouiller / Déverrouiller"
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {selectedElement.locked ? <Lock className="w-3.5 h-3.5 text-amber-500" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={duplicateSelectedElements}
                      title="Dupliquer"
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={deleteSelectedElements}
                      title="Supprimer"
                      className="p-1.5 rounded text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Géométrie mm */}
                {(showAll || effectiveSection === 'geometry') && (
                <InspectorAccordion
                  id="el-geometry"
                  title="Dimensions, Position & Opacité"
                  summary={`${Math.round(selectedElement.widthMm)}×${Math.round(selectedElement.heightMm)} mm · ${Math.round((selectedElement.opacity ?? 1) * 100)}%`}
                  defaultOpen={false}
                  forceOpen={!showAll}
                >
                <div>
                  <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)] mb-1.5">Dimensions & Position (mm)</div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['X', 'xMm'],
                        ['Y', 'yMm'],
                        ['Largeur', 'widthMm'],
                        ['Hauteur', 'heightMm'],
                      ] as const
                    ).map(([lbl, key]) => (
                      <label key={key} className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                        <span className="text-[var(--bs-muted)]">{lbl}</span>
                        <input
                          type="number"
                          step={0.5}
                          value={selectedElement[key]}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (!Number.isFinite(val)) return;
                            const minW = selectedElement.type === 'icon' ? 3 : 8;
                            const minH = selectedElement.type === 'icon' ? 3 : 6;
                            const clamped =
                              key === 'widthMm' ? Math.max(minW, val) : key === 'heightMm' ? Math.max(minH, val) : val;
                            updateCanvasElement(selectedElement.id, { [key]: clamped }, `Modifier ${lbl}`);
                          }}
                          className="w-14 text-right bg-transparent outline-none font-semibold"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="mt-2 space-y-2">
                    <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                      <span className="text-[var(--bs-muted)]">Rotation (°)</span>
                      <input
                        type="number"
                        value={selectedElement.rotationDeg}
                        onChange={(e) =>
                          updateCanvasElement(selectedElement.id, { rotationDeg: Number(e.target.value) }, 'Rotation')
                        }
                        className="w-14 text-right bg-transparent outline-none font-semibold"
                      />
                    </label>

                    <div className="p-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/50 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold">Opacité globale (transparence)</span>
                        <span className="font-bold text-blue-600">{Math.round((selectedElement.opacity ?? 1) * 100)} %</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={Math.round((selectedElement.opacity ?? 1) * 100)}
                        onChange={(e) =>
                          updateCanvasElement(selectedElement.id, { opacity: Number(e.target.value) / 100 }, 'Opacité')
                        }
                        className="w-full cursor-pointer"
                      />
                      <div className="flex gap-1">
                        {[100, 75, 50, 25, 0].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => updateCanvasElement(selectedElement.id, { opacity: pct / 100 }, `Opacité ${pct}%`)}
                            className={`flex-1 py-0.5 rounded text-[10px] font-semibold border ${
                              Math.round((selectedElement.opacity ?? 1) * 100) === pct
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-[var(--bs-border)] bg-[var(--bs-surface)]'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                </InspectorAccordion>
                )}

                {/* Alignement & Ordre */}
                {(showAll || effectiveSection === 'alignment') && (
                <InspectorAccordion id="el-alignment" title="Alignement & Plan" defaultOpen={false} forceOpen={!showAll}>
                <div>
                  <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)] mb-1.5">Alignement &amp; Plan</div>
                  <div className="grid grid-cols-5 gap-1">
                    <button onClick={() => alignSelectedElements('left')} title="Aligner à gauche" className="p-1.5 rounded border border-[var(--bs-border)] hover:border-blue-500 flex justify-center">
                      <AlignLeft className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => alignSelectedElements('center')} title="Centrer" className="p-1.5 rounded border border-[var(--bs-border)] hover:border-blue-500 flex justify-center">
                      <AlignCenter className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => alignSelectedElements('right')} title="Aligner à droite" className="p-1.5 rounded border border-[var(--bs-border)] hover:border-blue-500 flex justify-center">
                      <AlignRight className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => reorderElementZ(selectedElement.id, 'front')} title="Mettre au premier plan" className="p-1.5 rounded border border-[var(--bs-border)] hover:border-blue-500 flex justify-center">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => reorderElementZ(selectedElement.id, 'back')} title="Mettre à l’arrière-plan" className="p-1.5 rounded border border-[var(--bs-border)] hover:border-blue-500 flex justify-center">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                </InspectorAccordion>
                )}

                {/* Apparence : couleurs, transparence du fond, bordure, ombre */}
                {(showAll || effectiveSection === 'appearance') && (
                <InspectorAccordion id="el-appearance" title="Apparence, Fond & Contour" defaultOpen={true} forceOpen={!showAll}>
                <div className="space-y-2">
                  <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Apparence, Fond &amp; Contour</div>

                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateCanvasElement(
                          selectedElement.id,
                          { strokeColor: 'transparent', strokeWidthPt: 0 },
                          'Retirer le contour'
                        )
                      }
                      className="py-1 px-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 text-[10.5px] font-semibold transition-colors"
                    >
                      Retirer contour
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateCanvasElement(
                          selectedElement.id,
                          { fillColor: 'transparent' },
                          'Retirer le fond'
                        )
                      }
                      className="py-1 px-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 text-[10.5px] font-semibold transition-colors"
                    >
                      Sans fond
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateCanvasElement(
                          selectedElement.id,
                          { fillColor: 'transparent', strokeColor: 'transparent', strokeWidthPt: 0 },
                          'Texte/élément nu sans contour ni fond'
                        )
                      }
                      className="py-1 px-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 text-[10.5px] font-semibold transition-colors"
                    >
                      Tout nu (sans cadre)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = selectedElement.id;
                        mutateDoc(
                          (prev) => ({
                            ...prev,
                            elements: prev.elements.filter((el) => el.id !== targetId),
                          }),
                          'Enlever ce calque'
                        );
                        setSelectedElementIds([]);
                        showToast('Calque retiré');
                      }}
                      className="py-1 px-1.5 rounded border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-[10.5px] font-semibold transition-colors"
                    >
                      Enlever ce calque
                    </button>
                  </div>

                  <div className="p-2 rounded-lg border border-[var(--bs-border)] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span>Fond</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                fillColor: selectedElement.fillColor === 'transparent' ? '#DBEAFE' : 'transparent',
                              },
                              'Fond transparent'
                            )
                          }
                          className={`px-2 py-0.5 rounded text-[10.5px] font-semibold border ${
                            selectedElement.fillColor === 'transparent'
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
                          }`}
                        >
                          Transparent
                        </button>
                        <input
                          type="color"
                          value={
                            selectedElement.fillColor && selectedElement.fillColor !== 'transparent'
                              ? selectedElement.fillColor
                              : '#DBEAFE'
                          }
                          onChange={(e) =>
                            updateCanvasElement(selectedElement.id, { fillColor: e.target.value }, 'Couleur fond')
                          }
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-[var(--bs-muted)]">
                      <span>Transparence du fond</span>
                      <span className="font-semibold text-[var(--bs-text)]">
                        {Math.round((selectedElement.fillOpacity ?? 1) * 100)} %
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round((selectedElement.fillOpacity ?? 1) * 100)}
                      onChange={(e) =>
                        updateCanvasElement(
                          selectedElement.id,
                          { fillOpacity: Number(e.target.value) / 100 },
                          'Opacité du fond'
                        )
                      }
                      className="w-full cursor-pointer"
                    />
                  </div>

                  <div className="p-2 rounded-lg border border-[var(--bs-border)] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span>Bordure</span>
                      <div className="flex items-center gap-1.5">
                        {(() => {
                          const isNoBorder =
                            selectedElement.strokeColor === 'transparent' ||
                            selectedElement.strokeWidthPt === 0 ||
                            (selectedElement.type === 'callout' &&
                              !selectedElement.strokeColor &&
                              selectedElement.strokeWidthPt === undefined);
                          const restoredColor =
                            selectedElement.type === 'callout'
                              ? selectedElement.calloutData?.color || '#2563EB'
                              : '#2563EB';
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                updateCanvasElement(
                                  selectedElement.id,
                                  isNoBorder
                                    ? { strokeColor: restoredColor, strokeWidthPt: 1.5 }
                                    : { strokeColor: 'transparent', strokeWidthPt: 0 },
                                  isNoBorder ? 'Remettre contour' : 'Bordure transparente'
                                )
                              }
                              className={`px-2 py-0.5 rounded text-[10.5px] font-semibold border ${
                                isNoBorder
                                  ? 'border-blue-600 bg-blue-600 text-white'
                                  : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
                              }`}
                            >
                              Sans
                            </button>
                          );
                        })()}
                        <input
                          type="color"
                          value={
                            selectedElement.strokeColor && selectedElement.strokeColor !== 'transparent'
                              ? selectedElement.strokeColor
                              : '#2563EB'
                          }
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                strokeColor: e.target.value,
                                strokeWidthPt: (selectedElement.strokeWidthPt ?? 0) === 0 ? 1.5 : selectedElement.strokeWidthPt,
                              },
                              'Couleur bordure'
                            )
                          }
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <label className="flex items-center justify-between px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                        <span className="text-[10px]">Ép.</span>
                        <input
                          type="number"
                          min={0}
                          max={12}
                          step={0.5}
                          value={selectedElement.strokeWidthPt ?? (selectedElement.type === 'callout' ? 0 : 1)}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              { strokeWidthPt: Number(e.target.value) },
                              'Épaisseur bordure'
                            )
                          }
                          className="w-9 text-right bg-transparent outline-none font-semibold"
                        />
                      </label>
                      <label className="flex items-center justify-between px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                        <span className="text-[10px]">Rayon</span>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={selectedElement.borderRadiusMm ?? 0}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              { borderRadiusMm: Number(e.target.value) },
                              'Rayon coins'
                            )
                          }
                          className="w-9 text-right bg-transparent outline-none font-semibold"
                        />
                      </label>
                      <select
                        value={selectedElement.strokeStyle ?? 'solid'}
                        onChange={(e) =>
                          updateCanvasElement(
                            selectedElement.id,
                            { strokeStyle: e.target.value as 'solid' | 'dashed' | 'dotted' },
                            'Style contour'
                          )
                        }
                        className="px-1 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px]"
                      >
                        <option value="solid">Plein</option>
                        <option value="dashed">Tirets</option>
                        <option value="dotted">Pointillés</option>
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedElement.shadow)}
                      onChange={(e) =>
                        updateCanvasElement(
                          selectedElement.id,
                          {
                            shadow: e.target.checked
                              ? { blur: 12, offsetX: 0, offsetY: 4, color: 'rgba(15,23,42,0.22)' }
                              : undefined,
                          },
                          'Ombre portée'
                        )
                      }
                    />
                    Ombre portée éditoriale
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      const t = selectedElement.type;
                      mutateDoc(
                        (prev) => ({
                          ...prev,
                          elements: prev.elements.map((el) =>
                            el.type === t
                              ? {
                                  ...el,
                                  fillColor: selectedElement.fillColor,
                                  fillOpacity: selectedElement.fillOpacity,
                                  strokeColor: selectedElement.strokeColor,
                                  strokeWidthPt: selectedElement.strokeWidthPt,
                                  strokeStyle: selectedElement.strokeStyle,
                                  borderRadiusMm: selectedElement.borderRadiusMm,
                                }
                              : el
                          ),
                        }),
                        'Apparence appliquée en 1 clic aux objets similaires'
                      );
                      showToast('Couleurs & bordure appliquées à tous les objets similaires');
                    }}
                    className="w-full py-1.5 px-2 rounded-[6px] bs-edit-btn text-[10.5px] font-semibold text-blue-600 dark:text-blue-400 hover:border-blue-500 transition-colors"
                  >
                    Appliquer ces couleurs aux objets similaires (1 clic)
                  </button>
                </div>
                </InspectorAccordion>
                )}

                {(showAll || effectiveSection === 'content') && (
                <InspectorAccordion id="el-content" title="Réglages spécifiques" defaultOpen={true} forceOpen={!showAll}>
                <>
                {/* Propriétés spécifiques IMAGE */}
                {selectedElement.type === 'image' && selectedElement.imageData && (
                  <div className="space-y-2 border-t border-[var(--bs-border)] pt-2">
                    <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Propriétés de l’image</div>
                    <label className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Habillage du texte</span>
                      <select
                        value={selectedElement.wrapMode}
                        onChange={(e) =>
                          updateCanvasElement(selectedElement.id, { wrapMode: e.target.value as WrapMode }, 'Habillage image')
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      >
                        <option value="in-front">Devant le texte</option>
                        <option value="behind">Derrière le texte</option>
                        <option value="top-bottom">Haut et bas</option>
                        <option value="square">Carré (habillage latéral)</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Cadre</span>
                      <select
                        value={selectedElement.imageData.frame}
                        onChange={(e) =>
                          updateCanvasElement(
                            selectedElement.id,
                            { imageData: { ...selectedElement.imageData!, frame: e.target.value as ImageFramePreset } },
                            'Cadre photo'
                          )
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      >
                        {['none', 'rounded', 'circle', 'oval', 'polaroid', 'editorial', 'double', 'shadow'].map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </label>
                    {(
                      [
                        ['Luminosité', 'brightness'],
                        ['Contraste', 'contrast'],
                        ['Saturation', 'saturate'],
                      ] as const
                    ).map(([lbl, key]) => (
                      <label key={key} className="block">
                        <div className="flex justify-between text-[11px]">
                          <span>{lbl}</span>
                          <span>{selectedElement.imageData!.filters[key]}%</span>
                        </div>
                        <input
                          type="range"
                          min={30}
                          max={180}
                          value={selectedElement.imageData!.filters[key]}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                imageData: {
                                  ...selectedElement.imageData!,
                                  filters: { ...selectedElement.imageData!.filters, [key]: Number(e.target.value) },
                                },
                              },
                              `Filtre ${lbl}`
                            )
                          }
                          className="w-full"
                        />
                      </label>
                    ))}
                    <input
                      placeholder="Légende sous l’image…"
                      value={selectedElement.imageData.caption || ''}
                      onChange={(e) =>
                        updateCanvasElement(
                          selectedElement.id,
                          { imageData: { ...selectedElement.imageData!, caption: e.target.value } },
                          'Légende image'
                        )
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                    <input
                      placeholder="Texte alternatif (accessibilité)"
                      value={selectedElement.imageData.alt}
                      onChange={(e) =>
                        updateCanvasElement(
                          selectedElement.id,
                          { imageData: { ...selectedElement.imageData!, alt: e.target.value } },
                          'Texte alternatif'
                        )
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </div>
                )}

                {/* Propriétés spécifiques ENCADRÉ */}
                {selectedElement.type === 'callout' && selectedElement.calloutData && (
                  <div className="space-y-2 border-t border-[var(--bs-border)] pt-2">
                    <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Encadré pédagogique</div>
                    <input
                      value={selectedElement.calloutData.title}
                      onChange={(e) =>
                        updateCanvasElement(
                          selectedElement.id,
                          { calloutData: { ...selectedElement.calloutData!, title: e.target.value } },
                          'Titre encadré'
                        )
                      }
                      placeholder="Titre de l’encadré"
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] font-semibold"
                    />
                    <select
                      value={selectedElement.calloutData.variant}
                      onChange={(e) => {
                        const v = e.target.value as CalloutVariant;
                        const nextTitle =
                          (!showAllTools && bookProfile.calloutLabelOverrides[v]) || CALLOUT_PRESETS[v].label;
                        updateCanvasElement(
                          selectedElement.id,
                          {
                            calloutData: {
                              ...selectedElement.calloutData!,
                              variant: v,
                              title: nextTitle,
                            },
                          },
                          'Type encadré'
                        );
                      }}
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    >
                      {(() => {
                        const allowed = showAllTools
                          ? (Object.keys(CALLOUT_PRESETS) as CalloutVariant[])
                          : Array.from(
                              new Set<CalloutVariant>([
                                ...bookProfile.calloutVariants,
                                selectedElement.calloutData.variant,
                              ])
                            );
                        return DIDACTIC_CATEGORIES.map((cat) => {
                          const catVariants = allowed.filter((k) => getVariantCategory(k) === cat.id);
                          if (catVariants.length === 0) return null;
                          return (
                            <optgroup key={cat.id} label={cat.label}>
                              {catVariants.map((k) => (
                                <option key={k} value={k}>
                                  {(!showAllTools && bookProfile.calloutLabelOverrides[k]) || CALLOUT_PRESETS[k].label}
                                </option>
                              ))}
                            </optgroup>
                          );
                        });
                      })()}
                    </select>
                    <select
                      aria-label="Modèle graphique de l’encadré"
                      value={selectedElement.calloutData.stylePreset}
                      onChange={(e) =>
                        updateCanvasElement(
                          selectedElement.id,
                          {
                            calloutData: {
                              ...selectedElement.calloutData!,
                              stylePreset: e.target.value as CalloutStylePreset,
                            },
                          },
                          'Variante graphique'
                        )
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    >
                      {CALLOUT_STYLE_PRESETS.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => openDidacticModal(selectedElement.calloutData!.variant, false)}
                      className="w-full py-1 px-2 rounded border border-[var(--bs-border)] hover:border-blue-500 text-[11px] font-medium text-blue-600 bg-[var(--bs-surface)] transition"
                    >
                      Ouvrir la galerie des modèles…
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                        <span>Taille (pt)</span>
                        <input
                          type="number"
                          min={7}
                          max={28}
                          value={selectedElement.calloutData.fontSizePt ?? 10}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                calloutData: {
                                  ...selectedElement.calloutData!,
                                  fontSizePt: Number(e.target.value) || 10,
                                },
                              },
                              'Taille texte encadré'
                            )
                          }
                          className="w-11 text-right bg-transparent outline-none font-semibold"
                        />
                      </label>
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                        <span>Couleur</span>
                        <input
                          type="color"
                          value={
                            selectedElement.calloutData.color ||
                            CALLOUT_PRESETS[selectedElement.calloutData.variant]?.defaultColor ||
                            '#2563EB'
                          }
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              { calloutData: { ...selectedElement.calloutData!, color: e.target.value } },
                              'Couleur encadré'
                            )
                          }
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block">
                        <span className="text-[10.5px] text-[var(--bs-muted)]">Police du contenu</span>
                        <FontSelect
                          ariaLabel="Police de l’encadré"
                          value={
                            selectedElement.calloutData.runs[0]?.fontFamily ??
                            selectedElement.calloutData.fontFamily ??
                            doc.styles.body.fontFamily
                          }
                          onChange={(nextFont) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                calloutData: {
                                  ...selectedElement.calloutData!,
                                  fontFamily: nextFont,
                                  runs: selectedElement.calloutData!.runs.map((r) => ({ ...r, fontFamily: nextFont })),
                                },
                              },
                              'Police encadré'
                            )
                          }
                          className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowInlineFontBrowser((v) => !v)}
                        className="w-full py-1 px-2 rounded border border-[var(--bs-border)] hover:border-blue-500 text-[10.5px] font-medium text-blue-600 bg-[var(--bs-surface)] flex items-center justify-center gap-1 transition"
                      >
                        <Type className="w-3 h-3" />
                        {showInlineFontBrowser
                          ? 'Masquer le sélecteur Google Fonts'
                          : 'Parcourir & prévisualiser Google Fonts'}
                      </button>
                      {showInlineFontBrowser && (
                        <GoogleFontBrowser
                          compact
                          value={
                            selectedElement.calloutData.runs[0]?.fontFamily ??
                            selectedElement.calloutData.fontFamily ??
                            doc.styles.body.fontFamily
                          }
                          onSelect={(nextFont) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                calloutData: {
                                  ...selectedElement.calloutData!,
                                  fontFamily: nextFont,
                                  runs: selectedElement.calloutData!.runs.map((r) => ({ ...r, fontFamily: nextFont })),
                                },
                              },
                              'Police encadré'
                            )
                          }
                        />
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          ['bold', 'G', 'font-bold'],
                          ['italic', 'I', 'italic'],
                          ['underline', 'S', 'underline'],
                          ['strike', 'B', 'line-through'],
                        ] as const
                      ).map(([prop, lbl, cls]) => {
                        const active = Boolean(selectedElement.calloutData!.runs[0]?.[prop]);
                        return (
                          <button
                            key={prop}
                            type="button"
                            onClick={() =>
                              updateCanvasElement(
                                selectedElement.id,
                                {
                                  calloutData: {
                                    ...selectedElement.calloutData!,
                                    runs: selectedElement.calloutData!.runs.map((r) => ({ ...r, [prop]: !active })),
                                  },
                                },
                                `Encadré ${prop}`
                              )
                            }
                            className={`py-1 rounded border text-[11px] ${cls} ${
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
                    <select
                      value={selectedElement.calloutData.align ?? 'left'}
                      onChange={(e) =>
                        updateCanvasElement(
                          selectedElement.id,
                          {
                            calloutData: {
                              ...selectedElement.calloutData!,
                              align: e.target.value as 'left' | 'center' | 'right' | 'justify',
                            },
                          },
                          'Alignement encadré'
                        )
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    >
                      <option value="left">Texte à gauche</option>
                      <option value="center">Texte centré</option>
                      <option value="right">Texte à droite</option>
                      <option value="justify">Texte justifié</option>
                    </select>
                    <EditorialInspectorTabs mode="element" element={selectedElement} />
                  </div>
                )}

                {selectedElement.type === 'custom-component' && selectedElement.customComponentData && (
                  <div className="space-y-2 border-t border-[var(--bs-border)] pt-2">
                    <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">
                      Composant personnalisé
                    </div>
                    <EditorialInspectorTabs mode="element" element={selectedElement} />
                  </div>
                )}

                {/* Propriétés spécifiques FORME */}
                {selectedElement.type === 'shape' && selectedElement.shapeData && (
                  <div className="space-y-2 border-t border-[var(--bs-border)] pt-2">
                    <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Propriétés de la forme</div>
                    <label className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Type de forme</span>
                      <select
                        value={selectedElement.shapeData.shapeKind}
                        onChange={(e) =>
                          updateCanvasElement(
                            selectedElement.id,
                            {
                              shapeData: {
                                ...selectedElement.shapeData!,
                                shapeKind: e.target.value as ShapeKind,
                              },
                            },
                            'Type de forme'
                          )
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      >
                        <option value="rectangle">Rectangle</option>
                        <option value="square">Carré</option>
                        <option value="rounded-rect">Rectangle arrondi</option>
                        <option value="circle">Cercle</option>
                        <option value="ellipse">Ellipse</option>
                        <option value="triangle">Triangle</option>
                        <option value="triangle-down">Triangle inversé</option>
                        <option value="diamond">Losange</option>
                        <option value="pentagon">Pentagone</option>
                        <option value="hexagon">Hexagone</option>
                        <option value="octagon">Octogone</option>
                        <option value="arrow-right">Flèche droite</option>
                        <option value="arrow-left">Flèche gauche</option>
                        <option value="arrow-double">Double flèche</option>
                        <option value="arrow-curved">Flèche courbée</option>
                        <option value="ribbon">Ruban</option>
                        <option value="badge">Badge</option>
                        <option value="speech-bubble">Bulle dialogue</option>
                        <option value="thought-bubble">Bulle pensée</option>
                        <option value="star">Étoile</option>
                        <option value="heart">Cœur</option>
                        <option value="cloud">Nuage</option>
                        <option value="lightning">Éclair</option>
                        <option value="sun">Soleil</option>
                        <option value="moon">Lune</option>
                        <option value="wave">Vague</option>
                        <option value="process-box">Bloc processus</option>
                        <option value="cycle-ring">Cycle</option>
                        <option value="pyramid">Pyramide</option>
                        <option value="timeline-node">Frise chronologique</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Texte dans la forme</span>
                      <input
                        value={getPlainTextFromRuns(selectedElement.shapeData.labelRuns ?? [])}
                        onChange={(e) =>
                          updateCanvasElement(
                            selectedElement.id,
                            {
                              shapeData: {
                                ...selectedElement.shapeData!,
                                labelRuns: e.target.value
                                  ? replaceRunsPreservingFirstStyle(selectedElement.shapeData!.labelRuns ?? [], e.target.value)
                                  : [],
                              },
                            },
                            'Texte forme'
                          )
                        }
                        placeholder="Étiquette ou texte centré…"
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateCanvasElement(
                            selectedElement.id,
                            { flipX: !selectedElement.flipX },
                            'Symétrie horizontale'
                          )
                        }
                        className={`py-1 px-2 rounded border text-[11px] font-semibold ${
                          selectedElement.flipX
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
                        }`}
                      >
                        ⇄ Symétrie H
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateCanvasElement(
                            selectedElement.id,
                            { flipY: !selectedElement.flipY },
                            'Symétrie verticale'
                          )
                        }
                        className={`py-1 px-2 rounded border text-[11px] font-semibold ${
                          selectedElement.flipY
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
                        }`}
                      >
                        ⇅ Symétrie V
                      </button>
                    </div>
                    <div className="space-y-1.5 pt-1">
                      <label className="block">
                        <span className="text-[10.5px] text-[var(--bs-muted)]">Police du texte (Google Fonts)</span>
                        <FontSelect
                          ariaLabel="Police du texte dans la forme"
                          value={selectedElement.shapeData.labelRuns?.[0]?.fontFamily ?? doc.styles.body.fontFamily}
                          onChange={(nextFont) => {
                            const patch = applyRunPatchToElement(selectedElement, { fontFamily: nextFont });
                            if (patch) updateCanvasElement(selectedElement.id, patch, 'Police forme');
                          }}
                          className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowInlineFontBrowser((v) => !v)}
                        className="w-full py-1 px-2 rounded border border-[var(--bs-border)] hover:border-blue-500 text-[10.5px] font-medium text-blue-600 bg-[var(--bs-surface)] flex items-center justify-center gap-1 transition"
                      >
                        <Type className="w-3 h-3" />
                        {showInlineFontBrowser
                          ? 'Masquer le sélecteur Google Fonts'
                          : 'Parcourir & prévisualiser Google Fonts'}
                      </button>
                      {showInlineFontBrowser && (
                        <GoogleFontBrowser
                          compact
                          value={selectedElement.shapeData.labelRuns?.[0]?.fontFamily ?? doc.styles.body.fontFamily}
                          onSelect={(nextFont) => {
                            const patch = applyRunPatchToElement(selectedElement, { fontFamily: nextFont });
                            if (patch) updateCanvasElement(selectedElement.id, patch, 'Police forme');
                          }}
                        />
                      )}
                    </div>
                  </div>
                )}

                {/* Propriétés spécifiques TEXTE LIBRE */}
                {selectedElement.type === 'text' && selectedElement.textData && (
                  <div className="space-y-2 border-t border-[var(--bs-border)] pt-2">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Zone de texte</div>
                      <button
                        type="button"
                        onClick={() => {
                          const noBorder =
                            selectedElement.strokeColor === 'transparent' || (selectedElement.strokeWidthPt ?? 1) === 0;
                          updateCanvasElement(
                            selectedElement.id,
                            noBorder
                              ? { strokeColor: '#CBD5E1', strokeWidthPt: 0.8, fillColor: '#FFFFFF' }
                              : { strokeColor: 'transparent', strokeWidthPt: 0, fillColor: 'transparent' },
                            noBorder ? 'Remettre cadre texte' : 'Retirer contour et fond'
                          );
                        }}
                        className="px-2 py-0.5 rounded border border-[var(--bs-border)] text-[10.5px] font-semibold hover:border-blue-500"
                      >
                        {selectedElement.strokeColor === 'transparent' || (selectedElement.strokeWidthPt ?? 1) === 0
                          ? 'Remettre contour'
                          : 'Retirer contour'}
                      </button>
                    </div>

                    <textarea
                      rows={3}
                      value={getPlainTextFromRuns(selectedElement.textData.runs)}
                      onChange={(e) => {
                        updateCanvasElement(
                          selectedElement.id,
                          {
                            textData: {
                              ...selectedElement.textData!,
                              runs: replaceRunsPreservingFirstStyle(selectedElement.textData!.runs, e.target.value),
                            },
                          },
                          'Texte zone libre'
                        );
                      }}
                      placeholder="Saisissez votre texte…"
                      className="w-full px-2 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs outline-none"
                    />

                    <div className="space-y-1.5">
                      <label className="block">
                        <span className="text-[10.5px] text-[var(--bs-muted)]">Police (Google Fonts inclus)</span>
                        <FontSelect
                          ariaLabel="Police de la zone de texte"
                          value={selectedElement.textData.runs[0]?.fontFamily ?? doc.styles.body.fontFamily}
                          onChange={(nextFont) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                textData: {
                                  ...selectedElement.textData!,
                                  runs: selectedElement.textData!.runs.map((r) => ({ ...r, fontFamily: nextFont })),
                                },
                              },
                              'Police texte libre'
                            )
                          }
                          className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowInlineFontBrowser((v) => !v)}
                        className="w-full py-1 px-2 rounded border border-[var(--bs-border)] hover:border-blue-500 text-[10.5px] font-medium text-blue-600 bg-[var(--bs-surface)] flex items-center justify-center gap-1 transition"
                      >
                        <Type className="w-3 h-3" />
                        {showInlineFontBrowser
                          ? 'Masquer le sélecteur Google Fonts'
                          : 'Parcourir & prévisualiser Google Fonts'}
                      </button>
                      {showInlineFontBrowser && (
                        <GoogleFontBrowser
                          compact
                          value={selectedElement.textData.runs[0]?.fontFamily ?? doc.styles.body.fontFamily}
                          onSelect={(nextFont) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                textData: {
                                  ...selectedElement.textData!,
                                  runs: selectedElement.textData!.runs.map((r) => ({ ...r, fontFamily: nextFont })),
                                },
                              },
                              'Police texte libre'
                            )
                          }
                        />
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                        <span>Taille (pt)</span>
                        <input
                          type="number"
                          min={7}
                          max={72}
                          value={selectedElement.textData.runs[0]?.fontSizePt ?? 11}
                          onChange={(e) => {
                            const pt = Number(e.target.value) || 11;
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                textData: {
                                  ...selectedElement.textData!,
                                  runs: selectedElement.textData!.runs.map((r) => ({ ...r, fontSizePt: pt })),
                                },
                              },
                              'Taille texte libre'
                            );
                          }}
                          className="w-11 text-right bg-transparent outline-none font-semibold"
                        />
                      </label>
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                        <span>Couleur</span>
                        <input
                          type="color"
                          value={selectedElement.textData.runs[0]?.color || '#1E293B'}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                textData: {
                                  ...selectedElement.textData!,
                                  runs: selectedElement.textData!.runs.map((r) => ({ ...r, color: e.target.value })),
                                },
                              },
                              'Couleur texte libre'
                            )
                          }
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-5 gap-1">
                      {(
                        [
                          ['bold', 'G', 'font-bold', 'Gras'],
                          ['italic', 'I', 'italic', 'Italique'],
                          ['underline', 'S', 'underline', 'Souligné'],
                          ['strike', 'B', 'line-through', 'Barré'],
                        ] as const
                      ).map(([prop, lbl, cls, title]) => {
                        const active = Boolean(selectedElement.textData!.runs[0]?.[prop]);
                        return (
                          <button
                            key={prop}
                            type="button"
                            title={title}
                            onClick={() =>
                              updateCanvasElement(
                                selectedElement.id,
                                {
                                  textData: {
                                    ...selectedElement.textData!,
                                    runs: selectedElement.textData!.runs.map((r) => ({ ...r, [prop]: !active })),
                                  },
                                },
                                title
                              )
                            }
                            className={`py-1 rounded border text-[11px] ${cls} ${
                              active
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
                            }`}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        title="Majuscules"
                        onClick={() => {
                          const isUpper = selectedElement.textData!.runs[0]?.textCase === 'upper';
                          updateCanvasElement(
                            selectedElement.id,
                            {
                              textData: {
                                ...selectedElement.textData!,
                                runs: selectedElement.textData!.runs.map((r) => ({
                                  ...r,
                                  textCase: isUpper ? 'none' : 'upper',
                                })),
                              },
                            },
                            'Majuscules'
                          );
                        }}
                        className={`py-1 rounded border text-[11px] font-semibold ${
                          selectedElement.textData.runs[0]?.textCase === 'upper'
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
                        }`}
                      >
                        AA
                      </button>
                    </div>

                    <div className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                      <span>Surlignage</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={selectedElement.textData.runs[0]?.bgColor || '#FEF08A'}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                textData: {
                                  ...selectedElement.textData!,
                                  runs: selectedElement.textData!.runs.map((r) => ({ ...r, bgColor: e.target.value })),
                                },
                              },
                              'Surlignage texte libre'
                            )
                          }
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                        {selectedElement.textData.runs[0]?.bgColor && (
                          <button
                            type="button"
                            onClick={() =>
                              updateCanvasElement(
                                selectedElement.id,
                                {
                                  textData: {
                                    ...selectedElement.textData!,
                                    runs: selectedElement.textData!.runs.map((r) => ({ ...r, bgColor: undefined })),
                                  },
                                },
                                'Retirer surlignage'
                              )
                            }
                            className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] text-[10px]"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={selectedElement.textData.align}
                        onChange={(e) =>
                          updateCanvasElement(
                            selectedElement.id,
                            {
                              textData: {
                                ...selectedElement.textData!,
                                align: e.target.value as 'left' | 'center' | 'right' | 'justify',
                              },
                            },
                            'Alignement texte'
                          )
                        }
                        className="px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      >
                        <option value="left">Aligné gauche</option>
                        <option value="center">Centré</option>
                        <option value="right">Aligné droite</option>
                        <option value="justify">Justifié</option>
                      </select>
                      <select
                        value={selectedElement.textData.verticalAlign}
                        onChange={(e) =>
                          updateCanvasElement(
                            selectedElement.id,
                            {
                              textData: {
                                ...selectedElement.textData!,
                                verticalAlign: e.target.value as 'top' | 'middle' | 'bottom',
                              },
                            },
                            'Alignement vertical'
                          )
                        }
                        className="px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      >
                        <option value="top">En haut</option>
                        <option value="middle">Centré vert.</option>
                        <option value="bottom">En bas</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                        <span>Marge (mm)</span>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          step={0.5}
                          value={selectedElement.textData.paddingMm}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              { textData: { ...selectedElement.textData!, paddingMm: Number(e.target.value) } },
                              'Marge interne'
                            )
                          }
                          className="w-10 text-right bg-transparent outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                        <span>Interligne</span>
                        <input
                          type="number"
                          min={1}
                          max={2.5}
                          step={0.1}
                          value={selectedElement.textData.lineHeight}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              { textData: { ...selectedElement.textData!, lineHeight: Number(e.target.value) || 1.4 } },
                              'Interligne texte libre'
                            )
                          }
                          className="w-10 text-right bg-transparent outline-none"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {selectedElement.type === 'chart' && (
                  <button
                    onClick={() => setActiveModal('chart-edit')}
                    className="w-full py-2 rounded-lg bg-blue-600 text-white font-semibold"
                  >
                    Éditer les données du graphique
                  </button>
                )}

                {selectedElement.type === 'table' && (
                  <button
                    onClick={() => setActiveModal('table-edit')}
                    className="w-full py-2 rounded-lg bg-blue-600 text-white font-semibold"
                  >
                    Modifier les cellules / trier
                  </button>
                )}

                {selectedElement.type === 'equation' && selectedElement.equationData && (
                  <div className="space-y-2 border-t border-[var(--bs-border)] pt-2">
                    <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Équation KaTeX</div>
                    <button
                      type="button"
                      onClick={() => setActiveModal('equation')}
                      className="w-full py-2 rounded-lg bs-edit-primary font-semibold"
                    >
                      Modifier la formule (LaTeX)
                    </button>
                    <label className="block">
                      <span className="text-[10.5px] text-[var(--bs-muted)]">Style de cadre</span>
                      <select
                        value={selectedElement.equationData.frameStyle ?? 'none'}
                        onChange={(e) => {
                          const nextFrame = e.target.value as EquationFrameStyle;
                          updateCanvasElement(
                            selectedElement.id,
                            {
                              strokeColor: nextFrame === 'none' ? 'transparent' : selectedElement.strokeColor === 'transparent' ? '#CBD5E1' : selectedElement.strokeColor,
                              strokeWidthPt: nextFrame === 'none' ? 0 : selectedElement.strokeWidthPt || 1,
                              equationData: { ...selectedElement.equationData!, frameStyle: nextFrame },
                            },
                            'Cadre équation'
                          );
                        }}
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs"
                      >
                        <option value="none">Sans cadre (écriture normale)</option>
                        <option value="subtle">Cadre subtil</option>
                        <option value="bordered">Encadré fin</option>
                        <option value="tinted">Encadré teinté</option>
                        <option value="accent-left">Barre latérale</option>
                        <option value="double">Double filet</option>
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                        <span>Taille (pt)</span>
                        <input
                          type="number"
                          min={8}
                          max={32}
                          value={selectedElement.equationData.fontSizePt}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              { equationData: { ...selectedElement.equationData!, fontSizePt: Number(e.target.value) || 12 } },
                              'Taille équation'
                            )
                          }
                          className="w-11 text-right bg-transparent outline-none font-semibold"
                        />
                      </label>
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                        <span>Formule</span>
                        <input
                          type="color"
                          aria-label="Couleur formule équation libre"
                          value={selectedElement.equationData.color || '#0F172A'}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              { equationData: { ...selectedElement.equationData!, color: e.target.value } },
                              'Couleur équation'
                            )
                          }
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[var(--bs-border)] text-[11px]">
                      <span>Fond / calque</span>
                      <div className="flex items-center gap-1.5">
                        {selectedElement.fillColor && selectedElement.fillColor !== 'transparent' && (
                          <button
                            type="button"
                            onClick={() =>
                              updateCanvasElement(selectedElement.id, { fillColor: 'transparent' }, 'Retirer fond équation')
                            }
                            className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] text-[10px] font-semibold text-rose-600"
                          >
                            Retirer
                          </button>
                        )}
                        <input
                          type="color"
                          aria-label="Fond équation libre"
                          value={selectedElement.fillColor && selectedElement.fillColor !== 'transparent' ? selectedElement.fillColor : '#EFF6FF'}
                          onChange={(e) =>
                            updateCanvasElement(selectedElement.id, { fillColor: e.target.value }, 'Fond équation')
                          }
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </div>
                    </div>
                    {(selectedElement.equationData.frameStyle ?? 'none') !== 'none' && (
                      <div className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[var(--bs-border)] text-[11px]">
                        <span>Couleur bordure</span>
                        <input
                          type="color"
                          aria-label="Couleur bordure équation libre"
                          value={selectedElement.strokeColor && selectedElement.strokeColor !== 'transparent' ? selectedElement.strokeColor : '#94A3B8'}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              { strokeColor: e.target.value, strokeWidthPt: Math.max(1, selectedElement.strokeWidthPt || 1) },
                              'Bordure équation'
                            )
                          }
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-1">
                      {(['left', 'center', 'right'] as const).map((al) => (
                        <button
                          key={al}
                          type="button"
                          onClick={() =>
                            updateCanvasElement(
                              selectedElement.id,
                              { equationData: { ...selectedElement.equationData!, align: al } },
                              'Alignement équation'
                            )
                          }
                          className={`py-1 rounded border text-[10.5px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                            (selectedElement.equationData!.align ?? 'center') === al
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-[var(--bs-border)] bg-[var(--bs-surface)]'
                          }`}
                        >
                          {al === 'left' ? <AlignLeft className="w-3 h-3" /> : al === 'right' ? <AlignRight className="w-3 h-3" /> : <AlignCenter className="w-3 h-3" />}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const eqData = selectedElement.equationData!;
                          const fs = eqData.frameStyle ?? 'none';
                          mutateDoc((prev) => ({
                            ...prev,
                            equationStyle: {
                              ...(prev.equationStyle ?? {}),
                              frameStyle: fs,
                              color: eqData.color,
                              bgColor: selectedElement.fillColor && selectedElement.fillColor !== 'transparent' ? selectedElement.fillColor : undefined,
                              borderColor: selectedElement.strokeColor && selectedElement.strokeColor !== 'transparent' ? selectedElement.strokeColor : undefined,
                              fontSizePt: eqData.fontSizePt,
                              align: eqData.align ?? 'center',
                            },
                            flow: prev.flow.map((b) =>
                              b.type === 'equation' && b.equation
                                ? {
                                    ...b,
                                    equation: {
                                      ...b.equation,
                                      frameStyle: fs,
                                      color: eqData.color,
                                      bgColor: selectedElement.fillColor && selectedElement.fillColor !== 'transparent' ? selectedElement.fillColor : undefined,
                                      borderColor: selectedElement.strokeColor && selectedElement.strokeColor !== 'transparent' ? selectedElement.strokeColor : undefined,
                                      fontSizePt: eqData.fontSizePt,
                                      align: eqData.align,
                                    },
                                  }
                                : b
                            ),
                            elements: prev.elements.map((el) =>
                              el.type === 'equation' && el.equationData
                                ? {
                                    ...el,
                                    fillColor: selectedElement.fillColor,
                                    strokeColor: selectedElement.strokeColor,
                                    strokeWidthPt: selectedElement.strokeWidthPt,
                                    equationData: { ...el.equationData, frameStyle: fs, color: eqData.color, fontSizePt: eqData.fontSizePt, align: eqData.align },
                                  }
                                : el
                            ),
                          }), 'Appliquer style équation partout');
                          showToast('Style appliqué à toutes les équations');
                        }}
                        className="py-1 px-1.5 rounded border border-[var(--bs-border)] bs-edit-btn text-[10px] font-semibold text-blue-600"
                      >
                        Appliquer partout
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          mutateDoc((prev) => ({
                            ...prev,
                            equationStyle: { ...(prev.equationStyle ?? {}), frameStyle: 'none', bgColor: undefined, borderColor: undefined },
                            flow: prev.flow.map((b) =>
                              b.type === 'equation' && b.equation
                                ? { ...b, equation: { ...b.equation, frameStyle: 'none', bgColor: undefined, borderColor: undefined } }
                                : b
                            ),
                            elements: prev.elements.map((el) =>
                              el.type === 'equation' && el.equationData
                                ? { ...el, fillColor: 'transparent', strokeColor: 'transparent', strokeWidthPt: 0, equationData: { ...el.equationData, frameStyle: 'none' } }
                                : el
                            ),
                          }), 'Retirer tous les cadres équations');
                          showToast('Tous les cadres et calques d’équations retirés');
                        }}
                        className="py-1 px-1.5 rounded border border-[var(--bs-border)] bs-edit-btn text-[10px] font-semibold"
                      >
                        Retirer cadres
                      </button>
                    </div>
                  </div>
                )}

                {selectedElement.type === 'barcode' && selectedElement.barcodeData && (
                  <div className="space-y-2 border-t border-[var(--bs-border)] pt-2">
                    <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Code-barres ISBN</div>
                    <label className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Numéro ISBN</span>
                      <input
                        value={selectedElement.barcodeData.isbn}
                        onChange={(e) =>
                          updateCanvasElement(
                            selectedElement.id,
                            { barcodeData: { ...selectedElement.barcodeData!, isbn: e.target.value } },
                            'ISBN code-barres'
                          )
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Prix affiché (optionnel)</span>
                      <input
                        value={selectedElement.barcodeData.price || ''}
                        onChange={(e) =>
                          updateCanvasElement(
                            selectedElement.id,
                            { barcodeData: { ...selectedElement.barcodeData!, price: e.target.value } },
                            'Prix code-barres'
                          )
                        }
                        placeholder="ex. 19,90 €"
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedElement.barcodeData.showText !== false}
                        onChange={(e) =>
                          updateCanvasElement(
                            selectedElement.id,
                            { barcodeData: { ...selectedElement.barcodeData!, showText: e.target.checked } },
                            'Texte code-barres'
                          )
                        }
                      />
                      Afficher le texte ISBN
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateCanvasElement(
                          selectedElement.id,
                          {
                            barcodeData: {
                              ...selectedElement.barcodeData!,
                              isbn: doc.cover.isbn || '978-2-1234-5678-9',
                            },
                          },
                          'Sync ISBN couverture'
                        )
                      }
                      className="w-full py-1.5 rounded-lg border border-[var(--bs-border)] hover:border-blue-500 font-semibold text-[11px]"
                    >
                      Synchroniser depuis la couverture
                    </button>
                  </div>
                )}

                {selectedElement.type === 'drawing' && selectedElement.drawingData && selectedElement.drawingData.strokes.length > 0 && (
                  <div className="space-y-2 border-t border-[var(--bs-border)] pt-2">
                    <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Tracé ({selectedElement.drawingData.strokes[0]?.tool})</div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                        <span>Couleur</span>
                        <input
                          type="color"
                          value={selectedElement.drawingData.strokes[0]?.color || '#0F172A'}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                drawingData: {
                                  strokes: selectedElement.drawingData!.strokes.map((s) => ({ ...s, color: e.target.value })),
                                },
                              },
                              'Couleur tracé'
                            )
                          }
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                        <span>Ép. (pt)</span>
                        <input
                          type="number"
                          min={0.5}
                          max={24}
                          step={0.5}
                          value={selectedElement.drawingData.strokes[0]?.widthPt ?? 2}
                          onChange={(e) =>
                            updateCanvasElement(
                              selectedElement.id,
                              {
                                drawingData: {
                                  strokes: selectedElement.drawingData!.strokes.map((s) => ({
                                    ...s,
                                    widthPt: Math.max(0.5, Number(e.target.value) || 2),
                                  })),
                                },
                              },
                              'Épaisseur tracé'
                            )
                          }
                          className="w-10 text-right bg-transparent outline-none font-semibold"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {selectedElement.type === 'icon' && selectedElement.iconData && (
                  <div className="space-y-2.5 border-t border-[var(--bs-border)] pt-2">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Icône vectorielle</div>
                      <span className="text-[10px] font-mono text-[var(--bs-muted)]">
                        {selectedElement.iconData.color.toUpperCase()}
                      </span>
                    </div>

                    <div className="p-2 rounded-lg border border-[var(--bs-border)] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span>Couleur de l’icône</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            aria-label="Couleur de l'icône sélectionnée"
                            value={selectedElement.iconData.color || '#2E6F40'}
                            onChange={(e) =>
                              updateCanvasElement(
                                selectedElement.id,
                                {
                                  iconData: {
                                    ...selectedElement.iconData!,
                                    color: e.target.value,
                                  },
                                },
                                'Couleur icône'
                              )
                            }
                            className="w-7 h-6 border-0 bg-transparent cursor-pointer"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ICON_COLOR_SWATCHES.map((sw) => (
                          <button
                            key={sw.color}
                            type="button"
                            title={sw.label}
                            aria-label={`Appliquer couleur ${sw.label}`}
                            onClick={() =>
                              updateCanvasElement(
                                selectedElement.id,
                                {
                                  iconData: {
                                    ...selectedElement.iconData!,
                                    color: sw.color,
                                  },
                                },
                                `Couleur icône ${sw.label}`
                              )
                            }
                            style={{ backgroundColor: sw.color }}
                            className={`w-4 h-4 rounded-full border transition ${
                              selectedElement.iconData!.color.toLowerCase() === sw.color.toLowerCase()
                                ? 'ring-2 ring-blue-500 ring-offset-1 border-white scale-110'
                                : 'border-black/15 hover:scale-110'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <label className="block p-2 rounded-lg border border-[var(--bs-border)] space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span>Épaisseur du trait</span>
                        <span className="font-semibold text-blue-600">
                          {(selectedElement.iconData.strokeWidth ?? 2).toFixed(2).replace(/\.00$/, '')}
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Épaisseur du trait de l'icône"
                        min={1}
                        max={3.5}
                        step={0.25}
                        value={selectedElement.iconData.strokeWidth ?? 2}
                        onChange={(e) =>
                          updateCanvasElement(
                            selectedElement.id,
                            {
                              iconData: {
                                ...selectedElement.iconData!,
                                strokeWidth: Number(e.target.value),
                              },
                            },
                            'Épaisseur icône'
                          )
                        }
                        className="w-full cursor-pointer"
                      />
                    </label>

                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateCanvasElement(
                            selectedElement.id,
                            {
                              fillColor: 'transparent',
                              strokeColor: 'transparent',
                              strokeWidthPt: 0,
                              borderRadiusMm: 0,
                            },
                            'Icône sans fond'
                          )
                        }
                        className="py-1 px-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 text-[10.5px] font-semibold"
                      >
                        Icône nue
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateCanvasElement(
                            selectedElement.id,
                            {
                              fillColor: tintHexWithWhite(selectedElement.iconData!.color, 0.86),
                              fillOpacity: 1,
                              strokeColor: 'transparent',
                              strokeWidthPt: 0,
                              borderRadiusMm: 99,
                            },
                            'Pastille ronde'
                          )
                        }
                        className="py-1 px-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 text-[10.5px] font-semibold"
                      >
                        Pastille ronde
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateCanvasElement(
                            selectedElement.id,
                            {
                              fillColor: tintHexWithWhite(selectedElement.iconData!.color, 0.88),
                              fillOpacity: 1,
                              strokeColor: selectedElement.iconData!.color,
                              strokeWidthPt: 1,
                              borderRadiusMm: 2.5,
                            },
                            'Badge encadré'
                          )
                        }
                        className="py-1 px-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 text-[10.5px] font-semibold"
                      >
                        Badge carré
                      </button>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <div className="text-[10.5px] font-semibold text-[var(--bs-muted)]">Remplacer l’icône</div>
                      <input
                        type="search"
                        aria-label="Rechercher une icône de remplacement"
                        value={iconSwapQuery}
                        onChange={(e) => setIconSwapQuery(e.target.value)}
                        placeholder="Filtrer (livre, étoile, flèche…)"
                        className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                      />
                      <div className="grid grid-cols-6 gap-1">
                        {swapCandidates.map((entry) => {
                          const IconComp = getLucideIconComponent(entry.name);
                          const isCurrent = selectedElement.iconData!.name === entry.name;
                          return (
                            <button
                              key={entry.name}
                              type="button"
                              title={formatIconDisplayName(entry.name)}
                              aria-label={`Remplacer par ${entry.name}`}
                              onClick={() =>
                                updateCanvasElement(
                                  selectedElement.id,
                                  {
                                    layerName: `Icône ${formatIconDisplayName(entry.name)}`,
                                    iconData: {
                                      ...selectedElement.iconData!,
                                      name: entry.name,
                                    },
                                  },
                                  `Changer icône ${entry.name}`
                                )
                              }
                              className={`aspect-square rounded border flex items-center justify-center p-1 transition ${
                                isCurrent
                                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                                  : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500'
                              }`}
                            >
                              <IconComp
                                className="w-3.5 h-3.5"
                                color={selectedElement.iconData!.color || '#2E6F40'}
                                strokeWidth={selectedElement.iconData!.strokeWidth ?? 2}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
                </>
                </InspectorAccordion>
                )}

                {showAll && (
                <button
                  onClick={() =>
                    void saveToPersonalLibrary({
                      name: selectedElement.layerName,
                      kind: selectedElement.type === 'image' ? 'image' : selectedElement.type === 'callout' ? 'callout' : 'shape',
                      category: 'Personnel',
                      favorite: true,
                      payload: selectedElement,
                    })
                  }
                  className="w-full py-2 rounded-lg border border-[var(--bs-border)] hover:border-blue-500 font-semibold flex items-center justify-center gap-1.5"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-blue-600" /> Enregistrer dans ma bibliothèque
                </button>
                )}
              </div>
            ) : selectedBlock ? (
              <div className="space-y-3">
                <div className="border-b border-[var(--bs-border)] pb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] uppercase font-bold text-blue-600 truncate">
                      Bloc fluide ({selectedBlock.type})
                    </div>
                    <div className="font-bold text-sm">Propriétés &amp; Position</div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      onClick={() => moveFlowBlock(selectedBlock.id, 'up')}
                      title="Monter"
                      className="p-1 rounded hover:bg-[var(--bs-surface-alt)]"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => moveFlowBlock(selectedBlock.id, 'down')}
                      title="Descendre"
                      className="p-1 rounded hover:bg-[var(--bs-surface-alt)]"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteBlock(selectedBlock.id)}
                      title="Supprimer ce bloc"
                      className="p-1 rounded text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {showAll && !['page-break', 'column-break', 'section-break', 'toc', 'bibliography', 'glossary', 'index'].includes(
                  selectedBlock.type
                ) && (
                  <button
                    onClick={() => {
                      const activeSlice = activePage?.flowSlices.find((s) => s.block.id === selectedBlock.id);
                      detachFlowBlockToCanvas(
                        selectedBlock.id,
                        activeSlice
                          ? {
                              pageIndex: activePageIndex,
                              xMm: activeSlice.xMm,
                              yMm: activeSlice.yMm,
                              widthMm: activeSlice.widthMm,
                              heightMm: Math.max(24, activeSlice.heightMm),
                            }
                          : undefined
                      );
                    }}
                    className="w-full py-2 px-3 rounded-[7px] bs-edit-primary font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Move className="w-3.5 h-3.5" /> Déplacer &amp; redimensionner librement
                  </button>
                )}

                {(showAll || effectiveSection === 'content') && hasBlockContentPanel && (
                <InspectorAccordion id="block-content" title="Réglages du bloc" defaultOpen={true} forceOpen={!showAll}>
                <>
                {selectedBlock.type === 'toc' && (
                  <div className="space-y-2 p-2.5 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                    <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Sommaire automatique</div>
                    <label className="block">
                      <span className="text-[10.5px] text-[var(--bs-muted)]">Titre du sommaire</span>
                      <input
                        value={selectedBlock.tocConfig?.title ?? 'Sommaire'}
                        onChange={(e) =>
                          updateBlock(
                            selectedBlock.id,
                            {
                              tocConfig: {
                                title: e.target.value,
                                maxLevel: selectedBlock.tocConfig?.maxLevel ?? 3,
                                showPageNumbers: selectedBlock.tocConfig?.showPageNumbers ?? true,
                                leaderDots: selectedBlock.tocConfig?.leaderDots ?? true,
                                detailed: selectedBlock.tocConfig?.detailed ?? false,
                              },
                            },
                            'Titre sommaire'
                          )
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10.5px] text-[var(--bs-muted)]">Profondeur des titres</span>
                      <select
                        value={selectedBlock.tocConfig?.maxLevel ?? 3}
                        onChange={(e) =>
                          updateBlock(
                            selectedBlock.id,
                            {
                              tocConfig: {
                                title: selectedBlock.tocConfig?.title ?? 'Sommaire',
                                maxLevel: (Number(e.target.value) as 1 | 2 | 3) || 3,
                                showPageNumbers: selectedBlock.tocConfig?.showPageNumbers ?? true,
                                leaderDots: selectedBlock.tocConfig?.leaderDots ?? true,
                                detailed: selectedBlock.tocConfig?.detailed ?? false,
                              },
                            },
                            'Niveau sommaire'
                          )
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                      >
                        <option value={1}>Niveau 1 uniquement</option>
                        <option value={2}>Niveaux 1 à 2</option>
                        <option value={3}>Niveaux 1 à 3</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-[11px]">
                      <input
                        type="checkbox"
                        checked={selectedBlock.tocConfig?.showPageNumbers ?? true}
                        onChange={(e) =>
                          updateBlock(
                            selectedBlock.id,
                            {
                              tocConfig: {
                                title: selectedBlock.tocConfig?.title ?? 'Sommaire',
                                maxLevel: selectedBlock.tocConfig?.maxLevel ?? 3,
                                showPageNumbers: e.target.checked,
                                leaderDots: selectedBlock.tocConfig?.leaderDots ?? true,
                                detailed: selectedBlock.tocConfig?.detailed ?? false,
                              },
                            },
                            'Numéros de page sommaire'
                          )
                        }
                      />
                      Afficher les numéros de page
                    </label>
                    <label className="flex items-center gap-2 text-[11px]">
                      <input
                        type="checkbox"
                        checked={selectedBlock.tocConfig?.leaderDots ?? true}
                        onChange={(e) =>
                          updateBlock(
                            selectedBlock.id,
                            {
                              tocConfig: {
                                title: selectedBlock.tocConfig?.title ?? 'Sommaire',
                                maxLevel: selectedBlock.tocConfig?.maxLevel ?? 3,
                                showPageNumbers: selectedBlock.tocConfig?.showPageNumbers ?? true,
                                leaderDots: e.target.checked,
                                detailed: selectedBlock.tocConfig?.detailed ?? false,
                              },
                            },
                            'Points de suite sommaire'
                          )
                        }
                      />
                      Afficher les points de suite
                    </label>
                  </div>
                )}

                {(selectedBlock.type === 'bibliography' ||
                  selectedBlock.type === 'glossary' ||
                  selectedBlock.type === 'index') && (
                  <button
                    type="button"
                    onClick={() => setActiveModal('notes-biblio')}
                    className="w-full py-2 rounded-lg bg-blue-600 text-white font-semibold"
                  >
                    Gérer références, glossaire &amp; index
                  </button>
                )}

                {selectedBlock.type === 'callout' && selectedBlock.callout && (
                  <div className="space-y-2 p-2.5 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                    <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Encadré</div>
                    <input
                      value={selectedBlock.callout.title}
                      onChange={(e) =>
                        updateBlock(
                          selectedBlock.id,
                          { callout: { ...selectedBlock.callout!, title: e.target.value } },
                          'Titre encadré'
                        )
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] font-semibold"
                    />
                    <select
                      value={selectedBlock.callout.variant}
                      onChange={(e) => {
                        const v = e.target.value as CalloutVariant;
                        const nextTitle =
                          (!showAllTools && bookProfile.calloutLabelOverrides[v]) || CALLOUT_PRESETS[v].label;
                        updateBlock(
                          selectedBlock.id,
                          {
                            callout: {
                              ...selectedBlock.callout!,
                              variant: v,
                              title: nextTitle,
                            },
                          },
                          'Type encadré'
                        );
                      }}
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                    >
                      {(() => {
                        const allowed = showAllTools
                          ? (Object.keys(CALLOUT_PRESETS) as CalloutVariant[])
                          : Array.from(
                              new Set<CalloutVariant>([
                                ...bookProfile.calloutVariants,
                                selectedBlock.callout.variant,
                              ])
                            );
                        return DIDACTIC_CATEGORIES.map((cat) => {
                          const catVariants = allowed.filter((k) => getVariantCategory(k) === cat.id);
                          if (catVariants.length === 0) return null;
                          return (
                            <optgroup key={cat.id} label={cat.label}>
                              {catVariants.map((k) => (
                                <option key={k} value={k}>
                                  {(!showAllTools && bookProfile.calloutLabelOverrides[k]) || CALLOUT_PRESETS[k].label}
                                </option>
                              ))}
                            </optgroup>
                          );
                        });
                      })()}
                    </select>
                    <div className="grid grid-cols-3 gap-1.5">
                      <select
                        aria-label="Modèle graphique du bloc"
                        value={selectedBlock.callout.stylePreset}
                        onChange={(e) =>
                          updateBlock(
                            selectedBlock.id,
                            {
                              callout: {
                                ...selectedBlock.callout!,
                                stylePreset: e.target.value as CalloutStylePreset,
                              },
                            },
                            'Style encadré'
                          )
                        }
                        className="px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[10.5px]"
                      >
                        {CALLOUT_STYLE_PRESETS.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.shortLabel}
                          </option>
                        ))}
                      </select>
                      <label className="flex items-center justify-between px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]">
                        <span className="text-[10px]">pt</span>
                        <input
                          type="number"
                          min={7}
                          max={24}
                          value={selectedBlock.callout.fontSizePt ?? 10}
                          onChange={(e) =>
                            updateBlock(
                              selectedBlock.id,
                              { callout: { ...selectedBlock.callout!, fontSizePt: Number(e.target.value) || 10 } },
                              'Taille encadré'
                            )
                          }
                          className="w-8 text-right bg-transparent outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]">
                        <span className="text-[10px]">Coul.</span>
                        <input
                          type="color"
                          value={
                            selectedBlock.callout.color ||
                            CALLOUT_PRESETS[selectedBlock.callout.variant]?.defaultColor ||
                            '#2563EB'
                          }
                          onChange={(e) =>
                            updateBlock(
                              selectedBlock.id,
                              { callout: { ...selectedBlock.callout!, color: e.target.value } },
                              'Couleur encadré'
                            )
                          }
                          className="w-5 h-4 border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                    </div>
                    <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] cursor-pointer text-[11px]">
                      <span>Contour autour du bloc</span>
                      <input
                        type="checkbox"
                        checked={selectedBlock.callout.borderless === false}
                        onChange={(e) =>
                          updateBlock(
                            selectedBlock.id,
                            { callout: { ...selectedBlock.callout!, borderless: !e.target.checked } },
                            e.target.checked ? 'Ajouter contour bloc' : 'Retirer contour bloc'
                          )
                        }
                      />
                    </label>
                    <EditorialInspectorTabs mode="block" block={selectedBlock} />
                  </div>
                )}

                {selectedBlock.type === 'image-inline' && selectedBlock.image && (
                  <div className="space-y-2 p-2.5 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                    <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Image dans le flux</div>
                    <label className="block">
                      <div className="flex justify-between text-[11px]">
                        <span>Largeur</span>
                        <span className="font-semibold">{selectedBlock.image.widthPct}%</span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        step={5}
                        value={selectedBlock.image.widthPct}
                        onChange={(e) =>
                          updateBlock(
                            selectedBlock.id,
                            { image: { ...selectedBlock.image!, widthPct: Number(e.target.value) } },
                            'Largeur image fluide'
                          )
                        }
                        className="w-full"
                      />
                    </label>
                    <select
                      value={selectedBlock.image.frame}
                      onChange={(e) =>
                        updateBlock(
                          selectedBlock.id,
                          { image: { ...selectedBlock.image!, frame: e.target.value as ImageFramePreset } },
                          'Cadre image fluide'
                        )
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                    >
                      {['none', 'rounded', 'circle', 'oval', 'polaroid', 'editorial', 'double', 'shadow'].map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder="Légende…"
                      value={selectedBlock.image.caption || ''}
                      onChange={(e) =>
                        updateBlock(
                          selectedBlock.id,
                          { image: { ...selectedBlock.image!, caption: e.target.value } },
                          'Légende image fluide'
                        )
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                    />
                    <input
                      placeholder="Texte alternatif…"
                      value={selectedBlock.image.alt}
                      onChange={(e) =>
                        updateBlock(
                          selectedBlock.id,
                          { image: { ...selectedBlock.image!, alt: e.target.value } },
                          'Texte alt image fluide'
                        )
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                    />
                  </div>
                )}

                {selectedBlock.type === 'equation' && selectedBlock.equation && (() => {
                  const eq = selectedBlock.equation!;
                  const curFrame = eq.frameStyle ?? doc.equationStyle?.frameStyle ?? 'none';
                  const curColor = eq.color ?? doc.equationStyle?.color ?? '#0F172A';
                  const curBg = eq.bgColor ?? doc.equationStyle?.bgColor ?? '';
                  const curBorder = eq.borderColor ?? doc.equationStyle?.borderColor ?? '#94A3B8';
                  const curSize = eq.fontSizePt ?? doc.equationStyle?.fontSizePt ?? 11;
                  const curAlign = eq.align ?? doc.equationStyle?.align ?? 'center';
                  return (
                    <div className="space-y-2 p-2.5 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                      <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Équation &amp; Mise en forme</div>
                      <button
                        type="button"
                        onClick={() => setActiveModal('equation')}
                        className="w-full py-2 rounded-lg bs-edit-primary font-semibold"
                      >
                        Éditer la formule (LaTeX)
                      </button>

                      <label className="block">
                        <span className="text-[10.5px] text-[var(--bs-muted)]">Cadre de l’équation</span>
                        <select
                          aria-label="Cadre de l’équation"
                          value={curFrame}
                          onChange={(e) =>
                            updateBlock(
                              selectedBlock.id,
                              { equation: { ...eq, frameStyle: e.target.value as EquationFrameStyle } },
                              'Cadre équation'
                            )
                          }
                          className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs"
                        >
                          <option value="none">Sans cadre (écriture normale)</option>
                          <option value="subtle">Cadre subtil</option>
                          <option value="bordered">Encadré fin</option>
                          <option value="tinted">Encadré teinté</option>
                          <option value="accent-left">Barre gauche</option>
                          <option value="double">Double filet</option>
                        </select>
                      </label>

                      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                        <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]">
                          <span>Formule</span>
                          <input
                            type="color"
                            aria-label="Couleur de la formule"
                            value={curColor}
                            onChange={(e) =>
                              updateBlock(selectedBlock.id, { equation: { ...eq, color: e.target.value } }, 'Couleur formule')
                            }
                            className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]">
                          <span>Taille (pt)</span>
                          <input
                            type="number"
                            min={8}
                            max={28}
                            value={curSize}
                            onChange={(e) =>
                              updateBlock(
                                selectedBlock.id,
                                { equation: { ...eq, fontSizePt: Math.max(8, Number(e.target.value) || 11) } },
                                'Taille formule'
                              )
                            }
                            className="w-10 text-right bg-transparent outline-none font-semibold"
                          />
                        </label>
                      </div>

                      <div className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[11px]">
                        <span>Fond / calque</span>
                        <div className="flex items-center gap-1.5">
                          {curBg && (
                            <button
                              type="button"
                              onClick={() =>
                                updateBlock(
                                  selectedBlock.id,
                                  { equation: { ...eq, bgColor: undefined } },
                                  'Retirer fond équation'
                                )
                              }
                              className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] text-[10px] font-semibold text-rose-600"
                            >
                              Retirer
                            </button>
                          )}
                          <input
                            type="color"
                            aria-label="Fond de l’équation"
                            value={curBg || '#EFF6FF'}
                            onChange={(e) =>
                              updateBlock(selectedBlock.id, { equation: { ...eq, bgColor: e.target.value } }, 'Fond équation')
                            }
                            className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                          />
                        </div>
                      </div>

                      {curFrame !== 'none' && (
                        <div className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[11px]">
                          <span>Couleur bordure</span>
                          <input
                            type="color"
                            aria-label="Couleur bordure équation"
                            value={curBorder}
                            onChange={(e) =>
                              updateBlock(selectedBlock.id, { equation: { ...eq, borderColor: e.target.value } }, 'Bordure équation')
                            }
                            className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-1">
                        {(['left', 'center', 'right'] as const).map((al) => (
                          <button
                            key={al}
                            type="button"
                            onClick={() => updateBlock(selectedBlock.id, { equation: { ...eq, align: al } }, 'Alignement équation')}
                            className={`py-1 rounded border text-[10.5px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                              curAlign === al
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-[var(--bs-border)] bg-[var(--bs-surface)]'
                            }`}
                          >
                            {al === 'left' ? <AlignLeft className="w-3 h-3" /> : al === 'right' ? <AlignRight className="w-3 h-3" /> : <AlignCenter className="w-3 h-3" />}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 gap-1 pt-1 border-t border-[var(--bs-border)]">
                        <button
                          type="button"
                          onClick={() => {
                            mutateDoc(
                              (prev) => ({
                                ...prev,
                                equationStyle: {
                                  ...(prev.equationStyle ?? {}),
                                  frameStyle: curFrame,
                                  color: curColor,
                                  bgColor: curBg || undefined,
                                  borderColor: curFrame === 'none' ? undefined : curBorder,
                                  fontSizePt: curSize,
                                  align: curAlign,
                                },
                                flow: prev.flow.map((b) =>
                                  b.type === 'equation' && b.equation
                                    ? {
                                        ...b,
                                        equation: {
                                          ...b.equation,
                                          frameStyle: curFrame,
                                          color: curColor,
                                          bgColor: curBg || undefined,
                                          borderColor: curFrame === 'none' ? undefined : curBorder,
                                          fontSizePt: curSize,
                                          align: curAlign,
                                        },
                                      }
                                    : b
                                ),
                                elements: prev.elements.map((el) =>
                                  el.type === 'equation' && el.equationData
                                    ? {
                                        ...el,
                                        fillColor: curBg || 'transparent',
                                        strokeColor: curFrame === 'none' ? 'transparent' : curBorder,
                                        strokeWidthPt: curFrame === 'none' ? 0 : 1,
                                        equationData: {
                                          ...el.equationData,
                                          frameStyle: curFrame,
                                          color: curColor,
                                          fontSizePt: curSize,
                                          align: curAlign,
                                        },
                                      }
                                    : el
                                ),
                              }),
                              'Appliquer à toutes les équations'
                            );
                            showToast('Réglages appliqués à toutes les équations en 1 clic');
                          }}
                          className="w-full py-1.5 px-2 rounded-[6px] bs-edit-btn text-[10.5px] font-semibold text-blue-600 dark:text-blue-400 hover:border-blue-500 transition-colors"
                        >
                          Appliquer à toutes les équations (1 clic)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            mutateDoc(
                              (prev) => ({
                                ...prev,
                                equationStyle: {
                                  ...(prev.equationStyle ?? {}),
                                  frameStyle: 'none',
                                  bgColor: undefined,
                                  borderColor: undefined,
                                },
                                flow: prev.flow.map((b) =>
                                  b.type === 'equation' && b.equation
                                    ? { ...b, equation: { ...b.equation, frameStyle: 'none', bgColor: undefined, borderColor: undefined } }
                                    : b
                                ),
                                elements: prev.elements.map((el) =>
                                  el.type === 'equation' && el.equationData
                                    ? {
                                        ...el,
                                        fillColor: 'transparent',
                                        strokeColor: 'transparent',
                                        strokeWidthPt: 0,
                                        equationData: { ...el.equationData, frameStyle: 'none' },
                                      }
                                    : el
                                ),
                              }),
                              'Retirer tous les cadres équations'
                            );
                            showToast('Toutes les équations en écriture normale sans cadre');
                          }}
                          className="w-full py-1 px-2 rounded-[6px] bs-edit-btn text-[10.5px] font-medium"
                        >
                          Retirer tous les cadres (normal)
                        </button>
                      </div>
                    </div>
                  );
                })()}
                </>
                </InspectorAccordion>
                )}

                {(showAll || effectiveSection === 'styles') && (
                <InspectorAccordion
                  id="block-style-typo"
                  title="Style & Typographie"
                  summary={doc.styles[selectedBlock.styleId]?.name}
                  defaultOpen={true}
                  forceOpen={!showAll}
                >
                <div className="space-y-2.5">
                <label className="block">
                  <span className="text-[11px] text-[var(--bs-muted)]">Style appliqué</span>
                  <select
                    value={selectedBlock.styleId}
                    onChange={(e) => {
                      const st = doc.styles[e.target.value];
                      if (st) applyStyleToBlock(selectedBlock.id, st);
                    }}
                    className="w-full mt-1 px-2 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  >
                    {Object.values(doc.styles).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </label>

                {!['page-break', 'column-break', 'section-break', 'toc', 'bibliography', 'glossary', 'index', 'equation'].includes(
                  selectedBlock.type
                ) && (
                  <div className="space-y-1.5 p-2 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                    <div className="font-bold text-[10.5px] uppercase text-[var(--bs-muted)]">Couleurs &amp; Calque de fond</div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]">
                        <span>Texte</span>
                        <input
                          type="color"
                          aria-label="Couleur texte du bloc"
                          value={fmt.color || doc.styles[selectedBlock.styleId]?.color || '#1E293B'}
                          onChange={(e) => updateRunFormattingForBlock(selectedBlock.id, { color: e.target.value })}
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                      <div className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]">
                        <span>Fond</span>
                        <div className="flex items-center gap-1">
                          {selectedBlock.paragraphBg && (
                            <button
                              type="button"
                              onClick={() => updateBlock(selectedBlock.id, { paragraphBg: undefined }, 'Retirer fond bloc')}
                              className="text-[10px] font-semibold text-rose-600"
                              title="Enlever le fond"
                            >
                              ✕
                            </button>
                          )}
                          <input
                            type="color"
                            aria-label="Fond du paragraphe"
                            value={selectedBlock.paragraphBg || '#F8FAFC'}
                            onChange={(e) => updateBlock(selectedBlock.id, { paragraphBg: e.target.value }, 'Fond bloc')}
                            className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const targetStyle = selectedBlock.styleId;
                          const targetType = selectedBlock.type;
                          const colorToApply = fmt.color;
                          const bgToApply = selectedBlock.paragraphBg;
                          mutateDoc(
                            (prev) => ({
                              ...prev,
                              flow: prev.flow.map((b) =>
                                b.type === targetType && b.styleId === targetStyle
                                  ? {
                                      ...b,
                                      paragraphBg: bgToApply,
                                      runs: colorToApply ? b.runs.map((r) => ({ ...r, color: colorToApply })) : b.runs,
                                    }
                                  : b
                              ),
                            }),
                            'Appliquer aux blocs identiques'
                          );
                          showToast('Couleurs appliquées aux blocs identiques');
                        }}
                        className="py-1 px-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 text-[10px] font-semibold text-blue-600"
                      >
                        Appliquer partout (1 clic)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          mutateDoc(
                            (prev) => ({
                              ...prev,
                              flow: prev.flow.map((b) => ({
                                ...b,
                                paragraphBg: undefined,
                                runs: b.runs.map((r) => ({ ...r, bgColor: undefined })),
                              })),
                            }),
                            'Enlever fonds de texte du livre'
                          );
                          showToast('Tous les fonds de paragraphes retirés');
                        }}
                        className="py-1 px-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-500 text-[10px] font-medium"
                      >
                        Enlever tous les fonds
                      </button>
                    </div>
                  </div>
                )}

                {showAll && !['page-break', 'column-break', 'section-break', 'toc', 'bibliography', 'glossary', 'index'].includes(
                  selectedBlock.type
                ) && (
                  <div className="space-y-1.5 p-2.5 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">
                        Typographie (Google Fonts)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowInlineFontBrowser((v) => !v)}
                        className="text-[10.5px] font-semibold text-blue-600 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                      >
                        {showInlineFontBrowser ? 'Réduire' : 'Parcourir & prévisualiser'}
                      </button>
                    </div>
                    <FontSelect
                      ariaLabel="Police du bloc sélectionné"
                      value={fmt.fontFamily}
                      onChange={(nextFont) => updateRunFormattingForBlock(selectedBlock.id, { fontFamily: nextFont })}
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs"
                    />
                    {showInlineFontBrowser && (
                      <GoogleFontBrowser
                        compact
                        value={fmt.fontFamily}
                        onSelect={(nextFont) => updateRunFormattingForBlock(selectedBlock.id, { fontFamily: nextFont })}
                      />
                    )}
                  </div>
                )}
                </div>
                </InspectorAccordion>
                )}

                {(showAll || effectiveSection === 'spacing') && (
                <InspectorAccordion
                  id="block-spacing"
                  title="Espacements & Retraits"
                  summary={`${selectedBlock.spaceBeforeMm ?? doc.styles[selectedBlock.styleId]?.spaceBeforeMm ?? 0} / ${selectedBlock.spaceAfterMm ?? doc.styles[selectedBlock.styleId]?.spaceAfterMm ?? 2.5} mm`}
                  defaultOpen={false}
                  forceOpen={!showAll}
                >
                <>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] text-[var(--bs-muted)]">Espace avant (mm)</span>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      step={0.5}
                      value={selectedBlock.spaceBeforeMm ?? doc.styles[selectedBlock.styleId]?.spaceBeforeMm ?? 0}
                      onChange={(e) => updateBlock(selectedBlock.id, { spaceBeforeMm: Number(e.target.value) }, 'Espace avant')}
                      className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-[var(--bs-muted)]">Espace après (mm)</span>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      step={0.5}
                      value={selectedBlock.spaceAfterMm ?? doc.styles[selectedBlock.styleId]?.spaceAfterMm ?? 2.5}
                      onChange={(e) => updateBlock(selectedBlock.id, { spaceAfterMm: Number(e.target.value) }, 'Espace après')}
                      className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] text-[var(--bs-muted)]">Retrait gauche (mm)</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={selectedBlock.leftIndentMm ?? 0}
                      onChange={(e) => updateBlock(selectedBlock.id, { leftIndentMm: Number(e.target.value) }, 'Retrait gauche')}
                      className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-[var(--bs-muted)]">Retrait droit (mm)</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={selectedBlock.rightIndentMm ?? 0}
                      onChange={(e) => updateBlock(selectedBlock.id, { rightIndentMm: Number(e.target.value) }, 'Retrait droit')}
                      className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-[11px] text-[var(--bs-muted)]">Retrait 1re ligne (mm)</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={selectedBlock.firstLineIndentMm ?? 0}
                    onChange={(e) => updateBlock(selectedBlock.id, { firstLineIndentMm: Number(e.target.value) }, 'Retrait 1re ligne')}
                    className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  />
                </label>

                <label className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedBlock.keepTogether)}
                    onChange={(e) => updateBlock(selectedBlock.id, { keepTogether: e.target.checked }, 'Paragraphe solidaire')}
                  />
                  Conserver les lignes ensemble
                </label>
                </>
                </InspectorAccordion>
                )}

                {(showAll || effectiveSection === 'content') && selectedBlock.type === 'table' && (
                  <button
                    onClick={() => setActiveModal('table-edit')}
                    className="w-full py-2 rounded-lg bg-blue-600 text-white font-semibold"
                  >
                    Éditer lignes, colonnes & tri
                  </button>
                )}
              </div>
            ) : (
              /* Propriétés de la page active */
              <div className="space-y-3">
                <div className="border-b border-[var(--bs-border)] pb-2">
                  <div className="text-[10px] uppercase font-bold text-blue-600">Page active</div>
                  <div className="font-bold text-sm">
                    Page {activePage?.pageNumber} ({activePage?.widthMm} × {activePage?.heightMm} mm · {activePage?.columns} col.)
                  </div>
                </div>

                {(showAll || effectiveSection === 'page-format') && (
                <InspectorAccordion
                  id="page-format"
                  title="Format & Orientation"
                  summary={PAGE_FORMATS[activeSection.format].shortLabel}
                  defaultOpen={true}
                  forceOpen={!showAll}
                >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold text-[var(--bs-muted)]">Format de page</span>
                    <button
                      type="button"
                      aria-label="Orientation de la page"
                      title={
                        activeSection.orientation === 'portrait'
                          ? 'Orientation Portrait — cliquer pour passer en Paysage'
                          : 'Orientation Paysage — cliquer pour passer en Portrait'
                      }
                      onClick={() =>
                        updateSectionFormat(
                          activeSection.id,
                          {
                            orientation: activeSection.orientation === 'portrait' ? 'landscape' : 'portrait',
                          },
                          `Orientation ${activeSection.orientation === 'portrait' ? 'paysage' : 'portrait'}`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 text-[10.5px] font-semibold transition"
                    >
                      <RotateCw className="w-3 h-3" />
                      {activeSection.orientation === 'portrait' ? 'Portrait' : 'Paysage'}
                    </button>
                  </div>
                  <select
                    aria-label="Format de la page active"
                    value={activeSection.format}
                      onChange={(e) => {
                        const nextFmt = e.target.value as PageFormatKey;
                        const patch = buildSectionFormatPatch(nextFmt, activeSection);
                        updateSectionFormat(
                          activeSection.id,
                          patch,
                          `Format ${PAGE_FORMATS[nextFmt].shortLabel}`
                        );
                      }}
                      className="w-full mt-0.5 px-2 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs"
                    >
                      {PAGE_FORMAT_GROUPS.map((grp) => (
                        <optgroup key={grp.label} label={grp.label}>
                          {grp.keys.map((k) => (
                            <option key={k} value={k}>
                              {PAGE_FORMATS[k].label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>

                  {activeSection.format === 'CUSTOM' && (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10px] text-[var(--bs-muted)]">Largeur (mm)</span>
                        <input
                          type="number"
                          aria-label="Largeur personnalisée page active"
                          min={50}
                          max={800}
                          value={activeSection.customWidthMm}
                          onChange={(e) => {
                            const raw = Number(e.target.value);
                            if (!Number.isFinite(raw)) return;
                            const clamped = Math.max(50, Math.min(800, raw));
                            updateSectionFormat(activeSection.id, { customWidthMm: clamped }, 'Largeur perso');
                          }}
                          className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-[var(--bs-muted)]">Hauteur (mm)</span>
                        <input
                          type="number"
                          aria-label="Hauteur personnalisée page active"
                          min={50}
                          max={800}
                          value={activeSection.customHeightMm}
                          onChange={(e) => {
                            const raw = Number(e.target.value);
                            if (!Number.isFinite(raw)) return;
                            const clamped = Math.max(50, Math.min(800, raw));
                            updateSectionFormat(activeSection.id, { customHeightMm: clamped }, 'Hauteur perso');
                          }}
                          className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                        />
                      </label>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateSectionFormat(
                          activeSection.id,
                          { orientation: 'portrait' },
                          'Orientation portrait'
                        )
                      }
                      className={`py-1 rounded-lg border text-[11px] font-semibold transition ${
                        activeSection.orientation === 'portrait'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-[var(--bs-surface-alt)] border-[var(--bs-border)] hover:border-blue-500'
                      }`}
                    >
                      Portrait
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSectionFormat(
                          activeSection.id,
                          { orientation: 'landscape' },
                          'Orientation paysage'
                        )
                      }
                      className={`py-1 rounded-lg border text-[11px] font-semibold transition ${
                        activeSection.orientation === 'landscape'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-[var(--bs-surface-alt)] border-[var(--bs-border)] hover:border-blue-500'
                      }`}
                    >
                      Paysage
                    </button>
                  </div>
                </div>
                </InspectorAccordion>
                )}

                {(showAll || effectiveSection === 'page-margins') && (
                <InspectorAccordion
                  id="page-margins"
                  title="Marges & Repères"
                  summary={`${activeSection.margins.top} mm`}
                  defaultOpen={true}
                  forceOpen={!showAll}
                >
                <>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['Haut', 'top'],
                      ['Bas', 'bottom'],
                      ['Intérieur', 'inner'],
                      ['Extérieur', 'outer'],
                    ] as const
                  ).map(([lbl, key]) => (
                    <label key={key} className="block">
                      <span className="text-[11px] text-[var(--bs-muted)]">Marge {lbl} (mm)</span>
                      <input
                        type="number"
                        min={2}
                        max={60}
                        value={activeSection.margins[key]}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          if (!Number.isFinite(raw)) return;
                          const clamped = Math.max(2, Math.min(60, raw));
                          mutateDoc(
                            (prev) => ({
                              ...prev,
                              sections: prev.sections.map((s) =>
                                s.id === activeSection.id
                                  ? { ...s, margins: { ...s.margins, [key]: clamped } }
                                  : s
                              ),
                            }),
                            `Marge ${lbl}`
                          );
                        }}
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                    </label>
                  ))}
                </div>

                <label className="flex items-center gap-2 pt-0.5">
                  <input
                    type="checkbox"
                    checked={preferences.showMargins}
                    onChange={(e) => updatePreferences({ showMargins: e.target.checked })}
                  />
                  Afficher les repères de marges
                </label>
                </>
                </InspectorAccordion>
                )}

                {(showAll || effectiveSection === 'page-background') && (
                <InspectorAccordion
                  id="page-background"
                  title="Arrière-plan & En-tête"
                  defaultOpen={false}
                  forceOpen={!showAll}
                >
                <>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span>Arrière-plan de cette page</span>
                  <div className="flex items-center gap-1.5">
                    {activePage?.meta?.customBackground && (
                      <button
                        type="button"
                        onClick={() =>
                          mutateDoc((prev) => {
                            const metas = [...prev.pageMetas];
                            if (metas[activePageIndex]) {
                              const nextMeta = { ...metas[activePageIndex] };
                              delete nextMeta.customBackground;
                              metas[activePageIndex] = nextMeta;
                            }
                            return { ...prev, pageMetas: metas };
                          }, 'Réinitialiser couleur de page')
                        }
                        className="px-1.5 py-0.5 rounded border border-[var(--bs-border)] text-[10px] hover:border-blue-500"
                      >
                        Défaut
                      </button>
                    )}
                    <input
                      type="color"
                      value={activePage?.meta?.customBackground || activeSection.backgroundColor || '#FFFFFF'}
                      onChange={(e) => {
                        const val = e.target.value;
                        mutateDoc((prev) => {
                          const metas = [...prev.pageMetas];
                          while (metas.length <= activePageIndex) {
                            metas.push({ id: `page-${metas.length + 1}`, sectionId: activeSection.id });
                          }
                          metas[activePageIndex] = { ...metas[activePageIndex], customBackground: val };
                          return { ...prev, pageMetas: metas };
                        }, 'Couleur de page');
                      }}
                      className="w-7 h-6 border-0 bg-transparent cursor-pointer"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(activePage?.meta?.hideHeader)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      mutateDoc((prev) => {
                        const metas = [...prev.pageMetas];
                        while (metas.length <= activePageIndex) {
                          metas.push({ id: `page-${metas.length + 1}`, sectionId: activeSection.id });
                        }
                        metas[activePageIndex] = { ...metas[activePageIndex], hideHeader: checked, hideFooter: checked };
                        return { ...prev, pageMetas: metas };
                      }, 'Masquer en-tête/pied');
                    }}
                  />
                  Masquer en-tête &amp; pied sur cette page
                </label>

                {/* Style global des équations & suppression rapide des calques */}
                <div className="pt-2 mt-1 border-t border-[var(--bs-border)] space-y-2">
                  <div className="font-bold text-[10.5px] uppercase text-[var(--bs-muted)]">
                    Équations du livre (1 clic ou au choix)
                  </div>
                  <select
                    aria-label="Style global des équations"
                    value={doc.equationStyle?.frameStyle ?? 'none'}
                    onChange={(e) => {
                      const nextFrame = e.target.value as EquationFrameStyle;
                      mutateDoc(
                        (prev) => ({
                          ...prev,
                          equationStyle: { ...(prev.equationStyle ?? {}), frameStyle: nextFrame },
                        }),
                        'Style équations du document'
                      );
                    }}
                    className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs"
                  >
                    <option value="none">Sans cadre (écriture normale)</option>
                    <option value="subtle">Cadre subtil</option>
                    <option value="bordered">Encadré fin</option>
                    <option value="tinted">Encadré teinté</option>
                    <option value="accent-left">Barre gauche</option>
                    <option value="double">Double filet</option>
                  </select>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                      <span>Formules</span>
                      <input
                        type="color"
                        aria-label="Couleur globale des formules"
                        value={doc.equationStyle?.color || '#0F172A'}
                        onChange={(e) => {
                          const c = e.target.value;
                          mutateDoc(
                            (prev) => ({
                              ...prev,
                              equationStyle: { ...(prev.equationStyle ?? {}), color: c },
                            }),
                            'Couleur globale équations'
                          );
                        }}
                        className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                      />
                    </label>
                    <div className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                      <span>Calque</span>
                      <div className="flex items-center gap-1">
                        {doc.equationStyle?.bgColor && (
                          <button
                            type="button"
                            onClick={() =>
                              mutateDoc(
                                (prev) => ({
                                  ...prev,
                                  equationStyle: { ...(prev.equationStyle ?? {}), bgColor: undefined },
                                }),
                                'Retirer fond global équations'
                              )
                            }
                            className="text-[9.5px] font-semibold text-rose-600"
                          >
                            ×
                          </button>
                        )}
                        <input
                          type="color"
                          aria-label="Fond global des équations"
                          value={doc.equationStyle?.bgColor || '#EFF6FF'}
                          onChange={(e) => {
                            const bg = e.target.value;
                            mutateDoc(
                              (prev) => ({
                                ...prev,
                                equationStyle: { ...(prev.equationStyle ?? {}), bgColor: bg },
                              }),
                              'Fond global équations'
                            );
                          }}
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                  {(doc.equationStyle?.frameStyle ?? 'none') !== 'none' && (
                    <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]">
                      <span>Couleur bordure globale</span>
                      <input
                        type="color"
                        aria-label="Couleur bordure globale des équations"
                        value={doc.equationStyle?.borderColor || '#94A3B8'}
                        onChange={(e) => {
                          const bc = e.target.value;
                          mutateDoc(
                            (prev) => ({
                              ...prev,
                              equationStyle: { ...(prev.equationStyle ?? {}), borderColor: bc },
                            }),
                            'Bordure globale équations'
                          );
                        }}
                        className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                      />
                    </label>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const gs = doc.equationStyle ?? { frameStyle: 'none' as const };
                        const fs = gs.frameStyle ?? 'none';
                        mutateDoc(
                          (prev) => ({
                            ...prev,
                            flow: prev.flow.map((b) =>
                              b.type === 'equation' && b.equation
                                ? {
                                    ...b,
                                    equation: {
                                      ...b.equation,
                                      frameStyle: fs,
                                      color: gs.color ?? b.equation.color,
                                      bgColor: gs.bgColor,
                                      borderColor: fs === 'none' ? undefined : gs.borderColor,
                                      fontSizePt: gs.fontSizePt ?? b.equation.fontSizePt,
                                      align: gs.align ?? b.equation.align,
                                    },
                                  }
                                : b
                            ),
                            elements: prev.elements.map((el) =>
                              el.type === 'equation' && el.equationData
                                ? {
                                    ...el,
                                    fillColor: gs.bgColor ?? 'transparent',
                                    strokeColor: fs === 'none' ? 'transparent' : gs.borderColor ?? '#CBD5E1',
                                    strokeWidthPt: fs === 'none' ? 0 : 1,
                                    equationData: {
                                      ...el.equationData,
                                      frameStyle: fs,
                                      color: gs.color ?? el.equationData.color,
                                      fontSizePt: gs.fontSizePt ?? el.equationData.fontSizePt,
                                      align: gs.align ?? el.equationData.align,
                                    },
                                  }
                                : el
                            ),
                          }),
                          'Appliquer à toutes les équations en 1 clic'
                        );
                        showToast('Toutes les équations mises à jour en 1 clic');
                      }}
                      className="px-2 py-1 rounded border border-[var(--bs-border)] bs-edit-btn text-[10.5px] font-semibold text-blue-600 dark:text-blue-400"
                    >
                      Tout appliquer (1 clic)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        mutateDoc(
                          (prev) => ({
                            ...prev,
                            equationStyle: { frameStyle: 'none', bgColor: undefined, borderColor: undefined },
                            flow: prev.flow.map((b) =>
                              b.type === 'equation' && b.equation
                                ? { ...b, equation: { ...b.equation, frameStyle: 'none', bgColor: undefined, borderColor: undefined } }
                                : b
                            ),
                            elements: prev.elements.map((el) =>
                              el.type === 'equation' && el.equationData
                                ? { ...el, fillColor: 'transparent', strokeColor: 'transparent', strokeWidthPt: 0, equationData: { ...el.equationData, frameStyle: 'none' } }
                                : el
                            ),
                          }),
                          'Équations sans cadre partout'
                        );
                        showToast('Tous les cadres et calques d’équations retirés');
                      }}
                      className="px-2 py-1 rounded border border-[var(--bs-border)] bs-edit-btn text-[10.5px] font-semibold"
                    >
                      Retirer cadres
                    </button>
                  </div>

                  {(pageLayers.length > 0 || Boolean(activeSection.pageDesign) || Boolean(activePage?.meta?.pageDesignOverride)) && (
                    <button
                      type="button"
                      onClick={() => {
                        const pageIdx = activePageIndex;
                        mutateDoc(
                          (prev) => ({
                            ...prev,
                            elements: prev.elements.filter((el) => el.pageIndex !== pageIdx),
                            sections: prev.sections.map((s) =>
                              s.id === activeSection.id ? { ...s, pageDesign: undefined } : s
                            ),
                            pageMetas: prev.pageMetas.map((m, idx) =>
                              idx === pageIdx ? { ...m, pageDesignOverride: undefined } : m
                            ),
                          }),
                          'Enlever calques et habillage de la page'
                        );
                        setSelectedElementIds([]);
                        showToast('Calques et habillage de cette page retirés');
                      }}
                      className="w-full py-1.5 px-2 rounded border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-[10.5px] font-semibold hover:bg-rose-100 transition-colors"
                    >
                      Enlever les calques de cette page
                    </button>
                  )}
                </div>
                </>
                </InspectorAccordion>
                )}

                {showAll && (
                <InspectorAccordion
                  id="page-typo"
                  title="Typographie (Google Fonts)"
                  summary={findFontOptionByFamily(doc.styles.body?.fontFamily)?.name ?? 'EB Garamond'}
                  defaultOpen={true}
                >
                <div className="space-y-2">
                  <div className="space-y-1 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--bs-muted)]">Corps :</span>
                      <span
                        style={{ fontFamily: doc.styles.body?.fontFamily }}
                        className="font-medium truncate text-[var(--bs-text)]"
                      >
                        {findFontOptionByFamily(doc.styles.body?.fontFamily)?.name ?? 'EB Garamond'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--bs-muted)]">Titres :</span>
                      <span
                        style={{
                          fontFamily:
                            doc.styles['heading-1']?.fontFamily ??
                            doc.styles.h1?.fontFamily ??
                            doc.styles.title?.fontFamily,
                        }}
                        className="font-medium truncate text-[var(--bs-text)]"
                      >
                        {findFontOptionByFamily(
                          doc.styles['heading-1']?.fontFamily ??
                            doc.styles.h1?.fontFamily ??
                            doc.styles.title?.fontFamily
                        )?.name ?? 'Libre Baskerville'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRightTab('typography')}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Type className="w-3.5 h-3.5" /> Parcourir &amp; prévisualiser les polices
                  </button>
                </div>
                </InspectorAccordion>
                )}
              </div>
            )}
          </>
        )}

        {/* 2. ONGLET TYPOGRAPHIE (GOOGLE FONTS INDEX.HTML) */}
        {rightTab === 'typography' && (
          <div className="space-y-3" aria-label="Sélecteur typographique Google Fonts">
            {(showAll || effectiveSection === 'typography') && (
              <>
                <div className="border-b border-[var(--bs-border)] pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">
                      Typographie · Google Fonts
                    </span>
                    <span className="text-[10px] font-medium text-blue-600">index.html</span>
                  </div>
                  <p className="text-[10.5px] text-[var(--bs-muted)] mt-0.5">
                    Survolez une police pour la prévisualiser en direct, puis cliquez pour l’appliquer.
                  </p>
                </div>

                {!showAll && selectedElement && (selectedElement.type === 'text' || selectedElement.type === 'callout' || selectedElement.type === 'shape') && (
                  <div className="p-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] space-y-2">
                    <div className="text-[10.5px] font-bold uppercase text-[var(--bs-muted)]">
                      Style du texte · {selectedElement.layerName}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]">
                        <span>Taille (pt)</span>
                        <input
                          type="number"
                          min={7}
                          max={72}
                          value={
                            selectedElement.type === 'callout'
                              ? selectedElement.calloutData?.fontSizePt ?? 10
                              : selectedElement.type === 'text'
                              ? selectedElement.textData?.runs[0]?.fontSizePt ?? 11
                              : selectedElement.shapeData?.labelRuns?.[0]?.fontSizePt ?? 11
                          }
                          onChange={(e) => {
                            const pt = Math.max(7, Number(e.target.value) || 11);
                            if (selectedElement.type === 'callout' && selectedElement.calloutData) {
                              updateCanvasElement(
                                selectedElement.id,
                                { calloutData: { ...selectedElement.calloutData, fontSizePt: pt } },
                                'Taille texte encadré'
                              );
                            } else {
                              const patch = applyRunPatchToElement(selectedElement, { fontSizePt: pt });
                              if (patch) updateCanvasElement(selectedElement.id, patch, 'Taille texte');
                            }
                          }}
                          className="w-11 text-right bg-transparent outline-none font-semibold"
                        />
                      </label>
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]">
                        <span>Couleur</span>
                        <input
                          type="color"
                          value={fmt.color || '#1E293B'}
                          onChange={(e) => {
                            const patch = applyRunPatchToElement(selectedElement, { color: e.target.value });
                            if (patch) updateCanvasElement(selectedElement.id, patch, 'Couleur texte');
                          }}
                          className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          ['bold', 'G', 'font-bold', 'Gras'],
                          ['italic', 'I', 'italic', 'Italique'],
                          ['underline', 'S', 'underline', 'Souligné'],
                          ['strike', 'B', 'line-through', 'Barré'],
                        ] as const
                      ).map(([prop, lbl, cls, title]) => {
                        const active = Boolean(fmt[prop]);
                        return (
                          <button
                            key={prop}
                            type="button"
                            title={title}
                            onClick={() => {
                              const patch = applyRunPatchToElement(selectedElement, { [prop]: !active });
                              if (patch) updateCanvasElement(selectedElement.id, patch, title);
                            }}
                            className={`py-1 rounded border text-[11px] ${cls} ${
                              active
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-[var(--bs-border)] bg-[var(--bs-surface)]'
                            }`}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-semibold text-[var(--bs-muted)]">Appliquer sur :</div>
                  <div className="grid grid-cols-3 gap-1">
                    {hasSelectionTextTarget && (
                      <button
                        type="button"
                        onClick={() => setTypoTargetMode('auto')}
                        className={`py-1 px-1.5 rounded-lg border text-[10.5px] font-semibold transition ${
                          effectiveTypoScope === 'selection'
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-400'
                        }`}
                      >
                        Sélection
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTypoTargetMode('body')}
                      className={`${hasSelectionTextTarget ? '' : 'col-span-2 '}py-1 px-1.5 rounded-lg border text-[10.5px] font-semibold transition ${
                        effectiveTypoScope === 'body'
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-400'
                      }`}
                    >
                      Corps du livre
                    </button>
                    <button
                      type="button"
                      onClick={() => setTypoTargetMode('headings')}
                      className={`py-1 px-1.5 rounded-lg border text-[10.5px] font-semibold transition ${
                        effectiveTypoScope === 'headings'
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-400'
                      }`}
                    >
                      Titres
                    </button>
                  </div>
                  <div className="flex items-center justify-between px-2 py-1 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/60 text-[10.5px]">
                    <span className="text-[var(--bs-muted)]">Police active :</span>
                    <span style={{ fontFamily: activeTypoFont }} className="font-semibold truncate max-w-[145px]">
                      {activeTypoFontName}
                    </span>
                  </div>
                </div>

                <GoogleFontBrowser value={activeTypoFont} onSelect={applyTypographyFont} />
              </>
            )}

            {/* Duos éditoriaux (Titre + Corps) */}
            {(showAll || effectiveSection === 'font-pairings') && (
            <div className={`${showAll ? 'pt-2 border-t border-[var(--bs-border)] ' : ''}space-y-1.5`}>
              <div className="text-[10.5px] font-bold uppercase text-[var(--bs-muted)]">
                Duos (Titre + Corps)
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {FONT_PAIRINGS.map((pair) => (
                  <button
                    key={pair.id}
                    type="button"
                    onClick={() => {
                      mutateDoc(
                        (prev) => applyFontPairingToDocument(prev, pair),
                        `Duo typo ${pair.name}`
                      );
                      showToast(`Duo « ${pair.name} » appliqué aux titres et au corps`);
                    }}
                    className="p-2 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-500 text-left transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        style={{ fontFamily: pair.headingCssFamily }}
                        className="text-xs font-bold text-[var(--bs-text)] truncate"
                      >
                        {pair.name}
                      </span>
                      <span className="text-[9.5px] text-[var(--bs-muted)] shrink-0">Appliquer</span>
                    </div>
                    <div
                      style={{ fontFamily: pair.bodyCssFamily }}
                      className="text-[10.5px] text-[var(--bs-muted)] truncate mt-0.5"
                    >
                      {pair.headingFontName} + {pair.bodyFontName} · {pair.vibe}
                    </div>
                  </button>
                ))}
              </div>
            </div>
            )}
          </div>
        )}

        {/* 3. ONGLET STYLES RÉUTILISABLES */}
        {rightTab === 'styles' && (
          <div className="space-y-3">
            {/* Palette globale du livre */}
            {(showAll || effectiveSection === 'palette' || (effectiveSection === 'styles' && Boolean(selectedBlock))) && (() => {
              const pal = doc.bookPalette ?? paletteFromTheme(doc.themeId);
              return (
                <div className="p-2.5 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold uppercase text-[var(--bs-muted)]">
                      Palette du livre
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        mutateDoc(
                          (prev) => updateBookPaletteAndPropagate(prev, paletteFromTheme(prev.themeId)),
                          'Réinitialiser palette'
                        )
                      }
                      className="text-[10px] text-blue-600 hover:text-blue-700 dark:hover:text-blue-400 transition-colors font-medium"
                    >
                      Thème
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-[10px] text-center">
                    {(
                      [
                        ['primary', 'Princ.'],
                        ['secondary', 'Second.'],
                        ['accent', 'Accent'],
                        ['softSurface', 'Fond'],
                      ] as const
                    ).map(([key, lbl]) => (
                      <label key={key} className="flex flex-col items-center gap-1 cursor-pointer">
                        <input
                          type="color"
                          aria-label={`Palette ${lbl}`}
                          value={pal[key]}
                          onChange={(e) => {
                            const next = { ...pal, [key]: e.target.value };
                            mutateDoc(
                              (prev) => updateBookPaletteAndPropagate(prev, next),
                              `Palette ${lbl}`
                            );
                          }}
                          className="w-8 h-6 bs-color-swatch"
                        />
                        <span className="text-[var(--bs-muted)]">{lbl}</span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })()}
            {(showAll || effectiveSection === 'styles') && (
            <>
            <div className="flex items-center justify-between">
              <span className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Styles du livre</span>
              <button
                onClick={() => {
                  const id = createId('style');
                  const custom: StyleDefinition = {
                    ...doc.styles.body,
                    id,
                    name: 'Style personnalisé',
                    role: 'custom',
                  };
                  mutateDoc((prev) => ({ ...prev, styles: { ...prev.styles, [id]: custom } }), 'Nouveau style');
                  setEditingStyleId(id);
                }}
                className="px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Créer
              </button>
            </div>

            <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
              {Object.values(doc.styles).map((st) => (
                <div
                  key={st.id}
                  onClick={() => setEditingStyleId(st.id)}
                  className={`px-2.5 py-1.5 rounded-lg border cursor-pointer flex items-center justify-between ${
                    editingStyleId === st.id
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30'
                      : 'border-[var(--bs-border)] hover:border-blue-400'
                  }`}
                >
                  <span style={{ fontFamily: st.fontFamily, color: st.color }} className="font-semibold truncate">
                    {st.name}
                  </span>
                  {selectedBlock && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        applyStyleToBlock(selectedBlock.id, st);
                      }}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-blue-600 text-white"
                    >
                      Appliquer
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Éditeur du style sélectionné (propagation globale) */}
            {editingStyle && (
              <div className="p-2.5 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] space-y-2">
                <div className="font-bold text-[11px] text-blue-600">Modifier « {editingStyle.name} » (mise à jour globale)</div>
                <input
                  value={editingStyle.name}
                  onChange={(e) =>
                    mutateDoc(
                      (prev) => updateStyleAndPropagate(prev, editingStyle.id, { name: e.target.value }),
                      'Renommer style'
                    )
                  }
                  className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                />
                <div className="space-y-1.5">
                  <label className="block">
                    <span className="text-[10px] text-[var(--bs-muted)]">Police (Google Fonts gratuits)</span>
                    <FontSelect
                      ariaLabel="Police du style"
                      value={editingStyle.fontFamily}
                      onChange={(nextFont) =>
                        mutateDoc(
                          (prev) => updateStyleAndPropagate(prev, editingStyle.id, { fontFamily: nextFont }),
                          'Police du style'
                        )
                      }
                      className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowStyleFontBrowser((v) => !v)}
                    className="w-full py-1 px-2 rounded border border-[var(--bs-border)] hover:border-blue-500 text-[10.5px] font-medium text-blue-600 bg-[var(--bs-surface)] flex items-center justify-center gap-1 transition"
                  >
                    <Type className="w-3 h-3" />
                    {showStyleFontBrowser
                      ? 'Masquer le sélecteur Google Fonts'
                      : 'Parcourir & prévisualiser Google Fonts'}
                  </button>
                  {showStyleFontBrowser && (
                    <GoogleFontBrowser
                      compact
                      value={editingStyle.fontFamily}
                      onSelect={(nextFont) =>
                        mutateDoc(
                          (prev) => updateStyleAndPropagate(prev, editingStyle.id, { fontFamily: nextFont }),
                          'Police du style'
                        )
                      }
                    />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-[var(--bs-muted)]">Taille (pt)</span>
                    <input
                      type="number"
                      min={7}
                      max={48}
                      value={editingStyle.fontSizePt}
                      onChange={(e) =>
                        mutateDoc(
                          (prev) => updateStyleAndPropagate(prev, editingStyle.id, { fontSizePt: Number(e.target.value) }),
                          'Taille du style'
                        )
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-[var(--bs-muted)]">Couleur</span>
                    <input
                      type="color"
                      value={editingStyle.color}
                      onChange={(e) =>
                        mutateDoc(
                          (prev) => updateStyleAndPropagate(prev, editingStyle.id, { color: e.target.value }),
                          'Couleur du style'
                        )
                      }
                      className="w-full h-7 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                    />
                  </label>
                </div>
                <div className="flex gap-2">
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={editingStyle.bold}
                      onChange={(e) =>
                        mutateDoc(
                          (prev) => updateStyleAndPropagate(prev, editingStyle.id, { bold: e.target.checked }),
                          'Gras du style'
                        )
                      }
                    />
                    Gras
                  </label>
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={editingStyle.italic}
                      onChange={(e) =>
                        mutateDoc(
                          (prev) => updateStyleAndPropagate(prev, editingStyle.id, { italic: e.target.checked }),
                          'Italique du style'
                        )
                      }
                    />
                    Italique
                  </label>
                </div>
              </div>
            )}
            </>
            )}
          </div>
        )}

        {/* 3. ONGLET CALQUES */}
        {rightTab === 'layers' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">
                Calques de la page {activePage?.pageNumber} ({pageLayers.length})
              </div>
            </div>

            {(pageLayers.length > 0 || doc.elements.length > 0 || Boolean(activeSection.pageDesign) || Boolean(activePage?.meta?.pageDesignOverride)) && (
              <div className="grid grid-cols-1 gap-1 pb-1 border-b border-[var(--bs-border)]">
                {pageLayers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const pageIdx = activePageIndex;
                      mutateDoc(
                        (prev) => ({
                          ...prev,
                          elements: prev.elements.filter((el) => el.pageIndex !== pageIdx),
                        }),
                        'Enlever les calques de la page'
                      );
                      setSelectedElementIds([]);
                      showToast('Tous les calques de cette page ont été retirés');
                    }}
                    className="w-full py-1.5 px-2 rounded border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-[10.5px] font-semibold hover:bg-rose-100 transition-colors"
                  >
                    Enlever les calques de cette page ({pageLayers.length})
                  </button>
                )}
                {doc.elements.length > pageLayers.length && (
                  <button
                    type="button"
                    onClick={() => {
                      mutateDoc((prev) => ({ ...prev, elements: [] }), 'Enlever tous les calques du livre');
                      setSelectedElementIds([]);
                      showToast('Tous les calques du livre ont été retirés');
                    }}
                    className="w-full py-1 px-2 rounded border border-[var(--bs-border)] bs-edit-btn text-[10.5px] font-medium"
                  >
                    Enlever tous les calques du livre ({doc.elements.length})
                  </button>
                )}
                {(Boolean(activeSection.pageDesign) || Boolean(activePage?.meta?.pageDesignOverride)) && (
                  <button
                    type="button"
                    onClick={() => {
                      const pageIdx = activePageIndex;
                      mutateDoc(
                        (prev) => ({
                          ...prev,
                          sections: prev.sections.map((s) =>
                            s.id === activeSection.id ? { ...s, pageDesign: undefined } : s
                          ),
                          pageMetas: prev.pageMetas.map((m, idx) =>
                            idx === pageIdx ? { ...m, pageDesignOverride: undefined } : m
                          ),
                        }),
                        'Retirer habillage décoratif'
                      );
                      showToast('Habillage décoratif de la page retiré');
                    }}
                    className="w-full py-1 px-2 rounded border border-[var(--bs-border)] bs-edit-btn text-[10.5px] font-medium"
                  >
                    Retirer l’habillage décoratif de page
                  </button>
                )}
              </div>
            )}

            {pageLayers.length === 0 ? (
              <p className="text-[var(--bs-muted)]">
                Aucun objet libre sur cette page. Ajoutez une forme, une image, un graphique ou une zone de texte libre.
              </p>
            ) : (
              pageLayers.map((el) => {
                const isSel = selectedElementIds.includes(el.id);
                return (
                  <div
                    key={el.id}
                    onClick={() => setSelectedElementIds([el.id])}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedElementIds([el.id]);
                      openGlobalContextMenu({
                        x: e.clientX,
                        y: e.clientY,
                        kind: 'element',
                        pageIndex: activePageIndex,
                        elementId: el.id,
                        openerEl: e.currentTarget,
                      });
                    }}
                    className={`p-2 rounded-lg border flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                      isSel
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30'
                        : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] hover:border-blue-400'
                    }`}
                  >
                    {renamingLayerId === el.id ? (
                      <input
                        autoFocus
                        value={el.layerName}
                        onBlur={() => setRenamingLayerId(null)}
                        onKeyDown={(e) => e.key === 'Enter' && setRenamingLayerId(null)}
                        onChange={(e) => updateCanvasElement(el.id, { layerName: e.target.value }, 'Renommer calque')}
                        className="flex-1 text-xs bg-white px-1 rounded border border-blue-500 outline-none text-slate-900"
                      />
                    ) : (
                      <span
                        onDoubleClick={() => setRenamingLayerId(el.id)}
                        className="truncate font-medium flex-1"
                        title="Double-cliquer pour renommer"
                      >
                        {el.layerName}
                      </span>
                    )}

                    <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => reorderElementZ(el.id, 'forward')}
                        title="Avancer"
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => reorderElementZ(el.id, 'backward')}
                        title="Reculer"
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => updateCanvasElement(el.id, { visible: !el.visible }, 'Visibilité calque')}
                        title={el.visible ? 'Masquer ce calque' : 'Afficher ce calque'}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        {el.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-slate-400" />}
                      </button>
                      <button
                        onClick={() => updateCanvasElement(el.id, { locked: !el.locked }, 'Verrouillage calque')}
                        title={el.locked ? 'Déverrouiller' : 'Verrouiller'}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        {el.locked ? <Lock className="w-3 h-3 text-amber-500" /> : <Unlock className="w-3 h-3" />}
                      </button>
                      <button
                        onClick={() => {
                          mutateDoc(
                            (prev) => ({ ...prev, elements: prev.elements.filter((item) => item.id !== el.id) }),
                            'Enlever ce calque'
                          );
                          setSelectedElementIds([]);
                        }}
                        title="Enlever ce calque"
                        aria-label={`Enlever ${el.layerName}`}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Pied compact de l'inspecteur : repères document & contrôles de zoom */}
      <div className="border-t bs-edit-bar px-3 py-2 space-y-1.5 text-[11px] text-[var(--bs-muted)] shrink-0">
        <div className="flex items-center justify-between gap-2 tabular-nums">
          <span className="font-semibold text-[var(--bs-text)] whitespace-nowrap">
            Page {activePageIndex + 1} / {layout.pages.length}
          </span>
          <span className="truncate">
            {layout.wordCount} mots · {layout.characterCount} car.
          </span>
        </div>

        <div
          role="group"
          aria-label="Contrôles de zoom de la feuille"
          className="flex items-center gap-1 bs-edit-inset rounded-[7px] px-1.5 py-1"
        >
          <button
            type="button"
            onClick={() => zoomOut()}
            disabled={preferences.zoom <= MIN_ZOOM + 0.001}
            aria-label="Dézoomer"
            title="Dézoomer (Ctrl+-)"
            className="p-1 rounded-lg hover:bg-white/80 dark:hover:bg-white/10 text-[var(--bs-text)] disabled:opacity-35 disabled:cursor-not-allowed transition shrink-0"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <input
            type="range"
            aria-label="Niveau de zoom"
            title={`Zoom : ${zoomPct}%`}
            min={Math.round(MIN_ZOOM * 100)}
            max={Math.round(MAX_ZOOM * 100)}
            step={5}
            value={zoomPct}
            onChange={(e) => setZoom(Number(e.target.value) / 100)}
            className="flex-1 min-w-0 accent-blue-600 cursor-pointer"
          />

          <button
            type="button"
            onClick={() => zoomIn()}
            disabled={preferences.zoom >= MAX_ZOOM - 0.001}
            aria-label="Zoomer"
            title="Zoomer (Ctrl++)"
            className="p-1 rounded-lg hover:bg-white/80 dark:hover:bg-white/10 text-[var(--bs-text)] disabled:opacity-35 disabled:cursor-not-allowed transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <select
            aria-label="Préréglages de zoom"
            title="Choisir un niveau de zoom"
            value={zoomPct}
            onChange={(e) => setZoom(Number(e.target.value) / 100)}
            className="px-1.5 py-0.5 rounded-lg bs-edit-btn text-[11px] font-semibold text-[var(--bs-text)] outline-none cursor-pointer shrink-0"
          >
            {presetValues.map((pct) => (
              <option key={pct} value={pct}>
                {pct}%
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => resetZoom()}
            aria-label="Réinitialiser le zoom à 100%"
            title="Taille réelle 100% (Ctrl+0)"
            className={`inline-flex items-center justify-center gap-1 py-1 px-2 rounded-lg text-[10.5px] font-medium transition ${
              zoomPct === 100
                ? 'bs-edit-primary'
                : 'bs-edit-btn text-[var(--bs-text)]'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            100%
          </button>

          <button
            type="button"
            onClick={handleFitWidth}
            aria-label="Ajuster la feuille à la largeur"
            title="Ajuster la feuille à la largeur de l'écran"
            className="inline-flex items-center justify-center gap-1 py-1 px-2 rounded-lg text-[10.5px] font-medium bs-edit-btn text-[var(--bs-text)] transition"
          >
            <Maximize2 className="w-3 h-3" />
            Ajuster
          </button>
        </div>
      </div>
    </aside>
  );
};
