import React, { useRef } from 'react';
import { BookOpen, Image as ImageIcon, X } from 'lucide-react';
import { calculateSpineWidthMm } from '../../core/layout/units';
import { BarcodeSvgRenderer } from '../components/ElementRenderers';
import { useBookStudio } from '../../state/useBookStudio';

const COVER_PRESETS = [
  { id: 'editorial-classic', name: 'Éditorial Classique', bg: '#1E3A5F', accent: '#D97706', text: '#FFFFFF' },
  { id: 'modern-sky', name: 'Manuel Moderne', bg: '#0F172A', accent: '#38BDF8', text: '#FFFFFF' },
  { id: 'ivory-literary', name: 'Littéraire Ivoire', bg: '#F7F2EC', accent: '#991B1B', text: '#1C1917' },
  { id: 'emerald-science', name: 'Scientifique Sauge', bg: '#14532D', accent: '#FACC15', text: '#FFFFFF' },
];

export const CoverStudio: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { doc, layout, mutateDoc, showToast } = useBookStudio();
  const imgRef = useRef<HTMLInputElement | null>(null);

  const spineMm = calculateSpineWidthMm(layout.pages.length, doc.cover.paperWeightGsm, doc.cover.coverType);
  const pageW = layout.pages[0]?.widthMm ?? 210;
  const pageH = layout.pages[0]?.heightMm ?? 297;
  const totalFlatW = Number((pageW * 2 + spineMm + 6).toFixed(1));

  const updateCover = (patch: Partial<typeof doc.cover>, label = 'Modification couverture') => {
    mutateDoc((prev) => ({ ...prev, cover: { ...prev.cover, ...patch } }), label);
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateCover({ coverImageSrc: String(reader.result || '') }, 'Image de couverture');
      showToast('Image de couverture mise à jour');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-6">
      <input ref={imgRef} type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />

      <div className="w-full max-w-6xl max-h-[92vh] rounded-3xl border border-[var(--bs-border)] bg-[var(--bs-surface)] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-7 py-4.5 border-b border-[var(--bs-border)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold">Studio de Couverture à plat</h2>
              <p className="text-xs text-[var(--bs-muted)] mt-0.5">
                4e de couverture + Dos calculé ({spineMm} mm pour {layout.pages.length} p.) + 1re de couverture · Total avec fonds perdus : {totalFlatW} × {pageH + 6} mm
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-[var(--bs-surface-alt)] transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* Aperçu à plat : 4e + Dos + 1re */}
          <div className="lg:col-span-8 bg-[var(--bs-canvas)] p-8 flex items-center justify-center overflow-auto">
            <div className="relative p-3 border border-dashed border-rose-500/70 bg-white/30">
              <span className="absolute -top-4 left-2 text-[10px] font-semibold text-rose-600">
                Zone fond perdu 3 mm + traits de coupe
              </span>
              <div
                style={{
                  backgroundColor: doc.cover.bgColor,
                  color: doc.cover.textColor,
                }}
                className="flex shadow-2xl rounded-xs overflow-hidden border border-black/15"
              >
                {/* 4e de couverture */}
                <div className="w-56 sm:w-64 h-[370px] p-5 flex flex-col justify-between border-r border-dashed border-white/25 relative">
                  <div>
                    <div
                      style={{ backgroundColor: doc.cover.accentColor }}
                      className="w-10 h-1 rounded-full mb-3"
                    />
                    <div className="text-[11px] font-bold uppercase tracking-wider opacity-75 mb-2">
                      À propos de l’ouvrage
                    </div>
                    <p className="text-[10.5px] leading-relaxed opacity-90 whitespace-pre-wrap">
                      {doc.cover.backBlurb}
                    </p>
                  </div>

                  <div className="flex items-end justify-between gap-3">
                    <div className="text-[9px] opacity-80">
                      <div className="font-bold">{doc.cover.publisher}</div>
                      <div>{doc.cover.editionLabel}</div>
                    </div>
                    <div className="w-28 h-12 shrink-0">
                      <BarcodeSvgRenderer isbn={doc.cover.isbn || '9782490123014'} showText />
                    </div>
                  </div>
                </div>

                {/* Dos du livre (tranche) */}
                <div
                  style={{ width: `${Math.max(24, Math.min(54, spineMm * 2.2))}px` }}
                  className="h-[370px] bg-black/15 border-r border-dashed border-white/25 flex flex-col items-center justify-between py-4 px-1 overflow-hidden"
                  title={`Largeur du dos calculée : ${spineMm} mm`}
                >
                  <span className="text-[8px] font-bold opacity-75">{spineMm}mm</span>
                  <span
                    style={{ writingMode: 'vertical-rl' }}
                    className="rotate-180 text-[10px] font-bold tracking-wide truncate max-h-[240px]"
                  >
                    {doc.cover.title} — {doc.cover.author}
                  </span>
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: doc.cover.accentColor }} />
                </div>

                {/* 1re de couverture */}
                <div className="w-56 sm:w-64 h-[370px] p-6 flex flex-col justify-between relative">
                  <div
                    style={{ backgroundColor: doc.cover.accentColor }}
                    className="h-1.5 w-full rounded-full"
                  />

                  {doc.cover.coverImageSrc && (
                    <img
                      src={doc.cover.coverImageSrc}
                      alt="Illustration couverture"
                      className="w-full h-32 object-cover rounded-lg my-2 shadow-md"
                    />
                  )}

                  <div className="my-auto space-y-2">
                    <div className="text-[9px] uppercase tracking-widest opacity-80">{doc.cover.editionLabel}</div>
                    <h3 className="text-xl font-extrabold leading-tight">{doc.cover.title}</h3>
                    {doc.cover.subtitle && <p className="text-xs opacity-85 leading-snug">{doc.cover.subtitle}</p>}
                  </div>

                  <div className="pt-3 border-t border-white/20 flex items-center justify-between text-xs">
                    <span className="font-bold">{doc.cover.author}</span>
                    <span className="text-[10px] opacity-80">{doc.cover.publisher}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Contrôles */}
          <div className="lg:col-span-4 border-l border-[var(--bs-border)] p-4 overflow-y-auto space-y-3 text-xs">
            <label className="flex items-center justify-between font-bold pb-2 border-b border-[var(--bs-border)]">
              <span>Inclure la couverture dans l’export PDF</span>
              <input
                type="checkbox"
                checked={doc.cover.enabled}
                onChange={(e) => updateCover({ enabled: e.target.checked })}
              />
            </label>

            <div>
              <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)] mb-1.5">Modèles de couverture</div>
              <div className="grid grid-cols-2 gap-1.5">
                {COVER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() =>
                      updateCover({
                        templateId: p.id,
                        bgColor: p.bg,
                        primaryColor: p.bg,
                        accentColor: p.accent,
                        textColor: p.text,
                      })
                    }
                    className="p-2 rounded-lg border border-[var(--bs-border)] hover:border-blue-500 text-left flex items-center gap-2"
                  >
                    <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: p.bg }} />
                    <span className="truncate font-semibold text-[11px]">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="font-semibold">Titre</span>
              <input
                value={doc.cover.title}
                onChange={(e) => updateCover({ title: e.target.value })}
                className="w-full mt-0.5 px-2.5 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
              />
            </label>
            <label className="block">
              <span className="font-semibold">Sous-titre</span>
              <input
                value={doc.cover.subtitle}
                onChange={(e) => updateCover({ subtitle: e.target.value })}
                className="w-full mt-0.5 px-2.5 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="font-semibold">Auteur</span>
                <input
                  value={doc.cover.author}
                  onChange={(e) => updateCover({ author: e.target.value })}
                  className="w-full mt-0.5 px-2.5 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Éditeur</span>
                <input
                  value={doc.cover.publisher}
                  onChange={(e) => updateCover({ publisher: e.target.value })}
                  className="w-full mt-0.5 px-2.5 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="font-semibold">ISBN-13</span>
                <input
                  value={doc.cover.isbn}
                  onChange={(e) => updateCover({ isbn: e.target.value })}
                  className="w-full mt-0.5 px-2.5 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Papier &amp; Reliure</span>
                <select
                  value={`${doc.cover.coverType}-${doc.cover.paperWeightGsm}`}
                  onChange={(e) => {
                    const [ct, gsm] = e.target.value.split('-');
                    updateCover({
                      coverType: ct as 'paperback' | 'hardcover',
                      paperWeightGsm: Number(gsm),
                    });
                  }}
                  className="w-full mt-0.5 px-2 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                >
                  <option value="paperback-80">Broché · 80 g/m²</option>
                  <option value="paperback-90">Broché · 90 g/m²</option>
                  <option value="paperback-115">Broché · 115 g/m²</option>
                  <option value="hardcover-100">Relié cartonné · 100 g/m²</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="font-semibold">Texte 4e de couverture</span>
              <textarea
                rows={4}
                value={doc.cover.backBlurb}
                onChange={(e) => updateCover({ backBlurb: e.target.value })}
                className="w-full mt-0.5 px-2.5 py-1.5 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col items-center p-1.5 rounded border border-[var(--bs-border)]">
                <span>Fond</span>
                <input
                  type="color"
                  value={doc.cover.bgColor}
                  onChange={(e) => updateCover({ bgColor: e.target.value })}
                  className="w-8 h-6 border-0 bg-transparent"
                />
              </label>
              <label className="flex flex-col items-center p-1.5 rounded border border-[var(--bs-border)]">
                <span>Accent</span>
                <input
                  type="color"
                  value={doc.cover.accentColor}
                  onChange={(e) => updateCover({ accentColor: e.target.value })}
                  className="w-8 h-6 border-0 bg-transparent"
                />
              </label>
              <label className="flex flex-col items-center p-1.5 rounded border border-[var(--bs-border)]">
                <span>Texte</span>
                <input
                  type="color"
                  value={doc.cover.textColor}
                  onChange={(e) => updateCover({ textColor: e.target.value })}
                  className="w-8 h-6 border-0 bg-transparent"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => imgRef.current?.click()}
                className="flex-1 py-2 rounded-lg border border-[var(--bs-border)] hover:border-blue-500 font-semibold flex items-center justify-center gap-1.5"
              >
                <ImageIcon className="w-3.5 h-3.5" /> Image couverture
              </button>
              {doc.cover.coverImageSrc && (
                <button
                  onClick={() => updateCover({ coverImageSrc: undefined })}
                  className="px-3 py-2 rounded-lg border border-rose-300 text-rose-600 font-semibold"
                >
                  Retirer
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
