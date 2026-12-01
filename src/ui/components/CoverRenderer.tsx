import React from 'react';
import type {
  BookIndexCustomEntry,
  BookStructureSettings,
  BookTocEntryOverride,
  CoverDesign,
} from '../../core/model/types';
import { BarcodeSvgRenderer } from './ElementRenderers';

export const FrontCoverPreview: React.FC<{
  cover: CoverDesign;
  compact?: boolean;
  className?: string;
}> = ({ cover, compact = false, className = '' }) => {
  const kind = cover.layoutKind ?? 'classic-band';
  const imgLayout = cover.coverImageLayout ?? (kind === 'full-image-cover' ? 'full-bleed' : 'contained');
  const overlayOpacity = cover.coverImageOverlayOpacity ?? 0.36;
  const isFullImage = Boolean(cover.coverImageSrc) && (imgLayout === 'full-bleed' || imgLayout === 'pure-image');
  const isPureImage = Boolean(cover.coverImageSrc) && imgLayout === 'pure-image';

  return (
    <div
      style={{ backgroundColor: cover.bgColor, color: cover.textColor, fontFamily: cover.fontFamily || undefined }}
      className={`relative overflow-hidden flex flex-col justify-between select-none ${
        compact ? 'p-2.5' : 'p-6'
      } ${className}`}
    >
      {/* Image importée plein format */}
      {isFullImage && cover.coverImageSrc && (
        <>
          <img
            src={cover.coverImageSrc}
            alt="Couverture"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
          {!isPureImage && (
            <div
              style={{ backgroundColor: cover.bgColor, opacity: overlayOpacity }}
              className="absolute inset-0 pointer-events-none"
            />
          )}
        </>
      )}

      {/* Motifs géométriques selon le modèle quand pas en mode image pure/pleine */}
      {!isFullImage && (
        <>
          {(kind === 'sidebar-stripe' || kind === 'editorial-clean') && (
            <div
              style={{ backgroundColor: cover.accentColor }}
              className={`absolute top-0 bottom-0 left-0 pointer-events-none ${
                kind === 'sidebar-stripe' ? (compact ? 'w-2' : 'w-4') : compact ? 'w-1' : 'w-1.5'
              }`}
            />
          )}
          {(kind === 'double-frame' || kind === 'luxury-gold' || kind === 'vintage-parchment') && (
            <div
              style={{ borderColor: cover.accentColor }}
              className={`absolute pointer-events-none border-2 ${
                compact ? 'inset-1.5' : 'inset-3.5'
              }`}
            >
              <div
                style={{ borderColor: cover.accentColor }}
                className={`absolute border opacity-65 ${compact ? 'inset-1' : 'inset-1.5'}`}
              />
            </div>
          )}
          {kind === 'split-bicolor' && (
            <div
              style={{ backgroundColor: cover.accentColor }}
              className="absolute inset-x-0 bottom-0 h-[42%] pointer-events-none"
            />
          )}
          {(kind === 'school-rounded' || kind === 'magazine-pop') && (
            <div
              style={{ backgroundColor: cover.accentColor }}
              className={`absolute inset-x-0 top-0 pointer-events-none ${compact ? 'h-5' : 'h-12'}`}
            />
          )}
          {kind === 'diagonal-modern' && (
            <div
              style={{ backgroundColor: cover.accentColor, opacity: 0.9 }}
              className="absolute inset-x-0 bottom-0 h-[18%] -skew-y-3 origin-bottom-left pointer-events-none"
            />
          )}
          {kind === 'cyber-grid' && (
            <div
              className="absolute inset-0 pointer-events-none opacity-20"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.35) 1px, transparent 1px)',
                backgroundSize: compact ? '8px 8px' : '16px 16px',
              }}
            />
          )}
        </>
      )}

      {/* Mode image pure : affiche uniquement l'image telle quelle */}
      {isPureImage ? (
        <div className="relative z-10 mt-auto self-end px-2 py-0.5 rounded bg-black/55 text-white text-[9px]">
          Image pure (sans texte)
        </div>
      ) : (
        <>
          <div className={`relative z-10 flex items-center justify-between gap-2 ${kind === 'sidebar-stripe' && !compact ? 'pl-3' : ''}`}>
            <div
              style={{ backgroundColor: cover.accentColor }}
              className={`${compact ? 'h-0.5 w-8' : 'h-1 w-14'} rounded-full`}
            />
            {cover.editionLabel && !compact && (
              <span
                style={{ color: kind === 'school-rounded' || kind === 'magazine-pop' ? '#FFFFFF' : cover.accentColor }}
                className="text-[9px] font-bold uppercase tracking-widest"
              >
                {cover.editionLabel}
              </span>
            )}
          </div>

          {!isFullImage && cover.coverImageSrc && (
            <img
              src={cover.coverImageSrc}
              alt="Illustration couverture"
              className={`relative z-10 w-full object-cover rounded-lg shadow-md ${compact ? 'h-10 my-1' : 'h-32 my-2'}`}
            />
          )}

          <div
            className={`relative z-10 my-auto ${
              kind === 'sidebar-stripe' && !compact ? 'pl-3' : ''
            } ${kind === 'academic-crest' || kind === 'vintage-parchment' ? 'text-center' : ''}`}
          >
            <h3
              className={`font-extrabold leading-tight ${
                compact ? 'text-[10px] line-clamp-2' : 'text-xl'
              }`}
            >
              {cover.title || 'Titre du livre'}
            </h3>
            {!compact && cover.subtitle && (
              <p className="text-xs opacity-85 leading-snug mt-1.5 line-clamp-2">{cover.subtitle}</p>
            )}
          </div>

          <div
            className={`relative z-10 pt-2 border-t border-white/25 flex items-center justify-between gap-2 ${
              kind === 'sidebar-stripe' && !compact ? 'pl-3' : ''
            } ${compact ? 'text-[7px]' : 'text-xs'}`}
          >
            <span className="font-bold truncate">{cover.author || 'Auteur'}</span>
            {!compact && <span className="text-[10px] opacity-80 truncate">{cover.publisher}</span>}
          </div>
        </>
      )}
    </div>
  );
};

