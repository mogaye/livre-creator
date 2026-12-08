import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Download,
  FileText,
  FileUp,
  Image as ImageIcon,
  Layers,
  ListOrdered,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type {
  BookIndexCustomEntry,
  BookStructureSettings,
  BookTocEntryOverride,
  CoverImageLayout,
  FrontMatterSectionKey,
} from '../../core/model/types';
import { createId } from '../../core/model/defaults';
import { calculateSpineWidthMm, clampZoom, MAX_ZOOM, MIN_ZOOM, ZOOM_STEP } from '../../core/layout/units';
import {
  BACK_COVER_PRESETS,
  COVER_TEMPLATES,
  FOREWORD_PRESETS,
  HOWTOUSE_PRESETS,
  INDEX_PRESETS,
  normalizeBookStructure,
  resolveIndexEntriesForDocument,
  resolveTocEntriesForDocument,
  TOC_TEMPLATES,
} from '../../core/editorial/coverPresets';
import { exportDocumentToPdfBytes, pdfBytesToBlob } from '../../core/export/pdfExporter';
import { analyzePdfBook } from '../../core/import/pdfBookAnalyzer';
import { getThemeById } from '../../core/themes/themes';
import { useBookStudio } from '../../state/useBookStudio';
import {
  BackCoverPreview,
  BookStructurePagePreview,
  FrontCoverPreview,
} from '../components/CoverRenderer';
import { FontSelect } from '../components/FontSelect';
import { GoogleFontBrowser } from '../components/GoogleFontBrowser';

type StudioTab = 'cover' | 'toc' | 'foreword' | 'howToUse' | 'index';
type CoverPreviewView = 'spread' | 'front' | 'back';

