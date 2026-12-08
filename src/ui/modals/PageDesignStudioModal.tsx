import React, { useMemo, useState } from 'react';
import { Check, Plus, Save, Search, Trash2, X } from 'lucide-react';
import type {
  PageDesignCategory,
  PageDesignConfig,
  PageDesignCornerStyle,
  PageDesignFooterNumberStyle,
  PageDesignHeaderBadgeStyle,
  PageDesignMotifKind,
  PageDesignRuleStyle,
  PageDesignSideAccent,
} from '../../core/model/types';
import { createId } from '../../core/model/defaults';
import {
  CORNER_STYLE_OPTIONS,
  FOOTER_NUMBER_OPTIONS,
  HEADER_BADGE_OPTIONS,
  MOTIF_OPTIONS,
  PAGE_DESIGN_CATEGORIES,
  PAGE_DESIGN_PRESETS,
  RULE_STYLE_OPTIONS,
  SIDE_ACCENT_OPTIONS,
  buildPageDesignConfigFromPreset,
  deleteCustomPageDesign,
  getAllPageDesignPresets,
  resolveEffectivePageDesign,
  saveCustomPageDesign,
  type PageDesignPreset,
} from '../../core/editorial/pageDesigns';
import { resolveHeaderFooterText } from '../../core/editorial/editorialTools';
import { useBookStudio } from '../../state/useBookStudio';
import { PageDesignOverlay, PageDesignThumbnail } from '../components/PageDesignOverlay';
import { FontSelect } from '../components/FontSelect';

