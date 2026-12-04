import React, { useMemo, useState } from 'react';
import { Check, Layers, LayoutGrid, Plus, Search, X } from 'lucide-react';
import type { CalloutVariant } from '../../core/model/types';
import { CALLOUT_PRESETS, createId, type DidacticCategoryId } from '../../core/model/defaults';
import {
  CALLOUT_STYLE_PRESETS,
  DIDACTIC_CATEGORIES,
  getModelsForCalloutVariant,
  getVariantCategory,
  type DidacticBlockModel,
} from '../../core/editorial/didacticCatalog';
import { useBookStudio } from '../../state/useBookStudio';
import { CalloutCardRenderer } from '../components/ElementRenderers';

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

  const [scopeAllTypes, setScopeAllTypes] = useState<boolean>(
    showAllTools || bookProfile.calloutVariants.length === 0
  );

  const baseVariants = useMemo<CalloutVariant[]>(() => {
    const all = Object.keys(CALLOUT_PRESETS) as CalloutVariant[];
    if (scopeAllTypes) return all;
    const set = new Set<CalloutVariant>(bookProfile.calloutVariants);
    if (didacticModalVariant) set.add(didacticModalVariant);
    return all.filter((v) => set.has(v));
  }, [scopeAllTypes, bookProfile.calloutVariants, didacticModalVariant]);

  const initialVariant: CalloutVariant =
    didacticModalVariant && baseVariants.includes(didacticModalVariant)
      ? didacticModalVariant
      : baseVariants[0] ?? 'objectif';

  const [selectedVariant, setSelectedVariant] = useState<CalloutVariant>(initialVariant);
  const [selectedCategory, setSelectedCategory] = useState<DidacticCategoryId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customAccentColor, setCustomAccentColor] = useState<string>('');
  const [withBorder, setWithBorder] = useState<boolean>(false);

  const activePage = layout.pages[activePageIndex] ?? layout.pages[0];
  const activeSection = doc.sections.find((s) => s.id === activePage?.sectionId) ?? doc.sections[0];
  const selectedBlock = doc.flow.find((b) => b.id === selectedBlockId);
  const pageElemCount = activePage?.elements.length ?? 0;

  const getVariantLabel = (v: CalloutVariant) =>
    (!showAllTools && bookProfile.calloutLabelOverrides[v]) || CALLOUT_PRESETS[v].label;

  const filteredByCategory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DIDACTIC_CATEGORIES.filter((cat) => selectedCategory === 'all' || cat.id === selectedCategory)
      .map((cat) => {
        const items = baseVariants.filter((v) => {
          if (getVariantCategory(v) !== cat.id) return false;
          if (!q) return true;
          const lbl = getVariantLabel(v).toLowerCase();
          const badge = CALLOUT_PRESETS[v].badge.toLowerCase();
          return lbl.includes(q) || badge.includes(q) || v.includes(q);
        });
        return { category: cat, items };
      })
      .filter((g) => g.items.length > 0);
  }, [baseVariants, selectedCategory, searchQuery, showAllTools, bookProfile.calloutLabelOverrides]);

  const effectiveVariant: CalloutVariant = baseVariants.includes(selectedVariant)
    ? selectedVariant
    : baseVariants[0] ?? 'objectif';
  const variantPreset = CALLOUT_PRESETS[effectiveVariant] ?? CALLOUT_PRESETS.retenir;
  const variantLabel = getVariantLabel(effectiveVariant);
  const variantModels = useMemo(
    () => getModelsForCalloutVariant(effectiveVariant, variantLabel),
    [effectiveVariant, variantLabel]
  );

  const handleSelectVariant = (v: CalloutVariant) => {
    setSelectedVariant(v);
    setCustomTitle('');
    setCustomAccentColor('');
  };

  const insertModel = (model: DidacticBlockModel) => {
    const finalTitle = customTitle.trim() || model.defaultTitle;
    const finalColor = customAccentColor || model.accentColor || variantPreset.defaultColor;

    if (didacticModalInline) {
      insertBlockAfter(
        selectedBlock?.id ?? null,
        {
          id: createId('blk'),
          sectionId: activeSection.id,
          chapterId: selectedBlock?.chapterId,
          type: 'callout',
          styleId: 'callout',
          runs: [{ text: model.starterText }],
          callout: {
            variant: effectiveVariant,
            title: finalTitle,
            stylePreset: model.stylePreset,
            color: finalColor,
            fontSizePt: 10,
            borderless: !withBorder,
          },
        },
        `${variantLabel} — ${model.name}`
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
        heightMm: 38,
        rotationDeg: 0,
        zIndex: doc.elements.length + 1,
        opacity: 1,
        locked: false,
        visible: true,
        wrapMode: 'top-bottom',
        anchorType: 'page',
        strokeColor: withBorder ? finalColor : 'transparent',
        strokeWidthPt: withBorder ? 1.5 : 0,
        calloutData: {
          variant: effectiveVariant,
          title: finalTitle,
          runs: [{ text: model.starterText }],
          stylePreset: model.stylePreset,
          color: finalColor,
          fontSizePt: 10,
        },
      },
      `${variantLabel} — ${model.name}`
    );
    showToast(`Bloc « ${finalTitle} » (${model.name}) ajouté sur la page`);
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bs-win-backdrop flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Galerie des blocs didactiques et modèles"
    >
      <div className="bs-win-card rounded-2xl w-full max-w-5xl h-[86vh] max-h-[760px] flex flex-col overflow-hidden">
        {/* En-tête */}
        <div className="px-5 py-3.5 border-b border-[var(--bs-border)] bs-win-header flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--bs-text)] flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{bookProfile.calloutSectionTitle || 'Blocs didactiques'} — Galerie organisée</span>
            </h2>
            <p className="text-[11px] text-[var(--bs-muted)] mt-0.5">
              {baseVariants.length} types classés par famille · {variantModels.length} modèles visuels pour chaque bloc
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--bs-surface-alt)] border border-[var(--bs-border)] text-[11px]">
              <button
                type="button"
                onClick={() => setDidacticModalInline(false)}
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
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
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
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

        {/* Corps à 2 colonnes */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[265px_1fr] overflow-hidden">
          {/* Colonne gauche : Familles & Blocs */}
          <div className="border-b md:border-b-0 md:border-r border-[var(--bs-border)] flex flex-col min-h-0 bg-[var(--bs-surface-alt)]/35">
            <div className="p-3 space-y-2 border-b border-[var(--bs-border)] shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--bs-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher (théorème, QCM, exercice…)"
                  aria-label="Rechercher un bloc didactique"
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bs-win-inset text-xs outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Filtrer par famille de blocs"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value as DidacticCategoryId | 'all')}
                  className="flex-1 min-w-0 text-[11px] px-2 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[var(--bs-text)] outline-none"
                >
                  <option value="all">Toutes les familles ({baseVariants.length})</option>
                  {DIDACTIC_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
                {bookProfile.calloutVariants.length < Object.keys(CALLOUT_PRESETS).length && (
                  <button
                    type="button"
                    onClick={() => setScopeAllTypes(!scopeAllTypes)}
                    className={`px-2 py-1.5 rounded-lg text-[10.5px] font-semibold border whitespace-nowrap transition ${
                      scopeAllTypes
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-[var(--bs-surface)] border-[var(--bs-border)] text-[var(--bs-text)] hover:border-blue-500'
                    }`}
                    title="Afficher tous les 34 blocs disponibles"
                  >
                    Tous (34)
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-3">
              {filteredByCategory.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--bs-muted)]">
                  Aucun bloc ne correspond à « {searchQuery} ».
                </div>
              ) : (
                filteredByCategory.map(({ category, items }) => (
                  <div key={category.id} className="space-y-1">
                    <div className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--bs-muted)] flex items-center justify-between">
                      <span>{category.label}</span>
                      <span className="tabular-nums opacity-75">{items.length}</span>
                    </div>
                    <div className="space-y-1">
                      {items.map((v) => {
                        const isActive = v === effectiveVariant;
                        const preset = CALLOUT_PRESETS[v];
                        const label = getVariantLabel(v);
                        return (
                          <button
                            key={v}
                            type="button"
                            onClick={() => handleSelectVariant(v)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between gap-2 transition ${
                              isActive
                                ? 'bg-blue-600 text-white shadow-2xs font-semibold'
                                : 'hover:bg-[var(--bs-surface)] text-[var(--bs-text)] border border-transparent hover:border-[var(--bs-border)]'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: isActive ? '#FFFFFF' : preset.defaultColor }}
                              />
                              <span className="truncate">{label}</span>
                            </span>
                            <span
                              className={`text-[10px] tabular-nums shrink-0 ${
                                isActive ? 'text-blue-100' : 'text-[var(--bs-muted)]'
                              }`}
                            >
                              {variantModels.length} mod.
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Colonne droite : 10 modèles du bloc sélectionné */}
          <div className="flex flex-col min-h-0 overflow-hidden bg-[var(--bs-surface)]">
            <div className="px-5 py-3.5 border-b border-[var(--bs-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: customAccentColor || variantPreset.defaultColor }}
                  />
                  <h3 className="text-base font-bold text-[var(--bs-text)] truncate">{variantLabel}</h3>
                  <span className="text-xs text-[var(--bs-muted)]">
                    · {DIDACTIC_CATEGORIES.find((c) => c.id === variantPreset.category)?.shortLabel}
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--bs-muted)] mt-0.5">
                  Choisissez l’un des {variantModels.length} modèles ci-dessous pour l’insérer sur la page active.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={`Titre perso (défaut : ${variantLabel})`}
                  aria-label="Titre personnalisé du bloc"
                  className="w-48 px-2.5 py-1.5 rounded-xl bs-win-inset text-xs outline-none"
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
                    value={customAccentColor || variantPreset.defaultColor}
                    onChange={(e) => setCustomAccentColor(e.target.value)}
                    className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                  />
                </label>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {variantModels.map((model, idx) => {
                  const styleMeta = CALLOUT_STYLE_PRESETS.find((s) => s.id === model.stylePreset);
                  const previewTitle = customTitle.trim() || model.defaultTitle;
                  const previewColor = customAccentColor || model.accentColor || variantPreset.defaultColor;
                  return (
                    <div
                      key={model.id}
                      className="group rounded-2xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/35 hover:border-blue-500 hover:bg-[var(--bs-surface)] p-3 flex flex-col gap-2.5 transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--bs-text)] truncate">
                            {idx + 1}. {model.name}
                          </div>
                          <div className="text-[10.5px] text-[var(--bs-muted)] truncate">
                            {styleMeta?.label ?? model.stylePreset}
                          </div>
                        </div>
                      </div>

                      {/* Aperçu en direct du modèle */}
                      <div className="h-32 rounded-xl overflow-hidden bg-white p-1.5 pointer-events-none">
                        <CalloutCardRenderer
                          variant={effectiveVariant}
                          title={previewTitle}
                          runs={[{ text: model.starterText }]}
                          stylePreset={model.stylePreset}
                          color={previewColor}
                          borderless={!withBorder}
                          strokeColor={withBorder ? previewColor : 'transparent'}
                          strokeWidthPt={withBorder ? 1.5 : 0}
                          fontSizePt={8.5}
                          lineHeight={1.35}
                        />
                      </div>

                      <p className="text-[11px] text-[var(--bs-muted)] leading-snug line-clamp-2 flex-1">
                        {model.description}
                      </p>

                      <button
                        type="button"
                        onClick={() => insertModel(model)}
                        className="w-full py-1.5 px-3 rounded-xl text-xs font-semibold bs-edit-primary flex items-center justify-center gap-1.5 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Insérer ce modèle</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-5 py-2.5 border-t border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/30 flex items-center justify-between text-[11px] text-[var(--bs-muted)] shrink-0">
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                <span>
                  Insertion :{' '}
                  <strong className="text-[var(--bs-text)]">
                    {didacticModalInline ? 'Dans le flux du texte' : 'Objet libre déplaçable sur la page'}
                  </strong>
                </span>
              </span>
              <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                <Check className="w-3.5 h-3.5" /> Personnalisable ensuite dans l’inspecteur à droite
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
