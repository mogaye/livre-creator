import React from 'react';
import {
  EDITORIAL_FONTS,
  FONT_CATEGORY_LABELS,
  filterEditorialFonts,
  type FontCategory,
  type FontOption,
} from '../../core/themes/themes';

const CATEGORY_ORDER: FontCategory[] = [
  'serif',
  'sans-serif',
  'display',
  'handwriting',
  'monospace',
];

interface FontSelectProps {
  value: string;
  onChange: (cssFamily: string) => void;
  query?: string;
  category?: FontCategory | 'all';
  className?: string;
  ariaLabel?: string;
  includeDefaultOption?: boolean;
  defaultOptionLabel?: string;
}

export const FontSelect: React.FC<FontSelectProps> = ({
  value,
  onChange,
  query = '',
  category = 'all',
  className = '',
  ariaLabel = 'Police typographique',
  includeDefaultOption = false,
  defaultOptionLabel = 'Police du thème actif',
}) => {
  const filtered = filterEditorialFonts(query, category);

  const grouped = CATEGORY_ORDER.map((cat) => ({
    category: cat,
    label: FONT_CATEGORY_LABELS[cat],
    fonts: filtered.filter((f) => f.category === cat),
  })).filter((g) => g.fonts.length > 0);

  const hasExactValue =
    value === '' || EDITORIAL_FONTS.some((f: FontOption) => f.cssFamily === value);

  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={value ? { fontFamily: value } : undefined}
      className={className}
    >
      {includeDefaultOption && <option value="">{defaultOptionLabel}</option>}
      {!hasExactValue && value && (
        <option value={value} style={{ fontFamily: value }}>
          {value.split(',')[0].replace(/["']/g, '')}
        </option>
      )}
      {grouped.length === 0 ? (
        <option value={value} disabled>
          Aucune police trouvée
        </option>
      ) : (
        grouped.map((group) => (
          <optgroup key={group.category} label={group.label}>
            {group.fonts.map((f) => (
              <option key={f.name} value={f.cssFamily} style={{ fontFamily: f.cssFamily }}>
                {f.name}
                {f.source === 'google' ? ' · Google' : ''}
              </option>
            ))}
          </optgroup>
        ))
      )}
    </select>
  );
};
