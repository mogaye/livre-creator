import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import type {
  EditorialBorderVariant,
  EditorialShadowVariant,
  EditorialShapeVariant,
  EditorialStyleOverrides,
  EditorialZoneItem,
} from '../../core/model/types';
import {
  DEFAULT_EDITORIAL_PALETTES,
  loadEditorialLibraryState,
  saveUserModelPreset,
  saveUserPalette,
  type UserPalettePreset,
} from '../../core/storage/editorialLibraryStorage';
import { THEMES } from '../../core/themes/themes';
import { filterIcons, getLucideIconComponent } from '../../core/editorial/iconLibrary';
import { createNextZoneForCallout, getZonesUiMeta } from '../../core/editorial/editorialZones';
import { FontSelect } from '../components/FontSelect';
import type { EditorialModelVariant } from '../../core/editorial/editorialLibraryCatalog';

// Conversion helpers HEX <-> RGB <-> HSL
function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function normalizeHex(input: string, fallback = '#2563EB'): string {
  const clean = input.trim().replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex(hex);
  return {
    r: Number.parseInt(norm.slice(1, 3), 16),
    g: Number.parseInt(norm.slice(3, 5), 16),
    b: Number.parseInt(norm.slice(5, 7), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toH = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360 / 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  if (sn === 0) {
    const val = Math.round(ln * 255);
    return rgbToHex(val, val, val);
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return rgbToHex(
    hue2rgb(p, q, hn + 1 / 3) * 255,
    hue2rgb(p, q, hn) * 255,
    hue2rgb(p, q, hn - 1 / 3) * 255
  );
}

type ColorTargetKey =
  | 'primaryColor'
  | 'secondaryColor'
  | 'bgColor'
  | 'titleColor'
  | 'textColor'
  | 'borderColor'
  | 'accentColor'
  | 'iconColor';

const COLOR_TARGETS: { key: ColorTargetKey; label: string; fallback: string }[] = [
  { key: 'primaryColor', label: 'Principale', fallback: '#2563EB' },
  { key: 'secondaryColor', label: 'Secondaire', fallback: '#64748B' },
  { key: 'bgColor', label: 'Fond', fallback: '#EFF6FF' },
  { key: 'titleColor', label: 'Titre', fallback: '#FFFFFF' },
  { key: 'textColor', label: 'Texte', fallback: '#1E293B' },
  { key: 'borderColor', label: 'Bordure', fallback: '#2563EB' },
  { key: 'accentColor', label: 'Accent', fallback: '#0EA5E9' },
  { key: 'iconColor', label: 'Icône', fallback: '#2563EB' },
];

export const SHAPE_VARIANTS: { id: EditorialShapeVariant; label: string }[] = [
  { id: 'rounded-rect', label: 'Rect. arrondi' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'card', label: 'Carte' },
  { id: 'pill', label: 'Pilule' },
  { id: 'ellipse', label: 'Ovale' },
  { id: 'asymmetric', label: 'Asymétrique' },
  { id: 'banner', label: 'Bandeau' },
  { id: 'ribbon', label: 'Ruban' },
  { id: 'tab', label: 'Onglet' },
  { id: 'sidebar', label: 'Barre latérale' },
];

export const BORDER_VARIANTS: { id: EditorialBorderVariant; label: string }[] = [
  { id: 'none', label: 'Sans bordure' },
  { id: 'thin', label: 'Fine' },
  { id: 'thick', label: 'Épaisse' },
  { id: 'double', label: 'Double' },
  { id: 'dotted', label: 'Pointillée' },
  { id: 'dashed', label: 'Tirets' },
  { id: 'left', label: 'Gauche seule' },
  { id: 'right', label: 'Droite seule' },
  { id: 'top', label: 'Haut seul' },
  { id: 'bottom', label: 'Bas seul' },
];

export const SHADOW_VARIANTS: { id: EditorialShadowVariant; label: string }[] = [
  { id: 'none', label: 'Aucune' },
  { id: 'light', label: 'Légère' },
  { id: 'medium', label: 'Moyenne' },
  { id: 'strong', label: 'Forte' },
  { id: 'inner', label: 'Intérieure' },
];

export const EditorialPreCustomizePanel: React.FC<{
  model: EditorialModelVariant;
  overrides: EditorialStyleOverrides;
  customTitle: string;
  customBody: string;
  customZones?: EditorialZoneItem[];
  onChangeOverrides: (next: EditorialStyleOverrides) => void;
  onChangeTitle: (title: string) => void;
  onChangeBody: (body: string) => void;
  onChangeZones?: (zones: EditorialZoneItem[]) => void;
  onReset: () => void;
  onSavedPreset: (name: string) => void;
}> = ({
  model,
  overrides,
  customTitle,
  customBody,
  customZones,
  onChangeOverrides,
  onChangeTitle,
  onChangeBody,
  onChangeZones,
  onReset,
  onSavedPreset,
}) => {
  const [subTab, setSubTab] = useState<'colors' | 'structure' | 'typo' | 'decor'>('colors');
  const [colorTarget, setColorTarget] = useState<ColorTargetKey>('primaryColor');
  const [hexDraft, setHexDraft] = useState<string>('');
  const [iconQuery, setIconQuery] = useState('');
  const [newPresetName, setNewPresetName] = useState(`${model.name} (Perso)`);
  const [palettes, setPalettes] = useState<UserPalettePreset[]>(() => loadEditorialLibraryState().userPalettes);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeFallback = COLOR_TARGETS.find((c) => c.key === colorTarget)?.fallback || model.accentColor;
  const activeHex = normalizeHex(
    (overrides[colorTarget] as string | undefined) || (colorTarget === 'primaryColor' ? model.accentColor : activeFallback),
    activeFallback
  );
  const rgb = hexToRgb(activeHex);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

  const patch = (partial: Partial<EditorialStyleOverrides>) => {
    onChangeOverrides({ ...overrides, ...partial });
  };

  const setColorHex = (hex: string) => {
    const clean = normalizeHex(hex, activeHex);
    patch({ [colorTarget]: clean } as Partial<EditorialStyleOverrides>);
  };

  const iconCandidates = useMemo(() => filterIcons(iconQuery, 'all').slice(0, 18), [iconQuery]);

  const effectiveZones = customZones ?? model.zones ?? [];
  const zonesUiMeta = useMemo(
    () =>
      getZonesUiMeta(
        {
          componentId: model.componentId,
          title: customTitle.trim() || model.defaultTitle,
          layoutVariant: model.layoutVariant,
          columns: model.columns,
        },
        effectiveZones
      ),
    [model.componentId, model.defaultTitle, model.layoutVariant, model.columns, customTitle, effectiveZones]
  );

  const handleSaveAsNewModel = () => {
    const finalName = newPresetName.trim() || `${model.name} (Perso)`;
    saveUserModelPreset({
      id: `usr_mod_${Date.now()}`,
      componentId: model.componentId,
      variant: model.variant,
      name: finalName,
      description: model.description || `Modèle personnalisé basé sur ${model.name}`,
      stylePreset: model.stylePreset,
      layoutVariant: model.layoutVariant,
      defaultTitle: customTitle.trim() || model.defaultTitle,
      starterText: customBody.trim() || model.starterText,
      zones: effectiveZones.length > 0 ? effectiveZones : model.zones,
      columns: model.columns,
      styleOverrides: {
        ...overrides,
        primaryColor: overrides.primaryColor || model.accentColor,
      },
      createdAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
    onSavedPreset(finalName);
  };

  const handleSaveCurrentPalette = () => {
    const nextPalette: UserPalettePreset = {
      id: `pal_${Date.now()}`,
      name: `Palette ${palettes.length + 1}`,
      primary: overrides.primaryColor || model.accentColor,
      secondary: overrides.secondaryColor || model.accentColor,
      bgColor: overrides.bgColor || '#FFFFFF',
      textColor: overrides.textColor || '#1E293B',
      accentColor: overrides.accentColor || model.accentColor,
    };
    const nextState = saveUserPalette(nextPalette);
    setPalettes(nextState.userPalettes);
  };

  return (
    <div className="rounded-[8px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--bs-border)]">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-blue-600" />
          <span className="text-xs font-bold text-[var(--bs-text)]">
            Personnaliser avant insertion — {model.name}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onReset}
            className="px-2 py-1 rounded-[5px] border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[11px] font-medium hover:border-blue-500 flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Réinitialiser
          </button>
        </div>
      </div>

      {/* Sous-onglets de personnalisation */}
      <div className="flex flex-wrap gap-1">
        {(
          [
            ['colors', 'Couleurs & Palettes'],
            ['structure', 'Forme, Bordures & Ombres'],
            ['typo', 'Typographie & Espacements'],
            ['decor', 'Icônes, Badges & Thèmes'],
          ] as const
        ).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition ${
              subTab === id
                ? 'bg-blue-600 text-white'
                : 'bg-[var(--bs-surface)] border border-[var(--bs-border)] text-[var(--bs-text)] hover:border-blue-400'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {subTab === 'colors' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11px]">
          <div className="space-y-2 p-2.5 rounded-[7px] bg-[var(--bs-surface)] border border-[var(--bs-border)]">
            <div className="font-semibold text-[var(--bs-muted)] uppercase text-[10px]">
              Élément ciblé (couleurs indépendantes)
            </div>
            <div className="grid grid-cols-4 gap-1">
              {COLOR_TARGETS.map((ct) => {
                const col = (overrides[ct.key] as string | undefined) || ct.fallback;
                return (
                  <button
                    key={ct.key}
                    type="button"
                    onClick={() => {
                      setColorTarget(ct.key);
                      setHexDraft('');
                    }}
                    className={`px-1.5 py-1 rounded-[5px] border text-[10.5px] flex items-center gap-1 truncate ${
                      colorTarget === ct.key
                        ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                        : 'border-[var(--bs-border)]'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15" style={{ backgroundColor: col }} />
                    <span className="truncate">{ct.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="color"
                aria-label="Sélecteur couleur avancé"
                value={activeHex}
                onChange={(e) => setColorHex(e.target.value)}
                className="w-8 h-7 border border-[var(--bs-border)] rounded bg-transparent cursor-pointer shrink-0"
              />
              <label className="flex items-center gap-1 flex-1">
                <span className="text-[var(--bs-muted)] font-semibold">HEX</span>
                <input
                  type="text"
                  aria-label="Code HEX couleur"
                  value={hexDraft || activeHex}
                  onChange={(e) => {
                    setHexDraft(e.target.value);
                    if (/^#?[0-9a-fA-F]{6}$/.test(e.target.value.trim())) {
                      setColorHex(e.target.value);
                    }
                  }}
                  onBlur={() => setHexDraft('')}
                  className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] font-mono text-[11px]"
                />
              </label>
            </div>

            {/* RGB */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['R', rgb.r, (v: number) => rgbToHex(v, rgb.g, rgb.b)],
                  ['G', rgb.g, (v: number) => rgbToHex(rgb.r, v, rgb.b)],
                  ['B', rgb.b, (v: number) => rgbToHex(rgb.r, rgb.g, v)],
                ] as const
              ).map(([lbl, val, fn]) => (
                <label key={lbl} className="flex items-center justify-between px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                  <span className="font-bold text-[var(--bs-muted)]">{lbl}</span>
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={val}
                    onChange={(e) => setColorHex(fn(Number(e.target.value) || 0))}
                    className="w-11 text-right bg-transparent outline-none font-mono"
                  />
                </label>
              ))}
            </div>

            {/* HSL */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['H°', hsl.h, 360, (v: number) => hslToHex(v, hsl.s, hsl.l)],
                  ['S%', hsl.s, 100, (v: number) => hslToHex(hsl.h, v, hsl.l)],
                  ['L%', hsl.l, 100, (v: number) => hslToHex(hsl.h, hsl.s, v)],
                ] as const
              ).map(([lbl, val, maxVal, fn]) => (
                <label key={lbl} className="flex items-center justify-between px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]">
                  <span className="font-bold text-[var(--bs-muted)]">{lbl}</span>
                  <input
                    type="number"
                    min={0}
                    max={maxVal}
                    value={val}
                    onChange={(e) => setColorHex(fn(Number(e.target.value) || 0))}
                    className="w-11 text-right bg-transparent outline-none font-mono"
                  />
                </label>
              ))}
            </div>

            <label className="block pt-1">
              <div className="flex justify-between">
                <span>Opacité du fond</span>
                <span className="font-semibold">{Math.round((overrides.bgOpacity ?? 1) * 100)} %</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={Math.round((overrides.bgOpacity ?? 1) * 100)}
                onChange={(e) => patch({ bgOpacity: Number(e.target.value) / 100 })}
                className="w-full"
              />
            </label>
          </div>

          <div className="space-y-2 p-2.5 rounded-[7px] bg-[var(--bs-surface)] border border-[var(--bs-border)]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[var(--bs-muted)] uppercase text-[10px]">
                Palettes harmonieuses &amp; Dégradés
              </span>
              <button
                type="button"
                onClick={handleSaveCurrentPalette}
                className="text-[10.5px] text-blue-600 hover:text-blue-700 dark:hover:text-blue-400 transition-colors font-semibold"
              >
                + Enregistrer palette
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(palettes.length > 0 ? palettes : DEFAULT_EDITORIAL_PALETTES).slice(0, 6).map((pal) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() =>
                    patch({
                      primaryColor: pal.primary,
                      secondaryColor: pal.secondary,
                      bgColor: pal.bgColor,
                      textColor: pal.textColor,
                      accentColor: pal.accentColor,
                      borderColor: pal.primary,
                      iconColor: pal.primary,
                    })
                  }
                  className="px-2 py-1.5 rounded-[5px] border border-[var(--bs-border)] hover:border-blue-500 flex items-center justify-between gap-1 text-left"
                >
                  <span className="truncate font-medium">{pal.name}</span>
                  <span className="flex items-center shrink-0">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pal.primary }} />
                    <span className="w-2.5 h-2.5 rounded-full -ml-1 border border-white" style={{ backgroundColor: pal.accentColor }} />
                  </span>
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-[var(--bs-border)] space-y-1.5">
              <label className="flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(overrides.gradientEnabled)}
                  onChange={(e) =>
                    patch({
                      gradientEnabled: e.target.checked,
                      gradientFrom: overrides.gradientFrom || '#EFF6FF',
                      gradientTo: overrides.gradientTo || '#DBEAFE',
                      gradientAngleDeg: overrides.gradientAngleDeg ?? 135,
                    })
                  }
                />
                Activer un dégradé de fond
              </label>
              {overrides.gradientEnabled && (
                <div className="grid grid-cols-3 gap-1.5 items-center">
                  <label className="flex items-center gap-1">
                    <span>De</span>
                    <input
                      type="color"
                      value={overrides.gradientFrom || '#EFF6FF'}
                      onChange={(e) => patch({ gradientFrom: e.target.value })}
                      className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    <span>À</span>
                    <input
                      type="color"
                      value={overrides.gradientTo || '#DBEAFE'}
                      onChange={(e) => patch({ gradientTo: e.target.value })}
                      className="w-6 h-5 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    <span>°</span>
                    <input
                      type="number"
                      min={0}
                      max={360}
                      value={overrides.gradientAngleDeg ?? 135}
                      onChange={(e) => patch({ gradientAngleDeg: Number(e.target.value) || 135 })}
                      className="w-12 px-1 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'structure' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-[11px]">
          <div className="p-2.5 rounded-[7px] bg-[var(--bs-surface)] border border-[var(--bs-border)] space-y-1.5">
            <div className="font-semibold text-[10px] uppercase text-[var(--bs-muted)]">Forme du conteneur</div>
            <div className="grid grid-cols-2 gap-1">
              {SHAPE_VARIANTS.map((sv) => (
                <button
                  key={sv.id}
                  type="button"
                  onClick={() => patch({ shapeVariant: sv.id })}
                  className={`px-2 py-1 rounded-[5px] border text-left truncate ${
                    overrides.shapeVariant === sv.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                      : 'border-[var(--bs-border)]'
                  }`}
                >
                  {sv.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2.5 rounded-[7px] bg-[var(--bs-surface)] border border-[var(--bs-border)] space-y-1.5">
            <div className="font-semibold text-[10px] uppercase text-[var(--bs-muted)]">Bordures</div>
            <div className="grid grid-cols-2 gap-1">
              {BORDER_VARIANTS.map((bv) => (
                <button
                  key={bv.id}
                  type="button"
                  onClick={() => patch({ borderVariant: bv.id })}
                  className={`px-2 py-1 rounded-[5px] border text-left truncate ${
                    overrides.borderVariant === bv.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                      : 'border-[var(--bs-border)]'
                  }`}
                >
                  {bv.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2.5 rounded-[7px] bg-[var(--bs-surface)] border border-[var(--bs-border)] space-y-2">
            <div className="font-semibold text-[10px] uppercase text-[var(--bs-muted)]">Ombre &amp; Effets</div>
            <div className="grid grid-cols-2 gap-1">
              {SHADOW_VARIANTS.map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => patch({ shadowVariant: sh.id })}
                  className={`px-2 py-1 rounded-[5px] border text-left truncate ${
                    overrides.shadowVariant === sh.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                      : 'border-[var(--bs-border)]'
                  }`}
                >
                  {sh.label}
                </button>
              ))}
            </div>
            <label className="block">
              <span className="text-[10px] uppercase font-semibold text-[var(--bs-muted)]">Texture / Motif</span>
              <select
                value={overrides.decorationPattern ?? 'none'}
                onChange={(e) =>
                  patch({ decorationPattern: e.target.value as EditorialStyleOverrides['decorationPattern'] })
                }
                className="w-full mt-1 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
              >
                <option value="none">Uni (sans motif)</option>
                <option value="dots">Points légers</option>
                <option value="grid">Quadrillage fin</option>
                <option value="stripes">Hachures diagonales</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {subTab === 'typo' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11px]">
          <div className="p-2.5 rounded-[7px] bg-[var(--bs-surface)] border border-[var(--bs-border)] space-y-2">
            <div className="font-semibold text-[10px] uppercase text-[var(--bs-muted)] flex items-center gap-1">
              <Type className="w-3 h-3" /> Contenu &amp; Polices
            </div>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder={`Titre (défaut : ${model.defaultTitle})`}
              className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
            />
            <textarea
              rows={2}
              value={customBody}
              onChange={(e) => onChangeBody(e.target.value)}
              placeholder={model.starterText}
              className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] resize-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] text-[var(--bs-muted)]">Police titre</span>
                <FontSelect
                  value={overrides.titleFont || 'Merriweather'}
                  onChange={(f) => patch({ titleFont: f })}
                  className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-[var(--bs-muted)]">Police corps</span>
                <FontSelect
                  value={overrides.bodyFont || 'Open Sans'}
                  onChange={(f) => patch({ bodyFont: f })}
                  className="w-full mt-0.5 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-[11px]"
                />
              </label>
            </div>
            {onChangeZones && (effectiveZones.length > 0 || model.layoutVariant !== 'standard') && (
              <div className="pt-2 border-t border-[var(--bs-border)] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase text-[var(--bs-muted)]">
                    {zonesUiMeta.sectionLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextZone = createNextZoneForCallout(
                        {
                          componentId: model.componentId,
                          title: customTitle.trim() || model.defaultTitle,
                          layoutVariant: model.layoutVariant,
                          columns: model.columns,
                        },
                        effectiveZones
                      );
                      onChangeZones([...effectiveZones, nextZone]);
                    }}
                    className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-semibold flex items-center gap-1 hover:bg-blue-700"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{zonesUiMeta.addLabel}</span>
                  </button>
                </div>
                <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                  {effectiveZones.map((z, idx) => (
                    <div key={z.id || idx} className="flex items-center gap-1">
                      <input
                        value={z.label ?? ''}
                        onChange={(e) =>
                          onChangeZones(
                            effectiveZones.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            )
                          )
                        }
                        placeholder={String(idx + 1)}
                        className="w-16 px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] font-semibold"
                      />
                      <input
                        value={z.content}
                        onChange={(e) =>
                          onChangeZones(
                            effectiveZones.map((item, i) =>
                              i === idx ? { ...item, content: e.target.value } : item
                            )
                          )
                        }
                        placeholder={`${zonesUiMeta.itemSingular}…`}
                        className="flex-1 min-w-0 px-1.5 py-0.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                      <button
                        type="button"
                        onClick={() => onChangeZones(effectiveZones.filter((_, i) => i !== idx))}
                        title="Supprimer"
                        className="p-0.5 rounded text-red-600 hover:bg-red-50 shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-2.5 rounded-[7px] bg-[var(--bs-surface)] border border-[var(--bs-border)] space-y-2">
            <div className="font-semibold text-[10px] uppercase text-[var(--bs-muted)]">
              Paramètres typographiques &amp; marges
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <label className="block">
                <span className="text-[10px] text-[var(--bs-muted)]">Taille (pt)</span>
                <input
                  type="number"
                  min={7}
                  max={24}
                  value={overrides.fontSizePt ?? 10}
                  onChange={(e) => patch({ fontSizePt: Number(e.target.value) || 10 })}
                  className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-[var(--bs-muted)]">Interligne</span>
                <input
                  type="number"
                  min={1}
                  max={2.4}
                  step={0.05}
                  value={overrides.lineHeight ?? 1.4}
                  onChange={(e) => patch({ lineHeight: Number(e.target.value) || 1.4 })}
                  className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-[var(--bs-muted)]">Marge int. (mm)</span>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={overrides.paddingMm ?? 3}
                  onChange={(e) => patch({ paddingMm: Number(e.target.value) || 3 })}
                  className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['left', 'center', 'right', 'justify'] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  onClick={() => patch({ align: al })}
                  className={`px-2 py-1 rounded border capitalize ${
                    (overrides.align ?? 'left') === al
                      ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                      : 'border-[var(--bs-border)]'
                  }`}
                >
                  {al === 'left' ? 'Gauche' : al === 'center' ? 'Centré' : al === 'right' ? 'Droite' : 'Justifié'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => patch({ italic: !overrides.italic })}
                className={`px-2 py-1 rounded border italic ${
                  overrides.italic ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold' : 'border-[var(--bs-border)]'
                }`}
              >
                Italique
              </button>
              <button
                type="button"
                onClick={() => patch({ uppercase: !overrides.uppercase })}
                className={`px-2 py-1 rounded border ${
                  overrides.uppercase ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold' : 'border-[var(--bs-border)]'
                }`}
              >
                MAJ
              </button>
              <button
                type="button"
                onClick={() => patch({ smallCaps: !overrides.smallCaps })}
                className={`px-2 py-1 rounded border ${
                  overrides.smallCaps ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold' : 'border-[var(--bs-border)]'
                }`}
              >
                Petites cap.
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'decor' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11px]">
          <div className="p-2.5 rounded-[7px] bg-[var(--bs-surface)] border border-[var(--bs-border)] space-y-2">
            <div className="font-semibold text-[10px] uppercase text-[var(--bs-muted)]">
              Numéro, Badge &amp; Icône
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={overrides.numberLabel ?? ''}
                onChange={(e) => patch({ numberLabel: e.target.value })}
                placeholder="Numéro (ex. 01, Fig. 2)"
                className="px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
              />
              <input
                type="text"
                value={overrides.badgeText ?? ''}
                onChange={(e) => patch({ badgeText: e.target.value })}
                placeholder="Badge (ex. ESSENTIEL)"
                className="px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
              />
            </div>
            <input
              type="search"
              value={iconQuery}
              onChange={(e) => setIconQuery(e.target.value)}
              placeholder="Filtrer icône (livre, étoile, science…)"
              className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
            />
            <div className="grid grid-cols-9 gap-1">
              {iconCandidates.map((ic) => {
                const IconComp = getLucideIconComponent(ic.name);
                const selected = overrides.iconName === ic.name;
                return (
                  <button
                    key={ic.name}
                    type="button"
                    onClick={() => patch({ iconName: ic.name })}
                    title={ic.name}
                    className={`aspect-square rounded border flex items-center justify-center ${
                      selected ? 'border-blue-600 bg-blue-50 text-blue-600' : 'border-[var(--bs-border)] hover:border-blue-400'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-2.5 rounded-[7px] bg-[var(--bs-surface)] border border-[var(--bs-border)] space-y-2">
            <div className="font-semibold text-[10px] uppercase text-[var(--bs-muted)] flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Thème éditorial rapide
            </div>
            <div className="grid grid-cols-2 gap-1 max-h-36 overflow-y-auto pr-1">
              {THEMES.map((th) => (
                <button
                  key={th.id}
                  type="button"
                  onClick={() =>
                    patch({
                      primaryColor: th.palette.primary,
                      secondaryColor: th.palette.secondary,
                      accentColor: th.palette.accent,
                      bgColor: th.palette.mutedSurface,
                      textColor: th.palette.text,
                      borderColor: th.palette.border,
                      titleFont: th.headingFont,
                      bodyFont: th.bodyFont,
                    })
                  }
                  className="px-2 py-1 rounded-[5px] border border-[var(--bs-border)] hover:border-blue-500 flex items-center justify-between gap-1 text-left"
                >
                  <span className="truncate">{th.name}</span>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: th.palette.primary }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Enregistrer comme nouveau modèle personnel sans écraser les modèles officiels */}
      <div className="pt-2 border-t border-[var(--bs-border)] flex flex-wrap items-center gap-2">
        <input
          type="text"
          aria-label="Nom du nouveau modèle personnalisé"
          value={newPresetName}
          onChange={(e) => setNewPresetName(e.target.value)}
          placeholder="Nom de votre nouveau modèle…"
          className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-[6px] border border-[var(--bs-border)] bg-[var(--bs-surface)] text-xs"
        />
        <button
          type="button"
          onClick={handleSaveAsNewModel}
          className="px-3 py-1.5 rounded-[6px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
        >
          {savedNotice ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
          <span>{savedNotice ? 'Modèle enregistré !' : 'Enregistrer comme nouveau modèle'}</span>
        </button>
      </div>
    </div>
  );
};
