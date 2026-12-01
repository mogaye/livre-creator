import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Move,
  Paintbrush,
  Plus,
  Sliders,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {
  CalloutVariant,
  ImageFramePreset,
  StyleDefinition,
  WrapMode,
} from '../../core/model/types';
import { CALLOUT_PRESETS, createId } from '../../core/model/defaults';
import { updateStyleAndPropagate } from '../../core/editorial/editorialTools';
import { useBookStudio } from '../../state/useBookStudio';

export const RightInspector: React.FC<{ widthPx?: number; onCollapse?: () => void }> = ({
  widthPx = 264,
  onCollapse,
}) => {
  const {
    doc,
    layout,
    activePageIndex,
    selectedBlockId,
    selectedElementIds,
    setSelectedElementIds,
    rightTab,
    setRightTab,
    mutateDoc,
    updateBlock,
    deleteBlock,
    moveFlowBlock,
    detachFlowBlockToCanvas,
    updateCanvasElement,
    deleteSelectedElements,
    duplicateSelectedElements,
    alignSelectedElements,
    reorderElementZ,
    applyStyleToBlock,
    saveToPersonalLibrary,
    setActiveModal,
  } = useBookStudio();

  const [editingStyleId, setEditingStyleId] = useState<string>('body');
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);

  const activePage = layout.pages[activePageIndex] ?? layout.pages[0];
  const activeSection = doc.sections.find((s) => s.id === activePage?.sectionId) ?? doc.sections[0];
  const selectedElement = doc.elements.find((e) => e.id === selectedElementIds[0]);
  const selectedBlock = doc.flow.find((b) => b.id === selectedBlockId);
  const pageLayers = (activePage?.elements ?? []).slice().sort((a, b) => b.zIndex - a.zIndex);

  const editingStyle = doc.styles[editingStyleId] ?? doc.styles.body;

  return (
    <aside
      style={{ width: `${widthPx}px` }}
      className="no-print border-l border-[var(--bs-border)] bg-[var(--bs-surface)] flex flex-col shrink-0 select-none overflow-hidden"
    >
      {/* En-tête compact + bouton Replier */}
      <div className="h-9 px-3 border-b border-[var(--bs-border)] flex items-center justify-between bg-[var(--bs-surface-alt)]/55 shrink-0">
        {onCollapse && (
          <button
            onClick={onCollapse}
            title="Replier le panneau droit"
            className="p-1 rounded-md text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:bg-[var(--bs-surface)] transition shrink-0"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
        <span className="text-[11px] font-semibold text-[var(--bs-text)]">Inspecteur</span>
      </div>

      {/* Onglets inspecteur pleine largeur sans troncature */}
      <div className="grid grid-cols-3 gap-1 p-1.5 border-b border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/30 shrink-0">
        {(
          [
            { id: 'properties', label: 'Propriétés', icon: Sliders },
            { id: 'styles', label: 'Styles', icon: Paintbrush },
            { id: 'layers', label: 'Calques', icon: Layers },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = rightTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setRightTab(tab.id)}
              className={`py-1.5 px-1 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 transition ${
                active
                  ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                  : 'text-[var(--bs-muted)] hover:bg-[var(--bs-surface-alt)] hover:text-[var(--bs-text)]'
              }`}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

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
                          onChange={(e) =>
                            updateCanvasElement(selectedElement.id, { [key]: Number(e.target.value) }, `Modifier ${lbl}`)
                          }
                          className="w-14 text-right bg-transparent outline-none font-semibold"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                      <span className="text-[var(--bs-muted)]">Rotation°</span>
                      <input
                        type="number"
                        value={selectedElement.rotationDeg}
                        onChange={(e) =>
                          updateCanvasElement(selectedElement.id, { rotationDeg: Number(e.target.value) }, 'Rotation')
                        }
                        className="w-12 text-right bg-transparent outline-none font-semibold"
                      />
                    </label>
                    <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                      <span className="text-[var(--bs-muted)]">Opacité</span>
                      <input
                        type="number"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={selectedElement.opacity}
                        onChange={(e) =>
                          updateCanvasElement(selectedElement.id, { opacity: Number(e.target.value) }, 'Opacité')
                        }
                        className="w-12 text-right bg-transparent outline-none font-semibold"
                      />
                    </label>
                  </div>
                </div>

                {/* Alignement & Ordre */}
                <div>
                  <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)] mb-1.5">Alignement sur la page</div>
                  <div className="grid grid-cols-3 gap-1">
                    <button onClick={() => alignSelectedElements('left')} className="p-1.5 rounded border border-[var(--bs-border)] hover:border-blue-500 flex justify-center">
                      <AlignLeft className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => alignSelectedElements('center')} className="p-1.5 rounded border border-[var(--bs-border)] hover:border-blue-500 flex justify-center">
                      <AlignCenter className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => alignSelectedElements('right')} className="p-1.5 rounded border border-[var(--bs-border)] hover:border-blue-500 flex justify-center">
                      <AlignRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Apparence : couleurs, bordure, ombre */}
                <div className="space-y-2 border-t border-[var(--bs-border)] pt-2">
                  <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Apparence & Effets</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                      <span>Fond</span>
                      <input
                        type="color"
                        value={selectedElement.fillColor || '#FFFFFF'}
                        onChange={(e) => updateCanvasElement(selectedElement.id, { fillColor: e.target.value }, 'Couleur fond')}
                        className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                      <span>Bordure</span>
                      <input
                        type="color"
                        value={selectedElement.strokeColor || '#CBD5E1'}
                        onChange={(e) => updateCanvasElement(selectedElement.id, { strokeColor: e.target.value }, 'Couleur bordure')}
                        className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                      <span>Épaisseur</span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={0.5}
                        value={selectedElement.strokeWidthPt ?? 1}
                        onChange={(e) =>
                          updateCanvasElement(selectedElement.id, { strokeWidthPt: Number(e.target.value) }, 'Épaisseur bordure')
                        }
                        className="w-10 text-right bg-transparent outline-none"
                      />
                    </label>
                    <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)]">
                      <span>Rayon</span>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={selectedElement.borderRadiusMm ?? 0}
                        onChange={(e) =>
                          updateCanvasElement(selectedElement.id, { borderRadiusMm: Number(e.target.value) }, 'Rayon coins')
                        }
                        className="w-10 text-right bg-transparent outline-none"
                      />
                    </label>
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
                              ? { blur: 12, offsetX: 0, offsetY: 4, color: 'rgba(15,23,42,0.18)' }
                              : undefined,
                          },
                          'Ombre portée'
                        )
                      }
                    />
                    Ombre portée éditoriale
                  </label>
                </div>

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
                        updateCanvasElement(
                          selectedElement.id,
                          {
                            calloutData: {
                              ...selectedElement.calloutData!,
                              variant: v,
                              title: CALLOUT_PRESETS[v].label,
                            },
                          },
                          'Type encadré'
                        );
                      }}
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    >
                      {Object.entries(CALLOUT_PRESETS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedElement.calloutData.stylePreset}
                      onChange={(e) =>
                        updateCanvasElement(
                          selectedElement.id,
                          {
                            calloutData: {
                              ...selectedElement.calloutData!,
                              stylePreset: e.target.value as 'classic' | 'accent-left' | 'filled' | 'badge',
                            },
                          },
                          'Variante graphique'
                        )
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    >
                      <option value="classic">Classique filet haut</option>
                      <option value="accent-left">Bordure gauche épaisse</option>
                      <option value="filled">Fond teinté encadré</option>
                      <option value="badge">Carte avec badge</option>
                    </select>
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
              </div>
            ) : selectedBlock ? (
              <div className="space-y-3">
                <div className="border-b border-[var(--bs-border)] pb-2 flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] uppercase font-bold text-blue-600">Bloc fluide ({selectedBlock.type})</div>
                    <div className="font-bold text-sm">Propriétés &amp; Position</div>
                  </div>
                  <div className="flex items-center gap-0.5">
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
                  className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center justify-center gap-1.5 shadow-xs transition"
                >
                  <Move className="w-3.5 h-3.5" /> Déplacer &amp; redimensionner librement
                </button>

                {selectedBlock.type === 'callout' && selectedBlock.callout && (
                  <div className="space-y-2 p-2.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/50">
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
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={selectedBlock.callout.stylePreset}
                        onChange={(e) =>
                          updateBlock(
                            selectedBlock.id,
                            {
                              callout: {
                                ...selectedBlock.callout!,
                                stylePreset: e.target.value as 'classic' | 'accent-left' | 'filled' | 'badge',
                              },
                            },
                            'Style encadré'
                          )
                        }
                        className="px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]"
                      >
                        <option value="classic">Classique</option>
                        <option value="accent-left">Bordure gauche</option>
                        <option value="filled">Fond teinté</option>
                        <option value="badge">Badge</option>
                      </select>
                      <label className="flex items-center justify-between px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)]">
                        <span>Taille</span>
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
                          className="w-10 text-right bg-transparent outline-none"
                        />
                      </label>
                    </div>
                  </div>
                )}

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

                {selectedBlock.type === 'table' && (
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
                    Page {activePage?.pageNumber} ({activePage?.widthMm} × {activePage?.heightMm} mm)
                  </div>
                </div>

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
                        min={5}
                        max={60}
                        value={activeSection.margins[key]}
                        onChange={(e) =>
                          mutateDoc(
                            (prev) => ({
                              ...prev,
                              sections: prev.sections.map((s) =>
                                s.id === activeSection.id
                                  ? { ...s, margins: { ...s.margins, [key]: Number(e.target.value) } }
                                  : s
                              ),
                            }),
                            `Marge ${lbl}`
                          )
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                    </label>
                  ))}
                </div>

                <label className="flex items-center justify-between pt-1">
                  <span>Arrière-plan de cette page</span>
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
                </label>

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
              </div>
            )}
          </>
        )}

        {/* 2. ONGLET STYLES RÉUTILISABLES */}
        {rightTab === 'styles' && (
          <div className="space-y-3">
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
              <div className="p-2.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] space-y-2">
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
          </div>
        )}

        {/* 3. ONGLET CALQUES */}
        {rightTab === 'layers' && (
          <div className="space-y-2">
            <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">
              Calques de la page {activePage?.pageNumber} ({pageLayers.length})
            </div>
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
                    className={`p-2 rounded-lg border flex items-center justify-between gap-1 cursor-pointer ${
                      isSel
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30'
                        : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)]'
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
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => reorderElementZ(el.id, 'backward')}
                        title="Reculer"
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => updateCanvasElement(el.id, { visible: !el.visible }, 'Visibilité calque')}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        {el.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 text-slate-400" />}
                      </button>
                      <button
                        onClick={() => updateCanvasElement(el.id, { locked: !el.locked }, 'Verrouillage calque')}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        {el.locked ? <Lock className="w-3 h-3 text-amber-500" /> : <Unlock className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
