import React, { useMemo, useState } from 'react';
import { Check, Search, Type, X } from 'lucide-react';
import {
  filterGoogleFonts,
  findFontOptionByFamily,
  type FontCategory,
  type FontOption,
} from '../../core/themes/themes';

const CATEGORY_TABS: { id: FontCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'Toutes' },
  { id: 'serif', label: 'Serif' },
  { id: 'sans-serif', label: 'Sans' },
  { id: 'display', label: 'Display' },
  { id: 'handwriting', label: 'Manus.' },
  { id: 'monospace', label: 'Mono' },
];

const SHORT_CATEGORY_LABELS: Record<FontCategory, string> = {
  serif: 'Serif',
  'sans-serif': 'Sans-serif',
  display: 'Display',
  handwriting: 'Manuscrite',
  monospace: 'Monospace',
};

const DEFAULT_SPECIMEN = 'Portez ce vieux whisky au juge blond qui fume.';

export interface GoogleFontBrowserProps {
  value: string;
  onSelect: (cssFamily: string) => void;
  disabled?: boolean;
  compact?: boolean;
  initialSpecimenText?: string;
}

export const GoogleFontBrowser: React.FC<GoogleFontBrowserProps> = ({
  value,
  onSelect,
  disabled = false,
  compact = false,
  initialSpecimenText = DEFAULT_SPECIMEN,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FontCategory | 'all'>('all');
  const [previewFont, setPreviewFont] = useState<FontOption | null>(null);
  const [specimenText, setSpecimenText] = useState(initialSpecimenText);
  const [previewBold, setPreviewBold] = useState(false);
  const [previewItalic, setPreviewItalic] = useState(false);
  const [previewSizePx, setPreviewSizePx] = useState<13 | 16 | 20>(16);

  const activeFont = useMemo(() => findFontOptionByFamily(value), [value]);
  const filteredFonts = useMemo(() => filterGoogleFonts(query, category), [query, category]);

  const inspectedFont = previewFont ?? activeFont ?? filteredFonts[0];
  const inspectedFamily = inspectedFont?.cssFamily ?? (value || '"EB Garamond", Garamond, serif');
  const inspectedName =
    inspectedFont?.name ?? (value ? value.split(',')[0].replace(/["']/g, '') : 'EB Garamond');
  const isPreviewingOther = Boolean(
    previewFont && (!activeFont || previewFont.cssFamily !== activeFont.cssFamily)
  );

  return (
    <div className="space-y-2.5">
      {/* Zone d'aperçu en direct */}
      <div
        aria-label="Aperçu typographique"
        className="p-2.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface)] space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="font-semibold text-[11.5px] truncate text-[var(--bs-text)]">
              {inspectedName}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {inspectedFont && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--bs-surface-alt)] text-[9.5px] font-medium text-[var(--bs-muted)] border border-[var(--bs-border)]">
                {SHORT_CATEGORY_LABELS[inspectedFont.category]}
              </span>
            )}
            <span
              className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold ${
                isPreviewingOther
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                  : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-200'
              }`}
            >
              {isPreviewingOther ? 'Aperçu' : 'Active'}
            </span>
          </div>
        </div>

        <div
          data-testid="google-font-specimen-box"
          style={{
            fontFamily: inspectedFamily,
            fontWeight: previewBold ? 700 : 400,
            fontStyle: previewItalic ? 'italic' : 'normal',
            fontSize: `${previewSizePx}px`,
            lineHeight: 1.35,
          }}
          className="min-h-[54px] px-2.5 py-2 rounded-lg border border-dashed border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/50 text-[var(--bs-text)] break-words transition-all"
        >
          <div>{specimenText.trim() || DEFAULT_SPECIMEN}</div>
          <div className="text-[11px] opacity-70 mt-1">
            Aa Bb Cc Dd Éé Àà 0123456789
          </div>
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <input
            type="text"
            aria-label="Texte d'aperçu typographique"
            value={specimenText}
            onChange={(e) => setSpecimenText(e.target.value)}
            placeholder="Texte de test…"
            className="flex-1 min-w-0 px-2 py-1 rounded-md border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[10.5px] outline-none focus:border-blue-500"
          />
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewBold((b) => !b)}
              title="Tester en gras"
              aria-label="Prévisualiser en gras"
              className={`w-6 h-6 rounded border text-[10px] font-bold transition ${
                previewBold
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[var(--bs-text)]'
              }`}
            >
              G
            </button>
            <button
              type="button"
              onClick={() => setPreviewItalic((i) => !i)}
              title="Tester en italique"
              aria-label="Prévisualiser en italique"
              className={`w-6 h-6 rounded border text-[10px] italic font-serif transition ${
                previewItalic
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[var(--bs-text)]'
              }`}
            >
              I
            </button>
            {([13, 16, 20] as const).map((sz, idx) => (
              <button
                key={sz}
                type="button"
                onClick={() => setPreviewSizePx(sz)}
                title={`Taille d'aperçu ${sz}px`}
                className={`px-1.5 h-6 rounded border text-[9.5px] font-semibold transition ${
                  previewSizePx === sz
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[var(--bs-muted)]'
                }`}
              >
                {idx === 0 ? 'S' : idx === 1 ? 'M' : 'L'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Recherche + Catégories */}
      <div className="space-y-1.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-[var(--bs-muted)] pointer-events-none" />
          <input
            type="search"
            aria-label="Rechercher une police Google Fonts"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une police Google…"
            className="w-full pl-7 pr-7 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px] outline-none focus:border-blue-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Effacer la recherche typographique"
              className="absolute right-2 top-1.5 p-0.5 rounded text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Catégories Google Fonts">
          {CATEGORY_TABS.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium border transition ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] hover:text-[var(--bs-text)] hover:border-blue-400'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Liste visuelle des polices Google Fonts (index.html) */}
      <div
        role="listbox"
        aria-label="Liste des polices Google Fonts"
        onMouseLeave={() => setPreviewFont(null)}
        className={`${
          compact ? 'max-h-52' : 'max-h-[340px]'
        } overflow-y-auto space-y-1 pr-0.5 rounded-xl border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]/40 p-1.5`}
      >
        {filteredFonts.length === 0 ? (
          <div className="py-6 text-center text-[11px] text-[var(--bs-muted)]">
            Aucune police Google Font ne correspond à « {query} ».
          </div>
        ) : (
          filteredFonts.map((font) => {
            const isActive =
              activeFont?.cssFamily === font.cssFamily || value === font.cssFamily;
            return (
              <button
                key={font.name}
                type="button"
                role="option"
                aria-selected={isActive}
                disabled={disabled}
                onMouseEnter={() => setPreviewFont(font)}
                onFocus={() => setPreviewFont(font)}
                onClick={() => {
                  if (disabled) return;
                  onSelect(font.cssFamily);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-lg border transition flex items-center justify-between gap-2 disabled:opacity-50 ${
                  isActive
                    ? 'border-blue-600 bg-blue-50/90 dark:bg-blue-950/40 shadow-2xs'
                    : 'border-transparent bg-[var(--bs-surface)]/80 hover:border-blue-400 hover:bg-[var(--bs-surface)]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      style={{ fontFamily: font.cssFamily }}
                      className="text-[13px] font-medium truncate text-[var(--bs-text)]"
                    >
                      {font.name}
                    </span>
                  </div>
                  <div
                    style={{ fontFamily: font.cssFamily }}
                    className="text-[11px] text-[var(--bs-muted)] truncate mt-0.5"
                  >
                    Aa Bb Cc · L’art typographique
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-[var(--bs-surface-alt)] text-[var(--bs-muted)] border border-[var(--bs-border)]">
                    {SHORT_CATEGORY_LABELS[font.category]}
                  </span>
                  {isActive && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
