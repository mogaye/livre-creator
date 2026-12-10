import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  History,
  Info,
  MessageSquare,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sigma,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type { BookDocument, ChartType, ProjectCategory, TableData } from '../../core/model/types';
import { createId } from '../../core/model/defaults';
import { BOOK_TYPE_PROFILES } from '../../core/editorial/bookTypeProfiles';
import { PROJECT_CATEGORIES } from '../../core/templates/templates';
import {
  replaceAllInDocument,
  searchInDocument,
} from '../../core/editorial/editorialTools';
import { applyPreflightFix, runPreflightCheck } from '../../core/preflight/preflightEngine';
import { exportDocumentToPdfBytes, pdfBytesToBlob, type PdfExportPreset } from '../../core/export/pdfExporter';
import { exportDocumentToDocxBlob } from '../../core/export/docxExporter';
import { exportDocumentToPptxBlob } from '../../core/export/pptxExporter';
import { exportDocumentToEpubBlob } from '../../core/export/epubExporter';
import { PRINT_PROFILES, applyPrintProfileToDocument } from '../../core/export/printProfiles';
import { getPlainTextFromRuns } from '../../core/layout/paginator';
import { ChartSvgRenderer, EquationRenderer, TableRenderer } from '../components/ElementRenderers';
import { useBookStudio } from '../../state/useBookStudio';