export const CoverStudio: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { doc, layout, mutateDoc, showToast } = useBookStudio();
  const frontImgRef = useRef<HTMLInputElement | null>(null);
  const backImgRef = useRef<HTMLInputElement | null>(null);
  const pdfImportRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<StudioTab>('cover');
  const [coverView, setCoverView] = useState<CoverPreviewView>('spread');
  const [previewZoom, setPreviewZoom] = useState(1);
  const [busyExport, setBusyExport] = useState(false);
  const [showCoverFontBrowser, setShowCoverFontBrowser] = useState(false);

  const struct = useMemo(() => normalizeBookStructure(doc), [doc]);
  const theme = getThemeById(doc.themeId);
  const tocEntries = useMemo(() => resolveTocEntriesForDocument(doc, layout), [doc, layout]);
  const indexEntries = useMemo(() => resolveIndexEntriesForDocument(doc, layout), [doc, layout]);

  const useImportedPdf = Boolean(doc.importedPdf?.useImportedPagesInPdf && doc.importedPdf.dataBase64);
  const bodyPagesCount = useImportedPdf ? doc.importedPdf!.pageCount : layout.pages.length;
  const spineMm = calculateSpineWidthMm(bodyPagesCount, doc.cover.paperWeightGsm, doc.cover.coverType);
  const pageW = layout.pages[0]?.widthMm ?? 210;
  const pageH = layout.pages[0]?.heightMm ?? 297;
  const totalFlatW = Number((pageW * 2 + spineMm + 6).toFixed(1));

  // Nombre approximatif de pages avant le corps du livre pour afficher les vrais numéros dans le Sommaire/Index
  const coverOffset = doc.cover.enabled ? 1 : 0;
  const tocPages = struct.toc.enabled ? Math.max(1, Math.ceil(tocEntries.length / 22)) : 0;
  const forewordLinesCount = (struct.foreword.body || '').split(/\r?\n/).filter((l) => l.trim()).length;
  const forewordPages = struct.foreword.enabled ? Math.max(1, Math.ceil(forewordLinesCount / 18)) : 0;
  const howToUsePages = struct.howToUse.enabled ? 1 : 0;
  const indexBeforeBookPages =
    struct.index.enabled && !struct.index.placeAfterBook
      ? Math.max(1, Math.ceil(indexEntries.length / (struct.index.columns === 2 ? 44 : 24)))
      : 0;
  const bodyPageOffset = coverOffset + tocPages + forewordPages + howToUsePages + indexBeforeBookPages + 1;

  const updateCover = (patch: Partial<typeof doc.cover>, label = 'Modification couverture') => {
    mutateDoc((prev) => ({ ...prev, cover: { ...prev.cover, ...patch } }), label);
  };

  const updateStructure = (
    updater: (cur: BookStructureSettings) => BookStructureSettings,
    label = 'Structure du livre'
  ) => {
    mutateDoc(
      (prev) => ({
        ...prev,
        bookStructure: updater(normalizeBookStructure(prev)),
      }),
      label
    );
  };

  const handleUploadImage = (target: 'front' | 'back') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (target === 'front') {
        updateCover(
          {
            enabled: true,
            coverImageSrc: dataUrl,
            coverImageLayout: doc.cover.coverImageLayout || 'full-bleed',
          },
          'Image 1re de couverture'
        );
        showToast('Image de 1re de couverture importée');
      } else {
        updateCover(
          {
            backCoverEnabled: true,
            backCoverImageSrc: dataUrl,
            backCoverImageLayout: doc.cover.backCoverImageLayout || 'full-bleed',
          },
          'Image 4e de couverture'
        );
        showToast('Image de couverture de fin (4e) importée');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImportPdfBook = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const baseTitle = file.name.replace(/\.pdf$/i, '') || doc.title;
      const analysis = await analyzePdfBook(bytes, baseTitle);
      mutateDoc(
        (prev) => {
          const curStruct = normalizeBookStructure(prev);
          return {
            ...prev,
            title: prev.title === 'Document vierge' || prev.title === 'Document sans titre' ? baseTitle : prev.title,
            cover: {
              ...prev.cover,
              enabled: true,
              backCoverEnabled: true,
              title:
                prev.cover.title === 'Document vierge' || prev.cover.title === 'Document sans titre'
                  ? baseTitle
                  : prev.cover.title,
            },
            bookStructure: {
              ...curStruct,
              toc: {
                ...curStruct.toc,
                enabled: true,
                customEntries: analysis.detectedToc.length > 0 ? undefined : curStruct.toc.customEntries,
              },
            },
            importedPdf: {
              fileName: file.name,
              dataBase64: analysis.dataBase64,
              pageCount: analysis.pageCount,
              detectedToc: analysis.detectedToc,
              useImportedPagesInPdf: true,
            },
          };
        },
        'Import livre PDF'
      );
      showToast(
        `Livre PDF « ${file.name} » (${analysis.pageCount} p.) prêt pour assemblage avec couverture, sommaire et 4e de fin`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de lire ce PDF');
    } finally {
      input.value = '';
    }
  };

  const handleExportCompleteBookPdf = async () => {
    setBusyExport(true);
    try {
      const bytes = await exportDocumentToPdfBytes(doc, {
        preset: 'standard',
        includeCover: true,
        includeBackCover: doc.cover.backCoverEnabled !== false,
        includeBookStructure: true,
        includeCropMarks: false,
        includeBleed: false,
        includeClickableToc: true,
      });
      const blob = pdfBytesToBlob(bytes);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.title || 'Livre'}_complet.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Livre PDF complet généré dans l’ordre normal avec couverture avant et fin');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de la génération du livre PDF');
    } finally {
      setBusyExport(false);
    }
  };

  const swapFrontOrder = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= struct.frontOrder.length) return;
    updateStructure((cur) => {
      const next = [...cur.frontOrder];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...cur, frontOrder: next };
    }, 'Ordre pages ouverture');
  };

  const sectionLabels: Record<FrontMatterSectionKey, { label: string; enabled: boolean; tab: StudioTab }> = {
    toc: { label: 'Sommaire', enabled: struct.toc.enabled, tab: 'toc' },
    foreword: { label: 'Avant-propos', enabled: struct.foreword.enabled, tab: 'foreword' },
    howToUse: { label: 'Mode d’utilisation', enabled: struct.howToUse.enabled, tab: 'howToUse' },
  };

  return (
    <div className="fixed inset-0 z-50 bs-edit-shell text-[var(--bs-text)] flex flex-col overflow-hidden">
      <input ref={frontImgRef} type="file" accept="image/*" onChange={handleUploadImage('front')} className="sr-only" />
      <input ref={backImgRef} type="file" accept="image/*" onChange={handleUploadImage('back')} className="sr-only" />
      <input ref={pdfImportRef} type="file" accept=".pdf,application/pdf" onChange={handleImportPdfBook} className="sr-only" />

      {/* En-tête pleine page */}
      <header className="h-14 border-b bs-win-header px-5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-[6px] bs-win-btn text-xs font-semibold flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Retour à l’éditeur
          </button>
          <div className="w-8 h-8 rounded-[6px] bs-win-primary flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold truncate">Studio de Couverture à plat &amp; Édition du Livre</h2>
            <p className="text-[11px] text-[var(--bs-muted)] truncate">
              4e de fin + Dos ({spineMm} mm · {bodyPagesCount} p.) + 1re · Total à plat : {totalFlatW} × {pageH + 6} mm
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => pdfImportRef.current?.click()}
            className="px-3 py-1.5 rounded-[6px] bs-win-btn text-xs font-semibold flex items-center gap-1.5"
          >
            <FileUp className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden md:inline">
              {doc.importedPdf ? `PDF : ${doc.importedPdf.fileName}` : 'Importer livre PDF'}
            </span>
          </button>
          <button
            disabled={busyExport}
            onClick={() => void handleExportCompleteBookPdf()}
            className="px-3.5 py-1.5 rounded-[6px] bs-win-primary disabled:opacity-60 text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            {busyExport ? 'Assemblage…' : 'Télécharger Livre PDF complet'}
          </button>
          <button
            onClick={onClose}
            title="Fermer le Studio"
            className="p-2 rounded-[6px] bs-win-btn"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Barre d'ordre réel d'assemblage du livre PDF */}
      <div className="border-b bs-edit-bar px-5 py-2 flex flex-wrap items-center gap-1.5 text-[11px] shrink-0">
        <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--bs-muted)] mr-1">
          Ordre du livre PDF :
        </span>

        <button
          onClick={() => setTab('cover')}
          className={`px-2.5 py-1 rounded-[6px] font-semibold border transition ${
            doc.cover.enabled
              ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
              : 'border-[var(--bs-border)] opacity-50'
          }`}
        >
          1. Couverture avant {doc.cover.enabled ? '✓' : '(off)'}
        </button>

        <span className="text-[var(--bs-muted)]">→</span>

        {struct.frontOrder.map((key, idx) => {
          const info = sectionLabels[key];
          return (
            <React.Fragment key={key}>
              <div
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border transition ${
                  info.enabled
                    ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-200'
                    : 'border-[var(--bs-border)] opacity-60'
                }`}
              >
                <button onClick={() => setTab(info.tab)} className="font-semibold">
                  {idx + 2}. {info.label} {info.enabled ? '✓' : ''}
                </button>
                {idx > 0 && (
                  <button
                    onClick={() => swapFrontOrder(idx, -1)}
                    title="Avancer dans l'ordre"
                    className="px-1 hover:text-blue-900"
                  >
                    ←
                  </button>
                )}
                {idx < struct.frontOrder.length - 1 && (
                  <button
                    onClick={() => swapFrontOrder(idx, 1)}
                    title="Reculer dans l'ordre"
                    className="px-1 hover:text-blue-900"
                  >
                    →
                  </button>
                )}
              </div>
              <span className="text-[var(--bs-muted)]">→</span>
            </React.Fragment>
          );
        })}

        <span className="px-2.5 py-1 rounded-[6px] border border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200 font-semibold">
          5. Corps du livre ({useImportedPdf ? `PDF importé · ${bodyPagesCount} p.` : `${bodyPagesCount} p. éditeur`})
        </span>

        <span className="text-[var(--bs-muted)]">→</span>

        <button
          onClick={() => setTab('index')}
          className={`px-2.5 py-1 rounded-[6px] font-semibold border transition ${
            struct.index.enabled
              ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
              : 'border-[var(--bs-border)] opacity-60'
          }`}
        >
          6. Index {struct.index.enabled ? '✓' : '(off)'}
        </button>

        <span className="text-[var(--bs-muted)]">→</span>

        <button
          onClick={() => {
            setTab('cover');
            setCoverView('back');
          }}
          className={`px-2.5 py-1 rounded-[6px] font-semibold border transition ${
            doc.cover.enabled && doc.cover.backCoverEnabled !== false
              ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
              : 'border-[var(--bs-border)] opacity-50'
          }`}
        >
          7. Couverture de fin (4e) {doc.cover.enabled && doc.cover.backCoverEnabled !== false ? '✓' : '(off)'}
        </button>
      </div>

      {/* Navigation des 5 sections de cette page */}
      <nav className="border-b bs-win-header px-5 py-2 flex items-center gap-1.5 overflow-x-auto bs-no-scrollbar shrink-0">
        {(
          [
            { id: 'cover', label: 'Couverture & Modèles (1re / Dos / 4e)', icon: Layers },
            { id: 'toc', label: `Sommaire du livre (${tocEntries.length})`, icon: ListOrdered },
            { id: 'foreword', label: 'Avant-propos', icon: ScrollText },
            { id: 'howToUse', label: 'Mode d’utilisation', icon: ArrowLeftRight },
            { id: 'index', label: `Index & PDF importé (${indexEntries.length})`, icon: FileText },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded-[6px] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                active ? 'bs-win-primary' : 'bs-win-btn text-[var(--bs-text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Corps principal : Panneau réglages (gauche) + Aperçu grande taille (droite) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
        {/* Colonne gauche : Modèles et personnalisation */}
        <div className="lg:col-span-5 xl:col-span-5 border-r bs-win-sidebar p-5 overflow-y-auto space-y-4 text-xs">
          {/* ONGLET 1 : COUVERTURE */}
          {tab === 'cover' && (
            <>
              <div className="p-3.5 rounded-[8px] bs-win-card space-y-2">
                <label className="flex items-center justify-between font-bold">
                  <span>Inclure la 1re de couverture dans le PDF</span>
                  <input
                    type="checkbox"
                    checked={doc.cover.enabled}
                    onChange={(e) => updateCover({ enabled: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between font-semibold">
                  <span>Inclure la couverture de fin (4e) après le livre</span>
                  <input
                    type="checkbox"
                    checked={doc.cover.backCoverEnabled !== false}
                    onChange={(e) => updateCover({ backCoverEnabled: e.target.checked })}
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Code-barres ISBN sur la 4e de couverture</span>
                  <input
                    type="checkbox"
                    checked={doc.cover.showBarcode !== false}
                    onChange={(e) => updateCover({ showBarcode: e.target.checked })}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-[var(--bs-border)]">
                  <label className="block">
                    <span className="font-semibold text-[11px]">Reliure (dos : {spineMm} mm)</span>
                    <select
                      aria-label="Type de reliure"
                      value={doc.cover.coverType ?? 'paperback'}
                      onChange={(e) =>
                        updateCover(
                          { coverType: e.target.value as 'paperback' | 'hardcover' },
                          'Type de reliure'
                        )
                      }
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-[6px] bs-win-inset outline-none"
                    >
                      <option value="paperback">Broché (souple)</option>
                      <option value="hardcover">Relié (cartonné)</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-semibold text-[11px]">Grammage papier (g/m²)</span>
                    <input
                      type="number"
                      aria-label="Grammage papier"
                      min={60}
                      max={200}
                      step={5}
                      value={doc.cover.paperWeightGsm ?? 90}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        if (!Number.isFinite(raw)) return;
                        updateCover({ paperWeightGsm: Math.max(60, Math.min(200, raw)) }, 'Grammage papier');
                      }}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-[6px] bs-win-inset outline-none"
                    />
                  </label>
                </div>
              </div>

              {/* Galerie des 12 modèles éditoriaux — grille matrice */}
              <div>
                <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)] mb-2">
                  Modèles de couverture proposés ({COVER_TEMPLATES.length})
                </div>
                <div className="bs-win-matrix grid grid-cols-2 sm:grid-cols-3 gap-[1px] p-[1px] overflow-visible">
                  {COVER_TEMPLATES.map((tpl) => {
                    const selected = doc.cover.templateId === tpl.id;
                    const genericTitles = new Set(['', 'Nouveau livre', 'Document sans titre', 'Document vierge']);
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          updateCover(
                            {
                              enabled: true,
                              templateId: tpl.id,
                              layoutKind: tpl.layoutKind,
                              backLayoutKind: tpl.backLayoutKind,
                              bgColor: tpl.bg,
                              primaryColor: tpl.bg,
                              accentColor: tpl.accent,
                              textColor: tpl.text,
                              fontFamily: tpl.fontFamily,
                              title: genericTitles.has((doc.cover.title || '').trim()) && tpl.sampleTitle
                                ? tpl.sampleTitle
                                : doc.cover.title,
                              editionLabel: tpl.sampleEdition && (!doc.cover.editionLabel || doc.cover.editionLabel === 'Nouvelle édition')
                                ? tpl.sampleEdition
                                : doc.cover.editionLabel,
                              coverImageLayout: tpl.prefersImage ? 'full-bleed' : 'contained',
                            },
                            `Modèle ${tpl.name}`
                          )
                        }
                        className={`p-2 text-left flex flex-col gap-1.5 relative ${
                          selected ? 'bs-win-tile-active' : 'bs-win-tile'
                        }`}
                      >
                        <FrontCoverPreview
                          compact
                          cover={{
                            ...doc.cover,
                            templateId: tpl.id,
                            layoutKind: tpl.layoutKind,
                            backLayoutKind: tpl.backLayoutKind,
                            title: tpl.sampleTitle || doc.cover.title,
                            editionLabel: tpl.sampleEdition || doc.cover.editionLabel,
                            bgColor: tpl.bg,
                            accentColor: tpl.accent,
                            textColor: tpl.text,
                            fontFamily: tpl.fontFamily,
                            coverImageLayout: tpl.prefersImage ? 'full-bleed' : 'contained',
                          }}
                          className="w-full aspect-[2/3] rounded-[4px] shadow-xs"
                        />
                        <div className="px-0.5">
                          <div className="font-bold text-[10.5px] truncate">{tpl.name}</div>
                          <div className={`text-[9.5px] truncate ${selected ? 'text-white/80' : 'text-[var(--bs-muted)]'}`}>
                            {tpl.category}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Images importées (1re et 4e de couverture) */}
              <div className="p-3.5 rounded-[8px] bs-win-card space-y-2.5">
                <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">
                  Couverture avec image importée
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => frontImgRef.current?.click()}
                    className="flex-1 py-2 px-2.5 rounded-[6px] bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-1.5"
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> Importer image 1re couv.
                  </button>
                  {doc.cover.coverImageSrc && (
                    <button
                      onClick={() => updateCover({ coverImageSrc: undefined })}
                      className="px-2.5 py-2 rounded-[6px] border border-rose-300 text-rose-600 font-semibold"
                    >
                      Retirer
                    </button>
                  )}
                </div>

                {doc.cover.coverImageSrc && (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['pure-image', 'Image pure (100%)'],
                          ['full-bleed', 'Plein fond + titre'],
                          ['contained', 'Encadrée'],
                        ] as [CoverImageLayout, string][]
                      ).map(([mode, lbl]) => (
                        <button
                          key={mode}
                          onClick={() => updateCover({ coverImageLayout: mode })}
                          className={`py-1.5 px-1.5 rounded-[5px] border text-[10.5px] font-semibold ${
                            (doc.cover.coverImageLayout ?? 'contained') === mode
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-[var(--bs-border)]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    {(doc.cover.coverImageLayout ?? 'contained') === 'full-bleed' && (
                      <label className="flex items-center justify-between gap-2 text-[11px]">
                        <span>Voile de lisibilité</span>
                        <input
                          type="range"
                          min={0}
                          max={0.8}
                          step={0.05}
                          value={doc.cover.coverImageOverlayOpacity ?? 0.36}
                          onChange={(e) => updateCover({ coverImageOverlayOpacity: Number(e.target.value) })}
                        />
                      </label>
                    )}
                  </div>
                )}

                <div className="flex gap-2 pt-1 border-t border-[var(--bs-border)]">
                  <button
                    onClick={() => backImgRef.current?.click()}
                    className="flex-1 py-2 px-2.5 rounded-[6px] border border-[var(--bs-border)] hover:border-blue-500 font-semibold flex items-center justify-center gap-1.5"
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> Importer image 4e couv. (fin)
                  </button>
                  {doc.cover.backCoverImageSrc && (
                    <button
                      onClick={() => updateCover({ backCoverImageSrc: undefined })}
                      className="px-2.5 py-2 rounded-[6px] border border-rose-300 text-rose-600 font-semibold"
                    >
                      Retirer
                    </button>
                  )}
                </div>

                {doc.cover.backCoverImageSrc && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['pure-image', '4e image pure'],
                        ['full-bleed', 'Plein fond + texte'],
                        ['contained', 'Vignette'],
                      ] as [CoverImageLayout, string][]
                    ).map(([mode, lbl]) => (
                      <button
                        key={mode}
                        onClick={() => updateCover({ backCoverImageLayout: mode })}
                        className={`py-1 px-1.5 rounded-[5px] border text-[10.5px] font-semibold ${
                          (doc.cover.backCoverImageLayout ?? 'contained') === mode
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-[var(--bs-border)]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Textes & Couleurs */}
              <div className="space-y-2.5">
                <label className="block">
                  <span className="font-semibold">Titre du livre</span>
                  <input
                    value={doc.cover.title}
                    onChange={(e) => updateCover({ title: e.target.value })}
                    className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold">Sous-titre</span>
                  <input
                    value={doc.cover.subtitle}
                    onChange={(e) => updateCover({ subtitle: e.target.value })}
                    className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="font-semibold">Auteur</span>
                    <input
                      value={doc.cover.author}
                      onChange={(e) => updateCover({ author: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold">Collection / Édition</span>
                    <input
                      value={doc.cover.editionLabel}
                      onChange={(e) => updateCover({ editionLabel: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="font-semibold">Éditeur</span>
                    <input
                      value={doc.cover.publisher}
                      onChange={(e) => updateCover({ publisher: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold">ISBN-13</span>
                    <input
                      value={doc.cover.isbn}
                      onChange={(e) => updateCover({ isbn: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] font-mono"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label className="block">
                    <span className="font-semibold">Police de couverture</span>
                    <FontSelect
                      ariaLabel="Police de couverture"
                      value={doc.cover.fontFamily ?? ''}
                      includeDefaultOption
                      defaultOptionLabel="Par défaut (thème)"
                      onChange={(nextFont) => updateCover({ fontFamily: nextFont || undefined })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-xs"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCoverFontBrowser((v) => !v)}
                    className="w-full py-1 px-2 rounded-lg border border-[var(--bs-border)] hover:border-blue-500 text-[10.5px] font-medium text-blue-600 bg-[var(--bs-surface)] flex items-center justify-center gap-1 transition"
                  >
                    <Type className="w-3 h-3" />
                    {showCoverFontBrowser
                      ? 'Masquer le navigateur Google Fonts'
                      : 'Parcourir & prévisualiser Google Fonts'}
                  </button>
                  {showCoverFontBrowser && (
                    <GoogleFontBrowser
                      compact
                      value={doc.cover.fontFamily ?? ''}
                      onSelect={(nextFont) => updateCover({ fontFamily: nextFont })}
                    />
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col items-center p-1.5 rounded-lg border border-[var(--bs-border)]">
                    <span>Fond</span>
                    <input
                      type="color"
                      value={doc.cover.bgColor}
                      onChange={(e) => updateCover({ bgColor: e.target.value })}
                      className="w-8 h-6 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex flex-col items-center p-1.5 rounded-lg border border-[var(--bs-border)]">
                    <span>Accent</span>
                    <input
                      type="color"
                      value={doc.cover.accentColor}
                      onChange={(e) => updateCover({ accentColor: e.target.value })}
                      className="w-8 h-6 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex flex-col items-center p-1.5 rounded-lg border border-[var(--bs-border)]">
                    <span>Texte</span>
                    <input
                      type="color"
                      value={doc.cover.textColor}
                      onChange={(e) => updateCover({ textColor: e.target.value })}
                      className="w-8 h-6 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>

                <div className="pt-2 border-t border-[var(--bs-border)] space-y-2.5">
                  <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">
                    4e de couverture (fin)
                  </div>
                  <label className="block">
                    <span className="font-semibold">Mise en page 4e de couverture</span>
                    <select
                      aria-label="Mise en page 4e de couverture"
                      value={doc.cover.backLayoutKind ?? 'parchment-split'}
                      onChange={(e) => {
                        updateCover({ backLayoutKind: e.target.value as typeof doc.cover.backLayoutKind }, 'Modèle 4e de couverture');
                        setCoverView('back');
                      }}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    >
                      {BACK_COVER_PRESETS.map((bp) => (
                        <option key={bp.id} value={bp.id}>
                          {bp.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-semibold">Titre de 4e de couverture</span>
                    <input
                      value={doc.cover.backTitle ?? 'Résumé'}
                      onChange={(e) => updateCover({ backTitle: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold">Citation mise en avant (4e)</span>
                    <input
                      value={doc.cover.backQuote ?? ''}
                      placeholder="« Il ne reste que l’aube pour réinventer le monde. »"
                      onChange={(e) => updateCover({ backQuote: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold">Résumé / Extrait (4e de couverture)</span>
                    <textarea
                      rows={4}
                      value={doc.cover.backBlurb}
                      onChange={(e) => updateCover({ backBlurb: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold">Biographie de l’auteur (4e)</span>
                    <textarea
                      rows={2}
                      value={doc.cover.backAuthorBio ?? ''}
                      placeholder="Courte présentation de l’auteur…"
                      onChange={(e) => updateCover({ backAuthorBio: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold">Échos de presse (1 citation par ligne)</span>
                    <textarea
                      rows={3}
                      value={(doc.cover.backPressQuotes ?? []).join('\n')}
                      placeholder="« Un roman d’une élégance rare. » — Le Monde"
                      onChange={(e) =>
                        updateCover({
                          backPressQuotes: e.target.value
                            .split(/\r?\n/)
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold">Prix / Mention pied de 4e</span>
                    <input
                      value={doc.cover.backPriceLabel ?? ''}
                      placeholder="19,90 € TTC FRANCE"
                      onChange={(e) => updateCover({ backPriceLabel: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                    />
                  </label>
                </div>
              </div>
            </>
          )}

          {/* ONGLET 2 : SOMMAIRE */}
          {tab === 'toc' && (
            <>
              <div className="p-3 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] space-y-2">
                <label className="flex items-center justify-between font-bold">
                  <span>Inclure le Sommaire dans le livre PDF</span>
                  <input
                    type="checkbox"
                    checked={struct.toc.enabled}
                    onChange={(e) =>
                      updateStructure((cur) => ({ ...cur, toc: { ...cur.toc, enabled: e.target.checked } }))
                    }
                  />
                </label>
                <button
                  onClick={() => {
                    updateStructure(
                      (cur) => ({
                        ...cur,
                        toc: { ...cur.toc, enabled: true, customEntries: undefined },
                      }),
                      'Synchroniser sommaire depuis le document'
                    );
                    showToast('Sommaire tiré directement du document');
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Tirer / Actualiser depuis le document rempli
                </button>
              </div>

              <div>
                <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)] mb-2">
                  Modèles de Sommaire ({TOC_TEMPLATES.length})
                </div>
                <div className="bs-win-matrix grid grid-cols-1 gap-[1px] p-[1px] overflow-visible">
                  {TOC_TEMPLATES.map((tpl) => {
                    const active = struct.toc.presetId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        onClick={() =>
                          updateStructure((cur) => ({
                            ...cur,
                            toc: { ...cur.toc, enabled: true, presetId: tpl.id },
                          }))
                        }
                        className={`w-full p-3 text-left relative ${active ? 'bs-win-tile-active' : 'bs-win-tile'}`}
                      >
                        <div className="font-bold text-xs">{tpl.name}</div>
                        <div className={`text-[10.5px] ${active ? 'text-white/80' : 'text-[var(--bs-muted)]'}`}>{tpl.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="font-semibold">Titre du sommaire</span>
                  <input
                    value={struct.toc.title}
                    onChange={(e) =>
                      updateStructure((cur) => ({ ...cur, toc: { ...cur.toc, title: e.target.value } }))
                    }
                    className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold">Niveaux extraits</span>
                  <select
                    value={struct.toc.maxLevel}
                    onChange={(e) =>
                      updateStructure((cur) => ({
                        ...cur,
                        toc: { ...cur.toc, maxLevel: Number(e.target.value) as 1 | 2 | 3 },
                      }))
                    }
                    className="w-full mt-0.5 px-2 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                  >
                    <option value={1}>Chapitres (H1)</option>
                    <option value={2}>H1 + H2</option>
                    <option value={3}>H1 + H2 + H3</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={struct.toc.showPageNumbers}
                    onChange={(e) =>
                      updateStructure((cur) => ({
                        ...cur,
                        toc: { ...cur.toc, showPageNumbers: e.target.checked },
                      }))
                    }
                  />
                  Numéros de page
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={struct.toc.leaderDots}
                    onChange={(e) =>
                      updateStructure((cur) => ({
                        ...cur,
                        toc: { ...cur.toc, leaderDots: e.target.checked },
                      }))
                    }
                  />
                  Points de suite
                </label>
                <input
                  type="color"
                  value={struct.toc.accentColor || theme.palette.primary}
                  onChange={(e) =>
                    updateStructure((cur) => ({
                      ...cur,
                      toc: { ...cur.toc, accentColor: e.target.value },
                    }))
                  }
                  className="w-7 h-6 border-0 bg-transparent cursor-pointer"
                />
              </div>

              {/* Ajustement manuel éventuel */}
              <div className="space-y-1.5 pt-2 border-t border-[var(--bs-border)]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">
                    Entrées ({tocEntries.length})
                  </span>
                  <button
                    onClick={() => {
                      const baseList: BookTocEntryOverride[] = tocEntries.map((item) => ({ ...item }));
                      baseList.push({
                        id: createId('toc'),
                        title: `Chapitre ${baseList.length + 1}`,
                        level: 1,
                        pageNumber: 1,
                      });
                      updateStructure((cur) => ({
                        ...cur,
                        toc: { ...cur.toc, enabled: true, customEntries: baseList },
                      }));
                    }}
                    className="px-2 py-1 rounded bg-blue-600 text-white text-[10.5px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Ajouter ligne
                  </button>
                </div>
                <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                  {tocEntries.map((entry, i) => (
                    <div key={entry.id} className="flex items-center gap-1.5">
                      <input
                        value={entry.title}
                        onChange={(e) => {
                          const list = tocEntries.map((x, idx) =>
                            idx === i ? { ...x, title: e.target.value } : x
                          );
                          updateStructure((cur) => ({ ...cur, toc: { ...cur.toc, customEntries: list } }));
                        }}
                        className="flex-1 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                      <input
                        type="number"
                        min={1}
                        value={entry.pageNumber}
                        onChange={(e) => {
                          const list = tocEntries.map((x, idx) =>
                            idx === i ? { ...x, pageNumber: Math.max(1, Number(e.target.value)) } : x
                          );
                          updateStructure((cur) => ({ ...cur, toc: { ...cur.toc, customEntries: list } }));
                        }}
                        title="Page dans le livre"
                        className="w-14 px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-center"
                      />
                      <button
                        onClick={() => {
                          const list = tocEntries.filter((_, idx) => idx !== i);
                          updateStructure((cur) => ({ ...cur, toc: { ...cur.toc, customEntries: list } }));
                        }}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ONGLET 3 : AVANT-PROPOS */}
          {tab === 'foreword' && (
            <>
              <label className="p-3 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] flex items-center justify-between font-bold">
                <span>Inclure l’Avant-propos dans le livre PDF</span>
                <input
                  type="checkbox"
                  checked={struct.foreword.enabled}
                  onChange={(e) =>
                    updateStructure((cur) => ({
                      ...cur,
                      foreword: { ...cur.foreword, enabled: e.target.checked },
                    }))
                  }
                />
              </label>

              <div>
                <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)] mb-2">
                  Modèles d’Avant-propos ({FOREWORD_PRESETS.length})
                </div>
                <div className="bs-win-matrix grid grid-cols-2 gap-[1px] p-[1px] overflow-visible">
                  {FOREWORD_PRESETS.map((p) => {
                    const active = struct.foreword.presetId === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() =>
                          updateStructure((cur) => ({
                            ...cur,
                            foreword: {
                              ...cur.foreword,
                              enabled: true,
                              presetId: p.id,
                              title: p.title,
                              subtitle: p.subtitle,
                              body: p.body,
                              signature: cur.foreword.signature || doc.cover.author || doc.author,
                            },
                          }))
                        }
                        className={`p-2.5 text-left font-semibold relative ${active ? 'bs-win-tile-active' : 'bs-win-tile'}`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="font-semibold">Titre</span>
                <input
                  value={struct.foreword.title}
                  onChange={(e) =>
                    updateStructure((cur) => ({
                      ...cur,
                      foreword: { ...cur.foreword, title: e.target.value },
                    }))
                  }
                  className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
              </label>

              <label className="block">
                <span className="font-semibold">Sous-titre</span>
                <input
                  value={struct.foreword.subtitle}
                  onChange={(e) =>
                    updateStructure((cur) => ({
                      ...cur,
                      foreword: { ...cur.foreword, subtitle: e.target.value },
                    }))
                  }
                  className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
              </label>

              <label className="block">
                <span className="font-semibold">Texte de l’Avant-propos</span>
                <textarea
                  rows={8}
                  value={struct.foreword.body}
                  onChange={(e) =>
                    updateStructure((cur) => ({
                      ...cur,
                      foreword: { ...cur.foreword, body: e.target.value },
                    }))
                  }
                  className="w-full mt-0.5 px-2.5 py-2 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] leading-relaxed"
                />
              </label>

              <label className="block">
                <span className="font-semibold">Signature</span>
                <input
                  value={struct.foreword.signature}
                  onChange={(e) =>
                    updateStructure((cur) => ({
                      ...cur,
                      foreword: { ...cur.foreword, signature: e.target.value },
                    }))
                  }
                  placeholder={doc.cover.author || 'L’auteur'}
                  className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
              </label>
            </>
          )}

          {/* ONGLET 4 : MODE D'UTILISATION */}
          {tab === 'howToUse' && (
            <>
              <label className="p-3 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] flex items-center justify-between font-bold">
                <span>Inclure le Mode d’utilisation dans le livre PDF</span>
                <input
                  type="checkbox"
                  checked={struct.howToUse.enabled}
                  onChange={(e) =>
                    updateStructure((cur) => ({
                      ...cur,
                      howToUse: { ...cur.howToUse, enabled: e.target.checked },
                    }))
                  }
                />
              </label>

              <div>
                <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)] mb-2">
                  Modèles de Mode d’utilisation ({HOWTOUSE_PRESETS.length})
                </div>
                <div className="bs-win-matrix grid grid-cols-2 gap-[1px] p-[1px] overflow-visible">
                  {HOWTOUSE_PRESETS.map((p) => {
                    const active = struct.howToUse.presetId === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() =>
                          updateStructure((cur) => ({
                            ...cur,
                            howToUse: {
                              enabled: true,
                              presetId: p.id,
                              title: p.title,
                              intro: p.intro,
                              items: p.items.map((it) => ({ ...it, id: createId('htu') })),
                            },
                          }))
                        }
                        className={`p-2.5 text-left font-semibold relative ${active ? 'bs-win-tile-active' : 'bs-win-tile'}`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="font-semibold">Titre</span>
                <input
                  value={struct.howToUse.title}
                  onChange={(e) =>
                    updateStructure((cur) => ({
                      ...cur,
                      howToUse: { ...cur.howToUse, title: e.target.value },
                    }))
                  }
                  className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
              </label>

              <label className="block">
                <span className="font-semibold">Phrase d’introduction</span>
                <textarea
                  rows={2}
                  value={struct.howToUse.intro}
                  onChange={(e) =>
                    updateStructure((cur) => ({
                      ...cur,
                      howToUse: { ...cur.howToUse, intro: e.target.value },
                    }))
                  }
                  className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                />
              </label>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">Rubriques / Étapes</span>
                  <button
                    onClick={() =>
                      updateStructure((cur) => ({
                        ...cur,
                        howToUse: {
                          ...cur.howToUse,
                          enabled: true,
                          items: [
                            ...cur.howToUse.items,
                            {
                              id: createId('htu'),
                              badge: `0${cur.howToUse.items.length + 1}`,
                              title: 'Nouvelle rubrique',
                              description: 'Expliquez l’usage de cette section.',
                              color: '#2563EB',
                            },
                          ],
                        },
                      }))
                    }
                    className="px-2 py-1 rounded bg-blue-600 text-white text-[10.5px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Ajouter
                  </button>
                </div>

                {struct.howToUse.items.map((it, idx) => (
                  <div key={it.id} className="p-2.5 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={it.color}
                        onChange={(e) =>
                          updateStructure((cur) => ({
                            ...cur,
                            howToUse: {
                              ...cur.howToUse,
                              items: cur.howToUse.items.map((x, i) => (i === idx ? { ...x, color: e.target.value } : x)),
                            },
                          }))
                        }
                        className="w-6 h-6 border-0 bg-transparent cursor-pointer shrink-0"
                      />
                      <input
                        value={it.badge}
                        onChange={(e) =>
                          updateStructure((cur) => ({
                            ...cur,
                            howToUse: {
                              ...cur.howToUse,
                              items: cur.howToUse.items.map((x, i) => (i === idx ? { ...x, badge: e.target.value } : x)),
                            },
                          }))
                        }
                        className="w-16 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] font-bold"
                      />
                      <input
                        value={it.title}
                        onChange={(e) =>
                          updateStructure((cur) => ({
                            ...cur,
                            howToUse: {
                              ...cur.howToUse,
                              items: cur.howToUse.items.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)),
                            },
                          }))
                        }
                        className="flex-1 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] font-semibold"
                      />
                      <button
                        onClick={() =>
                          updateStructure((cur) => ({
                            ...cur,
                            howToUse: {
                              ...cur.howToUse,
                              items: cur.howToUse.items.filter((_, i) => i !== idx),
                            },
                          }))
                        }
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      value={it.description}
                      onChange={(e) =>
                        updateStructure((cur) => ({
                          ...cur,
                          howToUse: {
                            ...cur.howToUse,
                            items: cur.howToUse.items.map((x, i) =>
                              i === idx ? { ...x, description: e.target.value } : x
                            ),
                          },
                        }))
                      }
                      className="w-full px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface)] text-[11px]"
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ONGLET 5 : INDEX & LIVRE PDF IMPORTÉ */}
          {tab === 'index' && (
            <>
              <div className="p-3 rounded-[7px] border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] space-y-2">
                <label className="flex items-center justify-between font-bold">
                  <span>Inclure l’Index dans le livre PDF</span>
                  <input
                    type="checkbox"
                    checked={struct.index.enabled}
                    onChange={(e) =>
                      updateStructure((cur) => ({ ...cur, index: { ...cur.index, enabled: e.target.checked } }))
                    }
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span>Placer en fin de livre (juste avant la 4e de couv.)</span>
                  <input
                    type="checkbox"
                    checked={struct.index.placeAfterBook}
                    onChange={(e) =>
                      updateStructure((cur) => ({
                        ...cur,
                        index: { ...cur.index, placeAfterBook: e.target.checked },
                      }))
                    }
                  />
                </label>
                <button
                  onClick={() => {
                    updateStructure(
                      (cur) => ({ ...cur, index: { ...cur.index, enabled: true, customEntries: undefined } }),
                      'Extraire index du document'
                    );
                    showToast('Index extrait automatiquement depuis le document');
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Extraire automatiquement du document
                </button>
              </div>

              <div>
                <div className="font-bold text-[11px] uppercase text-[var(--bs-muted)] mb-2">
                  Modèles d’Index ({INDEX_PRESETS.length})
                </div>
                <div className="bs-win-matrix grid grid-cols-1 gap-[1px] p-[1px] overflow-visible">
                  {INDEX_PRESETS.map((p) => {
                    const active = struct.index.presetId === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() =>
                          updateStructure((cur) => ({
                            ...cur,
                            index: {
                              ...cur.index,
                              enabled: true,
                              presetId: p.id,
                              columns: p.id === 'clean-list' ? 1 : 2,
                            },
                          }))
                        }
                        className={`w-full p-2.5 text-left relative ${active ? 'bs-win-tile-active' : 'bs-win-tile'}`}
                      >
                        <div className="font-bold">{p.name}</div>
                        <div className={`text-[10.5px] ${active ? 'text-white/80' : 'text-[var(--bs-muted)]'}`}>{p.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Entrées d'index */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[11px] uppercase text-[var(--bs-muted)]">
                    Termes ({indexEntries.length})
                  </span>
                  <button
                    onClick={() => {
                      const next: BookIndexCustomEntry[] = [
                        ...indexEntries,
                        { id: createId('idx'), term: 'Nouveau terme', pages: '1' },
                      ];
                      updateStructure((cur) => ({ ...cur, index: { ...cur.index, enabled: true, customEntries: next } }));
                    }}
                    className="px-2 py-1 rounded bg-blue-600 text-white text-[10.5px] font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Ajouter terme
                  </button>
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                  {indexEntries.map((item, i) => (
                    <div key={item.id} className="flex items-center gap-1.5">
                      <input
                        value={item.term}
                        onChange={(e) => {
                          const next = indexEntries.map((x, idx) =>
                            idx === i ? { ...x, term: e.target.value } : x
                          );
                          updateStructure((cur) => ({ ...cur, index: { ...cur.index, customEntries: next } }));
                        }}
                        className="flex-1 px-2 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)]"
                      />
                      <input
                        value={item.pages}
                        onChange={(e) => {
                          const next = indexEntries.map((x, idx) =>
                            idx === i ? { ...x, pages: e.target.value } : x
                          );
                          updateStructure((cur) => ({ ...cur, index: { ...cur.index, customEntries: next } }));
                        }}
                        className="w-16 px-1.5 py-1 rounded border border-[var(--bs-border)] bg-[var(--bs-surface-alt)] text-center"
                      />
                      <button
                        onClick={() => {
                          const next = indexEntries.filter((_, idx) => idx !== i);
                          updateStructure((cur) => ({ ...cur, index: { ...cur.index, customEntries: next } }));
                        }}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bloc source PDF importé */}
              <div className="p-3 rounded-[7px] border border-emerald-300/70 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-2">
                <div className="font-bold text-emerald-800 dark:text-emerald-200">
                  Livre PDF importé &amp; assemblage final
                </div>
                {doc.importedPdf ? (
                  <>
                    <div className="text-[11px]">
                      Fichier actif : <strong>{doc.importedPdf.fileName}</strong> ({doc.importedPdf.pageCount} pages)
                    </div>
                    <label className="flex items-center gap-2 text-[11px]">
                      <input
                        type="checkbox"
                        checked={doc.importedPdf.useImportedPagesInPdf}
                        onChange={(e) =>
                          mutateDoc(
                            (prev) =>
                              prev.importedPdf
                                ? { ...prev, importedPdf: { ...prev.importedPdf, useImportedPagesInPdf: e.target.checked } }
                                : prev,
                            'Source pages PDF'
                          )
                        }
                      />
                      Conserver les pages originales du PDF entre les ouvertures et la couverture de fin
                    </label>
                  </>
                ) : (
                  <p className="text-[11px] text-[var(--bs-muted)]">
                    Vous pouvez importer un livre PDF déjà prêt pour lui ajouter couverture, sommaire, avant-propos, mode d’utilisation, index et couverture de fin dans l’ordre normal.
                  </p>
                )}
                <button
                  onClick={() => pdfImportRef.current?.click()}
                  className="w-full py-2 px-3 rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-300 font-semibold hover:bg-emerald-600 hover:text-white transition flex items-center justify-center gap-1.5"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  {doc.importedPdf ? 'Remplacer le livre PDF importé' : 'Importer un livre PDF'}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Colonne droite : Aperçu pleine page avec zoom/dézoom */}
        <div className="lg:col-span-7 xl:col-span-7 bs-edit-canvas p-6 sm:p-8 flex flex-col items-center overflow-auto gap-4">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 shrink-0">
            {tab === 'cover' ? (
              <div className="flex items-center gap-1 bs-win-inset rounded-[7px] p-1 text-xs">
                {(
                  [
                    ['spread', 'À plat (4e + Dos + 1re)'],
                    ['front', '1re de couverture'],
                    ['back', '4e de couverture (fin)'],
                  ] as [CoverPreviewView, string][]
                ).map(([v, lbl]) => (
                  <button
                    key={v}
                    onClick={() => setCoverView(v)}
                    className={`px-3 py-1 rounded-[5px] font-semibold transition ${
                      coverView === v ? 'bs-win-primary' : 'text-[var(--bs-muted)] hover:text-[var(--bs-text)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-1 bs-win-inset rounded-[7px] px-2 py-1 text-xs">
              <button
                type="button"
                aria-label="Dézoomer l'aperçu couverture"
                title="Dézoomer"
                disabled={previewZoom <= MIN_ZOOM + 0.001}
                onClick={() => setPreviewZoom((z) => clampZoom(z - ZOOM_STEP))}
                className="p-1 rounded-[5px] bs-win-btn disabled:opacity-35"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 font-semibold min-w-[44px] text-center">
                {Math.round(previewZoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoomer l'aperçu couverture"
                title="Zoomer"
                disabled={previewZoom >= MAX_ZOOM - 0.001}
                onClick={() => setPreviewZoom((z) => clampZoom(z + ZOOM_STEP))}
                className="p-1 rounded-[5px] bs-win-btn disabled:opacity-35"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Réinitialiser le zoom couverture"
                title="Réinitialiser à 100%"
                onClick={() => setPreviewZoom(1)}
                className="p-1 rounded-[5px] bs-win-btn"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div
            data-testid="cover-preview-stage"
            style={{
              transform: `scale(${previewZoom})`,
              transformOrigin: 'top center',
            }}
            className="flex flex-col items-center py-2 transition-transform duration-150"
          >
            {tab === 'cover' ? (
              <>
                {coverView === 'spread' && (
                  <div className="relative p-3 border border-dashed border-rose-500/70 bg-white/30">
                    <span className="absolute -top-4 left-2 text-[10px] font-semibold text-rose-600">
                      4e de fin + Dos ({spineMm} mm) + 1re de couverture · Fonds perdus 3 mm
                    </span>
                    <div className="flex shadow-[var(--bs-shadow-lg)] rounded-xs overflow-hidden border border-black/15">
                      <BackCoverPreview cover={doc.cover} className="w-56 sm:w-64 h-[370px] border-r border-dashed border-white/25" />
                      <div
                        style={{
                          width: `${Math.max(24, Math.min(54, spineMm * 2.2))}px`,
                          backgroundColor: doc.cover.bgColor,
                          color: doc.cover.textColor,
                        }}
                        className="h-[370px] border-r border-dashed border-white/25 flex flex-col items-center justify-between py-4 px-1 overflow-hidden brightness-90"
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
                      <FrontCoverPreview cover={doc.cover} className="w-56 sm:w-64 h-[370px]" />
                    </div>
                  </div>
                )}

                {coverView === 'front' && (
                  <FrontCoverPreview cover={doc.cover} className="w-[340px] h-[480px] rounded-md shadow-[var(--bs-shadow-lg)] border border-black/15" />
                )}

                {coverView === 'back' && (
                  <BackCoverPreview cover={doc.cover} className="w-[340px] h-[480px] rounded-md shadow-[var(--bs-shadow-lg)] border border-black/15" />
                )}
              </>
            ) : (
              <BookStructurePagePreview
                mode={tab}
                struct={struct}
                tocEntries={tocEntries}
                indexEntries={indexEntries}
                bodyPageOffset={bodyPageOffset}
                accentColor={theme.palette.primary}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
