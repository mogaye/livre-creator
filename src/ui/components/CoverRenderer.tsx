import React from 'react';
import type {
  BackCoverLayoutKind,
  BookIndexCustomEntry,
  BookStructureSettings,
  BookTocEntryOverride,
  CoverDesign,
  CoverLayoutKind,
} from '../../core/model/types';
import { BarcodeSvgRenderer } from './ElementRenderers';

function resolveDefaultBackKind(frontKind: CoverLayoutKind): BackCoverLayoutKind {
  switch (frontKind) {
    case 'midnight-poetic':
    case 'burgundy-filigree':
    case 'luxury-gold':
    case 'academic-crest':
      return 'midnight-press';
    case 'noir-gold-line':
    case 'code-slate':
    case 'noir-thriller':
    case 'full-image-cover':
      return 'noir-excerpt';
    case 'terracotta-minimal':
    case 'terracotta-editorial':
    case 'swiss-poster':
      return 'terracotta-quote';
    case 'ivory-classical':
    case 'cobalt-serif':
    case 'sage-notched':
    case 'parchment-archival':
    case 'vintage-parchment':
    case 'double-frame':
      return 'parchment-split';
    default:
      return 'parchment-split';
  }
}

const PAPER_GRAIN_BG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140' viewBox='0 0 140 140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.055'/%3E%3C/svg%3E\")";

const CODE_BACKDROP_LINES = [
  'function run() { return data; }',
  'const config = { debug: true, timeout: 5000 };',
  'if (!isValid) { throw new Error("Invalid"); }',
  'await fetch("/api/status");',
  'let i = 0; while (i < n) { i++; }',
  'export { handler };',
  'try { process(input); } catch (err) {',
  '  console.error(err);',
  '}',
];

const DiamondRule: React.FC<{ color: string; compact?: boolean }> = ({ color, compact }) => (
  <svg
    viewBox="0 0 240 14"
    className={`w-full ${compact ? 'h-2' : 'h-3'} pointer-events-none`}
    fill="none"
    aria-hidden="true"
  >
    <line x1="0" y1="7" x2="106" y2="7" stroke={color} strokeWidth="0.9" strokeOpacity="0.65" />
    <circle cx="4" cy="7" r="1.2" fill={color} fillOpacity="0.65" />
    <path d="M111 7 L120 2.5 L129 7 L120 11.5 Z" stroke={color} strokeWidth="0.9" fill="none" strokeOpacity="0.85" />
    <path d="M116 7 L120 4.8 L124 7 L120 9.2 Z" fill={color} fillOpacity="0.55" />
    <line x1="134" y1="7" x2="240" y2="7" stroke={color} strokeWidth="0.9" strokeOpacity="0.65" />
    <circle cx="236" cy="7" r="1.2" fill={color} fillOpacity="0.65" />
  </svg>
);

const NotchedBotanicalFrame: React.FC<{ color: string; compact?: boolean }> = ({ color, compact }) => (
  <svg
    viewBox="0 0 200 290"
    preserveAspectRatio="none"
    className={`absolute pointer-events-none ${compact ? 'inset-1.5' : 'inset-4'}`}
    style={{ width: compact ? 'calc(100% - 12px)' : 'calc(100% - 32px)', height: compact ? 'calc(100% - 12px)' : 'calc(100% - 32px)' }}
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M 10 1 L 190 1 A 9 9 0 0 0 199 10 L 199 280 A 9 9 0 0 0 190 289 L 10 289 A 9 9 0 0 0 1 280 L 1 10 A 9 9 0 0 0 10 1 Z"
      stroke={color}
      strokeWidth={compact ? '1.3' : '1.1'}
      strokeOpacity="0.85"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);

const BurgundyFiligreeFrame: React.FC<{ color: string; compact?: boolean }> = ({ color, compact }) => (
  <svg
    viewBox="0 0 200 290"
    preserveAspectRatio="none"
    className={`absolute pointer-events-none ${compact ? 'inset-1.5' : 'inset-3.5'}`}
    style={{ width: compact ? 'calc(100% - 12px)' : 'calc(100% - 28px)', height: compact ? 'calc(100% - 12px)' : 'calc(100% - 28px)' }}
    fill="none"
    aria-hidden="true"
  >
    <rect x="1.5" y="1.5" width="197" height="287" stroke={color} strokeWidth="1.2" strokeOpacity="0.9" vectorEffect="non-scaling-stroke" />
    <rect x="5" y="5" width="190" height="280" stroke={color} strokeWidth="0.65" strokeOpacity="0.6" vectorEffect="non-scaling-stroke" />
    <rect x="8.5" y="8.5" width="183" height="273" stroke={color} strokeWidth="0.8" strokeOpacity="0.85" vectorEffect="non-scaling-stroke" />
    {/* Four ornate corner leaf clusters */}
    {[
      'translate(8.5,8.5)',
      'translate(191.5,8.5) scale(-1,1)',
      'translate(8.5,281.5) scale(1,-1)',
      'translate(191.5,281.5) scale(-1,-1)',
    ].map((transform, idx) => (
      <g key={idx} transform={transform} stroke={color} strokeWidth="0.9" fill={color} fillOpacity="0.35">
        <path d="M 0 0 L 24 0 M 0 0 L 0 28" fill="none" strokeOpacity="0.9" />
        <path d="M 3 3 C 10 3, 15 8, 22 4 C 15 10, 10 15, 4 22 C 6 14, 4 9, 3 3 Z" />
        <path d="M 10 2 L 13 6 M 16 2 L 19 5 M 2 10 L 6 13 M 2 16 L 5 19" fill="none" />
      </g>
    ))}
  </svg>
);