export const PageDesignStudioModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { doc, layout, activePageIndex, mutateDoc, showToast } = useBookStudio();
  const activePage = layout.pages[activePageIndex] ?? layout.pages[0];
  const activeSection = doc.sections.find((s) => s.id === activePage?.sectionId) ?? doc.sections[0];
  const activeDesign = resolveEffectivePageDesign(activeSection, activePage?.meta);

  const [allPresets, setAllPresets] = useState<PageDesignPreset[]>(() => getAllPageDesignPresets());
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'custom' | PageDesignCategory>('all');
  const [previewEven, setPreviewEven] = useState(false);

  const [draft, setDraft] = useState<PageDesignConfig>(() =>
    activeDesign
      ? structuredClone(activeDesign)
      : buildPageDesignConfigFromPreset(PAGE_DESIGN_PRESETS[3])
  );

  const filteredPresets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPresets.filter((p) => {
      if (categoryFilter === 'custom' && !p.isCustom) return false;
      if (categoryFilter !== 'all' && categoryFilter !== 'custom' && p.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [allPresets, categoryFilter, search]);

  const activeChapter = doc.chapters.find((c) => c.title === activePage?.activeChapterTitle);
  const previewHeaderResolved = resolveHeaderFooterText(draft.headerText || '{chapterTitle}', {
    page: previewEven ? '2' : '1',
    totalPages: Math.max(2, layout.pages.length),
    bookTitle: doc.title || 'Mon Livre',
    chapterTitle: activePage?.activeChapterTitle || doc.chapters[0]?.title || 'Introduction',
    author: doc.author || 'Auteur',
    chapterNumber: activeChapter?.number ?? '1',
  });

  const handleLoadPreset = (preset: PageDesignPreset) => {
    setDraft(buildPageDesignConfigFromPreset(preset));
  };

  const handleNewCustomBlank = () => {
    setDraft({
      enabled: true,
      presetId: createId('pdesign'),
      name: `Mon modèle ${allPresets.filter((p) => p.isCustom).length + 1}`,
      category: 'moderne',
      cornerStyle: 'quarter-circle',
      topRuleStyle: 'dual-tone',
      bottomRuleStyle: 'dual-tone',
      sideAccent: 'none',
      headerBadgeStyle: 'pill-solid',
      footerNumberStyle: 'circle-solid',
      motif: 'none',
      primaryColor: '#0A6E44',
      secondaryColor: '#F59E0B',
      accentColor: '#10B981',
      textColor: '#FFFFFF',
      headerText: 'CHAPITRE {chapter} · {chapterTitle}',
      headerFontFamily: 'Plus Jakarta Sans',
      headerFontSizePt: 8.5,
      headerAlign: 'center',
      showPageNumber: true,
      evenOddMirror: true,
      isCustom: true,
    });
  };

  const handleSaveCustomPreset = () => {
    const cleanName = draft.name.trim() || 'Modèle personnalisé';
    const customId = draft.isCustom && draft.presetId ? draft.presetId : createId('pdesign');
    const savedPreset: PageDesignPreset = {
      id: customId,
      name: cleanName,
      description: 'Modèle personnalisé créé dans BookStudio.',
      category: draft.category,
      cornerStyle: draft.cornerStyle,
      topRuleStyle: draft.topRuleStyle,
      bottomRuleStyle: draft.bottomRuleStyle,
      sideAccent: draft.sideAccent,
      headerBadgeStyle: draft.headerBadgeStyle,
      footerNumberStyle: draft.footerNumberStyle,
      motif: draft.motif,
      primaryColor: draft.primaryColor,
      secondaryColor: draft.secondaryColor,
      accentColor: draft.accentColor,
      textColor: draft.textColor,
      headerText: draft.headerText || '{chapterTitle}',
      headerFontFamily: draft.headerFontFamily,
      headerFontSizePt: draft.headerFontSizePt,
      headerAlign: draft.headerAlign,
      evenOddMirror: draft.evenOddMirror,
      isCustom: true,
    };
    saveCustomPageDesign(savedPreset);
    setAllPresets(getAllPageDesignPresets());
    setDraft((prev) => ({ ...prev, presetId: customId, name: cleanName, isCustom: true }));
    window.dispatchEvent(new Event('bs-page-designs-changed'));
    showToast(`Modèle « ${cleanName} » enregistré dans Mes créations`);
  };

  const handleDeleteCustomPreset = (presetId: string) => {
    deleteCustomPageDesign(presetId);
    setAllPresets(getAllPageDesignPresets());
    window.dispatchEvent(new Event('bs-page-designs-changed'));
    showToast('Modèle personnalisé supprimé');
  };

  const applyDesign = (scope: 'page' | 'section' | 'book') => {
    const cleanDesign: PageDesignConfig = { ...draft, enabled: true, showPageNumber: true };
    if (scope === 'page') {
      mutateDoc((prev) => {
        const metas = [...prev.pageMetas];
        while (metas.length <= activePageIndex) {
          metas.push({ id: `page-${metas.length + 1}`, sectionId: activeSection.id });
        }
        metas[activePageIndex] = {
          ...metas[activePageIndex],
          pageDesignOverride: cleanDesign,
        };
        return { ...prev, pageMetas: metas };
      }, `Design « ${cleanDesign.name} » sur page`);
      showToast(`Modèle « ${cleanDesign.name} » appliqué à la page ${activePageIndex + 1}`);
    } else if (scope === 'section') {
      mutateDoc((prev) => {
        const metas = prev.pageMetas.map((m) => {
          if (!m || m.sectionId !== activeSection.id || !m.pageDesignOverride) return m;
          const rest = { ...m };
          delete rest.pageDesignOverride;
          return rest;
        });
        return {
          ...prev,
          pageMetas: metas,
          sections: prev.sections.map((s) =>
            s.id === activeSection.id ? { ...s, pageDesign: cleanDesign } : s
          ),
        };
      }, `Design « ${cleanDesign.name} » sur section`);
      showToast(`Modèle « ${cleanDesign.name} » appliqué à la section`);
    } else {
      mutateDoc((prev) => {
        const metas = prev.pageMetas.map((m) => {
          if (!m || !m.pageDesignOverride) return m;
          const rest = { ...m };
          delete rest.pageDesignOverride;
          return rest;
        });
        return {
          ...prev,
          pageMetas: metas,
          sections: prev.sections.map((s) => ({ ...s, pageDesign: cleanDesign })),
        };
      }, `Design « ${cleanDesign.name} » sur tout le livre`);
      showToast(`Modèle « ${cleanDesign.name} » appliqué à tout le livre`);
    }
    onClose();
  };

  const clearDesign = () => {
    mutateDoc((prev) => {
      const metas = prev.pageMetas.map((m) => {
        if (!m || !m.pageDesignOverride) return m;
        const rest = { ...m };
        delete rest.pageDesignOverride;
        return rest;
      });
      return {
        ...prev,
        pageMetas: metas,
        sections: prev.sections.map((s) => {
          if (s.id !== activeSection.id) return s;
          const next = { ...s };
          delete next.pageDesign;
          return next;
        }),
      };
    }, 'Retirer modèle design de page');
    showToast('Modèle design retiré de la section');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bs-win-backdrop flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-6xl h-[90vh] rounded-[9px] bs-win-shell flex flex-col overflow-hidden">
        {/* En-tête */}
        <div className="px-5 py-3.5 bs-win-header flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold truncate">
              Modèles Design de Page · Créateur &amp; Galerie
            </h2>
            <p className="text-xs text-[var(--bs-muted)] mt-0.5 truncate">
              Haut modifiable, numéro de page automatique en bas, flancs d’écriture entièrement préservés.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l'atelier design de page"
            className="p-2 rounded-[6px] bs-win-btn shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corps principal */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Colonne gauche : Galerie des 52+ modèles */}
          <div className="lg:col-span-7 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-[var(--bs-border)] p-4 gap-3 overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--bs-muted)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un modèle design…"
                  className="w-full pl-8 pr-3 py-1.5 rounded-[6px] bs-win-inset text-xs outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleNewCustomBlank}
                className="px-3 py-1.5 rounded-[6px] bs-win-primary text-xs font-semibold flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Nouveau modèle créable
              </button>
            </div>

            <div className="flex flex-wrap gap-1 shrink-0">
              {PAGE_DESIGN_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 rounded-[5px] text-[11px] font-medium transition ${
                    categoryFilter === cat.id
                      ? 'bg-blue-600 text-white'
                      : 'bs-win-btn text-[var(--bs-text)]'
                  }`}
                >
                  {cat.id === 'all' ? 'Tous' : cat.label}
                </button>
              ))}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto pr-1">
              {filteredPresets.length === 0 ? (
                <div className="py-12 text-center text-xs text-[var(--bs-muted)]">
                  Aucun modèle ne correspond à votre recherche.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {filteredPresets.map((preset) => {
                    const isSelected = draft.presetId === preset.id;
                    return (
                      <div
                        key={preset.id}
                        className={`group relative rounded-[8px] p-2 border transition cursor-pointer flex flex-col gap-1.5 ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-500'
                            : 'border-[var(--bs-border)] bg-[var(--bs-surface)] hover:border-blue-400'
                        }`}
                        onClick={() => handleLoadPreset(preset)}
                        onDoubleClick={() => {
                          const cfg = buildPageDesignConfigFromPreset(preset);
                          mutateDoc((prev) => ({
                            ...prev,
                            sections: prev.sections.map((s) =>
                              s.id === activeSection.id ? { ...s, pageDesign: cfg } : s
                            ),
                          }), `Modèle « ${preset.name} »`);
                          showToast(`Modèle « ${preset.name} » appliqué`);
                          onClose();
                        }}
                      >
                        <PageDesignThumbnail
                          preset={preset}
                          headerPreview={preset.headerText.includes('{chapter}') ? 'CHAPITRE 1' : 'INTRODUCTION'}
                          pageNumber="1"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold truncate">{preset.name}</div>
                          <div className="text-[10px] text-[var(--bs-muted)] truncate capitalize">
                            {preset.isCustom ? 'Création perso' : preset.category}
                          </div>
                        </div>
                        {preset.isCustom && (
                          <button
                            type="button"
                            title="Supprimer ce modèle personnalisé"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCustomPreset(preset.id);
                            }}
                            className="absolute top-2.5 right-2.5 p-1 rounded-[5px] bg-[var(--bs-surface)] text-rose-600 border border-[var(--bs-border)] opacity-0 group-hover:opacity-100 transition"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Colonne droite : Aperçu en direct & Créateur / Personnalisateur */}
          <div className="lg:col-span-5 flex flex-col min-h-0 overflow-y-auto p-4 space-y-4 bg-[var(--bs-surface-alt)] text-xs">
            {/* Aperçu */}
            <div className="flex items-start gap-4 p-3 rounded-[8px] bs-win-card">
              <div className="w-36 shrink-0">
                <div
                  className="relative bg-white rounded-[6px] border border-[var(--bs-border)] shadow-sm overflow-hidden"
                  style={{ aspectRatio: '210 / 297' }}
                >
                  <PageDesignOverlay
                    design={draft}
                    widthMm={210}
                    heightMm={297}
                    isEven={previewEven}
                    resolvedHeaderText={previewHeaderResolved}
                    pageNumberText={previewEven ? '2' : '1'}
                    interactive={false}
                  />
                  {/* Zone d'écriture illustrant que les flancs sont intacts */}
                  <div className="absolute inset-x-[10%] top-[12%] bottom-[12%] border border-dashed border-sky-300/80 rounded-sm pointer-events-none flex flex-col justify-start p-2 gap-1.5">
                    <div className="h-1.5 w-2/3 bg-slate-300 rounded-full" />
                    <div className="h-1 w-full bg-slate-200 rounded-full" />
                    <div className="h-1 w-11/12 bg-slate-200 rounded-full" />
                    <div className="h-1 w-full bg-slate-200 rounded-full" />
                    <div className="h-1 w-4/5 bg-slate-200 rounded-full" />
                  </div>
                </div>
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="font-bold text-sm truncate">{draft.name}</div>
                <p className="text-[11px] text-[var(--bs-muted)] leading-relaxed">
                  Le cadre pointillé bleu représente la zone d’écriture : les flancs gauche et droit restent entièrement dégagés.
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewEven(false)}
                    className={`px-2 py-1 rounded-[5px] text-[10.5px] font-semibold ${
                      !previewEven ? 'bg-blue-600 text-white' : 'bs-win-btn'
                    }`}
                  >
                    Page impaire (1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewEven(true)}
                    className={`px-2 py-1 rounded-[5px] text-[10.5px] font-semibold ${
                      previewEven ? 'bg-blue-600 text-white' : 'bs-win-btn'
                    }`}
                  >
                    Page paire (2)
                  </button>
                </div>
              </div>
            </div>

            {/* Haut modifiable */}
            <div className="p-3 rounded-[8px] bs-win-card space-y-2.5">
              <div className="font-bold text-[11px] uppercase tracking-wide text-[var(--bs-muted)]">
                Haut modifiable
              </div>
              <input
                aria-label="Texte du haut modifiable"
                value={draft.headerText}
                onChange={(e) => setDraft({ ...draft, headerText: e.target.value })}
                placeholder="Ex. CHAPITRE 1 · {chapterTitle}"
                className="w-full px-3 py-1.5 rounded-[6px] bs-win-inset outline-none font-medium"
              />
              <div className="flex flex-wrap gap-1">
                {[
                  ['Titre chapitre', '{chapterTitle}'],
                  ['CHAPITRE N°', 'CHAPITRE {chapter}'],
                  ['Chapitre + Titre', 'CHAPITRE {chapter} · {chapterTitle}'],
                  ['Titre du livre', '{bookTitle}'],
                ].map(([lbl, tok]) => (
                  <button
                    key={tok}
                    type="button"
                    onClick={() => setDraft({ ...draft, headerText: tok })}
                    className="px-2 py-0.5 rounded-[5px] bs-win-btn text-[10px]"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10.5px] text-[var(--bs-muted)]">Style du haut</span>
                  <select
                    value={draft.headerBadgeStyle}
                    onChange={(e) =>
                      setDraft({ ...draft, headerBadgeStyle: e.target.value as PageDesignHeaderBadgeStyle })
                    }
                    className="w-full mt-0.5 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none"
                  >
                    {HEADER_BADGE_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10.5px] text-[var(--bs-muted)]">Alignement</span>
                  <select
                    value={draft.headerAlign ?? 'center'}
                    onChange={(e) =>
                      setDraft({ ...draft, headerAlign: e.target.value as 'left' | 'center' | 'right' })
                    }
                    className="w-full mt-0.5 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none"
                  >
                    <option value="center">Centré</option>
                    <option value="left">À gauche</option>
                    <option value="right">À droite</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="text-[10.5px] text-[var(--bs-muted)]">Police du haut</span>
                <FontSelect
                  ariaLabel="Police de l'en-tête du modèle design"
                  value={draft.headerFontFamily || 'Plus Jakarta Sans'}
                  onChange={(font) => setDraft({ ...draft, headerFontFamily: font })}
                  className="w-full mt-0.5 px-2 py-1.5 rounded-[6px] bs-win-inset text-xs"
                />
              </label>
            </div>

            {/* Bas = Numéro de page & Géométrie */}
            <div className="p-3 rounded-[8px] bs-win-card space-y-2.5">
              <div className="font-bold text-[11px] uppercase tracking-wide text-[var(--bs-muted)]">
                Bas (Numéro de page) &amp; Ornements
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10.5px] text-[var(--bs-muted)]">Style N° de page (bas)</span>
                  <select
                    value={draft.footerNumberStyle}
                    onChange={(e) =>
                      setDraft({ ...draft, footerNumberStyle: e.target.value as PageDesignFooterNumberStyle })
                    }
                    className="w-full mt-0.5 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none"
                  >
                    {FOOTER_NUMBER_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10.5px] text-[var(--bs-muted)]">Angles (haut/bas)</span>
                  <select
                    value={draft.cornerStyle}
                    onChange={(e) =>
                      setDraft({ ...draft, cornerStyle: e.target.value as PageDesignCornerStyle })
                    }
                    className="w-full mt-0.5 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none"
                  >
                    {CORNER_STYLE_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10.5px] text-[var(--bs-muted)]">Filet haut</span>
                  <select
                    value={draft.topRuleStyle}
                    onChange={(e) =>
                      setDraft({ ...draft, topRuleStyle: e.target.value as PageDesignRuleStyle })
                    }
                    className="w-full mt-0.5 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none"
                  >
                    {RULE_STYLE_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10.5px] text-[var(--bs-muted)]">Filet bas</span>
                  <select
                    value={draft.bottomRuleStyle}
                    onChange={(e) =>
                      setDraft({ ...draft, bottomRuleStyle: e.target.value as PageDesignRuleStyle })
                    }
                    className="w-full mt-0.5 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none"
                  >
                    {RULE_STYLE_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10.5px] text-[var(--bs-muted)]">Liseré bord extrême</span>
                  <select
                    value={draft.sideAccent}
                    onChange={(e) =>
                      setDraft({ ...draft, sideAccent: e.target.value as PageDesignSideAccent })
                    }
                    className="w-full mt-0.5 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none"
                  >
                    {SIDE_ACCENT_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10.5px] text-[var(--bs-muted)]">Motif discret</span>
                  <select
                    value={draft.motif}
                    onChange={(e) =>
                      setDraft({ ...draft, motif: e.target.value as PageDesignMotifKind })
                    }
                    className="w-full mt-0.5 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none"
                  >
                    {MOTIF_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-4 gap-2 pt-1">
                {(
                  [
                    ['Principale', 'primaryColor'],
                    ['Secondaire', 'secondaryColor'],
                    ['Accent', 'accentColor'],
                    ['Texte haut', 'textColor'],
                  ] as const
                ).map(([lbl, key]) => (
                  <label key={key} className="block">
                    <span className="text-[10px] text-[var(--bs-muted)] block truncate">{lbl}</span>
                    <input
                      type="color"
                      value={draft[key]}
                      onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                      className="w-full h-7 mt-0.5 rounded-[5px] cursor-pointer border border-[var(--bs-border)] bg-transparent"
                    />
                  </label>
                ))}
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.evenOddMirror}
                  onChange={(e) => setDraft({ ...draft, evenOddMirror: e.target.checked })}
                />
                <span>Symétrie livre ouvert (pages paires / impaires)</span>
              </label>
            </div>

            {/* Enregistrer comme modèle créable */}
            <div className="p-3 rounded-[8px] bs-win-card space-y-2">
              <div className="font-bold text-[11px] uppercase tracking-wide text-[var(--bs-muted)]">
                Enregistrer ce modèle dans ma bibliothèque
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Nom du modèle personnalisé"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Nom du modèle…"
                  className="px-2.5 py-1.5 rounded-[6px] bs-win-inset outline-none"
                />
                <select
                  aria-label="Catégorie du modèle"
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value as PageDesignCategory })}
                  className="px-2.5 py-1.5 rounded-[6px] bs-win-inset outline-none"
                >
                  {PAGE_DESIGN_CATEGORIES.filter((c) => c.id !== 'all' && c.id !== 'custom').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleSaveCustomPreset}
                className="w-full py-2 px-3 rounded-[6px] bs-win-btn font-semibold flex items-center justify-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5 text-emerald-600" />
                Enregistrer comme modèle créable
              </button>
            </div>
          </div>
        </div>

        {/* Barre d'actions finale */}
        <div className="px-5 py-3.5 bs-win-header border-t border-[var(--bs-border)] flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
          <button
            type="button"
            onClick={clearDesign}
            className="px-3 py-1.5 rounded-[6px] bs-win-btn text-rose-600 font-semibold"
          >
            Retirer le design
          </button>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => applyDesign('page')}
              className="px-3.5 py-1.5 rounded-[6px] bs-win-btn font-semibold"
            >
              Appliquer à cette page
            </button>
            <button
              type="button"
              onClick={() => applyDesign('book')}
              className="px-3.5 py-1.5 rounded-[6px] bs-win-btn font-semibold"
            >
              Appliquer à tout le livre
            </button>
            <button
              type="button"
              onClick={() => applyDesign('section')}
              className="px-4 py-1.5 rounded-[6px] bs-win-primary font-semibold flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" /> Appliquer à la section
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