const ModalShell: React.FC<{ title: string; subtitle?: string; onClose: () => void; maxW?: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  onClose,
  maxW = 'max-w-3xl',
  children,
}) => (
  <div className="fixed inset-0 z-50 bs-win-backdrop flex items-center justify-center p-4 sm:p-6">
    <div className={`w-full ${maxW} max-h-[88vh] rounded-[9px] bs-win-shell flex flex-col overflow-hidden`}>
      <div className="px-5 py-3.5 bs-win-header flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold tracking-tight truncate">{title}</h2>
          {subtitle && <p className="text-xs text-[var(--bs-muted)] mt-0.5 truncate">{subtitle}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Fermer la fenêtre" className="p-1.5 rounded-[6px] bs-win-btn shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-5 text-xs">{children}</div>
    </div>
  </div>
);

/* 1. RECHERCHER ET REMPLACER */
export const FindReplaceModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { doc, layout, mutateDoc, setActivePageIndex, setSelectedBlockId, setSelectedElementIds, showToast } = useBookStudio();
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [scope, setScope] = useState<'all' | 'chapter' | 'headings' | 'notes'>('all');
  const [chapterId, setChapterId] = useState(doc.chapters[0]?.id ?? '');

  const matches = useMemo(
    () => searchInDocument(doc, layout, { query, caseSensitive, wholeWord, scope, chapterId }),
    [doc, layout, query, caseSensitive, wholeWord, scope, chapterId]
  );

  return (
    <ModalShell title="Rechercher et remplacer" subtitle="Moteur avancé sur tout le document, un chapitre, les titres ou les notes" onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="font-semibold">Rechercher</span>
            <div className="relative mt-1">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--bs-muted)]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Mot ou phrase…"
                className="w-full pl-8 pr-3 py-2 rounded-[6px] bs-win-inset outline-none"
              />
            </div>
          </label>
          <label className="block">
            <span className="font-semibold">Remplacer par</span>
            <input
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              placeholder="Nouveau texte…"
              className="w-full mt-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 p-3 rounded-[8px] bs-win-card">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} />
            Respecter la casse
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={wholeWord} onChange={(e) => setWholeWord(e.target.checked)} />
            Mots entiers uniquement
          </label>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as typeof scope)}
            className="px-2.5 py-1.5 rounded-[6px] bs-win-inset outline-none"
          >
            <option value="all">Tout le document</option>
            <option value="chapter">Dans un chapitre</option>
            <option value="headings">Dans les titres uniquement</option>
            <option value="notes">Dans les notes de bas de page</option>
          </select>
          {scope === 'chapter' && (
            <select
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className="px-2.5 py-1.5 rounded-[6px] bs-win-inset outline-none"
            >
              {doc.chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.number}. {c.title}
                </option>
              ))}
            </select>
          )}

          <button
            disabled={!query.trim() || matches.length === 0}
            onClick={() => {
              const res = replaceAllInDocument(doc, query, replacement, { query, caseSensitive, wholeWord, scope, chapterId });
              mutateDoc(() => res.doc, `Remplacer « ${query} »`);
              showToast(`${res.replacementsCount} occurrence(s) remplacée(s)`);
            }}
            className="ml-auto px-3.5 py-1.5 rounded-[6px] bs-win-primary font-semibold disabled:opacity-40"
          >
            Tout remplacer ({matches.length})
          </button>
        </div>

        <div className="pt-2 space-y-2 max-h-64 overflow-y-auto">
          <div className="font-bold text-[var(--bs-muted)]">{matches.length} résultat(s) trouvé(s)</div>
          {matches.map((m) => (
            <button
              key={m.id}
              onClick={() => {
                setActivePageIndex(m.pageIndex);
                if (m.elementId) {
                  setSelectedElementIds([m.elementId]);
                  setSelectedBlockId(null);
                } else {
                  setSelectedBlockId(m.blockId || null);
                  setSelectedElementIds([]);
                }
                document.getElementById(`bs-page-${m.pageIndex}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                onClose();
              }}
              className="w-full text-left p-3 rounded-[8px] bs-win-card flex items-center justify-between gap-3"
            >
              <div>
                <div className="font-semibold text-blue-600">
                  {m.chapterTitle} — Page {m.pageIndex + 1}
                </div>
                <div className="text-[var(--bs-muted)] mt-0.5">{m.snippet}</div>
              </div>
              <span className="text-[10px] font-semibold shrink-0 px-2 py-1 rounded-[5px] bs-win-btn">Atteindre →</span>
            </button>
          ))}
        </div>
      </div>
    </ModalShell>
  );
};

/* 2. ÉDITEUR D'ÉQUATIONS MATHÉMATIQUES */
export const EquationModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { doc, layout, activePageIndex, selectedBlockId, selectedElementIds, mutateDoc, updateBlock, updateCanvasElement, insertBlockAfter, addCanvasElement } =
    useBookStudio();

  const selectedBlock = doc.flow.find((b) => b.id === selectedBlockId && b.type === 'equation');
  const selectedEl = doc.elements.find((e) => e.id === selectedElementIds[0] && e.type === 'equation');

  const [latex, setLatex] = useState(
    selectedBlock?.equation?.latex ?? selectedEl?.equationData?.latex ?? '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}'
  );
  const [label, setLabel] = useState(selectedBlock?.equation?.numberLabel ?? '');
  const [frameStyle, setFrameStyle] = useState<import('../../core/model/types').EquationFrameStyle>(
    selectedBlock?.equation?.frameStyle ?? selectedEl?.equationData?.frameStyle ?? doc.equationStyle?.frameStyle ?? 'none'
  );
  const [eqColor, setEqColor] = useState(
    selectedBlock?.equation?.color ?? selectedEl?.equationData?.color ?? doc.equationStyle?.color ?? '#0F172A'
  );
  const [eqBgColor, setEqBgColor] = useState(
    selectedBlock?.equation?.bgColor ??
      (selectedEl?.fillColor && selectedEl.fillColor !== 'transparent' ? selectedEl.fillColor : '') ??
      doc.equationStyle?.bgColor ??
      ''
  );
  const [eqBorderColor, setEqBorderColor] = useState(
    selectedBlock?.equation?.borderColor ??
      (selectedEl?.strokeColor && selectedEl.strokeColor !== 'transparent' ? selectedEl.strokeColor : '') ??
      doc.equationStyle?.borderColor ??
      '#94A3B8'
  );
  const [eqFontSize, setEqFontSize] = useState(
    selectedBlock?.equation?.fontSizePt ?? selectedEl?.equationData?.fontSizePt ?? doc.equationStyle?.fontSizePt ?? 11
  );
  const [eqAlign, setEqAlign] = useState<'left' | 'center' | 'right'>(
    selectedBlock?.equation?.align ?? selectedEl?.equationData?.align ?? doc.equationStyle?.align ?? 'center'
  );
  const [activeSymbol, setActiveSymbol] = useState('Fraction');

  const symbols = [
    ['Fraction', '\\frac{a}{b}'],
    ['Racine', '\\sqrt{x}'],
    ['Puissance', 'x^{n}'],
    ['Indice', 'u_{n}'],
    ['Intégrale', '\\int_{a}^{b} f(x)\\,dx'],
    ['Somme', '\\sum_{i=1}^{n} i'],
    ['Matrice', '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'],
    ['α β γ', '\\alpha + \\beta = \\gamma'],
    ['π Δ Ω ∞', '\\pi \\cdot \\Delta \\cdot \\Omega \\to \\infty'],
    ['≤ ≥ ≠ ×', 'a \\le b \\ge c \\ne d \\times e'],
  ];

  const handleSave = (asFree: boolean, applyToAll = false) => {
    const cleanBg = eqBgColor && eqBgColor !== 'transparent' ? eqBgColor : undefined;
    const eqBlockPayload = {
      latex,
      displayMode: true,
      numberLabel: label || undefined,
      frameStyle,
      color: eqColor,
      bgColor: cleanBg,
      borderColor: frameStyle === 'none' ? undefined : eqBorderColor,
      fontSizePt: eqFontSize,
      align: eqAlign,
    };

    if (applyToAll) {
      mutateDoc((prev) => ({
        ...prev,
        equationStyle: {
          ...(prev.equationStyle ?? {}),
          frameStyle,
          color: eqColor,
          bgColor: cleanBg,
          borderColor: frameStyle === 'none' ? undefined : eqBorderColor,
          fontSizePt: eqFontSize,
          align: eqAlign,
        },
        flow: prev.flow.map((b) =>
          b.id === selectedBlock?.id
            ? { ...b, equation: eqBlockPayload }
            : b.type === 'equation' && b.equation
              ? {
                  ...b,
                  equation: {
                    ...b.equation,
                    frameStyle,
                    color: eqColor,
                    bgColor: cleanBg,
                    borderColor: frameStyle === 'none' ? undefined : eqBorderColor,
                    fontSizePt: eqFontSize,
                    align: eqAlign,
                  },
                }
              : b
        ),
        elements: prev.elements.map((el) =>
          el.id === selectedEl?.id
            ? {
                ...el,
                fillColor: cleanBg ?? 'transparent',
                strokeColor: frameStyle === 'none' ? 'transparent' : eqBorderColor,
                strokeWidthPt: frameStyle === 'none' ? 0 : 1,
                equationData: { latex, fontSizePt: eqFontSize, color: eqColor, frameStyle, align: eqAlign },
              }
            : el.type === 'equation' && el.equationData
              ? {
                  ...el,
                  fillColor: cleanBg ?? 'transparent',
                  strokeColor: frameStyle === 'none' ? 'transparent' : eqBorderColor,
                  strokeWidthPt: frameStyle === 'none' ? 0 : 1,
                  equationData: { ...el.equationData, fontSizePt: eqFontSize, color: eqColor, frameStyle, align: eqAlign },
                }
              : el
        ),
      }), 'Style appliqué à toutes les équations');
      onClose();
      return;
    }

    if (selectedBlock) {
      updateBlock(selectedBlock.id, { equation: eqBlockPayload }, 'Édition équation');
    } else if (selectedEl) {
      updateCanvasElement(
        selectedEl.id,
        {
          fillColor: cleanBg ?? 'transparent',
          strokeColor: frameStyle === 'none' ? 'transparent' : eqBorderColor,
          strokeWidthPt: frameStyle === 'none' ? 0 : 1,
          equationData: { latex, fontSizePt: eqFontSize, color: eqColor, frameStyle, align: eqAlign },
        },
        'Édition équation libre'
      );
    } else if (asFree) {
      addCanvasElement(
        {
          id: createId('eq'),
          pageIndex: activePageIndex,
          pageId: layout.pages[activePageIndex]?.id ?? 'page-1',
          type: 'equation',
          layerName: 'Équation mathématique',
          xMm: 45,
          yMm: 95,
          widthMm: 100,
          heightMm: 24,
          rotationDeg: 0,
          zIndex: doc.elements.length + 1,
          opacity: 1,
          locked: false,
          visible: true,
          wrapMode: 'top-bottom',
          anchorType: 'page',
          fillColor: cleanBg ?? 'transparent',
          strokeColor: frameStyle === 'none' ? 'transparent' : eqBorderColor,
          strokeWidthPt: frameStyle === 'none' ? 0 : 1,
          equationData: { latex, fontSizePt: eqFontSize, color: eqColor, frameStyle, align: eqAlign },
        },
        'Insertion équation libre'
      );
    } else {
      insertBlockAfter(
        selectedBlockId,
        {
          id: createId('blk'),
          sectionId: layout.pages[activePageIndex]?.sectionId ?? doc.sections[0].id,
          type: 'equation',
          styleId: 'body',
          runs: [],
          equation: eqBlockPayload,
        },
        'Insertion équation'
      );
    }
    onClose();
  };

  return (
    <ModalShell title="Éditeur d’équations & symboles scientifiques" subtitle="Rendu KaTeX haute précision" onClose={onClose}>
      <div className="space-y-4">
        <div className="bs-win-matrix grid grid-cols-2 sm:grid-cols-5 gap-[1px] p-[1px] overflow-visible">
          {symbols.map(([name, code]) => {
            const active = activeSymbol === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setActiveSymbol(name);
                  setLatex((prev) => `${prev} ${code}`.trim());
                }}
                className={`px-2.5 py-2.5 font-semibold flex flex-col items-center justify-center gap-1 text-center relative ${
                  active ? 'bs-win-tile-active' : 'bs-win-tile'
                }`}
              >
                <Sigma className="w-3.5 h-3.5" />
                <span className="text-[11px]">{name}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <label className="sm:col-span-3 block">
            <span className="font-semibold">Expression LaTeX</span>
            <input
              value={latex}
              onChange={(e) => setLatex(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none font-mono"
            />
          </label>
          <label className="block">
            <span className="font-semibold">Numéro (optionnel)</span>
            <input
              value={label}
              placeholder="ex: 1"
              onChange={(e) => setLabel(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
          <label className="block">
            <span className="font-semibold text-[var(--bs-muted)]">Cadre</span>
            <select
              value={frameStyle}
              onChange={(e) => setFrameStyle(e.target.value as import('../../core/model/types').EquationFrameStyle)}
              className="w-full mt-1 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none"
            >
              <option value="none">Sans cadre (normal)</option>
              <option value="subtle">Cadre subtil</option>
              <option value="bordered">Encadré fin</option>
              <option value="tinted">Encadré teinté</option>
              <option value="accent-left">Barre gauche</option>
              <option value="double">Double filet</option>
            </select>
          </label>
          <label className="block">
            <span className="font-semibold text-[var(--bs-muted)]">Couleur formule</span>
            <div className="mt-1 flex items-center gap-1.5 px-2 py-1 rounded-[6px] bs-win-inset">
              <input type="color" value={eqColor} onChange={(e) => setEqColor(e.target.value)} className="w-6 h-5 border-0 bg-transparent cursor-pointer" />
              <span className="font-mono text-[10px] truncate">{eqColor}</span>
            </div>
          </label>
          <label className="block">
            <span className="font-semibold text-[var(--bs-muted)]">Fond / calque</span>
            <div className="mt-1 flex items-center gap-1 px-2 py-1 rounded-[6px] bs-win-inset">
              <input
                type="color"
                value={eqBgColor || '#EFF6FF'}
                onChange={(e) => setEqBgColor(e.target.value)}
                className="w-6 h-5 border-0 bg-transparent cursor-pointer"
              />
              {eqBgColor ? (
                <button type="button" onClick={() => setEqBgColor('')} className="text-[10px] font-semibold text-rose-600 ml-auto hover:text-rose-700">
                  Retirer
                </button>
              ) : (
                <span className="text-[10px] text-[var(--bs-muted)]">Aucun</span>
              )}
            </div>
          </label>
          {frameStyle !== 'none' && (
            <label className="block">
              <span className="font-semibold text-[var(--bs-muted)]">Couleur bordure</span>
              <div className="mt-1 flex items-center gap-1.5 px-2 py-1 rounded-[6px] bs-win-inset">
                <input type="color" value={eqBorderColor} onChange={(e) => setEqBorderColor(e.target.value)} className="w-6 h-5 border-0 bg-transparent cursor-pointer" />
                <span className="font-mono text-[10px] truncate">{eqBorderColor}</span>
              </div>
            </label>
          )}
          <label className="block">
            <span className="font-semibold text-[var(--bs-muted)]">Alignement</span>
            <div className="mt-1 grid grid-cols-3 gap-1">
              {([
                ['left', 'Gauche'],
                ['center', 'Centre'],
                ['right', 'Droite'],
              ] as const).map(([al, txt]) => (
                <button
                  key={al}
                  type="button"
                  onClick={() => setEqAlign(al)}
                  className={`py-1 rounded-[5px] text-[10.5px] font-semibold border transition-colors ${
                    eqAlign === al
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bs-win-btn border-transparent'
                  }`}
                >
                  {txt}
                </button>
              ))}
            </div>
          </label>
          <label className="block">
            <span className="font-semibold text-[var(--bs-muted)]">Taille (pt)</span>
            <input
              type="number"
              min={8}
              max={28}
              value={eqFontSize}
              onChange={(e) => setEqFontSize(Math.max(8, Number(e.target.value) || 11))}
              className="w-full mt-1 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none"
            />
          </label>
        </div>

        <div className="min-h-24 rounded-[8px] bs-win-card p-3 flex items-center justify-center">
          <EquationRenderer
            latex={latex}
            numberLabel={label || undefined}
            color={eqColor}
            bgColor={eqBgColor || undefined}
            borderColor={frameStyle === 'none' ? undefined : eqBorderColor}
            frameStyle={frameStyle}
            align={eqAlign}
            fontSizePt={eqFontSize}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setFrameStyle('none');
              setEqBgColor('');
              setEqBorderColor('#94A3B8');
            }}
            className="px-3 py-1.5 rounded-[6px] bs-win-btn text-[11px] font-medium text-[var(--bs-muted)] hover:text-[var(--bs-text)]"
          >
            Retirer cadre &amp; calque
          </button>
          <div className="flex flex-wrap justify-end gap-2">
            {!selectedBlock && !selectedEl && (
              <button onClick={() => handleSave(true)} className="px-3.5 py-2 rounded-[6px] bs-win-btn font-semibold">
                Insérer comme objet libre
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSave(false, true)}
              className="px-3.5 py-2 rounded-[6px] bs-win-btn font-semibold"
            >
              Appliquer à toutes les équations (1 clic)
            </button>
            <button onClick={() => handleSave(false)} className="px-4 py-2 rounded-[6px] bs-win-primary font-semibold">
              {selectedBlock || selectedEl ? 'Mettre à jour' : 'Insérer dans le texte'}
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

/* 3. ÉDITEUR DE TABLEAUX AVANCÉ */
export const TableEditorModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { doc, selectedBlockId, selectedElementIds, updateBlock, updateCanvasElement } = useBookStudio();
  const blk = doc.flow.find((b) => b.id === selectedBlockId && b.type === 'table');
  const el = doc.elements.find((e) => e.id === selectedElementIds[0] && e.type === 'table');
  const initialTable: TableData | undefined = blk?.table ?? el?.tableData;

  const [table, setTable] = useState<TableData | undefined>(initialTable ? structuredClone(initialTable) : undefined);

  if (!table) {
    return (
      <ModalShell title="Éditeur de tableau" onClose={onClose}>
        <p>Sélectionnez d’abord un tableau dans votre document.</p>
      </ModalShell>
    );
  }

  const addRow = () => {
    const cols = table.rows[0]?.length ?? 2;
    setTable({
      ...table,
      rows: [...table.rows, Array.from({ length: cols }, () => ({ id: createId('c'), runs: [{ text: '' }] }))],
    });
  };

  const addCol = () => {
    setTable({
      ...table,
      rows: table.rows.map((r, rIdx) => [
        ...r,
        { id: createId('c'), runs: [{ text: rIdx === 0 ? 'Nouvelle col.' : '' }], bold: rIdx === 0 },
      ]),
    });
  };

  const sortRows = (asc: boolean) => {
    const header = table.rows.slice(0, table.headerRows);
    const body = table.rows.slice(table.headerRows).sort((a, b) => {
      const va = getPlainTextFromRuns(a[0]?.runs ?? []);
      const vb = getPlainTextFromRuns(b[0]?.runs ?? []);
      return asc ? va.localeCompare(vb, 'fr', { numeric: true }) : vb.localeCompare(va, 'fr', { numeric: true });
    });
    setTable({ ...table, rows: [...header, ...body] });
  };

  const save = () => {
    if (blk) updateBlock(blk.id, { table }, 'Modification tableau');
    else if (el) updateCanvasElement(el.id, { tableData: table }, 'Modification tableau');
    onClose();
  };

  return (
    <ModalShell title="Éditeur de tableau professionnel" subtitle="Ajoutez lignes/colonnes, triez les données et modifiez chaque cellule" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <button onClick={addRow} className="px-3 py-1.5 rounded-[6px] bs-win-btn font-semibold">
            + Ligne
          </button>
          <button
            onClick={() => table.rows.length > 1 && setTable({ ...table, rows: table.rows.slice(0, -1) })}
            className="px-3 py-1.5 rounded-[6px] bs-win-btn"
          >
            - Dernière ligne
          </button>
          <button onClick={addCol} className="px-3 py-1.5 rounded-[6px] bs-win-btn font-semibold">
            + Colonne
          </button>
          <button
            onClick={() => (table.rows[0]?.length ?? 0) > 1 && setTable({ ...table, rows: table.rows.map((r) => r.slice(0, -1)) })}
            className="px-3 py-1.5 rounded-[6px] bs-win-btn"
          >
            - Dernière col.
          </button>
          <button onClick={() => sortRows(true)} className="px-3 py-1.5 rounded-[6px] bs-win-btn">
            Trier A→Z
          </button>
          <button onClick={() => sortRows(false)} className="px-3 py-1.5 rounded-[6px] bs-win-btn">
            Trier Z→A
          </button>
        </div>

        <div className="overflow-auto bs-win-card rounded-[8px] p-3 bg-white">
          <TableRenderer
            table={table}
            editable
            onCellChange={(r, c, val) => {
              const nextRows = table.rows.map((row, rIdx) =>
                rIdx === r ? row.map((cell, cIdx) => (cIdx === c ? { ...cell, runs: [{ text: val, bold: cell.bold }] } : cell)) : row
              );
              setTable({ ...table, rows: nextRows });
            }}
          />
        </div>

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-3.5 py-1.5 rounded-[6px] bs-win-btn font-semibold">
            Annuler
          </button>
          <button onClick={save} className="px-4 py-1.5 rounded-[6px] bs-win-primary font-semibold">
            Appliquer au tableau
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* 4. ÉDITEUR DE GRAPHIQUES */
export const ChartEditorModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { doc, selectedElementIds, updateCanvasElement } = useBookStudio();
  const el = doc.elements.find((e) => e.id === selectedElementIds[0] && e.type === 'chart');
  const [chart, setChart] = useState(el?.chartData ? structuredClone(el.chartData) : undefined);
  const [seriesRaw, setSeriesRaw] = useState<string[]>(() =>
    el?.chartData ? el.chartData.series.map((s) => s.values.join(', ')) : []
  );

  if (!el || !chart) {
    return (
      <ModalShell title="Éditeur de graphique" onClose={onClose}>
        <p>Sélectionnez d’abord un graphique sur la page.</p>
      </ModalShell>
    );
  }

  const palette = ['#2563EB', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#06B6D4'];

  return (
    <ModalShell title="Données & Style du Graphique" onClose={onClose} maxW="max-w-4xl">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-3">
          <label className="block">
            <span className="font-semibold">Titre</span>
            <input
              value={chart.title}
              onChange={(e) => setChart({ ...chart, title: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none"
            />
          </label>
          <label className="block">
            <span className="font-semibold">Type de graphique</span>
            <select
              value={chart.chartType}
              onChange={(e) => setChart({ ...chart, chartType: e.target.value as ChartType })}
              className="w-full mt-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none"
            >
              <option value="column">Colonnes</option>
              <option value="bar">Barres horizontales</option>
              <option value="line">Courbes</option>
              <option value="area">Aires</option>
              <option value="pie">Circulaire</option>
              <option value="donut">Anneau</option>
              <option value="radar">Radar</option>
            </select>
          </label>
          <label className="block">
            <span className="font-semibold">Étiquettes (séparées par virgule)</span>
            <input
              value={chart.labels.join(', ')}
              onChange={(e) => setChart({ ...chart, labels: e.target.value.split(',').map((s) => s.trim()) })}
              className="w-full mt-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-3 text-[11px]">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={chart.showLegend !== false}
                onChange={(e) => setChart({ ...chart, showLegend: e.target.checked })}
              />
              Légende
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(chart.showValues)}
                onChange={(e) => setChart({ ...chart, showValues: e.target.checked })}
              />
              Valeurs
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={chart.showGrid !== false}
                onChange={(e) => setChart({ ...chart, showGrid: e.target.checked })}
              />
              Grille
            </label>
          </div>
          {chart.series.map((s, idx) => (
            <div key={s.id} className="p-3 rounded-[8px] bs-win-card space-y-2">
              <div className="flex items-center gap-2">
                <input
                  value={s.name}
                  onChange={(e) =>
                    setChart({
                      ...chart,
                      series: chart.series.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                    })
                  }
                  className="flex-1 px-2.5 py-1.5 rounded-[5px] bs-win-inset outline-none"
                />
                <input
                  type="color"
                  value={s.color}
                  onChange={(e) =>
                    setChart({
                      ...chart,
                      series: chart.series.map((item, i) => (i === idx ? { ...item, color: e.target.value } : item)),
                    })
                  }
                />
                {chart.series.length > 1 && (
                  <button
                    type="button"
                    title="Supprimer cette série"
                    onClick={() => {
                      setChart({ ...chart, series: chart.series.filter((_, i) => i !== idx) });
                      setSeriesRaw((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    className="p-1.5 text-rose-600 rounded-[5px] bs-win-btn"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <input
                value={seriesRaw[idx] ?? s.values.join(', ')}
                onChange={(e) => {
                  const raw = e.target.value;
                  setSeriesRaw((prev) => {
                    const next = [...prev];
                    next[idx] = raw;
                    return next;
                  });
                  const parsed = raw
                    .split(',')
                    .map((n) => n.trim())
                    .filter((n) => n.length > 0)
                    .map((n) => (Number.isFinite(Number(n)) ? Number(n) : 0));
                  setChart({
                    ...chart,
                    series: chart.series.map((item, i) =>
                      i === idx ? { ...item, values: parsed.length > 0 ? parsed : [0] } : item
                    ),
                  });
                }}
                placeholder="10, 20, 30, 40"
                className="w-full px-2.5 py-1.5 rounded-[5px] bs-win-inset outline-none font-mono"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              const nextIdx = chart.series.length;
              const defaultVals = chart.labels.map((_, i) => (i + 1) * 15);
              setChart({
                ...chart,
                series: [
                  ...chart.series,
                  {
                    id: createId('ser'),
                    name: `Série ${nextIdx + 1}`,
                    color: palette[nextIdx % palette.length],
                    values: defaultVals,
                  },
                ],
              });
              setSeriesRaw((prev) => [...prev, defaultVals.join(', ')]);
            }}
            className="w-full py-2 rounded-[6px] bs-win-btn text-blue-600 font-semibold"
          >
            + Ajouter une série
          </button>
        </div>

        <div className="bs-win-card rounded-[8px] p-4 bg-white h-72">
          <ChartSvgRenderer chart={chart} />
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-4">
        <button onClick={onClose} className="px-3.5 py-1.5 rounded-[6px] bs-win-btn font-semibold">
          Annuler
        </button>
        <button
          onClick={() => {
            updateCanvasElement(el.id, { chartData: chart }, 'Données graphique');
            onClose();
          }}
          className="px-4 py-1.5 rounded-[6px] bs-win-primary font-semibold"
        >
          Enregistrer le graphique
        </button>
      </div>
    </ModalShell>
  );
};

/* 5. CONTRÔLE QUALITÉ & PRÉPRESSE */
export const PreflightModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    doc,
    layout,
    preferences,
    updatePreferences,
    mutateDoc,
    setActivePageIndex,
    setSelectedBlockId,
    setSelectedElementIds,
    setActiveModal,
    showToast,
  } = useBookStudio();
  const issues = useMemo(() => runPreflightCheck(doc, layout), [doc, layout]);

  return (
    <ModalShell
      title="Contrôle Qualité, Typographie & Prépresse"
      subtitle={`${issues.length} point(s) détecté(s) avant exportation ou impression`}
      onClose={onClose}
    >
      <div className="space-y-3">
        <label className="p-3 rounded-[8px] bs-win-card flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="font-bold">Superposition visuelle sur la page</div>
            <div className="text-[11px] text-[var(--bs-muted)]">
              Surligner les zones et objets signalés directement dans l’éditeur.
            </div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(preferences.showPreflightOverlay)}
            onChange={(e) => updatePreferences({ showPreflightOverlay: e.target.checked })}
          />
        </label>
        {issues.length === 0 ? (
          <div className="p-8 text-center space-y-2 rounded-[8px] bs-win-card">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <div className="font-bold text-sm">Document prêt pour la publication !</div>
            <p className="text-[var(--bs-muted)]">Aucune erreur critique ni anomalie de mise en page détectée.</p>
          </div>
        ) : (
          issues.map((issue) => (
            <div key={issue.id} className="p-3.5 rounded-[8px] bs-win-card flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {issue.severity === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                ) : issue.severity === 'warning' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold">
                    {issue.title} <span className="text-[10px] font-normal text-[var(--bs-muted)]">· Page {issue.pageIndex + 1}</span>
                  </div>
                  <div className="text-[var(--bs-muted)] mt-0.5">{issue.description}</div>
                  <div className="text-blue-600 mt-1 font-medium">Conseil : {issue.suggestion}</div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    setActivePageIndex(issue.pageIndex);
                    if (issue.targetType === 'block' && issue.targetId) setSelectedBlockId(issue.targetId);
                    if (issue.targetType === 'element' && issue.targetId) setSelectedElementIds([issue.targetId]);
                    document.getElementById(`bs-page-${issue.pageIndex}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-[6px] bs-win-primary font-semibold text-[11px]"
                >
                  Atteindre
                </button>
                {issue.autoFixKey && (
                  <button
                    onClick={() => {
                      mutateDoc((prev) => applyPreflightFix(prev, issue), `Correction : ${issue.title}`);
                      showToast('Correction appliquée');
                    }}
                    className="px-3 py-1.5 rounded-[6px] bs-win-btn text-emerald-700 dark:text-emerald-300 font-semibold text-[11px] flex items-center gap-1"
                  >
                    <Wrench className="w-3 h-3" /> Corriger
                  </button>
                )}
                {issue.actionModal === 'cover-studio' && (
                  <button
                    onClick={() => setActiveModal('cover-studio')}
                    className="px-3 py-1.5 rounded-[6px] bs-win-btn text-blue-600 font-semibold text-[11px]"
                  >
                    Ouvrir Couverture
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </ModalShell>
  );
};

/* 6. EXPORTATION & IMPRESSION */
export const ExportModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { doc, layout, mutateDoc, showToast, setActiveModal } = useBookStudio();
  const [preset, setPreset] = useState<PdfExportPreset>('print');
  const [includeCover, setIncludeCover] = useState(true);
  const [includeBackCover, setIncludeBackCover] = useState(true);
  const [includeBookStructure, setIncludeBookStructure] = useState(true);
  const [includeBleed, setIncludeBleed] = useState(true);
  const [includeCropMarks, setIncludeCropMarks] = useState(true);
  const [includeClickableToc, setIncludeClickableToc] = useState(true);
  const [fromPage, setFromPage] = useState(1);
  const [toPage, setToPage] = useState(layout.pages.length);
  const [busy, setBusy] = useState(false);

  const download = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportPdf = async () => {
    setBusy(true);
    try {
      const total = Math.max(1, layout.pages.length);
      const safeFrom = Math.max(1, Math.min(total, Math.round(fromPage) || 1));
      const safeTo = Math.max(safeFrom, Math.min(total, Math.round(toPage) || total));
      const bytes = await exportDocumentToPdfBytes(doc, {
        preset,
        includeCover,
        includeBackCover,
        includeBookStructure,
        includeBleed: preset === 'print' ? includeBleed : false,
        includeCropMarks: preset === 'print' ? includeCropMarks : false,
        includeClickableToc,
        pageRange: { from: safeFrom, to: safeTo },
      });
      download(pdfBytesToBlob(bytes), `${doc.title}.pdf`);
      showToast('PDF généré et téléchargé avec succès');
    } catch {
      showToast('Erreur lors de la génération du PDF');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Exportation & Impression Professionnelle" subtitle={`${layout.pages.length} pages prêtes à exporter`} onClose={onClose}>
      <div className="space-y-5">
        <div className="p-4 rounded-[8px] bs-win-card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-sm">Gabarits d’impression (KDP, Lulu, Imprimeur)</div>
            <span className="text-[10.5px] text-[var(--bs-muted)]">
              Actuel : {doc.sections[0]?.format} · fond perdu {doc.sections[0]?.bleedMm ?? 3} mm
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {PRINT_PROFILES.map((prof) => (
              <button
                key={prof.id}
                type="button"
                title={prof.description}
                onClick={() => {
                  mutateDoc(
                    (prev) => applyPrintProfileToDocument(prev, prof.id),
                    `Gabarit ${prof.name}`
                  );
                  showToast(`Gabarit « ${prof.name} » appliqué`);
                }}
                className={`p-2 rounded-[6px] text-left transition ${
                  doc.sections[0]?.format === prof.format ? 'bs-win-primary' : 'bs-win-btn'
                }`}
              >
                <div className="font-bold text-[11px] truncate">{prof.name}</div>
                <div className={`text-[9.5px] truncate ${doc.sections[0]?.format === prof.format ? 'text-white/80' : 'text-[var(--bs-muted)]'}`}>
                  {prof.dimensionsLabel}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-[8px] bs-win-card space-y-4">
          <div className="font-bold text-sm">Exportation PDF Vectoriel</div>
          <div className="bs-win-matrix grid grid-cols-2 sm:grid-cols-4 gap-[1px] p-[1px] overflow-visible">
            {(
              [
                ['standard', 'PDF Standard', 'Édition polyvalente'],
                ['print', 'PDF Imprimerie', 'Haute résolution + coupe'],
                ['web', 'PDF Web', 'Lecture fluide écran'],
                ['compressed', 'PDF Compressé', 'Partage léger'],
              ] as [PdfExportPreset, string, string][]
            ).map(([p, lbl, desc]) => {
              const active = preset === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPreset(p)}
                  className={`py-3 px-3 text-center relative flex flex-col items-center justify-center gap-0.5 ${
                    active ? 'bs-win-tile-active' : 'bs-win-tile'
                  }`}
                >
                  <span className="font-bold text-xs">{lbl}</span>
                  <span className={`text-[10px] ${active ? 'text-white/85' : 'text-[var(--bs-muted)]'}`}>{desc}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={includeCover} onChange={(e) => setIncludeCover(e.target.checked)} />
              Inclure la 1re de couverture
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={includeBackCover} onChange={(e) => setIncludeBackCover(e.target.checked)} />
              Inclure la 4e de couverture (fin)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={includeBookStructure} onChange={(e) => setIncludeBookStructure(e.target.checked)} />
              Inclure Sommaire, Avant-propos, Mode &amp; Index
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={includeClickableToc} onChange={(e) => setIncludeClickableToc(e.target.checked)} />
              Sommaire cliquable dans le PDF
            </label>
            {preset === 'print' && (
              <>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={includeBleed} onChange={(e) => setIncludeBleed(e.target.checked)} />
                  Fonds perdus ({doc.sections[0]?.bleedMm ?? 3} mm)
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={includeCropMarks} onChange={(e) => setIncludeCropMarks(e.target.checked)} />
                  Traits de coupe imprimeur
                </label>
              </>
            )}
          </div>
          {doc.importedPdf?.useImportedPagesInPdf && (
            <div className="p-2.5 rounded-[6px] bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] flex items-center justify-between gap-2">
              <span>
                Livre PDF importé actif : <strong>{doc.importedPdf.fileName}</strong> ({doc.importedPdf.pageCount} p.)
              </span>
              <button
                onClick={() => setActiveModal('cover-studio')}
                className="text-blue-600 hover:text-blue-700 dark:hover:text-blue-400 transition-colors font-semibold shrink-0"
              >
                Configurer dans Couverture
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span>Plage de pages :</span>
            <input
              type="number"
              min={1}
              max={layout.pages.length}
              value={fromPage}
              onChange={(e) => {
                const v = Math.max(1, Math.min(layout.pages.length, Number(e.target.value) || 1));
                setFromPage(v);
                if (v > toPage) setToPage(v);
              }}
              className="w-16 px-2 py-1.5 rounded-[5px] bs-win-inset outline-none text-center"
            />
            <span>à</span>
            <input
              type="number"
              min={fromPage}
              max={layout.pages.length}
              value={toPage}
              onChange={(e) => setToPage(Math.max(fromPage, Math.min(layout.pages.length, Number(e.target.value) || layout.pages.length)))}
              className="w-16 px-2 py-1.5 rounded-[5px] bs-win-inset outline-none text-center"
            />
            <button
              disabled={busy}
              onClick={() => void handleExportPdf()}
              className="ml-auto px-4 py-2 rounded-[6px] bs-win-primary font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> {busy ? 'Génération…' : 'Télécharger PDF'}
            </button>
          </div>
        </div>

        <div className="bs-win-matrix grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[1px] p-[1px] overflow-hidden">
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const blob = await exportDocumentToEpubBlob(doc);
                download(blob, `${doc.title}.epub`);
                showToast('E-book EPUB (.epub) téléchargé');
              } catch {
                showToast('Erreur lors de l’export EPUB (.epub)');
              } finally {
                setBusy(false);
              }
            }}
            className="p-4 bs-win-tile text-left space-y-1 disabled:opacity-50"
          >
            <div className="font-bold">E-book EPUB (.epub)</div>
            <div className="text-[var(--bs-muted)]">Format liseuse compatible Kindle, Kobo, Apple Books et tablettes.</div>
          </button>

          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const blob = await exportDocumentToDocxBlob(doc);
                download(blob, `${doc.title}.docx`);
                showToast('Word (.docx) téléchargé');
              } catch {
                showToast('Erreur lors de l’export Word (.docx)');
              } finally {
                setBusy(false);
              }
            }}
            className="p-4 bs-win-tile text-left space-y-1 disabled:opacity-50"
          >
            <div className="font-bold">Microsoft Word (.docx)</div>
            <div className="text-[var(--bs-muted)]">Conserve titres, styles, tableaux et en-têtes/pieds.</div>
          </button>

          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const blob = await exportDocumentToPptxBlob(doc);
                download(blob, `${doc.title}.pptx`);
                showToast('PowerPoint (.pptx) téléchargé');
              } catch {
                showToast('Erreur lors de l’export PowerPoint (.pptx)');
              } finally {
                setBusy(false);
              }
            }}
            className="p-4 bs-win-tile text-left space-y-1 disabled:opacity-50"
          >
            <div className="font-bold">PowerPoint (.pptx)</div>
            <div className="text-[var(--bs-muted)]">Exporte les pages sous forme de diapositives modifiables.</div>
          </button>

          <button
            onClick={() => {
              onClose();
              setTimeout(() => window.print(), 100);
            }}
            className="p-4 bs-win-tile text-left space-y-1"
          >
            <div className="font-bold flex items-center gap-1.5">
              <Printer className="w-3.5 h-3.5 text-blue-600" /> Impression directe
            </div>
            <div className="text-[var(--bs-muted)]">Recto, recto-verso, pages paires/impaires ou livret via pilote système.</div>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* 7. HISTORIQUE & VERSIONS */
export const HistoryModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { doc, layout, historyTrail, createManualSnapshot, mutateDoc, showToast } = useBookStudio();
  const [snapLabel, setSnapLabel] = useState(`Version ${doc.snapshots.length + 1}`);

  return (
    <ModalShell title="Historique des modifications & Versions" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex gap-2">
          <input
            value={snapLabel}
            onChange={(e) => setSnapLabel(e.target.value)}
            placeholder="Nom de l’instantané…"
            className="flex-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none"
          />
          <button
            onClick={() => createManualSnapshot(snapLabel)}
            className="px-4 py-2 rounded-[6px] bs-win-primary font-semibold"
          >
            Créer un instantané
          </button>
        </div>

        <div className="space-y-2">
          <div className="font-bold text-[var(--bs-muted)] uppercase text-[11px]">Instantanés sauvegardés ({doc.snapshots.length})</div>
          {doc.snapshots.map((snap) => (
            <div key={snap.id} className="p-3.5 rounded-[8px] bs-win-card flex items-center justify-between gap-3">
              <div>
                <div className="font-bold flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-blue-600" /> {snap.label}
                </div>
                <div className="text-[var(--bs-muted)] mt-0.5">
                  {new Date(snap.createdAt).toLocaleString('fr-FR')} · {snap.pageCount} p. · {snap.wordCount} mots (Δ{' '}
                  {layout.wordCount - snap.wordCount >= 0 ? `+${layout.wordCount - snap.wordCount}` : layout.wordCount - snap.wordCount} mots)
                </div>
              </div>
              <button
                onClick={() => {
                  const restored = JSON.parse(snap.serializedDocument) as BookDocument;
                  mutateDoc((prev) => ({ ...restored, snapshots: prev.snapshots }), `Restaurer « ${snap.label} »`);
                  showToast(`Version « ${snap.label} » restaurée`);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-[6px] bs-win-btn text-blue-600 font-semibold flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Restaurer
              </button>
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-[8px] bs-win-card">
          <div className="font-bold text-[var(--bs-muted)] uppercase text-[11px] mb-2">Actions récentes (pile Annuler)</div>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {historyTrail.length === 0 ? (
              <p className="text-[var(--bs-muted)]">Aucune action récente dans cette session.</p>
            ) : (
              historyTrail.map((h, i) => (
                <div key={i} className="flex justify-between py-1 border-b border-[var(--bs-border)]/50">
                  <span>{h.label}</span>
                  <span className="text-[var(--bs-muted)]">{new Date(h.timestamp).toLocaleTimeString('fr-FR')}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

/* 8. NOTES, BIBLIOGRAPHIE, GLOSSAIRE & COMMENTAIRES */
export const NotesBiblioModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { doc, activePageIndex, selectedBlockId, setSelectedBlockId, mutateDoc, showToast } = useBookStudio();
  const [tab, setTab] = useState<'footnotes' | 'biblio' | 'glossary' | 'comments'>('comments');
  const [fnText, setFnText] = useState('');
  const [bibAuthor, setBibAuthor] = useState('');
  const [bibTitle, setBibTitle] = useState('');
  const [bibYear, setBibYear] = useState('2025');
  const [glTerm, setGlTerm] = useState('');
  const [glDef, setGlDef] = useState('');
  const [commentText, setCommentText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const ensureFlowRefBlock = (bType: 'bibliography' | 'glossary' | 'index', label: string) => {
    const existing = doc.flow.find((b) => b.type === bType);
    if (existing) {
      setSelectedBlockId(existing.id);
      showToast(`Bloc ${label} déjà présent dans le livre`);
      return;
    }
    const blkId = createId(bType.slice(0, 3));
    mutateDoc(
      (prev) => ({
        ...prev,
        flow: [
          ...prev.flow,
          {
            id: blkId,
            sectionId: prev.sections[prev.sections.length - 1]?.id ?? prev.sections[0].id,
            type: bType,
            styleId: 'body',
            runs: [],
          },
        ],
      }),
      `Insertion ${label}`
    );
    setSelectedBlockId(blkId);
    showToast(`Bloc ${label} inséré en fin de document`);
  };

  return (
    <ModalShell title="Notes, Bibliographie, Glossaire & Commentaires" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5 p-1.5 rounded-[7px] bs-win-inset">
          {[
            ['comments', `Commentaires (${doc.comments.length})`],
            ['footnotes', `Notes de bas de page (${doc.footnotes.length})`],
            ['biblio', `Bibliographie (${doc.bibliography.length})`],
            ['glossary', `Glossaire (${doc.glossary.length})`],
          ].map(([id, lbl]) => (
            <button
              key={id}
              onClick={() => setTab(id as typeof tab)}
              className={`px-3 py-1.5 rounded-[5px] font-semibold ${
                tab === id ? 'bs-win-primary' : 'bs-win-btn'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {tab === 'comments' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={`Ajouter un commentaire sur la page ${activePageIndex + 1}…`}
                className="flex-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none"
              />
              <button
                onClick={() => {
                  if (!commentText.trim()) return;
                  mutateDoc(
                    (prev) => ({
                      ...prev,
                      comments: [
                        {
                          id: createId('cmt'),
                          pageId: `page-${activePageIndex + 1}`,
                          blockId: selectedBlockId ?? undefined,
                          author: prev.author,
                          createdAt: new Date().toISOString(),
                          text: commentText.trim(),
                          resolved: false,
                          replies: [],
                        },
                        ...prev.comments,
                      ],
                    }),
                    'Ajout commentaire'
                  );
                  setCommentText('');
                }}
                className="px-4 py-2 rounded-[6px] bs-win-primary font-semibold"
              >
                Publier
              </button>
            </div>
            {doc.comments.map((c) => (
              <div key={c.id} className="p-3.5 rounded-[8px] bs-win-card space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-amber-500" /> {c.author} · {c.pageId}
                    </div>
                    <p className={`mt-1 ${c.resolved ? 'line-through opacity-60' : ''}`}>{c.text}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() =>
                        mutateDoc(
                          (prev) => ({
                            ...prev,
                            comments: prev.comments.map((item) =>
                              item.id === c.id ? { ...item, resolved: !item.resolved } : item
                            ),
                          }),
                          'Résoudre commentaire'
                        )
                      }
                      className="px-2.5 py-1 rounded-[5px] bs-win-btn font-semibold"
                    >
                      {c.resolved ? 'Rouvrir' : 'Résoudre'}
                    </button>
                    <button
                      onClick={() =>
                        mutateDoc(
                          (prev) => ({ ...prev, comments: prev.comments.filter((item) => item.id !== c.id) }),
                          'Supprimer commentaire'
                        )
                      }
                      title="Supprimer ce commentaire"
                      className="p-1.5 text-rose-600 rounded-[5px] bs-win-btn"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {c.replies.length > 0 && (
                  <div className="pl-4 border-l-2 border-[var(--bs-border)] space-y-1 text-[11px]">
                    {c.replies.map((rep) => (
                      <div key={rep.id}>
                        <span className="font-semibold">{rep.author} :</span> {rep.text}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-1.5 pt-1">
                  <input
                    value={replyDrafts[c.id] || ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                    placeholder="Répondre à ce commentaire…"
                    className="flex-1 px-2.5 py-1.5 rounded-[5px] bs-win-inset outline-none text-[11px]"
                  />
                  <button
                    onClick={() => {
                      const replyText = (replyDrafts[c.id] || '').trim();
                      if (!replyText) return;
                      mutateDoc(
                        (prev) => ({
                          ...prev,
                          comments: prev.comments.map((item) =>
                            item.id === c.id
                              ? {
                                  ...item,
                                  replies: [
                                    ...item.replies,
                                    {
                                      id: createId('rep'),
                                      author: prev.author,
                                      text: replyText,
                                      createdAt: new Date().toISOString(),
                                    },
                                  ],
                                }
                              : item
                          ),
                        }),
                        'Réponse commentaire'
                      );
                      setReplyDrafts((prev) => ({ ...prev, [c.id]: '' }));
                    }}
                    className="px-3 py-1 rounded-[5px] bs-win-btn text-blue-600 font-semibold text-[11px]"
                  >
                    Répondre
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'footnotes' && (
          <div className="space-y-3">
            <div className="p-3 rounded-[8px] bs-win-card flex items-center justify-between gap-2">
              <span className="font-semibold text-[11px]">Emplacement des notes :</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => mutateDoc((prev) => ({ ...prev, footnotePlacement: 'bottom' }), 'Notes en bas de page')}
                  className={`px-3 py-1 rounded-[6px] text-[11px] font-semibold ${
                    (doc.footnotePlacement ?? 'bottom') === 'bottom' ? 'bs-win-primary' : 'bs-win-btn'
                  }`}
                >
                  Bas de page
                </button>
                <button
                  type="button"
                  onClick={() => mutateDoc((prev) => ({ ...prev, footnotePlacement: 'margin' }), 'Notes en marge')}
                  className={`px-3 py-1 rounded-[6px] text-[11px] font-semibold ${
                    doc.footnotePlacement === 'margin' ? 'bs-win-primary' : 'bs-win-btn'
                  }`}
                >
                  Marge extérieure
                </button>
              </div>
            </div>
            <div className="flex gap-2">
              <input
                value={fnText}
                onChange={(e) => setFnText(e.target.value)}
                placeholder="Texte de la note de bas de page liée au bloc sélectionné…"
                className="flex-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none"
              />
              <button
                onClick={() => {
                  const targetBlock = selectedBlockId ?? doc.flow[0]?.id;
                  if (!fnText.trim() || !targetBlock) return;
                  mutateDoc(
                    (prev) => ({
                      ...prev,
                      footnotes: [
                        ...prev.footnotes,
                        { id: createId('fn'), number: prev.footnotes.length + 1, text: fnText.trim(), blockId: targetBlock },
                      ],
                    }),
                    'Note de bas de page'
                  );
                  setFnText('');
                  showToast('Note ajoutée au pied de la page du bloc');
                }}
                className="px-4 py-2 rounded-[6px] bs-win-primary font-semibold"
              >
                <Plus className="w-3.5 h-3.5 inline" /> Ajouter
              </button>
            </div>
            {doc.footnotes.map((fn) => (
              <div key={fn.id} className="p-3 rounded-[8px] bs-win-card flex justify-between items-center">
                <span>
                  <strong>[{fn.number}]</strong> {fn.text}
                </span>
                <button
                  onClick={() =>
                    mutateDoc(
                      (prev) => ({
                        ...prev,
                        footnotes: prev.footnotes
                          .filter((f) => f.id !== fn.id)
                          .map((f, idx) => ({ ...f, number: idx + 1 })),
                      }),
                      'Supprimer note'
                    )
                  }
                  className="text-rose-600 p-1 rounded-[5px] bs-win-btn"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'biblio' && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => ensureFlowRefBlock('bibliography', 'Bibliographie')}
                className="px-3 py-1.5 rounded-[6px] bs-win-btn text-blue-600 font-semibold text-[11px]"
              >
                Insérer le bloc Bibliographie dans le livre
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input value={bibAuthor} onChange={(e) => setBibAuthor(e.target.value)} placeholder="Auteur" className="px-2.5 py-1.5 rounded-[6px] bs-win-inset outline-none" />
              <input value={bibTitle} onChange={(e) => setBibTitle(e.target.value)} placeholder="Titre de l’ouvrage" className="sm:col-span-2 px-2.5 py-1.5 rounded-[6px] bs-win-inset outline-none" />
              <div className="flex gap-1.5">
                <input value={bibYear} onChange={(e) => setBibYear(e.target.value)} placeholder="Année" className="w-20 px-2 py-1.5 rounded-[6px] bs-win-inset outline-none" />
                <button
                  onClick={() => {
                    if (!bibTitle.trim()) return;
                    mutateDoc(
                      (prev) => ({
                        ...prev,
                        bibliography: [
                          ...prev.bibliography,
                          {
                            id: createId('bib'),
                            key: `${(bibAuthor || 'REF').slice(0, 4).toUpperCase()}${bibYear}`,
                            author: bibAuthor || 'Collectif',
                            title: bibTitle.trim(),
                            year: bibYear,
                          },
                        ],
                      }),
                      'Ajout référence'
                    );
                    setBibAuthor('');
                    setBibTitle('');
                  }}
                  className="px-3.5 rounded-[6px] bs-win-primary font-semibold"
                >
                  +
                </button>
              </div>
            </div>
            {doc.bibliography.map((b) => (
              <div key={b.id} className="p-3 rounded-[8px] bs-win-card flex justify-between items-center">
                <span>
                  <strong>[{b.key}]</strong> {b.author} ({b.year}) — <em>{b.title}</em>
                </span>
                <button
                  onClick={() =>
                    mutateDoc(
                      (prev) => ({ ...prev, bibliography: prev.bibliography.filter((x) => x.id !== b.id) }),
                      'Supprimer biblio'
                    )
                  }
                  className="text-rose-600 p-1 rounded-[5px] bs-win-btn"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'glossary' && (
          <div className="space-y-3">
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => ensureFlowRefBlock('glossary', 'Glossaire')}
                className="px-3 py-1.5 rounded-[6px] bs-win-btn text-blue-600 font-semibold text-[11px]"
              >
                Insérer le bloc Glossaire
              </button>
              <button
                type="button"
                onClick={() => ensureFlowRefBlock('index', 'Index alphabétique')}
                className="px-3 py-1.5 rounded-[6px] bs-win-btn text-blue-600 font-semibold text-[11px]"
              >
                Insérer l’Index alphabétique
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input value={glTerm} onChange={(e) => setGlTerm(e.target.value)} placeholder="Terme" className="px-2.5 py-1.5 rounded-[6px] bs-win-inset outline-none" />
              <input value={glDef} onChange={(e) => setGlDef(e.target.value)} placeholder="Définition" className="px-2.5 py-1.5 rounded-[6px] bs-win-inset outline-none" />
              <button
                onClick={() => {
                  if (!glTerm.trim()) return;
                  mutateDoc(
                    (prev) => ({
                      ...prev,
                      glossary: [...prev.glossary, { id: createId('gl'), term: glTerm.trim(), definition: glDef.trim() }],
                    }),
                    'Ajout glossaire'
                  );
                  setGlTerm('');
                  setGlDef('');
                }}
                className="px-3 py-1.5 rounded-[6px] bs-win-primary font-semibold"
              >
                Ajouter au glossaire
              </button>
            </div>
            {doc.glossary.map((g) => (
              <div key={g.id} className="p-3 rounded-[8px] bs-win-card flex justify-between items-center">
                <span>
                  <strong>{g.term} :</strong> {g.definition}
                </span>
                <button
                  onClick={() =>
                    mutateDoc((prev) => ({ ...prev, glossary: prev.glossary.filter((x) => x.id !== g.id) }), 'Supprimer terme')
                  }
                  className="text-rose-600 p-1 rounded-[5px] bs-win-btn"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalShell>
  );
};

/* 9. PRÉFÉRENCES & RACCOURCIS CLAVIER */
export const PreferencesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    doc,
    mutateDoc,
    preferences,
    updatePreferences,
    activeRibbonTab,
    setActiveRibbonTab,
    setLeftTab,
    setShowAllTools,
    showToast,
  } = useBookStudio();

  return (
    <ModalShell title="Préférences & Environnement BookStudio" onClose={onClose}>
      <div className="space-y-4">
        <label className="block">
          <span className="font-semibold block mb-1">Type d’ouvrage et interface</span>
          <select
            aria-label="Type d'ouvrage et interface"
            value={doc.category}
            onChange={(e) => {
              const nextCat = e.target.value as ProjectCategory;
              const nextProfile = BOOK_TYPE_PROFILES[nextCat];
              mutateDoc(
                (prev) => ({ ...prev, category: nextCat }),
                `Type d’ouvrage : ${nextProfile.workspaceLabel}`
              );
              setShowAllTools(false);
              setLeftTab(nextProfile.defaultLeftTab);
              setActiveRibbonTab(
                nextProfile.ribbonTabs.includes(activeRibbonTab) ? activeRibbonTab : 'accueil'
              );
              showToast(`Interface adaptée : ${nextProfile.workspaceLabel}`);
            }}
            className="w-full px-3 py-2 rounded-[6px] bs-win-inset outline-none cursor-pointer"
          >
            {PROJECT_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id} className="bg-[var(--bs-surface)] text-[var(--bs-text)]">
                {BOOK_TYPE_PROFILES[cat.id].workspaceLabel} · {cat.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <span className="font-semibold block">Thème de l’interface</span>
            <div className="bs-win-matrix grid grid-cols-2 gap-[1px] p-[1px] overflow-visible">
              {(
                [
                  ['light', 'Mode clair', 'Porcelaine 3D'],
                  ['dark', 'Mode sombre', 'Ardoise nuit'],
                ] as const
              ).map(([val, lbl, sub]) => {
                const active = preferences.uiTheme === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => updatePreferences({ uiTheme: val })}
                    className={`py-2.5 px-3 text-center relative ${active ? 'bs-win-tile-active' : 'bs-win-tile'}`}
                  >
                    <div className="font-bold text-xs">{lbl}</div>
                    <div className={`text-[10px] ${active ? 'text-white/80' : 'text-[var(--bs-muted)]'}`}>{sub}</div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <span className="font-semibold block">Unités de mesure</span>
            <div className="bs-win-matrix grid grid-cols-3 gap-[1px] p-[1px] overflow-visible">
              {(
                [
                  ['mm', 'mm', 'Millimètres'],
                  ['cm', 'cm', 'Centimètres'],
                  ['pt', 'pt', 'Points'],
                ] as const
              ).map(([val, lbl, sub]) => {
                const active = preferences.unit === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => updatePreferences({ unit: val })}
                    className={`py-2.5 px-2 text-center relative ${active ? 'bs-win-tile-active' : 'bs-win-tile'}`}
                  >
                    <div className="font-bold text-xs">{lbl}</div>
                    <div className={`text-[10px] truncate ${active ? 'text-white/80' : 'text-[var(--bs-muted)]'}`}>{sub}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="font-semibold">Pas de la grille magnétique (mm)</span>
            <input
              type="number"
              min={2}
              max={25}
              value={preferences.gridStepMm}
              onChange={(e) => updatePreferences({ gridStepMm: Number(e.target.value) })}
              className="w-full mt-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none"
            />
          </label>
          <label className="block">
            <span className="font-semibold">Délai sauvegarde auto (ms)</span>
            <input
              type="number"
              min={400}
              max={15000}
              step={200}
              value={preferences.autoSaveIntervalMs}
              onChange={(e) => {
                const raw = Number(e.target.value);
                if (!Number.isFinite(raw)) return;
                updatePreferences({ autoSaveIntervalMs: Math.max(400, Math.min(15000, raw)) });
              }}
              className="w-full mt-1 px-3 py-2 rounded-[6px] bs-win-inset outline-none"
            />
            <span className="block text-[10.5px] text-[var(--bs-muted)] mt-1">
              Sauvegarde auto toutes les {(Math.max(400, preferences.autoSaveIntervalMs) / 1000).toFixed(1)} s + secours instantané local
            </span>
          </label>
        </div>

        <div className="p-3.5 rounded-[8px] bs-win-card space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">Couleur d’accent de l’interface</span>
            <div className="flex items-center gap-1.5">
              {['#2563EB', '#4F46E5', '#0D9488', '#D97706', '#DC2626', '#7C3AED'].map((col) => (
                <button
                  key={col}
                  type="button"
                  aria-label={`Couleur d'accent ${col}`}
                  onClick={() => updatePreferences({ accentColor: col })}
                  style={{ backgroundColor: col }}
                  className={`w-5 h-5 rounded-full border-2 transition ${
                    preferences.accentColor.toLowerCase() === col.toLowerCase()
                      ? 'border-slate-900 dark:border-white scale-110'
                      : 'border-transparent'
                  }`}
                />
              ))}
              <input
                type="color"
                aria-label="Couleur d’accent personnalisée"
                value={preferences.accentColor}
                onChange={(e) => updatePreferences({ accentColor: e.target.value })}
                className="w-7 h-6 border-0 bg-transparent cursor-pointer"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1 border-t border-[var(--bs-border)]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.snapToGrid}
                onChange={(e) => updatePreferences({ snapToGrid: e.target.checked })}
              />
              Aimantation sur la grille
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.snapToGuides}
                onChange={(e) => updatePreferences({ snapToGuides: e.target.checked })}
              />
              Guides d’alignement dynamiques
            </label>
          </div>
        </div>

        <div className="p-3.5 rounded-[8px] bs-win-card space-y-2">
          <div className="font-bold">Connecteur IA externe (optionnel, format OpenAI Chat Completions)</div>
          <input
            placeholder="Endpoint (ex: https://api.openai.com/v1/chat/completions)"
            value={preferences.aiEndpoint || ''}
            onChange={(e) => updatePreferences({ aiEndpoint: e.target.value })}
            className="w-full px-3 py-1.5 rounded-[6px] bs-win-inset outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="password"
              placeholder="Clé API (stockée localement)"
              value={preferences.aiApiKey || ''}
              onChange={(e) => updatePreferences({ aiApiKey: e.target.value })}
              className="px-3 py-1.5 rounded-[6px] bs-win-inset outline-none"
            />
            <input
              placeholder="Modèle (ex: gpt-4o-mini)"
              value={preferences.aiModel || ''}
              onChange={(e) => updatePreferences({ aiModel: e.target.value })}
              className="px-3 py-1.5 rounded-[6px] bs-win-inset outline-none"
            />
          </div>
        </div>

        <div className="p-3.5 rounded-[8px] bs-win-card">
          <div className="font-bold mb-2">Raccourcis clavier intégrés</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] text-[var(--bs-muted)]">
            <span>Ctrl+Z : Annuler</span>
            <span>Ctrl+Y : Rétablir</span>
            <span>Ctrl+S : Enregistrer</span>
            <span>Ctrl+C / X / V : Copier/Couper/Coller</span>
            <span>Ctrl+D : Dupliquer objet</span>
            <span>Ctrl+G : Grouper objets</span>
            <span>Ctrl++ / - : Zoom / Dézoom</span>
            <span>Ctrl+0 : Zoom 100%</span>
            <span>Ctrl+Molette : Zoom fluide</span>
            <span>Ctrl+F / H : Rechercher/Remplacer</span>
            <span>Ctrl+P : Exporter/Imprimer</span>
            <span>Suppr / Échap : Supprimer/Désél.</span>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