const PublisherEmblem: React.FC<{ color: string; size?: number }> = ({ color, size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" className="shrink-0">
    <circle cx="18" cy="18" r="16.5" stroke={color} strokeWidth="1.4" />
    <path d="M8 24 L14 13 L18 20 L22 13 L28 24" stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M12 24 L18 14 L24 24" stroke={color} strokeWidth="1.1" strokeOpacity="0.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FrontCoverPreview: React.FC<{
  cover: CoverDesign;
  compact?: boolean;
  className?: string;
}> = ({ cover, compact = false, className = '' }) => {
  const kind: CoverLayoutKind = cover.layoutKind ?? 'midnight-poetic';
  const imgLayout = cover.coverImageLayout ?? (kind === 'full-image-cover' ? 'full-bleed' : 'contained');
  const overlayOpacity = cover.coverImageOverlayOpacity ?? 0.36;
  const isFullImage = Boolean(cover.coverImageSrc) && (imgLayout === 'full-bleed' || imgLayout === 'pure-image');
  const isPureImage = Boolean(cover.coverImageSrc) && imgLayout === 'pure-image';

  const titleText = cover.title || 'Titre du livre';
  const subtitleText = cover.subtitle || '';
  const authorText = cover.author || 'Auteur';
  const editionText = cover.editionLabel || '';
  const publisherText = cover.publisher || '';

  const texturedKinds: CoverLayoutKind[] = [
    'ivory-classical',
    'cobalt-serif',
    'midnight-poetic',
    'swiss-poster',
    'terracotta-minimal',
    'sage-notched',
    'burgundy-filigree',
    'terracotta-editorial',
    'parchment-archival',
  ];

  // For Swiss Poster slanted diagonal typography
  const swissTokens = (() => {
    const clean = titleText.trim().toUpperCase();
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length === 1 && words[0].length <= 5) {
      return words[0].split('');
    }
    return words.slice(0, 3);
  })();

  return (
    <div
      style={{
        backgroundColor: cover.bgColor,
        color: cover.textColor,
        fontFamily: cover.fontFamily || undefined,
        backgroundImage: !isFullImage && texturedKinds.includes(kind) ? PAPER_GRAIN_BG : undefined,
      }}
      className={`relative overflow-hidden flex flex-col justify-between select-none ${
        compact ? 'p-2.5' : 'p-7'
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

      {/* Mode image pure */}
      {isPureImage ? (
        <div className="relative z-10 mt-auto self-end px-2 py-0.5 rounded bg-black/55 text-white text-[9px]">
          Image pure (sans texte)
        </div>
      ) : (
        <>
          {/* === ARRIÈRE-PLANS / CADRES SPÉCIFIQUES === */}
          {!isFullImage && kind === 'code-slate' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none overflow-hidden font-mono opacity-[0.16] flex justify-between px-2 py-3"
              style={{
                fontSize: compact ? '3.5px' : '7.5px',
                lineHeight: compact ? '5px' : '11px',
                color: cover.textColor,
                maskImage: 'radial-gradient(circle at center, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.95) 65%)',
              }}
            >
              <div className="w-[46%] space-y-2">
                {Array.from({ length: 4 }).map((_, r) => (
                  <div key={r} className="space-y-0.5">
                    {CODE_BACKDROP_LINES.slice(0, 5).map((ln, idx) => (
                      <div key={idx} className="truncate">{ln}</div>
                    ))}
                  </div>
                ))}
              </div>
              <div className="w-[46%] space-y-2">
                {Array.from({ length: 4 }).map((_, r) => (
                  <div key={r} className="space-y-0.5">
                    {CODE_BACKDROP_LINES.slice(2, 7).map((ln, idx) => (
                      <div key={idx} className="truncate">{ln}</div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isFullImage && kind === 'sage-notched' && (
            <NotchedBotanicalFrame color={cover.accentColor} compact={compact} />
          )}

          {!isFullImage && kind === 'burgundy-filigree' && (
            <BurgundyFiligreeFrame color={cover.accentColor} compact={compact} />
          )}

          {!isFullImage && (kind === 'parchment-archival' || kind === 'double-frame' || kind === 'luxury-gold' || kind === 'vintage-parchment') && (
            <div
              style={{ borderColor: cover.accentColor }}
              className={`absolute pointer-events-none border ${
                compact ? 'inset-1.5 opacity-60' : 'inset-4 opacity-55'
              }`}
            />
          )}

          {!isFullImage && (kind === 'sidebar-stripe' || kind === 'editorial-clean') && (
            <div
              style={{ backgroundColor: cover.accentColor }}
              className={`absolute top-0 bottom-0 left-0 pointer-events-none ${
                kind === 'sidebar-stripe' ? (compact ? 'w-2' : 'w-4') : compact ? 'w-1' : 'w-1.5'
              }`}
            />
          )}

          {!isFullImage && kind === 'split-bicolor' && (
            <div
              style={{ backgroundColor: cover.accentColor }}
              className="absolute inset-x-0 bottom-0 h-[42%] pointer-events-none"
            />
          )}

          {!isFullImage && (kind === 'school-rounded' || kind === 'magazine-pop') && (
            <div
              style={{ backgroundColor: cover.accentColor }}
              className={`absolute inset-x-0 top-0 pointer-events-none ${compact ? 'h-5' : 'h-12'}`}
            />
          )}

          {!isFullImage && kind === 'diagonal-modern' && (
            <div
              style={{ backgroundColor: cover.accentColor, opacity: 0.9 }}
              className="absolute inset-x-0 bottom-0 h-[18%] -skew-y-3 origin-bottom-left pointer-events-none"
            />
          )}

          {/* === COMPOSITIONS PAR MODÈLE === */}
          {kind === 'ivory-classical' && (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-between text-center py-1">
              <div className="h-1" />
              <div className="flex flex-col items-center max-w-[90%]">
                <h3
                  className={`font-normal uppercase tracking-[0.06em] leading-[1.08] ${
                    compact ? 'text-[10.5px] line-clamp-3' : 'text-[28px]'
                  }`}
                >
                  {titleText}
                </h3>
                <div
                  style={{ backgroundColor: cover.accentColor }}
                  className={`${compact ? 'w-4 h-[0.75px] mt-1.5' : 'w-10 h-[1px] mt-5'} opacity-65`}
                />
                {!compact && subtitleText && (
                  <p className="text-[11px] italic opacity-70 mt-3 max-w-[85%] line-clamp-2">{subtitleText}</p>
                )}
              </div>
              <div className={`${compact ? 'text-[6px]' : 'text-[11px]'} tracking-wide opacity-85`}>
                {authorText ? `par ${authorText}` : publisherText}
              </div>
            </div>
          )}

          {kind === 'noir-gold-line' && (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-between text-center">
              <div className="w-full flex flex-col items-center">
                <div
                  style={{ color: cover.accentColor }}
                  className={`uppercase font-medium ${
                    compact ? 'text-[5.5px] tracking-[0.2em] mb-1.5' : 'text-[10.5px] tracking-[0.34em] mb-4'
                  }`}
                >
                  {authorText}
                </div>
                <div style={{ backgroundColor: cover.accentColor }} className="w-full h-[1px] opacity-65" />
              </div>

              <div className="my-auto px-1">
                <h3
                  className={`font-semibold uppercase tracking-[0.07em] leading-[1.08] ${
                    compact ? 'text-[10px] line-clamp-3' : 'text-[26px]'
                  }`}
                >
                  {titleText}
                </h3>
                {!compact && subtitleText && (
                  <p className="text-[10.5px] opacity-70 mt-3 tracking-wide line-clamp-2">{subtitleText}</p>
                )}
              </div>

              <div
                style={{ color: cover.accentColor }}
                className={`uppercase font-medium ${
                  compact ? 'text-[5px] tracking-[0.24em]' : 'text-[9.5px] tracking-[0.38em]'
                }`}
              >
                {editionText || publisherText || 'ROMAN'}
              </div>
            </div>
          )}

          {kind === 'cobalt-serif' && (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-between text-center">
              <div
                style={{ backgroundColor: cover.accentColor }}
                className={`${compact ? 'w-8 h-[0.75px]' : 'w-20 h-[1px]'} opacity-55`}
              />

              <div className="my-auto flex flex-col items-center w-full">
                <h3
                  style={{ transform: 'scaleY(1.16)' }}
                  className={`font-semibold tracking-[-0.02em] leading-[1.02] ${
                    compact ? 'text-[11px] line-clamp-2 mb-2' : 'text-[34px] mb-8'
                  }`}
                >
                  {titleText}
                </h3>
                {(editionText || !compact) && (
                  <div className={`flex flex-col items-center ${compact ? 'gap-0.5' : 'gap-1.5'}`}>
                    <div style={{ backgroundColor: cover.accentColor }} className={`${compact ? 'w-7' : 'w-16'} h-[0.8px] opacity-60`} />
                    <span
                      className={`uppercase font-semibold ${
                        compact ? 'text-[4.8px] tracking-[0.22em]' : 'text-[9.5px] tracking-[0.36em]'
                      }`}
                    >
                      {editionText || 'ROMAN'}
                    </span>
                    <div style={{ backgroundColor: cover.accentColor }} className={`${compact ? 'w-7' : 'w-16'} h-[0.8px] opacity-60`} />
                  </div>
                )}
              </div>

              <div className="flex flex-col items-center gap-1.5 w-full">
                <div
                  style={{ backgroundColor: cover.accentColor }}
                  className={`${compact ? 'w-8 h-[0.75px]' : 'w-20 h-[1px]'} opacity-45`}
                />
                <span className={`${compact ? 'text-[6px]' : 'text-[11px]'} font-medium tracking-wide`}>
                  {authorText}
                </span>
              </div>
            </div>
          )}

          {kind === 'midnight-poetic' && (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-between text-center">
              <div
                style={{ color: cover.accentColor }}
                className={`uppercase ${
                  compact ? 'text-[4.8px] tracking-[0.24em]' : 'text-[9px] tracking-[0.36em]'
                } opacity-80`}
              >
                {editionText || 'ÉDITION LITTÉRAIRE'}
              </div>

              <div className="my-auto flex flex-col items-center w-full max-w-[92%]">
                <h3
                  className={`italic font-medium leading-[1.1] ${
                    compact ? 'text-[11px] line-clamp-2' : 'text-[29px]'
                  }`}
                >
                  {titleText}
                </h3>
                <div className={`${compact ? 'w-14 my-1.5' : 'w-40 my-3.5'}`}>
                  <DiamondRule color={cover.accentColor} compact={compact} />
                </div>
                {subtitleText && (
                  <p
                    style={{ color: cover.accentColor }}
                    className={`uppercase ${
                      compact ? 'text-[4.5px] tracking-[0.18em] line-clamp-1' : 'text-[9px] tracking-[0.3em] line-clamp-2'
                    } opacity-85`}
                  >
                    {subtitleText}
                  </p>
                )}
              </div>

              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={`uppercase font-medium ${
                    compact ? 'text-[5.5px] tracking-[0.22em]' : 'text-[10.5px] tracking-[0.36em]'
                  }`}
                >
                  {authorText}
                </div>
                {!compact && publisherText && (
                  <div className="text-[7.5px] uppercase tracking-[0.26em] opacity-55">{publisherText}</div>
                )}
              </div>
            </div>
          )}

          {kind === 'swiss-poster' && (
            <div className="relative z-10 flex-1 flex flex-col justify-between font-sans">
              {/* Typographie monumentale oblique en escalier */}
              <div className="flex-1 flex flex-col justify-center overflow-hidden -mx-1">
                {swissTokens.map((token, idx) => {
                  const offsets = ['0%', '26%', '46%'];
                  return (
                    <div
                      key={idx}
                      style={{
                        color: cover.accentColor,
                        marginLeft: offsets[idx] ?? '18%',
                        transform: 'skewX(-11deg)',
                        fontFamily: cover.fontFamily || 'Oswald, sans-serif',
                      }}
                      className={`font-black uppercase leading-[0.84] tracking-tight truncate ${
                        compact
                          ? swissTokens.length <= 2
                            ? 'text-[19px]'
                            : 'text-[15px]'
                          : swissTokens.length <= 2
                            ? 'text-[58px]'
                            : 'text-[44px]'
                      }`}
                    >
                      {token}
                    </div>
                  );
                })}
              </div>

              {/* Métadonnées suisses en bas */}
              <div className="flex items-end justify-between gap-2 pt-1.5">
                <div className="min-w-0">
                  <div className={`font-extrabold uppercase tracking-wider ${compact ? 'text-[6px]' : 'text-[10px]'}`}>
                    {editionText || 'ESSAI'}
                  </div>
                  {!compact && subtitleText && (
                    <div className="text-[7.5px] uppercase tracking-[0.14em] opacity-80 truncate max-w-[170px]">
                      {subtitleText} —
                    </div>
                  )}
                  <div className={`${compact ? 'text-[4.8px] mt-0.5' : 'text-[7px] mt-1.5'} uppercase tracking-[0.14em] opacity-75 truncate`}>
                    TEXTE — {authorText}
                  </div>
                </div>
                {!compact && (
                  <div className="text-right shrink-0">
                    <div className="w-8 h-[1px] bg-current ml-auto mb-1 opacity-45" />
                    <div className="text-[7px] uppercase tracking-[0.18em] opacity-75">
                      {publisherText || 'ÉDITION LIMITÉE'}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {kind === 'code-slate' && (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-between text-center font-sans">
              <div className="h-1" />
              <div className="my-auto flex flex-col items-center max-w-[92%]">
                <h3
                  className={`font-bold tracking-tight leading-none ${
                    compact ? 'text-[14px]' : 'text-[42px]'
                  }`}
                >
                  {titleText}
                </h3>
                {subtitleText && (
                  <p
                    className={`uppercase font-medium ${
                      compact
                        ? 'text-[4.5px] tracking-[0.16em] mt-1 line-clamp-1'
                        : 'text-[8.5px] tracking-[0.26em] mt-3 line-clamp-2'
                    } opacity-85`}
                  >
                    {subtitleText}
                  </p>
                )}
              </div>

              <div className="flex flex-col items-center gap-1">
                <span className={`${compact ? 'text-[5px]' : 'text-[8.5px]'} uppercase tracking-[0.24em] opacity-75`}>
                  {authorText}
                </span>
                {!compact && (
                  <span className="text-[7.5px] uppercase tracking-[0.24em] opacity-55">
                    {editionText || publisherText}
                  </span>
                )}
                <div className={`${compact ? 'w-6' : 'w-12'} h-[1px] bg-current opacity-30 mt-0.5`} />
              </div>
            </div>
          )}

          {kind === 'terracotta-minimal' && (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-between text-center font-sans">
              <div className="h-1" />
              <div className="my-auto max-w-[88%]">
                <h3
                  className={`font-medium tracking-tight leading-[1.12] ${
                    compact ? 'text-[10.5px] line-clamp-3' : 'text-[27px]'
                  }`}
                >
                  {titleText}
                </h3>
                {!compact && subtitleText && (
                  <p className="text-[10.5px] opacity-80 mt-2.5 font-normal line-clamp-2">{subtitleText}</p>
                )}
              </div>
              <div className={`${compact ? 'text-[5px]' : 'text-[9.5px]'} uppercase tracking-[0.22em] opacity-75`}>
                {authorText}
              </div>
            </div>
          )}

          {kind === 'sage-notched' && (
            <div className={`relative z-10 flex-1 flex flex-col items-center justify-between text-center ${compact ? 'px-2 py-1.5' : 'px-5 py-4'}`}>
              <div className="h-1" />
              <div className="my-auto flex flex-col items-center max-w-[90%]">
                <h3
                  className={`italic font-medium leading-[1.08] ${
                    compact ? 'text-[10.5px] line-clamp-2' : 'text-[30px]'
                  }`}
                >
                  {titleText}
                </h3>
                {editionText && (
                  <div
                    className={`uppercase font-medium ${
                      compact ? 'text-[4.2px] tracking-[0.16em] mt-1' : 'text-[8.5px] tracking-[0.28em] mt-2.5'
                    } opacity-85`}
                  >
                    {editionText}
                  </div>
                )}
                <div className={`${compact ? 'w-10 my-1' : 'w-24 my-3.5'}`}>
                  <DiamondRule color={cover.accentColor} compact={compact} />
                </div>
                {!compact && subtitleText && (
                  <p className="italic text-[10px] opacity-80 leading-relaxed max-w-[88%] line-clamp-3">
                    {subtitleText}
                  </p>
                )}
              </div>

              <div className="flex flex-col items-center gap-0.5">
                <div className={`${compact ? 'text-[5px]' : 'text-[9px]'} uppercase tracking-[0.22em] font-semibold`}>
                  {authorText}
                </div>
                {!compact && publisherText && (
                  <div className="text-[7px] uppercase tracking-[0.24em] opacity-70">{publisherText}</div>
                )}
              </div>
            </div>
          )}

          {kind === 'burgundy-filigree' && (
            <div className={`relative z-10 flex-1 flex flex-col items-center justify-between text-center ${compact ? 'px-2 py-2' : 'px-6 py-5'}`}>
              <div
                className={`uppercase font-semibold ${
                  compact ? 'text-[4.5px] tracking-[0.2em]' : 'text-[8.5px] tracking-[0.34em]'
                } opacity-85`}
              >
                {editionText || 'COLLECTION PRESTIGE'}
              </div>

              <div className="my-auto flex flex-col items-center max-w-[90%]">
                <h3
                  className={`font-semibold tracking-[0.04em] leading-[1.08] ${
                    compact ? 'text-[11px] line-clamp-2' : 'text-[31px]'
                  }`}
                >
                  {titleText}
                </h3>
                <div className={`${compact ? 'w-14 my-1.5' : 'w-40 my-4'}`}>
                  <DiamondRule color={cover.accentColor} compact={compact} />
                </div>
                {!compact && subtitleText && (
                  <p className="uppercase text-[10px] tracking-[0.22em] leading-relaxed opacity-90 line-clamp-3">
                    {subtitleText}
                  </p>
                )}
              </div>

              <div className="flex flex-col items-center gap-1">
                <div
                  className={`uppercase ${
                    compact ? 'text-[4.5px] tracking-[0.18em]' : 'text-[8.5px] tracking-[0.28em]'
                  } opacity-85`}
                >
                  {authorText}
                </div>
                {!compact && publisherText && (
                  <div className="text-[7.5px] uppercase tracking-[0.28em] opacity-75">{publisherText}</div>
                )}
              </div>
            </div>
          )}

          {kind === 'terracotta-editorial' && (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-between text-center">
              <div
                className={`uppercase font-medium ${
                  compact ? 'text-[4.5px] tracking-[0.2em]' : 'text-[8.5px] tracking-[0.34em]'
                } opacity-80`}
              >
                {editionText || 'ÉDITION INDÉPENDANTE'}
              </div>

              <div className="my-auto flex flex-col items-center max-w-[92%]">
                <h3
                  className={`font-bold uppercase tracking-tight leading-[0.98] ${
                    compact ? 'text-[11.5px] line-clamp-3' : 'text-[31px]'
                  }`}
                >
                  {titleText}
                </h3>
                <div style={{ backgroundColor: cover.accentColor }} className={`${compact ? 'w-6 my-1.5' : 'w-14 my-3.5'} h-[1px] opacity-40`} />
                {!compact && subtitleText && (
                  <p className="text-[11px] opacity-85 leading-snug max-w-[85%] line-clamp-2">{subtitleText}</p>
                )}
              </div>

              <div className="w-full flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {!compact && <PublisherEmblem color={cover.textColor} size={22} />}
                  <div className="text-left min-w-0">
                    <div className={`${compact ? 'text-[5.5px]' : 'text-[9.5px]'} font-bold uppercase tracking-wider truncate`}>
                      {authorText}
                    </div>
                    {!compact && publisherText && (
                      <div className="text-[7.5px] opacity-75 truncate">{publisherText}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {kind === 'parchment-archival' && (
            <div className={`relative z-10 flex-1 flex flex-col items-center justify-between text-center ${compact ? 'px-2 py-1.5' : 'px-6 py-5'}`}>
              <div
                className={`uppercase ${
                  compact ? 'text-[4.5px] tracking-[0.2em]' : 'text-[8.5px] tracking-[0.32em]'
                } opacity-70`}
              >
                {editionText || 'ARCHIVES & RÉCIT'}
              </div>

              <div className="my-auto flex flex-col items-center max-w-[90%]">
                <h3
                  className={`font-semibold leading-[1.12] ${
                    compact ? 'text-[10.5px] line-clamp-3' : 'text-[27px]'
                  }`}
                >
                  {titleText}
                </h3>
                {!compact && subtitleText && (
                  <p className="italic text-[11px] opacity-75 mt-3 leading-relaxed line-clamp-3">
                    « {subtitleText} »
                  </p>
                )}
                <div style={{ backgroundColor: cover.accentColor }} className={`${compact ? 'w-5 mt-1.5' : 'w-12 mt-4'} h-[1px] opacity-50`} />
              </div>

              <div className="flex flex-col items-center gap-0.5">
                <span className={`${compact ? 'text-[5.5px]' : 'text-[10.5px]'} font-semibold tracking-wide`}>
                  {authorText}
                </span>
                {!compact && publisherText && (
                  <span className="text-[8px] opacity-65 tracking-wider">{publisherText}</span>
                )}
              </div>
            </div>
          )}

          {/* === FALLBACKS POUR ANCIENS MODÈLES ENREGISTRÉS === */}
          {![
            'ivory-classical',
            'noir-gold-line',
            'cobalt-serif',
            'midnight-poetic',
            'swiss-poster',
            'code-slate',
            'terracotta-minimal',
            'sage-notched',
            'burgundy-filigree',
            'terracotta-editorial',
            'parchment-archival',
          ].includes(kind) && (
            <>
              <div className={`relative z-10 flex items-center justify-between gap-2 ${kind === 'sidebar-stripe' && !compact ? 'pl-3' : ''}`}>
                <div
                  style={{ backgroundColor: cover.accentColor }}
                  className={`${compact ? 'h-0.5 w-8' : 'h-1 w-14'} rounded-full`}
                />
                {editionText && !compact && (
                  <span
                    style={{ color: kind === 'school-rounded' || kind === 'magazine-pop' ? '#FFFFFF' : cover.accentColor }}
                    className="text-[9px] font-bold uppercase tracking-widest"
                  >
                    {editionText}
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
                  {titleText}
                </h3>
                {!compact && subtitleText && (
                  <p className="text-xs opacity-85 leading-snug mt-1.5 line-clamp-2">{subtitleText}</p>
                )}
              </div>

              <div
                className={`relative z-10 pt-2 border-t border-white/25 flex items-center justify-between gap-2 ${
                  kind === 'sidebar-stripe' && !compact ? 'pl-3' : ''
                } ${compact ? 'text-[7px]' : 'text-xs'}`}
              >
                <span className="font-bold truncate">{authorText}</span>
                {!compact && <span className="text-[10px] opacity-80 truncate">{publisherText}</span>}
              </div>
            </>
          )}

          {/* Vignette image importée si mode 'contained' sur un modèle graphique */}
          {!isFullImage && cover.coverImageSrc && !compact && (
            <div className="relative z-20 mt-2 flex justify-center">
              <img
                src={cover.coverImageSrc}
                alt="Vignette couverture"
                className="w-28 h-16 object-cover rounded shadow-md border border-black/15"
              />
            </div>
          )}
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
  const backKind: BackCoverLayoutKind =
    cover.backLayoutKind ?? resolveDefaultBackKind(cover.layoutKind ?? 'midnight-poetic');

  const blurb =
    cover.backBlurb ||
    'Entre silence et lumière, cet ouvrage explore la frontière fragile de nos choix et rassemble des pages pensées avec justesse.';
  const quote = cover.backQuote || '« Il ne reste que l’aube pour réinventer le monde. »';
  const authorBio =
    cover.backAuthorBio ||
    `${cover.author || 'L’auteur'} signe ici un ouvrage nourri d’observation, d’écriture précise et de transmission.`;
  const pressQuotes =
    cover.backPressQuotes && cover.backPressQuotes.length > 0
      ? cover.backPressQuotes
      : [
          '« Un ouvrage d’une élégance rare. » — Le Monde',
          '« On n’en ressort pas indemne. » — Télérama',
          '« Une composition sobre et lumineuse. » — Livres Hebdo',
        ];
  const priceLabel = cover.backPriceLabel || '19,90 € TTC FRANCE';

  const barcodeBox = cover.showBarcode !== false && (
    <div className="w-24 h-11 shrink-0 bg-white px-1.5 py-0.5 rounded-[2px] shadow-xs">
      <BarcodeSvgRenderer isbn={cover.isbn || '9782490123014'} showText />
    </div>
  );

  return (
    <div
      style={{
        backgroundColor: cover.bgColor,
        color: cover.textColor,
        fontFamily: cover.fontFamily || undefined,
        backgroundImage: !isFullImage ? PAPER_GRAIN_BG : undefined,
      }}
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
      ) : backKind === 'terracotta-quote' ? (
        <div className="relative z-10 flex-1 flex flex-col justify-between text-center">
          <div className="text-[7px] uppercase tracking-[0.3em] opacity-75">
            FIN DU LIVRE · 4E DE COUVERTURE
          </div>

          <div className="my-auto space-y-2.5 px-1">
            <blockquote
              style={{ fontFamily: 'Oswald, sans-serif' }}
              className="text-[20px] font-bold uppercase leading-[1.03] tracking-tight line-clamp-3"
            >
              {quote}
            </blockquote>

            <div className="w-16 h-[1px] bg-current opacity-35 mx-auto" />

            <div>
              <div className="text-[7.5px] uppercase tracking-[0.26em] font-semibold opacity-80 mb-1">
                {cover.backTitle || 'RÉSUMÉ'}
              </div>
              <p className="text-[9px] leading-relaxed opacity-90 line-clamp-5">{blurb}</p>
            </div>

            <div className="w-16 h-[1px] bg-current opacity-35 mx-auto" />

            <div>
              <div className="text-[7.5px] uppercase tracking-[0.24em] font-semibold opacity-80 mb-1">
                BIOGRAPHIE · L’AUTEUR
              </div>
              <p className="text-[8.5px] leading-snug opacity-85 line-clamp-3">{authorBio}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-end justify-between gap-2 text-left">
              <div className="flex items-center gap-2 min-w-0">
                <PublisherEmblem color={cover.textColor} size={24} />
                <div className="min-w-0">
                  <div className="text-[8.5px] font-bold uppercase tracking-wider truncate">
                    {cover.publisher || 'Éditions'}
                  </div>
                  <div className="text-[7px] opacity-80 truncate">{cover.editionLabel}</div>
                </div>
              </div>
              {barcodeBox}
            </div>
            <div className="text-[6.5px] uppercase tracking-[0.26em] opacity-70">{priceLabel}</div>
          </div>
        </div>
      ) : backKind === 'midnight-press' ? (
        <>
          <div
            style={{ borderColor: cover.accentColor }}
            className="absolute inset-2.5 border opacity-75 pointer-events-none"
          >
            <div style={{ borderColor: cover.accentColor }} className="absolute inset-[3px] border opacity-45" />
          </div>

          <div className="relative z-10 flex-1 flex flex-col justify-between p-2 text-center">
            <div className="space-y-1.5">
              <div style={{ color: cover.accentColor }} className="text-[7px] uppercase tracking-[0.3em]">
                FIN DU LIVRE
              </div>
              <DiamondRule color={cover.accentColor} />
            </div>

            <div className="my-auto space-y-2.5 px-1.5">
              <div>
                <div style={{ color: cover.accentColor }} className="text-[9.5px] uppercase tracking-[0.24em] font-semibold mb-1">
                  {cover.backTitle || 'RÉSUMÉ'}
                </div>
                <p className="text-[9px] leading-relaxed opacity-90 line-clamp-6">{blurb}</p>
              </div>

              <DiamondRule color={cover.accentColor} />

              <div>
                <div style={{ color: cover.accentColor }} className="text-[7.5px] uppercase tracking-[0.22em] font-semibold mb-1">
                  CE QU’EN DIT LA PRESSE
                </div>
                <div className="space-y-1">
                  {pressQuotes.slice(0, 3).map((pq, i) => (
                    <p key={i} className="italic text-[8px] leading-snug opacity-90 line-clamp-2">
                      {pq}
                    </p>
                  ))}
                </div>
              </div>

              <DiamondRule color={cover.accentColor} />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-end justify-between gap-2 text-left">
                <div className="min-w-0 flex-1">
                  <div style={{ color: cover.accentColor }} className="text-[6.5px] uppercase tracking-[0.22em]">
                    AUTEUR
                  </div>
                  <div className="text-[10px] font-semibold truncate">{cover.author || 'Auteur'}</div>
                  <p className="text-[7.5px] opacity-80 leading-snug line-clamp-2 mt-0.5">{authorBio}</p>
                </div>
                {barcodeBox}
              </div>
              <div style={{ color: cover.accentColor }} className="text-[6.5px] uppercase tracking-[0.22em] opacity-85">
                {cover.publisher} · {priceLabel}
              </div>
            </div>
          </div>
        </>
      ) : backKind === 'noir-excerpt' ? (
        <div className="relative z-10 flex-1 flex flex-col justify-between">
          <div className="text-center text-[7px] uppercase tracking-[0.28em] opacity-75">
            FIN DU LIVRE — EXTRAIT
          </div>

          <div className="my-auto space-y-2.5 px-1">
            <p className="text-[9.5px] leading-relaxed opacity-90 text-justify line-clamp-[7]">{blurb}</p>

            <div className="w-full h-[1px] bg-current opacity-20" />

            <div className="text-center space-y-1">
              <div className="text-[7px] uppercase tracking-[0.24em] opacity-75">
                — CE QU’EN DIT LA PRESSE —
              </div>
              <div className="space-y-1 pt-0.5">
                {pressQuotes.slice(0, 3).map((pq, i) => (
                  <p key={i} className="italic text-[8px] leading-snug opacity-90 line-clamp-2">
                    {pq}
                  </p>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-end justify-between gap-2 pt-2">
            <div className="min-w-0">
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] truncate">
                {cover.author || 'Auteur'}
              </div>
              <div className="text-[7.5px] opacity-70 truncate">
                {cover.editionLabel || cover.publisher}
              </div>
            </div>
            <div className="flex flex-col items-end gap-0.5 shrink-0">
              <span className="text-[6.5px] uppercase tracking-[0.16em] opacity-75">PRIX : {priceLabel}</span>
              {barcodeBox}
            </div>
          </div>
        </div>
      ) : backKind === 'parchment-split' ? (
        <div className="relative z-10 flex-1 flex flex-col justify-between">
          <div className="space-y-2.5 text-center pt-1">
            <div className="text-[7.5px] uppercase tracking-[0.28em] opacity-75">
              {cover.backTitle || 'RÉSUMÉ'}
            </div>
            <p className="text-[9px] leading-relaxed opacity-90 px-2 line-clamp-6">{blurb}</p>
          </div>

          <div className="my-auto py-2 text-center px-2 space-y-2">
            <blockquote className="italic text-[12px] leading-snug opacity-95 line-clamp-3">
              {quote}
            </blockquote>
            <div className="w-12 h-[1px] bg-current opacity-35 mx-auto" />
          </div>

          <div className="border-t border-current/25 pt-2.5 grid grid-cols-12 gap-2 items-end">
            <div className="col-span-7 pr-2 border-r border-current/20 min-w-0">
              <div className="text-[6.5px] uppercase tracking-[0.2em] font-semibold opacity-75 mb-0.5">
                À PROPOS DE L’AUTEUR
              </div>
              <p className="text-[7.5px] leading-snug opacity-85 line-clamp-3">{authorBio}</p>
              <div className="text-[6.5px] opacity-65 mt-1 truncate">
                {cover.publisher} · {priceLabel}
              </div>
            </div>
            <div className="col-span-5 flex flex-col items-end gap-1">
              {barcodeBox}
              <span className="text-[6.5px] opacity-70 truncate max-w-full">{cover.editionLabel}</span>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="relative z-10">
            <div style={{ backgroundColor: cover.accentColor }} className="w-10 h-1 rounded-full mb-3" />
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-80 mb-2">
              {cover.backTitle || 'À propos de l’ouvrage'}
            </div>
            <p className="text-[10.5px] leading-relaxed opacity-90 whitespace-pre-wrap line-clamp-[10]">
              {blurb}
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
            {barcodeBox}
          </div>
        </>
      )}

      {/* Vignette image si mode 'contained' sur les maquettes back avancées */}
      {!isFullImage && cover.backCoverImageSrc && backKind !== 'editorial-minimal' && (
        <div className="relative z-20 mt-1.5 flex justify-center">
          <img
            src={cover.backCoverImageSrc}
            alt="Vignette 4e"
            className="w-24 h-14 object-cover rounded shadow border border-black/15"
          />
        </div>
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
