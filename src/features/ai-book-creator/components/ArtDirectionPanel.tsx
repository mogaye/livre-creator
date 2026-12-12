import React, { useEffect, useState } from 'react';
import { Palette, RefreshCw, Save, Sparkles } from 'lucide-react';
import { BACK_COVER_PRESETS, COVER_TEMPLATES } from '../../../core/editorial/coverPresets.ts';
import { PAGE_DESIGN_PRESETS } from '../../../core/editorial/pageDesigns.ts';
import { EDITORIAL_FONTS, THEMES } from '../../../core/themes/themes.ts';
import type { BackCoverLayoutKind, CoverLayoutKind } from '../../../core/model/types.ts';
import type { BookDesign, BookOutline, BookRequestConfig } from '../types/index.ts';
import { CoverAndSamplePreview } from './CoverAndSamplePreview.tsx';

interface Props {
  config: BookRequestConfig;
  outline: BookOutline | null;
  design: BookDesign | null;
  busy: boolean;
  onGenerateDesign: () => void;
  onSaveDesign: (design: BookDesign) => void;
  onProceedToGeneration: () => void;
}

export const ArtDirectionPanel: React.FC<Props> = ({
  config,
  outline,
  design,
  busy,
  onGenerateDesign,
  onSaveDesign,
  onProceedToGeneration,
}) => {
  const [draft, setDraft] = useState<BookDesign | null>(design);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDraft(design);
    setDirty(false);
  }, [design]);

  if (!draft) {
    return (
      <div className="bs-ai-green-card rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold">Direction artistique &amp; Maquette visuelle</h3>
          <p className="text-xs text-[var(--bs-muted)] mt-0.5">
            L’IA propose une couverture typographique (1re et 4e), une palette contrastée, un appariement de polices et un modèle de pages BookStudio.
          </p>
        </div>
        <button
          type="button"
          disabled={busy || !outline}
          onClick={onGenerateDesign}
          className="h-9 px-4 rounded-xl bs-ai-green-primary text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
        >
          <Palette className="w-4 h-4" />
          {busy ? 'Conception graphique…' : 'Proposer la direction artistique'}
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 space-y-4">
        <div className="bs-ai-green-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Paramètres artistiques éditables</h3>
            <button
              type="button"
              disabled={busy}
              onClick={onGenerateDesign}
              className="h-8 px-2.5 rounded-lg border border-emerald-300 dark:border-emerald-700 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              Autre proposition IA
            </button>
          </div>

          <p className="text-xs text-[var(--bs-muted)] leading-relaxed bg-emerald-50/60 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-200/80 dark:border-emerald-800/40">
            {draft.artDirectionNotes}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1">Thème BookStudio</label>
              <select
                value={draft.themeId}
                onChange={(e) => {
                  setDraft({ ...draft, themeId: e.target.value });
                  setDirty(true);
                }}
                className="w-full h-9 px-2.5 rounded-xl bs-ai-green-input text-xs"
              >
                {THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1">Ornementation des pages</label>
              <select
                value={draft.pageDesignPresetId}
                onChange={(e) => {
                  setDraft({ ...draft, pageDesignPresetId: e.target.value });
                  setDirty(true);
                }}
                className="w-full h-9 px-2.5 rounded-xl bs-ai-green-input text-xs"
              >
                <option value="none">Sans ornement (épuré)</option>
                {PAGE_DESIGN_PRESETS.slice(0, 24).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1">Modèle 1re de couverture</label>
              <select
                value={draft.coverLayoutKind}
                onChange={(e) => {
                  setDraft({ ...draft, coverLayoutKind: e.target.value as CoverLayoutKind });
                  setDirty(true);
                }}
                className="w-full h-9 px-2.5 rounded-xl bs-ai-green-input text-xs"
              >
                {COVER_TEMPLATES.map((c) => (
                  <option key={c.id} value={c.layoutKind}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1">Modèle 4e de couverture</label>
              <select
                value={draft.backCoverLayoutKind}
                onChange={(e) => {
                  setDraft({ ...draft, backCoverLayoutKind: e.target.value as BackCoverLayoutKind });
                  setDirty(true);
                }}
                className="w-full h-9 px-2.5 rounded-xl bs-ai-green-input text-xs"
              >
                {BACK_COVER_PRESETS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1">Police des titres</label>
              <select
                value={draft.typography.headingFont}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    typography: { ...draft.typography, headingFont: e.target.value },
                  });
                  setDirty(true);
                }}
                className="w-full h-9 px-2.5 rounded-xl bs-ai-green-input text-xs"
              >
                {EDITORIAL_FONTS.map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--bs-muted)] mb-1">Police du texte</label>
              <select
                value={draft.typography.bodyFont}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    typography: { ...draft.typography, bodyFont: e.target.value },
                  });
                  setDirty(true);
                }}
                className="w-full h-9 px-2.5 rounded-xl bs-ai-green-input text-xs"
              >
                {EDITORIAL_FONTS.map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2.5 pt-1">
            <label className="text-[10.5px] font-semibold text-[var(--bs-muted)] space-y-1">
              <span className="block truncate">Fond couv.</span>
              <input
                type="color"
                value={draft.coverPalette.bgColor}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    coverPalette: { ...draft.coverPalette, bgColor: e.target.value.toUpperCase() },
                  });
                  setDirty(true);
                }}
                className="w-full h-8 rounded cursor-pointer border border-emerald-200"
              />
            </label>
            <label className="text-[10.5px] font-semibold text-[var(--bs-muted)] space-y-1">
              <span className="block truncate">Texte couv.</span>
              <input
                type="color"
                value={draft.coverPalette.textColor}
                onChange={(e) => {
                  setDraft({
                    ...draft,
                    coverPalette: { ...draft.coverPalette, textColor: e.target.value.toUpperCase() },
                  });
                  setDirty(true);
                }}
                className="w-full h-8 rounded cursor-pointer border border-emerald-200"
              />
            </label>
            <label className="text-[10.5px] font-semibold text-[var(--bs-muted)] space-y-1">
              <span className="block truncate">Principale</span>
              <input
                type="color"
                value={draft.palette.primary}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setDraft({
                    ...draft,
                    palette: { ...draft.palette, primary: v, heading: v },
                  });
                  setDirty(true);
                }}
                className="w-full h-8 rounded cursor-pointer border border-emerald-200"
              />
            </label>
            <label className="text-[10.5px] font-semibold text-[var(--bs-muted)] space-y-1">
              <span className="block truncate">Accent</span>
              <input
                type="color"
                value={draft.palette.accent}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setDraft({
                    ...draft,
                    palette: { ...draft.palette, accent: v },
                    coverPalette: { ...draft.coverPalette, accentColor: v },
                  });
                  setDirty(true);
                }}
                className="w-full h-8 rounded cursor-pointer border border-emerald-200"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            {dirty && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onSaveDesign(draft);
                  setDirty(false);
                }}
                className="h-9 px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                Enregistrer le style
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (dirty) {
                  onSaveDesign(draft);
                  setDirty(false);
                }
                onProceedToGeneration();
              }}
              className="h-9 px-4 rounded-xl bs-ai-green-primary text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Lancer la rédaction progressive
            </button>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bs-ai-green-card rounded-2xl p-5">
        <CoverAndSamplePreview config={config} outline={outline} design={draft} />
      </div>
    </div>
  );
};
