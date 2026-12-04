import React, { useState } from 'react';
import { Plus, Sliders, X, ZoomIn, ZoomOut } from 'lucide-react';
import { CalloutCardRenderer } from '../components/ElementRenderers';
import type { EditorialModelVariant } from '../../core/editorial/editorialLibraryCatalog';
import type { EditorialStyleOverrides } from '../../core/model/types';

export const EditorialPreviewModal: React.FC<{
  model: EditorialModelVariant;
  title: string;
  bodyText: string;
  withBorder: boolean;
  overrides: EditorialStyleOverrides;
  onClose: () => void;
  onCustomize: () => void;
  onInsert: () => void;
}> = ({
  model,
  title,
  bodyText,
  withBorder,
  overrides,
  onClose,
  onCustomize,
  onInsert,
}) => {
  const [zoom, setZoom] = useState(1);

  return (
    <div
      className="no-print fixed inset-0 z-[60] bs-win-backdrop flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Aperçu détaillé : ${model.name}`}
    >
      <div className="bs-win-card rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--bs-border)] bs-win-header flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[var(--bs-text)] truncate">{model.name}</h3>
            <p className="text-[11px] text-[var(--bs-muted)] truncate">
              {model.styleLabel} · Disposition : {model.layoutVariant} · {model.columns} colonne(s)
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              title="Réduire l’aperçu"
              className="p-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-semibold tabular-nums w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              title="Agrandir l’aperçu"
              className="p-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface)]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’aperçu"
              className="p-1.5 rounded-lg hover:bg-[var(--bs-surface-alt)] text-[var(--bs-muted)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-8 bg-slate-100 dark:bg-slate-900/60 flex items-center justify-center">
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="w-full max-w-lg min-h-[160px] bg-white rounded-xl p-3 shadow-lg transition-transform"
          >
            <CalloutCardRenderer
              variant={model.variant}
              title={title}
              runs={[{ text: bodyText }]}
              stylePreset={model.stylePreset}
              color={overrides.primaryColor || model.accentColor}
              borderless={!withBorder}
              strokeColor={withBorder ? overrides.borderColor || overrides.primaryColor || model.accentColor : 'transparent'}
              strokeWidthPt={withBorder ? 1.5 : 0}
              layoutVariant={model.layoutVariant}
              zones={model.zones}
              columnsCount={model.columns}
              styleOverrides={{ ...model.styleOverrides, ...overrides }}
              footerNote={model.footerNote}
              referenceText={model.referenceText}
              fontSizePt={overrides.fontSizePt ?? 10}
              lineHeight={overrides.lineHeight ?? 1.4}
            />
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[var(--bs-border)] bg-[var(--bs-surface)] flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[var(--bs-muted)]">{model.description}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onCustomize();
              }}
              className="px-3 py-1.5 rounded-xl border border-[var(--bs-border)] hover:border-blue-500 text-xs font-semibold flex items-center gap-1.5"
            >
              <Sliders className="w-3.5 h-3.5" /> Personnaliser
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onInsert();
              }}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Insérer sur la page
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