export const BackCoverPreview: React.FC<{
  cover: CoverDesign;
  className?: string;
}> = ({ cover, className = '' }) => {
  const imgLayout = cover.backCoverImageLayout ?? 'contained';
  const isFullImage = Boolean(cover.backCoverImageSrc) && (imgLayout === 'full-bleed' || imgLayout === 'pure-image');
  const isPureImage = Boolean(cover.backCoverImageSrc) && imgLayout === 'pure-image';

  return (
    <div
      style={{ backgroundColor: cover.bgColor, color: cover.textColor, fontFamily: cover.fontFamily || undefined }}
      className={`relative overflow-hidden p-5 flex flex-col justify-between select-none ${className}`}
    >
      {isFullImage && cover.backCoverImageSrc && (
        <>
          <img src={cover.backCoverImageSrc} alt="4e de couverture" className="absolute inset-0 w-full h-full object-cover" />
          {!isPureImage && <div style={{ backgroundColor: cover.bgColor, opacity: 0.45 }} className="absolute inset-0" />}
        </>
      )}

      {isPureImage ? (
        <div className="relative z-10 mt-auto self-start px-2 py-0.5 rounded bg-black/55 text-white text-[9px]">
          4e pure (image seule)
        </div>
      ) : (
        <>
          <div className="relative z-10">
            <div style={{ backgroundColor: cover.accentColor }} className="w-10 h-1 rounded-full mb-3" />
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-80 mb-2">
              {cover.backTitle || 'À propos de l’ouvrage'}
            </div>
            <p className="text-[10.5px] leading-relaxed opacity-90 whitespace-pre-wrap line-clamp-[10]">
              {cover.backBlurb}
            </p>
            {!isFullImage && cover.backCoverImageSrc && (
              <img
                src={cover.backCoverImageSrc}
                alt="Vignette 4e"
                className="w-28 h-20 object-cover rounded mt-3 shadow"
              />
            )}
          </div>

          <div className="relative z-10 flex items-end justify-between gap-3 pt-2">
            <div className="text-[9px] opacity-85 min-w-0">
              <div className="font-bold truncate">{cover.publisher}</div>
              <div className="truncate">{cover.editionLabel}</div>
            </div>
            {cover.showBarcode !== false && (
              <div className="w-28 h-12 shrink-0">
                <BarcodeSvgRenderer isbn={cover.isbn || '9782490123014'} showText />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export const BookStructurePagePreview: React.FC<{
  mode: 'toc' | 'foreword' | 'howToUse' | 'index';
  struct: BookStructureSettings;
  tocEntries: BookTocEntryOverride[];
  indexEntries: BookIndexCustomEntry[];
  bodyPageOffset: number;
  accentColor: string;
}> = ({ mode, struct, tocEntries, indexEntries, bodyPageOffset, accentColor }) => {
  return (
    <div className="w-[410px] min-h-[560px] bg-white text-slate-900 rounded-md shadow-2xl border border-slate-200 p-8 flex flex-col text-xs">
      {mode === 'toc' && (
        <>
          <h3 style={{ color: struct.toc.accentColor || accentColor }} className="text-xl font-bold pb-2 border-b-2 mb-4">
            {struct.toc.title || 'Sommaire'}
          </h3>
          {tocEntries.length === 0 ? (
            <p className="text-slate-400 italic my-6">
              Aucune entrée détectée pour le moment. Remplissez des titres dans le document ou importez un livre PDF, puis cliquez sur Actualiser.
            </p>
          ) : (
            <div
              className={
                struct.toc.presetId === 'two-columns'
                  ? 'grid grid-cols-2 gap-x-5 gap-y-2'
                  : 'space-y-2'
              }
            >
              {tocEntries.slice(0, 18).map((entry, idx) => {
                const displayPage = bodyPageOffset + Math.max(0, entry.pageNumber - 1);
                if (struct.toc.presetId === 'modern-cards') {
                  return (
                    <div
                      key={entry.id}
                      style={{ borderLeftColor: struct.toc.accentColor || accentColor }}
                      className="p-2 rounded bg-slate-50 border border-slate-200 border-l-4 flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold text-[11px] truncate">{entry.title}</span>
                      {struct.toc.showPageNumbers && (
                        <span style={{ color: struct.toc.accentColor || accentColor }} className="font-bold text-[11px] shrink-0">
                          p. {displayPage}
                        </span>
                      )}
                    </div>
                  );
                }
                return (
                  <div
                    key={entry.id}
                    style={{ paddingLeft: `${(entry.level - 1) * 12}px` }}
                    className={`flex items-baseline gap-1.5 text-[11px] ${
                      struct.toc.presetId === 'minimal-rules' ? 'pb-1.5 border-b border-slate-100' : ''
                    }`}
                  >
                    {struct.toc.presetId === 'colored-badges' && entry.level === 1 && (
                      <span
                        style={{ backgroundColor: struct.toc.accentColor || accentColor }}
                        className="px-1.5 py-0.5 rounded text-[9px] font-bold text-white shrink-0"
                      >
                        {idx + 1}
                      </span>
                    )}
                    <span className={`${entry.level === 1 ? 'font-bold text-slate-900' : 'text-slate-700'} truncate`}>
                      {entry.title}
                    </span>
                    {struct.toc.leaderDots && struct.toc.presetId !== 'minimal-rules' && (
                      <span className="flex-1 border-b border-dotted border-slate-300 mx-1" />
                    )}
                    {struct.toc.showPageNumbers && (
                      <span style={{ color: struct.toc.accentColor || accentColor }} className="font-bold shrink-0">
                        {displayPage}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {mode === 'foreword' && (
        <>
          <div style={{ backgroundColor: accentColor }} className="w-12 h-1 rounded-full mb-3" />
          <h3 style={{ color: accentColor }} className="text-xl font-serif font-bold">
            {struct.foreword.title || 'Avant-propos'}
          </h3>
          {struct.foreword.subtitle && (
            <div className="text-xs italic text-slate-500 mt-1 mb-5">{struct.foreword.subtitle}</div>
          )}
          <div className="font-serif text-[12px] leading-relaxed text-slate-800 whitespace-pre-wrap flex-1">
            {struct.foreword.body}
          </div>
          {struct.foreword.signature && (
            <div className="text-right font-serif italic text-slate-600 mt-6">{struct.foreword.signature}</div>
          )}
        </>
      )}

      {mode === 'howToUse' && (
        <>
          <h3 style={{ color: accentColor }} className="text-xl font-bold pb-2 border-b-2 mb-3">
            {struct.howToUse.title || 'Mode d’utilisation'}
          </h3>
          {struct.howToUse.intro && <p className="text-[11px] text-slate-600 mb-4">{struct.howToUse.intro}</p>}
          <div className="space-y-2.5">
            {struct.howToUse.items.map((it) => (
              <div
                key={it.id}
                style={{ borderLeftColor: it.color }}
                className="p-3 rounded-lg bg-slate-50 border border-slate-200 border-l-4 flex items-start gap-2.5"
              >
                <span
                  style={{ backgroundColor: it.color }}
                  className="px-2 py-0.5 rounded text-[10px] font-bold text-white shrink-0"
                >
                  {it.badge}
                </span>
                <div>
                  <div className="font-bold text-slate-900">{it.title}</div>
                  <div className="text-[10.5px] text-slate-600 mt-0.5">{it.description}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {mode === 'index' && (
        <>
          <h3 style={{ color: accentColor }} className="text-xl font-bold pb-2 border-b-2 mb-4">
            {struct.index.title || 'Index'}
          </h3>
          {indexEntries.length === 0 ? (
            <p className="text-slate-400 italic my-6">
              Aucune entrée d’index détectée. Cliquez sur « Extraire du document » ou ajoutez vos mots-clés.
            </p>
          ) : (
            <div className={struct.index.columns === 2 ? 'grid grid-cols-2 gap-x-6 gap-y-1.5' : 'space-y-1.5'}>
              {indexEntries.slice(0, 26).map((entry) => {
                const remapped = entry.pages
                  .split(',')
                  .map((s) => Number.parseInt(s.trim(), 10))
                  .filter((n) => !Number.isNaN(n) && n > 0)
                  .map((n) => bodyPageOffset + n - 1)
                  .join(', ');
                return (
                  <div key={entry.id} className="flex items-baseline justify-between gap-2 text-[11px] border-b border-slate-100 pb-0.5">
                    <span className="text-slate-800 truncate">{entry.term}</span>
                    <span style={{ color: accentColor }} className="font-bold shrink-0">
                      {remapped || entry.pages}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
