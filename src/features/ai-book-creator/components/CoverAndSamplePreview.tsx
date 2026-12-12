import React, { useMemo } from 'react';
import type { CoverDesign } from '../../../core/model/types.ts';
import { BackCoverPreview, FrontCoverPreview } from '../../../ui/components/CoverRenderer.tsx';
import type { BookDesign, BookOutline, BookRequestConfig } from '../types/index.ts';

interface Props {
  config: BookRequestConfig;
  outline: BookOutline | null;
  design: BookDesign;
}

export const CoverAndSamplePreview: React.FC<Props> = ({ config, outline, design }) => {
  const coverModel: CoverDesign = useMemo(
    () => ({
      enabled: true,
      templateId: design.coverLayoutKind,
      title: outline?.title || config.title || 'Titre du livre',
      subtitle: outline?.subtitle || config.subtitle || '',
      author: config.author || 'Auteur',
      publisher: config.publisher || 'Éditions BookStudio',
      editionLabel: design.coverPalette.editionLabel,
      bgColor: design.coverPalette.bgColor,
      primaryColor: design.coverPalette.primaryColor,
      accentColor: design.coverPalette.accentColor,
      textColor: design.coverPalette.textColor,
      fontFamily: design.coverPalette.fontFamily,
      layoutKind: design.coverLayoutKind,
      backLayoutKind: design.backCoverLayoutKind,
      backQuote: design.coverPalette.backQuote,
      backBlurb: design.coverPalette.backBlurb,
      backAuthorBio: `${config.author || 'L’auteur'} propose ici une approche structurée de ${config.subject}.`,
      showBarcode: true,
      isbn: '9782490123014',
      spineWidthMm: 14,
      paperWeightGsm: 90,
      coverType: 'paperback',
      extraElements: [],
    }),
    [config, outline, design]
  );

  const firstChapter = outline?.chapters[0];
  const sampleChapters = outline?.chapters.slice(0, 5) ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-3">
          Couvertures typographiques natives (sans image raster)
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--bs-muted)]">1re de couverture</div>
            <div className="aspect-[1/1.42] w-full max-w-[240px] mx-auto rounded-lg overflow-hidden shadow-md border border-emerald-200 dark:border-emerald-900/50">
              <FrontCoverPreview cover={coverModel} className="w-full h-full" />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--bs-muted)]">4e de couverture</div>
            <div className="aspect-[1/1.42] w-full max-w-[240px] mx-auto rounded-lg overflow-hidden shadow-md border border-emerald-200 dark:border-emerald-900/50">
              <BackCoverPreview cover={coverModel} className="w-full h-full" />
            </div>
          </div>
        </div>
      </div>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-3">
          Aperçu de 3 pages intérieures types
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Page 1 : Titre & Sommaire */}
          <div
            style={{
              backgroundColor: design.palette.pageBackground,
              color: design.palette.text,
              fontFamily: design.typography.bodyFont,
              borderColor: design.palette.border,
            }}
            className="aspect-[1/1.41] rounded-lg border p-4 shadow-sm flex flex-col justify-between overflow-hidden text-[10px]"
          >
            <div>
              <div
                style={{ backgroundColor: design.palette.primary }}
                className="h-1 w-10 rounded-full mb-3"
              />
              <div
                style={{ fontFamily: design.typography.headingFont, color: design.palette.heading }}
                className="text-xs font-bold leading-snug"
              >
                Sommaire
              </div>
              <div className="mt-2.5 space-y-1.5">
                {sampleChapters.length > 0 ? (
                  sampleChapters.map((ch, idx) => (
                    <div key={ch.id} className="flex items-baseline justify-between gap-2 border-b border-dashed border-black/10 pb-0.5">
                      <span className="truncate font-medium">
                        {ch.number}. {ch.title}
                      </span>
                      <span className="font-editorial-mono text-[9px] opacity-65">{idx * 8 + 5}</span>
                    </div>
                  ))
                ) : (
                  <div className="text-[9px] opacity-60">Chapitres du sommaire…</div>
                )}
              </div>
            </div>
            <div className="text-[8px] text-center opacity-55 font-editorial-mono">ii</div>
          </div>

          {/* Page 2 : Ouverture de chapitre */}
          <div
            style={{
              backgroundColor: design.palette.pageBackground,
              color: design.palette.text,
              fontFamily: design.typography.bodyFont,
              borderColor: design.palette.border,
            }}
            className="aspect-[1/1.41] rounded-lg border p-4 shadow-sm flex flex-col justify-between overflow-hidden text-[10px]"
          >
            <div>
              <div
                style={{ color: design.palette.primary }}
                className="text-[8px] font-bold uppercase tracking-widest mb-1"
              >
                Chapitre {firstChapter?.number || '1'}
              </div>
              <div
                style={{ fontFamily: design.typography.headingFont, color: design.palette.heading }}
                className="text-sm font-bold leading-tight mb-2"
              >
                {firstChapter?.title || 'Ouverture du premier chapitre'}
              </div>
              <div
                style={{ backgroundColor: design.palette.accent }}
                className="h-0.5 w-12 mb-3"
              />
              <p className="text-[9px] leading-relaxed opacity-85 line-clamp-5">
                {firstChapter?.summary || config.description}
              </p>
            </div>
            <div
              style={{
                backgroundColor: design.palette.surfaceTint,
                borderLeft: `3px solid ${design.palette.primary}`,
              }}
              className="p-2 rounded-r text-[8.5px]"
            >
              <div style={{ color: design.palette.heading }} className="font-bold mb-0.5">
                Objectif du chapitre
              </div>
              <div className="line-clamp-2 opacity-85">
                {firstChapter?.objective || config.objective}
              </div>
            </div>
          </div>

          {/* Page 3 : Contenu + Représentation visuelle */}
          <div
            style={{
              backgroundColor: design.palette.pageBackground,
              color: design.palette.text,
              fontFamily: design.typography.bodyFont,
              borderColor: design.palette.border,
            }}
            className="aspect-[1/1.41] rounded-lg border p-4 shadow-sm flex flex-col justify-between overflow-hidden text-[10px]"
          >
            <div className="space-y-2">
              <div
                style={{ fontFamily: design.typography.headingFont, color: design.palette.heading }}
                className="text-[11px] font-bold"
              >
                Analyse &amp; repères structurés
              </div>
              <div className="space-y-1 opacity-70">
                <div className="h-1.5 w-full rounded bg-current opacity-15" />
                <div className="h-1.5 w-11/12 rounded bg-current opacity-15" />
                <div className="h-1.5 w-4/5 rounded bg-current opacity-15" />
              </div>
              {/* Tableau miniature */}
              <div className="rounded border overflow-hidden text-[7.5px]" style={{ borderColor: design.palette.border }}>
                <div
                  style={{ backgroundColor: design.palette.primary, color: '#FFFFFF' }}
                  className="grid grid-cols-3 px-1.5 py-1 font-semibold"
                >
                  <span>Critère</span>
                  <span>Repère</span>
                  <span>Impact</span>
                </div>
                <div className="grid grid-cols-3 px-1.5 py-1 border-t border-black/10">
                  <span>Clarté</span>
                  <span>Élevée</span>
                  <span>Direct</span>
                </div>
              </div>
              {/* Graphique / schéma miniature */}
              {config.visualMode !== 'text-only' && (
                <div
                  style={{ backgroundColor: design.palette.surfaceTint, borderColor: design.palette.border }}
                  className="p-2 rounded border flex items-end gap-1.5 h-12"
                >
                  {[45, 72, 58, 90].map((h, i) => (
                    <div
                      key={i}
                      style={{
                        height: `${h}%`,
                        backgroundColor: i % 2 === 0 ? design.palette.primary : design.palette.secondary,
                      }}
                      className="flex-1 rounded-t"
                    />
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center justify-between text-[8px] opacity-60 font-editorial-mono">
              <span className="truncate">{config.title}</span>
              <span>12</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
